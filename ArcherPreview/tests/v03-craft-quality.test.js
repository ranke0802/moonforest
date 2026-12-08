// 2026-12-08 user: gear made at the smith's is hammered five times; the result names its quality
// (legendary … botched) and the best three get a soft green, red or gold frame everywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {GoldLoot} from '../src/gold-loot.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {QUALITY,CRAFT_STRIKES,craftQuality,gearName,itemName,TOWN_ITEMS} from '../src/v03/town-items.js';
import {townEquipmentIcon} from '../src/v03/town-item-art.js';
import {setPack} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';
import en from '../src/v03/locales/en.js';
import vi from '../src/v03/locales/vi.js';

const store=()=>{const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};};

test('five strikes name the quality, best first',()=>{
 assert.equal(CRAFT_STRIKES,5);
 const P='Perfect',S='Success',N='Near miss',F='Failed';
 assert.equal(craftQuality([P,P,P,P,P]),'legendary');assert.equal(craftQuality([P,P,P,P,S]),'legendary');
 assert.equal(craftQuality([P,P,P,S,S]),'excellent');assert.equal(craftQuality([S,S,S,S,S]),'sharp');
 assert.equal(craftQuality([S,S,S,N,F]),'plain');assert.equal(craftQuality([N,N,N,F,F]),'rough');assert.equal(craftQuality([F,F,F,F,N]),'botched');
 assert.deepEqual(QUALITY.filter(q=>q.frame).map(q=>[q.key,q.frame]),[['legendary','gold'],['excellent','red'],['sharp','green']]);
});

test('a crafted piece keeps its best quality through reloads; it adds to the stat and goes in front of the name',()=>{
 setPack('ko',ko);
 const storage=store(),gold=new GoldLoot({storage});gold.creditCumulative('craft',500);
 const town=createTownEconomy(gold,{},{random:()=>.5});town.grant('wolf-fang',4);town.grant('iron-scrap',8);
 assert.ok(town.craftAll('smith',{'wolf-blade':1},{quality:'excellent'}));
 assert.equal(town.gear('wolf-blade').quality,'excellent');assert.equal(town.gear('wolf-blade').attack,TOWN_ITEMS['wolf-blade'].attack+2);
 assert.ok(town.craftAll('smith',{'wolf-blade':1},{quality:'rough'}));assert.equal(town.gear('wolf-blade').quality,'excellent','the best stays');
 town.flush?.();
 const again=createTownEconomy(new GoldLoot({storage}),{},{random:()=>.5});assert.equal(again.gear('wolf-blade').quality,'excellent');
 assert.equal(gearName('wolf-blade',false,'excellent'),'훌륭한 '+itemName('wolf-blade'));
 assert.equal(gearName('oak-shield',false,'sharp'),'단단한 '+itemName('oak-shield'),'a shield is sturdy, not sharp');
 setPack('en',en);assert.equal(gearName('wolf-blade',false,'legendary'),'Legendary '+itemName('wolf-blade'));
 setPack('vi',vi);assert.equal(gearName('wolf-blade',false,'legendary'),itemName('wolf-blade')+' huyền thoại','Vietnamese puts it after');
 setPack('ko',ko);
 assert.equal(town.gear('field-sword').quality,undefined,'bought and found gear has none');
});

test('the frame shows wherever the piece is drawn',()=>{
 const {document}=parseHTML('<html><body></body></html>');
 assert.equal(townEquipmentIcon(document,'wolf-blade',2,'legendary').dataset.quality,'legendary');
 assert.equal(townEquipmentIcon(document,'wolf-blade',2).dataset.quality,undefined);
 const css=readFileSync(new URL('../src/v03/equipment-card.css',import.meta.url),'utf8');
 for(const key of ['sharp','excellent','legendary'])assert.match(css,new RegExp(':is\\(\\.mf-equipment-icon,\\.mf-town-item-icon\\)\\[data-quality='+key+'\\]\\{border-color'));
 assert.doesNotMatch(css,/data-quality=(plain|rough|botched)\]\{border/,'plain and below: no frame');
 const menu=readFileSync(new URL('../src/v03/character-menu.js',import.meta.url),'utf8');
 assert.match(menu,/townEquipmentIcon\(doc,row\.tradeId,row\.level,row\.quality\)/);assert.match(menu,/if\(worn\.quality\)shown\.dataset\.quality=worn\.quality;/);
});

test('the smith repairs: each worn piece with its cost, and all at once (2026-12-08, user: 1. repair 2. make)',async()=>{
 const {smithingMenu}=await import('../src/v03/service-menu.js');const {createTownShop}=await import('../src/v03/town-shop.js');
 setPack('ko',ko);assert.deepEqual(smithingMenu().map(e=>e.id),['repair','make','forge','leave']);
 const {document,window}=parseHTML('<html lang="ko"><body><main id="app"></main></body></html>');
 window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
 const gold=new GoldLoot({storage:store()});gold.creditCumulative('repair',500);
 const town=createTownEconomy(gold,{},{random:()=>.5});town.grant('oak-shield');
 town.state.condition['field-sword'].hp=10;town.state.condition['oak-shield'].hp=0;
 const shop=createTownShop({root:document.getElementById('app'),economy:town,onChange(){},onPause(){}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new window.Event('close'));};
 void shop.show('smith','repair');
 assert.equal(dialog.dataset.mode,'repair');assert.equal(dialog.querySelectorAll('.mf-shop-row').length,2);
 const cost=town.repairCost('field-sword')+town.repairCost('oak-shield'),before=town.gold;
 [...dialog.querySelectorAll('button')].find(b=>b.textContent===ko.ui['shop.repairAll']).click();
 assert.equal(town.gold,before-cost);assert.equal(town.gear('field-sword').hp,town.gear('field-sword').max);assert.equal(town.gear('oak-shield').hp,town.gear('oak-shield').max);
 assert.equal(dialog.querySelector('.mf-shop-scroll p').textContent,ko.ui['shop.nothingToRepair']);
 shop.dispose();
});

test('a better piece picked up offers "+N 착용"; pressing it wears it (2026-12-08, user)',async()=>{
 const {createPickupNotice}=await import('../src/v03/pickup-notice.js');
 setPack('ko',ko);
 const {document}=parseHTML('<html><body><main id="app"></main></body></html>');
 const worn=[];const notice=createPickupNotice(document.getElementById('app'),{compare:id=>id==='wolf-blade'?3:null,equip:id=>{worn.push(id);return true;}});
 notice.show({'wolf-blade':1,'iron-scrap':2});
 const buttons=[...document.querySelectorAll('.mf-pickup-wear')];
 assert.equal(buttons.length,1);assert.equal(buttons[0].textContent,'+3 착용');
 buttons[0].click();assert.deepEqual(worn,['wolf-blade']);assert.equal(buttons[0].textContent,'착용함');assert.equal(buttons[0].disabled,true);
 notice.dispose();
});

test('the worn sword and shield take their crafted quality in their outline ink; plain keeps the ink',async t=>{
 const {parseHTML}=await import('linkedom');const {GoldLoot}=await import('../src/gold-loot.js');const {setupTownServices}=await import('../src/v03/town-services.js');
 const {document}=parseHTML('<html><body><main></main></body></html>'),root=document.querySelector('main');
 const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const shell=()=>({metadata:{moonforestOutline:true,outlineWidth:.01}});
 const swordShell=shell(),shieldShell=shell(),body={metadata:{}};
 const mesh=children=>({isDisposed:()=>false,getChildMeshes:()=>children});
 const equipment={slots:{sword:{mesh:mesh([body,swordShell])},shield:{mesh:mesh([shieldShell])}},selectTrophy(){},select(){}};
 const town=setupTownServices({root,world:{},wallet:new GoldLoot({storage:store}),legacy:()=>({}),player:()=>({}),battle:()=>null,controls:()=>null,appearance:()=>equipment,notify(){},onPause(){}});
 t.after(()=>town.dispose());
 const s=town.economy.state,sword=s.equipped.sword,shield=s.equipped.shield;
 town.tick(0);assert.equal(swordShell.metadata.outlineTint,undefined,'no quality: the usual ink');
 s.condition[sword].quality='legendary';if(s.condition[shield])s.condition[shield].quality='sharp';town.tick(0);
 assert.ok(swordShell.metadata.outlineTint,'legendary sword ink');assert.ok(swordShell.metadata.outlineTint.r>swordShell.metadata.outlineTint.b,'gold');
 assert.equal(body.metadata.outlineTint,undefined,'only the outline hull');assert.equal(swordShell.metadata.moonforestOutline,true);
 if(s.condition[shield])assert.ok(shieldShell.metadata.outlineTint.g>shieldShell.metadata.outlineTint.r,'sharp shield green');
 const tint=swordShell.metadata.outlineTint;town.tick(0);assert.equal(swordShell.metadata.outlineTint,tint,'unchanged: not rewritten');
 s.condition[sword].quality='plain';town.tick(0);assert.equal(swordShell.metadata.outlineTint,undefined);
});
