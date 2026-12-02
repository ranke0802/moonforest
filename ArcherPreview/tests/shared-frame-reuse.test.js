import test from 'node:test';
import assert from 'node:assert/strict';
import {sweepObstacle,obstacleClearance} from '../src/village-collision.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {ShadowFadeBudget} from '../src/village-shadow-fade.js';
import {CombatMusicGate} from '../src/combat-music-gate.js';

// 2026-12-02: the shared movement and shadow paths were rewritten without per-call garbage.
// These references are the previous implementations, kept here to pin identical results.
const TINY=1e-10,clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function refCircle(from,delta,x,z,radius){
 const rx=from.x-x,rz=from.z-z,a=delta.x**2+delta.z**2;if(a<TINY)return null;
 const b=rx*delta.x+rz*delta.z,gap=rx*rx+rz*rz-radius*radius;
 if(gap<=TINY){const d=Math.hypot(rx,rz);if(d<TINY||b>=-TINY)return null;return {time:0,nx:rx/d,nz:rz/d};}
 if(b>=0)return null;const disc=b*b-a*gap;if(disc<0)return null;const time=(-b-Math.sqrt(disc))/a;if(time<0||time>1)return null;
 const hx=rx+delta.x*time,hz=rz+delta.z*time,d=Math.hypot(hx,hz);return d>TINY?{time,nx:hx/d,nz:hz/d}:null;
}
const refLocal=(p,box,c,s)=>{const x=p.x-box.x,z=p.z-box.z;return {x:x*c-z*s,z:x*s+z*c};};
const refBoxDistance=(p,box)=>{const x=Math.abs(p.x)-box.halfWidth,z=Math.abs(p.z)-box.halfDepth;return Math.hypot(Math.max(x,0),Math.max(z,0))+Math.min(Math.max(x,z),0);};
function refNormal(p,delta,box){
 const x=p.x-clamp(p.x,-box.halfWidth,box.halfWidth),z=p.z-clamp(p.z,-box.halfDepth,box.halfDepth),d=Math.hypot(x,z);
 if(d>TINY)return {nx:x/d,nz:z/d};
 if(box.halfWidth-Math.abs(p.x)<box.halfDepth-Math.abs(p.z))return {nx:Math.sign(p.x)||Math.sign(delta.x)||1,nz:0};
 return {nx:0,nz:Math.sign(p.z)||Math.sign(delta.z)||1};
}
function refSweep(from,delta,o,radius=0){
 if(o.shape!=='box')return refCircle(from,delta,o.x,o.z,o.radius+radius);
 if(delta.x**2+delta.z**2<TINY)return null;
 const c=Math.cos(o.yaw),s=Math.sin(o.yaw),p=refLocal(from,o,c,s),d={x:delta.x*c-delta.z*s,z:delta.x*s+delta.z*c};
 const world=hit=>hit&&{time:hit.time,nx:hit.nx*c+hit.nz*s,nz:-hit.nx*s+hit.nz*c};
 if(refBoxDistance(p,o)<=radius+TINY){const n=refNormal(p,d,o);return n.nx*d.x+n.nz*d.z<-TINY?world({time:0,...n}):null;}
 const hx=o.halfWidth,hz=o.halfDepth;let closest=null;const accept=h=>{if(h&&h.time>=0&&h.time<=1&&(!closest||h.time<closest.time))closest=h;};
 for(const sign of [-1,1]){
  if(sign*d.x<-TINY){const time=(sign*(hx+radius)-p.x)/d.x,z=p.z+d.z*time;if(z>=-hz-TINY&&z<=hz+TINY)accept({time,nx:sign,nz:0});}
  if(sign*d.z<-TINY){const time=(sign*(hz+radius)-p.z)/d.z,x=p.x+d.x*time;if(x>=-hx-TINY&&x<=hx+TINY)accept({time,nx:0,nz:sign});}
 }
 if(radius>0)for(const xs of [-1,1])for(const zs of [-1,1]){const x=xs*hx,z=zs*hz,h=refCircle(p,d,x,z,radius);if(h&&(p.x+d.x*h.time-x)*xs>=-TINY&&(p.z+d.z*h.time-z)*zs>=-TINY)accept(h);}
 return world(closest);
}
const random=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const sameNumber=(a,b)=>Object.is(a,b);
const sameHit=(a,b)=>a===b||!!a&&!!b&&Object.keys(a).join()===Object.keys(b).join()&&Object.keys(a).every(k=>sameNumber(a[k],b[k]));

test('box and circle sweeps and clearances match the previous implementation bit for bit',()=>{
 const next=random(11),value=()=>next()<.05?[0,-0,1e-11,NaN][Math.floor(next()*4)]:(next()-.5)*8;
 for(let i=0;i<60000;i++){
  const box=next()<.6,o=box?{shape:'box',x:value(),z:value(),yaw:next()*7-3.5,halfWidth:.05+next()*3,halfDepth:.05+next()*3,radius:2}:{x:value(),z:value(),radius:next()*2};
  const from={x:value(),z:value()},delta={x:value()*.3,z:value()*.3},radius=next()<.1?0:next()*1.2;
  assert.ok(sameHit(sweepObstacle(from,delta,o,radius),refSweep(from,delta,o,radius)),'sweep '+i);
  assert.ok(sameNumber(obstacleClearance(from,o),o.shape==='box'?refBoxDistance(refLocal(from,o,Math.cos(o.yaw),Math.sin(o.yaw)),o):Math.hypot(from.x-o.x,from.z-o.z)-o.radius),'clearance '+i);
 }
});

test('nearby() with an out Set gives the same obstacles in the same order, and the movement queries agree with it',()=>{
 const next=random(7),obstacles=[];
 for(let i=0;i<300;i++){const x=(next()-.5)*90,z=(next()-.5)*90;obstacles.push(i%3?{id:'c'+i,x,z,radius:.2+next(),height:2}:{id:'b'+i,shape:'box',x,z,yaw:next()*3,halfWidth:.5+next()*2,halfDepth:.5+next(),radius:2.5,height:2});}
 const nav=new VillageNavigation(obstacles),out=new Set([obstacles[0]]);
 for(let i=0;i<3000;i++){
  const a={x:(next()-.5)*100,z:(next()-.5)*100},b={x:a.x+(next()-.5)*6,z:a.z+(next()-.5)*6},r=next()*2.2;
  const fresh=nav.nearby(a,b,r),filled=nav.nearby(a,b,r,out);
  assert.equal(filled,out);assert.notEqual(fresh,out);assert.deepEqual([...filled],[...fresh]);
  // segmentClear on a narrow rectangle and free() on a wide radius visit exactly nearby()'s obstacles.
  const blocked=[...fresh].some(o=>obstacleClearance(a,o)<r+.002||obstacleClearance(b,o)<r+.002||refSweep(a,{x:b.x-a.x,z:b.z-a.z},o,r+.002));
  if(Math.abs(b.x-a.x)<4&&Math.abs(b.z-a.z)<4)assert.equal(nav.segmentClear(a,b,r),!blocked,'segment '+i);
  const contact=nav.obstacleContact(a,{x:b.x-a.x,z:b.z-a.z},r);
  let best=null;for(const o of fresh){const h=refSweep(a,{x:b.x-a.x,z:b.z-a.z},o,r);if(h&&(!best||h.time<best.time))best={...h,enemy:false,obstacle:o};}
  assert.deepEqual(contact,best,'contact '+i);
 }
});

test('the shadow fade budget advances exactly as the entry loop did',()=>{
 const reference=budget=>dt=>{
  const step=Math.max(0,Math.min(dt,.1))/budget.duration;
  for(const [r,value] of budget.active){if(r.root.isDisposed?.()){budget.active.delete(r);continue;}const target=budget.desired.get(r)??0;const next=value<target?Math.min(target,value+step):Math.max(target,value-step);if(next===0&&!(budget.desired.get(r)>0))budget.active.delete(r);else budget.active.set(r,next);}
  for(const [r,target] of budget.desired)if(target>0&&budget.active.size<budget.limit&&!budget.active.has(r)&&!r.root.isDisposed?.())budget.active.set(r,0);
  return budget.active;
 };
 const next=random(5),records=Array.from({length:90},(_,id)=>{const r={id,gone:false,root:{isDisposed:()=>r.gone}};return r;});
 const now=new ShadowFadeBudget(30),old=new ShadowFadeBudget(30),step=reference(old);
 for(let i=0;i<6000;i++){
  if(i%25===0){const pick=records.filter(()=>next()<.4),to=next()<.5?r=>(r.id%7)/7:null;now.select(pick,to);old.select(pick,to);}
  if(next()<.01){const r=records[Math.floor(next()*records.length)];r.gone=!r.gone;}
  const dt=next()<.05?.4:next()*.05;
  assert.deepEqual([...now.update(dt)].map(([r,v])=>[r.id,v]),[...step(dt)].map(([r,v])=>[r.id,v]),'step '+i);
 }
});

test('the music gate keeps, forgets and returns the same actors without a present Set',()=>{
 const gate=new CombatMusicGate(),actor=(mode,hp=10)=>({active:true,kind:'wolf',brain:{hp,mode,stagger:0}});
 const a=actor('attack'),b=actor('idle'),c=actor('move');
 assert.deepEqual(gate.update([a,b,c]),[a,c]);assert.equal(gate.actors.size,3);
 b.brain.hp=5;assert.deepEqual(gate.update([a,b]),[a,b],'new damage starts it');assert.equal(gate.actors.size,2,'an unlisted actor is forgotten');
 assert.deepEqual(gate.update([]),[]);assert.equal(gate.actors.size,0);
});
