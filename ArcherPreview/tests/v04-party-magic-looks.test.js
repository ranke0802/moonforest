// Elena's circles and light (0.4, user 2026-12-23): one circle that goes on through a chain of taps, a wide one that is
// written in four parts while the attack is held, the witch's hand after her fall; and none of it touches a blow.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {CAST} from '../src/v03/party/party.js';
import {SIGN} from '../src/v03/party/party-circle.js';
import {MAGIC,createPartyMagic} from '../src/v03/party/party-magic.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage,partyStage} from './helpers/party-stage.js';

const at={x:0,y:0,z:0},hand={x:0,y:1.18,z:.5},DT=1/60;
async function magicOn(t,options={}){
 const {scene}=bareStage(t),magic=createPartyMagic({scene,ground:()=>0,prepare:async()=>{},...options});await magic.preparation;t.after(()=>magic.dispose());
 return {scene,magic,run(seconds,each=()=>{}){for(let i=0,n=Math.round(seconds/DT);i<n;i++){each(i*DT);magic.update(DT);}}};
}
const sign=(magic,who=0)=>magic.inspect().signs[who];

test('taps in a row write on one circle; a single one is gone within a second',async t=>{
 const {magic,run}=await magicOn(t);
 for(let i=0;i<5;i++){magic.tap(0,at,0,hand);run(.17);magic.cast({from:hand});run(.30);const now=sign(magic);assert.equal(now.mode,'tap');assert.equal(now.chain,i);assert.equal(now.gone,0);}
 // The lines of the later taps stay written: nothing starts again from nothing.
 assert.deepEqual(sign(magic).lines.map(v=>+v.toFixed(2)),[1,1,1,1]);
 assert.equal(sign(magic,1).mode,'off');run(1);assert.equal(sign(magic).mode,'off');
 magic.tap(0,at,0,hand);run(.05);const first=sign(magic);assert.ok(first.lines[0]>.1&&first.lines[0]<.6&&first.lines[3]===0,first.lines.join());
});

test('held: the outer ring closes when the lance is ready, then figure, runes and heart follow',async t=>{
 const {magic,run}=await magicOn(t);assert.equal(SIGN.hold.stages[0],CAST.hold);assert.ok(Math.abs(SIGN.hold.from-CAST.hold*.55)<.01);
 const seen=[];let down=SIGN.hold.from;run(1.1,()=>{magic.charge(0,at,0,hand,down+=DT);seen.push([down,...sign(magic).lines,sign(magic).stage]);});
 for(const [time,...rest] of seen){const [a,b,c,d,stage]=rest,S=SIGN.hold.stages;if(time<S[0]-.03){assert.ok(a<1&&b===0,`${time}: ${rest}`);}if(time<S[1]-.03)assert.ok(c===0&&b<1);if(time<S[2]-.03)assert.ok(d===0&&c<1);assert.ok(stage<=S.filter(s=>s<=time+.001).length);}
 assert.equal(sign(magic).stage,4);assert.ok(magic.light.quads>5,'light gathers at the hand');
 // Let go: it flares, crumbles and is gone; the lance is out.
 magic.cast({from:hand,heavy:true,pierce:1});assert.equal(sign(magic).mode,'leave');run(.6);assert.equal(sign(magic).mode,'off');
});

test('nobody says that it is still held: the circle and the light in the hand go by themselves',async t=>{
 const {magic,run}=await magicOn(t);let down=.23;run(.5,()=>magic.charge(0,at,0,hand,down+=DT));assert.equal(sign(magic).mode,'hold');run(1.2);assert.equal(sign(magic).mode,'off');assert.equal(magic.live,0);
 down=.23;run(.3,()=>magic.charge(0,at,0,hand,down+=DT));magic.drop(0);run(.6);assert.equal(magic.live,0);assert.equal(magic.circles.mesh.isEnabled(false),false);assert.equal(magic.light.mesh.isEnabled(false),false);
});

test('a foe’s warning is up: her circle on the ground steps back so that the red is read first, and comes back after it',async t=>{
 let up=false;const {scene}=bareStage(t),magic=createPartyMagic({scene,ground:()=>0,prepare:async()=>{},warned:()=>up});await magic.preparation;t.after(()=>magic.dispose());
 const at={x:0,y:0,z:0},hand={x:0,y:1.1,z:.4},life=()=>magic.circles.mesh.material._vectors4Arrays.uLife[3],run=n=>{for(let i=0;i<n;i++){magic.charge(0,at,0,hand,1,0);magic.update(1/60);}};
 run(20);assert.ok(life()>.95);up=true;run(20);assert.ok(life()<.40&&life()>.3,'dimmed '+life());up=false;run(80);assert.ok(life()>.95);
});
test('light before her fall, the witch after it',async t=>{
 const {scene,magic,run}=await magicOn(t),tones=()=>scene.getMaterialByName('v03-party-circles')._vectors4Arrays.uTone;
 magic.tap(0,at,0,hand,0);run(.1);assert.deepEqual([...tones().slice(0,2)],[0,3]);
 magic.reset();magic.tap(0,at,0,hand,1);run(.1);assert.deepEqual([...tones().slice(0,2)],[1,4]);
});

test('a circle follows the ground, asks it once where it stands, and does not climb a wall',async t=>{
 let asked=0;const slope=(x,z)=>{asked++;return x>.8?5:x*.2+z*.1;},{scene,magic,run}=await magicOn(t,{ground:slope});
 let down=.23;run(.6,()=>magic.charge(0,at,0,hand,down+=DT));const mesh=magic.circles.mesh,heights=mesh.getVertexBuffer('height').getData(),corners=mesh.getVerticesData('position'),r=sign(magic).radius;
 for(let v=0;v<81;v++){const x=corners[v*3]*r,z=corners[v*3+1]*r,want=x>.8?SIGN.step:Math.max(-SIGN.step,Math.min(SIGN.step,x*.2+z*.1));assert.ok(Math.abs(heights[v]-want-SIGN.lift)<.02,`${v}: ${heights[v]} for ${want}`);}
 asked=0;run(.5,()=>magic.charge(0,at,0,hand,down+=DT));assert.equal(asked,0,'standing still asks nothing');void scene;
});

// The same shots with and without a chain, light and dark, with motion reduced: every blow at the same moment, as hard.
test('looks change no blow: time, damage, stun and way are those of the bolt alone',async t=>{
 const shots=async({chain=0,dark=0,calm=false,heavy=false})=>{
  const foes=[4,7].map(z=>({active:true,radius:.45,brain:{hp:50},actor:{position:new Vector3(.4,0,z)}})),blows=[];let clock=0;
  const {magic,run}=await magicOn(t,{encounters:()=>foes,calm:()=>calm,onHit:(foe,blow)=>{blows.push([foes.indexOf(foe),+clock.toFixed(3),blow.damage,blow.heavy,blow.stun,+blow.x.toFixed(6),+blow.z.toFixed(6)]);return 'hit';}});
  for(let i=0;i<=chain;i++)magic.circles.tap(0,at,0,hand,dark);
  magic.cast({from:hand,target:foes[0],damage:heavy?60:20,heavy,pierce:heavy?1:0,dark});run(1.6,time=>{clock=time;});return {blows,figure:magic.inspect().hits};
 };
 for(const heavy of [false,true]){
  const plain=await shots({heavy});assert.equal(plain.blows.length,heavy?2:1);assert.equal(plain.blows[0][2],heavy?60:20);if(heavy)assert.ok(Math.abs(plain.blows[1][2]-42)<1e-9);
  for(const more of [{chain:1},{chain:2},{dark:1},{calm:true},{chain:2,dark:1,calm:true}])assert.deepEqual((await shots({heavy,...more})).blows,plain.blows,JSON.stringify(more));
 }
 assert.deepEqual([MAGIC.bolt.speed,MAGIC.bolt.life,MAGIC.bolt.radius,MAGIC.lance.speed,MAGIC.lance.life,MAGIC.lance.radius],[17,1.5,.42,24,1.4,.62]);
});

test('two draws at the most, none at rest; many shots neither grow it nor lose a bolt',async t=>{
 const foe={active:true,radius:.45,brain:{hp:1e9},actor:{position:new Vector3(0,0,12)}};let hits=0;const {scene,magic,run}=await magicOn(t,{encounters:()=>[foe],onHit:()=>{hits++;return 'hit';}}),count=()=>scene.meshes.filter(mesh=>mesh.isEnabled()).length;
 assert.equal(count(),0);const meshes=scene.meshes.length,materials=scene.materials.length;
 for(let i=0;i<24;i++){magic.tap(0,at,0,hand,i%2);magic.tap(1,at,0,hand,0);run(.1);magic.cast({from:hand,target:foe,heavy:i%6===5,who:i%2});run(.1);assert.ok(count()<=2);assert.ok(magic.light.room>=0);}
 run(3);assert.equal(hits,24);assert.equal(count(),0);assert.equal(scene.meshes.length,meshes);assert.equal(scene.materials.length,materials);
});

test('played: the button draws the circle, a dodge breaks it off',async t=>{
 const {party,frame,controller,battle}=await partyStage(t);battle.encounters[0].actor.position.z=6;
 party.set({members:['elena'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<5;i++)frame();const mine=()=>party.inspect().magic.signs[0];
 party.attackHeld('key',true);for(let i=0;i<4;i++)frame();party.attackHeld('key',false);frame();assert.equal(mine().mode,'tap');assert.equal(mine().dark,0);
 for(let i=0;i<80;i++)frame();assert.equal(mine().mode,'off');assert.equal(party.inspect().magic.cast,1);
 party.attackHeld('key',true);for(let i=0;i<40;i++)frame();assert.equal(mine().mode,'hold');assert.ok(mine().stage>=1);
 controller.state='dodge';frame();assert.equal(mine().mode,'leave');controller.state='idle';for(let i=0;i<60;i++)frame();assert.equal(mine().mode,'off');assert.equal(party.inspect().magic.cast,1);
 party.attackHeld('key',true);for(let i=0;i<40;i++)frame();party.attackHeld('key',false);for(let i=0;i<20;i++)frame();assert.equal(party.inspect().magic.cast,2);assert.equal(mine().mode,'hold','it stands while the rays pour out of it');for(let i=0;i<70;i++)frame();assert.ok(/leave|off/.test(mine().mode));
});

test('tap, tap, tap, then hold: the hold is a charge, however early the button goes down',async t=>{
 const {party,frame,battle}=await partyStage(t);battle.encounters[0].actor.position.z=6;
 party.set({members:['elena'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<5;i++)frame();const seen=()=>party.inspect();
 const tap=(wait=10)=>{party.attackHeld('key',true);for(let i=0;i<4;i++)frame();party.attackHeld('key',false);for(let i=0;i<wait;i++)frame();};
 for(const early of [2,12,24]){
  for(let i=0;i<120;i++)frame();const cast=seen().magic.cast;tap();tap(early);const before=seen();assert.equal(before.casting,'quick');
  party.attackHeld('key',true);let ready=0;for(let i=0;i<110;i++){frame();if(!ready&&seen().magic.signs[0].stage>=1)ready=i;}
  assert.equal(seen().magic.signs[0].mode,'hold',`pressed ${early} frames into the cast`);assert.ok(ready>0);const loosed=seen().magic.cast;
  party.attackHeld('key',false);for(let i=0;i<3;i++)frame();assert.equal(seen().casting,'lance');for(let i=0;i<30;i++)frame();assert.equal(seen().magic.cast,loosed+1);assert.ok(loosed-cast>=1);
 }
 // Let go before the cast is over, it is the next tap of the chain, as ever.
 for(let i=0;i<120;i++)frame();const cast=seen().magic.cast;tap(2);tap(2);for(let i=0;i<120;i++)frame();assert.equal(seen().magic.cast,cast+2);assert.equal(seen().magic.signs[0].mode,'off');
});

test('played after her fall: the witch\'s circle',async t=>{
 // The fallen body is not among the bare models: the same skeleton stands in for it.
 const {party,frame}=await partyStage(t,{options:{bodies:more=>createPartyBody({...more,id:'apprentice-elena',makeWorld:(target,spec)=>createDirectCastWorld(target,spec,bareCast)})}});
 party.set({members:['elena'],active:'elena',dark:true});assert.equal(await party.prepare(),true);for(let i=0;i<5;i++)frame();
 party.attackHeld('key',true);for(let i=0;i<4;i++)frame();party.attackHeld('key',false);frame();assert.equal(party.inspect().magic.signs[0].mode,'tap');assert.equal(party.inspect().magic.signs[0].dark,1);
});

test('the shaders as WebGL2 gets them, drawn with the boss\'s own line work',async t=>{
 const {magic}=await magicOn(t);for(const mesh of [magic.circles.mesh,magic.light.mesh]){const {vertexSource,fragmentSource}=mesh.material._shaderPath;assert.ok(!/undefined|NaN|\b(half|flat|sample|filter|active|input|output)\b/.test((vertexSource+fragmentSource).replace(/\/\/.*/g,'')),mesh.name);assert.match(fragmentSource,/caveFogHidesInk/);}
 assert.match(readFileSync(new URL('../src/v03/boss-skill-vfx.js',import.meta.url),'utf8'),/\$\{CIRCLE_GLSL\}/);
});
