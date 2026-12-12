// The story's own opening wagon (0.3, 2026-11-19): the covered wagon with a
// pair of shafts (covered-wagon-shafts.glb, made in Blender from the source
// FBX: the single centre pole removed, two shafts and a cross bar added). The
// map's placed wagon stays for collision with its meshes hidden.
// Map lifetime: created by the story when the opening map's cast is built and
// disposed with it.
import {Matrix,Mesh,TransformNode,Quaternion,Vector3,VertexData} from '@babylonjs/core';
import {loadOwnedModel} from './owned-model.js';
import {attachCharacterOutlines} from '../character-outlines.js';
import {applyMonsterToon} from '../monster-toon.js';
import {createBossPreparation} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';

// 2026-12-02 (user: the driver stood on the wagon): covered-wagon-shafts.glb with a driver's bench,
// its side boards and a footboard added in front of the front wall (84 triangles, the wagon's own
// atlas: a plain wood patch), built by the 2026-12-02 seat script; the wagon's shape is unchanged.
// 2026-12-08 (user: the wood inside looked smeared with the canopy's colour): -v2 gives the canopy's
// hem roll and the flaps hanging inside the bed (269 triangles over the rails) their own vertices
// mapped onto a clean wood patch of the same atlas. Same geometry and texture; the original stays.
const MODEL=new URL('./models/covered-wagon-seat-v2.glb',import.meta.url);
// Where the seated driver goes, in the root's frame (heading +Z): his feet on the footboard (y .92),
// the bench top at 1.36, his back at the front wall (z 1.13). hips: the seated clip's hip height over
// the feet for a 1.73 m driver (Sit_Ride, coachman.glb), scaled by the actor's height.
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
export const WAGON_SHAFTS=Object.freeze({mesh:'covered_wagon_primitive1',hinge:[0,.74,1.17],reach:2.96,rise:.38,ahead:4.05,aside:.25,asideTipped:1.1,clear:.06});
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

// The wheels (2026-11-30, user: in the opening they never turned). The model is one body mesh, so at
// load the wheel parts are cut out of it into one mesh per axle that spins on its hub: a rim is a
// side part (|z| beyond SIDE) about as wide as it is tall and at least RIM across; with it go the
// side parts whose every vertex lies inside its circle (hub, spokes, caps) and the parts lying on
// its axis (the axle: every vertex within AXLE of the hub line). Measured on covered-wagon-shafts.glb:
// front rims r 0.57 at x -0.51, rear r 0.65 at x 1.87 (model units, metres). The first cut (by
// bounding boxes) left the rims fixed and turned the under-bed brackets through the floor
// (2026-11-30, user). Done once per load on ~4.5k triangles; the cut meshes share the body's material.
const WHEEL=Object.freeze({side:.85,rim:.9,square:.25,slack:.03,axle:.13});
function cutWheels(container,body){
 const positions=body.getVerticesData('position'),indices=body.getIndices();if(!positions||!indices)return [];
 const kinds=body.getVerticesDataKinds(),count=positions.length/3,weld=new Int32Array(count),seen=new Map();
 for(let i=0;i<count;i++){const key=Math.round(positions[i*3]*1e4)+','+Math.round(positions[i*3+1]*1e4)+','+Math.round(positions[i*3+2]*1e4);let id=seen.get(key);if(id===undefined){id=seen.size;seen.set(key,id);}weld[i]=id;}
 const parent=new Int32Array(seen.size).map((_,i)=>i),find=a=>{while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a];}return a;};
 for(let t=0;t<indices.length;t+=3){const a=find(weld[indices[t]]);parent[find(weld[indices[t+1]])]=a;parent[find(weld[indices[t+2]])]=a;}
 const parts=new Map();
 for(let t=0;t<indices.length;t+=3){
  const id=find(weld[indices[t]]);let part=parts.get(id);if(!part){part={tris:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};parts.set(id,part);}
  part.tris.push(t);for(let k=0;k<3;k++){const v=indices[t+k]*3;for(let c=0;c<3;c++){const x=positions[v+c];if(x<part.min[c])part.min[c]=x;if(x>part.max[c])part.max[c]=x;}}
 }
 // The farthest vertex of a part from a hub line (x,y), in the wheel's plane.
 const reach=(part,x,y)=>{let far=0;for(const t of part.tris)for(let k=0;k<3;k++){const v=indices[t+k]*3,d=Math.hypot(positions[v]-x,positions[v+1]-y);if(d>far)far=d;}return far;};
 const rims=[];
 for(const part of parts.values()){
  const w=part.max[0]-part.min[0],h=part.max[1]-part.min[1],zc=(part.max[2]+part.min[2])/2;
  if(Math.abs(zc)>WHEEL.side&&Math.min(w,h)>WHEEL.rim&&Math.abs(w-h)<WHEEL.square*Math.max(w,h))rims.push({x:(part.max[0]+part.min[0])/2,y:(part.max[1]+part.min[1])/2,r:Math.max(w,h)/2});
 }
 // One axle per wheel pair (the two rims at about the same x).
 const axles=[];for(const rim of rims){const same=axles.find(a=>Math.abs(a.x-rim.x)<.2);if(same){same.r=Math.max(same.r,rim.r);}else axles.push({...rim,tris:[]});}
 if(!axles.length)return [];
 const keep=[];
 for(const part of parts.values()){
  const zc=(part.max[2]+part.min[2])/2;
  const axle=axles.find(a=>{const far=reach(part,a.x,a.y);return Math.abs(zc)>WHEEL.side?far<=a.r+WHEEL.slack:far<=WHEEL.axle;});
  if(axle)axle.tris.push(...part.tris);else keep.push(...part.tris);
 }
 const out=[];
 for(const axle of axles){
  if(!axle.tris.length)continue;
  const map=new Map(),data=new VertexData(),local=[];
  for(const t of axle.tris)for(let k=0;k<3;k++){const v=indices[t+k];let n=map.get(v);if(n===undefined){n=map.size;map.set(v,n);}local.push(n);}
  for(const kind of kinds){const source=body.getVerticesData(kind),size=source.length/count,values=new Float32Array(map.size*size);for(const [v,n] of map)for(let c=0;c<size;c++)values[n*size+c]=source[v*size+c];data.set(values,kind);}
  data.indices=local;
  // hub (the spin node) > wheel mesh, in the body mesh's own frame.
  const frame=new TransformNode(body.name+'-wheel-frame-'+out.length,body.getScene());frame.parent=body.parent;frame.position.copyFrom(body.position);frame.scaling.copyFrom(body.scaling);
  frame.rotationQuaternion=body.rotationQuaternion?.clone()??Quaternion.FromEulerVector(body.rotation);
  const hub=new TransformNode(body.name+'-wheel-hub-'+out.length,body.getScene());hub.parent=frame;hub.position.set(axle.x,axle.y,0);hub.rotationQuaternion=Quaternion.Identity();
  const mesh=new Mesh(body.name+'-wheels-'+out.length,body.getScene());data.applyToMesh(mesh);mesh.material=body.material;mesh.sideOrientation=body.sideOrientation;mesh.parent=hub;mesh.position.set(-axle.x,-axle.y,0);
  container.meshes.push(mesh);container.transformNodes.push(frame,hub);
  out.push({hub,radius:axle.r,x:axle.x,y:axle.y});
 }
 body.setIndices(keep.flatMap(t=>[indices[t],indices[t+1],indices[t+2]]));
 return out;
}

export function createWagonModel({scene,wagon,heightAt=()=>0,shadows=null,signal}){
 let disposed=false,container=null,root=null,contact=null,hinge=null,dropped=0,wheels=[],spin=1;const casters=[];
 const ready=(async()=>{
  container=await loadOwnedModel(scene,MODEL,{signal});
  if(disposed){container.dispose();container=null;return null;}
  if(signal&&!container.meshes.some(mesh=>mesh.getTotalVertices?.()>0))throw new Error('Opening wagon has no drawable mesh');
  root=new TransformNode('v03-story-wagon',scene);
  const body=new TransformNode('v03-story-wagon-body',scene);body.parent=root;body.rotation.y=WAGON_MODEL.turn;
  for(const node of container.rootNodes)node.parent=body;
  // Before the toon, outlines and shadows: those go to the cut wheel meshes as to the rest.
  try{const main=container.meshes.reduce((best,mesh)=>(mesh.getTotalVertices?.()??0)>(best?.getTotalVertices?.()??0)?mesh:best,null);if(main)wheels=cutWheels(container,main);}catch(error){wheels=[];console.warn('[MoonForest 0.3] wagon wheels stay fixed',error);}
  for(const mesh of container.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
  // Before the outline shells are added: the model's own vertices only.
  try{contact=outlinePoints(root,container.meshes);}catch(error){console.warn('[MoonForest 0.3] wagon outline points skipped',error);}
  // The canopy is seen from inside in the opening (the warrior wakes under it).
  for(const mesh of container.meshes)if(mesh.material)mesh.material.backFaceCulling=false;
  // Painted like the other actors (2026-11-19, user: it had no cartoon shading
  // and no shadow): the monsters' unlit toon material and character bands.
  try{applyMonsterToon(container);for(const mesh of container.meshes){mesh.metadata={...mesh.metadata,characterStyleOverrideGroup:'wolf'};if(mesh.material?.metadata?.moonforestMonsterToon)container.own(mesh.material);}}catch(error){console.warn('[MoonForest 0.3] wagon toon skipped',error);}
  try{attachCharacterOutlines(container,'wolf',{skipBoneProof:true});}catch(error){console.warn('[MoonForest 0.3] wagon outline skipped',error);}
  // Casts on the ground like the wolf (outline hulls excluded); removed on dispose.
  if(shadows)for(const mesh of container.meshes)if(mesh.getTotalVertices?.()>0&&!mesh.metadata?.moonforestOutline&&!/outline/i.test(mesh.name)){shadows.addShadowCaster(mesh,false);casters.push(mesh);}
  // The shafts move on their own node (the outline shell is the mesh's child).
  const shafts=container.meshes.find(mesh=>mesh.name===WAGON_SHAFTS.mesh);
  if(shafts){hinge=new TransformNode('v03-story-wagon-shafts',scene);hinge.parent=root;hinge.position.set(WAGON_SHAFTS.hinge[0],WAGON_SHAFTS.hinge[1],WAGON_SHAFTS.hinge[2]);hinge.rotationQuaternion=Quaternion.Identity();hinge.computeWorldMatrix(true);shafts.setParent(hinge);}
  root.position.set(wagon.x,heightAt(wagon.x,wagon.z),wagon.z);
  root.rotationQuaternion=Quaternion.RotationYawPitchRoll(wagon.yaw??0,0,0);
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
   try{await prepareModelShaders(container,{preparation:job,shadows,includeInstanceVariants:false,keepPrograms:true});}catch(error){if(disposed||signal?.aborted)return null;console.warn('[MoonForest 0.3] wagon shader warm skipped',error);}
   finally{if(!disposed&&root&&!root.isDisposed?.())root.setEnabled(true);}
  }
  if(disposed){container.dispose();container=null;root?.dispose();root=null;return null;}
  return root;
 })().catch(error=>{if(!disposed)console.warn('[MoonForest 0.3] story wagon unavailable',error);return null;});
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
   disposed=true;contact=null;hinge=null;wheels=[];for(const mesh of casters.splice(0))try{shadows?.removeShadowCaster(mesh,false);}catch{}
   // Meshes, outline shells, loader materials and the toon copies all go with the model.
   if(container){container.dispose();container=null;}
   root?.dispose();root=null;
  },
 };
}
