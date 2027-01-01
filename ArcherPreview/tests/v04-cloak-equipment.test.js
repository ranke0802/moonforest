// Wearable cloaks (2027-01-02, user): both fur-cape and purple-cloak are default chapter-1 items
// in the cloak equipment slot; equipping/unequipping toggles the live 3D cloak (and persists cleanly).
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {GoldLoot} from '../src/gold-loot.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {setupTownServices} from '../src/v03/town-services.js';
import {createCharacterMenu} from '../src/v03/character-menu.js';
import {TOWN_ITEMS,STARTER_CLOAKS} from '../src/v03/town-items.js';
import {chooseCloak,cloakChoice,forgetCloak} from '../src/v03/rika-new/cloak.js';
import {SLOTS} from '../src/v03/character-menu-data.js';
import {t} from '../src/v03/i18n.js';

const memStore=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};

test('new chapter 1 game includes fur-cape and purple-cloak by default, equips fur-cape, supports unequip and reload persistence',()=>{
 const storage=memStore(),wallet=new GoldLoot({storage});
 const econ=createTownEconomy(wallet,{});
 for(const id of STARTER_CLOAKS)assert.equal(econ.state.bag[id],1,id+' in starter bag');
 assert.equal(econ.state.equipped.cloak,'fur-cape');
 assert.equal(econ.canForge('fur-cape'),false);
 assert.equal(econ.canForge('purple-cloak'),false);
 assert.equal(econ.spend('fur-cape',1),false);

 assert.equal(econ.equip('purple-cloak'),true);
 assert.equal(econ.state.equipped.cloak,'purple-cloak');
 assert.equal(econ.unequip('cloak'),true);
 assert.equal(econ.state.equipped.cloak,null);

 // Reload preserves explicit unequip (does not force-reequip fur-cape).
 const reloaded=createTownEconomy(new GoldLoot({storage}),{});
 assert.equal(reloaded.state.equipped.cloak,null);
 assert.equal(reloaded.state.bag['fur-cape'],1);
 assert.equal(reloaded.state.bag['purple-cloak'],1);
 assert.equal(reloaded.ensureCloaks('fur'),false);
 assert.equal(reloaded.state.equipped.cloak,null);
});

test('existing chapter 1 save without cloaks receives both starter cloaks once and syncs live cloak visibility on equip/unequip',()=>{
 forgetCloak();
 chooseCloak('fur');
 const storage=memStore(),wallet=new GoldLoot({storage});
 // Simulate pre-cloak existing Chapter 1 save
 wallet.tradeTown(0,{version:1,stance:'longsword',bag:{'field-sword':1,potion:3},equipped:{sword:'field-sword',shield:null,armor:null},condition:{},opened:[],drops:[],settledQuests:[],progression:{curveVersion:2,totalXp:0,quests:[],skills:{weaponCare:0,guardTraining:0,endurance:0,greatAttack:0,doubleJump:0,swordWave:0}},quickSlots:['potion',null,null,null],selectedQuickSlot:0,quick:'potion',boost:0,boostRate:1.5,alchemyDiscovered:[]});
 const {document,window}=parseHTML('<html lang="ko"><body><main></main></body></html>');
 window.ResizeObserver=class{observe(){}disconnect(){}};
 window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
 const root=document.querySelector('main'),noop=()=>{};
 const royalMesh={enabled:true,setEnabled(v){this.enabled=v;}};
 const world={gameplayV03:true,v03:{playing:true},royalCape:{portraitMeshes:[royalMesh]}};
 const services=setupTownServices({root,world,wallet,legacy:()=>({}),player:noop,battle:noop,controls:noop,appearance:noop,canInteract:noop,onPause:noop,notify:noop,sound:noop});
 services.apply();
 assert.equal(services.economy.state.bag['fur-cape'],1);
 assert.equal(services.economy.state.bag['purple-cloak'],1);
 assert.equal(services.economy.state.equipped.cloak,'fur-cape');
 assert.equal(cloakChoice(),'fur');
 assert.equal(royalMesh.enabled,true);

 // Switch to old purple cloak
 assert.equal(services.equip('purple-cloak'),true);
 assert.equal(cloakChoice(),'purple');
 assert.equal(royalMesh.enabled,true);

 // Unequip cloak -> hidden
 assert.equal(services.unequip('cloak'),true);
 assert.equal(cloakChoice(),'none');
 assert.equal(royalMesh.enabled,false);

 // Re-equip fur cape -> visible again
 assert.equal(services.equip('fur-cape'),true);
 assert.equal(cloakChoice(),'fur');
 assert.equal(royalMesh.enabled,true);

 // Character menu Status slot + Inventory unequip/equip flow
 assert.ok(SLOTS.includes('cloak'));
 const state=()=>({equipment:{sword:'original',shield:null},hp:120,maxHp:120,stamina:100,maxStamina:100,attackBonus:5,defense:0,armorDefense:0,potions:3,gold:30,canUsePotion:true,touch:false,allows:()=>true,tradeBag:services.bag()});
 const menu=createCharacterMenu({root,read:state,subject:()=>null,onPause:noop,equipItem:id=>services.equip(id),unequipItem:slot=>services.unequip(slot)});
 const dialog=root.querySelector('dialog');
 dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new window.Event('close'));};
 menu.show('Status');
 const cloakSlot=dialog.querySelector('[data-gear-slot="cloak"]');
 assert.ok(cloakSlot,'cloak equipment slot rendered');
 assert.ok(cloakSlot.textContent.includes('케이프 망토'));
 menu.show('Inventory');
 const purpleTile=[...dialog.querySelectorAll('.mf-menu-grid button')].find(b=>b.querySelector('[data-item-id="purple-cloak"]'));
 assert.ok(purpleTile,'purple cloak shown in bag');
 purpleTile.click();
 const equipBtn=[...dialog.querySelectorAll('.mf-menu-item button')].find(b=>b.textContent===t('char.equip'));
 assert.ok(equipBtn);equipBtn.click();
 assert.equal(services.economy.state.equipped.cloak,'purple-cloak');
 assert.equal(cloakChoice(),'purple');
 const unequipBtn=[...dialog.querySelectorAll('.mf-menu-item button')].find(b=>b.textContent===t('char.unequip'));
 assert.ok(unequipBtn,'unequip button shown for worn cloak');unequipBtn.click();
 assert.equal(services.economy.state.equipped.cloak,null);
 assert.equal(cloakChoice(),'none');

 menu.dispose();services.dispose();forgetCloak();
});

test('cloak slot and both wearable cloak items exist in all 5 locales',async()=>{
 assert.equal(TOWN_ITEMS['fur-cape'].slot,'cloak');
 assert.equal(TOWN_ITEMS['purple-cloak'].slot,'cloak');
 for(const lang of ['ko','en','ja','zh','vi']){
  const {default:{ui}}=await import(`../src/v03/locales/${lang}.js`);
  for(const key of ['char.slot.cloak','item.fur-cape','item.purple-cloak','item.note.fur-cape','item.note.purple-cloak']){
   assert.ok(ui[key]?.length>0,`${lang} missing ${key}`);
  }
 }
});
