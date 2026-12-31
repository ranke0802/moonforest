// Farewell (chapter 2, act 3 c2-farewell; until 2026-12-30 one painting under six lines). Line by line another picture (data/chapter2/stage-act3.js farewell):
//  his     his eyes come open.                         eface   she smiles for him, and cannot keep it up.
//  needle  she draws a thin needle from his neck, sits up and holds it before her eyes.
//  cheek   his hand between both of hers; his eyes fall shut again.
//  lets    his hand lies open on the earth. Hers are still where they held it; then one goes down to the ribbon she tied, which has not come loose.
//  above   all the light she has, under both her hands; nobody puts it out, it goes by itself.
// No wound is shown and no blood. Nothing is made per frame; the needle and the light are one draw each, there only in their own pictures, and gone with the play.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {PINCH,m} from '../pose-parts.js';
import {HELD_UP_GRASP,NEEDLE_GRASP} from '../poses/act3.js';
import {TENDING} from '../sickbed.js';
import {createGlowCards} from './glow-cards.js';
import {wristThere} from './wrist-there.js';
import {dressThing} from './small-things.js';

// Everything on him is measured from a joint of his, in the way he lies: metres [toward his head, up, to his own right].
export const EYES=Object.freeze({from:.45,over:1.9,open:.40,blink:3.6,fall:[2.9,2.1]});
// She smiles until then (seconds of her picture).
export const BREAKS=2.7;
// skin: where it is stuck, from the joint of his neck; out: the way out of it. in, long: metres of it in him, and all of it; free: how far its point is then out of him, clear of his scarf; hold: how far from its end her fingers are. draws, lifts: when, seconds; eyes: where she holds it then,
// from her own head [to her left, up, ahead]; lies: which way it points there, the same. head: her left hand on his temple, from the joint of his head; knee: where it is as she looks at the needle, from her own place.
// lens: in the set's frame, at his neck, then before her face as the needle comes up.
export const NEEDLE=Object.freeze({skin:[.080,.058,.062],out:[-.04,.62,.78],in:.024,free:.052,long:.068,hold:.009,draws:Object.freeze({from:.95,over:1.45}),lifts:Object.freeze({from:2.75,over:1.45}),eyes:[-.075,-.075,.250],lies:[.14,-.97,-.10],head:[.105,.105,.235],knee:[.13,.310,.21],
 lens:Object.freeze({from:[.24,-.04,.66],to:[-.56,.02,.76],aim:[-.225,.515,.200],fov:[.30,.44]})});
// How far his head is turned to her as he lies (radians, about its own length); in the needle's picture her hand has turned it.
export const TURNED=Object.freeze({his:.42,eface:.42,needle:.80,cheek:.50,lets:.40});
// His left hand between both of hers, from the middle of it in her own frame [to that hand's side, up, ahead] (right: her right one, whose fingers lie across his palm); was: that middle from the joint of his chest while they hold it [toward his feet, up, to his left], kept when it is
// theirs no more. covers: when one of hers goes down to the ribbon on his arm, seconds; over: from there to her wrist; breast: where the other one goes then, from the joint of his chest.
export const HELD=Object.freeze({hers:[.088,.014,-.112],right:[.094,.044,-.022],was:[.15,.31,.26],covers:Object.freeze({from:1.35,over:1.5}),over:[.000,.085,-.070],breast:[-.02,.135,-.11]});
// Cool moonlight grazing direction for Joachim's dark gloved hand in cheek/lets so knuckles & fingers read cleanly instead of a flat black mass (npc-look.js forgeHearthGlow < 0).
const HAND_MOON=new Vector3(-.68,.54,.50).normalize();
// The lens of two of the pictures, in the set's frame: his face and the hands. Nobody's face but his is in them. lets: from over his right hip: his face, her two hands that still hold what is no longer in them, and his own,
// open on the earth. (Until 18:36 on 2026-12-30 from below at his left: her arm lay before his face as it went down to the ribbon.)
export const SEEN=Object.freeze({cheek:Object.freeze({eye:[.42,.32,.95],aim:[-.13,.31,.24],fov:.50}),lets:Object.freeze({eye:[.60,.70,1.30],aim:[.05,.23,.04],fov:.57})});
// Her light: up, held, and out in three breaths. on: over his chest; wide: metres; ground: how bright the grass is round them.
export const POURS=Object.freeze({up:1.3,holds:2.5,dies:2.6,on:.16,wide:[.30,.80],ground:1.55,motes:14});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),mix=(a,b,k)=>a+(b-a)*k;
/** How bright her light is, `t` seconds after she begins: 0..1. It never flares: every breath of it is less than the one before. */
export function pouring(t){const {up,holds,dies}=POURS;if(t<=0)return 0;if(t<up)return ease(t/up);if(t<up+holds)return 1-.10*(t-up)/holds+.035*Math.sin(t*7.3);const k=(t-up-holds)/dies;return k>=1?0:(1-k)*(1-k)*.9*(.72+.28*Math.cos(k*Math.PI*6));}
// From her right wrist to what is between her finger and thumb ([up, front, left] in her frame), `k` of the way from drawsNeedle to seesNeedle: as the hand is held then (party-poses.js between), not halfway between two places:
// until 2026-12-30, 18:45, finger and thumb went by three centimetres beside the needle on the way.
const TIE=[0,0,0],F=[0,0,0],T=[0,0,0],size=v=>Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2])||1;
function pinchOf(k,out){
 const a=NEEDLE_GRASP.points.right,b=HELD_UP_GRASP.points.right,c=NEEDLE_GRASP.thumbs.right,d=HELD_UP_GRASP.thumbs.right,la=size(a),lb=size(b),lc=size(c),ld=size(d);
 for(let i=0;i<3;i++){F[i]=a[i]/la*(1-k)+b[i]/lb*k;T[i]=c[i]/lc*(1-k)+d[i]/ld*k;}const f=size(F);for(let i=0;i<3;i++)F[i]/=f;const along=F[0]*T[0]+F[1]*T[1]+F[2]*T[2];for(let i=0;i<3;i++)T[i]-=F[i]*along;const t=size(T);for(let i=0;i<3;i++)T[i]/=t;
 for(let i=0;i<3;i++){const n=(i+1)%3,o=(i+2)%3;out[i]=F[i]*PINCH[0]+T[i]*PINCH[1]-(F[n]*T[o]-F[o]*T[n])*PINCH[2];}return out;
}
const SHARES=Object.freeze([[0,'Neck',.45],[1,'Head',.55]]);
export default function farewell(stage){
 const at=role=>stage.people.get(role),to={left:null,right:null},left=new Vector3(),right=new Vector3(),wrist=new Vector3(),P=new Vector3(),Q=new Vector3(),way=new Vector3(),lies=new Vector3(),tilt=new Quaternion();
 let needle=null,light=null,name=null,time=0,seen=0,broke=false,turned=false,risen=0,went=false,held=false,lit=[];const middle=new Vector3();
 const unlight=()=>{while(lit.length){const m2=lit.pop();if(m2.metadata){delete m2.metadata.forgeToon;delete m2.metadata.forgeLightDir;delete m2.metadata.forgeHearthGlow;}}};
 const lightHand=j=>{if(lit.length||!j)return;let node=j.body?.root??j.rig?.find?.('mixamorig:Hips');if(!node?.getChildMeshes)return;while(node.parent)node=node.parent;for(const m2 of node.getChildMeshes(false))if(m2.metadata?.npcLook){lit.push(m2);m2.metadata.forgeToon=true;m2.metadata.forgeLightDir=HAND_MOON;m2.metadata.forgeHearthGlow=-.68;}};
 // What is turned after the pose stands, and turned back before the next one.
 const bent=[],before=[new Quaternion(),new Quaternion()],axis=new Vector3(),world=new Quaternion(),up=new Quaternion();
 const straight=()=>{while(bent.length){const [node,q]=bent.pop();node.rotationQuaternion?.copyFrom(q);node.markAsDirty?.();}};
 const joint=(one,id,out)=>{const n=one?.rig?.find(m(id));if(!n)return false;n.computeWorldMatrix(true);out.copyFrom(n.absolutePosition);return true;};
 // The ribbon on his left arm.
 const ribbon=(j,out)=>{const n=j?.rig?.find('cloth_band');if(!n)return false;n.parent?.computeWorldMatrix(true);n.computeWorldMatrix(true);out.copyFrom(n.absolutePosition);return true;};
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
  const {draws,lifts,long,hold:end}=NEEDLE,out=ease((time-draws.from)/draws.over),k=ease((time-lifts.from)/lifts.over);P.addInPlace(Q.copyFrom(way).scaleInPlace(long-NEEDLE.in-end+out*(NEEDLE.in+NEEDLE.free)));
  risen=k;if(k>0){byHer(NEEDLE.eyes,Q).addInPlace(e.head);Vector3.LerpToRef(P,Q,k,P);P.y+=.030*Math.sin(k*Math.PI);byHer(NEEDLE.lies,lies).normalize();Vector3.LerpToRef(way,lies,k,way);way.normalize();}
  return true;
 }
 return {
  async prepare(){
   const scene=stage.scene;if(!scene)return;
   needle=dressThing(scene,'v04-needle',[[0,.0002,'#f2f5ff'],[.010,.0010,'#e4eaf8'],[.044,.0015,'#c3cbe0'],[.0445,.0030,'#3a2a44'],[.058,.0036,'#4b3658'],[.0585,.0019,'#241a2a'],[NEEDLE.long,.0015,'#241a2a']],{sides:6,brightness:1.7});
   light=createGlowCards(scene,5+POURS.motes,{name:'v04-last-light'});light.show(false);await Promise.all([needle.ready,light.ready]);
  },
  open(){},close(){straight();unlight();needle?.dispose();light?.dispose();needle=light=null;},
  // The needle's picture: at his neck, then before her face, the needle between.
  look(shot,age,eye,aim){
   const row=SEEN[shot];
   if(row){stage.lens(row.fov);put(row.eye,eye);put(row.aim,aim);/* nearer, by a hand's breadth in ten seconds */Vector3.LerpToRef(eye,aim,.10*ease(age/10),eye);return true;}
   if(shot!=='needle')return false;const {from,to:there,aim:first,fov}=NEEDLE.lens,k=ease((time-NEEDLE.lifts.from)/NEEDLE.lifts.over);stage.lens(mix(fov[0],fov[1],k));put(from,eye);put(first,aim);if(k<=0)return true;
   put(there,Q);Vector3.LerpToRef(eye,Q,k,eye);const e=at('e');if(e&&hold()){Vector3.LerpToRef(e.head,P,.42,Q);Q.y-=.045;Vector3.LerpToRef(aim,Q,k,aim);}return true;
  },
  shot(next){name=next;time=0;seen=0;broke=went=false;risen=0;turned=false;if(next!=='cheek'&&next!=='lets'){held=false;unlight();}needle?.show(false);light?.show(false);},
  update(dt){
   straight();turned=false;time+=dt;seen++;if(name==='eface'&&!broke&&time>=BREAKS){broke=true;stage.cue({e:{face:'cry'}});}
   if(!went&&(name==='needle'&&time>=NEEDLE.lifts.from||name==='lets'&&time>=HELD.covers.from)){went=true;stage.cue({e:{pose:name==='needle'?'seesNeedle':'coversHand'}});}
  },
  // She looks at what she holds. (His head is turned before she is posed.)
  sees(one,out){const j=at('j');if(one.role!=='e'||name!=='needle')return false;if(!turned&&j){turnHead(j,TURNED.needle);turned=true;}if(!hold())return false;out.copyFrom(P);return true;},
  reach(one){
   const e=at('e'),j=at('j');if(!e||!j)return null;to.left=to.right=null;const s=Math.sin(e.yaw),c=Math.cos(e.yaw);
   if(one.role==='j')return null;const own=([l,u,f],out)=>out.set(one.x+c*l*one.rig.left+s*f,stage.height(one.x,one.z)+u,one.z-s*l*one.rig.left+c*f);
   if(one.pose==='drawsNeedle'||one.pose==='seesNeedle'){
    if(!hold())return null;const k=risen;pinchOf(k,TIE);right.set(P.x-(s*TIE[1]+c*TIE[2]),P.y-TIE[0],P.z-(c*TIE[1]-s*TIE[2]));to.right=right;
    if(onHim('Head',NEEDLE.head,left)){if(k>0){own(NEEDLE.knee,Q);Vector3.LerpToRef(left,Q,k,left);left.y+=.05*Math.sin(k*Math.PI);}to.left=left;}return to;
   }
   if(one.pose==='holdsHim'||one.pose==='coversHand'){
    // Where his hand is; and where it was when it is theirs no more.
    if(name!=='lets'&&seen>2/* she is posed before him: in a new picture his hand is still where it was in the last one */){if(joint(j,'LeftHand',P)&&joint(j,'LeftHandMiddle1',Q)){Vector3.LerpToRef(P,Q,.62,middle);held=true;}}else if(!held){held=onHim('Spine2',[-HELD.was[0],HELD.was[1],-HELD.was[2]],middle);}
    if(!held)return null;const [side,high,ahead]=HELD.hers,l=one.rig.left,k=ease((time-HELD.covers.from)/HELD.covers.over)*(name==='lets'?1:0);
    left.set(middle.x+c*l*side+s*ahead,middle.y+high,middle.z-s*l*side+c*ahead);{const [side,high,ahead]=HELD.right;right.set(middle.x-c*l*side+s*ahead,middle.y+high,middle.z+s*l*side+c*ahead);}
    if(k>0&&ribbon(j,P)){const [a,b,d]=HELD.over;P.x+=c*l*a+s*d;P.y+=b;P.z+=-s*l*a+c*d;Vector3.LerpToRef(left,P,k,left);if(onHim('Spine2',HELD.breast,Q))Vector3.LerpToRef(right,Q,k,right);}
    to.left=left;to.right=right;return to;
   }
   return null;
  },
  draw(){
   const j=at('j'),living=j?.body?.record?.living;if(!turned&&j?.rig&&TURNED[name])turnHead(j,TURNED[name]);turned=true;
   if(name==='cheek'||name==='lets')lightHand(j);else unlight();
   if(living){
    if(name==='his'){const k=ease((time-EYES.from)/EYES.over),b=Math.max(0,1-Math.abs(time-EYES.blink)/.16);living.shut(Math.max(mix(1,EYES.open,k),b));}
    else if(name==='cheek')living.shut(mix(EYES.open,1,ease((time-EYES.fall[0])/EYES.fall[1])));
    else if(name==='needle'||name==='lets'||name==='above')living.shut(1);
   }
   // Her finger and thumb are where the needle is, to the millimetre.
   if(name==='needle'&&to.right===right&&time>.5)wristThere(at('e')?.rig,'Right',right);
   if(name==='needle'&&needle&&hold()){Q.copyFrom(way).scaleInPlace(-(NEEDLE.long-NEEDLE.hold)).addInPlace(P);needle.lay(Q.x,Q.y,Q.z,way);}
   if(name==='above'&&light&&j&&onHim('Spine2',[0,POURS.on,-.05],P)){
    const k=pouring(time),{gold,pale}=TENDING,g=stage.height(P.x,P.z);light.show(k>.003);if(k<=.003)return;light.look();
    const near=mix(.12,POURS.wide[0],k),wide=mix(.4,POURS.wide[1],k);light.face(0,P.x,P.y,P.z,near,near,pale,.46*k);light.face(1,P.x,P.y,P.z,wide,wide,gold,.27*k);
      // Along him, as far as it gets, and in the grass round both of them.
    light.flat(2,P.x,P.y+.02,P.z,.22,.62*k+.12,j.yaw,gold,.34*k);light.flat(3,P.x,g+.03,P.z-.15,POURS.ground,POURS.ground,0,gold,.22*k);light.flat(4,P.x,g+.04,P.z-.1,POURS.ground*.52,POURS.ground*.52,0,pale,.13*k);
    for(let i=0;i<POURS.motes;i++){const life=1.9,t=((time*.75+i*.137*life)%life)/life,a=i*2.39996,r=.08+.075*(i%4)+.10*t,b=k*Math.sin(t*Math.PI)*.9,size=.006+.003*(i%3);light.face(5+i,P.x+Math.cos(a+t*1.1)*r,P.y-.03+t*(.24+.05*(i%4)),P.z+Math.sin(a+t*1.1)*r,size,size,pale,b);}
    light.send();
   }
  },
 };
}
