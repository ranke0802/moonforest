// The gathered light of Elena (user 2026-12-26): a circle before her for each foe, and rays that pour out of them. And what a blow of the
// two does to a foe besides its damage (party-blow.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core';
import {createPartyMagic,strikeFoe} from '../src/v03/party/party-magic.js';
import {VOLLEY} from '../src/v03/party/party-volley.js';
import {HANDS,createHands} from '../src/v03/party/party-blow.js';
import {ChapterEnemyBrain,CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import {lightBolt,lightLance,lightRain} from '../src/v03/strike-power.js';
import {bareStage,partyStage} from './helpers/party-stage.js';

const at={x:0,y:0,z:0},hand={x:0,y:1.15,z:.4},DT=1/60;
const foeAt=(x,z,hp=1e6)=>({active:true,radius:.45,brain:{hp},actor:{position:new Vector3(x,0,z)}});
async function stage(t,foes,more={}){
 const {scene}=bareStage(t),blows=[];let clock=0;
 const magic=createPartyMagic({scene,ground:()=>0,prepare:async()=>{},encounters:()=>foes,onHit:(foe,blow)=>{blows.push({foe:foes.indexOf(foe),at:clock,...blow});foe.brain.hp-=blow.damage;return 'hit';},...more});await magic.preparation;t.after(()=>magic.dispose());
 const run=(seconds,each=()=>{})=>{for(let i=0,n=Math.round(seconds/DT);i<n;i++){each();magic.update(DT);clock+=DT;}};
 const gather=(seconds,dark=0)=>{let down=.23;run(seconds-.23,()=>magic.charge(0,at,0,hand,down+=DT,dark));};
 return {scene,magic,blows,run,gather,get clock(){return clock;}};
}
test('a circle for each foe before her: more of them and larger the longer she gathers, never more than five, none for whoever stands behind',async t=>{
 const foes=[foeAt(-4,5),foeAt(-2,7),foeAt(0,6),foeAt(2,7),foeAt(4,5),foeAt(5,8),foeAt(0,-3)],f=await stage(t,foes),seen=[];
 let down=.23,last=0;f.run(1.1,()=>{f.magic.charge(0,at,0,hand,down+=DT);const n=f.magic.volley.count;assert.ok(n>=last);last=n;seen.push([down,n]);});
 assert.equal(seen.find(row=>row[0]>.40)[1],1);assert.equal(f.magic.volley.count,VOLLEY.most);assert.ok(seen.filter((row,i)=>i&&row[1]!==seen[i-1][1]).length===4,'one after another');
 const rows=f.magic.volley.rows.slice(0,5);assert.ok(rows.every(row=>row.foe!==foes[6]));assert.equal(new Set(rows.map(row=>row.foe)).size,5);
 // Each is turned to its own foe, and they stand from left to right as the foes do: no ray crosses another.
 for(const row of rows){const p=row.foe.actor.position,way=Math.atan2(p.x-row.x,p.z-row.z);assert.ok(Math.abs(Math.atan2(Math.sin(way-row.yaw),Math.cos(way-row.yaw)))<.05);assert.ok(row.y>.9&&row.y<2.4);}
 const order=[...rows].sort((a,b)=>a.x-b.x).map(row=>Math.atan2(row.foe.actor.position.x,row.foe.actor.position.z-.4));assert.deepEqual(order,[...order].sort((a,b)=>a-b));
 for(let i=0;i<5;i++)for(let k=i+1;k<5;k++)assert.ok(Math.hypot(rows[i].x-rows[k].x,rows[i].y-rows[k].y)>rows[i].size,'side by side');
});
test('nobody there: one circle straight on, and the rays go straight on',async t=>{
 const f=await stage(t,[]);f.gather(1.2);assert.equal(f.magic.volley.count,1);assert.equal(f.magic.volley.rows[0].foe,null);assert.equal(f.magic.volley.rows[0].yaw,0);
 assert.ok(f.magic.pour(()=>100)>.8);f.run(2);assert.equal(f.blows.length,0);assert.equal(f.magic.live,0);
});
test('let go: twelve to twenty-four rays in about a second, worth what the gathered light is worth, and more the more foes share them',async t=>{
 for(const [held,base,power] of [[.45,12,0],[1.2,18,1]])for(const n of [1,3,5]){
  const open=power?n:1,rays=Math.min(24,base+2*(open-1)),every=Math.min(VOLLEY.every,1.3/rays);
  const foes=Array.from({length:n},(_,i)=>foeAt((i-(n-1)/2)*3,6)),f=await stage(t,foes);f.gather(held);const seconds=f.magic.pour((q,circles)=>lightRain(20,q,circles));assert.ok(Math.abs(seconds-rays*every)<.08&&seconds<1.31,seconds+'');
  f.run(3);const sum=f.blows.reduce((a,b)=>a+b.damage,0),want=Math.round(lightRain(20,power,open));assert.ok(Math.abs(f.blows.length-rays)<=1,held+' '+f.blows.length);assert.ok(Math.abs(sum-want)<=want*.05,sum+' for '+want);
  // Gathering pays: a foe among several still has more of it than of a tap, and one alone as much as of the old lance or a little more.
  if(open===1)assert.ok(want>=Math.round(lightLance(20))&&want<=lightLance(20)*1.21);assert.ok(want/open>lightBolt(20),want/open+' each');
  const gaps=f.blows.slice(1).map((row,i)=>row.at-f.blows[i].at),span=f.blows.at(-1).at-f.blows[0].at;assert.ok(span<1.4&&span>.7,'span '+span);assert.ok(Math.max(...gaps)<.13);
  // Shared evenly; the first and the last of each foe are the ones that are felt.
  if(held>1)for(let i=0;i<n;i++){const own=f.blows.filter(row=>row.foe===i);assert.ok(own.length>=Math.floor(rays/n)-1);assert.equal(own.filter(row=>row.heavy).length,2);assert.ok(own.at(-1).last);}
  assert.equal(f.magic.live,0);assert.equal(f.magic.volley.mode,'off');
 }
});
test('no ray goes through anybody: whoever stands in between has it',async t=>{
 const front=foeAt(0,4),back=foeAt(0,9),foes=[back,front],f=await stage(t,foes);f.gather(.45);f.magic.pour(()=>60);f.run(2);assert.ok(f.blows.length>=11);assert.ok(f.blows.every(row=>foes[row.foe]===front));
});
test('a foe that falls leaves its circle to the others; broken off, no ray leaves any more',async t=>{
 const foes=[foeAt(-2,6,8),foeAt(2,6)],f=await stage(t,foes);f.gather(1.2);f.magic.pour(()=>120);f.run(2);const later=f.blows.filter(row=>row.at>f.blows[0].at+.5);assert.ok(later.length>6&&later.every(row=>row.foe===1));assert.ok(f.blows.reduce((a,b)=>a+b.damage,0)>=118);
 const g=await stage(t,[foeAt(0,6)]);g.gather(1.2);g.magic.pour(()=>120);g.run(.3);g.magic.drop(0);const had=g.blows.length;g.run(1);assert.ok(g.blows.length<=had+2);assert.equal(g.magic.live,0);
});
test('two draws at the most and nothing new: the circles before her are drawn with the others',async t=>{
 const f=await stage(t,[foeAt(-2,6),foeAt(0,6),foeAt(2,6)]),{scene,magic}=f,count=()=>scene.meshes.filter(mesh=>mesh.isEnabled()).length,meshes=scene.meshes.length,materials=scene.materials.length;let most=0;
 for(let i=0;i<4;i++){let down=.23;f.run(.95,()=>{magic.charge(0,at,0,hand,down+=DT,i%2);most=Math.max(most,count());});magic.pour(()=>90);f.run(2.8,()=>{most=Math.max(most,count());assert.ok(magic.light.room>20,'room '+magic.light.room);});}
 assert.equal(most,2);assert.equal(count(),0);assert.equal(scene.meshes.length,meshes);assert.equal(scene.materials.length,materials);
});
test('played: hold and let go pours; she stands behind it until it has; a roll breaks it off',async t=>{
 const {party,frame,battle,controller}=await partyStage(t);battle.encounters[0].actor.position.z=6;party.set({members:['elena'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<5;i++)frame();
 const volley=()=>party.inspect().magic.volley,still={x:0,y:0};
 party.attackHeld('key',true);for(let i=0;i<75;i++)frame();assert.equal(volley().mode,'hold');assert.equal(volley().circles,1);party.attackHeld('key',false);for(let i=0;i<20;i++)frame();
 assert.equal(volley().mode,'pour');assert.equal(party.steer({x:1,y:0},still),still);assert.equal(party.deeds.lance,1);const threat=party.incoming(battle.encounters[0]);assert.ok(threat.heavy);const id=threat.id;for(let i=0;i<20;i++)frame();assert.equal(party.incoming(battle.encounters[0]).id,id,'one threat, not eighteen');
 for(let i=0;i<90;i++)frame();assert.equal(volley().mode,'off');assert.equal(party.inspect().casting,null);assert.ok(party.inspect().magic.hits>=16,'hits '+party.inspect().magic.hits);
 party.attackHeld('key',true);for(let i=0;i<75;i++)frame();party.attackHeld('key',false);for(let i=0;i<24;i++)frame();const left=volley().left;assert.ok(left>5);controller.state='dodge';frame();controller.state='idle';for(let i=0;i<40;i++)frame();assert.equal(volley().mode,'off');assert.equal(party.inspect().magic.live,0);
 party.dispose();assert.equal(battle.combat.hands,null);
});

// ---- what a blow does besides its damage ----
const durations={idle:1,walk:1,attack:1,hit:.5,death:1};
function raider(kind='goblin-warrior'){const brain=new ChapterEnemyBrain({...CHAPTER_COMBAT[kind],hp:5000},durations,kind);brain.engaged=true;brain.hasSight=true;return {active:true,kind,brain,combat:{hands:null},actor:{position:new Vector3(0,0,3)},knockVelocity:new Vector3(),world:{}};}
// As boss-encounter.js moves it.
function travelled(foe,seconds=1.5){let far=0;for(let i=0;i<seconds*60;i++){far+=foe.knockVelocity.length()/60;foe.knockVelocity.scaleInPlace(Math.exp(-6/60));}return far;}
test('an ordinary blow: less than 0.2 m, and the attack goes on',()=>{
 const foe=raider(),hands=createHands();foe.combat.hands=hands;foe.brain.change('attack','attack');foe.brain.elapsed=.2;
 assert.equal(strikeFoe(foe,{damage:30,x:0,z:1}),'hit');assert.equal(foe.brain.mode,'attack');assert.equal(foe.brain.elapsed,.2);assert.equal(foe.brain.hp,4970);assert.ok(travelled(foe)<.2);
 // Quick blows do not add up either.
 for(let i=0;i<6;i++)strikeFoe(foe,{damage:5,x:0,z:1});assert.ok(travelled(foe)<.2);
});
test('one that is not striking starts back for a moment, and cannot be held by quick blows',()=>{
 const foe=raider(),hands=createHands();foe.combat.hands=hands;let held=0;foe.brain.wait=9;
 for(let i=0;i<180;i++){if(i%20===0)strikeFoe(foe,{damage:5,x:0,z:1});foe.brain.update(1/60,5);hands.step(1/60);if(foe.brain.stagger>0)held++;}
 assert.ok(held/60<.6,'held '+held/60+' of 3 s');
});
test('a heavy one stops a foe and pushes, short, but never one that is striking (user 2026-12-28); a goblin is not thrown down by light; the big ones do not give to small light',()=>{
 const hands=createHands(),busy=raider();busy.combat.hands=hands;busy.brain.change('attack','attack');strikeFoe(busy,{damage:90,heavy:true,x:0,z:1});assert.equal(busy.brain.mode,'attack');assert.ok(!(busy.brain.stagger>0));
 const foe=raider();foe.combat.hands=hands;foe.brain.change('walk','move');strikeFoe(foe,{damage:90,heavy:true,x:0,z:1});assert.equal(foe.brain.mode,'hit');assert.ok(foe.brain.stagger>=.44&&foe.brain.stagger<.6);const far=travelled(foe);assert.ok(far>.5&&far<1,'far '+far);
 // A small one in the meantime does not let it off earlier.
 const left=foe.brain.stagger;strikeFoe(foe,{damage:5,x:0,z:1});assert.equal(foe.brain.stagger,left);
 const big=raider('hobgoblin-boss');big.combat.hands=hands;big.brain.change('walk','move');strikeFoe(big,{damage:30,x:0,z:1});assert.equal(big.brain.mode,'move');
 assert.ok(HANDS.push<.2);
});
test('without the chapter’s two (Rika) nothing is different',()=>{
 const foe=raider();foe.combat.hands=null;foe.brain.change('attack','attack');strikeFoe(foe,{damage:30,x:0,z:1});assert.equal(foe.brain.mode,'hit');assert.equal(foe.brain.stagger,.25);assert.ok(Math.abs(foe.knockVelocity.z-3.2)<1e-9);
});
