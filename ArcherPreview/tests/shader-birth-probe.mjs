// Diagnostic only (not a test): which shader programs first appear after a map's load, on the real compressed map data.
// ALLOC_MAP=warrior-plains|warrior-v3 ALLOC_FRAMES=600 PROBE_MODE=v03 node --expose-gc tests/shader-birth-probe.mjs
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs';
const LOG=process.env.PROBE_LOG;const say=(...a)=>{const line=a.join(' ');if(LOG)appendFileSync(LOG,line+'\n');else console.log(line);};const T0=Date.now();
import v8 from 'node:v8';
// Node has no canvas: label textures (plains decor) only need a no-op 2D context.
{const ctx=new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):typeof k==='string'?(t[k]??(()=>{})):undefined,set:(t,k,v)=>{t[k]=v;return true;}});
 globalThis.OffscreenCanvas??=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return ctx;}};}
import {NullEngine,PBRMaterial,RawTexture,Vector3} from '@babylonjs/core';
import {VillageGroundDetail} from '../src/village-ground.js';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {createWorld,replaceWorldMap} from '../src/world.js';
import {loadStreamedVillage} from '../src/village-streamed-environment.js';
import {readMapContainer} from '../src/map-container.js';
import {WARRIOR_DIMENSIONS} from '../src/player-dimensions.js';
import {createWagonHorse} from '../src/v03/wagon-horse.js';
import {createStarfallAura} from '../src/v03/starfall-aura.js';
import {createHitMarks} from '../src/v03/hit-marks.js';
// PROBE_MODE (comma list, default none): horse = a mounted riding horse per visit,
// left after the next map loads like riding-horse.js; aura = one scene-lifetime
// Starfall aura bound to that horse root each visit (2026-11-27); v03 = the 0.3 world
// (gameplayV03: settlement scenery, fast route grids) instead of 0.2 (2026-11-28);
// stage (with v03) = before each departure the next map's arrival models are staged by
// v03/next-map-prefetch.js and the loader takes them (2026-11-28); hitmarks = one scene-lifetime
// v03/hit-marks.js that leaves a groove on each map's terrain and a flash, reset before leaving (2026-11-30).
const MODES=new Set((process.env.PROBE_MODE??'').split(',').map(s=>s.trim()).filter(Boolean));
// Only these are read; any other word (CLAUDE.md once listed resources,ground,frames,materials,cast)
// would otherwise pass silently as if it had been checked (2026-11-27 audit).
const KNOWN_MODES=new Set(['horse','aura','v03','stage','hitmarks']),unknownModes=[...MODES].filter(mode=>!KNOWN_MODES.has(mode));

const base=new URL('../public/assets/',import.meta.url),tick=()=>new Promise(r=>setTimeout(r,0));
const rounds=Number(process.argv[2]??3),snapshot=process.argv[3]??null;
// PROBE_ROUTE (2026-11-29, request 0006): comma list of characters to visit in order
// (warrior-v3 village, warrior-plains, warrior-v4 forest, warrior-v5 cave) instead of
// plains <-> village rounds. PROBE_TARGET_MAP limits the snapshot marks to one map id.
const ROUTE=process.env.PROBE_ROUTE?process.env.PROBE_ROUTE.split(',').map(s=>s.trim()).filter(Boolean):null;
const VISITS=ROUTE?ROUTE.length:rounds*2,characterAt=visit=>ROUTE?ROUTE[visit]:visit%2?'warrior-v3':'warrior-plains';
globalThis.location={href:'https://leak.test/game/?character=warrior-plains'};
globalThis.fetch=async url=>{if(String(url).startsWith('file:'))return new Response(readFileSync(new URL(String(url))));const name=new URL(url).pathname.split('/').at(-1);return new Response(readFileSync(new URL(name,base)));};
if(MODES.has('v03')){
 globalThis.matchMedia??=()=>({matches:true});
 const ctx=new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):typeof k==='string'?(t[k]??(()=>{})):undefined,set:(t,k,v)=>{t[k]=v;return true;}});
 globalThis.OffscreenCanvas??=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return ctx;}};
 await (await import('../src/fixed-layouts.js')).prepareFixedLayouts(['village','great-plains']);
}
const engine=new NullEngine({renderWidth:1560,renderHeight:720}),world=createWorld(engine,{plains:true,village:true,touchDevice:true,gameplayV03:MODES.has('v03')}),scene=world.scene;
engine.getCaps().instancedArrays=true;scene.defaultMaterial;scene.getOutlineRenderer();
await MeshoptDecoder.ready;MeshoptCompression._Default={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;}};
const readyRaw=()=>{for(const texture of scene.textures)if(texture.getInternalTexture())texture.getInternalTexture().isReady=true;};
const loadContainer=async(model,scene,options={})=>{
 const file=model.pathname.split('/').at(-1),modelUrl=new URL('content/'+file,base),gltf=JSON.parse(readFileSync(modelUrl));
 for(const b of gltf.buffers)if(b.uri){const bytes=readFileSync(new URL(b.uri,modelUrl));b.uri='data:application/octet-stream;base64,'+bytes.toString('base64');}
 const container=await readMapContainer(scene,gltf,'',{skipMaterials:true,fileName:file,...options}),geometry=container.meshes.filter(m=>m.getTotalVertices()>0);
 const materials=gltf.materials.map((source,i)=>{const m=new PBRMaterial(file+'-'+i,scene);m.albedoTexture=pixel(scene);return m;});
 for(const m of geometry)m.material=materials[gltf.meshes[0]?.primitives[0]?.material??0];container.materials.push(...materials);readyRaw();return container;
};
// Stand-ins for the GPU textures the map code expects (2026-11-20: the plains
// outskirts ground borrows the village floor's detail texture and each
// model's own colour texture).
const pixel=scene=>RawTexture.CreateRGBATexture(new Uint8Array([128,128,128,255]),1,1,scene);
const services={initialize:async()=>{},ground:async world=>{const material=world.floorMaterial;if(material&&!material.pluginManager?.getPlugin('MoonforestGroundDetail'))new VillageGroundDetail(material,pixel(world.scene));},loadContainer};
const SPAWNS={'witch-cave':{x:-42,z:43},'monster-forest':{x:0,z:46}};
const place=()=>{const p=SPAWNS[world.mapId]??(world.plains?{x:-55,z:37}:{x:0,z:70});world.camera.setTarget(new Vector3(p.x,world.terrain.heightAt(p.x,p.z)+WARRIOR_DIMENSIONS.stableFocusHeight,p.z));world.camera.alpha=1.2;world.camera.beta=.95;world.camera.radius=13;world.camera.getViewMatrix();world.camera.getProjectionMatrix();readyRaw();return p;};
const mb=()=>{globalThis.gc();const m=process.memoryUsage();return {heap:Math.round(m.heapUsed/1e6),ext:Math.round(m.external/1e6),ab:Math.round(m.arrayBuffers/1e6)};};
const weak=[];const log=[];let horse=null;const aura=MODES.has('aura')?createStarfallAura({scene}):null;
const hitMarks=MODES.has('hitmarks')?createHitMarks({scene,ground:(x,z)=>world.terrain.heightAt(x,z),clear:(from,to)=>world.navigation?.segmentClear?.(from,to,0,true)??true}):null;say('modes',[...MODES].join(',')||'none');if(unknownModes.length)say('unknown modes (not checked):',unknownModes.join(','),'- known:',[...KNOWN_MODES].join(','));
// Staging owner as main.js makes it, with the probe's container reader and no Cache Storage.
let stageClock=0;const stagedWeak=[];
if(MODES.has('stage')){
 const {createNextMapPrefetch}=await import('../src/v03/next-map-prefetch.js');
 world.nextMapPrefetch=createNextMapPrefetch({world,base:new URL('/assets/',location.href),now:()=>stageClock,stageBytes:Infinity,pause:tick,
  loadContainer:async(model,scene,options)=>{const container=await services.loadContainer(model,scene,options);stagedWeak.push(new WeakRef(container));return container;},
  downloads:()=>({prepare:async()=>({total:0,cached:0,loaded:0,complete:true,storageAvailable:true}),cancel(){}})});
}

// ---- shader birth probe (2026-12-05): which programs first appear after the load, and whose they are ----
const character=process.env.ALLOC_MAP??'warrior-plains';
if(character!=='warrior-plains')replaceWorldMap(world,character);
const p=place();await loadStreamedVillage(world,services);await tick();readyRaw();
const at=new Vector3(p.x,world.terrain.heightAt(p.x,p.z),p.z);world.lighting.follow(at,true);
const seen=new Set(Object.values(engine._compiledEffects));
const owners=effect=>{const out=new Set();for(const mesh of scene.meshes){const material=mesh.material;for(const sub of mesh.subMeshes??[]){if(sub.effect===effect||sub._drawWrapper?.effect===effect||Object.values(sub._drawWrappers??{}).some(w=>w?.effect===effect))out.add(`${mesh.name}|${material?.name}|${material?.getClassName?.()}`);}if(material?.getEffect?.()===effect)out.add(`${mesh.name}|${material.name}|${material.getClassName()}`);if(out.size>=3)break;}return [...out];};
const births=[];
const frame=(i,dt=1/60)=>{
 // Walk away from the arrival point in a straight line and back, turning, so far models stream in.
 const d=Math.min(i,2400-i)*.06;at.x=p.x+Math.cos(.6)*d;at.z=p.z+Math.sin(.6)*d;at.y=world.terrain.heightAt(at.x,at.z);
 world.camera.setTarget(at);world.camera.alpha=1.2+i*.002;
 world.lighting.follow(at);world.treeOcclusion?.update(world.camera.globalPosition,at,dt,WARRIOR_DIMENSIONS);
 world.villageVisibility?.update(world.camera.globalPosition,at,dt);world.meadow?.update(world.camera.globalPosition,dt);
 world.villageStreaming?.update?.(dt,at,world.camera);world.villageTextureStreaming?.update?.(dt);
 scene.render();readyRaw();
 for(const effect of Object.values(engine._compiledEffects))if(!seen.has(effect)){seen.add(effect);births.push({frame:i,name:typeof effect.name==='string'?effect.name:JSON.stringify(Object.keys(effect.name??{})),defines:String(effect.defines).replace(/#define /g,'').split('\n').filter(x=>/PLUGIN|INSTANCES|BONE_INFLUENCERS [1-9]|MORPH|ALPHATEST|VERTEXCOLOR|THIN|CLIP|MOONFOREST/.test(x)).join(' ').slice(0,200),owners:owners(effect)});}
};
say('effects after load',seen.size);
for(let i=0;i<2400;i++){frame(i);if(i%4===0)await tick();}
say(`map ${world.mapId} frames 2400 births ${births.length}`);
for(const b of births)say(`  f${b.frame} ${b.name} [${b.defines}] <= ${b.owners.join(' ; ').slice(0,260)}`);
engine.dispose();
