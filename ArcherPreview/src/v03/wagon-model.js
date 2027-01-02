// The story's own wagon (0.3, 2026-11-19): both chapters begin in it. The
// map's placed wagon stays for collision with its meshes hidden.
// Map lifetime: created by the story when the opening map's cast is built and
// disposed with it.
import {Matrix,TransformNode,Quaternion,Vector3} from '@babylonjs/core';
import {loadOwnedModel} from './owned-model.js';
import {attachCharacterOutlines} from '../character-outlines.js';
import {applyMonsterToon} from '../monster-toon.js';
import {createBossPreparation} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {initializeVillageMeshopt} from '../village-meshopt.js';
import {initializeVillageKtx2} from '../village-ktx2.js';
import {figureHeight,lightenCast} from './cast-lighter.js';
import {fastOn} from '../fast-switch.js';

// 2026-12-23 (user: the inside of the wagon and its joints looked crude, and it is the game's first picture): a wagon of
// our own in place of the generated one (covered-wagon-seat-v2.glb and before it stay in the folder). Built and painted by
// scripts/wagon (build.py, paint.py, pack.mjs): every plank, post, bow and sack is a closed part, one painted 2048 sheet,
// one material; its light is kept as vertex colour (painted models take none in the game). Same places as before: bed 1.01,
// bench 1.36, front wall 1.13, footboard .92. Four meshes: the body, the shafts, a pair of wheels with its axle twice.
const MODEL=new URL('./models/covered-wagon-v3.glb',import.meta.url);
// Where the seated driver goes, in the root's frame (heading +Z): his feet on the footboard (y .92),
// the bench top at 1.36, his back at the front wall (z 1.13). hips: the seated clip's hip height over
// the feet for a 1.73 m driver (Sit_Ride, coachman.glb), scaled by the actor's height.
// The map's own copies of the wagons the story brings (data/chapter1.js, chapter2/stage.js PROPS).
export const STORY_WAGONS=Object.freeze(['v03-opening-wagon','v04-spring-wagon','v04-rika-wagon']);
export const WAGON_SEAT=Object.freeze({feet:Object.freeze([0,.94,1.34]),hips:.614,height:1.73});
// The wagon's heading is the root's local +Z. The world is right-handed, so the
// glTF loader does not mirror the model: its front (shafts) needs +PI/2 here
// (-PI/2 put the shafts behind, away from the horse; 2026-11-19 user video).
export const WAGON_MODEL=Object.freeze({turn:Math.PI/2});
// The shafts (2026-11-20, user: with the horse down they stuck out in the air
// over it). Measured on the model in the root's frame: the two poles leave the
// wagon's front at (0, 0.74, 1.17) and end 2.96 m on, 0.38 m higher, 0.92 m
// apart. They hang on a hinge node there; with the horse down the hinge turns
// them so the tips lie on the ground beside the horse's back, whatever the
// wagon does behind them (on its side, half lifted, upright again).
export const WAGON_SHAFTS=Object.freeze({mesh:'wagon_shafts',hinge:[0,.74,1.17],reach:2.96,rise:.38,ahead:4.05,aside:.25,asideTipped:1.1,clear:.06});
const SHAFT_LENGTH=Math.hypot(WAGON_SHAFTS.reach,WAGON_SHAFTS.rise),SHAFT_REST=Math.atan2(WAGON_SHAFTS.rise,WAGON_SHAFTS.reach);
const AXIS=new Vector3(0,0,1),hingeAt=new Vector3(),aimed=new Quaternion(),blended=new Quaternion(),unroll=new Quaternion();
let raiseSign=0;
// Which sign of pitch lifts the local +Z (checked once, handedness-proof).
function pitchUp(){if(!raiseSign){const probe=Vector3.TransformCoordinates(new Vector3(0,0,1),Matrix.RotationYawPitchRoll(0,.3,0));raiseSign=probe.y>0?1:-1;}return raiseSign;}

// The model's outline in the root's frame: per slice along its length, the
// furthest vertex in each of 16 directions across it. The rig sets the tipped
// wagon on the ground with these (wagon-rig.js). Built once at load.
const SLICES=8,AROUND=16;
function outlinePoints(root,meshes){
 const inverse=root.computeWorldMatrix(true).clone().invert(),local=new Matrix(),point=new Vector3(),all=[];
 for(const mesh of meshes){
  const data=mesh.getVerticesData?.('position');if(!data)continue;
  mesh.computeWorldMatrix(true).multiplyToRef(inverse,local);
  for(let i=0;i<data.length;i+=3){Vector3.TransformCoordinatesFromFloatsToRef(data[i],data[i+1],data[i+2],local,point);all.push(point.x,point.y,point.z);}
 }
 if(!all.length)return null;
 let near=Infinity,far=-Infinity;for(let i=2;i<all.length;i+=3){if(all[i]<near)near=all[i];if(all[i]>far)far=all[i];}
 const span=Math.max(1e-6,far-near),best=new Float64Array(SLICES*AROUND).fill(-Infinity),pick=new Int32Array(SLICES*AROUND).fill(-1);
 for(let i=0;i<all.length;i+=3){
  const slice=Math.min(SLICES-1,Math.floor((all[i+2]-near)/span*SLICES));
  for(let d=0;d<AROUND;d+=1){const a=d/AROUND*Math.PI*2,reach=all[i]*Math.cos(a)+all[i+1]*Math.sin(a),k=slice*AROUND+d;if(reach>best[k]){best[k]=reach;pick[k]=i;}}
 }
 const chosen=[...new Set(pick)].filter(i=>i>=0),points=new Float32Array(chosen.length*3);
 chosen.forEach((i,n)=>{points[n*3]=all[i];points[n*3+1]=all[i+1];points[n*3+2]=all[i+2];});
 return points;
}

// The wheels (2026-11-30, user: in the opening they never turned): one mesh per axle, both its wheels round its own origin,
// so the mesh is its own hub. The axle lies along the file's z.
export const WAGON_WHEELS=Object.freeze(['wagon_wheels_front','wagon_wheels_rear']);
function findWheels(meshes){
 const out=[];
 for(const name of WAGON_WHEELS){
  const hub=meshes.find(mesh=>mesh.name===name),data=hub?.getVerticesData?.('position');if(!data)continue;
  let radius=0;for(let i=0;i<data.length;i+=3)radius=Math.max(radius,Math.hypot(data[i],data[i+1]));
  hub.rotationQuaternion=Quaternion.Identity();out.push({hub,radius});
 }
 return out;
}

const initialize=()=>Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);
export function createWagonModel({scene,world=null,wagon,heightAt=()=>0,shadows=null,signal,initializeDecoders=initialize}){
 let disposed=false,container=null,root=null,lighter=null,contact=null,hinge=null,dropped=0,wheels=[],spin=1;const casters=[];
 const ready=(async()=>{
  // The map before it has started them already; if they cannot start, the load below says so.
  await initializeDecoders().catch(()=>{});if(disposed)return null;
  container=await loadOwnedModel(scene,MODEL,{signal});
  if(disposed){container.dispose();container=null;return null;}
  if(signal&&!container.meshes.some(mesh=>mesh.getTotalVertices?.()>0))throw new Error('Opening wagon has no drawable mesh');
  root=new TransformNode('v03-story-wagon',scene);
  const body=new TransformNode('v03-story-wagon-body',scene);body.parent=root;body.rotation.y=WAGON_MODEL.turn;
  for(const node of container.rootNodes)node.parent=body;
  wheels=findWheels(container.meshes);
  for(const mesh of container.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
  // Before the outline shells are added: the model's own vertices only.
  try{contact=outlinePoints(root,container.meshes);}catch(error){console.warn('[MoonForest 0.4] wagon outline points skipped',error);}
  // Painted like the other actors (2026-11-19, user: it had no cartoon shading
  // and no shadow): the monsters' unlit toon material and character bands.
  try{applyMonsterToon(container);for(const mesh of container.meshes){mesh.metadata={...mesh.metadata,characterStyleOverrideGroup:'wolf'};if(mesh.material?.metadata?.moonforestMonsterToon)container.own(mesh.material);}}catch(error){console.warn('[MoonForest 0.4] wagon toon skipped',error);}
  try{attachCharacterOutlines(container,'wolf',{skipBoneProof:true});}catch(error){console.warn('[MoonForest 0.4] wagon outline skipped',error);}
  // Casts on the ground like the wolf (outline hulls excluded); removed on dispose.
  if(shadows)for(const mesh of container.meshes)if(mesh.getTotalVertices?.()>0&&!mesh.metadata?.moonforestOutline&&!/outline/i.test(mesh.name)){shadows.addShadowCaster(mesh,false);casters.push(mesh);}
  // The shafts move on their own node (the outline shell is the mesh's child).
  const shafts=container.meshes.find(mesh=>mesh.name===WAGON_SHAFTS.mesh);
  if(shafts){hinge=new TransformNode('v03-story-wagon-shafts',scene);hinge.parent=root;hinge.position.set(WAGON_SHAFTS.hinge[0],WAGON_SHAFTS.hinge[1],WAGON_SHAFTS.hinge[2]);hinge.rotationQuaternion=Quaternion.Identity();hinge.computeWorldMatrix(true);shafts.setParent(hinge);}
  root.position.set(wagon.x,heightAt(wagon.x,wagon.z),wagon.z);
  root.rotationQuaternion=Quaternion.RotationYawPitchRoll(wagon.yaw??0,0,0);
  if(world?.gameplayV03&&fastOn('foelod')){
   const bodies=container.meshes.filter(m=>m.getTotalVertices?.()&&!m.metadata?.moonforestOutline);
   const h=bodies.length?figureHeight(root,bodies):0;
   if(h>.3)lighter=lightenCast(world,{encounter:{asset:container,actor:root}},h,{key:'story-wagon',cull:false});
  }
  // Which way a wheel turns to roll forward (the wagon's heading is the root's +Z): the bottom of
  // the wheel must move back. Checked once on the posed nodes, handedness-proof.
  // Each wheel's radius in metres (the model's own scale included) turns metres rolled into radians.
  if(wheels.length){
   const w=wheels[0];root.computeWorldMatrix(true);w.hub.computeWorldMatrix(true);
   const before=Vector3.TransformCoordinates(new Vector3(0,-w.radius,0),w.hub.getWorldMatrix());
   w.hub.rotationQuaternion=Quaternion.RotationAxis(Vector3.Forward(),.1);w.hub.computeWorldMatrix(true);
   const after=Vector3.TransformCoordinates(new Vector3(0,-w.radius,0),w.hub.getWorldMatrix());w.hub.rotationQuaternion=Quaternion.Identity();
   const ahead=Vector3.TransformNormal(Vector3.Forward(),root.getWorldMatrix());spin=Vector3.Dot(after.subtract(before),ahead)>0?-1:1;
   for(const wheel of wheels){wheel.hub.computeWorldMatrix(true);const m=wheel.hub.getWorldMatrix();wheel.metres=Vector3.TransformCoordinates(new Vector3(0,wheel.radius,0),m).subtract(m.getTranslation()).length()||wheel.radius;}
  }
  if(!disposed&&!scene?.isDisposed&&container.meshes.some(mesh=>mesh.getTotalVertices?.()>0&&mesh.material)){
   const job=createBossPreparation({label:'opening-wagon',scene,signal,isCurrent:()=>!disposed&&!scene.isDisposed&&!signal?.aborted});
   // Keep the story wagon hidden during async shader warm-up so scene.render() never draws
   // un-warmed meshes on the first frame yield (S23 12-12: 146.1 ms drawSubmissionMs stall).
   root.setEnabled(false);
   try{await prepareModelShaders(container,{preparation:job,shadows,includeInstanceVariants:false,keepPrograms:true});}catch(error){if(disposed||signal?.aborted)return null;console.warn('[MoonForest 0.4] wagon shader warm skipped',error);}
   finally{if(!disposed&&root&&!root.isDisposed?.())root.setEnabled(true);}
  }
  if(disposed){lighter?.dispose();lighter=null;container.dispose();container=null;root?.dispose();root=null;return null;}
  return root;
 })().catch(error=>{if(!disposed)console.warn('[MoonForest 0.4] story wagon unavailable',error);return null;});
 return {
  ready,
  get root(){return root;},
  get contact(){return contact;},
  get wheels(){return wheels.length;},
  get wheelRadii(){return wheels.map(w=>w.metres??w.radius);},
  // Turns the wheels for the distance the wagon has rolled (metres); a few quaternion writes.
  roll(distance){
   if(!wheels.length||!Number.isFinite(distance))return;
   for(const w of wheels)Quaternion.RotationAxisToRef(AXIS,spin*distance/(w.metres??w.radius),w.hub.rotationQuaternion);
  },
  // weight 0: fixed to the wagon (standing in harness) .. 1: tips on the
  // ground beside the fallen horse. tip: the wagon's own tip (0..1); side: the
  // side it falls to (the horse's back lies that way). Called per frame while
  // the horse is down; a few quaternion operations, nothing allocated.
  dropShafts(weight,tip=0,side=-1){
   if(!hinge||!root)return;
   if(!(weight>0)){if(dropped){dropped=0;hinge.rotationQuaternion.set(0,0,0,1);}return;}
   dropped=weight;
   const yaw=wagon.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw),S=WAGON_SHAFTS,aside=side*(S.aside+S.asideTipped*Math.max(0,Math.min(1,tip)));
   const gx=wagon.x+fx*S.ahead+rx*aside,gz=wagon.z+fz*S.ahead+rz*aside;
   root.computeWorldMatrix(true);Vector3.TransformCoordinatesFromFloatsToRef(S.hinge[0],S.hinge[1],S.hinge[2],root.getWorldMatrix(),hingeAt);
   const heading=Math.atan2(gx-hingeAt.x,gz-hingeAt.z),drop=Math.max(-.95,Math.min(.95,(heightAt(gx,gz)+S.clear-hingeAt.y)/SHAFT_LENGTH));
   Quaternion.RotationYawPitchRollToRef(heading,pitchUp()*(Math.asin(drop)-SHAFT_REST),0,aimed);
   Quaternion.SlerpToRef(root.rotationQuaternion,aimed,Math.min(1,weight),blended);
   // local = parent^-1 * world
   root.rotationQuaternion.conjugateToRef(unroll);unroll.multiplyToRef(blended,hinge.rotationQuaternion);
  },
  dispose(){
   disposed=true;contact=null;hinge=null;wheels=[];lighter?.dispose();lighter=null;for(const mesh of casters.splice(0))try{shadows?.removeShadowCaster(mesh,false);}catch{}
   // Meshes, outline shells, loader materials and the toon copies all go with the model.
   if(container){container.dispose();container=null;}
   root?.dispose();root=null;
  },
 };
}
