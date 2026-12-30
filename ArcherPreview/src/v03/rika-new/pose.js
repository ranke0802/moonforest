// The new Rika's limbs, set by hand on whatever pose she is in: bones laid along directions, hands and feet brought to places, knees and ankles as joints go. All of it in her model's own
// space (x to her left, y up, z ahead, metres of the model), on the turns that party-rig.js readPose() works out: no world matrix is asked for, nothing is made per frame.
//
//  const p=createPoser(rig); p.read(); p.keep(); p.lay(rows,blend); p.reach('LeftArm',place,pole); p.elbow(0); p.hand(0,fingers,palm); p.knees(); p.mix(weight);
//
// rows(list) once, for lay(): [bone, its child, direction [up, front, left], second direction?] as in bone-pose.js, or {twist, a, b}: the bone turned about the upright until a -> b lies across her.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {readPose} from '../party/party-rig.js';

const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,ACROSS=Object.freeze(new Vector3(1,0,0)),UP=Object.freeze(new Vector3(0,1,0));
const a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3(),e=new Vector3(),f=new Vector3(),g=new Vector3(),h=new Vector3(),q=new Quaternion(),r=new Quaternion(),t=new Quaternion(),s=new Quaternion(),end=new Quaternion();
const vector=v=>new Vector3(v[2],v[0],v[1]).normalize();
// out without what of it lies along n (a unit): false where nothing is left
const square=(out,n)=>{const k=Vector3.Dot(out,n);out.x-=n.x*k;out.y-=n.y*k;out.z-=n.z*k;const l=out.length();if(l<1e-7)return false;out.scaleInPlace(1/l);return true;};
// How far an ankle goes, toe down and toe up, from where it is square to the shin; how far a foot stands turned out of its knee.
export const ANKLE=Object.freeze({down:40*D,up:25*D,out:30*D});

// Which way her elbows fold in the bind pose, left and right (page/arm-limits.js).
export const FOLDS=Object.freeze([Object.freeze([.19,.16,.97]),Object.freeze([-.20,.16,.97])]);

export function createPoser(rig){
 const J=name=>rig.joint(name),joints=rig.joints,plain=joints.filter(j=>!/Hand(Thumb|Index|Middle|Ring|Pinky)\d|cloth_|Face|Eye|Jaw|^(scapula|trap|half_|delt|sleeve|pit|axfront|axrear|elbow|bust_|fold_)/i.test(j.name)),kept=plain.map(()=>new Quaternion()),hips=J('Hips'),hipsAt=new Vector3();
 const limb=(side,arm)=>{const o=arm?['Arm','ForeArm','Hand','HandMiddle1']:['UpLeg','Leg','Foot','ToeBase'],[A,B,C,T]=o.map(n=>J(side+n));if(!A||!B||!C)return null;
  const la=Vector3.Distance(A.restP,B.restP),lb=Vector3.Distance(B.restP,C.restP);return {A,B,C,T,arm,la,lb,left:side==='Left'};};
 const limbs={LeftArm:limb('Left',true),RightArm:limb('Right',true),LeftUpLeg:limb('Left',false),RightUpLeg:limb('Right',false)};
 // ---- a hand's own frame in its bind pose: along the fingers, out of the palm
 const palms=['Left','Right'].map((n,i)=>{const H=J(n+'Hand'),M=J(n+'HandMiddle1'),I=J(n+'HandIndex1'),K=J(n+'HandPinky1');if(!H||!M||!I||!K)return null;const along=M.restP.subtract(H.restP).normalize(),thumb=I.restP.subtract(K.restP);square(thumb,along);const out=Vector3.Cross(along,thumb).scaleInPlace(i?-1:1).normalize(),inv=Quaternion.Inverse(H.restQ);
  return {H,along:along.applyRotationQuaternion(inv),out:out.applyRotationQuaternion(inv)};});
 // ---- a knee is a hinge: which way the shin folds from the thigh, in the thigh's own frame, and where the foot looks, in the shin's
 const knees=['Left','Right'].map(n=>{const L=limbs[n+'UpLeg'];if(!L?.T)return null;const u=L.B.restP.subtract(L.A.restP).normalize(),v=L.C.restP.subtract(L.B.restP).normalize(),ahead=L.T.restP.subtract(L.C.restP);ahead.y=0;ahead.normalize();ahead.z+=1;const fold=ahead.scale(-1);square(fold,u);const toe=L.T.restP.subtract(L.C.restP).normalize(),look=toe.clone();square(look,v);
  const into=(x,j)=>x.clone().applyRotationQuaternion(Quaternion.Inverse(j.restQ));return {...L,u:into(u,L.A),fold:into(fold,L.A),v:into(v,L.B),look:into(look,L.B),toe:into(toe,L.C),level:Math.asin(clamp(-toe.y,-1,1))};});
 const collars=['Left','Right'].map(n=>{const j=J(n+'Shoulder'),chest=J('Spine2');return j&&chest?{j,rel:Quaternion.Inverse(chest.restQ).multiply(j.restQ).normalize()}:null;});
 const elbows=['Left','Right'].map((n,i)=>{const L=limbs[n+'Arm'];if(!L)return null;const u=L.B.restP.subtract(L.A.restP).normalize(),v=L.C.restP.subtract(L.B.restP).normalize(),fold=new Vector3(...FOLDS[i]);square(fold,u);const into=(x,j)=>x.clone().applyRotationQuaternion(Quaternion.Inverse(j.restQ));return {...L,u:into(u,L.A),fold:into(fold,L.A),v:into(v,L.B),rel:Quaternion.Inverse(L.A.restQ).multiply(L.B.restQ).normalize()};});
 // the joint's turn and place from its line of parents
 function fresh(j){if(j.parent<0){j.q.copyFrom(j.node.rotationQuaternion);j.p.copyFrom(j.node.position);return j;}const up=fresh(joints[j.parent]);up.q.multiplyToRef(j.node.rotationQuaternion,j.q);j.node.position.scaleToRef(j.above,g).rotateByQuaternionToRef(up.q,j.p);j.p.addInPlace(up.p);return j;}
 // a joint's turn in the model's space; its children keep theirs in its own
 function set(j,world){if(j.parent<0)j.node.rotationQuaternion.copyFrom(world);else{Quaternion.InverseToRef(joints[j.parent].q,q);q.multiplyToRef(world,j.node.rotationQuaternion);}j.node.rotationQuaternion.normalize();j.node.markAsDirty();j.q.copyFrom(world);}
 const lead=(j,from,to)=>{Quaternion.FromUnitVectorsToRef(from,to,t);t.multiplyToRef(j.q,r);set(j,r.normalize());};
 const api={
  rig,J,limbs,palms,hips,fresh,set,
  read(){readPose(rig);return api;},
  rows:list=>Object.freeze(list.map(row=>Array.isArray(row)?{j:J(row[0]),child:J(row[1]),first:vector(row[2]),second:row[3]?vector(row[3]):null}:{j:J(row.twist),x:J(row.a),child:J(row.b),twist:true}).filter(o=>o.j&&o.child&&(!o.twist||o.x))),
  // Each bone along its direction; blend 0..1: on the way to the second one.
  lay(rows,blend=0){for(let i=0;i<rows.length;i++){const o=rows[i];fresh(o.child);fresh(o.j);
   if(o.twist){fresh(o.x);o.child.p.subtractToRef(o.x.p,a);a.y=0;if(a.lengthSquared()<1e-10)continue;a.normalize();lead(o.j,a,ACROSS);continue;}
   o.child.p.subtractToRef(o.j.p,a);if(a.lengthSquared()<1e-10)continue;a.normalize();b.copyFrom(o.first);if(o.second&&blend>0){Vector3.LerpToRef(b,o.second,Math.min(1,blend),b);b.normalize();}lead(o.j,a,b);}return api;},
  // Two bones to a place (hand or foot): pole: to which side elbow or knee goes (left out: where it is). The end keeps its own turn. how near it came is returned (metres it is short of it).
  reach(name,to,pole=null){const L=limbs[name];fresh(L.C);const {A,B,C,la,lb}=L;end.copyFrom(C.q);to.subtractToRef(A.p,a);let far=a.length()||1e-6;a.scaleInPlace(1/far);const want=far;far=clamp(far,Math.abs(la-lb)*1.03+1e-3,(la+lb)*.9985);
   if(pole)b.copyFrom(pole);else B.p.subtractToRef(A.p,b);if(!square(b,a)){b.copyFromFloats(0,L.arm?-1:0,L.arm?0:1);square(b,a);}
   const cos=clamp((la*la+far*far-lb*lb)/(2*la*far),-1,1),sin=Math.sqrt(1-cos*cos);a.scaleToRef(cos,c);b.scaleToRef(sin,d);c.addInPlace(d);/* the upper bone's way */a.scaleToRef(far,d);c.scaleToRef(la,e);d.subtractInPlace(e).normalize();/* the lower one's */
   B.p.subtractToRef(A.p,e).normalize();lead(A,e,c);fresh(C);C.p.subtractToRef(B.p,e).normalize();lead(B,e,d);fresh(C);set(C,end);return Math.max(0,want-far);},
  // A hand laid: fingers: where they point; palm: where the palm looks. (0 left, 1 right.) k: how much of it. most: no farther off the forearm's own line than this (degrees): what a wrist can do.
  hand(i,fingers,palm,k=1,most=0){const o=palms[i];if(!o)return api;fresh(o.H);o.along.rotateByQuaternionToRef(o.H.q,a);b.copyFrom(fingers).normalize();
   if(most>0){const L=i?limbs.RightArm:limbs.LeftArm;L.C.p.subtractToRef(L.B.p,c).normalize();const off=Math.acos(clamp(Vector3.Dot(b,c),-1,1)),may=most*D;if(off>may){Vector3.LerpToRef(b,c,Math.min(1,1-may/off),b);b.normalize();const left=Math.acos(clamp(Vector3.Dot(b,c),-1,1));if(left>may*1.02){Vector3.LerpToRef(b,c,(left-may)/left,b);b.normalize();}}}
   Quaternion.FromUnitVectorsToRef(a,b,t);t.multiplyToRef(o.H.q,s);o.out.rotateByQuaternionToRef(s,c);d.copyFrom(palm);if(square(c,b)&&square(d,b)){Vector3.CrossToRef(c,d,e);const w=Math.atan2(Vector3.Dot(e,b),Vector3.Dot(c,d));Quaternion.RotationAxisToRef(b,w,t);t.multiplyToRef(s,r);s.copyFrom(r);}
   if(k<1)Quaternion.SlerpToRef(o.H.q,s,k,s);set(o.H,s.normalize());return api;},
  // Thighs turned about themselves until each knee folds as a knee does; feet no farther than ankles go. flat: [left, right] 0..1, that sole on (or level over) the ground.
  knees(flat=null){for(let i=0;i<2;i++){const L=knees[i];if(!L)continue;const {A,B,C,T}=L;fresh(T);B.p.subtractToRef(A.p,a).normalize();C.p.subtractToRef(B.p,b).normalize();T.p.subtractToRef(C.p,h).normalize();end.copyFrom(C.q);
   const bend=Math.acos(clamp(Vector3.Dot(a,b),-1,1)),sure=clamp((bend-3*D)/(9*D),0,1);
   if(sure>0){c.copyFrom(b);L.fold.rotateByQuaternionToRef(A.q,d);if(square(c,a)&&square(d,a)){Vector3.CrossToRef(d,c,e);const w=Math.atan2(Vector3.Dot(e,a),Vector3.Dot(d,c))*sure;Quaternion.RotationAxisToRef(a,w,t);t.multiplyToRef(A.q,r);set(A,r.normalize());fresh(C);C.p.subtractToRef(B.p,e).normalize();lead(B,e,b);fresh(C);set(C,end);}}
   // the shin follows the thigh's turn: its own twist is the thigh's (a knee does not turn)
   L.u.rotateByQuaternionToRef(A.q,c).normalize();Quaternion.FromUnitVectorsToRef(c,b,t);t.multiplyToRef(A.q,s);B.restQ&&(Quaternion.InverseToRef(A.restQ,q),q.multiplyToRef(B.restQ,r),s.multiplyToRef(r,t));/* thigh's bind pose carried over, then laid along the shin */L.v.rotateByQuaternionToRef(t,c).normalize();Quaternion.FromUnitVectorsToRef(c,b,q);q.multiplyToRef(t,r);set(B,r.normalize());fresh(C);set(C,end);
   // where the foot may look: ahead of the shin, up and down as far as the ankle goes, and not turned out of the knee
   L.look.rotateByQuaternionToRef(B.q,c);square(c,b);Vector3.CrossToRef(b,c,d);d.normalize();/* across the ankle */const lies=flat?.[i]??0;if(lies>0){f.copyFrom(h);f.y=0;if(f.lengthSquared()>1e-6){f.normalize().scaleInPlace(Math.cos(L.level));f.y=-Math.sin(L.level);Vector3.LerpToRef(h,f,lies,h);h.normalize();}}
   const along=Vector3.Dot(h,c),up=-Vector3.Dot(h,b),side=Vector3.Dot(h,d);let lift=Math.atan2(up,along),aside=Math.asin(clamp(side,-1,1));lift=clamp(lift,-ANKLE.down-L.level,ANKLE.up-L.level);aside=clamp(aside,-ANKLE.out,ANKLE.out);const k=Math.cos(aside);c.scaleInPlace(Math.cos(lift)*k);b.scaleToRef(-Math.sin(lift)*k,e);c.addInPlace(e);d.scaleInPlace(Math.sin(aside));c.addInPlace(d);
   // the foot: rolled as the shin has it, its toes along c
   Quaternion.InverseToRef(B.restQ,q);q.multiplyToRef(C.restQ,r);B.q.multiplyToRef(r,s);L.toe.rotateByQuaternionToRef(s,e).normalize();Quaternion.FromUnitVectorsToRef(e,c.normalize(),t);t.multiplyToRef(s,r);set(C,r.normalize());}return api;},
  // The upper arm turned about itself until the elbow folds as an elbow folds, the forearm as it hangs from it; the hand stays as it is. (reach() leaves the turn that the arm had: a pose that is to be the
  // same whatever was before needs this, and the arm limits after it have nothing left to whip round.)
  elbow(i){const L=elbows[i];if(!L)return api;const {A,B,C}=L;fresh(C);B.p.subtractToRef(A.p,a).normalize();C.p.subtractToRef(B.p,b).normalize();end.copyFrom(C.q);c.copyFrom(b);L.fold.rotateByQuaternionToRef(A.q,d);
   if(square(c,a)&&square(d,a)){Vector3.CrossToRef(d,c,e);Quaternion.RotationAxisToRef(a,Math.atan2(Vector3.Dot(e,a),Vector3.Dot(d,c)),t);t.multiplyToRef(A.q,r);set(A,r.normalize());}
   A.q.multiplyToRef(L.rel,s);L.v.rotateByQuaternionToRef(s,c).normalize();Quaternion.FromUnitVectorsToRef(c,b,t);t.multiplyToRef(s,r);set(B,r.normalize());fresh(C);set(C,end);return api;},
  // Her collar bone as it lies in the bind pose on the chest she has now: where page/src/girdle.js begins. Before an arm is laid by hand: that shoulder is where it will be.
  collar(i){const c=collars[i],chest=J('Spine2');if(!c||!chest)return api;fresh(chest);chest.q.multiplyToRef(c.rel,s);set(c.j,s.normalize());return api;},
  // The hips' joint to a place of the model's space.
  hipsTo(x,y,z){const up=joints[hips.parent];a.copyFromFloats(x,y,z);if(up){fresh(up);a.subtractInPlace(up.p);Quaternion.InverseToRef(up.q,q);a.rotateByQuaternionToRef(q,a);a.scaleInPlace(1/hips.above);}hips.node.position.copyFrom(a);hips.node.markAsDirty();return api;},
  // The pose as it is now, to come back to by mix(): weight 1 is the pose set since, 0 the one kept.
  keep(){for(let i=0;i<plain.length;i++)kept[i].copyFrom(plain[i].node.rotationQuaternion);hipsAt.copyFrom(hips.node.position);return api;},
  mix(weight){if(weight>=1)return api;for(let i=0;i<plain.length;i++){const n=plain[i].node;Quaternion.SlerpToRef(kept[i],n.rotationQuaternion,Math.max(0,weight),n.rotationQuaternion);n.markAsDirty();}Vector3.LerpToRef(hipsAt,hips.node.position,Math.max(0,weight),hips.node.position);hips.node.markAsDirty();return api;},
 };
 return api;
}
export {UP};

// What of her touches the ground: the outermost corners of her drawn skin round each of a few joints, in 26 directions, seen from that joint. parts: name -> RegExp of the joints that hold them.
// low(name): the lowest of them now, in the model's space (rig read before). Read once from the meshes, a few hundred numbers are kept.
const WAYS=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)if(i||j||k){const l=Math.hypot(i,j,k);WAYS.push([i/l,j/l,k/l]);}
export const PARTS=Object.freeze({LeftBoot:/^Left(Foot|ToeBase)$/,RightBoot:/^Right(Foot|ToeBase)$/,LeftKnee:/^LeftLeg$/,RightKnee:/^RightLeg$/,LeftHand:/^LeftHand/,RightHand:/^RightHand/});
export function createHull(rig,meshes,parts=PARTS){
 const out={},names=Object.keys(parts);for(const n of names)out[n]=[];const v=new Vector3(),inverse=new Map();
 for(const mesh of meshes){const P=mesh.getVerticesData('position'),I=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights');if(!P||!I||!mesh.skeleton)continue;const bones=mesh.skeleton.bones.map(o=>rig.joint(o.name.replace(/^.*mixamorig:/,''))),most=new Map();
  // drawn corners only: what is worn under something has been taken out of the index
  const used=new Uint8Array(P.length/3);for(const i of mesh.getIndices())used[i]=1;
  for(let i=0;i<used.length;i++){if(!used[i])continue;let k0=0;for(let k=1;k<4;k++)if(W[i*4+k]>W[i*4+k0])k0=k;const joint=bones[I[i*4+k0]];if(!joint?.restP)continue;const part=names.find(n=>parts[n].test(joint.name));if(!part)continue;
   let q0=inverse.get(joint);if(!q0)inverse.set(joint,q0=Quaternion.Inverse(joint.restQ));v.copyFromFloats(P[i*3],P[i*3+1],P[i*3+2]).subtractInPlace(joint.restP).rotateByQuaternionToRef(q0,v);
   const key=part+' '+joint.name;let row=most.get(key);if(!row)most.set(key,row={part,joint,far:new Float64Array(WAYS.length).fill(-1e9),at:WAYS.map(()=>null)});
   for(let k=0;k<WAYS.length;k++){const o=WAYS[k],d=v.x*o[0]+v.y*o[1]+v.z*o[2];if(d>row.far[k]){row.far[k]=d;row.at[k]=[v.x,v.y,v.z];}}}
  for(const row of most.values()){const seen=new Set();for(const p of row.at){const key=p?.join();if(!p||seen.has(key))continue;seen.add(key);out[row.part].push({joint:row.joint,p:new Vector3(...p)});}}}
 const at=new Vector3();
 return {rows:out,low(name){let low=Infinity;const list=out[name];for(let i=0;i<list.length;i++){const o=list[i];o.p.rotateByQuaternionToRef(o.joint.q,at);const y=at.y+o.joint.p.y;if(y<low)low=y;}return low;}};
}
