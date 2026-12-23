import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {GameAudio} from '../src/game-audio.js';
import {AUDIO_MIX_KEY,setupAudioMix,setAudioMix,audioMix,audible,mountAudioSettings} from '../src/v03/audio-mix.js';

// 2026-12-02 (user): "설정에 소리 켜고 끔 추가해줘. 배경음 효과음등 구분해서".
const gainNode=()=>({gain:{value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;}},to:null,connect(target){this.to=target;},disconnect(){this.to=null;}});
const fakeContext=()=>({state:'running',currentTime:0,destination:{name:'out'},sources:[],gains:[],
 createGain(){const g=gainNode();this.gains.push(g);return g;},
 createBufferSource(){const s={playbackRate:{value:1},to:null,connect(t){this.to=t;},disconnect(){},start(){},stop(){}};this.sources.push(s);return s;},
 async decodeAudioData(){return {duration:.2};},async resume(){this.state='running';},async suspend(){},async close(){this.state='closed';}});
const store=()=>{const map=new Map();return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};

test('music, ambience and effects each go through their own gain under the master; a switch is one gain',async()=>{
 const ctx=fakeContext();
 const audio=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('.json'))return {ok:true,json:async()=>({sounds:{slash:'slash.wav'},music:{village:{url:'v.mp3',volume:.3}},ambience:{wind:{url:'w.ogg',volume:.2}}})};
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
 }});
 await audio.unlock();await audio.loading;
 for(const kind of ['music','ambience','sfx'])assert.equal(audio.bus(kind).to,audio.master,kind+' bus feeds the master');
 assert.ok(audio.play('slash'));const effectGain=ctx.gains.find(g=>g.to===audio.bus('sfx'));assert.ok(effectGain,'an effect voice goes through the effects bus');
 audio.beds.request('ambience','wind');for(let i=0;i<20&&!audio.beds.voices.size;i++)await new Promise(r=>setTimeout(r,5));assert.ok(audio.beds.voices.size>0,'the ambience bed plays');
 // Between the two stands a bed's duck gain (audio-beds.js).
 for(const voice of audio.beds.voices){let node=voice.gain;while(node.to&&node.to!==audio.bus(voice.channel)&&node.to!==audio.master)node=node.to;assert.equal(node.to,audio.bus(voice.channel),voice.channel+' bed goes through its bus');}
 audio.setMix({sfx:false});assert.equal(audio.bus('sfx').gain.value,0);assert.equal(audio.bus('music').gain.value,1);assert.equal(audio.master.gain.value,.75);
 audio.setMix({all:false});assert.equal(audio.master.gain.value,0);
 audio.setMix({all:true,sfx:true});assert.equal(audio.master.gain.value,.75);assert.equal(audio.bus('sfx').gain.value,1);
 audio.dispose();
});

test('the choice is kept, applied at once and on change, and the settings group shows four switches',()=>{
 const storage=store();storage.setItem(AUDIO_MIX_KEY,JSON.stringify({music:false}));
 const applied=[];const mix=setupAudioMix({store:storage,apply:value=>applied.push(value)});
 assert.deepEqual(applied.at(-1),{all:true,music:false,ambience:true,sfx:true},'a saved choice applies on start');
 assert.equal(audible('music'),false);assert.equal(audible('sfx'),true);
 const {document}=parseHTML('<html><body><div class="settings-sections"></div></body></html>'),host=document.querySelector('.settings-sections');
 const group=mountAudioSettings({doc:document,host,t:key=>key});
 const boxes=[...host.querySelectorAll('input[data-audio]')];assert.deepEqual(boxes.map(b=>b.dataset.audio),['all','music','ambience','sfx']);
 assert.deepEqual(boxes.map(b=>b.checked),[true,false,true,true]);
 const sfx=boxes[3];sfx.checked=false;sfx.dispatchEvent(new document.defaultView.Event('change'));
 assert.equal(audible('sfx'),false,'the dialogue blips read this too');assert.deepEqual(JSON.parse(storage.getItem(AUDIO_MIX_KEY)).sfx,false);
 assert.equal(applied.at(-1).sfx,false);
 const all=boxes[0];all.checked=false;all.dispatchEvent(new document.defaultView.Event('change'));
 assert.equal(audible('music'),false);assert.ok(boxes.slice(1).every(b=>b.disabled),'the kinds wait while all sound is off');
 setAudioMix({all:true,music:true,sfx:true});assert.deepEqual(audioMix(),{all:true,music:true,ambience:true,sfx:true});
 assert.ok(boxes.every(b=>b.checked&&!b.disabled));
 group.dispose();mix.dispose();const before=applied.length;setAudioMix({music:false});assert.equal(applied.length,before,'released listeners are not called');
 assert.equal(host.querySelector('.mf-audio'),null);setAudioMix({music:true});
});
