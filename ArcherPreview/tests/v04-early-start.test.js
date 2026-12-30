import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {beginStartupResources,warmStartupLists} from '../src/startup-resources.js';
import {travelWaiting} from '../src/map-travel.js';
import {mapLoadAbortError} from '../src/map-load-lifetime.js';

// The first load's plan and download begin while the script is still on its way (2026-12-30). What must hold: the load gets the same
// answer, the same progress and the same errors as before, and a plan that no longer fits is thrown away without leaving anything behind.
const url=name=>new URL(`https://example.test/game/assets/${name}.json`);
function preparation(){
  const calls=[];
  const prepare=(world,playerUrl,onProgress,onStream,options)=>{
    let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
    world.cancelResourceDownloads=()=>{call.cancelled=true;reject(mapLoadAbortError());};
    const call={world,playerUrl,onProgress,onStream,options,resolve,reject};calls.push(call);return promise;
  };
  return {calls,prepare};
}
const records=n=>Array.from({length:n},()=>({root:{disposed:0,dispose(){this.disposed++;}}}));

test('the load takes over what was begun: one preparation, progress replayed, the same player list',async()=>{
  const {calls,prepare}=preparation(),world={scene:{},mapId:'great-plains'},seen=[],streams=[],plans=[],ends=[];
  const early=beginStartupResources(world,url('player'),{key:()=>'camera',onEnd:error=>ends.push(error)},prepare);
  assert.equal(calls.length,1);
  calls[0].onProgress({loaded:3,total:9});calls[0].options.onModelPlan('bytes per model');
  const player=early.take(url('player'),state=>seen.push(state),state=>streams.push(state),{onModelPlan:plan=>plans.push(plan)});
  assert.equal(calls.length,1,'nothing is asked for twice');
  assert.deepEqual(seen,[{loaded:3,total:9}],'told at once what has come so far');assert.deepEqual(plans,['bytes per model']);
  calls[0].onProgress({loaded:9,total:9});calls[0].onStream({ratio:1});calls[0].resolve('player list');
  assert.equal(await player,'player list');
  assert.deepEqual(seen.at(-1),{loaded:9,total:9});assert.deepEqual(streams,[{ratio:1}]);assert.deepEqual(ends,[null]);
});

test('a plan told only after the hand-over reaches the load too',async()=>{
  const {calls,prepare}=preparation(),plans=[];
  const early=beginStartupResources({scene:{}},url('player'),{},prepare);
  const player=early.take(url('player'),()=>{},()=>{},{onModelPlan:plan=>plans.push(plan)});
  calls[0].options.onModelPlan('later');calls[0].resolve(1);await player;assert.deepEqual(plans,['later']);
});

for(const [what,change] of Object.entries({
  'the camera':state=>{state.key='turned';},
  'the map':state=>{state.world.mapId='village';},
  'the placements':state=>{state.world.placements=[];},
  'the player':state=>{state.url=url('other-player');},
}))test(`${what} has changed since: the old plan is cancelled, its nodes are gone, the load prepares itself`,async()=>{
  const {calls,prepare}=preparation(),state={key:'camera',url:url('player'),world:{scene:{},mapId:'great-plains'}};
  const early=beginStartupResources(state.world,url('player'),{key:()=>state.key},prepare);
  const nodes=records(3);state.world.villagePrepared={records:nodes};change(state);
  const player=early.take(state.url,()=>{},()=>{},undefined);
  assert.equal(calls[0].cancelled,true);assert.equal(calls.length,2);assert.equal(calls[1].playerUrl,state.url);
  assert.equal(state.world.villagePrepared,null,'the load must not find the old plan');
  assert.deepEqual(nodes.map(r=>r.root.disposed),[1,1,1]);
  calls[1].resolve('own');assert.equal(await player,'own');
});

test('a finished plan that no longer fits is thrown away too, without cancelling anything',async()=>{
  const {calls,prepare}=preparation(),world={scene:{},mapId:'great-plains'};let key='a';
  const early=beginStartupResources(world,url('player'),{key:()=>key},prepare),nodes=records(2);
  world.villagePrepared={records:nodes};calls[0].resolve('early');await new Promise(setImmediate);
  key='b';const player=early.take(url('player'));assert.equal(calls[0].cancelled,undefined);
  assert.equal(world.villagePrepared,null);assert.deepEqual(nodes.map(r=>r.root.disposed),[1,1]);
  calls[1].resolve('own');assert.equal(await player,'own');
});

test('what went wrong before the load began is done again; what goes wrong afterwards is the load\'s own error',async()=>{
  const first=preparation(),world={scene:{}};
  const early=beginStartupResources(world,url('player'),{},first.prepare);
  first.calls[0].reject(new Error('no line'));await new Promise(setImmediate);
  const player=early.take(url('player'));assert.equal(first.calls.length,2);first.calls[1].resolve('second try');assert.equal(await player,'second try');

  const second=preparation(),other=beginStartupResources(world,url('player'),{},second.prepare),taken=other.take(url('player'));
  second.calls[0].reject(new Error('timed out'));await assert.rejects(taken,/timed out/);assert.equal(second.calls.length,1,'no silent second wait');
});

test('a load that is cancelled after taking over ends as cancelled, not with a second preparation',async()=>{
  const {calls,prepare}=preparation(),world={scene:{}};
  const player=beginStartupResources(world,url('player'),{},prepare).take(url('player'));
  world.cancelResourceDownloads();await assert.rejects(player,{name:'AbortError'});assert.equal(calls.length,1);
});

test('the start throws nothing away twice, and dropping it before a load leaves nothing behind',()=>{
  const {calls,prepare}=preparation(),world={scene:{}},nodes=records(1);
  const early=beginStartupResources(world,url('player'),{},prepare);world.villagePrepared={records:nodes};
  early.drop();early.drop();assert.equal(calls[0].cancelled,true);assert.equal(nodes[0].root.disposed,1);assert.equal(world.villagePrepared,null);
});

test('the lists are asked for once the index has come, all at once, and a failing one stops nothing',async()=>{
  const asked=[];let release;const index=new Promise(resolve=>{release=resolve;});
  const done=warmStartupLists(url('warrior-x'),{village:'great-plains',ground:'plains-ground',read:name=>{asked.push(name);if(name==='sky')throw new Error('gone');return name==='resource-index'?index:Promise.resolve(name);}});
  await new Promise(setImmediate);assert.deepEqual(asked,['resource-index']);
  release({revision:'r1'});assert.deepEqual(await done,['warrior-x','great-plains','plains-ground',null,'environment','ktx2-decoder','meshopt-decoder']);
  assert.equal(await warmStartupLists(url('warrior-x'),{read:()=>Promise.reject(new Error('no line'))}),null);
});

test('somebody on the road is recognised without reading his travel away',()=>{
  const kept=new Map(),storage={getItem:key=>kept.get(key)??null,setItem:(key,value)=>kept.set(key,value),removeItem:key=>kept.delete(key)};
  assert.equal(travelWaiting(storage),false);assert.equal(travelWaiting(null),false);
  storage.setItem('moonforest-map-travel-v1','{}');assert.equal(travelWaiting(storage),true);assert.equal(kept.size,1);
  assert.equal(travelWaiting({getItem(){throw new Error('blocked');}}),true,'when it cannot be known, the ordinary way');
});

test('building while the files come: the plan is handed over as soon as it is known, before the download ends',async()=>{
  const {calls,prepare}=preparation(),world={scene:{},mapId:'great-plains'},told=[];
  const early=beginStartupResources(world,url('player'),{overlap:true},prepare),plan={player:'list',ready:()=>Promise.resolve()};
  calls[0].options.onPlan(plan);
  const whole=early.take(url('player'),()=>{},()=>{},{onPlan:value=>told.push(value)});assert.deepEqual(told,[plan]);assert.equal(calls.length,1);
  calls[0].resolve('list');assert.equal(await whole,'list');
  // The two sides have to mean the same: a load that waits for everything does not take a plan that is built while it comes, nor the other way round.
  for(const [overlap,options] of [[true,undefined],[false,{onPlan(){}}]]){
    const other=preparation(),begun=beginStartupResources(world,url('player'),{overlap},other.prepare),player=begun.take(url('player'),()=>{},()=>{},options);
    assert.equal(other.calls.length,2);assert.equal(other.calls[0].cancelled,true);other.calls[1].resolve('own');assert.equal(await player,'own');
  }
});

// setTarget reads the angles from where the camera stood. Placed a second time it looked elsewhere, and the plan begun early was thrown away (found in the running game, 2026-12-30).
test('the load places the camera from where it stood before the early start: the same view, so the plan that was begun is taken (?fast-firstview=0 needs it, v04-first-files has the other way)',()=>{
  const text=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),hold=/function holdCamera\(\)\{.*\}/.exec(text)[0];
  assert.match(text,/cameraBefore=holdCamera\(\);placeFirstCamera\(\);\r?\n\s*earlyStart=/);assert.match(text,/cameraBefore\?\.\(\);cameraBefore=null;placeFirstCamera\(arrival\);\r?\n\s*loadDiagnostics\.phase\('download'\)/);
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const camera=new ArcRotateCamera('c',1.194,1.18,4.8,new Vector3(0,1.02,0),scene),world={camera},holdCamera=new Function('world','return '+hold)(world);
    const place=()=>{camera.alpha=Math.PI*.38;camera.beta=.88;camera.radius=13;camera.setTarget(new Vector3(-87,1.47,-32));return [...camera.getViewMatrix().m];};
    camera.getViewMatrix();const back=holdCamera(),first=place(),second=place();assert.notDeepEqual(second,first,'this is what went wrong');
    back();assert.equal(camera.radius,4.8);assert.equal(camera.target.y,1.02);
    // (and once more from there, with a drawn frame in between)
    scene.render();back();assert.deepEqual(place(),first);
  }finally{scene.dispose();engine.dispose();}
});
