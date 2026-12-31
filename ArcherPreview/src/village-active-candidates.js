import {AbstractMesh,Camera,InstancedMesh,Mesh,Node} from '@babylonjs/core';
import {selectShadowLod} from './shadow-lod.js';
import {ActiveMeshBoard,NOTHING} from './active-mesh-board.js';

const LOD_HOLD_FRAMES=8;
const ORTHOGRAPHIC_CAMERA=Camera.ORTHOGRAPHIC_CAMERA;
// Scalar equivalent of Mesh.prototype.getLOD / InstancedMesh.prototype.getLOD:
// avoids the per-call Vector3 created by `centerWorld.subtract(camera.globalPosition)` inside Babylon's getLOD.
function selectSourceLod(source,camera,bSphere){
 const info=source._internalMeshDataInfo,levels=info._LODLevels;
 let distanceToCamera;
 if(camera.mode===ORTHOGRAPHIC_CAMERA)distanceToCamera=camera.minZ;
 else{
  const c=bSphere.centerWorld,p=camera.globalPosition;
  const dx=c._x-p._x,dy=c._y-p._y,dz=c._z-p._z;
  distanceToCamera=Math.sqrt(dx*dx+dy*dy+dz*dz);
 }
 let compareValue=distanceToCamera,compareSign=1;
 if(info._useLODScreenCoverage){
  let meshArea=(bSphere.radiusWorld*camera.minZ)/distanceToCamera;
  meshArea=meshArea*meshArea*Math.PI;
  compareValue=meshArea/camera.screenArea;
  compareSign=-1;
 }
 if(compareSign*levels[levels.length-1].distanceOrScreenCoverage>compareSign*compareValue){
  if(source.onLODLevelSelection)source.onLODLevelSelection(compareValue,source,source);
  return source;
 }
 for(let i=0;i<levels.length;i++){
  const level=levels[i];
  if(compareSign*level.distanceOrScreenCoverage<compareSign*compareValue){
   const lodMesh=level.mesh;
   if(lodMesh){
    if(lodMesh.delayLoadState===4){lodMesh._checkDelayState();return source;}
    if(lodMesh.delayLoadState===2)return source;
    // While a map is drawn (shadows) the lists of the round under way stay. A bush out of view, whose level is chosen anew there, emptied the list of all the
    // others at that level: every fourteenth frame another one had no shadow (user 2026-12-29: "배경이 깜빡이며 매우떨림"; the camera's loop had chosen for it until 12-28).
    if(source.getScene()._isInIntermediateRendering?.()!==true)lodMesh._preActivate();
    lodMesh._updateSubMeshesBoundingInfo(source.worldMatrixFromCache);
   }
   if(source.onLODLevelSelection)source.onLODLevelSelection(compareValue,source,lodMesh);
   return lodMesh;
  }
 }
 if(source.onLODLevelSelection)source.onLODLevelSelection(compareValue,source,source);
 return source;
}
function selectLod(mesh,camera){
 if(mesh.getLOD===InstancedMesh.prototype.getLOD){
  if(!camera)return mesh;
  const source=mesh.sourceMesh;
  if(source.getLOD!==Mesh.prototype.getLOD||source.getLODLevels!==Mesh.prototype.getLODLevels)return mesh.getLOD(camera);
  const levels=source._internalMeshDataInfo?._LODLevels;
  if(!levels||levels.length===0){mesh._currentLOD=source;return source;}
  const lod=selectSourceLod(source,camera,mesh.getBoundingInfo().boundingSphere);
  mesh._currentLOD=lod;return lod;
 }
 if(mesh.getLOD===Mesh.prototype.getLOD){
  const oneInk=mesh.metadata?.oneInk;
  if(oneInk!==undefined&&camera&&!camera.isShadowLodCamera){const body=oneInk.standFor(mesh,camera);if(body!==undefined)return body;}
  const levels=mesh._internalMeshDataInfo?._LODLevels;
  if(!levels||levels.length===0)return mesh;
  if(!camera)return mesh.getLOD(camera);
  return selectSourceLod(mesh,camera,mesh.getBoundingInfo().boundingSphere);
 }
 return mesh.getLOD(camera);
}
const nativeInFrustum=AbstractMesh.prototype.isInFrustum;
function outside(sphere,planes){
 const c=sphere.centerWorld,x=c._x,y=c._y,z=c._z,radius=-sphere.radiusWorld;
 for(let i=0;i<6;i++){const plane=planes[i],n=plane.normal;if(n._x*x+n._y*y+n._z*z+plane.d<=radius)return true;}
 return false;
}
const emptyRoot=mesh=>mesh.isEnabled===Node.prototype.isEnabled&&mesh.isReady===Mesh.prototype.isReady&&mesh.getTotalVertices===Mesh.prototype.getTotalVertices&&
 !mesh.geometry&&!mesh.material&&!mesh.subMeshes?.length&&!mesh.skeleton&&!mesh.morphTargetManager&&!mesh.hasThinInstances&&!mesh.actionManager;
const disabledRecord=record=>record.mesh.isEnabled===Node.prototype.isEnabled&&!record.mesh.isEnabled()&&record.mesh.isReady===record.isReady;
// Guard modes for the per-query re-check of owned records (2026-11-24).
// 'full': every disabled instance and every empty root is checked
// on every query (S23 plains: ~2,500 checks, 0.4-0.5 ms a frame).
// 'events' (?candidates=events): enable/disable notifications keep the omit
// flags; a sweep re-checks 1/SWEEP_FRAMES of the records each query, so an
// overridden method or a root that gains geometry (no game code does either
// today) is still picked up within SWEEP_FRAMES frames.
// 'verify' (?candidates=verify): 'events' plus the full check, counting every
// record the events path had wrong in stats.mismatches (and fixing it).
const SWEEP_FRAMES=32;
const GUARDS=new Set(['full','events','verify']);
export function candidateGuardFromLocation(fallback='full'){
 const value=new URLSearchParams(globalThis.location?.search??'').get('candidates');
 return GUARDS.has(value)?value:fallback;
}

// Only native frozen map instances are registered. Dynamic actors, quest
// props, source meshes and any custom candidate provider retain their order.
export class VillageActiveCandidates {
 constructor(scene,{holdLod=false,guard=candidateGuardFromLocation(),view=false}={}){
  this.scene=scene;this.previous=scene.getActiveMeshCandidates;this.tracked=new WeakMap();this.disposed=false;
  this.records=new Set();this.disabled=[];this.roots=[];this.dirty=true;this.meshes=null;this.meshCount=-1;
  this.view=view;this.seen={data:[],length:0};
  this.result={data:[],length:0};this.stats={scanned:0,submitted:0,skipped:0,owned:0,registryChecks:0,sceneScans:0,cacheHits:0};
  this.board=null;this.guard=GUARDS.has(guard)?guard:'full';this.sweepDisabled=0;this.sweepRoots=0;
  // The default stats shape is unchanged; only the trial modes add fields.
  if(this.guard!=='full'){this.stats.guard=this.guard;this.stats.mismatches=0;}
  this.meshAdded=scene.onNewMeshAddedObservable.add(()=>this.invalidate());
  this.meshRemoved=scene.onMeshRemovedObservable.add(mesh=>{this.invalidate();this.board?.left(mesh);});
  this.provider=()=>{
   const list=this.previous.call(scene);
   // An octree/custom filtered list owns its own selection; do not interfere.
   // Multi-camera/FrameGraph paths can revisit a camera within one frame and
   // have different LOD-cache lifetimes, so leave them to the original SDK.
   if(this.disposed)return list;
   this.stats.registryChecks=0;this.stats.sceneScans=0;
   if(list.data!==scene.meshes||list.length!==scene.meshes.length||scene.frameGraph||scene.activeCameras?.length>1){this.stats.scanned=list.length;this.stats.submitted=list.length;this.stats.skipped=0;return list;}
   // 0.4: what stands still is a table of numbers there; the engine's own loop then has nothing left to do.
   if(this.board!==null&&this.board.fits){this.board.run();return NOTHING;}
   if(this.guard!=='full'){
    this.sweep();
    if(this.guard==='verify')this.verifyAll();
   }else{
   // Effective-enabled events include ancestor changes and reparenting. Only
   // disabled registered nodes need mutable-behavior guards on a stable frame;
   // enabled nodes and every unregistered source/LOD are always submitted.
   const disabled=this.disabled;this.stats.registryChecks=disabled.length;
   for(let i=0;i<disabled.length;i++){
    const record=disabled[i];
    // Check native state even after an event: a temporarily overridden method
    // can suppress SDK notifications. Keep unsafe records watched so restoring
    // a native method or removing an attachment takes effect immediately.
    const omit=disabledRecord(record);
    if(record.omit!==omit){record.omit=omit;this.dirty=true;}
   }
   // An empty map root draws nothing, enabled or not (measured on the plains:
   // 550 of 1,252 candidates and 45 % of the selection time). Every root is
   // checked on every query, so one that gains geometry, a material, a
   // skeleton or an overridden method is submitted again at once.
   const roots=this.roots;this.stats.registryChecks+=roots.length;
   for(let i=0;i<roots.length;i++){const record=roots[i],omit=emptyRoot(record.mesh);if(record.omit!==omit){record.omit=omit;this.dirty=true;}}
   }
   if(this.meshes!==list.data||this.meshCount!==list.length)this.dirty=true;
   if(this.dirty){
    const data=this.result.data;let count=0;
    for(let i=0;i<list.length;i++){
     const mesh=list.data[i];let record=this.tracked.get(mesh);
     // Prewarmed level-up meshes keep their resources in the scene.
     // While disabled, the main camera need not evaluate them every frame.
     if(!record&&mesh.metadata?.moonforestRewardFx===true&&Object.getPrototypeOf(mesh)===Mesh.prototype)record=this.register(mesh,3);
     if(!record?.omit)data[count++]=mesh;
    }
    data.length=count;this.result.length=count;this.meshes=list.data;this.meshCount=list.length;this.dirty=false;this.stats.sceneScans=list.length;
   }else this.stats.cacheHits++;
   this.stats.scanned=list.length;this.stats.submitted=this.result.length;this.stats.skipped=list.length-this.result.length;
   return this.view&&scene.frustumPlanes&&!scene.skipFrustumClipping?this.inView(scene.frustumPlanes):this.result;
  };
  scene.getActiveMeshCandidates=this.provider;
  // Babylon picks a LOD for every instance on every frame (screen coverage,
  // one temporary vector each). A static prop keeps its choice for a few
  // frames instead; the refresh is staggered by id so no frame pays for all.
  // Measured on the plains hill: selection −7 %. Any other selector wins.
  if(holdLod&&(!scene.customLODSelector||scene.customLODSelector._moonforestShadowLodFallback)){
   this.previousLodSelector=scene.customLODSelector;
   this.lodSelector=(mesh,camera)=>{
    if(camera?.isShadowLodCamera)return selectShadowLod(mesh);
    if(mesh._villageLodOwned===true&&mesh.isWorldMatrixFrozen){
     const frame=scene.getFrameId(),lod=mesh._villageLod;
     if(lod&&frame<mesh._villageLodUntil&&!lod.isDisposed()){mesh._currentLOD=lod;return lod;}
     const next=selectLod(mesh,camera);mesh._villageLod=next;mesh._villageLodUntil=frame+LOD_HOLD_FRAMES+(mesh.uniqueId&7);return next;
    }
    return selectLod(mesh,camera);
   };
   scene.customLODSelector=this.lodSelector;
  }
  if(view&&this.guard==='events'&&this.lodSelector)this.board=new ActiveMeshBoard(scene,this);
 }
 isEmptyRoot(mesh){return emptyRoot(mesh);}
 add(mesh){
  if(this.disposed||!(mesh instanceof InstancedMesh)||!mesh.isWorldMatrixFrozen||this.tracked.has(mesh))return;
  mesh._villageLodOwned=true;this.register(mesh,1);
 }
 addEmptyRoot(mesh){
  if(this.disposed||Object.getPrototypeOf(mesh)!==Mesh.prototype||this.tracked.has(mesh)||mesh.geometry||mesh.material||mesh.subMeshes?.length)return;
  this.register(mesh,2);
 }
 register(mesh,kind){
  const record={mesh,kind,omit:false,disabledIndex:-1,isReady:kind===3?Mesh.prototype.isReady:InstancedMesh.prototype.isReady};this.tracked.set(mesh,record);this.records.add(record);this.stats.owned++;
  // Roots (kind 2) are checked on every query; only instances need the
  // disabled watch list.
  const changed=()=>{
   if(kind===2)return;
   if(Node.prototype.isEnabled.call(mesh)){
    this.unwatch(record);
    if(record.omit){record.omit=false;this.dirty=true;}
   }else{
    if(record.disabledIndex<0){record.disabledIndex=this.disabled.length;this.disabled.push(record);}
    // The full guard sets the flag on its next query; the event modes have no
    // per-query pass over every record, so the notification decides now.
    if(this.guard!=='full'||kind===3){const omit=disabledRecord(record);if(record.omit!==omit){record.omit=omit;this.dirty=true;}}
   }
  };
  record.enabledObserver=mesh.onEffectiveEnabledStateChangedObservable.add(changed);
  record.disposeObserver=mesh.onDisposeObservable.add(()=>this.unregister(record));
  if(kind===2){record.omit=emptyRoot(mesh);record.rootIndex=this.roots.length;this.roots.push(record);}
  changed();this.invalidate();this.board?.touch(mesh);
  return record;
 }
 // What the camera's own loop would drop anyway, dropped before it does its full round of a mesh (ready, matrix, level of
 // detail, boxes; some 3 us each on a two-core machine): whatever is disabled, and a still thing of the map whose sphere lies
 // outside one plane, by the very sum of BoundingSphere.isInFrustum. Everything else, and the order, stays: what is drawn is the same.
 // S23 record 2026-12-28: 18 % of a frame's scripts went into this loop, with 250 of 730 (village) in view.
 inView(planes){
  const from=this.result.data,to=this.seen.data,length=this.result.length;let count=0;
  for(let i=0;i<length;i++){
   const mesh=from[i];
   if(!mesh.isEnabled())continue;
   if(mesh._villageLodOwned===true&&mesh.isWorldMatrixFrozen&&!mesh.alwaysSelectAsActiveMesh&&mesh.isInFrustum===nativeInFrustum&&outside(mesh.getBoundingInfo().boundingSphere,planes)){
    // The list of instances of its last level is emptied every frame, in view or not: the shadow pass writes into the same one.
    mesh._currentLOD?._preActivate();continue;
   }
   to[count++]=mesh;
  }
  // The rest of the array is let go, so that a removed mesh is not held here.
  if(to.length>count)to.length=count;
  this.seen.length=count;this.stats.submitted=count;this.stats.skipped=this.stats.scanned-count;return this.seen;
 }
 // Event modes: a bounded slice of each list per query, round robin.
 sweep(){
  const disabled=this.disabled,roots=this.roots;
  let count=Math.ceil(disabled.length/SWEEP_FRAMES),checks=count;
  for(let k=0;k<count;k++){
   if(this.sweepDisabled>=disabled.length)this.sweepDisabled=0;
   const record=disabled[this.sweepDisabled++],omit=disabledRecord(record);
   if(record.omit!==omit){record.omit=omit;this.dirty=true;}
  }
  count=Math.ceil(roots.length/SWEEP_FRAMES);checks+=count;
  for(let k=0;k<count;k++){
   if(this.sweepRoots>=roots.length)this.sweepRoots=0;
   const record=roots[this.sweepRoots++],omit=emptyRoot(record.mesh);
   if(record.omit!==omit){record.omit=omit;this.dirty=true;}
  }
  this.stats.registryChecks=checks;
 }
 // 'verify': the full per-query check, counting what the event path missed.
 verifyAll(){
  const disabled=this.disabled,roots=this.roots;
  for(let i=0;i<disabled.length;i++){const record=disabled[i],omit=disabledRecord(record);if(record.omit!==omit){record.omit=omit;this.dirty=true;this.stats.mismatches++;}}
  for(let i=0;i<roots.length;i++){const record=roots[i],omit=emptyRoot(record.mesh);if(record.omit!==omit){record.omit=omit;this.dirty=true;this.stats.mismatches++;}}
  this.stats.registryChecks+=disabled.length+roots.length;
 }
 unregister(record){
  const {mesh}=record;
  mesh.onEffectiveEnabledStateChangedObservable.remove(record.enabledObserver);mesh.onDisposeObservable.remove(record.disposeObserver);
  this.records.delete(record);this.unwatch(record);this.tracked.delete(mesh);
  if(record.kind===1){mesh._villageLodOwned=false;mesh._villageLod=null;}
  if(record.kind===2&&record.rootIndex>=0){
   const last=this.roots.pop();
   if(last!==record){last.rootIndex=record.rootIndex;this.roots[record.rootIndex]=last;}
   record.rootIndex=-1;
  }
  this.invalidate();this.board?.touch(mesh);
 }
 unwatch(record){
  const index=record.disabledIndex;
  if(index<0)return;
  const last=this.disabled.pop();
  if(last!==record){this.disabled[index]=last;last.disabledIndex=index;}
  record.disabledIndex=-1;
 }
 // Babylon add/remove APIs invalidate automatically. Foreign code that edits
 // scene.meshes directly must invalidate after changing its order/membership.
 invalidate(){this.dirty=true;if(this.board!==null)this.board.dirty=true;}
 dispose(){
  if(this.disposed)return;this.disposed=true;this.board?.dispose();this.board=null;
  this.scene.onNewMeshAddedObservable.remove(this.meshAdded);this.scene.onMeshRemovedObservable.remove(this.meshRemoved);
  for(const record of this.records)this.unregister(record);
  if(this.scene.getActiveMeshCandidates===this.provider)this.scene.getActiveMeshCandidates=this.previous;
  if(this.lodSelector&&this.scene.customLODSelector===this.lodSelector)this.scene.customLODSelector=this.previousLodSelector;
  this.result.data.length=0;this.result.length=0;this.seen.data.length=0;this.seen.length=0;this.tracked=new WeakMap();this.meshes=null;
 }
}
