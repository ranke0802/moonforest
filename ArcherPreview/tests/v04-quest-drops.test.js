// The finds of the story lie a few steps away until the player walks up to them (user 2026-12-29: "플레이어랑 좀 떨어진 곳으로 퀘스트 아이템이 떨어지고 플레이어가 그거 먹으면 컷씬으로
// 진행되게 해줘"), and a chest is opened from the saddle ("아이템 상자 여는거나 … 말 탄 상태에서도 진행 가능하게 해줘").
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createTownEconomy} from '../src/v03/town-economy.js';
import {GoldLoot} from '../src/gold-loot.js';
import {createTownTreasure,PICKUP_RADIUS,QUEST_DROP} from '../src/v03/town-treasure.js';

const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),noop=()=>{};
function visit({walls=[],mapId='monster-forest',finds={'goblin-poison':1}}={}){
 const {document}=parseHTML('<html lang="ko"><main></main></html>'),store=new Map(),me={x:0,y:0,z:0},inside=(p,room)=>walls.some(w=>Math.hypot(p.x-w.x,p.z-w.z)<w.r+room);
 const navigation={free:(p,room=0)=>!inside(p,room),segmentClear:(a,b,room=0)=>{for(let k=0;k<=1;k+=.05)if(inside({x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k},room))return false;return true;}};
 const world={v03:{playing:true,questDrops:()=>finds},mapId,navigation,terrain:{heightAt:()=>0}},economy=createTownEconomy(new GoldLoot({storage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}}));
 const treasure=createTownTreasure({world,root:document.querySelector('main'),economy,player:()=>me,canInteract:()=>true,sound:noop,fieldChestsEnabled:false,props:{stats:{modelFailures:0},release:noop,dispose:noop,animate:noop,load:async()=>false},
  makeDrops:()=>({openChest:noop,clear:noop,dispose:noop,ready:()=>true,sync:noop})});
 return {world,economy,treasure,me,document,has:id=>economy.state.bag[id]??0,lies:()=>economy.state.drops.find(drop=>drop.rewards['goblin-poison']||drop.rewards['halian-sword']),run(seconds){for(let t=0;t<seconds;t+=1/30)treasure.tick(1/30);}};
}
test('it comes down out of reach, wherever the foe fell, and does not come by itself',()=>{
 for(const at of [{x:.8,z:.4},{x:0,z:-1.5},{x:2.6,z:2.2},{x:-5,z:6}]){
  const v=visit();v.treasure.tick(.1);assert.ok(v.treasure.defeat({kind:'goblin-warrior',position:{...at,y:0}}));const find=v.lies(),far=flat(find.position,v.me);
  assert.ok(far>=QUEST_DROP.near-.01&&far<=QUEST_DROP.far+.01,`${at.x},${at.z}: ${far}`);v.run(6);assert.equal(v.has('goblin-poison'),0,'nothing draws it to the player');
  // A step beside it is enough.
  v.me.x=find.position.x+PICKUP_RADIUS*.8;v.me.z=find.position.z;v.run(1);assert.equal(v.has('goblin-poison'),1);assert.match(v.document.querySelector('.mf-pickup-notice').textContent,/독|병/,'and its name stands there');v.treasure.dispose();
 }
});
test('never behind a wall or in one; where there is no room at all it lies where other loot lies',()=>{
 const v=visit({walls:[{x:0,z:4.4,r:1.6}]});v.treasure.tick(.1);v.treasure.defeat({kind:'goblin-warrior',position:{x:0,y:0,z:1.6}});const p=v.lies().position;assert.ok(v.world.navigation.free(p,.3)&&v.world.navigation.segmentClear(v.me,p,.3));v.treasure.dispose();
 const ring=Array.from({length:24},(_,i)=>({x:Math.sin(i*Math.PI/12)*3,z:Math.cos(i*Math.PI/12)*3,r:.5})),shut=visit({walls:ring});shut.treasure.tick(.1);shut.treasure.defeat({kind:'goblin-warrior',position:{x:.6,y:0,z:.4}});
 assert.ok(shut.lies()||shut.has('goblin-poison'),'it is never lost');shut.treasure.dispose();
});
test('ordinary loot still comes to them',()=>{
 const v=visit({finds:null});v.treasure.tick(.1);let n=0;while(!v.economy.state.drops.length&&n++<60)v.treasure.defeat({kind:'goblin-warrior',position:{x:1.5,y:0,z:1.5}});assert.ok(v.economy.state.drops.length);v.run(4);assert.equal(v.economy.state.drops.filter(drop=>flat(drop.position,v.me)<3).length,0);v.treasure.dispose();
});
test('from the saddle a chest opens at once: nobody is sent down first',()=>{
 const v=visit({mapId:'village'}),id='chest-1';let opened=0;v.world.riding={active:true,getDown:()=>assert.fail('they stay in the saddle')};v.world.v03.story={afoot:()=>assert.fail('they stay in the saddle')};
 v.world.authoredPlacements={records:new Map([[id,{instance:{assetId:'chest-common',chest:{tier:1}},chestOpening:{setCoverage:noop},root:{isEnabled:()=>true,getAbsolutePosition:()=>({x:1,y:0,z:1})}}]]),setLootedChests:noop,openChest(){opened++;}};
 v.treasure.tick(.1);assert.ok(v.world.openAuthoredChest(id));assert.equal(opened,1);v.treasure.dispose();
});
