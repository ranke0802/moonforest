// How the fallen saint lies on the floor of the cave, reaches, and is taken up (2026-12-02; made anew 2026-12-28, user: "누워있는 엘레나인데 너무 붕떠있음").
// The clip she lies in (fallen-elena.js poses.down) left her on her shoulder blades: measured on her skin, the back of her head was 8.5 cm over the floor, her
// seat 7, her calves 9, her arms 5. Here every joint is laid where her body rests: head, back, seat, one calf, both heels and the outstretched arm on the
// stone; her head rolled over to the side of that arm, her face toward it and toward whoever stands before the altar; the other hand on her belly; one knee a little drawn up under the skirt.
//  · reaching (0..1): that hand comes a little off the floor;
//  · pleading (0..1): the elbow stays on the stone and only the forearm rises, the hand hanging from it ("help me, Vivian"): she has no strength for more;
//  · hanging (0..1): she is lifted, by what is not hands and then in Vivian's arms: back and knees are held, head, one arm and shins hang. raise: metres.
// Directions are [toward her head, up, her left] with her lying on her back; lay() turns them into the frame of her root, which still stands (bone-pose.js).
// From one pose to the next every row starts where the row before it ends, all at full weight: poses faded against each other by weight over-turn the
// forearm (story-poses.js, the coachman's rise).
// Lifetime: made when she is laid down under the veil, dropped when the cut ends (elena-fight.js end()); it holds her nodes only. Nothing is allocated per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {createBonePose} from './bone-pose.js';
import {HINGES,bonesOf,createJointSettle,wrists} from './joint-settle.js';
const M='mixamorig:',lay=([head,up,left])=>Object.freeze([up,-head,left]);
const row=(bone,child,...ways)=>Object.freeze([M+bone,M+child,...ways.map(lay)]);
// hips: how high their joint is as she lies. neck, head: radians from straight up to which their fronts look, toward her left; up: the share of it while she reaches up.
export const SAINT_LIE=Object.freeze({hips:.10,neck:.36,head:1.15,up:.88});
export const SAINT_REACH_CHAINS=Object.freeze([
 row('Hips','Spine',[1,.02,0]),row('Spine','Spine1',[1,.12,0]),row('Spine1','Spine2',[1,.10,0]),row('Spine2','Neck',[1,-.10,.02]),
 row('Neck','Head',[1,-.26,.12],[1,-.20,.14]),row('Head','HeadTop_End',[1,-.06,.20],[1,-.02,.22]),
 row('LeftArm','LeftForeArm',[.30,-.26,1],[.22,-.26,1]),row('LeftForeArm','LeftHand',[.46,-.16,1],[.46,.26,1]),
 row('RightArm','RightForeArm',[-1,-.30,-.42]),row('RightForeArm','RightHand',[-.30,.62,.80]),
 row('LeftUpLeg','LeftLeg',[-1,-.06,.08]),row('LeftLeg','LeftFoot',[-1,-.04,.02]),row('LeftFoot','LeftToeBase',[-.45,.8,.42]),
 row('RightUpLeg','RightLeg',[-1,.20,.02]),row('RightLeg','RightFoot',[-1,-.27,.10]),row('RightFoot','RightToeBase',[-.42,.8,-.40]),
]);
export const SAINT_PLEA_CHAINS=Object.freeze([
 row('Neck','Head',[1,-.20,.14],[1,.02,.16]),row('Head','HeadTop_End',[1,-.02,.22],[1,.10,.22]),
 row('LeftArm','LeftForeArm',[.22,-.26,1],[.14,-.24,1]),row('LeftForeArm','LeftHand',[.46,.26,1],[.36,1,.62]),
]);
// Lifted, and lying in somebody's arms: one under her back, one under her knees (elena-farewell.js VIVIAN_HOLD). The back rises to the shoulders, the head has fallen
// back and away from whoever holds her, the shins hang; the arm on that side lies on her, the other has slid off and hangs.
export const SAINT_HANG_CHAINS=Object.freeze([
 row('Hips','Spine',[1,.02,0],[1,.10,0]),row('Spine','Spine1',[1,.12,0],[1,.24,0]),row('Spine1','Spine2',[1,.10,0],[1,.34,0]),row('Spine2','Neck',[1,-.10,.02],[1,.22,-.02]),
 row('Neck','Head',[1,-.26,.12],[1,-.30,-.10]),row('Head','HeadTop_End',[1,-.06,.20],[1,-.62,-.24]),
 row('LeftArm','LeftForeArm',[.30,-.26,1],[-1,.02,.22]),row('LeftForeArm','LeftHand',[.52,-.14,1],[-.62,.42,-.80]),
 row('RightArm','RightForeArm',[-1,-.30,-.42],[-.30,-1,-.34]),row('RightForeArm','RightHand',[-.30,.62,.80],[-.02,-1,-.02]),
 row('LeftUpLeg','LeftLeg',[-1,-.06,.08],[-1,.40,.04]),row('LeftLeg','LeftFoot',[-1,-.04,.02],[-.34,-1,-.02]),row('LeftFoot','LeftToeBase',[-.45,.8,.42],[-1,-.55,.10]),
 row('RightUpLeg','RightLeg',[-1,.20,.02],[-1,.44,-.02]),row('RightLeg','RightFoot',[-1,-.27,.10],[-.32,-1,.02]),row('RightFoot','RightToeBase',[-.42,.8,-.40],[-1,-.62,-.10]),
]);
// tremble: how far the reaching hand shakes (share of the reach), at `rate` radians a second.
export const SAINT_FALL_POSE=Object.freeze({tremble:.05,rate:9});
// How her hands lie on their forearms (joint-settle.js: turn, bend, aside in degrees; left, right): on the floor palm up and half open, the other flat on her
// belly; held up, the palm toward what she reaches for; in somebody's arms, one on her belly and one hanging loose.
const HANDS=Object.freeze({lie:wrists([-36,2,0],[40,12,0]),up:wrists([-20,34,0],[40,12,0]),hang:wrists([40,12,0],[10,20,0])});
const clamp01=v=>v<0?0:v>1?1:v,axis=new Vector3(),ahead=new Vector3(),sky=new Vector3(),shift=new Vector3(),inverse=new Matrix(),turned=new Quaternion(),world=new Quaternion(),parent=new Quaternion();
export function createSaintFallPose(root,{nodes=null}={}){
 const list=nodes??root.getDescendants(false),by=name=>list.find(node=>node.name===M+name||node.name.endsWith(' '+M+name)||node.name.endsWith('.'+M+name))??null;
 const reach=createBonePose(root,SAINT_REACH_CHAINS,{nodes:list}),
  // Where each row of the plea begins is where the reach has that bone now (from), so that the arm sinks from both together.
  begun=SAINT_PLEA_CHAINS.map(([bone,child,first,second])=>{const [,,a,b]=SAINT_REACH_CHAINS.find(one=>one[0]===bone),unit=v=>{const l=Math.hypot(...v);return v.map(n=>n/l);};return {from:[...first],a:unit(a),b:unit(b??a),bone,child,second};}),
  plea=createBonePose(root,begun.map(one=>[one.bone,one.child,one.from,one.second]),{nodes:list}),hang=createBonePose(root,SAINT_HANG_CHAINS,{nodes:list});
 const hips=by('Hips'),neck=by('Neck'),head=by('Head'),crown=by('HeadTop_End'),last={on:false,x:0,y:0,z:0,dx:0,dy:0,dz:0};
 // Elbows, knees and wrists as such joints go: bone-pose.js turns a bone the shortest way, and her right elbow was folded backward by it (measured: 105 degrees).
 const skin=root.getChildMeshes?.(false).find(mesh=>mesh.skeleton?.bones.some(bone=>/LeftForeArm$/.test(bone.name)))?.skeleton,settle=skin?createJointSettle(bonesOf({skeletons:[skin]}),{hinge:HINGES['moonforest-fallen-elena']}):null;
 const how={legs:true,hands:HANDS.lie,from:null,blend:1};
 const line=[];for(let node=hips?.parent;node;node=node.parent){line.unshift(node);if(node===root)break;}
 // Her hips' joint to a place in the world. Measured, not reckoned from her root: in the game the battle holds her hips over her root (boss-encounter.js alignPose), lifts
 // her by the clip's own ground and pushes her out of whoever stands near, every frame before this; where nothing does that the clip has gone back 1.89 m by itself.
 // Reckoned, she lay two metres beside every picture of the scene (seen in the game 2026-12-29).
 function move(x,y,z){
  const p=hips?.position;if(!p||!line.length)return;
  // A clip held on its last frame does not write the joint again: what was added the frame before comes off first.
  if(last.on&&p.x===last.x&&p.y===last.y&&p.z===last.z){p.x-=last.dx;p.y-=last.dy;p.z-=last.dz;}
  for(let i=0;i<line.length;i++)line[i].computeWorldMatrix(true);hips.computeWorldMatrix(true);const at=hips.absolutePosition;
  hips.parent.getWorldMatrix().invertToRef(inverse);shift.set(x-at.x,y-at.y,z-at.z);Vector3.TransformNormalToRef(shift,inverse,shift);
  p.addInPlace(shift);last.on=true;last.x=p.x;last.y=p.y;last.z=p.z;last.dx=shift.x;last.dy=shift.y;last.dz=shift.z;hips.computeWorldMatrix(true);
 }
 // Rolled about its own length until its front looks `angle` radians from straight up, toward her left. To an angle, not by one: a clip held on its last frame does not
 // always write the joint again, and what was added to it frame after frame turned her face into the floor (seen 2026-12-28, where more pictures were drawn than frames told).
 function roll(node,child,angle){
  if(!node?.parent||!child||!node.rotationQuaternion)return;
  node.computeWorldMatrix(true);child.computeWorldMatrix(true);child.absolutePosition.subtractToRef(node.absolutePosition,axis);if(axis.lengthSquared()<1e-10)return;axis.normalize();
  const q=node.absoluteRotationQuaternion;ahead.copyFromFloats(0,0,1);ahead.rotateByQuaternionToRef(q,ahead);sky.copyFromFloats(0,1,0);
  axis.scaleToRef(Vector3.Dot(ahead,axis),shift);ahead.subtractInPlace(shift);axis.scaleToRef(Vector3.Dot(sky,axis),shift);sky.subtractInPlace(shift);if(ahead.lengthSquared()<1e-6||sky.lengthSquared()<1e-6)return;
  Vector3.CrossToRef(sky,ahead,shift);const now=Math.atan2(Vector3.Dot(shift,axis),Vector3.Dot(sky,ahead));
  Quaternion.RotationAxisToRef(axis,angle-now,turned);world.copyFrom(q);turned.multiplyToRef(world,world);parent.copyFrom(node.parent.absoluteRotationQuaternion).conjugateInPlace();parent.multiplyToRef(world,node.rotationQuaternion);node.computeWorldMatrix(true);
 }
 return {
  get ready(){return reach.ready&&plea.ready;},
  // After her clip is sampled, every frame she is held down. time: seconds, for the tremble. hanging: 0..1; x, floor, z: the place of her hips, raise: metres over where they lie.
  apply(reaching,pleading,time,x,floor,z,hanging=0,raise=0){
   const T=SAINT_FALL_POSE.tremble,r=clamp01(reaching),p=clamp01(pleading),h=clamp01(hanging),shake=T*Math.sin(time*SAINT_FALL_POSE.rate)*Math.min(1,r*3);
   move(x,floor+SAINT_LIE.hips*(Math.abs(root.absoluteScaling?.y)||1)+raise,z);
   const far=clamp01(r*(1-T)+shake*(1-p)+T*p*r);reach.apply(1,far);
   if(p>0)for(let i=0;i<begun.length;i++){const {from,a,b}=begun[i];for(let k=0;k<3;k++)from[k]=a[k]+(b[k]-a[k])*far;}
   if(p>0)plea.apply(1,clamp01(p*r*(1-T*.5)+shake*p*.5));
   if(h>0)hang.apply(1,h);
   if(settle){how.from=HANDS.lie;how.hands=h>0?HANDS.hang:HANDS.up;how.blend=h>0?h:r;settle.apply(1,how);}
   const side=(1-h)*(1-(1-SAINT_LIE.up)*p*r);roll(neck,head,SAINT_LIE.neck*side);roll(head,crown,SAINT_LIE.head*side-.25*h);
  },
 };
}

// Her robe on the floor. Its eight strips (skirt-legs.js) hang as cloth hangs from somebody on her feet; lying they went on as a bell and its back half stood 20 cm in
// the stone. Here each goes where it can: what is under her lies flat, what is beside her has slid down to the floor, what is over her lies on her legs. Taken up
// (hang) it lies over her raised knees and falls from there. For each strip, ahead first and round by her left: where it is at the knee and at the hem, [to her left, up], metres; lying over the
// floor, hanging over her hips; and which way its outside looks there.
const GOWN=Object.freeze([
 {knee:[.00,.205],hem:[.02,.150],out:[0,1],hang:[[.00,.30],[.00,-.02]],over:[0,1]},
 {knee:[.13,.170],hem:[.20,.085],out:[.55,.84],hang:[[.12,.28],[.09,-.05]],over:[.55,.84]},
 {knee:[.23,.050],hem:[.33,.040],out:[.75,.66],hang:[[.18,.08],[.17,-.24]],over:[1,.05]},
 {knee:[.15,.034],hem:[.20,.030],out:[.10,-1],hang:[[.12,-.055],[.12,-.34]],over:[.6,-.8]},
 {knee:[.00,.030],hem:[.01,.030],out:[0,-1],hang:[[.00,-.08],[.00,-.36]],over:[0,-1]},
 {knee:[-.15,.034],hem:[-.19,.030],out:[-.10,-1],hang:[[-.12,-.055],[-.12,-.34]],over:[-.6,-.8]},
 {knee:[-.23,.055],hem:[-.31,.040],out:[-.75,.66],hang:[[-.18,.08],[-.17,-.24]],over:[-1,.05]},
 {knee:[-.13,.205],hem:[-.17,.110],out:[-.45,.89],hang:[[-.12,.28],[-.09,-.05]],over:[-.55,.84]},
].map(Object.freeze));
// How high her hips' joint is as she lies.
const LYING=SAINT_LIE.hips;
const at=new Vector3(),goal=new Vector3(),out=new Vector3(),fore=new Vector3(),left=new Vector3(),own=new Vector3(),side=new Vector3(),third=new Vector3(),basis=new Matrix(),turn=new Quaternion(),base=new Quaternion();
// The turn that takes the strip's line and its outside, as it was cut (round: where it is, lean: how it leans), to `along` and `out`.
function towards(node,round,lean,along){
 const s=Math.sin(lean),c=Math.cos(lean),x=Math.sin(round),z=Math.cos(round);
 own.copyFromFloats(x*s,-c,z*s);side.copyFromFloats(x*c,s,z*c);Vector3.CrossToRef(own,side,third);Matrix.FromXYZAxesToRef(own,side,third,basis);Quaternion.FromRotationMatrixToRef(basis,base);base.conjugateInPlace();
 const k=Vector3.Dot(out,along);side.copyFromFloats(out.x-along.x*k,out.y-along.y*k,out.z-along.z*k).normalize();Vector3.CrossToRef(along,side,third);Matrix.FromXYZAxesToRef(along,side,third,basis);Quaternion.FromRotationMatrixToRef(basis,turn);
 turn.multiplyToRef(base,world);parent.copyFrom(node.parent.absoluteRotationQuaternion).conjugateInPlace();parent.multiplyToRef(world,node.rotationQuaternion);node.rotationQuaternion.normalize();node.computeWorldMatrix(true);
}
// lay(hanging): after the skirt has hung itself, before what lies on it (cloth-trail.js laid).
export function createSaintGown(root,skirt,hips){
 if(!skirt?.cut||!hips)return null;const {strips,cut}=skirt;
 return {lay(hanging=0){
  const h=clamp01(hanging),m=root.computeWorldMatrix(true).m,size=Math.abs(root.absoluteScaling?.y)||1;
  fore.copyFromFloats(m[8],m[9],m[10]).normalize();left.copyFromFloats(m[0],m[1],m[2]).normalize();
  hips.computeWorldMatrix(true);const c=hips.absolutePosition,floor=root.absolutePosition.y;
  for(let i=0;i<strips.length;i++){
   const g=GOWN[i],s=strips[i],round=i*2*Math.PI/strips.length;
   for(let part=0;part<2;part++){
    const node=part?s.b:s.a,lie=part?g.hem:g.knee,hang=g.hang[part];node.parent.computeWorldMatrix(true);node.computeWorldMatrix(true);at.copyFrom(node.absolutePosition);
    const long=part?cut.hem[i]*size:Math.hypot(s.b.position.x,s.b.position.y,s.b.position.z)*size;
    // Where it should be across her; along her it goes as far as it is long.
    const l=(lie[0]+(hang[0]-lie[0])*h)*size,y=(h>0?c.y-LYING*size:floor)*(1-h)+lie[1]*size*(1-h)+(c.y+hang[1]*size)*h,dl=l-((at.x-c.x)*left.x+(at.z-c.z)*left.z),dy=y-at.y,across=Math.hypot(dl,dy),k=across>long*.96?long*.96/across:1,on=Math.sqrt(Math.max(0,long*long-(across*k)**2));
    goal.copyFromFloats(left.x*dl*k+fore.x*on,dy*k,left.z*dl*k+fore.z*on).normalize();
    out.copyFromFloats(left.x*(g.out[0]+(g.over[0]-g.out[0])*h),g.out[1]+(g.over[1]-g.out[1])*h,left.z*(g.out[0]+(g.over[0]-g.out[0])*h));
    towards(node,round,part?cut.lower[i]:cut.upper[i],goal);
   }
  }
 }};
}

// Her hood has come off as she fell and lies open on the stone above her head, her white hair on it: up, it hid her face from every side but straight above
// (seen 2026-12-28). It has no joint of its own that anything hangs on: its skin follows her head. For the length of the scene the two layers of it are given to
// `cloth_hood`, a joint of her skeleton that carries nothing, and that joint is laid flat. Her model file stays as it is, and so does everybody else who wears it:
// clear() puts the buffer it came with back.
// flat: how thick what is left standing is; over: how far it lies beyond her head; wide. skin: which corners of her skin are the hood's: the first, and how many
// (scripts/cast-rig/fallen puts them in one piece; tests/v04-elena-farewell.test.js finds them by what holds together).
export const SAINT_HOOD=Object.freeze({joint:'cloth_hood',flat:.13,over:.055,wide:1.22,long:1.0,floor:.010,skin:Object.freeze([27482,2694])});
export function createHoodFall(asset,root){
 const H=SAINT_HOOD,mesh=asset?.meshes?.find(one=>one.skeleton&&one.isVerticesDataPresent?.('matricesIndices')&&one.geometry),bones=mesh?.skeleton?.bones,joint=bones?.findIndex(bone=>bone.name===H.joint)??-1,skull=bones?.findIndex(bone=>/Head$/.test(bone.name))??-1;
 if(joint<0||skull<0)return null;const node=bones[joint].getTransformNode?.(),head=bones[skull].getTransformNode?.();if(!node?.parent||!head)return null;
 const own=Matrix.Invert(bones[joint].getAbsoluteInverseBindMatrix()),at=Matrix.Invert(bones[skull].getAbsoluteInverseBindMatrix()).getTranslation(),geometry=mesh.geometry,was=geometry.getVertexBuffer('matricesIndices'),indices=mesh.getVerticesData('matricesIndices');
 const moved=Float32Array.from(indices),[first,many]=H.skin;let taken=0;if(indices.length<(first+many)*4)return null;
 for(let i=first*4;i<(first+many)*4;i++)if(moved[i]===skull){moved[i]=joint;taken++;}
 if(!taken)return null;
 const before={p:node.position.clone(),q:(node.rotationQuaternion??=node.rotation.toQuaternion()).clone(),s:node.scaling.clone()},M=new Matrix(),N=new Matrix(),left2=new Vector3(),head2=new Vector3(),place=new Vector3(),along=new Vector3(),off=new Vector3();
 const mine=new VertexBuffer(mesh.getEngine(),moved,'matricesIndices',false,false,4);geometry.setVerticesBuffer(mine,null,false);
 return {taken,
  // After everything else has been hung (cloth-trail.js turns that joint too). hanging 0..1: 0 on the floor above her head; lifted it hangs from her nape.
  lay(hanging=0){
   const m=root.computeWorldMatrix(true).m,size=Math.abs(root.absoluteScaling?.y)||1,floor=root.absolutePosition.y,g=clamp01(hanging);
   head2.copyFromFloats(-m[8],0,-m[10]).normalize();left2.copyFromFloats(m[0],0,m[2]).normalize();head.computeWorldMatrix(true);const c=head.absolutePosition;
   // Its picture's own axes (her left, the crown, the face): her left, away from her (hanging: down), up (hanging: away from her).
   const a=size*H.wide*(1-.3*g),b=size*H.long,f=size*H.flat,h=floor+H.floor*size+.16*f,turn=g*Math.PI*.46,co=Math.cos(turn),si=Math.sin(turn);
   along.copyFromFloats(head2.x*co,-si,head2.z*co);off.copyFromFloats(head2.x*si,co,head2.z*si);
   place.copyFromFloats(c.x+head2.x*(H.over*(1-g)-.05*g)*size,h+(c.y-.07*size-h)*g,c.z+head2.z*(H.over*(1-g)-.05*g)*size);
   Matrix.FromValuesToRef(left2.x*a,0,left2.z*a,0,along.x*b,along.y*b,along.z*b,0,off.x*f,off.y*f,off.z*f,0,place.x-(left2.x*a*at.x+along.x*b*at.y+off.x*f*at.z),place.y-(along.y*b*at.y+off.y*f*at.z),place.z-(left2.z*a*at.x+along.z*b*at.y+off.z*f*at.z),1,M);
   own.multiplyToRef(M,N);node.parent.computeWorldMatrix(true).invertToRef(M);N.multiplyToRef(M,N);N.decompose(node.scaling,node.rotationQuaternion,node.position);node.markAsDirty();node.computeWorldMatrix(true);
  },
  clear(){if(!geometry.isDisposed?.()&&geometry.getVertexBuffer('matricesIndices')===mine)geometry.setVerticesBuffer(was,null,false);mine.dispose();node.position.copyFrom(before.p);node.rotationQuaternion.copyFrom(before.q);node.scaling.copyFrom(before.s);},
 };
}
