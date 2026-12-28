// The 0.4 pieces of the HUD while nothing happens: nothing is written to the page and no layer is held for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createV03LongswordRuntime} from '../src/v03/v03-longsword-runtime.js';
import {createThreatEdge} from '../src/v03/threat-edge.js';

for(const input of ['touch','pc'])test(`the sword's band (${input}): while nothing happens nothing is written, in a fight and out of it`,()=>{
 const {document}=parseHTML(`<html><body><div id="app" data-hud-input="${input}"><div class="action-controls"><button id="attack-button" type="button"></button></div></div></body></html>`);
 const attack=document.getElementById('attack-button');attack.getBoundingClientRect=()=>({left:700,top:260,width:84,height:84,right:784,bottom:344});
 let fight=0;const runtime=createV03LongswordRuntime({doc:document,root:document.getElementById('app'),canvas:null,getWorld:()=>null,getPlayer:()=>null,getAnimator:()=>null,getController:()=>null,getCamera:()=>null,getBattle:()=>({combatCount:fight}),getScabbard:()=>null,getMoveInput:()=>({x:0,y:0}),isEligible:()=>true,getDoppelganger:()=>null});
 const pad=document.getElementById('v03-ls-pad'),run=n=>{for(let i=0;i<n;i++)runtime.stepBeforeAnim(1/60,{x:0,y:0});};run(2);
 let writes=0;for(const node of [attack,pad,...pad.querySelectorAll('*')]){const own=node.setAttribute.bind(node);node.setAttribute=(...args)=>{writes++;own(...args);};let held=node.hidden;Object.defineProperty(node,'hidden',{configurable:true,get:()=>held,set(value){writes++;held=value;}});}
 for(fight of [0,1,0]){run(60);assert.equal(writes,0,'fight '+fight);}
 assert.equal(document.querySelectorAll('button').length,1,'the sword has one button');runtime.dispose();
});

test('the arrows at the edge hold a layer only while they point at somebody',()=>{
 const {document}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),host=document.getElementById('app'),edge=createThreatEdge({doc:document,host});
 const kept=()=>[...edge.element.children].filter(node=>node.style.willChange).length;
 assert.doesNotMatch(document.querySelector('#v03-threat-edge-style').textContent,/will-change/);assert.equal(kept(),0);
 const view=[1,0,0,0, 0,1,0,0, 0,0,1,1, 0,0,0,0],foe={active:true,brain:{hp:1},attackLine:{line:'center'},tellState:{windup:true,remaining:.5},actor:{position:{x:9,y:0,z:5}}};
 edge.update([foe],view,{clientWidth:800,clientHeight:400});assert.equal(edge.showing,true);assert.equal(kept(),1);
 foe.tellState.windup=false;edge.update([foe],view,{clientWidth:800,clientHeight:400});assert.equal(kept(),0);edge.dispose();
});
