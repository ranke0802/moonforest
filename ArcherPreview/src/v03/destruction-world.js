import {createAuthoredPlacementNavigation} from '../authored-placement-runtime.js';
import {applyRubbleGrids} from './rubble-navigation.js';
import {caveFogRootEnabled} from '../cave-fog-of-war.js';
import {DESTRUCTIBLES,CAVE_BREACH,createCaveBreachOccluder,getDestructible} from './data/destructibles.js';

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
   if(!obstacle.instanceId&&visit.targets.some(t=>visit.destroyed.has(t.id)&&
    (obstacle.id===t.id||t.kind==='house'&&obstacle.id.startsWith(t.id+'-')&&/^\d+$/.test(obstacle.id.slice(t.id.length+1)))))removed.push(obstacle.id);
  }
  const added=[];
  for(const [id,blocks] of visit.blockers)if(!incremental||visit.appliedBlocks.get(id)!==blocks)added.push(...blocks);
  const revision=(world.placementRevision??0)+1;
  const opened=createAuthoredPlacementNavigation(previous,[],revision,{removedIds:removed,resetRoutes:visit.hadRemoval&&!incremental});
  const navigation=createAuthoredPlacementNavigation(opened,added,revision,{addedGridBuilder:applyRubbleGrids});
  if(navigation!==base)sources.set(navigation,base);
  visit.hadRemoval=removed.length>0||incremental;visit.base=base;visit.navigation=navigation;visit.applied=visit.destroyed;visit.appliedBlocks=visit.blockers;
  return navigation;
 },
};

function setHidden(world,record,hidden){
 if(!!record.destructionHidden===hidden)return false;
 record.destructionHidden=hidden;
 if(hidden){
  record.authoredSuppressed=true;
  const visibility=world.villageVisibility;
  visibility?.shadowFade?.active.delete(record);visibility?.shadowFade?.desired.delete(record);
  visibility?.castRecords?.delete(record);record.shadowCaster=false;
  for(const mesh of record.meshes){
   visibility?.cast?.delete(mesh);world.shadows?.removeShadowCaster(mesh,false);
  }
 }else if(!record.authoredSuppressionOwner){delete record.authoredSuppressed;}
 if(!record.root.isDisposed())record.root.setEnabled(caveFogRootEnabled(record));
 return true;
}

export function applyDestroyed(world,ids,blockersById){
 if(!world?.gameplayV03||!world.ground||!world.navigation)return false;
 let visit=visits.get(world.ground);
 if(!visit){
  const targets=DESTRUCTIBLES.filter(t=>t.mapId===world.mapId);
  if(!targets.length)return false;
  visit={targets,destroyed:new Set(),blockers:new Map(),records:[],hadRemoval:false};
  visits.set(world.ground,visit);world.destructionNavigation=hooks;
 }
 const desired=new Set();
 for(const id of ids??[])if(getDestructible(world.mapId,id))desired.add(id);
 const changed=visit.destroyed.size!==desired.size||[...desired].some(id=>!visit.destroyed.has(id));
 if(changed)visit.destroyed=desired;
 const blockers=new Map();
 for(const id of desired){const list=blockersById?.get(id);if(list?.length)blockers.set(id,list);}
 const newBlockers=blockers.size!==visit.blockers.size||[...blockers].some(([id,list])=>visit.blockers.get(id)!==list);
 if(newBlockers)visit.blockers=blockers;
 const records=world.villagePrepared?.records;
 if(records!==visit.sourceRecords){
  visit.sourceRecords=records;visit.records=records?.filter(r=>getDestructible(world.mapId,r.placement.id))??[];
 }
 let visualChanged=false;
 for(const r of visit.records)if(setHidden(world,r,desired.has(r.placement.id)))visualChanged=true;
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
