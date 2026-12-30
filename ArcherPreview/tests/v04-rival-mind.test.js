// What Rika has learned about Elena's light before she is let at her (user, 2026-12-24; rival-mind.js, scripts/train-rival.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import {DEEDS,STATES,createMind,pack,stateOf,unpack} from '../src/v03/party/rival-mind.js';
import {LEARNED} from '../src/v03/party/rival-learned.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {HANDS,bout,dice} from '../scripts/train-rival.mjs';

const N=DEEDS.length;
test('the table: a value for every deed in every situation, read back as it was written',()=>{
 const q=unpack(LEARNED.table,LEARNED.scale);assert.equal(q.length,STATES*N);assert.equal(pack(q,LEARNED.scale),LEARNED.table);assert.ok(q.every(Number.isFinite));
 const seen=new Set();for(const threat of [null,{heavy:false,seconds:.1},{heavy:false,seconds:.3},{heavy:false,seconds:.6},{heavy:true,seconds:.1},{heavy:true,seconds:.3},{heavy:true,seconds:.6}])for(const gathering of [false,true])for(const d of [1,3,6,12])for(const breath of [10,40,90])seen.add(stateOf({threat,gathering,d,breath}));
 assert.equal(seen.size,STATES);assert.ok(Math.max(...seen)<STATES&&Math.min(...seen)===0);
});
test('it pays: beside one who only runs at her she is hit less, by lances most of all, and wins more often',async()=>{
 const press=new Float32Array(STATES*N);for(let s=0;s<STATES;s++)press[s*N]=1;const sum={plain:{won:0,hit:0,all:0,lances:0,lanceHit:0},learned:{won:0,hit:0,all:0,lances:0,lanceHit:0}};
 for(const hand of Object.values(HANDS))for(let i=0;i<50;i++)for(const [key,table] of [['plain',press],['learned',null]]){
  const rnd=dice(4000+i),r=await bout({hand,mind:createMind({random:rnd,table,learn:0}),bout:{rises:0,skill:[1,1],least:0,ends:.02,longest:75},rnd}),row=sum[key];
  row.won+=r.fallen===0?1:0;row.hit+=r.hit;row.all+=r.hit+r.blocked+r.evaded;row.lances+=r.lances;row.lanceHit+=r.lanceHit;}
 const share=row=>row.hit/row.all,lance=row=>row.lanceHit/row.lances;
 assert.ok(share(sum.learned)<share(sum.plain)*.75,share(sum.learned)+' '+share(sum.plain));assert.ok(lance(sum.learned)<.45&&lance(sum.plain)>.8,lance(sum.learned)+' '+lance(sum.plain));assert.ok(sum.learned.won>sum.plain.won,sum.learned.won+' '+sum.plain.won);
});
// Since 2026-12-30 she fights with the four cuts from guard to guard: fewer, each worth more. What Elena loses in a second of the two bouts of the story stays what it was with the ring's cuts
// (measured with the code of that day over the same 240 bouts; how hard each cut strikes there is `blow` in data/chapter2.js).
test('in the two bouts of the story Elena loses in a second what she always lost',async()=>{
 const steps=Object.fromEntries(elenaJournal('ko').QUESTS.find(q=>q.id==='E33').steps.map(s=>[s.id,s]));
 for(const [id,was] of [['duel',3.84],['witch',8.64]]){
  let taken=0,time=0,k=0;for(const hand of Object.values(HANDS))for(let i=0;i<40;i++,k++){const rnd=dice(9000+k),r=await bout({hand,mind:createMind({random:rnd,learn:0}),bout:steps[id].bout,rnd});taken+=r.taken;time+=r.time;}
  assert.ok(Math.abs(taken/time/was-1)<.05,`${id}: ${(taken/time).toFixed(2)} HP a second, it was ${was}`);
 }
});
test('while the bout lasts she goes on learning: what fails against this player loses its place; the table of the game stays as it is',()=>{
 const mind=createMind({random:()=>.9,learn:.2}),s=stateOf({d:3,breath:90}),first=mind.choose(s);let turns=0;while(mind.choose(s)===first&&turns<200){mind.reward(-.4);turns++;}
 assert.ok(turns<200,first);assert.equal(createMind({random:()=>.9}).choose(s),first);
});
