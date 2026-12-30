// She runs to him and does not reach him (chapter 2, act 3 c2-reach; until 2026-12-30 a painting). Two pictures.
//  hand   low, with a long lens, past his shoulder: she comes out of the gate with her arm held out, and on the glass her fingers come to his. There time all but stops, for as long as the reader reads, and his hand
//         sinks away from under hers.
//  apart  from the side, everything at its own pace again: three steps lie between them. He goes down over his knees and onto his side; two steps on her legs give way. The lens goes down with them, to the two hands
//         on the earth and what is between.
// She begins where the player has left her (open: the actor's own place, kept to the way through the gate), so nothing jumps. Nothing is made per frame.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
import {aspectOf} from '../../clear-view.js';

// z of the village: she runs up the road to him, who kneels at z 59.7. pace: metres a second; from: where she begins if she stood farther off or nearer than that; slow: from here on time runs out; near: where it stands still.
export const RUN=Object.freeze({pace:4.1,from:[47.6,51.4],slow:54.9,near:56.45,least:.035,x:-.06,lane:[-1.35,.75]});
// her hand from her shoulder, metres [to her left, up, ahead]; his from his place in his own frame [to his left, up, ahead]; sinks, back: metres it comes down, and in to him; from, over: when, seconds.
export const HERS=Object.freeze([.235,.055,.315]);
export const HAND=Object.freeze({at:[.42,1.00,.50],sinks:.40,back:.13,from:2.3,over:4.2});
// The second picture: how far she is from him as it begins, her pace, where her legs give way (metres from his place), when he does.
export const SHORT=Object.freeze({from:3.35,pace:3.9,ends:1.62,down:.18});
// And how he goes from his knees onto his left side: when, in how many seconds, how far (radians); lies: metres the joints of that side are over the ground when it lies there.
export const OVER=Object.freeze({from:.72,over:.60,far:1.32,lies:Object.freeze([['LeftArm',.115],['Head',.125],['LeftUpLeg',.13],['LeftLeg',.065],['LeftHand',.035],['LeftForeArm',.05]])});
// The lens of it, in the set's frame at his place [aside, along the road, up]: both of them, wide enough for the picture's shape (room: metres that have to be in it); then the hands.
export const LENS2=Object.freeze({room:4.05,both:Object.freeze({z:-1.72,eye:.86,aim:.80}),hands:Object.freeze({from:2.0,over:2.6,away:1.18,eye:.34,aim:.13}),tan:.337});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),mix=(a,b,k)=>a+(b-a)*k;
export default function reach(stage){
 const his=new Vector3(),hers=new Vector3(),to={left:null,right:null},between=new Vector3(),tip=new Vector3();let time=0,z=RUN.from[0],x=RUN.x,x0=RUN.x,second=false,state='';
 const at=role=>stage.people.get(role);
 const pose=(one,name)=>{if(one&&one.pose!==name)stage.cue({[one.role]:{pose:name}});};
 const turn=new Quaternion(),axis=new Vector3(),off=new Vector3();
 const joint=(one,name,out)=>{const n=one?.rig?.find(m(name));if(!n)return false;n.computeWorldMatrix(true);out.copyFrom(n.absolutePosition);return true;};
 return {
  open(){
   time=0;second=false;state='';const p=stage.api.getPlayer?.()?.position;
   z=Math.min(RUN.from[1],Math.max(RUN.from[0],Number.isFinite(p?.z)?p.z:RUN.from[0]));x0=x=Math.min(RUN.lane[1],Math.max(RUN.lane[0],Number.isFinite(p?.x)?p.x:RUN.x));
  },
  close(){at('e')?.body?.record?.living?.say?.(null);},
  shot(name){time=0;second=name==='apart';if(second){const j=at('j');z=(j?.z??59.7)-SHORT.from;x=(j?.x??.6)-.14;state='runs';}},
  update(dt){
   time+=dt;const e=at('e'),j=at('j');if(!e)return;
   if(!second){
    // As fast as she can; then, over the last steps, slower and slower, and never there.
    const left=RUN.near-z,k=z<RUN.slow?1:Math.max(RUN.least,ease(left/(RUN.near-RUN.slow))*.9+RUN.least);z=Math.min(RUN.near,z+RUN.pace*k*dt*(left<.02?0:1));const way=ease((z-RUN.from[0])/(RUN.slow-RUN.from[0]));x=x0+(RUN.x-x0)*way;
    e.x=x;e.z=z;e.y=stage.height(x,z);e.yaw=0;e.body?.play?.('Running',{rate:Math.max(.05,1.18*k)});
   }else{
    if(state==='runs'){
     const stop=(j?.z??59.7)-SHORT.ends;z=Math.min(stop,z+SHORT.pace*dt);e.x=x;e.z=z;e.y=stage.height(x,z);e.yaw=0;e.body?.play?.('Running',{rate:1.12});
     if(z>=stop-.55)pose(e,'fallsShort');if(z>=stop)state='down';
    }
    if(time>SHORT.down)pose(j,'givesWay');
   }
  },
  look(name,age,eye,aim){
   if(name!=='apart')return false;const j=at('j'),e=at('e');if(!j||!e)return false;const {both,hands,room,tan}=LENS2,k=ease((time-hands.from)/hands.over),shape=aspectOf(stage.scene?.activeCamera),far=Math.max(2.35,room/(2*tan*shape)),g=stage.height(j.x,j.z-1);
   // Where the two hands are: hers held out, his on the ground.
   if(joint(j,'LeftHand',tip)&&joint(e,'LeftHand',hers))between.copyFrom(tip).addInPlace(hers).scaleInPlace(.5);else between.set(j.x,g,j.z-1.1);
   const z1=mix(j.z+both.z,between.z,k),away=mix(far,hands.away,k);eye.set(j.x-.14-away,g+mix(both.eye,hands.eye,k),z1-.10*away*(1-k));aim.set(j.x-.14,g+mix(both.aim,hands.aim,k),z1);return true;
  },
  // The whole of him over the edge of his left knee; then up again by what would be in the ground.
  draw(){
   at('e')?.body?.record?.living?.say?.(second&&time>1.6?null:'A');
   const j=at('j'),root=j?.body?.root;if(!second||!root||time<OVER.from)return;const t=Math.min(1,(time-OVER.from)/OVER.over),k=t*t*(1.6-.6*t),knee=j.rig.find(m('LeftLeg'));if(!knee)return;
   knee.computeWorldMatrix(true);const P=knee.absolutePosition,g=j.y;axis.set(-Math.sin(j.yaw),0,-Math.cos(j.yaw));Quaternion.RotationAxisToRef(axis,(j.rig.left>0?1:-1)*OVER.far*k,turn);
   off.copyFrom(root.position);off.x-=P.x;off.y-=g;off.z-=P.z;off.rotateByQuaternionToRef(turn,off);root.position.set(P.x+off.x,g+off.y,P.z+off.z);turn.multiplyToRef(root.rotationQuaternion,root.rotationQuaternion);root.computeWorldMatrix(true);
   let up=0;for(let i=0;i<OVER.lies.length;i++){const [name,high]=OVER.lies[i],n=j.rig.find(m(name));if(!n)continue;n.computeWorldMatrix(true);up=Math.max(up,g+high-n.absolutePosition.y);}
   root.position.y+=up;root.computeWorldMatrix(true);const head=j.rig.head;if(head){head.computeWorldMatrix(true);j.head.copyFrom(head.absolutePosition);j.head.y+=.06;}
  },
  // Her hand is held out from her shoulder, wherever the run has that; his is led.
  reach(one){
   const s=Math.sin(one.yaw),c=Math.cos(one.yaw);
   if(one.role==='e'){if(!joint(one,'LeftArm',hers))return null;const [l,u,f]=HERS;hers.x+=c*l+s*f;hers.y+=u;hers.z+=-s*l+c*f;to.left=hers;return to;}
   if(one.role!=='j'||second)return null;const [l0,u,f]=HAND.at,gone=ease((time-HAND.from)/HAND.over),down=HAND.sinks*gone,l=l0-HAND.back*gone,shake=.004*Math.sin(time*11)*(1-ease((time-HAND.from)/2));
   his.set(one.x+c*l+s*f,one.y+u-down+shake,one.z-s*l+c*f);to.left=his;return to;
  },
 };
}
