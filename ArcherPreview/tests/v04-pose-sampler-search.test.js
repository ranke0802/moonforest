// A long clip is read from the key of the last sample, not from its first key: the pose is Babylon's own, whatever the
// order of the times, and a clip that runs on looks at a few keys, however far into it the time is.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Animation,AnimationGroup,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';

const KEYS=222;
function long(t){
 const engine=new NullEngine(),scene=new Scene(engine),node=new TransformNode('bone',scene);node.rotationQuaternion=new Quaternion();t.after(()=>{scene.dispose();engine.dispose();});
 let reads=0,seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 // Uneven steps, and one pair of keys on the same frame (a cut).
 let at=0;const frames=Array.from({length:KEYS},(_,i)=>i===120?at:at+=i?.4+random():0),key=(i,value)=>({value,get frame(){reads++;return frames[i];}});
 const turn=new Animation('turn','rotationQuaternion',30,Animation.ANIMATIONTYPE_QUATERNION),move=new Animation('move','position',30,Animation.ANIMATIONTYPE_VECTOR3);
 turn.setKeys(frames.map((_,i)=>key(i,Quaternion.RotationYawPitchRoll(random(),random(),random()))));move.setKeys(frames.map((_,i)=>key(i,new Vector3(random(),random(),random()))));
 const group=new AnimationGroup('idle',scene);group.addTargetedAnimation(turn,node);group.addTargetedAnimation(move,node);group.normalize(0,at);
 const sampler=createCinematicPoseSampler({asset:{animationGroups:[group],transformNodes:[node],meshes:[]},config:{animations:{idle:'idle'}}});
 return {node,turn,move,sampler,end:at/30,random,reads:run=>{reads=0;run();return reads;}};
}

test('forwards, backwards and in leaps: the value Babylon gives',t=>{
 const {node,turn,move,sampler,end,random}=long(t),times=[0,end,0,end*.5];for(let i=0;i<200;i++)times.push(random()*end);for(let i=0;i<60;i++)times.push(end*i/60);for(let i=60;i--;)times.push(end*i/60);
 for(const time of times){
  sampler.sample([{clipId:'idle',time,weight:1}]);
  const q=turn.evaluate(Math.min(time*30,end*30)).clone(),p=move.evaluate(Math.min(time*30,end*30)).clone();
  assert.ok(Math.abs(Math.abs(Quaternion.Dot(q,node.rotationQuaternion))-1)<1e-12&&Vector3.Distance(p,node.position)<1e-12,'time '+time);
 }
});

test('a frame near the end of a long clip looks at a few keys',t=>{
 const {sampler,end,reads}=long(t),at=time=>sampler.sample([{clipId:'idle',time,weight:1}]);at(end*.9);
 const most=Math.max(...Array.from({length:30},(_,i)=>reads(()=>at(end*.9+i/60))));
 assert.ok(most<=16,`one sample of two tracks read ${most} key times`);
});
