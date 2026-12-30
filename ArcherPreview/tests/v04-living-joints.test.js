// Who stands and waits lives by changing the joints the clip has just written (living-face.js, idle-gestures.js). Only the joints that are read are built: the arms and fingers not while nothing is
// done with them, the way up to the neck once instead of twice. The same body twice, the same clip and the same dice, once with the switch off (?fast-joints=0): every joint and every matrix is the
// same number, also for whoever reads an arm afterwards without asking for it by force.
import '../src/world-matrix.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createWarriorRig} from './helpers/warrior-rig.js';
import {createLiving} from '../src/v03/living-face.js';
import {setFast} from '../src/fast-switch.js';

test('the same pose to the last bit with half of the matrices',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{setFast('joints',true);scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,4,Vector3.Zero(),scene);scene.activeCamera.computeWorldMatrix(true);
 const dice=s=>()=>(s=(s*16807)%2147483647)/2147483647,make=async(name,spare)=>{const rig=await createWarriorRig(scene,name),g=createLiving({scene,nodes:rig.container.transformNodes,root:rig.root,id:'rika',random:dice(9)});g.lead();return {rig,g,spare,built:0,calm:0};};
 const a=await make('whole',false),b=await make('spare',true),A=a.rig.nodes,B=b.rig.nodes,P=TransformNode.prototype,compute=P.computeWorldMatrix;let built=0,numbers=0,wrong=null,acts=0,looks=0,calm=0;
 P.computeWorldMatrix=function(...args){built++;return compute.apply(this,args);};t.after(()=>{P.computeWorldMatrix=compute;});
 const same=(p,q,what)=>{numbers++;if(p!==q&&!wrong)wrong=what+': '+p+' and '+q;};
 for(let f=0;f<4200;f++){
  scene._renderId++;const dt=1/60*(1+((f*37)%11)/10),still=(f%3500)<3100,mark=(f%2100)>1500?new Vector3(Math.sin(f*.004)*2,1.5,2.2):null,run=(f%3500)>3300;
  for(const one of f%2?[a,b]:[b,a]){
   setFast('joints',one.spare);one.g.undo();one.rig.root.position.set(run?Math.sin(f*.05)*2:0,0,run?Math.cos(f*.05)*2:0);one.rig.root.rotation.y=Math.floor(f/700)*.8;one.rig.animator.update(dt);if(f%2000===900)one.g.speak(2.5,null,'말하는 동안입니다');
   one.g.set({look:true,breath:1,still,talk:!!mark});one.g.watch(mark);const from=built;one.g.update(dt);if(one.g.gestures.state.sway&&!one.g.gestures.state.act)one.calm+=built-from;
  }
  if(a.g.gestures.state.sway&&!a.g.gestures.state.act)calm++;if(a.g.gestures.state.act)acts++;if(mark)looks++;
  for(let i=0;i<A.length;i++){
   const p=A[i],q=B[i];if(p.rotationQuaternion){const x=p.rotationQuaternion,y=q.rotationQuaternion;same(x.x,y.x,p.name);same(x.y,y.y,p.name);same(x.z,y.z,p.name);same(x.w,y.w,p.name);}same(p.position.x,q.position.x,p.name);same(p.position.y,q.position.y,p.name);same(p.position.z,q.position.z,p.name);
   if(f%6===0){p.computeWorldMatrix();q.computeWorldMatrix();const m=p.getWorldMatrix().m,n=q.getWorldMatrix().m;for(let k=0;k<16;k++)same(m[k],n[k],p.name+' matrix');}
  }
  assert.equal(wrong,null,'picture '+f+', '+wrong);
 }
 assert.ok(acts>300&&looks>300&&calm>1000,[acts,looks,calm].join(' '));t.diagnostic(`${numbers} numbers; matrices asked for a picture while only the weight has changed: ${Math.round(a.calm/calm)} -> ${Math.round(b.calm/calm)}`);assert.ok(b.calm<a.calm*.6,'matrices '+Math.round(a.calm/calm)+' '+Math.round(b.calm/calm));
});
