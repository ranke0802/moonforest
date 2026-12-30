// The new cave (?cave=new, src/v03/cave-new): one walks through all of it without falling, sticking or looking into rock; everything the game puts there can be reached; what is shut opens when it should.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.MOONFOREST_CAVE='new';
const {NullEngine,Scene,ArcRotateCamera,Vector3}=await import('@babylonjs/core');
const {CAVE_NEW}=await import('../src/v03/cave-new/switch.js');
const {WAYS,ROOMS,BARS,STONES,PILLARS,FIXED}=await import('../src/v03/cave-new/plan.js');
const {stonesGeometry,barGeometry}=await import('../src/v03/cave-new/gems.js');
const {fields,at}=await import('../src/v03/cave-new/fields.js');
const {columnAt,rockAt}=await import('../src/v03/cave-new/rock.js');
const {prepareNewCave,newCave}=await import('../src/v03/cave-new/ready.js');
const {createCaveDoors,SHUT_BODIES,pastBar}=await import('../src/v03/cave-new/doors.js');
const {WAY_OUT}=await import('../src/v03/cave-new/way-out.js');
const {GIVE,givesWay}=await import('../src/v03/cave-new/give-way.js');
const places=await import('../src/v03/cave-new/places.js');
const {REVIEW_PLACES}=await import('../src/v03/cave-new/review.js');
const {CaveNavigation}=await import('../src/witch-cave-navigation.js');
const {caveObstacles,CAVE_ENTRY,CAVE_BOSS,CAVE_PLACEMENTS,CAVE_WATERFALLS,caveFlowRows}=await import('../src/cave-layout.js');
const {createWitchCaveTerrain}=await import('../src/cave-terrain.js');
const {CaveCameraGuard,caveCameraBlocked}=await import('../src/witch-cave-camera.js');
const {CAVE_SPAWN,CAVE_RADIUS,MAP_PORTALS,mapPortals}=await import('../src/map-route.js');
const {CAVE_GATE}=await import('../src/v03/cave-gate.js');
const {CAVE_DUNGEON_CLUES}=await import('../src/v03/cave-dungeon.js');
const {CHAPTER_CAMPS}=await import('../src/v03/chapter-wildlife.js');
const {ACTOR_DEFINITIONS,validateActorSpawn}=await import('../src/actor-definitions.js'),{BEAR_V02_SIZE}=await import('../src/bear-size.js'),{regularWolfSize}=await import('../src/regular-wolf-spec.js'),{setWorldCharacter}=await import('../src/world-limits.js');
const {DEPTH_ROOMS}=await import('../src/v03/cave-depths.js');
const {SUPPRESSORS}=await import('../src/v03/suppressor.js');
const {CAVE_BREACH}=await import('../src/v03/data/destructibles.js');
const {ELENA_SANCTUARY_WAYPOINT}=await import('../src/map-waypoints.js');
const {struckRock,stoneAt}=await import('../src/v03/cave-new/struck.js'),{floorClearance}=await import('../src/v03/cave-new/walls.js');
const {createSceneryStrikes,castSceneryRay,findSceneryHook}=await import('../src/scenery-strikes.js');

const BODY=.34,terrain=createWitchCaveTerrain(),open=new CaveNavigation(caveObstacles()),made=await prepareNewCave({worker:false});
const gateBox=()=>({id:'gate',shape:'box',x:CAVE_GATE.x,z:CAVE_GATE.z,yaw:CAVE_GATE.yaw,halfWidth:CAVE_GATE.halfWidth,halfDepth:CAVE_GATE.halfDepth,radius:Math.hypot(CAVE_GATE.halfWidth,CAVE_GATE.halfDepth),height:3});
const wallBox=()=>({id:'breach',shape:'box',x:CAVE_BREACH.x,z:CAVE_BREACH.z,yaw:CAVE_BREACH.yaw,halfWidth:CAVE_BREACH.footprint[0]/2,halfDepth:CAVE_BREACH.footprint[1]/2,radius:3,height:3});
const length=(from,path)=>path.reduce((sum,p,i)=>sum+Math.hypot(p.x-(path[i-1]??from).x,p.z-(path[i-1]??from).z),0);
const reaches=(nav,from,to,near=.9)=>{const path=nav.path(from,{x:to.x,z:to.z},BODY,CAVE_RADIUS),end=path?.at(-1);return end&&Math.hypot(end.x-to.x,end.z-to.z)<=near?length(from,path):null;};

test('the page has the new cave, grown whole: a skin without holes, the same everywhere',()=>{
 assert.equal(CAVE_NEW,true);assert.deepEqual([CAVE_ENTRY.x,CAVE_ENTRY.z],[CAVE_SPAWN.x,CAVE_SPAWN.z]);
 const rock=made.rock,edges=new Map(),idx=rock.indices;let own=0;
 for(let t=0;t<idx.length;t+=3){if(idx[t]>=rock.own)continue;own++;for(let k=0;k<3;k++){const a=idx[t+k],b=idx[t+(k+1)%3],key=a<b?a*4194304+b:b*4194304+a;edges.set(key,(edges.get(key)??0)+(a<b?1:-1));}}
 assert.ok(own>120000&&own<230000,'triangles of the rock '+own);
 // Every edge has a face on both sides, turned the same way: no hole. (Only the frame of the lattice itself is open, far from any way.)
 let holes=0;for(const [key,n] of edges){if(n===0)continue;const a=Math.floor(key/4194304),x=rock.positions[a*3],y=rock.positions[a*3+1],z=rock.positions[a*3+2];if(y<-2.4||x<-55||x>66||z<-55||z>59||y>32.6)continue;if(at(fields().air,x,z)<.6)holes++;}
 assert.equal(holes,0,'open edges beside a way: '+holes);
 for(const part of [rock,made.floor,made.stones,...made.plug])for(const name of ['positions','normals']){let bad=0;for(const v of part[name])if(!Number.isFinite(v))bad++;assert.equal(bad,0,name);}
});
test('every piece of the skin is seen from outside, and shaded as it lies: the floor on its slopes, each root, each stone',()=>{
 // (found on 31 Dec 2026: the floor leaned the other way north and south, so its light broke off where the rock comes through it; and the roots were wound inside out, gutters instead of roots)
 const lean=(g,i)=>{const {positions:P,normals:N,indices:I}=g,a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=vy*uz-vz*uy,y=vz*ux-vx*uz,z=vx*uy-vy*ux,l=Math.sqrt(x*x+y*y+z*z);if(l<1e-10)return null;let d=0;for(const k of [a,b,c])d+=x*N[k]+y*N[k+1]+z*N[k+2];return d/3/l;};
 const floor=made.floor;let least=1,sum=0,n=0;for(let i=0;i<floor.indices.length;i+=3){if(floor.indices[i]>=floor.steps)continue;const d=lean(floor,i);least=Math.min(least,d);sum+=d;n++;}assert.ok(n>15000&&least>.95&&sum/n>.999,`floor: at least ${least.toFixed(3)}, on the whole ${(sum/n).toFixed(4)}`);
 for(const [name,g] of [['rock',made.rock],['steps',{...floor,from:floor.steps}],['stones',made.stones],...made.plug.map((p,i)=>['fall '+i,p])]){
  const count=g.positions.length/3,up=new Int32Array(count);for(let i=0;i<count;i++)up[i]=i;const find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;};
  for(let i=0;i<g.indices.length;i+=3){const a=find(g.indices[i]);up[find(g.indices[i+1])]=a;up[find(g.indices[i+2])]=a;}
  const pieces=new Map();for(let i=0;i<g.indices.length;i+=3){if(g.indices[i]<(g.from??0))continue;const d=lean(g,i);if(d===null)continue;const k=find(g.indices[i]),r=pieces.get(k)??pieces.set(k,[0,0,i]).get(k);r[0]++;if(d<0)r[1]++;}
  for(const [all,away,i] of pieces.values())if(all>8)assert.ok(away<=all*.3,`${name}: a piece of ${all} triangles, ${away} of them inside out, at ${[0,1,2].map(k=>g.positions[g.indices[i]*3+k].toFixed(1))}`);
 }
});

test('along every way of the plan, in its middle and along both sides, a body walks through and never stands in rock',()=>{
 const c={};
 for(const way of WAYS)for(const side of [0,-1,1]){
  const line=way.line.map(([x,z,,r],i,l)=>{const a=l[Math.max(0,i-1)],b=l[Math.min(l.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)||1,o=side*Math.max(0,r-1.4);return {x:x-dz/n*o,z:z+dx/n*o};});
  let p=open.findFree(line[0],BODY,CAVE_RADIUS),y=terrain.heightAt(p.x,p.z),steps=0;
  for(let i=1;i<line.length;i++){
   const goal=line[i],start=Math.hypot(goal.x-p.x,goal.z-p.z);let left=start,still=0;
   while(left>.3&&still<20){
    const s=.075/left,q=open.move(p,{x:p.x+(goal.x-p.x)*s,z:p.z+(goal.z-p.z)*s},BODY,CAVE_RADIUS),went=Math.hypot(q.x-p.x,q.z-p.z),h=terrain.heightAt(q.x,q.z);
    if(went>.03)assert.ok(Math.abs(h-y)/went<.9,`${way.id} ${side}: steep ${((h-y)/went).toFixed(2)} at ${q.x.toFixed(1)},${q.z.toFixed(1)}`);
    y=h;p={x:q.x,z:q.z};const now=Math.hypot(goal.x-p.x,goal.z-p.z);still=now>left-.01?still+1:0;left=now;
    if(++steps%8===0){columnAt(p.x,p.z,c);for(const up of [.35,1,1.7])assert.ok(rockAt(c,h+up)>.12,`${way.id} ${side}: in rock ${rockAt(c,h+up).toFixed(2)} at ${p.x.toFixed(1)},${p.z.toFixed(1)} +${up}`);assert.ok(rockAt(c,h+.14)>0,`${way.id}: rock over the feet at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);}
   }
   // A pillar or a thing in the way: round it.
   if(left>.3){const path=open.path(p,goal,BODY,CAVE_RADIUS),end=path?.at(-1);assert.ok(end&&Math.hypot(end.x-goal.x,end.z-goal.z)<1.3,`${way.id} ${side}: stuck at ${p.x.toFixed(1)},${p.z.toFixed(1)} before ${goal.x.toFixed(1)},${goal.z.toFixed(1)}`);p={x:end.x,z:end.z};y=terrain.heightAt(p.x,p.z);}
  }
 }
});

test('the lens never ends in rock and never looks at her through rock, whichever way it is turned',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>engine.dispose());
 const camera=new ArcRotateCamera('lens',0,1.18,4.8,Vector3.Zero(),scene),world={scene,camera,terrain,cave:true},guard=new CaveCameraGuard(world),c={};camera.lowerRadiusLimit=1;camera.upperRadiusLimit=82;let near=0,all=0;
 for(const way of WAYS)for(let i=1;i<way.line.length;i++){
  const a=way.line[i-1],b=way.line[i],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/2.2));
  for(let k=0;k<n;k++){const p=open.findFree({x:a[0]+(b[0]-a[0])*k/n,z:a[1]+(b[1]-a[1])*k/n},BODY,CAVE_RADIUS),h=terrain.heightAt(p.x,p.z);
   for(const [beta,radius] of [[1.18,4.8],[1.42,6.5],[1.05,11]])for(let turn=0;turn<8;turn++){
    camera.target.set(p.x,h+1.55,p.z);camera.alpha=turn*Math.PI/4+.2;camera.beta=beta;camera.radius=radius;guard.follow(new Vector3(p.x,h+1.55,p.z),1/60,{snap:true});guard.beginFrame();
    const e=camera.globalPosition,r=guard.effectiveRadius,where=`${way.id} ${p.x.toFixed(1)},${p.z.toFixed(1)} turn ${turn} beta ${beta}: ${r.toFixed(2)} of ${radius}`;all++;if(r<2.2)near++;
    for(let s=1;s<=8;s++){const q=s/8,x=p.x+(e.x-p.x)*q,yy=h+1.55+(e.y-h-1.55)*q,z=p.z+(e.z-p.z)*q;columnAt(x,z,c);assert.ok(rockAt(c,yy)>-.02,where+' rock at '+q);}
    guard.endFrame();
   }}
 }
 assert.ok(all>2500);assert.ok(near/all<.02,'a lens nearer than 2.2 m in '+(near/all*100).toFixed(1)+' % of all directions');
});

// Every triangle that is drawn (rock, slabs, columns, dripstone, roots, things people left, mana stones), not the fields the lens itself asks: on 2026-12-30 a slab of the mouth, which the fields knew nothing of, hid half of the
// first picture of the cave. Whoever adds a body to the skin is caught here.
function between(){
 const r=made.rock,g=made.stones,P=new Float32Array(r.positions.length+g.positions.length),I=new Uint32Array(r.indices.length+g.indices.length),S=.8,O=[-58,-4,-58],D=[158,48,150],cells=new Map(),own=r.positions.length/3,cellOf=(v,a)=>Math.floor((v-O[a])/S);
 P.set(r.positions);P.set(g.positions,r.positions.length);I.set(r.indices);for(let i=0;i<g.indices.length;i++)I[r.indices.length+i]=g.indices[i]+own;
 // dripstones and hanging roots give way (give-way.js): they are asked where the vertex program puts them for this lens and this place of hers, out of the very bytes it gets
 const soft=new Map(),metres=v=>v/255*GIVE.metres,sort=v=>v<own?r.way[v*4+3]:0,gives=v=>{const q=sort(v);return q===GIVE.hang||q===GIVE.root||q===GIVE.stand;},moved=v=>[P[v*3],P[v*3+1]+givesWay(P[v*3],P[v*3+1],P[v*3+2],metres(r.kind[v*4+2]),metres(r.kind[v*4+3])*(sort(v)===GIVE.stand?-1:1),soft.eye,soft.her),P[v*3+2]];
 for(let t=0;t<I.length;t+=3)if(gives(I[t]))for(const key of new Set([0,1,2].map(k=>Math.floor(P[I[t+k]*3]/2)*1000+Math.floor(P[I[t+k]*3+2]/2)))){const l=soft.get(key);l?l.push(t):soft.set(key,[t]);}
 const near=(ax,ay,az,her)=>{soft.eye=[ax,ay,az];soft.her=her;const n=Math.ceil(Math.hypot(her[0]-ax,her[2]-az))+1,seen=new Set(),out=[];for(let i=0;i<=n;i++)for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const t of soft.get((Math.floor((ax+(her[0]-ax)*i/n)/2)+u)*1000+Math.floor((az+(her[2]-az)*i/n)/2)+v)??[])if(!seen.has(t)){seen.add(t);out.push([I[t],moved(I[t]),moved(I[t+1]),moved(I[t+2])]);}return out;};
 for(let t=0;t<I.length;t+=3){if(gives(I[t]))continue;const lo=[],hi=[];for(let a=0;a<3;a++){const x=P[I[t]*3+a],y=P[I[t+1]*3+a],z=P[I[t+2]*3+a];lo[a]=Math.max(0,cellOf(Math.min(x,y,z),a));hi[a]=Math.min(D[a]-1,cellOf(Math.max(x,y,z),a));}
  for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++)for(let k=lo[2];k<=hi[2];k++){const id=i+D[0]*(j+D[1]*k),l=cells.get(id);l?l.push(t):cells.set(id,[t]);}}
 // the first triangle on the way from the lens to a point of her, or -1; her: where she is (1.05 m over the ground), for what gives way
 const first=(ax,ay,az,bx,by,bz,hanging)=>{
  for(const [v,A,B,C] of hanging){const dx=bx-ax,dy=by-ay,dz=bz-az,ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2],px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,det=ux*px+uy*py+uz*pz;if(Math.abs(det)<1e-9)continue;const tx=ax-A[0],ty=ay-A[1],tz=az-A[2],u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux,q=(dx*qx+dy*qy+dz*qz)/det;if(q<0||u+q>1)continue;const w=(vx*qx+vy*qy+vz*qz)/det;if(w>.01&&w<.97)return v;}
  const dx=bx-ax,dy=by-ay,dz=bz-az,n=Math.ceil(Math.hypot(dx,dy,dz)/(S*.4));let last=-1;
  for(let s=0;s<=n;s++){const f=s/n,i=cellOf(ax+dx*f,0),j=cellOf(ay+dy*f,1),k=cellOf(az+dz*f,2),id=i+D[0]*(j+D[1]*k);if(id===last)continue;last=id;const list=cells.get(id);if(!list)continue;
   for(const t of list){const A=I[t]*3,B=I[t+1]*3,C=I[t+2]*3,ux=P[B]-P[A],uy=P[B+1]-P[A+1],uz=P[B+2]-P[A+2],vx=P[C]-P[A],vy=P[C+1]-P[A+1],vz=P[C+2]-P[A+2],px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,det=ux*px+uy*py+uz*pz;if(Math.abs(det)<1e-9)continue;
    const tx=ax-P[A],ty=ay-P[A+1],tz=az-P[A+2],u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux,v=(dx*qx+dy*qy+dz*qz)/det;if(v<0||u+v>1)continue;const w=(vx*qx+vy*qy+vz*qz)/det;if(w>.01&&w<.97)return I[t];}}
  return -1;
 };
 return {first,near,soft};
}
test('nothing the cave draws stands between the lens and her: at the start, in every room, on every way, near and far, from low and from above',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>engine.dispose());const camera=new ArcRotateCamera('lens',0,1.18,4.8,Vector3.Zero(),scene),world={scene,camera,terrain,cave:true},guard=new CaveCameraGuard(world),{first,near,soft}=between(),gem=made.rock.positions.length/3;
 const look=(x,z,alpha,beta,radius)=>{
  const h=terrain.heightAt(x,z);camera.target.set(x,h+1.55,z);camera.alpha=alpha;camera.beta=beta;camera.radius=radius;guard.follow(new Vector3(x,h+1.55,z),1/60,{snap:true});guard.beginFrame();const e=camera.globalPosition.clone();guard.endFrame();
  const dx=x-e.x,dz=z-e.z,l=Math.hypot(dx,dz)||1,ex=-dz/l*.2,ez=dx/l*.2,what=[],hanging=near(e.x,e.y,e.z,[x,h+1.05,z]);for(const [up,side] of [[1.62,0],[1.25,0],[.85,0],[1.38,1],[1.38,-1]]){const v=first(e.x,e.y,e.z,x+ex*side,h+up,z+ez*side,hanging);if(v>=0)what.push(v);}return what;};
 const places=[...REVIEW_PLACES,{name:'start',x:CAVE_SPAWN.x,z:CAVE_SPAWN.z,look:[CAVE_BOSS.x,CAVE_BOSS.z]}];
 for(const p of places){const free=open.findFree({x:p.x,z:p.z},BODY,CAVE_RADIUS);assert.ok(Math.hypot(free.x-p.x,free.z-p.z)<.05,p.name+' is not free');assert.deepEqual(look(p.x,p.z,Math.atan2(p.z-p.look[1],p.x-p.look[0]),p.beta??1.22,p.radius??9.5),[],'something stands before her: '+p.name);}
 let all=0,hidden=0;const solid=[];
 for(const way of WAYS)for(let i=1;i<way.line.length;i++){const a=way.line[i-1],b=way.line[i],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/2.6));
  for(let k=0;k<n;k++){const p=open.findFree({x:a[0]+(b[0]-a[0])*k/n,z:a[1]+(b[1]-a[1])*k/n},BODY,CAVE_RADIUS);
   for(const [beta,radius] of [[1.22,9.5],[1.0,9.5],[1.3,4.8]])for(let turn=0;turn<12;turn++){const what=look(p.x,p.z,turn*Math.PI/6+.13,beta,radius);all++;if(what.length<3)continue;hidden++;
    solid.push(`${way.id} ${p.x.toFixed(1)},${p.z.toFixed(1)} turn ${turn} beta ${beta}: ${what[0]>=gem?'crystal':what[0]<made.rock.own?'rock':'thing'}`);}}}
 // nothing may hide her, nor what hangs from the roof: that draws back
 assert.deepEqual(solid,[]);assert.ok(all>2500);assert.ok(soft.size>100,'nothing in the skin says that it gives way');t.diagnostic(`${hidden} of ${all} looks with something before her`);
});
test('what draws back does so softly, only as far as it is in the way, and comes back',()=>{
 // a dripstone of 5 m half way between the lens and her, its root 7 m up: its tip hangs 2 m over the ground, the line to her head passes at 2.9
 const eye=[0,4,-6],her=[0,1.05,0],go=(x,z,deep,root=7,e=eye)=>givesWay(x,root-deep,z,deep,5,e,her),tip=go(0,-3,5);assert.ok(tip>4.8&&tip<=5,'its tip goes up to the roof: '+tip);assert.equal(go(0,-3,0),0,'its root stays');
 assert.equal(go(GIVE.far,-3,5),0,'one beside the line hangs as it did');assert.equal(go(0,-3,5,9),0,'one that ends over the line too');assert.equal(go(0,3,5),0,'and one behind her');
 let last=null,most=0;for(let x=-2;x<=2;x+=.02){const y=go(x,-3,5);if(last!==null)most=Math.max(most,Math.abs(y-last));last=y;}assert.ok(most<.14,'2 cm of the lens move it '+most.toFixed(2)+' m');
 assert.ok(givesWay(0,3,-3,3,-3,eye,her)<-2.8,'what stands on the ground goes down');
});

test('whatever the game puts into the cave stands on its floor, free of rock, and can be reached from the entrance',()=>{
 const from={...CAVE_ENTRY},rows=[
  ['the door',MAP_PORTALS['witch-cave'],3],['the dawn gap',places.DAWN_EXIT,2.5],['the way stone by the altar',ELENA_SANCTUARY_WAYPOINT.position,.6],['the saint',{x:29,z:-25.5},.6],
  ['winch',{x:CAVE_GATE.winch.x,z:CAVE_GATE.winch.z},CAVE_GATE.reach],['small suppressor',SUPPRESSORS.small,2.2],['great suppressor',SUPPRESSORS.great,3],
  ...CAVE_DUNGEON_CLUES.map(clue=>['relic '+clue.id,clue,1.6]),...places.CHESTS.map(([id,x,z])=>['chest '+id,{x,z},1.5]),
  ...CHAPTER_CAMPS['witch-cave'].map(row=>['camp '+row.id,row,.8]),...Object.entries(DEPTH_ROOMS).map(([id,room])=>['depths '+id,room,1.2]),
 ];
 for(const [name,spot,near] of rows){const walk=reaches(open,from,spot,near);assert.ok(walk!==null,name+' cannot be reached');}
 // The game's own rule lets each of them in, with the room its body takes there (a bear of three metres: .896; on 30 December he was missing, because this line asked for .7).
 const room={'corrupted-bear':[ACTOR_DEFINITIONS['guardian-bear.standard'],BEAR_V02_SIZE.radius],'corrupted-wolf':[ACTOR_DEFINITIONS['guardian-bear.standard'],regularWolfSize('gray-wolf').radius]};
 setWorldCharacter('warrior-v5');for(const row of CHAPTER_CAMPS['witch-cave']){
  const [definition,radius]=room[row.kind]??[ACTOR_DEFINITIONS['guardian-bear.standard'],.7],let_in=validateActorSpawn({...definition,collider:{...definition.collider,radius}},{mapId:'witch-cave',navigation:open},{position:{x:row.x,y:0,z:row.z},player:{position:{x:0,y:0,z:0}}});
  assert.equal(let_in.valid,true,row.id+': '+let_in.reason);
 }
 // What stands there stands on the ground (its foot no more than a hand off it) and not in the way in.
 const c={};for(const p of CAVE_PLACEMENTS){if(p.elevation===undefined)continue;columnAt(p.x,p.z,c);if(p.kind!=='rock')assert.ok(rockAt(c,p.elevation+.4)>.08,p.id+' stands in rock');assert.ok(Math.abs(p.elevation-terrain.heightAt(p.x,p.z))<.32,p.id+' stands '+(p.elevation-terrain.heightAt(p.x,p.z)).toFixed(2)+' m off the floor');}
 assert.ok(open.free(CAVE_ENTRY,BODY,CAVE_RADIUS));
 // The circle she is fought in, and the place where everything is told, are as they were.
 assert.deepEqual([CAVE_BOSS.x,CAVE_BOSS.z,CAVE_BOSS.r,CAVE_BOSS.height],[29,-30,14,6]);const altar=CAVE_PLACEMENTS.find(p=>p.asset==='cave-15-resurrection-altar');assert.deepEqual([altar.x,altar.z,altar.elevation,altar.scale],[FIXED.altar.x,FIXED.altar.z,6,1.25]);
 for(let a=0;a<48;a++)for(const r of [4,9,13.4]){const x=29+Math.cos(a/48*6.2832)*r,z=-30+Math.sin(a/48*6.2832)*r;assert.ok(Math.abs(terrain.heightAt(x,z)-6)<.03,'the arena is flat at '+x.toFixed(1)+','+z.toFixed(1));}
});

test('the way is as long as planned, the back stair and the dawn gap shorten it, and no way crosses water',()=>{
 const shut=new CaveNavigation([...caveObstacles(),gateBox(),wallBox(),...Object.values(SHUT_BODIES).filter(b=>/dawn/.test(b.id))]),first=reaches(shut,CAVE_ENTRY,ELENA_SANCTUARY_WAYPOINT.position),short=reaches(open,CAVE_ENTRY,ELENA_SANCTUARY_WAYPOINT.position),out=reaches(open,{x:29,z:-25.5},places.DAWN_EXIT,2.6),back=reaches(open,{x:29,z:-25.5},MAP_PORTALS['witch-cave'],3);
 assert.ok(first>205&&first<255,'the first way '+first);assert.ok(short<100,'by the back stair '+short);assert.ok(out<50&&out<back*.6,'out by the dawn gap '+out+', by the mouth '+back);
 assert.equal(reaches(shut,{x:29,z:-25.5},places.DAWN_EXIT,2.6),null,'the gap is shut before');
 // Every fall comes down to its pool: without that row the painted water (look/water-cave.js) could not be made, and the whole lake was missing (seen on the author's PC, 30 Dec 2026).
 for(const f of CAVE_WATERFALLS){const rows=caveFlowRows(f);assert.ok(rows.every(row=>row.every(Number.isFinite)));assert.ok(rows.findIndex(row=>row[1]<=f.bottom+.02)>1,f.id+' never lands');}
});

// (30 Dec 2026: between the row on the cliff and the wall there were .58 m, and she is .576 wide. A finely meshed flood from one side of each door, no farther than 9 m from it, must not come out on the other.)
test('what is shut is shut: no gap beside the bars, the cracked wall, the fall of rock or a row of stones, not even for a body slimmer than hers',()=>{
 const doors=[gateBox(),wallBox(),...Object.values(SHUT_BODIES)],shut=new CaveNavigation([...caveObstacles(),...doors]),G=.08,R=9,N=Math.round(2*R/G);assert.equal(doors.length,6);
 for(const d of doors){const out=[Math.sin(d.yaw),Math.cos(d.yaw)],across=[Math.cos(d.yaw),-Math.sin(d.yaw)],fits=new Int8Array(N*N).fill(-1),x=k=>(Math.floor(k/N)+.5)*G-R,z=k=>(k%N+.5)*G-R;
  const free=k=>{if(fits[k]<0)fits[k]=Math.hypot(x(k),z(k))<R-G&&shut.free({x:d.x+x(k),z:d.z+z(k)},.24,CAVE_RADIUS)?1:0;return fits[k]===1;},cell=(u,v)=>Math.floor((across[0]*u+out[0]*v+R)/G)*N+Math.floor((across[1]*u+out[1]*v+R)/G);
  let start=-1;for(let k=0;k<40&&start<0;k++)for(const u of [0,1,-1,2,-2])if(start<0&&free(cell(u,d.halfDepth+.6+k*.1)))start=cell(u,d.halfDepth+.6+k*.1);assert.ok(start>=0,'floor before '+d.id);
  const seen=new Uint8Array(N*N),line=[start];seen[start]=1;for(let n=0;n<line.length;n++){const k=line[n],v=x(k)*out[0]+z(k)*out[1],u=x(k)*across[0]+z(k)*across[1];
   assert.ok(v>-(d.halfDepth+.5)||Math.abs(u)>d.halfWidth+1,`a way past ${d.id} at ${(d.x+x(k)).toFixed(2)},${(d.z+z(k)).toFixed(2)}`);
   for(const q of [k+N,k-N,k+1,k-1])if(!seen[q]&&free(q)){seen[q]=1;line.push(q);}}
  assert.ok(line.length>200,d.id+': the flood ran '+line.length);}
});

// (30 Dec 2026: on the slope of the cliff the small ones round a great one hung a third of a metre in the air.)
test('no crystal hangs in the air: each one of the standing stones and of the rows is rooted in the ground, on a slope too',()=>{
 const ground=fields().height,bare=(geo,ox=0,oy=0,oz=0)=>{const P=geo.positions,U=geo.gem,out=[];for(let v=0;v+42<=P.length/3;v+=42){let x=0,z=0,most=-9;// one crystal: six sides of four points, six cut faces of three
  for(let i=v;i<v+42;i++)if(U[i*4+3]===0){x+=(P[i*3]+ox)/12;z+=(P[i*3+2]+oz)/12;most=Math.max(most,P[i*3+1]+oy-at(ground,P[i*3]+ox,P[i*3+2]+oz));}out.push({x,z,most});}return out;};
 const all=bare(stonesGeometry());for(const [x,z,,size] of STONES){const own=all.filter(c=>Math.hypot(c.x-x,c.z-z)<size*1.5);assert.ok(own.length>=25,'crystals at '+x+','+z+': '+own.length);for(const c of own)assert.ok(c.most<.02,`${(c.most*100).toFixed(0)} cm over the ground at ${c.x.toFixed(2)},${c.z.toFixed(2)}`);}
 for(const bar of BARS){const row=barGeometry(bar),own=bare(row,row.x,row.y,row.z);assert.ok(own.length>200);for(const c of own)assert.ok(c.most<.02,`row ${bar.id}: ${(c.most*100).toFixed(0)} cm over the ground at ${c.x.toFixed(2)},${c.z.toFixed(2)}`);}
});

// (31 Dec 2026: the old cave was made of placed rocks that each answered a blade; the new one is a single skin, and a sword went through it without a sound.)
test('the rock answers whoever strikes it: sparks, chips and a clang where the blade goes in, once a swing, and nothing in the open; the chain of light holds on to it',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>engine.dispose());const chips=[],heard=[],world={scene,terrain,navigation:open,mapId:'witch-cave',cave:true,caveRock:struckRock,placementRevision:0,v03:{surfaceImpact:(point,heavy,cracked,kind)=>chips.push({...point,heavy,kind})}},strikes=createSceneryStrikes(world,{play:id=>heard.push(id)});
 // the drawn skin in squares of a metre, to see how far from it a spark flies
 const P=made.rock.positions,squares=new Map();for(let i=0;i<P.length;i+=3){const key=Math.floor(P[i])*1000+Math.floor(P[i+2]);(squares.get(key)??squares.set(key,[]).get(key)).push(i);}
 const skin=p=>{let best=9;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const i of squares.get((Math.floor(p.x)+a)*1000+Math.floor(p.z)+b)??[])best=Math.min(best,Math.hypot(P[i]-p.x,P[i+1]-p.y,P[i+2]-p.z));return best;};
 let action=0,worst=0;const swing=(x,y,z,dx,dz,heavy=false)=>{const a=[x+dx*.25,y+1.15,z+dz*.25],b=[x+dx*1.45,y+1.25,z+dz*1.45];return {actionId:++action,contacts:[{window:{heavy},blade:[a,b],previous:[a,b]}]};};
 // One cut from where she stands, straight ahead: 'stone' exactly when the blade ends up in stone, and then with one burst of chips where it goes in.
 const cut=(x,z,dx,dz,what,heavy)=>{const y=terrain.heightAt(x,z),before=chips.length,s=swing(x,y,z,dx,dz,heavy),strike=()=>strikes.hit(s,'attack',{x,y,z},false,false,Math.atan2(dx,dz)),answer=strike();
  let least=9;for(let k=0;k<=60;k++){const u=.25+1.2*k/60;least=Math.min(least,stoneAt(x+dx*u,y+1.15+.1*k/60,z+dz*u,true));}
  if(answer===null){assert.ok(least>0,`${what}: the blade goes ${(-least).toFixed(2)} m into the stone and nothing answers`);assert.equal(chips.length,before);return null;}
  assert.equal(answer,'stone');assert.ok(least<=.02,what+': nothing was struck');assert.equal(chips.length,before+1);const p=chips.at(-1);assert.equal(p.kind,'rockChip');assert.equal(p.heavy,heavy);const u=(p.x-x)*dx+(p.z-z)*dz-.05;assert.ok(stoneAt(p.x,p.y,p.z)<=.02&&(u<.25||stoneAt(x+dx*u,p.y,z+dz*u)>-.02),`${what}: where the stone begins, not ${stoneAt(p.x,p.y,p.z).toFixed(2)} m from it`);
  assert.equal(strike(),null,'once a swing');assert.equal(chips.length,before+1);return p;};
 let walls=0,asked=0,thrown=0,held=0;for(const room of ROOMS.filter(r=>!r.cut))for(let k=0;k<24;k++){const dx=Math.sin(k/24*6.2832),dz=Math.cos(k/24*6.2832);let x=room.x,z=room.z;if(floorClearance(x,z)<3||!open.free({x,z},.6,CAVE_RADIUS))continue;
  const y=terrain.heightAt(x,z);if(stoneAt(x,y+1.2,z)>2)assert.equal(cut(x,z,dx,dz,'the middle of '+room.id,false),null);
  // the chain of light, thrown from there, finds the wall before it, and not what lies behind it (or nothing, where one looks forty metres through the open)
  if(stoneAt(x,y+1.3,z)>.5){thrown++;for(const exact of [true,false]){const hook=castSceneryRay(world,x,y+1.3,z,dx,0,dz,.4,40,{exact}),end=hook?hook.t-.1:40;for(let u=.5;u<end;u+=.2)assert.ok(stoneAt(x+dx*u,y+1.3,z+dz*u)>-.05,`${room.id} ${k}: stone at ${u.toFixed(1)} m, held at ${hook?.t.toFixed(1)}`);
   if(hook){held++;assert.equal(hook.material,'stone');const {t}=hook;assert.ok(stoneAt(hook.x,hook.y,hook.z)<=.02&&stoneAt(x+dx*(t-.05),y+1.3,z+dz*(t-.05))>-.02,`${room.id} ${k}: held where the stone begins`);}}}
  while(floorClearance(x,z)>.40&&Math.hypot(x-room.x,z-room.z)<20){x+=dx*.1;z+=dz*.1;}if(Math.hypot(x-room.x,z-room.z)>=20||!open.free({x,z},.289,CAVE_RADIUS))continue;asked++;
  const p=cut(x,z,dx,dz,`${room.id} ${k}`,k%2===1);if(p){walls++;const d=skin(p);worst=Math.max(worst,d);assert.ok(d<.75,`${room.id} ${k}: the drawn rock is ${d.toFixed(2)} m from the sparks`);}
 }
 // The walls lie a step behind the edge of the floor and few are within reach of a sword; what stands in the rooms is, all round.
 let bodies=0,answers=0;for(const o of caveObstacles().filter(o=>/^cavern-new-(?:pillar|boulder|drum|stone|vessel|cage)/.test(o.id)||PILLARS.some(p=>'cavern-new-'+p.id===o.id))){let any=false;for(let k=0;k<12;k++){const a=k/12*6.2832,dx=Math.sin(a),dz=Math.cos(a);let r=.2;while(r<4&&!open.free({x:o.x-dx*r,z:o.z-dz*r},.289,CAVE_RADIUS))r+=.05;if(r>(o.shape==='box'?Math.hypot(o.halfWidth,o.halfDepth):o.radius)+.36/* something else stands between */)continue;const up=terrain.heightAt(o.x-dx*r,o.z-dz*r)-terrain.heightAt(o.x,o.z);if(up<-.6||up+1.3>o.height/* the blade goes over it */)continue;any=true;if(cut(o.x-dx*r,o.z-dz*r,dx,dz,o.id+' '+k,false))answers++;else assert.fail(`${o.id} from ${k}: no answer at ${r.toFixed(2)} m`);}if(any)bodies++;}
 assert.ok(asked>60&&thrown>100&&held>thrown*1.8&&bodies>=8,`walls ${asked}, throws ${thrown} (held ${held}), bodies ${bodies}`);assert.equal(heard.filter(id=>id==='parry').length,walls+answers);t.diagnostic(`${walls} of ${asked} walls within reach of the blade, ${bodies} bodies struck ${answers} times; sparks at most ${worst.toFixed(2)} m from a corner of the drawn rock`);
 assert.equal(findSceneryHook({...world,caveRock:null},{x:-31,y:7.4,z:19},1,0),null,'(without it nothing is found)');assert.equal(findSceneryHook(world,{x:-31,y:7.4,z:19},0,-1,{range:30})?.material,'stone');strikes.dispose();
});

function visit(t){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>engine.dispose());const kept=new Map(),storage={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,String(v)),removeItem:k=>kept.delete(k)};
 const base=new CaveNavigation([...caveObstacles(),gateBox()]),quiet=new Set(),seen=new Map(),world={scene,ground:{},terrain,navigation:base,mapId:'witch-cave',caveAtmosphere:{shut:{set:(id,k)=>seen.set(id,k)}},chapterResidents:{quiet:ids=>ids.every(id=>quiet.has(id))}},told=[],heard=[];
 const make=()=>createCaveDoors({api:{world,playSound:(...a)=>heard.push(a[0])},hud:{guide:text=>told.push(text)},t:key=>key,storage:()=>storage});
 return {world,quiet,seen,told,heard,kept,storage,make,run(doors,seconds,input){for(let i=0;i<Math.round(seconds*60);i++)doors.update(1/60,{mapId:'witch-cave',free:true,...input});}};
}
test('the hall of the mana stones and the laboratory let her on once they are quiet, the first time only, and never shut her in',t=>{
 const v=visit(t),doors=v.make();doors.bind('slot',true);const hall={x:-31,z:19},lab={x:-35,z:-16},shore={x:20,z:-.4};
 v.run(doors,.1,{player:hall});assert.equal(reaches(v.world.navigation,hall,lab),null,'the way down is barred');assert.equal(reaches(v.world.navigation,CAVE_ENTRY,shore),null);
 assert.ok(caveCameraBlocked(terrain,BARS[0].x,terrain.heightAt(BARS[0].x,BARS[0].z)+1.5,BARS[0].z),'nor does the lens go into the stones');
 v.run(doors,.2,{player:{x:BARS[0].x+.2,z:BARS[0].z+1.6}});assert.deepEqual(v.told,['caveNew.barred']);
 v.quiet.add('black-wolf');v.run(doors,.2,{player:hall});assert.ok(doors.isShut('mine'),'the bear is still there');
 v.quiet.add('black-bear');v.run(doors,1.6,{player:hall});assert.ok(!doors.isShut('mine')&&!doors.isShut('lip'));assert.equal(v.seen.get('mine'),1);assert.ok(reaches(v.world.navigation,hall,lab)>20);assert.ok(v.heard.includes('v04_emblem_shatter'));
 assert.equal(reaches(v.world.navigation,lab,shore),null,'the laboratory keeps its own');v.quiet.add('ghoul-patrol');v.run(doors,1.6,{player:lab});assert.ok(reaches(v.world.navigation,lab,shore)>40);
 assert.ok(!caveCameraBlocked(terrain,BARS[0].x,terrain.heightAt(BARS[0].x,BARS[0].z)+1.5,BARS[0].z));
 // Another visit of the same record: nothing is in the way any more, and nothing falls.
 v.run(doors,.1,{mapId:'monster-forest',player:null});v.quiet.clear();v.heard.length=0;const again=v.make();again.bind('slot');v.world.ground={};v.run(again,.2,{player:hall});assert.ok(reaches(v.world.navigation,CAVE_ENTRY,shore)>100);assert.deepEqual(v.heard,[]);again.dispose();
 // A new game shuts them again; whoever stands behind them (the way stone by the altar) opens them.
 const fresh=v.make();fresh.bind('slot',true);v.world.ground={};v.run(fresh,.1,{player:shore});assert.ok(fresh.isShut('drain'));const bar=BARS.find(b=>b.id==='drain'),behind={x:bar.x+bar.out[0]*1.4,z:bar.z+bar.out[1]*1.4};assert.ok(pastBar(bar,behind)>1);v.run(fresh,1.4,{player:behind});assert.ok(!fresh.isShut('drain')&&fresh.isShut('mine'));
 // Once the saint has been found the whole cave is free.
 v.run(fresh,.1,{player:shore,cleared:true});for(const b of BARS)assert.ok(!fresh.isShut(b.id));fresh.dispose();
});

test('the dawn gap opens in the moment the suppressor breaks, and then the way home leads through it',t=>{
 const v=visit(t),doors=v.make(),altar={x:31,z:-31};doors.bind('slot',true);v.run(doors,.2,{player:altar});
 assert.equal(reaches(v.world.navigation,altar,places.DAWN_EXIT,2.6),null);assert.deepEqual([WAY_OUT.x,WAY_OUT.z],[MAP_PORTALS['witch-cave'].x,MAP_PORTALS['witch-cave'].z]);assert.equal(v.seen.get('dawn'),0);
 v.run(doors,1,{player:altar,broken:true});assert.ok(v.seen.get('dawn')>.2&&v.seen.get('dawn')<1,'it falls, it is not gone at once');assert.ok(v.heard.includes('boss_slam'));
 v.run(doors,2.4,{player:altar,broken:true});assert.equal(v.seen.get('dawn'),1);assert.ok(reaches(v.world.navigation,altar,places.DAWN_EXIT,2.6)<45);assert.deepEqual([WAY_OUT.x,WAY_OUT.z],[places.DAWN_EXIT.x,places.DAWN_EXIT.z]);
 v.run(doors,.1,{player:{x:34,z:40},broken:true});assert.deepEqual([WAY_OUT.x,WAY_OUT.z],[MAP_PORTALS['witch-cave'].x,MAP_PORTALS['witch-cave'].z],'by the entrance the mouth is nearer');
 const ways=mapPortals('witch-cave');assert.equal(ways.length,2);assert.ok(ways.every(p=>p.destination==='warrior-v4'));doors.dispose();assert.equal(v.world.navigation.obstacles?.some(o=>/cave-new-doors/.test(o.id))??false,false);
});
