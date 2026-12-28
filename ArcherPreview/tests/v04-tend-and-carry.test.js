// E21, seen by the author on a phone (2026-12-25): "말을 치유하는 퀘스트인데 엘레나만 힐을 함. 힐 이펙트는 말에 표현되어야함" and "마부와 대화 끝나고
// 다음으로 전개되는게 매끄럽지 않음". Her light goes to whom the step is about, and is seen there; and from the driver's last word to the gate of
// the village the picture never falls back into the play. The same for the other journeys the story makes for her (E31, E32, E33).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,RawTexture,Scene,ArcRotateCamera,Vector3} from '@babylonjs/core';
import {GLTFLoader} from '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {bareStage} from './helpers/party-stage.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {createPartyMagic} from '../src/v03/party/party-magic.js';
import {createWagonHorse} from '../src/v03/wagon-horse.js';
import {decoders} from './helpers/cast-rig.js';
import {createWounds} from '../src/v03/militia/militia-wounds.js';
import {skipWaits} from './helpers/skip-waits.js';
skipWaits();

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped|suppressor|chapter travel/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const start=(t,options)=>{quiet(t);const restore=useFrameClock(),g=createChapter2(options);t.after(()=>{g.dispose();restore();});return g;};
// The effects and the horse as the field would have them: what is asked of them is written down.
function field(g){
 const log=[],leg={x:-81.2,y:.4,z:-31.0},patient={point(out){Object.assign(out,leg);return true;},middle(out){out.x=-81.5;out.y=0;out.z=-31.1;return true;},mend(){log.push({what:'stands on it',t:g.t});}};
 g.t=0;const frame=g.frame;g.frame=function(dt=1/30){g.t+=dt;frame.call(this,dt);};
 g.api.world.v03={bossSkillVfx:{blessing:(at,how)=>{log.push({what:'circle',x:at.x,z:at.z,size:how.size,column:how.column,t:g.t});return [];},mended:(at,how)=>{log.push({what:'light',x:at.x,z:at.z,height:how?.height,t:g.t});return [];}}};
 g.api.showHealNumber=(n,at)=>log.push({what:'number',n,at,t:g.t});
 Object.defineProperty(g.story.carriage,'patient',{configurable:true,get:()=>g.step?.lame?patient:null});
 return {log,leg};
}
const stand=(g,x,z)=>{g.hero.position.x=x;g.hero.position.z=z;};

test('the horse: her light goes to him, the circle and the light are his, nothing is written over her; the driver speaks when it is over',async t=>{
 const g=start(t,{at:'E21/horse'}),{log,leg}=field(g);await g.until(()=>g.party.ready);stand(g,-84.6,-31);g.battle.combat.hp=300;await g.frames(3);
 assert.equal(g.party.heal(),true);await g.until(()=>log.length>0,90);const lit=g.t;
 assert.deepEqual(log.map(row=>row.what).sort(),['circle','light','stands on it'],'nothing under her and no number');
 const circle=log.find(row=>row.what==='circle'),light=log.find(row=>row.what==='light');
 assert.deepEqual([circle.x,circle.z,circle.column],[-81.5,-31.1,false]);assert.ok(circle.size>1,'as wide as he is');assert.deepEqual([light.x,light.z],[leg.x,leg.z]);assert.ok(light.height<1.4,'at his leg, not a person’s height');
 assert.ok(g.battle.combat.hp>300,'she is better for it all the same');
 // Two seconds and more of it are seen, and then he walks up; not a long wait either.
 await g.until(()=>g.key()==='E21/thanks',200);assert.ok(g.t-lit>1.9&&g.t-lit<3,'over after '+(g.t-lit));await g.until(()=>g.story.dialogueOpen,60);assert.ok(g.t-lit<3.6);
});
test('too far from the horse it is a prayer for herself, he stays lame; nearer it is his',async t=>{
 const g=start(t,{at:'E21/horse'}),{log}=field(g);await g.until(()=>g.party.ready);stand(g,-90,-31);await g.frames(3);
 assert.equal(g.party.heal(),true);await g.until(()=>log.some(row=>row.what==='circle'),60);
 assert.ok(Math.abs(log.find(row=>row.what==='circle').x+90)<.1);assert.ok(!log.some(row=>row.what==='stands on it'));await g.frames(150);assert.equal(g.key(),'E21/horse');
 assert.equal(g.document.querySelector('.v03-hint-what').textContent,'말에게 다가가기','she is told to go to him');
 stand(g,-84.6,-31);g.party.freshen();await g.frames(3);g.party.heal();assert.ok(await g.until(()=>g.key()==='E21/thanks',300));
});
test('the camera goes round to have both in the picture, briefly, and lets go when the player turns it',async t=>{
 const g=start(t,{at:'E21/horse'});field(g);await g.until(()=>g.party.ready);stand(g,-84.6,-31);const camera=g.api.world.camera;
 camera.alpha=Math.PI;await g.frames(2);const aside=()=>Math.abs(Math.atan2(Math.sin(camera.alpha),Math.cos(camera.alpha)));assert.ok(aside()>2.6,'he is hidden behind her');
 g.party.heal();await g.frames(40);assert.ok(aside()>1.2&&aside()<2.6,'both are seen: '+aside());const set=camera.alpha;await g.frames(10);assert.equal(camera.alpha,set,'and that was it');
 const h=createChapter2({at:'E21/horse'});try{field(h);await h.until(()=>h.party.ready);stand(h,-84.6,-31);const own=h.api.world.camera;own.alpha=Math.PI;await h.frames(2);h.party.heal();await h.frames(6);own.alpha=2;await h.frames(20);assert.equal(own.alpha,2);}finally{h.dispose();}
});
test('whoever is hurt round her: the light goes to them; in a fight it is for everybody',async t=>{
 const g=start(t,{at:'E22/rounds'}),{log}=field(g);await g.until(()=>g.party.ready);const at=g.step.at;stand(g,at.x,at.z);await g.frames(20);stand(g,at.x,at.z);
 const one={point(out){out.x=at.x+2;out.y=1;out.z=at.z;return true;}};g.party.patients=list=>{assert.equal(g.stage.tended(list),null,'those on their cots are the militia’s to name');list.push(one);return 'calm';};
 assert.equal(g.party.heal(),true);await g.until(()=>g.party.inspect().healWait>0,40);await g.frames(12);assert.deepEqual(log,[],'nothing under her, no number');
 assert.ok(await g.until(()=>g.key()!=='E22/rounds',200));
 const h=createChapter2({at:'E26/plan'});try{const own=field(h);h.go('village');await h.until(()=>h.party.ready);await h.frames(3);h.party.patients=list=>{list.push(one);return 'fight';};h.party.heal();await h.until(()=>own.log.length>0,60);assert.ok(own.log.some(row=>row.what==='circle'),'hers as well');}finally{h.dispose();}
});
test('wounds: her light is only sent where it would still do something',()=>{
 const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)},w=createWounds({storage:()=>storage});w.bind('x');w.pass(null,3);
 assert.equal(w.open('guard-1'),false);w.hurt('guard-1');assert.equal(w.open('guard-1'),true);assert.equal(w.ease('guard-1'),'eased');assert.equal(w.open('guard-1'),false);assert.equal(w.is('guard-1'),true);
});
// The model itself: which foot is off the ground, how far, and that he stands on it again.
test('the wagon’s horse holds up his near foreleg, the foot clear of the ground, and hangs his head; healed he sets it down, lifts his head once and is lit meanwhile',async t=>{
 await decoders();quiet(t);const file=readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url));t.mock.method(globalThis,'fetch',async()=>new Response(file));
 t.mock.method(GLTFLoader.prototype,'_loadTextureAsync',async function(_context,_info,assign=()=>{}){const texture=RawTexture.CreateRGBATexture(new Uint8Array([180,160,140,255]),1,1,this.babylonScene);assign(texture);return texture;});
 const engine=new NullEngine({deterministicLockstep:true,lockstepMaxSteps:4}),scene=new Scene(engine),eye=new ArcRotateCamera('eye',0,1.2,6,Vector3.Zero(),scene);void eye;scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 engine.getDeltaTime=()=>1000/30;scene.useConstantAnimationDeltaTime=true;const horse=createWagonHorse({scene,wagon:{x:0,z:0,yaw:.6,exact:true},signal:new AbortController().signal});assert.ok(await horse.ready);t.after(()=>horse.dispose());
 const node=name=>scene.transformNodes.find(row=>row.name===name),height=name=>{const at=node(name);at.computeWorldMatrix(true);return at.absolutePosition.y;},run=n=>{for(let i=0;i<n;i++)scene.render();};
 run(30);const rest={foot:height('fhoof.L'),other:height('fhoof.R'),head:0},coat=scene.meshes.find(mesh=>mesh.name==='wagon_horse');
 rest.up=0;for(let i=0;i<150;i++){run(1);rest.head+=height('head')/150;rest.up=Math.max(rest.up,height('fhoof.L')-rest.foot);} // he shifts his weight as he stands
 assert.ok(coat.metadata.aura);assert.equal(horse.limping,0);let most=0,least=9,head=0;
 horse.lame(true);run(40);for(let i=0;i<120;i++){run(1);const up=height('fhoof.L')-rest.foot;most=Math.max(most,up);least=Math.min(least,up);head+=height('head')/120;}
 assert.ok(most>.07&&most<.30,'its foot is off the ground: '+most);assert.ok(least>.01,'and never through it: '+least);assert.ok(Math.abs(height('fhoof.R')-rest.other)<.04,'the other one stands');assert.ok(head<rest.head-.02,'the head hangs');
 const at={};assert.equal(horse.wound(at),true);assert.ok(at.y>.1&&at.y<.75,'the light goes to the leg: '+at.y);
 horse.mend();run(9);assert.ok(coat.metadata.aura.strength>.5,'lit');let high=0,lit=0;for(let i=0;i<100;i++){run(1);high=Math.max(high,height('head'));lit=Math.max(lit,coat.metadata.aura.strength);}
 assert.ok(lit<=1);assert.ok(high>head+.1,'he lifts his head: '+(high-head));assert.ok(height('fhoof.L')-rest.foot<rest.up+.015,'and stands on it: '+(height('fhoof.L')-rest.foot)+' of '+rest.up);assert.equal(coat.metadata.aura.strength,0);assert.equal(horse.mending,false);
 // A year later he is not lame, and what was healed is no longer remembered.
 horse.lame(false);horse.lame(true);run(60);assert.ok(height('fhoof.L')-rest.foot>.03);
});
test('the light on its way: three at once at most, there when it says, gone by itself',async t=>{
 const {scene}=bareStage(t),magic=createPartyMagic({scene,prepare:async()=>{}});await magic.preparation;t.after(()=>magic.dispose());
 for(let i=0;i<5;i++)magic.send({x:0,y:1.2,z:0},{x:3,y:.4,z:i},0);for(let i=0;i<20;i++){magic.update(1/60);scene.render();}assert.ok(magic.live>=3);
 assert.ok(magic.reach>.5&&magic.reach<1);for(let i=0;i<180;i++){magic.update(1/60);scene.render();}assert.equal(magic.live,0);
});

// ----- from the last word to the gate -----
// What is on the screen, a frame at a time: dark, a picture, or the play with the player's own hands on it.
function watch(g){
 const rows=[];let last=null;const frame=g.frame;let time=0;
 g.frame=function(dt=1/30){time+=dt;frame.call(this,dt);const html=g.document.documentElement,now=g.director.covered?'dark':g.director.active?'picture '+g.director.set:g.story.dialogueOpen?'talk':g.api.input.suspended?'held':'play';
  if(now!==last){last=now;rows.push({now,step:g.key(),map:g.state.mapId,t:time,hud:html.dataset.v03Cinema===undefined});}};
 return rows;
}
const PLACE={'warrior-v3':'village','warrior-plains':'great-plains','warrior-v4':'monster-forest','warrior-v5':'witch-cave'};
// A trip that takes its time, as the real one does; the party's bodies are the scene's and stay.
const slowTravel=g=>{g.api.travel=character=>new Promise(resolve=>{g.state.ready=false;setTimeout(()=>{g.go(PLACE[character]);g.stage.sync(g.state.mapId);void g.story.arrive(g.state.mapId);g.state.ready=true;resolve(true);},1200);});};

test('E21, the driver’s last word to the gate: dark, the wagon moving off, dark, the gate; the play is not back for a frame in between',async t=>{
 const g=start(t,{at:'E21/thanks'});slowTravel(g);await g.until(()=>g.party.ready);const rows=watch(g);stand(g,-84.6,-31);
 await g.until(()=>g.story.dialogueOpen);assert.ok(await play(g));assert.equal(g.key(),'E21/village','kept before she leaves: a reload goes on to the village');
 assert.ok(await g.until(()=>g.key()==='E22/arrive'&&!g.stage.leaving,900));await g.frames(3);
 const from=rows.findIndex(row=>row.now==='dark'),way=rows.slice(from);assert.deepEqual(way.map(row=>row.now),['dark','picture leave','dark','play'],JSON.stringify(rows));
 assert.notEqual(rows[from-1].now,'play');assert.equal(way[1].map,'great-plains');const seconds=way[2].t-way[1].t;assert.ok(seconds>2&&seconds<4,'seconds of it: '+seconds);
 for(const row of way.slice(0,-1))assert.equal(row.hud,false,'nothing of the play is written over it: '+row.now);
 assert.equal(g.state.mapId,'village');assert.equal(g.api.input.suspended,false,'she can walk');assert.equal(g.document.documentElement.dataset.v03Cinema,undefined,'and the play is on the screen again');
 // A few steps, and they are there to meet her.
 const s=g.step,p=g.hero.position;assert.ok(p.z>55.2,'before the gate');const walk=Math.hypot(p.x-s.at.x,p.z-s.at.z)-s.at.radius;assert.ok(walk>3&&walk<9,'metres to walk: '+walk);
 p.z=s.at.z+s.at.radius-.1;p.x=.3;assert.ok(await g.until(()=>g.story.dialogueOpen,40));
});
test('she sits on the wagon that moves off, and it does move',async t=>{
 const g=start(t,{at:'E21/thanks'});stand(g,-84.6,-31);await g.until(()=>g.party.ready);await play(g);assert.ok(await g.until(()=>g.director.set==='leave'&&!g.director.covered,120));
 let last=g.wagon.at.along;assert.ok(last<=0);await g.frames(20);const slow=last-g.wagon.at.along;last=g.wagon.at.along;await g.frames(20);assert.ok(last-g.wagon.at.along>slow,'quicker by the second');assert.equal(g.director.person('e').pose,'bench');
});
test('every other journey of the story: no play between the last word and the next picture',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 const all=elenaJournal('ko').QUESTS.flatMap(q=>q.steps.map(s=>({key:q.id+'/'+s.id,s})));let seen=0;
 for(let i=1;i<all.length;i++){
  if(!all[i].s.carry||all[i].key==='E21/village'||all[i].s.type!=='scene')continue; /* there and back in E23: v04-chapter2-errands.test.js */seen++;const g=createChapter2({at:all[i-1].key});
  try{
   slowTravel(g);await g.until(()=>g.party.ready,300);const rows=watch(g);assert.ok(await play(g),all[i-1].key);assert.equal(g.key(),all[i].key);const begun=rows.length;
   assert.ok(await g.until(()=>g.story.dialogueOpen,1500),all[i].key);const way=rows.slice(begun).map(row=>row.now);
   assert.ok(!way.includes('play'),all[i].key+': '+way.join(', '));assert.equal(g.state.mapId,all[i].s.map);assert.ok(await play(g),all[i].key+' goes on');
  }finally{g.dispose();}
 }
 assert.equal(seen,3);
});
test('a record opened at such a step goes on in the dark; one that cannot travel, or goes to the title on the way, is not kept there',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const [at,map] of [['E21/village','great-plains'],['E31/woods','village'],['E32/road','witch-cave'],['E33/rika','great-plains']]){
  const g=createChapter2({at});
  // The record stands on the map before it.
  try{slowTravel(g);g.go(map);g.stage.sync();const rows=watch(g);await g.until(()=>!g.stage.leaving&&g.state.mapId!==map,1500);assert.equal(g.stage.leaving,false,at);assert.notEqual(g.state.mapId,map,at);
   assert.ok(!rows.some(row=>row.now==='picture leave'),at);assert.ok(rows.slice(0,-1).every(row=>row.now!=='play'),at+' '+JSON.stringify(rows));assert.ok(g.key()!==at||await play(g),at);}finally{g.dispose();}
 }
 const h=createChapter2({at:'E21/village'});try{let asked=0;h.api.travel=async()=>{asked++;return false;};assert.ok(await h.until(()=>asked>=3&&!h.stage.leaving,900));await h.frames(20);assert.equal(h.director.covered,false);assert.equal(h.api.input.suspended,false);await h.frames(90);assert.ok(asked>3,'asked '+asked);}finally{h.dispose();}
 const g=createChapter2({at:'E21/thanks'});try{
  stand(g,-84.6,-31);await g.until(()=>g.party.ready);await play(g);await g.until(()=>g.director.set==='leave',120);g.title();assert.equal(g.stage.leaving,false);assert.equal(g.director.covered,false,'the title is not dark');
  slowTravel(g);g.resume();assert.ok(await g.until(()=>g.key()==='E22/arrive'&&!g.stage.leaving,900));assert.equal(g.director.covered,false);assert.equal(g.api.input.suspended,false);
 }finally{g.dispose();}
});
test('the data: the lame horse, the picture of the leaving and the places at the gate belong together',()=>{
 const {QUESTS,PARTY}=elenaJournal('ko'),steps=QUESTS[0].steps;assert.deepEqual(steps.filter(s=>s.lame).map(s=>s.id),['wagon','horse']);assert.ok(steps.at(-1).away.seconds<=3,'short');
 const arrive=QUESTS[1].steps[0],from=PARTY.find(row=>row.at==='E22/arrive').from;for(const row of arrive.gather)assert.ok(row.z<arrive.at.z&&from.z-row.z<16,'in sight of the gate');
 // The veil lies over #app: the loading picture, and what it says when a trip fails, would not be seen under it.
 assert.match(readFileSync(new URL('../src/v03/party/stage-director.js',import.meta.url),'utf8'),/html\[data-loading\] \.v04-fade\{visibility:hidden\}/);
});
