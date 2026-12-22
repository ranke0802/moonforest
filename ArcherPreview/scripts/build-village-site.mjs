import { readFile, writeFile, readdir, mkdir, copyFile, realpath } from 'node:fs/promises';
import { resolve, relative, dirname, isAbsolute, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import { hash } from './resource-pack.js';
import { VILLAGE_ASSET_IDS } from '../src/village-layout.js';
import { validVillageTextureProfile } from '../src/village-texture-budget.js';
import {buildResourceBundles,verifyResourceBundles} from './resource-bundles.mjs';
import {verifyRuntimeModuleGraph} from './runtime-module-graph.mjs';
import {ASSET_CATALOG} from '../src/asset-catalog.js';
import {createBasePlacementManifest,validatePlacementDocument} from '../src/placement-document.js';
import {authoredMapPath} from '../src/authored-map-path.js';
import {listRegisteredCinematics,DEFAULT_CINEMATIC_REFERENCES} from '../src/cinematic-registry.js';
import {validateCinematicDocument} from '../src/cinematic-document.js';
import {getCinematicDefinitions} from '../src/cinematic-assets.js';
import {refreshCinematicCatalog} from './refresh-cinematic-catalog.mjs';
import {approvedR2SceneryVersion} from './approved-scenery-policy.mjs';
import {gltfCatalogMetadata} from './asset-catalog-metadata.mjs';

const project=resolve(import.meta.dirname,'..');
const contentName=/^[a-f0-9]{64}\.(?:gltf|bin|png|jpg|jpeg|webp|ktx2|js|wasm|wav|mp3)$/;

function contentReferences(value,result=[]){
  if(typeof value==='string'&&/^(?:\.\/)?content\//.test(value))result.push(value);
  else if(Array.isArray(value))for(const item of value)contentReferences(item,result);
  else if(value&&typeof value==='object')for(const item of Object.values(value))contentReferences(item,result);
  return result;
}

// Traverse live manifests and glTF dependencies, not public's raw source files.
// Both './content/' and sky.json's 'content/' spelling resolve identically.
// skipManifest/scan/skipContent: the 0.3-only deployment (edition-deployment.mjs) leaves out manifests no 0.3
// path opens, reads a manifest's references from a pruned copy and drops named content files.
// onAbsent(path): called for a content file that is not on disk, instead of failing (only for a listing that publishes nothing).
export async function collectVillageSiteFiles(publicDirectory,{requireCompleteVillage=true,catalog=ASSET_CATALOG,skipManifest=null,scan=null,skipContent=null,onAbsent=null}={}){
  const publicRoot=resolve(publicDirectory),assetsRoot=resolve(publicRoot,'assets'),files=new Map(),pending=[];
  const manifests=(await readdir(assetsRoot,{withFileTypes:true})).filter(e=>e.isFile()&&e.name.endsWith('.json')&&!['village-fixture.json','resource-index.json'].includes(e.name)&&!skipManifest?.(e.name));
  if(requireCompleteVillage){
    const village=JSON.parse(await readFile(resolve(assetsRoot,'village.json'),'utf8'));
    if(!village.complete||village.developmentFixture||village.availableAssetCount!==25||Object.keys(village.assets??{}).length!==25||VILLAGE_ASSET_IDS.some(id=>village.assets[id]?.visualReview!=='APPROVED'))throw new Error('The production village needs all 25 approved assets; fixtures cannot be published.');
    if(village.geometryLod?.nearColorResolution!==4096)throw new Error('Production needs original mobile near geometry, at most 4K color, and two geometry LODs.');
    for(const [id,a] of Object.entries(village.assets)){
      if(!a.geometryLod||a.lods?.length!==3||a.mobileNear?.triangles!==a.lods[0].triangles||!validVillageTextureProfile(a.highTextures))throw new Error('Production needs original mobile near geometry, at most 4K color, and two geometry LODs.');
      let approvedR2=false;
      if(a.r2Geometry){
        const reference=a.lods[0].model;
        if(typeof reference!=='string'||!/^\.\/content\/[a-f0-9]{64}\.gltf$/.test(reference))throw new Error('Unsafe R2 near model reference: '+id);
        const bytes=await readFile(resolve(assetsRoot,reference)),gltf=JSON.parse(bytes),metadata=gltfCatalogMetadata(gltf);
        approvedR2SceneryVersion(id,a,{contentHash:hash(bytes),triangles:metadata.triangles});approvedR2=true;
      }
      if(!(a.lods[2].triangles<a.lods[1].triangles&&(a.lods[1].triangles<a.lods[0].triangles||approvedR2)))throw new Error('Production needs the original reduced distant geometry LODs: '+id);
    }
  }
  const enqueue=(url,base)=>{
    if(url.startsWith('data:'))return;
    const absolute=fileURLToPath(new URL(url,pathToFileURL(base))),local=relative(publicRoot,absolute).split(sep).join('/');
    if(!local.startsWith('assets/content/')||!contentName.test(local.slice('assets/content/'.length)))throw new Error(`Unsupported publish dependency: ${url}`);
    if(skipContent?.(local.slice('assets/content/'.length)))return;
    pending.push({absolute,local});
  };
  for(const entry of manifests){
    const absolute=resolve(assetsRoot,entry.name),bytes=await readFile(absolute),data=JSON.parse(bytes);
    if(data.developmentFixture)throw new Error(`Development manifest cannot be published: ${entry.name}`);
    files.set(`assets/${entry.name}`,{absolute,bytes:bytes.length});
    for(const url of contentReferences(scan?scan(entry.name,data):data))enqueue(url,absolute);
  }
  while(pending.length){
    const {absolute,local}=pending.pop();if(files.has(local))continue;
    let bytes;try{bytes=await readFile(absolute);}catch(error){if(error.code!=='ENOENT'||!onAbsent)throw error;onAbsent(local);continue;}
    const name=local.split('/').at(-1);
    if(hash(bytes)!==name.slice(0,64))throw new Error(`Content hash mismatch: ${local}`);
    files.set(local,{absolute,bytes:bytes.length});
    if(local.endsWith('.gltf')){
      const gltf=JSON.parse(bytes);
      for(const item of [...(gltf.buffers??[]),...(gltf.images??[])])if(item.uri)enqueue(item.uri,absolute);
    }
  }
  for(const entry of await readdir(publicRoot,{withFileTypes:true})){
    if(!entry.isFile()||!(entry.name==='resource-cache.js'||entry.name==='app.webmanifest'||entry.name==='moonforest-help.html'||/notice|licen[cs]e|credits|copying/i.test(entry.name)))continue;
    if(!/\.(?:js|txt|md|html|json|webmanifest)$/i.test(entry.name)&&entry.name.includes('.'))continue;
    const absolute=resolve(publicRoot,entry.name);files.set(entry.name,{absolute,bytes:(await readFile(absolute)).length});
  }
  if(!files.has('resource-cache.js'))throw new Error('Persistent resource-cache worker is missing.');
  let authoredIndex;
  try{authoredIndex=JSON.parse(await readFile(resolve(publicRoot,'../src/authored-map-index.json'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
  if(authoredIndex){
    if(authoredIndex.version!==1||!authoredIndex.maps||Array.isArray(authoredIndex.maps))throw new Error('Unsupported authored map registry');
    for(const [mapId,entry]of Object.entries(authoredIndex.maps)){
      if(!['village','great-plains','monster-forest','witch-cave'].includes(mapId)||!authoredMapPath(mapId,entry.path))throw new Error('Unsafe authored map path');
      const absolute=resolve(publicRoot,entry.path),bytes=await readFile(absolute);if(bytes.length>512*1024||hash(bytes)!==entry.sha256)throw new Error('Authored map size/hash mismatch');
      const document=validatePlacementDocument(JSON.parse(bytes),{catalog,baseManifest:createBasePlacementManifest(mapId,{catalog})});
      if(document.mapId!==mapId||document.revision!==entry.revision||document.baseRevision!==entry.baseRevision)throw new Error('Authored map registry metadata mismatch');
      files.set(entry.path,{absolute,bytes:bytes.length});
    }
  }
  let cinematicIndex;
  try{cinematicIndex=JSON.parse(await readFile(resolve(publicRoot,'../src/cinematic-registry.json'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
  if(cinematicIndex)for(const entry of listRegisteredCinematics(cinematicIndex)){
    const absolute=resolve(publicRoot,entry.url),bytes=await readFile(absolute);
    if(bytes.length!==entry.bytes||hash(bytes)!==entry.sha256)throw new Error('Registered cinematic size/hash mismatch');
    const instanceIds=createBasePlacementManifest(entry.mapId,{catalog}).instances.map(row=>row.instanceId);
    if(authoredIndex?.maps[entry.mapId]){const overlay=JSON.parse(await readFile(resolve(publicRoot,authoredIndex.maps[entry.mapId].path),'utf8'));instanceIds.push(...overlay.instances.map(row=>row.instanceId));}
    const result=validateCinematicDocument(bytes.toString('utf8'),{...DEFAULT_CINEMATIC_REFERENCES,catalog,actorDefinitions:getCinematicDefinitions(catalog),migrateCatalogRevision:true,instanceIds}),document=result.document;
    if(!result.valid)throw new Error('Registered cinematic document validation failed: '+JSON.stringify(result.errors));
    if(document.cutsceneId!==entry.cutsceneId||document.mapId!==entry.mapId||document.duration!==entry.duration||(result.sourceCatalogRevision??document.catalogRevision)!==entry.catalogRevision)throw new Error('Registered cinematic metadata mismatch');
    files.set(entry.url,{absolute,bytes:bytes.length});
  }
  return {files,manifestCount:manifests.length};
}

export async function buildVillageSite(){
  // Resolve and check the dedicated generated directory before Vite empties it.
  const outDir=resolve(project,'dist-village'),child=relative(project,outDir);
  if(!child||child.startsWith('..')||isAbsolute(child))throw new Error('Build directory must stay inside the project.');
  try{
    const actualChild=relative(await realpath(project),await realpath(outDir));
    if(!actualChild||actualChild.startsWith('..')||isAbsolute(actualChild))throw new Error('Build directory resolves outside the project.');
  }catch(error){if(error.code!=='ENOENT')throw error;}
  const publicRoot=resolve(project,'public');
  const resourceInventory=await collectVillageSiteFiles(publicRoot);
  const sizes=Object.fromEntries([...resourceInventory.files].filter(([path])=>path.startsWith('assets/content/')).map(([path,info])=>[path.split('/').at(-1),info.bytes]).sort(([a],[b])=>a.localeCompare(b)));
  await writeFile(resolve(publicRoot,'assets/resource-sizes.json'),JSON.stringify({version:1,files:sizes})+'\n');
  const {files,manifestCount}=await collectVillageSiteFiles(publicRoot);
  // Regenerate every deployment, from live manifests only. Old packs and old
  // content copies in the workspace cannot enter the published inventory.
  const resourceIndex=await buildResourceBundles(publicRoot,files);
  const bundleAudit=await verifyResourceBundles(publicRoot,resourceIndex);
  const catalogUpdate=await refreshCinematicCatalog({projectRoot:project});
  await collectVillageSiteFiles(publicRoot,{catalog:catalogUpdate.catalog});
  for(const path of ['resource-index.json',...resourceIndex.bundles.map(p=>p.url)]){
    const absolute=resolve(publicRoot,'assets',path);files.set('assets/'+path,{absolute,bytes:(await readFile(absolute)).length});
  }
  // Resolve public URLs in HTML (including the installed-app manifest) while
  // copying only the verified graph below, not public's raw model sources.
  let runtimeGraph;
  await build({root:project,publicDir:publicRoot,plugins:[{name:'verify-runtime-module-graph',async generateBundle(_options,bundle){
    runtimeGraph=verifyRuntimeModuleGraph(bundle);
    const chunks=Object.values(bundle).filter(item=>item.type==='chunk').map(item=>({fileName:item.fileName,isEntry:item.isEntry,imports:item.imports,dynamicImports:item.dynamicImports,bytes:Buffer.byteLength(item.code),moduleIds:Object.keys(item.modules)}));
    await mkdir(resolve(project,'reports'),{recursive:true});await writeFile(resolve(project,'reports/runtime-module-origins.json'),JSON.stringify({version:1,chunks},null,2)+'\n');
  }}],build:{outDir,emptyOutDir:true,copyPublicDir:false,rolldownOptions:{input:{game:resolve(project,'index.html'),cinematicStudio:resolve(project,'cinematic-studio.html')}}}});
  const directories=new Set();
  for(const [local,info]of files){
    const target=resolve(outDir,local),folder=dirname(target);
    if(!directories.has(folder)){await mkdir(folder,{recursive:true});directories.add(folder);}
    await copyFile(info.absolute,target);
  }
  // Publish exactly this verified build, excluding old bundles and source copies.
  const deploymentFiles=[];
  async function inventory(folder){
    for(const entry of await readdir(folder,{withFileTypes:true})){
      const path=resolve(folder,entry.name);
      if(entry.isDirectory())await inventory(path);
      else if(entry.isFile()){
        let bytes=await readFile(path);
        // The same inventory must validate on Windows and Linux checkouts.
        // Never rewrite content-addressed resources; their names encode bytes.
        if(!relative(outDir,path).split(sep).join('/').startsWith('assets/content/')&&/\.(?:js|css|html|json|txt|md|webmanifest)$/i.test(entry.name)){
          const normalized=Buffer.from(bytes.toString('utf8').replaceAll('\r\n','\n'));
          if(!normalized.equals(bytes)){await writeFile(path,normalized);bytes=normalized;}
        }
        deploymentFiles.push({path:relative(outDir,path).split(sep).join('/'),bytes:bytes.length,sha256:hash(bytes)});
      }else throw new Error('Deployment cannot contain links');
    }
  }
  await inventory(outDir);
  const total=deploymentFiles.reduce((sum,f)=>sum+f.bytes,0);
  if(total>=1_000_000_000)throw new Error('Published site exceeds the 1 GB budget.');
  await writeFile(resolve(outDir,'deployment-files.json'),JSON.stringify({version:2,resourceRevision:resourceIndex.revision,bytes:total,files:deploymentFiles},null,2)+'\n');
  const result={outDir,manifestCount,contentFiles:[...files.keys()].filter(p=>p.startsWith('assets/content/')).length,publishedResourceFiles:files.size,publishedResourceBytes:[...files.values()].reduce((n,f)=>n+f.bytes,0),sourceAssets:25,bundleAudit,runtimeGraph};
  console.log(JSON.stringify(result));return result;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildVillageSite();
