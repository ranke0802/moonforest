// 2026-12-10: Herbalist cauldron deduction recipes + circular/tap stirring mini-game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {GoldLoot} from '../src/gold-loot.js';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {createTownShop} from '../src/v03/town-shop.js';
import {TOWN_ITEMS,BOOSTS,itemNote} from '../src/v03/town-items.js';
import {
 ALCHEMY_RECIPES,
 DEFAULT_DISCOVERED_ALCHEMY,
 STIR_RULES,
 createStirState,
 dragStirAngle,
 gradeForecast,
 evaluateAlchemyMix,
 pulseStir,
 stepStir,
 stirZone,
} from '../src/v03/alchemy-brew.js';
import {setPack,t} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';

const memStore=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};

test('evaluateAlchemyMix matches starter & secret blends order-independently and gives deduction clues',()=>{
 assert.equal(evaluateAlchemyMix([]).status,'empty');
 assert.equal(evaluateAlchemyMix(['moon-herb']).status,'tooFew');
 // Exact match (order-independent) for a secret recipe
 const m1=evaluateAlchemyMix(['wolf-bone','moon-herb','bear-meat'],DEFAULT_DISCOVERED_ALCHEMY);
 assert.equal(m1.status,'match');
 assert.equal(m1.recipe.id,'bear-bile');
 assert.equal(m1.isNewDiscovery,true);
 // Already discovered recipe flags isNewDiscovery=false
 const m2=evaluateAlchemyMix(['boar-meat','moon-herb'],DEFAULT_DISCOVERED_ALCHEMY);
 assert.equal(m2.status,'match');
 assert.equal(m2.recipe.id,'stamina-tonic');
 assert.equal(m2.isNewDiscovery,false);
 // Deduction clue: 2 of 3 ingredients for moon-elixir -> needMore + arcane missing essence
 const clue=evaluateAlchemyMix(['moon-herb','boar-meat','grave-dust'],DEFAULT_DISCOVERED_ALCHEMY);
 assert.equal(clue.status,'clue');
 assert.ok(clue.matched>=2,'reports matched ingredient count');
 assert.ok(clue.missingEssence,'reports missing essence clue');
 // 2 ingredients matching partial bear-bile -> needMore
 const clue2=evaluateAlchemyMix(['bear-meat','wolf-bone'],DEFAULT_DISCOVERED_ALCHEMY);
 assert.equal(clue2.status,'clue');
 assert.equal(clue2.matched,2);
 assert.equal(clue2.countHint,'needMore');
 assert.equal(clue2.missingEssence,'herb');
});

test('stirring simulation: sweet-zone maintenance yields perfect (x2), overheat/drift yields success (x1), timeout yields failed (0)',()=>{
 // Perfect run: keep heat inside sweet band until completion
 const p=createStirState('moon-elixir');
 for(let i=0;i<120&&!p.done;i++){
  if(p.heat<0.55)pulseStir(p,0.12);
  stepStir(p,0.05);
 }
 assert.equal(p.done,true);
 assert.equal(p.grade,'perfect');
 assert.equal(p.outputCount,2);

 // Circular drag also warms and completes
 const d=createStirState('bear-bile');
 for(let i=0;i<140&&!d.done;i++){
  if(d.heat<0.55)dragStirAngle(d,0.9);
  stepStir(d,0.05);
 }
 assert.equal(d.done,true);
 assert.ok(d.outputCount>=1);

 // Overheated & sloppy run finishes with success (x1) rather than perfect
 const s=createStirState('potion');
 for(let i=0;i<25;i++){pulseStir(s,0.28);stepStir(s,0.05);} // deliberate overheat > 0.45s
 assert.equal(stirZone(s.heat),'hot');
 while(!s.done){
  if(s.heat<0.52)pulseStir(s,0.12);
  stepStir(s,0.05);
 }
 assert.equal(s.grade,'success');
 assert.equal(s.outputCount,1);

 // No stirring cools down and fails cleanly with 0 output
 const f=createStirState('crimson-tonic');
 while(!f.done)stepStir(f,0.1);
 assert.equal(f.grade,'failed');
 assert.equal(f.outputCount,0);
});

test('economy.brewAlchemy atomically commits inputs, gold, bonus output, discovery persistence, and moon-elixir drink',()=>{
 setPack('ko',ko);
 const storage=memStore(),wallet=new GoldLoot({storage});
 wallet.creditCumulative('alchemy-test',100);
 const economy=createTownEconomy(wallet);
 const events=[];
 economy.onEvent=e=>events.push(e);
 economy.grant('moon-herb',2);
 economy.grant('rune-shard',1);
 economy.grant('boar-meat',1);
 const res=economy.brewAlchemy('moon-elixir',2);
 assert.deepEqual(res,{recipeId:'moon-elixir',output:'moon-elixir',count:2,discovered:true});
 assert.equal(economy.state.bag['moon-elixir'],2);
 assert.equal(economy.state.bag['moon-herb'],1);
 assert.equal(economy.state.bag['rune-shard'],undefined);
 assert.equal(economy.gold,92);
 assert.ok(economy.state.alchemyDiscovered.includes('moon-elixir'));
 assert.deepEqual(events,[{type:'town',action:'craft',item:'moon-elixir'}]);
 // Persists across reload
 const reloaded=createTownEconomy(new GoldLoot({storage}));
 assert.ok(reloaded.state.alchemyDiscovered.includes('moon-elixir'));
 assert.equal(reloaded.state.bag['moon-elixir'],2);
 // New elixirs carry quick-slot support, notes, and drink behavior
 assert.equal(TOWN_ITEMS['moon-elixir'].quick,true);
 assert.equal(BOOSTS['moon-elixir'].heal,true);
 assert.match(itemNote('moon-elixir'),/체력/);
 assert.ok(reloaded.register('moon-elixir',0));
 assert.equal(reloaded.drink(0),true);
 assert.equal(reloaded.state.boost,45);
 assert.equal(reloaded.regen,1.5);
});

test('herbalist brew view opens cauldron UI, deduces a secret recipe, stirs to Great Success, and returns cleanly',async()=>{
 setPack('ko',ko);
 const {document,window}=parseHTML('<html lang="ko"><body><main id="app"></main></body></html>');
 let clock=1000,rafCb=null;
 Object.defineProperty(window,'performance',{value:{now:()=>clock},configurable:true});
 window.requestAnimationFrame=cb=>{rafCb=cb;return 1;};
 window.cancelAnimationFrame=()=>{rafCb=null;};
 const storage=memStore(),wallet=new GoldLoot({storage});
 wallet.creditCumulative('ui-alchemy',100);
 const economy=createTownEconomy(wallet);
 economy.grant('moon-herb',3);
 economy.grant('bear-meat',2);
 economy.grant('wolf-bone',2);
 const sounds=[];
 let changes=0;
 const shop=createTownShop({root:document.getElementById('app'),economy,onChange:()=>changes++,onPause(){},sound:c=>sounds.push(c)});
 const dialog=document.querySelector('dialog');
 dialog.showModal=()=>{dialog.open=true;};
 dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new window.Event('close'));};
 try{
  const opened=shop.show('herbalist','brew');
  const openAlchemy=dialog.querySelector('[data-alchemy-open]');
  assert.ok(openAlchemy,'cauldron entry button is shown in herbalist brew view');
  openAlchemy.click();
  assert.equal(dialog.dataset.mode,'alchemy');
  assert.equal(dialog.querySelector('header h2').textContent,t('alchemy.title'));
  // Pick wrong combination first -> testMix gives clue without consuming materials
  dialog.querySelector('[data-ingredient="bear-meat"]').click();
  dialog.querySelector('[data-ingredient="wolf-bone"]').click();
  dialog.querySelector('.mf-alchemy-test-btn').click();
  assert.match(dialog.querySelector('.mf-alchemy-clue').textContent,/맞아떨어지는 재료 2개/);
  assert.equal(economy.state.bag['bear-meat'],2,'clue tasting never consumes materials');
  // Add moon-herb -> resonates with undiscovered bear-bile recipe
  dialog.querySelector('[data-ingredient="moon-herb"]').click();
  const startBtn=dialog.querySelector('.mf-alchemy-start-btn');
  assert.ok(startBtn&&!startBtn.disabled);
  startBtn.click();
  // Stir via Space/button at a steady rhythm (every ~600ms) so heat stays inside the sweet band
  const stirBtn=dialog.querySelector('.mf-alchemy-stir-btn');
  assert.ok(stirBtn);
  for(let i=0;i<120&&rafCb;i++){
   if(i>0&&i%12===0)stirBtn.click();
   clock+=50;
   const fn=rafCb;rafCb=null;fn(clock);
  }
  const result=dialog.querySelector('.mf-alchemy-result');
  assert.ok(result,'result card rendered after stir completes');
  assert.equal(result.dataset.grade,'perfect');
  assert.equal(economy.state.bag['bear-bile'],2,'Great Success awards +1 bonus bottle');
  assert.ok(economy.state.alchemyDiscovered.includes('bear-bile'),'secret recipe permanently unlocked');
  assert.equal(changes,1);
  // Check recipe book now shows 3/5 discovered
  const tabs=[...dialog.querySelectorAll('.mf-alchemy-side-tabs button')];
  assert.match(tabs[1].textContent,new RegExp(`3/${ALCHEMY_RECIPES.length}`));
  shop.close();await opened;
 }finally{shop.dispose();}
});

// 2026-12-24 (red team): the brew says how it is going, and what a known recipe makes before it is made.
test('the forecast stays "perfect" only while a great success is still open, and a known recipe shows its bottle first',()=>{
 const state=createStirState('potion');assert.equal(gradeForecast(state),'perfect');
 state.overheatTime=.6;assert.equal(gradeForecast(state),'success','too long over the heat');
 state.overheatTime=0;state.elapsed=STIR_RULES.durationSec-1;state.progress=.2;assert.equal(gradeForecast(state),'failed','no time left for the rest');
 const done=createStirState('potion');for(let i=0;i<400&&!done.done;i++){if(done.heat<.5)pulseStir(done);stepStir(done,.05);}
 assert.equal(gradeForecast(done),done.grade,'it ends as it was told');
 setPack('ko',ko);const {document,window}=parseHTML('<html lang="ko"><body><main id="app"></main></body></html>');
 const wallet=new GoldLoot({storage:memStore()});wallet.creditCumulative('preview',3);const economy=createTownEconomy(wallet);economy.grant('moon-herb',2);economy.grant('boar-meat',1);
 const shop=createTownShop({root:document.getElementById('app'),economy,onChange(){},onPause(){}}),dialog=document.querySelector('dialog');
 dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new window.Event('close'));};
 try{
  void shop.show('herbalist','alchemy');const add=id=>dialog.querySelector('[data-ingredient="'+id+'"]').click();add('moon-herb');add('moon-herb');
  assert.match(dialog.querySelector('.mf-alchemy-preview').textContent,/회복약.*가방에/s);
  dialog.querySelector('.mf-alchemy-actions button:last-child').click();add('moon-herb');add('boar-meat');
  assert.match(dialog.querySelector('.mf-alchemy-preview').textContent,/골드 부족/,'3 G in the purse, 4 G to brew');assert.equal(dialog.querySelector('.mf-alchemy-start-btn').disabled,true);
 }finally{shop.dispose();}
});
