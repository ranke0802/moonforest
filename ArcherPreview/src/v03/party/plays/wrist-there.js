// The last centimetre of a hand in a told picture (plays/*.js): after the pose, its elbow and its wrist are settled the hand is up to two centimetres beside the place it was sent to, and moves with the clip.
// Where two hands meet, or a hand lies on something, the whole arm is turned at the shoulder by those one or two degrees, so that the wrist is where it belongs. Called from draw(): the bodies are posed,
// nothing has been drawn. Nothing is made per call.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
const has=new Vector3(),want=new Vector3(),turn=new Quaternion(),world=new Quaternion(),up=new Quaternion(),NONE=new Quaternion();
/** side: 'Left' | 'Right'; to: a point of the world; most: radians the arm may be turned for it. Says how far the wrist still is from there, in metres. */
export function wristThere(rig,side,to,most=.12){
 const arm=rig?.find(m(side+'Arm')),fore=rig?.find(m(side+'ForeArm')),hand=rig?.find(m(side+'Hand'));if(!arm?.parent||!arm.rotationQuaternion||!fore||!hand)return Infinity;
 arm.computeWorldMatrix(true);fore.computeWorldMatrix(true);hand.computeWorldMatrix(true);const S=arm.absolutePosition;hand.absolutePosition.subtractToRef(S,has);to.subtractToRef(S,want);
 if(has.lengthSquared()<1e-6||want.lengthSquared()<1e-6)return Infinity;has.normalize();want.normalize();Quaternion.FromUnitVectorsToRef(has,want,turn);
 const by=2*Math.acos(Math.min(1,Math.abs(turn.w)));if(by>most)Quaternion.SlerpToRef(NONE,turn,most/by,turn);
 turn.multiplyToRef(arm.absoluteRotationQuaternion,world);arm.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(world,arm.rotationQuaternion);
 arm.computeWorldMatrix(true);fore.computeWorldMatrix(true);hand.computeWorldMatrix(true);return Vector3.Distance(hand.absolutePosition,to);
}
