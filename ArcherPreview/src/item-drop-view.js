import {TransformNode} from '@babylonjs/core';
import {readMapManifest} from './map-manifests.js';
import {loadMapContainer} from './map-container.js';
import {MapLoadLifetime} from './map-load-lifetime.js';
import {instantiateStaticMap} from './static-map-instances.js';
import {prepareVillageInstancing} from './village-instancing.js';
import {applyVillageToon} from './village-toon.js';
import {prepareMapMaterials} from './map-shader-cache.js';
import {VillageOutlines,prepareVillageInkSource} from './village-outlines.js';
import {createChestLootFx} from './chest-loot-fx.js';
import {sampleChestFlight,lootSeed,dropItemTier} from './chest-loot-motion.js';
import {createDropContactShadows} from './drop-contact-shadow.js';

// Minimum longest axis in metres at the field camera's pickup distance.
const pickupSize=Object.freeze({apple:.24,'apple-pie':.44,'pet-food':.4,'moon-dew-herb':.42,'clue-bandage':.4,'contaminated-vial':.34,'goblin-club':.72,'memory-locket':.22,'clue-satchel':.46});

// Drop visuals use existing map assets and the existing scene/frame loop.
// looks (0.3, v03/drop-looks.js): drops it can show by their item (a real piece, a picture card)
// instead of a prop model; the rest keep the prop model.
export function createItemDropView(world,{baseUrl,readManifest=readMapManifest,loadContainer=loadMapContainer,onError=()=>{},looks=null}={}){
 const scene=world.scene;let disposed=false,version=0,scope=new AbortController(),manifest=null,manifestTask=null,ink=null,fx=null,shadowPool=null;const sources=new Map(),loading=new Map(),records=new Map(),failed=new Set(),stats={};
 const outlines=()=>ink??=new VillageOutlines(world,[],stats,{minimumCoverage:0,fadeCoverage:0});
 const effects=()=>fx??=createChestLootFx(scene,{cancelled:()=>disposed||scope.signal.aborted,onError});
 const shadows=()=>shadowPool??=createDropContactShadows(scene);
 const base=baseUrl??new URL(`${import.meta.env?.BASE_URL??'./'}assets/quest-props.json`,globalThis.location?.href??'http://localhost/'),current=v=>!disposed&&v===version&&!scene.isDisposed&&!scope.signal.aborted;
 async function request(id){if(sources.has(id)||loading.has(id)||loading.size||failed.has(id)||disposed)return;const v=version,signal=scope.signal,lifetime=new MapLoadLifetime({signal,stage:'item-drop-model'});let container;
 const task=(async()=>{try{
  manifestTask??=lifetime.run(()=>readManifest(base,{signal:lifetime.signal}));manifest=await manifestTask;lifetime.check();const config=manifest.assets?.[id],profile=config?.lods?.[1]??config?.lods?.[0];if(!profile)throw Error('드롭 소품 모델을 찾지 못했습니다: '+id);
  await lifetime.run(()=>world.prefetchResources?.(profile.resources??[]));container=await lifetime.run(()=>loadContainer(new URL(profile.model,base),scene,{signal:lifetime.signal,lifetime}),{onLate:value=>value?.dispose()});lifetime.check();
  const meshes=container.meshes.filter(m=>m.getTotalVertices?.()>0);prepareVillageInstancing(meshes);applyVillageToon(meshes,world.lighting);world.lighting?.registerMeshes?.(meshes);for(const mesh of meshes){mesh.isPickable=false;prepareVillageInkSource(mesh,{tinted:true});world.caveAtmosphere?.attachMaterial(mesh.material);world.caveFog?.attach(mesh.material);}await lifetime.run(()=>prepareMapMaterials(meshes,{cancelled:()=>!current(v)||lifetime.signal.aborted}));lifetime.check();await lifetime.run(()=>outlines().prepare(meshes,{tinted:true,cancelled:()=>!current(v)||lifetime.signal.aborted}));lifetime.check();if(!current(v))return;
  sources.set(id,{container,config});container=null;
 }catch(error){if(current(v)&&!signal.aborted){failed.add(id);onError(error);}}finally{container?.dispose();lifetime.close();if(loading.get(id)===task)loading.delete(id);}})();loading.set(id,task);return task;}
 function remove(id,record){ink?.removeRecords([record]);record.shadow?.dispose(false,false);record.root.dispose();records.delete(id);}
 // Records of the listed drops carry this sync's stamp; the rest are removed as before (was a new Set,
 // an id array and a [id,record] array per record on every sync).
 let syncStamp=0;const removeUnlisted=(record,id)=>{if(record.listed!==syncStamp)remove(id,record);};
 function sync(drops,dt,magnets=null){if(disposed||scene.isDisposed)return;const stamp=++syncStamp;for(let i=0;i<drops.length;i++){const listed=records.get(drops[i].id);if(listed)listed.listed=stamp;}records.forEach(removeUnlisted);
  const stepDt=Math.max(0,Math.min(.1,dt||0));
  for(const drop of drops){let record=records.get(drop.id);if(!record){
    const chest=drop.id.startsWith('chest:'),look=looks?.kind(drop)??null;
    let root,scale=1;
    if(look){
     if(!looks.ready(drop))continue;
     root=new TransformNode('item-drop-'+drop.id,scene);looks.attach(drop,root);
    }else{
    const source=sources.get(drop.model);if(!source){void request(drop.model);continue;}
    root=new TransformNode('item-drop-'+drop.id,scene);const asset=instantiateStaticMap(source.container,name=>'drop-'+drop.id+'-'+name);
    for(const child of asset.rootNodes)child.parent=root;
    const {bounds,height}=source.config,authoredScale=height/bounds[1];
    // TownTreasure persists 0.3 monster pickups with a foe: prefix.
    scale=chest||drop.id.startsWith('foe:')
      ?Math.max(authoredScale,(pickupSize[drop.model]??.34)/Math.max(...bounds))
      :authoredScale*.45;
    }
    root.scaling.setAll(scale);root.rotation.y=lootSeed(drop.id+':yaw')*Math.PI*2;root.position.copyFromFloats(drop.origin.x,drop.origin.y,drop.origin.z);
    const foot=looks?.shadowSize?.(drop)??{rx:.32,rz:.32,spin:false};
    const shadow=shadows().spawn('item-drop-shadow-'+drop.id);
    record={root,shadow,shadowRx:foot.rx,shadowRz:foot.rz,shadowSpin:foot.spin,floatNode:null,meshes:root.getChildMeshes(),placement:{kind:'ground-detail',lootTier:looks?.tier?.(drop)??dropItemTier(drop)},chest,seed:lootSeed(drop.id),yaw:root.rotation.y,age:0,settled:false,magnetActive:false};
    records.set(drop.id,record);if(!look&&(chest||looks))outlines().addRecords([record]);if(chest&&drop.effectEnabled!==false)effects();
   }
   if(!record.settled){record.age+=stepDt;if(record.chest){const p=sampleChestFlight(drop,record.age,record.seed);if(drop.effectEnabled!==false&&record.root.isEnabled()&&(!world.caveFog||world.caveFog.allowsPoint(record.root.position)))fx?.trail(record.root.position,p,record.placement.lootTier);record.root.position.set(p.x,p.y,p.z);record.root.rotation.set(p.tilt,record.yaw+p.turn,p.tilt*.3);record.settled=p.settled;}else{const t=Math.min(1,record.age/.6),travel=1-(1-t)*(1-t),bounce=t<.72?Math.sin(Math.PI*t/.72)*.38:Math.sin(Math.PI*(t-.72)/.28)*.075;record.root.position.set(drop.origin.x+(drop.position.x-drop.origin.x)*travel,drop.origin.y+(drop.position.y-drop.origin.y)*travel+bounce,drop.origin.z+(drop.position.z-drop.origin.z)*travel);record.settled=t===1;}record.root.computeWorldMatrix(true);if(record.settled){record.root.freezeWorldMatrix();record.floatNode=looks?.decorate?.(drop,record.root)??null;}}
   else{
    const m=magnets?.get?.(drop.id);
    if(m){
     if(record.root.isWorldMatrixFrozen)record.root.unfreezeWorldMatrix();
     record.root.position.set(m.x,m.y,m.z);
     record.root.rotation.y+=stepDt*7.5;
     record.magnetActive=true;
    }else if(record.magnetActive){
     record.root.position.set(drop.position.x,drop.position.y,drop.position.z);
     record.root.computeWorldMatrix(true);
     record.root.freezeWorldMatrix();
     record.magnetActive=false;
    }
   }
   record.fogVisible=!world.caveFog||world.caveFog.allowsPoint(record.root.position);record.root.setEnabled(record.fogVisible);
   if(record.shadow){
    const rx=record.root.position.x,rz=record.root.position.z;
    const gy=world.terrain?.heightAt?.(rx,rz)??drop.position.y??0;
    const lift=record.floatNode?record.floatNode.position.y*(Math.abs(record.root.scaling.x)||1):0;
    const alt=Math.max(0,record.root.position.y+lift-gy);
    const syaw=record.shadowSpin?record.root.rotation.y+(record.floatNode?.rotation.y??0):0;
    shadowPool?.place(record.shadow,rx,gy,rz,record.shadowRx,record.shadowRz,syaw,alt);
    record.shadow.setEnabled(record.fogVisible);
   }
  }
  fx?.update(dt);looks?.update?.(dt);
 }
 function clear(){version++;scope.abort();scope=new AbortController();fx?.dispose();fx=null;ink?.dispose();ink=null;for(const [id,record]of records)remove(id,record);shadowPool?.dispose();shadowPool=null;looks?.clear();for(const {container}of sources.values())container.dispose();sources.clear();loading.clear();failed.clear();manifest=null;manifestTask=null;}
 const api={sync,prepareEffects:()=>Promise.all([effects().preparation,shadows().prepare(),looks?looks.prepare():Promise.resolve()]).then(([ready])=>ready),openChest(position,tier){effects().burst(position,tier);},ready:id=>records.get(id)?.settled===true&&records.get(id)?.root.isEnabled()===true,clear,inspect:()=>({models:sources.size,loading:loading.size,visible:records.size,failed:[...failed],outlineInstances:ink?.entries.length??0,effects:fx?.inspect()??null}),dispose(){if(disposed)return;clear();disposed=true;scope.abort();scene.onDisposeObservable.remove(observer);}};const observer=scene.onDisposeObservable.addOnce(()=>api.dispose());return api;
}
