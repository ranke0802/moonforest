// (copied from the comparison page by sync.sh: do not change here)
// Elena as the game has her, and the new Rika by the same way: cast-direct.js (toon bands, ink hull, no PBR), with a description of her own.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {DIRECT_CAST,PAINTED_LOOK,createDirectCastWorld} from '../../../../v03/cast-direct.js';
import {createLiving} from '../../../../v03/living-face.js';
import {bonesOf,HINGES} from '../../../../v03/joint-settle.js';
import {createFaceLine} from '../../../../v03/face-line.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {OWN,SKIRT,TASSET} from '../../../../v03/skirt-legs.js';
import {createPoseMemory,createRetarget,readPose,readRig} from '../../../../v03/party/party-rig.js';
import {createShirt} from '../shirt.js';
import {shadeSkin} from '../shirt-shade.js';
import {reshapeRikaBustMesh} from '../../bust-shape.js';
import {createArmLimits} from '../arm-limits.js';
import {createSkirtFit} from '../skirt-fit.js';
import {createCarriage} from './carriage.js';
import {createGirdle} from './girdle.js';
import {HAND,createGrasp,handTurns,onWay} from './grasp.js';
import {createHandClear} from './hand-clear.js';
import {createHang} from './hang.js';
import {createSwordHold} from './sword-hold.js';
import {createSheathRest} from './sheath-rest.js';
import {createMotions} from './motions/index.js';
import {createMoves,readMoves} from './moves.js';
import {loadModel} from '../../files.js';
import {dataUrl,has,text} from '../../files.js';
import {fightOf,wearFace} from './rika-face.js';
import {nativeRikaCounts,nativeRikaOn} from '../../../native-rika-fast.js';

const _anc=[],_av=new Vector3(),_aq=new Quaternion(),_ainv=new Quaternion();
function readAncestors(rig,idx){
 _anc.length=0;for(let i=idx;i>=0;i=rig.joints[i].parent)_anc.push(i);
 for(let k=_anc.length-1;k>=0;k--){
  const joint=rig.joints[_anc[k]],parent=joint.parent<0?null:rig.joints[joint.parent],local=joint.node.rotationQuaternion;
  if(parent){parent.q.multiplyToRef(local,joint.q);joint.node.position.scaleToRef(joint.above,_av).rotateByQuaternionToRef(parent.q,joint.p);joint.p.addInPlace(parent.p);}
  else{joint.q.copyFrom(local);joint.p.copyFrom(joint.node.position);}
 }
}

export const HEIGHT=Object.freeze({elena:1.60,rika:1.64});
const isInk=m=>m.metadata?.moonforestOutline===true||/outline|silhouette/i.test(m.name);
const skinned=model=>model.meshes.filter(m=>m.getTotalVertices?.()&&m.skeleton&&!isInk(m));

// Where the corners of a model stand while it is bound, in metres of the model: {lo, hi} heights and, on wish, every corner.
function bound(model,each=null){
 let lo=Infinity,hi=-Infinity;
 for(const mesh of skinned(model)){const p=mesh.getVerticesData('position');for(let i=1;i<p.length;i+=3){if(p[i]<lo)lo=p[i];if(p[i]>hi)hi=p[i];}}
 const unit=hi-lo>10?.01:hi-lo<.1?100:1;if(each)for(const mesh of skinned(model))each(mesh,unit);
 return {lo:lo*unit,hi:hi*unit,unit};
}

// The short skirt's measures, read off the model itself, in the form skirt-legs.js has for Elena's robe and Joachim's tassets: how far out each strip is at waist, joint and hem, and how
// thick the legs are under it. Strips: ahead first, then round by her left (cloth_sk0A …).
export function measureSkirt(model,name='cloth_sk'){
 const mesh=skinned(model)[0],skeleton=mesh?.skeleton;if(!skeleton)return null;const {unit}=bound(model),at=new Map(),S=new Vector3(),Q=new Quaternion();
 for(const bone of skeleton.bones){const p=new Vector3();Matrix.Invert(bone.getAbsoluteInverseBindMatrix()).decompose(S,Q,p);at.set(bone.name.replace(/^.*mixamorig:/,''),p.scale(unit));}
 const hips=at.get('Hips');if(!hips||!at.has(name+'0A')||!at.has(name+'7B'))return null;
 // the drawn skin, corner by corner, with the joint that holds it most (grouped by bone name without per-vertex array/Vector3 allocations)
 const byBone=new Map();
 bound(model,(m,u)=>{
  const p=m.getVerticesData('position'),j=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),b=m.skeleton.bones;
  const bNames=b.map(bone=>bone.name.replace(/^.*mixamorig:/,''));
  for(let i=0,n=p.length/3;i<n;i++){
   let best=0,k0=0;const wi=i*4;
   for(let k=0;k<4;k++)if(w[wi+k]>best){best=w[wi+k];k0=j[wi+k];}
   const bn=bNames[k0];let arr=byBone.get(bn);if(!arr){arr=[];byBone.set(bn,arr);}
   arr.push(p[i*3]*u,p[i*3+1]*u,p[i*3+2]*u);
  }
 });
 const N=8,A=[...Array(N)].map((_,i)=>at.get(name+i+'A')),B=[...Array(N)].map((_,i)=>at.get(name+i+'B')),mean=(list,k)=>list.reduce((s,p)=>s+p[k],0)/N,mx=mean(A,'x'),mz=mean(A,'z'),out=p=>Math.hypot(p.x-mx,p.z-mz);
 const lows=[],hem=[];
 for(let i=0;i<N;i++){
  const own=byBone.get(name+i+'B');if(!own?.length){hem.push(out(B[i])+.03);continue;}
  let y=Infinity;for(let k=1;k<own.length;k+=3)if(own[k]<y)y=own[k];
  lows.push(y);const f=i*2*Math.PI/N,sf=Math.sin(f),cf=Math.cos(f);
  let sum=0,cnt=0;for(let k=0;k<own.length;k+=3)if(own[k+1]<y+.03){sum+=(own[k]-mx)*sf+(own[k+2]-mz)*cf;cnt++;}
  hem.push(sum/cnt);
 }
 const y2=lows.length?lows.reduce((s,v)=>s+v,0)/lows.length:mean(B,'y')-.12;
 // a leg's thickness at a share of the way from one joint to the next: what nine of ten corners there have, and a finger's breadth of air
 const thick=(from,to,share,bone,air)=>{
  const list=[];
  for(const s of ['Left','Right']){
   const p=at.get(s+from),q=at.get(s+to),arr=byBone.get(s+bone);if(!p||!q||!arr)continue;
   const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,l2=dx*dx+dy*dy+dz*dz;
   for(let k=0;k<arr.length;k+=3){
    const vx=arr[k]-p.x,vy=arr[k+1]-p.y,vz=arr[k+2]-p.z,t=(vx*dx+vy*dy+vz*dz)/l2;
    if(Math.abs(t-share)<.06){const rx=vx-dx*t,ry=vy-dy*t,rz=vz-dz*t;list.push(Math.hypot(rx,ry,rz));}
   }
  }
  list.sort((a,b)=>a-b);return (list[Math.floor(list.length*.9)]??.075)+air;
 };
 const thigh=[.15,.28,.42,.56,.72,.88].map(t=>[t,thick('UpLeg','Leg',t,'UpLeg',.008)]),shin=[[.02,thick('Leg','Foot',.05,'Leg',.008)]];
 return Object.freeze({...TASSET,name,bumps:Object.freeze([]),heights:Object.freeze([mean(A,'y'),mean(B,'y'),y2]),middle:Object.freeze([mx-hips.x,mz-hips.z]),hips:hips.y,at:A.map(out),knee:B.map(out),hem,thigh,shin,boot:Object.freeze([]),sole:Object.freeze([]),
  // cloth of pleats: lighter than leather, it gives sooner and falls back softer
  taken:.08,least:.06,blow:.012,blowMost:.09,out:32,back:11,hemOut:32,hemBack:9,level:.6,follow:1});
}

// Corners that the legs hold, as they are bound: where, whose, how far down the thigh (t), which way round it.
function legCorners(model){
 const mesh=skinned(model)[0],{unit}=bound(model),at=new Map(),S=new Vector3(),Q=new Quaternion();for(const b of mesh.skeleton.bones){const p=new Vector3();Matrix.Invert(b.getAbsoluteInverseBindMatrix()).decompose(S,Q,p);at.set(b.name.replace(/^.*mixamorig:/,''),p.scale(unit));}
 const sides=['Left','Right'].map(s=>{const a=at.get(s+'UpLeg'),b=at.get(s+'Leg');if(!a||!b)return null;const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;return {s,ax:a.x,ay:a.y,az:a.z,dx,dy,dz,invL2:1/(dx*dx+dy*dy+dz*dz)};}).filter(Boolean);
 const out=[];bound(model,(m,u)=>{const p=m.getVerticesData('position'),j=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),names=m.skeleton.bones.map(b=>b.name.replace(/^.*mixamorig:/,''));
  const sideIdx=names.map(n=>n==='LeftUpLeg'?0:n==='RightUpLeg'?1:-1);
  for(let i=0,n=p.length/3;i<n;i++){
   let h0=0,h1=0;const wi=i*4;
   for(let k=0;k<4;k++){const si=sideIdx[j[wi+k]];if(si===0)h0+=w[wi+k];else if(si===1)h1+=w[wi+k];}
   if(h0<.5&&h1<.5)continue;
   const x=p[i*3]*u,y=p[i*3+1]*u,z=p[i*3+2]*u;
   for(let si=0;si<sides.length;si++){
    if((si===0?h0:h1)<.5)continue;
    const S_=sides[si],vx=x-S_.ax,vy=y-S_.ay,vz=z-S_.az,t=(vx*S_.dx+vy*S_.dy+vz*S_.dz)*S_.invL2;
    if(t>.95)continue;
    const rx=vx-S_.dx*t,ry=vy-S_.dy*t,rz=vz-S_.dz*t;
    out.push({x,y,z,leg:S_.s,t,round:Math.atan2(rx,rz),far:Math.hypot(rx,ry,rz)});
   }
  }
 });
 return {corners:out,unit};
}
export async function addElena(world){
 const spec=DIRECT_CAST['apprentice-elena'],direct=createDirectCastWorld(world,spec,{load:scene=>loadModel(scene,'elena.glb'),initializeDecoders:async()=>{}}),record=await direct.add('elena');
 record.living?.lead();record.cloth?.lead();return actor({id:'elena',record,scale:HEIGHT.elena/spec.height,height:HEIGHT.elena});
}
export async function addRika(world){
 const meta=JSON.parse(text('rika.json')),model=await loadModel(world.scene,'rika.glb');reshapeRikaBustMesh(model);const size=bound(model),native=size.hi-Math.min(0,size.lo);
 const skirt=measureSkirt(model);if(skirt)OWN.noRoom=nodes=>nodes.some(n=>model.transformNodes.includes(n));OWN.skirt=nodes=>model.transformNodes.includes(nodes.find(n=>n.name==='cloth_sk0A'))?skirt:null;
 const faces=has('rika-faces.webp')&&has('rika-faces.json')?true:null,lids=!faces&&has('lids.webp')&&globalThis.RIKA_LIDS?{id:'rika',url:dataUrl('lids.webp')}:null;
 const spec={id:meta.id??'moonforest-rika-new',url:'rika.glb',height:native,size:HEIGHT.rika/native,look:meta.standin?DIRECT_CAST.joachim.look:PAINTED_LOOK,...(meta.clips?{clips:meta.clips}:{}),...(lids?{lids}:{})};
 const direct=createDirectCastWorld(world,spec,{load:async()=>model,initializeDecoders:async()=>{}}),record=await direct.add('rika');
 const asset=record.encounter.asset,nodes=asset.transformNodes,root=record.encounter.actor;
 // Without a sheet for her lids she does not blink, but she breathes.
 record.living??=createLiving({scene:world.scene,nodes,root,lids:null});record.living.lead();record.cloth?.lead();
 const bones=bonesOf(asset),bust=createShirt({nodes,root,bones,meshes:asset.meshes,draw:shadeSkin(world.scene)}),puff=null,/* the shirt as cloth, and the chest under it (shirt.js) */hold=legCorners(model),fit=skirt?createSkirtFit({nodes,bones,measured:skirt,legs:hold.corners,unit:hold.unit}):null,limits=createArmLimits({bones,hinge:meta.hinge??HINGES[spec.id]??null}),made=actor({id:'rika',record,scale:HEIGHT.rika/native,height:HEIGHT.rika,bust,puff,fit,limits});
 if(fit&&record.cloth?.skirt)record.cloth.skirt.overriddenByFit=true;
 const line=has('face-line.json')?await jawLine(world.scene,JSON.parse(text('face-line.json')),bones,skinned(record.encounter.asset)[0]):null;
 if(faces)made.battle=await wearFace({scene:world.scene,record,root,along:[line?.mesh]});
 return Object.assign(made,{line,meta,native,floor:size.lo,skirt,hinge:meta.hinge??HINGES[spec.id]??null,grip:meta.grip??undefined,blinks:!!(lids||faces)});
}

// The edge of her jaw seen from the side (face-line.js, as Joachim has it). It asks where the camera stands in a space that looks ahead along z; her Head joint is turned otherwise, so
// the ribbons hang from a node of their own there, with the axes the body is bound in.
async function jawLine(scene,spec,bones,skin){
 const head=bones.find(b=>b.name==='Head');if(!head)return null;const turn=list=>{const out=[],v=new Vector3();for(let i=0;i<list.length;i+=3){v.copyFromFloats(list[i],list[i+1],list[i+2]).rotateByQuaternionToRef(head.restQ,v);out.push(v.x,v.y,v.z);}return out;};
 const node=new TransformNode('rika face frame',scene);node.parent=head.node;node.rotationQuaternion=Quaternion.Inverse(head.restQ);
 const line=createFaceLine({scene,head:node,skin,id:'rika',spec:{...spec,center:turn(spec.center??[0,0,0]),rows:spec.rows.map(r=>({...r,p:turn(r.p),n:turn(r.n)}))}});await line?.ready().catch(()=>{});return line;
}
// One body: stands on its own clip, or takes the warrior's pose; then life, cloth and the soft chest, in that order, whoever wrote the pose.
function actor({id,record,scale,height,bust=null,puff=null,fit=null,limits=null}){
 const root=record.encounter.actor,asset=record.encounter.asset,rig=readRig(asset),memory=createPoseMemory(rig),one=[{clipId:'Idle_Stand',time:0,weight:1}],length=record.entry.geometry.clipDurations.Idle_Stand??1;
 const S=new Vector3(),Q=new Quaternion(),P=new Vector3(),shifted=new Vector3();
 // Her fingers when a hand holds nothing: as they lie in her own standing clip; closed only round a hilt.
 one[0].time=0;record.sampler.sample(one,0,false);const fingers=['Left','Right'].map(s=>({held:0,fist:null,row:rig.joints.filter(j=>new RegExp('^'+s+'Hand(Thumb|Index|Middle|Ring|Pinky)\\d$').test(j.name)).map(j=>({node:j.node,open:j.node.rotationQuaternion.clone()}))}));
 // A free hand's fist, bent out of her bind pose about the line of her knuckles (the retarget gives half-open claws: the warrior's gloves hid it).
 const BENDS={Thumb:[34,30,46],Index:[78,102,62],Middle:[83,104,62],Ring:[86,104,62],Pinky:[86,100,60],...globalThis.RIKA_BENDS},OVER=52,THUMB={off:.16,back:.0,most:[60,50,60],...globalThis.RIKA_THUMB};
 ['Left','Right'].forEach((s,i)=>{const J=n=>rig.joint(s+'Hand'+n);fingers[i].on=1;if(!J('')||!J('Index1')||!J('Pinky1')||!J('Middle2')){fingers[i].free=null;return;}
  const axis=J('Index1').restP.subtract(J('Pinky1').restP).normalize(),way=J('Middle2').restP.subtract(J('Middle1').restP),to=J('Thumb3')?.restP.subtract(J('Index1').restP)??Vector3.Down(),sign=Vector3.Dot(Vector3.Cross(axis,way),to)>0?1:-1,at=new Map(),palm=Vector3.Cross(axis,way).scale(sign).normalize(),along=way.normalizeToNew(),t1=J('Thumb1')?.restP,reach=t1?(J('Thumb4')??J('Thumb3')).restP.subtract(t1):palm,over=Quaternion.RotationAxis(along,(Vector3.Dot(Vector3.Cross(along,reach),palm)>0?1:-1)*OVER*Math.PI/180);
  const turns=new Map();fingers[i].free=fingers[i].row.map(r=>{const j=rig.joints.find(x=>x.node===r.node),[,f,k]=j.name.match(/Hand([A-Z][a-z]+)(\d)$/),up=rig.joints[j.parent],b=BENDS[f]?.[k-1]??0,q0=at.get(up)??Quaternion.Identity(),own=(f!=='Thumb'&&J(f+'1')&&J(f+'3')?(d=>axis.subtract(d.scale(Vector3.Dot(axis,d))).normalize())(J(f+'3').restP.subtract(J(f+'1').restP).normalize()):axis),bend=Quaternion.RotationAxis(own,sign*b*Math.PI/180),turn=(f==='Thumb'&&k==='1'?bend.multiply(over):f==='Thumb'?Quaternion.RotationAxis(Vector3.Cross(reach,palm).normalize(),b*Math.PI/180).multiply(q0):bend.multiply(q0));at.set(j,turn);turns.set(j.name.slice(s.length+4),turn);return Quaternion.Inverse(q0.multiply(up.restQ)).multiply(turn.multiply(j.restQ)).normalize();});
  // the thumb: closed over the second bones of index and middle finger
  const T=['Thumb1','Thumb2','Thumb3','Thumb4'].map(n=>J(n)),where=n=>{let p=J(n+'1').restP.clone();for(const k of [2])p=p.add(J(n+k).restP.subtract(J(n+(k-1)).restP).applyRotationQuaternion(turns.get(n+(k-1))));return p.add(J(n+'3').restP.subtract(J(n+'2').restP).scale(.55).applyRotationQuaternion(turns.get(n+'2')));};
  if(T[0]&&T[1]&&T[2]&&J('Index3')&&J('Middle3')){
   const end=T[3]?.restP??T[2].restP.add(T[2].restP.subtract(T[1].restP).scale(.8)),bone=[T[1].restP.subtract(T[0].restP),T[2].restP.subtract(T[1].restP),end.subtract(T[2].restP)],hand=J('').restP,wide=J('Middle1').restP.subtract(hand).length(),goal=Vector3.Lerp(where('Index'),where('Middle'),.75).add(palm.scale(wide*THUMB.off)).add(along.scale(-wide*THUMB.back)),rel=[Quaternion.Identity(),Quaternion.Identity(),Quaternion.Identity()],most=THUMB.most;
   const run=()=>{const p=[T[0].restP.clone()],q=[];let c=Quaternion.Identity();for(let k=0;k<3;k++){c=c.multiply(rel[k]);q.push(c);p.push(p[k].add(bone[k].applyRotationQuaternion(c)));}return {p,q};};
   for(let n=0;n<40;n++)for(let k=2;k>=0;k--){const {p,q}=run(),a=p[3].subtract(p[k]).normalize(),b=goal.subtract(p[k]).normalize(),up=k?q[k-1]:Quaternion.Identity(),d=new Quaternion();Quaternion.FromUnitVectorsToRef(a,b,d);const step=Quaternion.Slerp(Quaternion.Identity(),d,.35),w=step.multiply(q[k]);let l=Quaternion.Inverse(up).multiply(w).normalize();if(l.w<0)l.scaleInPlace(-1);const ang=2*Math.acos(Math.min(1,l.w));if(ang>most[k]*Math.PI/180)l=Quaternion.Slerp(Quaternion.Identity(),l,most[k]*Math.PI/180/ang);rel[k]=l;}
   const {q}=run();fingers[i].row.forEach((r,n)=>{const k=T.findIndex(t=>t&&t.node===r.node);if(k<0||k>2)return;const up=rig.joints[T[k].parent],q0=k?q[k-1]:Quaternion.Identity();fingers[i].free[n]=Quaternion.Inverse(q0.multiply(up.restQ)).multiply(q[k].multiply(T[k].restQ)).normalize();});}
 });
  // (hers have joints of their own now: a relaxed hand and a loose fist by its own angles)
 ['Left','Right'].forEach((s,i)=>{const open=handTurns(rig,s,HAND.relaxed),fist=handTurns(rig,s,HAND.fist);if(id!=='rika'||!open||!fist)return;for(const r of fingers[i].row)if(open.has(r.node))r.open.copyFrom(open.get(r.node));fingers[i].free=fingers[i].row.map(r=>fist.get(r.node)??r.open);});
 const EASY=.08;// how far a hand at rest is closed
 const F0=new Quaternion(),loosen=(dt,holds,on=null)=>{for(let i=0;i<2;i++){const f=fingers[i],k=1-Math.exp(-dt*14);f.held+=((+holds[i]||0)-f.held)*k;f.on+=((on&&f.free?+!!on[i]:1)-f.on)*k;if(f.held>.995&&f.on>.995&&!f.fist)continue;f.row.forEach((r,n)=>{F0.copyFrom(f.fist?.[n]??r.node.rotationQuaternion);if(f.on<.995)Quaternion.SlerpToRef(f.free[n],F0,f.on,F0);Quaternion.SlerpToRef(r.open,F0,f.held<.005?0:f.held,r.node.rotationQuaternion);r.node.markAsDirty();});}};let time=0,fade=0,span=.16,follow=null,mode='clip',pendingHelpersDt=null;
 const base={moves:id==='rika'&&has('moves.json')?createMoves({rig,clips:readMoves(JSON.parse(text('moves.json')),rig)}):null,w:0,kept:null},grips=[0,1].map(()=>({p:new Vector3(),q:new Quaternion()}));let posed=null;
 root.rotationQuaternion??=new Quaternion();const girdle=id==='rika'&&!globalThis.RIKA_NOGIRDLE?createGirdle({rig}):null,motions=id==='rika'?createMotions({rig,skirt:()=>api.fit}):null,grasp=id==='rika'?createGrasp({rig}):null,sheath=id==='rika'?createSheathRest({rig,meshes:asset.meshes,scale:()=>scale}):null,blade=id==='rika'?createSwordHold({rig,scale:()=>scale}):null,clear=id==='rika'?createHandClear({rig,root,scale:()=>scale,cloth:()=>api.fit}):null,hang=id==='rika'?createHang({rig,root,scale:()=>scale,cloth:()=>api.fit,points:()=>clear.sides}):null;
 const follows=source=>{if(follow?.source!==source)follow={source,from:readRig(source)},follow.retarget=createRetarget(follow.from,rig,{fit:1,hinge:api.hinge??null,grip:api.grip});return follow;};
 let fitted=false;// time standing still (the check pictures, a pause): the skirt stays as it was laid
 const heart=bust?.breathes?rig.joint('Spine2').node:null,H0=new Quaternion();// (what her breath turns the chest by moves the shirt)
 const alive=(dt,still)=>{record.living?.set({look:false,breath:mode==='clip'?1:.5,still});if(heart)H0.copyFrom(heart.rotationQuaternion);api.battle?.update(dt,mode==='take'?fightOf(api.now):fightOf(null));record.living?.update(dt);const breath=heart?bust.breathes(H0,heart.rotationQuaternion):0;record.cloth?.update(dt);if(dt>0||!fitted){fit?.update(dt,scale);fitted=true;}puff?.update(dt);const N=api.now;bust?.update(dt,breath,N?.rollT!=null?1:N?.attackT!=null||N?.strikeT!=null?.4:0);};
 const api={
  // How her fingers lie round a hilt: read once from the warrior's, who has one in her hand at the start.
  closeLike(source){follows(source);readPose(follow.from);follow.retarget.fit=scale;follow.retarget.apply(1,{hands:false,dt:0});fingers[1].grip=fingers[1].row.map(r=>r.node.rotationQuaternion.clone());},get grip2(){return fingers;},
  // Recorded motion under everything: the warrior's hips are led to where hers are in the clip, before belt, sheath and sword are laid on them. `clip`: its name, or null.
  get moves(){return base.moves;},get real(){return base.w;},
  get nativeReady(){
   if(!follow?.over||!(base.w>=.999)||!base.moves||id!=='rika')return false;
   if(follow.carriage&&(follow.carriage.arms[0].free<.999||follow.carriage.arms[1].free<.999||(follow.carriage.w.grab??0)>.001))return false;
   return fingers[0].on<=.005&&fingers[1].on<=.005;
  },
  leave(){blade?.leave();girdle?.leave?.();motions?.leave();sheath?.leave();const k=base.kept;if(!k)return;k.node.rotationQuaternion.copyFrom(k.q);k.node.position.copyFrom(k.p);base.kept=null;},
  lead(dt,source,clip,speed=0,nativePose=false){
   const m=base.moves;if(!m||!follow?.over)return;base.w=Math.max(0,Math.min(1,base.w+(clip?dt/.2:-dt/.28)));if(!(base.w>0)){m.reset();return;}m.update(dt,clip,speed);const k=base.w*base.w*(3-2*base.w),from=follows(source).from,his=from.joint('Hips'),mine=rig.joint('Hips'),up=from.joints[his.parent],grow=his.restP.y?mine.restP.y/his.restP.y:1;
   if(nativePose&&nativeRikaOn()&&k>=1){
    readAncestors(from,his.parent);
    Quaternion.InverseToRef(mine.carry,_aq);m.acc.get(mine).multiplyToRef(_aq,_aq);_aq.normalize();
    m.hips.subtractToRef(mine.restP,_av);_av.scaleInPlace(1/grow).addInPlace(his.restP);
    Quaternion.InverseToRef(up.q,_ainv);
    base.kept={node:his.node,q:his.node.rotationQuaternion.clone(),p:his.node.position.clone()};
    _ainv.multiplyToRef(_aq,his.node.rotationQuaternion);
    _av.subtractInPlace(up.p);_av.rotateByQuaternionToRef(_ainv,his.node.position);his.node.position.scaleInPlace(1/his.above);
    his.node.markAsDirty();nativeRikaCounts.leadSkips++;return;
   }
   readPose(from);const want=m.acc.get(mine).multiply(Quaternion.Inverse(mine.carry)),q=Quaternion.Slerp(his.q,want,k).normalize(),p=Vector3.Lerp(his.p,his.restP.add(m.hips.subtract(mine.restP).scale(1/grow)),k),back=Quaternion.Inverse(up.q);
   base.kept={node:his.node,q:his.node.rotationQuaternion.clone(),p:his.node.position.clone()};his.node.rotationQuaternion.copyFrom(back.multiply(q));his.node.position.copyFrom(p.subtract(up.p).applyRotationQuaternion(back).scale(1/his.above));his.node.markAsDirty();
  },
  id,record,root,rig,motions,girdle,clear,hang,now:null,cape:null,height,scale,bust,puff,fit,limits,get shift(){return follow?.shift;},get carriage(){return follow?.carriage;},get mode(){return mode;},meshes:asset.meshes,
  joint:name=>rig.joint(name)?.node??null,
  show(on){root.setEnabled(on);},
  // On her own feet at a place, facing `yaw`.
  stand(dt,x,y,z,yaw,{look=null}={}){
   girdle?.leave?.();
   if(mode!=='clip'){mode='clip';memory.store();fade=0;}
   time=(time+dt)%length;root.position.copyFromFloats(x,y,z);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,yaw,root.rotationQuaternion);root.scaling.setAll(scale);
   one[0].time=time;record.sampler.sample(one,0,false);
   if(base.moves?.has('ease')){posed??={moves:createMoves({rig,clips:base.moves.clips}),carriage:createCarriage({rig}),how:{mode:'clip',sole:true,real:1,rest:0}};const m=posed.moves,h=rig.joint('Hips');m.update(dt,'ease');m.lay(1);h.node.rotationQuaternion.copyFrom(m.acc.get(h));h.node.position.copyFrom(m.hips);const w=posed.carriage.w;w.clip=w.sole=1;posed.carriage.update(dt,posed.how);if(api.hangOn!==false)hang?.update(hang.sides[0].w?dt:0);loosen(1,[0,0]);}
   girdle?.update(dt);limits?.update({dt});pendingHelpersDt=null;girdle?.helpers(dt);root.computeWorldMatrix(true);record.living?.watch?.(look);alive(dt,false);if(api.clearOn!==false&&clear?.update(dt,[true,true],api.hangOn===false))girdle?.helpers();api.cape?.update(dt);
  },
  // The pose of the warrior's skeleton ({skeletons}), as party-body.js has it for Joachim. carrier: the node her model hangs from; hands: both brought to where hers are.
  take(dt,source,carrier,{hands=true,grip=false,holds=[true,true],carry=null,nativePose=false,deferHelpers=false}={}){
   follows(source);
   if(mode!=='take')mode='take';
   carrier.computeWorldMatrix(true);carrier.getWorldMatrix().decompose(S,Q,P);root.rotationQuaternion.copyFrom(Q);follow.retarget.fit=scale/S.x;root.position.copyFrom(P);root.scaling.setAll(scale);
   const fastNative=nativePose&&nativeRikaOn()&&follow.over&&carry&&id==='rika'&&base.w>=.999&&!carry.hilt&&!holds[0]&&!holds[1]&&base.moves;
   if(fastNative){
    const mine=rig.joint('Hips'),parent=mine.parent<0?null:rig.joints[mine.parent];
    if(parent){
     readAncestors(rig,mine.parent);
     _ainv.copyFrom(parent.q).conjugateInPlace();
     _ainv.multiplyToRef(base.moves.acc.get(mine),mine.node.rotationQuaternion);
     mine.node.rotationQuaternion.normalize();
     base.moves.hips.subtractToRef(parent.p,_av);
     _av.rotateByQuaternionToRef(_ainv,mine.node.position);
     mine.node.position.scaleInPlace(1/mine.above);
    }else{
     mine.node.rotationQuaternion.copyFrom(base.moves.acc.get(mine)).normalize();
     mine.node.position.copyFrom(base.moves.hips);
    }
    mine.node.markAsDirty();
    base.moves.lay(1);
    if(!this.meta?.standin)fingers[1].fist=null;
    const N=api.now,busy=motions&&N?(N.rollT!=null?.72:N.airborne?.6:N.sprinting||N.moving&&N.speed>1.5?.96:N.guard||N.strikeT!=null?.8:EASY):EASY;
    loosen(dt,[holds[0]||api.hands?.[0]||busy,holds[1]||api.hands?.[1]||Math.max(busy,carry.sole?0:.3*base.w)],[holds[0],holds[1]]);
    carry.real=1;carry.grips=null;follow.carriage??=createCarriage({rig,source:follow.from});
    follow.carriage.update(dt,{...carry,holds,move:o=>{Quaternion.RotationAxisToRef(Vector3.UpReadOnly,carry.yaw,Q);o.subtractToRef(shifted,S);S.rotateByQuaternionToRef(Q,S);root.position.addInPlace(S.scaleInPlace(scale));shifted.copyFrom(o);carry.moved(o);}});
    nativeRikaCounts.retargetSkips++;
   }else{
    readPose(follow.from);follow.retarget.apply(1,{hands,dt});
    // The two skeletons are bound standing at other places over their feet: hers is laid over the warrior's hips once, or she would stand a hand's breadth behind the sword and stretch for it.
    if(!follow.over){follow.over=true;const mine=rig.joint('Hips'),his=follow.from.joint('Hips');for(const j of [mine,his])for(const l of [j.node])  {const line=[];for(let n=l;n?.computeWorldMatrix;n=n.parent)line.unshift(n);for(const n of line)n.computeWorldMatrix(true);}
     his.node.getAbsolutePosition().subtractToRef(mine.node.getAbsolutePosition(),S);S.y=0;Quaternion.InverseToRef(root.rotationQuaternion,Q);S.rotateByQuaternionToRef(Q,S);S.scaleInPlace(1/scale);mine.restP.addInPlace(S);follow.shift=S.asArray();follow.retarget.apply(1,{hands,dt});}
    if(!this.meta?.standin)fingers[1].fist=carry?.hilt?fingers[1].grip:null;const N=api.now,busy=motions&&N?(N.rollT!=null?.72:N.airborne?.6:N.sprinting||N.moving&&N.speed>1.5?.96:N.guard||N.strikeT!=null?.8:EASY):EASY;loosen(dt,carry?[holds[0]||api.hands?.[0]||busy,holds[1]||api.hands?.[1]||Math.max(busy,carry.sole?0:.3*base.w)]:holds,carry?[holds[0],holds[1]]:null);if(carry&&id==='rika'){const k=base.w*base.w*(3-2*base.w);if(k>0){readPose(rig);['Left','Right'].forEach((n,i)=>{const h=rig.joint(n+'Hand');grips[i].p.copyFrom(h.p);grips[i].q.copyFrom(h.q);});base.moves.lay(k);}carry.real=k;carry.grips=k>0?grips:null;follow.carriage??=createCarriage({rig,source:follow.from});follow.carriage.update(dt,{...carry,holds,move:o=>{Quaternion.RotationAxisToRef(Vector3.UpReadOnly,carry.yaw,Q);o.subtractToRef(shifted,S);S.rotateByQuaternionToRef(Q,S);root.position.addInPlace(S.scaleInPlace(scale));shifted.copyFrom(o);carry.moved(o);}});}
   }
   if(motions&&api.now&&api.motionsOn!==false)motions.update(dt,api.now);const N1=api.now,free=[0,1].map(i=>!(holds[i]||api.hands?.[i])),still=!!N1&&!N1.moving&&!N1.guard&&N1.strikeT==null&&N1.rollT==null&&!N1.airborne&&!N1.drawing,hung=!!hang&&api.hangOn!==false;api.sees={holds:[...holds],hands:api.hands,hilt:!!carry?.hilt,on:!!carry?.hilt?.on,still,base:base.w};if(hung)hang.update(dt,free.map((v,i)=>v&&still&&!(i===0&&N1.inSheath)));if(api.girdleOn!==false)girdle?.update(dt,api.now);limits?.update({dt,grip:hands&&!!grip?true:[false,!!carry?.hilt?.on]});if(deferHelpers){pendingHelpersDt=dt;}else{pendingHelpersDt=null;girdle?.helpers(dt);}root.computeWorldMatrix(true);record.living?.watch?.(null);alive(dt,false);if(api.clearOn!==false&&clear?.update(dt,[0,1].map(i=>!(holds[i]||api.hands?.[i])),!(hang&&api.hangOn!==false)&&!!api.now&&!api.now.moving&&!api.now.guard&&api.now.strikeT==null&&api.now.rollT==null&&!api.now.airborne&&!api.now.drawing)&&!deferHelpers)girdle?.helpers();
  },
  // Put somewhere else: cloth, breath and chest begin at rest.
  get sheathTurn(){return (sheath?.turn??0)*57.3;},get lies(){return sheath;},
  // as soon as the game has hung the sheath: where it lay on her in the picture before, for all that asks for it from there on
  hangSheath(){if(api.sheathOn!==false)sheath?.before();},
  // after take(): the fingers on the hilt; on: [left, right]
  grasp(dt,sword,on){const N=api.now,what=N?onWay(N):null,led=!!motions?.list.find(m=>m.name==='draw')?.leads?.();if(api.bladeOn!==false&&N)blade?.update(dt,sword,on[1]&&!on[0]&&!N.inSheath&&!N.drawing&&!led&&N.rollT==null,on[1]&&!on[0]&&!N.inSheath,!!on[0],what);if(api.graspOn!==false)grasp?.update(dt,sword,on,scale,what);if(api.sheathOn!==false&&api.now)sheath?.update(dt,N,led);if(api.graspOn!==false)grasp?.last?.(scale,dt);api.collars?.();const hdt=pendingHelpersDt;pendingHelpersDt=null;girdle?.helpers(hdt);api.straps?.update(dt);api.cape?.update(dt);},
  rest(){pendingHelpersDt=null;shifted.setAll(0);api.straps?.rest();clear?.rest();hang?.rest();limits?.rest?.();girdle?.rest();motions?.rest();grasp?.rest();sheath?.rest();blade?.rest();follow?.carriage?.rest();record.cloth?.rest();record.living?.rest();api.battle?.rest();bust?.reset();puff?.reset();fit?.rest();api.cape?.rest();},
 };
 return api;
}
export {SKIRT,TASSET};
