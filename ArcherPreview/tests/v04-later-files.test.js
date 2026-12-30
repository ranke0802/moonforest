import test from 'node:test';
import assert from 'node:assert/strict';
import {createLaterFiles} from '../src/later-files.js';
import {ResourceDownloads,seenFor} from '../src/resource-downloads.js';

// What the menu does not need comes after it (2026-12-30).
const moment=()=>new Promise(resolve=>setTimeout(resolve,1));
function desk({quiet=()=>true,fails=()=>false}={}){
 const timers=[],fetched=[],gates=new Map();let id=0;
 const files=createLaterFiles({quiet,beatMs:700,timer:(f,ms)=>{timers.push({id:++id,f,ms});return id;},clear:x=>{const at=timers.findIndex(t=>t.id===x);if(at>=0)timers.splice(at,1);},
  fetchFile:path=>{fetched.push(path);if(fails(path))return Promise.reject(new Error('no line'));return new Promise(resolve=>gates.set(path,resolve));}});
 return {files,fetched,timers,beat:async()=>{const t=timers.shift();t?.f();await moment();return t?.ms??null;},come:async path=>{gates.get(path)();await moment();}};
}

test('nothing is fetched before the menu stands; then one file after the other, and what is to be done with it',async()=>{
 const d=desk(),done=[];d.files.add('a',()=>{done.push('a');});const b=d.files.add('b');
 assert.equal(d.timers.length,0);d.files.open();assert.equal(await d.beat(),700,'not in the moment the menu appears');assert.deepEqual(d.fetched,['a']);
 assert.equal(d.timers.length,0,'one at a time');await d.come('a');assert.deepEqual(done,['a']);assert.equal(await d.beat(),700);await d.come('b');assert.equal(await b,true);
 assert.deepEqual(d.files.stats,{waiting:0,done:2,failed:0,atOnce:0});assert.equal(d.timers.length,0,'nothing keeps ticking');
});

test('while somebody plays nothing new is begun; it goes on in the next quiet moment',async()=>{
 let quiet=false;const d=desk({quiet:()=>quiet});d.files.add('a');d.files.open();await d.beat();await d.beat();assert.deepEqual(d.fetched,[]);assert.equal(d.timers.length,1);
 quiet=true;await d.beat();assert.deepEqual(d.fetched,['a']);
});

test('somebody needs it now: first in line, in the middle of play and before the menu',async()=>{
 const d=desk({quiet:()=>false});d.files.add('a');d.files.add('b');d.files.hurry('b');assert.equal(await d.beat(),0);assert.deepEqual(d.fetched,['b']);await d.come('b');assert.equal(d.files.waiting,1);assert.equal(d.files.stats.atOnce,1);
});

test('a line that breaks is tried again, three times at most; the others are not held up',async()=>{
 const d=desk({fails:path=>path==='a'}),warn=console.warn;console.warn=()=>{};
 try{const a=d.files.add('a');d.files.add('b');d.files.open();for(let n=0;n<8&&d.timers.length;n++){await d.beat();if(d.fetched.at(-1)==='b'&&d.files.waiting)await d.come('b').catch(()=>{});}
  assert.equal(await a,false);assert.equal(d.fetched.filter(x=>x==='a').length,3);assert.equal(d.files.stats.done,1);assert.equal(d.files.waiting,0);}finally{console.warn=warn;}
});

test('let go: no timer stays, whoever waits is told',async()=>{const d=desk(),a=d.files.add('a');d.files.open();d.files.dispose();assert.equal(d.timers.length,0);assert.equal(await a,false);});

// The S23's records of 2026-12-28: every question to the store cost 21 to 37 ms, 57 to 95 of them on one map, for files the page had seen in it before.
test('a file seen in the store once is not asked for again on the next maps: half an hour in 0.4, two minutes in 0.3, never in 0.2',async()=>{
  assert.equal(seenFor({gameplayV03:true,edition:'moonforest-0.4'}),1800000);
  assert.equal(seenFor({gameplayV03:true,edition:'moonforest-0.3'}),120000);
  assert.equal(seenFor({edition:'moonforest-0.4'}),0);assert.equal(seenFor(null),0);
  const file='content/'+'e'.repeat(64)+'.bin',root='https://moon.test/assets/',sizes={[file.split('/').at(-1)]:4};let clock=0,asked=0,fetched=0;const kept=new Map();
  const cache={async match(url){asked++;return kept.get(url)?.clone();},async put(url,response){kept.set(url,new Response(await response.arrayBuffer()));}},storage={open:async()=>cache};
  const visit=edition=>new ResourceDownloads(sizes,root,{cacheStorage:storage,now:()=>clock,scanHistoryStorage:null,verifiedTtlMs:seenFor({gameplayV03:true,edition}),fetcher:async()=>{fetched++;return new Response(new Uint8Array(4));}});
  await visit('moonforest-0.4').prepare([file]);assert.deepEqual([asked,fetched],[1,1]);
  clock+=1500000;assert.equal((await visit('moonforest-0.4').prepare([file])).cached,4);assert.deepEqual([asked,fetched],[1,1],'25 minutes and a map later: taken as there');
  assert.equal((await visit('moonforest-0.3').prepare([file])).cached,4);assert.deepEqual([asked,fetched],[2,1],'0.3 asks as before');
  kept.clear();clock+=1900000;assert.equal((await visit('moonforest-0.4').prepare([file])).loaded,4,'after half an hour it is looked for again');
});
