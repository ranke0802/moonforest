import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameAudio} from '../src/game-audio.js';
import {setupBgm} from '../src/v03/bgm.js';

// 2026-12-02 (user): "튜토리얼에서 늑대 습격부터 일반 전투 음악". The story holds the battle music from the wolf's alert;
// the fight's own combat state takes it over, and the map music comes back after it.
const gainNode=()=>({gain:{value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;}},to:null,connect(target){this.to=target;},disconnect(){this.to=null;}});
const fakeContext=()=>({state:'running',currentTime:0,destination:{name:'out'},sources:[],gains:[],
 createGain(){const g=gainNode();this.gains.push(g);return g;},
 createBufferSource(){const s={playbackRate:{value:1},to:null,started:null,connect(t){this.to=t;},disconnect(){},start(...a){this.started=a;},stop(){}};this.sources.push(s);return s;},
 async decodeAudioData(){return {duration:70,length:70*32000,sampleRate:32000,numberOfChannels:2};},async resume(){this.state='running';},async suspend(){},async close(){this.state='closed';}});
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

test('a held combat plays the game\'s combat track and hands over to the fight',async()=>{
 const {audio,api}=await game();setupBgm(api);
 await audio.unlock();await audio.loading;audio.setEnvironment('warrior-plains');assert.equal(await settle(audio,'v03_plains'),'v03_plains');
 audio.holdCombat(true);assert.equal(await settle(audio,'v03_combat'),'v03_combat');
 const voice=audio.music;audio.setCombat({active:true});assert.equal(audio.combatHeld,false,'the fight takes over');
 assert.equal(audio.music,voice,'no restart at the hand-over');
 audio.setCombat({});assert.equal(await settle(audio,'v03_plains'),'v03_plains','the map music after the fight');
 audio.holdCombat(true);await settle(audio,'v03_combat');audio.holdCombat(false);assert.equal(await settle(audio,'v03_plains'),'v03_plains','released without a fight');
 audio.holdCombat(true);audio.setEnvironment('warrior-v3');assert.equal(audio.combatHeld,false,'a new map drops the hold');assert.equal(await settle(audio,'v03_village'),'v03_village');
 audio.dispose?.();
});

test('the story holds the music from the alert and lets go when no foe is left alive or the story ends',()=>{
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 // 2026-12-22: the driver sees the Witch of Grief first (shot 3), and the wolf breaks out in shot 4: the music comes with the wolf,
 // as before. Whoever skips the scene (scene-skip.js) is in the fight, with its music.
 assert.match(story,/if\(shot===4\)\{[^\n]*cueCombat\(true\);\}/);assert.doesNotMatch(story,/if\(shot===[0-3]\)[^\n]*cueCombat/);
 assert.match(story,/function skipScene\(\)\{[^}]*?cueCombat\(true\);/);
 assert.match(story,/if\(foe\.active&&foe\.brain\?\.hp>0\)living=true;\}\s*if\(combatCue&&!living\)cueCombat\(false\);/);
 assert.match(story,/dispose\(\)\{if\(disposed\)return;cueCombat\(false\);/);
 assert.match(main,/holdCombatMusic:on=>audio\?\.holdCombat\?\.\(on\)/);
});
