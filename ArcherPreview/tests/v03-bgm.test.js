import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {GameAudio} from '../src/game-audio.js';
import {BGM_SET_KEY,V03_MUSIC,V03_SCORE_MAP,V03_SCREEN_SCORE,setupBgm,setBgmSet,bgmSet,mountBgmSettings,screenScore} from '../src/v03/bgm.js';

// 2026-12-02 (user): the seven uploaded tracks are the default music; "이전 음악" in the settings plays the earlier music;
// bosses other than Elena use the combat track; the files loop without a gap.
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
 const {audio,api}=await game();setupBgm({store:store(),api});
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

test('the earlier music comes back with the setting, at once and on the next visit; the choice is kept',async()=>{
 const {audio,api}=await game(),prefs=store();setupBgm({store:prefs,api});
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-plains');assert.equal(await settle(audio,'v03_plains'),'v03_plains');
 assert.equal(setBgmSet('classic'),'classic');assert.equal(prefs.getItem(BGM_SET_KEY),'classic');
 assert.equal(await settle(audio,'village'),'village','the plains play the village music of the manifest again');
 audio.setCombat({active:true,boss:true});assert.equal(await settle(audio,'boss'),'boss');
 audio.setCombat({});setBgmSet('new');assert.equal(await settle(audio,'v03_plains'),'v03_plains');
 // A new visit reads the kept choice.
 prefs.setItem(BGM_SET_KEY,'classic');const next=await game();setupBgm({store:prefs,api:next.api});assert.equal(bgmSet(),'classic');
 await next.audio.unlock();await next.audio.loading;next.audio.setEnvironment('warrior-v5');assert.equal(await settle(next.audio,'cave'),'cave');
 audio.dispose?.();next.audio.dispose?.();
});

test('a screen score is played as asked (the title keeps its track), and the map music returns mapped',async()=>{
 const {audio,api}=await game();setupBgm({store:store(),api});
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v3');
 audio.setScore('elena_saint');assert.equal(await settle(audio,'elena_saint'),'elena_saint');
 audio.setScore(null);assert.equal(await settle(audio,'v03_village'),'v03_village');
 audio.dispose?.();
});

test('the prologue has its own track: intro once, then the loop; the title plays the new saint\'s theme; the earlier ones with the setting',async()=>{
 const {audio,api}=await game(),changes=[];setupBgm({store:store(),api,onChange:set=>{changes.push(set);audio.setScore(screenScore('opening','forest'));}});
 assert.equal(screenScore('opening','forest'),'v03_prologue');assert.equal(screenScore('play',null),null);
 // 21:53 user: the title, its download screen and the resume screen play the new saint's theme; the earlier one with the setting.
 for(const name of ['boot','title','resume'])assert.equal(screenScore(name,'elena_saint'),'v03_elena_saint',name);
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-plains');
 audio.setScore(screenScore('opening','forest'));assert.equal(await settle(audio,'v03_prologue'),'v03_prologue');
 const source=audio.music.source,[start,end]=V03_MUSIC.v03_prologue.loop;assert.deepEqual(source.started,[0,0],'the opening 8 s play once');assert.equal(source.loopStart,start);assert.equal(source.loopEnd,end);
 setBgmSet('classic');assert.deepEqual(changes,['classic']);assert.equal(screenScore('opening','forest'),'forest');assert.equal(screenScore('title','elena_saint'),'elena_saint');assert.equal(await settle(audio,'forest'),'forest');
 setBgmSet('new');assert.equal(await settle(audio,'v03_prologue'),'v03_prologue');
 audio.setScore(null);assert.equal(await settle(audio,'v03_plains'),'v03_plains');
 audio.dispose?.();
});

test('a track that cannot be fetched falls back to the manifest music',async()=>{
 const {audio,api}=await game({fail:url=>url.includes('forest')&&!url.endsWith('/assets/forest.mp3')});setupBgm({store:store(),api});
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v4');
 assert.equal(await settle(audio,'forest'),'forest');
 audio.dispose?.();
});

test('a looped track plays between its loop points through the music gain; manifest music loops whole',async()=>{
 const {audio,ctx,api}=await game();setupBgm({store:store(),api});
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v4');await settle(audio,'v03_forest');
 const voice=audio.music,[start,end]=V03_MUSIC.v03_forest.loop;
 assert.equal(voice.source.loop,true);assert.equal(voice.source.loopStart,start);assert.equal(voice.source.loopEnd,end);assert.deepEqual(voice.source.started,[0,start]);
 assert.equal(voice.gain.to,audio.bus('music'),'the settings can switch it off (audio.bus)');
 setBgmSet('classic');await settle(audio,'forest');assert.equal(audio.music.source.loopStart,undefined);assert.deepEqual(audio.music.source.started,[]);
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

test('the setting sits in the sound group and changes the set',()=>{
 const {document}=parseHTML('<div id="host"><details id="v03-audio-settings"><div class="settings-section-body"></div></details></div>');
 const host=document.getElementById('host'),calls=[];setupBgm({store:store(),api:{addMusic(){},setScoreMap:m=>calls.push(m)}});
 const row=mountBgmSettings({doc:document,host,t:k=>k});assert.ok(row);assert.equal(mountBgmSettings({doc:document,host,t:k=>k}),null,'mounted once');
 const select=host.querySelector('[data-bgm-set]');assert.equal(select.value,'new');assert.equal(select.options.length,2);
 for(const option of select.options)option.selected=option.value==='classic';select.dispatchEvent(new document.defaultView.Event('change'));
 assert.equal(bgmSet(),'classic');assert.equal(calls.at(-1),null);
 setBgmSet('new');assert.equal(calls.at(-1),V03_SCORE_MAP);
});

test('boot registers the music before play and mounts the row; main hands both calls to the audio',()=>{
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(boot,/setupBgm\(\{store:prefs,api,onChange:/);assert.match(boot,/api\.setScore\?\.\(scoreOf\(value\)\)/);assert.match(boot,/prefetchScore\?\.\(scoreOf\('opening'\)\)/);assert.match(boot,/mountAudioSettings\(\{doc,host,t\}\);mountBgmSettings\(\{doc,host,t\}\)/);assert.match(boot,/bgm\.dispose\(\)/);
 assert.match(main,/addMusic:entries=>audio\?\.addMusic\?\.\(entries\),setScoreMap:map=>audio\?\.setScoreMap\?\.\(map\)/);
});
