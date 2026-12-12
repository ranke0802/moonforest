import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareBossShaders} from '../src/boss-shader-warmup.js';
import {createBossPreparation} from '../src/boss-preparation.js';

test('enemy fade variant warms before opaque and restores mesh visibility on cancellation',async()=>{
 for(const fail of [false,true]){
  const seen=[],yielded=[],mesh={metadata:{moonforestEnemyFade:true},visibility:1,getTotalVertices:()=>3,material:{metadata:{moonforestMonsterToon:true},allowShaderHotSwapping:true,isReady(m){seen.push(m.visibility);if(fail)throw Error('cancel fade compile');return true;}}};
  const pending=prepareBossShaders({meshes:[mesh]},{frame:async()=>{yielded.push(mesh.visibility);}});
  if(fail)await assert.rejects(pending,/cancel fade/);else await pending;
  assert.deepEqual(seen,fail?[.5]:[.5,1]);assert.equal(mesh.visibility,1);assert.equal(mesh.material.allowShaderHotSwapping,true);
  assert.ok(yielded.every(v=>v===1),'never exposes temporary warmup visibility across yielded frames');
 }
 // A hidden alpha-warm mesh (visibility=0, e.g. summoned riding horse) must never flicker to 0.5/1 during frame yields.
 const seenZero=[],yieldedZero=[],hiddenMesh={metadata:{moonforestAlphaWarm:true},visibility:0,getTotalVertices:()=>3,material:{allowShaderHotSwapping:true,isReady(m){seenZero.push(m.visibility);return true;}}};
 await prepareBossShaders({meshes:[hiddenMesh]},{frame:async()=>{yieldedZero.push(hiddenMesh.visibility);}});
 assert.deepEqual(seenZero,[.5,1]);assert.equal(hiddenMesh.visibility,0);
 assert.ok(yieldedZero.every(v=>v===0),'hidden mesh stays at visibility 0 across every yielded frame');
});
test('hidden boss body and silhouette check serially while cheap ready variants share one bounded slice',async()=>{
  const calls=[];
  const mesh=(name,outline=false)=>({name,metadata:outline?{moonforestOutline:true}:{},getTotalVertices:()=>300,material:{metadata:{moonforestMonsterToon:!outline},isReady(m){calls.push(m.name);return true;},forceCompilationAsync(){throw new Error('private unbounded poll must never be used');}}});
  const body=mesh('body'),outline=mesh('outline',true),empty={getTotalVertices:()=>0};
  await prepareBossShaders({meshes:[body,empty,outline]},{frame:async()=>{calls.push('frame');},now:()=>0});
  assert.deepEqual(calls,['frame','body','outline']);
});

test('ready shader variants still yield at the time budget and bounded task ceiling',async()=>{
 for(const timeBudget of [false,true]){
  let clock=0;const calls=[],meshes=Array.from({length:6},(_,i)=>({metadata:{moonforestOutline:true},getTotalVertices:()=>3,material:{isReady(){calls.push(i);if(timeBudget)clock+=2;return true;}}}));
  await prepareBossShaders({meshes},{preparation:createBossPreparation({frame:async()=>calls.push('frame'),now:()=>clock,budgetMs:1.5,maxBlocks:4})});
  assert.deepEqual(calls,timeBudget?meshes.flatMap((_,i)=>['frame',i]):['frame',0,1,2,3,'frame',4,5]);
 }
});
test('a failed shader prepare does not proceed to expose subsequent unready variants',async()=>{
  let next=false;const first={metadata:{moonforestOutline:true},getTotalVertices:()=>1,material:{isReady(){throw new Error('compile failed');}}},second={...first,material:{isReady(){next=true;return true;}}};
  await assert.rejects(prepareBossShaders({meshes:[first,second]},{frame:async()=>{}}),/compile failed/);assert.equal(next,false);
});

test('a never-ready shader cancels immediately, leaves no polling waiter and restores hot-swapping',async()=>{
  let calls=0,entered;const started=new Promise(r=>entered=r),material={allowShaderHotSwapping:true,isReady(){calls++;entered();return false;},forceCompilationAsync(){assert.fail('Babylon private poller is forbidden');}},mesh={metadata:{moonforestOutline:true},getTotalVertices:()=>3,material};
  const preparation=createBossPreparation({frame:async()=>{}}),pending=prepareBossShaders({meshes:[mesh]},{preparation});await started;preparation.cancel();await assert.rejects(pending,{name:'AbortError'});
  assert.equal(preparation.pendingWaits,0);assert.equal(material.allowShaderHotSwapping,true);const stopped=calls;await new Promise(r=>setTimeout(r,35));assert.equal(calls,stopped,'no late readiness retry survives cancellation');
});

test('the whole shader job has one45second deadline across variants and restores every material on timeout',async()=>{
  let now=0;const first={allowShaderHotSwapping:true,isReady(){now+=30000;return true;}},second={allowShaderHotSwapping:false,isReady(){now+=16000;return false;}},mesh=material=>({metadata:{moonforestOutline:true},getTotalVertices:()=>3,material}),preparation=createBossPreparation({frame:async()=>{},now:()=>now});
  await assert.rejects(prepareBossShaders({meshes:[mesh(first),mesh(second)]},{preparation}),{name:'TimeoutError'});assert.equal(now,46000);assert.equal(preparation.pendingWaits,0);assert.equal(first.allowShaderHotSwapping,true);assert.equal(second.allowShaderHotSwapping,false);
});

test('the exact PBR submesh is polled, compilation errors reject and borrowed shader state is restored',async()=>{
  const subMesh={effect:{getCompilationError:()=> 'bad variant',allFallbacksProcessed:()=>true}},mesh={metadata:{moonforestOutline:true},getTotalVertices:()=>3,subMeshes:[subMesh]},material={_storeEffectOnSubMeshes:true,allowShaderHotSwapping:true,isReadyForSubMesh(m,sub,instances){assert.strictEqual(m,mesh);assert.strictEqual(sub,subMesh);assert.equal(instances,false);return false;}};mesh.material=material;
  await assert.rejects(prepareBossShaders({meshes:[mesh]},{frame:async()=>{}}),/셰이더/);assert.equal(material.allowShaderHotSwapping,true);
});

test('cancelling an owned frame releases both its rAF and fallback/check timers without waiting for a displayed frame',async()=>{
  const before={request:globalThis.requestAnimationFrame,cancel:globalThis.cancelAnimationFrame,set:globalThis.setTimeout,clear:globalThis.clearTimeout},frames=new Map(),timers=new Map();let id=0,pending,preparation;
  try{
    globalThis.requestAnimationFrame=callback=>{const value=++id;frames.set(value,callback);return value;};globalThis.cancelAnimationFrame=value=>frames.delete(value);
    globalThis.setTimeout=callback=>{const value=++id;timers.set(value,callback);return value;};globalThis.clearTimeout=value=>timers.delete(value);
    preparation=createBossPreparation();pending=preparation.nextFrame();assert.equal(frames.size,1);assert.equal(timers.size,2);preparation.cancel();assert.equal(frames.size,0);assert.equal(timers.size,0);assert.equal(preparation.pendingWaits,0);
  }finally{globalThis.requestAnimationFrame=before.request;globalThis.cancelAnimationFrame=before.cancel;globalThis.setTimeout=before.set;globalThis.clearTimeout=before.clear;}
  await assert.rejects(pending,{name:'AbortError'});
});

test('behind a cover every variant is asked for before any is waited for, and progress is counted',async()=>{
 // Two programs that each need three reads before they are ready: asked one at a time the second
 // is first seen after the first is done; ahead, both are compiling before either is waited for.
 for(const ahead of [false,true]){
  const order=[],progress=[],left={a:3,b:3};
  const mesh=name=>({name,metadata:{moonforestOutline:true},visibility:1,getTotalVertices:()=>3,material:{isReady(m){order.push(m.name);return --left[m.name]<=0;}}});
  await prepareBossShaders({meshes:[mesh('a'),mesh('b')]},{ahead,onProgress:(done,total)=>progress.push(done+'/'+total),preparation:createBossPreparation({frame:async()=>{},now:()=>0})});
  assert.deepEqual(order.slice(0,2),ahead?['a','b']:['a','a']);
  assert.deepEqual(progress,['0/2','1/2','2/2']);
 }
});
test('without a cover and without a progress listener no extra read runs',async()=>{
 let reads=0;const mesh={metadata:{moonforestOutline:true},getTotalVertices:()=>3,material:{isReady(){reads++;return true;}}};
 await prepareBossShaders({meshes:[mesh]},{frame:async()=>{}});
 assert.equal(reads,1);
});
