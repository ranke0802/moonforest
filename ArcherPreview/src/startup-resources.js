import {ResourceDownloads,resourceUrl} from './resource-downloads.js';
import {prepareVillageStart} from './village-environment.js';
import {readMapManifest,setManifestCacheRevision} from './map-manifests.js';
import {registerResourceGraph} from './resource-cache.js';
import {MapLoadLifetime,mapLoadAbortError,mapLoadSnapshot,checkMapLoadSnapshot} from './map-load-lifetime.js';
import {loadingArtResources} from './loading-art.js';
import {prepareCaveCameraField} from './witch-cave-camera.js';
import {initializeVillageKtx2} from './village-ktx2.js';
import {sceneryPrefetchPaths} from './texture-replacements.js';
import {startupFileSizes} from './startup-file-sizes.js';
import {modelByteProgress} from './v03/model-byte-progress.js';
import {PLAYER_2K_KTX2} from './player-texture-profile.js';
import {landIsNew} from './v03/look/sky-old.js';

// The picture of the old ground: not asked for where the new look of the land paints it (0.4, village-ground.js).
const NO_GROUND=Object.freeze({resources:Object.freeze([])}),oldGround=(world,read)=>landIsNew(world)?NO_GROUND:read(world.groundManifest??'village-ground');

async function prepareDownloads(world,base,sizes,resources,plan,onProgress,onStream,context){
  const {lifetime,check}=context;check();const scene=world.scene;
  const fileSizes=startupFileSizes(sizes.files,{edition:world.gameplayV03,mobile:world.touchDevice,usesPlayer2k:context.usesPlayer2k});
  const selectedPaths=paths=>world.gameplayV03?sceneryPrefetchPaths(paths):paths;
  resources=selectedPaths(resources);
  const cacheProbe=new URLSearchParams(globalThis.location?.search).get('cacheProbe');
  const probeCacheKeys=!!world.gameplayV03&&cacheProbe==='1';
  const adaptiveCacheKeys=!!world.gameplayV03&&cacheProbe!=='0'&&!probeCacheKeys;
  const downloads=new ResourceDownloads(fileSizes,base,{index:sizes,probeCacheKeys,adaptiveCacheKeys,probeConcurrency:world.gameplayV03?8:4,verifiedTtlMs:world.gameplayV03?120000:0,concurrency:world.gameplayV03?4:1,packConcurrency:world.gameplayV03?3:1});let released=false;const preparedUrls=new Set();
  const cancel=()=>{downloads.cancel();lifetime.abort(mapLoadAbortError());};
  const abort=()=>downloads.cancel();lifetime.signal.addEventListener('abort',abort,{once:true});
  const release=()=>{if(released)return;released=true;preparedUrls.clear();cancel();lifetime.signal.removeEventListener('abort',abort);scene.onDisposeObservable.remove(observer);if(world.releaseResourceDownloads===release)Object.assign(world,{prefetchResources:null,releaseResourceDownloads:null,cancelResourceDownloads:null,resourceLoadLedger:null});};
  world.resourceDownloadStats=downloads.stats;
  world.resourceLoadLedger=downloads;
  // Protect this document's complete graph (including the other map) before
  // asking the worker to collect obsolete versions from earlier deployments.
  registerResourceGraph(sizes);
  const observer=scene.onDisposeObservable.addOnce(release);
  world.cancelResourceDownloads=cancel;
  world.releaseResourceDownloads=release;
  const progress=callback=>state=>{try{check();if(!released)callback?.(state);}catch{/* Old traffic cannot report into a new foreground load. */}};
  // 0.3: files the next-map prefetch stored a moment ago in this document are not
  // looked up again (S23 2026-11-27: one listing of the cache took 2.4 s). A file
  // lost since then is fetched by the model loader's normal cache/network read.
  const verified=world.nextMapPrefetch?.verifiedUrls?.(world.mapId)??null;let checked=resources;
  if(verified){checked=[];for(const path of resources){const url=resourceUrl(path,base);if(verified.has(url))preparedUrls.add(url);else checked.push(path);}}
  let state;try{state=await lifetime.run(()=>downloads.prepare(checked,progress(onProgress)));check();}catch(error){release();throw error;}
  if(state.complete&&state.storageAvailable)for(const path of checked)preparedUrls.add(resourceUrl(path,base));
  downloads.stats.prefetchVerifiedFiles=resources.length-checked.length;
  downloads.stats.initialPrefetchReusedFiles=0;
  world.prefetchResources=(requested,{initial=false}={})=>lifetime.run(()=>{
    check();
    const paths=selectedPaths(requested);
    // The foreground plan was just checked/downloaded as one batch. Do not
    // reopen CacheStorage and match those same files once per model. This proof
    // is only for that initial plan; streaming/revisits still check eviction.
    // Actual model/texture reads always go through the normal cache/network path.
    if(!initial)preparedUrls.clear();
    const missing=initial?paths.filter(path=>!preparedUrls.has(resourceUrl(path,base))):paths;
    if(initial)downloads.noteReuse(paths.filter(path=>preparedUrls.has(resourceUrl(path,base))),{initial:true});
    downloads.stats.initialPrefetchReusedFiles+=paths.length-missing.length;
    if(!missing.length)return {complete:true,loaded:0,total:0,ratio:1};
    return downloads.prepare(missing,progress(onStream));
  }).catch(error=>{try{check();onStream?.({complete:true,loaded:0,total:0,ratio:0});}catch{}throw error;});
  world.startupResources={files:new Set(resources).size,downloadBytes:state.total,cachedBytes:state.cached,initialLodModels:plan.length};
  return fileSizes;
}

async function resourceSetup(world,task,{signal,timeoutMs,timers}={}){
  // Make cancellation effective during the manifest phase, before a downloads
  // ledger exists. A new setup supersedes the previous map's entire ledger.
  world.cancelResourceDownloads?.();
  world.releaseResourceDownloads?.();
  const owner={};world.resourcePrepareOwner=owner;const snapshot=mapLoadSnapshot(world,{loadOwner:false}),previous=world.villagePrepared,lifetime=new MapLoadLifetime({signal,timeoutMs,timers,stage:'resource-manifests'});
  const check=()=>{if(world.resourcePrepareOwner!==owner)lifetime.abort(mapLoadAbortError());checkMapLoadSnapshot(world,snapshot,lifetime);};
  const observer=snapshot.scene.onDisposeObservable.addOnce(()=>lifetime.abort(mapLoadAbortError()));
  const cancelSetup=()=>lifetime.abort(mapLoadAbortError());
  world.cancelResourceDownloads=cancelSetup;
  const context={lifetime,check,timeoutMs,timers,prepared:null};
  try{return await task(context);}catch(error){lifetime.abort(error);if(world.resourcePrepareOwner===owner&&context.prepared&&world.villagePrepared===context.prepared&&context.prepared!==previous){for(const r of context.prepared.records??[])r.root.dispose();world.villagePrepared=null;}throw error;}finally{
    if(world.cancelResourceDownloads===cancelSetup)world.cancelResourceDownloads=null;
    lifetime.close();snapshot.scene.onDisposeObservable.remove(observer);
  }
}

export async function prepareMapResources(world,base,onProgress,onStream,options){
  return resourceSetup(world,async context=>{
  const {lifetime,check,timeoutMs,timers}=context;
  const read=name=>readMapManifest(new URL(name+'.json',base),{timeoutMs,timers,signal:lifetime.signal});
  const [village,sizes,ground,resident]=await lifetime.run(()=>Promise.all([prepareVillageStart(world,{lifetime,timeoutMs,timers}).then(value=>{context.prepared=value;return value;}),read('resource-index').then(value=>{if(value?.revision)setManifestCacheRevision(value.revision);return value;}),oldGround(world,read),world.cave?read('elena'):null,world.cave?prepareCaveCameraField():null]));check();
  // The manifest/setup wait is bounded. Do not impose a total 45s ceiling on
  // a healthy large 8K download that continues making byte progress.
  lifetime.finishDeadline();
  // The same live player, sky, decoder and training target already own their
  // resources. Only destination-map bytes belong in this download progress.
  await prepareDownloads(world,base,sizes,[...village.resources,...ground.resources,...(resident?.resources??[])],village.plan,onProgress,onStream,context);
  },options);
}

export async function prepareStartupResources(world,playerUrl,onProgress,onStream,options){
  return resourceSetup(world,async context=>{
  const {lifetime,check,timeoutMs,timers}=context,base=new URL('./',playerUrl),read=name=>readMapManifest(new URL(name+'.json',base),{timeoutMs,timers,signal:lifetime.signal});
  const playerName=playerUrl.pathname.split('/').at(-1).replace('.json','');
  context.usesPlayer2k=playerName===PLAYER_2K_KTX2;
  // Validate resource-index.json first (always no-cache) so its revision unlocks Cache Storage
  // reuse for player + all remaining manifests in one parallel batch on warm visits.
  const sizes=await lifetime.run(()=>read('resource-index'));check();
  if(sizes?.revision)setManifestCacheRevision(sizes.revision);
  const [player,village,ground,sky,environment,ktx,meshopt,resident]=await lifetime.run(()=>Promise.all([
    read(playerName),prepareVillageStart(world,{lifetime,timeoutMs,timers}).then(value=>{context.prepared=value;return value;}),oldGround(world,read),read('sky'),read('environment'),read('ktx2-decoder'),read('meshopt-decoder'),world.cave?read('elena'):null,world.cave?prepareCaveCameraField():null]));check();lifetime.finishDeadline();
  // Configure the same decoder the GLTF loader uses before choosing which colour to
  // cache. The manifest is already in this document's cache. Workers are still lazy.
  if(world.gameplayV03){
    await lifetime.run(()=>initializeVillageKtx2({manifestUrl:new URL('ktx2-decoder.json',base),timeoutMs,timers}).catch(()=>{
      // Keep the original JPG plan if setup fails. Map loading owns the normal retry.
    }));
    check();
  }
  const resources=[...loadingArtResources,...player.resources,...village.resources,...ground.resources,...(resident?.resources??[]),...(world.cave?[]:[sky.texture]),...(world.gameplayV03?[]:environment.assets.scarecrow.resources),...Object.values(ktx.urls),meshopt.url];
  const fileSizes=await prepareDownloads(world,base,sizes,resources,village.plan,onProgress,onStream,context);
  if(options?.onModelPlan){
    const modelFiles=world.villagePromise?player.resources:[...village.resources,...player.resources];
    options.onModelPlan(modelByteProgress(modelFiles,fileSizes));
  }
  return player;
  },options);
}
