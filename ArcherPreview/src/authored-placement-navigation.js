import {GRID_DIRECTIONS,linksOf,setLinks} from './navigation.js';

const CELL=4;

// Route grids span the whole map (79,524 cells on the plains: about 0.4 s each
// on a PC, seconds on a phone). The map warms them while loading, but an
// authored overlay replaces the navigator, and its empty grid cache used to be
// filled by the first detour search of a fight (phone record 2026-11-19: 0.6 s
// and 3.7 s freezes inside the monster update). An overlay changes a handful
// of solids, so its grids are the base grids with only the cells those solids
// can reach decided again: same node order, neighbour order and edge costs as
// ArenaNavigation.grid builds.
// Works one out in steps (a few cells each); returns its nodes, or null if it cannot be made from the base's.
function* gridSteps(key,source,navigation,changed,onlyRemoved){
 const [radius,limit]=key.split(':').map(Number),n=Math.round(Math.sqrt(source.length));
 if(!Number.isFinite(radius)||!Number.isFinite(limit)||n<3||n*n!==source.length)return null;
 const step=source[1].x-source[0].x,origin=source[0].x,baseLinks=linksOf(source);if(!(step>0)||!baseLinks)return null;
 const nodes=source.slice(),decide=new Set(),connect=new Set();
 const mark=(flags,obstacle,reach)=>{
  const x0=Math.max(0,Math.floor((obstacle.x-reach-origin)/step)),x1=Math.min(n-1,Math.ceil((obstacle.x+reach-origin)/step)),z0=Math.max(0,Math.floor((obstacle.z-reach-origin)/step)),z1=Math.min(n-1,Math.ceil((obstacle.z+reach-origin)/step));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)flags.add(z*n+x);
 };
 for(const obstacle of changed){
  // The navigator's own index treats a solid as reaching radius + 1.5 m.
  const reach=(obstacle.radius??0)+1.5+radius+.1;
  if(!Number.isFinite(obstacle.x)||!Number.isFinite(obstacle.z)||!Number.isFinite(reach))return null;
  mark(decide,obstacle,reach);mark(connect,obstacle,reach+step);
 }
 yield;let done=0;
 // Untouched cells stay the base grid's own (read-only) nodes; only the cells
 // decided again get nodes of their own.
 for(const i of decide){if((++done&31)===0)yield;const node=source[i];if(onlyRemoved&&node.free)continue;const free=navigation.free(node,radius+.035,limit);if(free!==node.free)nodes[i]={x:node.x,z:node.z,free};}
 const links={...baseLinks,mask:baseLinks.mask.slice()};
 for(const i of connect){
  if((++done&15)===0)yield;
  const node=nodes[i],x=i%n,z=(i-x)/n;let bits=onlyRemoved?baseLinks.mask[i]:0;
  if(node.free)for(let d=0;d<8;d++){
   if(bits&(1<<d))continue;
   const xx=x+GRID_DIRECTIONS[d][0],zz=z+GRID_DIRECTIONS[d][1],j=zz*n+xx;if(xx<0||xx>=n||zz<0||zz>=n||!nodes[j].free)continue;
   if(navigation.segmentClear(node,nodes[j],radius+.025))bits|=1<<d;
  }
  links.mask[i]=bits;
 }
 return setLinks(nodes,links);
}
const whole=steps=>{let step;do step=steps.next();while(!step.done);return step.value;};
export function deriveRouteGrids(base,navigation,changed,onlyRemoved=false){
 for(const [key,source]of base.grids??[]){const nodes=whole(gridSteps(key,source,navigation,changed,onlyRemoved));if(nodes)navigation.grids.set(key,nodes);}
}
// At the start of a visit nobody searches a way before the menu stands, and the three grids of the plains took 80 to 110 ms of every start on a PC and some 350 on a phone (2026-12-30). So there each is worked out when it is asked for, or, once the menu
// stands, a little in every picture (some(), main.js): a fight finds them ready as before. What the base's own grids are is asked then as well: they come from a worker and may be later than the overlay.
// Holds the base and the overlay it belongs to, which hold it: released with them.
export class GridsToCome extends Map{
 constructor(base,navigation,changed,onlyRemoved){super();Object.assign(this,{base,navigation,changed,onlyRemoved,begun:new Map(),tried:new Set()});}
 steps(key){let steps=this.begun.get(key);if(!steps){const source=this.base.grids?.get(key);if(!source)return null;this.begun.set(key,steps=gridSteps(key,source,this.navigation,this.changed,this.onlyRemoved));}return steps;}
 end(key,nodes){this.begun.delete(key);this.tried.add(key);if(nodes)super.set(key,nodes);}
 come(key){if(super.has(key)||this.tried.has(key))return;const steps=this.steps(key);if(steps)this.end(key,whole(steps));}
 due(){for(const key of this.base.grids?.keys()??[])if(!super.has(key)&&!this.tried.has(key))return key;return null;}
 all(){for(let key;(key=this.due())!==null;)this.come(key);return this;}
 /** Goes on with what nobody has asked for yet, for `ms`; true while there is more. */
 some(ms=2,now=()=>performance.now()){const from=now();for(let key;(key=this.due())!==null;){const steps=this.steps(key);let step;do step=steps.next();while(!step.done&&now()-from<ms);if(step.done)this.end(key,step.value);if(now()-from>=ms)break;}return this.due()!==null;}
 has(key){this.come(key);return super.has(key);}
 get(key){this.come(key);return super.get(key);}
 get size(){this.all();return super.size;}
 keys(){this.all();return super.keys();}
 values(){this.all();return super.values();}
 entries(){this.all();return super.entries();}
 forEach(...args){this.all();return super.forEach(...args);}
 [Symbol.iterator](){return this.entries();}
}

// Inherit every original navigator method, including cave baked clearance.
// Only owned obstacle/index/path-cache fields change on a COMMIT. Eligible
// source colliders can be replaced by exact ID; baked clearance stays intact.
// later: the route grids when somebody asks for them (GridsToCome).
export function createAuthoredPlacementNavigation(base,obstacles,revision,{removedIds=[],force=false,resetRoutes=false,addedGridBuilder=null,later=false}={}){
 const removed=new Set(removedIds);if(!obstacles.length&&!removed.size&&!force)return resetRoutes?invalidateCachedRoutes(Object.create(base),base,revision):base;
 const removedObstacles=[],retained=base.obstacles.filter(obstacle=>{if(!removed.has(obstacle.id))return true;removedObstacles.push(obstacle);return false;}),navigation=Object.create(base);navigation.obstacles=[...retained,...obstacles];navigation.grids=new Map();navigation.routeCells=null;navigation.gridMetadata=new WeakMap();navigation.pathsBuilt=base.pathsBuilt??0;
 if(base.cells&&!obstacles.length&&removed.size){
  // Removing solids preserves every surviving index entry and its relative order.
  navigation.cells=new Map(base.cells);
  for(const o of removedObstacles){const span=o.radius+1.5;
   for(let x=Math.floor((o.x-span)/CELL);x<=Math.floor((o.x+span)/CELL);x++)for(let z=Math.floor((o.z-span)/CELL);z<=Math.floor((o.z+span)/CELL);z++){
    const key=x+':'+z,bucket=navigation.cells.get(key);if(!bucket)continue;
    const kept=bucket.filter(other=>!removed.has(other.id));if(kept.length)navigation.cells.set(key,kept);else navigation.cells.delete(key);
   }
  }
 }else if(base.cells){
  navigation.cells=removed.size?new Map():new Map(base.cells);navigation.obstacleCells=new WeakMap();navigation.segmentCellPruningSafe=base.segmentCellPruningSafe;
  let nextOrder=retained.length;
  if(!removed.size)for(const obstacle of retained){const metadata=base.obstacleCells?.get(obstacle);if(metadata){navigation.obstacleCells.set(obstacle,metadata);nextOrder=Math.max(nextOrder,metadata.order+1);}}
  for(const [index,obstacle]of (removed.size?navigation.obstacles:obstacles).entries()){
   const extent=obstacle.radius+1.5,minX=Math.floor((obstacle.x-extent)/CELL),minZ=Math.floor((obstacle.z-extent)/CELL);
   navigation.obstacleCells.set(obstacle,{x:minX,z:minZ,order:removed.size?index:nextOrder+index});
   for(let x=minX;x<=Math.floor((obstacle.x+extent)/CELL);x++)for(let z=minZ;z<=Math.floor((obstacle.z+extent)/CELL);z++){
    const key=`${x}:${z}`;navigation.cells.set(key,[...(navigation.cells.get(key)??[]),obstacle]);
   }
  }
 }
 // A cave clearance edit changes free space everywhere; those grids are rebuilt on demand.
 if(!force){
  if(addedGridBuilder&&!removed.size)addedGridBuilder(base,navigation,obstacles);
  else if(later)navigation.grids=new GridsToCome(base,navigation,[...obstacles,...removedObstacles],!obstacles.length);
  else deriveRouteGrids(base,navigation,[...obstacles,...removedObstacles],!obstacles.length);
 }
 return invalidateCachedRoutes(navigation,base,revision);
}

const originalSteer=new WeakMap();
function invalidateCachedRoutes(navigation,base,revision){
 const steer=originalSteer.get(base.steer)??base.steer;
 const routeRevisions=new WeakMap();
 navigation.steer=function(from,goal,radius,cache,dt,limit){
  if(cache&&routeRevisions.get(cache)!==revision){cache.route=null;cache.age=Infinity;routeRevisions.set(cache,revision);}
  return steer.call(this,from,goal,radius,cache,dt,limit);
 };
 originalSteer.set(navigation.steer,steer);
 return navigation;
}
