// The alpha wolf no longer breaks a guard (user 2026-12-26: "우두머리 늑대의 브레이크 기능 제거. 불쾌함만 유발함"): its charge is met by the shield and
// by the blade like any blow, and a blade held without breath left still holds against it. 0.2 is as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import {wolfMomentumR14Fixture} from './helpers/wolf-momentum-r14-fixture.js';
import {WOLF_V02_COMBAT_PROFILES} from '../src/wolf-v02-spec.js';
import {evaluateSwordParry} from '../src/v03/sword-parry.js';
import {WarriorV2Controller} from '../src/warrior-v2.js';

test('only 0.4’s alpha: its profile breaks nothing',()=>{
 assert.deepEqual({...WOLF_V02_COMBAT_PROFILES.alphaWolfHeld},{ramIgnoresGuard:false,breaksGuard:false});assert.equal(WOLF_V02_COMBAT_PROFILES.alphaWolf.ramIgnoresGuard,true);
});
test('its charge into a raised shield: no health lost, nobody falls, no BREAK; into a held blade: a quarter of it and he stands',async()=>{
 const a=await wolfMomentumR14Fixture(),player=a.f.player,battle=a.f.battle;
 try{for(const way of ['shield','blade','old']){
  a.resetCombat();player.position.set(0,0,6);player.rotation.y=Math.PI;await battle.summon(player,1,'wolf');a.step(1/60);const e=battle.encounters[0],said=[];const show=e.onDamage;e.onDamage=(...row)=>{said.push(row[1]);return show?.(...row);};
  e.combatProfile=way==='old'?WOLF_V02_COMBAT_PROFILES.alphaWolf:WOLF_V02_COMBAT_PROFILES.alphaWolfHeld;e.actor.position.setAll(0);player.position.z=4.5;e.playerInvulnerable=0;e.brain.startAction('lunge',{distance:4.5});
  battle.combat.trySwordParry=way==='blade'?(foe,how)=>how.ignoresGuard?null:{outcome:'blade_block',damageScale:.25}:null;
  const action={state:way==='blade'?'idle':'shieldPush',actionId:71},phase=e.v02Ram.prepare(player,action),before=battle.playerHp;e.v02RamPhase=phase;e.v02ResolvedSerial=null;battle.combat.invulnerable=0;let falls=0,met=false;const hit=e.onPlayerHit;e.onPlayerHit=(seconds,how)=>{if(how?.knockdown)falls++;return true;};
  try{met=e.receiveBossHit({event:{capture:false},damage:100,heavy:true,bodyContact:true,shieldContact:way!=='blade',action});}finally{e.v02RamPhase=null;e.onPlayerHit=hit;}
  const lost=before-battle.playerHp;
  assert.equal(met,true,way+' resolved');
  // Caught on the blade her body does not go white as if she had been hit (user 2026-12-28).
  assert.equal(e.playerReaction.flashRemaining>0,way==='old',way);
  if(way==='old'){assert.ok(lost>50);assert.equal(falls,1);assert.ok(said.includes('BREAK'));}
  else{assert.equal(falls,0,way+' stands');assert.ok(!said.some(word=>/BREAK/.test(String(word))),said.join());assert.equal(e.v02Ram.authorized,false);if(way==='shield')assert.equal(lost,0);else assert.ok(lost>0&&lost<=26,'lost '+lost);}
 }}finally{battle.combat.trySwordParry=null;await a.dispose();}
});
test('a held blade without breath: broken by others, never by the alpha',()=>{
 const how={eligible:true,lsState:{active:true,mode:'lever_hold',currentGuard:'ochs_right'},guardChangeAge:9,playerPos:{x:0,z:0},playerYaw:0,sourcePos:{x:0,z:2},stamina:3};
 assert.equal(evaluateSwordParry(how,{}).outcome,'guard_break');const kept=evaluateSwordParry({...how,neverBroken:true},{});assert.equal(kept.outcome,'blade_block');assert.equal(kept.staminaDelta,-3);
});
test('getting up from the ground without a fall before it',()=>{
 assert.equal(typeof WarriorV2Controller?.prototype?.rise,'function');
});
