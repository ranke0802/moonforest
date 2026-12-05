import { Frustum, Vector3 } from '@babylonjs/core';
import { VillageOcclusion } from './village-occlusion.js';
import { plainsRenderRange } from './plains-view-distance.js';
import {selectVillageShadowCasters,villageShadowTarget} from './village-shadow-policy.js';
import {ShadowFadeBudget,shadowFadeAttribute} from './village-shadow-fade.js';
import {caveFogAllowsRecord,caveFogRootEnabled} from './cave-fog-of-war.js';
import {markStaticShadowCaster} from './static-shadow-cache.js';
import {sceneryDistanceRange as cinematicSceneryRange} from './scenery-distance-state.js';

export function cellKey(x,z,size=16){return `${Math.floor(x/size)}:${Math.floor(z/size)}`;}

// updateShadows' per-record step (this = VillageVisibility); shadowChanged is the loop's running 'changed'.
function syncShadowState(distanceFade,record){
  const states=this.shadowState,fade=distanceFade*(record.chestOpening?.state?.coverage??1);
  let state=states.get(record);
  if(!state){state={meshes:[],fade:NaN,fogVisible:null,kind:null};states.set(record,state);this.shadowChanged=true;}
  const visible=record.fogVisible!==false,meshes=record.meshes;
  if(state.fade!==fade||state.fogVisible!==visible||state.kind!==record.placement.kind||state.meshes.length!==meshes.length)this.shadowChanged=true;
  if(visible)for(let i=0;i<meshes.length;i++){
    const mesh=meshes[i];
    if(state.meshes[i]!==mesh||(mesh.instancedBuffers&&mesh.instancedBuffers[shadowFadeAttribute]!==fade))this.shadowChanged=true;
  }
  if(this.shadowChanged){state.meshes.length=meshes.length;for(let i=0;i<meshes.length;i++)state.meshes[i]=meshes[i];}
  state.fade=fade;state.fogVisible=visible;state.kind=record.placement.kind;
}

// Coarse CPU rejection complements Babylon's per-instance frustum culling.
// Decisions include each cell's full bounds, never its center alone.
function pushCell(cell){this.push(cell);}
// updateShadows' loops (this = the VillageVisibility).
function retireCaster(r){
  if(this.shadowFade.active.has(r))return;
  r.shadowCaster=false;r.root.setEnabled(caveFogRootEnabled(r));this.castRecords.delete(r);
}
function admitCaster(_,r){
  const fade=this.shadowState.get(r).fade;
  if(r.fogVisible===false)return;
  if(!this.castRecords.has(r)){r.shadowCaster=true;r.root.setEnabled(caveFogRootEnabled(r));this.castRecords.add(r);}
  const kind=r.placement.kind;if(kind==='building'||kind==='tree'||kind==='tower'||kind==='landmark')this.shadowMajor++;
  if(fade<1)this.shadowFading++;
  const next=this.shadowScratch;
  for(let i=0,meshes=r.meshes;i<meshes.length;i++){const mesh=meshes[i];if(mesh.instancedBuffers)mesh.instancedBuffers[shadowFadeAttribute]=fade;next.add(mesh);}
}
function dropCasterMesh(m){if(!this.shadowScratch.has(m))this.world.shadows.removeShadowCaster(m,false);}
function addCasterMesh(m){if(!this.cast.has(m)){markStaticShadowCaster(m);this.world.shadows.addShadowCaster(m,false);}}
export class VillageVisibility {
  constructor(world,records,{touch=false}={}){
    this.world=world;this.records=records;this.touch=touch;this.cells=new Map();this.timer=0;
    this.camera=new Vector3(Infinity,Infinity,Infinity);this.view=null;
    world.camera.getViewMatrix();world.camera.getProjectionMatrix();
    this.planes=Frustum.GetPlanes(world.camera.getTransformationMatrix());
    this.cast=new Set();this.castRecords=new Set();this.shadowTimer=0;this.stats={cells:0,activeCells:0,activeInstances:0,shadowCasters:0};
    this.shadowFade=new ShadowFadeBudget(touch?40:72);
    this.shadowScratch=new Set();this.shadowCandidateFlags=new Uint8Array(records.length);
    this.shadowState=new Map();this.shadowStateReady=false;
    for(const [index,record] of records.entries()){
      const key=cellKey(record.placement.x,record.placement.z);
      if(!this.cells.has(key))this.cells.set(key,{records:[],indices:[],min:new Vector3(Infinity,Infinity,Infinity),max:new Vector3(-Infinity,-Infinity,-Infinity),active:true});
      const cell=this.cells.get(key);cell.records.push(record);cell.indices.push(index);
      cell.min.minimizeInPlace(record.min);cell.max.maximizeInPlace(record.max);
    }
    for(const cell of this.cells.values()){
      cell.center=cell.min.add(cell.max).scale(.5);cell.radius=Vector3.Distance(cell.min,cell.max)*.5;
    }
    this.stats.cells=this.cells.size;
    this.occlusion=new VillageOcclusion(world,records,this.stats);
  }
  // The cells as a list, for the per-frame loops. for-of over the Map's values made an iterator result for
  // every cell on every frame the camera moved (alloc-probe 2026-12-05: about 14 KB a frame on the plains).
  // Whoever adds or removes a cell clears cellList (authored-placement-runtime.js moveVisibilityRecord).
  cellArray(){
    let list=this.cellList;
    if(!list||list.length!==this.cells.size){list=this.cellList=[];this.cells.forEach(pushCell,list);}
    return list;
  }
  shadowCandidates(player){
    const flags=this.shadowCandidateFlags,range=(this.touch?28:36)+3;flags.fill(0);let checked=0;
    for(let c=0,cells=this.cellArray();c<cells.length;c++){
      const cell=cells[c];
      const dx=Math.max(cell.min.x-player.x,0,player.x-cell.max.x),dz=Math.max(cell.min.z-player.z,0,player.z-cell.max.z);
      // Do not test the camera frustum: off-screen cells can cast visible shadows.
      const distance=Math.hypot(dx,dz);
      if(!Number.isFinite(distance)||distance<=range+1e-6){for(let k=0,indices=cell.indices;k<indices.length;k++)flags[indices[k]]=1;checked+=cell.indices.length;}
    }
    this.stats.shadowRecordsTotal=this.records.length;this.stats.shadowRecordsChecked=checked;
    // One list reused between selections (every 0.35 s): the caller reads it at once and keeps no reference.
    const out=this.shadowCandidateList??=[];let count=0;
    for(let i=0,records=this.records;i<records.length;i++){const r=records[i];if(flags[i]&&r.meshes.length&&r.fogVisible!==false&&r.authoredSuppressed!==true)out[count++]=r;}
    out.length=count;return out;
  }
  update(camera,player,dt){
    const runtime=this.world.caveFog;
    if(this.fogRuntime!==runtime||this.fogRevision!==runtime?.fog.revision){
      this.fogRuntime=runtime;this.fogRevision=runtime?.fog.revision;
      for(const r of this.records){if(r.fogOwner!==runtime||r.fogRevision!==runtime?.fog.revision){r.fogVisible=caveFogAllowsRecord(runtime?.fog,r);r.fogOwner=runtime;r.fogRevision=runtime?.fog.revision;}if(!r.fogVisible){this.shadowFade.active.delete(r);this.shadowFade.desired.delete(r);}r.root.setEnabled(caveFogRootEnabled(r));}
    }
    // getTransformationMatrix only multiplies Babylon's cached matrices. Refresh
    // them after input/follow changes, before making this frame's culling choice.
    this.world.camera.getViewMatrix();this.world.camera.getProjectionMatrix();
    this.occlusion.beforeRender();
    this.timer-=dt;this.shadowTimer-=dt;
    if(this.world.lighting?.shadowsActive===false)this.shadowFade.clear();
    else if(this.shadowTimer<=0){
      this.shadowTimer=.35;
      const target=this.shadowTargetPoint??={x:0,z:0};target.x=player.x;target.z=player.z;this.shadowFade.select(selectVillageShadowCasters(this.shadowCandidates(player),player,this.touch,this.castRecords),r=>villageShadowTarget(r,target,this.touch));
    }
    this.updateShadows(dt);
    const moved=Vector3.DistanceSquared(this.camera,camera)>1;
    const transform=this.world.camera.getTransformationMatrix();
    let turned=!this.view;
    if(!turned)for(let i=0,m=transform.m,view=this.view;i<m.length;i++)if(Math.abs(m[i]-view[i])>.0001){turned=true;break;}
    const range=cinematicSceneryRange(this.world,this.touch)?.cellCull??(this.world.villageOverview?(this.world.plains?420:260):plainsRenderRange(this.world,this.touch).cellCull);
    // Frame guard (touch): small ground detail beyond this distance is not drawn.
    const detailRange=this.world.detailCullRange>0?this.world.detailCullRange:Infinity;
    if(this.timer>0&&!moved&&!turned&&this.range===range&&this.detailRange===detailRange)return;this.range=range;this.detailRange=detailRange;
    this.timer=.16;this.camera.copyFrom(camera);
    this.view??=new Float32Array(16);this.view.set(transform.m);Frustum.GetPlanesToRef(transform,this.planes);
    let activeCells=0,activeInstances=0;
    for(let c=0,cells=this.cellArray();c<cells.length;c++){
      const cell=cells[c];
      const distance=Vector3.Distance(camera,cell.center)-cell.radius;
      // Generous frustum margin prevents camera motion from revealing empty cells.
      // Loops rather than every()/some() closures: this runs for every cell while the camera moves.
      let inFrustum=true;for(let i=0,planes=this.planes;i<planes.length;i++)if(!(planes[i].dotCoordinate(cell.center)>=-cell.radius-5)){inFrustum=false;break;}
      const active=distance<range&&inFrustum;
      if(active!==cell.active){for(const r of cell.records){r.cellActive=active;r.root.setEnabled(caveFogRootEnabled(r));}cell.active=active;}
      const detailFar=distance>detailRange;
      if(detailFar!==(cell.detailFar===true)){cell.detailFar=detailFar;for(const r of cell.records)if(r.placement.kind==='ground-detail'){r.detailCulled=detailFar;r.root.setEnabled(caveFogRootEnabled(r));}}
      if(active){activeCells++;for(let k=0,records=cell.records;k<records.length;k++){const r=records[k];if(r.meshes.length&&!r.occluded&&r.detailCulled!==true&&r.fogVisible!==false&&r.authoredSuppressed!==true)activeInstances++;}}
    }
    this.stats.activeCells=activeCells;this.stats.activeInstances=activeInstances;
  }
  updateShadows(dt){
    const active=this.shadowFade.update(dt);
    // The fade budget still advances every frame. Once it settles, retain the
    // identical caster set instead of rebuilding it and writing every static
    // instance attribute again. Inspect mutable mesh lists/attributes so live
    // placement edits and a late geometry installation are observed immediately.
    const states=this.shadowState;this.shadowChanged=!this.shadowStateReady||states.size!==active.size;
    // forEach with a module callback (for-of over Map entries made an array per record per frame).
    active.forEach(syncShadowState,this);
    let changed=this.shadowChanged;
    if(states.size!==active.size)for(const record of states.keys())if(!active.has(record))states.delete(record);
    this.shadowStateReady=true;
    if(!changed){this.stats.shadowUpdateSkips=(this.stats.shadowUpdateSkips??0)+1;return;}
    this.stats.shadowUpdates=(this.stats.shadowUpdates??0)+1;
    // forEach with module callbacks: this runs every frame while the hero walks (the caster set keeps fading in
    // and out), and for-of over a Set or Map made an iterator result per item (alloc-probe 2026-12-05, ~8 KB a frame).
    const next=this.shadowScratch;next.clear();this.shadowMajor=0;this.shadowFading=0;
    this.castRecords.forEach(retireCaster,this);
    active.forEach(admitCaster,this);
    this.cast.forEach(dropCasterMesh,this);
    next.forEach(addCasterMesh,this);
    this.shadowScratch=this.cast;this.cast=next;this.stats.shadowCasters=next.size;this.stats.majorShadowCasters=this.shadowMajor;this.stats.fadingShadows=this.shadowFading;
  }
  dispose(){this.occlusion.dispose();for(const m of this.cast)this.world.shadows.removeShadowCaster(m,false);this.cast.clear();for(const r of this.castRecords)r.shadowCaster=false;this.castRecords.clear();this.shadowFade.clear();this.shadowState.clear();this.cellList=null;this.shadowCandidateList=null;}
}
