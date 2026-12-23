import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createRetarget,readPose,readRig} from '../src/v03/party/party-rig.js';
import {LADY,PILLION} from '../src/v03/party/party.js';

// A body that stands with its arms hanging, palms to its thighs; `hands`: with the palm, finger row and thumb of the new hand.
function body(scene,hands){
 const rows=[['Hips',null,0,.95,0],['Spine','Hips',0,1.05,0],['Spine2','Spine',0,1.25,0]];
 for(const [s,o] of [['Left',1],['Right',-1]]){rows.push([s+'Arm','Spine2',.16*o,1.30,0],[s+'ForeArm',s+'Arm',.17*o,1.08,0],[s+'Hand',s+'ForeArm',.18*o,.87,.01],[s+'UpLeg','Hips',.08*o,.88,0],[s+'Leg',s+'UpLeg',.09*o,.5,0],[s+'Foot',s+'Leg',.1*o,.1,-.02],[s+'ToeBase',s+'Foot',.1*o,.03,.1]);
  if(hands)rows.push(['hand_f1'+s[0],s+'Hand',.18*o,.80,.012],['hand_f2'+s[0],'hand_f1'+s[0],.172*o,.77,.014],['hand_th'+s[0],s+'Hand',.176*o,.84,.03],['cloth_sv'+s[0],s+'ForeArm',.18*o,.95,-.03]);}
 const at=new Map(),bones=rows.map(([name,up,x,y,z])=>{const node=new TransformNode(name,scene),parent=up&&at.get(up);node.rotationQuaternion=new Quaternion();node.parent=parent?.node??null;node.position.set(x-(parent?.x??0),y-(parent?.y??0),z-(parent?.z??0));at.set(name,{node,x,y,z});return {name:'mixamorig:'+name,getTransformNode:()=>node,getAbsoluteInverseBindMatrix:()=>Matrix.Translation(-x,-y,-z)};});
 return {asset:{skeletons:[{bones}]},node:name=>at.get(name).node,where:name=>{const n=at.get(name).node;n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();}};
}
const at=(b,name)=>{for(let n=b.node(name),l=[];;){l.unshift(n);n=n.parent;if(!n){for(const k of l)k.computeWorldMatrix(true);break;}}return b.where(name);};
function ride(options){const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const her=body(scene,false),second=body(scene,true),from=readRig(her.asset),to=readRig(second.asset),carry=createRetarget(from,to);readPose(from);carry.apply(1,options);return {engine,second,carry,from};}

test('the second rider’s palms lie against the first one’s sides, thumbs up, fingers ahead and closing inward',()=>{
 const {engine,second}=ride({hands:true,hold:PILLION.hold,sit:PILLION.sit});
 for(const [l,s,o] of [['L','Left',1],['R','Right',-1]]){
  const hand=at(second,s+'Hand'),one=at(second,'hand_f1'+l),two=at(second,'hand_f2'+l),thumb=at(second,'hand_th'+l),f=one.subtract(hand).normalize(),g=two.subtract(one).normalize();
  assert.ok(Math.abs(hand.x-PILLION.hold.out*o)<.02,s+' '+hand.x);assert.ok(f.z>.75,'ahead '+f.z);assert.ok(f.x*o<-.3,'turned in '+f.x);assert.ok(thumb.y>hand.y+.01,'thumb up');assert.ok(g.x*o<f.x*o-.1,'the fingers close: '+f.x+' '+g.x);
 }engine.dispose();
});
test('a broad back between the thighs: both knees go out, the shins hang as before',()=>{
 const a=ride({}),b=ride({open:.24});
 for(const [s,o] of [['Left',1],['Right',-1]]){const out=(at(b.second,s+'Leg').x-at(a.second,s+'Leg').x)*o;assert.ok(out>.07&&out<.11,s+' '+out);const shin=x=>at(x.second,s+'Foot').subtract(at(x.second,s+'Leg'));assert.ok(Vector3.Distance(shin(a),shin(b))<1e-6);}
 a.engine.dispose();b.engine.dispose();
});
test('feet without a stirrup hang: toes down, the ankle where it was',()=>{
 const a=ride({}),b=ride({limp:PILLION.limp});for(const s of ['Left','Right']){assert.ok(Vector3.Distance(at(a.second,s+'Foot'),at(b.second,s+'Foot'))<1e-6);const drop=at(a.second,s+'ToeBase').y-at(b.second,s+'ToeBase').y;assert.ok(drop>.04,s+' '+drop);}
 a.engine.dispose();b.engine.dispose();
});
test('fingers are soft when nothing is held, and cloth keeps its own turn on a moved arm',()=>{
 const {engine,second,carry,from}=ride({hands:true,hold:PILLION.hold}),turn=Quaternion.RotationAxis(Vector3.Right(),.3);second.node('cloth_svL').rotationQuaternion.copyFrom(turn);
 readPose(from);carry.apply(1,{});assert.ok(1-Math.abs(Quaternion.Dot(second.node('cloth_svL').rotationQuaternion,turn))<1e-9);
 const hand=at(second,'LeftHand'),one=at(second,'hand_f1L'),two=at(second,'hand_f2L'),bend=Math.acos(Vector3.Dot(one.subtract(hand).normalize(),two.subtract(one).normalize()));assert.ok(bend>.2&&bend<1.2,'bend '+bend);engine.dispose();
});
test('in her saddle a longer or a shorter rider has both feet in the irons and both hands at the reins (2026-12-23)',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const her=body(scene,false),his=body(scene,true),from=readRig(her.asset),to=readRig(his.asset),carry=createRetarget(from,to);
 // She sits: thighs out and ahead, shins down, both hands before her.
 for(const [s,o] of [['Left',1],['Right',-1]]){her.node(s+'UpLeg').rotationQuaternion=Quaternion.RotationYawPitchRoll(0,-.9,.35*o);her.node(s+'Leg').rotationQuaternion=Quaternion.RotationYawPitchRoll(0,1.05,-.1*o);her.node(s+'Arm').rotationQuaternion=Quaternion.RotationYawPitchRoll(0,-.5,0);her.node(s+'ForeArm').rotationQuaternion=Quaternion.RotationYawPitchRoll(0,-1.2,0);}
 for(const fit of [1.08,.94]){
  carry.fit=fit;readPose(from);carry.apply(1,{irons:true});
  const want=name=>at(her,name).subtract(at(her,'Hips')),have=name=>at(his,name).subtract(at(his,'Hips')).scale(fit);
  for(const s of ['Left','Right']){assert.ok(Vector3.Distance(want(s+'Hand'),have(s+'Hand'))<.004,`${fit} ${s} hand`);const a=want(s+'Foot'),b=have(s+'Foot');
   // The ankle is as much higher as his boot is, so the soles stand on the same tread.
   assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.004,`${fit} ${s} foot`);assert.ok(Math.abs(b.y-a.y-.1*(fit-1))<.004,`${fit} ${s} height ${b.y-a.y}`);}
  carry.apply(1,{});assert.ok(Math.abs(at(his,'LeftFoot').subtract(at(his,'Hips')).scale(fit).y-want('LeftFoot').y)>.02,'without it they hang where the leg ends');
 }engine.dispose();
});
// User 2026-12-23: the thigh goes forward round the horse, so the skirt can show its line; until then both stood straight out.
test('a seat astride: thighs out, ahead and down, shins at the horse’s sides, both the same',()=>{
 for(const sit of [PILLION.sit,LADY.sit]){const {engine,second}=ride({sit});
  for(const [s,o] of [['Left',1],['Right',-1]]){const h=at(second,s+'UpLeg'),k=at(second,s+'Leg'),f=at(second,s+'Foot'),t=k.subtract(h).normalize(),n=f.subtract(k).normalize();
   assert.ok(Math.abs(Math.atan2(t.x*o,t.z)-sit.out)<.02);assert.ok(Math.abs(Math.asin(-t.y)-sit.down)<.02);assert.ok(n.y<-.88&&n.x*o>.2&&n.z<0,s+' '+n);}
  engine.dispose();}
});
