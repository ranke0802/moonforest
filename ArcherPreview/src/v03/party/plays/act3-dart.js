// Behind Joachim's back (chapter 2, act 3 c2-dart; until 2026-12-30 a painting). He has asked whether all is well behind him, and looks out at the road again; Halian says that it is, and then his hand comes up.
// A short pipe lies in his fist at his thigh the whole time. The hand takes it up to his lips, slowly, and stays there: nothing else in the picture moves. In the next line it has struck, and the hand goes down again.
// One tube (small-things.js), one draw; gone with the set.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
import {ACT3_POSES} from '../poses/act3.js';
import {dressThing} from './small-things.js';

// Seconds of the picture: when the hand sets out, and when the pipe is at his lips; gone: when it goes down again, after the strike. long: of the pipe, metres; held: from the lips to the middle of the fist; hollow: from the wrist to there along the fingers and out of the palm.
export const PIPE=Object.freeze({from:1.15,there:2.65,gone:.75,long:.30,held:.10,hollow:Object.freeze([.090,.022]),mouth:Object.freeze([-.010,.112])});
// How far the joints of a closed hand are bent, in radians: of each finger the three, of the thumb.
const FINGERS=Object.freeze(['Index','Middle','Ring','Pinky']),BENT=Object.freeze([1.18,1.42,.75]),THUMB=Object.freeze([.42,.55,.40]);
const POSE=Object.freeze({points:ACT3_POSES.pipeUp.points.right,thumbs:ACT3_POSES.pipeUp.thumbs.right});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
export default function dart(stage){
 let pipe=null,time=0,up=false,down=false;const hand=new Vector3(),tip=new Vector3(),thumb=new Vector3(),palm=new Vector3(),lips=new Vector3(),along=new Vector3(),aim=new Vector3(),fist=new Vector3(),to={left:null,right:new Vector3()};
 const he=()=>stage.people.get('h'),node=(one,name)=>{const n=one?.rig?.find(name);if(n)n.computeWorldMatrix(true);return n;};
 // His lips: under the eyes' height, before the head's joint (metres up and ahead of what the director keeps as his head).
 function mouthOf(one,out){const s=Math.sin(one.yaw),c=Math.cos(one.yaw);out.set(one.head.x+s*PIPE.mouth[1],one.head.y+PIPE.mouth[0],one.head.z+c*PIPE.mouth[1]);return out;}
 // From his lips to the side of Joachim's neck.
 function wayOf(one,out){const j=stage.people.get('j');mouthOf(one,lips);if(j)out.set(j.head.x-lips.x,j.head.y-.12-lips.y,j.head.z-lips.z);else out.set(Math.sin(one.yaw),0,Math.cos(one.yaw));return out.normalize();}
 // The fist: every finger bent toward the palm joint by joint, the thumb laid over them. His hands have the joints for it (the other two have not).
 const turn=new Quaternion(),world=new Quaternion(),over=new Quaternion(),axis=new Vector3(),across=new Vector3();
 const bend=(joint,about,by)=>{if(!joint?.parent||!joint.rotationQuaternion)return;joint.computeWorldMatrix(true);Quaternion.RotationAxisToRef(about,by,turn);turn.multiplyToRef(joint.absoluteRotationQuaternion,world);joint.parent.absoluteRotationQuaternion.conjugateToRef(over);over.multiplyToRef(world,joint.rotationQuaternion);joint.computeWorldMatrix(true);};
 function fistOf(one){
  Vector3.CrossToRef(tip,palm,axis);axis.normalize();for(let f=0;f<4;f++)for(let k=0;k<3;k++)bend(one.rig.find(m('RightHand'+FINGERS[f]+(k+1))),axis,BENT[k]);
  // the thumb comes round the other way, over the first joints
  across.copyFrom(tip).scaleInPlace(-.55).addInPlace(axis.scaleInPlace(-1)).normalize();for(let k=0;k<3;k++)bend(one.rig.find(m('RightHandThumb'+(k+1))),across,THUMB[k]);
 }
 return {
  async prepare(){pipe=dressThing(stage.scene,'v04-told-pipe',[[0,.0052,'#5b4327'],[.004,.0085,'#8a6a3c'],[.09,.0080,'#a5834c'],[.094,.0092,'#6d4f2c'],[.104,.0092,'#6d4f2c'],[.108,.0078,'#a5834c'],[.20,.0076,'#a07e48'],[.204,.0088,'#6d4f2c'],[.212,.0088,'#6d4f2c'],[.216,.0074,'#a07e48'],[PIPE.long,.0072,'#8a6a3c'],[PIPE.long+.0005,.0030,'#231a10']]);await pipe.ready;},
  open(){time=0;up=false;},close(){pipe?.dispose();pipe=null;},
  shot(name){if(name==='behind'||name==='struck'){time=0;down=false;}if(name==='behind')up=false;},
  update(dt){
   time+=dt;const one=he();if(!one)return;
   // It has struck: the hand with the pipe comes down again, and he does not look.
   if(stage.cam==='struck'){if(!down&&time>PIPE.gone){down=true;up=false;stage.cue({h:{pose:'pipeLow',look:'down'}});}return;}
   if(stage.cam!=='behind'&&stage.cam!=='h')return;if(!up&&time>PIPE.from){up=true;stage.cue({h:{pose:'pipeUp'}});}
  },
  // The fist: a hand's breadth before his lips on the way of the pipe, its hollow round it (the hand as poses/act3.js pipeUp has it).
  reach(one){
   if(one.role!=='h')return null;wayOf(one,aim);const s=Math.sin(one.yaw),c=Math.cos(one.yaw),l=one.rig?.left??1,{points,thumbs}=POSE;
   tip.set(s*points[1]+c*l*points[2],points[0],c*points[1]-s*l*points[2]).normalize();thumb.set(s*thumbs[1]+c*l*thumbs[2],thumbs[0],c*thumbs[1]-s*l*thumbs[2]);const d=Vector3.Dot(thumb,tip);thumb.x-=tip.x*d;thumb.y-=tip.y*d;thumb.z-=tip.z*d;thumb.normalize();Vector3.CrossToRef(tip,thumb,palm);palm.scaleInPlace(-1);
   to.right.set(lips.x+aim.x*PIPE.held-tip.x*PIPE.hollow[0]-palm.x*PIPE.hollow[1],lips.y+aim.y*PIPE.held-tip.y*PIPE.hollow[0]-palm.y*PIPE.hollow[1],lips.z+aim.z*PIPE.held-tip.z*PIPE.hollow[0]-palm.z*PIPE.hollow[1]);return to;
  },
  // In the hollow of the fist wherever the hand is; across the palm as a stick is held, and turned to his mouth as it gets there.
  draw(){
   const one=he();if(!pipe||!one?.rig){pipe?.show(false);return;}const wrist=node(one,m('RightHand')),mid=node(one,m('RightHandMiddle1')),root=node(one,m('RightHandThumb1'));if(!wrist||!mid){pipe.show(false);return;}
   hand.copyFrom(wrist.absolutePosition);tip.copyFrom(mid.absolutePosition).subtractInPlace(hand).normalize();if(root)thumb.copyFrom(root.absolutePosition).subtractInPlace(hand);else thumb.set(0,1,0);
   const d=Vector3.Dot(thumb,tip);thumb.x-=tip.x*d;thumb.y-=tip.y*d;thumb.z-=tip.z*d;thumb.normalize();Vector3.CrossToRef(tip,thumb,palm);palm.scaleInPlace(-1);fistOf(one);
   fist.copyFrom(hand);fist.x+=tip.x*PIPE.hollow[0]+palm.x*PIPE.hollow[1];fist.y+=tip.y*PIPE.hollow[0]+palm.y*PIPE.hollow[1];fist.z+=tip.z*PIPE.hollow[0]+palm.z*PIPE.hollow[1];
   const k=stage.cam==='struck'?down?1-ease((time-PIPE.gone)/.45):1:up?ease((time-PIPE.from-.5)/(PIPE.there-PIPE.from-.5)):0;wayOf(one,aim);along.copyFrom(thumb).scaleInPlace(-1);Vector3.LerpToRef(along,aim,k,along);along.normalize();
   // At his mouth it begins at the lips themselves.
   const back=PIPE.held;tip.copyFrom(fist);tip.x-=along.x*back;tip.y-=along.y*back;tip.z-=along.z*back;Vector3.LerpToRef(tip,lips,k*k,tip);pipe.lay(tip.x,tip.y,tip.z,along);
  },
 };
}
