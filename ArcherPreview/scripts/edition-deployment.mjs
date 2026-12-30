// The 0.4-only deployment (2026-12-04, user: "0.1 0.2 내려", "0.3만 놔두고 문제 없도록. 예전 궁수, 전사 뺄것.
// 지금 전사는 남길것"). Until now every push published 0.1, 0.2 and 0.3 on one shared resource graph and the
// site stood at GitHub Pages' 1 GB limit. This publishes one release: its own resource index and bundles,
// built from the files a 0.3 page can ask for.
//
// What is left out, and why no 0.3 path asks for it:
//  - RETIRED_MANIFESTS: the archer, the warriors before v3, the original 8K warrior sets (0.3 picks
//    warrior-v3-mobile2k / -mobile4k / -mobile2k-rgba, player-texture-profile.js) and monster manifests an r2/r3
//    replaced (regular-wolf-catalog.json names the newest of each).
//  - scenery textures wider than 2048 that only a highTextures profile names: sceneryHighTextureProfile never
//    returns them with maxSize 2048 (mobile-texture-policy.js), which every 0.3 world passes.
//  - the 4096 originals of the regular monsters: the loader swaps each for its 2048 file (texture-replacements.js,
//    tier "monster-2k"), with or without the decoder being ready.
// Bosses (alpha wolf, both Elenas) keep their 4096 files.
// The repository keeps every file; only the published set changes.
import {readFile,writeFile,mkdir,copyFile,readdir,lstat} from 'node:fs/promises';
import {resolve,dirname,relative,sep} from 'node:path';
import {buildResourceBundles,verifyResourceBundles} from './resource-bundles.mjs';
import {RELEASE_EDITION,RELEASE_EDITION_MANIFEST,sha256,deploymentPath,assertDescriptor} from './release-deployment.mjs';
import RIKA_FILES from '../src/v03/rika-new/files-list.js';
import {STILLS_FOLDER,STILL_FILES} from '../src/v03/data/chapter2/pages.js';

export const EDITION_TEXTURE_LIMIT=2048;
export const RETIRED_MANIFESTS=Object.freeze([
 'character.json','legacy-e0c98ab-character.json', // archer
 'warrior.json','legacy-e0c98ab-warrior.json','warrior-v2.json', // warriors before v3
 'warrior-v3.json','warrior-v3-ios.json', // v3 at its original 8K (0.1 / 0.2 desktop and iOS)
 'boar.json','boar-r2.json','fox.json','gray-wolf.json','stylized-wolf.json','wolf-3.json', // replaced by -r2 / -r3
 'v03-seated-instructor-r1.json', // replaced by -r2
 'audio-creatures-r1.json', // rolled back unapproved creature audio review manifest
 'npc-moonforest-tripo-blacksmith.json','npc-moonforest-tripo-vigilante.json', // unused by 0.3 cast
 'npc-v03-resident-face-rig-r1.json', // replaced by -r2 (the three women's whole heads, 2026-12-09)
 'npc-v03-resident-face-rig-r2.json','v03-seated-instructor-r2.json', // replaced by -r3 (legs on their own bones, faces drawn anew, 2026-12-24)
]);
const CONTENT=/[a-f0-9]{64}\.(?:gltf|bin|png|jpg|jpeg|webp|ktx2|js|wasm|wav|mp3)/g;
const RETIRED_EXTERIOR_4K=Object.freeze([
 './content/bc70ff9e9c809de821a746d2d364643ff29043ebbe236a20d5e520c81af94aa6.gltf',
 './content/df3020b42f478be68e9b079e117b51aaede96720eda78391fac3e7f1d7c03041.ktx2',
]);

const tooWide=profile=>Object.values(profile?.textures??{}).some(texture=>texture?.width>EDITION_TEXTURE_LIMIT||texture?.height>EDITION_TEXTURE_LIMIT);
// A copy of a manifest without the highTextures profiles 0.3 never promotes (and 0.1/0.2 training-ground-only
// entries in environment.json: 0.3 only reads environment.json's scarecrow). The published manifest is unchanged.
export function editionScan(name,data){
 const dropped=new Set();
 const collectDropped=value=>{
  if(typeof value==='string'){if(value.startsWith('./content/'))dropped.add(value);return;}
  if(Array.isArray(value)){for(const item of value)collectDropped(item);return;}
  if(value&&typeof value==='object')for(const item of Object.values(value))collectDropped(item);
 };
 const copy=value=>{
  if(Array.isArray(value))return value.map(copy);
  if(!value||typeof value!=='object')return value;
  const out={};
  for(const [key,item]of Object.entries(value)){
   if(key==='highTextures'&&tooWide(item)){collectDropped(item);continue;}
   out[key]=copy(item);
  }
  return out;
 };
 const scanned=copy(data);
 if(name==='great-plains.json'&&scanned?.assets?.['village-approach']){
  const approach=scanned.assets['village-approach'];
  const strip4k=list=>Array.isArray(list)?list.filter(p=>!RETIRED_EXTERIOR_4K.includes(p)):list;
  if(Array.isArray(approach.lods))approach.lods=approach.lods.map(l=>({...l,model:RETIRED_EXTERIOR_4K.includes(l.model)?undefined:l.model,resources:strip4k(l.resources)}));
  if(approach.mobileNear)approach.mobileNear={...approach.mobileNear,model:RETIRED_EXTERIOR_4K.includes(approach.mobileNear.model)?undefined:approach.mobileNear.model,resources:strip4k(approach.mobileNear.resources)};
  for(const p of RETIRED_EXTERIOR_4K)dropped.add(p);
 }
 if(dropped.size&&Array.isArray(scanned?.resources)){
  const kept=new Set();
  const collectKept=value=>{
   if(typeof value==='string'){if(value.startsWith('./content/'))kept.add(value);return;}
   if(Array.isArray(value)){for(const item of value)collectKept(item);return;}
   if(value&&typeof value==='object')for(const item of Object.values(value))collectKept(item);
  };
  for(const [k,v]of Object.entries(scanned))if(k!=='resources')collectKept(v);
  scanned.resources=scanned.resources.filter(path=>!dropped.has(path)||kept.has(path));
 }
 if(name==='environment.json'&&scanned&&typeof scanned==='object'){
  delete scanned.ground;
  if(scanned.assets&&typeof scanned.assets==='object'&&scanned.assets.scarecrow){
   scanned.assets={scarecrow:scanned.assets.scarecrow};
  }
 }
 return scanned;
}
// The 4096 files the "monster-2k" tier replaces.
export async function editionUnusedContent(publicRoot){
 const replacements=JSON.parse(await readFile(resolve(publicRoot,'assets/texture-replacements.json'),'utf8')),tier=replacements.tiers?.['monster-2k'];
 if(!tier||!Object.keys(tier).length)throw new Error('The monster-2k tier is missing: the 4096 monster textures cannot be left out');
 for(const [from,to]of Object.entries(tier))if(!/^[a-f0-9]{64}\.ktx2$/.test(from)||!/^\.\/content\/[a-f0-9]{64}\.ktx2$/.test(to))throw new Error('Unexpected monster-2k entry: '+from);
 return new Set(Object.keys(tier));
}
// Unreferenced PNGs left inside actor glTF image tables (no material references them) plus replaced actor PNGs
// that 0.3 unconditionally swaps to KTX2 at load time.
export function unreferencedGltfPngs(gltf){
 const images=gltf?.images??[],textures=gltf?.textures??[];
 if(!images.length)return [];
 const usedTex=new Set();
 const walk=obj=>{
  if(!obj||typeof obj!=='object')return;
  for(const [key,val]of Object.entries(obj)){
   if(val&&typeof val==='object'&&!Array.isArray(val)&&typeof val.index==='number'&&/Texture$|texture$/i.test(key))usedTex.add(val.index);
   else walk(val);
  }
 };
 for(const mat of gltf?.materials??[])walk(mat);
 const usedImg=new Set();
 for(const idx of usedTex){
  const tex=textures[idx];if(!tex)continue;
  if(typeof tex.source==='number')usedImg.add(tex.source);
  for(const ext of Object.values(tex.extensions??{}))if(typeof ext?.source==='number')usedImg.add(ext.source);
 }
 const out=[];
 for(let i=0;i<images.length;i++){
  const uri=images[i]?.uri;
  if(!usedImg.has(i)&&typeof uri==='string'&&uri.endsWith('.png'))out.push(uri.split('/').pop());
 }
 return out;
}
export async function editionPrunedPngContent(publicRoot){
 const pruned=new Set();
 try{
  const replacements=JSON.parse(await readFile(resolve(publicRoot,'assets/texture-replacements.json'),'utf8'));
  for(const [from,to]of Object.entries(replacements.textures??{})){
   if(/^[a-f0-9]{64}\.png$/.test(from)&&/^\.\/content\/[a-f0-9]{64}\.ktx2$/.test(to))pruned.add(from);
  }
 }catch(error){if(error.code!=='ENOENT')throw error;}
 for(const manifestName of ['guardian-bear.json','hooded-goblin.json']){
  try{
   const mf=JSON.parse(await readFile(resolve(publicRoot,'assets',manifestName),'utf8'));
   if(typeof mf.model!=='string')continue;
   const gltf=JSON.parse(await readFile(resolve(publicRoot,'assets',mf.model),'utf8'));
   for(const name of unreferencedGltfPngs(gltf))pruned.add(name);
  }catch(error){if(error.code!=='ENOENT')throw error;}
 }
 return pruned;
}
// Content files named in the game's own source (a path or a bare file name).
export async function sourceContentNames(sourceRoot){
 const names=new Map();
 async function walk(directory){
  for(const entry of await readdir(directory,{withFileTypes:true})){
   const full=resolve(directory,entry.name);
   if(entry.isDirectory()){await walk(full);continue;}
   // The catalogs describe every asset ever reviewed, retired ones included; they are not requests.
   if(!/\.(?:js|json|css|html)$/.test(entry.name)||/^asset-catalog/.test(entry.name))continue;
   for(const name of (await readFile(full,'utf8')).match(CONTENT)??[])if(!names.has(name))names.set(name,relative(sourceRoot,full).split(sep).join('/'));
  }
 }
 await walk(sourceRoot);return names;
}
export async function collectEditionFiles(publicRoot,{sourceRoot=resolve(publicRoot,'../src'),collect=null}={}){
 collect??=(await import('./build-village-site.mjs')).collectVillageSiteFiles;
 const retired=new Set(RETIRED_MANIFESTS),unused=await editionUnusedContent(publicRoot),prunedPng=await editionPrunedPngContent(publicRoot);
 const skipped=name=>unused.has(name)||prunedPng.has(name);
 const {files,manifestCount}=await collect(publicRoot,{skipManifest:name=>retired.has(name),scan:editionScan,skipContent:skipped});
 // A file the full site would publish, which the source names directly and this release leaves out, is a
 // request that would fail. (The replaced monster files and pruned actor PNGs are named only as swap/filter keys.)
 // The files of a retired manifest need not be in the repository at all (the 45 sounds of audio-creatures-r1.json never
 // were): this second listing only compares, so an absent file is noted, not an error. Published ones failed above.
 const absent=new Set(),everything=(await collect(publicRoot,{onAbsent:path=>absent.add(path)})).files,missing=[],left=[];
 for(const [name,from]of await sourceContentNames(sourceRoot))if((everything.has('assets/content/'+name)||absent.has('assets/content/'+name))&&!files.has('assets/content/'+name)&&!skipped(name))missing.push(name+' ('+from+')');
 if(missing.length)throw new Error('Source names content the 0.3 deployment leaves out: '+missing.slice(0,12).join(', ')+(missing.length>12?' and '+(missing.length-12)+' more':''));
 for(const [path,info]of everything)if(!files.has(path))left.push({path,bytes:info.bytes});
 return {files,manifestCount,unused:[...unused],prunedPng:[...prunedPng],retired:[...retired],left};
}
// The release's own index and bundles (public/assets), added to the inventory.
export async function buildEditionGraph(publicRoot,files){
 const index=await buildResourceBundles(publicRoot,files),audit=await verifyResourceBundles(publicRoot,index);
 for(const path of ['assets/resource-index.json',...index.bundles.map(pack=>'assets/'+pack.url)]){
  const absolute=deploymentPath(publicRoot,path);files.set(path,{absolute,bytes:(await readFile(absolute)).length});
 }
 return {index,audit};
}

// Files of public/ that no list and no module names, only a page (the build copies nothing of public/ by itself).
// The share picture was missing here until 2026-12-23: the preview tags pointed at a picture that was never published.
export const EDITION_PAGE_FILES=Object.freeze(['moonforest-0.4.webmanifest','resource-cache-0.4-r1.js','v03/horse-audio-r1/AUDIO_CREDITS.txt','v03/share-0.4.jpg']);
// The new Rika's files (assets/rika-r1/): under names of their own, outside assets/content, so no manifest and no cache list knows them. Only the switch asks for them (src/v03/rika-new/flag.js).
export const EDITION_RIKA_FILES=Object.freeze(Object.values(RIKA_FILES.files).map(file=>RIKA_FILES.folder+file.file));
// The pictures of chapter 2's told scenes in the title's gallery: names of their own again, asked for only when it is opened.
export const EDITION_STILL_FILES=Object.freeze(STILL_FILES.map(file=>STILLS_FOLDER+file));
// The bare address of the site is the shortest link to pass on: it carries the preview of moonforest-0.4.html too
// (tests/v04-share-preview.test.js keeps the pages the same).
const SHARE_TAGS=`<meta name="description" content="MoonForest: a 3D action RPG that runs in your browser. Ride to a village at the forest’s edge and find the Saint who vanished. / 사라진 성녀를 찾아 숲의 경계 마을로 향하는 3D 액션 RPG."><meta property="og:type" content="website"><meta property="og:site_name" content="MoonForest"><meta property="og:title" content="MoonForest"><meta property="og:description" content="A dark fantasy action RPG that runs in your browser. Ride to a village at the forest’s edge and find the Saint who vanished. / 사라진 성녀를 찾아 숲의 경계 마을로. 브라우저에서 바로 시작하는 다크 판타지 액션 RPG."><meta property="og:url" content="https://ranke0802.github.io/moonforest/ArcherPreviewSite/moonforest-0.4.html"><meta property="og:image" content="https://ranke0802.github.io/moonforest/ArcherPreviewSite/v03/share-0.4.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
export const rootPage=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MoonForest</title>${SHARE_TAGS}<meta http-equiv="refresh" content="0;url=./ArcherPreviewSite/moonforest-0.4.html"><style>body{background:#000;color:#ece0bc;font:18px system-ui;padding:3rem}a{color:#e6cf8f}</style></head><body><p><a href="./ArcherPreviewSite/moonforest-0.4.html">MoonForest</a></p><script>const url=new URL('./ArcherPreviewSite/moonforest-0.4.html',location.href);url.search=location.search;url.hash=location.hash;location.replace(url.href)</script></body></html>
`;
// Copies the release named by the build's inventory into the Pages folder: built files from dist, content and
// bundles from public. Every file is checked against its descriptor; nothing else is published.
export async function stageEdition(repository,output,{verifyProvenance=null}={}){
 const root=resolve(repository),project=resolve(root,'ArcherPreview'),dist=resolve(project,'dist/moonforest-0.4'),publicRoot=resolve(project,'public'),destination=resolve(output);
 const manifestBytes=await readFile(resolve(dist,RELEASE_EDITION_MANIFEST)),manifest=JSON.parse(manifestBytes);
 if(manifest.version!==3||manifest.release!==RELEASE_EDITION||manifest.standalone!==true||!Array.isArray(manifest.files))throw new Error('The 0.4-only inventory is missing: run the release build first');
 if(manifest.sourceProvenance&&verifyProvenance)await verifyProvenance(root,manifest.sourceProvenance);
 const seen=new Set();let total=0;
 const index=JSON.parse(await readFile(resolve(publicRoot,'assets/resource-index.json'),'utf8'));
 if(index.revision!==manifest.resourceRevision)throw new Error('The resource index changed after the build');
 for(const item of manifest.files){
  if(seen.has(item.path))throw new Error('Duplicate deployment path: '+item.path);seen.add(item.path);
  let source=deploymentPath(dist,item.path);
  try{if(!(await lstat(source)).isFile())throw new Error('Deployment requires regular files');}
  catch(error){if(error.code!=='ENOENT')throw error;source=deploymentPath(publicRoot,item.path);if(!(await lstat(source)).isFile())throw new Error('Deployment requires regular files');}
  const bytes=await readFile(source);assertDescriptor(bytes,item);total+=bytes.length;
  const target=deploymentPath(resolve(destination,'ArcherPreviewSite'),item.path);await mkdir(dirname(target),{recursive:true});await copyFile(source,target);
 }
 if(total!==manifest.bytes||total>=1_000_000_000)throw new Error('Deployment size budget mismatch');
 for(const path of ['moonforest-0.4.html','moonforest-shell.html','assets/resource-index.json','resource-cache.js','resource-cache-0.4-r1.js'])if(!seen.has(path))throw new Error('The deployment lacks '+path);
 for(const name of Object.keys(index.files))if(!seen.has('assets/content/'+name))throw new Error('Indexed content is not published: '+name);
 for(const pack of index.bundles)if(!seen.has('assets/'+pack.url))throw new Error('Indexed bundle is not published: '+pack.url);
 await writeFile(resolve(destination,'ArcherPreviewSite',RELEASE_EDITION_MANIFEST),manifestBytes);
 await writeFile(resolve(destination,'index.html'),rootPage);
 await writeFile(resolve(destination,'.nojekyll'),'');
 return {files:manifest.files.length,bytes:total,release:manifest.release,resourceRevision:manifest.resourceRevision};
}
