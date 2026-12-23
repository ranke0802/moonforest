// The music of Elena's turn (0.4, user 2026-12-24): the piece of the fight to come enters under the prayer and is the same playing
// voice when the fight begins: no cut, no second start, whatever the fight, the skip or the retry ask in between.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GameAudio} from '../src/game-audio.js';
import {setupBgm} from '../src/v03/bgm.js';

const gainNode=()=>({gain:{value:1,ramps:[],cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v,at){this.value=v;this.ramps.push([v,at]);},setTargetAtTime(v){this.value=v;}},connect(){},disconnect(){}});
const context=()=>({state:'running',currentTime:0,destination:{},sources:[],createGain:gainNode,
 createBufferSource(){const s={playbackRate:{value:1},connect(){},disconnect(){},start(...a){this.started=a;},stop(){this.stopped=true;}};this.sources.push(s);return s;},
 async decodeAudioData(){return {duration:70,length:70*32000,sampleRate:32000,numberOfChannels:2};},async resume(){},async suspend(){},async close(){this.state='closed';}});
const MANIFEST={sounds:{},music:Object.fromEntries(['boss','village','forest','cave','combat','elena_saint','elena_mourning'].map(k=>[k,{url:k+'.mp3',volume:.3}])),ambience:{}};
async function fight(){
 const ctx=context(),audio=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/assets/audio.json'),fetcher:async url=>String(url).endsWith('.json')?{ok:true,json:async()=>structuredClone(MANIFEST)}:{ok:true,arrayBuffer:async()=>new ArrayBuffer(4)}});
 setupBgm({addMusic:e=>audio.addMusic(e),setScoreMap:m=>audio.setScoreMap(m)});await audio.unlock();await audio.loading;audio.setEnvironment('warrior-v5');
 joined(audio,1);assert.equal(await settle(audio,'v03_elena_saint'),'v03_elena_saint');return {audio,ctx};
}
const foe=phase=>[{active:true,kind:'elena',engaged:true,phase,brain:{hp:10}}],rest=()=>new Promise(r=>setTimeout(r,5));
const joined=(audio,phase)=>{audio.setBossContext(foe(phase));audio.setCombat({active:true,boss:true});};
const settle=async(audio,key)=>{for(let i=0;i<80&&audio.music?.key!==key;i++)await rest();return audio.music?.key;};
const PIECE='v03_elena_mourning';

test('it enters inside the piece, under the prayer, and the fight takes over the same voice',async()=>{
 const {audio,ctx}=await fight();audio.takeMusic({fade:.9,next:'elena_mourning'});
 // The fight of the saint still counts as one: nothing brings a piece back while she turns.
 for(let i=0;i<5;i++){joined(audio,1);audio.setCombat({active:false});audio.selectBed();await rest();}
 assert.equal(audio.beds.desired.music,null);assert.equal(audio.musicWanted,false);
 audio.enterMusic('elena_mourning',{fade:3.6,offset:6.3});assert.equal(await settle(audio,PIECE),PIECE);
 const voice=audio.music,source=ctx.sources.at(-1),[lo,hi]=[source.loopStart,source.loopEnd];assert.ok(source.loop);assert.ok(Math.abs(source.started[1]-(lo+6.3%(hi-lo)))<1e-6,'where the piece is heard first: '+source.started);
 joined(audio,1);await rest();assert.equal(audio.music,voice,'the saint does not take it back');
 audio.giveMusicBack(false);audio.setCombat({active:false});await rest();assert.equal(audio.music,voice,'nothing in between');
 const started=ctx.sources.length;joined(audio,2);for(let i=0;i<5;i++){joined(audio,2);await rest();}
 assert.equal(audio.music,voice);assert.equal(ctx.sources.length,started,'no second start');assert.equal(audio.staged,null,'the fight has it');
 // The fight over: the place's own music, as always.
 audio.setBossContext([]);audio.setCombat({active:false});assert.equal(await settle(audio,'v03_cave'),'v03_cave');audio.dispose?.();
});

test('left in the middle, started again, or gone from the map: the music follows as if there had been no cut',async()=>{
 const {audio}=await fight();audio.takeMusic({next:'elena_mourning'});audio.giveMusicBack(true);assert.equal(await settle(audio,'v03_elena_saint'),'v03_elena_saint');
 audio.takeMusic({});audio.enterMusic('elena_mourning',{fade:1,offset:8});assert.equal(await settle(audio,PIECE),PIECE);audio.setEnvironment('warrior-v3');assert.equal(await settle(audio,'v03_village'),'v03_village');
 // A retry straight into the second phase starts the piece at its beginning: the entry point was for the cut only.
 audio.setEnvironment('warrior-v5');joined(audio,2);assert.equal(await settle(audio,PIECE),PIECE);assert.equal(audio.staged,null);
 // Muted music (chapter 2) stays muted.
 audio.setQuiet(true);audio.takeMusic({});audio.enterMusic('elena_mourning',{});assert.equal(audio.beds.desired.music,null);audio.dispose?.();
});
