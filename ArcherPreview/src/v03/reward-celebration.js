import {createLevelUpFx} from './levelup-fx.js';
import {createRewardHud} from './reward-hud.js';
import {reducedMotion} from './accessibility.js';

// Level-up and quest-reward moments (2026-11-27, user: "레벨업시 텍스트만 있음").
// - Several levels at once, or more levels while a banner is still young, are one
//   banner with the final level and the summed skill points.
// - Nothing starts during a dialogue, a cutscene, loading or an open dialog: the moment
//   waits and plays when the screen is free (allowed() is asked only while one waits).
// - One world effect, one banner, one reward strip: a new moment replaces or merges, never stacks.
// The page's frame loop drives it (update); no timer, no frame callback of its own.
// Lifetime: page; the world effect is rebuilt for a new scene and holds only the player root.
export const LEVEL_SECONDS=2.8, REWARD_SECONDS=2.6, MERGE_SECONDS=.9;
// The boss-clear banner (2026-12-02, user): the middle of the screen, the boss's name, and under it what
// the clear gave, as cells. Its quest reward (reward() with summary.boss) starts it; the loot of her last
// fall (bossLoot(), from town-treasure.js: straight into the bag) rides with it. Loot without a reward
// (a clear already settled) shows alone after BOSS_LOOT_WAIT free seconds. A level-up waits for it.
export const BOSS_SECONDS=5.6, BOSS_LOOT_WAIT=3;
export const SPECIAL_ACCEPT_SECONDS=3.8, SPECIAL_DONE_SECONDS=4.8;
// The next chapter opened (0.4, user 2026-12-22): after the boss-clear banner, a breath later. Long enough to read twice.
export const UNLOCK_SECONDS=7, UNLOCK_BREATH=.7;

const merge=(into,event)=>{
 into.level=Math.max(into.level,event.level);into.points+=event.points??0;
 into.ratio=event.ratio??into.ratio;into.cap=event.cap??into.cap;into.hp=(into.hp??0)+(event.hp??0);into.attack=(into.attack??0)+(event.attack??0);return into;
};
const copy=event=>({level:event.level,points:event.points??0,cap:event.cap??20,ratio:event.ratio??0,fromRatio:event.fromRatio??0,hp:event.hp??0,attack:event.attack??0});
const addReward=(into,r)=>{
 into.gold+=r.gold??0;into.xp+=r.xp??0;into.potions+=r.potions??0;into.armor=r.armor??into.armor;
 if(r.items){into.items??={};for(const id in r.items)if(r.items[id]>0)into.items[id]=(into.items[id]??0)+r.items[id];}
 return into;
};

export function createRewardCelebration({doc,mount,reduced=reducedMotion,playCue=()=>false,createFx=createLevelUpFx,createHud=createRewardHud}){
 const hud=createHud({doc,mount});
 let fx=null,fxScene=null,disposed=false,mapId=null;
 let pending=null,current=null,age=0;
 let pendingReward=null,rewardAge=-1;
 let pendingBoss=null,bossLoot=null,bossAge=-1,lootWait=0;
 let pendingSpecial=null,specialAge=-1,specialDuration=SPECIAL_ACCEPT_SECONDS;
 let pendingUnlock=null,shownUnlock=null,unlockAge=-1,unlockWait=UNLOCK_BREATH;
 function bindScene(scene,player){
  if(scene!==fxScene||fx&&scene?.isDisposed){
   fx?.dispose();fx=null;fxScene=scene??null;
   if(scene&&!scene.isDisposed&&scene.getEngine)try{fx=createFx({scene});}catch(error){console.warn('[MoonForest 0.4] level-up light unavailable',error);}
  }
  if(fx&&(player!==fx.root||(player&&fx.needsRebind?.(player))))fx.bind(player);
 }
 function endLevel(){current=null;hud.hideLevel();fx?.stop();}
 function startLevel(){
  current=pending;pending=null;age=0;
  const less=reduced();
  hud.showLevel(current);
  fx?.play({reduced:less});
  playCue('levelup');
 }
 function endReward(){rewardAge=-1;hud.hideReward();}
 function endBoss(){bossAge=-1;hud.hideBoss();}
 function endSpecial(){specialAge=-1;hud.hideBoss();}
 function startBoss(){
  const summary=pendingBoss;summary.items=bossLoot;pendingBoss=null;bossLoot=null;lootWait=0;
  if(hud.showBoss(summary)){bossAge=0;playCue('boss:clear');}
 }
 function startSpecial(){
  const summary=pendingSpecial;pendingSpecial=null;
  if(hud.showSpecial?.(summary)){
   specialDuration=summary.kind==='done'?SPECIAL_DONE_SECONDS:SPECIAL_ACCEPT_SECONDS;
   specialAge=0;
   if(summary.kind==='done')playCue('boss:clear');
  }
 }
 // Cut short (a dialogue, a dialog, another map) before it could be read: it comes back once the screen is free.
 function endUnlock(){const cut=unlockAge<UNLOCK_SECONDS*.45;unlockAge=-1;hud.hideBoss();if(cut)pendingUnlock??=shownUnlock;else shownUnlock?.onRead?.();shownUnlock=null;unlockWait=UNLOCK_BREATH;}
 function startUnlock(){
  shownUnlock=pendingUnlock;pendingUnlock=null;
  if(hud.showUnlock?.({...shownUnlock,seconds:UNLOCK_SECONDS})){unlockAge=0;playCue('chapter:open');}else shownUnlock=null;
 }
 function startReward(){
  const summary=pendingReward;pendingReward=null;
  if(hud.showReward(summary)){rewardAge=0;playCue('quest:complete');}
 }
 return {hud,
  get fx(){return fx;},
  // event: {level, points, cap, ratio (0..1 into the next level), fromRatio (before the gain), hp, attack (what the levels added)}
  levelUp(event){
   if(disposed||!Number.isSafeInteger(event?.level))return false;
   if(current&&age<MERGE_SECONDS){merge(current,event);hud.updateLevel(current);return true;}
   pending=pending?merge(pending,event):copy(event);
   return true;
  },
  // summary: {gold, xp, potions, armor}; shown under the reward message.
  reward(summary){
   if(disposed||!summary)return false;
   if(summary.boss){pendingBoss=addReward(pendingBoss??{gold:0,xp:0,potions:0,armor:null,boss:summary.boss,items:null},summary);return true;}
   if(summary.special){
    const spec=summary.special;
    pendingSpecial=addReward({gold:0,xp:0,potions:0,armor:null,items:null,kind:spec.kind==='done'?'done':'accept',title:spec.title??'',subtitle:spec.subtitle??''},summary);
    return true;
   }
   pendingReward=addReward(pendingReward??{gold:0,xp:0,potions:0,armor:null},summary);
   return true;
  },
  // summary: {kicker, title, name, hint, onRead}; shown after the boss-clear and special banners.
  unlock(summary){if(disposed||!summary?.title)return false;pendingUnlock=summary;unlockWait=UNLOCK_BREATH;return true;},
  // gains: {itemId: count} the boss's last fall put in the bag. true: the banner will show them (the
  // caller then shows no pickup row).
  bossLoot(gains){
   if(disposed||!gains)return false;
   let any=false;
   for(const id in gains)if(gains[id]>0){bossLoot??={};bossLoot[id]=(bossLoot[id]??0)+gains[id];any=true;}
   return any;
  },
  // state: {scene, player, mapId, allowed()}: allowed is read only while something waits or plays.
  update(dt,state){
   if(disposed)return;
   bindScene(state.scene,state.player);
   if(state.mapId!==mapId){mapId=state.mapId;if(current)endLevel();if(rewardAge>=0)endReward();if(bossAge>=0)endBoss();if(specialAge>=0)endSpecial();if(unlockAge>=0)endUnlock();}
   if(!current&&!pending&&rewardAge<0&&!pendingReward&&bossAge<0&&!pendingBoss&&!bossLoot&&specialAge<0&&!pendingSpecial&&unlockAge<0&&!pendingUnlock)return;
   const free=state.allowed();
   if(bossAge>=0){
    bossAge+=dt;hud.tick(dt);
    if(!free||bossAge>=BOSS_SECONDS)endBoss();
   }else if(specialAge>=0){
    specialAge+=dt;hud.tick(dt);
    if(!free||specialAge>=specialDuration)endSpecial();
   }else if(unlockAge>=0){
    unlockAge+=dt;if(!free||unlockAge>=UNLOCK_SECONDS)endUnlock();
   }else if(pendingBoss){if(free)startBoss();}
   else if(pendingSpecial){if(free)startSpecial();}
   else if(pendingUnlock&&!bossLoot){if(!free)unlockWait=UNLOCK_BREATH;else if((unlockWait-=dt)<=0)startUnlock();}
   else if(bossLoot&&free&&(lootWait+=dt)>=BOSS_LOOT_WAIT)pendingBoss={gold:0,xp:0,potions:0,armor:null,boss:'elena',items:null};
   const bossTurn=bossAge>=0||specialAge>=0||unlockAge>=0||!!pendingBoss||!!pendingSpecial||!!bossLoot;
   if(current){
    age+=dt;fx?.tick();
    if(!free||age>=LEVEL_SECONDS)endLevel();
   // The top-centre lane (play-hud.js): a banner already up keeps its place; the level-up
   // banner takes the lane for its seconds once it starts (2026-11-29, U13).
   }else if(pending&&free&&!bossTurn&&state.bannerFree?.()!==false){startLevel();state.onLevelBanner?.(LEVEL_SECONDS);}
   if(rewardAge>=0){
    rewardAge+=dt;if(bossAge<0&&specialAge<0)hud.tick(dt);
    if(!free||rewardAge>=REWARD_SECONDS)endReward();
   }else if(pendingReward&&free&&!bossTurn)startReward();
  },
  get active(){return !!current||rewardAge>=0||bossAge>=0||specialAge>=0||unlockAge>=0;},
  get waiting(){return !!pending||!!pendingReward||!!pendingBoss||!!pendingSpecial||!!pendingUnlock||!!bossLoot;},
  inspect(){return {level:current?{...current,age}:null,pending:pending?{...pending}:null,reward:rewardAge>=0,pendingReward:!!pendingReward,boss:bossAge>=0?+bossAge.toFixed(2):null,pendingBoss:!!pendingBoss,special:specialAge>=0?+specialAge.toFixed(2):null,pendingSpecial:!!pendingSpecial,bossLoot:bossLoot?{...bossLoot}:null,fx:fx?.inspect()??null};},
  clear(){pendingUnlock=null;if(unlockAge>=0){unlockAge=-1;shownUnlock=null;hud.hideBoss();}pending=null;pendingReward=null;pendingBoss=null;pendingSpecial=null;bossLoot=null;lootWait=0;if(current)endLevel();if(rewardAge>=0)endReward();if(bossAge>=0)endBoss();if(specialAge>=0)endSpecial();},
  dispose(){if(disposed)return;disposed=true;pending=null;pendingReward=null;pendingBoss=null;pendingSpecial=null;bossLoot=null;fx?.dispose();fx=null;fxScene=null;hud.dispose();},
 };
}
