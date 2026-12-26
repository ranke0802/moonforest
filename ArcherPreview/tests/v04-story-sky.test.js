// The sky of a told chapter (user 2026-12-26: "언덕에서 비 맞는 원화 나오기 전에 게임에서 비가 안옴"): the hour and the weather are the story's, whatever the
// settings hold fast; it gets dark with the second herb, drops fall with the last, and they are seen in the rain before the painting.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {createV03Remaster,V03_REMASTER_KEY} from '../src/v03/remaster-theme.js';
import {createRainSound,rainNoise} from '../src/v03/rain-sound.js';
import {ACT2} from '../src/v03/data/chapter2/act2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
// The real sky, without anything to draw.
function sky(time='moonlit',weather='clear'){
 const store=new Map([[V03_REMASTER_KEY,JSON.stringify({enabled:true,time,nature:true})]]),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{store.set(k,v);}},heard=[];
 const world={mapId:'great-plains',plains:true,scene:{isDisposed:false,metadata:{}}},remaster=createV03Remaster({world,storage,getWeather:()=>weather,random:()=>.5,sound:{update:(dt,rain,wind)=>heard.push([rain,wind]),dispose(){}}});
 return {world,remaster,store,heard,run(seconds){for(let i=0;i<seconds*30;i++)remaster.tick(i/30,1/30,{x:0,y:0,z:0});return remaster.inspectClock();},get state(){return world.scene.metadata.v03Remaster;}};
}
test('what the settings hold fast gives way to the story, and is there again after it',()=>{
 for(const [time,weather] of [['moonlit','clear'],['moonlit','auto'],['sunset','fog'],['morning','cloudy']]){
  const s=sky(time,weather),own=s.remaster.hour;s.remaster.setHour(13.3);assert.equal(s.remaster.hour,own,'free play: as chosen');
  s.remaster.holdHour(true);s.remaster.holdWeather(true);s.remaster.setHour(13.3);s.remaster.setAutoWeather('rain',4,{instant:true});
  assert.ok(Math.abs(s.remaster.hour-13.3)<1e-6);assert.equal(s.state.weatherMode,'rain');assert.equal(s.state.rainIntensity,1);assert.ok(s.state.skyNight<.01,'by day');assert.equal(s.state.timeMode,'auto');
  s.run(30);assert.ok(Math.abs(s.remaster.hour-13.3)<1e-6,'its clock stands');assert.equal(s.remaster.prefs.time,time,'nothing of the choice is written over');
  s.remaster.holdHour(false);s.remaster.holdWeather(false);assert.equal(s.remaster.hour,own);if(weather!=='auto')assert.equal(s.state.weatherMode,weather);
 }
});
test('it gets dark and gusty before a drop falls, then rain within seconds; and it is heard',()=>{
 const s=sky();s.remaster.holdHour(true);s.remaster.holdWeather(true);s.remaster.setAutoWeather('cloudy',4,{instant:true});const grey=s.state.cloudIntensity;assert.equal(s.state.gust,0);
 s.remaster.setAutoWeather('cloudy',4,{seconds:6,cloud:.9});s.run(6);assert.ok(s.state.cloudIntensity>grey+.35);assert.ok(s.state.gust>.9);assert.equal(s.state.rainIntensity,0);assert.ok(s.heard.at(-1)[1]>.9&&s.heard.at(-1)[0]===0);
 s.remaster.setAutoWeather('rain',4,{seconds:4});s.run(1);assert.ok(s.state.rainIntensity>.1&&s.state.rainIntensity<.4,'drops first '+s.state.rainIntensity);s.run(3.5);assert.equal(s.state.rainIntensity,1);assert.ok(s.heard.at(-1)[0]>.99);
});
test('on the hill: dark with the second herb, rain with the last, they walk through it, and then the picture before the painting',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E25/herbs'});t.after(()=>{g.dispose();restore();});
 const asked=[],still=[];Object.assign(g.sky,{holdHour:on=>{g.sky.held=on;},holdWeather:on=>{g.sky.told=on;},setAutoWeather:(weather,hours,how)=>asked.push([weather,how])});
 g.world.riding={active:false,phase:'on-foot',stand:at=>still.push(at),unstand:()=>still.push(null),leave(){}};
 await g.until(()=>g.party.ready);const dig=async i=>{const at=g.story.castVisual('herb-'+i).position;g.hero.position.x=at.x;g.hero.position.z=at.z;await g.frames(3);g.click('.v03-prompt');await g.frames(80);};
 await dig(1);assert.ok(asked.every(([weather,how])=>weather==='cloudy'&&!how.cloud));await dig(2);assert.deepEqual(asked.at(-1)[0],'cloudy');assert.ok(asked.at(-1)[1].cloud>.8);assert.equal(g.key(),'E25/herbs');assert.equal(g.sky.told,true);
 let dark=0;const frame=g.frame;g.frame=function(dt){frame.call(this,dt);if(g.director.covered||g.director.night)dark++;};
 await dig(3);assert.equal(g.key(),'E25/rain');assert.equal(dark,0,'no dark between');assert.equal(asked.at(-1)[0],'rain');assert.equal(asked.at(-1)[1].instant,false);
 const tree=g.step.at;assert.ok(Math.hypot(g.hero.position.x-tree.x,g.hero.position.z-tree.z)>tree.radius,'some steps to go');
 g.hero.position.x=tree.x;g.hero.position.z=tree.z;let waited=0;assert.ok(await g.until(()=>{waited++;return g.story.dialogueOpen;},600));assert.ok(waited/30>2.5,'it has rained for a while: '+waited/30);
 assert.equal(g.director.set,'tree');const horse=still.at(-1),oak=STAGE_SETS.tree.at,off=Math.hypot(horse.x-oak.x,horse.z-oak.z);assert.ok(off>2.4&&off<6,'their horse stands by the tree, clear of the two: '+off);
 const layer=g.document.querySelector('.v03-dialogue');for(let i=0;i<3;i++){await g.frames(20);g.click('.v03-dialogue-next');}
 assert.equal(layer.classList.contains('is-away'),true);g.click('.v03-dialogue-next');assert.equal(layer.classList.contains('is-away'),true,'not pressed away at once');
 let seen=0;await g.until(()=>{if(!g.director.covered&&g.director.inspect().cam==='rain')seen++;return !layer.classList.contains('is-away');},300);assert.ok(seen/30>2&&seen/30<3.6,'seconds seen: '+seen/30);
 assert.equal(layer.classList.contains('is-soft'),true);assert.match(g.document.querySelector('.v03-dialogue-text').textContent,/./);assert.ok(await play(g));await g.frames(60);assert.equal(still.at(-1),null);assert.equal(g.key(),'E25/back');assert.equal(asked.at(-1)[0],'rain','it rains on the way home');
});
test('a record opened at the tree is in the rain at once and does not wait for it',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E25/rain'});t.after(()=>{g.dispose();restore();});const asked=[];g.sky.setAutoWeather=(...a)=>asked.push(a);g.title();g.resume();
 g.hero.position.x=g.step.at.x;g.hero.position.z=g.step.at.z;assert.ok(await g.until(()=>g.story.dialogueOpen,150));assert.equal(asked[0][0],'rain');assert.equal(asked[0][2].instant,true);
});
test('the words are main’s; the picture before the painting names a shot its set has',()=>{
 const cue=ACT2['c2-rain'].find(row=>!Array.isArray(row)&&row.before)?.before;assert.ok(cue.seconds>2&&cue.seconds<4);assert.ok(STAGE_SETS.tree.cams[cue.cam]);assert.equal(STAGE_SETS.tree.horse.length,3);
});
test('the sound of rain: made once, a loop without a seam, through the ambience gain, nothing left when it is dry',()=>{
 let k=7;const random=()=>(k=(k*48271)%2147483647)/2147483647,rain=rainNoise('rain',24000,3.4,random),wind=rainNoise('wind',24000,3.4,random);
 for(const row of [rain,wind]){let most=0,power=0,step=0;for(let i=0;i<row.length;i++){most=Math.max(most,Math.abs(row[i]));power+=row[i]**2;if(i)step=Math.max(step,Math.abs(row[i]-row[i-1]));}assert.ok(most<1,'no clipping '+most);assert.ok(Math.sqrt(power/row.length)>.01);assert.ok(Math.abs(row[0]-row.at(-1))<=step*1.001);}
 const log={made:0,live:0};const param=()=>({value:0,setTargetAtTime(v){this.value=v;}}),node=()=>({connect(){},disconnect(){}});
 const context={state:'running',currentTime:0,createBuffer:(c,n)=>{log.made++;const data=new Float32Array(n);return {getChannelData:()=>data};},createBufferSource:()=>({...node(),playbackRate:param(),start(){log.live++;},stop(){log.live--;}}),createGain:()=>({...node(),gain:param()})},out=[],audio={context,bus:kind=>{out.push(kind);return node();}};
 const sound=createRainSound({audio:()=>audio,enabled:()=>true,random});for(let i=0;i<30;i++)sound.update(1/30,0,0);assert.equal(log.made,0,'nothing before it rains');
 for(let i=0;i<60;i++)sound.update(1/30,1,1);assert.deepEqual([log.made,log.live],[2,2]);assert.deepEqual(out,['ambience']);assert.ok(sound.inspect().rain>.2);
 for(let i=0;i<120;i++)sound.update(1/30,0,0);assert.equal(log.live,0);sound.update(1/30,1,0);assert.deepEqual([log.made,log.live],[2,2],'the same samples again');sound.dispose();assert.equal(log.live,0);
 const off=createRainSound({audio:()=>audio,enabled:()=>false});off.update(1/30,1,1);assert.equal(log.live,0);
});

test('a horse that stands in the rain has a darker coat of the same hue; a dry one its own',async()=>{
  const {wetCoat}=await import('../src/v03/riding-horse.js');
  assert.equal(wetCoat('#db3e00',0),'#db3e00');assert.equal(wetCoat('#db3e00',1),'#782200');assert.equal(wetCoat('#ffffff',2),'#8c8c8c');assert.equal(wetCoat('original',1),'original');
});
