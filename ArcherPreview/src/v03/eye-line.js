// Eye to eye (user 2026-12-26: "엘레나가 마부의 눈을 보고 이야기하는게 아니라 머리 위를 보고 이야기하는 것도 어색함"). Everybody who looked at somebody looked at a height over their feet
// (1.30 m over the footboard for the coachman, who sits; 1.45 m over the ground for child and grown man alike), from the joint of the neck and not from the eyes, and the nod was
// put on top of whatever nod the pose had. Here is where somebody's eyes are, which way the face looks, and how it has to be turned to look at a point.
// Their eyes are painted on the face and do not turn in it: the face has to do all of it.
//
// Lifetime: with the nodes it was asked for; nothing is made per frame.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {EYES} from './data/eye-line.js';

// Somebody without a row: Mixamo's head, metres on a body 1.7 high.
const PLAIN=Object.freeze({eye:Object.freeze([0,.10,.12]),ahead:Object.freeze([0,0,1])});
// A row read off the model that is there: the eyes of its own face sheet (data: {sheets}; its net is the skin's, or hangs on the Head joint) and its bind pose, in which the face looks
// level ahead. A head that is made anew brings its own. Null when there is nothing to read.
export function readEyes(data,skin){
 const sheet=data?.sheets?.lid??data?.sheets?.eyes,bone=skin?.skeleton?.bones.find(one=>/(^|[: .])Head$/.test(one.name)),inverse=bone?.getAbsoluteInverseBindMatrix?.();if(!sheet?.p?.length||!inverse)return null;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],p=sheet.p;for(let i=0;i<p.length;i++){const a=i%3;if(p[i]<lo[a])lo[a]=p[i];if(p[i]>hi[a])hi[a]=p[i];}
 const eye=new Vector3((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,hi[2]),ahead=Vector3.TransformNormal(new Vector3(0,0,1),inverse).normalize();if(sheet.j)Vector3.TransformCoordinatesToRef(eye,inverse,eye);
 return Number.isFinite(eye.x+eye.y+eye.z+ahead.x)?{eye:[eye.x,eye.y,eye.z],ahead:[ahead.x,ahead.y,ahead.z]}:null;
}
/** nodes: of one body; id: whose (data/eye-line.js), unknown: a head like most; row: read off the model itself (readEyes). Null without a head. */
export function createEyes(nodes,id=null,row=null){
 const head=nodes?.find(node=>/(^|[: .])Head$/.test(node.name));if(!head?.getWorldMatrix)return null;
 const own=row??EYES[id],{eye,ahead}=own??PLAIN;
 return {head,known:!!own,
  // The middle between the eyes, in the world; as the joints are now (fresh: every joint above asked anew).
  at(out,fresh=false){head.computeWorldMatrix(fresh);if(own)return Vector3.TransformCoordinatesFromFloatsToRef(eye[0],eye[1],eye[2],head.getWorldMatrix(),out);
   Vector3.TransformNormalFromFloatsToRef(eye[0],eye[1],eye[2],head.getWorldMatrix(),out);out.normalize().scaleInPlace(.156);return out.addInPlace(head.getAbsolutePosition());},
  // The way the face looks, of length one.
  way(out,fresh=false){head.computeWorldMatrix(fresh);Vector3.TransformNormalFromFloatsToRef(ahead[0],ahead[1],ahead[2],head.getWorldMatrix(),out);return out.normalize();},
 };
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const A=[0,0,0],B=[0,0,0];
// v turned by `yaw` about the world's up and then nodded by `nod` about the side of the heading it has by then.
function turned(v,yaw,nod,heading,out){
 const s=Math.sin(yaw),c=Math.cos(yaw),x=v[0]*c+v[2]*s,z=v[2]*c-v[0]*s,y=v[1],h=heading+yaw,sx=Math.cos(h),sz=-Math.sin(h),C=Math.cos(nod),S=Math.sin(nod),d=(x*sx+z*sz)*(1-C);
 out[0]=x*C-y*sz*S+sx*d;out[1]=y*C+(sz*x-sx*z)*S;out[2]=z*C+sx*y*S+sz*d;
}
const E=[0,0,0],N=[0,0,0];
/** How the face must look so that its eyes meet `to`: out.yaw (the heading, as atan2(x,z)), out.nod (down). eye, way: as the face is now; head, neck: where the two joints are;
 *  yawShare, nodShare: how much of the turn the neck has (it carries the head along). least: metres; nearer than that nobody is looked at. */
export function aimFace(out,{eye,way,head,neck=null,to,yawShare=.45,nodShare=.35}){
 const heading=Math.atan2(way.x,way.z),nod=-Math.asin(Math.max(-1,Math.min(1,way.y)));let yaw=heading,down=nod;
 E[0]=eye.x-head.x;E[1]=eye.y-head.y;E[2]=eye.z-head.z;const up=neck??head;N[0]=head.x-up.x;N[1]=head.y-up.y;N[2]=head.z-up.z;
 for(let i=0;i<5;i++){
  const a=wrap(yaw-heading),b=down-nod;turned(N,a*yawShare,b*nodShare,heading,A);turned(E,a,b,heading,B);
  const x=to.x-(up.x+A[0]+B[0]),y=to.y-(up.y+A[1]+B[1]),z=to.z-(up.z+A[2]+B[2]),far=Math.hypot(x,z);if(far<.05)break;yaw=Math.atan2(x,z);down=-Math.atan2(y,far);
 }
 out.yaw=yaw;out.nod=down;return out;
}
// How far a face looks past a pair of eyes, in radians: [the whole angle, aside, over (+) or under]. For tests and measurements.
export function missed(eye,way,to){
 const x=to.x-eye.x,y=to.y-eye.y,z=to.z-eye.z,l=Math.hypot(x,y,z)||1,far=Math.hypot(x,z);
 return [Math.acos(Math.max(-1,Math.min(1,(x*way.x+y*way.y+z*way.z)/l))),wrap(Math.atan2(way.x,way.z)-Math.atan2(x,z)),Math.asin(Math.max(-1,Math.min(1,way.y)))-Math.atan2(y,far)];
}
