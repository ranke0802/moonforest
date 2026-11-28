import test from 'node:test';
import assert from 'node:assert/strict';
import {staticShadowCacheAllowed,staticShadowCacheDefault} from '../src/static-shadow-cache.js';

// 0004 (2026-11-29): the static shadow cache is on by default for 0.3 on touch
// devices only. URL switches win; GPU requirements apply in every case.
const webgl2={isWebGPU:false,webGLVersion:2,_features:{supportDepthStencilTexture:true}};
function at(search,run){
 const saved=Object.getOwnPropertyDescriptor(globalThis,'location');
 Object.defineProperty(globalThis,'location',{value:{search},configurable:true,writable:true});
 try{return run();}finally{if(saved)Object.defineProperty(globalThis,'location',saved);else delete globalThis.location;}
}
const touch03={touch:true,v03:true};

test('0.3 on a touch device: on without a URL switch',()=>{
 assert.equal(at('',()=>staticShadowCacheAllowed(webgl2,touch03)),true);
 assert.equal(at('?rev=abc&release=moonforest-0.2',()=>staticShadowCacheAllowed(webgl2,touch03)),true);
});
test('?shadowcache=0 turns it off, ?shadowcache=1 keeps it on',()=>{
 assert.equal(at('?shadowcache=0',()=>staticShadowCacheAllowed(webgl2,touch03)),false);
 assert.equal(at('?shadowcache=1',()=>staticShadowCacheAllowed(webgl2,touch03)),true);
});
test('PC 0.3 and 0.2 keep the old default (off unless ?shadowcache=1)',()=>{
 for(const device of [{touch:false,v03:true},{touch:true,v03:false},{touch:false,v03:false},{},undefined]){
  assert.equal(at('',()=>staticShadowCacheAllowed(webgl2,device)),false,JSON.stringify(device));
  assert.equal(at('?shadowcache=1',()=>staticShadowCacheAllowed(webgl2,device)),true,JSON.stringify(device));
 }
 assert.equal(at('',()=>staticShadowCacheAllowed(webgl2)),false,'legacy call without a device');
});
test('GPU requirements apply in every case',()=>{
 const unsupported=[{...webgl2,isWebGPU:true},{...webgl2,webGLVersion:1},{...webgl2,_features:{supportDepthStencilTexture:false}},{...webgl2,_features:undefined}];
 for(const engine of unsupported)for(const search of ['','?shadowcache=1'])assert.equal(at(search,()=>staticShadowCacheAllowed(engine,touch03)),false,search);
});
test('only true flags count as the default',()=>{
 assert.equal(staticShadowCacheDefault({touch:true,v03:true}),true);
 assert.equal(staticShadowCacheDefault({touch:1,v03:true}),false);
 assert.equal(staticShadowCacheDefault(),false);
});
