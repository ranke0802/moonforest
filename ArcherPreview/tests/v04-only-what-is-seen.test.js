// Whatever cannot be seen cannot be aimed at, walked to or hurt by the player's side (user 2026-12-29; src/foe-seen.js): every skill of Rika,
// Elena and Joachim, the horse and what falls, against one foe in reach that is not drawn and one behind it that is.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {FreeCamera,Matrix,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {BossBattle} from '../src/boss-battle.js';
import {BossEncounter} from '../src/boss-encounter.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {encounterInCombat} from '../src/combat-readability.js';
import {isEnemySolid} from '../src/enemy-collision.js';
import {GONE,STILL,canStrike,drawn,putAway} from '../src/foe-seen.js';
import {createCombatTarget} from '../src/v03/combat-target.js';
import {castChainRay,livingFoe} from '../src/v03/chain-ray.js';
import {createFallingContact} from '../src/v03/falling-scenery-hit.js';
import {pickChainTarget} from '../src/v03/light-chain.js';
import {createAlly} from '../src/v03/party/party-ally.js';
import {createDuelist} from '../src/v03/party/party-duelist.js';
import {strikeFoe} from '../src/v03/party/party-magic.js';
import {createVolley} from '../src/v03/party/party-volley.js';
import {createRidingRam} from '../src/v03/riding-charge.js';
import {strikeLungeStep} from '../src/v03/strike-approach.js';
import {createSwordWave,nearestWaveTargetIndex} from '../src/v03/sword-wave.js';
import {partyStage} from './helpers/party-stage.js';

function foeAt(x,z,more={}){
 let shown=true;const foe={id:'foe '+x+','+z,kind:'goblin-warrior',minorEnemy:true,active:true,corpseGone:false,raider:true,radius:.45,height:1.6,world:{},taken:0,
  brain:{hp:500,maxHp:500,mode:'idle',flash:0,flashDuration:.2,stagger:0,hit(how){foe.taken+=how.damage;this.hp-=how.damage;return true;}},
  actor:{position:new Vector3(x,0,z),rotation:new Vector3(),isEnabled:()=>shown,setEnabled(on){shown=on;}},knockVelocity:new Vector3(),onDamage(){},onChange(){},...more};
 return foe;
}
// Every way there is of not being drawn while alive.
const HIDDEN={
 'put away for as long as the story wants':foe=>{foe.storyHold=GONE;foe.actor.setEnabled(false);},
 'put away for a told picture':foe=>{foe.storyHold=STILL;foe.actor.setEnabled(false);},
 'in the fog of the cave':foe=>{foe.fogVisible=false;},
 'beyond the end of the view':foe=>{foe.renderVisible=false;},
 'its body switched off':foe=>{foe.actor.setEnabled(false);},
};
const each=(name,run)=>{for(const [how,hide] of Object.entries(HIDDEN))test(`${name}: ${how}`,t=>run(t,hide));};
const pair=hide=>{const ghost=foeAt(0,1.2),real=foeAt(.4,2.6);hide(ghost);return {ghost,real,list:[ghost,real]};};

each('the rule itself',(t,hide)=>{
 const {ghost,real}=pair(hide);assert.equal(canStrike(ghost),false);assert.equal(drawn(ghost),false);assert.equal(canStrike(real),true);
 for(const gone of [null,undefined,{...real,active:false},{...real,corpseGone:true},{...real,brain:{hp:0}}])assert.equal(canStrike(gone),false);
 // A stand-in without the engine's own fields is one that is seen; one held for a scene in full sight is struck as ever.
 assert.equal(canStrike({active:true,brain:{hp:1},actor:{position:{}}}),true);real.storyHold=()=>{};assert.equal(putAway(real),false);assert.equal(canStrike(real),true);
});
each('Rika, her blade: whom she turns to and jumps at, and the cut itself, narrow or wide',(t,hide)=>{
 const {ghost,real,list}=pair(hide),me=new Vector3();assert.equal(BossBattle.prototype.nearestTarget.call({encounters:list},me),real);
 const target=createCombatTarget();target.note('enemy',ghost);assert.equal(target.foe,null);assert.equal(target.aim(me,real),real);target.reset();target.note('enemy',real);assert.equal(target.foe,real);
 for(const [foe,want] of [[ghost,null],[real,real]]){const player={position:new Vector3(),rotation:new Vector3(),scaling:Vector3.One(),metadata:{}},cast={charging:false,impacted:false};strikeLungeStep({},player,{actionId:1,state:'judgment',clipTime:99,greatAttack:cast},{stop:1.3,distance:3,until:1},foe,foe,false,1,1,1/60,true,9);assert.equal(cast.target,want);}
 hide(real);assert.equal(target.foe,null,'gone while she fights it');
 // Every strike of hers comes through here. The seen one is the check that this reaches the blade at all.
 const laid=[],reached=new Error('the blade is laid against it');
 for(const hidden of [true,false])for(const area of [null,{contains:()=>true}]){
  const {corpseGone,...body}=foeAt(0,1),foe=Object.assign(Object.create(BossEncounter.prototype,{playerAlive:{value:true}}),{...body,death:{finished:corpseGone},grab:{active:false},pendingEvents:[],prepareContactPose:()=>1,contactPoseDirection:new Vector3(0,0,-1),gate:{pending:[],collect(){laid.push(hidden);throw reached;}},world:{},hurtCapsules:()=>[],skillHurtCapsule:()=>null});
  if(hidden)hide(foe);try{foe.poseAndContacts({position:new Vector3()},{state:'slash',actionId:1},{contacts:[{}],radialAttack:area},null);}catch(error){if(!hidden)assert.equal(error,reached);}
 }
 assert.deepEqual(laid,[false,false]);
});
each('Rika, the crescent of her sword and the chain of light',(t,hide)=>{
 const {ghost,real,list}=pair(hide);assert.equal(list[nearestWaveTargetIndex(list,0,0,9)],real);
 const engine=new NullEngine();Object.assign(engine.getCaps(),{instancedArrays:true});const scene=new Scene(engine),camera=new FreeCamera('c',new Vector3(0,4,-6),scene);camera.setTarget(new Vector3(0,1,4));caveFogFallback(scene).getInternalTexture().isReady=true;t.after(()=>{scene.dispose();engine.dispose();});
 const far=foeAt(0,3),wave=createSwordWave({scene,ground:()=>0,encounters:()=>[ghost,far],lightHit:()=>null});for(let time=0;time<1.5;time+=.03)wave.strike({state:'slash',actionId:1,clipTime:time},null,{x:0,y:0,z:0},0,5,0);for(let i=0;i<120;i++)wave.update(1/60);
 assert.equal(ghost.taken,0);assert.ok(far.taken>0,'it flies on to the one behind');wave.dispose();
 const origin={x:0,y:0,z:0};assert.equal(livingFoe(ghost),false);assert.equal(pickChainTarget({origin,yaw:0,lock:ghost,foes:list}).foe,real);
 const ray={o:{x:0,y:1,z:-3},d:{x:0,y:0,z:1},hand:{x:0,y:1,z:0},range:9},out={};castChainRay({...ray,foes:[ghost]},out);assert.notEqual(out.kind,'foe');
});
each('Elena, the circles and the rays of her gathered light, and any light that lands',(t,hide)=>{
 const {ghost,real,list}=pair(hide),shot=[],volley=createVolley({foes:()=>list,chest:(foe,out)=>{out.x=foe.actor.position.x;out.y=1;out.z=foe.actor.position.z;return out;},circles:{front(){},pour(){}},shoot:ray=>shot.push(ray.foe)});
 for(let s=0;s<1.3;s+=1/30){volley.hold({x:0,y:1.2,z:0},0,s);volley.update(1/30);}assert.equal(volley.count,1);assert.equal(volley.rows[0].foe,real);
 // Put away while the rays pour: the rest go to nobody, not to where it was.
 volley.pour(()=>200);for(let i=0;i<6;i++)volley.update(1/30);const had=shot.length;hide(real);for(let i=0;i<60;i++)volley.update(1/30);assert.ok(had>0&&shot.slice(0,had).every(foe=>foe===real));assert.ok(shot.length>had&&shot.slice(had).every(foe=>!foe));
 assert.equal(strikeFoe(ghost,{damage:9}),'missed');assert.equal(ghost.taken,0);
});
each('Joachim: whom he goes for, and his sweeps',(t,hide)=>{
 const {ghost,real,list}=pair(hide),leader={x:0,z:0,yaw:0,hurt:0},ally=createAlly({style:'blade'});ally.set(0,0,0);ally.update(1/30,{leader,foes:list});assert.equal(ally.target,real);
 ally.assist(ghost);assert.equal(ally.focus,null,'not even when she has struck there');ally.update(1/30,{leader,foes:[ghost]});assert.equal(ally.target,null);
 const near=foeAt(.3,1.5),duelist=createDuelist({random:()=>.5}),self={x:0,z:0,yaw:0},met=new Set(),struck={id:-1,set:new Set()};
 for(let i=0;i<900;i++){duelist.update(1/60,{self,foe:near,d:1.5,crowd:3});duelist.blows([ghost,near],self,struck,foe=>met.add(foe));}assert.ok(met.has(near)&&!met.has(ghost));
});
each('the horse and what falls down',(t,hide)=>{
 const ghost=foeAt(0,.8),real=foeAt(.3,1);hide(ghost);const ram=createRidingRam({random:()=>.5});ram.begin();ram.sweep([ghost,real],{x:0,z:0},0,1,[]);assert.equal(ghost.taken,0);assert.ok(real.taken>0);
 const under=foeAt(0,0),beside=foeAt(0,0),player={position:new Vector3(50,0,50)};hide(under);const battle={combat:{hp:100},encounters:[under,beside]};
 createFallingContact(()=>player,()=>battle,()=>true)({descriptor:{kind:'house'},hazard:new Set()},{node:{computeWorldMatrix:()=>Matrix.Identity()},min:new Vector3(-.5,-1,-.5),max:new Vector3(.5,3,.5)});assert.equal(under.taken,0);assert.ok(beside.taken>0);
});
test('put away it is in no fight and stands in nobody’s way',()=>{
 const {ghost,real}=pair(HIDDEN['put away for as long as the story wants']);ghost.engaged=true;assert.equal(encounterInCombat(ghost),false);assert.equal(encounterInCombat(real),true);assert.equal(isEnemySolid(ghost),false);assert.equal(isEnemySolid(real),true);
 ghost.actor.setEnabled(true);ghost.storyHold(1/30);assert.equal(ghost.actor.isEnabled(),false,'and is kept so, called as the battle calls it');
});
// The whole way from the button: she holds J with two unseen beside the one that is seen, he fights at her side.
test('J in play, tapped and held, with Joachim beside her: every number stands over somebody who is there',async t=>{
 const ghosts=[foeAt(-1.5,5),foeAt(1.6,4)],real=foeAt(0,6),numbers=[];ghosts.forEach(HIDDEN['put away for as long as the story wants']);for(const foe of [...ghosts,real]){foe.brain.hp=1e7;foe.onDamage=()=>numbers.push(foe);}
 const {party,frame}=await partyStage(t,{battle:{encounters:[...ghosts,real]}});party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<5;i++)frame();
 party.attackHeld('key',true);frame();party.attackHeld('key',false);for(let i=0;i<120;i++)frame();
 party.attackHeld('key',true);for(let i=0;i<100;i++)frame();assert.equal(party.inspect().magic.volley.circles,1);party.attackHeld('key',false);for(let i=0;i<400;i++)frame();
 assert.ok(numbers.length>12,'numbers '+numbers.length);assert.ok(numbers.every(foe=>foe===real));assert.deepEqual(ghosts.map(foe=>foe.taken),[0,0]);party.dispose();
});
test('no other test of who can be struck is written beside the rule',()=>{
 const root=new URL('../src/',import.meta.url),bad=[],own=/brain\?\.hp>0\)?(?:&&|\|\|)[a-z]+\.renderVisible[!=]==false/;
 for(const dir of ['','party/','militia/'])for(const name of readdirSync(new URL('v03/'+dir,root)))if(name.endsWith('.js')&&own.test(readFileSync(new URL('v03/'+dir+name,root),'utf8')))bad.push(dir+name);
 assert.deepEqual(bad.filter(name=>name!=='boot.js'),[]); // boot.js: the gallery notes whose bar is up, it strikes nobody
 for(const file of ['boss-battle.js','boss-encounter.js','v03/sword-wave.js','v03/riding-charge.js','v03/falling-scenery-hit.js','v03/strike-approach.js','v03/v03-longsword-runtime.js','v03/militia/militia.js','v03/party/party.js','v03/party/party-magic.js','v03/party/party-volley.js','v03/party/party-ally.js','v03/party/party-duelist.js'])assert.match(readFileSync(new URL(file,root),'utf8'),/canStrike/,file);
});
