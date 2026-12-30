import test from 'node:test';
import assert from 'node:assert/strict';
import {ResourceDownloads,resourceUrl} from '../src/resource-downloads.js';
import {VillageGeometryStreaming} from '../src/village-demand.js';

// The first map is built while its files are still coming (2026-12-30). What must hold: a model is begun only when every file of it is in
// the store, everything the plan names is built exactly once, and a broken download is heard by everybody who waits for it.
const base='https://example.test/game/assets/',file=letter=>'content/'+letter.repeat(64)+'.bin',at=letter=>resourceUrl(file(letter),base);
const moment=()=>new Promise(resolve=>setTimeout(resolve,2));
function line({letters='abcd',kept='',options={}}={}){
 const store=new Map([...kept].map(l=>[at(l),new Response('kept')])),gates=new Map(),asked=[];
 const cache={async match(url){return store.get(url);},async put(url,response){store.set(url,await response.arrayBuffer());}};
 const sizes=Object.fromEntries([...letters].map(l=>[l.repeat(64)+'.bin',4]));
 const downloads=new ResourceDownloads(sizes,base,{cacheStorage:{async open(){return cache;}},arrivals:true,concurrency:4,scanHistoryStorage:null,...options,
  fetcher:async url=>{asked.push(url);return new Promise((resolve,reject)=>gates.set(url,{come:()=>resolve(new Response(new Uint8Array(4))),fail:reject}));}});
 return {downloads,store,asked,come:l=>gates.get(at(l)).come(),fail:(l,error)=>gates.get(at(l)).fail(error)};
}
const flag=promise=>{const seen={state:'waiting'};promise.then(()=>{seen.state='here';},error=>{seen.state='failed';seen.error=error;});return seen;};

test('files are told one by one; what is in the store already is told at once',async()=>{
 const l=line({kept:'a'}),whole=l.downloads.prepare([file('a'),file('b'),file('c')]),a=flag(l.downloads.whenStored([at('a')])),b=flag(l.downloads.whenStored([at('b')])),both=flag(l.downloads.whenStored([at('b'),at('c'),at('b')]));
 await moment();await moment();assert.deepEqual([a.state,b.state,both.state],['here','waiting','waiting']);assert.equal(l.asked.length,2,'the kept one is not asked for');
 l.come('b');await moment();assert.deepEqual([b.state,both.state],['here','waiting']);assert.ok(l.store.has(at('b')),'told only when it is stored');
 l.come('c');await whole;await moment();assert.equal(both.state,'here');
 assert.equal(flag(l.downloads.whenStored([at('d')])).state,'waiting');await assert.doesNotReject(l.downloads.whenStored([at('d')]),'the plan is through: a file outside of it is nobody\'s wait');
});

test('a broken download is heard by everybody who waits, with its own error, also by those who ask later',async()=>{
 const l=line(),whole=l.downloads.prepare([file('a'),file('b')]);whole.catch(()=>{});const waits=['a','b'].map(x=>flag(l.downloads.whenStored([at(x)])));
 await moment();l.come('a');await moment();l.fail('b',new Error('no line'));await assert.rejects(whole,/no line/);await moment();
 assert.deepEqual(waits.map(w=>w.state),['here','failed']);assert.match(waits[1].error.message,/no line/);
 await assert.rejects(l.downloads.whenStored([at('b')]),/no line/);await assert.doesNotReject(l.downloads.whenStored([at('a')]));
});

test('a cancelled plan lets go of everybody; without a store nobody waits for it',async()=>{
 const l=line(),whole=l.downloads.prepare([file('a')]);whole.catch(()=>{});const wait=flag(l.downloads.whenStored([at('a')]));await moment();
 l.downloads.cancel();await assert.rejects(whole);await moment();assert.equal(wait.state,'failed');
 const none=line({options:{cacheStorage:{async open(){throw Object.assign(new Error('denied'),{name:'SecurityError'});}}}});
 const state=await none.downloads.prepare([file('a')]);assert.equal(state.unavailable??!state.storageAvailable,true);await none.downloads.whenStored([at('a')]);
});

test('without the wish nothing is written down, and nobody can be left waiting',async()=>{
 const l=line({options:{arrivals:false}});const whole=l.downloads.prepare([file('a')]);await moment();l.come('a');await whole;assert.equal(l.downloads.here,null);assert.equal(l.downloads.waiting.size,0);
});

const world=()=>({scene:{onAfterRenderObservable:{add:f=>f,remove(){}}}});
function builder(plan){
 const built=[],loaded=new Set(),gates=new Map(),files=new Map(),key=r=>r.id+':'+r.level;let busy=0,most=0;
 const stream=new VillageGeometryStreaming(world(),[],request=>{built.push(key(request));most=Math.max(most,++busy);return new Promise((resolve,reject)=>gates.set(key(request),{done:()=>{busy--;loaded.add(key(request));resolve();},fail:error=>{busy--;reject(error);}}));},r=>loaded.has(key(r)),{});
 const ready=request=>new Promise((resolve,reject)=>files.set(key(request),{come:resolve,fail:reject}));
 return {stream,built,plan,ready,come:k=>files.get(k).come(),lose:(k,error)=>files.get(k).fail(error),done:k=>gates.get(k).done(),spoil:(k,error)=>gates.get(k).fail(error),get most(){return most;}};
}
const P=['a:2','b:2','c:1','a:1','d:0'].map(k=>({id:k[0],level:Number(k[2])}));

test('a model is begun when its files are there, in the order of the plan among those that are; never two of one asset at once, never more than the limit',async()=>{
 const b=builder(P),whole=b.stream.initial(P,{concurrency:3,ready:b.ready});await moment();assert.deepEqual(b.built,[]);
 b.come('d:0');await moment();assert.deepEqual(b.built,['d:0'],'the last of the plan is there first: it is built');
 b.come('a:1');b.come('a:2');await moment();assert.deepEqual(b.built,['d:0','a:2'],'the two of one asset one after the other');
 b.come('b:2');b.come('c:1');await moment();assert.deepEqual(b.built,['d:0','a:2','b:2'],'three at a time');
 b.done('b:2');await moment();assert.deepEqual(b.built.at(-1),'c:1');b.done('a:2');await moment();assert.deepEqual(b.built.at(-1),'a:1');
 for(const k of ['a:1','c:1','d:0'])b.done(k);await whole;assert.equal(b.built.length,P.length);assert.equal(new Set(b.built).size,P.length);assert.equal(b.most,3);
});

test('files that never come end the building with the download\'s error; a model that fails ends it as before',async()=>{
 const b=builder(P),said=[];const whole=b.stream.initial(P,{concurrency:3,ready:b.ready,onError:e=>said.push(e.message)});await moment();
 b.come('b:2');await moment();b.lose('c:1',new Error('no line'));b.done('b:2');await assert.rejects(whole,/no line/);assert.deepEqual(said,['no line']);
 const c=builder(P),failing=c.stream.initial(P,{concurrency:3,ready:async()=>{}});await moment();c.spoil('a:2',new Error('broken model'));c.done('b:2');c.done('c:1');await assert.rejects(failing,/broken model/);
});

test('the map is given up while its files are still coming: nothing hangs',async()=>{
 const b=builder(P),whole=b.stream.initial(P,{concurrency:3,ready:b.ready});await moment();b.stream.dispose();await whole;assert.deepEqual(b.built,[]);
});

test('without files on their way the building goes as it always went',async()=>{
 const b=builder(P),whole=b.stream.initial(P,{concurrency:3});await moment();assert.deepEqual(b.built,['a:2','b:2','c:1']);
 for(const k of ['a:2','b:2','c:1'])b.done(k);await moment();assert.deepEqual(b.built.slice(3),['a:1','d:0']);b.done('a:1');b.done('d:0');await whole;
});
