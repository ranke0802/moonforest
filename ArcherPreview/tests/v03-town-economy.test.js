import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBuilder,NullEngine,PBRMaterial,Scene,Texture} from '@babylonjs/core';
import {GoldLoot} from '../src/gold-loot.js';
import {WarriorEquipment} from '../src/equipment.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {forgeCursor,gradeStrike,monsterRewards,treasureRewards,TOWN_ITEMS} from '../src/v03/town-items.js';
import {CHAPTER_POINTS} from '../src/chapter-quest-points.js';
import {CAST_MODELS} from '../src/v03/cast-models.js';
import {ASSET_CATALOG} from '../src/asset-catalog.js';
import {NPCS,DIALOGUES} from '../src/v03/data/chapter1.js';
import {parseHTML} from 'linkedom';
import {createTownShop} from '../src/v03/town-shop.js';

const store=()=>{const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};};
function wallet(storage=store(),amount=200){const gold=new GoldLoot({storage});gold.creditCumulative('test-grant',amount);return gold;}
test('smith trades are atomic with gold; every attempt counts and each of the four grades adds its own gain',()=>{
 // 2026-11-26, user: +N is the number of attempts; failed 0, fair 1, success 2, great 3;
 // an attempt wears the maximum by 3..6 and tempering never restores durability.
 const storage=store(),gold=wallet(storage),rolls=[.3,.75,.95,.05],town=createTownEconomy(gold,{},{random:()=>rolls.shift()??.3});
 assert.equal(town.gear().max,180);assert.equal(town.attack,3);assert.equal(town.buy('smith','iron-scrap'),true);
 assert.equal(town.forge(forgeCursor(450)),'Perfect');assert.deepEqual(town.gear(),{hp:176,max:176,level:1,bonus:3,blessed:false,attack:6,defense:0},'every grade wears the rolled maximum equally (2026-12-09)');
 for(const grade of ['Success','Near miss','Failed']){town.grant('wolf-fang');assert.equal(town.forge({Success:.36,'Near miss':.24,Failed:0}[grade]),grade);}
 // +1 (wears 4) 176 -> success +2 (wears 5) 171 -> near miss +3 (wears 6) 165 -> failed +4 (wears 3) 162.
 assert.deepEqual(town.gear(),{hp:162,max:162,level:4,bonus:6,blessed:false,attack:9,defense:0});
 for(let action=0;action<10;action++){town.damageWeapon(action);town.damageWeapon(action);}
 assert.equal(town.gear().hp,town.gear().max-1);
 assert.equal(town.repair(),true);assert.equal(town.gear().hp,town.gear().max);
 assert.equal(createTownEconomy(new GoldLoot({storage})).attack,9);
 const rival=new GoldLoot({storage}),other=createTownEconomy(rival);assert.ok(town.buy('herbalist','potion'));
 const old=other.state.bag.potion;assert.equal(other.buy('herbalist','potion'),false);assert.equal(other.state.bag.potion,old);
 assert.deepEqual([.5,.35,.24,.0].map(gradeStrike),['Perfect','Success','Near miss','Failed']);
});
test('craft, wear, repair armor; register and persist stamina consumables',()=>{
 const storage=store(),w=wallet(storage),a=createTownEconomy(w,{},{random:()=>.3});
 assert.equal(a.craft('herbalist','potion'),false);
 a.buy('herbalist','moon-herb');a.buy('herbalist','moon-herb');assert.ok(a.craft('herbalist','potion'));
 assert.equal(a.state.bag.potion,4);assert.equal(a.state.bag['moon-herb'],undefined);
 a.grant('fox-pelt');a.grant('wolf-pelt',2);assert.ok(a.craft('smith','hunter-coat'));a.equip('hunter-coat');
 a.grant('iron-scrap');assert.equal(a.forge(.5,'hunter-coat'),'Perfect');assert.equal(a.defense,6);// 0.4: no shield is worn from the start
 a.wearDefense(false);assert.equal(a.gear('hunter-coat').hp,115);assert.ok(a.repair('hunter-coat'));
 a.grant('bear-bile');assert.ok(a.register('bear-bile'));assert.ok(a.drink());assert.equal(a.regen,1.75);
 a.tick(15);const again=createTownEconomy(new GoldLoot({storage}));assert.equal(again.state.boost,75);again.tick(75);assert.equal(again.regen,1);
});
test('existing saves retain selected gear, new games have a sturdy low-strike sword, and inventories stay independent',()=>{
 const a=createTownEconomy(wallet(store()),{sword:'teal-bronze',armor:'leather'});assert.equal(a.attack,9);assert.equal(a.defense,2);
 const b=createTownEconomy(wallet(store()));assert.equal(b.attack,3);assert.equal(b.state.bag['bronze-blade'],undefined);
 assert.equal(b.equip('ghoul-blade'),false);assert.equal(b.register('bear-bile'),false);
});
test('animal trophies roll independently, themed monster weapons can be equipped, and chest rewards survive reopening',()=>{
 for(const kind of ['boar','bear','wolf','gray-wolf','fox','goblin-warrior','goblin-archer','goblin-shaman','hobgoblin','zombie','ghoul-warrior','black-bear','black-wolf']){
  for(const id of Object.keys(monsterRewards(kind,()=>0)))assert.ok(TOWN_ITEMS[id],kind+' '+id);
  assert.ok(Object.keys(monsterRewards(kind,()=>0)).length);// Sure drops: the alpha's fang; the ghoul's mail link (S06, 1127-chapter: one cave trip).
  // Bosses also give a sure stack of materials (2026-12-08, user: materials instead of finished gear).
  assert.deepEqual(monsterRewards(kind,()=>.9999),kind==='wolf'?{'alpha-wolf-fang':1}:kind==='ghoul-warrior'?{'ghoul-mail':1}:kind==='hobgoblin'?{'iron-stud':3}:{});
 }
 assert.deepEqual(monsterRewards('boar',()=>.5),{'boar-meat':1});assert.equal(Object.keys(monsterRewards('bear',()=>0)).length,4);
 const storage=store(),a=createTownEconomy(wallet(storage)),point={x:0,y:0,z:0},sample={id:'chest:one',mapId:'village',model:'clue-satchel',origin:point,position:point,rewards:treasureRewards(5,()=>0)};
 assert.ok(a.scatter([sample],'one'));assert.equal(a.scatter([sample],'one'),false);
 const b=createTownEconomy(new GoldLoot({storage}));assert.ok(b.collect(['chest:one']));assert.equal(b.collect(['chest:one']),null);
 // A grade-5 box holds the ghoul's mail and grave dust (2026-12-08): materials, nothing to wear.
 assert.equal(b.state.bag['ghoul-mail'],1);assert.equal(b.state.bag['grave-dust'],2);assert.equal(b.equip('ghoul-blade'),false);
 const points=CHAPTER_POINTS.filter(p=>p.treasure);assert.equal(points.length,24);assert.equal(new Set(points.map(p=>p.map)).size,4);assert.equal(new Set(points.map(p=>p.tier)).size,5);
});
test('only alpha wolves guarantee a fang and the smith makes its +17 sword from a saved pickup and two scraps',async()=>{
 const fang='alpha-wolf-fang',blade='alpha-fang-blade',storage=store(),point={x:0,y:0,z:0};
 for(const kind of ['wolf','alpha-wolf'])assert.deepEqual(monsterRewards(kind,()=>.99999),{[fang]:1});
 for(const kind of ['gray-wolf','stylized-wolf','wolf-2','wolf-3','black-wolf','corrupted-wolf'])assert.equal(monsterRewards(kind,()=>0)[fang],undefined);
 let town=createTownEconomy(wallet(storage,14));
 const pile={id:'foe:wolf:0',mapId:'great-plains',origin:point,position:point,model:'clue-satchel',rewards:monsterRewards('wolf',()=>.99999)};
 assert.ok(town.scatter([pile]));assert.equal(town.state.bag[fang],undefined);
 town=createTownEconomy(new GoldLoot({storage}),{},{random:()=>.5});assert.deepEqual(town.collect([pile.id]),{[fang]:1});assert.equal(town.collect([pile.id]),null);
 assert.ok(town.buy('smith','iron-scrap'));assert.equal(town.craft('smith',blade),false);assert.equal(town.state.bag[fang],1);
 assert.ok(town.buy('smith','iron-scrap'));assert.equal(town.gold,0);
 const {document,window}=parseHTML('<main></main>'),root=document.querySelector('main');
 // Gear is hammered out at the bench (2026-12-08): five strikes, each at the ring's centre here.
 let clock=1000;Object.defineProperty(window,'performance',{value:{now:()=>clock},configurable:true});
 window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};window.setTimeout=(fn,ms)=>{if(ms===560)fn();return 0;};window.clearTimeout=()=>{};
 const shop=createTownShop({root,economy:town,onPause(){},onChange(){},random:()=>2/9}),dialog=root.querySelector('dialog');
 dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new window.Event('close'));};
 // 2026-11-26: the making tab, one of it, then the button at the bottom.
 const opened=shop.show('smith','make');
 const row=dialog.querySelector('[data-item-icon="'+blade+'"]').closest('.mf-shop-row'),more=row.querySelector('.mf-shop-step button:last-child'),make=dialog.querySelector('.mf-shop-act');
 assert.match(row.querySelector('small').textContent,/\+17/);assert.equal(more.disabled,false);assert.equal(make.disabled,true,'nothing chosen yet');
 more.click();assert.equal(more.disabled,true,'one piece of gear at a time');assert.equal(make.disabled,false);
 make.click();
 for(let i=0;i<5;i++){clock+=450;dialog.querySelector('.mf-bench').dispatchEvent(new window.Event('pointerdown',{bubbles:true}));}
 shop.close();await opened;shop.dispose();
 assert.equal(town.state.bag[fang],undefined);assert.equal(town.state.bag['iron-scrap'],undefined);
 assert.equal(town.craft('smith',blade),false);assert.equal(town.state.bag[blade],1);assert.ok(town.equip(blade));
 town=createTownEconomy(new GoldLoot({storage}));assert.equal(town.state.equipped.sword,blade);assert.equal(town.attack,20,'+17, legendary +3');
 assert.deepEqual(town.gear(blade),{level:0,bonus:0,blessed:false,attack:20,defense:0,hp:100,max:100,quality:'legendary'});
});
test('equipping different blade profiles changes geometry below the guard and preserves hand mount and tip reach',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),sword=MeshBuilder.CreateBox('Golden_Oathblade',{height:2},scene);
 sword.material=new PBRMaterial('iron',scene);sword.material.emissiveTexture=new Texture(null,scene);
 const shield=MeshBuilder.CreateBox('Bunnyguard_Shield',{},scene);shield.material=sword.material;const source=sword.geometry;const eq=new WarriorEquipment({meshes:[sword,shield]});
 eq.selectTrophy('teal-bronze','cleaver');const first=sword.geometry;assert.notEqual(first,source);
 eq.selectTrophy('violet-silver','fang');assert.notEqual(sword.geometry,first);
 const orig=source.getVerticesData('position'),variant=first.getVerticesData('position');
 for(let i=0;i<orig.length;i+=3){assert.equal(orig[i+1],variant[i+1]);if(orig[i+1]>.52)assert.equal(orig[i],variant[i]);}
 eq.selectTrophy('teal-bronze','cleaver');assert.equal(sword.geometry,first);
 eq.dispose();assert.equal(sword.geometry,source);scene.dispose();engine.dispose();
});
test('herbalist shop opens from play, bills the chosen quantity once at the bottom button and resumes on close',async()=>{
 const {document}=parseHTML('<html><body><main></main></body></html>'),root=document.querySelector('main');
 const town=createTownEconomy(wallet()),shop=createTownShop({root,economy:town,onChange(){},onPause(){}});
 const dialog=root.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new document.defaultView.Event('close'));};
 const opened=shop.show('herbalist');assert.equal(shop.open,true);
 const row=dialog.querySelector('[data-item="potion"]');assert.equal(row.querySelector('.mf-shop-price').textContent,'15 G');
 row.querySelector('.mf-shop-step button:last-child').click();assert.equal(town.state.bag.potion,3,'choosing a quantity buys nothing');
 dialog.querySelector('.mf-shop-act').click();assert.equal(town.state.bag.potion,4);assert.equal(town.gold,185);
 shop.close();await opened;assert.equal(shop.open,false);shop.dispose();
});
test('the blacksmith lives in the village with a real catalog model and reachable dialogue',()=>{
 const npc=NPCS.find(n=>n.id==='smith');assert.equal(npc.map,'village');assert.ok(DIALOGUES[npc.idle]?.length);
 assert.ok(ASSET_CATALOG.entries.some(a=>a.assetId===CAST_MODELS[npc.visual]));
});
