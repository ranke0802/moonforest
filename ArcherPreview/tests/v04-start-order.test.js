// What a start waits for and what comes behind it (2026-12-30): no picture behind the cover while the land is made, nothing is cut for its fall before the menu, and on the title of Joachim and Elena the start is over when the two stand there.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDestruction} from '../src/v03/destruction.js';
import {DESTRUCTIBLES} from '../src/v03/data/destructibles.js';
import {PROGRAMS_KEY,AHEAD_KEY} from '../src/files-ahead.js';
import {othersFirst} from '../src/v03/rika-new/later.js';
import {createSaveSession} from '../src/v03/save-slots.js';
import {tellEarlierChapters} from '../src/v03/chapter-trial.js';
import {openNewGame} from '../src/v03/chapter-progress.js';
import {START_PROGRAMS,startFilesScript,startPrograms} from '../scripts/preload-start-chunks.mjs';
import {DEVICES,STARTS,TWO,indexSource,placeOf} from '../scripts/start-programs/run.mjs';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8'),later=()=>new Promise(resolve=>setImmediate(resolve));
test('what stands whole is made ready to fall only when it is told to, what lies broken already at once',async t=>{
 const [whole,broken]=DESTRUCTIBLES.filter(row=>row.mapId==='great-plains'),record=({id,x,z})=>({placement:{id},meshes:[{}],min:{x:x-3,y:0,z:z-3},max:{x:x+3,y:4,z:z+3}}),asked=[];let tell;const menu=new Promise(go=>{tell=go;});
 const world={mapId:whole.mapId,villagePrepared:{records:[whole,broken].map(record)}},done=new Set([broken.id]),destruction=createDestruction(world,{progress:{has:(_,key)=>done.has(key),destroy(){}},visualFactory:()=>({prepare:(r,d)=>{asked.push(d.id);return true;},update(){},dispose(){},collapse:()=>true}),publish:()=>true});t.after(()=>destruction.dispose());
 destruction.enter({after:menu});await later();assert.deepEqual(asked,[broken.id]);tell();await later();assert.deepEqual(asked,[broken.id,whole.id]);
 // Another map meanwhile, and nothing of this one is begun; without the word everything is made at once, as on every trip.
 asked.length=0;let never;destruction.enter({after:new Promise(go=>{never=go;})});await later();asked.length=0;destruction.enter();await later();assert.deepEqual(asked.sort(),[whole.id,broken.id].sort());never();await later();assert.equal(asked.length,2);
});
test('the first load draws nothing while it waits for the land, and asks for the cuts, the rest of the map and what stands behind the lens when the start is over',()=>{
 const main=read('src/main.js'),boot=read('src/v03/boot.js');
 assert.match(main,/render\(0\);const land=withoutPictures\(world\.look\?\.settled\(LAND_WAIT\)\);/);assert.match(main,/await land;loadMark\('load:land'\);await settleWorldBehindCover\(\);/,'the logo begins to go then (v04-logo-leaves)');assert.match(main,/loadingAsset&&\(!ready\|\|world\.coveredDraw\.waits>0\)/);
 const wait=main.slice(main.indexOf('async function withoutPictures('),main.indexOf('async function settleWorldBehindCover('));assert.match(wait,/finally\{draw\.waits--;\}/);
 assert.match(main,/destruction\?\.enter\(\{after:world\.firstPicture\?menuStands\(\):null\}\)/);assert.match(main,/startEnded:\(\)=>\{tellMenu\?\.\(\);laterFiles\?\.open\(\);buildBehind\(\);/);
 assert.match(boot,/title\.setCurtain\(false\);uncoverTitle\(\);\r?\n\s*state\.revealed=true;title\.setSceneReady\(true\);/);assert.match(boot,/if\(state\.pairTitle\)loadTrace\.after\('title:two'\);\r?\n\s*api\.startEnded\?\.\(\);/);assert.match(boot,/if\(!on\)\{uncoverTitle\(\);(?:if\(state\.pair\|\|!state\.summoning\))?twoStand\(\);\}/);
 // The word of a chosen record is taken from sessionStorage when the records are opened (save-slots.js createSaveSession): who asks later asks the records.
 assert.equal(main.slice(main.indexOf('const v03Save=')).includes(":intent:v1'"),false);
});
const memory=()=>{const rows=new Map();return {get length(){return rows.size;},key:i=>[...rows.keys()][i]??null,getItem:k=>rows.has(k)?rows.get(k):null,setItem:(k,v)=>{rows.set(k,String(v));},removeItem:k=>{rows.delete(k);}};},E='moonforest-0.4';
test('the page asks for the same list as the game: the one of the two for whoever has told chapter 1, and then none of Rika’s files',async()=>{
 assert.deepEqual([...START_PROGRAMS].sort(),[...STARTS].sort());assert.deepEqual(DEVICES.map(device=>placeOf(device+TWO)),['start:two@touch','start:two@desktop']);assert.equal(placeOf('touch'),'start@touch');
 const text=indexSource(STARTS.map(name=>[placeOf(name),`start-${name}.bin`]));for(const name of STARTS)assert.ok(text.includes(`${JSON.stringify(placeOf(name))}:new URL('./programs/start-${name}.bin'`));
 const asset=fileName=>[fileName,{type:'asset',fileName}],built=startPrograms(Object.fromEntries(STARTS.map(name=>asset(`assets/start-${name}-AbC_-123.bin`))));assert.deepEqual(Object.keys(built).sort(),[...STARTS].sort());assert.equal(built.touch,'start-touch-AbC_-123.bin');
 const own={fetch:globalThis.fetch,matchMedia:globalThis.matchMedia},ask=(local,session,search='',programs=built)=>{
  const gets=[],links=[];globalThis.matchMedia=()=>({matches:true});local.setItem(AHEAD_KEY,'1');
  try{Function('location','document','localStorage','sessionStorage','navigator','fetch',startFilesScript(['a.js'],[],{fetch:['seal.webp'],hers:['assets/rika-r1/rika.glb'],content:{programs}}))({search},{createElement:()=>({}),head:{appendChild:link=>links.push(link.href)}},local,session,{},url=>{gets.push(String(url));return new Promise(()=>{});});}finally{Object.assign(globalThis,own);}
  globalThis.__moonforestStartPrograms=null;return {list:gets[0]?.split('/').at(-1),hers:links.some(href=>/rika/.test(href)),links};};
 const local=memory(),session=memory(),open=()=>createSaveSession({local,session,edition:E}),same=(what,how=ask(local,session))=>{const two=how.list===built['touch'+TWO];assert.equal(how.hers,!two,what);assert.ok(how.links.includes('./seal.webp'));assert.equal(othersFirst(open()),two,what);return two;};
 assert.equal(same('a first visit'),false);const save=open();save.commit({chapter:1,character:'warrior-plains'});assert.equal(same('in chapter 1'),false);
 save.restartIn(2);save.commit({chapter:2,character:'warrior-plains'});openNewGame(save.journey,2);assert.equal(same('begun in chapter 2'),false);tellEarlierChapters(save.journey,2);assert.equal(same('told, in the second slot'),true);
 // Straight into a record: neither is the title. (The game reads the word and takes it away; the page only looks.)
 open().request(2,'load');assert.equal(ask(local,session).list,built.touch);open();
 // The space of ?chapter=2 has chapter 1 told from its first moment; a duel and a look at the cave show Rika.
 assert.equal(ask(memory(),memory(),'?chapter=2').list,built['touch'+TWO]);assert.equal(ask(local,session,'?mode=duel&boss=elena').list,built.touch);assert.equal(ask(local,session,'?preview=cave').hers,true);
 // A build without that list has the other one; a device that has written its own from this very list asks for none.
 assert.equal(ask(local,session,'',{touch:built.touch}).list,built.touch);local.setItem(PROGRAMS_KEY,built['touch'+TWO]);assert.equal(ask(local,session).list,undefined);
 // No storage at all: the title of a newcomer.
 const shut=new Proxy({},{get(){throw new Error('shut');}});assert.equal(ask({...memory(),setItem(){},getItem:()=>null},shut).list,built.touch);
});
