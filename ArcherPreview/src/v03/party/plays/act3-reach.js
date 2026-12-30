// She runs to him and does not reach him (chapter 2, act 3 c2-reach; until 2026-12-30 a painting). Two pictures.
//  hand   low, with a long lens, past his shoulder: she comes out of the gate with her arm held out, and on the glass her fingers come to his. There time all but stops, for as long as the reader reads, and his hand
//         sinks away from under hers.
//  apart  from the side, everything at its own pace again: three steps lie between them. He goes down over his knees and onto his side; two steps on her legs give way. The lens goes down with them, to the two hands
//         on the earth and what is between.
// She begins where the player has left her (open: the actor's own place, kept to the way through the gate), so nothing jumps. Nothing is made per frame.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
import {aspectOf} from '../../clear-view.js';

// z of the village: she runs up the road to him, who kneels at z 59.7. pace: metres a second; from: where she begins if she stood farther off or nearer than that; slowed: how fast time goes in this picture from its first frame (her hip turned by 39 degrees a frame at the full pace); slow: from here on it runs out; near: where it stands still.
export const RUN=Object.freeze({pace:4.1,slowed:.66,from:[47.6,51.4],slow:54.9,near:56.45,least:.035,x:-.06,lane:[-1.35,.75]});
// her hand from her shoulder, metres [to her left, up, ahead]; his from his place in his own frame [to his left, up, ahead]; sinks, back: metres it comes down, and in to him; from, over: when, seconds.
export const HERS=Object.freeze([.235,.055,.315]);
export const HAND=Object.freeze({at:[.42,1.00,.50],sinks:.40,back:.13,from:2.3,over:4.2});
// The second picture: how far she is from him as it begins, her pace, where she comes to the ground (metres from his place); gives: metres before that her legs give way, knees: seconds from there until her knees go under her; down: when he does; aside: from his line, as she begins and where he falls to; hand: what stays between
// her fingers and his, how high her wrist is over the ground, from there to her fingertips.
export const SHORT=Object.freeze({from:4.7,pace:2.65,rate:.78,straight:.955,ends:1.78,gives:.62,knees:.36,down:0,aside:[-.66,-.90],hand:Object.freeze([.085,.23,.16])});
// And how he goes from his knees onto his left side: when, in how many seconds, how far (radians); lies: metres the joints of that side are over the ground when it lies there.
export const OVER=Object.freeze({from:.42,over:.62,far:1.32,lies:Object.freeze([['LeftArm',.115],['Head',.125],['LeftUpLeg',.13],['LeftLeg',.088],['LeftHand',.035],['LeftForeArm',.05]])});
// The lens of it, in the set's frame at his place [aside, along the road, up]: both of them, wide enough for the picture's shape (room: metres that have to be in it); then the hands.
export const LENS2=Object.freeze({room:4.05,both:Object.freeze({z:-1.72,eye:.86,aim:.80}),down:Object.freeze({z:-1.16,eye:.62,aim:.47,from:.35,over:1.15,near:.80}),hands:Object.freeze({from:1.7,over:2.6,away:1.18,eye:.34,aim:.13}),tan:.337});
// While time stands still the lens comes in (it stays where it is and grows longer): her face, and the two hands. aim: from her face toward her hand, metres it looks under them.
export const NEARER=Object.freeze({from:1.7,over:3.4,fov:[.32,.150],aim:.46,under:.045});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),mix=(a,b,k)=>a+(b-a)*k;
export default function reach(stage){
 const his=new Vector3(),hers=new Vector3(),to={left:null,right:null},between=new Vector3(),tip=new Vector3();let time=0,z=RUN.from[0],x=RUN.x,x0=RUN.x,second=false,state='',since=0;
 const at=role=>stage.people.get(role);
 const pose=(one,name)=>{if(one&&one.pose!==name)stage.cue({[one.role]:{pose:name}});};
 const turn=new Quaternion(),axis=new Vector3(),off=new Vector3();
 const joint=(one,name,out)=>{const n=one?.rig?.find(m(name));if(!n)return false;n.computeWorldMatrix(true);out.copyFrom(n.absolutePosition);return true;};
 let long=0;const armOf=one=>{if(!long&&joint(one,'LeftArm',a0)&&joint(one,'LeftForeArm',a1)&&joint(one,'LeftHand',a2))long=Vector3.Distance(a0,a1)+Vector3.Distance(a1,a2);return long||.46;},a0=new Vector3(),a1=new Vector3(),a2=new Vector3(),own=new Vector3();let posed=false; // own: her shoulder as it was last drawn (as she is asked for her hand, only the clip under the pose is laid on)
 // As the director reads a set's own cam.
 const put=([r,f,u],out)=>{const {at:A,yaw}=stage.set,s=Math.sin(yaw),c=Math.cos(yaw);out.set(A.x+c*r+s*f,stage.height(A.x,A.z)+u,A.z-s*r+c*f);};
 // The whole of him over the edge of his left knee; then up again by what would be in the ground. The director poses him first, then her: her eyes and her hand ask for him when he is over already.
 let rolled=false;
 function roll(){
  const j=at('j'),root=j?.body?.root;if(!second||!root||time<OVER.from)return;const t=Math.min(1,(time-OVER.from)/OVER.over),k=t*t*(1.6-.6*t),knee=j.rig.find(m('LeftLeg'));if(!knee)return;
  knee.computeWorldMatrix(true);const P=knee.absolutePosition,g=j.y;axis.set(-Math.sin(j.yaw),0,-Math.cos(j.yaw));Quaternion.RotationAxisToRef(axis,(j.rig.left>0?1:-1)*OVER.far*k,turn);
  off.copyFrom(root.position);off.x-=P.x;off.y-=g;off.z-=P.z;off.rotateByQuaternionToRef(turn,off);root.position.set(P.x+off.x,g+off.y,P.z+off.z);turn.multiplyToRef(root.rotationQuaternion,root.rotationQuaternion);root.computeWorldMatrix(true);
  let up=0;for(let i=0;i<OVER.lies.length;i++){const [name,high]=OVER.lies[i],n=j.rig.find(m(name));if(!n)continue;n.computeWorldMatrix(true);up=Math.max(up,g+high-n.absolutePosition.y);}
  root.position.y+=up;root.computeWorldMatrix(true);const head=j.rig.head;if(head){head.computeWorldMatrix(true);j.head.copyFrom(head.absolutePosition);j.head.y+=.06;}
  if(j.rig.eyes){j.rig.eyes.at(j.eyes);j.eyes.x-=j.x;j.eyes.y-=j.y;j.eyes.z-=j.z;}
 }
 return {
  open(){
   time=0;second=false;state='';const p=stage.api.getPlayer?.()?.position;
   z=Math.min(RUN.from[1],Math.max(RUN.from[0],Number.isFinite(p?.z)?p.z:RUN.from[0]));x0=x=Math.min(RUN.lane[1],Math.max(RUN.lane[0],Number.isFinite(p?.x)?p.x:RUN.x));
  },
  close(){at('e')?.body?.record?.living?.say?.(null);},
  shot(name){time=0;second=name==='apart';if(second){const j=at('j');z=(j?.z??59.7)-SHORT.from;x=(j?.x??.6)+SHORT.aside[0];state='runs';since=0;posed=false;stage.cue({e:{look:'play'}});}},
  update(dt){
   time+=dt;const e=at('e'),j=at('j');if(!e)return;
   if(!second){
    // As fast as she can; then, over the last steps, slower and slower, and never there.
    const left=RUN.near-z,k=RUN.slowed*(z<RUN.slow?1:Math.max(RUN.least,ease(left/(RUN.near-RUN.slow))*.9+RUN.least));z=Math.min(RUN.near,z+RUN.pace*k*dt*(left<.02?0:1));const way=ease((z-RUN.from[0])/(RUN.slow-RUN.from[0]));x=x0+(RUN.x-x0)*way;
    e.x=x;e.z=z;e.y=stage.height(x,z);e.yaw=0;e.body?.play?.('Running',{rate:Math.max(.05,1.18*k)});
   }else{
    if(state==='runs'){
     const stop=(j?.z??59.7)-SHORT.ends,go=1-Math.max(0,stop-z)/(SHORT.from-SHORT.ends);z=Math.min(stop,z+SHORT.pace*dt);x=(j?.x??.6)+mix(SHORT.aside[0],SHORT.aside[1],ease(go));e.x=x;e.z=z;e.y=stage.height(x,z);e.yaw=0;
     // Once her legs give way the run is over: it went on under her knees and shook her.
     if(z>=stop-SHORT.gives){pose(e,'legsGo');since+=dt;}else e.body?.play?.('Running',{rate:SHORT.rate});if(z>=stop)state='down';
    }else since+=dt;
    if(e.pose==='legsGo'&&since>SHORT.knees)pose(e,'fallsShort');
    if(time>SHORT.down)pose(j,'givesWay');
   }
  },
  look(name,age,eye,aim){
   const j=at('j'),e=at('e');if(!j||!e)return false;
   if(name==='hand'){
    const own=stage.set.cams.hand;put(own.eye,eye);put(own.aim,aim);
    const k=ease((time-NEARER.from)/NEARER.over);stage.lens(mix(NEARER.fov[0],NEARER.fov[1],k));if(k<=0||!joint(e,'LeftHand',tip))return true;
    // The same way as before from the lens, turned to her: at her distance, so that nothing else changes.
    tip.x=mix(e.head.x,tip.x,NEARER.aim);tip.y=mix(e.head.y,tip.y,NEARER.aim)-NEARER.under;tip.z=mix(e.head.z,tip.z,NEARER.aim);const far=Vector3.Distance(eye,tip),near=Vector3.Distance(eye,aim);aim.subtractInPlace(eye).scaleInPlace(far/near).addInPlace(eye);Vector3.LerpToRef(aim,tip,k,aim);return true;
   }
   if(name!=='apart')return false;const {both,down,hands,room,tan}=LENS2,d=ease((time-down.from)/down.over),k=ease((time-hands.from)/hands.over),shape=aspectOf(stage.scene?.activeCamera),far=Math.max(2.35,room/(2*tan*shape)),g=stage.height(j.x,j.z-1),mid=j.x+SHORT.aside[0]+(SHORT.aside[1]-SHORT.aside[0])*.6*d;
   // Where the two hands are: both on the ground by then.
   if(joint(j,'LeftHandMiddle1',tip)&&joint(e,'LeftHandMiddle1',off))between.copyFrom(tip).addInPlace(off).scaleInPlace(.5);else between.set(mid,g,j.z-1.1);
   const z1=mix(j.z+mix(both.z,down.z,d),between.z,k),away=mix(far*mix(1,down.near,d),hands.away,k);eye.set(mix(mid,between.x,k)-away,g+mix(mix(both.eye,down.eye,d),hands.eye,k),z1-.10*away*(1-k));aim.set(mix(mid,between.x,k),g+mix(mix(both.aim,down.aim,d),hands.aim,k),z1);return true;
  },
  // She is afraid: her mouth stands open (living.say has no sound of its own).
  draw(){
   at('e')?.body?.record?.living?.say?.(second&&time>1.6?null:'A');if(!rolled)roll();rolled=false;posed=second&&joint(at('e'),'LeftArm',own);
  },
  // Where he lies by then: her eyes are on his.
  sees(one,out){if(one.role!=='e')return false;if(!rolled)roll();rolled=true;const j=at('j');if(!j)return false;out.set(j.x+j.eyes.x,j.y+j.eyes.y,j.z+j.eyes.z);return true;},
  // Her hand is held out from her shoulder, wherever the run has that; his is led.
  reach(one){
   const s=Math.sin(one.yaw),c=Math.cos(one.yaw);
   if(one.role==='e'){
    // Down before him: the same hand on the straight way to his, and short of it (her arm is not long enough by a hand's breadth).
    if(one.pose==='fallsShort'){const j=at('j');if(!joint(j,'LeftHandMiddle1',tip)||!joint(j,'LeftHand',off))return null;const [gap,up,long]=SHORT.hand;tip.x+=(tip.x-off.x)*.85;tip.z+=(tip.z-off.z)*.85;hers.set(tip.x,stage.height(tip.x,tip.z)+up,tip.z-gap-long);
     // As far as it goes and no farther: an arm that is quite straight has no side its elbow is on, and turned over.
     if(posed){const far=Vector3.Distance(own,hers),most=armOf(one)*SHORT.straight;if(far>most)Vector3.LerpToRef(own,hers,most/far,hers);}
     to.left=hers;to.right=null;return to;}
    to.right=null;
    // From the side the arm is as the pose holds it: nothing is let go of when her legs give way.
    if(second||!joint(one,'LeftArm',hers))return null;const [l,u,f]=HERS;hers.x+=c*l+s*f;hers.y+=u;hers.z+=-s*l+c*f;to.left=hers;return to;}
   if(one.role!=='j'||second)return null;const [l0,u,f]=HAND.at,gone=ease((time-HAND.from)/HAND.over),down=HAND.sinks*gone,l=l0-HAND.back*gone,shake=.004*Math.sin(time*11)*(1-ease((time-HAND.from)/2));
   his.set(one.x+c*l+s*f,one.y+u-down+shake,one.z-s*l+c*f);to.left=his;to.right=null;return to;
  },
 };
}
