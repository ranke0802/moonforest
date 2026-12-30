// How Elena's feet stand while she walks and runs (0.4, user 2026-12-30: "엘레나 걸을 때 발목이 좀 꺾이는거 같은데, 이전에 처리했던 신규 리카 발목쪽 문제랑 같은 문제 같음", "달릴때").
// It was the same: her clips were made on a body whose foot runs down from the ankle more steeply than hers. Carried over bone for bone her heel hung 4 cm over the
// ground for as long as she stood on it, the toes were broken back by 19 to 27 degrees to lie flat, the sole leaned 7 to 8 degrees on its outer edge, and the knees stayed
// bent because the leg had no room; thrown back, the right foot lay 31 degrees askew on its shin and the left one swung out to the side, toes outward.
// Put right once in the clip's own keys when the body is loaded, as joint-care.js and elena-stance.js do: the ball of the foot stays where and when the clip has it
// (so no sole slides), the foot stands as it was made, the ankle over its own sole, the knee over the toes, both feet as far apart as a leg is thick. Hips, back,
// arms and the time of the clip are not touched, but that the hips are let down as far as a flat foot needs. Nothing runs while a clip plays. ?elenamotion=old: the clips as they came.
//
// Lifetime: nothing is kept but which animations are done (WeakSet).
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {bonesOf} from './joint-settle.js';
import {elenaMotionOn} from './elena-motion.js';
import {packAnimationGroup} from '../animation-packing.js';

const D=Math.PI/180,UP=new Vector3(0,1,0),SIDE=new Vector3(1,0,0),AHEAD=new Vector3(0,0,1),done=new WeakSet();
// Metres on her own model (1.65 m), degrees. stand, pass: how far from the middle an ankle is while it carries her and while it passes the other one; toes: turned out, standing;
// knees: turned out; askew, turned: the most an ankle leans and turns against its shin in the air; clear: the least room under a sole that swings through; fold: the most a knee bends
// (a long skirt is run in with low heels); soft: the least it bends while it carries her (the hips are let down as far as that takes: a foot that stands flat reaches less far down than one on its toes);
// heel: the most the toes are up as the heel comes down; pace: metres a second the ground goes by under her at the clip's own speed (elena-motion.js ELENA_PACE on 1.60 m).
export const STRIDES=Object.freeze({
 'moonforest-apprentice-elena':Object.freeze({
  Running:Object.freeze({stand:.044,pass:.066,toes:5,knees:4,askew:3,turned:4,clear:.030,fold:64,soft:11,heel:10,pace:5.2/.97}),
  Casual_Walk:Object.freeze({stand:.052,pass:.062,toes:7,knees:5,askew:3,turned:5,clear:.022,fold:66,soft:7,heel:19,pace:1.43/.97}),
 }),
});
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);},turned=(v,q)=>v.applyRotationQuaternion(q),inverse=q=>Quaternion.Inverse(q),about=(axis,angle)=>Quaternion.RotationAxis(axis,angle);
// a value held under a limit without a corner
const under=(v,most,soft)=>{const s=Math.sign(v),a=Math.abs(v),k=most-soft;return a<=k?v:s*(k+soft*(1-Math.exp(-(a-k)/soft)));};
const square=(v,to)=>v.subtract(to.scale(Vector3.Dot(v,to))).normalize();
const frame=(f,t)=>{const n=Vector3.Cross(f,t),q=new Quaternion();Quaternion.RotationQuaternionFromAxisToRef(f,t,n,q);return q;};
const reader=animation=>{const keys=animation.getKeys();return time=>{let i=0;while(i<keys.length-2&&keys[i+1].frame<=time)i++;const a=keys[i],b=keys[Math.min(i+1,keys.length-1)],f=b===a?0:clamp((time-a.frame)/(b.frame-a.frame),0,1);return a.value.w!==undefined?Quaternion.Slerp(a.value,b.value,f):Vector3.Lerp(a.value,b.value,f);};};

/** One clip as the feet of this body walk it. joints: {Hips, LeftUpLeg …: {restQ, restP, at}} with `at` the place of a joint on the one before; clip(name,k): its turn in the clip at the
 *  k-th of n even moments of one round (Hips: {q,p}); seconds: the round. Returns {turns: {name: [turns]} for the eight joints of the legs, drop: how far the hips are let down}. */
export function layStride(joints,clip,n,seconds,spec){
 const out={},found={},step=seconds/n,legs=[],round=k=>(k%n+n)%n,pole0=[1,-1].map(sg=>turned(AHEAD,about(UP,spec.knees*D*sg)));
 for(const [side,sg] of [['Left',1],['Right',-1]]){
  const [U,L,F,T]=['UpLeg','Leg','Foot','ToeBase'].map(name=>joints[side+name]);
  const from=v=>v.subtract(F.restP),ball=from(new Vector3(T.restP.x,0,T.restP.z)),heel=from(new Vector3(F.restP.x,0,F.restP.z-.042)),toe=T.restP.subtract(F.restP),tip=new Vector3(0,-T.restP.y+.004,.060);
  const l1=Vector3.Distance(U.restP,L.restP),l2=Vector3.Distance(L.restP,F.restP),t0=L.restP.subtract(U.restP).normalize(),s0=F.restP.subtract(L.restP).normalize(),row=[],at=k=>row[round(k)];
  for(let k=0;k<n;k++){
   const hips=clip('Hips',k),qU=hips.q.multiply(clip(side+'UpLeg',k)),pU=hips.p.add(turned(U.at,hips.q)),qL=qU.multiply(clip(side+'Leg',k)),pL=pU.add(turned(L.at,qU)),qF=qL.multiply(clip(side+'Foot',k)),pF=pL.add(turned(F.at,qL));
   const foot=qF.multiply(inverse(F.restQ)),shin=qL.multiply(inverse(L.restQ)),r=inverse(shin).multiply(foot),rf=turned(AHEAD,r),ru=turned(UP,r),h=new Vector3(rf.x,0,rf.z).normalize(),f=turned(AHEAD,foot);
   row.push({hip:pU,ankle:pF,ball:pF.add(turned(ball,foot)),pitch:Math.asin(clamp(f.y,-1,1)),flex:Math.asin(clamp(rf.y,-1,1)),turn:Math.atan2(rf.x,rf.z)*sg,lean:Math.atan2(Vector3.Dot(ru,new Vector3(h.z,0,-h.x)),ru.y)*sg});
  }
  const ground=Math.min(...row.map(o=>o.ball.y));
  // How surely it stands: the ball near the ground and going backwards under her.
  for(let k=0;k<n;k++){const back=(at(k-1).ball.z-at(k+1).ball.z)/(2*step);at(k).on=smooth(ground+.045,ground+.012,at(k).ball.y)*smooth(.15*spec.pace,.45*spec.pace,back);}
  // The foot was made level: how far from it the clip has it while she stands on it, on the whole. And where it stands: the ground goes by evenly.
  let sum=0,off=0,mid=0,far=0,start=0;for(const o of row){const w=o.on**4*smooth(-34*D,-24*D,o.pitch);sum+=w;off+=o.pitch*w;}const level=sum>0?-off/sum:0;
  for(let turn=0;turn<2;turn++){const was=row.map(o=>o.on);for(let k=0;k<n;k++)at(k).on=Math.max(was[k]*.999,(was[round(k-1)]+2*was[k]+was[round(k+1)])/4);}
  for(let k=0;k<n;k++)if(at(k).on>.5&&at(k-1).on<=.5)start=k;let long=0;while(long<n&&at(start+long).on>.5)long++;
  sum=0;for(let i=0;i<long;i++){const o=at(start+i),w=o.on**3;sum+=w;mid+=i*w;far+=o.ball.z*w;}if(sum){mid/=sum;far/=sum;}
  for(let i=-Math.floor((n-long)/2);i<long+Math.ceil((n-long)/2);i++)at(start+i).even=far-(i-mid)*step*spec.pace;
  // In the air: where between two steps it is.
  for(let k=0;k<n;k++)at(k).swing=0;for(let i=0;i<n-long;i++)at(start+long+i).swing=Math.sin(Math.PI*(i+.5)/(n-long))**2;
  found[side]={level:level/D,ground,stands:long*step};legs.push({side,sg,U,L,F,T,ball,heel,toe,tip,l1,l2,t0,s0,row,ground,level,pole:pole0[sg>0?0:1]});
 }
 // Where a foot that stands puts its ankle, and how far down the hips have to come for it.
 const stood=(leg,o)=>{const pitch=Math.min(o.pitch+leg.level,spec.heel*D),bend=clamp(-pitch-4*D,0,34*D)*smooth(.02,.6,o.on),foot=about(UP,spec.toes*D*leg.sg).multiply(about(SIDE,-pitch));return {foot,bend};};
 const under0=(leg,foot,bend)=>{const b=turned(leg.ball,foot),e=turned(leg.heel,foot),t=turned(leg.toe,foot).add(turned(leg.tip,foot.multiply(about(SIDE,-bend))));return {b,deep:Math.max(-b.y,-e.y,-t.y)};};
 const need=new Float64Array(n),drop=new Float64Array(n);
 for(const leg of legs)for(let k=0;k<n;k++){const o=leg.row[k];if(o.on<.35)continue;const {foot,bend}=stood(leg,o),{b,deep}=under0(leg,foot,bend),reach=Math.sqrt(leg.l1**2+leg.l2**2+2*leg.l1*leg.l2*Math.cos(spec.soft*D)),dx=o.hip.x-leg.sg*spec.stand,dz=o.hip.z-(o.even-b.z);need[k]=Math.min(need[k],(deep+Math.sqrt(Math.max(.01,reach**2-dx**2-dz**2))-o.hip.y)*smooth(.35,.9,o.on));}
 const wide=Math.max(1,Math.round(.05/step)),low=need.map((_,k)=>{let v=0;for(let i=-wide;i<=wide;i++)v=Math.min(v,need[round(k+i)]);return v;});
 for(let k=0;k<n;k++){let v=0,w=0;for(let i=-wide*2;i<=wide*2;i++){const g=Math.exp(-.5*(i/wide)**2);v+=low[round(k+i)]*g;w+=g;}drop[k]=v/w;}
 for(const leg of legs){
  const {side,sg,U,L,F,T,l1,l2,t0,s0,row,ground,level,pole}=leg,turns=[[],[],[],[]],down=new Vector3();
  for(let k=0;k<n;k++){
   const o=row[k],w=o.on,wide=spec.stand+(spec.pass-spec.stand)*o.swing,{foot:stand,bend}=stood(leg,o),hip=o.hip.add(down.copyFromFloats(0,drop[k],0)),most=(l1+l2)*.9985,least=Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(spec.fold*D));
   let foot=stand,ankle=null,dir=null,shin=null;
   for(let turn=0;turn<4;turn++){
    // On the ground: the ball goes with the ground, the lowest of heel, ball and tip lies on it. In the air: the ankle where the clip has it, with room under the toes.
    const {b,deep}=under0(leg,foot,bend),room=Math.max(0,o.ball.y-ground-.004)*(1-w*w);
    ankle=new Vector3(sg*wide,(1-w)*Math.max(o.ankle.y+drop[k]*.5,deep+spec.clear*o.swing)+w*(deep+room),o.ankle.z+(o.ball.z+(o.even-o.ball.z)*w-b.z-o.ankle.z)*w);
    const way=ankle.subtract(hip);let far=way.length();if(far<least){way.scaleInPlace((least+(far-least)*w)/far);far=way.length();}else if(far>most){way.scaleInPlace(most/far);far=most;}ankle=hip.add(way);
    way.scaleInPlace(1/far);const a=Math.acos(clamp((l1*l1+far*far-l2*l2)/(2*l1*far),-1,1)),side1=square(pole,way);dir=way.scale(Math.cos(a)).add(side1.scale(Math.sin(a)));const shinWay=ankle.subtract(hip.add(dir.scale(l1))).normalize();
    // The shin as it stands now, and the foot in the air on it: no more askew than an ankle is, the toes no higher than one sets down a heel.
    shin=frame(shinWay,square(side1,shinWay)).multiply(inverse(frame(s0,square(AHEAD,s0))));
    const flex=Math.min(clamp(o.flex+level,-32*D,24*D),spec.heel*D-Math.asin(clamp(turned(AHEAD,shin).y,-1,1)));
    foot=Quaternion.Slerp(shin.multiply(about(UP,sg*under(o.turn,spec.turned*D,2*D))).multiply(about(SIDE,-flex)).multiply(about(AHEAD,-sg*under(o.lean,spec.askew*D,2*D))),stand,smooth(0,1,w));
   }
   const hipsQ=clip('Hips',k).q,qU=frame(dir,square(square(pole,ankle.subtract(hip).normalize()),dir)).multiply(inverse(frame(t0,square(AHEAD,t0)))).multiply(U.restQ),qL=shin.multiply(L.restQ),qF=foot.multiply(F.restQ),qT=foot.multiply(about(SIDE,-bend)).multiply(T.restQ);
   turns[0].push(inverse(hipsQ).multiply(qU).normalize());turns[1].push(inverse(qU).multiply(qL).normalize());turns[2].push(inverse(qL).multiply(qF).normalize());turns[3].push(inverse(qF).multiply(qT).normalize());
  }
  ['UpLeg','Leg','Foot','ToeBase'].forEach((name,i)=>{const list=turns[i];for(let k=1;k<n;k++)if(Quaternion.Dot(list[k-1],list[k])<0)list[k].scaleInPlace(-1);out[side+name]=list;});
 }
 return {turns:out,drop,found};
}

/** The walk and the run of a loaded model ({animationGroups, skeletons}), once. id: whose (STRIDES). Returns what it did, or null. */
export function careForStride(asset,{id=null,on=elenaMotionOn(),spec=STRIDES[id]}={}){
 if(!on||!spec||!asset?.animationGroups?.length)return null;
 const start=performance.now(),rows=bonesOf(asset),nameOf=new Map(rows.map(row=>[row.node,row.name])),joints=Object.fromEntries(rows.map(row=>[row.name,{...row,at:row.node.position.clone()}])),hips=joints.Hips;if(!hips?.node.parent)return null;
 for(const side of ['Left','Right'])for(const name of ['UpLeg','Leg','Foot','ToeBase'])if(!joints[side+name])return null;
 const did={clips:0,ms:0,found:{}};
 for(const [name,own] of Object.entries(spec)){
  const group=asset.animationGroups.find(group=>group.name===name);if(!group)continue;const track=new Map();
  for(const {target,animation} of group.targetedAnimations){const joint=nameOf.get(target);if(joint)track.set(joint+(animation.targetProperty==='position'?'.p':''),animation);}
  const mark=track.get('LeftFoot');if(!mark||done.has(mark)||!track.has('Hips')||!track.has('Hips.p'))continue;done.add(mark);
  const fps=mark.framePerSecond||60,frames=group.to-group.from,n=Math.round(frames),read=new Map([...track].map(([key,animation])=>[key,reader(animation)])),t=k=>group.from+frames*k/n;
  const {turns,drop,found}=layStride(joints,(joint,k)=>joint==='Hips'?{q:read.get('Hips')(t(k)),p:read.get('Hips.p')(t(k))}:read.get(joint)?.(t(k))??joints[joint].node.rotationQuaternion,n,frames/fps,own);
  for(const [joint,list] of Object.entries(turns)){const animation=track.get(joint);if(!animation)continue;const last=list[0].clone();if(Quaternion.Dot(last,list[n-1])<0)last.scaleInPlace(-1);animation.setKeys([...list,last].map((value,k)=>({frame:t(k),value})),true);}
  {const animation=track.get('Hips.p'),read1=read.get('Hips.p'),list=[];for(let k=0;k<=n;k++){const p=read1(t(k)).clone();p.y+=drop[k%n];list.push({frame:t(k),value:p});}animation.setKeys(list,true);}
  packAnimationGroup(group);did.clips++;did.found[name]={...found,drop:Math.min(...drop)};
 }
 did.ms=performance.now()-start;return did.clips?did:null;
}
