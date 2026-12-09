import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {GoldLoot,GOLD_LEDGER_KEY} from '../src/gold-loot.js';
import {HealingPotion} from '../src/healing-potion.js';
import {createTownEconomy,normalizeTown} from '../src/v03/town-economy.js';
import {setupTownServices} from '../src/v03/town-services.js';
import {slotStorage} from '../src/v03/save-slots.js';

function storage(){
 const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
test('legacy choice stays first and carried healing is registered once, only in a pre-belt save',()=>{
 const old={bag:{potion:6,'stamina-tonic':3},quick:'stamina-tonic'};
 assert.deepEqual(normalizeTown(old).quickSlots,['stamina-tonic','potion',null,null]);
 assert.deepEqual(normalizeTown({...old,bag:{'stamina-tonic':3}}).quickSlots,['stamina-tonic',null,null,null]);
 assert.deepEqual(normalizeTown({...old,quick:'potion'}).quickSlots,['potion',null,null,null]);
 const custom=[null,'stamina-tonic',null,null];
 assert.deepEqual(normalizeTown({...old,quickSlots:custom}).quickSlots,custom);
 const empty=Array(4).fill(null);
 assert.deepEqual(normalizeTown({...old,quickSlots:empty}).quickSlots,empty);
 assert.deepEqual(normalizeTown({...old,quickSlots:null}).quickSlots,empty);
 // The one-slot client displayed a healing potion for a damaged legacy key.
 assert.deepEqual(normalizeTown({...old,quick:'moon-herb'}).quickSlots,['potion',null,null,null]);
 assert.deepEqual(normalizeTown({bag:{}}).quickSlots,empty);
 const bad=normalizeTown({...old,quickSlots:['potion','potion',['stamina-tonic'],'bear-bile','moon-herb'],selectedQuickSlot:2});
 assert.deepEqual(bad.quickSlots,['potion',null,null,'bear-bile']);assert.equal(bad.selectedQuickSlot,0);
});

test('moving, swapping, selecting and clearing survive reload in their own journey',()=>{
 const raw=storage(),one=slotStorage(raw,'moonforest-0.3',1),two=slotStorage(raw,'moonforest-0.3',2);
 one.setItem(GOLD_LEDGER_KEY,JSON.stringify({version:1,balance:10,town:{bag:{potion:2,'bear-bile':1},quick:'bear-bile'}}));
 const open=storage=>createTownEconomy(new GoldLoot({storage}));let town=open(one);
 assert.deepEqual(town.state.quickSlots,['bear-bile','potion',null,null]);assert.equal(town.state.bag.potion,2);
 assert.ok(town.register('potion',3));assert.ok(town.register('bear-bile',3));
 assert.deepEqual(town.state.quickSlots,['potion',null,null,'bear-bile']);assert.ok(town.selectQuickSlot(3));
 assert.equal(JSON.parse(one.getItem(GOLD_LEDGER_KEY)).town.quick,'bear-bile');
 town=open(one);assert.equal(town.state.selectedQuickSlot,0);assert.deepEqual(town.state.quickSlots,['bear-bile','potion',null,null]);
 assert.deepEqual(open(two).state.quickSlots,['potion',null,null,null]);
 assert.equal(town.drink(2),false);assert.equal(town.drink(4),false);assert.equal(town.register('stamina-tonic',2),false);
 assert.ok(town.drink());assert.equal(town.state.bag['bear-bile'],undefined);assert.equal(town.state.bag.potion,2);
 assert.ok(town.unregister(1));assert.ok(town.unregister(0));town=open(one);
 assert.deepEqual(town.state.quickSlots,[null,null,null,null]);assert.equal(town.drink(),false);assert.equal(town.state.bag.potion,2);
});

test('a touch tap commits one carried dose, a hold selects without drinking and a cancelled gesture has no effect',ctx=>{
 ctx.mock.timers.enable({apis:['setTimeout','Date']});
 const {document,window}=parseHTML('<html><body><main><nav><button id="potion-button"><b id="potion-count"></b></button></nav></main></body></html>');
 const root=document.querySelector('main'),button=root.querySelector('button'),store=storage(),wallet=new GoldLoot({storage:store});
 const battle={playerAlive:true,playerHp:300,playerMaxHp:500,potions:new HealingPotion(),combat:{}};
 let town,uses=0,suspended=false;
 town=setupTownServices({root,world:{},wallet,legacy:()=>({}),player:()=>({}),battle:()=>battle,controls:()=>null,appearance:()=>null,
  canOpenPotionPicker:()=>!suspended&&!root.querySelector('dialog[open]'),usePotion:slot=>{if(town.drink(slot))uses++;},notify(){},onPause(){}});
 ctx.after(()=>town.dispose());
 // 2026-12-02 (user): the hold opens a strip of choices under the button, not a modal.
 assert.equal(root.querySelector('dialog'),null,'no modal');
 const strip=root.querySelector('.mf-potion-choices'),dialog={get open(){return !strip.hidden;},querySelectorAll:q=>strip.querySelectorAll(q),querySelector:q=>strip.querySelector(q)};
 const fire=(type,extra={})=>button.dispatchEvent(Object.assign(new window.Event(type,{cancelable:true}),{pointerId:5,pointerType:'touch',button:0,clientX:25,clientY:30,...extra}));
 town.economy.grant('stamina-tonic',2);town.register('stamina-tonic',3);town.updatePotionHud(true,true);
 assert.equal(root.querySelectorAll('.mf-potion-bar button').length,4);assert.equal(root.querySelectorAll('.mf-potion-bar button')[1].disabled,true);
 fire('pointerdown');ctx.mock.timers.tick(100);assert.equal(uses,0);fire('pointerup');fire('click',{detail:0,pointerType:''});
 assert.equal(uses,1);assert.equal(town.economy.state.bag.potion,2);assert.equal(battle.potions.active,true);
 assert.equal(town.drink(0),false);assert.equal(town.economy.state.bag.potion,2);
 battle.playerHp=battle.playerMaxHp;town.updatePotionHud(true,true);assert.equal(button.disabled,false,'can switch at full health while healing');
 fire('pointerdown');ctx.mock.timers.tick(450);assert.equal(dialog.open,true);assert.equal(dialog.querySelectorAll('[data-potion-choice]').length,2);
 assert.equal(button.getAttribute('aria-expanded'),'true');assert.equal(town.open,false,'the strip does not pause the game');assert.equal(town.potionChoicesOpen,true);
 assert.match(strip.style.top,/px$/);assert.match(strip.style.left,/px$/);assert.equal(dialog.querySelector('[data-potion-choice="0"]').getAttribute('aria-pressed'),'true');
 fire('pointerup');dialog.querySelector('[data-potion-choice="3"]').click();assert.equal(dialog.open,false,'a choice closes the strip');fire('click',{detail:0,pointerType:''});
 assert.equal(uses,1);assert.equal(town.economy.state.selectedQuickSlot,0);assert.equal(town.economy.state.bag['stamina-tonic'],2);
 assert.deepEqual([...root.querySelectorAll('.mf-potion-bar button')].map(el=>el.querySelector('[data-item-icon]')?.dataset.itemIcon??null),['stamina-tonic','potion',null,null]);
 assert.equal(button.querySelector('.mf-potion-current [data-item-icon]').dataset.itemIcon,'stamina-tonic');
 // A tap anywhere else closes the strip without choosing.
 fire('pointerdown');ctx.mock.timers.tick(450);assert.equal(dialog.open,true);fire('pointerup');
 root.dispatchEvent(new window.Event('pointerdown',{bubbles:true}));assert.equal(dialog.open,false);assert.equal(town.economy.state.selectedQuickSlot,0);
 for(const event of ['pointercancel','lostpointercapture','pointermove']){
  fire('pointerdown');fire(event,{clientX:70});ctx.mock.timers.tick(600);fire('pointerup');assert.equal(uses,1);assert.equal(dialog.open,false);
 }
 suspended=true;fire('pointerdown');ctx.mock.timers.tick(600);fire('pointerup');root.querySelectorAll('.mf-potion-bar button')[0].click();
 assert.equal(uses,1);assert.equal(dialog.open,false,'dialogue blocks touch and desktop button actions');
 suspended=false;fire('pointerdown');fire('pointerup');assert.equal(uses,2);assert.equal(town.economy.state.boost,45);assert.equal(town.economy.state.bag['stamina-tonic'],1);
 assert.equal(town.drink(0),false);assert.equal(town.economy.state.bag['stamina-tonic'],1);
 battle.potions.cancel();battle.playerHp=0;assert.equal(town.drink(1),false,'the encounter may report alive outside combat at zero HP');
 battle.playerHp=350;town.updatePotionHud(true,true);
 store.setItem(GOLD_LEDGER_KEY,JSON.stringify({version:1,balance:20})); // A newer tab owns the ledger.
 root.querySelectorAll('.mf-potion-bar button')[1].click();assert.equal(uses,2);assert.equal(battle.potions.active,false);assert.equal(town.economy.state.bag.potion,2);
});

 test('promoting slot four keeps the other two items in order and updates all four numeric bindings together',()=>{
 const store=storage(),wallet=new GoldLoot({storage:store}),town=createTownEconomy(wallet);
 town.grant('stamina-tonic',2);town.grant('bear-bile',1);
 assert.ok(town.register('stamina-tonic',2));assert.ok(town.register('bear-bile',3));
 assert.deepEqual(town.state.quickSlots,['potion',null,'stamina-tonic','bear-bile']);
 const bag={...town.state.bag};
 assert.ok(town.selectQuickSlot(3));assert.deepEqual(town.state.quickSlots,['bear-bile','potion','stamina-tonic',null]);
 assert.deepEqual(town.state.bag,bag);
 const rival=createTownEconomy(new GoldLoot({storage:store}));
 assert.ok(town.drink(1));assert.equal(town.state.bag.potion,bag.potion-1);
 assert.ok(town.drink(2));assert.equal(town.state.bag['stamina-tonic'],1);assert.equal(town.drink(3),false);
 assert.equal(rival.selectQuickSlot(2),false,'a stale writer cannot partly promote its choice');
 assert.deepEqual(rival.state.quickSlots,['bear-bile','potion','stamina-tonic',null]);assert.equal(rival.state.selectedQuickSlot,0);
});

test('long-press potion choices open above the button on mobile and fall back below only when top room is tight',ctx=>{
 ctx.mock.timers.enable({apis:['setTimeout','Date']});
 const {document,window}=parseHTML('<html><body><main><nav><button id="potion-button"><b id="potion-count"></b></button></nav></main></body></html>');
 window.innerWidth=844;window.innerHeight=390;
 const root=document.querySelector('main'),button=root.querySelector('button'),store=storage(),wallet=new GoldLoot({storage:store});
 const battle={playerAlive:true,playerHp:300,playerMaxHp:500,potions:new HealingPotion(),combat:{}};
 let town;
 town=setupTownServices({root,world:{},wallet,legacy:()=>({}),player:()=>({}),battle:()=>battle,controls:()=>null,appearance:()=>null,
  canOpenPotionPicker:()=>true,usePotion:()=>{},notify(){},onPause(){}});
 ctx.after(()=>town.dispose());
 town.economy.grant('stamina-tonic',2);town.register('stamina-tonic',1);town.updatePotionHud(true,true);
 const strip=root.querySelector('.mf-potion-choices');
 Object.defineProperty(strip,'offsetWidth',{configurable:true,get:()=>112});
 Object.defineProperty(strip,'offsetHeight',{configurable:true,get:()=>58});
 const fire=(type,extra={})=>button.dispatchEvent(Object.assign(new window.Event(type,{cancelable:true}),{pointerId:7,pointerType:'touch',button:0,clientX:740,clientY:200,...extra}));
 // Typical mobile placement (middle-right): opens above the button so a thumb pressing the button never hides choices.
 button.getBoundingClientRect=()=>({left:720,top:180,width:52,height:52,right:772,bottom:232});
 fire('pointerdown');ctx.mock.timers.tick(450);fire('pointerup');
 assert.equal(strip.hidden,false);
 assert.equal(strip.dataset.placement,'above');
 assert.equal(strip.style.top,'114px','180 - 8 - 58 = 114px above the potion button');
 assert.ok(parseInt(strip.style.top,10)+58<180,'strip ends strictly above the button top');
 // Close and test top-edge fallback when there is no room above.
 root.dispatchEvent(new window.Event('pointerdown',{bubbles:true}));assert.equal(strip.hidden,true);
 button.getBoundingClientRect=()=>({left:720,top:20,width:52,height:52,right:772,bottom:72});
 fire('pointerdown');ctx.mock.timers.tick(450);fire('pointerup');
 assert.equal(strip.hidden,false);
 assert.equal(strip.dataset.placement,'below');
 assert.equal(strip.style.top,'80px','72 + 8 = 80px below when top edge has no room');
});
