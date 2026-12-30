// She runs to him and does not reach him (chapter 2, act 3 c2-reach; until 2026-12-30 a painting). Two pictures.
//  hand   low, close behind his left hand: she comes out of the gate with her arm held out, and on the glass her fingers come to his. There time all but stops, for as long as the reader reads, and his hand sinks
//         from under hers.
//  apart  from the side, everything at its own pace again: three steps lie between them. He goes down over his knees; two steps on her legs give way, and a hand's breadth stays between the two hands on the earth.
// She begins where the player has left her (open: the actor's own place, kept to the way through the gate), so nothing jumps. Nothing is made per frame.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';

// z of the village: she runs up the road to him, who kneels at z 59.7. pace: metres a second; from: where she begins if she stood farther off or nearer than that; slow: from here on time runs out; near: where it stands still.
export const RUN=Object.freeze({pace:4.1,from:[47.6,51.4],slow:54.9,near:56.45,least:.035,x:.25,lane:[-1.35,.75]});
// his hand: metres from his place in his own frame [to his left, up, ahead]; sinks: metres it comes down, from, over: when, seconds.
export const HAND=Object.freeze({at:[.42,1.00,.50],sinks:.30,from:2.1,over:5.2});
// The second picture: how far she is from him as it begins, her pace, where her legs give way (metres from his place), when he does.
export const SHORT=Object.freeze({from:3.35,pace:3.9,ends:1.62,down:.18});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
export default function reach(stage){
 const hand=new Vector3(),to={left:null,right:null};let time=0,z=RUN.from[0],x=RUN.x,x0=RUN.x,second=false,state='';
 const at=role=>stage.people.get(role);
 const pose=(one,name)=>{if(one&&one.pose!==name)stage.cue({[one.role]:{pose:name}});};
 let blade=null;
 return {
  open(){
   time=0;second=false;state='';const p=stage.api.getPlayer?.()?.position;
   z=Math.min(RUN.from[1],Math.max(RUN.from[0],Number.isFinite(p?.z)?p.z:RUN.from[0]));x0=x=Math.min(RUN.lane[1],Math.max(RUN.lane[0],Number.isFinite(p?.x)?p.x:RUN.x));
  },
  close(){blade=null;},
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
  // Only his hand is led: hers is where her run has it.
  reach(one){
   if(one.role!=='j'||second)return null;const [l,u,f]=HAND.at,s=Math.sin(one.yaw),c=Math.cos(one.yaw),down=HAND.sinks*ease((time-HAND.from)/HAND.over),shake=.004*Math.sin(time*11)*(1-ease((time-HAND.from)/2));
   hand.set(one.x+c*l+s*f,one.y+u-down+shake,one.z-s*l+c*f);to.left=hand;to.right=null;return to;
  },
 };
}
