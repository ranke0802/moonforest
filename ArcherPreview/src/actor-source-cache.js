// Bounded, scene-lifetime keep for released actor source containers
// (2026-11-27). The 0.3 village cast is 7 Tripo rigs of 98,432 animation keys
// each; every village visit parsed all of them again once the previous visit
// released them (Node, PC: 214-259 ms and ~131 MB of short-lived objects per
// visit). A released source that finished loading is parked here instead and
// revived by the next actor of the same asset; the oldest is disposed once the
// pool is over its budget.
//
// Lifetime: a pool belongs to one scene (WeakMap), and a parked entry is a
// scene-level source container with its own derived materials: never a map
// node, a map lifetime or a load signal. Nothing here keeps a list snapshot.
import {retainedSourceBytes} from './texture-memory.js';
const pools=new WeakMap();
const MIB=1024*1024;
// Budgets in MiB of estimated retained JS/GPU-side bytes. iPhone Safari has a
// process memory ceiling (1.5 GB-class kills seen before), so it parks nothing.
// Android touch caps at 64 MiB (2026-12-07 S23 28-min record: 128 MiB held
// 126.9 MiB + 25.1 MiB retained 4K buffers across maps and triggered 30 Full GCs).
export const ACTOR_SOURCE_CACHE_BUDGETS=Object.freeze({desktop:256,touch:64,ios:0});
export function actorSourceCacheProfile(nav=globalThis.navigator){
 const ua=String(nav?.userAgent??'');
 if(/iPhone|iPad|iPod/.test(ua)||(nav?.platform==='MacIntel'&&nav?.maxTouchPoints>1))return 'ios';
 return (nav?.maxTouchPoints??0)>0&&/Android|Mobile/.test(ua)?'touch':'desktop';
}
let defaultBudget=null;
export function setActorSourceCacheBudget(mib){defaultBudget=Number.isFinite(mib)&&mib>=0?mib:null;}
function budgetBytes(){return (defaultBudget??ACTOR_SOURCE_CACHE_BUDGETS[actorSourceCacheProfile()])*MIB;}
// Retained texture source buffers (_buffer/_bufferView kept by Babylon for
// WebGL context-loss recovery) live on the JS heap beside the rig keys.
export function estimateSourceTextureBytes(container){
 if(!container)return 0;
 const internals=new Set();
 const add=tex=>{const internal=tex?.getInternalTexture?.()??tex;if(internal&&(internal._buffer||internal._bufferView||internal._bufferViewArray||internal._bufferViewArrayArray))internals.add(internal);};
 for(const tex of container.textures??[])add(tex);
 for(const mat of container.materials??[])for(const tex of mat?.getActiveTextures?.()??[])add(tex);
 return internals.size?retainedSourceBytes(internals).bytes:0;
}
// Calibrated in Node on the cast rigs: 18.7 MB retained per rig with 69.8k kept
// keys and 10.2k vertices, plus Babylon context-recovery texture source buffers.
export function estimateSourceBytes(container){
 let keys=0,vertices=0;
 for(const group of container?.animationGroups??[])for(const row of group.targetedAnimations)keys+=row.animation.getKeys?.().length??0;
 for(const mesh of container?.meshes??[])vertices+=mesh.getTotalVertices?.()??0;
 return keys*240+vertices*128+estimateSourceTextureBytes(container);
}
function poolFor(scene){
 let pool=pools.get(scene);
 if(!pool){pool={entries:new Map(),bytes:0,textureBytes:0,parked:0,revived:0,evicted:0,rejected:0};pools.set(scene,pool);}
 return pool;
}
// Park a released source. owner: the factory (keys are per factory). finish: disposes it.
// Returns false when it was not kept (the caller disposes it as before).
export function parkActorSource(scene,owner,key,entry,finish){
 if(!scene||scene.isDisposed)return false;
 const pool=poolFor(scene),limit=budgetBytes(),textureBytes=estimateSourceTextureBytes(entry.container),bytes=estimateSourceBytes(entry.container);
 if(!(bytes>0)||bytes>limit){pool.rejected++;return false;}
 const id=owner.id+'|'+key;
 const previous=pool.entries.get(id);if(previous){pool.entries.delete(id);pool.bytes-=previous.bytes;pool.textureBytes-=previous.textureBytes;previous.finish();}
 pool.entries.set(id,{owner,entry,bytes,textureBytes,finish});pool.bytes+=bytes;pool.textureBytes+=textureBytes;pool.parked++;
 for(const [oldest,row] of pool.entries){if(pool.bytes<=limit)break;pool.entries.delete(oldest);pool.bytes-=row.bytes;pool.textureBytes-=row.textureBytes;pool.evicted++;row.finish();}
 return pool.entries.has(id);
}
export function reviveActorSource(scene,owner,key){
 const pool=pools.get(scene),id=owner.id+'|'+key,row=pool?.entries.get(id);
 if(!row)return null;
 pool.entries.delete(id);pool.bytes-=row.bytes;pool.textureBytes-=row.textureBytes;pool.revived++;return row.entry;
}
// A factory that goes away disposes its parked sources.
export function releaseActorSources(scene,owner){
 const pool=pools.get(scene);if(!pool)return;
 for(const [id,row] of pool.entries)if(row.owner===owner){pool.entries.delete(id);pool.bytes-=row.bytes;pool.textureBytes-=row.textureBytes;row.finish();}
}
export function inspectActorSourceCache(scene){
 const pool=pools.get(scene);
 return {budgetMiB:Math.round(budgetBytes()/MIB),profile:defaultBudget===null?actorSourceCacheProfile():'override',
  sources:pool?.entries.size??0,estimatedMiB:pool?Math.round(pool.bytes/MIB*10)/10:0,retainedTextureMiB:pool?Math.round(pool.textureBytes/MIB*10)/10:0,parked:pool?.parked??0,revived:pool?.revived??0,evicted:pool?.evicted??0,rejected:pool?.rejected??0};
}
