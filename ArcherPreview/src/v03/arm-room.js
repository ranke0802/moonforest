// Arms keep clear of what is worn (user 2026-12-23: "가방이랑 손이랑 모델 겹친다"). The clips were made for a bare body: beside a wide skirt with a bag on it
// a swinging hand went through both. Where hand or forearm would stand in the skirt (skirt-legs.js inside), the whole arm is turned out at the shoulder by
// just so much, and comes back softly. A pose that stays (a clip held still) is not turned twice: the arm is put back before it is looked at again.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {OWN} from './skirt-legs.js';

// Metres on a body 1.65 high: air between hand and cloth, and round the forearm in its sleeve. sleeve: how much sooner it meets a bag. most: radians; ease: 1/s, how softly it comes back.
export const ROOM=Object.freeze({hand:.046,wrist:.050,fore:.066,sleeve:.056,most:.62,ease:9,turns:3});
const shoulder=new Vector3(),away=new Vector3(),out=new Vector3(),arm=new Vector3(),axis=new Vector3(),spot=new Vector3(),turn=new Quaternion(),whole=new Quaternion(),inverse=new Quaternion(),mix=new Quaternion();
export function createArmRoom(nodes,root,skirt,{spec=ROOM}={}){
 if(!skirt?.inside||OWN.noRoom?.(nodes))return null;const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),sides=[];
 for(const [s,l] of [['Left','L'],['Right','R']]){const up=named.get(s+'Arm'),fore=named.get(s+'ForeArm'),hand=named.get(s+'Hand');if(!up||!fore||!hand)continue;
  up.rotationQuaternion??=up.rotation.toQuaternion();const line=[];for(let k=hand;k?.computeWorldMatrix;k=k.parent)line.unshift(k);
  sides.push({up,fore,hand,tip:named.get('hand_f2'+l)??null,line,base:new Quaternion(),wrote:new Quaternion(),set:false,angle:0,axis:new Vector3(0,0,1),points:Array.from({length:5},()=>new Vector3())});}
 if(!sides.length)return null;
 const air=[spec.hand,spec.hand,spec.wrist,spec.fore,spec.fore];
 const undo=o=>{if(o.set&&o.up.rotationQuaternion.equals(o.wrote))o.up.rotationQuaternion.copyFrom(o.base);o.set=false;};
 function update(seconds){
  if(!(seconds>0))return;const size=Math.abs(root.absoluteScaling.y)||1;
  for(const o of sides){
   undo(o);if(o.busy){o.angle=0;continue;} // the hand is at something, and whoever put it there has seen to the cloth (pet-touch.js)
   o.line[0].computeWorldMatrix(true);for(let i=1;i<o.line.length;i++){o.line[i].markAsDirty();o.line[i].computeWorldMatrix();}
   shoulder.copyFrom(o.up.getAbsolutePosition());const e=o.fore.getAbsolutePosition(),h=o.hand.getAbsolutePosition(),p=o.points;
   if(o.tip){o.tip.computeWorldMatrix(true);p[1].copyFrom(o.tip.getAbsolutePosition());p[0].copyFrom(p[1]).subtractInPlace(h).scaleInPlace(.42).addInPlace(p[1]);}
   else{p[0].copyFrom(h).subtractInPlace(e).normalize().scaleInPlace(.15*size).addInPlace(h);p[1].copyFrom(h).addInPlace(p[0]).scaleInPlace(.5);}
   p[2].copyFrom(h);p[3].copyFrom(e).subtractInPlace(h).scaleInPlace(.33).addInPlace(h);p[4].copyFrom(e).subtractInPlace(h).scaleInPlace(.66).addInPlace(h);
   whole.copyFromFloats(0,0,0,1);let need=0;
   for(let k=0;k<spec.turns;k++){
    let most=0;for(let i=0;i<5;i++){const deep=skirt.inside(p[i],away,i>1?spec.sleeve:0)+air[i]*size;if(deep<=0||away.lengthSquared()<.5)continue;
     arm.copyFrom(p[i]).subtractInPlace(shoulder);const far=arm.length();Vector3.CrossToRef(arm,away,spot);const lever=spot.length()/Math.max(far,1e-6);if(lever<.25)continue;const by=Math.min(spec.most,deep/(far*lever));if(by>most){most=by;out.copyFrom(spot).normalize();}}
    if(most<1e-4)break;Quaternion.RotationAxisToRef(out,most,turn);turn.multiplyToRef(whole,whole);need+=most;
    for(const q of p){q.subtractInPlace(shoulder);q.rotateByQuaternionToRef(turn,q);q.addInPlace(shoulder);}
    if(need>=spec.most)break;
   }
   // out at once, back softly
   const w=Math.min(1,Math.abs(whole.w)),angle=2*Math.acos(w),sin=Math.sqrt(Math.max(0,1-w*w)),flip=whole.w<0?-1:1;if(sin>1e-4)axis.copyFromFloats(whole.x*flip/sin,whole.y*flip/sin,whole.z*flip/sin);
   const back=o.angle*Math.exp(-seconds*spec.ease);if(angle>=back&&sin>1e-4){o.angle=Math.min(angle,spec.most);o.axis.copyFrom(axis);}else o.angle=back<2e-3?0:back;
   if(!o.angle)continue;
   Quaternion.RotationAxisToRef(o.axis,o.angle,turn);o.base.copyFrom(o.up.rotationQuaternion);turn.multiplyToRef(o.up.absoluteRotationQuaternion,mix);
   Quaternion.InverseToRef(o.up.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(mix,o.up.rotationQuaternion);o.up.rotationQuaternion.normalize();o.wrote.copyFrom(o.up.rotationQuaternion);o.set=true;
   o.up.markAsDirty();o.up.computeWorldMatrix(true);o.fore.markAsDirty();o.hand.markAsDirty();
  }
 }
 return {sides,update,rest(){for(const o of sides){undo(o);o.angle=0;}}};
}
