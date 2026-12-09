import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {InternalTexture,InternalTextureSource} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import {Observable} from '@babylonjs/core/Misc/observable.js';
import {extractContentAddressedUrl,releaseRetainedUrlTextureBuffer,retainedSourceBytes} from '../src/texture-memory.js';
import {computeRemainingCaveField} from '../src/v03/cave-debris-core.js';
import {REGISTERED_GLTF_EXTENSIONS} from '../src/gltf-loader-minimal.js';

const HASH='a'.repeat(64);
const CONTENT_URL=`https://example.invalid/assets/content/${HASH}.ktx2`;

test('cave-debris-worker no longer imports editor-cave-collision-data directly and core computes identical fields',async()=>{
 const workerSrc=await readFile(new URL('../src/v03/cave-debris-worker.js',import.meta.url),'utf8');
 assert.equal(workerSrc.includes('editor-cave-collision-data'),false,'worker must receive collision data via postMessage');
 assert.equal(workerSrc.includes('cave-debris-field'),false,'worker must import pure cave-debris-core instead of cave-debris-field');
 const tinyData={
  size:4,origin:-2,cell:1,
  owners:{a:[1,1]},
  sightOwners:{a:[1,1]},
  cameraOwners:{a:[1,1,1,0,0,0,0,0,0,0]},
 };
 const res=computeRemainingCaveField({removed:[],masks:[]},tinyData);
 assert.equal(res.field.length,16);
 assert.equal(res.sight[1],1);
 assert.equal(res.camera[8],1);
 const cleared=computeRemainingCaveField({removed:['a'],masks:[]},tinyData);
 assert.equal(cleared.sight[1],0);
 assert.equal(cleared.camera[8],0);
});

test('gltf-loader-minimal registers all required project extensions and main.js avoids the full glTF barrel',async()=>{
 for(const ext of ['KHR_texture_basisu','EXT_meshopt_compression','KHR_materials_specular','KHR_materials_unlit','EXT_texture_webp','KHR_materials_volume','KHR_materials_clearcoat']){
  assert.ok(REGISTERED_GLTF_EXTENSIONS.includes(ext),'missing required glTF extension: '+ext);
 }
 const mainSrc=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
 assert.equal(/import\s+['"]@babylonjs\/loaders\/glTF['"]/.test(mainSrc),false,'main.js should import gltf-loader-minimal instead of the full barrel');
 assert.ok(mainSrc.includes("import './gltf-loader-minimal.js'"));
 for(const lazyMod of ['./chapter-quest.js','./ui-test.js','./hud-raster-v1.js','./village-review.js','./village-training.js','./environment.js','./native-warrior.js','./cave-story-inspection.js','./storyboard-opening.js','./storyboard-events.js']){
  assert.equal(new RegExp(`^import\\b[^\\n]*['"]${lazyMod.replace('.','\\.')}['"]`,'m').test(mainSrc),false,`static import of ${lazyMod} should stay lazy`);
 }
});

test('extractContentAddressedUrl strips Babylon synthetic data: prefix and ignores inline base64 or non-hashed URLs',()=>{
 assert.deepEqual(extractContentAddressedUrl({url:CONTENT_URL}),{url:CONTENT_URL,extension:'.ktx2'});
 assert.deepEqual(extractContentAddressedUrl({url:'data:'+CONTENT_URL}),{url:CONTENT_URL,extension:'.ktx2'});
 assert.deepEqual(extractContentAddressedUrl({url:`assets/content/${HASH}.webp?v=1`}),{url:`assets/content/${HASH}.webp?v=1`,extension:'.webp'});
 assert.equal(extractContentAddressedUrl({url:'data:image/png;base64,iVBORw0KGgo='}),null);
 assert.equal(extractContentAddressedUrl({url:'https://example.invalid/assets/plain.png'}),null);
 assert.equal(extractContentAddressedUrl({url:''}),null);
});

test('releaseRetainedUrlTextureBuffer frees >=64KB external _buffer and recovers across repeated WebGL context losses',async()=>{
 const calls=[];
 const loadedCache=[];
 const engine={
  _createHardwareTexture:()=>({id:'hw-'+calls.length,setUsage(){}}),
  getLoadedTexturesCache:()=>loadedCache,
  createTexture(url,noMipmap,invertY,_scene,samplingMode,onLoad,_onError,buffer,_fallback,format,forcedExtension,_mime,_opts,_flags,useSRGBBuffer){
   calls.push({url,noMipmap,invertY,samplingMode,buffer,format,forcedExtension,useSRGBBuffer});
   const proxy=new InternalTexture(engine,InternalTextureSource.Url);
   proxy._hardwareTexture={id:'rebuilt-'+calls.length,setUsage(){}};
   proxy._buffer=new Uint8Array(128*1024);
   proxy.isReady=false;
   loadedCache.push(proxy);
   queueMicrotask(()=>{proxy.isReady=true;onLoad?.(proxy);});
   return proxy;
  },
 };
 const tex=new InternalTexture(engine,InternalTextureSource.Url);
 tex.url='data:'+CONTENT_URL;
 tex.generateMipMaps=true;
 tex.invertY=false;
 tex.samplingMode=3;
 tex.format=5;
 tex._useSRGBBuffer=true;
 tex._buffer=new Uint8Array(256*1024);
 tex.isReady=true;
 loadedCache.push(tex);

 assert.equal(retainedSourceBytes([tex]).bytes,256*1024);
 assert.equal(releaseRetainedUrlTextureBuffer(tex),true);
 assert.equal(tex._buffer,null);
 assert.equal(retainedSourceBytes([tex]).bytes,0);
 assert.equal(typeof tex.onRebuildCallback,'function');

 // 1st WebGL context loss rebuild
 tex._rebuild();
 assert.equal(tex.isReady,false,'waiting for async rebuild');
 await new Promise(resolve=>setTimeout(resolve,15));
 assert.equal(calls.length,1);
 assert.deepEqual(calls[0],{
  url:CONTENT_URL,
  noMipmap:false,
  invertY:false,
  samplingMode:3,
  buffer:null,
  format:5,
  forcedExtension:'.ktx2',
  useSRGBBuffer:true,
 });
 assert.equal(tex.isReady,true);
 assert.equal(tex._hardwareTexture.id,'rebuilt-1');
 assert.equal(tex._buffer,null,'rebuilt texture does not re-pin JS heap buffer');
 assert.equal(retainedSourceBytes(loadedCache).bytes,0);

 // 2nd consecutive WebGL context loss rebuild still works
 tex._rebuild();
 await new Promise(resolve=>setTimeout(resolve,15));
 assert.equal(calls.length,2);
 assert.equal(tex.isReady,true);
 assert.equal(tex._hardwareTexture.id,'rebuilt-2');
 assert.equal(tex._buffer,null);
});

test('releaseRetainedUrlTextureBuffer defers until upload completes, skips small/embedded buffers, and contains rebuild errors',async()=>{
 const loadedCache=[];
 let failMode='error';
 const engine={
  _createHardwareTexture:()=>({id:'hw-init',setUsage(){}}),
  getLoadedTexturesCache:()=>loadedCache,
  createTexture(_url,_noMip,_inv,_s,_sm,_onLoad,onError){
   if(failMode==='throw')throw new Error('sync boom');
   const proxy=new InternalTexture(engine,InternalTextureSource.Url);
   loadedCache.push(proxy);
   queueMicrotask(()=>onError?.('network down',new Error('network down')));
   return proxy;
  },
 };

 // Small (<64KB) and base64 textures keep their _buffer untouched
 const small={url:CONTENT_URL,isReady:true,_buffer:new Uint8Array(1024)};
 assert.equal(releaseRetainedUrlTextureBuffer(small),false);
 assert.ok(small._buffer instanceof Uint8Array);
 const inline={url:'data:image/png;base64,AAAA',isReady:true,_buffer:new Uint8Array(128*1024)};
 assert.equal(releaseRetainedUrlTextureBuffer(inline),false);
 assert.ok(inline._buffer instanceof Uint8Array);

 // Pending upload defers buffer release until onLoadedObservable fires
 const pending=new InternalTexture(engine,InternalTextureSource.Url);
 pending.url=CONTENT_URL;
 pending._buffer=new Uint8Array(128*1024);
 pending.isReady=false;
 pending.onLoadedObservable=new Observable();
 assert.equal(releaseRetainedUrlTextureBuffer(pending),true);
 assert.ok(pending._buffer instanceof Uint8Array,'buffer stays alive until GPU upload completes');
 pending.isReady=true;
 pending.onLoadedObservable.notifyObservers(pending);
 assert.equal(pending._buffer,null,'buffer freed once onLoadedObservable fires');

 // Async error during rebuild stays contained without unhandled rejection
 pending._rebuild();
 await new Promise(resolve=>setTimeout(resolve,15));
 assert.equal(pending.isReady,false);

 // Sync throw during rebuild also stays contained via NOOP_REBUILD_PROXY
 failMode='throw';
 pending._rebuild();
 await new Promise(resolve=>setTimeout(resolve,15));
 assert.equal(pending.isReady,false);
});
