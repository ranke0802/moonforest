// How the people of the village stand and talk (user 2026-12-26: "모든 캐릭터 서있는 자세가 이상하고 목이 꺾여있는데다 팔에 뼈나 관절도 없어보임"). Measured on the clips
// they came with, against each body as its maker modelled it (upright): the back leans 11 to 20 degrees ahead and the neck 15 to 50 back again under a level
// head, up to 34 degrees to one side while they listen; both arms hang as straight as sticks (elbows 4 to 10 degrees) and the feet stand 60 to 90 cm apart.
// Here each standing clip is laid anew, once, when the body is loaded: every joint starts from the upright body with a stance of its own (STANCE and
// data/posture.js: weight on one leg, soft knees, elbows that are bent, fingers that are closed a little), and what the clip does from moment to moment goes
// on top of it, a share of it for the back, the whole of a look aside for the head, and the arms where the clip really lifts them.
// Nothing runs while a clip plays. The driver's idle as it came stays too, with OWN behind its name: the story's poses (under his wagon,
// data/posture.js keep) were fitted on it. ?posture=old (or globalThis.moonforestPosture=false before a body is loaded): the clips as they came.
//
// Lifetime: the keys are written into the clips themselves; a copy kept of an old clip (spec.keep) is one of the asset's groups and goes with it. What has been
// laid anew is known by its animation (WeakSet), so bodies that share clips pay once.
import {Animation} from '@babylonjs/core/Animations/animation.js';
import {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {bonesOf} from './joint-settle.js';
import {POSTURES} from './data/posture.js';

export const OWN='~own';
export const postureOn=()=>globalThis.moonforestPosture??!/[?&]posture=old\b/.test(globalThis.location?.search??'');
const D=Math.PI/180,UP=new Vector3(0,1,0),SIDE=new Vector3(1,0,0),AHEAD=new Vector3(0,0,1),SIDES=['Left','Right'];
const SPINE=['Hips','Spine','Spine1','Spine2','Neck','Head'],FINGERS=['Index','Middle','Ring','Pinky'];
// Degrees and metres on a body of 1.75 m. A direction is [up, ahead, out to that side].
export const STANCE=Object.freeze({
 // weight: the leg that carries (1 left, -1 right); over: how far the hips go over it, tip: they drop on the free side, turn: and come forward there.
 weight:1,over:.03,tip:4.5,turn:5,
 // the back from hips to head: lean ahead; the chest gives back what the hips tip
 lean:[1,2,2,1,4,1],
 // half the distance of the ankles, how far the free foot stands ahead, toes out (carrying, free)
 feet:.13,step:.08,toes:[8,22],knee:4,
 // left, right: which way upper arm, forearm and hand point
 arms:Object.freeze([Object.freeze({arm:[-1,-.06,.24],fore:[-1,.42,.06],hand:[-1,.46,-.10]}),Object.freeze({arm:[-1,-.02,.23],fore:[-1,.33,.08],hand:[-1,.38,-.06]})]),
 // fingers closed at each of their three joints, more towards the little finger
 curl:[12,20,12],
 // How much of the clip's own movement stays: back and head (nod and tilt), their turn aside from the hips up to the head, arms at rest, and the arm raised
 // (degrees from where the clip's arm hangs: from, full; lift: in which clips, 1 where none is named; open: that
 // arm a little farther from the body, whose elbow the clip has in its side).
 back:.35,aside:[.2,.25,.3,.35,.65,.85],rest:.2,raised:[14,42],open:[13,0],lift:Object.freeze({Listening_Gesture:0}),
 // The hand they speak with while the clip `clip` is played (side: 0 left, 1 right), beat: degrees it goes up and down.
 gesture:Object.freeze({clip:Object.freeze(['Listening_Gesture']),side:1,arm:[-1,.10,.30],fore:[-.22,1,.16],hand:[-.12,1,.08],palm:[.55,-.1,-.8],beat:7}),
});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const about=(axis,degrees)=>Quaternion.RotationAxis(axis,degrees*D),between=(a,b)=>{const q=new Quaternion();Quaternion.FromUnitVectorsToRef(a,b,q);return q;};
const turned=(v,q)=>v.applyRotationQuaternion(q),dir=([up,ahead,out],k)=>new Vector3(out*(k?-1:1),up,ahead).normalize();
const angle=(p,q)=>2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(p,q))))/D,inverse=q=>Quaternion.Inverse(q);
// The turn of q about the upright, and what is left of it.
function parted(q){const y=new Quaternion(0,q.y,0,q.w);if(y.lengthSquared()<1e-9)y.w=1;y.normalize();return [y,q.multiply(inverse(y))];}
const share=(q,much)=>Quaternion.Slerp(Quaternion.Identity(),q.w<0?q.scale(-1):q,much);

// One hand that speaks: it comes up, says it in a few small beats, goes down, and a while later once more, less. at: how far it is up (0..1) at a time into a clip of so many seconds.
function said(){
 const self={beat:0,at(t,long){
  const u=t/long,once=(from,to,much)=>much*smooth(from,from+Math.max(.09,.5/long),u)*(1-smooth(to-Math.max(.11,.55/long),to,u)),first=once(.04,.46,1),again=once(.55,.92,.8);
  self.beat=Math.sin(t*2*Math.PI*.95)*Math.min(1,(first+again)*1.2);return Math.max(first,again);
 }};return self;
}
function reader(animation){
 if(!animation)return null;const keys=animation.getKeys();let at=0;
 return time=>{if(keys.length<2)return keys[0].value;if(keys[at].frame>time)at=0;while(at<keys.length-2&&keys[at+1].frame<=time)at++;const a=keys[at],b=keys[at+1],f=Math.max(0,Math.min(1,(time-a.frame)/(b.frame-a.frame)));return Quaternion.Slerp(a.value,b.value,f);};
}

// The body in numbers: joints with parents, their places on them, their turn as made; all in the space the model stands upright in.
function bodyOf(asset,root){
 const rows=bonesOf(asset),by=new Map(rows.map(row=>[row.name,row])),hips=by.get('Hips');if(!hips?.node.parent||SPINE.some(name=>!by.has(name)))return null;
 for(const side of SIDES)for(const part of ['Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot'])if(!by.has(side+part))return null;
 const top=hips.node.parent,size=root.absoluteScaling?.y||1;root.computeWorldMatrix(true);top.computeWorldMatrix(true);
 const base=inverse(root.absoluteRotationQuaternion).multiply(top.absoluteRotationQuaternion).normalize(),unit=top.absoluteScaling.y/(root.absoluteScaling.y||size);
 const parentOf=row=>{for(let node=row.node.parent;node;node=node.parent){const up=rows.find(other=>other.node===node);if(up)return up;}return null;};
 for(const row of rows){row.up=parentOf(row);row.at=row.node.position.scale(unit);}
 return {rows,by,base,unit,height:null};
}

// The way the inside of a hand faces on the upright model: across the fingers and across the line from the first to the last of them.
function palmOf(by,k){
 const side=SIDES[k],hand=by.get(side+'Hand'),first=by.get(side+'HandIndex1'),last=by.get(side+'HandPinky1'),tip=by.get(side+'HandMiddle1');if(!first||!last||!tip)return null;
 return Vector3.Cross(turned(tip.at,hand.restQ),turned(last.at.subtract(first.at),hand.restQ)).normalize().scaleInPlace(k?1:-1);
}
// The stance of a body: the turn of every joint from the upright model, and where the hips are.
function stanceOf(body,o,tall){
 const {by}=body,T=new Map(),made=name=>by.get(name).restQ,at=name=>by.get(name).at,m=tall/1.75,w=o.weight;
 const bone=(name,child)=>turned(at(child),made(name)).normalize();
 // Hips over the leg that carries: that side is the higher one, the free side comes forward.
 T.set('Hips',about(UP,o.turn*w).multiply(about(AHEAD,o.tip*w)).multiply(about(SIDE,o.lean[0])));
 const back=[.4,-.1,-.62,-.25,0].map(k=>k*o.tip*w),twist=[.5,0,-.4,-.2,0].map(k=>k*o.turn*w);
 for(let i=1;i<SPINE.length;i++)T.set(SPINE[i],about(UP,twist[i-1]).multiply(about(AHEAD,back[i-1])).multiply(about(SIDE,o.lean[i])));
 // Legs: the ankles where the stance has them, the knees over the feet.
 const legs=SIDES.map((side,k)=>{const sign=k?-1:1,free=sign!==w;return {side,sign,free,l1:at(side+'Leg').length(),l2:at(side+'Foot').length(),toes:o.toes[free?1:0]*sign,
  ankle:new Vector3(sign*o.feet*m,0,free?o.step*m:-.012*m)};});
 for(const leg of legs)leg.ankle.y=by.get(leg.side+'Foot').restP.y*body.skin;
 // As high as both legs let them stand, the one that carries with its knee as soft as told, the free one bent more.
 const hip=new Vector3(o.over*m*w,0,0);hip.y=Math.min(...legs.map(leg=>{
  const j=turned(at(leg.side+'UpLeg'),T.get('Hips').multiply(made('Hips'))),bend=(leg.free?o.knee*2:o.knee)*D,reach=Math.sqrt(leg.l1**2+leg.l2**2+2*leg.l1*leg.l2*Math.cos(bend)),dx=hip.x+j.x-leg.ankle.x,dz=j.z-leg.ankle.z;
  return leg.ankle.y+Math.sqrt(Math.max(0,reach**2-dx**2-dz**2))-j.y;}));
 // Where a joint of the upper body is, with everything above it as it stands.
 const joint=name=>{const row=by.get(name);return row.up?joint(row.up.name).add(turned(row.at,T.get(row.up.name).multiply(row.up.restQ))):hip.clone();};
 // One arm as [upper arm, forearm, hand] turns, from its directions, or from a place for the wrist; palm: the way the hand's inside faces.
 function armOf(k,row){
  const side=SIDES[k],out=new Map();let {arm,fore,hand}=row,q=T.get('Spine2');
  if(row.wrist){
   const S=joint(side+'Arm'),to=new Vector3(row.wrist[2]*(k?-1:1),row.wrist[0],row.wrist[1]).subtract(S),l1=at(side+'ForeArm').length(),l2=at(side+'Hand').length(),far=Math.min(to.length(),(l1+l2)*.99),way=to.normalizeToNew(),pole=dir(row.pole,k),a=Math.acos(Math.max(-1,Math.min(1,(l1*l1+far*far-l2*l2)/(2*l1*far))));
   pole.subtractInPlace(way.scale(Vector3.Dot(pole,way))).normalize();const up=way.scale(Math.cos(a)).add(pole.scale(Math.sin(a))),low=way.scale(far).subtract(up.scale(l1));arm=[up.y,up.z,up.x*(k?-1:1)];fore=[low.y,low.z,low.x*(k?-1:1)];
  }
  const next=['ForeArm','Hand','HandMiddle1'];['Arm','ForeArm','Hand'].forEach((part,j)=>{if(by.has(side+next[j]))q=between(turned(bone(side+part,side+next[j]),q),dir([arm,fore,hand][j],k)).multiply(q);out.set(side+part,q);});
  const inner=row.palm&&palmOf(by,k);
  if(inner){const along=dir(hand,k),has=turned(inner,q),want=dir(row.palm,k);for(const v of [has,want])v.subtractInPlace(along.scale(Vector3.Dot(v,along))).normalize();out.set(side+'Hand',between(has,want).multiply(q));}
  return out;
 }
 SIDES.forEach((side,k)=>{T.set(side+'Shoulder',T.get('Spine2').clone());});const arms=SIDES.flatMap((_,k)=>[...armOf(k,o.arms[k])]);for(const [name,q] of arms)T.set(name,q);
 return {T,hip,legs,made,at,bone,talks:o.gesture?armOf(o.gesture.side,o.gesture):null};
}
// One leg from the hips to the ankle's place, as [thigh, shin, foot, toe] turns.
function legTurns(s,leg,hips,out){
 const {made,at}=s,S=s.hip.add(turned(at(leg.side+'UpLeg'),hips.multiply(made('Hips')))),way=leg.ankle.subtract(S),far=Math.min(way.length(),leg.l1+leg.l2-1e-4);way.normalize();
 const out1=about(UP,leg.toes),a=Math.acos(Math.max(-1,Math.min(1,(leg.l1**2+far**2-leg.l2**2)/(2*leg.l1*far)))),front=turned(AHEAD,out1),pole=front.subtract(way.scale(Vector3.Dot(front,way))).normalize();
 const thigh=way.scale(Math.cos(a)).add(pole.scale(Math.sin(a))),shin=way.scale(far).subtract(thigh.scale(leg.l1)).normalize();
 let q=between(turned(s.bone(leg.side+'UpLeg',leg.side+'Leg'),out1),thigh).multiply(out1);out.set(leg.side+'UpLeg',q);
 q=between(turned(s.bone(leg.side+'Leg',leg.side+'Foot'),q),shin).multiply(q);out.set(leg.side+'Leg',q);
 out.set(leg.side+'Foot',out1);out.set(leg.side+'ToeBase',out1);
}

/** The standing and talking clips of a loaded model ({animationGroups, skeletons}) laid anew, once. id: whose (data/posture.js); root: the node it stands on (its own turn is taken out).
 *  Returns what it did, or null. */
export function standWell(asset,options){const work=clipByClip(asset,options);let step=work.next();while(!step.done)step=work.next();return step.value;}
export async function standWellInTurn(asset,options,pause){const work=clipByClip(asset,options);try{let step=work.next();while(!step.done){await pause();step=work.next();}return step.value;}finally{work.return();}}
const SECONDS=1/12,done=new WeakSet();
function* clipByClip(asset,{id=null,root=null,tall=1.75,on=postureOn(),spec=POSTURES[id]}={}){
 if(!on||!spec||!root||!asset?.animationGroups?.length)return null;
 const groups=new Map(asset.animationGroups.map(group=>[group.name,group])),idle=groups.get(spec.idle??'Idle_Stand');if(!idle)return null;const mark=idle.targetedAnimations[0]?.animation;if(!mark||done.has(mark))return null;
 const body=bodyOf(asset,root);if(!body)return null;
 const o={...STANCE,...spec},{rows,by,base}=body,did={clips:0,ms:0};let start=performance.now();
 done.add(mark);
 // Some rigs have the places of their joints in the clip.
 for(const {target,animation} of idle.targetedAnimations)if(animation.targetProperty==='position'&&target!==by.get('Hips').node){const row=rows.find(row=>row.node===target);if(row)row.at=animation.getKeys()[0].value.scale(body.unit);}
 // The skin's own unit (some are bound in centimetres).
 body.skin=body.by.get('Hips').restP.y>10?.01:1;
 const s=stanceOf(body,o,tall),{T}=s,joints=[...SPINE,...SIDES.flatMap(side=>['Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'].map(part=>side+part)).filter(name=>by.has(name))];
 const nameOf=new Map(rows.map(row=>[row.node,row.name]));
 const chain=[];{const add=row=>{if(!row||chain.includes(row))return;add(row.up);chain.push(row);};for(const name of joints)add(by.get(name));}
 // The clip's joints at one moment, as turns from the upright model.
 function clipOf(group){
  const read=new Map(),fps=group.targetedAnimations[0]?.animation.framePerSecond||60;for(const {target,animation} of group.targetedAnimations){const name=nameOf.get(target);if(name&&animation.targetProperty==='rotationQuaternion')read.set(name,reader(animation));}
  const world=new Map();
  return {fps,from:group.from,to:group.to,at(frame){const out=new Map();for(const row of chain){const q=(row.up?world.get(row.up.name):base).multiply(read.get(row.name)?.(frame)??row.node.rotationQuaternion);world.set(row.name,q);out.set(row.name,q.multiply(inverse(row.restQ)));}return out;}};
 }
 // What the clip stands like, on the whole: the middle of its idle.
 const mean=new Map(),rest=clipOf(idle);{const n=Math.max(2,Math.ceil((rest.to-rest.from)/rest.fps/.25));for(let i=0;i<n;i++)for(const [name,q] of rest.at(rest.from+(rest.to-rest.from)*i/n)){const sum=mean.get(name);if(!sum)mean.set(name,q.clone());else sum.addInPlace(Quaternion.Dot(sum,q)<0?q.scale(-1):q);}for(const q of mean.values())q.normalize();}
 const hang=part=>inverse(mean.get('Spine2')).multiply(mean.get(part)),hangs=new Map(SIDES.flatMap(side=>['Arm','ForeArm','Hand'].map(part=>[side+part,hang(side+part)])));
 // The fingers: closed about the line across the hand, from the straight hand the model was made with.
 const fingers=SIDES.flatMap((side,k)=>{const first=by.get(side+'HandIndex1'),last=by.get(side+'HandPinky1'),tip=by.get(side+'HandMiddle1');if(!first||!last||!tip)return [];
  const along=turned(tip.at,made(side+'Hand')).normalize(),across=turned(last.at.subtract(first.at),made(side+'Hand')),line=Vector3.Cross(Vector3.Cross(along,across),along).normalize().scaleInPlace(k?-1:1);
  return FINGERS.flatMap((finger,f)=>[1,2,3].flatMap(n=>{const row=by.get(side+'Hand'+finger+n),up=row?.up;if(!row||!up)return [];const own=inverse(up.restQ).multiply(row.restQ),axis=turned(line,inverse(row.restQ));return [{name:row.name,side,q:own.multiply(Quaternion.RotationAxis(axis,o.curl[n-1]*(.8+.16*f)*D)).normalize()}];}));});
 function made(name){return by.get(name).restQ;}
 const back=(turn,i)=>{const [y,left]=parted(turn);return share(left,o.back).multiply(share(y,o.aside[i]));};
 const talks=o.gesture?said():null;
 /** One moment laid anew. lift: how much of the clip's own arms may be seen. */
 function lay(R,lift,talk){
  const N=new Map();
  SPINE.forEach((name,i)=>N.set(name,back(R.get(name).multiply(inverse(mean.get(name))),i).multiply(T.get(name))));
  const carry=N.get('Spine2').multiply(inverse(T.get('Spine2'))),up=N.get('Spine2').multiply(inverse(R.get('Spine2'))),away=[0,0];
  SIDES.forEach((side,k)=>{
   let most=0;for(const part of ['Arm','ForeArm'])most=Math.max(most,angle(inverse(R.get('Spine2')).multiply(R.get(side+part)),hangs.get(side+part)));
   const raised=(typeof lift==='number'?lift:lift[k])*smooth(o.raised[0],o.raised[1],most);away[k]=raised;const wide=about(turned(AHEAD,N.get('Spine2')),o.open[k]*(k?-1:1));
   N.set(side+'Shoulder',N.get('Spine2').multiply(share(inverse(R.get('Spine2')).multiply(R.get(side+'Shoulder')),raised)));
   for(const part of ['Arm','ForeArm','Hand']){const name=side+part,own=inverse(mean.get('Spine2')).multiply(mean.get(name)),now=inverse(R.get('Spine2')).multiply(R.get(name)),small=share(N.get('Spine2').multiply(now).multiply(inverse(own)).multiply(inverse(N.get('Spine2'))),o.rest),still=small.multiply(carry).multiply(T.get(name));
    if(talk>0&&k===o.gesture.side){const beat=about(turned(SIDE,N.get('Spine2')),-o.gesture.beat*talks.beat*(part==='Arm'?.25:1));N.set(name,Quaternion.Slerp(still,beat.multiply(carry).multiply(s.talks.get(name)),talk));continue;}
    N.set(name,raised>0?Quaternion.Slerp(still,wide.multiply(up).multiply(R.get(name)),raised):still);}
  });
  for(const leg of s.legs)legTurns(s,leg,N.get('Hips'),N);
  return [N,away];
 }
 // A clip to speak with for a body that came without one (only before a sampler is made: cast-direct.js): its idle again, over and over.
 for(const [name,seconds] of Object.entries(spec.makes??{})){if(groups.has(name))continue;const made=new AnimationGroup(name,root.getScene()),to=idle.from+seconds*rest.fps,once=idle.to-idle.from;for(const {target,animation} of idle.targetedAnimations){const keys=animation.getKeys(),more=[];for(let turn=0;turn*once<to-idle.from-1e-6;turn++)for(const key of keys){const frame=key.frame+turn*once;if(frame<=to&&(!more.length||frame>more[more.length-1].frame))more.push({frame,value:key.value.clone?.()??key.value});}const copy=animation.clone();copy.setKeys(more,true);made.addTargetedAnimation(copy,target);}made.normalize(idle.from,to);groups.set(name,made);asset.animationGroups.push(made);}
 for(const name of [idle.name,...(spec.clips??['Listening_Gesture','Talk_with_Hands_Open','Stand_and_Chat','Agree_Gesture','Big_Wave_Hello'])]){
  const group=groups.get(name);if(!group)continue;const clip=clipOf(group),n=Math.max(1,Math.round((clip.to-clip.from)/clip.fps/SECONDS)),frames=Array.from({length:n+1},(_,i)=>clip.from+(clip.to-clip.from)*i/n),out=new Map(),lift=group===idle?0:o.lift[name]??1;
  const put=(name,i,q)=>{let row=out.get(name);if(!row)out.set(name,row=[]);const was=row[i-1]?.value;row.push({frame:frames[i],value:was&&Quaternion.Dot(was,q)<0?q.scale(-1):q});};
  const own=new Map(group.targetedAnimations.map(t=>[t.target,t.animation]).filter(([node,a])=>nameOf.has(node)&&a.targetProperty==='rotationQuaternion').map(([node,a])=>[nameOf.get(node),reader(a)]));
  for(let i=0;i<=n;i++){
   const talk=group!==idle&&o.gesture?.clip.includes(name)?talks.at((frames[i]-clip.from)/clip.fps,(clip.to-clip.from)/clip.fps):0,[N,away]=lay(clip.at(frames[i]),lift,talk),world=new Map();
   for(const row of chain){const parent=row.up?world.get(row.up.name):base,q=N.has(row.name)?N.get(row.name).multiply(row.restQ):parent.multiply(row.node.rotationQuaternion);world.set(row.name,q);if(N.has(row.name))put(row.name,i,inverse(parent).multiply(q).normalize());}
   for(const finger of fingers){const its=own.get(finger.name)?.(frames[i]),raised=away[finger.side==='Left'?0:1];put(finger.name,i,its&&raised>0?Quaternion.Slerp(finger.q,its,raised):finger.q);}
   // A little at a time: some of them come while the game goes on.
   if(i%16===15){did.ms+=performance.now()-start;yield;start=performance.now();}
  }
  const hips=by.get('Hips').node,at=turned(s.hip.scale(1/body.unit),inverse(base));
  if(spec.keep?.includes(name)){const old=new AnimationGroup(name+OWN,root.getScene());for(const {target,animation} of group.targetedAnimations){const copy=animation.clone();copy.setKeys(animation.getKeys(),true);old.addTargetedAnimation(copy,target);}old.normalize(group.from,group.to);asset.animationGroups.push(old);}
  for(const {target,animation} of group.targetedAnimations){
   const keys=animation.targetProperty==='rotationQuaternion'?out.get(nameOf.get(target)):null;
   if(keys){animation.setKeys(keys,true);out.delete(nameOf.get(target));}else if(target===hips&&animation.targetProperty==='position')animation.setKeys([{frame:clip.from,value:at},{frame:clip.to,value:at.clone()}],true);
  }
  // Joints the clip has no channel for (only before a sampler is made: cast-direct.js).
  for(const [joint,keys] of out){const a=new Animation(name+' '+joint,'rotationQuaternion',clip.fps,Animation.ANIMATIONTYPE_QUATERNION);a.setKeys(keys,true);group.addTargetedAnimation(a,by.get(joint).node);did.added=(did.added??0)+1;}
  did.clips++;did.ms+=performance.now()-start;yield;start=performance.now();
 }
 did.ms+=performance.now()-start;return did;
}
