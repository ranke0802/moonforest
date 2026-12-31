// 0.4 (2026-12-31): the 12 ElevenLabs sound effects approved for 0.4 (sfx-source.js, sfx-new.js),
// keeping the 5 chosen old sounds untouched, wiring recordings() in 0.4 only, horse gallop override,
// and silentLead() trimming MP3 encoder padding on one-shot playback.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {GameAudio,silentLead} from '../src/game-audio.js';
import {V03_SOUNDS} from '../src/v03/sfx-extra.js';
import {SFX_SOURCE} from '../src/v03/sfx-source.js';
import {NEW_SOUNDS,recordings,wordOf} from '../src/v03/sfx-new.js';
import {createRidingAudio} from '../src/v03/riding-audio.js';

const EXPECTED_NEW=[
 'forge_hit_meh','forge_hit_fail','forge_result_meh','forge_result_fail','forge_ambience',
 'ride_gallop_start','ride_ram_impact','horse_gallop',
 'shield_block','guard_break','sword_hit','boss_slam',
];
const KEPT_OLD=['v03_levelup','v03_forge_hit_great','v03_forge_hit_good','v03_forge_result_great','v03_forge_result_good'];

const fakeContext=(leadSamples=0)=>({
 state:'running',currentTime:0,destination:{},decoded:0,sources:[],
 createGain(){return {gain:{value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;}},connect(){},disconnect(){}};},
 createBufferSource(){
  const s={playbackRate:{value:1},loop:false,loopStart:0,loopEnd:0,connect(){},disconnect(){},started:[],start(...args){this.started.push(args);},stop(){this.stopped=true;}};
  this.sources.push(s);return s;
 },
 async decodeAudioData(){
  this.decoded++;
  const rate=44100,data=new Float32Array(Math.round(rate*.25));
  for(let i=leadSamples;i<data.length;i++)data[i]=.5;
  return {duration:data.length/rate,sampleRate:rate,getChannelData:()=>data};
 },
 async resume(){this.state='running';},async suspend(){this.state='suspended';},async close(){this.state='closed';},
});

test('12 new sounds are listed and physically bundled; the 5 kept old sounds are untouched',()=>{
 assert.deepEqual(Object.keys(SFX_SOURCE),EXPECTED_NEW);
 assert.deepEqual(Object.keys(NEW_SOUNDS),EXPECTED_NEW);
 for(const k of EXPECTED_NEW)assert.equal(SFX_SOURCE[k],'new',k);
 const table=recordings('');
 for(const k of KEPT_OLD)assert.equal(table[k],undefined,k+' stays on old recording');
 const src=readFileSync(new URL('../src/v03/sfx-new.js',import.meta.url),'utf8');
 const literals=src.match(/new URL\('\.\/audio\/eleven\/[a-z-]+\.(mp3|wav)',import\.meta\.url\)/g)??[];
 assert.equal(literals.length,EXPECTED_NEW.length);
 assert.doesNotMatch(src,/new URL\([^)]*\+/);
 const urls=Object.values(table).map(e=>e.url);
 assert.equal(new Set(urls).size,EXPECTED_NEW.length);
 for(const url of urls){
  const size=statSync(fileURLToPath(url)).size;
  assert.ok(size>4096&&size<400000,url+' size='+size);
 }
 assert.match(table.v03_forge_ambience.url,/\.wav$/,'looping forge ambience must remain wav');
});

test('?sfx=old and ?sfx=new override all 12 sounds at once',()=>{
 for(const k of EXPECTED_NEW){
  assert.equal(wordOf(k,''),'new');
  assert.equal(wordOf(k,'?sfx=old'),'old');
  assert.equal(wordOf(k,'?sfx=new'),'new');
 }
 assert.deepEqual(recordings('?sfx=old'),{});
 assert.equal(Object.keys(recordings('?sfx=new')).length,EXPECTED_NEW.length);
});

test('GameAudio fetches only chosen recordings, registers 4 new cues, and keeps 5 old sounds',async()=>{
 const ctx=fakeContext(0),fetched=[];
 const a=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{slash:'./slash.wav'}})};
  fetched.push(String(url));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};
 }});
 a.recordings=()=>recordings('');
 a.addSounds(V03_SOUNDS);
 await a.unlock();await a.loading;await a.sfxLoading;
 const eleven=recordings('');
 // 7 replaced V03 cues fetch their eleven URLs, never the old audio/sfx URLs
 for(const cue of ['v03_forge_hit_meh','v03_forge_hit_fail','v03_forge_result_meh','v03_forge_result_fail','v03_forge_ambience','v03_ride_gallop_start','v03_ride_ram_impact']){
  assert.ok(fetched.includes(eleven[cue].url),cue+' fetched new');
  assert.ok(!fetched.includes(V03_SOUNDS[cue].url),cue+' did not fetch old');
 }
 // 5 kept old cues still fetch their original audio/sfx URLs
 for(const cue of KEPT_OLD){
  assert.ok(fetched.includes(V03_SOUNDS[cue].url),cue+' kept old');
 }
 // 4 previously silent cues are registered, decoded and playable
 for(const cue of ['shield_block','guard_break','sword_hit_flesh','boss_slam']){
  assert.ok(fetched.includes(eleven[cue].url),cue+' fetched');
  assert.equal(a.play(cue,{volume:.7}),true,cue+' plays');
 }
 assert.equal(a.fileOf('horse_gallop'),eleven.horse_gallop.url);
 a.dispose();
 // With ?sfx=old: old files load, 4 new cues remain silent, horse_gallop falls back
 const ctx2=fakeContext(0),fetched2=[];
 const b=new GameAudio({contextFactory:()=>ctx2,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{slash:'./slash.wav'}})};
  fetched2.push(String(url));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};
 }});
 b.recordings=()=>recordings('?sfx=old');
 b.addSounds(V03_SOUNDS);
 await b.unlock();await b.loading;await b.sfxLoading;
 assert.ok(fetched2.includes(V03_SOUNDS.v03_forge_hit_meh.url));
 assert.ok(!fetched2.some(u=>u.includes('/audio/eleven/')));
 assert.equal(b.play('shield_block'),false);
 assert.equal(b.fileOf('horse_gallop'),null);
 b.dispose();
});

test('riding-audio uses fileOf("horse_gallop") when present and falls back to original gallop.mp3',async()=>{
 const ctx=fakeContext(0),fetched=[];
 const a=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{}})};
  fetched.push(String(url));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};
 }});
 a.recordings=()=>recordings('');
 await a.unlock();await a.loading;await a.sfxLoading;
 const rider=createRidingAudio(a);
 rider.run(7,1);
 await new Promise(r=>setTimeout(r,20));
 assert.ok(fetched.includes(recordings('').horse_gallop.url),'gallop uses eleven override');
 rider.dispose();a.dispose();
 // With ?sfx=old: falls back to original horse/gallop.mp3
 const ctx2=fakeContext(0),fetched2=[];
 const b=new GameAudio({contextFactory:()=>ctx2,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{}})};
  fetched2.push(String(url));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};
 }});
 b.recordings=()=>recordings('?sfx=old');
 await b.unlock();await b.loading;await b.sfxLoading;
 const rider2=createRidingAudio(b);
 rider2.run(7,1);
 await new Promise(r=>setTimeout(r,20));
 assert.ok(fetched2.some(u=>u.endsWith('/audio/horse/gallop.mp3')),'gallop falls back to original');
 rider2.dispose();b.dispose();
});

test('silentLead trims MP3 encoder padding on one-shots without shifting loops',async()=>{
 const rate=44100;
 const makeBuf=padSec=>{
  const len=Math.round(rate*.2),pad=Math.round(rate*padSec),data=new Float32Array(len);
  for(let i=pad;i<len;i++)data[i]=.4;
  return {sampleRate:rate,duration:len/rate,getChannelData:()=>data};
 };
 const lead=silentLead(makeBuf(.035));
 assert.ok(lead>.033&&lead<.035,'~34ms trimmed from 35ms silence: '+lead);
 assert.equal(silentLead(makeBuf(.1)),0,'all-silent head beyond 80ms cap is not skipped');
 assert.equal(silentLead(null),0);
 const ctx=fakeContext(Math.round(rate*.03));
 const a=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{hit:'./hit.mp3'}})};
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};
 }});
 a.addSounds({fire:{url:'https://example.test/fire.wav',volume:.2,priority:1}});
 await a.unlock();await a.loading;await a.sfxLoading;
 assert.equal(a.play('hit'),true);
 const shot=ctx.sources.at(-1).started[0];
 assert.equal(shot.length,2,'one-shot starts with offset');
 assert.ok(shot[1]>.027&&shot[1]<.030,'offset trims lead: '+shot[1]);
 assert.equal(a.loop('fire'),true);
 const loopStart=ctx.sources.at(-1).started[0];
 assert.equal(loopStart.length,1,'loop never skips start offset');
 a.dispose();
});

test('main.js wires recordings() dynamically for 0.4 only, leaving 0.3 unchanged',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/if\(versionRoute\.edition==='moonforest-0\.4'\)audio\.recordings=\(\)=>import\('\.\/v03\/sfx-new\.js'\)\.then\(file=>file\.recordings\(\)\);/);
});
