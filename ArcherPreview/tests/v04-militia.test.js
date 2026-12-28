import test from 'node:test';
import assert from 'node:assert/strict';
import {CALLS,FIGHTERS,GUARDS_1,HEALING,IDLE_LINES,RACK,SHOUTS,WOUNDED,guards2,wordsOf} from '../src/v03/data/militia.js';
import {WEAPONS} from '../src/v03/militia/militia-arms.js';
import {PREY,createPrey,dropPrey,shareFoes} from '../src/v03/militia/militia-prey.js';
import {createWounds,WOUND_KEY} from '../src/v03/militia/militia-wounds.js';
import {MILITIA,createMilitia} from '../src/v03/militia/militia.js';
import {unseen} from '../src/v03/attack-tells.js';
import {ChapterEnemyBrain,CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

const at=(x,z)=>({x,y:0,z,set(a,b,c){this.x=a;this.y=b;this.z=c;}});
const foe=(id,x,z,more={})=>{const brain=new ChapterEnemyBrain({...CHAPTER_COMBAT['goblin-warrior']},{idle:1,move:1,attack:1,hit:.4,dead:1},'goblin-warrior');brain.engaged=true;return {id,raider:true,active:true,corpseGone:false,kind:'goblin-warrior',profile:CHAPTER_COMBAT['goblin-warrior'],radius:.35,brain,actor:{position:at(x,z),rotation:{y:0}},world:{attackTurn:{holder:null}},attackRange(){return this.profile.reach;},attackDamage:()=>40,isHeavyAttack:()=>false,...more};};
const store=()=>{const map=new Map();return {map,getItem:key=>map.get(key)??null,setItem(key,value){map.set(key,String(value));},removeItem(key){map.delete(key);}};};

test('the roster: weapons that exist, a place in the rack for all but the one who always carries his, words in five languages',()=>{
 for(const [id,row] of Object.entries(FIGHTERS)){assert.ok(WEAPONS[row.weapon],id);assert.equal(RACK.slots.includes(row.weapon),!row.always,id);assert.ok(row.guard>0&&row.guard<1&&row.hp>0);}
 assert.equal(FIGHTERS['foster-father'],undefined,'he cannot walk');assert.deepEqual(Object.keys(FIGHTERS).filter(id=>FIGHTERS[id].always),['youth','halian'],'Jeffrey has it on his back, Halian at his hip');
 for(const lists of [SHOUTS,WOUNDED,IDLE_LINES])for(const [key,rows] of Object.entries(lists))for(const row of rows){assert.equal(row.length,5,key);assert.ok(row.every(text=>text.length>3&&text.length<130),key);assert.equal(new Set(row).size,5,key);}
 assert.equal(wordsOf(SHOUTS.chief,'ja')[0],SHOUTS.chief[0][2]);assert.equal(wordsOf(SHOUTS.chief,'xx')[0],SHOUTS.chief[0][1]);
});
test('who is called where: everybody named stands on the village map then, Halian only in chapter 2, nobody from the last evening on',()=>{
 const c2=elenaJournal('ko'),here=(list,id,key)=>list.some(n=>n.id===id&&n.map==='village'&&(!n.during||n.during.includes(key))&&!n.absent?.includes(key));
 for(const [key,call] of Object.entries(CALLS)){
  const list=key==='W01'?chapter1.NPCS:c2.NPCS;assert.ok(call.who.includes(call.ring));assert.ok(call.share>=.2&&call.share<=.45);
  for(const id of call.who)assert.ok(here(list,id,key==='W01'?'M04/ask':key),key+' '+id);
  if(key!=='W01'){const [q,s]=key.split('/'),step=c2.QUESTS.find(row=>row.id===q).steps.find(row=>row.id===s);assert.ok(step.raid&&step.map==='village',key);}
 }
 assert.ok(!CALLS.W01.who.includes('halian')&&CALLS['E26/raid'].who.includes('halian'));
 assert.ok(!Object.keys(CALLS).some(key=>/^E3|^E28/.test(key)),'that evening nobody comes');
 assert.ok(CALLS['E24/hold'].spare,'the two count seven themselves');
 for(const id of ['guard-1','guard-2'])for(const key of ['E24/night','E27/moon','E30/stand','E30/farewell'])assert.ok(!here(c2.NPCS,id,key),id+' '+key);
 for(const n of [...GUARDS_1,...guards2([])])assert.ok(n.visual==='guard'&&n.name==='보초병');
});
test('raiders are dealt out: one always for the player, two at most to a villager, nobody turns in the middle of a blow',()=>{
 const player=at(0,58),a=createPrey('a',()=>{}),b=createPrey('b',()=>{});a.position.set(-3,0,58);b.position.set(3,0,58);a.open=b.open=true;
 const foes=[foe('1',-3,60),foe('2',-2.6,60.5),foe('3',-3.4,61),foe('4',3,60),foe('5',2.6,61),foe('6',0,60)];
 for(let i=1;i<9;i++)shareFoes(foes,[a,b],player,i*PREY.keep);
 const on=p=>foes.filter(f=>(f.prey??null)===p).length;assert.ok(on(null)>=Math.round(6*PREY.forPlayer),'player '+on(null));assert.ok(on(a)>=1&&on(a)<=2);assert.ok(on(b)>=1&&on(b)<=2);
 // One left: the player's, always.
 const last=foe('7',-3,59);last.brain.mode='idle';for(let i=1;i<5;i++)shareFoes([last],[a],player,20+i*4);assert.equal(last.prey??null,null);
 // In the middle of a blow it stays with whom it has begun with; one who has fallen is left at once.
 const mine=foes.find(f=>f.prey===a);mine.brain.mode='attack';shareFoes(foes,[a,b],player,90);assert.equal(mine.prey,a);a.open=false;shareFoes(foes,[a,b],player,91);assert.ok(foes.every(f=>f.prey!==a));
 assert.ok(foes.filter(f=>f.prey).every(f=>unseen(f)),'what is not meant for the player does not warn him');dropPrey(foes);assert.ok(foes.every(f=>!f.prey&&!unseen(f)));
});
test('the leader of a horde goes for the player only, and a turn to strike the player is given back by whoever turns away',()=>{
 const player=at(0,58),a=createPrey('a',()=>{});a.position.set(-1,0,60);a.open=true;const boss=foe('h',-1,61,{profile:{...CHAPTER_COMBAT['hobgoblin-boss']}}),one=foe('1',-1.2,61),two=foe('2',0,60);one.world.attackTurn.holder=one;
 for(let i=1;i<6;i++)shareFoes([boss,one,two],[a],player,i*4);assert.equal(boss.prey??null,null);assert.equal(one.prey,a);assert.equal(one.world.attackTurn.holder,null);
});
test('a blow reaches the villager it is for, from the front and near enough only',()=>{
 const got=[],a=createPrey('a',(...row)=>got.push(row));a.position.set(0,0,1.3);const g=foe('1',0,0);a.struckBy(g,[{}]);assert.equal(got.length,1);assert.equal(got[0][1],40);
 g.actor.rotation.y=Math.PI;a.struckBy(g,[{}]);a.position.set(0,0,3);g.actor.rotation.y=0;a.struckBy(g,[{}]);assert.equal(got.length,1);g.brain.stagger=1;a.position.set(0,0,1);a.struckBy(g,[{}]);assert.equal(got.length,1);
});
test('wounds: a day by the clock, two of a told chapter, one sooner by her light once, kept under a key of its own, nonsense is a healthy village',()=>{
 const s=store(),w=createWounds({storage:()=>s});w.bind(WOUND_KEY);w.pass(9);w.hurt('chief');assert.ok(w.is('chief')&&!w.is('smith'));assert.deepEqual([...s.map.keys()],[WOUND_KEY]);
 let hour=9;const run=hours=>{for(let i=0;i<hours*4;i++){hour=(hour+.25)%24;w.pass(hour);}};run(23);assert.ok(w.is('chief'));
 const again=createWounds({storage:()=>s});again.bind(WOUND_KEY);assert.ok(again.is('chief'),'after a reload');assert.ok(again.left('chief')<.3&&again.left('chief')>0);
 run(2);assert.ok(!w.is('chief'));
 w.hurt('smith');w.pass(hour,3);w.hurt('smith');assert.equal(w.ease('smith'),'eased');assert.equal(w.ease('smith'),null,'once for a wound');assert.ok(Math.abs(w.left('smith')-(HEALING.told-HEALING.light))<1e-6);w.pass(hour,4);assert.ok(!w.is('smith'));w.pass(hour);
 // The story sets the clock back: no days pass by that, and a told chapter's days are its quests.
 w.hurt('youth');w.pass(12);w.pass(11.9);assert.ok(w.left('youth')>.8);const t=createWounds({storage:()=>s});t.bind('x');t.pass(5,5);t.hurt('chief');t.pass(20,6);assert.ok(t.is('chief'));t.pass(3,7);assert.ok(!t.is('chief'));
 for(const junk of ['','{','null','[]','{"hurt":{"chief":3}}','{"days":"x","hurt":{"chief":{"until":"soon"}}}']){s.setItem('j',junk);const j=createWounds({storage:()=>s});j.bind('j');assert.deepEqual(j.list,[]);}
 const dead=createWounds({storage:()=>{throw new Error('no storage');}});dead.bind('a');dead.hurt('chief');assert.ok(dead.is('chief'));
});

// ---- a whole raid without a scene ----
function raid({foes,playerDps=60,seconds=60,who=null,attack=20,key='E26/raid',hurt=[],owed=[],fallen=null,s=store()}={}){
 const log={...(fallen?{snapshot:()=>({count:fallen()})}:{}),step:()=>raidOver?{type:'scene'}:{id:key.split('/')[1],map:'village',raid:{}},quest:()=>({id:key.split('/')[0]})},cast=[];let raidOver=false;
 for(const id of Object.keys(FIGHTERS)){
  const p={x:4,z:40+cast.length*1.5};let driven=null,walking=false;cast.push({npc:{id,name:id,x:p.x,z:p.z},x:p.x,z:p.z,visual:{height:1.75,yaw:0,get position(){return driven??p;},get walking(){return walking;},drive(d){if(!d&&driven){p.x=driven.x;p.z=driven.z;}driven=d;},get driven(){return !!driven;},layer(fn){this.fn=fn;},get layered(){return !!this.fn;},slow(k){this.easy=k;},roam(){},talk(){},place(x,y,z){p.x=x;p.z=z;},walkTo(x,z){p.x=x;p.z=z;}}});}
 const player={position:at(0,58)},battle={encounters:foes,playerHp:100,playerMaxHp:100},said=[];
 const api={battle,getPlayer:()=>player,attackPower:()=>attack,world:{mapId:'village',scene:{getUniqueId(){},getTransformNodeByName:()=>null},terrain:{heightAt:()=>0},navigation:null,v03Remaster:{hour:12}}};
 const weapons=new Map(Object.entries(WEAPONS).map(([id,spec])=>[id,{id,spec,where:RACK.slots.includes(id)?'rack':null,node:{position:{y:0}},step(){},put(name){this.where=name;},moving:false}]));
 const arms={ready:Promise.resolve(true),weapons,get:id=>weapons.get(id),store(id){weapons.get(id).where='rack';},rope:null,disposed:0,dispose(){this.disposed++;}};
 const strokes={clips:Object.fromEntries(['oberhau-right','oberhau-left','scheitelhau','zwerchhau','unterhau','thrust'].map(id=>[id,{id,seconds:1.17,hit:.5,power:1}]))};
 const story={started:true,people:cast,log,waves:null,dialogueOpen:false,cutActive:false,sceneActive:false,say:(m,t)=>said.push([m.npc.id,t]),rehome(){}};let seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const militia=createMilitia({api,story,content:{PARTY:[],QUESTS:[{id:key.split('/')[0]}]},storage:()=>s,random,makeArms:()=>arms,drill:()=>Promise.resolve({strokes})});for(const id of hurt){militia.wounds.bind(WOUND_KEY);militia.wounds.hurt(id);}for(const id of owed){militia.wounds.bind(WOUND_KEY);militia.wounds.owe(id);}
 return {militia,story,cast,api,arms,said,store:s,player,finish(){raidOver=true;},async run(time=seconds,each=null){
  await militia.prepare('village');const dt=1/30;let near=0;
  for(let i=0;i<time*30;i++){
   // What the draw would do: the weapon goes where it is wanted.
   for(const f of militia.line){const w=weapons.get(f.spec.weapon);if(f.want&&f.want!=='rack')w.where=f.want;f.seen=0;}
   for(const g of foes){
    if(!(g.brain.hp>0))continue;g.brain.stagger=Math.max(0,g.brain.stagger-dt);const target=g.prey?.position??player.position,p=g.actor.position,dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||1;g.actor.rotation.y=Math.atan2(dx,dz);if(d>1.2){p.x+=dx/d*2.2*dt;p.z+=dz/d*2.2*dt;}
    else if((g.beat=(g.beat??0)+dt)>1.7&&g.prey){g.beat=0;g.prey.struckBy(g,[{}]);}
   }
   const mine=foes.find(g=>g.brain.hp>0&&!g.prey);if(mine&&playerDps)mine.brain.hp-=playerDps*dt;
   militia.update(dt,{ready:true,mapId:'village'});each?.(i*dt);for(const f of militia.line)for(const o of militia.line)if(f!==o)near=Math.max(near,.5-Math.hypot(f.x-o.x,f.z-o.z));
  }return near;}};
}
const RAID={id:'raid',map:'village',raid:{}};
const horde=n=>Array.from({length:n},(_,i)=>foe('w'+i,(i%4-1.5)*2,66+(i/4|0)*2));
test('a raid: bell first, everybody armed and in the line, they do their share and no more',async()=>{
 const foes=horde(8);for(const g of foes)g.brain.hp=g.brain.maxHp=600;const g=raid({foes,playerDps:55});let rung=false,armed=0;
 await g.run(48,()=>{const l=g.militia.line;if(l.some(f=>f.mode==='bell'))rung=true;armed=Math.max(armed,l.filter(f=>f.want==='hand').length);});
 const i=g.militia.inspect();assert.ok(rung);assert.equal(armed,7,'seven with a weapon in hand');assert.ok(i.ours>0,'they strike');const share=i.ours/i.yours;assert.ok(share<=CALLS['E26/raid'].share+.12,`share ${share}`);assert.ok(share>=.15,`share ${share}`);
 assert.ok(g.said.length>=2&&g.said.every(([,t])=>typeof t==='string'));
});
test('without the player nothing is won: their share stops at its beginning, and the last foe is his',async()=>{
 const foes=horde(5);for(const f of foes)f.brain.hp=f.brain.maxHp=500;const g=raid({foes,playerDps:0});await g.run(60);assert.ok(g.militia.inspect().ours<MILITIA.first*3.6,'ours '+g.militia.inspect().ours);assert.ok(foes.filter(f=>f.brain.hp>0).length>=4);
 const one=horde(1);one[0].brain.hp=one[0].brain.maxHp=60;const h=raid({foes:one,playerDps:0});await h.run(40);assert.ok(one[0].brain.hp>0);
});
test('whoever goes down kneels, is left alone, is hurt afterwards and does not come to the next one; her light gets him up',async()=>{
 const foes=horde(8);for(const f of foes){f.attackDamage=()=>400;f.brain.hp=f.brain.maxHp=9000;}const g=raid({foes,playerDps:5});await g.run(40);
 const fallen=g.militia.line.filter(f=>f.mode==='down');assert.ok(fallen.length>=2,'fallen '+fallen.length);assert.ok(fallen.every(f=>!f.prey.open&&foes.every(o=>o.prey!==f.prey)&&f.what.pose==='down'));
 const one=fallen[0];g.militia.heard({type:'tend',x:one.x,z:one.z});assert.equal(one.mode==='down',false);assert.ok(one.hp>=one.maxHp*.3);await g.run(25);
 const still=g.militia.line.filter(f=>f.mode==='down').map(f=>f.id);assert.ok(still.length);g.finish();await g.run(1);assert.ok(FIGHTERS&&still.every(id=>g.cast.find(m=>m.npc.id===id).tied===true),'nobody sends them out of the rain (rain-shelter.js)');assert.equal(g.militia.calling,null);assert.deepEqual(g.militia.wounds.list.sort(),still.sort());assert.ok(foes.every(f=>!f.prey));
 const m=g.cast.find(m=>m.npc.id===still[0]);assert.ok(g.militia.sore(m)[0].text.length>5);assert.equal(m.visual.easy,.62);
 const h=raid({foes:horde(4),hurt:[still[0]]});await h.run(6);assert.ok(!h.militia.line.some(f=>f.id===still[0]));assert.ok(h.militia.line.length>=5);
});
test('the bars: foes first, then the villagers in the fight; nobody after it; everything is let go with the map',async()=>{
 const foes=horde(4),g=raid({foes});assert.equal(g.militia.bars(foes),foes);await g.run(20);const list=g.militia.bars(foes);assert.deepEqual(list.slice(0,4),foes);assert.ok(list.length>4&&list.slice(4).every(b=>b.kind==='villager'&&b.minorEnemy&&b.actor.position));
 g.militia.leave();assert.equal(g.militia.bars(foes),foes);assert.equal(g.arms.disposed,1);assert.equal(g.militia.line.length,0);assert.ok(foes.every(f=>!f.prey));assert.ok(g.cast.every(m=>!m.visual.driven&&!m.visual.layered));
});
test('the line goes out with the player and comes back; the one behind it stays at the gate',async()=>{
 const g=raid({foes:horde(4).map(f=>{f.actor.position.z+=60;return f;}),playerDps:0});g.player.position.z=66;await g.run(26);const z=id=>g.militia.line.find(f=>f.id===id).z;assert.ok(z('guard-1')>62,'out '+z('guard-1'));assert.ok(z('halian')<54,'rear '+z('halian'));
 g.player.position.z=50;await g.run(12);assert.ok(z('guard-1')<59.5,'back '+z('guard-1'));
});

// ---- 2026-12-26: the two stand alone until four have fallen; whom she has healed is there from the beginning, once ----
test('E26: nobody of the village until four have fallen, then the bell and everybody; what the two did alone gives the others no share',async()=>{
 assert.equal(CALLS['E26/raid'].after,4);assert.equal(CALLS.W01.after,undefined);assert.equal(CALLS['E24/hold'].after,undefined);
 const foes=horde(8);for(const f of foes)f.brain.hp=f.brain.maxHp=600;let count=0;const g=raid({foes,playerDps:55,fallen:()=>count});
 await g.run(20);assert.equal(g.militia.line.length,0);assert.equal(g.said.length,0);assert.equal(g.militia.bars(foes).length,8);
 count=4;let rung=false,most=0;await g.run(1,()=>{const i=g.militia.inspect();most=Math.max(most,i.ours);});assert.equal(g.militia.line.length,7);assert.deepEqual(g.said[0],['guard-1',SHOUTS.bell.map(r=>r[0]).find(t=>t===g.said[0][1])]);assert.ok(g.militia.inspect().yours<200,'counted from the bell');
 await g.run(25,()=>{if(g.militia.line.some(f=>f.mode==='bell'))rung=true;});assert.ok(rung);assert.ok(g.militia.inspect().ours>0);
});
test('whom she has healed stands with them from the beginning, stronger, with a word of his own; it is kept with the record and spent by the fight',async()=>{
 const s=store(),foes=horde(6);for(const f of foes)f.brain.hp=f.brain.maxHp=900;let count=0;const g=raid({foes,playerDps:20,owed:['guard-1'],fallen:()=>count,s});
 assert.deepEqual(JSON.parse(s.getItem(WOUND_KEY)).owed,['guard-1']);await g.run(12);
 assert.deepEqual(g.militia.line.map(f=>f.id),['guard-1']);const one=g.militia.line[0];assert.equal(one.maxHp,Math.round(FIGHTERS['guard-1'].hp*1.25));assert.equal(one.bar.brain.maxHp,one.maxHp);assert.notEqual(one.mode,'bell','no bell for him alone');
 assert.equal(g.said[0][0],'guard-1');assert.ok(SHOUTS.owed.some(r=>r[0]===g.said[0][1]));
 count=4;let ringer=null;await g.run(4,()=>{ringer??=g.militia.line.find(f=>f.mode==='bell')?.id??null;});assert.equal(ringer,'guard-2','somebody else rings');assert.equal(g.militia.line.length,7);
 g.finish();await g.run(1);assert.equal(g.militia.wounds.owes('guard-1'),false);assert.equal(one.maxHp,FIGHTERS['guard-1'].hp);
});
test('a debt: her light on a wound, or on one who was down in the fight; chapter 1 knows nothing of it',async()=>{
 const foes=horde(8);for(const f of foes){f.attackDamage=()=>400;f.brain.hp=f.brain.maxHp=9000;}const g=raid({foes,playerDps:5});await g.run(40);
 const one=g.militia.line.find(f=>f.mode==='down');g.militia.heard({type:'tend',x:one.x,z:one.z});const near=g.militia.line.filter(f=>f.earned).map(f=>f.id);assert.ok(near.includes(one.id));g.finish();await g.run(1);for(const id of near)assert.ok(g.militia.wounds.owes(id));
 const again=createWounds({storage:()=>g.store});again.bind(WOUND_KEY);assert.ok(again.owes(one.id),'after a reload');
 const w=createWounds({storage:()=>store()});w.bind('x');w.owe('chief');w.quit('chief');assert.equal(w.owes('chief'),false);
 // Hurt and healed in the ward: he owes her, and comes with his bandage.
 const h=raid({foes:horde(2),hurt:['smith'],fallen:()=>0});await h.militia.prepare('village');h.militia.update(1,{ready:false,mapId:'village'});h.story.log.step=()=>({type:'talk'});await h.run(1);
 const at=h.cast.find(m=>m.npc.id==='smith').visual.position;h.militia.heard({type:'tend',x:at.x,z:at.z});assert.ok(h.militia.wounds.owes('smith')&&h.militia.wounds.is('smith'));
 h.story.log.step=()=>RAID;await h.run(2);assert.deepEqual(h.militia.line.map(f=>f.id),['smith']);
 // W01.
 const c=raid({foes:horde(6),key:'W01',owed:['smith']});c.story.waves={phase:'fight'};c.story.log.step=()=>null;await c.run(3);const smith=c.militia.line.find(f=>f.id==='smith');assert.equal(smith.maxHp,FIGHTERS.smith.hp);
});
