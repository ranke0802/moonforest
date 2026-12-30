// The end of chapter 2 (user, 2026-12-24): Rika gets up again and again, Elena becomes the witch in the middle of it, and the throne.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {createElenaTurnPlay} from '../src/v03/party/elena-turn-play.js';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createPartyRival} from '../src/v03/party/party-rival.js';
import {createPaintedFx,PAINTED_FX} from '../src/v03/painted-fx.js';
import {CHAPTER_ONE,chapterOneSpec,skillOf} from '../src/v03/party/rival-skill.js';
import {createSaveSession} from '../src/v03/save-slots.js';
import {GoldLoot} from '../src/gold-loot.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {levelExperience} from '../src/v03/character-progression.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {caveCameraCeilingHeight,caveSafeCameraRadius,prepareCaveCameraField} from '../src/witch-cave-camera.js';
import {createWitchCaveTerrain} from '../src/witch-cave-terrain.js';

const quiet=t=>{const real=console.warn;console.warn=()=>{};t.after(()=>{console.warn=real;});};
// The boss of chapter 1 as far as the played turn asks for it: a saint who rises, a fight whose cut lasts `cut` seconds.
function boss({cut=1.2,never=false,offline=false}={}){
 const made={fights:0,disposed:0,steps:[],hidden:[]};
 const foe=phase=>({kind:'elena',phase,active:true,get risesAgain(){return phase===1;},brain:{hp:100,durations:{idle:4,walk:1.2,cast:3}},actor:{position:{x:0,y:0,z:0},rotation:{y:0}},animator:{clips:[],transition(name){if(this.clips.at(-1)!==name)this.clips.push(name);},update(){}},hide(){this.active=false;made.hidden.push(phase);}});
 return {made,equip(battle){battle.elenaPool=[];battle.mourningPool=[];battle.preloadMourning=async()=>true;
   battle.activateResident=async(player,{phase,home})=>{await new Promise(resolve=>setTimeout(resolve,300));const one=foe(phase);one.actor.position.x=home.x;one.actor.position.z=home.z;(phase===2?battle.mourningPool:battle.elenaPool).push(one);battle.encounters.push(one);return true;};},
  load:battle=>async()=>{if(offline)throw new Error('offline');return {createElenaFight(){made.fights++;let t=0,stage=1,up=false;return {prepare:async()=>true,get cutActive(){return up;},get stage(){return stage;},cameraFocus:{x:1},parts:()=>({}),inspect:()=>({cut:up?t:null}),dispose(){made.disposed++;},
   update(dt,{step,player}){made.steps.push([step.id,player.position.x]);if(never||stage===2)return;const saint=battle().encounters.find(one=>one.phase===1);if(!saint||saint.brain.hp>0)return;up=true;player.position.x=40;t+=dt;
    if(t>=cut){up=false;stage=2;saint.active=false;const witch=foe(2);battle().mourningPool.push(witch);battle().encounters.push(witch);}}};}};}};
}
function world(t,at,kind){
 quiet(t);const restore=useFrameClock(),stub=boss(kind);let g=null;
 g=createChapter2({at,makeTurn:({api,party})=>{stub.equip(api.battle);return createElenaTurnPlay({api,party,doc:null,load:stub.load(()=>api.battle)});}});
 t.after(()=>{g.dispose();restore();});return {g,made:stub.made};
}
test('the turn: the cut of chapter 1 with the player in it, then she is the witch until the bout is over, and nothing of it stays',async t=>{
 const {g,made}=world(t,'E33/turn');
 g.hero.position.x=-42;g.hero.position.z=43; // where a record opened in the cave stands
 assert.ok(await g.until(()=>g.stage.turn?.phase==='cut',900));assert.equal(g.party.veiled,true);assert.ok(Math.hypot(g.hero.position.x-29,g.hero.position.z+27.4)<1,'before the altar');
 const x=g.hero.position.x;assert.ok(await g.until(()=>g.key()==='E33/witch',600));
 // Rika stood where the cut set her; the player was not moved.
 assert.equal(g.hero.position.x,x);assert.equal(g.stage.turn.worn,true);const witch=g.stage.turn.witch;assert.equal(witch.phase,2);assert.equal(witch.played,true);assert.equal(typeof witch.storyHold,'function');
 witch.storyHold(1/60);assert.equal(witch.actor.position.x,g.hero.position.x);
 assert.ok(await play(g));assert.equal(g.key(),'E33/fall');assert.equal(g.stage.turn,null);assert.equal(g.party.veiled,false);assert.equal(made.fights,1);assert.equal(made.disposed,1);
 assert.deepEqual(g.battle.encounters.filter(foe=>foe.kind==='elena'),[]);assert.equal(witch.active,false);assert.equal(witch.storyHold,null);
});
test('a record opened at the second bout: she is the witch already',async t=>{
 const {g}=world(t,'E33/witch');g.hero.position.x=-42;g.hero.position.z=43;assert.ok(await g.until(()=>g.stage.turn?.worn,900));assert.ok(await play(g));assert.equal(g.key(),'E33/fall');assert.equal(g.party.veiled,false);
});
for(const [name,kind] of [['it does not come',{offline:true}],['the cut never begins',{never:true}]])test('the turn when '+name+': the story goes on to the fall',async t=>{
 const {g}=world(t,'E33/turn',kind);assert.ok(await g.until(()=>g.key()==='E33/witch',3000));await g.frames(80);assert.equal(g.director.covered,false);
 if(kind.offline){assert.ok(await play(g));assert.equal(g.key(),'E33/fall');}
});
test('to the title in the middle of the turn: no witch and no dark stay behind it, and the step can still be finished',async t=>{
 const {g}=world(t,'E33/turn',{cut:4});assert.ok(await g.until(()=>g.stage.turn?.phase==='cut',900));await g.frames(30);
 g.title();await g.frames(20);assert.equal(g.party.veiled,false);assert.equal(g.stage.turn,null);assert.equal(g.director.covered,false);assert.deepEqual(g.battle.encounters.filter(foe=>foe.kind==='elena'),[]);
 g.resume();await g.frames(4);assert.ok(await g.until(()=>g.key()==='E33/witch',1500));
});
// Since 2026-12-30 the game's own models tell what the paintings told: a line may ask for an effect over a painting, none has to.
test('the painted effects: every one a line asks for is there, and one picture’s effect does not run on into the next',()=>{
 const rows=elenaJournal('ko').DIALOGUES,used=new Set(Object.values(rows).flat().map(line=>line.fx).filter(Boolean));
 for(const id of used)assert.ok(PAINTED_FX.includes(id),id);
 for(const [id,lines] of Object.entries(rows))for(const line of lines)if(line.crop||line.fx)assert.ok(line.illustration,id+' looks closer at a picture');
 const {document:page}=parseHTML('<html><head></head><body><div id="layer"></div></body></html>'),layer=page.getElementById('layer'),fx=createPaintedFx({doc:page,layer});
 for(const id of PAINTED_FX){fx.show(id);assert.equal(fx.shown,id);const drawn=layer.querySelector('.v04-paint-fx');assert.ok(drawn.innerHTML.length>0,id);fx.show(null);assert.equal(fx.shown,null);assert.equal(drawn.innerHTML,'',id+' is gone with its line');}
 assert.equal(layer.querySelectorAll('.v04-paint-fx').length,1);
});
test('the raid in the cave: beasts gone over to the dark come with the dead; where they cannot, one of the dead stands in',async t=>{
 for(const offline of [false,true]){
  quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E32/dark',beasts:!offline});
  try{assert.ok(await play(g));assert.notEqual(g.key(),'E32/dark');const kinds=g.foes.made.map(foe=>foe.kind);assert.equal(kinds.length,4);assert.equal(kinds.filter(kind=>kind==='corrupted-wolf').length,offline?0:2);assert.ok(!kinds.includes('ghoul-warrior'));}
  finally{g.dispose();restore();}
 }
});
// Seen in the game 2026-12-24: the saint was on her feet behind the dark before the cut had her, and killed the one who was to become her.
test('while the turn is on its way she is held, and nothing can hurt the player',async t=>{
 const {g}=world(t,'E33/turn');let seen=0;
 for(let i=0;i<900&&g.stage.turn?.phase!=='cut';i++){await g.frames(1);const saint=g.battle.encounters.find(foe=>foe.kind==='elena');if(g.stage.turn?.phase!=='coming')continue;if(saint){seen++;assert.equal(typeof saint.storyHold,'function');}assert.ok(!g.battle.combat||g.battle.combat.invulnerable>=.4);}
 assert.equal(g.stage.turn.phase,'cut');
});
// User, 2026-12-24: "do not take Elena's strength when Rika rises": only the blade costs her anything, and what she heals is hers.
test('the first bout: three falls and it goes on; nothing is taken from Elena for it, and she rests and heals as ever',async t=>{
 const {g}=world(t,'E33/duel');const at=g.story.log.step().at;g.hero.position.x=at.x;g.hero.position.z=at.z;
 assert.ok(await g.until(()=>g.stage.rival?.active,1500));const combat=g.battle.combat,top=g.battle.playerMaxHp??combat.maxHp,rival=g.stage.rival;combat.invulnerable=1e9;combat.hp=top-20;
 for(let n=0;n<3;n++){assert.equal(rival.rises,n);await g.until(()=>!rival.down&&!rival.inspect().rolling,200);for(let i=0;i<20&&!rival.down;i++){rival.take({damage:1e6,heavy:true});await g.frames(1);}combat.invulnerable=1e9;await g.until(()=>rival.rises>n||g.key()!=='E33/duel',400);assert.equal(combat.hp,top-20);}
 assert.ok(await g.until(()=>g.key()==='E33/fear',400));assert.equal(combat.unrested,undefined);
});
// An idle player lost the second bout in six seconds (2026-12-24): nobody had seen her get up once.
test('whoever only stands there is worn down, but not before the bout has shown what it is',async t=>{
 const {g}=world(t,'E33/duel');const at=g.story.log.step().at;g.hero.position.x=at.x;g.hero.position.z=at.z;
 assert.ok(await g.until(()=>g.stage.rival?.active,1500));const least=g.story.log.step().bout.least;assert.ok(least>=20);
 assert.ok(await g.until(()=>g.key()!=='E33/duel',5000));assert.ok(g.stage.rival.inspect().clock>=least,String(g.stage.rival.inspect().clock));
});
test('she says she will put the sword away with its point to the floor, and meets Elena with it raised',async t=>{
 const {g}=world(t,'E33/fall');assert.ok(await g.until(()=>g.stage.rival?.ready,900));assert.equal(g.stage.rival.lowered,true);
 const again=world(t,'E33/rika').g;assert.ok(await again.until(()=>again.stage.rival?.ready,900));assert.equal(again.stage.rival.lowered,false);
});
const shelf=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,get length(){return map.size;}};};
test('Rika has the numbers of this record’s own chapter 1, read while chapter 2 is played; without one, about what one ends it with',()=>{
 const local=shelf(),save=createSaveSession({local,session:shelf(),edition:'moonforest-0.4'});assert.equal(chapterOneSpec(save),CHAPTER_ONE);assert.equal(chapterOneSpec(null),CHAPTER_ONE);
 const wallet=new GoldLoot({storage:save.journey}),economy=createTownEconomy(wallet,{},{});assert.equal(economy.begin({level:15,gold:10,source:'t',bag:{'moon-longsword':1,'guard-armor':1},equipped:{sword:'moon-longsword',shield:null,armor:'guard-armor'}}),true);
 save.journey.setItem('v03-chapters-v1',JSON.stringify({id:2,done:[1],places:{}}));assert.equal(save.journey.getItem('moonforest-gold-ledger-v1'),null,'chapter 2 has its own');
 const spec=chapterOneSpec(save);assert.equal(spec.own,true);assert.equal(spec.level,15);assert.equal(spec.hp,260);assert.equal(spec.attack,11+14);assert.equal(spec.defense,6);
});
test('advanced to master, as the doppelganger has them',()=>{const a=skillOf(0),m=skillOf(1);assert.equal(a.defend,.88);assert.equal(m.defend,.96);assert.ok(m.see<a.see&&m.slip<a.slip&&m.sweep>a.sweep&&m.loose>a.loose&&m.tempo<a.tempo);});
test('a great light is rolled through and flies on; small ones are turned aside until she is out of breath, and then they land',async()=>{
 const {document}=parseHTML('<html><body><main id="app"></main></body></html>'),scene={},hero={position:new Vector3(0,0,0)},combat={hp:200,maxHp:200,defense:0,invulnerable:1e9};let threat=null;
 const api={world:{scene,terrain:{heightAt:()=>0},navigation:{free:()=>true,constrain(){},segmentClear:()=>true}},battle:{combat,playerMaxHp:200,get playerHp(){return combat.hp;}},getPlayer:()=>hero};
 const rival=createPartyRival({api,doc:document,host:document.body,random:()=>.3,incoming:()=>threat,makeFencer:async()=>({config:{dodge:{fps:60,forward:Array.from({length:150},(_,i)=>i/32)}},pose(){},roll(){},trail(){},cloth(){},show(){},dispose(){}})});
 await rival.load();rival.place(0,7,Math.PI);rival.begin({skill:[1,1]});for(let i=0;i<70;i++)rival.update(1/60,true);
 threat={id:1,heavy:true,seconds:.3};let rolled=0;for(let i=0;i<40&&!rolled;i++){rival.update(1/60,true);if(rival.inspect().rolling)rolled=i+1;}assert.ok(rolled>=5,'not before she has seen it: '+rolled);
 assert.equal(rival.take({damage:100,heavy:true,z:1}),'evaded');assert.equal(rival.inspect().hp,rival.inspect().spec.hp);threat=null;for(let i=0;i<120;i++)rival.update(1/60,true);
 const p=rival.self,seen=[];for(let i=0;i<14;i++){const d=Math.hypot(p.x,p.z)||1;seen.push(rival.take({damage:30,x:p.x/d,z:p.z/d}));}// (as many as it takes: since she fights with the four cuts, 2026-12-30, she stands there with less breath, and the last of the fourteen finds her down)
 const met=seen.filter(how=>how!=='missed'),first=met.indexOf('hit');assert.equal(met[0],'blocked');assert.ok(first>1&&!met.slice(first).includes('blocked'),met.join(' '));assert.equal(met.at(-1),'hit');rival.dispose();
});
// Measured in play 2026-12-25: with no beast left in the cave the battle rests, the moment after a blow in which nothing hits never ended,
// and for the rest of the bout Rika's blade went through her.
test('after a blow the next one can land again, also when the battle has nobody left',async()=>{
 const {document}=parseHTML('<html><body><main id="app"></main></body></html>'),hero={position:new Vector3(0,0,0)};let s=7,hits=0,last=1e6,potions=0;
 const combat={hp:1e6,maxHp:1e6,defense:0,invulnerable:0,update(dt){this.invulnerable=Math.max(0,this.invulnerable-dt);potions+=dt;}},rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 const api={world:{scene:{},terrain:{heightAt:()=>0},navigation:{free:()=>true,constrain(){},segmentClear:()=>true}},battle:{active:false,combat,playerMaxHp:1e6,get playerHp(){return combat.hp;}},getPlayer:()=>hero};
 const rival=createPartyRival({api,doc:document,host:document.body,random:rnd,makeFencer:async()=>({config:{dodge:{fps:60,forward:Array.from({length:57},(_,i)=>i/17)}},pose(){},roll(){},trail(){},cloth(){},show(){},dispose(){}})});
 await rival.load();rival.place(0,5,Math.PI);rival.begin({skill:[1,1],longest:999});for(let i=0;i<60*20;i++){rival.update(1/60,true);if(combat.hp<last){hits++;last=combat.hp;}}
 assert.ok(hits>5,hits+' in twenty seconds, standing still');assert.ok(Math.abs(potions-20)<.1,'and a potion goes on working');rival.dispose();
});
// Deployed 2026-12-25: her face (pleaLow) had been measured with the cave's camera guard out of the way. With it the lens was drawn in to .15 m
// of a point inside the altar's steps, and their cloth filled the picture.
test('the guard of the cave leaves every lens of her fall where it was put',async()=>{
 await prepareCaveCameraField();const terrain=createWitchCaveTerrain();
 for(const id of ['altar','altarAlone','altarFall']){const set=STAGE_SETS[id],fx=Math.sin(set.yaw),fz=Math.cos(set.yaw),ground=terrain.heightAt(set.at.x,set.at.z),put=([r,f,u])=>new Vector3(set.at.x+fz*r+fx*f,ground+u,set.at.z-fx*r+fz*f);
  for(const [name,cam] of Object.entries(set.cams)){
   const eye=put(cam.eye),aim=put(cam.aim),d=eye.subtract(aim),want=d.length(),base=aim.clone();base.y=Math.max(terrain.heightAt(base.x,base.z)+(set.floor?.24:1.55),Math.min(caveCameraCeilingHeight(base.x,base.z)-.65,base.y));
   const got=caveSafeCameraRadius(terrain,base,Math.atan2(d.z,d.x),Math.acos(d.y/want),want,{upward:false});assert.ok(got>want*.9,`${id} ${name}: ${got.toFixed(2)} of ${want.toFixed(2)} m`);
  }
 }
});
