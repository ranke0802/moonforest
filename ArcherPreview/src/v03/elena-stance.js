// How Elena stands while she casts (0.4, user 2026-12-26: natural to anybody who plays; seen in the first picture: "다리를 옆으로 넓게 벌린 쪼그려 앉기"). Her casting clips
// are a fighter's: feet far apart to the sides, knees thrown outwards, the hips down to the knees. Rewritten once in the clip's own keys when a body is loaded, as
// joint-care.js does: she goes down half as far, one foot behind the other, the knees together, and bows from the waist where she had squatted. A foot that stood
// still in the clip still does (its place is drawn in evenly over the whole clip); soles, hands and head keep their own turns. Nothing runs while a clip plays.
//
// Lifetime: nothing is kept but which animations are done (WeakSet).
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {elenaMotionOn} from './elena-motion.js';
import {packAnimationGroup} from '../animation-packing.js';
import {atOnce,inTurn} from './in-turn.js';

// UPRIGHT: thrown from the breast, at the height the light leaves: no bow, or the hands point at the ground.
const done=new WeakSet(),CLIP=/^mage_soell_cast/,UPRIGHT=/_cast_[37]$/;
// side, ahead: how much of the feet's distance is left; turn: of a foot's turn outwards; low: how high the hips stand upright (share of the leg), sink: how much of what they go
// down below it; knees: how far they come round to the front; bow: radians of the back for each metre not gone down; lean: how far the chest may be bowed in all (what was folded farther comes up).
export const STANCE=Object.freeze({side:.42,ahead:.80,turn:.62,low:.985,sink:.46,knees:.82,bow:2.6,most:.52,lean:.72});
const M=new Matrix(),A=new Vector3(),B=new Vector3(),C=new Vector3(),D=new Vector3(),P=new Vector3(),N=new Vector3(),Q=new Quaternion(),R=new Quaternion(),T=new Quaternion();
const plain=node=>node.name.replace(/^.*mixamorig:/,'');
function reader(animation){
 const keys=animation.getKeys();let at=0;const out=animation.targetProperty==='rotationQuaternion'?new Quaternion():new Vector3();
 return time=>{if(keys[at].frame>time)at=0;while(at<keys.length-2&&keys[at+1].frame<=time)at++;const a=keys[at],b=keys[Math.min(at+1,keys.length-1)],f=b===a?0:Math.max(0,Math.min(1,(time-a.frame)/(b.frame-a.frame)));
  if(out.w!==undefined)Quaternion.SlerpToRef(a.value,b.value,f,out);else Vector3.LerpToRef(a.value,b.value,f,out);return out;};
}
const between=(from,to,out)=>{A.copyFrom(from).normalize();D.copyFrom(to).normalize();return Quaternion.FromUnitVectorsToRef(A,D,out);};

/** asset: {animationGroups, transformNodes}. Returns how many clips were rewritten. */
export function closeStance(asset,{on=elenaMotionOn()}={}){return atOnce(clipByClip(asset,on));}
/** Her clips came back as they were written down (kept-clips.js). */
export function noteClosed(asset){for(const group of asset.animationGroups)for(const {animation} of group.targetedAnimations)if(animation.targetProperty==='position')done.add(animation);}
export function closeStanceInTurn(asset,pause,{on=elenaMotionOn()}={}){return inTurn(clipByClip(asset,on),pause);}
function* clipByClip(asset,on){
 if(!on||!asset?.animationGroups)return 0;let count=0;
 for(const group of asset.animationGroups){
  if(!CLIP.test(group.name))continue;const by=new Map();
  for(const {target,animation} of group.targetedAnimations){const name=target?.name?plain(target):'';if(/^(Hips|Spine|Spine1|Spine2|(Left|Right)(UpLeg|Leg|Foot))$/.test(name)&&/^(rotationQuaternion|position)$/.test(animation.targetProperty)){let row=by.get(name);if(!row)by.set(name,row={node:target});row[animation.targetProperty]=animation;}}
  const hips=by.get('Hips'),legs=['Left','Right'].map(side=>['UpLeg','Leg','Foot'].map(part=>by.get(side+part)));
  if(!hips?.position||!hips.rotationQuaternion||legs.flat().some(row=>!row?.rotationQuaternion)||done.has(hips.position))continue;
  done.add(hips.position);yield* rewrite(group,by,hips,legs);packAnimationGroup(group);count++;yield;
 }
 return count;
}
function* rewrite(group,by,hips,legs){
 // The hips' parent does not move in a clip: its place and turn in the model's own space (metres up).
 let top=hips.node.parent;const above=Matrix.Identity();while(top){top.computeWorldMatrix?.(true);if(!/^(Armature|root|__root__)$|Armature/i.test(top.name))break;const s=top.scaling,q=top.rotationQuaternion??top.rotation.toQuaternion();Matrix.ComposeToRef(s,q,top.position,M);above.multiplyToRef(M,above);top=top.parent;}
 const upQ=new Quaternion(),upS=new Vector3(),upP=new Vector3();above.decompose(upS,upQ,upP);const back=above.clone().invert(),size=upS.y;
 const spine=['Spine','Spine1','Spine2'].map(name=>by.get(name)).filter(row=>row?.rotationQuaternion);
 const times=[...new Set([hips.position,hips.rotationQuaternion,...legs.flat().map(row=>row.rotationQuaternion)].flatMap(a=>a.getKeys().map(k=>k.frame)))].sort((a,b)=>a-b);
 const fps=hips.position.framePerSecond||60,n=times.length;
 if(n<3){const last=times[n-1];times.length=0;for(let t=0;t<last;t+=fps/30)times.push(t);times.push(last);}
 const read=new Map();for(const row of [hips,...legs.flat(),...spine]){read.set(row,reader(row.rotationQuaternion));}const place=reader(hips.position);
 const offset=row=>row.node.position,long=[0,1].map(i=>[offset(legs[i][1]).length()*size,offset(legs[i][2]).length()*size]),leg=long[0][0]+long[0][1];
 // The whole clip once: where the hips and both ankles are.
 const poseAt=time=>{
  const q=new Quaternion(),h=Vector3.TransformCoordinates(place(time),above);upQ.multiplyToRef(read.get(hips)(time),q);
  const two=legs.map(([thigh,shin,foot])=>{
   const s=offset(thigh).scale(size).applyRotationQuaternion(q).add(h),q1=q.multiply(read.get(thigh)(time)),k=offset(shin).scale(size).applyRotationQuaternion(q1).add(s),q2=q1.multiply(read.get(shin)(time)),f=offset(foot).scale(size).applyRotationQuaternion(q2).add(k),q3=q2.multiply(read.get(foot)(time));
   return {s,k,f,q1,q2,q3};});
  return {h,q,two};},pose=[];
 for(let i=0;i<times.length;i++){if(i%4===3)yield;pose.push(poseAt(times[i]));}
 let cx=0,cz=0,ground=Infinity;for(const p of pose){for(const o of p.two){cx+=o.f.x;cz+=o.f.z;ground=Math.min(ground,o.f.y);}}cx/=pose.length*2;cz/=pose.length*2;
 const hang=pose[0].two[0].s.y-pose[0].h.y,high=ground+leg*STANCE.low-hang,W=STANCE;
 const out={place:[],hips:[],legs:legs.map(()=>[[],[],[]]),spine:spine.map(()=>[])};
 for(let i=0;i<pose.length;i++){
  const p=pose[i];if(i%4===3)yield;
  const frame=times[i],under=Math.max(0,high-p.h.y-.03),rise=under*(1-W.sink);
  // the hips come over the drawn-in feet, as far as they had been from the middle of them
  const h=new Vector3(p.h.x*.5+cx*.5*W.side,p.h.y+rise,p.h.z);
  out.place.push({frame,value:Vector3.TransformCoordinates(h,back)});out.hips.push({frame,value:read.get(hips)(frame).clone()});
  p.two.forEach((o,side)=>{
   const [l1,l2]=long[side],s=o.s.subtract(p.h).addInPlace(h),f=new Vector3(cx*W.side+(o.f.x-cx)*W.side,o.f.y,cz+(o.f.z-cz)*W.ahead);
   // never quite straight
   f.subtractToRef(s,N);let far=N.length();const reach=(l1+l2)*.993;if(far>reach){const flat=Math.hypot(N.x,N.z),drop=Math.abs(N.y),want=Math.sqrt(Math.max(1e-6,reach*reach-drop*drop)),k=flat>1e-4?Math.min(1,want/flat):1;f.x=s.x+N.x*k;f.z=s.z+N.z*k;f.subtractToRef(s,N);far=Math.min(N.length(),reach);}
   N.normalize();
   // where the knee points: from its own way round to the front, a little toward the other
   o.k.subtractToRef(o.s,P);o.f.subtractToRef(o.s,C);C.normalize();P.subtractInPlace(C.scale(Vector3.Dot(P,C)));if(P.lengthSquared()>1e-6)P.normalize();else P.copyFromFloats(0,0,1);
   P.scaleInPlace(1-W.knees);P.z+=W.knees;P.x-=(side?-1:1)*.10*W.knees;P.subtractInPlace(N.scale(Vector3.Dot(P,N)));P.normalize();
   const cos=Math.max(-1,Math.min(1,(l1*l1+far*far-l2*l2)/(2*l1*far))),sin=Math.sqrt(1-cos*cos),k=s.add(N.scale(l1*cos)).addInPlace(P.scale(l1*sin));
   // thigh and shin: the shortest way from their old line, then the hinge brought round with the knee
   const turnTo=(oldA,oldB,newA,newB,oldQ,oldPole,newPole)=>{
    between(B.copyFrom(oldB).subtractInPlace(oldA),newB.subtract(newA),Q);const made=Q.multiply(oldQ),line=newB.subtract(newA).normalize(),was=oldPole.applyRotationQuaternion(Q);
    was.subtractInPlace(line.scale(Vector3.Dot(was,line)));const now=newPole.subtract(line.scale(Vector3.Dot(newPole,line)));if(was.lengthSquared()<1e-7||now.lengthSquared()<1e-7)return made;was.normalize();now.normalize();
    Vector3.CrossToRef(was,now,C);const angle=Math.atan2(Vector3.Dot(C,line),Vector3.Dot(was,now));Quaternion.RotationAxisToRef(line,angle,R);return R.multiply(made);};
   // the way each knee bends in its own body: read once from the pose itself
   const old=o.k.subtract(o.s),axis=o.f.subtract(o.s).normalize();let pole=old.subtract(axis.scale(Vector3.Dot(old,axis)));if(pole.length()<.012)pole=new Vector3(0,0,1).applyRotationQuaternion(o.q1);pole.normalize();
   const q1=turnTo(o.s,o.k,s,k,o.q1,pole,P),q2=turnTo(o.k,o.f,k,f,o.q2,pole,P);
   // the sole keeps its pitch; its way out is drawn in
   A.copyFromFloats(0,1,0).applyRotationQuaternionInPlace(o.q3);const way=Math.atan2(A.x,A.z);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,(W.turn-1)*Math.sin(way)*1.25,T);const q3=T.multiply(o.q3);
   const row=out.legs[side],to=(parent,world)=>parent.conjugate().multiply(world).normalize();
   row[0].push({frame,value:to(p.q,q1)});row[1].push({frame,value:to(q1,q2)});row[2].push({frame,value:to(q2,q3)});
  });
  // what she does not go down she bows
  Q.copyFrom(p.q);for(const row of spine)Q.multiplyToRef(read.get(row)(frame),Q);const lean=Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(A.copyFromFloats(0,1,0).applyRotationQuaternionInPlace(Q),Vector3.UpReadOnly)))),bow=UPRIGHT.test(group.name)?-Math.min(.30,Math.max(0,lean-.10)*.75):lean>W.lean?(W.lean-lean)*.85:Math.min(W.most,rise*W.bow,W.lean-lean);spine.forEach((row,j)=>{const q=read.get(row)(frame).clone();if(Math.abs(bow)>1e-3){Quaternion.RotationAxisToRef(Vector3.RightReadOnly,bow*[.40,.35,.25][j],R);q.multiplyInPlace(R);}out.spine[j].push({frame,value:q});});
 }
 const lay=(animation,keys)=>{for(let i=1;i<keys.length;i++)if(keys[i].value.w!==undefined&&Quaternion.Dot(keys[i-1].value,keys[i].value)<0)keys[i].value.scaleInPlace(-1);animation.setKeys(keys,true);};
 lay(hips.position,out.place);legs.forEach((leg,side)=>leg.forEach((row,j)=>lay(row.rotationQuaternion,out.legs[side][j])));spine.forEach((row,j)=>lay(row.rotationQuaternion,out.spine[j]));
}
