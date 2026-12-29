import {setHidden} from '../dom-write.js';
import {CHAPTER_POINTS} from '../chapter-quest-points.js';
import {createQuestProps} from '../chapter-quest-props.js';
import {chestVanishCoverage} from '../chest-opening.js';
import {createItemDropView} from '../item-drop-view.js';
import {scatterChestLoot,lootSeed} from '../chest-loot-motion.js';
import {TOWN_ITEMS,monsterRewards,treasureRewards} from './town-items.js';
import {MAX_GROUND_DROPS} from './town-economy.js';
import {language,t} from './i18n.js';
import {createPickupNotice} from './pickup-notice.js';
import {createDropLooks} from './drop-looks.js';

const modelFor=id=>TOWN_ITEMS[id].quick?'contaminated-vial':id==='moon-herb'?'moon-dew-herb':TOWN_ITEMS[id].slot==='sword'?'goblin-club':'clue-satchel';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const anyWithin=(list,at,range)=>{for(let i=0;i<list.length;i++)if(dist(at,list[i])<range)return true;return false;};
const EVERY_POINT=()=>true;
const spawnId=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2);
// An opened chest disappears after this many seconds; a looted one never comes back
// (user, 2026-11-24). The record is economy.state.opened, saved per slot.
export const CHEST_VANISH_SECONDS=5;
export const PICKUP_RADIUS=1.3;
export const MAGNET_RADIUS=3.8;
// What the story looks for (story.js questDrops) is seen before it is had (user 2026-12-29: "플레이어랑 좀 떨어진 곳으로 퀘스트 아이템이 떨어지고 플레이어가 그거 먹으면 컷씬으로 진행되게
// 해줘"): it comes down so far from the player, metres, and is not drawn to him. He walks up to it.
export const QUEST_DROP=Object.freeze({near:3.6,far:5.6});
const QUEST_PREFIX='quest:';
const MAGNET_COLLECT_RADIUS=.72,MAGNET_RELEASE_RADIUS=6.5,MAGNET_START_SPEED=4.2,MAGNET_ACCEL=26,MAGNET_MAX_SPEED=16,MAGNET_LIFT=.65,MAGNET_TIMEOUT=1.8;
export function createTownTreasure({root,world,economy,canInteract,player,sound,equip=null,wearer=null,props=createQuestProps(world,{vanishOpenedAfter:CHEST_VANISH_SECONDS}),makeDrops=createItemDropView,gear=null,fieldChestsEnabled=new URLSearchParams(globalThis.location?.search).get('fieldChests')!=='0'}){
 let drops=null,map=null,points=[],nearest=null,nearDrops=[],stamp=-1,clock=0,nextScan=0,loaded=false,hadVisibleDrops=false,domainSuppressed=false;
 // The scan (every .22 s) refills these two lists in place: written by index, then cut to length,
 // so a steady count keeps its storage. nearList holds save rows (plain data, emptied by clear());
 // take holds drop ids. vanishStep is the per-frame chest fade, made once.
 const nearList=[],take=[],magnets=new Map();
 let vanishExpired=false;
 const vanishStep=(at,id)=>{
  const remaining=at-clock;
  world.authoredPlacements?.records?.get(id)?.chestOpening?.setCoverage?.(chestVanishCoverage(remaining));
  if(remaining<=0){vanishingAuthored.delete(id);vanishExpired=true;}
 };
 let loading=false,retryAt=0,seenFailures=props.stats.modelFailures,savedDropsReady=false;
 let labelTier=0,labelLang='',pendingChest=null;
 const vanishingAuthored=new Map();
 let lastAuthoredRuntime=null;
 const doc=root.ownerDocument,button=doc.createElement('button'),pickup=createPickupNotice(root,{equip,wearer,compare:id=>{
  if(wearer?.()===false)return null;
  // A picked-up piece of gear better than the one worn in its slot: by how much (attack or defence).
  const item=TOWN_ITEMS[id];if(!item?.slot||item.chain)return null;
  const worn=economy.state.equipped[item.slot];if(worn===id)return null;
  const stat=item.slot==='sword'?'attack':'defense',mine=economy.gear(id)?.[stat]??0,now=worn?economy.gear(worn)?.[stat]??0:0;
  return mine>now?mine-now:null;
 }});
 button.type='button';button.className='v03-prompt mf-treasure-prompt';button.hidden=true;
 const promptKey=doc.createElement('span');promptKey.className='v03-prompt-key';promptKey.textContent='E';
 const promptText=doc.createElement('span');promptText.className='v03-prompt-text';
 const promptName=doc.createElement('strong');promptName.className='v03-prompt-name';
 const promptAction=doc.createElement('span');promptAction.className='v03-prompt-action';
 const promptMark=doc.createElement('span');promptMark.className='v03-prompt-mark';promptMark.setAttribute('aria-hidden','true');promptMark.textContent='◆';
 promptText.append(promptName,promptAction);button.append(promptKey,promptText,promptMark);
 root.append(button);
 const hidePrompt=()=>{if(!button.hidden){button.hidden=true;button.classList.remove('is-in');}if(world.treasureInteract)world.treasureInteract=null;};
 // A drop shows its item (drop-looks.js): a real sword or shield, or the item's picture; modelFor stays
 // the saved prop model (older readers and the herb).
 const visual=()=>drops??=makeDrops(world,{onError:e=>console.warn('[Town items]',e),looks:world.scene?createDropLooks(world.scene,{gear}):null});
 const clear=()=>{pickup.clear();props.release();drops?.clear();magnets.clear();map=null;points=[];nearest=null;nearList.length=0;nearDrops=nearList;clock=0;nextScan=0;stamp=-1;loaded=false;loading=false;retryAt=0;seenFailures=props.stats.modelFailures;hadVisibleDrops=false;hidePrompt();vanishingAuthored.clear();lastAuthoredRuntime=null;};
 const ground=(point)=>world.terrain?.heightAt?.(point.x,point.z)??0;
 const reach=(from,to)=>!world.navigation||world.navigation.segmentClear(from,to,.06,true);
 function scatterAnchor(origin,near){
  const nav=world.navigation;
  if(!nav?.free||nav.free(origin,.18))return origin;
  // The launch stays inside a solid chest. Check the landing from the free side
  // where it was opened, so its own collider cannot reject every direction.
  if(near&&dist(near,origin)<=3&&nav.free(near,.18))return near;
  // An old save may contain only the inaccessible centre. Probe locally,
  // including cave clearance, without starting a map-wide path search.
  for(const r of [.5,1,1.5,2,2.5,3])for(let i=0;i<12;i++){
   const a=i*Math.PI/6,p={x:origin.x+r*Math.cos(a),z:origin.z+r*Math.sin(a)};
   if(nav.free(p,.18))return p;
  }
  return null;
 }
 function appendDrops(batch,capacity,prefix,position,rewards,tier,effectEnabled,near){
  const anchor=capacity>0?scatterAnchor(position,near):null;
  if(!anchor)capacity=0;
  const items=[];
  for(const [id,n] of Object.entries(rewards)){
   const physical=Math.min(n,capacity-items.length);
   for(let i=0;i<physical;i++)items.push(id);
   if(n>physical)batch.intoBag[id]=(batch.intoBag[id]??0)+n-physical;
  }
  if(!items.length)return;
  const poses=scatterChestLoot(world,position,items.length,lootSeed(prefix),anchor);
  items.forEach((item,i)=>batch.rows.push({id:prefix+':'+i,mapId:world.mapId,model:modelFor(item),...poses[i],
   rewards:{[item]:1},tier:tier||1,effectEnabled}));
 }
 // A place for a find: open ground he can walk to in a straight line, as near as may be to where the foe fell. Null: nowhere (it lies where other loot does).
 function questSpot(from,me,seed){
  const nav=world.navigation,base=Math.atan2(from.x-me.x,from.z-me.z);let best=null,least=Infinity;
  for(let far=QUEST_DROP.near;far<=QUEST_DROP.far;far+=.5)for(let i=0;i<16;i++){
   const turn=(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8+(seed%7-3)*.02,x=me.x+Math.sin(base+turn)*far,z=me.z+Math.cos(base+turn)*far,p={x,z};
   if(nav?.free&&!nav.free(p,.45)||!reach(me,p)||nav?.segmentClear&&!nav.segmentClear(me,p,.35,true))continue;
   const score=Math.hypot(x-from.x,z-from.z)+Math.abs(turn)*.4;if(score<least){least=score;best=p;}
  }
  return best;
 }
 function appendQuest(batch,capacity,from,finds){
  const me=player(),left={};let n=0;
  for(const [id,count] of Object.entries(finds)){
   const spot=me&&n<capacity?questSpot(from,me,n*3+id.length):null;if(!spot){left[id]=count;continue;}n++;
   const y=from.y??ground(from);batch.rows.push({id:QUEST_PREFIX+spawnId()+':0',mapId:world.mapId,model:modelFor(id),origin:{x:from.x,y:y+.55,z:from.z},position:{x:spot.x,y:ground(spot),z:spot.z},rewards:{[id]:1},tier:3,effectEnabled:true});
  }
  return left;
 }
 function saveDrops(batch,chestId,experience,replace,boss=false){
  const before=economy.state.bag;
  if(!economy.scatter(batch.rows,chestId,experience,{intoBag:batch.intoBag,replace}))return false;
  const carried=Object.keys(batch.intoBag);
  if(carried.length){
   for(const id of carried)batch.intoBag[id]=(economy.state.bag[id]??0)-(before[id]??0);
   if(!(boss&&world.v03?.bossLoot?.(batch.intoBag)===true))pickup.show(batch.intoBag);
  }
  nextScan=0;return true;
 }
 function redistributeSavedDrops(){
  const groups=new Map();
  for(const drop of economy.state.drops){
   if(drop.mapId!==map)continue;
   const counts=Object.values(drop.rewards),chest=drop.id.startsWith('chest:');
   const stackedAtChest=chest&&!drop.id.startsWith('chest:split:')&&drop.position.x===drop.origin.x&&drop.position.z===drop.origin.z;
   if(!stackedAtChest&&counts.length===1&&counts[0]===1)continue;
   // Older chests saved one row per item kind. Siblings stuck at the
   // same centre need the angular separation of a single scatter event.
   const key=stackedAtChest?drop.id.replace(/:\d+$/,''):drop.id;
   let group=groups.get(key);
   if(!group){group={drop,ids:[],rewards:{}};groups.set(key,group);}
   group.ids.push(drop.id);
   for(const [id,n] of Object.entries(drop.rewards))group.rewards[id]=(group.rewards[id]??0)+n;
  }
  if(!groups.size)return true;
  const batch={rows:[],intoBag:{}},replace=[];
  const usedPrefixes=new Set(economy.state.drops.map(d=>d.id.slice(0,d.id.lastIndexOf(':'))));
  let free=MAX_GROUND_DROPS-economy.state.drops.length,serial=0;
  for(const {drop,ids,rewards} of groups.values()){
   const origin={...drop.origin,y:drop.origin.y-.55},start=batch.rows.length;
   let prefix;
   do{prefix=(drop.id.startsWith('chest:')?'chest:':'foe:')+'split:'+serial++;}while(usedPrefixes.has(prefix));
   appendDrops(batch,free+ids.length,prefix,origin,rewards,drop.tier,drop.effectEnabled,drop.position);
   free+=ids.length-(batch.rows.length-start);
   replace.push(...ids);
  }
  return saveDrops(batch,null,0,replace);
 }
 function open(point){
  const pos=player();if(!point||!pos||!canInteract()||dist(pos,point)>3||economy.state.opened.includes(point.id))return false;
  const contact=point.authored?world.authoredPlacements?.chestInteractionPoint?.(point.authored,pos)??point:point;
  if(!reach(pos,contact))return false;
  if(pendingChest?.id!==point.id){
   pendingChest={id:point.id,rewards:treasureRewards(point.tier),capacity:-1};
  }
  const capacity=MAX_GROUND_DROPS-economy.state.drops.length;
  if(pendingChest.capacity!==capacity){
   const batch={rows:[],intoBag:{}};
   appendDrops(batch,capacity,'chest:'+point.id,{x:point.x,z:point.z,y:ground(point)},pendingChest.rewards,point.tier,true,pos);
   pendingChest.batch=batch;pendingChest.capacity=capacity;
  }
  if(!saveDrops(pendingChest.batch,point.id,0))return false;
  pendingChest=null;
  if(point.authored){
   world.authoredPlacements?.openChest(point.authored);
   vanishingAuthored.set(point.authored,clock+CHEST_VANISH_SECONDS);
  }else props.openChest(point,{time:clock});
  visual().openChest?.({x:point.x,z:point.z,y:ground(point)},point.tier);
  const tier=point.tier||1;
  sound(tier>=3?'victory':'gold_pickup',tier===2?{rate:1.15}:undefined);nearest=null;hidePrompt();return true;
 }
 const openAuthored=id=>{
  if(map!==world.mapId)enter();
  if(world.authoredPlacements!==lastAuthoredRuntime)syncAuthored();
  const record=world.authoredPlacements?.records?.get(id);
  if(record?.instance?.assetId!=='chest-common'||!record.chestOpening||!record.destructionHidden&&record.root?.isEnabled()===false)return false;
  const p=record.root.getAbsolutePosition();
  return open({id:'placed:'+world.mapId+':'+id,authored:id,x:p.x,z:p.z,tier:record.instance.chest?.tier??1});
 };
 const authoredOpened=id=>economy.state.opened.includes('placed:'+world.mapId+':'+id);
 function syncAuthored(){
  const runtime=world.authoredPlacements;
  if(!runtime?.setLootedChests)return;
  const prefix='placed:'+world.mapId+':',hidden=[];
  for(const key of economy.state.opened){
   if(!key.startsWith(prefix))continue;
   const id=key.slice(prefix.length);
   if(!vanishingAuthored.has(id))hidden.push(id);
  }
  runtime.setLootedChests(hidden,{resetOpenState:lastAuthoredRuntime!==runtime});
  lastAuthoredRuntime=runtime;stamp=world.placementRevision??0;
 }
 world.openAuthoredChest=openAuthored;world.isAuthoredChestOpened=authoredOpened;
 // A chest is opened from the saddle too (user 2026-12-29; for a day they had got down for it).
 const reachFor=point=>open(point);
 button.onclick=()=>reachFor(nearest);
 function onKey(e){if(e.code==='KeyE'&&!e.repeat&&!e.defaultPrevented&&nearest&&!world.v03?.story?.near&&reachFor(nearest)){e.preventDefault();e.stopImmediatePropagation();}}
 doc.defaultView.addEventListener('keydown',onKey,true);
 const isFieldChest=p=>p.treasure||(p.map==='great-plains'&&p.model==='chest-common'&&!p.requires);
 function enter(){
  clear();map=world.mapId;savedDropsReady=false;pendingChest=null;
  if(!fieldChestsEnabled)return;
  points=CHAPTER_POINTS.filter(p=>isFieldChest(p)&&p.map===map&&!economy.state.opened.includes(p.id)).map(p=>{
   const free=world.navigation?.findFree?.(p,.62,world.plains?105:world.cave?64:world.forest?55:48)??p;
   return {...p,x:free.x,z:free.z,opened:false,wasLooted:false};
  });
 }
 return {clear,
  collectGold(amount){if(world.v03?.playing&&amount>0)pickup.show({gold:amount});},
  // A quest or errand reward, as one row with the pickups (story.js announceReward).
  noticeReward(text){return !!world.v03?.playing&&pickup.reward(text);},
  defeat(event,experience=0){if(!world.v03?.playing||!event?.position)return false;
   // Quest finds first (story.js questDrops: only while that step is open), then the kind's own loot.
   const quest=world.v03.questDrops?.(event)??null,rewards=monsterRewards(event.kind);
   if(!quest&&!Object.keys(rewards).length)return false;
   // The witch's last fall (2026-12-02, user: the boss's rewards shown together when she is cleared): her
   // loot goes straight into the bag (as when the field is at its pickup cap) and the boss-clear banner
   // shows it, instead of lying on the altar floor under the ending.
   const boss=event.kind==='elena'&&event.phase===2;
   const batch={rows:[],intoBag:{}};let free=boss?0:MAX_GROUND_DROPS-economy.state.drops.length;
   if(quest){const left=appendQuest(batch,free,event.position,quest);free-=batch.rows.length;if(Object.keys(left).length){const at=batch.rows.length;appendDrops(batch,free,QUEST_PREFIX+spawnId(),event.position,left,1,false,player());free-=batch.rows.length-at;}}
   appendDrops(batch,free,'foe:'+spawnId(),event.position,rewards,1,false,player());
   return saveDrops(batch,null,experience,undefined,boss);
  },
  tick(dt){
   if(!world.v03?.playing){if(map)clear();return;}
   const me=player();if(!me)return;if(map!==world.mapId)enter();
   // Rewards are already in the save. Present them when the altar is playable again;
   // during Elena 2P Domain Expansion keep every field chest, marker, drop, and open prompt hidden; the same in a told
   // scene of chapter 2 (party/stage-director.js): no treasure shines behind the two of them.
   const told=world.scene?.metadata?.toldScene===true;
   if(world.v03.story?.endingActive||world.elenaDomainActive||told){
    if(hadVisibleDrops){drops?.sync([],0);hadVisibleDrops=false;}
    if((world.elenaDomainActive||told)&&loaded&&!domainSuppressed){domainSuppressed=true;props.update(points,me,EVERY_POINT);}
    nearest=null;hidePrompt();nextScan=0;return;
   }
   if(domainSuppressed){domainSuppressed=false;nextScan=0;}
   clock+=dt;
   if(vanishingAuthored.size){
    vanishExpired=false;vanishingAuthored.forEach(vanishStep);
    if(vanishExpired)syncAuthored();
   }
   if(clock>=nextScan){
    nextScan=clock+.22;
    if(!savedDropsReady)savedDropsReady=redistributeSavedDrops();
    if(world.authoredPlacements&&(world.authoredPlacements!==lastAuthoredRuntime||stamp!==(world.placementRevision??0)))syncAuthored();
    if(loaded&&props.stats.modelFailures!==seenFailures){
     seenFailures=props.stats.modelFailures;
     props.release();loaded=false;retryAt=clock+8;
    }
    if(!loaded&&!loading&&clock>=retryAt&&anyWithin(points,me,30)){
     const visit=points;
     loading=true;
     void props.load(visit).then(ready=>{
      if(visit!==points)return;
      loaded=ready;
      if(ready)nextScan=0;
     }).catch(error=>{
      if(visit===points)console.warn('[Field chests]',error);
     }).finally(()=>{
      if(visit!==points)return;
      loading=false;if(!loaded)retryAt=clock+8;
     });
    }
    if(loaded)props.update(points,me,EVERY_POINT);
    let found=null;
    if(loaded&&!world.v03?.story?.near){
     const list=points;let interactionAllowed;
     for(let i=0;i<list.length;i++){
      const p=list[i];
      if(p.opened||dist(me,p)>=2.8)continue;
      interactionAllowed??=canInteract();
      if(interactionAllowed&&props.isReady(p)&&reach(me,p)){found=p;break;}
     }
    }
    nearest=found;
    if(!nearest){hidePrompt();}else{
     if(button.hidden){button.hidden=false;button.classList.add('is-in');}const tier=String(nearest.tier||1);if(button.dataset.tier!==tier)button.dataset.tier=tier;
     setHidden(promptKey,root.dataset?.hudInput==='touch');
     if(nearest.tier!==labelTier||language()!==labelLang){
      labelTier=nearest.tier;labelLang=language();
      const parts=t('treasure.open',{tier:labelTier}).split(' · '),full=parts.join(' · ');
      promptName.textContent=parts[1]??full;promptAction.textContent=parts[1]?parts[0]:'';
      button.setAttribute('aria-label',full);
     }
     const label=button.getAttribute('aria-label')||promptName.textContent;
     const action=promptAction.textContent||label;
     if(!world.treasureInteract||world.treasureInteract.label!==label){
      world.treasureInteract={label,prompt:{act:'push',action,label,touchOnly:true},open:()=>reachFor(nearest)};
     }
    }
    const all=economy.state.drops;let n=0;
    for(let i=0;i<all.length;i++){const d=all[i];if(d.mapId===map&&dist(me,d.position)<24)nearList[n++]=d;}
    nearList.length=n;nearDrops=nearList;
   }
   if(nearDrops.length){
    const step=Math.max(0,Math.min(.1,dt||0)),meY=me.y??ground(me);
    let taking=0;
    for(let i=0;i<nearDrops.length;i++){
     const d=nearDrops[i];
     if(!drops?.ready(d.id))continue;
     let m=magnets.get(d.id);
     if(!m){
      const away=dist(me,d.position);
      if(away<=PICKUP_RADIUS&&reach(me,d.position)){take[taking++]=d.id;continue;}
      if(away<=MAGNET_RADIUS&&!d.id.startsWith(QUEST_PREFIX)&&reach(me,d.position)){
       m={x:d.position.x,y:d.position.y??ground(d.position),z:d.position.z,speed:MAGNET_START_SPEED,age:0};
       magnets.set(d.id,m);
      }else continue;
     }
     m.age+=step;m.speed=Math.min(MAGNET_MAX_SPEED,m.speed+MAGNET_ACCEL*step);
     const dx=me.x-m.x,dz=me.z-m.z,rem=Math.hypot(dx,dz);
     if(rem>MAGNET_RELEASE_RADIUS||m.age>MAGNET_TIMEOUT){magnets.delete(d.id);continue;}
     const move=m.speed*step;
     if(rem<=MAGNET_COLLECT_RADIUS||move>=rem){
      take[taking++]=d.id;
     }else{
      const inv=move/rem;m.x+=dx*inv;m.z+=dz*inv;
      const targetY=meY+MAGNET_LIFT;m.y+=(targetY-m.y)*Math.min(1,step*9);
     }
    }
    take.length=taking;
    if(take.length){
     const before=economy.state.bag,gains=economy.collect(take);
     if(gains){
      for(let i=0;i<take.length;i++)magnets.delete(take[i]);
      let kept=0;for(let i=0;i<nearList.length;i++){const d=nearList[i];if(!take.includes(d.id))nearList[kept++]=d;}nearList.length=kept;sound('gold_pickup');
      // The bag caps each item stack. Report only what actually entered it.
      for(const id of Object.keys(gains))gains[id]=(economy.state.bag[id]??0)-(before[id]??0);
      pickup.show(gains);
     }
    }
   }else if(magnets.size)magnets.clear();
   if(loaded)props.animate(clock);
   if(nearDrops.length){visual().sync(nearDrops,dt,magnets.size?magnets:null);hadVisibleDrops=true;}else if(hadVisibleDrops){drops?.sync([],dt);hadVisibleDrops=false;}
  },
  // Behind the loading picture (main.js): the chest effects and the drop picture's material.
  prepare(){return world.scene?visual().prepareEffects?.()??Promise.resolve():Promise.resolve();},
  dispose(){clear();pickup.dispose();props.dispose();drops?.dispose();button.remove();doc.defaultView.removeEventListener('keydown',onKey,true);
   if(world.treasureInteract)delete world.treasureInteract;
   if(world.openAuthoredChest===openAuthored)delete world.openAuthoredChest;if(world.isAuthoredChestOpened===authoredOpened)delete world.isAuthoredChestOpened;
  }};
}
