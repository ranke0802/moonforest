// How a companion's own body gets on and off the horse (0.4, chapter 2, user 2026-12-23: "말 탑승하고 내리는 장면이 생략돼있음.
// 리카의 말 탑승, 하차, 휘슬 모션 참고해줘"). The warrior's climb (riding-transfer-pose.js) works on joints and in the saddle's
// own space, so it is run on this body itself: its own feet stand on the ground and in the iron, its own hands hold the
// saddle, whatever its size. The seat it ends in is the ordinary one of the ride (party.js), so nothing jumps.
//
// Lifetime: one per body, made at its first call for the horse, disposed with the body. No allocation per frame.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createBonePose} from '../bone-pose.js';
import {HINGES} from '../joint-settle.js';
import {SKIRTED,createRiderTransferPose} from '../riding-transfer-pose.js';

const REST=new Vector3(),m=name=>'mixamorig:'+name,smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
// The whistle: upper arm and forearm [up, front, left], the warrior's own (riding-horse.js) turned to where each one's mouth is.
export const WHISTLE=Object.freeze({
 elena:Object.freeze([[-.62,.62,-.34],[.865,-.11,.49]]),
 // His shoulders are broader and his face is farther ahead of them.
 joachim:Object.freeze([[-.50,.74,-.16],[.82,-.06,.58]]),
});

// pillion: {behind, raise} of the one who sits behind; whistle: the two directions above.
export function createClimber(body,{scene,pillion=null,whistle=WHISTLE.elena}){
 const anchor=new TransformNode('party-mount-ground',scene),root=body.root,joints=new Map(),also=[];
 for(const {name,node} of body.rig.joints){if(!joints.has(m(name)))joints.set(m(name),node);if(!/^cloth_/.test(name))also.push(node);}
 // Hands made of one palm and one row of fingers (party-rig.js grips).
 for(const [side,l] of [['Left','L'],['Right','R']]){const row=joints.get(m('hand_f1'+l));if(row)joints.set(m(side+'HandMiddle1'),row);}
 // What carries the body: its own root, moved and turned from where the seat has set it.
 const base=new Quaternion(),from=new Vector3(),turned=new Quaternion();
 const lift={position:new Vector3(),rotation:new Vector3(),markAsDirty(){
  root.position.copyFrom(from).addInPlace(this.position);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,this.rotation.y,turned);turned.multiplyToRef(base,root.rotationQuaternion);root.markAsDirty();
 }};
 const transfer=createRiderTransferPose(anchor,{lift,joints,also,pillion,bones:body.rig.joints,hinge:HINGES[body.spec?.id]??null,skirted:/elena/.test(body.spec?.id??body.id??'')?SKIRTED:null});
 const arm=createBonePose(root,[[m('RightArm'),m('RightForeArm'),whistle[0]],[m('RightForeArm'),m('RightHand'),whistle[1]]],{nodes:body.rig.joints.map(joint=>joint.node)});
 // The reins: in his hands, or laid over the pommel before he has them (0) and when he lets go.
 const hands=['LeftHandMiddle1','RightHandMiddle1'].map(name=>joints.get(m(name))),grips=['left','right'].map(side=>new TransformNode('party-mount-rein-'+side,scene));
 let seat=null,yaw=0;
 const settle=()=>{seat();root.markAsDirty();base.copyFrom(root.rotationQuaternion);from.copyFrom(root.position);lift.position.setAll(0);lift.rotation.setAll(0);};
 return {
  body,grips,get ready(){return transfer.ready;},
  // held 0..1; saddle: whose pommel they lie on.
  reins(held,saddle){
   for(let i=0;i<2;i++){hands[i].computeWorldMatrix(true);REST.copyFromFloats(i?-.055:.055,.19,.17);Vector3.TransformCoordinatesToRef(REST,saddle.getWorldMatrix(),REST);Vector3.LerpToRef(REST,hands[i].absolutePosition,held,grips[i].position);}
   return grips;
  },
  // Over whatever the body does on the ground.
  whistle(weight){if(weight>0)arm.apply(weight);},
  // The pose it stands in right now, at `spot`, facing `heading`: the climb begins there, the way down ends there.
  stand(spot,heading){anchor.position.copyFromFloats(spot.x,spot.y,spot.z);yaw=heading;transfer.capture();},
  // t 0..1: from the ground to the seat. seated(): puts the body in the ordinary seat. heading: the horse's.
  draw(t,{saddle,seated,down=false,heading=yaw}){
   seat=seated;
   // It may stand turned a little to the horse: the turn into the saddle's line is part of the first (last) step.
   const off=Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading));
   transfer.apply(t,saddle,anchor.position,settle,down,off*(1-smooth(0,.3,t)));
  },
  // The near foot out of the iron and ahead of it, for the one who climbs up behind.
  lend(weight,saddle){transfer.lend(weight,saddle);},
  dispose(){anchor.dispose();for(const grip of grips)grip.dispose();},
 };
}
