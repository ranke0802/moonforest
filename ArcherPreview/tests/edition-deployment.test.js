import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {RETIRED_MANIFESTS,EDITION_TEXTURE_LIMIT,editionScan,editionUnusedContent,sourceContentNames,collectEditionFiles,stageEdition} from '../scripts/edition-deployment.mjs';
import {sceneryHighTextureProfile} from '../src/mobile-texture-policy.js';
import {selectEditionPlayerTextureProfile} from '../src/player-texture-profile.js';
import {MONSTER_2K_TEXTURES} from '../src/texture-replacements.js';

const assets=new URL('../public/assets/',import.meta.url),json=name=>JSON.parse(readFileSync(new URL(name,assets),'utf8'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

test('the scan drops only the highTextures profiles wider than 2048 and leaves the manifest itself untouched',()=>{
 const manifest={assets:{rock:{lods:[{model:'./content/a.gltf',resources:['./content/a.bin']}],highTextures:{textures:{albedo:{url:'./content/wide.ktx2',width:4096,height:4096}},resources:['./content/wide.ktx2']},mobileHighTextures:{textures:{albedo:{url:'./content/small.ktx2',width:2048,height:2048}},resources:['./content/small.ktx2']}},
  moss:{highTextures:{textures:{albedo:{url:'./content/fits.ktx2',width:2048,height:2048}},resources:['./content/fits.ktx2']}}},resources:['./content/shared.ktx2']};
 const before=JSON.stringify(manifest),scanned=JSON.stringify(editionScan('village.json',manifest));
 assert.equal(JSON.stringify(manifest),before);
 assert.equal(scanned.includes('wide.ktx2'),false);
 for(const kept of ['a.gltf','a.bin','small.ktx2','fits.ktx2','shared.ktx2'])assert.ok(scanned.includes(kept),kept);
});

test('retired manifests: none is one a 0.3 player, monster, resident or boss is loaded from',()=>{
 const retired=new Set(RETIRED_MANIFESTS);
 for(const name of retired)assert.ok(readdirSync(assets).includes(name),name+' exists');
 // Every player set 0.3 can choose, on every kind of device.
 const formats=[{astc:true},{bptc:true},{s3tc:true},{etc2:true},{}],navs=[{userAgent:'Windows',maxTouchPoints:0},{userAgent:'Android Mobile',maxTouchPoints:5},{userAgent:'iPhone',maxTouchPoints:5}];
 const chosen=new Set();
 for(const max of [2048,4096,8192,16384])for(const format of formats)for(const nav of navs)for(const detail of ['2k','4k'])chosen.add(selectEditionPlayerTextureProfile('warrior-v3',{maxTextureSize:max,...format},nav,{detail}).manifest);
 chosen.add(selectEditionPlayerTextureProfile('warrior-v3',{},navs[0]).manifest);
 assert.deepEqual([...chosen].sort(),['warrior-v3-mobile2k','warrior-v3-mobile2k-rgba','warrior-v3-mobile4k']);
 for(const name of chosen)assert.equal(retired.has(name+'.json'),false,name);
 // Manifests named by the game's own tables.
 const named=new Set();
 for(const file of ['../src/regular-wolf-catalog.json','../src/v03/cast-catalog.js','../src/v03/resident-face-models.js','../src/boss-encounter.js','../src/loading-art.js','../src/startup-resources.js','../src/texture-replacements.js','../src/village-lod.js'])
  for(const match of readFileSync(new URL(file,import.meta.url),'utf8').matchAll(/([a-z0-9-]+)\.json/g))named.add(match[1]+'.json');
 for(const name of named)assert.equal(retired.has(name),false,name+' is named by the game');
 for(const map of ['village','great-plains','monster-forest','witch-cave'])for(const name of [map+'.json',map+'-ground.json'])assert.equal(retired.has(name),false);
});

test('no 0.3 scenery promotion asks for a texture the scan leaves out',()=>{
 let checked=0,dropped=0;
 for(const map of ['village.json','great-plains.json','monster-forest.json','witch-cave.json','village-plains-outskirts-r2.json']){
  const manifest=json(map),scanned=editionScan(map,manifest);
  for(const [id,config]of Object.entries(manifest.assets??{})){
   if(config.highTextures&&!scanned.assets[id].highTextures)dropped++;
   for(const touch of [true,false])for(const quality of ['standard','high',undefined])for(const source of [id,'house-01-cottage']){
    const profile=sceneryHighTextureProfile(id,config,touch,quality,source,EDITION_TEXTURE_LIMIT);checked++;
    if(!profile)continue;
    for(const texture of Object.values(profile.textures))assert.ok(texture.width<=EDITION_TEXTURE_LIMIT&&texture.height<=EDITION_TEXTURE_LIMIT,map+' '+id);
    // What it returns is still in the scanned copy, so its files are published.
    const kept=JSON.stringify(scanned.assets[id]);for(const path of profile.resources)assert.ok(kept.includes(path),map+' '+id+' '+path);
   }
  }
 }
 assert.ok(checked>500&&dropped>20,checked+' '+dropped);
 const streaming=readFileSync(new URL('../src/village-texture-streaming.js',import.meta.url),'utf8');
 assert.ok(streaming.includes('this.world?.gameplayV03?2048:Infinity'),'every 0.3 world passes the limit');
});

test('the monster files left out are exactly the ones the 0.3 tier replaces, and 0.3 always turns the tier on',async()=>{
 const unused=await editionUnusedContent(fileURLToPath(new URL('../public',import.meta.url)));
 assert.deepEqual([...unused].sort(),Object.keys(MONSTER_2K_TEXTURES).sort());
 const replacements=json('texture-replacements.json');
 for(const [from,to]of Object.entries(MONSTER_2K_TEXTURES))assert.equal(replacements.tiers['monster-2k'][from],'./content/'+to);
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.ok(main.includes('const useMonster2k=!!versionRoute.edition;'));assert.equal(main.includes('monstertex'),false);
 // Elena phase 1 & 2 keep 4K (alpha-wolf 2K was approved on 2026-12-09).
 for(const boss of ['elena.json','mourning-elena.json'])for(const name of unused)assert.equal(JSON.stringify(json(boss)).includes(name),false,boss);
});

test('collecting: retired manifests and replaced files are passed to the collector; a file the source names and the release drops stops the build',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mf-edition-'));
 try{
  const publicRoot=join(root,'public'),sourceRoot=join(root,'src'),original='a'.repeat(64)+'.ktx2',small='b'.repeat(64)+'.ktx2',model='c'.repeat(64)+'.gltf',gone='d'.repeat(64)+'.bin';
  await mkdir(join(publicRoot,'assets'),{recursive:true});await mkdir(sourceRoot,{recursive:true});
  await writeFile(join(publicRoot,'assets/texture-replacements.json'),JSON.stringify({tiers:{'monster-2k':{[original]:'./content/'+small}}}));
  await writeFile(join(sourceRoot,'swap.js'),`export const TIER={'${original}':'${small}'};export const MODEL='assets/content/${model}';`);
  await writeFile(join(sourceRoot,'asset-catalog.js'),`export const OLD='${gone}';`);
  const calls=[];let lost=false;
  const collect=async(_root,options)=>{
   calls.push(options??null);const all=!options?.skipManifest; // the second listing: every manifest, retired ones too
   const files=new Map([['assets/village.json',{bytes:2}],['assets/content/'+small,{bytes:5}],['assets/content/'+model,{bytes:7}]]);
   if(all){files.set('assets/character.json',{bytes:3});files.set('assets/content/'+original,{bytes:11});if(lost)options.onAbsent('assets/content/'+gone);else files.set('assets/content/'+gone,{bytes:13});}
   return {files,manifestCount:all?2:1};
  };
  const result=await collectEditionFiles(publicRoot,{sourceRoot,collect});
  assert.equal(calls[0].skipManifest('character.json'),true);assert.equal(calls[0].skipManifest('warrior-v3-mobile2k.json'),false);
  assert.equal(calls[0].skipContent(original),true);assert.equal(calls[0].skipContent(small),false);assert.equal(calls[0].scan,editionScan);
  assert.equal(result.files.has('assets/content/'+original),false);
  assert.deepEqual(result.left.map(item=>item.path).sort(),['assets/character.json','assets/content/'+original,'assets/content/'+gone].sort());
  // The source now asks for the file only the full site has.
  await writeFile(join(sourceRoot,'ask.js'),`fetch('assets/content/${gone}')`);
  await assert.rejects(collectEditionFiles(publicRoot,{sourceRoot,collect}),/Source names content the 0\.3 deployment leaves out: d{64}\.bin \(ask\.js\)/);
  assert.equal((await sourceContentNames(sourceRoot)).has(gone),true);
  // A retired manifest's file that is not even in the repository: no obstacle by itself, still an error once the source asks for it.
  lost=true;await assert.rejects(collectEditionFiles(publicRoot,{sourceRoot,collect}),/leaves out: d{64}\.bin \(ask\.js\)/);
  await rm(join(sourceRoot,'ask.js'));assert.equal((await collectEditionFiles(publicRoot,{sourceRoot,collect})).left.some(item=>item.path.includes(gone)),false);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('staging: built files from dist, content from public, each checked; one release, a root page that opens 0.4 and no 0.1/0.2 page',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mf-stage-'));
 try{
  const dist=join(root,'ArcherPreview/dist/moonforest-0.4'),publicRoot=join(root,'ArcherPreview/public'),content='e'.repeat(64)+'.bin',other='f'.repeat(64)+'.bin';
  const put=async(base,path,body)=>{const target=join(base,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,body);return {path,bytes:Buffer.byteLength(body),sha256:sha(Buffer.from(body))};};
  const index={version:1,revision:'1'.repeat(64),files:{[content]:7},bundles:[]};
  const files=[await put(dist,'moonforest-0.4.html','<html>0.4</html>'),await put(dist,'moonforest-0.3.html','<html>forward</html>'),await put(dist,'moonforest-shell.html','<html>shell</html>'),await put(dist,'resource-cache.js','//sw'),await put(dist,'resource-cache-0.4-r1.js','//sw2'),await put(dist,'resource-cache-0.3-r3.js','//sw3'),
   await put(dist,'assets/resource-index.json',JSON.stringify(index)),await put(publicRoot,'assets/content/'+content,'content')];
  await put(publicRoot,'assets/resource-index.json',JSON.stringify(index));await put(publicRoot,'assets/content/'+other,'not listed');
  const manifest={version:3,release:'moonforest-0.4',standalone:true,resourceRevision:index.revision,bytes:files.reduce((sum,item)=>sum+item.bytes,0),files};
  const write=()=>writeFile(join(dist,'deployment-files-moonforest-0.4.json'),JSON.stringify(manifest));
  await write();
  const out=join(root,'_site'),result=await stageEdition(root,out);
  assert.equal(result.files,8);assert.equal(result.bytes,manifest.bytes);
  assert.equal(await readFile(join(out,'ArcherPreviewSite/assets/content',content),'utf8'),'content');
  await assert.rejects(readFile(join(out,'ArcherPreviewSite/assets/content',other)),{code:'ENOENT'});
  for(const absent of ['ArcherPreviewSite/index.html','ArcherPreviewSite/moonforest-0.2.html','ArcherPreviewSite/deployment-files.json'])await assert.rejects(readFile(join(out,absent)),{code:'ENOENT'});
  const page=await readFile(join(out,'index.html'),'utf8');assert.ok(page.includes('./ArcherPreviewSite/moonforest-0.4.html'));assert.equal(page.includes('moonforest-0.1'),false);
  assert.equal(await readFile(join(out,'.nojekyll'),'utf8'),'');
  // A changed file, an unlisted indexed file and an inventory of the old kind are refused.
  await writeFile(join(publicRoot,'assets/content',content),'changed');await assert.rejects(stageEdition(root,join(root,'_bad1')),/differs from reviewed build/);
  await writeFile(join(publicRoot,'assets/content',content),'content');
  manifest.files=manifest.files.filter(item=>!item.path.startsWith('assets/content/'));manifest.bytes-=7;await write();
  await assert.rejects(stageEdition(root,join(root,'_bad3')),/Indexed content is not published/);
  manifest.version=2;await write();await assert.rejects(stageEdition(root,join(root,'_bad4')),/0\.4-only inventory is missing/);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('wired: CI builds and stages the 0.4-only site; the page offers no retired character',()=>{
 const workflow=readFileSync(new URL('../../.github/workflows/pages.yml',import.meta.url),'utf8'),ci=readFileSync(new URL('../scripts/ci-build-releases.mjs',import.meta.url),'utf8'),page=readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8');
 assert.ok(workflow.includes('node ArcherPreview/scripts/stage-edition-pages.mjs _site'));assert.equal(workflow.includes('scripts/stage-pages.mjs'),false);
 assert.ok(ci.includes('buildMoonforestEdition'));assert.equal(/buildMoonforestV2|syncMoonforestV2|syncMoonforestV3/.test(ci),false);
 for(const value of ['archer','warrior','warrior-v2','moonforest-0.1','moonforest-0.2'])assert.equal(page.includes('<option value="'+value+'">'),false,value);
 for(const value of ['warrior-v3','warrior-plains','warrior-v4','warrior-v5'])assert.ok(page.includes('<option value="'+value+'">'),value);
 // No link of the page leads to the folder's old index (0.1), which is no longer published.
 assert.equal(/href="\.\/"/.test(page),false);assert.ok(page.includes('<a class="brand" href="./moonforest-0.4.html"'));
});
