// The warrior's motion on another body (0.4, chapter 2, user 2026-12-22: Joachim's swordsmanship is Rika's; Baltan
// taught them both). The warrior keeps doing everything she does (guards, cuts, rolls, falls); her skeleton's
// rotations are carried over to a companion's skeleton in model space, bone by bone, and both of his hands are then
// brought to where hers are, so a blade she holds sits in his grip.
//
// Pure pose maths over Babylon nodes: no scene, no observers, no allocation after createRetarget().
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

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
// Model-space rotation and position of every joint from the nodes' current local pose.
export function readPose(rig){
 for(const joint of rig.joints){
  const parent=joint.parent<0?null:rig.joints[joint.parent],local=joint.node.rotationQuaternion;
  if(parent){parent.q.multiplyToRef(local,joint.q);joint.node.position.scaleToRef(joint.above,V).rotateByQuaternionToRef(parent.q,joint.p);joint.p.addInPlace(parent.p);}
  else{joint.q.copyFrom(local);joint.p.copyFrom(joint.node.position);}
 }
}

const clampUnit=value=>Math.max(-1,Math.min(1,value));
// source, target: readRig() results. fit: size of the target's model beside the source's (world scale ratio).
export function createRetarget(source,target,{fit:startFit=1}={}){
 let fit=startFit;
 for(const joint of target.joints){
  const i=source.byName.get(joint.name),from=source.joints[i];
  if(i===undefined||!joint.restQ||!from.restQ)continue;
  const aim=aimOf(joint.name),a=aim&&source.joint(aim),b=aim&&target.joint(aim),turn=new Quaternion();
  if(a?.restP&&b?.restP){
   const want=a.restP.subtract(from.restP).normalize(),have=b.restP.subtract(joint.restP).normalize();
   if(want.lengthSquared()>.5&&have.lengthSquared()>.5)Quaternion.FromUnitVectorsToRef(have,want,turn);
  }
  // T = S * (Srest^-1 * turn * Trest)
  joint.pair=i;joint.carry=from.restQ.clone().conjugateInPlace().multiply(turn).multiply(joint.restQ).normalize();
 }
 const hips=target.joint('Hips'),fromHips=source.joint('Hips'),grow=(hips.restP.y||1)/((fromHips.restP.y||1));
 const arms=['Right','Left'].map(side=>({shoulder:target.joint(side+'Arm'),elbow:target.joint(side+'ForeArm'),hand:target.joint(side+'Hand'),from:source.joint(side+'Hand')}));
 const legs=['Right','Left'].map(side=>({shoulder:target.joint(side+'UpLeg'),elbow:target.joint(side+'Leg'),hand:target.joint(side+'Foot'),from:source.joint(side+'Foot')}));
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
 return {
  source,target,get fit(){return fit;},set fit(value){if(value>0)fit=value;},
  // The source's pose (readPose) written over the target's nodes; weight 0..1 over whatever they hold now.
  // hands: 0..1, how firmly both hands are brought to hers. open: both thighs turned outward by this angle (a broad back between them).
  // limp: feet that stand on nothing hang from the ankle, toes down by this angle (user 2026-12-23: no stirrup behind the saddle, so no bent ankle).
  // sit: the legs as they lie on the horse (see sat), whatever hers do.
 // irons: seated where she sits, both feet and hands are brought to hers (stirrups and reins), whatever the length of a leg.
  apply(weight=1,{hands=true,hold=null,lean=0,open=0,limp=0,irons=false,sit=null}={}){
   if(!(weight>0))return;if(lean)Quaternion.RotationAxisToRef(SIDE,lean*ahead,tilt);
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
   if(hands||hold)for(const arm of arms)solve(arm,hold,irons);
   if(irons&&!sit)for(const leg of legs)if(leg.hand?.restP&&leg.from?.restP)solve(leg,null,true,leg.hand.restP.y-leg.from.restP.y/fit);
   for(let i=0;i<2;i++){if(hold?.wrap!==undefined)lay(i,hold);close(i,hold?.curl??.32);}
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
