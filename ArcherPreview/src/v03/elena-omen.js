// What comes before Elena's turn (0.4, user 2026-12-28: "처치하고 아무런 전조도 없이 갑자기 변신하니까 너무 어색하게 느껴짐. 개연성도 떨어지고").
//
// Why she turns is told in chapter 2 from her side (act4.js): she fell with her hand held out to him and did not reach him; the swordswoman took one step
// more toward the place where he lies ("빼앗긴다. 또."); and when her hands had become many she thought that now she would not lose hold of him.
// Chapter 1 shows the same from outside, before the first picture of the turn:
//   her fall is seen (no black at the blow) · Rika lowers her sword and asks her home · she turns to the altar on her knees and reaches out one hand ·
//   Rika takes a step, and she hears someone come to take him · her heart is heard; what the suppressor holds down answers it and runs to her.
// Then the turn as it was: the hush, the shadow with too many arms, the flesh (elena-turn-cut.js).
// Before every turn, the short one too: what is said here is why she turns. Until 2026-12-28 it was left out for whoever had once watched the turn, in any game on that
// phone, and so the one it was written for never heard a word of it (user: "제작했던 엘레나 변신 사이에 대화가 적용 안됨"). The skip button skips it with the rest.
//
// Places are metres from her place on the floor, in her own frame while she faces the altar: side (her left is +), up, forward.
import {createBonePose} from './bone-pose.js';

const clamp=v=>v<0?0:v>1?1:v,ease=v=>{v=clamp(v);return v*v*(3-2*v);},mix=(a,b,u)=>a+(b-a)*u;
const S=(from,at,a,b,r,fov)=>Object.freeze({from,at:Object.freeze(at),a:Object.freeze(a),b:Object.freeze(b),r:Object.freeze(r),fov});
export const OMEN=Object.freeze({
 // Seconds in which she is seen to go down; the black at its end, under which the two are placed; sink: where in the clip of the kneel she begins (its share).
 fall:2.1,dark:.28,sink:.12,
 seconds:12.2,open:.45,shut:.35,
 yaw:Math.PI,                // she faces the altar, her back to the hero
 hero:Object.freeze([.62,-2.75]),step:Object.freeze({at:5.75,seconds:.55,metres:.7}),
 // Her hand: rises, holds toward him, sinks a little as it does not reach; the last beats draw her down.
 reach:Object.freeze({at:3.0,seconds:1.5,sink:8.6}),
 hearts:Object.freeze([4.7,6.2,7.5,8.6,9.5,10.25,10.85,11.3,11.7]),
 answer:8.6,flows:Object.freeze([[8.6,.27],[9.5,.55],[10.25,.82],[10.85,1]].map(Object.freeze)), // with these beats what the suppressor holds comes so far of the way to her (elena-omen-spill.js)
 // [when, which line of 'elena-omen', whose, seconds]
 lines:Object.freeze([[.55,0,'hero',2.6],[3.35,1,'her',2.4],[6.0,2,'her',2.9],[9.15,3,'hero',2.75]].map(Object.freeze)),
});
// a: radians round her from her front (+ toward her right hand); b: 90 degrees is level; r: metres. The last looks past her at the suppressor.
export const OMEN_SHOTS=Object.freeze([
 S(0,   [.18,.92,-1.05],[Math.PI-.42,Math.PI-.36],[1.36,1.36],[5.4,5.0],.72),
 S(2.85,[.05,.84,.30],[.44,.30],[1.50,1.51],[2.15,1.72],.62),
 S(5.45,[.12,.92,-1.0],[-1.08,-1.0],[1.44,1.45],[4.7,4.45],.70),
 Object.freeze({from:8.45,past:true,at:Object.freeze([0,1.28,0]),a:Object.freeze([.62,.52]),b:Object.freeze([1.25,1.28]),r:Object.freeze([5.6,5.0]),fov:.74}),
]);
export function omenShot(t){let i=0;while(i+1<OMEN_SHOTS.length&&t>=OMEN_SHOTS[i+1].from)i++;return i;}
// Where the lens is for second t. place: {x,y,z}; device: the suppressor's place, or null (then the shot before it stays). Written into view.
export function omenView(view,t,place,device,still=false){
 let i=omenShot(t);if(OMEN_SHOTS[i].past&&!device)i--;
 const shot=OMEN_SHOTS[i],until=OMEN_SHOTS[i+1]?.from??OMEN.seconds,u=still?.5:clamp((t-shot.from)/(until-shot.from)),s=Math.sin(OMEN.yaw),c=Math.cos(OMEN.yaw),[side,up,fwd]=shot.at;
 view.cut=view.shot!==i;view.shot=i;view.x=place.x+side*c+fwd*s;view.y=place.y+up;view.z=place.z-side*s+fwd*c;
 // From behind her toward it: the lens on the far side of her from the suppressor.
 const front=shot.past?Math.atan2(place.z-device.z,place.x-device.x):Math.PI/2-OMEN.yaw;
 view.alpha=front+mix(shot.a[0],shot.a[1],u);view.beta=mix(shot.b[0],shot.b[1],u);view.radius=mix(shot.r[0],shot.r[1],u);view.fov=shot.fov;return view;
}
// 0..1: her hand's way out, and the heart.
export function omenReach(t){const R=OMEN.reach;return ease((t-R.at)/R.seconds)*(1-.18*ease((t-R.at-1.7)/1.2))*(1-.55*ease((t-R.sink)/1.6));}
export function omenHeart(t){let v=0;for(const at of OMEN.hearts){const u=t-at;if(u>=0&&u<.8)v=Math.max(v,Math.exp(-u*6)+.5*Math.exp(-Math.abs(u-.24)*15));}return Math.min(1,v);}

// 0..1: how far it has come: a pull with every beat, a slow crawl between them.
export function omenFlow(t){let v=0,from=0;for(let i=0;i<OMEN.flows.length;i++){const [at,to]=OMEN.flows[i],until=OMEN.flows[i+1]?.[0]??OMEN.seconds;if(t<at)break;const u=t-at;v=from+(to-from)*(.80*ease(u/.42)+.20*clamp(u/(until-at)));from=to;}return v;}
// 0..1: the dark that gathers under her once the first hand is there.
export const omenPool=t=>ease((t-10.9)/1.1);

const M='mixamorig:';
// From the kneel (fallen-elena.js poses.kneel) with her back bent and her arms hanging, to her back half raised, her face up and the left arm out before her.
// Directions [up, front, left] of her own frame; the first ones are where that clip leaves the joints.
const RISE=[[M+'Spine',M+'Spine1',[.37,.92,.08],[.80,.60,0]],[M+'Spine1',M+'Spine2',[.57,.82,.04],[.86,.50,0]],[M+'Spine2',M+'Neck',[.26,.96,.12],[.84,.54,.02]],
 [M+'Neck',M+'Head',[-.1,.99,.13],[.74,.67,.04]],[M+'Head',M+'HeadTop_End',[-.16,.99,-.04],[.90,.42,.02]]];
const ARM=[[M+'LeftArm',M+'LeftForeArm',[-.99,.07,.1],[.10,.97,.20]],[M+'LeftForeArm',M+'LeftHand',[-.51,.8,-.33],[.36,.93,.02]]];
// The hand opens as it goes out (the clip keeps it half shut): each finger along the forearm, a little apart, the thumb to the inside.
const HAND=[['Middle',[.44,.90,.02],[.38,.92,.02],[.28,.96,.02]],['Index',[.46,.88,-.10],[.40,.91,-.10],[.30,.95,-.10]],['Ring',[.40,.90,.13],[.34,.93,.13],[.24,.96,.13]],['Pinky',[.36,.89,.24],[.30,.92,.24],[.20,.95,.24]],['Thumb',[.20,.80,-.55],[.24,.86,-.44],[.26,.90,-.34]]]
 .flatMap(([finger,...along])=>along.map((d,i)=>[M+'LeftHand'+finger+(i+1),M+'LeftHand'+finger+(i+2),d]));
export function createOmenPose(root,{nodes=null}={}){
 const list=nodes??root.getDescendants(false),rise=createBonePose(root,RISE,{nodes:list}),arm=createBonePose(root,ARM,{nodes:list}),hand=createBonePose(root,HAND,{nodes:list});
 return {get ready(){return rise.ready&&arm.ready;},
  // reach 0..1; time: for the tremble of a held-out hand.
  apply(reach,time){if(!(reach>.002))return;const shake=.018*Math.sin(time*11)+.012*Math.sin(time*17.3+1);rise.apply(1,reach);arm.apply(1,clamp(reach+shake*reach));hand.apply(ease(reach*1.15)*.92);}};
}
