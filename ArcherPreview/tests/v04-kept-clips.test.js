// The clips of a body put right once and kept (src/v03/kept-clips.js, 2026-12-30): what is laid in is what was worked out, to the last bit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import {readBinaryMapContainer,readMapContainer} from '../src/map-container.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {asItCame,careForClips,keptOf,noteCared} from '../src/v03/joint-care.js';
import {noteStood,standWell} from '../src/v03/posture.js';
import {closeStance,noteClosed} from '../src/v03/elena-stance.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {CLIP_CACHE,careOnce,clipKey,createKeptClips,layClips,noteClips,writeClips} from '../src/v03/kept-clips.js';

async function body(key,turn=.7){
 await MeshoptDecoder.ready;const spec=DIRECT_CAST[key],engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const saved=MeshoptCompression._Default;
 MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
 let asset;try{asset=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(spec.url)),'',{skipMaterials:true,fileName:'cast.glb'});}finally{MeshoptCompression._Default=saved;}
 const root=new TransformNode(key,scene);root.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),turn);for(const group of asset.animationGroups)group.stop();for(const node of asset.rootNodes)node.parent=root;
 return {engine,scene,spec,asset,root};
}
const right=({asset,root,scene,spec})=>{standWell(asset,{id:spec.id,root,tall:spec.height});careForClips(asset,{id:spec.id,scene});if(/elena/.test(spec.id))closeStance(asset);};
const clips=asset=>asset.animationGroups.map(group=>({name:group.name,from:group.from,to:group.to,channels:group.targetedAnimations.map(({target,animation})=>{const keys=animation.getKeys();
 return {target:target.name,name:animation.name.split('|')[0],property:animation.targetProperty,fps:animation.framePerSecond,type:animation.dataType,loop:animation.loopMode,store:keys[0]?.v?.constructor.name??null,keys:keys.flatMap(k=>[k.frame,k.value.x,k.value.y,k.value.z,k.value.w])};})}));

for(const key of ['guard','driver','chief-son','elder','apprentice-elena'])test(`${key}: laid in, his clips are the ones that were worked out; nobody works them out again`,async()=>{
 const a=await body(key),b=await body(key);try{
  const before=noteClips(a.asset),came=clips(b.asset);right(a);const record=writeClips(a.asset,before);assert.ok(record?.byteLength>1000);
  assert.equal(layClips(b.asset,record),true);assert.deepEqual(clips(b.asset),clips(a.asset));assert.notDeepEqual(clips(b.asset),came,'they really were changed');
  assert.equal(b.scene.animationGroups.length,a.scene.animationGroups.length);
  noteStood(b.asset,{id:b.spec.id});noteCared(b.asset);noteClosed(b.asset);const laid=clips(b.asset);right(b);assert.deepEqual(clips(b.asset),laid,'once is enough');
  // A record of somebody else, a torn one and one of another shape are not used, and leave everything as it was.
  const c=await body(key==='guard'?'elder':'guard'),own=clips(c.asset);
  for(const bad of [record,record.slice(0,record.byteLength>>1),new ArrayBuffer(4),new Uint8Array(record).fill(7,8,60).buffer])assert.equal(layClips(c.asset,bad),false);assert.deepEqual(clips(c.asset),own);c.engine.dispose();
 }finally{a.engine.dispose();b.engine.dispose();}
});

test('the store: one entry a body and file, a new release sweeps the old one out, a broken store is nothing',async()=>{
 const rows=new Map(),storage={async open(name){assert.equal(name,CLIP_CACHE);return {match:async url=>rows.has(url)?new Response(rows.get(url)):undefined,put:async(url,response)=>{rows.set(url,await response.arrayBuffer());},keys:async()=>[...rows.keys()].map(url=>({url})),delete:async request=>rows.delete(request.url)};}};
 const make=(tag,extra={})=>createKeptClips({storage,tag:()=>tag,base:'https://game.example/x/moonforest-0.4.html?a=1',on:true,...extra}),one=make('main-1');assert.equal(one.on,true);
 assert.equal(clipKey('moonforest-village-guard','https://x.example/assets/village-guard-Ab12.glb?v=3'),'moonforest-village-guard/village-guard-Ab12.glb');
 assert.equal(await one.read('guard/a.glb'),null);await one.write('guard/a.glb',new Float64Array([1,2]).buffer);await one.write('elder/b.glb',new Float64Array([3]).buffer);assert.deepEqual([...new Float64Array(await one.read('guard/a.glb'))],[1,2]);
 const two=make('main-2');assert.equal(await two.read('guard/a.glb'),null,'another release');await two.write('guard/a.glb',new Float64Array([5]).buffer);assert.equal(rows.size,1);assert.match([...rows.keys()][0],/main-2/);
 for(const off of [make('main-1',{on:false}),make(null),make('main-1',{storage:null})]){assert.equal(off.on,false);assert.equal(await off.read('guard/a.glb'),null);assert.equal(await off.write('x',new ArrayBuffer(8)),false);}
 const broken=make('main-1',{storage:{open:async()=>{throw new Error('denied');}}});assert.equal(await broken.read('a'),null);assert.equal(await broken.write('a',new ArrayBuffer(8)),false);assert.match(broken.stats.failed,/denied/);
});

const assets=new URL('../public/assets/',import.meta.url),here=existsSync(new URL('warrior-v3-mobile2k.json',assets));
test('the heroine: her clips and her jumps, and what the shield is judged by',{skip:!here&&'no assets in this copy'},async()=>{
 const {installWarriorJumpClips,loadWarriorJumpClipData}=await import('../src/v03/warrior-jump-clips.js'),model=JSON.parse(readFileSync(new URL('warrior-v3-mobile2k.json',assets),'utf8')).model.split('/').pop();
 const load=async()=>{const engine=new NullEngine(),scene=new Scene(engine),{gltf,files}=await readRuntimeGltf(new URL('content/'+model,assets));for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+Buffer.from(files.get(b.uri).data).toString('base64');return {engine,scene,asset:await readMapContainer(scene,gltf,'',{skipMaterials:true,fileName:model})};};
 const kept=new Map(),store={on:true,write:async(key,buffer)=>{kept.set(key,buffer);return true;}},data=await loadWarriorJumpClipData();
 // Half a million keys three times over: each run is let go before the next, its numbers stay as a print of every bit.
 const print=asset=>{const hash=createHash('sha256');for(const group of asset.animationGroups){hash.update(JSON.stringify([group.name,group.from,group.to,group.targetedAnimations.length]));for(const {target,animation} of group.targetedAnimations){const keys=animation.getKeys(),numbers=new Float64Array(keys.length*5);keys.forEach((k,i)=>numbers.set([k.frame,k.value.x,k.value.y,k.value.z,k.value.w??0],i*5));hash.update(target.name+animation.targetProperty+(keys[0]?.v?.constructor.name??''));hash.update(new Uint8Array(numbers.buffer));
  const came=asItCame(animation),old=keptOf(animation);hash.update(JSON.stringify([came?[came.x,came.y,came.z,came.w]:null,old?old.length:null]));for(const k of old??[])hash.update(new Uint8Array(new Float64Array([k.frame,k.value.x,k.value.y,k.value.z,k.value.w]).buffer));}}return hash.digest('hex');};
 let judged=0;const run=async how=>{const h=await load(),laid=[how(h.asset,{id:'warrior-v3',scene:h.scene,keep:/^Left/},'body')];installWarriorJumpClips(h.asset,data);laid.push(how(h.asset,{id:'warrior-v3',keep:/^Left/},'jump'));
  judged=h.asset.animationGroups.reduce((n,g)=>n+g.targetedAnimations.filter(({animation})=>keptOf(animation)).length,0);const all=print(h.asset);h.engine.dispose();return {laid,all};};
 const today=await run((asset,care)=>{careForClips(asset,care);return null;});assert.ok(judged>0);
 const first=await run((asset,care,key)=>careOnce(asset,care,{key,store})),again=await run((asset,care,key)=>careOnce(asset,care,{key,store,written:kept.get(key)}));
 assert.deepEqual(first.laid,[false,false]);assert.deepEqual(again.laid,[true,true]);assert.equal(first.all,today.all);assert.equal(again.all,today.all);
});
