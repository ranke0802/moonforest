import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createPlayerGaze,naturalGazeYaw,PLAYER_GAZE_LIMITS} from '../src/v03/player-gaze.js';

function makeRig(tCtx,{actorPos=[0,0,0],actorYaw=0}={}){
 const engine=new NullEngine(),scene=new Scene(engine);
 scene.useRightHandedSystem=true;
 tCtx.after(()=>{scene.dispose();engine.dispose();});
 const actor=new TransformNode('warrior',scene);
 actor.position.set(...actorPos);
 actor.rotation.set(0,actorYaw,0);
 const spine=new TransformNode('mixamorig:Spine2',scene);spine.parent=actor;spine.position.set(0,1.0,0);spine.rotationQuaternion=Quaternion.Identity();
 const neck=new TransformNode('mixamorig:Neck',scene);neck.parent=spine;neck.position.set(0,.22,0);neck.rotationQuaternion=Quaternion.Identity();
 const head=new TransformNode('mixamorig:Head',scene);head.parent=neck;head.position.set(0,.12,0);head.rotationQuaternion=Quaternion.Identity();
 const nose=new TransformNode('nose-probe',scene);nose.parent=head;nose.position.set(0,0,1);
 const headForward=()=>{
  actor.computeWorldMatrix(true);head.computeWorldMatrix(true);nose.computeWorldMatrix(true);
  return nose.getAbsolutePosition().subtract(head.getAbsolutePosition()).normalize();
 };
 return {actor,spine,neck,head,nodes:[spine,neck,head],headForward};
}

test('naturalGazeYaw stays within comfortable human limits and eases smoothly behind the back',()=>{
 const max=PLAYER_GAZE_LIMITS.maxTotalYaw;
 assert.ok(Math.abs(naturalGazeYaw(0.4)-0.4)<1e-6,'small angle turns directly toward speaker');
 assert.equal(naturalGazeYaw(Math.PI/2),max,'90 deg side clamps to natural ~46 deg limit');
 assert.equal(naturalGazeYaw(-Math.PI/2),-max,'-90 deg clamps symmetrically');
 const overShoulder=naturalGazeYaw(2.1); // ~120 deg behind-right (walking past Jeffrey at gate)
 assert.ok(overShoulder>0.4&&overShoulder<=max,'behind-side produces natural over-the-shoulder glance, never owl twist');
 assert.equal(naturalGazeYaw(Math.PI),0,'dead directly behind spine relaxes to 0');
});

test('player gaze turns naturally toward Jeffrey at the village gate, never drifts across frames, and relaxes cleanly after talk',tCtx=>{
 // Hero walking south through village north gate (facing -Z, yaw = PI); Jeffrey stands to her right/west at (-2.6, 0, 55)
 const rig=makeRig(tCtx,{actorPos:[0,0,53.8],actorYaw:Math.PI});
 const gaze=createPlayerGaze({actor:rig.actor,nodes:rig.nodes,forwardYaw:()=>0});
 assert.equal(gaze.ready,true);

 const baseFwd=rig.headForward();
 assert.ok(Math.abs(baseFwd.x)<1e-4&&baseFwd.z<-0.99,'initially facing straight south (-Z)');

 gaze.setTarget({x:-2.6,y:0,z:55},1.75);
 for(let i=0;i<30;i++){
  gaze.restore();
  gaze.apply(0.016,true);
 }
 const towardJeffrey=rig.headForward();
 assert.ok(towardJeffrey.x<-0.45,`head turns west (-X) toward Jeffrey (got x=${towardJeffrey.x.toFixed(3)})`);
 assert.ok(towardJeffrey.z<-0.55,'never over-twists past natural front/side hemisphere');
 assert.ok(towardJeffrey.y>0.02,'looks slightly up toward taller Jeffrey (1.75m vs 1.60m)');
 const info=gaze.inspect();
 assert.ok(Math.abs(info.yawDeg)<=46.5,`yaw stays within natural limit (got ${info.yawDeg} deg)`);

 // Repeated frames without animation overwrite must not accumulate drift
 const snap=towardJeffrey.clone();
 for(let i=0;i<60;i++){
  gaze.restore();
  gaze.apply(0.016,true);
 }
 assert.ok(Vector3.Distance(rig.headForward(),snap)<0.02,'zero accumulation across repeated frames');

 // Clearing target smoothly relaxes back to original forward direction
 gaze.setTarget(null);
 for(let i=0;i<40;i++){
  gaze.restore();
  gaze.apply(0.016,true);
 }
 const relaxed=rig.headForward();
 assert.ok(Math.abs(relaxed.x)<1e-3&&relaxed.z<-0.999,'returns cleanly to forward idle after dialogue ends');
 assert.equal(gaze.inspect().active,false);
});
