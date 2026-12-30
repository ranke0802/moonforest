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
 mesh.material=floor;mesh.isPickable=false;mesh.freezeWorldMatrix();lighting.registerMeshes([mesh]);lighting.setQuality('high');
 const map={mapId:'great-plains',scene,camera,ground:mesh,floorMaterial:floor,placements:plains,villageRenderRecords:[],terrain,lighting};
 return {engine,scene,camera,map,mesh,floor,built,end(){releaseGroundArt(scene);disposeLook();scene.dispose();engine.dispose();}};
}
async function start(){
 asked=[];globalThis.fetch=async()=>{await rest(20);return {ok:true,arrayBuffer:async()=>rocks.buffer.slice(rocks.byteOffset,rocks.byteOffset+rocks.length)};};setupLook({store:store(),search:''});
 const w=world(text=>text.includes('MOONFOREST_LOOK_GROUND')?900:5),look=createLook({...w,touch:true,parts:ground,focus:()=>({x:-60,y:terrain.heightAt(-60,-20),z:-20})});
 look.ahead();look.ahead();const early={grounds:w.built.filter(p=>p.ground).length,files:asked.length,worn:w.mesh.material.name};
 // the map's own files take their time; then it stands
 await rest(300);look.mapChanged();await look.parts[0].part.ready;const grounds=w.built.filter(p=>p.ground),worn=w.mesh.material,effect=worn.name==='look-ground'&&grounds.some(p=>p.effect===(w.scene.render(),w.mesh.subMeshes[0].effect));
 look.dispose();w.end();globalThis.fetch=page;return {early,grounds,worn:worn.name,effect};
}
test('the ground wears the program that was asked for before the map stood, and there is only that one',async()=>{
 const {early,grounds,worn,effect}=await start();
 assert.deepEqual(early,{grounds:1,files:6,worn:'floor'},'asked at once, once, with the painted grounds; nothing put on');assert.equal(grounds.length,1,'a second program of the ground');assert.equal(worn,'look-ground');assert.ok(effect,'it is the one that is worn');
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
