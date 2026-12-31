import {ResourceDownloads,resourceUrl,seenFor} from './resource-downloads.js';
import {prepareVillageStart} from './village-environment.js';
import {readMapManifest,setManifestCacheRevision} from './map-manifests.js';
import {registerResourceGraph} from './resource-cache.js';
import {MapLoadLifetime,mapLoadAbortError,mapLoadSnapshot,checkMapLoadSnapshot} from './map-load-lifetime.js';
import {loadingArtResources,loadingArtPath} from './loading-art.js';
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
  const downloads=new ResourceDownloads(fileSizes,base,{index:sizes,probeCacheKeys,adaptiveCacheKeys,probeConcurrency:world.gameplayV03?8:4,verifiedTtlMs:seenFor(world),concurrency:world.gameplayV03?4:1,packConcurrency:world.gameplayV03?3:1,arrivals:!!context.onFiles,firstWanted:!!context.onFiles});let released=false;const preparedUrls=new Set();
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
  if(verified){checked=[];for(const path of resources){const url=resourceUrl(path,base);if(verified.has(url)){preparedUrls.add(url);downloads.noteStored(url);}else checked.push(path);}}
  downloads.stats.prefetchVerifiedFiles=resources.length-checked.length;
  downloads.stats.initialPrefetchReusedFiles=0;
  let arriving=!!context.onFiles;
  const ready=paths=>downloads.whenStored(selectedPaths(paths).map(path=>resourceUrl(path,base)));
  const prefetchResources=(requested,{initial=false}={})=>lifetime.run(()=>{
    check();
    const paths=selectedPaths(requested);
    // The first plan is still under way (0.4): its files are waited for one by one, not behind the whole of it.
    if(initial&&arriving)return ready(requested).then(()=>{downloads.noteReuse(paths,{initial:true});downloads.stats.initialPrefetchReusedFiles+=paths.length;return {complete:true,loaded:0,total:0,ratio:1};});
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
  const job=downloads.prepare(checked,progress(onProgress));
  if(arriving)try{world.prefetchResources=prefetchResources;context.onFiles(ready,fileSizes);}catch(error){job.catch(()=>{});release();throw error;}
  let state;try{state=await lifetime.run(()=>job);check();}catch(error){release();throw error;}finally{arriving=false;}
  if(state.complete&&state.storageAvailable)for(const path of checked)preparedUrls.add(resourceUrl(path,base));
  world.prefetchResources=prefetchResources;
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
  const caveField=world.cave?prepareCaveCameraField():null;caveField?.catch(()=>{});
  const placing=options?.placedFiles?.().catch(()=>[]); // 0.4: what the placed props are made of, with the rest and not behind it
  const [village,sizes,ground,resident]=await lifetime.run(()=>Promise.all([prepareVillageStart(world,{lifetime,timeoutMs,timers}).then(value=>{context.prepared=value;return value;}),read('resource-index').then(value=>{if(value?.revision)setManifestCacheRevision(value.revision);return value;}),oldGround(world,read),world.cave?read('elena'):null]));check();
  // The manifest/setup wait is bounded. Do not impose a total 45s ceiling on
  // a healthy large 8K download that continues making byte progress.
  lifetime.finishDeadline();
  const placed=await placedOf(placing,sizes,context);
  // The same live player, sky, decoder and training target already own their
  // resources. Only destination-map bytes belong in this download progress.
  // Run the cave geometry worker in parallel with downloads rather than blocking them.
  const dl=prepareDownloads(world,base,sizes,[...village.resources,...ground.resources,...placed,...(resident?.resources??[])],village.plan,onProgress,onStream,context);
  await (caveField?lifetime.run(()=>Promise.all([dl,caveField])):dl);
  },options);
}

export async function prepareStartupResources(world,playerUrl,onProgress,onStream,options){
  return resourceSetup(world,async context=>{
  const {lifetime,check,timeoutMs,timers}=context,base=new URL('./',playerUrl),read=name=>readMapManifest(new URL(name+'.json',base),{timeoutMs,timers,signal:lifetime.signal});
  const playerName=playerUrl.pathname.split('/').at(-1).replace('.json','');
  context.usesPlayer2k=playerName===PLAYER_2K_KTX2;
  // Start growing the new cave in its worker right away so it overlaps resource-index, manifests and downloads.
  const caveField=world.cave?prepareCaveCameraField():null;caveField?.catch(()=>{});
  // Validate resource-index.json first (always no-cache) so its revision unlocks Cache Storage
  // reuse for player + all remaining manifests in one parallel batch on warm visits.
  const sizes=await lifetime.run(()=>read('resource-index'));check();
  if(sizes?.revision)setManifestCacheRevision(sizes.revision);
  // Her own files may be on the line already (beginPlayerFiles): then this download is the map's alone, and both are its end.
  const placing=options?.onPlan&&options.placedFiles?options.placedFiles().catch(()=>[]):null;
  const [player,village,ground,sky,environment,ktx,meshopt,resident]=await lifetime.run(()=>Promise.all([
    read(playerName).then(own=>options?.player?.(own)??own),prepareVillageStart(world,{lifetime,timeoutMs,timers}).then(value=>{context.prepared=value;return value;}),oldGround(world,read),read('sky'),read('environment'),read('ktx2-decoder'),read('meshopt-decoder'),world.cave?read('elena'):null]));check();lifetime.finishDeadline();
  // Configure the same decoder the GLTF loader uses before choosing which colour to
  // cache. The manifest is already in this document's cache. Workers are still lazy.
  if(world.gameplayV03){
    await lifetime.run(()=>initializeVillageKtx2({manifestUrl:new URL('ktx2-decoder.json',base),timeoutMs,timers}).catch(()=>{
      // Keep the original JPG plan if setup fails. Map loading owns the normal retry.
    }));
    check();
  }
  const decoders=[...Object.values(ktx.urls),meshopt.url],skies=world.cave?[]:[sky.texture],guests=resident?.resources??[],bar=sizes=>options?.onModelPlan?.(modelByteProgress(world.villagePromise?player.resources:[...village.resources,...player.resources],sizes));
  let hers=null,resources=[...loadingArtResources,...player.resources,...village.resources,...ground.resources,...guests,...skies,...(world.gameplayV03?[]:environment.assets.scarecrow.resources),...decoders];
  if(options?.onPlan){
    // 0.4: the map is built while its files come (2026-12-30; S23, first visit: 6 s of download, then 7 s of building). First what
    // everything waits for, then the models in the order in which they are built, then the heroine. The pictures of the other maps wait.
    if(options.playerFiles?.url.href===playerUrl.href&&!options.playerFiles.failed){await lifetime.run(()=>options.playerFiles.known);check();if(!options.playerFiles.failed)hers=options.playerFiles;}
    const placed=await placedOf(placing,sizes,context);
    const groups={decoders,ground:ground.resources,sky:skies,guests,player:player.resources},art=loadingArtPath(world.mapId),later=art?loadingArtResources.filter(path=>path!==art):[];
    resources=[...decoders,...ground.resources,...skies,...(art?[art]:loadingArtResources),...village.resources,...placed,...guests,...(hers?[]:player.resources)];
    // soon: what the title does not show of this map (first-picture.js), wanted as soon as nobody waits for the line.
    const soon=(village.laterResources??[]).filter(path=>!resources.includes(path));
    context.onFiles=(ready,fileSizes)=>{bar(fileSizes);options.onPlan({player,later,soon,ready:wanted=>hers&&wanted==='player'?hers.job:ready(typeof wanted==='string'?groups[wanted]:wanted)});};
  }
  const told=hers?joinProgress(hers,onProgress):onProgress,job=prepareDownloads(world,base,sizes,resources,village.plan,told,onStream,context);
  let fileSizes;if(hers){job.catch(()=>{});try{[fileSizes]=await lifetime.run(()=>Promise.all([job,hers.job,caveField]));}finally{hers.onProgress=null;}
    const more=hers.last,all=world.startupResources;if(more&&all)world.startupResources={...all,files:all.files+hers.files,downloadBytes:all.downloadBytes+more.total,cachedBytes:all.cachedBytes+more.cached};}
  else if(caveField){[fileSizes]=await lifetime.run(()=>Promise.all([job,caveField]));}
  else fileSizes=await job;
  if(!options?.onPlan)bar(fileSizes);
  return player;
  },options);
}

// Two downloads told as one: the card counts all the bytes.
function joinProgress(hers,tell){
  let map=null;const say=()=>{if(!map)return;const own=hers.last;tell?.(own?{...map,loaded:map.loaded+own.loaded,total:map.total+own.total,cached:map.cached+own.cached,complete:map.complete&&own.complete}:map);};
  hers.onProgress=say;return state=>{map=state;say();};
}
// The placed props' list is a small file of its own; a download does not wait longer than this for it. A file the size list does not know is left to the props' own loader.
const PLACED_WAIT_MS=600;
async function placedOf(placing,sizes,{lifetime,check,timers}){
  if(!placing)return [];
  const paths=await lifetime.run(()=>Promise.race([placing,new Promise(done=>(timers??globalThis).setTimeout(()=>done([]),PLACED_WAIT_MS))]));check();
  return paths.filter(path=>path.split('/').at(-1) in sizes.files);
}
/**
 * The heroine's own files need no world to be chosen (0.4): they are on the line while the engine's first scene is still being made, 1.2 s in which
 * nothing was fetched. More than half of all bytes of a first visit are hers. url: her list. The first plan leaves them out and waits for them
 * here; it takes them back when this has failed. → {url, known (which files), job (all in the store), last (bytes), failed, cancel()}
 */
export function beginPlayerFiles(url,{edition='moonforest-0.4',player:only=null,read=name=>readMapManifest(new URL(name+'.json',new URL('./',url))),create=(sizes,base,options)=>new ResourceDownloads(sizes,base,options)}={}){
  const name=url.pathname.split('/').at(-1).replace('.json',''),hers={url,files:0,last:null,onProgress:null,failed:false,settled:false};let downloads=null,stopped=false,know;
  hers.known=new Promise(resolve=>{know=resolve;});
  hers.job=(async()=>{
    const index=await read('resource-index');if(index?.revision)setManifestCacheRevision(index.revision);
    const player=await read(name).then(own=>only?.(own)??own);if(stopped)throw mapLoadAbortError();
    const sizes=startupFileSizes(index.files,{edition:true,mobile:true,usesPlayer2k:name===PLAYER_2K_KTX2});
    downloads=create(sizes,new URL('./',url),{index,adaptiveCacheKeys:true,probeConcurrency:8,verifiedTtlMs:seenFor({gameplayV03:true,edition}),concurrency:2,packConcurrency:1});
    hers.files=new Set(player.resources).size;know();
    return downloads.prepare(player.resources,state=>{hers.last=state;hers.onProgress?.(state);});
  })();
  hers.job.then(()=>{hers.settled=true;},()=>{hers.settled=hers.failed=true;}).then(know);
  hers.cancel=()=>{stopped=true;downloads?.cancel();};
  return hers;
}

// The first load's plan and download, begun before the first load itself (2026-12-30): while the page still fetches and reads the game's own
// script, nobody else uses the line. S23, first visit: the first byte of the world moved 3.6 s after the page, 3.1 s after the engine stood ready.
// It is the same preparation, only earlier: the lists are asked for at once, the plan is made from the same camera, the files go into the same store.
const START_LISTS=['sky','environment','ktx2-decoder','meshopt-decoder'];
/** Asks for the lists the first load reads. The index comes first: it tells whether the kept copies of the others still hold. */
export function warmStartupLists(playerUrl,{village='village',ground='village-ground',read=name=>readMapManifest(new URL(name+'.json',new URL('./',playerUrl)))}={}){
  const ask=name=>Promise.resolve().then(()=>read(name)).catch(()=>null);
  return ask('resource-index').then(index=>{
    if(!index)return null;if(index.revision)setManifestCacheRevision(index.revision);
    return Promise.all([playerUrl.pathname.split('/').at(-1).replace('.json',''),village,ground,...START_LISTS].map(ask));
  });
}
/**
 * Begins prepareStartupResources and hands it over later. take() gives the first load the same promise with its own callbacks, told
 * everything it has missed; from then on it is that load's own, errors and all. If the place, the camera (`key`), the list of the player or
 * the world has changed since, or the early beginning has already failed, it is thrown away and the load prepares itself as it always did.
 * overlap: the load wants to be told of the plan (onPlan) and builds while the files come; both sides have to agree on it.
 */
export function beginStartupResources(world,playerUrl,{key=()=>'',onEnd=null,overlap=false,...options}={},prepare=prepareStartupResources){
  const began=key(),before=mapLoadSnapshot(world,{loadOwner:false}),had=world.villagePrepared,told={};let own={};
  let progress=null,stream=null,last=null,failed=false,taken=false,settled=false;
  const tell=name=>value=>{told[name]=value;own[name]?.(value);};
  const job=prepare(world,playerUrl,state=>{last=state;progress?.(state);},state=>stream?.(state),{...options,onModelPlan:tell('onModelPlan'),...(overlap?{onPlan:tell('onPlan')}:{})});
  job.then(()=>{settled=true;onEnd?.(null);},error=>{settled=failed=true;onEnd?.(error);});
  const drop=()=>{
    if(!settled)world.cancelResourceDownloads?.();
    const prepared=world.villagePrepared;if(!prepared||prepared===had)return;
    world.villagePrepared=null;for(const record of prepared.records??[])record.root.dispose();
  };
  return {
    get state(){return {bytes:last,settled,failed,taken};},
    take(url,onProgress,onStream,options){
      const same=!taken&&!failed&&!!options?.onPlan===overlap&&url.href===playerUrl.href&&key()===began&&Object.keys(before).every(name=>world[name]===before[name]);
      if(!same){if(!taken){taken=true;drop();}return prepare(world,url,onProgress,onStream,options);}
      taken=true;progress=onProgress;stream=onStream;own=options??{};
      if(last)onProgress?.(last);for(const name in told)own[name]?.(told[name]);
      return job;
    },
    drop(){if(!taken){taken=true;drop();}},
  };
}
