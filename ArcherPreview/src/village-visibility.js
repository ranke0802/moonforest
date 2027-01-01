import { Frustum, Vector3 } from '@babylonjs/core';
import { VillageOcclusion } from './village-occlusion.js';
import { plainsRenderRange } from './plains-view-distance.js';
import {selectVillageShadowCasters,villageShadowTarget} from './village-shadow-policy.js';
import {ShadowFadeBudget,setShadowFade,shadowFadeAttribute,shadowStep} from './village-shadow-fade.js';
import {caveFogAllowsRecord,caveFogRootEnabled} from './cave-fog-of-war.js';
import {markStaticShadowCaster} from './static-shadow-cache.js';
import {sceneryDistanceRange as cinematicSceneryRange} from './scenery-distance-state.js';
import {followVillageVista} from './outdoor-vista.js';
import {villageToPlains} from './village-plains-boundary.js';
import {landIsNew} from './v03/look/sky-old.js';
import {singleWorldCounts,singleWorldOn} from './v03/single-world-fast.js';

export function cellKey(x,z,size=16){return `${Math.floor(x/size)}:${Math.floor(z/size)}`;}

// 0.3 outdoor maps replace unreachable outer perimeter background 3D trees with the
// 360-degree painted WebP midground forest ring (midground-forest-ring.webp), eliminating
// distant tree pop-in when entering the village and dithered far rim trees on the plains
// while keeping all playable, village-interior, gate-road and portal-boundary 3D trees intact.
function angleDiffDeg(a,b){return Math.abs(((a-b+540)%360)-180);}

export function isBackdropReplacedTree(world,placement){
  if(!world?.gameplayV03||!placement||placement.kind!=='tree'||placement.lootTier!==undefined)return false;
  if(world.villageOverview)return false;
  const r=Math.hypot(placement.x,placement.z);
  if(world.mapId==='village'){
    // Beyond the gate the same trees give way to the painted ring as on the plains themselves (0.4, 2026-12-29; until then all from z 150).
    if(placement.villagePlainsOutskirts){const p=villageToPlains(placement);return Math.hypot(p.x,p.z)>106;}
    if(placement.z>39&&Math.abs(placement.x)<28)return false;
    return r>54;
  }
  if(world.mapId==='great-plains'){
    // Always preserve Monster Forest entrance/transition trees and Village boundary trees in full 3D!
    if(placement.villageBoundary||placement.forestBoundary||placement.forestTransition)return false;
    if(/^forest-/.test(placement.asset??''))return false;
    const deg=Math.atan2(placement.z,placement.x)*(180/Math.PI);
    if(angleDiffDeg(deg,-158.5)<28||angleDiffDeg(deg,-46)<28)return false;
    return r>106;
  }
  return false;
}

// updateShadows' per-record step (this = VillageVisibility); shadowChanged is the loop's running 'changed'.
function syncShadowState(distanceFade,record){
  const states=this.shadowState,fade=shadowStep(distanceFade*(record.chestOpening?.state?.coverage??1));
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
// The plains beyond the village gate are seen as far as from the plains' own side of it, as near as the budget allows: there a
// tree 130 m off is drawn, here it ended at 103 m on a phone.
const VISTA_REACH=1.35,VISTA_REACH_TOUCH=1.1;
function pushCell(cell){this.push(cell);}
function extractFrustumPlanes(m,out){
  const m3=m[3],m7=m[7],m11=m[11],m15=m[15];
  let nx=m3+m[2],ny=m7+m[6],nz=m11+m[10],d=m15+m[14],n=Math.sqrt(nx*nx+ny*ny+nz*nz),inv=n!==0?1/n:0;
  out[0]=nx*inv;out[1]=ny*inv;out[2]=nz*inv;out[3]=d*inv;
  nx=m3-m[2];ny=m7-m[6];nz=m11-m[10];d=m15-m[14];n=Math.sqrt(nx*nx+ny*ny+nz*nz);inv=n!==0?1/n:0;
  out[4]=nx*inv;out[5]=ny*inv;out[6]=nz*inv;out[7]=d*inv;
  nx=m3+m[0];ny=m7+m[4];nz=m11+m[8];d=m15+m[12];n=Math.sqrt(nx*nx+ny*ny+nz*nz);inv=n!==0?1/n:0;
  out[8]=nx*inv;out[9]=ny*inv;out[10]=nz*inv;out[11]=d*inv;
  nx=m3-m[0];ny=m7-m[4];nz=m11-m[8];d=m15-m[12];n=Math.sqrt(nx*nx+ny*ny+nz*nz);inv=n!==0?1/n:0;
  out[12]=nx*inv;out[13]=ny*inv;out[14]=nz*inv;out[15]=d*inv;
  nx=m3-m[1];ny=m7-m[5];nz=m11-m[9];d=m15-m[13];n=Math.sqrt(nx*nx+ny*ny+nz*nz);inv=n!==0?1/n:0;
  out[16]=nx*inv;out[17]=ny*inv;out[18]=nz*inv;out[19]=d*inv;
  nx=m3+m[1];ny=m7+m[5];nz=m11+m[9];d=m15+m[13];n=Math.sqrt(nx*nx+ny*ny+nz*nz);inv=n!==0?1/n:0;
  out[20]=nx*inv;out[21]=ny*inv;out[22]=nz*inv;out[23]=d*inv;
}
function setCellActive(cell,active){
  for(let k=0,records=cell.records;k<records.length;k++){const r=records[k];r.cellActive=active;r.root.setEnabled(caveFogRootEnabled(r));}
  cell.active=active;
}
function setCellDetailFar(cell,detailFar){
  cell.detailFar=detailFar;
  for(let k=0,records=cell.records;k<records.length;k++){const r=records[k];if(r.placement.kind==='ground-detail'){r.detailCulled=detailFar;r.root.setEnabled(caveFogRootEnabled(r));}}
}
function cullCells(cells,bounds,p,camX,camY,camZ,range,detailRange,stats,vistaReach){
  let activeCells=0,activeInstances=0;
  for(let c=0,b=0,len=cells.length;c<len;c++,b+=8){
    const cell=cells[c];
    const cx=bounds[b+4],cy=bounds[b+5],cz=bounds[b+6],radius=bounds[b+7];
    const dx=camX-cx,dy=camY-cy,dz=camZ-cz;
    const distance=Math.sqrt(dx*dx+dy*dy+dz*dz)-radius;
    let active=false;
    // Hysteresis prevents distant village/forest tree cells from blinking on/off as the
    // camera walks or orbits near the cull edge.
    const reach=cell.vista===true?range*vistaReach:range,effectiveRange=cell.active?reach+6:reach;
    if(distance<effectiveRange){
      const limit=-radius-(cell.active?8:5);
      active=
        p[0]*cx+p[1]*cy+p[2]*cz+p[3]>=limit&&
        p[4]*cx+p[5]*cy+p[6]*cz+p[7]>=limit&&
        p[8]*cx+p[9]*cy+p[10]*cz+p[11]>=limit&&
        p[12]*cx+p[13]*cy+p[14]*cz+p[15]>=limit&&
        p[16]*cx+p[17]*cy+p[18]*cz+p[19]>=limit&&
        p[20]*cx+p[21]*cy+p[22]*cz+p[23]>=limit;
    }
    if(active!==cell.active)setCellActive(cell,active);
    const detailFar=distance>detailRange;
    if(detailFar!==(cell.detailFar===true))setCellDetailFar(cell,detailFar);
    if(active){
      activeCells++;
      for(let k=0,records=cell.records;k<records.length;k++){
        const r=records[k];
        if(r.meshes.length&&!r.occluded&&r.detailCulled!==true&&r.fogVisible!==false&&r.authoredSuppressed!==true&&r.backdropReplaced!==true)activeInstances++;
      }
    }
  }
  stats.activeCells=activeCells;stats.activeInstances=activeInstances;
}
function pruneShadowState(_,record){if(!this.shadowActive.has(record))this.shadowState.delete(record);}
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
  for(let i=0,meshes=r.meshes;i<meshes.length;i++){const mesh=meshes[i];setShadowFade(mesh,fade);next.add(mesh);}
}
function dropCasterMesh(m){if(!this.shadowScratch.has(m))this.world.shadows.removeShadowCaster(m,false);}
function addCasterMesh(m){if(!this.cast.has(m)){markStaticShadowCaster(m);this.world.shadows.addShadowCaster(m,false);}}
export class VillageVisibility {
  constructor(world,records,{touch=false}={}){
    this.world=world;this.records=records;this.touch=touch;this.cells=new Map();this.timer=0;
    this.camera=new Vector3(Infinity,Infinity,Infinity);this.camX=Infinity;this.camY=Infinity;this.camZ=Infinity;
    this.view=new Float32Array(16);this.hasView=false;this.range=NaN;this.detailRange=NaN;
    world.camera.getViewMatrix();world.camera.getProjectionMatrix();
    this.planes=Frustum.GetPlanes(world.camera.getTransformationMatrix());
    this.planeData=new Float64Array(24);
    this.cast=new Set();this.castRecords=new Set();this.shadowTimer=0;this.stats={cells:0,activeCells:0,activeInstances:0,shadowCasters:0};
    this.shadowFade=new ShadowFadeBudget(touch?40:72);
    this.shadowBudget=world.gameplayV03?(touch?{range:26,limit:36,majorOnly:false,includeRocks:true}:{range:32,limit:60,majorOnly:false,includeRocks:true}):null;
    this.shadowScratch=new Set();this.shadowCandidateFlags=new Uint8Array(records.length);
    this.shadowState=new Map();this.shadowStateReady=false;this.shadowActive=null;this.shadowSelected=[];
    this.shadowTargetPoint={x:0,z:0};this.shadowTargetFn=r=>villageShadowTarget(r,this.shadowTargetPoint,this.touch,this.shadowBudget);
    this.cellList=null;this.cellBounds=null;
    for(const [index,record] of records.entries()){
      if(isBackdropReplacedTree(world,record.placement)){
        record.backdropReplaced=true;
        record.root?.setEnabled?.(false);
      }
      const key=cellKey(record.placement.x,record.placement.z);
      if(!this.cells.has(key))this.cells.set(key,{records:[],indices:[],min:new Vector3(Infinity,Infinity,Infinity),max:new Vector3(-Infinity,-Infinity,-Infinity),active:true,detailFar:false,vista:true});
      const cell=this.cells.get(key);cell.records.push(record);if(record.placement.villagePlainsOutskirts!==true)cell.vista=false;cell.indices.push(index);
      cell.min.minimizeInPlace(record.min);cell.max.maximizeInPlace(record.max);
    }
    for(const cell of this.cells.values()){
      cell.center=cell.min.add(cell.max).scale(.5);cell.radius=Vector3.Distance(cell.min,cell.max)*.5;
    }
    this.stats.cells=this.cells.size;
    this.cellArray();
    this.occlusion=new VillageOcclusion(world,records,this.stats);
  }
  // The cells as a list + flattened Float64Array bounds, for the per-frame loops.
  // for-of over the Map's values made an iterator result for every cell; Vector3 getters boxed HeapNumbers.
  // Whoever adds or removes a cell clears cellList (authored-placement-runtime.js _relocateVisibility).
  cellArray(){
    let list=this.cellList;
    if(!list||list.length!==this.cells.size){
      list=this.cellList=[];this.cells.forEach(pushCell,list);
      const bounds=this.cellBounds=new Float64Array(list.length*8);
      for(let c=0,b=0;c<list.length;c++,b+=8){
        const cell=list[c],min=cell.min,max=cell.max,center=cell.center;
        bounds[b]=min.x;bounds[b+1]=min.z;bounds[b+2]=max.x;bounds[b+3]=max.z;
        bounds[b+4]=center.x;bounds[b+5]=center.y;bounds[b+6]=center.z;bounds[b+7]=cell.radius;
      }
    }
    return list;
  }
  setShadowBudget(budget){
    const includeRocks=budget?.includeRocks??(this.world.gameplayV03===true);
    const next=budget?{range:budget.range,limit:budget.limit,majorOnly:budget.majorOnly===true,includeRocks}:null;
    const prev=this.shadowBudget;
    if((!prev&&!next)||(prev&&next&&prev.range===next.range&&prev.limit===next.limit&&prev.majorOnly===next.majorOnly&&prev.includeRocks===next.includeRocks))return;
    this.shadowBudget=next;
    this.shadowTimer=0;
  }
  shadowCandidates(player){
    const flags=this.shadowCandidateFlags,baseRange=this.shadowBudget?.range>0?this.shadowBudget.range:(this.touch?28:36),range=baseRange+3,limit=range+1e-6;
    const px=player.x,pz=player.z;
    flags.fill(0);let checked=0;
    const cells=this.cellArray(),bounds=this.cellBounds;
    for(let c=0,b=0,len=cells.length;c<len;c++,b+=8){
      const ax=bounds[b]-px,bx=px-bounds[b+2],dx=ax>0?ax:bx>0?bx:(ax!==ax||bx!==bx)?NaN:0;
      const az=bounds[b+1]-pz,bz=pz-bounds[b+3],dz=az>0?az:bz>0?bz:(az!==az||bz!==bz)?NaN:0;
      // Do not test the camera frustum: off-screen cells can cast visible shadows.
      const distance=Math.sqrt(dx*dx+dz*dz);
      if(!Number.isFinite(distance)||distance<=limit){const indices=cells[c].indices;for(let k=0;k<indices.length;k++)flags[indices[k]]=1;checked+=indices.length;}
    }
    this.stats.shadowRecordsTotal=this.records.length;this.stats.shadowRecordsChecked=checked;
    // One list reused between selections (every 0.35 s): the caller reads it at once and keeps no reference.
    const out=this.shadowCandidateList??=[],skipUnseen=singleWorldOn()&&landIsNew(this.world);let count=0;
    for(let i=0,records=this.records;i<records.length;i++){
      const r=records[i];
      if(!flags[i]||!r.meshes.length||r.fogVisible===false||r.authoredSuppressed===true||r.backdropReplaced===true)continue;
      if(skipUnseen&&r.unseen===true&&r.placement.kind!=='rock'){singleWorldCounts.shadowsSkipped++;continue;}
      out[count++]=r;
    }
    out.length=count;return out;
  }
  update(camera,player,dt){
    // Keep cave rocks & cave shadow casters hidden while Mourning Elena 2P Domain Expansion owns the scene.
    if(this.world.elenaDomainActive)return;
    const runtime=this.world.caveFog;
    if(this.fogRuntime!==runtime||this.fogRevision!==runtime?.fog.revision){
      this.fogRuntime=runtime;this.fogRevision=runtime?.fog.revision;
      for(let i=0,records=this.records;i<records.length;i++){const r=records[i];if(r.fogOwner!==runtime||r.fogRevision!==runtime?.fog.revision){r.fogVisible=caveFogAllowsRecord(runtime?.fog,r);r.fogOwner=runtime;r.fogRevision=runtime?.fog.revision;}if(!r.fogVisible){this.shadowFade.active.delete(r);this.shadowFade.desired.delete(r);}r.root.setEnabled(caveFogRootEnabled(r));}
    }
    // getTransformationMatrix only multiplies Babylon's cached matrices. Refresh
    // them after input/follow changes, before making this frame's culling choice.
    this.world.camera.getViewMatrix();this.world.camera.getProjectionMatrix();
    this.occlusion.beforeRender();
    this.timer-=dt;this.shadowTimer-=dt;
    if(this.world.lighting?.shadowsActive===false)this.shadowFade.clear();
    else if(this.shadowTimer<=0){
      this.shadowTimer=.35;
      const target=this.shadowTargetPoint;target.x=player.x;target.z=player.z;
      this.shadowFade.select(selectVillageShadowCasters(this.shadowCandidates(player),player,this.touch,this.castRecords,this.shadowSelected,this.shadowBudget),this.shadowTargetFn);
    }
    this.updateShadows(dt);
    const camX=camera.x,camY=camera.y,camZ=camera.z;
    const dcx=this.camX-camX,dcy=this.camY-camY,dcz=this.camZ-camZ;
    const moved=dcx*dcx+dcy*dcy+dcz*dcz>1;
    const transform=this.world.camera.getTransformationMatrix();
    let turned=!this.hasView;
    if(!turned)for(let i=0,m=transform.m,view=this.view;i<m.length;i++)if(Math.abs(m[i]-view[i])>.0001){turned=true;break;}
    const range=cinematicSceneryRange(this.world,this.touch)?.cellCull??(this.world.villageOverview?(this.world.plains?420:260):plainsRenderRange(this.world,this.touch).cellCull);
    // Frame guard (touch): small ground detail beyond this distance is not drawn.
    const detailRange=this.world.detailCullRange>0?this.world.detailCullRange:Infinity;
    if(this.timer>0&&!moved&&!turned&&this.range===range&&this.detailRange===detailRange)return;this.range=range;this.detailRange=detailRange;
    this.timer=.16;this.camX=camX;this.camY=camY;this.camZ=camZ;this.camera._x=camX;this.camera._y=camY;this.camera._z=camZ;this.camera._isDirty=true;
    this.hasView=true;this.view.set(transform.m);
    const p=this.planeData;extractFrustumPlanes(transform.m,p);
    followVillageVista(this.world);
    const cells=this.cellArray();
    cullCells(cells,this.cellBounds,p,camX,camY,camZ,range,detailRange,this.stats,this.touch?VISTA_REACH_TOUCH:VISTA_REACH);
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
    if(states.size!==active.size){this.shadowActive=active;states.forEach(pruneShadowState,this);this.shadowActive=null;}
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
  dispose(){this.occlusion.dispose();for(const m of this.cast)this.world.shadows.removeShadowCaster(m,false);this.cast.clear();for(const r of this.castRecords)r.shadowCaster=false;this.castRecords.clear();this.shadowFade.clear();this.shadowState.clear();this.cellList=null;this.cellBounds=null;this.shadowCandidateList=null;}
}
