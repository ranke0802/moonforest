import {lootRarity,itemRarity} from './loot-rarity.js';
import {ITEM_DROP_MODELS} from './item-drop-data.js';

export const LOOT_FLIGHT_SECONDS=1.28;
export const LOOT_LANDING_SECONDS=.32;
export const chestEffectProfile=tier=>({tier:lootRarity(tier).tier,color:lootRarity(tier).color,sparks:8+lootRarity(tier).tier*4,size:.07+lootRarity(tier).tier*.012});
export function lootSeed(id){let value=2166136261;for(const c of id)value=Math.imul(value^c.charCodeAt(0),16777619);return (value>>>0)/4294967296;}
export function dropItemTier(drop){
 const items=Object.keys(drop.rewards??{}).filter(id=>id!=='gold'),matching=items.filter(id=>ITEM_DROP_MODELS[id]===drop.model);
 return matching.length?Math.max(...matching.map(id=>itemRarity(id).tier)):items.length?Math.max(...items.map(id=>itemRarity(id).tier)):drop.rewards?.gold?5:1;
}
export function scatterChestLoot(world,position,count,seed=0,reachableFrom=position){
 const ground=world.terrain?.heightAt?.(position.x,position.z)??0,origin={x:position.x,y:(Number.isFinite(position.y)?position.y:ground)+.55,z:position.z},placed=[];
 const turns=reachableFrom===position?[0,.32,-.32,.7,-.7,1.2,-1.2]:[0,.32,-.32,.7,-.7,1.2,-1.2,1.8,-1.8,2.4,-2.4,Math.PI];
 // 2026-12-08 (user: the items fell at even distances in an even ring): they are thrown roughly one way
 // (seed), each at its own turn and distance, and only a spot clear of the ones already down is taken
 // (`apart` metres). Seeded, so a reload lays them out the same. The even spiral below stays the fallback.
 let state=(Math.floor(seed*4294967296)^0x9e3779b9)>>>0;
 const random=()=>{state=(state+0x6d2b79f5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 const throwYaw=seed*Math.PI*2,fan=count<=2?1.1:count<=6?1.9:2.6,near=.75,far=1.9+.3*Math.sqrt(count),apart=count>12?.5:.62;
 const usable=(p)=>{
  if(world.navigation?.free&&!world.navigation.free(p,.18))return null;
  if(world.navigation?.segmentClear&&!world.navigation.segmentClear(reachableFrom,p,.12))return null;
  const y=world.terrain?.heightAt?.(p.x,p.z)??0;if(Math.abs(y-ground)>1.2)return null;
  return y;
 };
 for(let i=0;i<count;i++){
  let landing=null;
  for(let attempt=0;attempt<12&&!landing;attempt++){
   // Most land in the throw's fan (a triangular spread round its middle); some roll off anywhere.
   const angle=random()<.18?random()*Math.PI*2:throwYaw+(random()+random()-1)*fan,distance=near+(far-near)*Math.pow(random(),.8);
   const p={x:position.x+Math.cos(angle)*distance,z:position.z+Math.sin(angle)*distance};
   if(placed.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<apart))continue;
   const y=usable(p);if(y!==null)landing={...p,y:y+.04};
  }
  if(landing){placed.push(landing);continue;}
  const angle=seed*Math.PI*2+i*2.399963229728653,radius=count===1?1.65:1.55+Math.sqrt((i+.5)/count)*1.35;
  for(const distance of [radius,radius*.8,radius*.55,1,.6,.3,0]){
   for(const turn of turns){
    const p={x:position.x+Math.cos(angle+turn)*distance,z:position.z+Math.sin(angle+turn)*distance};
    if(world.navigation?.free&&!world.navigation.free(p,.18))continue;
    if(world.navigation?.segmentClear&&!world.navigation.segmentClear(reachableFrom,p,.12))continue;
    const y=world.terrain?.heightAt?.(p.x,p.z)??0;if(Math.abs(y-ground)>1.2)continue;
    if(distance>.3&&placed.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.36))continue;
    landing={...p,y:y+.04};break;
   }
   if(landing)break;
  }
  landing??={x:reachableFrom.x,y:(world.terrain?.heightAt?.(reachableFrom.x,reachableFrom.z)??ground)+.04,z:reachableFrom.z};placed.push(landing);
 }
 return placed.map(position=>({origin:{...origin},position}));
}

// A ballistic arc, then two diminishing ground bounces. The rest orientation
// returns to upright; no physics simulation or terrain work runs per frame.
export function sampleChestFlight(drop,age,seed=lootSeed(drop.id)){
 const duration=LOOT_FLIGHT_SECONDS+seed*.16,t=Math.min(1,age/duration),u=Math.max(0,Math.min(1,(age-duration)/LOOT_LANDING_SECONDS));
 const height=1.65+seed*.55,bounce=t<1?4*t*(1-t)*height:Math.sin(u*Math.PI*2)*Math.sin(u*Math.PI*2)*.16*(1-u);
 return {x:drop.origin.x+(drop.position.x-drop.origin.x)*t,y:drop.origin.y+(drop.position.y-drop.origin.y)*t+bounce,z:drop.origin.z+(drop.position.z-drop.origin.z)*t,tilt:t<1?Math.sin(Math.PI*t)*.65:Math.sin(Math.PI*u)*.13*(1-u),turn:(1-t)*(2.5+seed*3),settled:age>=duration+LOOT_LANDING_SECONDS};
}
