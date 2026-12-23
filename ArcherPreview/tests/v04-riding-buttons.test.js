// In the saddle the left skill button is the way down, one button for whoever rides (user 2026-12-24: "엘레나가 말 탔을 때 회복이
// 하차버튼으로 바뀌어야하는데, 버튼이 겹쳐서 나옴").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createParty} from '../src/v03/party/party.js';
import {HUD_LAYOUT_KEY,setupHudLayout,parseHudLayout} from '../src/hud-layout.js';
import landscape from '../src/v03/data/hud-landscape.json' with {type:'json'};

// linkedom has no select setter (tests/hud-layout.test.js).
const selects=document=>Object.defineProperty(Object.getPrototypeOf(document.createElement('select')),'value',{configurable:true,get(){return this.getAttribute('data-value');},set(value){this.setAttribute('data-value',value);}});
test('Elena’s light goes from the screen while she rides and is back when she stands, time after time, and with him',async()=>{
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={add(){return this;},remove(){}};
 const actor={position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}},controller={state:'idle',stamina:100,maxStamina:100,spendStamina:()=>true},riding={active:false};
 const api={world:{scene:{isDisposed:false,onBeforeRenderObservable:line},riding,terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},v03:{}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5,playerAlive:true},getPlayer:()=>actor,getController:()=>controller,playerModel:()=>null,forwardYaw:()=>0};
 const party=createParty({api,doc,root:doc.getElementById('app'),strokes:async()=>null,sword:()=>null,fencer:async()=>null,magic:()=>({update(){},ring(){},pass(){},charge(){},drop(){},reset(){},dispose(){},inspect:()=>null}),
  bodies:({id})=>{const b={id,ready:false,shown:false,clipTime:0,place:{x:0,y:0,z:0},yaw:0,load:async()=>{b.ready=true;},show(on){b.shown=on;},play(){},stroke(){},at(){},follow(){},pose(){},attach(){},joint:()=>null,dispose(){}};return b;}});
 const run=n=>{for(let i=0;i<n;i++)party.update(1/30,{playing:true,blocked:false,ready:true});},light=()=>doc.querySelector('.v03-party-heal').hidden;
 for(const members of [['elena'],['elena','joachim']]){
  party.set({members,active:'elena'});await party.prepare();run(3);
  for(let i=0;i<4;i++){assert.equal(light(),false,members+' on foot');riding.active=true;run(1);assert.equal(light(),true,members+' in the saddle');riding.active=false;run(1);}
 }
 // For him it never was there.
 party.set({members:['joachim'],active:'joachim'});await party.prepare();run(3);assert.equal(light(),true);riding.active=true;run(1);assert.equal(light(),true);party.dispose();
});
test('the way down stands where the skill stood that it takes the place of, and the shield’s button is back in its own place after',()=>{
 const {document,window}=parseHTML('<html><body><main id="app" data-hud-input="touch"><section class="top-actions"></section><button id="attack-button"></button><button id="guard-button"></button><button id="dodge-button"></button><button class="v03-party-heal"></button><button id="v03-ls-wrestle"></button><dialog id="motion-speed-dialog"><div class="settings-sections"></div></dialog></main></body></html>'),root=document.querySelector('#app');
 selects(document);
 const spots={'attack-button':[800,300],'guard-button':[700,250],'dodge-button':[700,350],'v03-ls-wrestle':[700,250]};for(const node of root.querySelectorAll('button')){const at=spots[node.id]??(node.className==='v03-party-heal'?[700,250]:null);if(at)node.getBoundingClientRect=()=>({x:at[0],y:at[1],left:at[0],top:at[1],width:60,height:60});}
 root.getBoundingClientRect=()=>({left:0,top:0,width:900,height:420,right:900,bottom:420});
 const queue=[];window.requestAnimationFrame=fn=>queue.push(fn);window.cancelAnimationFrame=()=>{};window.ResizeObserver=undefined;
 // He has moved his attack and dodge: the light lies between them (likeShield), the shield's button where it always was.
 const items=structuredClone(landscape.items);items.shield={x:0,y:0,scale:1};delete items.heal;delete items.wrestle;items.attack={x:-.05,y:-.05,scale:1.2};items.dodge={x:-.15,y:.05,scale:1.2};
 const own=parseHudLayout({version:1,items});let place='heal';
 const ui=setupHudLayout({root,storage:{getItem:key=>key===HUD_LAYOUT_KEY+':landscape'?JSON.stringify({version:1,items}):null,setItem(){}},orientationDefaults:{landscape},ridingPlace:()=>place});
 const flush=()=>{while(queue.length)queue.shift()();},guard=document.getElementById('guard-button'),heal=document.querySelector('.v03-party-heal'),wrestle=document.getElementById('v03-ls-wrestle');flush();
 const at=node=>[node.style.translate,node.style.scale].join();assert.notDeepEqual(own.heal,own.shield);assert.notEqual(at(guard),at(heal),'on foot each has its own place');const before=at(guard);
 const ride=on=>{root.dataset.v03Riding=on?'mounted':'dismounting';root.dispatchEvent(new window.Event('v03ridingchange',{bubbles:true}));flush();};
 for(place of ['heal','wrestle']){ride(true);assert.equal(at(guard),at(place==='heal'?heal:wrestle),place);ride(false);assert.equal(at(guard),before);}
 place=null;ride(true);assert.equal(at(guard),before,'with a shield worn it is its own button');ui.dispose();
});
test('in the saddle her attack button is the horse’s charge again, not the light',()=>{
 const css=readFileSync(new URL('../src/v03/party/party-hud.js',import.meta.url),'utf8');
 for(const rule of css.match(/#app[^{}\n]*#attack-button[^{}\n]*\{/g))for(const part of rule.split(/,(?=#app)/))assert.match(part,/:not\(\[data-v03-riding=mounted\]\)/,part);
});
test('a button that is made late or was hidden comes up in its own place, not on the attack button',()=>{
 const {document,window}=parseHTML('<html><body><main id="app" data-hud-input="touch"><section class="top-actions"></section><button id="attack-button"></button><button id="guard-button"></button><button id="dodge-button"></button><dialog id="motion-speed-dialog"><div class="settings-sections"></div></dialog></main></body></html>'),root=document.querySelector('#app');
 selects(document);
 const at=(node,x,y)=>{node.getBoundingClientRect=()=>node.hidden?{x:0,y:0,left:0,top:0,width:0,height:0}:{x,y,left:x,top:y,width:60,height:60};};
 at(document.getElementById('attack-button'),645,219);at(document.getElementById('guard-button'),675,250);at(document.getElementById('dodge-button'),600,300);root.getBoundingClientRect=()=>({left:0,top:0,width:844,height:390,right:844,bottom:390});
 const queue=[],watched=new Set();let seen=null;window.requestAnimationFrame=fn=>queue.push(fn);window.cancelAnimationFrame=()=>{};window.ResizeObserver=class{constructor(fn){seen=fn;}observe(node){watched.add(node);}disconnect(){}};
 const ui=setupHudLayout({root,storage:null,orientationDefaults:{landscape},ridingPlace:()=>'heal'}),flush=()=>{while(queue.length)queue.shift()();};flush();
 const heal=document.createElement('button');heal.className='v03-party-heal';heal.hidden=true;at(heal,675,250);root.append(heal);ui.rebind();flush();assert.ok(watched.has(heal),'its coming is seen');
 heal.hidden=false;seen();flush();const place=heal.style.translate+heal.style.scale;assert.ok(place.length>4);
 heal.hidden=true;ui.refresh();flush();assert.equal(heal.style.translate+heal.style.scale,place,'hidden, it keeps its place: nothing flashes when it comes back');
 heal.hidden=false;ui.refresh();flush();assert.equal(heal.style.translate+heal.style.scale,place);ui.dispose();
});
