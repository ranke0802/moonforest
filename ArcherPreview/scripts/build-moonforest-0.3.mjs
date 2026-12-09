import {readFile,writeFile,readdir,mkdir,realpath} from 'node:fs/promises';
import {resolve,relative,dirname,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {packedForestArcher} from './pack-chapter-glb.mjs';
import {collectVillageSiteFiles} from './build-village-site.mjs';
import {verifyResourceBundles} from './resource-bundles.mjs';
import {verifyRuntimeModuleGraph} from './runtime-module-graph.mjs';
import {assertFixedLayoutsCurrent} from './build-fixed-layouts.mjs';
import {captureSourceProvenance,verifySourceProvenance,sourceCommitInfo} from './source-provenance.mjs';
import {RELEASE_V3,RELEASE_V3_MANIFEST,sha256,publishedBytes,deploymentPath,optionalBytes,assertDescriptor,assertDeploymentContentGraph,releaseCacheGraph} from './release-deployment.mjs';
import {SMITH_COLOR_KTX2} from '../src/v03/smith-texture.js';

const project=resolve(import.meta.dirname,'..');
export async function buildMoonforestV3(){
 const repository=resolve(project,'..'),sourceProvenance={...await captureSourceProvenance(repository),...sourceCommitInfo(repository)};
 const outDir=resolve(project,'dist/moonforest-0.3'),site=resolve(project,'../ArcherPreviewSite'),publicRoot=resolve(project,'public');
 const child=relative(project,outDir);
 if(!child||child.startsWith('..')||isAbsolute(child))throw new Error('Build directory must stay inside the project');
 for(const directory of [resolve(project,'dist'),outDir])try{
  const actual=relative(await realpath(project),await realpath(directory));
  if(!actual||actual.startsWith('..')||isAbsolute(actual))throw new Error('Build directory resolves outside the project');
 }catch(error){if(error.code!=='ENOENT')throw error;}
 const primaryBytes=await readFile(resolve(site,'deployment-files.json')),primary=JSON.parse(primaryBytes);
 if(primary.version!==2)throw new Error('MoonForest 0.3 requires the preserved version 2 deployment inventory');
 const baseline=new Map(primary.files.map(item=>[item.path,item]));
 const indexBytes=publishedBytes('assets/resource-index.json',await readFile(resolve(publicRoot,'assets/resource-index.json'))),resourceIndex=JSON.parse(indexBytes);
 if(resourceIndex.revision!==primary.resourceRevision)throw new Error('Shared resource graph changed; preserve 0.1 and register an additive graph before building');
 assertDescriptor(indexBytes,baseline.get('assets/resource-index.json'));
 const bundleAudit=await verifyResourceBundles(publicRoot,resourceIndex);
 const {files,manifestCount}=await collectVillageSiteFiles(publicRoot);
 for(const path of ['assets/resource-index.json',...resourceIndex.bundles.map(pack=>'assets/'+pack.url),'assets/content/'+SMITH_COLOR_KTX2,'moonforest-0.3.webmanifest','resource-cache-0.3-r1.js','resource-cache-0.3-r2.js','resource-cache-0.3-r3.js','v03/horse-audio-r1/AUDIO_CREDITS.txt']){
  const absolute=deploymentPath(publicRoot,path);files.set(path,{absolute,bytes:(await readFile(absolute)).length});
 }
 const reused=[],pending=[];
 // Mutable runtime manifests stay at their approved paths and bytes. A future
 // asset change must first provide separately routed release manifests.
 for(const [path,info]of files){
  const bytes=publishedBytes(path,await readFile(info.absolute)),item={path,bytes:bytes.length,sha256:sha256(bytes)},approved=baseline.get(path);
  if(approved&&(approved.sha256!==item.sha256||approved.bytes!==item.bytes))throw new Error('MoonForest 0.1 shared file would change: '+path);
  const existing=await optionalBytes(deploymentPath(site,path));
  if(existing){
   if(sha256(existing)!==item.sha256&&path!=='moonforest-0.3.webmanifest')throw new Error('Existing deployment path would change: '+path);
   if(sha256(existing)===item.sha256){reused.push(item);continue;}
  }
  pending.push({item,bytes});
 }
 let runtimeGraph;
 const cacheGraph=releaseCacheGraph(resourceIndex,files.keys());
 const define={__MOONFOREST_CACHE_GRAPH__:JSON.stringify(cacheGraph),__MOONFOREST_PACKED_ARCHER__:'true'};
 // The game ships the prebuilt layouts in src/generated/; never package stale ones.
 await assertFixedLayoutsCurrent();
 await build({root:project,publicDir:publicRoot,define,plugins:[packedForestArcher(project),{name:'verify-moonforest-0.3-runtime',generateBundle(_options,bundle){runtimeGraph=verifyRuntimeModuleGraph(bundle);}}],build:{outDir,emptyOutDir:true,copyPublicDir:false,rolldownOptions:{input:{moonforestV3:resolve(project,'moonforest-0.3.html'),moonforestV4:resolve(project,'moonforest-0.4.html'),moonforestShell:resolve(project,'moonforest-shell.html')}}}});
 for(const {item,bytes}of pending){const target=deploymentPath(outDir,item.path);await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes);}
 const deploymentFiles=[...reused];let stagedBytes=0;
 async function inventory(directory){
  for(const entry of await readdir(directory,{withFileTypes:true})){
   const full=resolve(directory,entry.name);
   if(entry.isDirectory())await inventory(full);
   else if(entry.isFile()){
    let bytes=await readFile(full);const path=relative(outDir,full).split(sep).join('/');
    const normalized=publishedBytes(path,bytes);if(!normalized.equals(bytes)){await writeFile(full,normalized);bytes=normalized;}
    deploymentFiles.push({path,bytes:bytes.length,sha256:sha256(bytes)});stagedBytes+=bytes.length;
   }else throw new Error('Deployment cannot contain links');
  }
 }
 await inventory(outDir);
 const unique=new Map();for(const item of deploymentFiles){const old=unique.get(item.path);if(old&&(old.bytes!==item.bytes||old.sha256!==item.sha256))throw new Error('Conflicting release file: '+item.path);unique.set(item.path,item);}
 const reviewedFiles=[...unique.values()].sort((a,b)=>a.path.localeCompare(b.path)),bytes=reviewedFiles.reduce((sum,item)=>sum+item.bytes,0);
 if(bytes>=1_000_000_000)throw new Error('MoonForest 0.3 exceeds the 1 GB budget');
 const additiveContent=cacheGraph.extraFiles.map(name=>unique.get('assets/content/'+name));
 await verifySourceProvenance(repository,sourceProvenance);
 const manifest={version:2,release:RELEASE_V3,baseDeploymentSha256:sha256(primaryBytes),resourceRevision:resourceIndex.revision,sourceProvenance,bytes,files:reviewedFiles,...(additiveContent.length?{additiveContent}:{})};
 assertDeploymentContentGraph(manifest,resourceIndex);
 await writeFile(resolve(outDir,RELEASE_V3_MANIFEST),JSON.stringify(manifest,null,2)+'\n');
 const result={outDir,release:RELEASE_V3,manifestCount,runtimeGraph,bundleAudit,files:reviewedFiles.length,bytes,reusedFiles:reused.length,reusedBytes:reused.reduce((sum,item)=>sum+item.bytes,0),stagedBytes};
 console.log(JSON.stringify(result));return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildMoonforestV3();
