// Release build of the 0.4-only site (GitHub Actions). See edition-deployment.mjs for what is published.
// It does not sit on the 0.1 deployment: it builds its own resource index
// and bundles from the files the edition can ask for, and writes one inventory (version 3, standalone).
import {readFile,writeFile,readdir,mkdir,realpath} from 'node:fs/promises';
import {resolve,relative,dirname,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {packedForestArcher} from './pack-chapter-glb.mjs';
import {verifyRuntimeModuleGraph} from './runtime-module-graph.mjs';
import {assertFixedLayoutsCurrent} from './build-fixed-layouts.mjs';
import {captureSourceProvenance,verifySourceProvenance,sourceCommitInfo} from './source-provenance.mjs';
import {RELEASE_EDITION,RELEASE_EDITION_MANIFEST,sha256,publishedBytes,deploymentPath,releaseCacheGraph} from './release-deployment.mjs';
import {collectEditionFiles,buildEditionGraph,EDITION_PAGE_FILES,EDITION_RIKA_FILES,EDITION_STILL_FILES} from './edition-deployment.mjs';
import {SMITH_COLOR_KTX2} from '../src/v03/smith-texture.js';
import {BABYLON_CODE_SPLITTING_GROUPS} from '../vite.config.js';
import {preloadStartChunks} from './preload-start-chunks.mjs';

const EDITION_CODE_SPLITTING_GROUPS=[
 ...BABYLON_CODE_SPLITTING_GROUPS,
 // 0.3 edition only has moonforest-0.4.html + moonforest-shell.html:
 // - keep moonforest-shell's tiny game-viewport.js and Vite virtual modules isolated;
 // - NEVER put src/main.js into game-core! main.js uses top-level `await import('./v03/boot.js')`
 //   while v03 statically imports game-core; putting main.js inside game-core creates an
 //   ECMAScript top-level-await deadlock (permanent black screen after logo on every browser).
 // - keep includeDependenciesRecursively:true so all JS + JSON deps of game-core stay inside
 //   game-core with zero circular imports back to moonforestV3.
 {name:'game-core',test:id=>!id.startsWith('\0')&&!/node_modules[\\/]/.test(id)&&!/\.(?:html|css)(?:\?|$)/i.test(id)&&!/[\\/]src[\\/](?:main\.js|navigation-grid-worker\.js|v03[\\/]game-viewport\.js)$/.test(id),tags:['$initial'],priority:8,includeDependenciesRecursively:true,entriesAware:false},
 // Consolidate the 0.3 boot-loaded dynamic entries (index, destruction, heavy-impact,
 // falling-scenery-hit, town-services, chapter-resident-visits, riding-horse) and their
 // ~60 shared small JS helpers into one chunk below game-core(8) & babylon-*(5..20) so
 // engine/core chunks are untouched, zero circular imports occur, and mobile boot script
 // fetches drop from ~74 concurrent SW reads (1.42s) to ~10.
 {name:'v03-core',test:/[\\/]src[\\/]v03[\\/](?:index|destruction|heavy-impact|falling-scenery-hit|town-services|chapter-resident-visits|riding-horse)\.js$/,priority:4,includeDependenciesRecursively:true,entriesAware:false},
];

const project=resolve(import.meta.dirname,'..');
const staysInPublic=path=>path.startsWith('assets/content/')||path.startsWith('assets/bundles/');
/** filesReady(): called when the resource index and the packs of this build are there and nothing is bundled yet: for what is written into src/generated from the finished files (ci-build-releases.mjs: the programs of a first start). */
export async function buildMoonforestEdition({filesReady=null}={}){
 const repository=resolve(project,'..'),provenance=async()=>({...await captureSourceProvenance(repository),...sourceCommitInfo(repository)});let sourceProvenance=await provenance();
 const outDir=resolve(project,'dist/moonforest-0.4'),publicRoot=resolve(project,'public');
 const child=relative(project,outDir);
 if(!child||child.startsWith('..')||isAbsolute(child))throw new Error('Build directory must stay inside the project');
 for(const directory of [resolve(project,'dist'),outDir])try{
  const actual=relative(await realpath(project),await realpath(directory));
  if(!actual||actual.startsWith('..')||isAbsolute(actual))throw new Error('Build directory resolves outside the project');
 }catch(error){if(error.code!=='ENOENT')throw error;}
 const {files,manifestCount,left}=await collectEditionFiles(publicRoot);
 const {index:resourceIndex,audit:bundleAudit}=await buildEditionGraph(publicRoot,files);
 if(filesReady){await filesReady();sourceProvenance=await provenance();}
 for(const path of ['assets/content/'+SMITH_COLOR_KTX2,...EDITION_PAGE_FILES,...EDITION_RIKA_FILES,...EDITION_STILL_FILES]){
  const absolute=deploymentPath(publicRoot,path);files.set(path,{absolute,bytes:(await readFile(absolute)).length});
 }
 let runtimeGraph;
 const cacheGraph=releaseCacheGraph(resourceIndex,files.keys());
 const define={__MOONFOREST_CACHE_GRAPH__:JSON.stringify(cacheGraph),__MOONFOREST_PACKED_ARCHER__:'true'};
 // The game ships the prebuilt layouts in src/generated/; never package stale ones.
 await assertFixedLayoutsCurrent();
 await build({root:project,publicDir:publicRoot,define,plugins:[packedForestArcher(project),preloadStartChunks({page:'moonforest-0.4.html',has:path=>files.has(path),report:({scripts,missing,pictures,files:own,content})=>console.log('start files',scripts.length,'scripts',pictures.image.length+pictures.fetch.length+own.length,'pictures and models',content.all.length+content.desktop.length+content.touch.length,'of the content',missing.length?'not found: '+missing.join(', '):'')}),{name:'verify-moonforest-0.4-runtime',generateBundle(_options,bundle){runtimeGraph=verifyRuntimeModuleGraph(bundle);}}],build:{outDir,emptyOutDir:true,copyPublicDir:false,rolldownOptions:{input:{moonforestV3:resolve(project,'moonforest-0.4.html'),moonforestShell:resolve(project,'moonforest-shell.html')},output:{codeSplitting:{groups:EDITION_CODE_SPLITTING_GROUPS}}}}});
 // Text files go into the build folder with platform-independent bytes; content and bundles are staged from public.
 const entries=new Map();
 const add=item=>{const old=entries.get(item.path);if(old&&(old.bytes!==item.bytes||old.sha256!==item.sha256))throw new Error('Conflicting release file: '+item.path);entries.set(item.path,item);};
 for(const [path,info]of files){
  const bytes=publishedBytes(path,await readFile(info.absolute));
  if(!staysInPublic(path)){const target=deploymentPath(outDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes);}
  else add({path,bytes:bytes.length,sha256:sha256(bytes)});
 }
 let builtBytes=0;
 async function inventory(directory){
  for(const entry of await readdir(directory,{withFileTypes:true})){
   const full=resolve(directory,entry.name);
   if(entry.isDirectory())await inventory(full);
   else if(entry.isFile()){
    let bytes=await readFile(full);const path=relative(outDir,full).split(sep).join('/');
    const normalized=publishedBytes(path,bytes);if(!normalized.equals(bytes)){await writeFile(full,normalized);bytes=normalized;}
    add({path,bytes:bytes.length,sha256:sha256(bytes)});builtBytes+=bytes.length;
   }else throw new Error('Deployment cannot contain links');
  }
 }
 await inventory(outDir);
 const reviewedFiles=[...entries.values()].sort((a,b)=>a.path.localeCompare(b.path)),bytes=reviewedFiles.reduce((sum,item)=>sum+item.bytes,0);
 if(bytes>=1_000_000_000)throw new Error('MoonForest 0.4 exceeds the 1 GB budget');
 for(const name of Object.keys(resourceIndex.files))if(!entries.has('assets/content/'+name))throw new Error('Indexed content is missing from the inventory: '+name);
 const additiveContent=cacheGraph.extraFiles.map(name=>entries.get('assets/content/'+name));
 await verifySourceProvenance(repository,sourceProvenance);
 const manifest={version:3,release:RELEASE_EDITION,standalone:true,resourceRevision:resourceIndex.revision,sourceProvenance,bytes,files:reviewedFiles,...(additiveContent.length?{additiveContent}:{})};
 await writeFile(resolve(outDir,RELEASE_EDITION_MANIFEST),JSON.stringify(manifest,null,2)+'\n');
 const result={outDir,release:RELEASE_EDITION,standalone:true,manifestCount,runtimeGraph,bundleAudit,files:reviewedFiles.length,bytes,builtBytes,leftOutFiles:left.length,leftOutBytes:left.reduce((sum,item)=>sum+item.bytes,0)};
 console.log(JSON.stringify(result));return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildMoonforestEdition();
