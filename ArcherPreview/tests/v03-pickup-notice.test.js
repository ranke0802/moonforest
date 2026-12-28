import assert from 'node:assert/strict';
import test from 'node:test';
import {parseHTML} from 'linkedom';
import {GoldLoot,GOLD_LEDGER_KEY} from '../src/gold-loot.js';
import {AuthoredPlacementRuntime} from '../src/authored-placement-runtime.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {LANGUAGES,t,useLanguage} from '../src/v03/i18n.js';
import {createPickupNotice} from '../src/v03/pickup-notice.js';
import {createTownEconomy,MAX_GROUND_DROPS} from '../src/v03/town-economy.js';
import {itemName} from '../src/v03/town-items.js';
import {createTownTreasure} from '../src/v03/town-treasure.js';

test('a last-moment pickup stays readable and repeated pickups yield to queued mobile rows',ctx=>{
 const {document,window}=parseHTML('<main></main>'),root=document.querySelector('main');
 ctx.mock.timers.enable({apis:['Date','setTimeout']});
 const original=window.matchMedia;window.matchMedia=()=>({matches:true});
 const feed=createPickupNotice(root);
 const row=id=>root.querySelector('[data-item-icon="'+id+'"]')?.closest('.acquisition-row');
 try{
  feed.show({potion:1,'wolf-fang':1,'bear-hide':1});ctx.mock.timers.tick(4799);
  feed.show({potion:1,'wolf-fang':1});ctx.mock.timers.tick(300);
  feed.show({potion:1,'wolf-fang':1});ctx.mock.timers.tick(899);
  assert.match(row('potion').textContent,/× 2/);assert.match(row('wolf-fang').textContent,/× 2/);
  ctx.mock.timers.tick(1);
  assert.ok(row('bear-hide'),'an earlier waiting item gets the next vacant row');
  assert.equal(row('potion').querySelector('strong').textContent,itemName('potion'),'the next pickup is shown once');
 }finally{feed.dispose();if(original===undefined)delete window.matchMedia;else window.matchMedia=original;}
});

test('short screens queue every pickup, aggregate repeated items and release waiting rows on clear',async ctx=>{
 const {document,window}=parseHTML('<main></main>'),root=document.querySelector('main');
 ctx.mock.timers.enable({apis:['setTimeout']});
 const original=window.matchMedia;window.matchMedia=()=>({matches:true});
 const feed=createPickupNotice(root);
 try{
  for(const {id} of LANGUAGES){
   await useLanguage(id);feed.show({potion:1,'wolf-fang':1,'wolf-blade':1,gold:10});
   feed.show({potion:2,'wolf-blade':1,gold:15});
   const rows=()=>[...root.querySelectorAll('.acquisition-row')];
   assert.equal(rows().length,2);
   assert.equal(rows()[0].querySelector('[data-item-icon]').dataset.itemIcon,'potion');
   assert.equal(rows()[0].textContent,'+ '+itemName('potion')+' × 3','the name alone: a ribbon took half of a phone');
   ctx.mock.timers.tick(4800);
   assert.equal(rows().length,2);
   assert.equal(rows()[0].querySelector('strong').textContent,itemName('wolf-blade')+' × 2');
   assert.ok(rows()[1].querySelector('.acquisition-gold'));
   assert.equal(rows()[1].querySelector('strong').textContent,t('reward.gold',{n:25}));
   feed.show({'bear-hide':1});feed.clear();ctx.mock.timers.tick(10000);
   assert.equal(rows().length,0);
  }
 }finally{feed.dispose();if(original===undefined)delete window.matchMedia;else window.matchMedia=original;await useLanguage('ko');}
 assert.equal(root.children.length,0);
});

test('an alpha fang and its XP reach the bag together when the field is full',ctx=>{
 const {document}=parseHTML('<main></main>'),root=document.querySelector('main'),values=new Map();
 let failReadback=false,afterWrite=false,ledgerWrites=0;
 const storage={
  getItem(k){if(k===GOLD_LEDGER_KEY&&afterWrite){afterWrite=false;throw Error('readback interrupted');}return values.get(k)??null;},
  setItem(k,v){values.set(k,v);if(k===GOLD_LEDGER_KEY){ledgerWrites++;afterWrite=failReadback;failReadback=false;}}
 };
 const economy=createTownEconomy(new GoldLoot({storage})),origin={x:0,y:0,z:0},noop=()=>{};
 const piles=Array.from({length:MAX_GROUND_DROPS},(_,i)=>({id:'foe:test:'+i,mapId:'village',origin,position:origin,model:'clue-satchel',rewards:{'iron-scrap':1}}));
 assert.ok(economy.scatter(piles));
 const treasure=createTownTreasure({root,world:{mapId:'great-plains',v03:{playing:true}},economy,player:()=>origin,canInteract:()=>true,sound:noop,
  props:{stats:{modelFailures:0},release:noop,dispose:noop},fieldChestsEnabled:false});
 ctx.after(()=>treasure.dispose());
 ctx.mock.method(Math,'random',()=>0);
 failReadback=true;
 assert.ok(treasure.defeat({kind:'wolf',position:origin},20));
 assert.equal(ledgerWrites,2,'recover the recorded kill without another write or a second reward');
 const saved=createTownEconomy(new GoldLoot({storage}));
 assert.equal(saved.state.drops.length,MAX_GROUND_DROPS);assert.equal(saved.state.bag['alpha-wolf-fang'],1);
 assert.equal(saved.state.progression.totalXp,20);
 // The alpha gives materials now, no blade (2026-12-08).
 for(const id of ['wolf-pelt','wolf-bone','wolf-fang'])assert.equal(saved.state.bag[id],1,id);assert.equal(saved.state.bag['wolf-blade'],undefined);
 assert.equal(root.querySelector('.acquisition-row strong').textContent,itemName('wolf-pelt'));
});
test('a legacy mixed pickup splits on entry, persists after partial collection and retains overflow at the ground cap',ctx=>{
 const {document}=parseHTML('<main></main>'),root=document.querySelector('main'),values=new Map();
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const wallet=new GoldLoot({storage}),economy=createTownEconomy(wallet),origin={x:0,y:0,z:0};
 const old={id:'foe:old:0',mapId:'great-plains',origin:{...origin,y:.55},position:{...origin,x:2},model:'clue-satchel',
  rewards:{'iron-scrap':2,'raider-dagger':1},effectEnabled:false};
 const fillers=Array.from({length:MAX_GROUND_DROPS-2},(_,i)=>({...old,id:'foe:elsewhere:'+i,mapId:'village',rewards:{'wolf-bone':1}}));
 assert.ok(economy.scatter([...fillers,old],null,20));
 const world={mapId:'great-plains',v03:{playing:true}},noop=()=>{};
 let pos={x:8,z:0},writable=false;
 const write=wallet.tradeTown.bind(wallet);wallet.tradeTown=(...args)=>writable&&write(...args);
 const view=createTownTreasure({root,world,economy,player:()=>pos,canInteract:()=>true,sound:noop,fieldChestsEnabled:false,
  props:{stats:{modelFailures:0},release:noop,dispose:noop},makeDrops:()=>({ready:()=>true,sync:noop,clear:noop,dispose:noop})});
 ctx.after(()=>view.dispose());
 view.tick(.3);
 assert.ok(economy.state.drops.some(d=>d.id===old.id),'a failed write keeps the original bundle');
 writable=true;view.tick(.3);
 const units=economy.state.drops.filter(d=>d.mapId===world.mapId);
 assert.deepEqual(units.map(d=>d.rewards),[{'iron-scrap':1},{'iron-scrap':1}]);
 assert.equal(economy.state.bag['raider-dagger'],1);
 assert.equal(economy.state.drops.length,MAX_GROUND_DROPS);
 assert.equal(economy.state.progression.totalXp,20,'changing the display does not award kill XP again');
 world.mapId='village';view.tick(.3);world.mapId='great-plains';view.tick(.3);
 assert.deepEqual(economy.state.drops.filter(d=>d.mapId===world.mapId),units,'return keeps the saved landing and pickup ID');
 // Whoever steps up to one draws the other too (MAGNET_RADIUS, 2026-12-07); each comes into the bag once.
 pos=units[0].position;for(let i=0;i<8;i++)view.tick(.3);
 const reloaded=createTownEconomy(new GoldLoot({storage}));
 assert.equal(reloaded.state.bag['iron-scrap'],2);
 assert.deepEqual(reloaded.state.drops.filter(d=>d.mapId===world.mapId),[]);
});
test('retrying a chest after another drop used its last slot preserves its roll and credits the excess once',ctx=>{
 const {document}=parseHTML('<main></main>'),root=document.querySelector('main'),values=new Map(),noop=()=>{};
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const wallet=new GoldLoot({storage}),economy=createTownEconomy(wallet),position={x:0,y:0,z:0};
 const filler=i=>({id:'foe:other:'+i,mapId:'great-plains',origin:position,position,model:'clue-satchel',rewards:{'wolf-pelt':1}});
 assert.ok(economy.scatter(Array.from({length:MAX_GROUND_DROPS-2},(_,i)=>filler(i))));
 const record={instance:{assetId:'chest-common',chest:{tier:1}},chestOpening:{},root:{getAbsolutePosition:()=>position,isEnabled:()=>true}};
 const world={mapId:'village',v03:{playing:true},authoredPlacements:{records:new Map([['test',record]]),openChest:noop,setLootedChests:noop}};
 const view=createTownTreasure({root,world,economy,player:()=>position,canInteract:()=>true,sound:noop,fieldChestsEnabled:false,
  props:{stats:{modelFailures:0},release:noop,dispose:noop},makeDrops:()=>({clear:noop,dispose:noop})});
 ctx.after(()=>view.dispose());
 const roll=ctx.mock.method(Math,'random',()=>.99);
 const write=wallet.tradeTown.bind(wallet);wallet.tradeTown=()=>false;
 assert.equal(world.openAuthoredChest('test'),false);
 wallet.tradeTown=write;assert.ok(economy.scatter([filler(999)]));
 roll.mock.mockImplementation(()=>0);
 assert.ok(world.openAuthoredChest('test'));assert.equal(world.openAuthoredChest('test'),false);
 const saved=createTownEconomy(new GoldLoot({storage})).state;
 assert.equal(saved.drops.length,MAX_GROUND_DROPS);
 assert.deepEqual(saved.drops.filter(d=>d.mapId==='village').map(d=>d.rewards),[{potion:1}]);
 assert.equal(saved.bag.potion,4,'one of the two originally rolled vials went straight to the bag');
});
test('old chest rows stuck at one centre are restored in different directions, including duplicate vials',ctx=>{
 const {document}=parseHTML('<main></main>'),root=document.querySelector('main'),values=new Map(),noop=()=>{};
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const economy=createTownEconomy(new GoldLoot({storage}));
 const pose={mapId:'village',origin:{x:0,z:0,y:.55},position:{x:0,z:0,y:.04},tier:1,effectEnabled:true};
 assert.ok(economy.scatter([
  {...pose,id:'chest:old:0',model:'goblin-club',rewards:{'field-sword':1}},
  {...pose,id:'chest:old:1',model:'contaminated-vial',rewards:{potion:2}}
 ],'old'));
 const world={mapId:'village',v03:{playing:true}};
 const view=createTownTreasure({root,world,economy,player:()=>({x:5,z:0}),canInteract:()=>true,sound:noop,fieldChestsEnabled:false,
  props:{stats:{modelFailures:0},release:noop,dispose:noop},makeDrops:()=>({ready:()=>false,sync:noop,clear:noop,dispose:noop})});
 ctx.after(()=>view.dispose());view.tick(.3);
 const {drops,opened}=createTownEconomy(new GoldLoot({storage})).state;
 assert.deepEqual(opened,['old']);assert.deepEqual(drops.map(d=>d.rewards),[{'field-sword':1},{potion:1},{potion:1}]);
 for(const a of drops)for(const b of drops)if(a!==b)assert.ok(Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z)>.6);
});
test('chest and monster pickups announce committed bag changes once, including capped stacks and retries',ctx=>{
 const {document}=parseHTML('<main></main>'),root=document.querySelector('main'),values=new Map();
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const wallet=new GoldLoot({storage,onPickup:amount=>treasure.collectGold(amount)}),economy=createTownEconomy(wallet);
 const origin={x:0,y:0,z:0},noop=()=>{};let pos={x:0,y:0,z:-1.5},ready=false,write=true;
 const save=wallet.tradeTown.bind(wallet);wallet.tradeTown=(...args)=>write&&save(...args);
 const chest={id:'chest',x:0,z:0,shape:'box',halfWidth:.5,halfDepth:.4,height:.75,yaw:0,radius:.65};
 const world={mapId:'village',navigation:new VillageNavigation([chest]),v03:{playing:true},authoredPlacements:{
  records:new Map([['chest',{chestOpening:{},instance:{assetId:'chest-common',collision:'solid',chest:{tier:1}},
   min:{x:-.5,z:-.4},max:{x:.5,z:.4},root:{position:origin,isEnabled:()=>true,getAbsolutePosition:()=>origin}}]]),
  chestInteractionPoint:AuthoredPlacementRuntime.prototype.chestInteractionPoint,openChest:noop,setLootedChests:noop,
 }};
 world.authoredPlacements.world=world;
 const treasure=createTownTreasure({root,world,economy,player:()=>pos,canInteract:()=>true,sound:noop,fieldChestsEnabled:false,
  props:{stats:{modelFailures:0},release:noop,dispose:noop},makeDrops:()=>({ready:()=>ready,sync:noop,clear:noop,dispose:noop})});
 ctx.after(()=>treasure.dispose());
 const rows=()=>[...root.querySelectorAll('.acquisition-row')];
 const roll=ctx.mock.method(Math,'random',()=>.99);
 assert.ok(economy.grant('potion',99995));
 treasure.tick(.3);assert.ok(world.openAuthoredChest('chest'));
 const [first,second]=economy.state.drops;
 assert.deepEqual(first.rewards,{potion:1});assert.deepEqual(second.rewards,{potion:1});
 assert.ok(Math.hypot(first.position.x-second.position.x,first.position.z-second.position.z)>.6);
 for(const d of [first,second]){
  assert.equal(world.navigation.segmentClear(origin,d.position,.12),false,'the old centre-line test rejects its own chest');
  assert.ok(world.navigation.free(d.position,.18)&&world.navigation.segmentClear(pos,d.position,.12));
 }
 assert.equal(rows().length,0,'opening only scatters prizes');
 pos=economy.state.drops[0].position;treasure.tick(.3);
 assert.equal(rows().length,0,'still in flight');
 ready=true;write=false;treasure.tick(.3);
 assert.equal(rows().length,0,'failed write did not collect the drop');
 assert.equal(economy.state.drops.length,2);
 write=true;for(let i=0;i<8&&!rows().length;i++)treasure.tick(.3);
 assert.equal(rows().length,1);assert.equal(economy.state.bag.potion,99999);
 assert.equal(economy.state.drops.length,0,'the second vial, within reach of the same step, comes along (PICKUP_RADIUS)');
 assert.equal(rows()[0].querySelector('strong').textContent,itemName('potion'),'only one of two fit');
 assert.equal(world.openAuthoredChest('chest'),false);
 world.mapId='great-plains';world.navigation=new VillageNavigation([]);treasure.tick(.3);assert.equal(rows().length,0);
 roll.mock.mockImplementation(()=>0);
 assert.ok(treasure.defeat({kind:'goblin-warrior',position:origin}));
 assert.equal(rows().length,0,'defeat alone does not grant inventory');
 assert.deepEqual(economy.state.drops.map(d=>d.rewards),[{'iron-scrap':1},{'raider-dagger':1}]);
 // Where the two fall is drawn by lot: when the second lies out of reach of the first she walks on to it.
 for(let i=0;i<8&&rows().length<2;i++){pos=economy.state.drops[0]?.position??pos;treasure.tick(.3);}
 assert.deepEqual(rows().map(row=>row.querySelector('[data-item-icon]').dataset.itemIcon).sort(),['iron-scrap','raider-dagger']);
 const restored=createTownEconomy(new GoldLoot({storage}));
 assert.equal(restored.state.bag['iron-scrap'],1);assert.equal(restored.state.bag['raider-dagger'],1);assert.equal(restored.state.drops.length,0);
 assert.equal(restored.state.bag.potion,99999);
 world.v03.playing=false;treasure.tick(.3);treasure.collectGold(10);assert.equal(rows().length,0);
 world.v03.playing=true;treasure.tick(.3);
 wallet.creditCumulative('quest',Number.MAX_SAFE_INTEGER-5);wallet.reload();
 assert.equal(rows().length,0,'restoring a balance or crediting quest gold is not a ground pickup');
 wallet.drop('goblin',origin);wallet.drop('bear',origin);
 wallet.update(.3,origin);assert.equal(rows().length,0,'coins are still flying');
 wallet.update(.3,origin);wallet.update(1,origin);
 assert.equal(wallet.balance,Number.MAX_SAFE_INTEGER);assert.equal(rows().length,1);
 assert.ok(rows()[0].querySelector('.acquisition-gold'));assert.equal(rows()[0].querySelector('strong').textContent,t('reward.gold',{n:5}));
 treasure.clear();assert.equal(rows().length,0);
});

test('the M08 ending keeps saved drops off the altar until control returns',ctx=>{
 const {document}=parseHTML('<main></main>'),values=new Map(),noop=()=>{};
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const economy=createTownEconomy(new GoldLoot({storage})),point={x:2,y:0,z:0};
 const drop={id:'foe:witch:0',mapId:'witch-cave',origin:point,position:point,model:'clue-satchel',rewards:{'iron-scrap':1},effectEnabled:false};
 assert.ok(economy.scatter([drop],null,20));
 const story={endingActive:false},world={mapId:drop.mapId,v03:{playing:true,story}};
 let player={x:5,z:0};const visible=[];
 const treasure=createTownTreasure({root:document.querySelector('main'),world,economy,player:()=>player,canInteract:()=>true,sound:noop,fieldChestsEnabled:false,
  props:{stats:{modelFailures:0},release:noop,dispose:noop},makeDrops:()=>({ready:()=>true,sync:rows=>visible.push(rows.map(row=>row.id)),clear:noop,dispose:noop})});
 ctx.after(()=>treasure.dispose());
 treasure.tick(.3);assert.deepEqual(visible.at(-1),[drop.id]);
 story.endingActive=true;player=point;treasure.tick(.3);treasure.tick(.3);
 assert.deepEqual(visible.at(-1),[]);assert.equal(economy.state.drops.length,1);
 story.endingActive=false;player={x:5,z:0};treasure.tick(.01);assert.deepEqual(visible.at(-1),[drop.id]);
 player=point;treasure.tick(.3);assert.equal(economy.state.drops.length,0);assert.equal(economy.state.bag['iron-scrap'],1);
});
