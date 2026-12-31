// The new Rika's hand on an animal of the village: down on her knees as Elena goes (../pet-touch.js), for her skirt does not go over raised knees either; her own palm, measured on her skin.
// Under a long robe nobody sees what the legs do on the way; hers are seen: knees and ankles are put right, and knees and boots are on the ground by their drawn skin the whole way.
// palm, food: from the wrist, metres [along the fingers, to the thumb's side, out of the palm]; bow: how far her back bends over a high animal and over a low one; aside: how far to her right it stands.
import {createTouchBody} from '../pet-touch.js';
import {createEyes} from '../eye-line.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

export const HAND=Object.freeze({palm:Object.freeze([.075,0,.0275]),open:.1,food:Object.freeze([.125,.010,.026]),kneel:true,bow:Object.freeze([.55,1.35]),aside:.20});
// rika: body.js (or the page's actor): {rig, root, height, record}; poser, hull: pose.js. The root is set anew every frame: the pose is laid on it in her own frame, nothing has to be put back (later). low: how far down she is now.
export function createTouch({rika,poser:p,hull}){
 const {rig,root}=rika,bones=rig.joints,nodes=bones.map(joint=>joint.node),made=createTouchBody({id:'elena',own:HAND,root,nodes,bones,height:rika.height??1.64,eyes:rika.record?.living?.eyes??createEyes(nodes,'rika-new')});if(!made)return null;
 const {apply}=made,hand=p.J('RightHand'),place=new Vector3(),to=new Vector3(),turn=new Quaternion(),turned=new Quaternion();made.later=true;made.low=0;
 made.apply=(dt,o)=>{
  const ground=root.position.y,size=root.scaling.y;made.low=o.low;apply(dt,o);if(!(o.low>0))return;p.read();p.knees();p.read();place.copyFrom(hand.p);
  // Up or down until the lowest of knees and boots is on the ground; her hand stays where it is
  // (the whole arm from the shoulder: a hand's breadth at most).
  const low=(Math.min(hull.low('LeftBoot'),hull.low('RightBoot'),hull.low('LeftKnee'),hull.low('RightKnee'))*size+root.position.y-ground)*Math.min(1,o.low*5);
  root.position.y-=low;root.markAsDirty();
  if(o.firm>.01){const arm=p.fresh(p.J('RightArm'));place.subtractInPlace(arm.p);to.copyFrom(place);to.y+=low/size*o.firm;Quaternion.FromUnitVectorsToRef(place.normalize(),to.normalize(),turn);turn.multiplyToRef(arm.q,turned);p.set(arm,turned.normalize());}
 };
 return made;
}
