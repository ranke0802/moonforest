// The skirt (skirt-legs.js) and Rika's cape (cape-cloth-sim.js) make next to nothing for the garbage collector, and lie where they lay before that was so
// (2026-12-28: together over 200 KB a frame, most of it numbers that Math.hypot and a solver's arguments put on the heap).
// fixtures/cloth-as-it-was.json was written by this file from the two modules of 5a187a44: CLOTH_WRITE=<file> node --test tests/v04-cloth-quiet.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import inspector from 'node:inspector';
import {readFileSync,writeFileSync} from 'node:fs';
import {NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {CAPE_WIND_PRESETS,CAPSULE_STRIDE,createClothSim} from '../src/v03/cape-cloth-sim.js';
import {length2,length3} from '../src/v03/plain-length.js';
import {SKIRT,TASSET,createSkirtLegs} from '../src/v03/skirt-legs.js';

// Since 2026-12-30 Elena's skirt has weight (skirt-cloth.js) and no longer lies where it lay: that was the point of it. What was written down in the fixture is the follower without weight, and that one is
// still at work under her roll, on the horse, on a bench and on the floor. So the old line is compared with the old follower (cloth: null); how the new cloth moves is told in v04-skirt-cloth.test.js.
const BOARD={...SKIRT,cloth:null};
const FILE=new URL('./fixtures/cloth-as-it-was.json',import.meta.url),WRITE=process.env.CLOTH_WRITE,was=WRITE?{}:JSON.parse(readFileSync(FILE,'utf8')),NEAR=1e-6;
// How somebody goes: seconds -> thighs, shins (radians), metres ahead and up, turn; dt: the pace of the frames.
const step=(t,rate,wide,bend)=>({l:Math.sin(t*rate)*wide,r:-Math.sin(t*rate)*wide,lk:Math.max(0,-Math.cos(t*rate))*bend,rk:Math.max(0,Math.cos(t*rate))*bend});
const WAYS={
 stand:t=>({l:0,r:0,lk:0,rk:0,z:0,y:0,yaw:0}),
 walk:t=>({...step(t,6,.42,.7),z:1.4*t,y:.02*Math.sin(t*12),yaw:0}),
 run:t=>({...step(t,10,.85,1.5),z:5*t,y:.05*Math.sin(t*20),yaw:0}),
 turn:t=>({...step(t,9,.6,1),z:3*t,y:0,yaw:2.4*Math.sin(t*3)}),
 fight:t=>({l:t%1<.3?1.1:.35,r:-.3,lk:t%1<.3?.9:.4,rk:.3,z:t%1<.3?4*(t%1):1.2,y:0,yaw:t%1<.3?.9:-.2}),
 sit:t=>({l:1.45,r:1.38,lk:1.5,rk:1.42,z:0,y:-.42,yaw:.3}),
 kneel:t=>({l:.25,r:.2,lk:2.05,rk:2.0,z:0,y:-.4,yaw:0}),
 ride:t=>({l:1.1,r:1.1,lk:1.2,rk:1.2,z:9*t,y:.06*Math.sin(t*14),yaw:.4*Math.sin(t),ride:1}),
};
const PACES=[1/60,1/30,.021,1/60,.049];

// Hips, two legs with toes and the eight strips of one skirt, as the models have them.
function hung(spec){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,x,y,z)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=add('body',null,0,0,0),hips=add('mixamorig:Hips',root,.003,spec.hips,.016),legs={};
 for(const [side,o] of [['Left',1],['Right',-1]]){const thigh=add(`mixamorig:${side}UpLeg`,hips,.074*o,-.083,-.016),shin=add(`mixamorig:${side}Leg`,thigh,.021*o,-.369,-.007),foot=add(`mixamorig:${side}Foot`,shin,.013*o,-.388,-.023);add(`mixamorig:${side}ToeBase`,foot,0,-.07,.13);legs[side]={thigh,shin};}
 const [y0,y1,y2]=spec.heights,ends=[];for(let i=0;i<8;i++){const f=i*Math.PI/4,x=Math.sin(f),z=Math.cos(f),out=spec.knee[i]-spec.at[i],hem=spec.hem[i]-spec.knee[i];
  const a=add(spec.name+i+'A',hips,spec.middle[0]+x*spec.at[i],y0-spec.hips,spec.middle[1]+z*spec.at[i]),b=add(spec.name+i+'B',a,x*out,y1-y0,z*out);ends.push(b,add('hem'+i,b,x*hem,y2-y1,z*hem));}
 const skirt=createSkirtLegs(nodes,root,{spec});
 return {engine,skirt,ends,
  pose(way){root.position.set(Math.sin(way.yaw)*.3,way.y,way.z);root.rotationQuaternion.copyFromFloats(0,Math.sin(way.yaw/2),0,Math.cos(way.yaw/2));for(const [side,thigh,shin] of [['Left',way.l,way.lk],['Right',way.r,way.rk]]){legs[side].thigh.rotationQuaternion.copyFromFloats(-Math.sin(thigh/2),0,0,Math.cos(thigh/2));legs[side].shin.rotationQuaternion.copyFromFloats(Math.sin(shin/2),0,0,Math.cos(shin/2));}if(!spec.stiff){skirt.astride(way.ride??0);skirt.heave(way.ride?.03:0);}},
  corners(){const row=[];for(const n of ends){n.computeWorldMatrix(true);const p=n.getAbsolutePosition();row.push(p.x,p.y,p.z);}
   // and the way out of the skirt for a hand beside it
   const away=new Vector3(),hip=hips.getAbsolutePosition();for(const [x,z] of [[.12,.05],[-.1,.1],[0,-.15]])row.push(skirt.inside(new Vector3(hip.x+x,hip.y-.12,hip.z+z),away,.02,true));return row;}};
}
// The cape's cloth on her shoulders (11 rows of 13, as royal-cape-mesh.js has it), with a body, a sheath and the ground.
function worn(wind){
 const rows=11,cols=13,sim=createClothSim({rows,cols}),capsules=new Float32Array(CAPSULE_STRIDE*4),guard=new Float64Array(18),options={capsules,capsuleCount:4,floorY:.04,bodyGuard:guard,virtualVelX:0,virtualVelY:0,virtualVelZ:0,backX:0,backY:0,backZ:-1,scale:1};sim.setEnvironment(CAPE_WIND_PRESETS[wind]);
 return {sim,pose(way){
  const s=Math.sin(way.yaw),c=Math.cos(way.yaw),x=Math.sin(way.yaw)*.3,y=1.27+way.y,z=way.z;for(let i=0;i<cols;i++){const w=(i/(cols-1)-.5)*.36;sim.pin[i*3]=x+w*c-.07*s;sim.pin[i*3+1]=y;sim.pin[i*3+2]=z-w*s-.07*c;}
  capsules.set([x,y-.12,z,x,y-.35,z,.145],0);for(const [k,o,a] of [[1,.09,way.l],[2,-.09,way.r]])capsules.set([x+o*c,y-.38,z-o*s,x+o*c+Math.sin(a)*.4*s,y-.38-Math.cos(a)*.4,z-o*s+Math.sin(a)*.4*c,.1],k*CAPSULE_STRIDE);capsules.set([x+.16*c,y-.35,z-.16*s,x+.2*c-.2*s,y-.8,z-.2*s-.2*c,.048],3*CAPSULE_STRIDE);
  guard.set([x,y-.33,z,s,0,c,c,0,-s,y-.33,y+.12,.2,.17,-.1,-.05,x+.03*s,y-.03,z+.03*c]);options.backX=-s;options.backZ=-c;options.virtualVelZ=way.ride?6:0;},
  step(dt){sim.step(dt,options);},corners(){const row=[];for(const i of [cols*3,cols*5+6,cols*8+12,cols*10,cols*10+6,cols*10+12])row.push(...sim.pos.subarray(i*3,i*3+3),...sim.normals.subarray(i*3,i*3+3));return row;}};
}
function compare(name,row,t){
 if(WRITE){(was[name]??=[]).push(...row.map(v=>+v.toPrecision(12)));return 0;}
 const old=was[name].splice(0,row.length);let most=0;assert.equal(old.length,row.length,name);row.forEach((v,i)=>{most=Math.max(most,Math.abs(v-old[i]));});assert.ok(most<=NEAR,`${name}: ${most} m from where it lay`);return most;
}

test('a length is Math.hypot to the last bit',()=>{
 let seed=9;const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)*10**((seed%8)-5);
 for(let i=0;i<2e5;i++){const x=next(),y=next(),z=next();if(length3(x,y,z)!==Math.hypot(x,y,z)||length2(x,y)!==Math.hypot(x,y))assert.fail([x,y,z].join());}
 for(const a of [[0,0,0],[NaN,1,2],[1,2,NaN],[1e200,1e200,0],[-0,0,5e-324]])assert.ok(Object.is(length3(...a),Math.hypot(...a)),a.join());
});

for(const [name,spec] of [['skirt',BOARD],['tasset',TASSET]])test(`${name}: every corner lies where it lay, however she goes`,t=>{
 const one=hung(spec);let most=0,moved=0,before=null;
 for(const [way,go] of Object.entries(WAYS)){let clock=0;for(let k=0;k<90;k++){const dt=PACES[(k/18|0)%5];clock+=dt;one.pose(go(clock));one.skirt.update(dt);if(k%15===14){const row=one.corners();if(before)moved=Math.max(moved,Math.abs(row[1]-before[1]));before=row;most=Math.max(most,compare(`${name} ${way}`,row));}}}
 one.engine.dispose();assert.ok(moved>.1);t.diagnostic(`furthest from the old: ${most} m`);
});
test('the cape: every corner lies where it lay, in still air, on the plains, at a gallop',t=>{
 let most=0;for(const wind of ['cave','plains-rain','gallop']){const one=worn(wind);for(const [way,go] of Object.entries(WAYS)){let clock=0;for(let k=0;k<90;k++){const dt=PACES[(k/18|0)%5];clock+=dt;one.pose(go(clock));one.step(dt);if(k%30===29)most=Math.max(most,compare(`cape ${wind} ${way}`,one.corners()));}}}
 t.diagnostic(`furthest from the old: ${most} m`);
});

// KB a frame that `frame` puts on the heap, once the engine has made fast code of it.
async function garbage(frame,{warm=3000,frames=600}={}){
 for(let k=0;k<warm;k++)frame(k);const session=new inspector.Session();session.connect();const post=(method,params)=>new Promise((resolve,reject)=>session.post(method,params,(error,result)=>error?reject(error):resolve(result)));
 await post('HeapProfiler.enable');await post('HeapProfiler.startSampling',{samplingInterval:256,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});for(let k=0;k<frames;k++)frame(k);const {profile}=await post('HeapProfiler.stopSampling');session.disconnect();
 let bytes=0;const ours=/skirt-legs|skirt-cloth|cape-cloth-sim|plain-length/,walk=(node,inside)=>{const here=inside||ours.test(node.callFrame.url);if(here)bytes+=node.selfSize;for(const child of node.children??[])walk(child,here);};walk(profile.head,false);return bytes/1024/frames;
}
test('they leave next to nothing behind them',async t=>{
 const ways=Object.values(WAYS).slice(1,5).map(go=>Array.from({length:120},(_,k)=>go(k/60))),at=k=>ways[(k/120|0)%4][k%120];
 // Before: 93 (skirt), 45 (tasset), 107 (cape).
 for(const [name,most,make] of [['skirt',8,()=>{const one=hung(BOARD);return k=>{one.pose(at(k));one.skirt.update(1/60);};}],['skirt with weight',8,()=>{const one=hung(SKIRT);return k=>{one.pose(at(k));one.skirt.update(1/60);};}],['tasset',5,()=>{const one=hung(TASSET);return k=>{one.pose(at(k));one.skirt.update(1/60);};}],['cape',4,()=>{const one=worn('plains-rain');return k=>{one.pose(at(k));one.step(1/60);};}]]){
  const kb=await garbage(make());t.diagnostic(`${name}: ${kb.toFixed(1)} KB a frame`);if(!WRITE)assert.ok(kb<most,`${name}: ${kb.toFixed(1)} KB a frame`);
 }
});
if(WRITE)test('written',()=>writeFileSync(WRITE,JSON.stringify(was)));
