// U42 (2026-11-29): a bar of a foe behind the hero that landed on the hero's head faded to 22 %. 2026-12-04 it
// was drawn above the head instead. 2026-12-05 (user: "no moving the bar about, no see-through in a fight;
// see-through only when the monster dies"): a living foe's bar stays under its feet at full strength, wherever
// the hero stands. Only a dead foe's bar fades, with its body.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {BossHealthBars} from '../src/boss-health-bar.js';

function setup(options){
 const {document}=parseHTML('<html><body><main id="app"><section class="boss-hud" id="boss-hud" hidden><progress></progress><span class="sr-only"></span><span></span></section></main></body></html>');
 const bars=new BossHealthBars(document.getElementById('boss-hud'),options);
 // A camera behind and above the hero, looking ahead (+z): farther points sit higher on screen.
 const scene={activeCamera:{globalPosition:new Vector3(0,3,-8),target:new Vector3(0,1,0)}};
 const projection={project:p=>({x:390+p.x*40,y:300-p.y*100-p.z*45,visible:true})};
 const foe=(x,z)=>({id:'wolf-1',kind:'wolf',regularWolfId:'wolf',active:true,actor:{position:new Vector3(x,0,z)},brain:{hp:300,maxHp:300,label:'',mode:'chase',stagger:0}});
 const at=(x,z)=>{bars.update(scene,[foe(x,z)],projection,{playerPosition:new Vector3(0,0,0)});return document.querySelector('[data-boss-id="wolf-1"]');};
 return {at,bars,document,scene,projection,foe};
}

test('a living foe right behind the hero keeps its bar under its feet, opaque',()=>{
 for(const options of [{underFeet:true,yieldToPlayer:true},{underFeet:true}]){
  const s=setup(options);
  // The hero's head is drawn at y 150; a foe 3.3 m behind stands at y 151.5 - its bar is on the head, and stays.
  for(const [x,z,y] of [[0,3.3,151.5],[0,-3.3,448.5],[5,3.3,151.5],[0,12,-240]]){
   const el=s.at(x,z);
   assert.equal(el.style.transform,`translate3d(${390+x*40}px,${y+4}px,0) translateX(-50%) scale(var(--v03-ui,1))`);
   assert.equal(el.className.includes('is-'),false,'no state class');assert.equal(el.style.opacity,'');
   assert.equal(el.dataset.fading,undefined);assert.equal(el.style.getPropertyValue('--corpse-opacity')||'','');
  }
 }
});

test('the whole health bar follows death opacity and clears it on reuse',()=>{
 const {bars,document,scene,projection,foe}=setup({underFeet:true,yieldToPlayer:true});
 for(const kind of ['goblin-warrior','wolf','bear','hobgoblin-boss','elena']){
  const enemy=foe(1,2);Object.assign(enemy,{id:1,kind,regularWolfId:null,death:{opacity:1}});
  enemy.brain.hp=0;
  const el=document.getElementById('boss-hud');
  for(const a of [1,.75,.25,.01]){
   enemy.territoryState={enabled:true,engaged:a===1};
   enemy.death.opacity=a;bars.update(scene,[enemy],projection);
   assert.equal(el.hidden,false);assert.equal(el.style.getPropertyValue('--corpse-opacity')||'',a===1?'':String(a));
  }
  enemy.corpseGone=true;bars.update(scene,[enemy],projection);assert.equal(el.hidden,true);
  enemy.corpseGone=false;enemy.brain.hp=300;enemy.territoryState.engaged=true;bars.update(scene,[enemy],projection);
  assert.equal(el.dataset.fading,undefined);
 }
});
