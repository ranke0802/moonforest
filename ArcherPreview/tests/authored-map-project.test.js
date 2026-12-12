import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {Observable} from '@babylonjs/core';
import {ASSET_CATALOG,getCatalogAsset} from '../src/asset-catalog.js';
import {createBasePlacementManifest,createEmptyPlacementDocument} from '../src/placement-document.js';
import {collectVillageSiteFiles} from '../scripts/build-village-site.mjs';
import {applyAuthoredMap} from '../scripts/apply-authored-map.mjs';
import {authoredMapReference,authoredMapStorageKey,loadAuthoredMap,preloadAuthoredMap} from '../src/authored-map-loader.js';

async function temporary(t){const path=await mkdtemp(join(tmpdir(),'mf-authored-map-'));t.after(async()=>{assert.equal(dirname(resolve(path)),resolve(tmpdir()));assert.ok(basename(path).startsWith('mf-authored-map-'));await rm(path,{recursive:true,force:true});});return path;}
function document(mapId='village'){
 const base=createBasePlacementManifest(mapId,{catalog:ASSET_CATALOG}),doc=createEmptyPlacementDocument(base),asset=getCatalogAsset('crate-barrel-cluster');
 doc.revision=1;doc.instances.push({instanceId:'authored-crate-1',assetId:asset.assetId,assetVersion:asset.version,transform:{position:[4,0,6],rotation:[0,0,0,1],scale:1},attachment:{surface:'ground',normal:[0,1,0],offset:0,supportId:'terrain'},collision:'solid'});return doc;
}
test('the exported file passes local validation, registers unchanged JSON and rejects stale project revisions',async t=>{
 const projectRoot=await temporary(t),input=join(projectRoot,'export.json'),body=JSON.stringify(document(),null,2)+'\n';await writeFile(input,body);
 const dry=await applyAuthoredMap(input,{projectRoot});assert.equal(dry.dryRun,true);await assert.rejects(readFile(dry.target),{code:'ENOENT'});
 const applied=await applyAuthoredMap(input,{projectRoot,dryRun:false});assert.equal(await readFile(applied.target,'utf8'),body);assert.equal(await readFile(input,'utf8'),body);
 const registry=JSON.parse(await readFile(applied.indexPath,'utf8')),reference=authoredMapReference('village',null,registry);
 assert.equal(reference.sha256,createHash('sha256').update(body).digest('hex'));assert.equal(reference.revision,1);
 const stale=document();stale.instances[0].transform.position[0]=9;await writeFile(input,JSON.stringify(stale));await assert.rejects(applyAuthoredMap(input,{projectRoot,dryRun:false}),/revision conflict/);
 stale.revision=2;await writeFile(input,JSON.stringify(stale));assert.equal((await applyAuthoredMap(input,{projectRoot,dryRun:false})).entry.revision,2);
});
test('malformed/unsafe IDs and nonfinite transforms cannot write project data',async t=>{
 const projectRoot=await temporary(t),input=join(projectRoot,'bad.json');const bad=document();bad.instances[0].assetId='../../secret';await writeFile(input,JSON.stringify(bad));await assert.rejects(applyAuthoredMap(input,{projectRoot,dryRun:false}),/asset/);
 const invalid=document();invalid.instances[0].transform.scale=-1;await writeFile(input,JSON.stringify(invalid));await assert.rejects(applyAuthoredMap(input,{projectRoot,dryRun:false}),/scale/);
});
test('ordinary play has no authored work or fetch, and applied browser data is a separate source from drafts',()=>{
 let reads=0;assert.equal(authoredMapReference('village',{getItem(){reads++;return null;}},{version:1,maps:{}}),null);assert.equal(reads,1);
 const storage={getItem:key=>key===authoredMapStorageKey('village')?JSON.stringify(document()):null};assert.equal(authoredMapReference('village',storage).kind,'browser-applied');
 assert.throws(()=>authoredMapReference('village',null,{version:2,maps:{}}),/버전/);
 assert.throws(()=>authoredMapReference('village',null,{version:1,maps:{village:{path:'https://outside.test/file.json',sha256:'a'.repeat(64)}}}),/경로/);
});
test('a project file with the wrong SHA retries with no-cache once and never replaces active geometry/navigation',async t=>{
 const fetch=globalThis.fetch;t.after(()=>{globalThis.fetch=fetch;});const bytes=new TextEncoder().encode(JSON.stringify(document()));
 const cacheModes=[];
 globalThis.fetch=async(_url,init)=>{cacheModes.push(init?.cache);return {ok:true,arrayBuffer:async()=>bytes.buffer};};let disposed=0;const existing={dispose(){disposed++;}},navigation={};
 const world={mapId:'village',toolGeneration:1,navigation,scene:{isDisposed:false,onDisposeObservable:new Observable()},authoredPlacements:existing};
 await assert.rejects(loadAuthoredMap(world,{registry:{version:1,maps:{village:{path:'authored/maps/village.json',sha256:'0'.repeat(64),revision:1,baseRevision:document().baseRevision}}},baseUrl:'https://game.test/ArcherPreviewSite/'}),/해시/);
 assert.deepEqual(cacheModes,['default','no-cache'],'retries once with no-cache before rejecting hash mismatch');
 assert.equal(disposed,0);assert.equal(world.authoredPlacements,existing);assert.equal(world.navigation,navigation);
});

test('preloadAuthoredMap caches SHA-verified project JSON in RAM and deduplicates repeat network reads',async t=>{
 const fetch=globalThis.fetch;t.after(()=>{globalThis.fetch=fetch;});
 const doc=document('village'),raw=JSON.stringify(doc),bytes=new TextEncoder().encode(raw);
 const sha256=createHash('sha256').update(bytes).digest('hex');
 let calls=0;
 globalThis.fetch=async()=>{calls++;return {ok:true,arrayBuffer:async()=>bytes.slice().buffer};};
 const registry={version:1,maps:{village:{path:'authored/maps/village.json',sha256,revision:doc.revision,baseRevision:doc.baseRevision}}};
 const baseUrl='https://game.test/ArcherPreviewSite/cache-check/';
 const [first,second]=await Promise.all([
  preloadAuthoredMap('village',{registry,baseUrl}),
  preloadAuthoredMap('village',{registry,baseUrl}),
 ]);
 assert.equal(calls,1,'concurrent preloads share one verified fetch');
 assert.equal(first?.revision,doc.revision);
 assert.equal(second?.revision,doc.revision);
 const third=await preloadAuthoredMap('village',{registry,baseUrl});
 assert.equal(calls,1,'subsequent preload hits in-memory verified cache');
 assert.equal(third?.revision,doc.revision);
});


test('a moonmap house move, original-wall removal and added wall survive CLI registration into the real deploy file graph',async t=>{
 const projectRoot=await temporary(t),input=join(projectRoot,'village-work.moonmap'),base=createBasePlacementManifest('village',{catalog:ASSET_CATALOG}),house=base.instances.find(row=>row.editable&&row.source.kind==='building'),wall=base.instances.find(row=>row.editable&&row.source.kind==='wall'),asset=getCatalogAsset('wall-01-straight');
 const common={attachment:{surface:'ground',normal:[0,1,0],offset:0,supportId:'terrain'},collision:'solid'},doc={...createEmptyPlacementDocument(base),revision:4,removedBaseIds:[wall.instanceId],instances:[{...common,instanceId:house.instanceId,sourceInstanceId:house.instanceId,assetId:house.assetId,assetVersion:house.assetVersion,transform:{position:[12,0,8],rotation:[0,0,0,1],scale:1.25,aspect:[1.8,1,.6],frontYaw:.4}},{...common,instanceId:'authored-added-stonewall',assetId:asset.assetId,assetVersion:asset.version,transform:{position:[20,0,12],rotation:[0,0,0,1],scale:1}}]};
 const text=JSON.stringify(doc,null,2)+'\n';await writeFile(input,text);const result=await applyAuthoredMap(input,{projectRoot,dryRun:false});assert.equal(result.removedBaseObjects,1);assert.deepEqual(JSON.parse(await readFile(result.target,'utf8')),doc);
 const publicRoot=join(projectRoot,'public');await mkdir(join(publicRoot,'assets'),{recursive:true});await writeFile(join(publicRoot,'resource-cache.js'),'// fixture');
 const inventory=await collectVillageSiteFiles(publicRoot,{requireCompleteVillage:false});assert.ok(inventory.files.has('authored/maps/village.json'));assert.equal(await readFile(inventory.files.get('authored/maps/village.json').absolute,'utf8'),text);
 const registry=JSON.parse(await readFile(result.indexPath,'utf8')),reference=authoredMapReference('village',null,registry);assert.equal(reference.sha256,createHash('sha256').update(text).digest('hex'));assert.equal(reference.revision,4);assert.equal(reference.baseRevision,doc.baseRevision);
 await writeFile(result.target,text.replace('1.25','1.35'));await assert.rejects(collectVillageSiteFiles(publicRoot,{requireCompleteVillage:false}),/hash mismatch/);
});
