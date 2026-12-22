// Limb poses set over whatever clip is playing (0.3). The story needs a few
// poses the models have no clip for (seated in the wagon, lying thrown on the
// ground, pushing the wagon). Each bone of a chain is turned so it points
// along a direction given in the body's own frame (up / front / left).
// Only rotations of the rig's own nodes change: no bone is scaled or moved, so
// nothing can stretch; a pose can only bend joints. Nothing is allocated per
// frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core';

const FORWARD=new Vector3(0,0,1),from=new Vector3(),to=new Vector3(),other=new Vector3(),side=new Vector3(),up=new Vector3(),front=new Vector3(),turn=new Quaternion(),world=new Quaternion(),parentWorld=new Quaternion(),none=Quaternion.Identity(),scratch=new Vector3();
// v: [up, front, left]. Indexed, not destructured: this runs per bone per frame.
const toFrame=(out,v)=>{out.set(0,0,0);up.scaleToRef(v[0],scratch);out.addInPlace(scratch);front.scaleToRef(v[1],scratch);out.addInPlace(scratch);side.scaleToRef(v[2],scratch);out.addInPlace(scratch);return out.normalize();};

// chains: rows of
//   [bone, its child joint, direction [up, front, left], second direction (optional)]
//   {twist: bone, a, b, face?}: turn the bone about the body's up axis so the
//     joint pair a -> b faces across the body (or, with face, to its front).
// nodes: the rig's transform nodes when they are not all under root by name
// (the NPC runtime prefixes some); names match exactly or by their last part.
// left: which way along the root's own X the body's left lies (rigs differ; measured by the caller).
// kept: the caller brings the rig up to date itself before every apply (pose-matrices.js createJointLine).
export function createBonePose(root,chains,{nodes=null,reuseHierarchy=false,kept=false,left=1}={}){
 const list=nodes??root.getDescendants(false),byName=new Map();
 for(const node of list){byName.set(node.name,node);const cut=Math.max(node.name.lastIndexOf(' '),node.name.lastIndexOf('.'));if(cut>=0){const tail=node.name.slice(cut+1);if(!byName.has(tail))byName.set(tail,node);}}
 const links=chains.map(row=>Array.isArray(row)?{bone:byName.get(row[0]),child:byName.get(row[1]),first:row[2],second:row[3]??null}:{bone:byName.get(row.twist),a:byName.get(row.a),child:byName.get(row.b),twist:true,face:row.face===true}).filter(link=>link.bone&&link.child&&link.bone.parent&&(!link.twist||link.a));
 if(kept)reuseHierarchy=true;
 const hips=byName.get('mixamorig:Hips')??null,leftFoot=byName.get('mixamorig:LeftFoot')??null,rightFoot=byName.get('mixamorig:RightFoot')??null;
 return {
  get ready(){return links.length>0;},
  // The joints it reads and turns.
  joints(){const all=[];for(const link of links)all.push(link.bone,link.child,link.a);return all.filter(Boolean);},
  get hips(){return hips;},
  // Height of the hips joint above the root after the pose.
  hipsAbove(){if(!hips)return 0;root.computeWorldMatrix(true);hips.computeWorldMatrix(true);return hips.absolutePosition.y-root.absolutePosition.y;},
  // Height of the lower ankle above the root after the pose.
  feetAbove(){if(!leftFoot||!rightFoot)return 0;root.computeWorldMatrix(true);leftFoot.computeWorldMatrix(true);rightFoot.computeWorldMatrix(true);return Math.min(leftFoot.absolutePosition.y,rightFoot.absolutePosition.y)-root.absolutePosition.y;},
  // weight 0..1 over the playing clip; blend 0..1 from each row's first
  // direction to its second (rows without one keep the first).
  apply(weight,blend=0){
   if(!(weight>0)||!links.length)return;
   // The rider's joints all descend from this actor. After the animation blend,
   // invalidate them once, then invalidate only branches touched by the solve.
   // Story poses can supply a separate node hierarchy and keep the forced walk.
   if(reuseHierarchy&&!kept)root.markAsDirty();
   const m=root.computeWorldMatrix(!kept);
   Vector3.TransformNormalToRef(Vector3.UpReadOnly,m,up);up.normalize();
   Vector3.TransformNormalToRef(Vector3.RightReadOnly,m,side);side.normalize();if(left<0)side.scaleInPlace(-1);
   Vector3.TransformNormalToRef(FORWARD,m,front);front.normalize();
   for(const link of links){
    const {bone,child}=link;
    bone.computeWorldMatrix(!reuseHierarchy);child.computeWorldMatrix(!reuseHierarchy);
    if(link.twist){
     link.a.computeWorldMatrix(!reuseHierarchy);child.absolutePosition.subtractToRef(link.a.absolutePosition,from);
     up.scaleToRef(Vector3.Dot(from,up),scratch);from.subtractInPlace(scratch);if(from.lengthSquared()<1e-10)continue;from.normalize();
     Quaternion.FromUnitVectorsToRef(from,link.face?front:side,turn);
    }else{
     child.absolutePosition.subtractToRef(bone.absolutePosition,from);if(from.lengthSquared()<1e-10)continue;from.normalize();
     toFrame(to,link.first);
     if(link.second&&blend>0){toFrame(other,link.second);Vector3.LerpToRef(to,other,Math.min(1,blend),to);to.normalize();}
     Quaternion.FromUnitVectorsToRef(from,to,turn);
    }
    Quaternion.SlerpToRef(none,turn,Math.min(1,weight),turn);
    // world' = turn * world; local' = parentWorld^-1 * world'.
    bone.parent.absoluteRotationQuaternion.conjugateToRef(parentWorld);
    turn.multiplyToRef(bone.absoluteRotationQuaternion,world);
    parentWorld.multiplyToRef(world,bone.rotationQuaternion??=new Quaternion());
    if(reuseHierarchy)bone.markAsDirty();
    else bone.computeWorldMatrix(true);
   }
  },
 };
}

// Where a posed body touches the ground (2026-12-02: the driver sank up to 18 cm on his way up, his
// root set from the hips lying and from the ankles standing with a blend between). rows: [joint, its
// radius at model scale 1], parents before children (each joint is recomputed in turn); a radius below
// 0 marks a foot: its heel lying down, and standing the ankle's height over the root (`sole`, measured
// on his feet). lift(sole): how far the root must be above the ground for the lowest joint to rest on
// it, read after the pose is set. Nothing is allocated per call.
export function createGroundContact(root,rows,{nodes=null,heel=.07,kept=false}={}){
 const list=nodes??root.getDescendants(false),byName=new Map();
 for(const node of list){byName.set(node.name,node);const cut=Math.max(node.name.lastIndexOf(' '),node.name.lastIndexOf('.'));if(cut>=0){const tail=node.name.slice(cut+1);if(!byName.has(tail))byName.set(tail,node);}}
 const joints=[],radii=[];
 for(const row of rows){const node=byName.get(row[0]);if(node){joints.push(node);radii.push(row[1]);}}
 return {
  get ready(){return joints.length>0;},joints:()=>joints.slice(),
  lift(sole=0){
   if(!joints.length)return 0;
   const m=root.computeWorldMatrix(!kept).m,scale=Math.hypot(m[4],m[5],m[6])||1,upright=Math.max(0,Math.min(1,m[5]/scale)),base=root.absolutePosition.y,foot=heel*scale+(sole-heel*scale)*upright;
   let need=-Infinity;
   for(let i=0;i<joints.length;i++){
    const joint=joints[i];joint.computeWorldMatrix(!kept);
    const radius=radii[i]<0?foot:radii[i]*scale,gap=radius-(joint.absolutePosition.y-base);
    if(gap>need)need=gap;
   }
   return need;
  },
 };
}

// Posed joints handed back to the playing clip (2026-12-02). names: the joints, parents before
// children. keep(): call after the clip is sampled and before any pose turns them; release(amount):
// after the poses, turns each joint that share of the way back to what keep() saw, in its own frame
// (an ordinary cross-fade; fading the poses' weights instead mixes directions joint by joint and
// over-turns the children). Nothing is allocated per call.
export function createClipFade(root,names,{nodes=null}={}){
 const list=nodes??root.getDescendants(false),byName=new Map();
 for(const node of list){byName.set(node.name,node);const cut=Math.max(node.name.lastIndexOf(' '),node.name.lastIndexOf('.'));if(cut>=0){const tail=node.name.slice(cut+1);if(!byName.has(tail))byName.set(tail,node);}}
 const joints=[],kept=[];
 for(const name of names){const node=byName.get(name);if(node&&!joints.includes(node)){joints.push(node);kept.push(new Quaternion());}}
 return {
  get ready(){return joints.length>0;},
  keep(){for(let i=0;i<joints.length;i++){const q=joints[i].rotationQuaternion;if(q)kept[i].copyFrom(q);}},
  release(amount){
   if(!(amount>0))return;
   const share=Math.min(1,amount);
   for(let i=0;i<joints.length;i++){const joint=joints[i],q=joint.rotationQuaternion;if(!q)continue;Quaternion.SlerpToRef(q,kept[i],share,q);joint.computeWorldMatrix(true);}
  },
 };
}

let raise=0;
const probe=new Vector3(),probeTurn=new Matrix();
// A body laid on its back: the head points along headYaw on the ground and
// the chest faces the sky. Written into out (a Quaternion).
export function layOnBack(out,headYaw){
 // Which sign of pitch lifts the local +Z (checked once, handedness-proof).
 if(!raise){Matrix.RotationYawPitchRollToRef(0,.3,0,probeTurn);Vector3.TransformCoordinatesToRef(FORWARD,probeTurn,probe);raise=probe.y>0?1:-1;}
 return Quaternion.RotationYawPitchRollToRef(headYaw+Math.PI,raise*Math.PI/2,0,out);
}
