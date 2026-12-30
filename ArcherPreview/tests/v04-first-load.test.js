// The first visit (0.4, 2026-12-30): what the title waits for. 1. The ground's program, the dearest of the game (9.6 s on the author's PC on a chip that has never had it), is asked for beside the map's files, long before there is a ground to
// paint, and it is the very same program the ground wears later: a second one would cost all of it again. 2. With the new Rika nothing is fetched that nobody sees: the old skin, shield, standard sword, the old scabbard's picture;
// whoever wears shield or standard sword later has them painted, and never sees them unpainted.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {ArcRotateCamera,AssetContainer,DirectionalLight,HemisphericLight,MeshBuilder,NullEngine,RawTexture,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {disposeLook,setupLook} from '../src/v03/look/options.js';
import {createLook} from '../src/v03/look/index.js';
import {releaseGroundArt} from '../src/v03/look/ground-art.js';
import ground from '../src/v03/look/ground-index.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import plains from '../src/generated/great-plains-placements.js';
import {BONES_OF,GEAR_FILES,UNSEEN_FILES,bareModel,gearPictures,spare} from '../src/v03/rika-new/old-skin.js';
import {WarriorEquipment} from '../src/equipment.js';

const nothing=()=>{},rest=ms=>new Promise(r=>setTimeout(r,ms)),store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const at=path=>new URL('../'+path,import.meta.url),assets=existsSync(at('public/assets/content'))?{}:{skip:'the assets are not in this checkout'};

// ---- 1. the ground's program
const terrain=mapTerrainFactory('great-plains',true)(),rocks=readFileSync(at('src/v03/look/files/ground-rocks.bin'));let asked=[];
globalThis.Image=class{set src(v){asked.push(String(v));}async decode(){await rest(20);}};
globalThis.document??={addEventListener:nothing,removeEventListener:nothing,createElement:()=>({getContext:()=>({drawImage(){},getImageData:(x,y,w,h)=>{const d=new Uint8ClampedArray(w*h*4);for(let i=0;i<d.length;i++)d[i]=(i*7919>>5)&255;return {data:d};}})})};
globalThis.__lookAsset=name=>name;const page=globalThis.fetch;
function world(slow){
 const engine=new NullEngine({renderWidth:900,renderHeight:415,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.useRightHandedSystem=true;Object.defineProperty(engine,'webGLVersion',{value:2});engine.getCaps().instancedArrays=true;
 for(const [make,put,kind] of [['createRawTexture3D','updateRawTexture3D',10],['createRawTexture2DArray','updateRawTexture2DArray',11]]){engine[make]=function(data,w,h,d){const t=new InternalTexture(this,kind);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine[put]=nothing;}
 engine.createRawTexture=function(data,w,h){const t=new InternalTexture(this,3);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine.updateRawTexture=nothing;
 const built=[],known=new Set(),own=engine.createEffect;
 engine.createEffect=function(...a){const effect=own.apply(this,a);if(known.has(effect))return effect;known.add(effect);const text=String(effect.defines),from=performance.now(),due=from+slow(text),ready=effect.isReady;built.push({effect,text,at:from,ground:text.includes('MOONFOREST_LOOK_GROUND')});effect.isReady=function(){return performance.now()>=due&&ready.call(this);};return effect;};
 const camera=scene.activeCamera=new ArcRotateCamera('c',1,1.2,6,new Vector3(-60,terrain.heightAt(-60,-20)+1.3,-20),scene);scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0}};
 const ambient=new HemisphericLight('moon-sky',new Vector3(0,1,.3),scene),key=new DirectionalLight('moon-key',new Vector3(-.4,-1,-.6),scene),rim=new DirectionalLight('blue-rim',new Vector3(.5,-.3,.7),scene),shadows=new ShadowGenerator(256,key);shadows.usePercentageCloserFiltering=true;
 const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice:true,village:true,gameplayV03:true}),floor=new StandardMaterial('floor',scene),mesh=MeshBuilder.CreateGround('forest-floor',{width:288,height:288,subdivisions:4},scene);
 mesh.material=floor;mesh.isPickable=false;mesh.receiveShadows=true;mesh.freezeWorldMatrix();lighting.registerMeshes([mesh]);lighting.setQuality('high');
 const map={mapId:'great-plains',scene,camera,ground:mesh,floorMaterial:floor,placements:plains,villageRenderRecords:[],terrain,lighting};
 return {engine,scene,camera,map,mesh,floor,built,end(){releaseGroundArt(scene);disposeLook();scene.dispose();engine.dispose();}};
}
async function start(){
 asked=[];globalThis.fetch=async()=>{await rest(20);return {ok:true,arrayBuffer:async()=>rocks.buffer.slice(rocks.byteOffset,rocks.byteOffset+rocks.length)};};setupLook({store:store(),search:''});
 const w=world(text=>text.includes('MOONFOREST_LOOK_GROUND')?900:5),look=createLook({...w,touch:true,parts:ground,focus:()=>({x:-60,y:terrain.heightAt(-60,-20),z:-20})});
 look.ahead();look.ahead();const early={grounds:w.built.filter(p=>p.ground).length,files:asked.length,worn:w.mesh.material.name};
 // the map's own files take their time; then it stands, and the first who cast a shadow stand on it
 await rest(300);const tree=MeshBuilder.CreateSphere('tree',{segments:2},w.scene);w.map.lighting.shadows.addShadowCaster(tree);look.mapChanged();await look.parts[0].part.ready;const grounds=w.built.filter(p=>p.ground),worn=w.mesh.material,effect=worn.name==='look-ground'&&grounds.some(p=>p.effect===(w.scene.render(),w.mesh.subMeshes[0].effect));
 // (who asked early and the ground itself look every 16 ms whether the program is there: the one may see it a moment after the other)
 const names=()=>w.map.lighting.shadows.getShadowMap().renderList.map(mesh=>mesh.name);for(let i=0;i<60&&names().length>1;i++)await rest(10);
 const casters=names();look.dispose();w.end();globalThis.fetch=page;return {early,grounds,worn:worn.name,effect,casters};
}
test('the ground wears the program that was asked for before the map stood, and there is only that one',async()=>{
 const {early,grounds,worn,effect,casters}=await start();
 assert.deepEqual(early,{grounds:1,files:6,worn:'floor'},'asked at once, once, with the painted grounds; nothing put on');assert.equal(grounds.length,1,'a second program of the ground');assert.equal(worn,'look-ground');assert.ok(effect,'it is the one that is worn');
 // Nobody casts a shadow when it is asked for, and then the engine leaves the shadows out: the ground was built twice until that was seen (2026-12-30, 20:00).
 assert.match(grounds[0].text,/#define SHADOWS\b/);assert.deepEqual(casters,['tree'],'the one who stood in the list for it is gone');
});

// ---- 2. what nobody sees is not fetched
const SETS=['warrior-v3-mobile2k','warrior-v3-mobile4k','warrior-v3-mobile2k-rgba'],file=path=>path.split('/').at(-1);
test('with the new Rika her list is without the old skin, shield, standard sword and the glTF itself; every set has them under these names',assets,()=>{
 for(const set of SETS){
  const config=JSON.parse(readFileSync(at('public/assets/'+set+'.json'))),own=spare(config),gone=config.resources.filter(path=>!own.resources.includes(path)),gltf=JSON.parse(readFileSync(at('public/assets/'+config.model)));
  assert.ok(BONES_OF.has(file(config.model)),set);assert.deepEqual(gone.map(file).sort(),[file(config.model),...gltf.images.map(image=>image.uri)].sort(),set);
  assert.deepEqual(own.gear.map(file).sort(),gltf.images.filter(image=>/Bunnyguard|Golden_Oath/.test(image.name)).map(image=>image.uri).sort());for(const slot in GEAR_FILES)assert.equal(own.gear.filter(path=>GEAR_FILES[slot].includes(file(path))).length,1,slot);
  assert.ok(!own.gear.some(path=>UNSEEN_FILES.has(file(path))));const sizes=JSON.parse(readFileSync(at('public/assets/resource-index.json'))).files,MB=list=>list.reduce((sum,path)=>sum+sizes[file(path)],0)/1e6;console.log(set,MB(config.resources).toFixed(1),'->',MB(own.resources).toFixed(1),'MB');assert.ok(MB(own.resources)<9);
 }
});
test('the packed bones and the bare scabbard are what the script makes of the files of today',assets,async()=>{
 const {BONES,SCABBARD,bones,scabbard}=await import('../scripts/cast-rig/rika-new/bones.mjs');for(const set of SETS)assert.equal(await bones(set),readFileSync(BONES,'utf8'),set);assert.ok((await scabbard()).equals(readFileSync(SCABBARD)));assert.ok(readFileSync(SCABBARD).length<40e3);
});
test('the model is read from the packed bones; without them, or for another model, from its own file as before',async()=>{
 const gets=[],text=JSON.stringify({materials:[{name:'plate',pbrMetallicRoughness:{baseColorTexture:{index:0}}}],textures:[{extensions:{KHR_texture_basisu:{source:0}}}],images:[{name:'armored_knight_x',uri:'a.ktx2'}]});
 const get=ok=>async url=>{gets.push(file(String(url)));return {ok:ok(String(url)),text:async()=>text};},model=[...BONES_OF][0];
 const packed=await bareModel(new URL('https://x.test/content/'+model),{fetch:get(()=>true)});assert.deepEqual(gets,['old-bones.json']);assert.equal(packed.text,'data:'+text);gets.length=0;
 const other=await bareModel(new URL('https://x.test/content/other.gltf'),{fetch:get(()=>true)});assert.deepEqual(gets,['other.gltf']);assert.match(other.text,/data:image\/png/);
});

function gear(){
 const engine=new NullEngine(),scene=new Scene(engine),container=new AssetContainer(scene),dot=()=>RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene);
 for(const name of ['Golden_Oathblade','Bunnyguard_Shield']){const mesh=MeshBuilder.CreateBox(name,{},scene),material=new StandardMaterial(name,scene);material.emissiveTexture=dot();mesh.material=material;const shell=MeshBuilder.CreateBox(name+'_Outline',{},scene);shell.parent=mesh;shell.metadata={moonforestOutline:true};container.meshes.push(mesh,shell);container.materials.push(material);container.textures.push(material.emissiveTexture);}
 const reads=[],later={};for(const slot of ['sword','shield'])later[slot]=(old,put)=>new Promise((yes,no)=>{reads.push({slot,old,come(){const paint=dot();paint.name='painting of the '+slot;const on=put(paint);if(!on)paint.dispose();yes(on);return paint;},fail:()=>no(new Error('no line'))});});
 const seen=slot=>{const mesh=worn.slots[slot].mesh;return [mesh,...mesh.getChildMeshes(true)].map(m=>m.isVisible).join();};
 const own=()=>{const c=new AssetContainer(scene),mesh=MeshBuilder.CreateBox('blade',{},scene),m=new StandardMaterial('blade',scene);m.diffuseTexture=dot();m.diffuseTexture.name='own painting';mesh.material=m;c.meshes.push(mesh);c.materials.push(m);c.textures.push(m.diffuseTexture);return c;};
 const worn=new WarriorEquipment(container,{},{later,loadModel:async()=>own()});return {engine,scene,container,worn,reads,seen,paint:slot=>worn.slots[slot].material.emissiveTexture.name};
}
test('shield and standard sword: nothing is read before one is worn, none is seen unpainted, and each is read once',async()=>{
 const g=gear();assert.equal(g.seen('sword'),'false,false');assert.equal(g.seen('shield'),'false,false');assert.equal(g.reads.length,0,'the default choice is no wish');
 g.worn.selectTrophy('basic','');await rest(5);if(g.worn.slots.sword.model){assert.equal(g.seen('sword'),'true,true','a sword with a painting of its own is seen');assert.equal(g.paint('sword'),'own painting');}assert.equal(g.reads.filter(r=>r.slot==='shield').length,0);
 g.worn.select('shield','original');g.worn.select('shield','original');assert.equal(g.reads.filter(r=>r.slot==='shield').length,1);assert.equal(g.seen('shield'),'false,false');g.reads.find(r=>r.slot==='shield').come();await rest(1);assert.equal(g.seen('shield'),'true,true');assert.equal(g.paint('shield'),'painting of the shield');g.worn.select('shield','original');assert.equal(g.reads.filter(r=>r.slot==='shield').length,1);
 g.worn.selectTrophy('original','');await rest(1);const sword=g.reads.filter(r=>r.slot==='sword');assert.equal(sword.length,1);assert.equal(g.seen('sword'),'false,false');sword[0].come();await rest(1);assert.equal(g.seen('sword'),'true,true');assert.equal(g.paint('sword'),'painting of the sword');
 g.worn.dispose();g.scene.dispose();g.engine.dispose();
});
test('a painting that does not come leaves the piece to be seen as it is, and is asked for again; without `later` everything is as it was',async()=>{
 const g=gear(),warn=console.warn;console.warn=nothing;try{g.worn.select('shield','original');g.reads[0].fail();await rest(1);assert.equal(g.seen('shield'),'true,true');g.worn.select('shield','original');assert.equal(g.reads.length,2);}finally{console.warn=warn;}
 g.worn.dispose();const plain=new WarriorEquipment(g.container,{});assert.equal(plain.slots.sword.wait,null);assert.equal(plain.slots.sword.mesh.isVisible,true);await plain.picture('shield');plain.dispose();g.scene.dispose();g.engine.dispose();
});

// ---- 3. the page itself asks for what every first visit needs
test('the page fetches the files of a first visit before the script is there, only then, and the downloads take each over once',async()=>{
 const {startFilesScript}=await import('../scripts/preload-start-chunks.mjs'),{AHEAD_KEY,BEEN_HERE,aheadStats,endAhead,fetchAhead}=await import('../src/files-ahead.js');
 const own={caches:globalThis.caches,fetch:globalThis.fetch,matchMedia:globalThis.matchMedia,leaving:globalThis.__moonforestLeaving},kept=new Map(),gets=[],lists=[];let worker=false,answer=async()=>new Response('abc',{status:200,headers:{'Content-Type':'model/x'}});
 const storage={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,v)},links=[],run=(search='')=>{links.length=gets.length=lists.length=0;globalThis.__moonforestAhead=globalThis.__moonforestStartPrograms=null;Function('location','document','localStorage','navigator','fetch',startFilesScript(['a.js'],[],{image:['p.webp'],fetch:['m.glb'],content:{programs:{touch:'start-touch-12345678.bin',desktop:'start-desktop-12345678.bin'},all:['bundles/one.gz'],desktop:['content/d.bin'],touch:['content/t.bin']}}))({search,href:'https://x.test/game/page.html'+search},{createElement:()=>({}),head:{appendChild:link=>links.push(link)}},storage,worker?{serviceWorker:{controller:{}}}:{},(url,init)=>{if(String(url).includes('/start-')){lists.push([url,init.cache,init.priority]);return Promise.resolve(new Response('no list'));}gets.push([url,init.cache,init.priority]);return answer();});};
 globalThis.caches={};globalThis.matchMedia=()=>({matches:true});
 try{
  run();assert.deepEqual(links.map(l=>[l.rel,l.as??null,l.href,l.crossOrigin??null]),[['modulepreload',null,'./a.js',''],['preload','fetch','./m.glb',''],['preload','image','./p.webp',null]]);
  assert.deepEqual(gets,[['https://x.test/game/assets/bundles/one.gz','no-store','low'],['https://x.test/game/assets/content/t.bin','force-cache','low']],'a phone gets what phones need');assert.equal(lists.length,1);
  // taken over once: the second question goes to the server, and so does what the page never asked for
  let asked=0;globalThis.fetch=async()=>{asked++;return new Response('server');};const before=aheadStats.taken,got=await fetchAhead('https://x.test/game/assets/bundles/one.gz',{cache:'no-store'});assert.equal(await got.text(),'abc');assert.equal(got.status,200);assert.equal(got.headers.get('Content-Type'),'model/x');assert.equal(asked,0);assert.equal(aheadStats.taken,before+1);
  assert.equal(await(await fetchAhead('https://x.test/game/assets/bundles/one.gz')).text(),'server');assert.equal(await(await fetchAhead('https://x.test/game/other')).text(),'server');assert.equal(asked,2);
  // whoever lets go does not wait for it
  const stop=new AbortController(),late=fetchAhead('https://x.test/game/assets/content/t.bin',{signal:stop.signal});stop.abort(new Error('left'));await assert.rejects(late,/left/);
  // what did not come is asked for as ever
  answer=async()=>new Response('no',{status:404});run();assert.equal(await(await fetchAhead('https://x.test/game/assets/content/t.bin')).text(),'server');
  // the next visit has everything in the store; the old way when the address says so; nothing from a page that is being left for another
  endAhead(storage);assert.equal(kept.get(AHEAD_KEY),'1');assert.equal(globalThis.__moonforestAhead,null);run();assert.equal(gets.length,0);assert.equal(links.length,3);kept.clear();
  // whoever has been here before this was written, and whoever has the game's worker, has them too
  for(const key of BEEN_HERE){kept.set(key,'{}');run();assert.equal(gets.length,0,key);kept.clear();}worker=true;run();assert.equal(gets.length,0);worker=false;run();assert.equal(gets.length,2);globalThis.__moonforestAhead=null;
  run('?fast-ahead=0');assert.equal(gets.length+lists.length,0);assert.deepEqual(links.map(l=>l.rel),['modulepreload']);run('?fast=0');assert.equal(links.length+gets.length+lists.length,0);globalThis.__moonforestLeaving=true;run();assert.equal(links.length+gets.length+lists.length,0);
 }finally{globalThis.caches=own.caches;globalThis.fetch=own.fetch;globalThis.matchMedia=own.matchMedia;globalThis.__moonforestLeaving=own.leaving;globalThis.__moonforestAhead=globalThis.__moonforestStartPrograms=null;}
});
test('the list of a start\'s programs is fetched before anything else and unpacked by the page; the game takes it once, and not again on a device that has its own from it',async()=>{
 const {startFilesScript}=await import('../scripts/preload-start-chunks.mjs'),{AHEAD_KEY,PROGRAMS_KEY,keepStartPrograms,startPrograms}=await import('../src/files-ahead.js'),own={fetch:globalThis.fetch,matchMedia:globalThis.matchMedia,caches:globalThis.caches},kept=new Map(),gets=[];let touch=true,broken=false;
 const book={format:1,lines:'a',keys:['k']},packed=await new Response(new Blob([JSON.stringify(book)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),storage={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,v)},url=device=>'https://x.test/game/assets/start-'+device+'-12345678.bin';
 const run=(search='')=>{gets.length=0;globalThis.__moonforestStartPrograms=globalThis.__moonforestAhead=null;Function('location','document','localStorage','navigator','fetch',startFilesScript(['a.js'],[],{image:[],fetch:[],content:{programs:{touch:'start-touch-12345678.bin',desktop:'start-desktop-12345678.bin'},all:['content/a.bin']}}))({search,href:'https://x.test/game/page.html'+search},{createElement:()=>({}),head:{appendChild(){}}},storage,{},async(...ask)=>{gets.push(ask);return new Response(broken?'nothing of the kind':packed.slice(0));});};
 globalThis.caches={};globalThis.matchMedia=()=>({matches:touch});let asked=[];globalThis.fetch=async(...ask)=>{asked.push(ask);return new Response('server');};
 try{
  run();assert.deepEqual(gets.map(([at,init])=>[at,init.cache,init.priority]),[['./assets/start-touch-12345678.bin','force-cache','high'],['https://x.test/game/assets/content/a.bin','force-cache','low']]);
  assert.deepEqual(await startPrograms(url('touch')),{list:book});assert.equal(asked.length,0);assert.equal(await(await startPrograms(url('touch'))).text(),'server','held once');assert.equal(asked[0][0],url('touch'));
  touch=false;run();assert.equal(gets[0][0],'./assets/start-desktop-12345678.bin');assert.equal(await(await startPrograms(url('touch'))).text(),'server','another list than the one the game wants');touch=true;
  // a list that did not come, or is none
  broken=true;run();assert.equal(await(await startPrograms(url('touch'))).text(),'server');broken=false;
  // Whoever has been here before gets it, too: the build is another one, and his device's own list is of the one before. Not when that was written from this very list.
  kept.set(AHEAD_KEY,'1');run();assert.equal(gets.length,1);keepStartPrograms(url('touch'),storage);assert.equal(kept.get(PROGRAMS_KEY),'start-touch-12345678.bin');run();assert.equal(gets.length,0);kept.set(PROGRAMS_KEY,'start-touch-00000000.bin');run();assert.equal(gets.length,1);
  run('?fast-programs=0');assert.equal(gets.length,0);
 }finally{Object.assign(globalThis,own);globalThis.__moonforestStartPrograms=globalThis.__moonforestAhead=null;}
});
test('the build finds the lists of programs under whatever name it gave them, and a build without any is whole',async()=>{
 const {startPrograms}=await import('../scripts/preload-start-chunks.mjs'),asset=fileName=>[fileName,{type:'asset',fileName}],bundle=Object.fromEntries(['assets/start-touch-AbC_-123.bin','assets/trees-AbC12345.bin','assets/start-desktop-00000000.bin'].map(asset));
 assert.deepEqual(startPrograms(bundle),{touch:'start-touch-AbC_-123.bin',desktop:'start-desktop-00000000.bin'});assert.deepEqual(startPrograms({}),{});
});
test('what the page names is there: the art in the source, the packs and files in the index, nothing twice and nothing that nobody sees',assets,async()=>{
 const {START_ART,START_CONTENT,startArt}=await import('../scripts/preload-start-chunks.mjs'),index=JSON.parse(readFileSync(at('public/assets/resource-index.json'))),packs=new Set(index.bundles.map(pack=>pack.url)),all=[...START_CONTENT.all,...START_CONTENT.desktop,...START_CONTENT.touch];
 for(const [as,path] of START_ART){assert.ok(existsSync(at(path)),path);assert.ok(['image','fetch'].includes(as));}
 for(const path of all)assert.ok(path.startsWith('bundles/')?packs.has(path):index.files[path.slice(8)],path+': write the list again (scripts/start-content.mjs)');assert.equal(new Set(all).size,all.length);assert.ok(!all.some(path=>UNSEEN_FILES.has(file(path))||BONES_OF.has(file(path))||Object.values(GEAR_FILES).flat().includes(file(path))));
 const bundle=Object.fromEntries(START_ART.map(([,path],i)=>{const name=path.split('/').at(-1),dot=name.lastIndexOf('.'),fileName=`assets/${name.slice(0,dot)}-Ab3_dE-9${name.slice(dot)}`;return [fileName,{type:'asset',fileName,...(i%2?{originalFileNames:[path]}:{})}];})),found=startArt(bundle);assert.deepEqual(found.missing,[]);assert.equal(found.image.length+found.fetch.length,START_ART.length);assert.deepEqual(startArt({}).missing.length,START_ART.length);
});
