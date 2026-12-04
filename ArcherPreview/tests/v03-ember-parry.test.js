import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createVitality} from '../src/v03/vitality.js';
import {createVitalityHud} from '../src/v03/vitality-hud.js';
import {createCombatFeel,FREEZE_SCALE,HIT_STOP,KICK,PARRY_COUNTER} from '../src/v03/combat-feel.js';

function mockCamera(){
 const offset={x:0,y:0};
 return {targetScreenOffset:offset};
}

test('Ember Parry: claimRecoverable and vitalityHud immediately convert ember health into real player HP',()=>{
 const life=createVitality({ratio:.4,delay:2.2,rate:.16});
 life.step(1/60,100,100);
 life.step(1/60,50,100);
 assert.equal(life.recoverable,20);
 const claimed=life.claimRecoverable(1);
 assert.equal(claimed,20);
 assert.equal(life.recoverable,0);
 life.applied(20);
 assert.equal(life.view().hp,0.7);

 const {document:doc}=parseHTML('<html><body><div id="player-hud"><progress></progress></div></body></html>');
 const battle={combat:{hp:100,maxHp:100},encounters:[]};
 const hud=createVitalityHud({doc,battle});
 hud.present();
 battle.combat.hp=50;
 hud.update(1/60);
 const healed=hud.claimPlayerRecoverable(1);
 assert.equal(healed,20);
 assert.equal(battle.combat.hp,70);
 assert.equal(hud.claimPlayerRecoverable(1),0,'second claim with empty ember returns 0');
 hud.dispose();
});

test('justGuard opens guaranteed parry riposte, kicks camera, freezes world, and enemy impact tremor restores exact position',()=>{
 const cam=mockCamera(),ctrl={state:'idle',action:null},flashes=[],impacts=[];
 const carrier={position:{x:0,y:0,z:0},computeWorldMatrix(){}};
 const foe={kind:'wolf',brain:{hp:100,mode:'idle',serial:1},active:true,actor:{position:{x:2,y:0,z:0}},carrier};
 const feel=createCombatFeel({
  camera:()=>cam,controller:()=>ctrl,battle:()=>({combatCount:1,encounters:[foe]}),player:()=>({position:{x:0,y:0,z:0}}),
  onFlash:m=>flashes.push(m),onImpact:(k,f)=>impacts.push(k),text:k=>k,reduced:()=>false,vibrate:()=>false
 });

 feel.justGuard(foe);
 assert.equal(feel.timeScale,FREEZE_SCALE);
 assert.equal(feel.parryCounterOpen,true);
 assert.equal(feel.strikeBonus,PARRY_COUNTER.bonus);

 // Enemy tremor moves visual carrier only between beforeRender and afterRender, never drifting
 feel.update(1/60);
 feel.beforeRender();
 assert.ok(Math.abs(carrier.position.x)>0,'visual carrier shakes during impact');
 feel.afterRender();
 assert.equal(carrier.position.x,0,'carrier restores to exact zero after render');
 assert.equal(carrier.position.z,0);

 // Camera kicked on just guard
 assert.ok(cam.targetScreenOffset.y!==0,'camera kicks on just guard');

 // First melee hit consumes parry riposte with heavy feel
 ctrl.state='slash';ctrl.action={id:10};
 feel.note('enemy',foe,40,false);
 assert.equal(feel.parryCounterOpen,false);
 assert.equal(feel.strikeBonus,0);
 assert.equal(impacts.at(-1),'counter');
 assert.equal(flashes.at(-1),'combat.counter');

 // Settle completely
 for(let i=0;i<60;i++){feel.update(1/60);feel.beforeRender();feel.afterRender();}
 assert.equal(feel.timeScale,1);
 assert.ok(Math.abs(cam.targetScreenOffset.x)<1e-12&&Math.abs(cam.targetScreenOffset.y)<1e-12);
 assert.equal(carrier.position.x,0);
 feel.dispose();
});

test('player hit and shield block produce camera recoil and respect reducedMotion',()=>{
 const cam=mockCamera(),ctrl={state:'idle',action:null};
 const feel=createCombatFeel({camera:()=>cam,controller:()=>ctrl,battle:()=>({combatCount:1,encounters:[]}),player:()=>({position:{x:0,y:0,z:0}}),reduced:()=>false,vibrate:()=>false});
 feel.note('player',null,20);
 feel.update(1/60);
 assert.ok(cam.targetScreenOffset.x!==0||cam.targetScreenOffset.y!==0,'player hit kicks camera');
 for(let i=0;i<30;i++)feel.update(1/60);
 assert.ok(Math.abs(cam.targetScreenOffset.x)<1e-12&&Math.abs(cam.targetScreenOffset.y)<1e-12);

 feel.note('block',null,'BLOCK');
 feel.update(1/60);
 assert.ok(cam.targetScreenOffset.y!==0,'block kicks camera');
 feel.dispose();

 // Reduced motion disables camera kick and enemy tremor
 const rCam=mockCamera(),carrier={position:{x:0,y:0,z:0}};
 const foe={kind:'wolf',brain:{hp:100},active:true,actor:{position:{x:1,y:0,z:0}},carrier};
 const rFeel=createCombatFeel({camera:()=>rCam,controller:()=>ctrl,battle:()=>({combatCount:1,encounters:[foe]}),player:()=>({position:{x:0,y:0,z:0}}),reduced:()=>true,vibrate:()=>false});
 rFeel.justGuard(foe);
 rFeel.note('player',foe,20);
 rFeel.update(1/60);rFeel.beforeRender();
 assert.equal(rCam.targetScreenOffset.x,0);assert.equal(rCam.targetScreenOffset.y,0);
 assert.equal(carrier.position.x,0);
 rFeel.afterRender();rFeel.dispose();
});
