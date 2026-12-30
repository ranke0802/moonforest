// The cape's step in WebAssembly (src/v03/cloth-core.js, scripts/cloth-core/cloth.c) against the script's own solver (cape-cloth-sim.js advance): two capes are
// carried through the same life (pace, jumps, spins, weather, colliders, floor, tuning, long frames, teleports), and every place, normal and speed must be the
// same number to the last bit after every step.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {CAPSULE_STRIDE,GUARD_STRIDE,createClothSim} from '../src/v03/cape-cloth-sim.js';
import {clothCore,clothCoreReady,setClothCore} from '../src/v03/cloth-core.js';

const dice=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const make=(shape,own)=>{setClothCore(own);try{return createClothSim(shape);}finally{setClothCore(true);}};
test('the module steps the cape exactly as the script does',async t=>{
 assert.ok(await clothCoreReady,'the module is there');let compared=0,moved=0;const steps=clothCore.steps;
 for(let seed=1;seed<=16;seed++){
  const r=dice(seed*131),shape=seed%2?{rows:11,cols:13}:{rows:9,cols:5},a=make(shape,false),b=make(shape,true),{cols,count}=a,capsules=new Float32Array(CAPSULE_STRIDE*70),guard=new Float32Array(seed%5===0?15:GUARD_STRIDE),short=guard.length<18;
  let x=0,y=0,z=0,yaw=0,speed=0,up=0,floor=null,many=8,guarded=true,wind=null;
  for(let k=0;k<1500;k++){
   if(r()<.02)speed=r()*9;if(r()<.02)up=r()*7;yaw+=(r()-.5)*(r()<.05?3:.15);const dt=r()<.85?1/60:r()<.5?1/30:r()*.2;
   x+=Math.sin(yaw)*speed*dt;z+=Math.cos(yaw)*speed*dt;y=Math.max(0,y+up*dt);up-=19.9*dt;if(y===0)up=0;if(r()<.002)x+=8;                 // a teleport starts it anew
   const cx=Math.cos(yaw),cz=-Math.sin(yaw),fx=Math.sin(yaw),fz=Math.cos(yaw);
   for(const sim of [a,b])for(let c=0;c<cols;c++){const w=(c/(cols-1)-.5)*.36;sim.pin[c*3]=x+cx*w-fx*.05;sim.pin[c*3+1]=y+1.32-Math.abs(w)*.1;sim.pin[c*3+2]=z+cz*w-fz*.05;}
   if(r()<.01)many=Math.floor(r()*20);if(r()<.003)many=66;else if(many===66&&r()<.3)many=12;if(r()<.01)floor=r()<.5?null:y*r();if(r()<.01)guarded=r()<.8;
   for(let n=0;n<many;n++){const o=n*CAPSULE_STRIDE,s=Math.sin(k*.2+n),h=.1+(n%9)*.15;capsules[o]=x+cx*s*.1;capsules[o+1]=y+h;capsules[o+2]=z+cz*s*.1+fz*s*.1;capsules[o+3]=x+cx*s*.12;capsules[o+4]=y+h+(n%7===0?0:.3);capsules[o+5]=z+cz*s*.12;capsules[o+6]=.06+(n%4)*.03;if(n%7===0){capsules[o+3]=capsules[o];capsules[o+5]=capsules[o+2];}}
   guard.set([x,y+.85,z,fx,0,fz,cx,0,cz,y+.85,y+1.36,.24*(.8+r()*.4),.2,-.08,-.03,x+fx*.05,y+1.25,z+fz*.05].slice(0,guard.length));
   if(r()<.01){wind={windX:r()-.5,windZ:r()-.5,windSpeed:r()*5,gustiness:r(),flutterBoost:r()*2};a.setEnvironment(wind);b.setEnvironment(wind);}
   if(r()<.004){const tune={bendStiff:r()<.3?0:r()*.5,shearStiff:r()<.3?0:r(),iterations:1+Math.floor(r()*7),damping:.9+r()*.12,collarGuide:r()<.3?0:.14};a.setTuning(tune);b.setTuning(tune);}
   const given={capsules,capsuleCount:many,floorY:floor,bodyGuard:guarded?guard:null,virtualVelX:r()<.1?r()*4:0,virtualVelY:0,virtualVelZ:0,backX:-fx,backY:0,backZ:-fz,scale:seed%3?1:.93};
   a.step(dt,given);b.step(dt,given);
   for(const name of ['pos','prev','normals','vel']){const p=a[name],q=b[name];for(let i=0;i<p.length;i++)if(p[i]!==q[i]&&!(p[i]!==p[i]&&q[i]!==q[i]))assert.fail(`cape ${seed} step ${k} ${name} ${i}: ${p[i]} is ${q[i]}`);compared+=p.length;}
   assert.equal(a.clock,b.clock);moved+=Math.abs(b.pos[count*3-1]-b.prev[count*3-1]);
  }
  assert.equal(short,guard.length<18);
 }
 t.diagnostic(`${compared} numbers alike; ${clothCore.steps-steps} steps in the module, the hem went ${moved.toFixed(0)} m`);assert.ok(clothCore.steps-steps>20000);
});
test('without the module the script does it; the module is the one built from the source',()=>{
 const before=clothCore.steps,sim=make({},false);for(let k=0;k<5;k++)sim.step(1/60,{});assert.equal(clothCore.steps,before);
 const source=readFileSync(new URL('../scripts/cloth-core/cloth.c',import.meta.url)),made=readFileSync(new URL('../src/v03/cloth-core-wasm.js',import.meta.url),'utf8');
 assert.ok(made.includes('sha256 '+createHash('sha256').update(source).digest('hex').slice(0,16)),'run scripts/cloth-core/build.sh after a change of cloth.c');
});
