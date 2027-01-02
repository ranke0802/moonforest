// The programs a place needs, written down by the device itself (src/program-lists.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createProgramLists,packPrograms,readPrograms,programHash,PROGRAM_CACHE,STALE,AGE_LIMIT} from '../src/program-lists.js';

// Texts as an engine makes them: long, and mostly the same lines in the same order.
const common=Array.from({length:700},(_,i)=>i%9?`  value${i%37}+=noise(v.xy*${i}.);`:'}'),text=(kind,n)=>['#version 300 es',`#define KIND ${n}`,...common.slice(0,200+n*7),`/* ${kind} 한글 ${n} */`,...common.slice(260+n*3),''].join('\n');
const pair=n=>[text('v',n%3),text('f',n)];
const pack=rows=>{const it=packPrograms(rows);let step;do step=it.next();while(!step.done);return step.value;};
const caches=()=>{const stores=new Map();return {stores,open:async name=>{if(!stores.has(name))stores.set(name,new Map());const m=stores.get(name);return {match:async k=>m.has(k)?new Response(m.get(k)):undefined,put:async(k,r)=>{m.set(k,await r.arrayBuffer());}};}};};
const queueStub=()=>{const q={stats:{mode:'fence'},offered:[],dropped:0,onAsk:null,onGone:null,offer(t){q.offered.push(...t);return t.length;},drop(keep){q.dropped++;q.keeps=keep??null;return 0;}};return q;};
const made=(storage,extra={})=>{const queue=queueStub();return {queue,lists:createProgramLists({queue,storage,pause:async()=>{},base:'https://game.example/x/moonforest-0.4.html',...extra})};};

test('every text comes back letter for letter, and the list is small',async()=>{
 const rows=Array.from({length:40},(_,n)=>[...pair(n),programHash(...pair(n)),n%4]),data=pack(rows),book=readPrograms(JSON.parse(JSON.stringify(data)));
 assert.equal(book.length,40);for(let i=0;i<40;i++){assert.deepEqual(book.pair(i),pair(i));assert.equal(book.key(i),rows[i][2]);assert.equal(book.age(i),i%4);}
 const raw=rows.reduce((n,r)=>n+r[0].length+r[1].length,0),bytes=(await new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).byteLength;
 assert.ok(bytes<raw/100,`${raw} characters in ${bytes} bytes`);
 for(const bad of [null,{},{...data,format:9},{...data,keys:data.keys.slice(1)},{...data,runs:null}])assert.equal(readPrograms(bad),null);
});

test('the first time is written down, the second time is built ahead in the same order',async()=>{
 const storage=caches(),a=made(storage);assert.equal(await a.lists.begin('start'),0);
 for(let n=0;n<12;n++)a.queue.onAsk(...pair(n));assert.equal(await a.lists.settle(),12);assert.deepEqual([...storage.stores.keys()],[PROGRAM_CACHE]);
 const b=made(storage);assert.equal(await b.lists.begin('start'),12);assert.equal(b.lists.stats.from,'device');assert.deepEqual(b.queue.offered,Array.from({length:12},(_,n)=>pair(n)));
 for(let n=0;n<12;n++)b.queue.onAsk(...pair(n));assert.equal(b.lists.stats.hits,12);
 const before=[...storage.stores.get(PROGRAM_CACHE).values()][0];await b.lists.settle();assert.equal([...storage.stores.get(PROGRAM_CACHE).values()][0],before,'nothing new, nothing written');
});

test('what is already there is not built ahead again; what was let go is',async()=>{
 const storage=caches(),a=made(storage);await a.lists.begin('plains');for(let n=0;n<4;n++)a.queue.onAsk(...pair(n));await a.lists.settle();
 const b=made(storage);await b.lists.begin('start');const name=b.queue.onAsk(...pair(1));b.queue.onAsk(...pair(2));b.queue.onGone(name);
 assert.equal(await b.lists.begin('plains'),3);assert.deepEqual(b.queue.offered,[0,1,3].map(pair));
});

test('a list of another version is let go after a few programs, and written anew',async()=>{
 const storage=caches(),a=made(storage);await a.lists.begin('start');for(let n=0;n<20;n++)a.queue.onAsk(...pair(n));await a.lists.settle();
 const b=made(storage);await b.lists.begin('start');for(let n=0;n<20;n++){const [v,f]=pair(n);b.queue.onAsk(v+'//new',f+'//new');if(n+1<STALE)assert.equal(b.queue.dropped,0);}
 assert.equal(b.queue.dropped,1);assert.equal(b.lists.stats.stale,true);assert.equal(await b.lists.settle(),20,'none of the old ones is kept');
 const c=made(storage);await c.lists.begin('start');assert.ok(c.queue.offered.every(([v])=>v.endsWith('//new')));
});

test('a few that were not wanted stay for a while, then go',async()=>{
 const storage=caches();let a=made(storage);await a.lists.begin('start');for(let n=0;n<10;n++)a.queue.onAsk(...pair(n));await a.lists.settle();
 for(let round=1;round<=AGE_LIMIT;round++){
  a=made(storage);await a.lists.begin('start');for(let n=1;n<10;n++)a.queue.onAsk(...pair(n));a.queue.onAsk(...pair(20+round));await a.lists.settle();
  const b=made(storage);await b.lists.begin('start');assert.equal(b.queue.offered.some(([,f])=>f===pair(0)[1]),round<AGE_LIMIT,'round '+round);
 }
});

test('the list that came with the game is taken when the device has none; broken or missing ones are nothing',async()=>{
 const rows=[0,1,2].map(n=>[...pair(n),programHash(...pair(n))]),body=await new Response(new Blob([JSON.stringify(pack(rows))]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
 const shipped=async place=>place==='start'?new Response(body):null,beat=()=>new Promise(resolve=>setTimeout(resolve,5)),read=async m=>{for(let n=0;n<400&&!m.lists.stats.from;n++)await beat();};
 // Written on another device: nothing of it is built before the game has asked for one that is in it.
 const a=made(caches(),{shipped}),begun=a.lists.begin('start');await read(a);await beat();assert.equal(a.lists.stats.from,'game');assert.deepEqual(a.queue.offered,[]);
 a.queue.onAsk(...pair(30));await beat();assert.deepEqual(a.queue.offered,[]);assert.equal(await begun,0,'and nobody waits for that');a.queue.onAsk(...pair(1));for(let n=0;n<400&&a.lists.stats.offered!==2;n++)await beat();assert.deepEqual(a.queue.offered,[0,2].map(pair),'all but the one that is there');
 assert.equal(await a.lists.begin('else'),0);
 // One was asked for before the list had come: it fits at once.
 const g=made(caches(),{shipped}),early=g.lists.begin('start');g.queue.onAsk(...pair(0));assert.equal(await early,2);
 // It fits nothing here: it is let go, and the next place begins without waiting for it.
 const d=made(caches(),{shipped}),never=d.lists.begin('start');await read(d);for(let n=0;n<STALE;n++)d.queue.onAsk(...pair(20+n));assert.equal(await never,0);assert.equal(d.lists.stats.stale,true);assert.deepEqual(d.queue.offered,[]);
 const e=made(caches(),{shipped}),left=e.lists.begin('start');await read(e);assert.equal(await e.lists.begin('else'),0);assert.equal(await left,0);
 const b=made(caches(),{shipped:async()=>new Response('not a list')});assert.equal(await b.lists.begin('start'),0);assert.ok(b.lists.stats.failed);
 const c=made(null);assert.equal(await c.lists.begin('start'),0);c.queue.onAsk(...pair(1));assert.equal(await c.lists.settle(),0);
 const off=createProgramLists({queue:{stats:{mode:'off'}}});assert.equal(await off.begin('start'),0);
});

test('a list the game has written for this kind of device is built from at once; should it be wrong all the same, it goes like any other',async()=>{
 const rows=Array.from({length:12},(_,n)=>[...pair(n),programHash(...pair(n))]),body=await new Response(new Blob([JSON.stringify(pack(rows))]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),shipped=async()=>new Response(body),asked=[];
 const a=made(caches(),{shipped,trusted:place=>{asked.push(place);return place==='start';}});assert.equal(await a.lists.begin('start'),12);assert.deepEqual(a.queue.offered,Array.from({length:12},(_,n)=>pair(n)));assert.deepEqual(asked,['start']);
 for(let n=0;n<12;n++)a.queue.onAsk(...pair(n));assert.equal(a.lists.stats.hits,12);assert.equal(a.lists.stats.stale,false);assert.equal(a.queue.dropped,0);
 const b=made(caches(),{shipped,trusted:()=>true});await b.lists.begin('start');for(let n=0;n<STALE;n++)b.queue.onAsk(...pair(30+n));assert.equal(b.lists.stats.stale,true);assert.equal(b.queue.dropped,1);
 // what the device has written itself goes before the game's list
 const storage=caches(),c=made(storage);await c.lists.begin('start');for(let n=0;n<3;n++)c.queue.onAsk(...pair(n));await c.lists.settle();const d=made(storage,{shipped,trusted:()=>true});assert.equal(await d.lists.begin('start'),3);assert.equal(d.lists.stats.from,'device');
});

test('a list that comes late is judged by what was truly asked: the right one stays, however much was asked before it, the wrong one goes at once',async()=>{
 const rows=Array.from({length:24},(_,n)=>[...pair(n),programHash(...pair(n))]),wait=()=>{let open;const gate=new Promise(go=>{open=go;});return {gate,open};};
 // 14 programs are asked for while it is on its way; it knows them all, so the 15th is no reason to throw it away (until 2026-12-30, 20:30 it was: a start with its own list took none of 140 programs)
 const w=wait(),a=made(caches(),{trusted:()=>true,shipped:async()=>{await w.gate;return {list:pack(rows)};}}),begun=a.lists.begin('start');for(let n=0;n<14;n++)a.queue.onAsk(...pair(n));w.open();
 assert.equal(await begun,10,'what is there already is not built again');assert.equal(a.lists.stats.hits,14);a.queue.onAsk(...pair(14));for(let n=40;n<44;n++)a.queue.onAsk(...pair(n));assert.equal(a.lists.stats.stale,false);assert.equal(a.queue.dropped,0);assert.equal(a.lists.stats.hits,15);
 const x=wait(),b=made(caches(),{trusted:()=>true,shipped:async()=>{await x.gate;return {list:pack(rows)};}}),late=b.lists.begin('start');for(let n=0;n<STALE;n++)b.queue.onAsk(...pair(50+n));x.open();await late;assert.equal(b.lists.stats.hits,0);b.queue.onAsk(...pair(70));assert.equal(b.lists.stats.stale,true);assert.equal(b.queue.dropped,1);
});

test('after an update the list that came with the game goes before the older one of the device, and the device tells when it has its own again',async()=>{
 const storage=caches(),rows=Array.from({length:6},(_,n)=>[...pair(20+n),programHash(...pair(20+n))]),told=[],asks=[],game={trusted:place=>place==='start',shipped:async place=>{asks.push(place);return {list:pack(rows)};},kept:place=>told.push(place)};
 const a=made(storage,{...game,release:'one'});assert.equal(await a.lists.begin('start'),6);for(let n=0;n<6;n++)a.queue.onAsk(...pair(20+n));await a.lists.settle();assert.deepEqual(told,[],'nothing of its own to write: the game\'s list says it all');a.queue.onAsk(...pair(1));await a.lists.settle();assert.deepEqual(told,['start']);
 const b=made(storage,{...game,release:'one'});assert.equal(await b.lists.begin('start'),7);assert.equal(b.lists.stats.from,'device');assert.equal(asks.length,1);
 const c=made(storage,{...game,release:'two'});assert.equal(await c.lists.begin('start'),6);assert.equal(c.lists.stats.from,'game');assert.equal(asks.length,2);
 // where the game has none for this kind of device, or it does not come, the older one is better than nothing (and proves itself first)
 const d=made(storage,{...game,release:'two',trusted:()=>false});assert.equal(await d.lists.begin('start'),0);assert.equal(d.lists.stats.from,'device');const e=made(storage,{...game,release:'two',shipped:async()=>null});assert.equal(await e.lists.begin('start'),0);assert.equal(e.lists.stats.from,'device');
});

test('what nobody sees before the menu is marked: not built ahead, told to the queue until the menu stands; what a device asks for after that is for later the next time',async()=>{
 const rows=Array.from({length:10},(_,n)=>[...pair(n),programHash(...pair(n)),0,n>=6?1:0]),game={trusted:place=>place==='start',shipped:async()=>({list:pack(rows)}),release:'one'},key=n=>programHash(...pair(n)),storage=caches(),a=made(storage,game);let released=0;a.queue.release=()=>{released++;};
 assert.equal(await a.lists.begin('start'),6);assert.deepEqual(a.queue.offered,Array.from({length:6},(_,n)=>pair(n)));assert.equal(a.queue.light,true);assert.equal(a.lists.stats.later,4);assert.deepEqual([5,6,9,30].map(n=>a.queue.isLater(key(n))),[false,true,true,false]);
 for(let n=0;n<10;n++)a.queue.onAsk(...pair(n));a.queue.onAsk(...pair(20));assert.equal(a.lists.stats.stale,false);assert.equal(a.lists.stats.hits,10);a.lists.menu();assert.equal(released,1);a.queue.onAsk(...pair(21));assert.equal(await a.lists.settle(),12);
 // The device's own list from then on: what was asked for before the menu is built ahead, the rest is told to be for later.
 const b=made(storage,game);assert.equal(await b.lists.begin('start'),7);assert.equal(b.lists.stats.from,'device');assert.equal(b.queue.light,true);assert.deepEqual([5,6,9,20,21].map(n=>b.queue.isLater(key(n))),[false,true,true,false,true]);
 // A place without a menu to come to: nothing is for later there. A list of another device says nothing about it either.
 await b.lists.begin('map:x');assert.equal(b.queue.light,false);assert.equal(b.queue.isLater(key(7)),false);
 const c=made(caches(),{...game,trusted:()=>false});void c.lists.begin('start');for(let n=0;n<400&&!c.lists.stats.from;n++)await new Promise(done=>setTimeout(done,2));c.queue.onAsk(...pair(0));for(let n=0;n<400&&c.queue.offered.length<9;n++)await new Promise(done=>setTimeout(done,2));assert.equal(c.queue.light,false);assert.equal(c.queue.offered.length,9);
 // No mark, no word of it: lists of before are read as they are.
 assert.equal('later' in pack(rows.map(row=>row.slice(0,3))),false);assert.equal(readPrograms(pack(rows)).later(7),true);assert.equal(readPrograms(pack(rows.map(row=>row.slice(0,3)))).later(7),false);
});

test('a list written by another release proves itself first: nothing is built before the game asks for one of it, and it goes as soon as most of it no longer fits',async()=>{
 const storage=caches(),beat=()=>new Promise(resolve=>setTimeout(resolve,5));
 const a=made(storage,{release:'moonforestV3-one.js'});await a.lists.begin('start');for(let n=0;n<14;n++)a.queue.onAsk(...pair(n));assert.equal(await a.lists.settle(),14);
 const same=made(storage,{release:'moonforestV3-one.js'});assert.equal(await same.lists.begin('start'),14,'the same release: at once');
 const b=made(storage,{release:'moonforestV3-two.js'});assert.equal(await b.lists.begin('start'),0,'nobody waits');await beat();assert.deepEqual(b.queue.offered,[]);
 b.queue.onAsk(...pair(0));for(let n=0;n<200&&!b.lists.stats.offered;n++)await beat();assert.equal(b.queue.offered.length,13);assert.equal(b.lists.stats.stale,false);
 // The release has changed the text of nearly everything: seven of the next eight are new.
 b.queue.onAsk(...pair(1));for(let n=0;n<STALE-3;n++){b.queue.onAsk(...pair(40+n));assert.equal(b.lists.stats.stale,false);}b.queue.onAsk(...pair(60));assert.equal(b.lists.stats.stale,true);assert.equal(b.queue.dropped,1);
 // With most of it still right it stays, whatever is new in between.
 const c=made(storage,{release:'moonforestV3-two.js'});void c.lists.begin('start');await beat();for(let n=0;n<14;n++){c.queue.onAsk(...pair(n));if(n%2)c.queue.onAsk(...pair(80+n));}assert.equal(c.lists.stats.stale,false);assert.equal(c.queue.dropped,0);
 assert.equal(await c.lists.settle(),21);const d=made(storage,{release:'moonforestV3-two.js'});assert.equal(await d.lists.begin('start'),21,'written anew by this release');
});

test('a proven list with many hits survives a brief localized mismatch burst without discarding remaining queued shaders',async()=>{
 const rows=Array.from({length:40},(_,n)=>[...pair(n),programHash(...pair(n))]),game={trusted:()=>true,shipped:async()=>({list:pack(rows)}),release:'r1'};
 const a=made(caches(),game);assert.equal(await a.lists.begin('start'),40);
 // 20 valid hits prove the list matches this device.
 for(let n=0;n<20;n++)a.queue.onAsk(...pair(n));
 // 6 consecutive misses from one subsystem must NOT mark the list stale and drop the other 20 valid shaders.
 for(let n=0;n<6;n++)a.queue.onAsk(...pair(100+n));
 assert.equal(a.lists.stats.stale,false,'proven list survives 6-shader localized burst');assert.equal(a.queue.dropped,0);
 for(let n=20;n<30;n++)a.queue.onAsk(...pair(n));
 assert.equal(a.lists.stats.hits,30);
 // A genuinely sustained dead tail (2 * STALE consecutive misses) still drops cleanly.
 for(let n=0;n<STALE*2;n++)a.queue.onAsk(...pair(200+n));
 assert.equal(a.lists.stats.stale,true);assert.equal(a.queue.dropped,1);
});

test('a large cross-release device map list waits past early updated ground/sky misses until unchanged monster/cutscene shaders hit',async()=>{
 const storage=caches(),beat=()=>new Promise(resolve=>setTimeout(resolve,5));
 const a=made(storage,{release:'moonforestV3-r1.js'});await a.lists.begin('map:great-plains');
 for(let n=0;n<60;n++)a.queue.onAsk(...pair(n));assert.equal(await a.lists.settle(),60);
 const b=made(storage,{release:'moonforestV3-r2.js'});assert.equal(await b.lists.begin('map:great-plains'),0);await beat();
 // 12 updated ground/sky shaders miss first (costs zero GPU compiles since offered===0); list must NOT drop prematurely.
 for(let n=0;n<12;n++)b.queue.onAsk(...pair(300+n));
 assert.equal(b.lists.stats.stale,false,'zero-cost waiting device list survives 12 early misses');
 assert.equal(b.queue.offered.length,0);
 // First unchanged monster shader hits and unlocks ahead offering of the rest.
 b.queue.onAsk(...pair(20));for(let n=0;n<200&&!b.lists.stats.offered;n++)await beat();
 assert.equal(b.lists.stats.stale,false);assert.equal(b.queue.offered.length,59);
 // A genuinely dead large list (3 * STALE consecutive misses with zero hits) still drops cleanly.
 const c=made(storage,{release:'moonforestV3-r3.js'});assert.equal(await c.lists.begin('map:great-plains'),0);await beat();
 for(let n=0;n<STALE*3;n++)c.queue.onAsk(...pair(400+n));
 assert.equal(c.lists.stats.stale,true);assert.equal(c.queue.offered.length,0);
});

test('a proven device map list with 24+ hits survives a 20-shader new-area burst without dropping remaining prebuilt shaders',async()=>{
 const storage=caches();
 const a=made(storage,{release:'r1'});await a.lists.begin('map:great-plains');
 for(let n=0;n<80;n++)a.queue.onAsk(...pair(n));assert.equal(await a.lists.settle(),80);
 const b=made(storage,{release:'r1'});assert.equal(await b.lists.begin('map:great-plains'),80);
 for(let n=0;n<50;n++)b.queue.onAsk(...pair(n));
 for(let n=0;n<20;n++)b.queue.onAsk(...pair(500+n));
 assert.equal(b.lists.stats.stale,false,'proven device map list survives 20-shader new-area burst');
 assert.equal(b.queue.dropped,0);
 for(let n=50;n<60;n++)b.queue.onAsk(...pair(n));
 assert.equal(b.lists.stats.hits,60);
});

test('what the place before had and nobody asked for goes with it, but for what the next one knows, too; that is not built twice',async()=>{
 const storage=caches(),write=async(place,list)=>{const a=made(storage);await a.lists.begin(place);for(const n of list)a.queue.onAsk(...pair(n));await a.lists.settle();a.lists.dispose();};
 await write('one',[0,1,2]);await write('two',[2,5]);
 const b=made(storage);assert.equal(await b.lists.begin('one'),3);assert.equal(b.queue.dropped,0);b.queue.onAsk(...pair(0));
 assert.equal(await b.lists.begin('two'),1,'2 is there already');assert.equal(b.queue.dropped,1);assert.deepEqual([1,2,5].map(n=>b.queue.keeps(...pair(n))),[false,true,true]);assert.deepEqual(b.queue.offered.at(-1),pair(5));
 assert.equal(await b.lists.begin('three'),0,'a place without a list');assert.equal(b.queue.dropped,2);assert.deepEqual([2,5].map(n=>b.queue.keeps(...pair(n))),[false,false]);
 assert.equal(await b.lists.begin('two'),2,'they are built again when they are wanted again');
});

test('a place left before its list was read builds nothing for it',async()=>{
 const storage=caches(),a=made(storage);await a.lists.begin('one');for(let n=0;n<5;n++)a.queue.onAsk(...pair(n));await a.lists.settle();
 const b=made(storage),first=b.lists.begin('one'),second=b.lists.begin('two');assert.equal(await first,0);assert.equal(await second,0);assert.equal(b.queue.offered.length,0);b.lists.dispose();assert.equal(b.queue.onAsk,null);
});

test('a phone\'s own list comes home in a record and is packed for the game',async()=>{
 const {packedLists,repack,indexSource}=await import('../scripts/ship-program-lists.mjs'),{gunzipSync}=await import('node:zlib');
 const storage=caches(),a=made(storage,{carry:true});await a.lists.begin('map:village');for(let n=0;n<9;n++)a.queue.onAsk(...pair(n));await a.lists.settle();
 const record=JSON.parse(JSON.stringify({metadata:{fps:60,programs:{queue:{},list:{...a.lists.stats}}}})),lists=packedLists(record);assert.deepEqual(Object.keys(lists),['map:village']);
 const {programs,bytes}=repack(lists['map:village']),book=readPrograms(JSON.parse(gunzipSync(bytes)));assert.equal(programs,9);assert.deepEqual(Array.from({length:9},(_,i)=>book.pair(i)),Array.from({length:9},(_,i)=>pair(i)));
 // What came home is taken by another phone of the kind.
 const b=made(caches(),{shipped:async()=>new Response(bytes)}),begun=b.lists.begin('map:village');b.queue.onAsk(...pair(4));assert.equal(await begun,8);
 assert.equal(made(caches()).lists.stats.packed,undefined);assert.equal(packedLists({a:{b:[1]}}),null);assert.throws(()=>repack(Buffer.from('no').toString('base64')));
 assert.match(indexSource(['start','map:village']),/"map:village":new URL\('\.\/programs\/map-village\.bin',import\.meta\.url\)/);
});
