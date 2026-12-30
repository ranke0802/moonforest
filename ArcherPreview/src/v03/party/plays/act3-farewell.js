// Farewell (chapter 2, act 3 c2-farewell; until 2026-12-30 one painting under six lines). Line by line another picture (data/chapter2/stage-act3.js farewell):
//  his     his eyes come open.                         hers    she smiles for him, and cannot keep it up.
//  needle  she draws a thin needle from his neck and holds it up before her eyes.
//  cheek   her right hand lies along his cheek, his left one in hers; his eyes fall shut again.
//  lets    his hand slides out of hers, and lies still. Hers stays where it was.
//  above   all the light she has, under both her hands; nobody puts it out, it goes by itself.
// No wound is shown and no blood. Nothing is made per frame; the needle and the light are one draw each, there only in their own pictures, and gone with the play.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
import {NEEDLE_TIE} from '../poses/act3.js';
import {TENDING} from '../sickbed.js';
import {createGlowCards} from './glow-cards.js';
import {dressThing} from './small-things.js';

// Everything on him is measured from a joint of his, in the way he lies: metres [toward his head, up, to his own right].
export const EYES=Object.freeze({from:.45,over:1.9,open:.40,blink:3.6,fall:[2.9,2.1]});
// She smiles until then (seconds of her picture).
export const BREAKS=2.7;
// skin: where it is stuck, from the joint of his neck; out: the way out of it. in, long: metres of it in him, and all of it; hold: how far from its end her fingers are. draws, lifts: when, seconds; eyes: where she holds it then,
// from her own head [to her left, up, ahead]; lies: which way it points there, the same. head: her left hand on his temple, from the joint of his head. lens: in the set's frame, at his neck, then up with the needle.
export const NEEDLE=Object.freeze({skin:[.045,.060,.070],out:[-.04,.62,.78],in:.024,long:.068,hold:.009,draws:Object.freeze({from:.95,over:1.15}),lifts:Object.freeze({from:2.15,over:1.45}),eyes:[-.045,-.070,.225],lies:[.90,.38,.10],head:[.105,.105,.235],
 lens:Object.freeze({from:[-.98,.78,.36],to:[-1.02,.40,.60],aim:[-.24,.62,.19],fov:[.38,.40]})});
// How far his head is turned to her as he lies (radians, about its own length); in the needle's picture her hand has turned it.
export const TURNED=Object.freeze({his:.42,hers:.42,needle:.80,cheek:.50,lets:.55});
// His left hand between both of hers: the middle of it from the joint of his chest [toward his feet, up, to his left]; wrist: his, from there; hers: both of her wrists, from there in her own frame [to that hand's side,
// up, ahead]. slips, falls: when it begins to go, and when nothing holds it any more; ground: where his wrist ends, from the joint of his chest.
export const HELD=Object.freeze({at:[.085,.215,.265],wrist:[.004,-.030,-.092],hers:[.052,-.042,-.082],slips:Object.freeze({from:.85,over:1.15,by:[.030,-.085,-.045]}),falls:Object.freeze({from:1.92,over:.34}),ground:[.445,-.055,.262]});
// Her light: up, held, and out in three breaths. on: over his chest; wide: metres; ground: how bright the grass is round them.
export const POURS=Object.freeze({up:1.3,holds:2.5,dies:2.6,on:.16,wide:[.30,.80],ground:1.55,motes:14});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),mix=(a,b,k)=>a+(b-a)*k;
/** How bright her light is, `t` seconds after she begins: 0..1. It never flares: every breath of it is less than the one before. */
export function pouring(t){const {up,holds,dies}=POURS;if(t<=0)return 0;if(t<up)return ease(t/up);if(t<up+holds)return 1-.10*(t-up)/holds+.035*Math.sin(t*7.3);const k=(t-up-holds)/dies;return k>=1?0:(1-k)*(1-k)*.9*(.72+.28*Math.cos(k*Math.PI*6));}
const SHARES=Object.freeze([[0,'Neck',.45],[1,'Head',.55]]);
export default function farewell(stage){
 const at=role=>stage.people.get(role),to={left:null,right:null},left=new Vector3(),right=new Vector3(),wrist=new Vector3(),P=new Vector3(),Q=new Vector3(),way=new Vector3(),lies=new Vector3(),tilt=new Quaternion();
 let needle=null,light=null,name=null,time=0,broke=false,turned=false;
 // What is turned after the pose stands, and turned back before the next one.
 const bent=[],before=[new Quaternion(),new Quaternion()],axis=new Vector3(),world=new Quaternion(),up=new Quaternion();
 const straight=()=>{while(bent.length){const [node,q]=bent.pop();node.rotationQuaternion?.copyFrom(q);node.markAsDirty?.();}};
 const joint=(one,id,out)=>{const n=one?.rig?.find(m(id));if(!n)return false;n.computeWorldMatrix(true);out.copyFrom(n.absolutePosition);return true;};
 // As the director reads a set's own cam.
 const put=([r,f,u],out)=>{const {at:A,yaw}=stage.set,s=Math.sin(yaw),c=Math.cos(yaw);out.set(A.x+c*r+s*f,stage.height(A.x,A.z)+u,A.z-s*r+c*f);};
 // From a joint of his, in the way he lies.
 const onHim=(id,[head,up,own],out)=>{const j=at('j');if(!joint(j,id,out))return false;const s=Math.sin(j.yaw),c=Math.cos(j.yaw);out.x+=-s*head-c*own;out.y+=up;out.z+=-c*head+s*own;return true;};
 // His head, about its own length: neck and head share it.
 function turnHead(j,by){
  straight();const s=Math.sin(j.yaw),c=Math.cos(j.yaw);axis.set(-s,0,-c);
  for(const [i,id,share] of SHARES){const node=j.rig?.find(m(id));if(!node?.parent||!node.rotationQuaternion)continue;bent.push([node,before[i].copyFrom(node.rotationQuaternion)]);node.parent.computeWorldMatrix(true);node.computeWorldMatrix(true);
   Quaternion.RotationAxisToRef(axis,by*share,tilt);tilt.multiplyToRef(node.absoluteRotationQuaternion,world);node.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(world,node.rotationQuaternion);node.markAsDirty?.();node.computeWorldMatrix(true);}
  if(j.rig.eyes){j.rig.eyes.at(j.eyes);j.eyes.x-=j.x;j.eyes.y-=j.y;j.eyes.z-=j.z;}
 }
 // In her own frame: [to her left, up, ahead].
 const byHer=([l,u,f],out)=>{const e=at('e'),s=Math.sin(e?.yaw??0),c=Math.cos(e?.yaw??0);return out.set(c*l+s*f,u,-s*l+c*f);};
 // Where the needle is: its point in him, then out of him, then before her eyes. P: where her fingers hold it; way: from its point to its end.
 function hold(){
  const j=at('j'),e=at('e');if(!j||!e||!onHim('Neck',NEEDLE.skin,P))return false;const s=Math.sin(j.yaw),c=Math.cos(j.yaw),[h,u,o]=NEEDLE.out;way.set(-s*h-c*o,u,-c*h+s*o).normalize();
  const {draws,lifts,long,hold:end}=NEEDLE,out=ease((time-draws.from)/draws.over),k=ease((time-lifts.from)/lifts.over);P.addInPlace(Q.copyFrom(way).scaleInPlace(long-NEEDLE.in-end+out*(NEEDLE.in+.018)));
  if(k>0){byHer(NEEDLE.eyes,Q).addInPlace(e.head);Vector3.LerpToRef(P,Q,k,P);P.y+=.030*Math.sin(k*Math.PI);byHer(NEEDLE.lies,lies).normalize();Vector3.LerpToRef(way,lies,k,way);way.normalize();}
  return true;
 }
 return {
  async prepare(){
   const scene=stage.scene;if(!scene)return;
   needle=dressThing(scene,'v04-needle',[[0,.00012,'#e6ebf6'],[.010,.00062,'#cfd6e6'],[.044,.00098,'#9aa2b8'],[.0445,.0019,'#3b2d33'],[.058,.0021,'#4a3840'],[.0585,.0011,'#2c2228'],[NEEDLE.long,.0009,'#2c2228']],{sides:6,brightness:1.35});
   light=createGlowCards(scene,5+POURS.motes,{name:'v04-last-light',through:true});light.show(false);await Promise.all([needle.ready,light.ready]);
  },
  open(){},close(){straight();needle?.dispose();light?.dispose();needle=light=null;},
  // The lens of the needle's picture: at his neck, then up with it, to her eyes.
  look(shot,age,eye,aim){
   if(shot!=='needle')return false;const {from,to:there,aim:first,fov}=NEEDLE.lens,k=ease((time-NEEDLE.lifts.from)/NEEDLE.lifts.over);stage.lens(mix(fov[0],fov[1],k));put(from,eye);put(first,aim);if(k<=0)return true;
   put(there,Q);Vector3.LerpToRef(eye,Q,k,eye);const e=at('e');if(e&&hold()){Vector3.LerpToRef(e.head,P,.55,Q);Q.y-=.035;Vector3.LerpToRef(aim,Q,k,aim);}return true;
  },
  shot(next){name=next;time=0;broke=false;turned=false;needle?.show(false);light?.show(false);},
  update(dt){straight();turned=false;time+=dt;if(name==='hers'&&!broke&&time>=BREAKS){broke=true;stage.cue({e:{face:'cry'}});}},
  // She looks at what she holds. (His head is turned before she is posed.)
  sees(one,out){const j=at('j');if(one.role!=='e'||name!=='needle')return false;if(!turned&&j){turnHead(j,TURNED.needle);turned=true;}if(!hold())return false;out.copyFrom(P);return true;},
  reach(one){
   const e=at('e'),j=at('j');if(!e||!j)return null;to.left=to.right=null;const s=Math.sin(e.yaw),c=Math.cos(e.yaw);
   if(one.role==='j'){
    // His left wrist: between her hands, out of them, on the ground.
    const {at:held,wrist,slips,falls,ground}=HELD,k=name==='lets'?ease((time-slips.from)/slips.over):0,g=name==='lets'?Math.min(1,Math.max(0,(time-falls.from)/falls.over))**2:0,row=i=>mix(held[i]+wrist[i]+slips.by[i]*k,ground[i],g);
    if(!onHim('Spine2',[-row(0),row(1),-row(2)],left))return null;to.left=left;return to;
   }
   if(one.pose==='drawsNeedle'){
    if(!hold())return null;const [u,f,l]=NEEDLE_TIE.right;right.set(P.x-(s*f+c*l),P.y-u,P.z-(c*f-s*l));to.right=right;
    if(onHim('Head',NEEDLE.head,left))to.left=left;return to;
   }
   if(one.pose==='holdsHim'){
    // His hand between her palms; they stay there without it.
    const {at:held,hers:[side,high,ahead]}=HELD;if(!onHim('Spine2',[-held[0],held[1],-held[2]],P))return null;const l=one.rig.left;
    left.set(P.x+c*l*side+s*ahead,P.y+high,P.z-s*l*side+c*ahead);right.set(P.x-c*l*side+s*ahead,P.y+high,P.z+s*l*side+c*ahead);to.left=left;to.right=right;return to;
   }
   return null;
  },
  draw(){
   const j=at('j'),living=j?.body?.record?.living;if(!turned&&j?.rig&&TURNED[name])turnHead(j,TURNED[name]);turned=true;
   if(living){
    if(name==='his'){const k=ease((time-EYES.from)/EYES.over),b=Math.max(0,1-Math.abs(time-EYES.blink)/.16);living.shut(Math.max(mix(1,EYES.open,k),b));}
    else if(name==='cheek')living.shut(mix(EYES.open,1,ease((time-EYES.fall[0])/EYES.fall[1])));
    else if(name==='needle'||name==='lets')living.shut(1);
   }
   if(name==='needle'&&needle&&hold()){Q.copyFrom(way).scaleInPlace(-(NEEDLE.long-NEEDLE.hold)).addInPlace(P);needle.lay(Q.x,Q.y,Q.z,way);}
   if(name==='above'&&light&&j&&onHim('Spine2',[0,POURS.on,-.05],P)){
    const k=pouring(time),{gold,pale}=TENDING,g=stage.height(P.x,P.z);light.show(k>.003);if(k<=.003)return;light.look();
    const near=mix(.12,POURS.wide[0],k),wide=mix(.4,POURS.wide[1],k);light.face(0,P.x,P.y,P.z,near,near,pale,.85*k);light.face(1,P.x,P.y,P.z,wide,wide,gold,.42*k);
      // Along him, as far as it gets, and in the grass round both of them.
    light.flat(2,P.x,P.y+.02,P.z,.22,.62*k+.12,j.yaw,gold,.46*k);light.flat(3,P.x,g+.03,P.z-.15,POURS.ground,POURS.ground,0,gold,.30*k);light.flat(4,P.x,g+.04,P.z-.1,POURS.ground*.52,POURS.ground*.52,0,pale,.20*k);
    for(let i=0;i<POURS.motes;i++){const life=1.9,t=((time*.75+i*.137*life)%life)/life,a=i*2.39996,r=.08+.075*(i%4)+.10*t,b=k*Math.sin(t*Math.PI)*.9,size=.006+.003*(i%3);light.face(5+i,P.x+Math.cos(a+t*1.1)*r,P.y-.03+t*(.24+.05*(i%4)),P.z+Math.sin(a+t*1.1)*r,size,size,pale,b);}
    light.send();
   }
  },
 };
}
