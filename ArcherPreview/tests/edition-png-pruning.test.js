import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {editionScan,editionPrunedPngContent,unreferencedGltfPngs,collectEditionFiles} from '../scripts/edition-deployment.mjs';
import {ACTOR_PNG_REPLACEMENTS,UNREFERENCED_ACTOR_PNGS,replacementExtension,sceneryPrefetchPaths,setEditionPngReplacements,setTextureReplacementsReady} from '../src/texture-replacements.js';

const publicRoot=fileURLToPath(new URL('../public',import.meta.url));
const assets=new URL('../public/assets/',import.meta.url);
const readJson=name=>JSON.parse(readFileSync(new URL(name,assets),'utf8'));

test('editionPrunedPngContent drops the 3 unreferenced actor PNGs and 2 KTX2-replaced actor PNGs without touching any boss texture',async()=>{
  const pruned=await editionPrunedPngContent(publicRoot);
  const expected=[...UNREFERENCED_ACTOR_PNGS,...Object.keys(ACTOR_PNG_REPLACEMENTS)].sort();
  assert.deepEqual([...pruned].sort(),expected);
  // None of the pruned files belong to the 4K-preserved bosses (alpha-wolf, elena, mourning-elena).
  for(const boss of ['alpha-wolf.json','elena.json','mourning-elena.json']){
    const text=JSON.stringify(readJson(boss));
    for(const file of pruned)assert.equal(text.includes(file),false,`${boss} must not reference pruned ${file}`);
  }
  // Confirm every unreferenced PNG really has zero material references in its glTF.
  for(const name of ['guardian-bear.json','hooded-goblin.json']){
    const mf=readJson(name);
    const gltf=JSON.parse(readFileSync(new URL(mf.model,assets),'utf8'));
    const unused=unreferencedGltfPngs(gltf);
    assert.ok(unused.length>=1,name);
    for(const u of unused)assert.ok(pruned.has(u),u);
  }
});

test('editionScan prunes 0.1/0.2 training ground and non-scarecrow assets from environment.json while keeping scarecrow intact',()=>{
  const env=readJson('environment.json');
  const before=JSON.stringify(env);
  const scanned=editionScan('environment.json',env);
  assert.equal(JSON.stringify(env),before,'original manifest object stays untouched');
  assert.equal(scanned.ground,undefined);
  assert.deepEqual(Object.keys(scanned.assets),['scarecrow']);
  assert.ok(JSON.stringify(scanned).includes(env.assets.scarecrow.model));
  assert.equal(JSON.stringify(scanned).includes('51fe632d6620f0a421499acd1bda1477828f86d3ed85c028df1767e32e965496.png'),false);
});

test('0.3 editionPng mode unconditionally swaps guardian-bear and hooded-goblin PNGs to KTX2 and strips unreferenced PNGs from prefetch',async()=>{
  const calls=[],loader={
    gltf:{
      images:[
        {uri:'1b34cc211da0bfaebe7ad511e076c4bef79b823446458fbd4de8c9331dfae32e.png',index:0},
        {uri:'d25537cd4b2c0360a9305944cc48c05f21fee8fb44755b6fe59712cd3d7a95c0.png',index:1},
        {uri:'a22ee8b1e9ac7a3b09f9a356fdfcb755107aa1e5b4f8be54d752d76915244fdd.jpg',index:2},
      ],
      samplers:[{}],
    },
    _createTextureAsync(_ctx,_s,image,assign){calls.push(image.uri);const made={uri:image.uri};assign(made);return Promise.resolve(made);},
  };
  let ready=false,editionPng=true;
  const ext=replacementExtension(loader,{ready:()=>ready,editionPng:()=>editionPng});
  await ext._loadTextureAsync('/textures/0',{source:0,sampler:0,_textureInfo:{}},()=>{});
  await ext._loadTextureAsync('/textures/1',{source:1,sampler:0,_textureInfo:{}},()=>{});
  assert.equal(ext._loadTextureAsync('/textures/2',{source:2,sampler:0,_textureInfo:{}},()=>{}),null,'JPG still waits for decoder');
  assert.deepEqual(calls,[
    '26a157566a0fc08fba18d1e77641daa8f85eb3372e17000ec5dec816fb9e3ef0.ktx2',
    '10595a08679a7891fe87df62f6ba6486d4eb719d33fec415408ce6f8b720d2ed.ktx2',
  ]);
  setTextureReplacementsReady(false);
  setEditionPngReplacements(true);
  try{
    const bear=readJson('guardian-bear.json');
    const filtered=sceneryPrefetchPaths(bear.resources);
    for(const orphan of UNREFERENCED_ACTOR_PNGS)assert.equal(filtered.some(p=>p.includes(orphan)),false);
    assert.equal(filtered.some(p=>p.includes('1b34cc211da0bfaebe7ad511e076c4bef79b823446458fbd4de8c9331dfae32e.png')),false);
    assert.ok(filtered.some(p=>p.includes('26a157566a0fc08fba18d1e77641daa8f85eb3372e17000ec5dec816fb9e3ef0.ktx2')));
  }finally{
    setEditionPngReplacements(false);
    setTextureReplacementsReady(false);
  }
});

test('real 0.3 collectEditionFiles excludes pruned PNGs and training ground without breaking source references',async()=>{
  // The GitHub runner checks out without the gitignored source art (Sources/environment/approved-geometry/...),
  // so this real collector call failed CI run 47756487867 (2026-12-07) with "Bundled source is missing". The
  // release build calls the same collector with MOONFOREST_RELEASE_CI=1, under which approved-scenery-policy.mjs
  // skips only that approval-ledger re-check when the art is absent. Run it the same way; on a PC that has the art
  // the flag changes nothing (the ledger is still read and verified).
  const previousReleaseCi=process.env.MOONFOREST_RELEASE_CI;
  process.env.MOONFOREST_RELEASE_CI='1';
  let result;
  try{result=await collectEditionFiles(publicRoot);}
  finally{if(previousReleaseCi===undefined)delete process.env.MOONFOREST_RELEASE_CI;else process.env.MOONFOREST_RELEASE_CI=previousReleaseCi;}
  for(const file of [...UNREFERENCED_ACTOR_PNGS,...Object.keys(ACTOR_PNG_REPLACEMENTS),'51fe632d6620f0a421499acd1bda1477828f86d3ed85c028df1767e32e965496.png']){
    assert.equal(result.files.has('assets/content/'+file),false,`${file} must be absent from 0.3 deployment`);
  }
  // Both KTX2 replacements remain published!
  for(const ktx of Object.values(ACTOR_PNG_REPLACEMENTS)){
    assert.equal(result.files.has('assets/content/'+ktx),true,`${ktx} must stay published`);
  }
  const remainingPngBytes=[...result.files].filter(([p])=>p.endsWith('.png')).reduce((s,[,i])=>s+i.bytes,0);
  const prunedBytes=result.left.filter(item=>item.path.endsWith('.png')).reduce((s,item)=>s+item.bytes,0);
  assert.ok(prunedBytes>34*1048576,`expected >34 MiB pruned PNGs, got ${(prunedBytes/1048576).toFixed(2)} MiB`);
  assert.ok(remainingPngBytes<12*1048576,`expected <12 MiB remaining PNGs, got ${(remainingPngBytes/1048576).toFixed(2)} MiB`);
});
