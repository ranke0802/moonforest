import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sceneryHighTextureProfile,protectedSceneryTexture} from '../src/mobile-texture-policy.js';
import {VillageTextureStreaming} from '../src/village-texture-streaming.js';
import {highTextureBytes,textureCompressionAvailable} from '../src/village-texture-budget.js';

const profile=size=>({shading:'toon-color',textures:{albedo:{url:'./content/test'+size+'.ktx2',width:size,height:size,codec:'uastc'}},resources:['./content/test'+size+'.ktx2']});
const asset=()=>({category:'prop',highTextures:profile(4096),mobileHighTextures:profile(1024)});
test('mobile profiles are selected by asset, desktop and protected houses keep exact original references',()=>{
 const a=asset();assert.equal(sceneryHighTextureProfile('cart',a,true),a.mobileHighTextures);
 assert.equal(sceneryHighTextureProfile('cart',a,false),a.highTextures);
 for(const [id,category] of [['house-01-cottage','prop'],['village-approach','landmark'],['chapel','prop'],['home','building']]){
  const c={...a,category};assert.equal(protectedSceneryTexture(id,c),true);assert.equal(sceneryHighTextureProfile(id,c,true),c.highTextures);
 }
 assert.equal(sceneryHighTextureProfile('cart',{mobileHighTextures:profile(1024)},true),undefined);
 for(const patch of [{shading:'pbr'},{resources:[]},{textures:{albedo:{...profile(1024).textures.albedo,width:8192,height:8192}}}]){
  const c={...a,mobileHighTextures:{...profile(1024),...patch}};assert.equal(sceneryHighTextureProfile('cart',c,true),a.highTextures);
 }
});
test('mobile streaming reserves and loads selected tier while house reservation stays 4K; release restores original slots',async()=>{
 const original={tag:'base'},material={albedoTexture:original,metadata:{villageToon:true}};
 const a=asset(),house={...asset(),category:'building'};
 const manager=Object.assign(Object.create(VillageTextureStreaming.prototype),{world:{touchDevice:true},assets:new Map([
  ['cart',{config:a,source:{materials:[material]}}],['home',{config:house,source:{materials:[material]}}]]),
  wanted:new Map([['cart',1],['home',1]]),resident:new Map(),failed:new Set(),stats:{highTextureLoads:0,highTextureReleases:0},disposed:false,pending:null,pendingBytes:0,budget:96*1048576,maxTextureSize:4096,compressedSupported:true});
 const loaded=[];manager.loadTexture=async config=>{const t={getSize:()=>({width:config.width,height:config.height}),dispose(){this.disposed=true;}};loaded.push({config,t});return t;};
 assert.equal(highTextureBytes(manager.profile('cart')),1398128);
 const mobileTask=manager.start('cart');assert.equal(manager.pendingBytes,highTextureBytes(a.mobileHighTextures));await mobileTask;
 assert.equal(loaded[0].config,a.mobileHighTextures.textures.albedo);assert.equal(manager.stats.highTextureMax,1024);
 manager.release('cart');assert.equal(material.albedoTexture,original);assert.equal(loaded[0].t.disposed,true);
 await manager.start('home');assert.equal(loaded[1].config,house.highTextures.textures.albedo);assert.equal(manager.stats.highTextureMax,4096);
 manager.release('home');assert.equal(material.albedoTexture,original);assert.equal(manager.stats.highTextureBytes,0);
});
test('sparse compression capabilities reserve actual RGBA fallback, never ASTC storage for ETC1S',()=>{
 const p=profile(1024);p.textures.albedo.codec='etc1s';
 assert.equal(textureCompressionAvailable(p.textures.albedo,{astc:true}),false);
 assert.equal(highTextureBytes(p,{astc:true}),5592404);
 assert.equal(highTextureBytes(p,{etc2:true}),1398128);
 assert.equal(highTextureBytes(p,{bptc:true}),1398128);
 p.textures.albedo.alpha=true;assert.equal(highTextureBytes(p,{etc1:true}),5592404);
 p.textures.albedo.codec='uastc';assert.equal(highTextureBytes(p,{astc:true}),1398128);
 assert.equal(highTextureBytes(p,{}),5592404);
});
test('every published mobile tier stays within 2K and references exact bounded KTX bytes without changing original geometry',()=>{
 let count=0;
 for(const name of ['village','great-plains','monster-forest','witch-cave','village-plains-outskirts']){
  const manifest=JSON.parse(readFileSync(new URL('../public/assets/'+name+'.json',import.meta.url),'utf8'));
  for(const [id,c] of Object.entries(manifest.assets)){
   if(protectedSceneryTexture(id,c))assert.equal(c.mobileHighTextures,undefined,id);
   if(!c.mobileHighTextures)continue;count++;
   const selected=sceneryHighTextureProfile(id,c,true),tex=selected.textures.albedo;
   assert.equal(selected,c.mobileHighTextures);assert.ok(tex.width<=2048);assert.ok(highTextureBytes(selected)<highTextureBytes(c.highTextures));
   const bytes=readFileSync(new URL('../public/assets/'+tex.url,import.meta.url));
   assert.equal(bytes.readUInt32LE(20),tex.width);assert.equal(bytes.readUInt32LE(24),tex.height);
   assert.equal(bytes.readUInt32LE(40),Math.log2(tex.width)+1);assert.equal(bytes.length,tex.bytes);
  }
 }
 assert.ok(count>0,'packed mobile color tiers must be present');
});

test('0.3 cap: with a 2048 limit nothing wider is promoted on any device, and other editions are unchanged',()=>{
 const lods=size=>[{level:0,textureSize:size},{level:1,textureSize:size/2}];
 const wagon={category:'prop',lods:lods(1024),highTextures:profile(4096),mobileHighTextures:profile(2048)};
 const oak={category:'tree',lods:lods(2048),highTextures:profile(4096),mobileHighTextures:profile(2048)};
 // No limit (0.2): as before.
 assert.equal(sceneryHighTextureProfile('wagon',wagon,false),wagon.highTextures);assert.equal(sceneryHighTextureProfile('wagon',wagon,true),wagon.mobileHighTextures);
 // Desktop under the limit: the derived 2K file where the near texture is smaller, nothing where it already is 2K.
 assert.equal(sceneryHighTextureProfile('wagon',wagon,false,undefined,'wagon',2048),wagon.mobileHighTextures);
 assert.equal(sceneryHighTextureProfile('oak',oak,false,undefined,'oak',2048),null);
 // Phones keep their derived file (their near model is the smaller one).
 assert.equal(sceneryHighTextureProfile('oak',oak,true,undefined,'oak',2048),oak.mobileHighTextures);
 // Protected scenery and scenery without a derived file: the 4096 original is not promoted; a 2048 original is.
 for(const [id,category] of [['village-approach','landmark'],['home','building']]){const c={...wagon,category};for(const touch of [false,true])assert.equal(sceneryHighTextureProfile(id,c,touch,undefined,id,2048),null);}
 const plain={category:'prop',lods:lods(1024),highTextures:profile(4096)};assert.equal(sceneryHighTextureProfile('rock',plain,false,undefined,'rock',2048),null);
 const small={category:'prop',lods:lods(1024),highTextures:profile(2048)};assert.equal(sceneryHighTextureProfile('rock',small,false,undefined,'rock',2048),small.highTextures);
 // The building setting: 'high' behaves as 'standard' under the limit (no 4096), on both kinds of device.
 const house={category:'building',lods:[{level:0,textureSize:2048,resources:['./content/near.ktx2']}],highTextures:profile(4096)};
 assert.equal(sceneryHighTextureProfile('house-01-cottage',house,false,'high','house-01-cottage',2048),null);
 assert.deepEqual(sceneryHighTextureProfile('house-01-cottage',house,true,'high','house-01-cottage',2048),sceneryHighTextureProfile('house-01-cottage',house,true,'standard','house-01-cottage'));
 assert.equal(sceneryHighTextureProfile('house-01-cottage',house,false,'high','house-01-cottage'),house.highTextures);
 // Wired to the edition, and scenery without a profile is not a candidate.
 const source=readFileSync(new URL('../src/village-texture-streaming.js',import.meta.url),'utf8');
 assert.ok(source.includes("this.world?.gameplayV03?2048:Infinity"));assert.ok(source.includes("if(this.world.gameplayV03&&!this.profile(record.placement.asset))continue;"));
});

test('0.3: the 2048 village exterior, the trimmed boss texture and the fixed building setting reach every device',async()=>{
 const {villageLodSources}=await import('../src/village-lod.js'),{startupFileSizes}=await import('../src/startup-file-sizes.js');
 const {BOSS_2K_TEXTURES,MONSTER_2K_TEXTURES}=await import('../src/texture-replacements.js'),{trimTopLevel}=await import('../scripts/trim-ktx2-top-level.mjs');
 const {setupBuildingTextureSettings}=await import('../src/building-texture-settings.js'),{createHash}=await import('node:crypto');
 const assets=new URL('../public/assets/',import.meta.url),read=name=>JSON.parse(readFileSync(new URL(name,assets),'utf8'));
 const exterior=read('v03-mobile-village-exterior.json'),approach=read('great-plains.json').assets['village-approach'];
 assert.equal(approach.lods[0].textureSize,4096);assert.equal(exterior.level.textureSize,2048);
 for(const touch of [false,true]){
  // 0.3: no level of the approach keeps the 4096 model; other editions are as before.
  const levels=villageLodSources(approach,touch,true);
  assert.ok(levels.every(level=>level.model===exterior.level.model&&level.textureSize===2048),'0.3 touch='+touch);
  assert.ok(levels.every(level=>!level.resources.some(path=>approach.lods[0].resources.includes(path)&&path.endsWith('.ktx2'))));
  assert.ok(villageLodSources(approach,touch,false).every(level=>level.model===exterior.sourceModel));
  const sizes=startupFileSizes({a:1},{edition:true,mobile:touch,usesPlayer2k:false});
  for(const [file,bytes] of Object.entries(exterior.extraFileSizes)){assert.equal(sizes[file],bytes);assert.equal(readFileSync(new URL('content/'+file,assets)).length,bytes);}
 }
 const plain={a:1};assert.equal(startupFileSizes(plain,{edition:false,mobile:true,usesPlayer2k:false}),plain);
 // The boss tier: published beside the monster tier, each file its original without the top level.
 const manifest=read('texture-replacements.json');
 assert.deepEqual(manifest.tiers['boss-2k'],Object.fromEntries(Object.entries(BOSS_2K_TEXTURES).map(([from,to])=>[from,'./content/'+to])));
 for(const [from,to] of Object.entries(BOSS_2K_TEXTURES)){
  assert.ok(!Object.hasOwn(MONSTER_2K_TEXTURES,from));assert.ok(readFileSync(new URL('alpha-wolf.json',assets),'utf8').includes(from));
  const original=readFileSync(new URL('content/'+from,assets)),small=readFileSync(new URL('content/'+to,assets));
  assert.equal(createHash('sha256').update(small).digest('hex'),to.slice(0,64));assert.ok(trimTopLevel(original).bytes.equals(small));
  assert.equal(original.readUInt32LE(20),4096);assert.equal(small.readUInt32LE(20),2048);assert.equal(small.readUInt32LE(24),2048);
 }
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.ok(main.includes("setTextureTier({...(useMonster2k?MONSTER_2K_TEXTURES:{}),...(useMonster2k?BOSS_2K_TEXTURES:{}),...smith});"));
 assert.ok(main.includes("storage:equipmentStorage,fixed:'standard'}"));
 // The building control: fixed to standard, nothing added to the page, a stored 'high' is not read.
 let appended=0;const host={ownerDocument:{createElement(){throw new Error('no control is built');}},append(){appended++;}};
 const fixed=setupBuildingTextureSettings({host,storage:{getItem:()=>'high',setItem(){throw new Error('nothing is stored');}},fixed:'standard'});
 assert.equal(fixed.value,'standard');assert.equal(appended,0);const off=fixed.subscribe(()=>{throw new Error('never changes');});off();fixed.dispose();
});
