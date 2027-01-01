// The warrior's motion on another body (0.4, chapter 2, user 2026-12-22: Joachim's swordsmanship is Rika's; Baltan
// taught them both). The warrior keeps doing everything she does (guards, cuts, rolls, falls); her skeleton's
// rotations are carried over to a companion's skeleton in model space, bone by bone, and both of his hands are then
// brought to where hers are, so a blade she holds sits in his grip.
//
// Pure pose maths over Babylon nodes: no scene, no observers, no allocation after createRetarget().
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createJointSettle} from '../joint-settle.js';
import {HILTS} from '../../longsword-review/sword-arms.js';
// Off with ?swordarms=old: hands and arms carried over as before 2026-12-25 (the hand a quarter turn off the hilt, fingers sideways).
const HUMAN_ARMS=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('swordarms')!=='old';}catch{return true;}})();

const short=name=>name.replace(/^.*mixamorig:/,'');
// The joint a bone points at: rest poses differ between rigs (one stands with its arms out, one with them down), so a
// limb's rest direction is turned onto the source's before its rotation is carried over.
const POINTS=Object.freeze({LeftShoulder:'LeftArm',LeftArm:'LeftForeArm',LeftForeArm:'LeftHand',RightShoulder:'RightArm',RightArm:'RightForeArm',RightForeArm:'RightHand',
 LeftUpLeg:'LeftLeg',LeftLeg:'LeftFoot',LeftFoot:'LeftToeBase',RightUpLeg:'RightLeg',RightLeg:'RightFoot',RightFoot:'RightToeBase',
 LeftHand:'LeftHandMiddle1',RightHand:'RightHandMiddle1'});
const finger=/^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/;
const aimOf=name=>{const m=finger.exec(name);return m?`${m[1]}Hand${m[2]}${Number(m[3])+1}`:POINTS[name]??null;};

// Joints of a loaded model with their bind pose, parents first. `scale` is the uniform scale above each joint.
export function readRig(asset){
 const skeleton=asset.skeletons?.find(row=>row.bones.some(bone=>/Hips$/.test(bone.name)));
 if(!skeleton)throw new Error('party rig: no skeleton');
 const rest=new Map(),S=new Vector3();
 for(const bone of skeleton.bones){
  const node=bone.getTransformNode?.()??bone._linkedTransformNode;if(!node)continue;
  const q=new Quaternion(),p=new Vector3();
  Matrix.Invert(bone.getAbsoluteInverseBindMatrix()).decompose(S,q,p);q.normalize();
  rest.set(node,{q,p,name:short(bone.name)});
 }
 const joints=[],index=new Map(),byName=new Map();
 const visit=node=>{
  if(index.has(node))return index.get(node);
  const up=node.parent&&node.parent.name!=='__root__'&&node.parent.rotationQuaternion!==undefined?visit(node.parent):-1;
  if(!node.rotationQuaternion)node.rotationQuaternion=node.rotation?.toQuaternion?.()??Quaternion.Identity();
  const row=rest.get(node),i=joints.length,parent=up<0?null:joints[up];
  const joint={node,name:row?.name??short(node.name),parent:up,scale:(parent?.scale??1)*(node.scaling?.x??1),above:parent?.scale??1,
   restQ:row?.q??null,restP:row?.p??null,offset:node.position.clone(),q:new Quaternion(),p:new Vector3(),out:new Quaternion(),outP:new Vector3(),pair:-1,carry:null};
  joints.push(joint);index.set(node,i);if(!byName.has(joint.name))byName.set(joint.name,i);return i;
 };
 for(const node of rest.keys())visit(node);
 // Bind matrices live in the skin's own space: some rigs are drawn in centimetres under a scaled armature. One limb
 // measured both ways gives the size of that space beside the joints' (model space, metres).
 for(const name of ['LeftLeg','RightLeg','LeftForeArm','Spine1']){
  const joint=joints[byName.get(name)],up=joint&&joint.parent>=0?joints[joint.parent]:null;if(!joint?.restP||!up?.restP)continue;
  const drawn=joint.offset.length()*joint.above,bound=Vector3.Distance(joint.restP,up.restP);if(!(drawn>1e-5&&bound>1e-7))continue;
  const unit=drawn/bound;if(Math.abs(unit-1)>.01)for(const row of joints)row.restP?.scaleInPlace(unit);
  break;
 }
 return {skeleton,joints,byName,joint:name=>joints[byName.get(name)]??null};
}

const V=new Vector3(),Q=new Quaternion();
const GRIP=Object.freeze([[.85,0,.32],[.88,.12,.30]]);
// Model-space rotation and position of every joint from the nodes' current local pose (inlined scalar math, zero allocations).
// Tracks per-joint local pose snapshots so repeated readPose() calls within a frame (e.g. kit.read() 25x/frame during run)
// only recompute modified joints and their descendants — bit-identical to full traversal.
export function readPose(rig){
 const joints=rig.joints,n=joints.length;
 let snap=rig._poseSnap,dirty=rig._poseDirty;
 const full=!snap||snap.length!==n*14;
 if(full){snap=rig._poseSnap=new Float64Array(n*14);dirty=rig._poseDirty=new Uint8Array(n);}
 for(let i=0,o=0;i<n;i++,o+=14){
  const joint=joints[i],pi=joint.parent,local=joint.node.rotationQuaternion,np=joint.node.position,jq=joint.q,jp=joint.p;
  const lx=local.x,ly=local.y,lz=local.z,lw=local.w,nx=np.x,ny=np.y,nz=np.z;
  const changed=full||(pi>=0&&dirty[pi]===1)||snap[o]!==lx||snap[o+1]!==ly||snap[o+2]!==lz||snap[o+3]!==lw||snap[o+4]!==nx||snap[o+5]!==ny||snap[o+6]!==nz||snap[o+7]!==jq.x||snap[o+8]!==jq.y||snap[o+9]!==jq.z||snap[o+10]!==jq.w||snap[o+11]!==jp.x||snap[o+12]!==jp.y||snap[o+13]!==jp.z;
  if(!changed){dirty[i]=0;continue;}
  dirty[i]=1;snap[o]=lx;snap[o+1]=ly;snap[o+2]=lz;snap[o+3]=lw;snap[o+4]=nx;snap[o+5]=ny;snap[o+6]=nz;
  if(pi<0){jq.x=lx;jq.y=ly;jq.z=lz;jq.w=lw;jp.x=nx;jp.y=ny;jp.z=nz;snap[o+7]=lx;snap[o+8]=ly;snap[o+9]=lz;snap[o+10]=lw;snap[o+11]=nx;snap[o+12]=ny;snap[o+13]=nz;continue;}
  const parent=joints[pi],pq=parent.q,pp=parent.p;
  const px=pq.x,py=pq.y,pz=pq.z,pw=pq.w;
  const qx=px*lw+pw*lx+py*lz-pz*ly,qy=py*lw+pw*ly+pz*lx-px*lz,qz=pz*lw+pw*lz+px*ly-py*lx,qw=pw*lw-px*lx-py*ly-pz*lz;
  jq.x=qx;jq.y=qy;jq.z=qz;jq.w=qw;
  const ab=joint.above,vx=nx*ab,vy=ny*ab,vz=nz*ab;
  const tx=2*(py*vz-pz*vy),ty=2*(pz*vx-px*vz),tz=2*(px*vy-py*vx);
  const rx=pp.x+vx+pw*tx+(py*tz-pz*ty),ry=pp.y+vy+pw*ty+(pz*tx-px*tz),rz=pp.z+vz+pw*tz+(px*ty-py*tx);
  jp.x=rx;jp.y=ry;jp.z=rz;
  snap[o+7]=qx;snap[o+8]=qy;snap[o+9]=qz;snap[o+10]=qw;snap[o+11]=rx;snap[o+12]=ry;snap[o+13]=rz;
 }
}
// Rotations-only traversal over a pre-sorted topological subset of joint indices (exact .q without touching unused bones).
export function readPoseRotations(rig,indices){
 rig._poseSnap=null;
 const joints=rig.joints;
 for(let k=0,n=indices.length;k<n;k++){
  const joint=joints[indices[k]],pi=joint.parent,local=joint.node.rotationQuaternion,jq=joint.q;
  if(pi<0){jq.x=local.x;jq.y=local.y;jq.z=local.z;jq.w=local.w;continue;}
  const pq=joints[pi].q,px=pq.x,py=pq.y,pz=pq.z,pw=pq.w,lx=local.x,ly=local.y,lz=local.z,lw=local.w;
  jq.x=px*lw+pw*lx+py*lz-pz*ly;
  jq.y=py*lw+pw*ly+pz*lx-px*lz;
  jq.z=pz*lw+pw*lz+px*ly-py*lx;
  jq.w=pw*lw-px*lx-py*ly-pz*lz;
 }
}
// Full (.q + .p) traversal over a pre-sorted topological subset of joint indices.
export function readPoseSubset(rig,indices){
 rig._poseSnap=null;
 const joints=rig.joints;
 for(let k=0,n=indices.length;k<n;k++){
  const joint=joints[indices[k]],pi=joint.parent,local=joint.node.rotationQuaternion,jq=joint.q,jp=joint.p,np=joint.node.position;
  if(pi<0){jq.x=local.x;jq.y=local.y;jq.z=local.z;jq.w=local.w;jp.x=np.x;jp.y=np.y;jp.z=np.z;continue;}
  const parent=joints[pi],pq=parent.q,pp=parent.p;
  const px=pq.x,py=pq.y,pz=pq.z,pw=pq.w,lx=local.x,ly=local.y,lz=local.z,lw=local.w;
  jq.x=px*lw+pw*lx+py*lz-pz*ly;
  jq.y=py*lw+pw*ly+pz*lx-px*lz;
  jq.z=pz*lw+pw*lz+px*ly-py*lx;
  jq.w=pw*lw-px*lx-py*ly-pz*lz;
  const ab=joint.above,vx=np.x*ab,vy=np.y*ab,vz=np.z*ab;
  const tx=2*(py*vz-pz*vy),ty=2*(pz*vx-px*vz),tz=2*(px*vy-py*vx);
  jp.x=pp.x+vx+pw*tx+(py*tz-pz*ty);
  jp.y=pp.y+vy+pw*ty+(pz*tx-px*tz);
  jp.z=pp.z+vz+pw*tz+(px*ty-py*tx);
 }
}

const clampUnit=value=>Math.max(-1,Math.min(1,value));
// source, target: readRig() results. fit: size of the target's model beside the source's (world scale ratio).
// hinge: which way the target's elbows fold in its bind pose (joint-settle.js HINGES). human: hands with their palms where hers are, elbows as hinges.
// grip: where a hilt lies in the target's hands, [right, left], each [along the fingers, to the thumb, out of the palm] in lengths of its palm: a hand
// whose fingers do not bend (Joachim's) is held so that the hilt is in the hollow it leaves.
export function createRetarget(source,target,{fit:startFit=1,hinge=null,human=HUMAN_ARMS,grip=GRIP}={}){
 let fit=startFit;
 // How a hand's rest pose lies to hers: fingers on fingers and thumb on thumb, not only the one (one rests with its arms out, one with them down).
 const palms=human?['Left','Right'].map(side=>{
  const way=(rig,a,b)=>{const p=rig.joint(side+a)?.restP,q=rig.joint(side+b)?.restP;return p&&q?q.subtract(p).normalize():null;},basis=(f,t)=>{const l=t.subtract(f.scale(Vector3.Dot(f,t))).normalize(),q=new Quaternion();Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(f,l,Vector3.Cross(f,l),new Matrix()),q);return q;};
  const thumb=!target.joint(side+'HandIndex1')||!target.joint(side+'HandPinky1'),across=thumb?['HandMiddle1','HandThumb1']:['HandPinky1','HandIndex1'];// (some hands have no forefinger)
  const f=way(source,'Hand','HandMiddle1'),t=way(source,...across),f2=way(target,'Hand','HandMiddle1'),t2=way(target,...across);return f&&t&&f2&&t2?basis(f,t).multiply(basis(f2,t2).conjugateInPlace()).normalize():null;
 }):[null,null];
 for(const joint of target.joints){
  const i=source.byName.get(joint.name),from=source.joints[i];
  if(i===undefined||!joint.restQ||!from.restQ)continue;
  const aim=aimOf(joint.name),a=aim&&source.joint(aim),b=aim&&target.joint(aim),turn=new Quaternion();
  if(a?.restP&&b?.restP){
   const want=a.restP.subtract(from.restP).normalize(),have=b.restP.subtract(joint.restP).normalize();
   const palm=/^(Left|Right)Hand/.test(joint.name)?palms[joint.name[0]==='L'?0:1]:null;
   if(want.lengthSquared()>.5&&have.lengthSquared()>.5){if(palm){have.rotateByQuaternionToRef(palm,have);Quaternion.FromUnitVectorsToRef(have.normalize(),want,turn);turn.multiplyInPlace(palm);}else Quaternion.FromUnitVectorsToRef(have,want,turn);}
  }
  // T = S * (Srest^-1 * turn * Trest)
  joint.pair=i;joint.carry=from.restQ.clone().conjugateInPlace().multiply(turn).multiply(joint.restQ).normalize();
 }
 const hips=target.joint('Hips'),fromHips=source.joint('Hips'),grow=(hips.restP.y||1)/((fromHips.restP.y||1));
 const arms=['Right','Left'].map(side=>({shoulder:target.joint(side+'Arm'),elbow:target.joint(side+'ForeArm'),hand:target.joint(side+'Hand'),from:source.joint(side+'Hand')}));
 const legs=['Right','Left'].map(side=>({shoulder:target.joint(side+'UpLeg'),elbow:target.joint(side+'Leg'),hand:target.joint(side+'Foot'),from:source.joint(side+'Foot')}));
 const settle=human?createJointSettle(target.joints,{hinge}):null;
 const inverse=new Quaternion(),delta=new Quaternion(),want=new Vector3(),upper=new Vector3(),lower=new Vector3(),reach=new Vector3(),pole=new Vector3(),aimU=new Vector3(),aimL=new Vector3(),n=new Vector3();
 // Model-space chain of one joint from its parent's (positions follow the target's own proportions).
 const place=joint=>{
  const parent=joint.parent<0?null:target.joints[joint.parent];
  if(!parent){joint.p.copyFrom(joint.node.position);return;}
  joint.offset.scaleToRef(joint.above,V).rotateByQuaternionToRef(parent.q,joint.p);joint.p.addInPlace(parent.p);
 };
 // Which way this body faces and which side its left is, in its own space (rigs differ).
 const toe=target.joint('LeftToeBase'),foot=target.joint('LeftFoot'),ahead=Math.sign((toe?.restP?.z??1)-(foot?.restP?.z??0))||1,leftward=Math.sign((arms[1].shoulder?.restP?.x??1)-(arms[0].shoulder?.restP?.x??-1))||1,chest=target.joint('Spine2');
 // Everything the waist carries turns with a lean.
 const spine=target.joint('Spine'),carried=new Set();for(const joint of target.joints){for(let up=joint;up;up=up.parent<0?null:target.joints[up.parent])if(up===spine){carried.add(joint);break;}}
 const tilt=new Quaternion(),SIDE=new Vector3(1,0,0);
 // A hand made of one palm, one row of fingers and a thumb (hand_f1/f2/th, 2026-12-23): no other rig has those joints, so nothing carries them over.
 // Rest pose: which way its fingers and its thumb point, and about which axis the fingers close into the palm.
 const grips=['Right','Left'].map(side=>{
  const l=side[0],hand=target.joint(side+'Hand'),one=target.joint('hand_f1'+l),two=target.joint('hand_f2'+l),thumb=target.joint('hand_th'+l);if(!hand?.restP||!one?.restP||!two?.restP||!thumb?.restP)return null;
  const f=two.restP.subtract(hand.restP).normalize(),t=thumb.restP.subtract(hand.restP);t.subtractInPlace(f.scale(Vector3.Dot(f,t))).normalize();
  const palm=Vector3.Cross(f,t).scaleInPlace(side==='Left'?1:-1);return {hand,one,two,f,t,palm,close:Vector3.Cross(f,palm).normalize(),turn:new Quaternion()};
 });
 const fingers=new Vector3(),thumbs=new Vector3(),third=new Vector3(),basis=new Matrix(),had=new Quaternion(),bend=new Quaternion();
 const frame=(f,t,q)=>{Vector3.CrossToRef(f,t,third);Matrix.FromXYZAxesToRef(f,t,third,basis);Quaternion.FromRotationMatrixToRef(basis,q);};
 // wrap: the palm lies against what is between the two hands, its fingers pointing ahead and turned in by this angle; drop: and down.
 function lay(i,hold){
  const g=grips[i];if(!g)return;const out=leftward*(i===1?1:-1),w=hold.wrap,d=hold.drop??0;
  fingers.copyFromFloats(-out*Math.sin(w),-Math.sin(d),ahead*Math.cos(w)).normalize();thumbs.copyFromFloats(0,1,0);thumbs.subtractInPlace(fingers.scaleToRef(fingers.y,V)).normalize();
  frame(g.f,g.t,had);frame(fingers,thumbs,g.turn);had.conjugateInPlace();g.turn.multiplyToRef(had,Q);g.turn.copyFrom(Q);g.turn.multiplyToRef(g.hand.restQ,g.hand.q);
 }
 function close(i,curl){
  const g=grips[i];if(!g)return;had.copyFrom(g.hand.restQ).conjugateInPlace();g.hand.q.multiplyToRef(had,g.turn);
  Quaternion.RotationAxisToRef(g.close,curl,bend);bend.multiplyToRef(g.one.restQ,Q);g.turn.multiplyToRef(Q,g.one.q);
  Quaternion.RotationAxisToRef(g.close,curl*1.9,bend);bend.multiplyToRef(g.two.restQ,Q);g.turn.multiplyToRef(Q,g.two.q);
 }
 const own=new Set(grips.flatMap(g=>g?[g.one,g.two]:[])),AHEAD=new Vector3(0,0,1),thighs=[target.joint('RightUpLeg'),target.joint('LeftUpLeg')],feet=new Set(['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].map(name=>target.joint(name)));
 // A seat astride (user 2026-12-23): how each leg points, told once for both. The knee bends in the plane of the two, so the knee cap looks up and ahead.
 const astride=['Right','Left'].map((side,i)=>{
  const a=target.joint(side+'UpLeg'),b=target.joint(side+'Leg'),c=target.joint(side+'Foot'),d=target.joint(side+'ToeBase');if(!a?.restP||!b?.restP||!c?.restP)return null;
  const t=b.restP.subtract(a.restP).normalize(),s=c.restP.subtract(b.restP).normalize(),square=v=>{const h=new Vector3(ahead,0,0);return h.subtractInPlace(v.scale(Vector3.Dot(h,v))).normalize();};
  return {thigh:a,shin:b,foot:c,toe:d,out:leftward*(i===1?1:-1),t,s,ht:square(t),hs:square(s)};
 }),sitting=new Map(astride.flatMap(l=>l?[[l.thigh,l],[l.shin,l]]:[]));
 // {out, down}: the thigh, turned out from straight ahead and down from level; {shinOut, shinBack}: the shin from straight down; toe: the foot turned out.
 function sat(joint,l,sit){
  const d=Math.cos(sit.down),o=Math.cos(sit.shinOut);
  aimU.copyFromFloats(l.out*Math.sin(sit.out)*d,-Math.sin(sit.down),ahead*Math.cos(sit.out)*d);aimL.copyFromFloats(l.out*Math.sin(sit.shinOut),-o*Math.cos(sit.shinBack),-ahead*o*Math.sin(sit.shinBack));
  Vector3.CrossToRef(aimU,aimL,pole);pole.normalize();const thigh=joint===l.thigh;
  frame(thigh?l.t:l.s,thigh?l.ht:l.hs,had);frame(thigh?aimU:aimL,pole,bend);had.conjugateInPlace();bend.multiplyToRef(had,Q);Q.multiplyToRef(joint.restQ,bend);joint.q.copyFrom(bend).normalize();
 }
 // hold: {out, up, fwd} from the chest: both hands go there (a second rider's arms round the first).
 // seated: hers are measured from the hips, which are in the same place in the saddle; rise: an ankle higher than hers.
 function solve(arm,hold,seated=false,rise=0){
  const {shoulder,elbow,hand}=arm;if(!shoulder||!elbow||!hand||!arm.from)return;
  if(hold&&chest)want.copyFromFloats(chest.p.x+hold.out*leftward*(arm===arms[1]?1:-1),chest.p.y+hold.up,chest.p.z+hold.fwd*ahead);
  else if(seated){arm.from.p.subtractToRef(fromHips.p,want);want.scaleInPlace(1/fit).addInPlace(hips.p);want.y+=rise;}
  else want.copyFrom(arm.from.p).scaleInPlace(1/fit);
  bring(arm);
 }
 // want: where this hand's wrist goes; the two bones after it.
 function bring({shoulder,elbow,hand}){
  elbow.p.subtractToRef(shoulder.p,upper);hand.p.subtractToRef(elbow.p,lower);want.subtractToRef(shoulder.p,reach);
  const a=upper.length(),b=lower.length(),d=Math.min(reach.length(),(a+b)*.999);if(!(a>1e-5&&b>1e-5&&d>1e-5))return;
  reach.normalize();
  // The elbow keeps the side it bends to.
  const along=Vector3.Dot(upper,reach);upper.subtractToRef(reach.scaleToRef(along,V),pole);
  if(pole.lengthSquared()<1e-8)pole.set(0,-1,0).subtractInPlace(reach.scaleToRef(-reach.y,V));
  pole.normalize();
  const cos=clampUnit((a*a+d*d-b*b)/(2*a*d)),sin=Math.sqrt(1-cos*cos);
  reach.scaleToRef(cos,aimU);aimU.addInPlace(pole.scaleToRef(sin,V));
  upper.normalize();aimU.normalize();
  Quaternion.FromUnitVectorsToRef(upper,aimU,delta);delta.multiplyToRef(shoulder.q,Q);shoulder.q.copyFrom(Q).normalize();
  aimU.scaleToRef(a,V);shoulder.p.addToRef(V,elbow.p);
  shoulder.p.addToRef(reach.scaleToRef(d,V),n);n.subtractToRef(elbow.p,aimL);aimL.normalize();lower.normalize();
  Quaternion.FromUnitVectorsToRef(lower,aimL,delta);delta.multiplyToRef(elbow.q,Q);elbow.q.copyFrom(Q).normalize();
  hand.p.copyFrom(n);
 }
 // A hand on a hilt: the hilt lies in his palm as it lies in hers, and his hand goes round it by as much as his forearm comes to it another way than hers
 // (he is built otherwise), so that his wrist bends no more than hers.
 const holds=['Right','Left'].map((side,i)=>{
  const hand=target.joint(side+'Hand'),middle=target.joint(side+'HandMiddle1'),lead=target.joint(side+'HandIndex1')??target.joint(side+'HandThumb1'),last=target.joint(side+'HandPinky1');if(!hand?.restP||!middle?.restP||!lead?.restP||!last?.restP)return null;
  const f=middle.restP.subtract(hand.restP),size=f.length(),t=lead.restP.subtract(last.restP);f.normalize();t.subtractInPlace(f.scale(Vector3.Dot(f,t))).normalize();const n=Vector3.Cross(f,t).scaleInPlace(i?1:-1),back=hand.restQ.clone().conjugateInPlace();
  for(const v of [f,t,n])v.rotateByQuaternionToRef(back,v);return {size,f,t,n,out:leftward*(i?1:-1),fore:source.joint(side+'ForeArm'),collar:target.joint(side+'Shoulder'),along:new Vector3(),at:new Vector3(),seat:new Vector3(),was:new Vector3(),now:new Vector3(),turned:0,swung:0,swing:0,side:new Vector3(),drift:new Vector3(),lies:new Quaternion(),rolls:new Quaternion(),beside:false};
 });
 // His arms are shorter beside his chest than hers: a hilt out of his reach (by up to 8 cm in a third of all frames) brings the collar bone after it, by 20 degrees at most.
 function stretch(collar,{shoulder,elbow,hand}){
  if(!collar)return;const arm=(Vector3.Distance(shoulder.p,elbow.p)+Vector3.Distance(elbow.p,hand.p))*.985;want.subtractToRef(shoulder.p,reach);const over=reach.length()-arm;if(!(over>0))return;
  shoulder.p.subtractToRef(collar.p,upper);const size=upper.length()||1,step=Math.min(over*1.25,size*.36);reach.normalize().scaleInPlace(step);upper.addToRef(reach,lower);upper.normalize();lower.normalize();
  Quaternion.FromUnitVectorsToRef(upper,lower,delta);delta.multiplyToRef(collar.q,Q);collar.q.copyFrom(Q).normalize();lower.scaleInPlace(size).addInPlace(collar.p);
  // Elbow and hand go along with the shoulder; bring() then lays them.
  lower.subtractToRef(shoulder.p,V);shoulder.p.addInPlace(V);elbow.p.addInPlace(V);hand.p.addInPlace(V);
 }
 // His wrist bent by more than 45 degrees all the same: another elbow (about the line from shoulder to wrist; it goes there over some frames), then the
 // hand farther round the grip, then the grip more aslant in his palm (22 degrees at most).
 const RAD=Math.PI/180,EASY=42*RAD,MORE=7*RAD,TILTED=22*RAD,SWING=12*RAD,SPRING=18,STAY=1.1;let since=1/60;
 function ease(h,{shoulder,elbow,hand},q,first){
  hand.p.subtractToRef(elbow.p,h.now);h.now.normalize();h.f.rotateByQuaternionToRef(q,upper);let ff=Vector3.Dot(upper,h.now),best=0;
  if(first){
  hand.p.subtractToRef(shoulder.p,reach);const far=reach.length()||1;reach.scaleInPlace(1/far);elbow.p.subtractToRef(shoulder.p,aimU);aimU.subtractInPlace(reach.scaleToRef(Vector3.Dot(aimU,reach),V));Vector3.CrossToRef(reach,aimU,aimL);
  if(ff<Math.cos(EASY)){
   const lies=Vector3.Dot(upper,h.along),flat=Math.sqrt(Math.max(0,1-lies*lies));let least=1e9,at=0,was=0,before=0,next=NaN;
   for(let i=-10;i<=10;i++){const by=i*SWING,c=1-Math.cos(by),s=Math.sin(by);// (the forearm, its elbow swung by so much; a low elbow rather than a high one, and none before the throat)
    lower.copyFromFloats(aimU.x*c-aimL.x*s,aimU.y*c-aimL.y*s,aimU.z*c-aimL.z*s);const drop=lower.y;hand.p.subtractToRef(elbow.p,V);V.addInPlace(lower).normalize();const on=Vector3.Dot(V,h.along),off=Math.acos(clampUnit(on*lies+Math.sqrt(Math.max(0,1-on*on))*flat)),over=Math.max(0,off-.35),cost=over*over*4+by*by*.8+(by-h.swung)*(by-h.swung)*STAY-drop*1.5+Math.max(0,.10-(elbow.p.x-lower.x-chest.p.x)*h.out)*8*Math.max(0,Math.min(1,(elbow.p.y-lower.y-chest.p.y)*10));if(cost<least){least=cost;best=by;at=i;before=was;next=NaN;}else if(i===at+1)next=cost;was=cost;}
   // (between the twelfths: the bottom of the bowl the three lowest make, or the elbow he holds still goes to and fro by a step as he breathes)
   if(at>-10&&next===next){const bow=before+next-2*least;if(bow>1e-9)best+=SWING*Math.max(-.5,Math.min(.5,.5*(before-next)/bow));}
   // No more of it than the wrist is over: at the limit itself nothing sets in at once.
   const over=Math.min(1,(Math.acos(clampUnit(ff))-EASY)/(14*RAD));best*=over*over*(3-2*over);
  }
  // It goes there as an arm does, as fast at any frame rate, and does not turn back for every frame's own answer (user 2026-12-26: his arms shook as he fenced).
  const e=Math.exp(-SPRING*since),x=h.swung-best,m=(h.swing+SPRING*x)*since;h.swing=(h.swing-SPRING*m)*e;h.swung=best+(x+m)*e;
  if(Math.abs(h.swung)>1e-3){
   Quaternion.RotationAxisToRef(reach,h.swung,delta);for(let k=0;k<2;k++){const joint=k?elbow:shoulder;delta.multiplyToRef(joint.q,Q);joint.q.copyFrom(Q).normalize();}
   aimU.scaleToRef(Math.cos(h.swung)-1,V);V.addInPlace(aimL.scaleInPlace(Math.sin(h.swung)));elbow.p.addInPlace(V);hand.p.subtractToRef(elbow.p,h.now);h.now.normalize();ff=Vector3.Dot(upper,h.now);
  }
  }
  const bend=Math.acos(clampUnit(ff));if(bend<EASY)return false;
  const aim=EASY+MORE*(1-Math.exp((EASY-bend)/MORE)),round=Vector3.Dot(upper,h.along);upper.subtractToRef(h.along.scaleToRef(round,V),lower);Vector3.CrossToRef(h.along,lower,n);
  const a=Vector3.Dot(h.now,lower),b=Vector3.Dot(h.now,n),r=Math.hypot(a,b);
  if(r>.25){const to=Math.atan2(b,a),c=(Math.cos(aim)-(ff-a))/r,short=c>=1?0:Math.acos(Math.max(-1,c)),step=(to>0?Math.max(0,to-short):Math.min(0,to+short))*Math.min(1,(r-.25)*3);Quaternion.RotationAxisToRef(h.along,step,delta);delta.multiplyToRef(q,Q);q.copyFrom(Q).normalize();}
  h.f.rotateByQuaternionToRef(q,upper);ff=Math.acos(clampUnit(Vector3.Dot(upper,h.now)));if(ff>aim+1e-4){// (from nothing on: with a step of half a degree the hand trembled where he stood at that limit, in Alber)
   h.n.rotateByQuaternionToRef(q,n);h.now.subtractToRef(n.scaleToRef(Vector3.Dot(h.now,n),V),lower);if(lower.lengthSquared()>.04){lower.normalize();Vector3.CrossToRef(upper,lower,V);const off=Math.atan2(Vector3.Dot(V,n),Vector3.Dot(upper,lower)),most=Math.min(TILTED,(ff-aim)*1.2);
    Quaternion.RotationAxisToRef(n,Math.max(-most,Math.min(most,off)),delta);delta.multiplyToRef(q,Q);q.copyFrom(Q).normalize();}
  }
  return true;
 }
 const XYZ=['x','y','z'],XYZW=['x','y','z','w'],gripped=[false,false];
 function grasp(i,held){
  const h=holds[i],arm=arms[i],right=arms[0].from;if(!h||!arm.hand||!arm.from||!h.fore)return false;
  held.along.rotateByQuaternionToRef(right.q,h.along);held.at[i].scaleToRef(right.scale,h.at);h.at.rotateByQuaternionToRef(right.q,h.at);h.at.addInPlace(right.p).scaleInPlace(1/fit);
  arm.from.p.subtractToRef(h.fore.p,h.was);h.was.subtractInPlace(h.along.scaleToRef(Vector3.Dot(h.was,h.along),V));const g=grip[i],q=arm.hand.q;h.turned=0;
  for(let pass=0;pass<6;pass++){
   if(pass>2){if(held.fixed||!ease(h,arm,q,pass===3))break;}
   else if(pass){
    arm.hand.p.subtractToRef(arm.elbow.p,h.now);const long=h.now.length()||1;h.now.subtractInPlace(h.along.scaleToRef(Vector3.Dot(h.now,h.along),V));const sure=Math.min(1,Math.max(0,(h.now.length()/long-.12)*4))*Math.min(1,Math.max(0,(h.was.length()/(long*fit)-.12)*4));if(!(sure>0))break;
    Vector3.CrossToRef(h.was,h.now,n);const turn=Math.atan2(Vector3.Dot(n,h.along),Vector3.Dot(h.was,h.now))*sure;Quaternion.RotationAxisToRef(h.along,turn-h.turned,delta);h.turned=turn;delta.multiplyToRef(q,Q);q.copyFrom(Q).normalize();
   }
   seat(h,arm,q,g,pass===0);
  }
  if(!held.fixed){turning(h,arm,q);seat(h,arm,q,g,false);steady(h,arm);}
  return true;
 }
 // Where the wrist is with the hand on the hilt like this, and the arm after it.
 function seat(h,arm,q,g,first){
   // Aslant, the hilt still crosses the middle of the palm.
   h.f.rotateByQuaternionToRef(q,upper);h.t.rotateByQuaternionToRef(q,lower);const slant=Math.max(-1,Math.min(1,Vector3.Dot(h.along,upper)/Math.max(.4,Vector3.Dot(h.along,lower))));
   upper.scaleToRef((g[0]+g[1]*slant)*h.size,h.seat);h.seat.addInPlace(lower.scaleToRef(g[1]*h.size,V));h.n.rotateByQuaternionToRef(q,V);h.seat.addInPlace(V.scaleInPlace(g[2]*h.size));
   h.at.subtractToRef(h.seat,want);if(first)stretch(h.collar,arm);bring(arm);
 }
 // How his hand lies on the grip beside hers: gone to as well, not found anew each frame.
 const HAND=26;
 function turning(h,arm,q){
  arm.from.q.conjugateToRef(back);back.multiplyToRef(q,had);const at=h.lies,v=h.rolls;
  if(!h.beside){at.copyFrom(had);v.set(0,0,0,0);return;}
  if(Quaternion.Dot(at,had)<0)had.scaleInPlace(-1);const e=Math.exp(-HAND*since);for(const k of XYZW){const x=at[k]-had[k],m=(v[k]+HAND*x)*since;v[k]=(v[k]-HAND*m)*e;at[k]=had[k]+(x+m)*e;}
  back.copyFrom(at).normalize();arm.from.q.multiplyToRef(back,q);q.normalize();
 }
 // Which way his elbow stands off the line from shoulder to wrist, in his chest's own frame: every frame finds it anew out of a few rounds, and what it
 // finds is gone to as an arm goes (ELBOW: 1/s), whatever the frame rate. Shoulder, wrist and the hand on the hilt stay where they are.
 const ELBOW=26,back=new Quaternion();
 function steady(h,{shoulder,elbow,hand}){
  const c=chest?.q;if(!c)return;hand.p.subtractToRef(shoulder.p,reach);const d=reach.length();if(!(d>1e-5))return;reach.scaleInPlace(1/d);elbow.p.subtractToRef(shoulder.p,upper);const along=Vector3.Dot(upper,reach);upper.subtractToRef(reach.scaleToRef(along,V),pole);const off=pole.length();if(!(off>1e-5))return;
  pole.scaleInPlace(1/off);back.copyFrom(c).conjugateInPlace();pole.rotateByQuaternionToRef(back,n);
  if(!h.beside){h.side.copyFrom(n);h.drift.setAll(0);h.beside=true;return;}
  const e=Math.exp(-ELBOW*since);for(const k of XYZ){const x=h.side[k]-n[k],m=(h.drift[k]+ELBOW*x)*since;h.drift[k]=(h.drift[k]-ELBOW*m)*e;h.side[k]=n[k]+(x+m)*e;}
  h.side.rotateByQuaternionToRef(c,aimU);aimU.subtractInPlace(reach.scaleToRef(Vector3.Dot(aimU,reach),V));const size=aimU.length();if(size<.15)return;// (from one side to the other: straight over)
  aimU.scaleInPlace(off/size).addInPlace(reach.scaleInPlace(along));hand.p.subtractToRef(elbow.p,lower);aimU.addToRef(shoulder.p,elbow.p);hand.p.subtractToRef(elbow.p,aimL);
  upper.normalize();aimU.normalize();Quaternion.FromUnitVectorsToRef(upper,aimU,delta);delta.multiplyToRef(shoulder.q,Q);shoulder.q.copyFrom(Q).normalize();
  lower.normalize();aimL.normalize();Quaternion.FromUnitVectorsToRef(lower,aimL,delta);delta.multiplyToRef(elbow.q,Q);elbow.q.copyFrom(Q).normalize();
 }
 return {
  source,target,get fit(){return fit;},set fit(value){if(value>0)fit=value;},
  // The source's pose (readPose) written over the target's nodes; weight 0..1 over whatever they hold now.
  // hands: 0..1, how firmly both hands are brought to hers. open: both thighs turned outward by this angle (a broad back between them).
  // limp: feet that stand on nothing hang from the ankle, toes down by this angle (user 2026-12-23: no stirrup behind the saddle, so no bent ankle).
  // sit: the legs as they lie on the horse (see sat), whatever hers do.
 // irons: seated where she sits, both feet and hands are brought to hers (stirrups and reins), whatever the length of a leg.
  apply(weight=1,{hands=true,hold=null,lean=0,open=0,limp=0,irons=false,sit=null,dt=1/60}={}){
   if(!(weight>0))return;since=Math.max(0,Math.min(.1,dt));if(lean)Quaternion.RotationAxisToRef(SIDE,lean*ahead,tilt);
   for(const joint of target.joints){
    const parent=joint.parent<0?null:target.joints[joint.parent];
    if(joint.pair>=0)source.joints[joint.pair].q.multiplyToRef(joint.carry,joint.q);
    else if(parent)parent.q.multiplyToRef(joint.node.rotationQuaternion,joint.q);
    else joint.q.copyFrom(joint.node.rotationQuaternion);
    if(lean&&joint.pair>=0&&carried.has(joint)){tilt.multiplyToRef(joint.q,Q);joint.q.copyFrom(Q);}
    if(open&&(joint===thighs[0]||joint===thighs[1])){Quaternion.RotationAxisToRef(AHEAD,open*leftward*(joint===thighs[1]?1:-1),bend);bend.multiplyToRef(joint.q,Q);joint.q.copyFrom(Q);}
    if(sit){const l=sitting.get(joint);if(l)sat(joint,l,sit);else if(sit.toe&&feet.has(joint)){Quaternion.RotationAxisToRef(Vector3.UpReadOnly,sit.toe*ahead*leftward*(joint===astride[1]?.foot||joint===astride[1]?.toe?1:-1),bend);bend.multiplyToRef(joint.q,Q);joint.q.copyFrom(Q);}}
    if(limp&&feet.has(joint)){Quaternion.RotationAxisToRef(SIDE,limp*ahead,bend);bend.multiplyToRef(joint.q,Q);joint.q.copyFrom(Q);}
    if(joint===hips){
     fromHips.p.subtractToRef(fromHips.restP,want);want.scaleInPlace(grow);joint.p.copyFrom(joint.restP).addInPlace(want);
    }else place(joint);
   }
   const held=settle&&hands&&!hold&&!irons?HILTS.get(arms[0].from?.node):null;
   if(hands||hold)for(let i=0;i<2;i++)if(gripped[i]=!!(held&&(i?held.left:held.right)&&grasp(i,held)));else{if(holds[i])holds[i].beside=false;solve(arms[i],hold,irons);}
   if(irons&&!sit)for(const leg of legs)if(leg.hand?.restP&&leg.from?.restP)solve(leg,null,true,leg.hand.restP.y-leg.from.restP.y/fit);
   for(let i=0;i<2;i++){if(hold?.wrap!==undefined)lay(i,hold);close(i,hold?.curl??.32);}
   // Elbows are hinges, and a hand's turn is the forearm's and the wrist's together.
   if(settle)for(const {i:k} of settle.arms){const {shoulder,elbow,hand}=arms[1-k];elbow.p.subtractToRef(shoulder.p,upper);hand.p.subtractToRef(elbow.p,lower);if(upper.lengthSquared()>1e-10&&lower.lengthSquared()>1e-10)settle.lay(k,upper,lower,hand.q,shoulder.q,elbow.q,gripped[1-k]&&!held?.fixed?since:-1);}
   for(const joint of target.joints){
    const parent=joint.parent<0?null:target.joints[joint.parent],node=joint.node;
    // What the source does not know (cloth, a thumb) stays as it is on its parent, wherever that has gone.
    if(parent&&joint.pair<0&&!own.has(joint))parent.q.multiplyToRef(node.rotationQuaternion,joint.q);
    if(parent){inverse.copyFrom(parent.q).conjugateInPlace();inverse.multiplyToRef(joint.q,joint.out);}else joint.out.copyFrom(joint.q);
    joint.out.normalize();
    if(weight>=1)node.rotationQuaternion.copyFrom(joint.out);else Quaternion.SlerpToRef(node.rotationQuaternion,joint.out,weight,node.rotationQuaternion);
    if(joint===hips&&parent){
     joint.p.subtractToRef(parent.p,V);inverse.copyFrom(parent.q).conjugateInPlace();V.rotateByQuaternionToRef(inverse,joint.outP);joint.outP.scaleInPlace(1/joint.above);
     if(weight>=1)node.position.copyFrom(joint.outP);else Vector3.LerpToRef(node.position,joint.outP,weight,node.position);
    }
    node.markAsDirty?.();
   }
  },
 };
}

// A pose held for a cross-fade: the local rotations (and the hips' place) of a rig at one moment.
export function createPoseMemory(rig){
 const q=rig.joints.map(()=>new Quaternion()),p=new Vector3(),hips=rig.joint('Hips');
 return {
  store(){rig.joints.forEach((joint,i)=>q[i].copyFrom(joint.node.rotationQuaternion));p.copyFrom(hips.node.position);},
  // weight: how much of the held pose is still there.
  blend(weight){
   if(!(weight>0))return;
   for(let i=0;i<q.length;i++){const node=rig.joints[i].node;Quaternion.SlerpToRef(node.rotationQuaternion,q[i],weight,node.rotationQuaternion);node.markAsDirty?.();}
   Vector3.LerpToRef(hips.node.position,p,weight,hips.node.position);
  },
 };
}

// A whole pose, kept and given back: the turn and the place of every joint.
export function createStill(rig){
 const rows=rig.joints.map(({node})=>({node,q:new Quaternion(),p:new Vector3()}));
 return {
  store(){for(const {node,q,p} of rows){q.copyFrom(node.rotationQuaternion);p.copyFrom(node.position);}},
  set(){for(const {node,q,p} of rows){node.rotationQuaternion.copyFrom(q);node.position.copyFrom(p);node.markAsDirty?.();}},
 };
}
