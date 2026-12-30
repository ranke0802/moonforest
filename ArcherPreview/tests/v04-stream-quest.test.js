// Quest E25 as far as the stream goes, played from its first word to its last on the real plains: their ground, their stones and trees (world.js mapNavigation, the very obstacles of the game), the stream's own depth,
// the real story, party, stage and riding horse. Whoever plays walks and rides step by step from place to place as main.js moves them; what the way does not let through is not reached here either.
import test from 'node:test';
import assert from 'node:assert/strict';
import {TransformNode,Vector3} from '@babylonjs/core';
import {mapNavigation} from '../src/world.js';
import {setWorldCharacter,ARENA_RADIUS} from '../src/world-limits.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {PLAINS_STREAM} from '../src/great-plains-layout-base.js';
import {plainsPlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {calm,streamFinder,streamLine,wetRuns} from '../src/v03/look/water-shape.js';
import {STREAM_LEVEL} from '../src/v03/look/water-ground.js';
import {createRidingHorse} from '../src/v03/riding-horse.js';
import {STREAM} from '../src/v03/data/chapter2/stream.js';
import {GATHER} from '../src/v03/party/party-gather.js';
import {WARRIOR_DIMENSIONS} from '../src/player-dimensions.js';
import {createChapter2,memory,useFrameClock} from './helpers/chapter2-fixture.js';

setWorldCharacter('warrior-plains');
const PLACES=settlementPlacements('great-plains',plainsPlacements()),T=createGreatPlainsV03Terrain(),NAV=mapNavigation({plains:true,village:true,placements:PLACES,gameplayV03:true}),ground=(x,z)=>T.heightAt(x,z);
const run=calm(wetRuns(streamLine(PLAINS_STREAM,{step:.5,level:STREAM_LEVEL}),ground).reduce((a,b)=>b.rows.length>a.rows.length?b:a)),water=streamFinder([run],ground);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),DT=1/30,FOOT=3.0,HORSE=8.5,quiet=t=>{const real=console.warn;console.warn=()=>{};t.after(()=>{console.warn=real;});};
// Where the road from the village comes onto the plains.
const ENTRY={x:-84,z:-30};

// The story on the real map, with a horse that has no model. tell: what happened, in order.
function game({at='E25/fever',local=null,done=null}={}){
 const g=createChapter2({at,local});if(done){g.title();const raw=g.api.save.journey,key=g.story.storeKey;raw.setItem(key,JSON.stringify({...JSON.parse(raw.getItem(key)),done}));g.resume();}
 const w=g.world,tell=[],bare={heightAt:()=>0,place(){}},open=w.navigation,real={heightAt:ground,place(p){p.y=ground(p.x,p.z);}},land=()=>w.mapId==='great-plains';
 Object.defineProperty(w,'terrain',{get:()=>land()?real:bare});Object.defineProperty(w,'navigation',{get:()=>land()?NAV:open});Object.defineProperty(w,'wading',{get:()=>land()?{at:(x,z)=>water(x,z),pace:(x,z)=>{const q=water(x,z);return q?Math.max(.6,1-q.deep*1.1):1;}}:null});
 const low=[];w.lookClear=(x,z,r)=>{if(!low.some(p=>flat(p,{x,z})<.05))low.push({x,z,r});};const skies=[];Object.assign(g.sky,{holdHour(){},holdWeather(){},setAutoWeather:(weather,_hours,how={})=>{if(skies.at(-1)?.weather!==weather)skies.push({weather,at:g.key(),...how});}});
 g.api.movementLimit=()=>land()?ARENA_RADIUS:60;w.v03={party:g.party,story:g.story,blockBodies:(...a)=>g.story.blockBodies(...a)};
 const saddle=new TransformNode('saddle',g.scene);saddle.parent=g.hero;g.hero.metadata={saddleOffset:saddle,playerDimensions:WARRIOR_DIMENSIONS};
 const slot=new Map([['v03:stable:horse','1'],['v03:stable:taught','1']]),horses=[];
 const top=g.document.createElement('div');top.className='top-actions';g.document.getElementById('app').append(top);const button=g.document.createElement('button');button.id='attack-button';g.document.getElementById('app').append(button);
 // Nothing is drawn: no program is made ready for the saddle, no dust for a charge.
 const unseen=Object.create(g.scene,{getEngine:{value:()=>null}}),still=()=>{},stage=new Proxy(w,{get:(o,k)=>k==='scene'?unseen:o[k]});
 const ride=createRidingHorse({root:g.document.getElementById('app'),world:stage,makeChargeFx:()=>({launch:still,finish:still,impact:still,update:still,reset:still,dispose:still}),player:()=>g.hero,partner:()=>g.party.mountCrew?.()??null,storage:{getItem:k=>slot.get(k)??null,setItem:(k,v)=>slot.set(k,v)},battle:()=>g.battle,
  ridingAllowed:()=>!g.story.sceneActive&&!g.api.input.suspended,forwardYaw:()=>0,tell:text=>tell.push('horse: '+text),pose:()=>({ready:true,hips:{computeWorldMatrix(){},get absolutePosition(){return new Vector3(0,1+saddle.position.y,0);}},apply(){}}),
  makeHorse:({wagon})=>{const root=new TransformNode('horse',g.scene),chest=new TransformNode('chest',g.scene);chest.parent=root;chest.position.y=1.2;const set=(x,z,yaw)=>{root.position.set(x,ground(x,z),z);root.rotation.y=yaw;root.computeWorldMatrix(true);};set(wagon.x,wagon.z,wagon.yaw);const horse={root,at:{x:wagon.x,z:wagon.z,yaw:wagon.yaw},ready:Promise.resolve({}),grazes:false,play(){},graze(on){horse.grazes=on;},saddleContactToRef(v){v.set(horse.at.x,ground(horse.at.x,horse.at.z)+1.48,horse.at.z);return true;},speed(){},place(x,z,yaw){horse.at={x,z,yaw};set(x,z,yaw);},setOpacity(){},setCoat(){},dispose(){horse.gone=true;root.dispose();}};horses.push(horse);return horse;}});
 // How each of them climbs is measured elsewhere (v04-lady-mount, v04-horse-joints): the bodies here have no fingers for the reins.
 w.riding=new Proxy(ride,{get:(o,k)=>k==='saddle'?null:o[k]});const frame=g.frame.bind(g);let speed=0;
 g.frame=(dt=DT)=>{w.riding.updateAvailability();frame(dt);w.riding.afterMove({state:'idle'},speed,dt);speed=0;};
 // One step of whoever is played along a way, as main.js does it: the step, people and their horse in the way, then the map's solids.
 const step=(to,dt=DT)=>{
  if(g.api.input.suspended||g.story.dialogueOpen||w.riding.locksRider)return 0;const p=g.hero.position,d=flat(p,to),mounted=w.riding.active,pace=(mounted?HORSE:FOOT*(g.party.footPace??1)*(w.wading?.pace(p.x,p.z)??1))*dt,was={x:p.x,y:p.y,z:p.z},k=Math.min(1,pace/Math.max(d,1e-6)),radius=mounted?Math.max(.64,WARRIOR_DIMENSIONS.moveRadius):WARRIOR_DIMENSIONS.moveRadius;
  p.x+=(to.x-p.x)*k;p.z+=(to.z-p.z)*k;g.story.blockBodies(p,was,radius);w.navigation.constrain?.(p,was,radius,g.api.movementLimit());w.terrain.place(p);if(d>1e-3)g.hero.rotation.y=Math.atan2(to.x-was.x,to.z-was.z);speed=flat(p,was)/dt;return flat(p,was);
 };
 // Along the ways of the map to a place. stop(): whether that is far enough. Returns {there, wet: metres through the water, deep, seconds}.
 const go=async(to,{near=.45,stop=()=>false,most=120}={})=>{
  const radius=w.riding.active?.64:WARRIOR_DIMENSIONS.moveRadius,way=[...(w.navigation.path({x:g.hero.position.x,z:g.hero.position.z},{x:to.x,z:to.z},radius,g.api.movementLimit())??[]),to],out={there:false,wet:0,deep:0,seconds:0,dry:null};let i=0,stuck=0;
  while(out.seconds<most){
   if(stop()||flat(g.hero.position,to)<near){out.there=true;break;}
   while(i<way.length-1&&flat(g.hero.position,way[i])<.5)i++;const went=step(way[i]),p=g.hero.position,q=w.wading?.at(p.x,p.z);if(q){out.wet+=went;out.deep=Math.max(out.deep,q.deep);}
   stuck=went<.004?stuck+DT:0;if(stuck>4)break;g.frame();await new Promise(r=>setImmediate(r));out.seconds+=DT;
  }
  return out;
 };
 const wait=async(done,seconds=30)=>{for(let t=0;t<seconds;t+=DT){if(done())return true;g.frame();await new Promise(r=>setImmediate(r));}return !!done();};
 // A told scene read to its end, a click for each window.
 const read=async()=>{const said=[];for(let i=0;i<900&&g.story.dialogueOpen;i++){const box=g.document.querySelector('.v03-dialogue');if(!box.classList.contains('is-away')){const text=g.document.querySelector('.v03-dialogue-text').textContent;if(said.at(-1)!==text)said.push(text);g.click('.v03-dialogue-next');}await g.frames(4);}return said;};
 const mount=()=>{void w.riding.getOn();return wait(()=>w.riding.active,20);};
 return Object.assign(g,{tell,horses,low,skies,walk:go,wait,read,mount,ride:w.riding,close(){w.riding.dispose();g.dispose();}});
}

// Plays on from wherever the story stands to the step `last`, each step by what it asks for. Returns what was seen on the way.
async function playTo(g,last='E25/wake',{who=null}={}){
 const p=g.hero.position,seen={steps:[],herbs:[],said:{},ride:null,back:null},tell=(...a)=>{if(process.env.TELL)console.log(g.key(),...a.map(v=>typeof v==='string'?v:JSON.stringify(v)));};
 for(let n=0;n<14&&g.key()!==last;n++){
  const key=g.key();seen.steps.push(key);await g.wait(()=>g.party.ready,8);
  if(key==='E25/fever'){if(g.world.mapId!=='village')g.trip('village');await g.frames(4);p.x=-3.2;p.z=11.4;assert.ok(await g.wait(()=>g.story.near,4),'the innkeeper is there');g.press('KeyE');await g.wait(()=>g.story.dialogueOpen,4);seen.said[key]=await g.read();}
  else if(key==='E25/ride'){g.trip('great-plains');p.x=ENTRY.x;p.z=ENTRY.z;}
  else if(key==='E25/stream'){
   if(!g.ride.active&&flat(p,STREAM.bank)>30)assert.ok(await g.mount(),'on the horse');
   seen.ride=await g.walk(STREAM.bank,{stop:()=>g.story.dialogueOpen||g.director.active});tell('ride',seen.ride);assert.ok(seen.ride.there);assert.ok(await g.wait(()=>g.director.active,6));assert.equal(STREAM.herbs.filter((_,i)=>g.story.castVisual('herb-'+(i+1))).length,3,'the plants stand there while the lens looks for them');assert.ok(await g.wait(()=>g.story.dialogueOpen,16),'the picture begins by itself');seen.said[key]=await g.read();
   await g.wait(()=>g.key()!==key&&!g.director.active,12);await g.frames(20);seen.bank={x:p.x,z:p.z,horse:g.ride.phase,free:!g.api.input.suspended};tell(seen.bank);
  }else if(key==='E25/herbs'){
   if(who&&g.party.active!==who){await g.wait(()=>g.party.swap(who)!==false,2);await g.frames(30);}
   const i=[0,1,2].find(i=>!g.story.log.snapshot().done.includes('herb-'+(i+1)));const way=await g.walk(STREAM.herbs[i],{near:.9});assert.ok(way.there,'to plant '+(i+1));assert.ok(await g.wait(()=>g.story.near,3),'the plant is in reach');const at={x:p.x,z:p.z};g.press('KeyE');
   assert.ok(await g.wait(()=>g.key()!==key||g.story.log.snapshot().done.includes('herb-'+(i+1)),16),'plant '+(i+1)+' is dug');seen.herbs.push({i,...way,kneels:flat(p,STREAM.herbs[i]),stepped:flat(p,at),chat:g.chat.id,free:!g.api.input.suspended,gap:g.ally().gap});tell('plant',seen.herbs.at(-1));
  }else if(key==='E25/rain'){
   seen.back=await g.walk(STREAM.seat,{stop:()=>g.director.active||g.story.dialogueOpen,near:.5});tell('back',seen.back);assert.ok(seen.back.there);assert.ok(await g.wait(()=>g.story.dialogueOpen,16),'the picture under the oak');seen.said[key]=await g.read();await g.wait(()=>g.key()!==key&&!g.director.active,16);await g.frames(20);seen.oak={x:p.x,z:p.z,horse:g.ride.phase,free:!g.api.input.suspended,gap:g.ally().gap};tell(seen.oak);
  }else if(key==='E25/back'){
   /* a record that is opened far from it: another one is called */const made=g.horses.length,near=flat(p,STREAM.horse)<30;assert.ok(await g.mount(),'up again');if(near)assert.equal(g.horses.length,made,'on the one that has waited, no other is called');seen.home=await g.walk({x:-60,z:-20},{near:3});tell('home',seen.home);assert.ok(seen.home.there);assert.equal(g.ride.phase,'mounted');g.trip('village');
  }else assert.fail('what to do at '+key);
  assert.ok(await g.wait(()=>g.key()!==key||key==='E25/herbs',12),key+' has no way forward');
 }
 return seen;
}

test('from the first word in the village to the way home: on the horse to the stream, over it on foot, the three plants, the rain, the oak, and up again',async t=>{
 quiet(t);const restore=useFrameClock(),g=game();t.after(()=>{g.close();restore();});const seen=await playTo(g);
 assert.deepEqual(seen.steps,['E25/fever','E25/ride','E25/stream','E25/herbs','E25/herbs','E25/herbs','E25/rain','E25/back']);
 // The picture opens on the near bank; from there it is on foot, and the horse stays.
 assert.ok(flat(seen.bank,STREAM.bank)<2.5&&seen.bank.free&&seen.bank.horse==='waiting');assert.equal(water(seen.bank.x,seen.bank.z),null,'dry');
 // Through the water, to the knee, there and back; the plants are near each other.
 const [first,second,third]=seen.herbs;assert.ok(first.wet>4&&first.deep>.25&&first.deep<.4,'over: '+first.wet);assert.ok(second.wet===0&&third.wet===0&&second.seconds<6&&third.seconds<6);assert.ok(seen.back.wet>4&&seen.back.deep<.4,'and back');
 for(const plant of seen.herbs){assert.ok(Math.abs(plant.kneels-GATHER.reach)<.08,'she kneels before it: '+plant.kneels);assert.ok(plant.stepped<1);assert.ok(plant.free,'and is free again');assert.ok(plant.gap<4.5,'the other one has waded over too: '+plant.gap);}assert.ok(seen.oak.gap<3);
 assert.equal(first.chat,'c2-wade');assert.equal(third.chat,'c2-wind');
 // The grass gives way round each of the three.
 for(const p of STREAM.herbs)assert.ok(g.low.some(q=>flat(p,q)<.05&&q.r>=.4),'low grass round '+p.x);
 // Grey, a while of sun as they come there, grey again with the second plant, a shower with the third, which stops before their eyes; dry on the way home.
 assert.deepEqual(g.skies.filter(row=>/^E25\/(ride|stream|herbs|rain|back)/.test(row.at)).map(row=>row.at.slice(4)+' '+row.weather),['stream clear','herbs cloudy','rain rain','rain cloudy','rain clear']);
 for(const row of g.skies.filter(row=>/^E25\/(stream|herbs|rain)/.test(row.at)))assert.ok(row.instant===false&&row.seconds>=3,'nothing jumps: '+JSON.stringify(row));
 // Under the oak and up on the same horse.
 assert.ok(flat(seen.oak,STREAM.seat)<1.5&&seen.oak.free&&seen.oak.horse==='waiting');assert.equal(seen.home.there,true);assert.deepEqual(g.tell,[]);
});
test('a save at every step loads and goes on to the end, whoever is played; with one plant and with two in the bag too',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const [at,done,who] of [['E25/ride'],['E25/stream'],['E25/herbs',['herb-1']],['E25/herbs',['herb-1','herb-2']],['E25/herbs',['herb-3'],'joachim'],['E25/rain'],['E25/back']]){
  const g=game({at,done});try{const seen=await playTo(g,'E25/wake',{who});assert.equal(g.key(),'E25/wake',at);assert.equal(seen.steps[0],at);if(done)assert.equal(seen.herbs.length,3-done.length);}finally{g.close();}
 }
});
test('before the picture the plants are only to be looked at: whoever comes there first by another way finds no button that does nothing',async t=>{
 quiet(t);const restore=useFrameClock(),g=game({at:'E25/stream'});t.after(()=>{g.close();restore();});await g.wait(()=>g.party.ready,8);const p=g.hero.position,at=STREAM.herbs[2];p.x=at.x+.6;p.z=at.z;await g.wait(()=>false,.6);
 assert.ok(g.story.castVisual('herb-3'));assert.equal(g.key(),'E25/stream');assert.ok(!g.story.near,'nothing to press');g.press('KeyE');await g.wait(()=>false,1);assert.equal(g.key(),'E25/stream');assert.equal(g.api.input.suspended,false);
});
