// The opening of chapter 1 (src/v03/opening-lens.js): in every shot of it what the shot is of is to be seen (user 2026-12-30, at the first picture of a new game: "시작 컷씬에서 마차가 안보임. 구도
// 바꾸는게 좋을 듯."). With the land, the trees of the new look and the things as they stand by the first road; the wagon and the horse as points all over them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ROAD_SHOT,SCENE,omenPlace,openingLens} from '../src/v03/opening-lens.js';
import {createWagonCoverController} from '../src/v03/story-wagon-cover.js';
import {WAGON_SEAT} from '../src/v03/wagon-model.js';
import * as ONE from '../src/v03/data/chapter1.js';
import {plainsTrees} from './helpers/plains-trees.js';
import {sceneryOf} from './helpers/lens-scenery.js';
import {navOf} from './helpers/speaker-audit.js';

const {placements,land,trees}=await plainsTrees(),wagon=ONE.PROPS.find(p=>p.id==='v03-opening-wagon'),S={x:wagon.x,z:wagon.z},f={x:Math.sin(wagon.yaw),z:Math.cos(wagon.yaw)},r={x:Math.cos(wagon.yaw),z:-Math.sin(wagon.yaw)};
const at=(F,Q)=>({x:S.x+f.x*F+r.x*Q,z:S.z+f.z*F+r.z*Q}),h=(x,z)=>land.heightAt(x,z),walk=navOf('great-plains'),nav={free:(p,q)=>walk.free(p,q,Infinity),findFree:(p,q)=>walk.findFree(p,q,Infinity)};
const things=[...trees.filter(o=>Math.hypot((o.minX+o.maxX)/2-S.x,(o.minZ+o.maxZ)/2-S.z)<70),...(await sceneryOf('great-plains',placements,[at(-20,0),at(0,0),at(12,0)],{reach:26,ground:h,trees:false,skip:p=>p.kind==='tree'||p.asset==='bush'||p.id===wagon.id})).list];
const freeNear=p=>nav.free(p,.6)?p:nav.findFree(p,.6)??p,hide=createWagonCoverController({api:{world:{navigation:nav,mapId:'great-plains',villageRenderRecords:placements.map(placement=>({placement}))}},scene:{},getContent:()=>ONE,heightAt:h,wolfSide:1}).ambushHide('great-plains');
const H=at(3.55,0),far={x:hide.x,z:hide.z},out=hide.out??far,feed=at(3.9,1.5),emerge=at(-3.3,-1),guard=freeNear(at(-4.6,2.6)),O=omenPlace(placements.filter(p=>/^tree-/.test(p.asset)),S,f,r,1);
// The ride and the wolf's run, as story.js has them (rideAlong; out round the wood, at the horse as it springs).
const along=t=>{const left=SCENE.attack-t;return left<=0?0:left>=2.2?.85*(left-1.1):.85*left*left/4.4;};
const wolfAt=t=>{const a=Math.hypot(out.x-far.x,out.z-far.z),b=Math.hypot(feed.x-out.x,feed.z-out.z),k=Math.max(0,Math.min(1,(t-SCENE.attack)/(SCENE.pounce-SCENE.attack)))*(a+b),[p,q,u]=k<a?[far,out,k/a]:[out,feed,(k-a)/b];return {x:p.x+(q.x-p.x)*u,z:p.z+(q.z-p.z)*u};};
const STARTS=[SCENE.sleepShot,SCENE.driverShot,SCENE.wolfShot,SCENE.attack,SCENE.joltShot,SCENE.crash,SCENE.heroShot,SCENE.settle];
function picture(t){
 let shot=0;while(shot<8&&t>=STARTS[shot])shot++;const go=-along(t),W=at(go,0),wolf=wolfAt(t),o={};openingLens(shot,{now:t,W,ground:h(W.x,W.z),f,r,heightAt:h,jolt:0,side:1,feet:WAGON_SEAT.feet,bed:1.01,back:1.05,O,wolf,feed,S,H,emerge,guard},o);
 return {t,shot,go,wolf,eye:{x:o.ex,y:o.ey,z:o.ez},aim:{x:o.tx,y:o.ty,z:o.tz}};
}
const WAGON=[],HORSE=[];for(const F of [-2,-1,0,1,1.9])for(const Q of [-.85,.85])for(const y of [.5,1.3,2.1,2.8])WAGON.push([F,Q,y]);for(const F of [2.7,3.5,4.4,5.2])for(const y of [.25,.9,1.5,1.9])HORSE.push([F,0,y]);
const solid=(list,go=0)=>list.map(([F,Q,y])=>{const p=at(go+F,Q),w=at(go,0);return {x:p.x,y:h(w.x,w.z)+y,z:p.z};}),body=(p,top,wide)=>[.2,.4,.6,.8,.97].flatMap(k=>[-wide,0,wide].flatMap(a=>[{x:p.x+a,y:h(p.x,p.z)+top*k,z:p.z},{x:p.x,y:h(p.x,p.z)+top*k,z:p.z+a}]));
// How many of the points are to be seen: no thing and no rise of the land before them.
function free({eye},points){let n=0;for(const p of points){let hit=things.some(o=>o.minX<Math.max(eye.x,p.x)&&o.maxX>Math.min(eye.x,p.x)&&o.minZ<Math.max(eye.z,p.z)&&o.maxZ>Math.min(eye.z,p.z)&&o.meets(eye.x,eye.y,eye.z,p.x,p.y,p.z));for(let k=.05;k<.97&&!hit;k+=.05)hit=h(eye.x+(p.x-eye.x)*k,eye.z+(p.z-eye.z)*k)>eye.y+(p.y-eye.y)*k-.01;if(!hit)n++;}return n/points.length;}
// Where the points fall: -1..1 over the picture.
function box({eye,aim},points,aspect){const F=[aim.x-eye.x,aim.y-eye.y,aim.z-eye.z],l=Math.hypot(...F),b=[9,-9,9,-9];for(let i=0;i<3;i++)F[i]/=l;const w=Math.hypot(F[0],F[2]),t=Math.tan(.325);for(const p of points){const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,deep=x*F[0]+y*F[1]+z*F[2];assert.ok(deep>.3,'behind the lens');const X=(-x*F[2]+z*F[0])/w/deep/t/aspect,Y=(-F[1]*F[0]/w*x+w*y-F[1]*F[2]/w*z)/deep/t;b[0]=Math.min(b[0],X);b[1]=Math.max(b[1],X);b[2]=Math.min(b[2],Y);b[3]=Math.max(b[3],Y);}return b;}
// The share of the picture behind what is nearer than the wagon.
function crowded({eye,aim},go,aspect){const F=[aim.x-eye.x,aim.y-eye.y,aim.z-eye.z],l=Math.hypot(...F);for(let i=0;i<3;i++)F[i]/=l;const w=Math.hypot(F[0],F[2]),m=at(go+1.4,0),deep=(m.x-eye.x)*F[0]+(h(m.x,m.z)+1.4-eye.y)*F[1]+(m.z-eye.z)*F[2]-2.4,t=Math.tan(.325);let n=0;for(let i=0;i<32;i++)for(let j=0;j<18;j++){const u=((i+.5)/16-1)*t*aspect,v=((j+.5)/9-1)*t,p={x:eye.x+(F[0]-F[2]/w*u-F[1]*F[0]/w*v)*deep,y:eye.y+(F[1]+w*v)*deep,z:eye.z+(F[2]+F[0]/w*u-F[1]*F[2]/w*v)*deep};if(things.some(o=>o.minX<Math.max(eye.x,p.x)&&o.maxX>Math.min(eye.x,p.x)&&o.minZ<Math.max(eye.z,p.z)&&o.maxZ>Math.min(eye.z,p.z)&&o.meets(eye.x,eye.y,eye.z,p.x,p.y,p.z)))n++;}return n/576;}

test('the first picture of the game to the last of its first shot: wagon and horse whole, large enough to read, on the road; the lens stands in nothing and moves slowly',()=>{
 let was=null,speed=0;
 for(let t=0;t<SCENE.sleepShot;t+=1/60){
  const s=picture(t),{eye}=s;if(was)speed=Math.max(speed,Math.hypot(eye.x-was.x,eye.y-was.y,eye.z-was.z)*60);was=eye;if(Math.round(t*60)%12)continue;const what=[...solid(WAGON,s.go),...solid(HORSE,s.go)];
  assert.ok(free(s,what)>=.95,`free at ${t.toFixed(1)} s: ${free(s,what)}`);
  for(const aspect of [4/3,16/9,20/9]){const b=box(s,what,aspect);assert.ok(b[0]>-1&&b[1]<1&&b[2]>-1&&b[3]<1,`in the picture at ${t.toFixed(1)} s, ${aspect.toFixed(2)}: ${b.map(v=>v.toFixed(2))}`);assert.ok((b[3]-b[2])/2>.33,`height at ${t.toFixed(1)} s: ${(b[3]-b[2])/2}`);}
  assert.ok(crowded(s,s.go,16/9)<=.18,`leaves nearer than the wagon at ${t.toFixed(1)} s: ${crowded(s,s.go,16/9)}`);
  for(const o of things)for(const [x,y,z] of [[.6,0,0],[0,.6,0],[0,0,.6]])assert.ok(!o.meets(eye.x-x,eye.y-y,eye.z-z,eye.x+x,eye.y+y,eye.z+z),`the lens in ${o.id} at ${t.toFixed(1)} s`);
  assert.ok(eye.y-h(eye.x,eye.z)>1.1);
 }
 assert.ok(speed<6,'metres a second '+speed.toFixed(1));assert.ok(ROAD_SHOT.seconds<=SCENE.sleepShot,'at rest before the cut');
});
test('what the driver sees, the run of the wolf, the fall of the wagon, her way out of it: none of them behind a tree, a cart or the land',()=>{
 const least={};const see=(name,s,points,most)=>{const v=free(s,points);least[name]=Math.min(least[name]??1,v);assert.ok(v>=most,`${name} at ${s.t.toFixed(2)} s: ${v.toFixed(2)}`);};
 for(let t=SCENE.wolfShot;t<SCENE.attack;t+=.15)see('the omen',picture(t),body(O,2.5,.25),.85);
 for(let t=SCENE.attack+.02;t<SCENE.joltShot;t+=.1){const s=picture(t);see('the horse',s,solid(HORSE),.95);see('driver and wagon',s,solid(WAGON.filter(([F])=>F>0)),.95);if(t>=13.8)see('the wolf',s,body(s.wolf,.85,.3),.95);}
 for(let t=SCENE.crash;t<SCENE.heroShot;t+=.15)see('the falling wagon',picture(t),[...solid(WAGON),...solid(HORSE)],.95);
 for(let t=SCENE.heroShot;t<SCENE.settle;t+=.15){const k=Math.min(1,Math.max(0,t-SCENE.rollAt)/.7);see('her',picture(t),body({x:emerge.x+(guard.x-emerge.x)*k,z:emerge.z+(guard.z-emerge.z)*k},1.7,.2),.95);}
 // It does come out into the open: from behind the wood, past the cart, within half a second.
 const seen=[13.3,13.6,13.8,14.0,14.2].map(t=>free(picture(t),body(picture(t).wolf,.85,.3)));assert.ok(seen.filter(v=>v>.6).length>=4,'the wolf on its run '+seen.map(v=>v.toFixed(2)));
});
