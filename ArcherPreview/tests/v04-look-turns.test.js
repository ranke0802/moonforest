// The land is worked out a little at a time, so that no picture of the game waits for it; behind the picture of a start or an arrival, where nobody sees the game, in longer pieces and without a wait between them (v03/look/turns.js, 2026-12-30).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {COVERED_PIECE,PIECE,askCover,pieceNow,turn} from '../src/v03/look/turns.js';
import {createPace} from '../src/v03/look/trees-library.js';
import {slowly} from '../src/v03/look/water-part.js';
import {coverPreparation,preparationCovered} from '../src/boss-preparation.js';
import '../src/v03/look/game.js';   // it is the game that tells the land about the cover

// How often the page had its turn, and whether over a timer or not.
async function counted(run){const set=globalThis.setTimeout,own=globalThis.MessageChannel;let timers=0,messages=0;globalThis.setTimeout=(...a)=>{timers++;return set(...a);};globalThis.MessageChannel=class extends own{constructor(){super();messages++;}};
 try{await run();}finally{globalThis.setTimeout=set;globalThis.MessageChannel=own;}return {timers,messages};}
// A piece of work of one millisecond, by a clock of our own.
function clock(){let t=0;return {now:()=>t,work(ms=1){t+=ms;}};}

test('4 ms a piece while one plays, 24 behind the cover, and there no timer',async()=>{
 assert.equal(preparationCovered(),false);assert.equal(pieceNow(),PIECE);assert.equal(PIECE,4);assert.deepEqual(await counted(turn),{timers:1,messages:0});
 const lift=coverPreparation();assert.equal(pieceNow(),COVERED_PIECE);assert.equal(COVERED_PIECE,24);assert.deepEqual(await counted(turn),{timers:0,messages:1});
 // the moment the cover goes it is as gentle as ever
 lift();assert.equal(pieceNow(),PIECE);assert.deepEqual(await counted(turn),{timers:1,messages:0});
});
test('trees and water rest as often as that, and what comes out is the same',async()=>{
 const run=async()=>{const own=clock(),pace=createPace(0,own.now);for(let i=0;i<96;i++){own.work();await pace();}return pace.inspect();};
 assert.deepEqual(await run(),{rests:24,worst:4,busy:96});const lift=coverPreparation();try{assert.deepEqual(await run(),{rests:4,worst:24,busy:96});}finally{lift();}
 // one that is told its own length keeps it (the lab page, the tests)
 const own=clock(),pace=createPace(8,own.now);for(let i=0;i<96;i++){own.work();await pace();}assert.equal(pace.inspect().rests,12);
 const now=performance.now,own2=clock();performance.now=own2.now;const steps=function*(){let sum=0;for(let i=0;i<96;i++){own2.work();sum+=i;yield;}return sum;};
 try{for(const covered of [false,true]){const up=covered?coverPreparation():()=>{};let sum;const n=await counted(async()=>{sum=await slowly(steps(),()=>true);});up();assert.equal(sum,4560);assert.deepEqual(n,covered?{timers:0,messages:4}:{timers:24,messages:0});}
  assert.equal(await slowly(steps(),()=>false),null,'what it was for has gone');}finally{performance.now=now;}
});
test('the page goes on in between: a timer that is due comes before the work behind the cover is done',async()=>{
 const lift=coverPreparation(),seen=[];try{setTimeout(()=>seen.push('timer'),1);for(let i=0;i<40&&!seen.length;i++){const until=performance.now()+2;while(performance.now()<until);await turn();}assert.deepEqual(seen,['timer']);}finally{lift();}
});
test('nobody works the land out by timers of his own',()=>{
 const at=new URL('../src/v03/look/',import.meta.url);for(const name of ['ground-part.js','ground-art.js','trees-library.js','trees-part.js','trees-keep.js','trees-far.js'])assert.doesNotMatch(readFileSync(new URL(name,at),'utf8'),/setTimeout/,name);
});
test('a page without the cover, or without messages, keeps the old way',async()=>{
 askCover(()=>true);const own=globalThis.MessageChannel;globalThis.MessageChannel=undefined;try{const set=globalThis.setTimeout;let timers=0;globalThis.setTimeout=(...a)=>{timers++;return set(...a);};try{await turn();}finally{globalThis.setTimeout=set;}assert.equal(timers,1);}finally{globalThis.MessageChannel=own;askCover(preparationCovered);}
});
