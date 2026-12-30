// The sky of a told chapter (user 2026-12-26: "언덕에서 비 맞는 원화 나오기 전에 게임에서 비가 안옴"): the hour and the weather are the story's, whatever the
// settings hold fast; it gets dark with the second herb, drops fall with the last, and they are seen in the rain before the painting. Since 2026-12-30 all of it is by the stream.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core';
import {createWorld} from '../src/world.js';
import {createV03NatureWeather} from '../src/v03/nature-weather.js';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {createV03Remaster,V03_REMASTER_KEY} from '../src/v03/remaster-theme.js';
import {createRainSound,rainNoise} from '../src/v03/rain-sound.js';
import {ACT2} from '../src/v03/data/chapter2/act2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {STREAM} from '../src/v03/data/chapter2/stream.js';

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
test('by the stream: sun as they wade over, dark with the second herb, rain with the last, they run back through it, and then the picture before the painting',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E25/herbs'});t.after(()=>{g.dispose();restore();});
 const asked=[],still=[];Object.assign(g.sky,{holdHour:on=>{g.sky.held=on;},holdWeather:on=>{g.sky.told=on;},setAutoWeather:(weather,hours,how)=>asked.push([weather,how])});
 let kept=0;g.world.riding={active:false,phase:'on-foot',stand:at=>still.push(at),unstand:()=>still.push(null),keep(at=null){if(at)still.push(at);else kept++;},leave(){}};
 await g.until(()=>g.party.ready);const dig=async i=>{const at=g.story.castVisual('herb-'+i).position;g.hero.position.x=at.x+.9;g.hero.position.z=at.z;await g.frames(3);g.click('.v03-prompt');const was=g.story.log.snapshot().done.length;await g.until(()=>g.key()!=='E25/herbs'||g.story.log.snapshot().done.length>was,240);await g.frames(6);};
 await dig(1);assert.ok(asked.every(([weather,how])=>weather==='clear'&&!how.cloud),JSON.stringify(asked));/* a record opened here: their horse stands on the near bank */assert.deepEqual(still.map(at=>[at.x,at.z]),[[STREAM.horse.x,STREAM.horse.z]]);
 await dig(2);assert.equal(g.chat.id,'c2-wind');assert.deepEqual(asked.at(-1)[0],'cloudy');assert.ok(asked.at(-1)[1].cloud>.8);assert.equal(g.key(),'E25/herbs');assert.equal(g.sky.told,true);
 let dark=0;const frame=g.frame;g.frame=function(dt){frame.call(this,dt);if(g.director.covered||g.director.night)dark++;};
 const words=[],box=g.document.querySelector('.v04-chat'),inner=g.frame;g.frame=function(dt){inner.call(this,dt);const text=box.classList.contains('is-in')?box.querySelector('span').textContent:null;if(text&&words.at(-1)!==text)words.push(text);};
 await dig(3);assert.equal(g.key(),'E25/rain');assert.equal(dark,0,'no dark between');assert.equal(asked.at(-1)[0],'rain');assert.equal(asked.at(-1)[1].instant,false);
 const tree=g.step.at;assert.ok(Math.hypot(g.hero.position.x-tree.x,g.hero.position.z-tree.z)>tree.radius,'some steps to go');await g.frames(12);
 // Somebody says that it is a shower, as it begins, and is let finish before the picture under the tree (user 2026-12-28).
 g.hero.position.x=tree.x;g.hero.position.z=tree.z;let waited=0;assert.ok(await g.until(()=>{waited++;return g.story.dialogueOpen;},600));assert.ok(waited/30>2.5,'it has rained for a while: '+waited/30);
 const said=g.content.DIALOGUES['c2-shower'].map(line=>line.text);assert.deepEqual(words.slice(-said.length),said);assert.match(said[1],/소나기.*그칠.*나무까지/);assert.ok(waited/30<11,'and it does not keep them waiting: '+waited/30);
 assert.equal(g.director.set,'tree');const horse=still.at(-1),oak=STAGE_SETS.tree.at,off=Math.hypot(horse.x-oak.x,horse.z-oak.z);assert.ok(off>2.4&&off<6,'their horse stands by the tree, clear of the two: '+off);
 const layer=g.document.querySelector('.v03-dialogue');for(let i=0;i<3;i++){await g.frames(20);g.click('.v03-dialogue-next');}
 assert.equal(layer.classList.contains('is-away'),true);g.click('.v03-dialogue-next');assert.equal(layer.classList.contains('is-away'),true,'not pressed away at once');
 let seen=0;await g.until(()=>{if(!g.director.covered&&g.director.inspect().cam==='rain')seen++;return !layer.classList.contains('is-away');},300);assert.ok(seen/30>2&&seen/30<3.6,'seconds seen: '+seen/30);
 assert.equal(layer.classList.contains('is-soft'),true);assert.match(g.document.querySelector('.v03-dialogue-text').textContent,/./);dark=0;
 // It thins out under a grey sky while they listen; then, in the picture of the meadow itself, the clouds open over seconds, and the picture stays until the sun is there and a while longer
 // (until 2026-12-28 both began with the line before: whoever read it slowly had missed the sun, whoever read it fast left before it came). It stays dry on the way home.
 let light=0,sky=0,began=null;const seeing=g.frame;g.frame=function(dt){seeing.call(this,dt);if(began===null&&asked.at(-1)[0]==='clear')began=g.director.inspect().cam;if(g.director.inspect().cam==='light'&&!g.director.covered){light++;if(g.director.inspect().people.every(one=>one.look==='sky'))sky++;}};
 assert.ok(await play(g));const clear=asked.filter(([weather,how])=>weather==='clear'&&how.instant===false);assert.equal(clear.length,1);assert.equal(began,'light');assert.ok(clear[0][1].seconds>=4&&light/30>=clear[0][1].seconds+1.5);const thin=asked[asked.indexOf(clear[0])-1];assert.equal(thin[0],'cloudy');assert.ok(thin[1].seconds>=3&&!thin[1].cloud);assert.ok(clear[0][1].sun&&Math.hypot(clear[0][1].sun.x-oak.x,clear[0][1].sun.z-oak.z)<20);
 assert.ok(light/30>4&&sky===light,'seconds of light: '+light/30);await g.frames(60);assert.equal(kept,1,'the horse stays where the picture had it');assert.notEqual(still.at(-1),null);assert.equal(g.key(),'E25/back');assert.equal(asked.at(-1)[0],'clear','no rain on the way home');assert.equal(g.sky.hour,15.6);
 for(let i=0;i<60*30;i++)await g.frames(1);assert.ok(asked.slice(asked.indexOf(clear[0])).every(([weather])=>weather==='clear'));assert.equal(g.state.mapId,'great-plains','they go home themselves');
});
test('a record opened at the tree is in the rain at once and does not wait for it',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E25/rain'});t.after(()=>{g.dispose();restore();});const asked=[];g.sky.setAutoWeather=(...a)=>asked.push(a);g.title();g.resume();
 g.hero.position.x=g.step.at.x;g.hero.position.z=g.step.at.z;assert.ok(await g.until(()=>g.story.dialogueOpen,150));assert.equal(asked[0][0],'rain');assert.equal(asked[0][2].instant,true);
});
test('drops flash on the grass once the sun is out after rain, where the story has it fall first, and dry; never while it rains or under a shut sky',()=>{
 const s=sky('morning','auto');s.remaster.holdHour(true);s.remaster.holdWeather(true);s.remaster.setHour(15.6);s.remaster.setAutoWeather('rain',4,{instant:true});s.run(1);assert.equal(s.state.afterRain,0);
 s.remaster.setAutoWeather('clear',4,{seconds:7,sun:{x:3,z:4}});s.run(2);assert.ok(s.state.rainIntensity>.5&&s.state.rainIntensity<.8);s.run(6);assert.equal(s.state.rainIntensity,0);assert.ok(s.state.afterRain>.85,String(s.state.afterRain));assert.deepEqual(s.state.sunAt,{x:3,z:4});
 s.run(60);assert.ok(s.state.afterRain>.2&&s.state.afterRain<.6);s.run(70);assert.equal(s.state.afterRain,0);assert.equal(s.state.sunAt,null);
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
// The run of 2026-12-28 on a slow machine: the clouds opened and no light fell, the phone's own savings had taken the shafts away.
test('a warm phone goes without pollen and sun shafts in play, but not in the picture of the sun coming out',()=>{
 const engine=new NullEngine();try{
  const world=createWorld(engine,{plains:true,gameplayV03:true,touchDevice:true}),weather=createV03NatureWeather(world,{ios:false}),at={x:0,y:0,z:0};world.scene.metadata??={};
  const see=(told,state,seconds=1/30)=>{world.scene.metadata.toldScene=told;const now={nature:true,particleMode:'pollen',rainIntensity:0,skipPollen:true,weatherMode:'clear',timeMode:'morning',...state};for(let t=0;t<seconds;t+=1/30)weather.update(1+t,1/30,at,now);return [weather.glowMesh.isEnabled(),weather.godrayMesh.isEnabled(),weather.godrayMesh.thinInstanceCount];};
  weather.syncState({nature:true,particleMode:'pollen',rainIntensity:0,skipPollen:true});const wet={afterRain:.8,sunAt:{x:4,z:9}};
  assert.deepEqual(see(false,{}).slice(0,2),[false,false]);assert.deepEqual(see(false,wet).slice(0,2),[false,false]);assert.deepEqual(see(true,{}).slice(0,2),[false,false],'any other scene');
  const light=()=>weather.godrayMesh.material._floats.uIntensity;assert.deepEqual(see(true,wet,2),[true,true,3]);const full=light();assert.ok(full>.2&&3*full*.9<1.3,'three in one another do not burn out: '+full);assert.equal(weather.godrayMesh.material._floats.uOpen,1);
  // The scene is over: they go softly in some seconds, wet as it still is, and a warm phone saves again; without that the shaft of the plains comes back as softly, in its own place.
  assert.deepEqual(see(false,wet,2),[true,true,3]);assert.ok(light()<full*.8&&light()>full*.2,'on its way out: '+light());assert.deepEqual(see(false,wet,3.5).slice(0,2),[false,false]);
  const cool={...wet,skipPollen:false};see(false,cool);assert.equal(weather.godrayMesh.thinInstanceCount,1);assert.ok(light()<full*.4,'softly: '+light());see(false,cool,6);assert.ok(light()>.2);assert.equal(weather.godrayMesh.material._floats.uOpen,0);weather.dispose();
 }finally{engine.dispose();}
});
