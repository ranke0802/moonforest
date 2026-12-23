import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {GameAudio} from '../src/game-audio.js';
import {V03_MUSIC,V03_SCORE_MAP,V03_SCREEN_SCORE,setupBgm,screenScore} from '../src/v03/bgm.js';

// 2026-12-02 (user): the uploaded tracks are the game's music; bosses other than Elena use the combat track; the files
// loop without a gap. 2026-12-22: 0.4 has no choice of the earlier music any more, whatever was saved before.
const gainNode=()=>({gain:{value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;}},to:null,connect(target){this.to=target;},disconnect(){this.to=null;}});
const fakeContext=()=>({state:'running',currentTime:0,destination:{name:'out'},sources:[],gains:[],
 createGain(){const g=gainNode();this.gains.push(g);return g;},
 createBufferSource(){const s={playbackRate:{value:1},to:null,started:null,connect(t){this.to=t;},disconnect(){},start(...a){this.started=a;},stop(){}};this.sources.push(s);return s;},
 async decodeAudioData(){return {duration:70,length:70*32000,sampleRate:32000,numberOfChannels:2};},async resume(){this.state='running';},async suspend(){},async close(){this.state='closed';}});
const store=()=>{const map=new Map();return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
const MANIFEST={sounds:{},music:Object.fromEntries(['boss','village','forest','cave','combat','elena_saint','elena_mourning'].map(k=>[k,{url:k+'.mp3',volume:.3}])),ambience:{}};
async function game({fail=()=>false}={}){
 const ctx=fakeContext(),asked=[];
 const audio=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/assets/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('.json'))return {ok:true,json:async()=>structuredClone(MANIFEST)};
  asked.push(String(url));if(fail(String(url)))return {ok:false};return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
 }});
 const api={addMusic:e=>audio.addMusic(e),setScoreMap:m=>audio.setScoreMap(m)};
 return {audio,ctx,asked,api};
}
const settle=async(audio,key)=>{for(let i=0;i<80&&audio.music?.key!==key;i++)await new Promise(r=>setTimeout(r,5));return audio.music?.key;};
const elena=phase=>[{active:true,kind:'elena',engaged:true,phase,brain:{hp:10}}],bear=[{active:true,kind:'bear',brain:{hp:10}}];

test('the new tracks are the default for every map, combat, bosses and both Elena phases',async()=>{
 const {audio,api}=await game();setupBgm(api);
 await audio.unlock();await audio.loading;
 for(const [character,key] of [['warrior-plains','v03_plains'],['warrior-v3','v03_village'],['warrior-v4','v03_forest'],['warrior-v5','v03_cave']]){
  audio.setEnvironment(character);assert.equal(await settle(audio,key),key,character);
 }
 audio.setCombat({active:true});assert.equal(await settle(audio,'v03_combat'),'v03_combat');
 // A boss that is not Elena keeps the combat track, and the voice is not restarted.
 const voice=audio.music;audio.setBossContext(bear);audio.setCombat({active:true,boss:true});
 assert.equal(audio.beds.desired.music,'v03_combat');assert.equal(audio.music,voice,'the combat track goes on without a restart');
 audio.setBossContext(elena(1));assert.equal(await settle(audio,'v03_elena_saint'),'v03_elena_saint');
 audio.setBossContext(elena(2));assert.equal(await settle(audio,'v03_elena_mourning'),'v03_elena_mourning');
 audio.dispose?.();
});

test('a choice of the earlier music saved before is not followed, and is left for the 0.3 page',async t=>{
 const prefs=store();prefs.setItem('moonforest:bgm-set:v1','classic');const before=globalThis.localStorage;
 Object.defineProperty(globalThis,'localStorage',{value:prefs,configurable:true,writable:true});
 t.after(()=>{if(before===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',{value:before,configurable:true,writable:true});});
 const {audio,api}=await game();setupBgm(api);
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-plains');assert.equal(await settle(audio,'v03_plains'),'v03_plains');
 audio.setCombat({active:true,boss:true});assert.equal(await settle(audio,'v03_combat'),'v03_combat');
 assert.equal(screenScore('title'),'v03_elena_saint');assert.equal(prefs.getItem('moonforest:bgm-set:v1'),'classic','0.3 reads the same key');
 // No row and no words of the option are left on 0.4.
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');assert.doesNotMatch(boot,/mountBgmSettings|bgm-set/);
 for(const lang of ['ko','en','ja','vi','zh'])assert.deepEqual(Object.keys((await import(`../src/v03/locales/${lang}.js`)).default.ui).filter(key=>key.startsWith('settings.bgm')),[],lang);
 audio.dispose?.();
});

test('a screen score is played as asked (the title keeps its track), and the map music returns mapped',async()=>{
 const {audio,api}=await game();setupBgm(api);
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v3');
 audio.setScore('elena_saint');assert.equal(await settle(audio,'elena_saint'),'elena_saint');
 audio.setScore(null);assert.equal(await settle(audio,'v03_village'),'v03_village');
 audio.dispose?.();
});

test('the prologue has its own track: intro once, then the loop; the title plays the new saint\'s theme',async()=>{
 const {audio,api}=await game();setupBgm(api);
 assert.equal(screenScore('opening'),'v03_prologue');assert.equal(screenScore('play'),null);
 // 21:53 user: the title, its download screen and the resume screen play the new saint's theme.
 for(const name of ['boot','title','resume'])assert.equal(screenScore(name),'v03_elena_saint',name);
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-plains');
 audio.setScore(screenScore('opening'));assert.equal(await settle(audio,'v03_prologue'),'v03_prologue');
 const source=audio.music.source,[start,end]=V03_MUSIC.v03_prologue.loop;assert.deepEqual(source.started,[0,0],'the opening 8 s play once');assert.equal(source.loopStart,start);assert.equal(source.loopEnd,end);
 audio.setScore(null);assert.equal(await settle(audio,'v03_plains'),'v03_plains');
 audio.dispose?.();
});

test('a track that cannot be fetched falls back to the manifest music',async()=>{
 const {audio,api}=await game({fail:url=>url.includes('forest')&&!url.endsWith('/assets/forest.mp3')});setupBgm(api);
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v4');
 assert.equal(await settle(audio,'forest'),'forest');
 audio.dispose?.();
});

test('a looped track plays between its loop points through the music gain',async()=>{
 const {audio,ctx,api}=await game();setupBgm(api);
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v4');await settle(audio,'v03_forest');
 const voice=audio.music,[start,end]=V03_MUSIC.v03_forest.loop;
 assert.equal(voice.source.loop,true);assert.equal(voice.source.loopStart,start);assert.equal(voice.source.loopEnd,end);assert.deepEqual(voice.source.started,[0,start]);
 // Between the two stands a bed's duck gain (audio-beds.js).
 assert.equal(voice.duckGain.to,audio.bus('music'),'the settings can switch it off (audio.bus)');assert.equal(voice.gain.to,voice.duckGain);
 audio.dispose?.();
});

test('every track is a small file with a loop inside it, and every mapped key exists',()=>{
 let total=0;
 for(const [name,entry] of Object.entries(V03_MUSIC)){
  const size=statSync(new URL(entry.url)).size;total+=size;
  assert.ok(size<(entry.intro?1_600_000:800_000),name+' is small');assert.ok(entry.loop[0]>=.2&&entry.loop[1]-entry.loop[0]>=20,name+' loops at least 20 s with a margin before it');
  assert.ok(entry.decodedBytes/8/32000>=entry.loop[1]+.2,name+' has a margin after the loop');assert.ok(entry.volume>.1&&entry.volume<.4);
 }
 assert.ok(total<6_000_000,'eight tracks under 6 MB ('+total+')');
 for(const to of [...Object.values(V03_SCORE_MAP),...Object.values(V03_SCREEN_SCORE)])assert.ok(V03_MUSIC[to],to);
 assert.equal(V03_SCORE_MAP.boss,V03_SCORE_MAP.combat);
});

test('boot registers the music before play; main hands both calls to the audio',()=>{
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(boot,/setupBgm\(api\);/);assert.match(boot,/api\.setScore\?\.\(scoreOf\(value\)\)/);assert.match(boot,/prefetchScore\?\.\(scoreOf\('opening'\)\)/);
 assert.match(main,/addMusic:entries=>audio\?\.addMusic\?\.\(entries\),setScoreMap:map=>audio\?\.setScoreMap\?\.\(map\)/);
});
