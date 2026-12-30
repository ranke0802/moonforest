// The longsword at Joachim's hip: the copy beside the player and the warrior's own scabbard while he is played sit alike.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {SWORD_SADDLE,SWORD_SEAT,createPartySword,wornSeat} from '../src/v03/party/party-sword.js';
import {DEFAULT_SCABBARD_CONFIG as REST} from '../src/v03/scabbard-stance.js';

const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,`${a} ~ ${b}`);
function rig(){
 const engine=new NullEngine(),scene=new Scene(engine),actor=new TransformNode('hero',scene),hips=new TransformNode('Hips',scene),hand=new TransformNode('RightHand',scene);hips.parent=hand.parent=actor;
 const anchor=new TransformNode('v03-scabbard-anchor',scene);anchor.parent=hips;anchor.position.set(REST.posX,REST.posY,REST.posZ);anchor.rotationQuaternion=Quaternion.RotationYawPitchRoll(REST.rotY,REST.rotX,REST.rotZ);
 const sheath=CreateBox('sheath',{size:.1},scene);sheath.parent=anchor;const belt=CreateBox('v03-scabbard-belt-harness',{size:.05},scene);belt.parent=hips;
 const sword=CreateBox('Golden_Oathblade',{size:.1},scene);sword.parent=hand;sword.rotationQuaternion=Quaternion.Identity();
 const scabbard={scabbardAnchor:anchor,beltHarnessMesh:belt,sheathedPose:{position:[0,-.1,0],spin:0,scaling:[1,1,1]},combatSwordScale:1,swordHomeInfo:{parent:hand,pos:new Vector3(),rot:Quaternion.Identity(),scale:Vector3.One()}};
 const own=name=>{const node=new TransformNode('his-'+name,scene);return node;},body={seat:name=>({node:own(name),turn:Quaternion.Identity(),size:1})};
 return {engine,scene,actor,scabbard,body,anchor,belt,sword};
}

test('his sheath hangs broader, lower and further back than hers, and the straps turn with it',()=>{
 const r=rig(),made=createPartySword({scene:r.scene,actor:r.actor,scabbard:r.scabbard,body:r.body,heroAsset:null});
 assert.ok(made.anchor,'the sheath is copied');near(made.anchor.position.x,REST.posX+SWORD_SEAT.fwd);near(made.anchor.position.y,REST.posY+SWORD_SEAT.up);near(made.anchor.position.z,REST.posZ-SWORD_SEAT.out);
 const tip=q=>Vector3.Down().applyRotationQuaternion(q),his=tip(made.anchor.rotationQuaternion),hers=tip(r.anchor.rotationQuaternion);
 assert.ok(his.x<hers.x-.2,'the tip swings back');assert.ok(his.z>hers.z,'and in toward the leg');
 const belt=r.scene.getTransformNodeByName?.('his-Hips')?.getDescendants(false).find(node=>/belt/.test(node.name));assert.ok(belt);
 // The strap keeps its place beside the throat.
 const before=r.belt.position.subtract(r.anchor.position).applyRotationQuaternion(Quaternion.Inverse(r.anchor.rotationQuaternion)),after=belt.position.subtract(made.anchor.position).applyRotationQuaternion(Quaternion.Inverse(made.anchor.rotationQuaternion));
 for(const k of ['x','y','z'])near(before[k],after[k]);
 near(r.anchor.position.z,REST.posZ);made.dispose();r.engine.dispose();
});

test('the warrior\'s own scabbard takes the same seat while he is played',()=>{
 const r=rig(),made=createPartySword({scene:r.scene,actor:r.actor,scabbard:r.scabbard,body:r.body,heroAsset:null}),worn=wornSeat();
 near(worn.posX,made.anchor.position.x);near(worn.posY,made.anchor.position.y);near(worn.posZ,made.anchor.position.z);
 const turn=Quaternion.RotationYawPitchRoll(worn.rotY,worn.rotX,worn.rotZ);assert.ok(Math.abs(Quaternion.Dot(turn,made.anchor.rotationQuaternion))>1-1e-6);
 // With her in the saddle behind him both swing clear, and come back.
 made.saddle(true);const ride=wornSeat(SWORD_SADDLE);near(ride.posZ,made.anchor.position.z);near(made.anchor.position.z,REST.posZ-SWORD_SADDLE.out);
 made.saddle(false);near(made.anchor.position.z,REST.posZ-SWORD_SEAT.out);
 made.dispose();r.engine.dispose();
});
// 2026-12-30: in Alber a sword stands on its true edge. Where he cuts by the recorded strokes (no fencer under him yet) the blade turns about its own line in his fist, and nothing else of it moves.
test('the blade turns about its own line in his fist where a recorded cut asks for an edge, and lies as before when it is over',()=>{
 const r=rig(),home=Quaternion.RotationYawPitchRoll(.4,.3,1.1);r.scabbard.swordHomeInfo.rot=home;const made=createPartySword({scene:r.scene,actor:r.actor,scabbard:r.scabbard,body:r.body,heroAsset:null});made.put('hand');
 const look=()=>{const q=made.blade.rotationQuaternion,b=new Vector3(0,-1,0).applyRotationQuaternion(q),e=new Vector3(1,0,0).applyRotationQuaternion(q),k=new Vector3(0,1,0);k.subtractInPlace(b.scale(Vector3.Dot(k,b)));return {b,turn:Math.atan2(Vector3.Dot(Vector3.Cross(k,e),b),Vector3.Dot(k,e)),at:made.blade.position.clone()};},before=look();
 for(const a of [-1.5,.7,2.9]){made.edge(a);const now=look();near(Math.cos(now.turn-a),1,1e-4);near(Vector3.Dot(now.b,before.b),1);near(Vector3.Distance(now.at,before.at),0);}
 made.edge(null);near(Math.cos(look().turn-before.turn),1);made.edge(1);made.put('hip');made.put('hand');near(Math.cos(look().turn-before.turn),1);made.dispose();r.engine.dispose();
});
