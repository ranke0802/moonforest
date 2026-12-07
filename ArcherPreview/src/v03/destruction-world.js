import {obstacleOwner,destructionMaps} from './placed-destruction.js';
import {createAuthoredPlacementNavigation} from '../authored-placement-navigation.js';
import {applyRubbleGrids} from './rubble-navigation.js';
import {caveFogRootEnabled} from '../cave-fog-of-war.js';
import {getDestructible,CAVE_BREACH,createCaveBreachOccluder} from './data/destructibles.js';

// Ground identity changes even on a return to the same map. No visit, renderer
// record or navigation grid is strongly retained by the session-wide hooks.
const visits=new WeakMap(),sources=new WeakMap();
const hooks={
 base(navigation){return sources.get(navigation)??navigation;},
 publish(world,base){
  const visit=visits.get(world.ground);
  if(!visit)return base;
  if(visit.base===base&&visit.applied===visit.destroyed&&visit.appliedBlocks===visit.blockers)return visit.navigation;
  // Successive hits only open space. Reuse the already-updated grids so that
  // breaking a tree does not revisit the house destroyed earlier in the slot.
  const incremental=visit.base===base&&visit.hadRemoval&&[...visit.applied].every(id=>visit.destroyed.has(id))&&
   [...visit.appliedBlocks].every(([id,blocks])=>visit.blockers.get(id)===blocks);
  const previous=incremental?visit.navigation:base;
  const removed=[];
  for(const obstacle of previous.obstacles){
   // A village building can own several separately named collision boxes.
   if(obstacleOwner(obstacle,visit.destroyed))removed.push(obstacle.id);
  }
  const added=[];
  for(const [id,blocks] of visit.blockers)if(!incremental||visit.appliedBlocks.get(id)!==blocks)added.push(...blocks);
  const revision=(world.placementRevision??0)+1;
  const opened=createAuthoredPlacementNavigation(previous,[],revision,{removedIds:removed,resetRoutes:visit.hadRemoval&&!incremental});
  let navigation=createAuthoredPlacementNavigation(opened,added,revision,{addedGridBuilder:applyRubbleGrids});
  // An incremental map must not retain a prototype chain of all past grids and cell maps.
  if(incremental&&navigation!==previous){
   navigation=Object.assign(Object.create(base),previous,opened,navigation);
  }
  if(navigation!==base)sources.set(navigation,base);
  visit.hadRemoval=removed.length>0||incremental;visit.base=base;visit.navigation=navigation;visit.applied=visit.destroyed;visit.appliedBlocks=visit.blockers;
  if(world.cave)refreshCave(world,visit,base);
  return navigation;
 },
};

// Rebuild the cave's baked clearance from surviving owners; keep terrain and laboratory
// boundaries in place. Ignore stale completions after a map, slot or editor transition.
function refreshCave(world,visit,base){
 const runtime=world.authoredPlacements,ground=world.ground;
 const ids=[...visit.destroyed].filter(id=>id!==CAVE_BREACH.id&&!id.startsWith('quest:')).sort();
 if(!ids.length&&!visit.caveSignature)return;
 const signature=JSON.stringify(ids);
 if(visit.caveSignature===signature&&visit.caveBase===base&&visit.runtime===runtime)return;
 visit.caveSignature=signature;visit.caveBase=base;visit.runtime=runtime;
 const token=visit.caveToken={};
 visit.worker?.terminate();visit.worker=null;
 async function prepare(){
  const api=await import('./cave-debris-clearance.js');
  const current=()=>visit.caveToken===token&&world.ground===ground&&world.authoredPlacements===runtime&&!world.scene?.isDisposed;
  if(!current())return;
  const field=await api.prepareCaveDebrisField(runtime,ids,worker=>{visit.worker=worker;});
  if(!current())return;
  visit.worker?.terminate();visit.worker=null;
  const nav=createAuthoredPlacementNavigation(visit.navigation,[],(world.placementRevision??0)+1,{force:true});
  nav.clearanceAt=field?.clearanceAt??base.clearanceAt;
  sources.set(nav,base);visit.navigation=world.navigation=nav;
  if(runtime)runtime._publishCaveCollision(field);
  else{world.terrain.authoredCaveCollision=field;world.caveFog?.fog.rebuildOccluders();}
  world.placementRevision=(world.placementRevision??0)+1;
 }
 prepare().catch(error=>{if(visit.caveToken===token){visit.worker?.terminate();visit.worker=null;console.warn('[MoonForest] cave destruction clearance',error);}});
}

export function cancelCaveDebris(world){const v=visits.get(world.ground);if(v){v.caveToken=null;v.worker?.terminate();v.worker=null;v.caveBase=null;}}

export function setDestructionHidden(world,record,hidden){
 if(!!record.destructionHidden===hidden&&(!hidden||record.authoredSuppressed))return false;
 record.destructionHidden=hidden;
 if(hidden){
  record.authoredSuppressed=true;
  const visibility=record.instance?world.authoredPlacements?.visibility:world.villageVisibility;
  visibility?.shadowFade?.active.delete(record);visibility?.shadowFade?.desired.delete(record);
  visibility?.castRecords?.delete(record);record.shadowCaster=false;
  if(record.min&&record.max&&world.bakedGroundShadow?.clearRect){
   const minX=record.min._x??record.min.x,maxX=record.max._x??record.max.x,minZ=record.min._z??record.min.z,maxZ=record.max._z??record.max.z;
   world.bakedGroundShadow.clearRect((minX+maxX)*0.5,(minZ+maxZ)*0.5,(maxX-minX)*0.5+2,(maxZ-minZ)*0.5+2);
  }
  for(const mesh of record.meshes){
   visibility?.cast?.delete(mesh);world.shadows?.removeShadowCaster(mesh,false);
  }
 }else if(!record.authoredSuppressionOwner&&!world.authoredPlacements?.lootedChests?.has(record.placement.id)){delete record.authoredSuppressed;}
 if(record.point)record.point.destructionHidden=hidden;
 if(!record.root.isDisposed())record.root.setEnabled(caveFogRootEnabled(record));
 return true;
}

export function applyDestroyed(world,ids,blockersById){
 if(!world?.gameplayV03||!world.ground||!world.navigation)return false;
 let visit=visits.get(world.ground);
 if(!visit){
  if(!destructionMaps.has(world.mapId))return false;
  visit={destroyed:new Set(),blockers:new Map(),hadRemoval:false};
  visits.set(world.ground,visit);world.destructionNavigation=hooks;
 }
 if(!visit.baseIds||visit.placements!==world.placements){
  visit.placements=world.placements;visit.baseIds=new Set((world.placements??[]).map(p=>p.id));
 }
 const desired=new Set();
 for(const id of ids??[]){
  if(visit.baseIds.has(id)||getDestructible(world.mapId,id)||world.authoredPlacements?.records?.has(id)||world.questDestructionRecords&&[...world.questDestructionRecords].some(r=>r.placement.id===id))desired.add(id);
 }
 const changed=visit.destroyed.size!==desired.size||[...desired].some(id=>!visit.destroyed.has(id));
 if(changed)visit.destroyed=desired;
 const blockers=new Map();
 for(const id of desired){const list=blockersById?.get(id);if(list?.length)blockers.set(id,list);}
 const newBlockers=blockers.size!==visit.blockers.size||[...blockers].some(([id,list])=>visit.blockers.get(id)!==list);
 if(newBlockers)visit.blockers=blockers;
 let visualChanged=false;
 function applyRecord(r){if(setDestructionHidden(world,r,desired.has(r.placement.id)))visualChanged=true;}
 for(const r of world.villagePrepared?.records??[])applyRecord(r);
 for(const r of world.authoredPlacements?.records?.values()??[])applyRecord(r);
 for(const r of world.questDestructionRecords??[])applyRecord(r);
 if(!changed&&!newBlockers&&!visualChanged)return false;
 if(world.mapId===CAVE_BREACH.mapId&&world.terrain){
  const open=desired.has(CAVE_BREACH.id);
  if(open===!!world.terrain.destructibleWall){
   world.terrain.destructibleWall=open?null:createCaveBreachOccluder(world.terrain);
   const {x,z}=CAVE_BREACH,r=5;
   world.caveFog?.fog.rebuildOccluders(undefined,{minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r});
  }
 }
 world.navigation=hooks.publish(world,hooks.base(world.navigation));
 if(world.villageVisibility){
  world.villageVisibility.timer=0;world.villageVisibility.shadowTimer=0;world.villageVisibility.shadowStateReady=false;
 }
 if(world.villageOutlines)world.villageOutlines.next=0;
 world.lighting?.invalidateStaticShadows?.();
 world.placementRevision=(world.placementRevision??0)+1;
 return true;
}
