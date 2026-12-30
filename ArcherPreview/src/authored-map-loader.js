import index from './authored-map-index.json' with {type:'json'};
import {authoredMapPath} from './authored-map-path.js';
import {drawnByHand,landIsNew,lightModel} from './v03/look/sky-old.js';

export const authoredMapStorageKey=mapId=>'moonforest-0.1:placements:applied:'+mapId;
export const authoredMapDraftKey=mapId=>'moonforest-0.1:placements:draft:'+mapId;
export const AUTHORED_MAP_INDEX=index;

export function authoredMapReference(mapId,storage,registry=index){
 if(registry.version!==1||!registry.maps||typeof registry.maps!=='object'||Array.isArray(registry.maps))throw new Error('배치 레지스트리 버전을 지원하지 않습니다.');
 let local=null;try{local=storage?.getItem(authoredMapStorageKey(mapId));}catch{}
 if(local!==null&&local!==undefined){if(local.length>512*1024)throw new Error('저장된 배치 파일이 512 KiB를 초과했습니다.');return {kind:'browser-applied',document:JSON.parse(local)};}
 const entry=registry.maps?.[mapId];
 if(entry===undefined)return null;
 if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some(key=>!['path','sha256','revision','baseRevision'].includes(key))||!authoredMapPath(mapId,entry.path)||!/^[a-f0-9]{64}$/.test(entry.sha256))throw new Error('배치 레지스트리 경로 또는 해시가 잘못되었습니다.');
 if(!Number.isSafeInteger(entry.revision)||entry.revision<0||typeof entry.baseRevision!=='string'||!/^base-v1-[0-9a-f]{16}$/.test(entry.baseRevision))throw new Error('배치 레지스트리 revision 또는 baseRevision이 잘못되었습니다.');
 return {kind:'project-file',...entry};
}

const verifiedDocuments=new Map();
const inFlightDocuments=new Map();
let moduleBundlePromise=null;

function loadAuthoredModules(){
 return moduleBundlePromise??=Promise.all([import('./asset-catalog.js'),import('./authored-placement-runtime.js'),import('./map-load-lifetime.js'),import('./placement-document.js')]).catch(error=>{moduleBundlePromise=null;throw error;});
}

async function fetchVerifiedAuthoredDocument(url,expectedSha256,signal){
 const readOnce=async cacheMode=>{
  const response=await fetch(url,{cache:cacheMode,signal});
  if(!response.ok)throw new Error('배치 파일 HTTP '+response.status);
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength>512*1024)throw new Error('배치 파일이 512 KiB를 초과했습니다.');
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const sha256=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
  return {bytes,sha256};
 };
 // URL carries immutable ?v=<sha256>; use browser HTTP cache first and revalidate once on mismatch.
 let attempt=await readOnce('default');
 if(attempt.sha256!==expectedSha256)attempt=await readOnce('no-cache');
 if(attempt.sha256!==expectedSha256)throw new Error('배치 파일 해시가 등록 내용과 다릅니다.');
 return JSON.parse(new TextDecoder().decode(attempt.bytes));
}

// 0.3 startup/travel helper: overlaps dynamic module imports + content-addressed JSON fetch
// with loadVillage() so loadAuthoredMap() hits RAM immediately once terrain/scenery finish.
export function preloadAuthoredMap(mapId,{storage,registry=index,baseUrl=globalThis.location?.href}={}){
 const reference=authoredMapReference(mapId,storage,registry);
 if(!reference)return Promise.resolve(null);
 void loadAuthoredModules().catch(()=>{});
 if(reference.document||!baseUrl)return Promise.resolve(null);
 const url=new URL(reference.path,new URL('./',baseUrl));url.searchParams.set('v',reference.sha256);
 const key=`${url.href}|${reference.sha256}`;
 if(verifiedDocuments.has(key))return Promise.resolve(verifiedDocuments.get(key));
 if(inFlightDocuments.has(key))return inFlightDocuments.get(key);
 const task=fetchVerifiedAuthoredDocument(url,reference.sha256,undefined).then(doc=>{
  if(verifiedDocuments.size>=16)verifiedDocuments.delete(verifiedDocuments.keys().next().value);
  verifiedDocuments.set(key,doc);
  return doc;
 }).catch(()=>null).finally(()=>{if(inFlightDocuments.get(key)===task)inFlightDocuments.delete(key);});
 inFlightDocuments.set(key,task);
 return task;
}

// 0.4: the village's new wall and yards take the place of a few edited props too (v03/village-works.js).
async function placedOnly(world,document){
 if(!world.gameplayV03||world.mapId!=='village')return document;
 const {keepsPlace}=await import('./v03/village-works.js');return {...document,instances:document.instances.filter(row=>keepsPlace({id:row.instanceId,asset:row.assetId,kind:row.assetId.startsWith('tree')?'tree':row.assetId==='rail-fence'?'fence':'shrub',x:row.transform.position[0],z:row.transform.position[2]}))};
}
/** What the placed props of this map are made of: with the first download instead of one after the other behind it (2026-12-30). Names nothing if the list cannot be read. */
export async function authoredMapResources(world,options={}){
 try{
  const reference=authoredMapReference(world.mapId,options.storage,options.registry);if(!reference||world.duelArena)return [];
  const placed=reference.document??await preloadAuthoredMap(world.mapId,options);if(!placed?.instances)return [];
  const [{ASSET_CATALOG},{placedSources}]=await loadAuthoredModules(),{instances}=await placedOnly(world,placed);
  return [...new Set((await Promise.all(placedSources(drawnByHand(world,instances),{catalog:ASSET_CATALOG,world,light:(id,config)=>landIsNew(world)?lightModel(id,config,!!world.touchDevice):config,baseUrl:new URL(import.meta.env?.BASE_URL??'/',globalThis.location?.href??'http://localhost/')}))).flat())];
 }catch{return [];}
}

export async function loadAuthoredMap(world,{storage,registry=index,onCommit=()=>{},baseUrl=globalThis.location?.href,runtimeOptions={}}={}){
 const reference=authoredMapReference(world.mapId,storage,registry);if(!reference)return null;
 const mapId=world.mapId,scene=world.scene,generation=world.toolGeneration;
 const [{ASSET_CATALOG},{AuthoredPlacementRuntime},{MapLoadLifetime},{validatePlacementDocument,createBasePlacementManifest}]=await loadAuthoredModules();
 if(world.mapId!==mapId||world.scene!==scene||scene.isDisposed||world.toolGeneration!==generation)throw Object.assign(new Error('배치 로딩 중 지역이 변경되었습니다.'),{name:'AbortError'});
 let document=reference.document;
 if(!document){
  const url=new URL(reference.path,new URL('./',baseUrl));url.searchParams.set('v',reference.sha256);
  const key=`${url.href}|${reference.sha256}`;
  if(verifiedDocuments.has(key)){
   document=structuredClone(verifiedDocuments.get(key));
  }else{
   const lifetime=new MapLoadLifetime({stage:'authored-map'});world.authoredDataLifetime=lifetime;
   const observer=scene.onDisposeObservable.addOnce(()=>lifetime.abort());
   try{
    const preloaded=inFlightDocuments.has(key)?await lifetime.run(()=>inFlightDocuments.get(key)):null;
    const verified=preloaded??await lifetime.run(()=>fetchVerifiedAuthoredDocument(url,reference.sha256,lifetime.signal));
    if(verifiedDocuments.size>=16)verifiedDocuments.delete(verifiedDocuments.keys().next().value);
    verifiedDocuments.set(key,verified);
    document=structuredClone(verified);
   }finally{lifetime.close();scene.onDisposeObservable.remove(observer);if(world.authoredDataLifetime===lifetime)world.authoredDataLifetime=null;}
  }
 }
 if(world.mapId!==mapId||world.toolGeneration!==generation)throw Object.assign(new Error('배치 로딩 중 지역이 변경되었습니다.'),{name:'AbortError'});
 if(reference.kind==='project-file'&&(document.revision!==reference.revision||document.baseRevision!==reference.baseRevision))throw new Error('배치 파일 revision/baseRevision이 레지스트리와 다릅니다.');
 // (one list of the base for the check and for the runtime: until 2026-12-30 each worked it out for itself)
 const baseManifest=createBasePlacementManifest(mapId,{catalog:ASSET_CATALOG,placements:world.placements});
 document=validatePlacementDocument(document,{catalog:ASSET_CATALOG,baseManifest});
 document=await placedOnly(world,document);
 if(world.mapId!==mapId||world.toolGeneration!==generation)throw Object.assign(new Error('배치 로딩 중 지역이 변경되었습니다.'),{name:'AbortError'});
 const existing=world.authoredPlacements,reuse=existing&&!existing.disposed&&existing.mapId===mapId;
 const runtime=reuse?existing:new AuthoredPlacementRuntime(world,{...runtimeOptions,catalog:ASSET_CATALOG,onCommit,baseManifest});
 try{await runtime.apply(document);world.authoredPlacements=runtime;return runtime;}catch(error){if(!reuse)runtime.dispose();throw error;}
}
