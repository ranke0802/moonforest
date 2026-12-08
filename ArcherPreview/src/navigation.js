import { ARENA_RADIUS, enemyLimitAt } from './world-limits.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const EPS=.002;
// Route grids are regular: a node's neighbours and edge costs follow from the
// grid shape. One byte per node (bit d = an edge towards GRID_DIRECTIONS[d])
// replaces a list of [index,cost] pairs per node, which was about two million
// small objects on the plains.
// Search cost since the battle's last update began, for the performance record (boss-battle.js).
export const navigationWork={gridMs:0,pathMs:0};
export const GRID_DIRECTIONS=Object.freeze([[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]);
const gridLinkTable=new WeakMap();
export function gridLinks(n,step){
  return {n,step,mask:new Uint8Array(n*n),offsets:Int32Array.from(GRID_DIRECTIONS,([x,z])=>z*n+x),costs:Float64Array.from(GRID_DIRECTIONS,([x,z])=>step*Math.hypot(x,z))};
}
export const linksOf=nodes=>gridLinkTable.get(nodes);
export const setLinks=(nodes,links)=>{gridLinkTable.set(nodes,links);return nodes;};
// The same [index,cost] list a node used to carry, in the same order. For checks and tools, not for searches.
export function gridEdges(nodes,i){
  const {mask,offsets,costs}=gridLinkTable.get(nodes),edges=[];
  for(let d=0;d<8;d++)if(mask[i]&(1<<d))edges.push([i+offsets[d],costs[d]]);
  return edges;
}
function hitTime(a,delta,c,radius){
  const x=a.x-c.x,z=a.z-c.z,aa=delta.x*delta.x+delta.z*delta.z;
  if(aa<1e-14)return null;
  const bb=x*delta.x+z*delta.z,cc=x*x+z*z-radius*radius,disc=bb*bb-aa*cc;
  if(bb>=0||disc<0)return null;
  const t=(-bb-Math.sqrt(disc))/aa;
  return t>=-1e-7&&t<=1?Math.max(0,t):null;
}

// findFree's test without a closure per call (every movement step of every actor calls findFree):
// free first, then the occupied circles; an empty list is clear, as every() on it is.
const NO_OCCUPIED=Object.freeze([]);
function placementFree(navigation,q,radius,limit,occupied){
  return navigation.free(q,radius,limit)&&(occupied.length===0||occupied.every(o=>distance(q,o)>=radius+(o.radius??radius)+.12));
}

/** Analytic swept circles for locomotion; a cached grid is only used to find detours. */
// Road weights per grid (pathPreferring): released with the grid.
const weightMemos=new WeakMap();
export class ArenaNavigation {
  constructor(obstacles){this.obstacles=obstacles;this.grids=new Map();this.pathsBuilt=0;}
  free(p,radius,limit=ARENA_RADIUS){
    if(!(Math.hypot(p.x,p.z)<=limit+1e-6))return false;
    for(let i=0,list=this.obstacles;i<list.length;i++)if(!(distance(p,list[i])>=radius+list[i].radius+EPS))return false;
    return true;
  }
  findFree(p,radius,limit=ARENA_RADIUS,occupied=NO_OCCUPIED){
    const center={x:p.x,z:p.z},d=Math.hypot(p.x,p.z);
    if(d>limit){center.x*=limit/d;center.z*=limit/d;}
    if(placementFree(this,center,radius,limit,occupied))return center;
    for(let ring=.1;ring<23;ring+=.15)for(let i=0;i<48;i++){
      const a=i*Math.PI/24,q={x:center.x+Math.cos(a)*ring,z:center.z+Math.sin(a)*ring};
      if(placementFree(this,q,radius,limit,occupied))return q;
    }
    throw new Error('훈련장에 안전한 배치 공간이 없습니다.');
  }
  segmentClear(a,b,radius=0,combat=false){
    const delta={x:b.x-a.x,z:b.z-a.z};
    return this.obstacles.every(o=>{
      if(combat&&(o.height<1||o.id.startsWith('dummy-')))return true;
      const r=o.radius+radius+EPS;
      return distance(a,o)>=r&&distance(b,o)>=r&&hitTime(a,delta,o,r)===null;
    });
  }
  move(from,to,radius,limit=ARENA_RADIUS){
    let p=this.findFree(from,radius,limit),remaining={x:to.x-from.x,z:to.z-from.z};
    for(let step=0;step<6&&Math.hypot(remaining.x,remaining.z)>1e-6;step++){
      let nearest=1,normal=null;
      for(const o of this.obstacles){
        const t=hitTime(p,remaining,o,radius+o.radius+EPS);
        if(t!==null&&t<nearest){nearest=t;const point={x:p.x+remaining.x*t,z:p.z+remaining.z*t},d=distance(point,o);normal={x:(point.x-o.x)/d,z:(point.z-o.z)/d};}
      }
      const end={x:p.x+remaining.x,z:p.z+remaining.z};
      if(Math.hypot(end.x,end.z)>limit){
        const a=remaining.x**2+remaining.z**2,b=p.x*remaining.x+p.z*remaining.z,c=p.x**2+p.z**2-limit**2;
        const t=(-b+Math.sqrt(Math.max(0,b*b-a*c)))/a;
        if(t>=0&&t<nearest){nearest=t;const q={x:p.x+remaining.x*t,z:p.z+remaining.z*t},d=Math.hypot(q.x,q.z);normal={x:-q.x/d,z:-q.z/d};}
      }
      const length=Math.hypot(remaining.x,remaining.z),advance=Math.max(0,nearest-EPS/length);
      p.x+=remaining.x*(normal?advance:1);p.z+=remaining.z*(normal?advance:1);
      if(!normal)break;
      remaining.x*=1-nearest;remaining.z*=1-nearest;
      const inward=remaining.x*normal.x+remaining.z*normal.z;
      if(inward<0){remaining.x-=normal.x*inward;remaining.z-=normal.z*inward;}
    }
    return this.free(p,radius,limit)?p:this.findFree(p,radius,limit);
  }
  constrain(position,from,radius,limit=ARENA_RADIUS,over){const p=from?this.move(from,position,radius,limit,over):this.findFree(position,radius,limit);position.x=p.x;position.z=p.z;return position;}
  grid(radius,limit){
    const key=`${radius}:${limit}`;if(this.grids.has(key))return this.grids.get(key);
    // Coarser waypoints bound route-search cost in the larger arena. Actual
    // collision and sliding still use the exact swept circles above.
    const began=performance.now(),step=limit>12?.75:.5,n=Math.floor(limit*2/step)+1,nodes=[],links=gridLinks(n,step),mask=links.mask;
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){const p={x:x*step-limit,z:z*step-limit};nodes.push({...p,free:this.free(p,radius+.035,limit)});}
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const i=z*n+x;if(!nodes[i].free)continue;
      for(let d=0;d<8;d++){
        const xx=x+GRID_DIRECTIONS[d][0],zz=z+GRID_DIRECTIONS[d][1],j=zz*n+xx;if(xx<0||xx>=n||zz<0||zz>=n||!nodes[j].free)continue;
        if(this.segmentClear(nodes[i],nodes[j],radius+.025))mask[i]|=1<<d;
      }
    }
    setLinks(nodes,links);this.grids.set(key,nodes);navigationWork.gridMs+=performance.now()-began;return nodes;
  }
  path(from,goal,radius,limit=enemyLimitAt(from)){
    this.pathsBuilt++;const start=this.findFree(from,radius,limit),target=this.findFree(goal,radius,limit);
    if(this.segmentClear(start,target,radius+.025))return [target];
    const nodes=this.grid(radius,limit),{mask,offsets,costs}=linksOf(nodes);
    const nearest=p=>{let best=-1,cost=Infinity;for(let i=0;i<nodes.length;i++)if(nodes[i].free){const d=distance(p,nodes[i]);if(d<cost&&this.segmentClear(p,nodes[i],radius)){best=i;cost=d;}}return best;};
    const s=nearest(start),g=nearest(target);if(s<0||g<0)return [];
    const scores=new Float64Array(nodes.length);scores.fill(Infinity);scores[s]=0;
    const parents=new Int32Array(nodes.length);parents.fill(-1);const closed=new Uint8Array(nodes.length),open=[{i:s,f:distance(start,target)}];
    while(open.length){
      open.sort((a,b)=>b.f-a.f);const {i}=open.pop();if(closed[i])continue;closed[i]=1;
      if(i===g){const route=[target];for(let j=g;j>=0;j=parents[j])route.unshift(nodes[j]);return route;}
      for(let bits=mask[i],d=0;d<8;d++){if(!(bits&(1<<d)))continue;const j=i+offsets[d],next=scores[i]+costs[d];if(next>=scores[j])continue;scores[j]=next;parents[j]=i;open.push({i:j,f:next+distance(nodes[j],target)});}
    }
    return [];
  }
  // The same search, each step's length multiplied by weight(x,z) >= 1 at both ends (the guide light keeps
  // to the roads: off-road ground costs more, 2026-12-08). No straight-line shortcut unless the two points
  // are near; weights are read once per node per search and grid (memo, NaN = not read yet).
  pathPreferring(from,goal,radius,weight,limit=enemyLimitAt(from)){
    this.pathsBuilt++;const start=this.findFree(from,radius,limit),target=this.findFree(goal,radius,limit);
    if(distance(start,target)<6&&this.segmentClear(start,target,radius+.025))return [target];
    const nodes=this.grid(radius,limit),{mask,offsets,costs}=linksOf(nodes);
    let memo=weightMemos.get(nodes);if(!memo||memo.weight!==weight){memo={weight,values:new Float32Array(nodes.length).fill(Number.NaN)};weightMemos.set(nodes,memo);}
    const values=memo.values,at=i=>{let w=values[i];if(w!==w){w=Math.max(1,weight(nodes[i].x,nodes[i].z)||1);values[i]=w;}return w;};
    const nearest=p=>{let best=-1,cost=Infinity;for(let i=0;i<nodes.length;i++)if(nodes[i].free){const d=distance(p,nodes[i]);if(d<cost&&this.segmentClear(p,nodes[i],radius)){best=i;cost=d;}}return best;};
    const s=nearest(start),g=nearest(target);if(s<0||g<0)return [];
    const scores=new Float64Array(nodes.length);scores.fill(Infinity);scores[s]=0;
    const parents=new Int32Array(nodes.length);parents.fill(-1);const closed=new Uint8Array(nodes.length),open=[{i:s,f:distance(start,target)}];
    while(open.length){
      open.sort((a,b)=>b.f-a.f);const {i}=open.pop();if(closed[i])continue;closed[i]=1;
      if(i===g){const route=[target];for(let j=g;j>=0;j=parents[j])route.unshift(nodes[j]);return route;}
      for(let bits=mask[i],d=0;d<8;d++){if(!(bits&(1<<d)))continue;const j=i+offsets[d],next=scores[i]+costs[d]*.5*(at(i)+at(j));if(next>=scores[j])continue;scores[j]=next;parents[j]=i;open.push({i:j,f:next+distance(nodes[j],target)});}
    }
    return [];
  }
  steer(from,goal,radius,cache,dt,limit=enemyLimitAt(from)){
    if(this.segmentClear(from,goal,radius+.03)){cache.route=null;return goal;}
    cache.age=(cache.age??0)+dt;
    if(!cache.route||cache.age>.65||distance(goal,cache.goal)>.8){cache.route=this.path(from,goal,radius,limit);cache.goal={x:goal.x,z:goal.z};cache.age=0;}
    const route=cache.route;
    while(route.length>1&&(distance(from,route[0])<.25||this.segmentClear(from,route[1],radius+.02)))route.shift();
    return route[0]??from;
  }
  inspect(){return {obstacles:this.obstacles,pathsBuilt:this.pathsBuilt};}
}
