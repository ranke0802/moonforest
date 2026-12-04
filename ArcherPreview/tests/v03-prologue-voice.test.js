// 2026-12-02 17:14 user: "프롤로그 일어버전 … 대사창 나오는거에 맞게 … 화면터치해서 대사가 빨리 나오면 자연스럽게 그 다음 대사 …
// 건너뛰기 누르면 멈추고 … 크기 줄여서".
import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync,readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {GameAudio} from '../src/game-audio.js';
import {createOpening,DREAM_BEATS,INTRO,VOICE_DELAY_S,VOICE_TAIL_MS} from '../src/v03/opening.js';
import {createTypewriter} from '../src/v03/typewriter.js';
import {PROLOGUE_VOICE,VOICE_FADE_S,createPrologueVoice} from '../src/v03/prologue-voice.js';
import {SPEECH_MODE_KEY,setupSpeechMode,speechMode,setSpeechMode,mountSpeechSettings} from '../src/v03/speech-mode.js';

const tick=()=>new Promise(r=>setImmediate(r));
function manualClock(){
 let time=0,queue=[],seq=0;
 return {now:()=>time,schedule:(fn,ms)=>{const id=++seq;queue.push({id,at:time+ms,fn});return id;},cancel:id=>{queue=queue.filter(j=>j.id!==id);},
  advance(ms){const end=time+ms;for(;;){queue.sort((a,b)=>a.at-b.at);const j=queue[0];if(!j||j.at>end)break;queue.shift();time=j.at;j.fn();}time=end;}};
}
// A narration that records what the opening asks of it. length(key): ms a line takes (0: no line).
function fakeVoice(c,length=()=>1500){
 const calls=[];
 return {calls,prepare(){calls.push(['prepare']);return Promise.resolve(true);},seconds:key=>length(key)/1000,
  play(key,delay){calls.push(['play',key,delay,c.now()]);const ms=length(key);return ms?delay*1000+ms:0;},
  stop(fade){calls.push(['stop',fade,c.now()]);},release(){calls.push(['release']);}};
}
function stage(length){
 const {document,window}=parseHTML('<html><body></body></html>'),c=manualClock(),pending=[],mute={on:false},voice=fakeVoice(c,length);
 const tw=createTypewriter({doc:document,enabled:()=>true,...c});
 const opening=createOpening({doc:document,blip:null,voice,mute,typewriter:tw,typing:()=>true,now:c.now,trusted:()=>true,wait:()=>new Promise(r=>{pending.push(r);})});
 const line=document.querySelector('.v03-opening-line'),layer=line.parentNode,skip=document.querySelector('.v03-opening-skip');
 const until=async(cond,max=6000)=>{let n=0;while(!cond()&&n<max){pending.shift()?.();c.advance(100);n++;await tick();}return cond();};
 const said=key=>voice.calls.find(row=>row[0]==='play'&&row[1]===key);
 const tap=()=>layer.dispatchEvent(new window.Event('click'));
 return {document,window,c,pending,tw,opening,line,layer,skip,voice,mute,until,said,tap};
}
const KEYS=[...INTRO.lines.map(row=>row.key),...DREAM_BEATS.map(beat=>beat.key)];

test('each caption asks for its line as it starts, in order, and the dots stay quiet while it is read',async()=>{
 const s=stage(),played=s.opening.play();
 assert.ok(await s.until(()=>s.said(KEYS[0])),'the first caption is read');
 assert.deepEqual(s.voice.calls[0],['prepare']);assert.equal(s.said(KEYS[0])[2],VOICE_DELAY_S);assert.equal(s.mute.on,true);
 let done=false;played.then(()=>{done=true;});assert.ok(await s.until(()=>done,20000));
 assert.equal(await played,'done');
 assert.deepEqual(s.voice.calls.filter(row=>row[0]==='play').map(row=>row[1]),KEYS,'seven captions, seven lines');
 assert.equal(s.voice.calls.some(row=>row[0]==='stop'),false,'nothing is cut when the player only reads');
 assert.equal(s.voice.calls.at(-1)[0],'release');assert.equal(s.mute.on,false);
});

test('the first tap shows the whole caption and the line goes on; the second passes it: the line stops and the next is read',async()=>{
 const s=stage(()=>4000);s.opening.play();
 assert.ok(await s.until(()=>s.said(KEYS[0])&&s.tw.typing));
 s.c.advance(1500);s.tap();assert.equal(s.tw.typing,false,'the caption is whole');
 assert.equal(s.voice.calls.some(row=>row[0]==='stop'),false,'the line is still being read');
 s.c.advance(1500);s.tap();
 assert.ok(await s.until(()=>s.said(KEYS[1])),'the next caption is read');
 const order=s.voice.calls.map(row=>row[0]+':'+(row[0]==='play'?row[1]:''));
 assert.ok(order.indexOf('stop:')>order.indexOf('play:'+KEYS[0])&&order.indexOf('stop:')<order.indexOf('play:'+KEYS[1]),'stopped between the two');
 assert.equal(s.voice.calls.find(row=>row[0]==='stop')[1],undefined,'with the narration\'s own short fade');
 s.opening.cancel();
});

test('a caption waits for a line that is longer than its own hold',async()=>{
 const long=DREAM_BEATS[0].key,s=stage(key=>key===long?12000:800);s.opening.play();
 assert.ok(await s.until(()=>s.said(DREAM_BEATS[1].key),20000));
 const gap=s.said(DREAM_BEATS[1].key)[3]-s.said(long)[3];
 assert.ok(gap>=VOICE_DELAY_S*1000+12000+VOICE_TAIL_MS,'the next caption came '+gap+' ms later');
 assert.equal(s.voice.calls.some(row=>row[0]==='stop'),false);
 s.opening.cancel();
});

// 17:36 user: "건너뛰어도 마지막 문구는 들리게".
test('a skip stops the line being read; of the rest only the last words are read, and the dream waits for them',async()=>{
 const last=DREAM_BEATS.at(-1).key,s=stage(key=>key===last?5000:1500),played=s.opening.play();
 assert.ok(await s.until(()=>s.said(KEYS[1])));
 const before=s.voice.calls.length;s.skip.dispatchEvent(new s.window.Event('click'));
 assert.equal(s.voice.calls[before][0],'stop','stopped at the press');
 let done=false;played.then(()=>{done=true;});assert.ok(await s.until(()=>done,20000));assert.equal(await played,'skipped');
 const after=s.voice.calls.slice(before).filter(row=>row[0]==='play');assert.deepEqual(after.map(row=>row[1]),[last],'only the last words after the skip');
 const released=s.c.now();assert.ok(released-after[0][3]>=VOICE_DELAY_S*1000+5000+VOICE_TAIL_MS-200,'the dream ended '+(released-after[0][3])+' ms after they began');
 assert.equal(s.mute.on,false);assert.equal(s.voice.calls.at(-1)[0],'release');
});

test('a skip during the last words lets their line finish',async()=>{
 const last=DREAM_BEATS.at(-1).key,s=stage(),played=s.opening.play();
 assert.ok(await s.until(()=>s.said(last),20000));
 const before=s.voice.calls.length;s.skip.dispatchEvent(new s.window.Event('click'));
 let done=false;played.then(()=>{done=true;});assert.ok(await s.until(()=>done,20000));
 assert.equal(s.voice.calls.slice(before).some(row=>row[0]==='stop'),false);
});

test('leaving the dream ends the narration: cover stops it, cancel releases it',()=>{
 const s=stage();s.opening.cover();assert.deepEqual(s.voice.calls.at(-1).slice(0,2),['stop',0]);
 s.opening.cancel();assert.deepEqual(s.voice.calls.slice(-2).map(row=>row[0]),['stop','release']);
});

test('a language without a recording is read in Japanese from one fetch; a line is a window of one decoded file',async()=>{
 let lang='ko',time=0;const asked=[],clips=[];
 const api={decodeClip:async url=>{asked.push(url);return {duration:31.5};},playClip:(buffer,options)=>{const clip={options,stopped:null,stop(fade){this.stopped=fade;}};clips.push(clip);return clip;}};
 const voice=createPrologueVoice({api,lang:()=>lang,now:()=>time});
 // Korean has no recording: the Japanese one is fetched once and stays through a change to English and to Japanese.
 const first=voice.prepare(),again=voice.prepare();assert.equal(first,again,'one fetch while it loads');assert.equal(await first,true);assert.deepEqual(asked,[PROLOGUE_VOICE.ja.url]);
 assert.equal(voice.ready,true);assert.equal(voice.seconds('opening.0'),PROLOGUE_VOICE.ja.lines['opening.0'][1]);
 for(const next of ['en','vi','zh','ja']){lang=next;assert.equal(voice.ready,true,next);assert.equal(await voice.prepare(),true);}
 assert.equal(asked.length,1,'the same buffer for every language');
 const [offset,seconds]=PROLOGUE_VOICE.ja.lines['opening.0'];
 assert.equal(voice.seconds('opening.0'),seconds);assert.equal(voice.play('opening.0',.3),(.3+seconds)*1000);
 assert.deepEqual(clips[0].options,{kind:'sfx',volume:1,offset,duration:seconds,delay:.3});
 time=1000;assert.equal(voice.leftMs(),(.3+seconds)*1000-1000);
 voice.stop();assert.equal(clips[0].stopped,VOICE_FADE_S);assert.equal(voice.leftMs(),0);
 voice.play('opening.1');voice.play('opening.2');assert.equal(clips[1].stopped,0,'a new line ends the one before at once');
 assert.equal(voice.play('opening.tapLead'),0,'no recording for the tap-to-begin sentence');
 lang='en';assert.equal(voice.play('opening.0'),(PROLOGUE_VOICE.ja.lines['opening.0'][2])*1000,'another language: the same recording');assert.equal(await voice.prepare(),true);assert.equal(voice.ready,true);
 lang='ja';assert.equal(await voice.prepare(),true);
 // The last words say less than their window lasts: what rings after them is not waited for, and release() lets it ring.
 const [,window4,said4]=PROLOGUE_VOICE.ja.lines['opening.4'];assert.ok(said4<window4-1);assert.equal(voice.play('opening.4',.3),(.3+said4)*1000);assert.equal(clips.at(-1).options.duration,window4);
 voice.release();assert.equal(clips.at(-1).stopped,null,'a line that is ringing out is not cut');assert.equal(voice.ready,false);assert.equal(voice.play('opening.0'),0);
 voice.stop(0);assert.equal(clips.at(-1).stopped,0,'leaving the dream still ends it');
});

// 17:37 user: "음성을 할지 도트음을 할지 설정에서 옵션으로".
test('voice or dots is the player\'s choice: with dots nothing is fetched or read, and the choice is kept',async()=>{
 const map=new Map(),store={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v))};
 assert.equal(setupSpeechMode({store}),'voice');
 const asked=[],api={decodeClip:async url=>{asked.push(url);return {duration:34};},playClip:()=>({stop(){}})};
 const voice=createPrologueVoice({api,lang:()=>'ja'});
 assert.equal(setSpeechMode('dots'),'dots');assert.equal(map.get(SPEECH_MODE_KEY),'dots');
 assert.equal(await voice.prepare(),false);assert.equal(asked.length,0);assert.equal(voice.play('opening.0'),0);assert.equal(voice.seconds('opening.0'),0);
 setSpeechMode('voice');assert.equal(await voice.prepare(),true);assert.ok(voice.play('opening.0')>0);
 setSpeechMode('dots');assert.equal(voice.play('opening.1'),0,'switched while decoded: silent at once');
 assert.equal(setupSpeechMode({store}),'dots','read again on the next visit');setSpeechMode('nonsense');assert.equal(speechMode(),'voice');
 const {document}=parseHTML('<div id="host"><details id="v03-audio-settings"><div class="settings-section-body"></div></details></div>'),host=document.getElementById('host');
 assert.ok(mountSpeechSettings({doc:document,host,t:k=>k}));assert.equal(mountSpeechSettings({doc:document,host,t:k=>k}),null,'mounted once');
 const select=host.querySelector('[data-speech-mode]');assert.equal(select.value,'voice');assert.equal(host.querySelector('.mf-a11y-note').textContent,'settings.speechNote');
 for(const option of select.options)option.selected=option.value==='dots';select.dispatchEvent(new document.defaultView.Event('change'));assert.equal(speechMode(),'dots');
 setSpeechMode('voice');
});

test('the Japanese file is small and its seven windows do not overlap',()=>{
 const size=statSync(new URL(PROLOGUE_VOICE.ja.url)).size;assert.ok(size<330_000,size+' bytes');
 const keys=[...INTRO.lines.map(row=>row.key),...DREAM_BEATS.map(beat=>beat.key)];assert.deepEqual(Object.keys(PROLOGUE_VOICE.ja.lines),keys);
 let end=0;for(const key of keys){const [offset,seconds]=PROLOGUE_VOICE.ja.lines[key];assert.ok(offset>=end+.09,key+' starts in silence');assert.ok(seconds>.5);end=offset+seconds;}
 assert.ok(end<35.5);
});

test('a clip plays a part of its buffer through the effects gain and can be faded out',async()=>{
 const gainNode=()=>({gain:{value:1,ramp:null,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v,at){this.ramp=[v,at];},setTargetAtTime(v){this.value=v;}},to:null,connect(target){this.to=target;},disconnect(){this.to=null;}});
 const ctx={state:'running',currentTime:0,destination:{},sources:[],createGain:gainNode,
  createBufferSource(){const s={playbackRate:{value:1},started:null,stopAt:null,connect(t){this.to=t;},disconnect(){},start(...a){this.started=a;},stop(at){this.stopAt=at??'now';}};this.sources.push(s);return s;},
  async decodeAudioData(){return {duration:31.5};},async resume(){},async suspend(){},async close(){}};
 const audio=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>String(url).endsWith('.json')?{ok:true,json:async()=>({sounds:{},music:{},ambience:{}})}:{ok:true,arrayBuffer:async()=>new ArrayBuffer(4)}});
 await audio.unlock();await audio.loading;
 const buffer=await audio.decodeClip('https://example.test/voice.mp3');assert.ok(buffer);assert.equal(audio.buffers.size,0,'the game keeps no copy');
 const clip=audio.playClip(buffer,{offset:7.73,duration:6.52,delay:.3});assert.ok(clip);
 const source=ctx.sources.at(-1);assert.deepEqual(source.started,[.3,7.73,6.52]);assert.equal(clip.gain.to,audio.bus('sfx'));assert.ok(audio.voices.has(clip));
 ctx.currentTime=2;clip.stop(.18);assert.deepEqual(clip.gain.gain.ramp,[0,2.18]);assert.equal(source.stopAt,2.18);source.onended();assert.equal(audio.voices.has(clip),false);
 const early=audio.playClip(buffer,{delay:.3});early.stop(.18);assert.equal(audio.voices.has(early),false,'a line that had not begun is dropped at once');
 const third=audio.playClip(buffer,{});audio.stopVoices();assert.equal(audio.voices.has(third),false);
 audio.setSfxMuted(true);assert.equal(audio.playClip(buffer,{}),null);
 audio.dispose?.();
});

test('boot gives the opening its narration, decodes it at the title and drops it when play starts',()=>{
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(boot,/createOpening\(\{doc,wait,flat:appleTouch,voice:prologueVoice,/);assert.match(boot,/setupSpeechMode\(\{store:prefs\}\)/);assert.match(boot,/mountSpeechSettings\(\{doc,host,t\}\)/);assert.match(boot,/void prologueVoice\.prepare\(\)/);assert.match(boot,/if\(value==='play'\)prologueVoice\.release\(\)/);
 assert.match(main,/decodeClip:url=>audio\?\.decodeClip\?\.\(url\)/);assert.match(main,/playClip:\(buffer,options\)=>audio\?\.playClip\?\.\(buffer,options\)/);
});
