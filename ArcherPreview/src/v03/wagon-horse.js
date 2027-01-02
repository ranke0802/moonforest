// The driver's wagon horse (0.3). Since 2026-11-19 evening a rigged model
// (wagon-horse-rig.glb, rigged and animated in Blender after the wolf rig's
// layout, re-fitted to the horse): Horse_Idle, Horse_Gallop (transverse
// gallop footfalls), Horse_Nervous (head tosses, side-steps, pawing) and
// Horse_Rear. It stands between the wagon's shafts in its harness; play()
// cross-fades between the clips.
import {Quaternion,TransformNode,Vector3} from '@babylonjs/core';
import {loadOwnedModel} from './owned-model.js';
import {attachCharacterOutlines} from '../character-outlines.js';
import {HorseCoat} from './horse-coat.js';
import {applyMonsterToon} from '../monster-toon.js';
import {createBossPreparation} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {createWagonReins} from './wagon-reins.js';
import {prepareShadowFade,shadowFadeAttribute} from '../village-shadow-fade.js';
import {lightenCast} from './cast-lighter.js';
import {fastOn} from '../fast-switch.js';

const MODEL=new URL('./models/wagon-horse-rig.glb',import.meta.url);
// Model units: 87 tall (ear tips), 98 long, feet at y=0, head toward +z.
// The wagon's heading is its root's local +Z; the horse stands 3.55 m out along it.
export const WAGON_HORSE=Object.freeze({height:2.05,ahead:3.55,side:0,turn:0,fade:.25});
export const HORSE_CLIPS=Object.freeze(['Horse_Idle','Horse_Walk','Horse_Gallop','Horse_Nervous','Horse_Rear','Horse_Fall','Horse_Down','Horse_GetUp']);
// Played once, holding the last frame.
const ONCE=new Set(['Horse_Rear','Horse_Fall','Horse_GetUp']);
// Down but alive (2026-11-20, user: it lay dead still): quick shallow breaths
// in the chest, the head coming off the ground now and then, a leg twitching.
// Set over the Horse_Down clip each frame it plays: a chest scale and four
// bones tipped a little, nothing allocated. [bone, its child joint, lift, kick]
const STIR=Object.freeze({breath:.018,breathRate:3.6,liftRate:.52,kickRate:1.7,bones:[['neck1','neck2',.1,0],['neck2','head',.17,0],['fcan.L','fhoof.L',0,.07],['hcan.R','hhoof.R',0,.05]]});
// Lame on the near foreleg (user 2026-12-25: her light went to herself, and nothing showed that the horse was hurt at all; 2026-12-26: the
// bent leg was a hot pipe). Standing he rests it on the tip of the hoof, bears nothing on it, hangs his head, and now and then takes it
// off the ground; walking he comes down on it late and takes it off early, and his head goes up while it bears him, down onto the sound
// one. Healed (mend) he sets it down, lifts his head once, and his outline is lit meanwhile (character-aura.js). Over the clips, as STIR
// is over Horse_Down. Degrees about the horse's own cross axis: fore, the forearm forward; knee, folded to the back; toe, the fetlock.
const LAME=Object.freeze({
 rest:Object.freeze({fore:20,knee:42,toe:25}),up:Object.freeze({fore:24,knee:60,toe:33}),every:3.4,hang:6,
 // Shares of the walk's cycle: the foot of the sound walk is on the ground from .27 to .84, of the lame one from .38 to .68.
 late:Object.freeze({from:.14,on:.24,off:.30,to:.38,fore:16,knee:28,toe:0}),early:Object.freeze({from:.65,on:.75,off:.84,to:.97,fore:14,knee:36,toe:10}),nod:6,nodAt:.53,walkHang:3,
 proud:13,on:1.6,off:1.9,light:2.1,rise:.55,lift:1.7});
// It waits by the water (graze, 2026-12-30): its head down in the reeds, nibbling, and up again now and then to look about. Lower the neck of this model does not go without a hump on its withers (seen in
// drawings of it: 48 degrees at its foot, 70 were too many), so it does not drink. Degrees about its cross axis; down, up: seconds; on: how fast it goes there; nod, rate: the small movement of the eating.
const GRAZE=Object.freeze({neck:48,neck2:10,head:-32,down:8.5,up:3.4,on:.62,nod:3.4,rate:5.3});
// The joints that are a block of their own (scripts/cast-rig/horse-joints.py) turn half as far as the bone below them.
const BLOCKS=Object.freeze([['knee','fcan'],['fet','fhoof'],['hock','hcan'],['hfet','hhoof']]);
const TURN=Math.PI/180,ramp=(a,b,x)=>{const t=x<=a?0:x>=b?1:(x-a)/(b-a);return t*t*(3-2*t);};
const from=new Vector3(),to=new Vector3(),across=new Vector3(),turn=new Quaternion(),world=new Quaternion(),parentWorld=new Quaternion();
// Tips a bone so its joint points (dx,dy,dz) further that way (world units on the unit direction).
function nudge(bone,child,dx,dy,dz){
 bone.computeWorldMatrix(true);child.computeWorldMatrix(true);
 child.absolutePosition.subtractToRef(bone.absolutePosition,from);if(from.lengthSquared()<1e-10||!bone.parent||!bone.rotationQuaternion)return;
 from.normalize();to.set(from.x+dx,from.y+dy,from.z+dz).normalize();Quaternion.FromUnitVectorsToRef(from,to,turn);
 bone.parent.absoluteRotationQuaternion.conjugateToRef(parentWorld);turn.multiplyToRef(bone.absoluteRotationQuaternion,world);parentWorld.multiplyToRef(world,bone.rotationQuaternion);
}
// Turns a bone about a world axis.
function swing(bone,axis,angle){
 if(Math.abs(angle)<1e-5||!bone.parent||!bone.rotationQuaternion)return;bone.computeWorldMatrix(true);Quaternion.RotationAxisToRef(axis,angle,turn);
 bone.parent.absoluteRotationQuaternion.conjugateToRef(parentWorld);turn.multiplyToRef(bone.absoluteRotationQuaternion,world);parentWorld.multiplyToRef(world,bone.rotationQuaternion);
}

// Barycentric seat on the shipped back triangle 4456/4457/4458 at x=z=0.
// Each row is that triangle's weighted bind-local contact point for one joint.
const saddleJoints=[
 ['chest',.7104791,-.00478,3.60453,-4.30153],
 ['spine',.2525823,.02670,19.97983,-4.73213],
 ['scap.R',.0175231,4.54028,-5.63419,7.32146],
 ['scap.L',.0194156,-4.78952,-5.74710,7.47608]
];
// Babylon resets these SmartArrays by shortening their logical count. A
// dismounted horse can still occupy the previous frame's entries indefinitely.
function forgetMountNodes(list,owned){
 if(!list)return;
 for(let i=list.data.length-1;i>=0;i--){
  if(!owned.has(list.data[i]))continue;
  if(i<list.length){list.data.copyWithin(i,i+1,list.length);list.data[--list.length]=null;}
  else list.data[i]=null;
 }
}
export function createWagonHorse({scene,world=null,heightAt=()=>0,wagon,shadows=null,mounted=false,initialOpacity=1,signal}){
 let disposed=false,container=null,root=null,observer=null,reins=null,lighter=null,chest=null,stirTime=0,breathing=false;const casters=[],stirBones=[],blocks=[];
 let lameWant=false,mended=false,lame=0,lameTime=0,since=-1,leg=null,nape=null,grazes=false,bowed=0,fed=0;const aura={strength:0,phase:0};
 const groups=new Map();let current=null,previous=null,fade=0,wanted='Horse_Idle';
 const loadController=mounted?new AbortController():null,saddle=[];
 const fadingMeshes=[],fadingCasters=[];
 let coatPaint=null;
 let opacity=Math.min(1,Math.max(0,initialOpacity));
 function setOpacity(value){
  value=Math.min(1,Math.max(0,value));
  if(value===opacity)return;
  opacity=value;
  const visible=value>0;
  for(const mesh of fadingMeshes){mesh.visibility=value;mesh.isVisible=visible;}
  for(const mesh of fadingCasters)mesh.instancedBuffers[shadowFadeAttribute]=value;
  lighter?.entire(value<1);
 }
 function start(name,{loop=true}={}){
  const group=groups.get(name);wanted=name;if(!group||group===current)return;
  if(previous&&previous!==current)previous.stop();
  previous=current;current=group;fade=0;
  // A clip playing alone is written straight to the bones (weight -1). At weight 1 Babylon blends each of the
  // 87 channels through a holder object it makes every frame: 40.3 KB a frame against 11.6 KB (PC, plains,
  // 2026-12-03, the fallen horse; the ridden horse is this same object).
  group.start(loop,1,group.from,group.to,false);group.speedRatio=1;group.setWeightForAllAnimatables(previous?0:-1);
  if(!previous)fade=1;
 }
 const ready=(async()=>{
  container=await loadOwnedModel(scene,MODEL,{signal:loadController?.signal??signal});
  if(disposed){container.dispose();container=null;return null;}
  if(signal&&!container.meshes.some(mesh=>mesh.getTotalVertices?.()>0))throw new Error('Opening horse has no drawable mesh');
  root=new TransformNode('v03-wagon-horse',scene);
  const s=WAGON_HORSE.height/87;
  const body=new TransformNode('v03-wagon-horse-body',scene);body.parent=root;
  for(const node of container.rootNodes)node.parent=body;
  body.scaling.setAll(s);body.rotation.y=WAGON_HORSE.turn;
  for(const group of container.animationGroups){group.stop();groups.set(group.name,group);}
  const node=name=>container.transformNodes.find(row=>row.name===name)??null;
  if(mounted)for(const [name,weight,x,y,z] of saddleJoints){const bone=node(name);if(bone)saddle.push({bone,weight,x,y,z});}
  chest=node('chest');for(const row of STIR.bones){const bone=node(row[0]),child=node(row[1]);if(bone&&child)stirBones.push({bone,child,lift:row[2],kick:row[3]});}
  for(const [name,below] of BLOCKS)for(const side of ['.L','.R']){const joint=node(name+side),bone=node(below+side);if(joint?.rotationQuaternion&&bone?.rotationQuaternion)blocks.push({q:joint.rotationQuaternion,rest:joint.rotationQuaternion.clone(),bone});}
  if(mounted){const neck=node('neck1'),neck2=node('neck2'),head=node('head');if(neck&&neck2&&head)nape={neck,neck2,head};}
  if(!mounted){const fore=node('fore.L'),can=node('fcan.L'),hoof=node('fhoof.L'),neck=node('neck1'),neck2=node('neck2'),head=node('head');if(fore&&can&&hoof&&neck&&neck2&&head)leg={fore,can,hoof,neck,neck2,head};}
  for(const mesh of container.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
  // The outdoor shadow map already has ordered coverage for a fractional
  // shadow. Keep its depth pass on the source material's opaque queue even
  // while the camera draws the translucent paint, using the same skinned mesh.
  if(mounted&&shadows?.customShaderOptions?.shaderName==='moonforestShadowFade'){
   for(const mesh of container.meshes){
    if(!mesh.getTotalVertices()||mesh.name==='harness'||!mesh.material)continue;
    prepareShadowFade(mesh);mesh.instancedBuffers[shadowFadeAttribute]=opacity;
    shadows.getShadowMap().setMaterialForRendering(mesh,mesh.material);fadingCasters.push(mesh);
   }
  }
  // Painted like the other actors (2026-11-19, user: it had no cartoon shading
  // and no shadow): the monsters' unlit toon material and character bands.
  try{applyMonsterToon(container);for(const mesh of container.meshes){mesh.metadata={...mesh.metadata,characterStyleOverrideGroup:'wolf'};if(mesh.material?.metadata?.moonforestMonsterToon)container.own(mesh.material);}}catch(error){console.warn('[MoonForest 0.4] horse toon skipped',error);}
  try{attachCharacterOutlines(container,'wolf',{skipBoneProof:true});}catch(error){console.warn('[MoonForest 0.4] horse outline skipped',error);}
  if(leg)for(const mesh of container.meshes)if(mesh.getTotalVertices?.())(mesh.metadata??={}).aura=aura;
  if(mounted)for(const mesh of container.meshes){
   if(mesh.name==='harness'||mesh.name.startsWith('harness /')){mesh.setEnabled(false);continue;}
   if(!mesh.getTotalVertices())continue;
   // The imported glTF OPAQUE flag takes precedence over mesh.visibility.
   // The personal horse owns this painted material. Its original opaque draw
   // returns at visibility 1; the outline already binds its own visibility.
   if(mesh.material?.metadata?.moonforestMonsterToon&&mesh.material.transparencyMode===0){
    mesh.material.transparencyMode=null;mesh.material.forceDepthWrite=true;
   }
   if(mesh.name==='wagon_horse'&&mesh.material?.metadata?.moonforestMonsterToon)coatPaint=new HorseCoat(mesh.material);
   if(!mesh.metadata?.moonforestOutline)mesh.metadata={...mesh.metadata,moonforestAlphaWarm:true};
   fadingMeshes.push(mesh);mesh.visibility=opacity;mesh.isVisible=opacity>0;
  }
  // Casts on the ground like the wolf (outline hulls excluded); removed on dispose.
  if(shadows)for(const mesh of container.meshes)if(mesh.isEnabled(false)&&mesh.getTotalVertices?.()>0&&!mesh.metadata?.moonforestOutline&&!/outline/i.test(mesh.name)){shadows.addShadowCaster(mesh,false);casters.push(mesh);}
  const yaw=wagon.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw),ahead=wagon.exact?0:WAGON_HORSE.ahead;
  const x=wagon.x+fx*ahead,z=wagon.z+fz*ahead;
  root.position=new Vector3(x,heightAt(x,z),z);root.rotation.y=yaw;
  root.computeWorldMatrix(true);
  if(world?.gameplayV03&&fastOn('foelod')){
   lighter=lightenCast(world,{encounter:{asset:container,actor:root}},WAGON_HORSE.height,{key:mounted?'riding-horse':'wagon-horse',cull:false});
   if(mounted&&opacity<1)lighter.entire(true);
  }
  start(wanted,{loop:!ONCE.has(wanted)});
  // The bridle and the driver's reins (wagon-reins.js); the ridden horse has its own (riding-reins.js).
  if(!mounted)try{reins=createWagonReins({scene,root,nodes:container.transformNodes,like:container.meshes.find(mesh=>mesh.name==='harness'),heightAt});}catch(error){console.warn('[MoonForest 0.4] wagon reins skipped',error);}
  const warmMeshes=container.meshes.filter(mesh=>mesh.isEnabled(false)&&mesh.getTotalVertices?.()>0&&mesh.material);if(reins)warmMeshes.push(reins.mesh);
  if(!disposed&&!scene?.isDisposed&&warmMeshes.length){
   const warmSignal=loadController?.signal??signal;
   const job=createBossPreparation({label:mounted?'riding-horse':'opening-horse',scene,signal:warmSignal,isCurrent:()=>!disposed&&!scene.isDisposed&&!warmSignal?.aborted});
   if(mounted)for(const mesh of fadingMeshes)mesh.isVisible=false;
   try{await prepareModelShaders({meshes:warmMeshes},{preparation:job,shadows,includeInstanceVariants:false,keepPrograms:true});}catch(error){if(disposed||warmSignal?.aborted)return null;console.warn('[MoonForest 0.4] horse shader warm skipped',error);}
   finally{if(!disposed&&mounted)for(const mesh of fadingMeshes)mesh.isVisible=opacity>0;}
  }
  if(disposed){lighter?.dispose();lighter=null;reins?.dispose();reins=null;container.dispose();container=null;root?.dispose();root=null;return null;}
  observer=scene.onBeforeRenderObservable.add(()=>{
   const dt=Math.min(.1,scene.getEngine().getDeltaTime()/1000);
   if(current&&fade<1){
    fade=Math.min(1,fade+dt/WAGON_HORSE.fade);
    current.setWeightForAllAnimatables(fade);previous?.setWeightForAllAnimatables(1-fade);
    if(fade>=1){if(previous){previous.stop();previous=null;}current.setWeightForAllAnimatables(-1);}
   }
   // Lying on the ground: breathing and stirring over the clip.
   if(wanted==='Horse_Down'&&current&&fade>=1){
    stirTime+=dt;const lift=Math.max(0,Math.sin(stirTime*STIR.liftRate)),kick=Math.max(0,Math.sin(stirTime*STIR.kickRate+1.3)),head=lift*lift*lift*lift,jerk=kick*kick*kick*kick*kick*kick*kick*kick;
    if(chest){chest.scaling.setAll(1+STIR.breath*Math.sin(stirTime*STIR.breathRate));breathing=true;}
    const side=Math.cos(root.rotation.y),ahead=-Math.sin(root.rotation.y);
    for(const row of stirBones)nudge(row.bone,row.child,side*row.kick*jerk,row.lift*head+row.kick*jerk*.4,ahead*row.kick*jerk);
   }else if(breathing){breathing=false;chest?.scaling.setAll(1);}
   if(leg&&(lameWant&&!mended||lame>0||since>=0))limp(dt);
   if(nape&&(grazes||bowed>0))feed(dt);
   settle();
  });
  return root;
 })().catch(error=>{if(!disposed)console.warn('[MoonForest 0.4] wagon horse unavailable',error);return null;});
 // Every knee, hock and fetlock halfway between the two bones it joins, whatever has moved them this frame.
 function settle(){
  for(let i=0;i<blocks.length;i++){
   const {q,rest,bone}=blocks[i],b=bone.rotationQuaternion,s=rest.x*b.x+rest.y*b.y+rest.z*b.z+rest.w*b.w<0?-1:1,x=rest.x+b.x*s,y=rest.y+b.y*s,z=rest.z+b.z*s,w=rest.w+b.w*s,n=1/Math.sqrt(x*x+y*y+z*z+w*w);
   q.copyFromFloats(x*n,y*n,z*n,w*n);
  }
 }
 // How much of what is seen is this clip.
 const share=name=>{const group=groups.get(name);return !group?0:group===current?fade:group===previous?1-fade:0;};
 // Its head goes down to what grows there, and comes up again.
 function feed(dt){
  fed+=dt;const down=grazes&&wanted==='Horse_Idle'&&fed%(GRAZE.down+GRAZE.up)<GRAZE.down;bowed=down?Math.min(1,bowed+dt*GRAZE.on):Math.max(0,bowed-dt*GRAZE.on*(wanted==='Horse_Idle'?1:3));if(bowed<=0)return;
  const k=ramp(0,1,bowed),nod=k*k*GRAZE.nod*Math.sin(fed*GRAZE.rate)*Math.max(0,Math.sin(fed*1.1));across.copyFromFloats(-Math.cos(root.rotation.y),0,Math.sin(root.rotation.y));
  swing(nape.neck,across,-k*GRAZE.neck*TURN);swing(nape.neck2,across,-k*GRAZE.neck2*TURN);swing(nape.head,across,-(k*GRAZE.head+nod)*TURN);
 }
 // The foot he will not stand on, and what is seen as it heals. Nothing runs on a sound horse.
 function limp(dt){
  const stands=wanted==='Horse_Idle',walks=wanted==='Horse_Walk';lameTime+=dt;
  if(since>=0){since+=dt;const u=since/LAME.light;aura.strength=u>=1?0:u<.14?u/.14:(1-u)*(1-u)*1.35;aura.phase=(aura.phase+dt*2.6)%(Math.PI*2);}
  const hurt=lameWant&&!mended&&(stands||walks)||mended&&stands&&since>=0&&since<LAME.rise;lame=hurt?Math.min(1,lame+dt*LAME.on):Math.max(0,lame-dt*LAME.off);
  const lifted=since-LAME.rise,up=mended&&lifted>0&&lifted<LAME.lift?Math.sin(Math.PI*lifted/LAME.lift)**2*LAME.proud:0;
  if(mended&&since>=Math.max(LAME.light,LAME.rise+LAME.lift)&&lame<=0){since=-1;aura.strength=0;}
  if(!stands&&lame<=0)return;
  const k=ramp(0,1,lame),idle=k*share('Horse_Idle'),walk=k*share('Horse_Walk');let fore=0,knee=0,toe=0,neck=up;
  if(idle>0){
   const wave=Math.max(0,Math.sin(lameTime/LAME.every*Math.PI*2)),t=wave*wave,{rest,up:high}=LAME;
   fore+=idle*(rest.fore+(high.fore-rest.fore)*t);knee+=idle*(rest.knee+(high.knee-rest.knee)*t);toe+=idle*(rest.toe+(high.toe-rest.toe)*t);neck-=idle*LAME.hang;
  }
  const clip=walk>0?groups.get('Horse_Walk'):null,frame=clip?.animatables[0]?.masterFrame;
  if(frame!==undefined){
   const p=(frame-clip.from)/(clip.to-clip.from),{late,early}=LAME,a=walk*ramp(late.from,late.on,p)*(1-ramp(late.off,late.to,p)),b=walk*ramp(early.from,early.on,p)*(1-ramp(early.off,early.to,p));
   fore+=a*late.fore+b*early.fore;knee+=a*late.knee+b*early.knee;toe+=a*late.toe+b*early.toe;neck+=walk*(LAME.nod*Math.cos((p-LAME.nodAt)*Math.PI*2)-LAME.walkHang);
  }
  // About the axis that carries what hangs down forward.
  across.copyFromFloats(-Math.cos(root.rotation.y),0,Math.sin(root.rotation.y));
  swing(leg.fore,across,fore*TURN);swing(leg.can,across,-knee*TURN);swing(leg.hoof,across,-toe*TURN);swing(leg.neck,across,neck*TURN);swing(leg.neck2,across,neck*.6*TURN);
 }
 return {
  ready,
  get root(){return root;},
  // lame(true): while the story has him so; lame(false) also forgets that he was healed.
  lame(on){on=on===true;if(on===lameWant)return;lameWant=on;if(!on)mended=false;},
  // graze(true): it stands there for a while and eats what grows before it. At once: it is found so, not seen to begin.
  graze(on){on=on===true;if(on===grazes)return;grazes=on;if(on){bowed=1;fed=0;}},get grazing(){return bowed;},
  // Her light has reached the leg.
  mend(){if(!leg||mended)return;mended=true;since=0;},
  get mending(){return since>=0;},get limping(){return lame;},
  // The place on the leg the light goes to (above the fetlock); false: he is not there yet.
  wound(out){if(!leg||!root||disposed)return false;leg.can.computeWorldMatrix(true);leg.hoof.computeWorldMatrix(true);const a=leg.can.absolutePosition,b=leg.hoof.absolutePosition;out.x=a.x+(b.x-a.x)*.45;out.y=a.y+(b.y-a.y)*.45;out.z=a.z+(b.z-a.z)*.45;return true;},
  get clip(){return wanted;},get reins(){return reins;},
  setOpacity,
  setCoat(value){coatPaint?.setCoat(value);},
  saddleContactToRef(out){
   if(saddle.length!==saddleJoints.length)return false;
   root.markAsDirty();
   out.set(0,0,0);
   for(const s of saddle){
    const m=s.bone.computeWorldMatrix().m;
    out.x+=s.weight*(s.x*m[0]+s.y*m[4]+s.z*m[8]+m[12]);
    out.y+=s.weight*(s.x*m[1]+s.y*m[5]+s.z*m[9]+m[13]);
    out.z+=s.weight*(s.x*m[2]+s.y*m[6]+s.z*m[10]+m[14]);
   }
   return true;
  },
  // Cross-fades to a clip (Horse_Rear plays once and holds its last frame).
  play(name){if(name===wanted&&current)return;if(!groups.size){wanted=name;return;}start(name,{loop:!ONCE.has(name)});},
  // Playback rate of the current clip (the walk follows the wagon's speed).
  speed(rate){if(current&&Math.abs(current.speedRatio-rate)>.02)current.speedRatio=rate;},
  // Moves the horse (story ride); y follows the ground.
  place(x,z,yaw){if(!root)return;root.position.set(x,heightAt(x,z),z);root.rotation.y=yaw;},
  dispose(){
   disposed=true;coatPaint=null;loadController?.abort();saddle.length=fadingMeshes.length=fadingCasters.length=0;
   for(const mesh of casters)try{shadows?.removeShadowCaster(mesh,false);}catch{}
   casters.length=0;lighter?.dispose();lighter=null;reins?.dispose();reins=null;
   if(observer){scene.onBeforeRenderObservable.remove(observer);observer=null;}
   for(const group of groups.values())group.stop();groups.clear();current=previous=null;chest=null;leg=nape=null;stirBones.length=blocks.length=0;
   // Meshes, outline shells, clips, loader materials and the toon copies all go with the model.
   if(container){
    if(mounted){
     const owned=new Set([...container.meshes,...container.transformNodes]);
     for(const renderer of scene.objectRenderers)forgetMountNodes(renderer.getActiveMeshes(),owned);
     forgetMountNodes(scene._registeredForLateAnimationBindings,owned);
    }
    container.dispose();container=null;
   }
   root?.dispose();root=null;
  },
 };
}
