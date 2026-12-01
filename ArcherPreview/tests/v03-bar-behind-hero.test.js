// U42 (2026-11-29, Astra on real screens): with the first wolf 3.3-3.9 m behind the hero, its health bar
// sat on the hero's head (48 x 10 px on a PC). In 0.3 such a bar fades while it does; a foe in front of
// the hero, or beside, keeps its bar as it was. 0.2 is unchanged.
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
 const behind=(x,z)=>{bars.update(scene,[foe(x,z)],projection,{playerPosition:new Vector3(0,0,0)});return document.querySelector('[data-boss-id="wolf-1"]').classList.contains('is-behind');};
 return {behind,bars,document,scene,projection,foe};
}

test('a foe right behind the hero lets the hero\'s head show through its bar',()=>{
 const s=setup({underFeet:true,yieldToPlayer:true});
 assert.equal(s.behind(0,3.3),true,'behind the hero, on the head: faded');
 assert.equal(s.behind(0,-3.3),false,'in front of the hero: as it was');
 assert.equal(s.behind(5,3.3),false,'beside: as it was');
 assert.equal(s.behind(0,3.3),true);assert.equal(s.behind(0,12),false,'far behind, above the head: as it was');
});

test('0.2 bars never fade',()=>{
 const s=setup({underFeet:true});
 assert.equal(s.behind(0,3.3),false);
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
