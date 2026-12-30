// The player's own two arms at the smith's bench (2026-12-28, user: "팔 끊겨있는거 자연스럽게 해줘"). Until then a hand with half a
// forearm was baked out of whatever pose the warrior stood in: it ended in mid-air on a phone, and its fist closed on nothing.
// Now each arm is cut from the same body with its shoulder and moves on a small skeleton of its own: shoulder, elbow and wrist
// are found from where the hand holds the handle (the hand's direction follows from the forearm, so that no wrist breaks), and
// the fingers close round the handle as far as its thickness lets them. The world's warrior and its skeleton are only read.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Bone} from '@babylonjs/core/Bones/bone.js';
import {Skeleton} from '@babylonjs/core/Bones/skeleton.js';
import {cutArm,isWarriorBody} from './first-person-arms.js';

const FINGERS=['Index','Middle','Ring','Pinky'],D=Math.PI/180;
// lean: how far a handle lies across the palm off the square (a fist holds it so); open: the joints of a hand laid flat on a piece.
export const ARM_GRIP=Object.freeze({lean:18*D,open:Object.freeze([9*D,14*D,10*D]),fold:Object.freeze([98*D,105*D,80*D]),finger:.0064,thumb:.0085});
const plain=name=>name.split(':').pop();
const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v;
const v1=new Vector3(),v2=new Vector3(),v3=new Vector3(),q1=new Quaternion(),q2=new Quaternion(),q3=new Quaternion(),m1=new Matrix();
const flatten=(v,n,out)=>{const k=Vector3.Dot(v,n);out.copyFromFloats(v.x-n.x*k,v.y-n.y*k,v.z-n.z*k);return out.normalize();};
// The matrix that turns the bind space by q about `from`, scales it and puts `from` at `to`.
function carry(q,scale,from,to,out){
 Matrix.ComposeToRef(v1.setAll(scale),q,Vector3.ZeroReadOnly,out);Vector3.TransformNormalToRef(from,out,v2);
 out.setTranslationFromFloats(to.x-v2.x,to.y-v2.y,to.z-v2.z);return out;
}
// The turn that takes the pair a (and b as near as may be) onto A (and B): both pairs are unit and square to each other.
function basis(a,b,A,B,out){Quaternion.FromUnitVectorsToRef(a,A,out);b.rotateByQuaternionToRef(out,v3);const k=Math.atan2(Vector3.Dot(Vector3.CrossToRef(v3,B,v1),A),Vector3.Dot(v3,B));Quaternion.RotationAxisToRef(A,k,q3);q3.multiplyToRef(out,out);return out.normalize();}

// Small joints in a sleeve and at an elbow (the new Rika's body has them): they go with the arm they lie on. What lies in the armpit stays with the shoulder.
const HELPERS=/^(?:half_|delt|sleeve|elbow[LR]$|cloth_puff)/;
function readSide(rig,side,fold=null){
 const at=suffix=>{const bone=rig.bones.find(b=>plain(b.name)===side+suffix);return bone?bone.getAbsoluteInverseBindMatrix().clone().invert().getTranslation():null;};
 const o={side,sign:side==='Left'?1:-1,shoulder:at('Shoulder'),arm:at('Arm'),fore:at('ForeArm'),hand:at('Hand'),middle:at('HandMiddle1'),index:at('HandIndex1'),pinky:at('HandPinky1'),fingers:[],thumb:null};
 if(!o.arm||!o.fore||!o.hand||!o.middle||!o.index||!o.pinky)return null;
 o.shoulder??=o.arm;
 const chain=name=>{const line=[];for(let i=1;i<5;i++){const p=at('Hand'+name+i);if(!p)break;line.push(p);}return line.length>1?line:null;};
 for(const name of FINGERS){const line=chain(name);if(line)o.fingers.push({name,line});}
 const thumb=chain('Thumb');if(thumb)o.thumb={name:'Thumb',line:thumb};
 o.p=o.middle.subtract(o.hand).normalize();o.l=flatten(o.index.subtract(o.pinky),o.p,new Vector3());
 o.n=o.sign>0?Vector3.Cross(o.p,o.l):Vector3.Cross(o.l,o.p);
 o.u=o.fore.subtract(o.arm);o.upper=o.u.length();o.u.normalize();o.f=o.hand.subtract(o.fore);o.lower=o.f.length();o.f.normalize();
 // Where the elbow folds to in the bind pose (joint-settle.js HINGES.warrior).
 o.fold=(fold?new Vector3(...fold):new Vector3(-.004*o.sign,.12,.993)).normalize();
 return o;
}
// The hand closed on a handle of this radius (bind units), or laid flat (radius 0): the place of the handle's middle in the bind hand,
// and what each finger bone does there. flesh: how thick the palm is under the knuckles.
export function closeHand(o,radius,flesh,{open=false}={}){
 const G=ARM_GRIP,c=o.l.scale(Math.cos(G.lean)).addInPlace(o.p.scale(Math.sin(G.lean))).normalize(),bones=new Map(),room=radius+G.finger;
 const centre=open?o.middle.add(o.n.scale(flesh)).subtractInPlace(o.p.scale(.014)):o.middle.add(o.n.scale(flesh+radius)).subtractInPlace(o.p.scale(.009));
 const away=point=>{const d=point.subtract(centre);return d.subtractInPlace(c.scale(Vector3.Dot(d,c))).length();};
 for(const {name,line} of o.fingers){
  let turn=Quaternion.Identity(),start=line[0].clone();
  for(let i=0;i<Math.min(3,line.length-1);i++){
   const along=line[i+1].subtract(line[i]),axis=Vector3.Cross(along,o.n).normalize(),at=angle=>{const q=turn.multiply(Quaternion.RotationAxis(axis,angle));return {q,end:start.add(along.applyRotationQuaternion(q))};};
   let angle=0;
   if(open)angle=G.open[i];
   else{
    // The bone goes on folding until its middle or its end would enter the handle.
    const most=Math.min(room,away(start)-1e-4),clear=a=>{const {end}=at(a);return away(end)>=room&&away(Vector3.Center(start,end))>=most;};
    for(let a=0;a<=G.fold[i];a+=2*D){if(!clear(a)&&a>0)break;angle=a;}
   }
   const {q,end}=at(angle);bones.set(o.side+'Hand'+name+(i+1),{turn:q,from:line[i],to:start.clone()});turn=q;start=end;
  }
 }
 if(o.thumb){
  // The thumb goes round the other way and lies on the handle beside the first finger; on a flat hand it rests by its side.
  const {line}=o.thumb,round=room-G.finger+G.thumb;let turn=Quaternion.Identity(),start=line[0].clone();const back=o.p.scale(-1);flatten(back,c,back);
  const out=flatten(o.n,c,new Vector3());
  for(let i=0;i<Math.min(3,line.length-1);i++){
   const along=line[i+1].subtract(line[i]),now=along.applyRotationQuaternion(turn);let q=turn;
   if(!open){const a=[58,112,150][i]*D,s=[.022,.024,.018][i],goal=centre.add(c.scale(s)).addInPlace(back.scale(Math.sin(a)*round)).addInPlace(out.scale(-Math.cos(a)*round)),way=goal.subtract(start).normalize();
    const step=new Quaternion();Quaternion.FromUnitVectorsToRef(now.clone().normalize(),way,step);q=step.multiply(turn);}
   bones.set(o.side+'HandThumb'+(i+1),{turn:q,from:line[i],to:start.clone()});start=start.add(along.applyRotationQuaternion(q));turn=q;
  }
 }
 const last=(name,to)=>{const b=bones.get(name);if(b)for(let i=to;i<5;i++)bones.set(name.slice(0,-1)+i,b);};
 for(const {name} of [...o.fingers,...(o.thumb?[o.thumb]:[])])last(o.side+'Hand'+name+'3',4);
 for(const b of bones.values())b.matrix=carry(b.turn,1,b.from,b.to,new Matrix());
 return {c,centre,bones};
}
// sources: the warrior's drawn meshes. scale: metres a bind unit. Returns null when there is no body to cut.
export function createForgeArms(scene,sources,{parent,reach}){
 const bodies=sources.filter(isWarriorBody);if(!bodies.length)return null;
 // (Another body than the warrior's says so itself, rika-new/stage.js.)
 const rig=bodies[0].skeleton,folds=bodies[0].metadata?.armFolds,sides={Left:readSide(rig,'Left',folds?.[0]),Right:readSide(rig,'Right',folds?.[1])};if(!sides.Left||!sides.Right)return null;
 const names=[];for(const b of rig.bones){const n=plain(b.name);if(/^(Left|Right)(Shoulder|Arm|ForeArm|Hand.*)$/.test(n))names.push(n);}
 const skeleton=new Skeleton('v03-forge-arms','v03-forge-arms',scene);skeleton.useTextureToStoreBoneMatrices=rig.useTextureToStoreBoneMatrices;skeleton.doNotSerialize=true;
 const slot=new Map(names.map((name,i)=>[name,i])),bones=names.map(name=>new Bone(name,skeleton,null,Matrix.Identity(),Matrix.Identity(),Matrix.Identity())),meshes=[],flesh={Left:[],Right:[]};
 for(const source of bodies){
  const cuts=[];for(const side of ['Left','Right']){const data=cutArm(source,side);if(data)cuts.push([side,data]);}
  // A few stray corners of the hair and skin sheets hang on the arm's bones: not worth a draw.
  if(!cuts.length||cuts.reduce((n,[,data])=>n+data.indices.length/3,0)<200)continue;
  for(const [side,data] of cuts){
   // Bones that are not the arm's (the chest at the shoulder's edge) go with the shoulder.
   const home=slot.get(side+'Shoulder')??slot.get(side+'Arm'),own=index=>{let name=plain(source.skeleton.bones[index]?.name??'');if(HELPERS.test(name))name=side+(name.startsWith('half_fore')?'ForeArm':'Arm');return name.startsWith(side)?slot.get(name)??home:home;};
   for(const kind of ['matricesIndices','matricesIndicesExtra'])if(data[kind]){const list=new Float32Array(data[kind].length);for(let i=0;i<list.length;i++)list[i]=own(data[kind][i]);data[kind]=list;}
   const o=sides[side],P=data.positions,I=data.matricesIndices,W=data.matricesWeights,hand=slot.get(side+'Hand');
   for(let i=0;i<P.length/3;i++){let k=0;for(let j=1;j<4;j++)if(W[i*4+j]>W[i*4+k])k=j;if(I[i*4+k]!==hand)continue;v1.fromArray(P,i*3).subtractInPlace(o.middle);const along=Vector3.Dot(v1,o.p);if(along>-.022&&along<.004)flesh[side].push(Vector3.Dot(v1,o.n));}
  }
  const all=cuts[0][1];if(cuts[1])all.merge(cuts[1][1],true);
  const mesh=new Mesh('v03-forge-arms',scene);all.applyToMesh(mesh);mesh.skeleton=skeleton;mesh.numBoneInfluencers=source.numBoneInfluencers;mesh.parent=parent;
  mesh.material=source.material;mesh.sideOrientation=source.sideOrientation;mesh.metadata={...source.metadata};mesh.renderingGroupId=0;meshes.push(mesh);
 }
 if(!meshes.length){skeleton.dispose();return null;}
 const thick=list=>{if(!list.length)return .012;list.sort((a,b)=>a-b);return clamp(list[Math.floor(list.length*.9)],.006,.03);};
 const parts={};
 for(const side of ['Left','Right']){
  const o=sides[side],scale=reach/(o.lower+Vector3.Distance(o.hand,o.middle)*.92);
  parts[side]={o,scale,flesh:thick(flesh[side]),grip:null,rows:names.map((name,i)=>name.startsWith(side)?{name,bone:bones[i],base:null,finger:null}:null).filter(Boolean),
   S:new Vector3(),E:new Vector3(),W:new Vector3(),U:new Vector3(),F:new Vector3(),P:new Vector3(),L:new Vector3(),N:new Vector3(),B:new Vector3(),qa:new Quaternion(),qf:new Quaternion(),qh:new Quaternion(),hand:new Matrix(),upper:new Matrix(),lower:new Matrix(),off:new Vector3(),twist:0,stretch:0};
 }
 return {meshes,skeleton,parts,
  // What the hand holds: a handle's radius in metres, or open (laid flat).
  hold(side,radius,options){const part=parts[side];part.grip=closeHand(part.o,radius/part.scale,part.flesh,options);part.off.copyFrom(part.grip.centre).subtractInPlace(part.o.hand);
   for(const row of part.rows){const joint=row.name.slice(side.length);row.finger=part.grip.bones.get(row.name)?.matrix??null;row.base=joint==='Shoulder'||joint==='Arm'?part.upper:joint==='ForeArm'?part.lower:part.hand;}
   return part.grip;},
  // shoulder, at (the middle of the handle in the hand), along (the handle, towards the thumb's side), pole: where the elbow points.
  pose(side,shoulder,at,along,pole){
   const part=parts[side],{o,scale,S,E,W,U,F,P,L,N,B,qa,qf,qh,off}=part,lean=ARM_GRIP.lean,up=o.upper*scale,low=o.lower*scale;
   S.copyFrom(shoulder);W.copyFrom(at);F.copyFrom(at).subtractInPlace(S).normalize();
   for(let i=0;i<7;i++){
    flatten(F,along,P);P.scaleInPlace(Math.cos(lean)).addInPlace(v1.copyFrom(along).scaleInPlace(Math.sin(lean))).normalize();flatten(along,P,L);
    if(o.sign>0)Vector3.CrossToRef(P,L,N);else Vector3.CrossToRef(L,P,N);
    const a=Vector3.Dot(off,o.p)*scale,b=Vector3.Dot(off,o.l)*scale,c=Vector3.Dot(off,o.n)*scale;
    W.copyFromFloats(at.x-P.x*a-L.x*b-N.x*c,at.y-P.y*a-L.y*b-N.y*c,at.z-P.z*a-L.z*b-N.z*c);
    // Two bones from the shoulder to the wrist, the elbow towards the pole.
    U.copyFrom(W).subtractInPlace(S);const far=U.length(),d=clamp(far,Math.abs(up-low)*1.02,(up+low)*.995);part.stretch=far-d;U.scaleInPlace(1/far);
    if(part.stretch>0)S.addInPlace(v1.copyFrom(U).scaleInPlace(part.stretch));   // out of reach: the shoulder leans after the hand
    const x=(up*up+d*d-low*low)/(2*d),y=Math.sqrt(Math.max(0,up*up-x*x));flatten(pole,U,B);
    E.copyFromFloats(S.x+U.x*x+B.x*y,S.y+U.y*x+B.y*y,S.z+U.z*x+B.z*y);F.copyFrom(W).subtractInPlace(E).normalize();
   }
   U.copyFrom(E).subtractInPlace(S).normalize();
   // The upper arm about itself until its hinge folds towards the forearm.
   flatten(o.fold,o.u,v2);flatten(F,U,B);basis(o.u,v2,U,B,qa);
   o.f.rotateByQuaternionToRef(qa,v2);Quaternion.FromUnitVectorsToRef(v2,F,q2);q2.multiplyToRef(qa,qf);qf.normalize();
   basis(o.p,o.l,P,L,qh);
   // Half of the hand's turn goes along the forearm, as the radius goes round the ulna (joint-settle.js).
   Quaternion.InverseToRef(qf,q1);q1.multiplyToRef(qh,q2);let t=2*Math.atan2(q2.x*o.f.x+q2.y*o.f.y+q2.z*o.f.z,q2.w);t=Math.atan2(Math.sin(t),Math.cos(t));part.twist=t;
   Quaternion.RotationAxisToRef(F,t*.5,q1);q1.multiplyToRef(qf,qf);
   carry(qh,scale,o.hand,W,part.hand);carry(qa,scale,o.arm,S,part.upper);carry(qf,scale,o.fore,E,part.lower);
   const rows=part.rows;for(let i=0;i<rows.length;i++){
    const row=rows[i];if(row.finger)row.finger.multiplyToRef(row.base,m1);else m1.copyFrom(row.base);
    row.bone._matrix=m1;
   }
  },
  // The object renderer does not ask skeletons for their matrices as the scene does.
  flush(){skeleton.prepare(true);},
  dispose(){skeleton.dispose();},
 };
}
