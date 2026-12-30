// The first picture of the new land on a graphics chip that has never seen it (0.4, 2026-12-30). On the author's PC the title came up with right grass, rocks and trunks over a pale blue land: the ground was not drawn at all, one looked
// through it at the sky below the horizon, for ten seconds and more. Its program had been built for a mesh by itself, while the engine draws every ground of the game as one that has copies (scene-lighting.js registerMeshes hangs the
// fading of shadows on it), with another program, which was only begun in the first picture. Here programs and files take their time, each its own, as they do on a first visit, and in every single picture there has to be a ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,DirectionalLight,HemisphericLight,MeshBuilder,NullEngine,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {disposeLook,setupLook} from '../src/v03/look/options.js';
import {createLook} from '../src/v03/look/index.js';
import {releaseGroundArt} from '../src/v03/look/ground-art.js';
import ground from '../src/v03/look/ground-index.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import plains from '../src/generated/great-plains-placements.js';

const nothing=()=>{},store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};},rest=ms=>new Promise(r=>setTimeout(r,ms)),terrain=mapTerrainFactory('great-plains',true)();
// Numbers by chance, the same ones every time the test runs.
const chance=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
let late=()=>0;
globalThis.Image=class{async decode(){await rest(late());}};
globalThis.document??={addEventListener:nothing,removeEventListener:nothing,createElement:()=>({getContext:()=>({drawImage(){},getImageData:(x,y,w,h)=>{const d=new Uint8ClampedArray(w*h*4);for(let i=0;i<d.length;i++)d[i]=(i*7919>>5)&255;return {data:d};}})})};
globalThis.__lookAsset=name=>name;const rocks=readFileSync(new URL('../src/v03/look/files/ground-rocks.bin',import.meta.url));
globalThis.fetch=async()=>{await rest(late());return {ok:true,arrayBuffer:async()=>rocks.buffer.slice(rocks.byteOffset,rocks.byteOffset+rocks.length)};};

// The plains with the lights, the shadows and the registration of the game. slow: milliseconds a program takes that the chip has not seen before.
function world(slow){
 const engine=new NullEngine({renderWidth:900,renderHeight:415,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.useRightHandedSystem=true;Object.defineProperty(engine,'webGLVersion',{value:2});engine.getCaps().instancedArrays=true;
 for(const [make,put,kind] of [['createRawTexture3D','updateRawTexture3D',10],['createRawTexture2DArray','updateRawTexture2DArray',11]]){engine[make]=function(data,w,h,d){const t=new InternalTexture(this,kind);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine[put]=nothing;}
 engine.createRawTexture=function(data,w,h){const t=new InternalTexture(this,3);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine.updateRawTexture=nothing;
 const built=[],known=new Set(),own=engine.createEffect;
 engine.createEffect=function(...a){const effect=own.apply(this,a);if(known.has(effect))return effect;known.add(effect);const text=String(effect.defines),due=performance.now()+slow(text),ready=effect.isReady;built.push({effect,text,ground:text.includes('MOONFOREST_LOOK_GROUND')});effect.isReady=function(){return performance.now()>=due&&ready.call(this);};return effect;};
 const camera=scene.activeCamera=new ArcRotateCamera('c',1,1.2,6,new Vector3(-60,terrain.heightAt(-60,-20)+1.3,-20),scene);scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0}};
 const ambient=new HemisphericLight('moon-sky',new Vector3(0,1,.3),scene),key=new DirectionalLight('moon-key',new Vector3(-.4,-1,-.6),scene),rim=new DirectionalLight('blue-rim',new Vector3(.5,-.3,.7),scene),shadows=new ShadowGenerator(256,key);shadows.usePercentageCloserFiltering=true;
 const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice:true,village:true,gameplayV03:true}),floor=new StandardMaterial('floor',scene),mesh=MeshBuilder.CreateGround('forest-floor',{width:288,height:288,subdivisions:4},scene);
 mesh.material=floor;mesh.isPickable=false;mesh.freezeWorldMatrix();lighting.registerMeshes([mesh]);shadows.getShadowMap().renderList.push(MeshBuilder.CreateBox('caster',{},scene));lighting.setQuality('high');
 const map={mapId:'great-plains',scene,camera,ground:mesh,floorMaterial:floor,placements:plains,villageRenderRecords:[],terrain,lighting};let drawn=0;mesh.onBeforeDrawObservable.add(()=>drawn++);
 // one picture: is the ground in it?
 const picture=()=>{const before=drawn;scene.render();return drawn>before;};
 return {engine,scene,camera,map,mesh,floor,lighting,built,picture,end(){releaseGroundArt(scene);disposeLook();scene.dispose();engine.dispose();}};
}
// Pictures until `done`, one every four milliseconds (there has been a ground before the first of them): how many had none, and how many had the new one.
async function watch(w,look,done,most=20000){let holes=0,worn=0;const from=performance.now();while(!done()&&performance.now()-from<most){look.update(.016);if(!w.picture())holes++;else if(w.mesh.material.name==='look-ground')worn++;await rest(4);}assert.ok(done(),'it never came');return {holes,worn};}

test('a graphics chip that has never seen the land: there is a ground in every picture, and only the program it is drawn with is built',async()=>{
 late=()=>0;setupLook({store:store(),search:''});const w=world(text=>text.includes('MOONFOREST_LOOK_GROUND')?700:30);while(!w.picture())await rest(5);
 const look=createLook({...w,touch:true,parts:ground,focus:()=>({x:-60,y:terrain.heightAt(-60,-20),z:-20})});look.mapChanged();let up=false;const {part}=look.parts[0];part.ready.then(()=>{up=true;});
 const first=await watch(w,look,()=>up);assert.equal(first.holes,0,'before it was ready');assert.equal(w.mesh.material.name,'look-ground');
 // `ready` is what the picture of an arrival waits for: from the very next picture on the new ground is there
 let n=0;const after=await watch(w,look,()=>++n>40);assert.equal(after.holes,0,'pictures without a ground after the cover went');assert.equal(after.worn,40);
 const grounds=w.built.filter(p=>p.ground);assert.equal(grounds.length,1,'programs of the ground: '+grounds.length);assert.ok(grounds[0].text.includes('#define INSTANCES'));assert.equal(w.mesh.subMeshes[0].effect,grounds[0].effect);
 look.dispose();w.end();
});
test('files that come late, in any order: they are taken up, and no picture is without a ground',async()=>{
 for(const seed of [3,11,29,57,101]){
  const dice=chance(seed);late=()=>dice()*160;setupLook({store:store(),search:''});const w=world(()=>dice()*220);while(!w.picture())await rest(5);
  const look=createLook({...w,touch:true,parts:ground,focus:()=>({x:-60,y:terrain.heightAt(-60,-20),z:-20})});look.mapChanged();const {part}=look.parts[0];let n=0,at=null;
  // the author's own places come after the map: it is laid once more round them, with another set of late programs
  const seen=await watch(w,look,()=>{if(part.site&&w.mesh.material.name==='look-ground')n++;if(n===20&&!at){at={instances:[],removedBaseIds:[]};w.map.placementOverlay=at;}return n>60;});
  assert.equal(seen.holes,0,'seed '+seed);assert.ok(await part.art.rocks,'the great rocks came');assert.equal(part.art.ready,true);
  look.dispose();w.end();
 }
});
test('the light gets another shape while the ground is worked out, and while it lies there: still a ground in every picture',async()=>{
 late=()=>0;setupLook({store:store(),search:''});const w=world(text=>text.includes('MOONFOREST_LOOK_GROUND')?300:20);while(!w.picture())await rest(5);
 const look=createLook({...w,touch:true,parts:ground,focus:()=>({x:-60,y:terrain.heightAt(-60,-20),z:-20})});look.mapChanged();const {part}=look.parts[0];let up=false;part.ready.then(()=>{up=true;});let turned=false;
 // another picture quality: one light more (scene-lighting.js), so another program, just when the first one stands
 const seen=await watch(w,look,()=>{if(!turned&&w.built.some(p=>p.ground&&p.effect.isReady())){turned=true;w.lighting.setQuality('standard');}return up;});assert.equal(seen.holes,0);assert.ok(turned);
 for(const quality of ['high','battery','standard']){w.lighting.setQuality(quality);let n=0;const now=await watch(w,look,()=>++n>150);assert.equal(now.holes,0,'after '+quality);assert.equal(w.mesh.material.name,'look-ground','the new ground lies there again after '+quality);}
 look.dispose();w.end();
});
