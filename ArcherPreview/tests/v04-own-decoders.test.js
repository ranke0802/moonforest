import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {SceneLoader} from '@babylonjs/core/Loading/sceneLoader.js';
import {Tools} from '@babylonjs/core/Misc/tools.js';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {KhronosTextureContainer2} from '@babylonjs/core/Misc/khronosTextureContainer2.js';
import {_GetCompatibleTextureLoader} from '@babylonjs/core/Materials/Textures/Loaders/textureLoaderManager.js';
import '@babylonjs/loaders/glTF/2.0/index.js';
import {MeshoptDecoder} from 'meshoptimizer/decoder';
import {MeshoptEncoder} from 'meshoptimizer/encoder';
import {initializeVillageMeshopt,requireOwnMeshopt} from '../src/village-meshopt.js';
import {initializeVillageKtx2,requireOwnKtx2} from '../src/village-ktx2.js';

// No model and no picture is unpacked with a decoder from another house, however early it is read. On 2026-12-30 the start read the heroine's body before
// ours were named: Babylon asked cdn.babylonjs.com for its own, and chapter 2 did not start. Every request and every script of this page is written down here.
const HOME='https://moon.test/',ours=url=>String(url).startsWith(HOME),asked=[],scripts=[],workers=[];
let gate=Promise.resolve();
const lists={'meshopt-decoder.json':{url:'./content/meshopt.js'},'ktx2-decoder.json':{urls:{jsDecoderModule:'./content/ktx2.js',wasmUASTCToASTC:'./content/astc.wasm',wasmZSTDDecoder:'./content/zstd.wasm'}}};
globalThis.location={href:HOME+'moonforest-0.4.html'};
globalThis.fetch=async url=>{const at=String(url?.url??url?.href??url);asked.push(at);await gate;const list=lists[at.split('/').pop().split('?')[0]];if(!list)throw new Error('nobody should ask for '+at);return new Response(JSON.stringify(list));};
for(const name of ['LoadBabylonScriptAsync','LoadScriptAsync'])Tools[name]=async url=>{scripts.push(String(url));throw new Error('no line to '+url);};
// The decoder's worker, answering with the real decoder (src/meshopt-worker-supervisor.js speaks to it).
globalThis.Worker=class{
 constructor(){this.listeners=new Map();workers.push(this);}
 addEventListener(kind,f){(this.listeners.get(kind)??this.listeners.set(kind,new Set()).get(kind)).add(f);}removeEventListener(kind,f){this.listeners.get(kind)?.delete(f);}terminate(){}
 say(data){queueMicrotask(()=>{for(const f of [...this.listeners.get('message')??[]])f({data});});}
 postMessage(m){if(m.action==='init'){this.url=m.url;this.say({action:'ready'});return;}const value=new Uint8Array(m.count*m.stride);MeshoptDecoder.decodeGltfBuffer(value,m.count,m.stride,m.source,m.mode,m.filter);this.say({action:'decoded',id:m.id,value});}
};
const text=(bytes,type='application/octet-stream')=>`data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
// A model of one triangle, packed as the game's models are.
async function packedModel(){
 await MeshoptEncoder.ready;await MeshoptDecoder.ready;
 const corners=new Float32Array([0,0,0, 1,0,0, 0,2,0]),raw=new Uint8Array(corners.buffer),packed=MeshoptEncoder.encodeGltfBuffer(raw,3,12,'ATTRIBUTES');
 return {corners,file:JSON.stringify({asset:{version:'2.0'},extensionsUsed:['EXT_meshopt_compression'],extensionsRequired:['EXT_meshopt_compression'],buffers:[{uri:text(packed),byteLength:packed.length},{byteLength:36,extensions:{EXT_meshopt_compression:{fallback:true}}}],
  bufferViews:[{buffer:1,byteOffset:0,byteLength:36,byteStride:12,extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:0,byteLength:packed.length,byteStride:12,count:3,mode:'ATTRIBUTES'}}}],
  accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,2,0]}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],nodes:[{mesh:0}],scenes:[{nodes:[0]}],scene:0})};
}
const read=(scene,model)=>SceneLoader.LoadAssetContainerAsync('','data:'+model.file,scene,null,'.gltf');
const moment=()=>new Promise(resolve=>setTimeout(resolve,5));

test('without the guard a model that is read first brings a decoder from another house (this is what happened)',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),model=await packedModel();
 try{assert.ok(!ours(MeshoptCompression.Configuration.decoder.url));await assert.rejects(read(scene,model));assert.equal(scripts.length,1);assert.match(scripts[0],/babylonjs\.com/);}
 finally{MeshoptCompression._Default=null;scripts.length=0;scene.dispose();engine.dispose();}
});

test('with it the model waits until our decoder is named, and is unpacked by it; nothing goes to another house',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),model=await packedModel();
 try{
  requireOwnMeshopt();requireOwnMeshopt();
  let open;gate=new Promise(resolve=>{open=resolve;});let here=null;const reading=read(scene,model).then(container=>{here=container;});
  for(let i=0;i<20;i++)await moment();
  assert.equal(here,null,'it waits for the list that names our decoder');assert.deepEqual(asked.map(url=>url.split('?')[0]),[HOME+'assets/meshopt-decoder.json']);assert.equal(workers.length,0);
  open();await reading;const mesh=here.meshes.find(m=>m.getTotalVertices()===3);assert.ok(mesh);
  const got=[...mesh.getVerticesData('position')].map(v=>Math.abs(v)),want=[...model.corners];assert.deepEqual(got.sort(),want.sort());
  assert.ok(ours(MeshoptCompression.Configuration.decoder.url));assert.equal(workers.length,1);assert.ok(ours(workers[0].url));assert.deepEqual(scripts,[]);assert.ok(asked.every(ours),asked.join());
  // Named: the engine's own way, nothing in between.
  await initializeVillageMeshopt();assert.equal(MeshoptCompression.Default,MeshoptCompression._Default);here.dispose();
 }finally{gate=Promise.resolve();scene.dispose();engine.dispose();}
});

test('a picture that is asked for first waits for our addresses as well: all of them are ours before the first is unpacked',async()=>{
 assert.ok(!ours(KhronosTextureContainer2.URLConfig.jsDecoderModule));requireOwnKtx2();
 let open;gate=new Promise(resolve=>{open=resolve;});let loader=null;const wait=_GetCompatibleTextureLoader('.ktx2').then(value=>{loader=value;});
 for(let i=0;i<10;i++)await moment();assert.equal(loader,null);
 // The naming is under way already: whoever comes now waits for it, too, and does not begin another.
 const second=_GetCompatibleTextureLoader('.ktx2');open();await wait;assert.ok(loader);assert.ok(await second);
 const named=Object.values(KhronosTextureContainer2.URLConfig).filter(Boolean);assert.ok(named.length>=3);assert.ok(named.every(ours),named.join());
 await initializeVillageKtx2();assert.equal(asked.filter(url=>/ktx2-decoder/.test(url)).length,1);assert.deepEqual(scripts,[]);assert.ok(asked.every(ours),asked.join());
});

test('main.js: the guards stand before anything can be read, and what the first load reads ahead waits for both decoders as well as for its files',async()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),guards=main.indexOf('requireOwnMeshopt();requireOwnKtx2();');
 assert.ok(guards>0);assert.ok(guards>main.indexOf('engine = new Engine(canvas'));assert.ok(guards<main.indexOf('beginPlayerFiles(playerManifestUrl'));assert.ok(guards<main.indexOf('world = createWorld(engine'));
 // The two lines of loadCharacter that read ahead, with everything they wait for in our hands.
 const named=/const decodersNamed=files\?[^\n]*\n/.exec(main)[0],body=/if\(files&&!config\.legacyCacheMap\)\{bodyAhead=[^\n]*\n/.exec(main)[0],guests=/void \(files\?Promise\.all\(\[files\.ready\('guests'\),[^\n]*\n/.exec(main)[0];
 for(const last of ['player','decoders','guests','meshopt','ktx2']){
  const gates={},gate=name=>new Promise(resolve=>{gates[name]=resolve;}),done=[],files={ready:name=>gate(name)};
  new Function('files','config','initializeVillageMeshopt','initializeVillageKtx2','readBody','boss','bootCavePhase',`let bodyAhead=null;${named}${body}${guests}`)(files,{},()=>gate('meshopt'),()=>gate('ktx2'),()=>{done.push('body');return {};},{elenaModels:{load:async()=>{done.push('guests');}}},1);
  const all=['player','decoders','guests','meshopt','ktx2'];for(const name of all)if(name!==last){await moment();gates[name]?.();}
  await moment();const early=[...done];assert.ok(!early.includes('body')||last==='guests',last+' '+early);assert.ok(!early.includes('guests')||last==='player',last+' '+early);
  for(const name of all){gates[name]?.();await moment();}assert.deepEqual([...done].sort(),['body','guests']);
 }
 // Nothing else in the first load reads a model before the map (which names them itself) does.
 const load=main.slice(main.indexOf('async function loadCharacter()'),main.indexOf('await loadVillage(world,'));assert.equal(load.match(/LoadAssetContainerAsync|loadMapContainer|ImportMeshAsync/g).length,1,'only readBody');assert.equal(load.match(/readBody\)/g).length,1);
});
