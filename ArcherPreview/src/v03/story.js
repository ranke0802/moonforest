// Story runtime for 0.3: places the cast for the current map, runs
// conversations, feeds quest events and coaches the first fight. It is driven
// by boot.js from the game frame; it owns no timer or frame loop.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {STRIKE_LUNGE} from './strike-approach.js';
import {WOLF_V02_SNAP} from '../wolf-v02-spec.js';
import {blockBodies,NPC_BODY_RADIUS} from './body-block.js';
import {isEnemySolid} from '../enemy-collision.js';
import {createQuestLog} from './quests.js';
import {createErrandLog} from './errands.js';
import {createWaveErrand} from './defense-waves.js';
import {itemName,STOCK,RECIPES} from './town-items.js';
import {createDialogue} from './dialogue.js';
import {createPlayHud} from './play-hud.js';
import {keepOnScreen} from './guide-on-screen.js';
import {createHudOccupancy} from './hud-occupancy.js';
import {createGuideTrack} from './guide-track.js';
import {guideRoadWeight} from './guide-roads.js';
import {PLAINS_MONSTER_GROUPS} from '../plains-monster-spawns.js';
import {portraitFor} from './portraits.js';
import {t,speaker,language} from './i18n.js';
import {SERVICE_MENUS,STORY_SERVICES,serviceMenu,smithingMenu} from './service-menu.js';
import {clearAlpha} from './title-camera.js';
import {blocksView} from '../tree-occlusion.js';
import {createAuthoredPlacementNavigation} from '../authored-placement-navigation.js';
import {createWagonHorse} from './wagon-horse.js';
import {horseRate} from './horse-gait.js';
import {createWagonRig,tipQuaternion} from './wagon-rig.js';
import {createCaveGate} from './cave-gate.js';
import {createWagonModel,WAGON_SEAT} from './wagon-model.js';
import {createSitPose} from './sit-pose.js';
import {createLiePose,createFlailPose,createRisePoses,createBodyContact,createPushPose} from './story-poses.js';
import {layOnBack} from './bone-pose.js';
import {SLOW_FX_DEFAULT} from './slow-fx.js';
import {reducedMotion} from './accessibility.js';
import {GREAT_ATTACK_SLOW,starfallGather} from './great-attack.js';
import {pinScreenArea,unpinScreenArea} from './zoom-lod-pin.js';
import {MapLoadLifetime,mapLoadAbortError} from '../map-load-lifetime.js';
import {createElenaFight,ELENA_FIGHT} from './elena-fight.js';
import {createSceneryItems} from './scenery-items.js';

const TALK_RANGE=2.7,TALK_RANGE_SQ=TALK_RANGE*TALK_RANGE;
// Per-frame helpers read these instead of building them (allocation audit 2026-12-02).
const NO_ROWS=Object.freeze([]),NO_FIELDS=Object.freeze({});
// The shops in key order (townHost): STOCK and RECIPES gain no shop at run time.
const STOCK_SHOPS=Object.freeze(Object.keys(STOCK)),RECIPE_SHOPS=Object.freeze(Object.keys(RECIPES));
// The kinds living in each plains den (spawn definition 'fox.r1' -> 'fox'; the alpha's kind is 'wolf').
const DEN_POINTS=PLAINS_MONSTER_GROUPS.map(({id,territory:{x,z}})=>({id,x,z}));
const DEN_KINDS=new Map(PLAINS_MONSTER_GROUPS.map(group=>[group.id,group.members.map(([id])=>id==='alpha-wolf.r8'?'wolf':id.split('.')[0])]));
// How far ahead the light keeps (2026-11-30, user: it hung just in front of the character instead
// of showing the way). far: the way lies ahead in the view; near: it lies to the side or behind, so the
// light stays by the player on that side. beckon: a slow swing out and back along the way. stray: the
// player this far off the route has the route rebuilt from where they stand (at most every `every` s).
export const GUIDE_LEAD=Object.freeze({far:7.2,ridingNear:6.5,near:2.6,beckon:.7,beckonRate:1.1,stray:3,every:.9});
// Walking in (2026-11-30, user: Jeffrey popped up at the cave mouth; come in on foot, the way the
// called horse does). A person (NPCS walkIn) whose step starts during the visit begins out of sight
// behind the camera and walks a clear line or a navigation path to their spot, past the player.
export const WALK_IN=Object.freeze({speed:2.8,radius:.34,body:.4,rear:[1.0,2.4,4.5],side:[2.2,-2.2,0,4.5,-4.5],near:4,far:26,searches:3,pass:.85,climb:2.5});
export function walkInRoute(world,spot,player){
 const nav=world.navigation,camera=world.camera;if(!nav?.free||!camera?.getTarget)return null;
 camera.getViewMatrix?.();
 const eye=camera.globalPosition??camera.position,target=camera.getTarget();
 let bx=eye.x-target.x,bz=eye.z-target.z;const back=Math.hypot(bx,bz);if(!(back>.02))return null;bx/=back;bz/=back;
 const floor=(x,z)=>world.terrain?.heightAt?.(x,z)??0,ground=floor(spot.x,spot.z);
 const open=p=>{try{return nav.free(p,WALK_IN.body);}catch{return false;}};
 const clear=(a,b)=>{try{return nav.segmentClear?.(a,b,WALK_IN.radius)!==false;}catch{return false;}};
 // The ground along the way: no step up a cliff or off a ledge.
 const level=points=>{
  let previous=floor(points[0].x,points[0].z);
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.55));
   for(let k=1;k<=steps;k++){const t=k/steps,y=floor(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);if(!Number.isFinite(y)||Math.abs(y-previous)>.45)return false;previous=y;}
  }
  return true;
 };
 const length=points=>{let sum=0;for(let i=1;i<points.length;i++)sum+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);return sum;};
 // A straight walk that would pass through the player steps round them.
 const around=(start)=>{
  if(!player)return [];
  const dx=spot.x-start.x,dz=spot.z-start.z,span=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((player.x-start.x)*dx+(player.z-start.z)*dz)/span));
  const cx=start.x+dx*t-player.x,cz=start.z+dz*t-player.z;if(cx*cx+cz*cz>=WALK_IN.pass*WALK_IN.pass)return [];
  const unit=Math.sqrt(span);
  for(const sign of cx*dz-cz*dx>=0?[1,-1]:[-1,1]){
   const corner={x:player.x+dz/unit*sign*(WALK_IN.pass+.25),z:player.z-dx/unit*sign*(WALK_IN.pass+.25)};
   if(open(corner)&&clear(start,corner)&&clear(corner,spot))return [corner];
  }
  return null;
 };
 const starts=[];
 for(const rear of WALK_IN.rear)for(const side of WALK_IN.side){
  const start={x:eye.x+bx*rear-bz*side,z:eye.z+bz*rear+bx*side},gap=Math.hypot(start.x-spot.x,start.z-spot.z);
  if(gap<WALK_IN.near||gap>WALK_IN.far||!open(start)||Math.abs(floor(start.x,start.z)-ground)>WALK_IN.climb)continue;
  starts.push(start);
  if(!clear(start,spot))continue;
  const via=around(start);
  if(via&&level([start,...via,spot]))return {start,via};
 }
 // Nothing straight: a navigation path from the nearest few starts.
 for(let i=0;i<starts.length&&i<WALK_IN.searches;i++){
  let path=null;try{path=nav.path?.(starts[i],spot,WALK_IN.radius);}catch{path=null;}
  if(!path?.length)continue;
  const points=[starts[i],...path.slice(0,-1),spot];
  if(length(points)<=WALK_IN.far*1.5&&level(points))return {start:starts[i],via:points.slice(1,-1)};
 }
 return null;
}
// A walkable spot at or near the authored point: the point itself, then rings.
export function findFreeSpot(navigation,point,radius=.42){
 if(!navigation?.free||navigation.free(point,radius))return {x:point.x,z:point.z};
 for(let ring=1;ring<=5;ring++)for(let i=0;i<8;i++){
  const angle=i/8*Math.PI*2,candidate={x:point.x+Math.cos(angle)*ring*.7,z:point.z+Math.sin(angle)*ring*.7};
  if(navigation.free(candidate,radius))return candidate;
 }
 return {x:point.x,z:point.z};
}
export {particle} from './korean.js';
export function createStory({api,doc,save,content,createVisual,createGuide=null,createMarkers=null,slowFx=null,combatLocksTravel=()=>api.battle.combatCount>0,stageMark=null,onScene=null,onReward=null,onJustGuard=null}){
 const view=doc.defaultView,touch=view?.matchMedia?.('(pointer: coarse)')?.matches===true;
 // Memo of stepKey() (declared first: npcHere may run while the story is set up).
 let keyQuest=null,keyStep=null,keyText='';
 let log=createQuestLog({quests:content.QUESTS,storage:save.journey}),replaying=false,onChapterEnd=null;
 // Optional errands (errands.js) and who has been greeted once (NPCS greet), per slot.
 let errands=createErrandLog({errands:content.ERRANDS??[],storage:save.journey});
 const GREET_KEY='v03-greeted-v1',greeted=new Set(),errandMarks=new Map(),quietMarks=new Map();let greetKey=GREET_KEY,errandPoll=0;// quietMarks: errandMarks without the palisade (NPCS waves:false)
 // The quest panel's page (quest-pages.js): an errand id, or null for the main quest. Saved per record.
 // A quest's reward pick (QUESTS choice, 2026-11-27): {questId: optionId}, per record.
 const PICK_KEY='v03-reward-pick-v1';let pickKey=PICK_KEY;
 const PAGE_KEY='v03-quest-page-v1';let pageKey=PAGE_KEY,questPage=null,firstErrand=null;// firstErrand: the panel's first errand page (refreshErrands)
 // M08 Elena phase 2 (Mourning Witch) persistence per record (2026-12-04): once she transforms, reload/death resumes at phase 2.
 const ELENA_PHASE_KEY='v03-elena-phase-v1';let elenaPhaseKey=ELENA_PHASE_KEY,savedElenaPhase=1;
 function loadElenaPhase(){let v=null;try{v=save.journey.getItem(elenaPhaseKey);}catch{/* phase 1 */}savedElenaPhase=v==='2'&&!log.isDone(ELENA_FIGHT.quest)?2:1;}
 function storeElenaPhase(phase){
  const next=phase===2&&!log.isDone(ELENA_FIGHT.quest)?2:1;
  if(next===savedElenaPhase&&phase!==0)return;
  savedElenaPhase=next;
  try{if(next===2)save.journey.setItem(elenaPhaseKey,'2');else save.journey.removeItem(elenaPhaseKey);}catch{/* kept in memory */}
 }
 // onLine: the entrance cut of Elena's fight takes a shot per line (elena-fight.js line).
 const dialogue=createDialogue({doc,portraitFor,onLine:(index,said)=>elenaFight?.line(index,said),onOpenMeasure:ms=>api.world?.frameDiagnostics?.set?.('dialogueOpenMs',ms)});
 // Warm the art cache through dialogue.warm() so decodedArts stays populated before the first line.
 void dialogue.warm?.([portraitFor('나'),...(content.NPCS??[]).map(npc=>portraitFor(npc.name))]);
 const hud=createPlayHud({doc,onInteract:()=>interact(),onQuestPage:id=>selectPage(id)});
 // Every prompt goes through setPrompt. The talk and wagon prompts are rebuilt only when what they show
 // changes (who, which line, the push count, the language); until then the shown one is the same text,
 // which hud.setPrompt skips anyway. Showing any other prompt forgets them (and the person).
 const bodyList=[];
 const talkPrompt={value:null,member:null,kind:'',lang:null},liftPrompt={value:null,kind:-1,count:-1,lang:null};
 function setPrompt(value){
  if(value!==talkPrompt.value){talkPrompt.value=null;talkPrompt.member=null;}
  if(value!==liftPrompt.value)liftPrompt.value=null;
  hud.setPrompt(value);
 }
 function showTalkPrompt(member,kind){
  const lang=language();
  if(talkPrompt.value!==null&&talkPrompt.member===member&&talkPrompt.kind===kind&&talkPrompt.lang===lang)return;
  const name=speaker(member.npc.name);
  const value=kind==='blocked'?{key:null,name,action:t('prompt.clearFoes'),mark:null,label:t('prompt.clearFoes'),blocked:true}
   // No ? or ! after the button (2026-11-20, user): the mark over the actor's head says it.
   :{key:touch?null:'E',name,action:t(kind==='inspect'?'prompt.actionInspect':kind==='quest'?'prompt.actionQuest':'prompt.actionIdle'),mark:null,label:t(kind==='inspect'?'prompt.inspect':kind==='quest'?'prompt.talkQuest':'prompt.talkIdle',{name}),act:'talk'};
  setPrompt(value);talkPrompt.value=value;talkPrompt.member=member;talkPrompt.kind=kind;talkPrompt.lang=lang;
 }
 // kind 1: push now; 0: wait for the driver's call; 2: not at the wagon yet.
 function showLiftPrompt(kind){
  const lang=language(),count=lift.count;
  if(liftPrompt.value!==null&&liftPrompt.kind===kind&&liftPrompt.count===count&&liftPrompt.lang===lang)return;
  const hold=kind===2?t('prompt.nearWagon'):t('prompt.waitDriver');
  const value=kind===1?{key:touch?null:'E',name:t('prompt.wagonName'),action:t('prompt.pushWagon',{n:count,total:PUSHES}),mark:null,label:t('prompt.pushWagon',{n:count,total:PUSHES}),act:'push'}
   // Through the whole lift the button is the push button, dimmed while a press does nothing: waiting for the
   // driver's call (2026-12-02 user: "밀기 끝날 때까지는 밀기로") and on the way to the wagon (2026-12-03: the
   // sword came back before the first heave).
   :{key:null,name:t('prompt.wagonName'),action:hold,mark:null,label:hold,act:'push',wait:true};
  setPrompt(value);liftPrompt.value=value;liftPrompt.kind=kind;liftPrompt.count=count;liftPrompt.lang=lang;
 }
 // Jeffrey's defense errand (W01, defense-waves.js): stages, rewards and a lost stage's undo.
 // The witch cave's west gate and its winch (cave-gate.js, 2026-12-08).
 const caveGate=createCaveGate({api,hud,t,storage:()=>save.journey,touch});
 const waves=createWaveErrand({api,storage:()=>save.journey,hud,content,results:rows=>errandResults(rows),announce:(parts,summary)=>announceReward(parts,summary),refresh:()=>refreshErrands(),focus:id=>selectPage(id)});
 const cast=[];let mapId=null,near=null,started=false,talking=false,disposed=false;
 // The cast of castMap, settled when every member's model is on stage (cast-models.js).
 let castMap=null,castSettled=null,scenery=null;
 // The cast's models and the map's story scenery (scenery-items.js) settle together behind the arrival cover.
 const settleCast=()=>Promise.allSettled([...cast.map(member=>member.visual.settled),scenery?.settled].filter(Boolean));
 // Tutorial state: sequential fight coaching and one-time tips (saved per slot).
 const TIP_KEY='v03-tips-v1',TIP_SECONDS=7.5;
 const HINT_SECONDS=40,coachState={index:0,moved:0,lastX:null,lastZ:null,alpha:null,shown:0,held:0,nudge:0,nudgeFrom:null,evaded:false,blocked:false},tips={seen:new Set(),queue:[],showing:null,left:0,step:null,engaged:false,yieldFor:0,questDoneWait:0};
 // The quest's end card is shorter than a lesson: it says one thing (U15, 2026-11-29).
 const QUEST_DONE_SECONDS=5;
 // A queued end card holds the level-up back at most this long (a boss, a cutscene or a
 // paused screen can keep the card from starting; the level-up then goes first).
 const QUEST_DONE_HOLD=4;
 function loadTips(){tips.seen=new Set();try{const value=JSON.parse(save.journey.getItem(TIP_KEY)??'[]');if(Array.isArray(value))for(const id of value)if(typeof id==='string')tips.seen.add(id);}catch{/* start fresh */}}
 function trigger(when){
  for(const tip of content.TIPS??[]){
   if(tip.when!==when||tips.seen.has(tip.id))continue;
   tips.seen.add(tip.id);tips.queue.push(tip);
   try{save.journey.setItem(TIP_KEY,JSON.stringify([...tips.seen]));}catch{/* shown anyway */}
  }
 }
 // In a fight only combat:true tips show, and none while a boss bar is fixed at the top (the card would sit
 // over the bar, the boss or the fight's banners on a phone). A tip already up steps back into the queue and
 // is shown again whole once that is over (2026-11-27 R2 review).
 function queuedQuestDone(){for(let i=0;i<tips.queue.length;i++)if(tips.queue[i].questDone===true)return true;return false;}
 // A lesson for one quest step (when:'step:…') is over with that step: the guardian bear's
 // dodge-and-guard card no longer shows, or stays, after the bear is down (Astra 0020, 2026-11-29).
 const staleTip=tip=>typeof tip.when==='string'&&tip.when.startsWith('step:')&&tip.when!==tips.step;
 function runTips(dt){
  for(let i=tips.queue.length-1;i>=0;i--)if(staleTip(tips.queue[i]))tips.queue.splice(i,1);
  if(tips.showing&&staleTip(tips.showing)){tips.showing=null;hud.setTip(null);hud.setRing(null);}
  // On a touch screen the card sits at the top, where the level-up banner plays: a card
  // steps back while it does (yieldTip) and comes back whole after (U13, 2026-11-29).
  if(tips.yieldFor>0){tips.yieldFor-=dt;if(!tips.showing)return;}
  tips.questDoneWait=queuedQuestDone()?tips.questDoneWait+dt:0;
  const engaged=tips.engaged===true,boss=engaged&&(tips.showing!==null||tips.queue.length>0)&&hud.bossBarUp?.()===true;
  if(tips.showing){
   if(boss||engaged&&tips.showing.combat!==true){tips.queue.unshift(tips.showing);tips.showing=null;hud.setTip(null);hud.setRing(null);return;}
   tips.left-=dt;if(tips.left<=0){tips.showing=null;hud.setTip(null);hud.setRing(null);}return;
  }
  if(!tips.queue.length||dialogue.open||boss)return;
  let at=0;
  if(engaged){at=-1;for(let i=0;i<tips.queue.length;i++)if(tips.queue[i].combat===true){at=i;break;}if(at<0)return;}
  const tip=at?tips.queue.splice(at,1)[0]:tips.queue.shift();tips.showing=tip;tips.left=tip.seconds??TIP_SECONDS;hud.setTip({title:tip.title,lead:touch?tip.touch:tip.keys,text:tip.text});if(touch&&tip.target)hud.setRing(tip.target);
 }
 // Commit the 0.3 reward (and any final delivery) before advancing the log.
 // If the log write is interrupted its wallet receipt restores the completion.
 function readPicks(){try{const value=JSON.parse(save.journey.getItem(pickKey)??'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}catch{return {};}}
 // The quest with the reward its saved pick names (the first option until one is picked).
 function rewardOf(quest){
  const options=quest?.choice?.options;if(!options?.length)return quest;
  const id=readPicks()[quest.id],pick=options.find(option=>option.id===id)??options[0];
  return pick.reward===quest.reward?quest:{...quest,reward:pick.reward};
 }
 function rewardLabel(reward){
  const parts=[];
  if(reward.armor)parts.push(t('reward.armor.'+reward.armor));
  if(reward.potions)parts.push(t('reward.potions',{n:reward.potions}));
  if(reward.gold)parts.push(t('reward.gold',{n:reward.gold}));
  return parts.join(' · ');
 }
 // Before the report that ends a quest with a choice: the giver's line and the options in the
 // dialogue menu (WASD/E, taps). A closed menu takes the first option; the id is saved.
 async function pickReward(quest){
  const options=quest.choice.options,picks=readPicks();
  if(options.some(option=>option.id===picks[quest.id])||!dialogue.choose)return;
  const hello=content.DIALOGUES[quest.choice.line]?.[0];
  const id=await dialogue.choose(options.map(option=>({id:option.id,label:rewardLabel(option.reward)})),{who:hello?.who??null,line:hello?.text??null});
  picks[quest.id]=options.some(option=>option.id===id)?id:options[0].id;
  try{save.journey.setItem(pickKey,JSON.stringify(picks));}catch{/* the first option is paid */}
  stageMark?.('pick:'+quest.id+':'+picks[quest.id]);
 }
 function settleQuest(quest,step){
  if(!quest.giver)stageMark?.('reward:'+quest.id);
  const paid=api.settleQuest(rewardOf(quest),step);
  if(!paid){api.toast?.(t('toast.failed'));return false;}
  const parts=[];
  if(paid.xp)parts.push(t('reward.xp',{n:paid.xp}));
  if(paid.gold)parts.push(t('reward.gold',{n:paid.gold}));
  if(paid.potions)parts.push(t('reward.potions',{n:paid.potions}));
  if(paid.armor)parts.push(t('reward.armor.'+paid.armor));
  if(paid.items)for(const [itemId,n] of Object.entries(paid.items))parts.push(itemName(itemId)+(n>1?' × '+n:''));
  // The witch's quest (2026-12-02) and special quests (2026-12-09): shown by the centred clear banner.
  announceReward(parts,{xp:paid.xp,gold:paid.gold,potions:paid.potions,armor:paid.armor,items:paid.items??null,boss:quest.id===ELENA_FIGHT.quest?'elena':null,special:quest.special?{kind:'done',title:quest.title}:null});return true;
 }
 // summary: the same reward as numbers, for the gold burst and chips (reward-celebration.js).
 const REWARD_NOTICE_DELAY=1.4,BOSS_NOTICE_DELAY=.5,rewardNotices=[];
 function screenCovered(){return talking||dialogue.open||scene.active||elenaFight.cutActive||!!doc.querySelector?.('dialog[open]');}
 // U26 (2026-11-29): the play HUD steps back while the opening scene plays, as it does in a talk
 // (html[data-v03-cinema], v03.css). Written only when it changes.
 let cinemaShown=false,bossBarCheck=0,bossBarShown=false;
 // People standing about keep a called horse (and a dismount) out of them (U47): radius 0.45 m each.
 const CAST_BODY=.45;
 function castBlocks(p,radius){for(let i=0;i<cast.length;i++){const m=cast[i];if(!Number.isFinite(m.x)||!Number.isFinite(m.z))continue;const r=radius+CAST_BODY,dx=m.x-p.x,dz=m.z-p.z;if(dx*dx+dz*dz<r*r)return true;}return false;}
 function cinema(on){if(on===cinemaShown)return;cinemaShown=on;const data=doc.documentElement?.dataset;if(!data)return;if(on)data.v03Cinema='';else delete data.v03Cinema;}
 function flushRewardNotices(dt){
  if(!rewardNotices.length)return;
  for(const notice of rewardNotices)notice.wait-=dt;
  if(rewardNotices[0].wait>0||screenCovered())return;
  while(rewardNotices.length&&rewardNotices[0].wait<=0){
   const {text,summary}=rewardNotices.shift();
   // A boss clear or special quest clear: the banner in the middle shows it; no row, no toast under it.
   if((summary?.boss||summary?.special)&&onReward){onReward(summary);continue;}
   if(api.noticeReward?.(text)===true)continue;
   api.toast?.(t('reward.got',{items:text}));if(summary)onReward?.(summary);
  }
 }
 function announceReward(parts,summary=null){
  if(!parts.length)return;
  api.playSound?.('gold_pickup',{volume:.9});
  // Shown 1.4 s later as one row with the pickups (bottom left) when the town shows it; the
  // old toast and the middle chips otherwise. Never both: that was the double reward (U14).
  // It waits while a conversation, a menu or a window covers the screen, so its seconds
  // are not spent unseen behind the inn's menu (Astra 0009, 2026-11-29).
  rewardNotices.push({text:parts.join(' · '),summary,wait:(summary?.boss||summary?.special)?BOSS_NOTICE_DELAY:REWARD_NOTICE_DELAY});
 }
 function grantReward(quest){
  if(!quest||replaying||api.settleQuest)return;
  const reward=rewardOf(quest).reward??{},parts=[],summary={xp:0,gold:0,potions:0,armor:null};
  const xp=api.creditQuestExperience?.([quest.id]);if(xp>0){parts.push(t('reward.xp',{n:xp}));summary.xp=xp;}
  try{if(reward.gold&&api.creditGold?.('v03-quest-'+quest.id,reward.gold)){parts.push(t('reward.gold',{n:reward.gold}));summary.gold=reward.gold;}}catch(error){console.warn('[MoonForest 0.3] gold reward',error);}
  try{if(reward.potions){const n=api.addPotions?.(reward.potions)??0;if(n>0){parts.push(t('reward.potions',{n}));summary.potions=n;}}}catch(error){console.warn('[MoonForest 0.3] potion reward',error);}
  try{if(reward.armor&&api.grantArmor?.(reward.armor)){parts.push(t('reward.armor.'+reward.armor));summary.armor=reward.armor;}}catch(error){console.warn('[MoonForest 0.3] armor reward',error);}
  announceReward(parts,summary);
 }
 function refresh(){
  const quest=log.quest();
  if(quest)hud.setQuest(quest.title,log.objective(elenaFight.stepText(log.step())));else hud.setQuest(t('hud.chapterNext'),content.CHAPTER_END_NOTE);
  syncOpenKinds();refreshErrands();syncClues();
 }
 // ----- optional errands (선택 의뢰, errands.js) -----
 // The panel's pages: the main quest, then every active errand in the order it was
 // taken (2026-11-27). Marks over heads (+ offered, ! ready to hand in) are worked
 // out here, on changes, not per frame.
 const mainDone=id=>log.isDone(id);
 const mainReached=spec=>{const [q,s]=String(spec).split('/');return s?log.hasReached(q,s):log.isDone(q);};
 function deliverReady(errand){const step=errands.step(errand.id);return step?.type==='deliver'&&(api.itemCount?.(step.item)??0)>=step.count;}
 function loadPage(){let id=null;try{id=save.journey.getItem(pageKey);}catch{/* main */}questPage=typeof id==='string'&&id?id:null;}
 function storePage(){try{if(questPage)save.journey.setItem(pageKey,questPage);else save.journey.removeItem(pageKey);}catch{/* kept for this visit */}}
 // The player turned the panel (or the shown errand ended): a finished or unknown id is main.
 function selectPage(id){
  const next=id&&errands.isActive(id)?id:null;if(next===questPage)return;
  questPage=next;storePage();guide.key=null;refreshErrands();
  // Say where the light goes now (2026-12-08, user: the light follows the page shown; players did not know).
  const title=next?errands.errand(next)?.title:log.quest()?.title;
  if(title)hud.guide(t('guide.tracking',{title}),{seconds:2.6});
 }
 function refreshErrands(){
  if(questPage&&!errands.isActive(questPage)){questPage=null;storePage();}
  const pages=errands.accepted().map(errand=>{const step=errands.step(errand.id);return {id:errand.id,title:errand.title,step:waves.objective(errand.id)??errands.objective(errand.id,step?.type==='deliver'?api.itemCount?.(step.item)??0:null),special:!!errand.special};});
  hud.setQuestPages(pages,questPage);firstErrand=pages[0]?.id??null;
  // The first time the panel has pages: how to turn them, and that the light follows the one shown.
  if(pages.length)trigger('quest-pages');
  errandMarks.clear();quietMarks.clear();
  for(const npc of content.NPCS??[]){
   const waiting=errands.waitingOn(npc.id);
   if(waiting&&(errands.step(waiting.id).type==='talk'||deliverReady(waiting))){errandMarks.set(npc.id,'!');quietMarks.set(npc.id,'!');}
   else{const offer=errands.offerFor(npc.id,mainDone,null,mainReached);if(offer)errandMarks.set(npc.id,offer.special?'*':'+');const quiet=errands.offerFor(npc.id,mainDone,isWaves,mainReached);if(quiet)quietMarks.set(npc.id,quiet.special?'*':'+');}
  }
  waves.mark(errandMarks);
 }
 function errandDone(errand){
  const isSpecial=!!errand?.special;
  if(!isSpecial||!onReward){
   if(tips.showing){tips.queue.unshift(tips.showing);tips.showing=null;hud.setRing(null);}
   tips.queue.unshift({title:t(isSpecial?'special.clear':'errand.done'),keys:errand.title,touch:errand.title,text:''});
  }
  if(replaying||api.settleQuest)return;
  const reward=errand.reward??{},parts=[],summary={xp:0,gold:0,potions:0,armor:null,special:isSpecial?{kind:'done',title:errand.title}:null};
  const xp=api.creditQuestExperience?.([errand.id]);if(xp>0){parts.push(t('reward.xp',{n:xp}));summary.xp=xp;}
  try{if(reward.gold&&api.creditGold?.(errand.goldSource??'v03-errand-'+errand.id,reward.gold)){parts.push(t('reward.gold',{n:reward.gold}));summary.gold=reward.gold;}}catch(error){console.warn('[MoonForest 0.3] errand gold',error);}
  try{if(reward.potions){const n=api.addPotions?.(reward.potions)??0;if(n>0){parts.push(t('reward.potions',{n}));summary.potions=n;}}}catch(error){console.warn('[MoonForest 0.3] errand potions',error);}
  if(parts.length)announceReward(parts,summary);
  else if(isSpecial&&onReward)rewardNotices.push({text:'',summary,wait:BOSS_NOTICE_DELAY});
 }
 function errandResults(results){
  let changed=false;
  for(const row of results){if(!row)continue;changed=true;if(row.errandDone)errandDone(errands.errand(row.id));}
  if(changed)refreshErrands();
 }
 function errandEvent(event){if(started&&event)errandResults(errands.notify(event));}
 // What an NPC says for an errand now, or null: hand-in first, then a new
 // offer, then a reminder from the giver.
 // NPCS waves:false (Jeffrey at the cave mouth, 2026-11-27): his other errands go on there, the
 // palisade stages (W01, village) do not.
 const isWaves=errand=>errand?.steps?.[0]?.type==='waves';
 // An active errand waits on a delivery (the 1 Hz poll in update).
 function deliveryOpen(){const list=errands.active();for(let i=0;i<list.length;i++)if(errands.step(list[i].id)?.type==='deliver')return true;return false;}
 function errandTalk(npc,{withWaves=true}={}){
  const waiting=errands.waitingOn(npc);
  if(waiting){
   const step=errands.step(waiting.id);
   if(step.type==='deliver')return deliverReady(waiting)?{kind:'deliver',errand:waiting,dialogue:waiting.done}:{kind:'wait',errand:waiting,dialogue:waiting.wait};
   return {kind:'turnIn',errand:waiting,dialogue:waiting.steps.indexOf(step)===waiting.steps.length-1?waiting.done:waiting.wait};
  }
  if(withWaves){const wave=waves.talk(npc,mainDone);if(wave)return wave;}
  const skip=withWaves?null:isWaves;
  const offer=errands.offerFor(npc,mainDone,skip,mainReached);if(offer)return {kind:'offer',errand:offer,dialogue:offer.offer};
  const given=errands.givenBy(npc,skip);return given?{kind:'wait',errand:given,dialogue:given.wait}:null;
 }
 // The service an active errand of this person's waits on (its step is done at their shop), or null.
 const JOB_VIEWS=Object.freeze({repair:'repair',forge:'forge'});
 function serviceJob(npc){
  const services=SERVICE_MENUS[npc];if(!services)return null;
  const list=errands.active();
  for(let i=0;i<list.length;i++){
   const errand=list[i];if(errand.giver!==npc)continue;
   const step=errands.step(errand.id);if(step?.type!=='town')continue;
   const view=step.action==='craft'?(services.includes('brew')?'brew':'make'):JOB_VIEWS[step.action];
   if(view)return view;
  }
  return null;
 }
 function afterErrandTalk(talk,npc){
  if(!talk||talk.kind!=='offer'&&waves.after(talk))return;
  if(talk.kind==='offer'){
   if(!errands.accept(talk.errand.id))return;
   if(talk.errand.id==='S08'){
    const hasBlade=(api.itemCount?.('alpha-fang-blade')??0)>0;
    if(hasBlade)errandResults(errands.notify({type:'town',action:'craft',item:'alpha-fang-blade'}));
    else if(!replaying&&(api.itemCount?.('alpha-wolf-fang')??0)===0)api.grantItem?.('alpha-wolf-fang',1);
   }
   if(talk.errand.special&&onReward){
    onReward({special:{kind:'accept',title:talk.errand.title,subtitle:errands.objective(talk.errand.id)}});
   }else{
    if(tips.showing){tips.queue.unshift(tips.showing);tips.showing=null;hud.setRing(null);}
    tips.queue.unshift({title:t(talk.errand.special?'special.accepted':'errand.accepted',{title:talk.errand.title}),keys:errands.objective(talk.errand.id),touch:errands.objective(talk.errand.id),text:''});
   }
   // Its page joins the panel; the page shown stays, the count lights up (2026-11-27).
   refreshErrands();hud.pulseErrands();waves.after(talk);return;
  }
  if(talk.kind==='deliver'&&!replaying){
   const step=errands.step(talk.errand.id),final=step===talk.errand.steps.at(-1);
   if((!final||!api.settleQuest)&&!api.spendItem?.(step.item,step.count))return;
  }
  if(talk.kind==='deliver'||talk.kind==='turnIn')errandResults([errands.complete(talk.errand.id,npc)]);
 }
 function loadGreeted(){greeted.clear();try{const value=JSON.parse(save.journey.getItem(greetKey)??'[]');if(Array.isArray(value))for(const id of value)if(typeof id==='string')greeted.add(id);}catch{/* start fresh */}}
 function markGreeted(npc){if(greeted.has(npc))return;greeted.add(npc);try{save.journey.setItem(greetKey,JSON.stringify([...greeted]));}catch{/* greeted again next time */}}
 function emit(event){
  errandEvent(event);
  const result=log.notify(event);if(!result.changed)return result;
  refresh();
  if(result.questDone){
   const done=content.QUESTS.find(quest=>quest.id===result.questDone),next=log.quest();
   // The quest's end as a guide card (2026-11-20, user: the same form as the
   // guide notices, clear of the yellow messages in the middle). It comes
   // first; a card it cuts short is shown again after it.
   if(tips.showing){tips.queue.unshift(tips.showing);tips.showing=null;hud.setRing(null);}
   tips.queue.unshift({title:t('hud.questDone'),keys:done.title,touch:done.title,text:next?t('hud.questNext',{next:next.title}):'',questDone:true,seconds:QUEST_DONE_SECONDS});
   if(!api.settleQuest)stageMark?.('reward:'+done.id);
   grantReward(done);
   const metaSaved=save.touch({title:next?.title??done.title,titleKey:(next??done).id});
   stageMark?.((metaSaved?'slot-meta-saved:':'slot-meta-unavailable:')+done.id);
   if(log.finished)onChapterEnd?.();
  }
  return result;
 }
 // ----- guide light -----
 const GUIDE_MAX_GAP=8,GUIDE_PATH_RADIUS=.34;
// The guide light's wander (2026-11-30, user: it swung left and right too far): metres at most off its
// route while it leads (moving) and while it waits, its bob, and the slow close circle when there is
// no goal (1.6 m at 0.55 rad/s before).
const GUIDE_DRIFT=Object.freeze({moving:.14,waiting:.24,bob:.12,orbit:.95,orbitRate:.35});
 // navigation.free() reads the point during the call only: one point, rewritten.
 const walkPoint={x:0,z:0};
 const walkable=(x,z)=>{const nav=api.world.navigation;if(!nav?.free)return true;walkPoint.x=x;walkPoint.z=z;try{return nav.free(walkPoint,.22);}catch{return true;}};
 // Straight hop from the player to a point, used only for the short orbit.
 const clearLine=(from,x,z)=>{for(let i=1;i<=3;i++){const k=i/3;if(!walkable(from.x+(x-from.x)*k,from.z+(z-from.z)*k))return false;}return true;};
 const guide={visual:null,track:createGuideTrack(),key:null,originX:0,originZ:0,age:0,time:0,failed:false,shown:false,x:0,y:0,z:0,sway:0,lift:1.25,lead:GUIDE_LEAD.far},guidePoint={x:0,z:0};
 // The way handed to guide.track.setPath (it copies the points) and the track's per-frame input:
 // rewritten in place. guideCells keeps the {x,z} cells; guideWay is cut to the way's length.
 const guideWay=[],guideCells=[],trackInput={stopShort:0,mounted:undefined,lead:0};
 function wayAt(i,x,z){const cell=guideCells[i]??(guideCells[i]={x:0,z:0});cell.x=x;cell.z=z;guideWay[i]=cell;return i+1;}
 // The lead for the way ahead: long while the route runs into the view, short when it turns off to the side or back.
 function guideLead(player,blend,time){
  const camera=api.world?.camera,eye=camera?.globalPosition??camera?.position,aim=camera?.getTarget?.(),way=guide.track.ahead;
  const near=api.world.riding?.active?GUIDE_LEAD.ridingNear:GUIDE_LEAD.near;
  let want=GUIDE_LEAD.far;
  if(eye&&aim){
   const fx=aim.x-eye.x,fz=aim.z-eye.z,dx=way.x-player.x,dz=way.z-player.z,size=Math.hypot(fx,fz)*Math.hypot(dx,dz);
   if(size>1e-6){const cos=(fx*dx+fz*dz)/size,k=Math.max(0,Math.min(1,(cos+.2)/.7));want=near+(GUIDE_LEAD.far-near)*k;}
  }
  guide.lead+=(want-guide.lead)*blend;
  return Math.max(GUIDE_LEAD.near*.8,guide.lead+Math.sin(time*GUIDE_LEAD.beckonRate)*GUIDE_LEAD.beckon*(guide.lead-GUIDE_LEAD.near)/(GUIDE_LEAD.far-GUIDE_LEAD.near));
 }
 // A quota hunt (QUESTS defeat quota): the kinds whose part is still open, worked out on changes.
 let openKinds=null;
 function syncOpenKinds(){
  const step=log.step();openKinds=null;if(!step?.quota)return;
  const done=log.snapshot().done;openKinds=new Set();
  for(const part of step.quota){let n=0;for(const id of done)if(id===part.id)n++;if(n<part.count)for(const kind of part.kinds)openKinds.add(kind);}
 }
 function denHas(id,kinds){for(const kind of DEN_KINDS.get(id)??[])if(kinds.has(kind))return true;return false;}
 function nearestDen(player,kinds=null){
  let den=null,bestSq=Infinity;
  for(const point of DEN_POINTS){if(kinds&&!denHas(point.id,kinds))continue;const sq=(point.x-player.x)**2+(point.z-player.z)**2;if(sq<64||sq>=bestSq)continue;bestSq=sq;den=point;}
  return den;
 }
 // The guide's goal: the target functions below rewrite this one object; updateGuide reads it at once
 // and keeps only its key. A key is built once per id ('exit:'+map, ...), so a steady goal makes no string.
 const guideGoal={key:null,direct:false,stopShort:0,chase:undefined},UNSET=Symbol('unset');
 const exitKey={id:UNSET,key:''},spotKey={id:UNSET,key:''},denKey={id:UNSET,key:''},npcKey={id:UNSET,key:''};
 function keyFor(memo,prefix,id){if(memo.id!==id){memo.key=prefix+id;memo.id=id;}return memo.key;}
 function setGoal(key,direct,stopShort,chase){guideGoal.key=key;guideGoal.direct=direct;guideGoal.stopShort=stopShort;guideGoal.chase=chase;return guideGoal;}
 // A one-id list for npcTarget (a village host, an errand's giver).
 const oneId=[null];
 // A defeat step's way: out toward its map, its spot, the nearest living foe of
 // its kind, the nearest plains den; null when there (circle the player).
 function defeatTarget(player,step){
  if(step.map&&step.map!==mapId){const exit=content.ROUTES?.[mapId]?.[step.map];if(!exit)return null;guidePoint.x=exit.x;guidePoint.z=exit.z;return setGoal(keyFor(exitKey,'exit:',step.map),false,0);}
  if(step.at&&!livingFoe(step.kind,step.phase)){if((step.at.x-player.x)**2+(step.at.z-player.z)**2<16)return null;guidePoint.x=step.at.x;guidePoint.z=step.at.z;return setGoal(keyFor(spotKey,'spot:',step.id),false,1);}
  // Lead toward the nearest living foe, stopping short of it.
  let best=null,bestSq=Infinity;
  const quota=step.quota&&openKinds;
  for(const foe of api.battle.encounters??NO_ROWS){if(!foe.active||!(foe.brain?.hp>0)||!matchesFoe(foe,step.kind,step.phase)||quota&&!openKinds.has(foe.summonKind??foe.kind))continue;const p=foe.actor.position,sq=(p.x-player.x)**2+(p.z-player.z)**2;if(sq<bestSq){best=p;bestSq=sq;}}
  if(best&&bestSq<16)return null;
  if(best){guidePoint.x=best.x;guidePoint.z=best.z;return setGoal('foe',undefined,2.6,true);}
  // No beast awake nearby: lead to the nearest plains den instead of vanishing.
  const den=!step.kind&&mapId==='great-plains'?nearestDen(player,quota?openKinds:null):null;if(!den)return null;
  guidePoint.x=den.x;guidePoint.z=den.z;return setGoal(keyFor(denKey,'den:',den.id),false,3);
 }
 // The first of the cast with this id (noWaves: not one kept off the palisade errand).
 function castMember(id,noWaves){for(let i=0;i<cast.length;i++){const row=cast[i];if(row.npc.id===id&&!(noWaves&&row.npc.waves===false))return row;}return undefined;}
 function wavesNpc(id){const list=content.NPCS;if(!list)return undefined;for(let i=0;i<list.length;i++){const npc=list[i];if(npc.id===id&&npc.waves!==false)return npc;}return undefined;}
 // The nearest of these people on this map, else the way out toward the first one's map.
 function npcTarget(player,ids,noWaves=false){
  let best=null,bestSq=Infinity,away=null;
  const list=ids??NO_ROWS;
  for(let i=0;i<list.length;i++){
   const id=list[i],member=castMember(id,noWaves);
   if(member){const sq=(member.x-player.x)**2+(member.z-player.z)**2;if(sq<bestSq){best=member;bestSq=sq;}}
   else away??=noWaves?wavesNpc(id):npcHome(id);
  }
  if(best){guidePoint.x=best.x;guidePoint.z=best.z;return setGoal(keyFor(npcKey,'npc:',best.npc.id),false,1.4);}
  const exit=away&&content.ROUTES?.[mapId]?.[away.map];if(!exit)return null;
  guidePoint.x=exit.x;guidePoint.z=exit.z;return setGoal(keyFor(exitKey,'exit:',away.map),false,0);
 }
 // Who keeps the bench or the stall a village step needs (2026-11-27): craft at the
 // herbalist (or whoever has the recipe), forge and repair at the smith, buy where it is sold.
 function townHost(step){
  if(step.action==='forge'||step.action==='repair')return 'smith';
  if(step.action==='craft'){for(let i=0;i<RECIPE_SHOPS.length;i++){const shop=RECIPE_SHOPS[i];if(step.item&&RECIPES[shop][step.item])return shop;}return 'herbalist';}
  if(step.action==='buy'){for(let i=0;i<STOCK_SHOPS.length;i++){const shop=STOCK_SHOPS[i];if(step.item&&STOCK[shop][step.item]!==undefined)return shop;}return null;}
  return null;
 }
 // The way for the errand on the quest panel's page (2026-11-27, user: the light only
 // ever followed the main quest). A step with no place of its own: the errand's giver.
 function errandTarget(player,errand){
  const step=errands.step(errand.id);if(!step)return null;
  if(step.type==='defeat'&&(!step.map||step.map===mapId||content.ROUTES?.[mapId]?.[step.map]))return defeatTarget(player,step);
  // deliver source (2026-11-27): while the bag lacks the item, the way to where it drops.
  if(step.type==='deliver'&&step.source&&!deliverReady(errand)&&(step.source.map===mapId||content.ROUTES?.[mapId]?.[step.source.map]))return defeatTarget(player,step.source);
  let target=null;
  if(step.type==='talk'||step.type==='deliver')target=npcTarget(player,step.targets);
  else if(step.type==='town'){const host=townHost(step);if(host){oneId[0]=host;target=npcTarget(player,oneId);}}
  else if(step.type==='reach'){const exit=content.ROUTES?.[mapId]?.[step.map];if(exit){guidePoint.x=exit.x;guidePoint.z=exit.z;target=setGoal(keyFor(exitKey,'exit:',step.map),false,0);}}
  // Jeffrey's defense errand: the giver while a stage waits, the palisade during one.
  else if(step.type==='waves'){
   const goal=waves.guide();
   if(goal&&!goal.npc&&goal.map===mapId){if((goal.x-player.x)**2+(goal.z-player.z)**2<16)return null;guidePoint.x=goal.x;guidePoint.z=goal.z;target=setGoal(keyFor(spotKey,'spot:',errand.id),false,1);}
   else if(goal&&!goal.npc){const exit=content.ROUTES?.[mapId]?.[goal.map];if(exit){guidePoint.x=exit.x;guidePoint.z=exit.z;target=setGoal(keyFor(exitKey,'exit:',goal.map),false,0);}}
  }
  if(target)return target;
  oneId[0]=errand.giver;return npcTarget(player,oneId,isWaves(errand));
 }
 // The main line is over and the panel shows its end (2026-11-27 playtest: the light went out while
 // errands were still open): it leads to the first errand taken. Only read once log.step() is null.
 function afterLine(){return !log.step()&&firstErrand&&errands.isActive(firstErrand)?errands.errand(firstErrand):null;}
 function guideTarget(player){
  // The page the quest panel shows decides what the light leads to; main by default.
  const shown=questPage&&errands.isActive(questPage)?errands.errand(questPage):afterLine();
  if(shown)return errandTarget(player,shown);
  const step=log.step();if(!step)return null;
  // The wagon waits to be pushed (2026-12-08, user: the light stayed on the driver instead of
  // showing where to push): it leads to the pushing spot, and circles the hero once there.
  if(lift.active&&lift.spot){
   if(nearLift(player))return null;
   guidePoint.x=lift.spot.x;guidePoint.z=lift.spot.z;return setGoal('wagon-push',false,0);
  }
  if(step.type==='defeat')return defeatTarget(player,step);
  if(step.type==='talk'){
   let best=null,bestSq=Infinity,away=null;
   for(const id of step.targets){
    if(!log.isTarget(id))continue;
    const member=castMember(id,false);
    if(member){const sq=(member.x-player.x)**2+(member.z-player.z)**2;if(sq<bestSq){best=member;bestSq=sq;}}
    else away??=npcHome(id);
   }
   if(best){guidePoint.x=best.x;guidePoint.z=best.z;return setGoal(keyFor(npcKey,'npc:',best.npc.id),false,1.4);}
   const exit=away&&content.ROUTES?.[mapId]?.[away.map];if(!exit)return null;
   guidePoint.x=exit.x;guidePoint.z=exit.z;return setGoal(keyFor(exitKey,'exit:',away.map),false,0);
  }
  if(step.type==='reach'){
   const exit=content.ROUTES?.[mapId]?.[step.map];if(!exit)return null;
   guidePoint.x=exit.x;guidePoint.z=exit.z;return setGoal(keyFor(exitKey,'exit:',step.map),false,0);
  }
  return null;
 }
 // A foe counts until its defeat has been reported (the event fires one frame
 // after the killing blow): otherwise the last kill of a wave summons one more.
 function matchesFoe(foe,kind,phase){
  return (!kind||(foe.summonKind??foe.kind)===kind||foe.questFamily===kind)&&(!phase||foe.phase===phase);
 }
 const livingFoe=(kind,phase)=>{
  const list=api.battle.encounters??NO_ROWS;
  for(let i=0;i<list.length;i++){const foe=list[i];if(foe.active&&foe.brain&&(foe.brain.hp>0||foe.death&&!foe.death.started)&&matchesFoe(foe,kind,phase))return true;}
  return false;
 };
 // Story fights: a defeat step with {at,summon} calls its foes once the player
 // is inside the spot, and again after a retreat or death left none alive.
 const staged={key:null,busy:false,next:0,introduced:new Set()};
 // 'quest/step' for the current step, built when the step changes (npcHere, stageFight read it each frame).
 function stepKey(quest,step){if(quest!==keyQuest||step!==keyStep){keyText=quest.id+'/'+step.id;keyQuest=quest;keyStep=step;}return keyText;}
 // elenaFight.update's input, rewritten each frame; the step and the player are let go after the call.
 const elenaInput={mapId:null,step:null,player:null};
 // M08: Elena's fight beats and her fall (elena-fight.js). Its lines are story dialogues, so they
 // are translated like the rest. The cut holds the input; a scene talk does not hand it back.
 const elenaFight=createElenaFight({api,doc,t,line:(id,index)=>content.DIALOGUES[id]?.[index]?.text??'',
  say:(member,text,seconds)=>{if(text)sayOver(member,text,seconds);},onStage:()=>refresh(),playScene:sceneTalk,cancelScene:()=>dialogue.cancel(),ground:(x,z)=>heightAt(x,z),onCutEnd:fallEnded,
  introduced:()=>staged.introduced.has(ELENA_FIGHT.quest+'/'+ELENA_FIGHT.step),
  savedPhase:()=>log.isDone(ELENA_FIGHT.quest)?1:savedElenaPhase,savePhase:storeElenaPhase});
 // Her fall has played: the held defeat finishes M08 now; the level-up waits for the quest card
 // and the rewards (Astra 0024: all three started together when control came back).
 let heldDefeat=null;
 function fallEnded(kind){
  if(kind==='fall')storeElenaPhase(0);
  if(kind!=='fall'||!heldDefeat)return;
  const row=heldDefeat;heldDefeat=null;hud.holdBanner(1.6);emit(row);
 }
 // Quest drops (2026-12-04, user): Halian's things fall from the foes that carried them, only while the quest
 // asks for that fight. QUESTS step drops: [{item,at}] (at: the nth kill of the step, counted before this one is
 // added). Reading steps (talk, items {npc:item}): a clue is read when its item comes into the bag; the line plays
 // once the fight is over, then counts for its step. A record with the step open and the item missing (an older
 // save, a drop lost at the field's cap) gets it on the next kill of that step's foes, or in hand on arrival.
 const clueSeen=new Map(),clueQueue=[],clueDropped=new Set();let clueClock=0,clueMap=null;
 const questReads=quest=>{for(let i=0;i<quest.steps.length;i++)if(quest.steps[i].items)return true;return false;};
 function readingItems(step){return step?.type==='talk'&&step.items?step.items:null;}
 function questDrops(event){
  if(!started||!event||event.wave)return null;
  const step=log.step();if(!step)return null;
  const kindOf=row=>row.kind===event.kind||row.kind===event.family;
  let out=null;const quest=log.quest();
  if(step.type==='defeat'&&step.drops&&kindOf(step)&&(!step.map||step.map===mapId)){
   const next=log.snapshot().count+1;
   for(const drop of step.drops)if(drop.at===next&&!(api.itemCount?.(drop.item)>0)){(out??={})[drop.item]=1;clueDropped.add(drop.item);}
  }
  // A one-foe step ahead that counts a kill made early (QUESTS early: the hobgoblin may fall during the camp
  // fight): that foe drops its find now, as it would in its own step — only on that step's map (2026-12-04:
  // a village palisade wave hobgoblin must not drop Halian's armour or trigger the forest clue dialogue).
  if(quest)for(let i=quest.steps.indexOf(step)+1;i<quest.steps.length;i++){
   const row=quest.steps[i];if(!row.early||!row.drops||row.kind!==event.kind||(row.map&&row.map!==mapId))continue;
   for(const drop of row.drops)if(drop.at===1&&!(api.itemCount?.(drop.item)>0)&&!clueDropped.has(drop.item)){(out??={})[drop.item]=1;clueDropped.add(drop.item);}
  }
  // A reading step still missing an item: the next foe of the kind that drops it brings it (only on its map).
  const items=readingItems(step);
  if(items&&quest)for(const npc of step.targets){
   const item=items[npc];if(!item||api.itemCount?.(item)>0||log.snapshot().done.includes(npc))continue;
   const from=quest.steps.find(row=>row.drops?.some(drop=>drop.item===item));
   if(from&&kindOf(from)&&(!from.map||from.map===mapId)){(out??={})[item]=1;clueDropped.add(item);}
  }
  return out;
 }
 function clueItems(dt){
  clueClock-=dt;if(clueClock>0)return;clueClock=.25;
  const step=log.step(),items=readingItems(step)??null,quest=log.quest();
  if(!quest||!questReads(quest))return;
  // Every item any step of this quest reads: one first look sets the counts (a loaded bag is not news).
  for(const row of quest.steps)if(row.items)for(const npc in row.items){
   const item=row.items[npc],have=api.itemCount?.(item)??0,seen=clueSeen.get(item);
   if(seen===undefined){clueSeen.set(item,have);continue;}
   if(have>seen&&!clueQueue.includes(npc))clueQueue.push(npc);
   clueSeen.set(item,have);
  }
  if(items){
   // In hand already (read before this step began, or in an older save): it counts now.
   for(const npc of step.targets){const item=items[npc];if(item&&!clueQueue.includes(npc)&&log.isTarget(npc)&&(api.itemCount?.(item)??0)>0)emit({type:'talk',npc});}
   // The step began, or the player arrived where it is, and an item never dropped this session: handed over.
   if(mapId+'/'+step.id!==clueMap){clueMap=mapId+'/'+step.id;const from=quest.steps.find(row=>row.drops);if(from?.map===mapId)for(const npc of step.targets){const item=items[npc];if(item&&log.isTarget(npc)&&!(api.itemCount?.(item)>0)&&!clueDropped.has(item)&&!quest.steps.slice(quest.steps.indexOf(step)).some(row=>row.drops?.some(drop=>drop.item===item)))api.grantItem?.(item,1);}}
  }
  if(!clueQueue.length||talking||dialogue.open||api.battle.combatCount>0)return;
  const npc=clueQueue.shift(),id=content.DIALOGUES[npc]?npc:null;
  if(!id){if(log.isTarget(npc))emit({type:'talk',npc});return;}
  api.input.setSuspended(true);
  void sceneTalk(id).then(()=>{if(started&&log.isTarget(npc))emit({type:'talk',npc});}).finally(()=>{if(started&&!disposed)api.input.setSuspended(false);});
 }
 function sceneTalk(id){
  const lines=content.DIALOGUES[id];if(!lines?.length||disposed)return Promise.resolve(null);
  talking=true;return dialogue.play(lines).catch(()=>null).finally(()=>{talking=false;});
 }
 // Kinds felled on this map visit (QUESTS defeat early).
 const visitKills=new Set();
 let raidWarning=null;
 function cancelRaidWarning(){
  if(!raidWarning)return;
  raidWarning.abort();dialogue.cancel();
 }
 function stageFight(player){
  const step=log.step(),quest=log.quest();
  if(step?.type!=='defeat'||!step.at||step.map!==mapId||!player||staged.busy||talking||dialogue.open)return;
  const tune=step.tune??step.summon?.tune;
  // The journal revisits Elena after chapter 1. Its cave slot can still hold
  // her old corpse, so this step must prepare the required phase again.
  const residentPhase=step.kind==='elena'&&(step.phase||(elenaFight.residentWanted(false)?elenaFight.retryPhase():0));
  if(!step.summon&&!step.intro&&!tune&&!residentPhase)return;
  const key=stepKey(quest,step);
  const inside=(step.at.x-player.x)**2+(step.at.z-player.z)**2<=step.at.radius**2;
  // While a foe of the step is alive: apply the 0.3 balance and play the
  // arrival line once, before the fight starts.
  const wantPhase=residentPhase||step.phase;
  if(livingFoe(step.kind,wantPhase)){
   staged.key=key;staged.since=null;if(tune)tuneFoes(step.kind,tune);
   if(inside&&step.intro&&wantPhase!==2&&!staged.introduced.has(key)&&content.DIALOGUES[step.intro]&&api.battle.combatCount===0){
    staged.introduced.add(key);staged.busy=true;talking=true;api.input.setSuspended(true);
    // Elena's entrance is a cut: the camera takes her lines and the hero's (elena-fight.js).
    const framed=step.intro==='elena-start'&&elenaFight.beginIntro();
    void dialogue.play(content.DIALOGUES[step.intro]).catch(()=>null).then(played=>{if(framed)elenaFight.endIntro(!!played&&!disposed);}).finally(()=>{talking=false;staged.busy=false;if(!disposed){api.input.setSuspended(false);if(step.arrival)hud.flash(step.arrival);}});
   }
   return;
  }
  // Other unsummoned fights keep their existing map resident.
  if((!step.summon&&!residentPhase)||api.battle.loading||guide.time<staged.next)return;
  if(residentPhase&&api.battle.residentPending)return;
  if(!residentPhase&&api.battle.combatCount>0)return;
  if(!inside){staged.since=null;return;}
  if(step.summon?.after){staged.since??=guide.time;if(guide.time-staged.since<step.summon.after)return;}
  staged.busy=true;
  void (async()=>{
   let warning;
   try{
    if(step.intro&&residentPhase!==2&&!staged.introduced.has(key)&&content.DIALOGUES[step.intro]){
     staged.introduced.add(key);talking=true;api.input.setSuspended(true);
     try{
      const lines=dialogue.play(content.DIALOGUES[step.intro]);
      // This wave is now due. Start only its shared source while the warning
      // is on screen. summon() joins the same load and owns all four actors.
      if(step.intro==='raid-start'&&step.summon?.kind==='goblin'&&dialogue.open){
       warning=raidWarning=new AbortController();
       void api.battle.goblinModels?.load({preloadSignal:warning.signal}).catch(()=>{});
      }
      if(!await lines||warning?.signal.aborted){staged.introduced.delete(key);return;}
     }finally{if(raidWarning===warning)raidWarning=null;talking=false;if(started&&!disposed)api.input.setSuspended(false);}
    }
    if(!started||disposed||(api.world.mapId??mapId)!==step.map||log.step()!==step)return;
    let ok;
    if(residentPhase)ok=await api.battle.activateResident(api.getPlayer(),{reset:true,phase:residentPhase});
    else{
     const left=Math.max(1,step.summon.count-log.snapshot().count);
     // summon.from: the group appears there and comes at the player.
     ok=await api.battle.summon(api.getPlayer(),left,step.summon.kind,step.summon.from?{origin:step.summon.from}:undefined);
    }
    if(ok!==false&&tune)tuneFoes(step.summon?.kind??step.kind,tune);
    if(ok!==false&&!disposed&&step.arrival)hud.flash(step.arrival);
   }catch(error){console.warn('[MoonForest 0.3] story fight unavailable',error);}
   finally{warning?.abort();staged.busy=false;staged.key=key;staged.next=guide.time+4;}
  })();
 }
 // 0.3 balance for an early story fight: lower HP and hit damage of the
 // summoned foes only (the 0.2 encounters keep their own numbers).
 function tuneFoes(kind,tune){
  for(const foe of api.battle.encounters??[]){
   if(!foe.active||foe.v03Tuned||(foe.summonKind??foe.kind)!==kind||!foe.brain)continue;
   if(tune.hp){foe.brain.maxHp=tune.hp;foe.brain.hp=Math.min(foe.brain.hp,tune.hp);}
   if(tune.damage)foe.damageScale=tune.damage;
   // rest: seconds between the foe's blows; telegraph: the hold before a heavy blow (boss-spec.js, 1127-combat).
   if(tune.rest!=null)foe.brain.restWait=tune.rest;if(tune.telegraph)foe.brain.telegraph=tune.telegraph;
   foe.v03Tuned=true;
  }
 }
 function updateGuide(dt,player){
  guide.time+=dt;
  // While a quest is open the light never leaves: with a goal it leads the
  // way, without one (a fight, a goal it cannot path to) it circles the player.
  // Not during the opening fight and its tutorial (the light starts with the
  // driver's talk), and not while a fight is on: it would only add glare and
  // overdraw around the player where the combat effects already are.
  const opening=log.quest()?.id==='M00'&&log.step()?.id==='fight';
  if(!createGuide||guide.failed||talking||dialogue.open||!player||!(log.step()||questPage||afterLine())||opening||combatLocksTravel()){guide.visual?.hide();guide.key=null;guide.shown=false;return;}
  try{guide.visual??=createGuide(api.world.scene);}catch(error){guide.failed=true;console.warn('[MoonForest 0.3] guide light unavailable',error);return;}
  // Its explanation card comes with the light's first appearance (once per record).
  trigger('guide-shown');
  const target=guideTarget(player),time=guide.time,blend=1-Math.exp(-dt*1.6);
  if(!target){
   guide.key=null;guide.sway+=(GUIDE_DRIFT.waiting-guide.sway)*blend;guide.lift+=(1.9-guide.lift)*blend;
   // Circle the player slowly and close, but never inside a wall, tree or prop: fall back to
   // hovering just above the player's shoulder.
   const angle=time*GUIDE_DRIFT.orbitRate;let wantX=player.x+Math.cos(angle)*GUIDE_DRIFT.orbit,wantZ=player.z+Math.sin(angle)*GUIDE_DRIFT.orbit;
   if(!walkable(wantX,wantZ)||!clearLine(player,wantX,wantZ)){wantX=player.x+.35;wantZ=player.z+.35;}
   const wantY=(api.world.terrain?.heightAt?.(wantX,wantZ)??0)+guide.lift+Math.sin(time*1.3)*GUIDE_DRIFT.bob;
   chase(dt,wantX,wantY,wantZ);showGuide(time,false);return;
  }
  guide.age+=dt;
  const moved=Math.hypot(player.x-guide.originX,player.z-guide.originZ);
  if(target.key!==guide.key||guide.age>1.2&&(target.chase||moved>5)||guide.age>GUIDE_LEAD.every&&guide.track.offRoute>GUIDE_LEAD.stray){
   let n=wayAt(0,player.x,player.z);
   // Walkable route at the player's own width, so the light only goes where the player can.
   // Along the roads where the map has them (guide-roads.js, 2026-12-08), else the shortest way.
   try{const nav=api.world.navigation,roads=nav?.pathPreferring?guideRoadWeight(api.world.mapId):null;
    for(const p of (roads?nav.pathPreferring(player,guidePoint,GUIDE_PATH_RADIUS,roads):nav?.path?.(player,guidePoint,GUIDE_PATH_RADIUS))??NO_ROWS)n=wayAt(n,p.x,p.z);}catch{/* fall back to a straight line */}
   // The path search stays inside the map's enemy area; exits on a road
   // beyond it (the village gate road) are reached by the last straight leg.
   const last=guideWay[n-1];
   if(n<2||Math.hypot(last.x-guidePoint.x,last.z-guidePoint.z)>1)n=wayAt(n,guidePoint.x,guidePoint.z);
   guideWay.length=n;guide.track.setPath(guideWay);guide.key=target.key;guide.originX=player.x;guide.originZ=player.z;guide.age=0;
  }
  const before=guide.track.distance;
  trackInput.stopShort=target.stopShort;trackInput.mounted=api.world.riding?.active;trackInput.lead=guideLead(player,blend,time);
  const arrived=guide.track.update(dt,player,trackInput),moving=guide.track.distance-before>dt*1.5;
  const p=guide.track.position;
  // Every wobble blends in and out; nothing switches in one frame.
  guide.sway+=((moving?GUIDE_DRIFT.moving:GUIDE_DRIFT.waiting)-guide.sway)*blend;guide.lift+=((arrived?1.7:1.3)-guide.lift)*blend;
  // Drift: two incommensurate sines per axis, so the path never looks mechanical, kept within a
  // hand's breadth of the route (GUIDE_DRIFT; it used to swing up to 0.7 m each way, user 2026-11-30).
  const sx=(Math.sin(time*.83)+Math.sin(time*.51+1.3)*.6)*guide.sway/1.6,sz=(Math.cos(time*.71+.4)+Math.sin(time*.43+2.1)*.6)*guide.sway/1.6;
  const sy=(Math.sin(time*1.3)+Math.sin(time*.67+.7)*.5)*GUIDE_DRIFT.bob/1.5;
  let wantX=p.x+sx,wantZ=p.z+sz;
  // The drift never pushes the light into scenery: near walls it stays on the route.
  if(!walkable(wantX,wantZ)){wantX=p.x;wantZ=p.z;}
  // Stay on screen: when the player has wandered off, the route is rebuilt from
  // where they stand (the light comes back along it) instead of cutting across.
  if(Math.hypot(p.x-player.x,p.z-player.z)>GUIDE_MAX_GAP&&guide.age>.5)guide.key=null;
  const wantY=(api.world.terrain?.heightAt?.(wantX,wantZ)??0)+guide.lift+sy;
  chase(dt,wantX,wantY,wantZ);showGuide(time,moving);
 }
 // Drawn where the player can see it: off screen it waits at the nearest edge (U10).
 // ...and out from behind the HUD that is actually up (Astra 0012): measured when it changes.
 const guideShown={x:0,y:0,z:0,moved:false};let hudSpace=null;
 function showGuide(time,moving){
  hudSpace??=createHudOccupancy({doc,canvas:api.world?.scene?.getEngine?.()?.getRenderingCanvas?.()??null});
  const p=keepOnScreen(api.world?.camera,guide.x,guide.y,guide.z,guideShown,hudSpace,heightAt);
  guide.visual.show(p.x,p.y,p.z,time,moving);
 }
 // The visible light chases its goal with a smooth lag: path rebuilds,
 // corners and mode changes become curves instead of jumps.
 function chase(dt,x,y,z){
  if(!guide.shown){guide.x=x;guide.y=y;guide.z=z;guide.shown=true;return;}
  // At a gallop the walking lag alone would leave the sprite over four metres behind its route point.
  const follow=1-Math.exp(-dt*(api.world.riding?.active?8:3.2));guide.x+=(x-guide.x)*follow;guide.y+=(y-guide.y)*follow;guide.z+=(z-guide.z)*follow;
 }
 // ----- quest markers: ? = quest waiting, ! = report back -----
 let markers=null,markerMap=null,markCount=0,marksChanged=false;
 const mapMarks=[];
 function addMapMark(x,z,glyph){
  const previous=mapMarks[markCount++];
  if(previous&&previous.x===x&&previous.z===z&&previous.glyph===glyph)return;
  mapMarks[markCount-1]={x,z,glyph};marksChanged=true;
 }
 function markFor(id,npc=null){const step=log.step();return step?.type==='talk'&&log.isTarget(id)?(step.turnIn?'!':'?'):(npc?.waves===false?quietMarks:errandMarks).get(id)??null;}
 function updateMarkers(player){
  if(createMarkers&&!markers&&cast.length){try{markers=createMarkers(api.world.scene);}catch(error){console.warn('[MoonForest 0.3] quest markers unavailable',error);createMarkers=null;}}
  markCount=0;marksChanged=markerMap!==mapId;markerMap=mapId;
  for(const member of cast){
   // No quest mark over a head that has a speech bubble on it.
   const glyph=dialogue.open||bubble.member===member?null:markFor(member.npc.id,member.npc);
   if(glyph){
    markers?.set(member.npc.id,glyph,member.x,(api.world.terrain?.heightAt?.(member.x,member.z)??0)+2.55,member.z);
    member.showingQuestMark=true;addMapMark(member.x,member.z,glyph);
   }else if(member.showingQuestMark){
    markers?.set(member.npc.id,null);member.showingQuestMark=false;
   }
  }
  // Goals on another map: mark the way out instead.
  const step=log.step();let away=null;
  if(step?.type==='reach'||step?.type==='defeat')away=step.map;
  else if(step?.type==='talk')for(const id of step.targets){
   if(!log.isTarget(id))continue;
   let present=false;for(const member of cast)if(member.npc.id===id){present=true;break;}
   if(!present&&(away=npcHome(id)?.map))break;
  }
  const exit=away&&away!==mapId?content.ROUTES?.[mapId]?.[away]:null;
  if(exit)addMapMark(exit.x,exit.z,'>');
  // U11 (2026-11-29 player review: no goal on the minimap): a fight on this map is marked where it
  // is fought, or for a hunt at the nearest plains den (the guide light's own choice). The opening
  // fight is beside the player. Written only when the goal moves.
  if(step?.type==='defeat'&&(!step.map||step.map===mapId)&&step.id!=='fight'){
   const den=!step.at&&!step.kind&&mapId==='great-plains'&&player?nearestDen(player,step.quota?openKinds:null):null,goal=step.at??den;
   if(goal)addMapMark(goal.x,goal.z,'*');
  }
  if(marksChanged||mapMarks.length!==markCount){mapMarks.length=markCount;api.setMapMarkers?.(mapMarks.slice());}
  markers?.update(guide.time);
 }
 // The guide light and the quest marks first show in the frame the opening
 // fight ends; their shaders are built behind the prologue or the loading
 // cover instead (CLAUDE.md: first-use preparation happens while hidden).
 // Called behind the prologue and again as play starts (each warm is a no-op
 // once its shaders exist; the dust needs its texture ready, which it is by then).
 function warmStoryVisuals(){
  if(!api.world?.scene)return;
  try{if(createGuide&&!guide.failed){guide.visual??=createGuide(api.world.scene);guide.visual.warm?.();}}catch(error){console.warn('[MoonForest 0.3] guide warm skipped',error);}
  try{if(createMarkers){markers??=createMarkers(api.world.scene);markers.warm?.();}}catch(error){console.warn('[MoonForest 0.3] marker warm skipped',error);}
 }
 // The coin material was prepared at page load under the title's lights; the
 // variant used in play differed and was built in the frame of the first kill
 // (measured 2026-11-20). Prepared again here, behind the prologue or cover.
 function warmLoot(){try{const job=api.world?.goldLootView?.prepare?.();job?.catch?.(()=>{});}catch{/* built on first use instead */}}
 let wagonHorse=null,wagonModel=null,hiddenWagon=null,driverMember=null;
 let wagonMap=null,wagonScene=null,openingCast=null;
 const hiddenWagonMeshes=[];
 function clearWagon(){
  for(const mesh of hiddenWagonMeshes)if(!mesh.isDisposed?.())mesh.isVisible=true;
  hiddenWagonMeshes.length=0;
  wagonHorse?.dispose();wagonHorse=null;wagonModel?.dispose();wagonModel=null;
  wagonMap=null;wagonScene=null;hiddenWagon=null;wagonRig.dispose();
 }
 function clearCast(keepWagon=false){clearCover();if(!keepWagon)clearWagon();endLift();resetDriver();stopRoute();clearBubble();thanks.done=false;driverMember=null;for(const member of cast)member.visual.dispose();cast.length=0;scenery?.dispose();scenery=null;castMap=null;castSettled=null;near=null;setPrompt(null);markers?.clear();markerMap=null;}
 function placeProps(id,signal){
  const props=(content.PROPS??[]).filter(prop=>prop.map===id);
  // The wolf's hiding place: a bush clump on open ground with a clear run to
  // the horse (2026-11-19: it used to start between trees and shake against them).
  const hide=props.some(prop=>prop.id==='v03-opening-wagon')?ambushHide(id):null;
  // The wagon first; then the wolf's cover: copies of the map's own bushes
  // (the placement runtime cannot load a new asset type: its cache is full).
  if(props.length)void Promise.resolve(api.placeProps?.(props)).then(()=>{if(!disposed)poseWagonForStory();}).catch(error=>console.warn('[MoonForest 0.3] story scenery unavailable',error));
  if(hide)placeCover(hide);
  // The driver's wagon has its horse in the shafts.
  const wagon=props.find(prop=>prop.asset==='covered-wagon');
  if(wagon)ensureWagonModels(id,wagon,signal);
 }
 function ensureWagonModels(id,wagon,signal,part){
  const scene=api.world?.scene;
  if(wagon&&scene&&!scene.isDisposed&&typeof scene.addPendingData==='function'){
   if(wagonMap!==id||wagonScene!==scene)clearWagon();
   wagonMap=id;wagonScene=scene;
   const options={scene,wagon,signal,shadows:api.world.shadows??null,heightAt:(x,z)=>api.world.terrain?.heightAt?.(x,z)??0};
   if(!wagonModel&&part!=='horse'){
    const model=wagonModel=createWagonModel(options);
    void model.ready.then(root=>{if(!root&&wagonModel===model){model.dispose();wagonModel=null;}});
   }
   if(!wagonHorse&&part!=='wagon'){
    const horse=wagonHorse=createWagonHorse(options);
    void horse.ready.then(root=>{if(!root&&wagonHorse===horse){horse.dispose();wagonHorse=null;}});
   }
  }
 }
 // NPCS during/absent (2026-11-27): 'quest/step' keys a person is only (during) or not (absent)
 // here for, as Jeffrey at the cave mouth for the M07 report.
 function npcHere(npc){
  if(!npc.during&&!npc.absent)return true;
  const quest=log.quest(),step=log.step(),key=quest&&step?stepKey(quest,step):'';
  return (!npc.during||npc.during.includes(key))&&!npc.absent?.includes(key);
 }
 // Where a person is now (the entry for this step), for the way out to another map.
 function npcHome(id){
  const list=content.NPCS;if(!list)return undefined;
  let first;
  for(let i=0;i<list.length;i++){const npc=list[i];if(npc.id!==id)continue;if(npcHere(npc))return npc;first??=npc;}
  return first;
 }
 function addMember(npc,world,scene,openingSignal){
  const visual=createVisual(scene,npc.visual,{id:npc.id,requireModel:!!openingSignal&&npc.id==='driver'}),spot=findFreeSpot(world.navigation,npc);
  visual.place(spot.x,world.terrain?.heightAt?.(spot.x,spot.z)??0,spot.z,npc.yaw??0);
  // Village folk stroll around their spot and return near home when they drift; the driver stays by his wagon.
  if(!npc.clue&&npc.roam!==false&&npc.id!=='driver')visual.roam?.({radius:npc.roam??3.2,free:(x,z)=>{for(const other of cast){if(other.npc.id===npc.id||other.npc.clue===true)continue;const ox=other.x-x,oz=other.z-z;if(ox*ox+oz*oz<4)return false;}try{return world.navigation?.free?.({x,z},.4)??true;}catch{return true;}},heightAt:(x,z)=>world.terrain?.heightAt?.(x,z)??0,player:()=>api.getPlayer?.()?.position??null});
  const member={npc,visual,x:spot.x,z:spot.z};cast.push(member);return member;
 }
 function walkIn(member,world){
  const {npc,visual}=member,spot={x:member.x,z:member.z};
  if(!visual.walkTo)return;
  const route=walkInRoute(world,spot,api.getPlayer?.()?.position??null);if(!route)return;
  const heightAt=(x,z)=>world.terrain?.heightAt?.(x,z)??0,{start,via}=route;
  visual.place(start.x,heightAt(start.x,start.z),start.z,Math.atan2(spot.x-start.x,spot.z-start.z));
  visual.walkTo(spot.x,spot.z,{yaw:npc.yaw??0,heightAt,speed:WALK_IN.speed,via});
  let distance=0,from=start;for(const p of [...via,spot]){distance+=Math.hypot(p.x-from.x,p.z-from.z);from=p;}
  // A walk that cannot finish (a model that never stands up, a blocked step) ends on the spot.
  // The clock runs once the model stands there (it loads behind the camera).
  const walk=member.walkingIn={spot,left:distance/WALK_IN.speed+6,ready:!visual.settled};member.x=start.x;member.z=start.z;
  void visual.settled?.then(()=>{walk.ready=true;},()=>{walk.ready=true;});
 }
 function walkingIn(member,dt){
  const walk=member.walkingIn;
  if(Math.hypot(member.x-walk.spot.x,member.z-walk.spot.z)<.3){member.walkingIn=null;return;}
  if(!walk.ready||(walk.left-=dt)>0)return;
  member.walkingIn=null;const {x,z}=walk.spot;
  member.visual.place(x,api.world.terrain?.heightAt?.(x,z)??0,z,member.npc.yaw??0);member.x=x;member.z=z;
 }
 function buildCast(id,openingSignal){
  // The prologue may have imported both GLBs already, or still be importing
  // them on a skip. Transfer ownership for this map visit in either case.
  clearCast(wagonMap===id&&wagonScene===api.world?.scene);placeProps(id,openingSignal);
  const world=api.world,scene=world.scene;if(!scene||scene.isDisposed)return;
  for(const npc of content.NPCS){
   if(npc.map!==id||npc.clue&&!log.isTarget(npc.id)||!npcHere(npc))continue;
   try{
    const member=addMember(npc,world,scene,openingSignal);if(npc.id==='driver')driverMember=member;
   }catch(error){console.warn('[MoonForest 0.3] cast member unavailable',npc.id,error);}
  }
  // Decoration only: a failure (or a stand-in scene) never stops the cast.
  scenery?.dispose();scenery=null;try{scenery=createSceneryItems(scene,id,{heightAt:(x,z)=>world.terrain?.heightAt?.(x,z)??0});}catch(error){if(typeof scene?.getUniqueId==='function')console.warn('[MoonForest 0.3] map scenery skipped',error);}
  castMap=id;castSettled=settleCast();
 }
 // Forest clues (NPCS clue, M07): one appears when its step starts waiting on it and goes
 // once it has been looked at. Map-scoped like the rest of the cast (clearCast disposes them).
 function syncClues(){
  const world=api.world,scene=world?.scene;if(!castMap||castMap!==mapId||!scene||scene.isDisposed)return;
  for(const npc of content.NPCS){
   if(!npc.clue&&!npc.during&&!npc.absent||npc.map!==castMap)continue;
   const index=cast.findIndex(member=>member.npc===npc),want=npc.clue?log.isTarget(npc.id):npcHere(npc);
   if(want&&index<0){
    try{const member=addMember(npc,world,scene);if(npc.walkIn)walkIn(member,world);}
    catch(error){console.warn('[MoonForest 0.3] clue unavailable',npc.id,error);}
   }else if(!want&&index>=0){
    const [member]=cast.splice(index,1);if(near===member){near=null;setPrompt(null);}
    if(member.showingQuestMark)markers?.set(npc.id,null);member.visual.dispose();
   }
  }
 }
 function unbindOpening(owner){
  owner.scene.onDisposeObservable?.remove(owner.observer);
  owner.signal?.removeEventListener('abort',owner.cancel);
 }
 function cancelOpeningCast(){
  const owner=openingCast;if(!owner)return;
  openingCast=null;unbindOpening(owner);owner.controller.abort(mapLoadAbortError());
  clearCast();
 }
 function prepareOpeningCast(id,{signal}={}){
  const currentScene=api.world?.scene;
  if(disposed||signal?.aborted||!currentScene||currentScene.isDisposed)return Promise.reject(mapLoadAbortError());
  if(openingCast&&(openingCast.id!==id||openingCast.scene!==currentScene||openingCast.ground!==api.world.ground))cancelOpeningCast();
  const wagon=(content.PROPS??[]).find(prop=>prop.map===id&&prop.asset==='covered-wagon');
  if(!wagon)return Promise.reject(new Error('Opening wagon missing on '+id));
  if(!openingCast){
   const owner=openingCast={id,scene:currentScene,ground:api.world.ground,controller:new AbortController(),ready:new Set()};
   owner.cancel=()=>{if(openingCast===owner)cancelOpeningCast();};
   owner.observer=currentScene.onDisposeObservable?.addOnce(owner.cancel);
   buildCast(id,owner.controller.signal);warmOpening(id);
  }
  const owner=openingCast;
  if(owner.signal!==signal){
   owner.signal?.removeEventListener('abort',owner.cancel);owner.signal=signal;
   signal?.addEventListener('abort',owner.cancel,{once:true});
  }
  if(owner.job)return owner.job;
  if(owner.needsDriver&&driverMember){
   const {npc,x,z}=driverMember;
   driverMember.visual=createVisual(currentScene,npc.visual,{id:npc.id,requireModel:true});
   driverMember.visual.place(x,heightAt(x,z),z,npc.yaw??0);owner.needsDriver=false;
   castSettled=settleCast();
  }
  const lifetime=new MapLoadLifetime({signal:owner.controller.signal,stage:'opening-cast'});
  const checkVisit=()=>{
   lifetime.check();
   if(api.world.scene!==currentScene||currentScene.isDisposed||api.world.ground!==owner.ground||(api.world.mapId&&api.world.mapId!==id)){owner.cancel();throw mapLoadAbortError();}
  };
  const retry=async(name,load)=>{
   if(owner.ready.has(name))return;
   for(let attempt=0;attempt<2;attempt++){
    checkVisit();
    if(await lifetime.wait(load())){owner.ready.add(name);return;}
   }
   throw new Error('Opening '+name+' model unavailable');
  };
  const wagonPart=name=>{
   ensureWagonModels(id,wagon,owner.controller.signal,name);
   return (name==='horse'?wagonHorse:wagonModel)?.ready;
  };
  owner.job=Promise.allSettled([
   retry('wagon',()=>wagonPart('wagon')),retry('horse',()=>wagonPart('horse')),
   retry('driver',()=>driverMember?.visual.ensureModel?.()),
  ]).then(rows=>{
   checkVisit();
   const failed=rows.find(row=>row.status==='rejected');if(failed)throw failed.reason;
   hidePlacedWagon();
  }).catch(error=>{
   owner.job=null;
   // A stalled import can remain pending after the deadline. Abandon that
   // import; a manual retry starts just the missing models in this visit.
   if(openingCast===owner&&lifetime.signal.aborted){
    owner.controller.abort(mapLoadAbortError());owner.controller=new AbortController();
    if(!owner.ready.has('wagon')){wagonModel?.dispose();wagonModel=null;}
    if(!owner.ready.has('horse')){wagonHorse?.dispose();wagonHorse=null;}
    if(!owner.ready.has('driver')&&driverMember){driverMember.visual.dispose();owner.needsDriver=true;}
   }
   throw error;
  }).finally(()=>lifetime.close());
  return owner.job;
 }
 function warmOpening(id){
  warmStoryVisuals();warmLoot();
  try{const player=api.getPlayer()?.position,exit=Object.values(content.ROUTES?.[id]??{})[0];if(player&&exit)api.world.navigation?.path?.(player,exit,GUIDE_PATH_RADIUS);}catch{/* warm-up only */}
  // The guide's road raster (guide-roads.js, a few ms on the plains) is built here, behind the arrival cover.
  try{guideRoadWeight(id)?.(0,0);}catch{/* built on first use instead */}
 }
 // A night at the inn: health and potions back, the journey written down.
 function restAtInn(){api.rest?.();save.touch({});hud.flash(t('hud.rested'));trigger('effect:rest');}
 // rest: false where resting is the menu's own choice (the innkeeper, 2026-11-27): his lines then only talk.
 function runEffects(lines,{rest=true}={}){
  for(const line of lines)for(const effect of line.effects??[]){
   if(effect==='right-wagon')continue;// handled by interact (needs the member)
   if(effect==='rest'){if(rest)restAtInn();continue;}
   // give:<item>:<count> — the speaker hands bag items over (errand materials).
   if(effect.startsWith('give:')){const [,item,count]=effect.split(':'),n=Number(count)||1;if(!replaying&&api.grantItem?.(item,n)){hud.flash(t('errand.received',{items:itemName(item)+' ×'+n}));refreshErrands();}}
  }
 }
 // The smith, the herbalist and the innkeeper ask what the visit is for (service-menu.js).
 async function interact(){
  if(!started||talking||dialogue.open||api.battle.combatCount>0)return false;
  // While the wagon waits, E means push (at the roof side next to the driver).
  if(lift.active)return nearLift(api.getPlayer?.()?.position)?push():false;
  if(!near)return caveGate.turn()||api.world?.treasureInteract?.open?.()===true;
  const member=near,npc=member.npc.id,menu=SERVICE_MENUS[npc];
  const services=!!(dialogue.choose&&menu&&(api.openTownShop||menu.every(id=>STORY_SERVICES.includes(id))));
  const restInMenu=services&&menu.includes('rest');
  const script=()=>{
   const questLine=log.dialogueFor(npc),errand=questLine?null:errandTalk(npc,{withWaves:member.npc.waves!==false});
   // The first meeting in a save is a reunion (NPCS greet, 2026-11-27): it comes once,
   // before the quest or errand line when there is one (service folk hear it before their menu).
   const greeting=content.REUNIONS!==false&&!greeted.has(npc)&&!member.npc.clue&&!services?content.DIALOGUES[member.npc.greet]:null;
   const main=content.DIALOGUES[questLine??errand?.dialogue];
   return {questLine,errand,lines:main&&greeting?[...greeting,...main]:main??greeting??content.DIALOGUES[member.npc.idle]};
  };
  if(!services&&!script().lines)return false;
  if(member===driverMember){thanks.done=true;if(route.member===member)stopRoute();}
  let stage=null;
  // before: lines said first in the same window (a service NPC's reunion ahead of a waiting quest line).
  async function converse(before=null){
   const {questLine,errand,lines:own}=script();
   if(!own)return null;
   const lines=before?[...before,...own]:own;
   // Quest conversations leave their stages in the run trail (boot: only while
   // frame diagnostics are on; Astra #211, an iPhone page died after the M05
   // youth): asked, first line shown, closed, then reward/saved from emit().
   stage=questLine&&stageMark?'talk:'+log.quest()?.id+'/'+log.step()?.id:null;
   if(stage)stageMark(stage);
   const playing=dialogue.play(lines);if(stage&&dialogue.open)stageMark(stage+':line1');
   if(questLine?.startsWith('journal-')&&dialogue.open)onScene?.(questLine);
   const played=await playing;if(stage)stageMark(stage+(played?':end':':cancel'));
   if(played&&!disposed){
    runEffects(played,{rest:!restInMenu});
    // Setting the wagon up: the step completes when it stands again (updateLift).
    const heave=played.some(line=>line.effects?.includes('right-wagon'));
    const ending=questLine&&!replaying&&log.quest()?.choice&&log.step()===log.quest().steps.at(-1)?log.quest():null;
    if(ending)await pickReward(ending);
    if(disposed)return;
    if(heave&&startLift(member)){}else if(questLine)emit({type:'talk',npc:member.npc.id});
    if(!member.npc.clue)markGreeted(npc);afterErrandTalk(errand,npc);
    // The horse (2026-11-30, user): the foster father kept the foal she left behind and hands it over at
    // the first visit (M10); after that, a talk with him gives it to a record that has none yet.
    if(member.npc.id==='foster-father'&&(questLine==='instructor-call'||log.isDone('M10')&&api.ownsMount?.()===false))api.offerMount?.();
   }
   return played;
  }
  talking=true;setPrompt(null);api.input.setSuspended(true);
  member.visual.talk?.(true,()=>api.getPlayer?.()?.position??null);api.viewPartner?.(member.visual.position??null);
  try{
   if(!services)await converse();
   else{
   const reunion=content.REUNIONS!==false&&!greeted.has(npc)?content.DIALOGUES[member.npc.greet]:null;
   // A quest line waiting at the first meeting follows the reunion in the same window, with no
   // menu between (2026-11-30, user: the innkeeper's hello, then 대화하기 again, then the M01 talk).
   const straight=!!(reunion&&script().questLine);
   if(straight)await converse(reunion);
   else if(!reunion||await dialogue.play(reunion))for(let after=null;!disposed;){
    markGreeted(npc);
    const waiting=script();
    // The same window as any talk: the speaker's art, one greeting line, the choices below it.
    const hello=content.DIALOGUES[member.npc.menu]?.[0];
    // Back from a talk, the next entry is highlighted, not the talk again: pressing E through the
    // lines no longer replays the same chat (checklist U22, 2026-11-29).
    const options=serviceMenu(npc,waiting.questLine||waiting.errand),at=after?options.findIndex(option=>option.id===after):-1;
    const choice=await dialogue.choose(options,{who:hello?.who??member.npc.name,line:hello?.text??null,selected:at>=0?at+1:0});
    if(disposed||!choice||choice==='leave')break;
    after=choice;
    if(choice==='talk'){
     const played=await converse();
     // A making errand taken or under way here goes straight to the bench or the brew, and its hand-in
     // follows in the same visit (2026-12-08, user: no talking again for every crafting quest).
     const job=played&&!disposed&&!waiting.questLine?serviceJob(npc):null;
     if(job){
      await api.openTownShop(npc,job);
      if(!disposed&&api.world.mapId===member.npc.map&&errands.waitingOn(npc))await converse();
      break;
     }
     if(!played||waiting.questLine||waiting.errand)break;
    }
    else if(choice==='rest'){restAtInn();break;}
    // Closing a shop or the forge ends the visit; no second "end the talk" (U23).
    else{
     let next=choice==='forge'?'smithing':await api.openTownShop(npc,choice);
     while(next==='smithing'&&npc==='smith'&&!disposed&&api.world.mapId===member.npc.map){
      const action=await dialogue.choose(smithingMenu(),{who:hello?.who??member.npc.name,line:t('talk.smithingPrompt')});
      if(disposed||!action||action==='leave')break;
      next=await api.openTownShop(npc,action);
     }
     if(!disposed&&api.world.mapId===member.npc.map&&errands.waitingOn(npc))await converse();
     break;
    }
   }
   }
  }finally{talking=false;member.visual.talk?.(false);api.viewPartner?.(null);if(!disposed)api.input.setSuspended(false);}
  if(stage&&!disposed)stageMark('play');
  return true;
 }
 // ----- opening scene (2026-11-19 second rework, user storyboard; shots again 2026-12-03, user) -----
 // Played once as the prologue fades out, as shots on the live scene (no
 // extra loop; input suspended, the wolf held by the tutorial):
 //  0. high over the Great Plains, coming down on the wagon and holding half way
 //  1. through the wagon's back: the warrior nodding off in the bed ("z z Z")
 //  2. the driver from the front, reins in hand; he stiffens ("…응?")
 //  3. close on the wolf waiting in the bushes
 //  4. it breaks out, runs at the horse and springs: the horse rears and screams under the bite
 //  5. the warrior jerks awake in the bed
 //  6. wide: the horse goes down, the driver is thrown clear ahead and the wagon goes over
 //  7. the warrior is on his feet by the wreck and rolls in between
 //  8. the camera settles behind him: the fight starts with horse and wagon down
 // Without the wagon and horse models (tests, a failed load) the shots still run.
 // 2026-12-03 (user): the wolf sprang 2 m short of the horse and the horse reared on its own; the driver
 // crossed the falling canopy. The spring now lands on the horse when it rears (bite), and the driver
 // leaves the bench (throw) before the wagon tips (tipStart), forward first.
 const SCENE=Object.freeze({plainsDown:2.6,sleepShot:5.6,driverShot:8.8,tense:10.1,wolfShot:11.2,attack:13.0,pounce:14.2,bite:14.75,joltShot:15.6,crash:16.4,throw:16.45,tipStart:16.8,tipSeconds:.65,heroShot:18.2,rollAt:18.3,settle:20.0,end:21.6});
 const SHOT_STARTS=Object.freeze([SCENE.sleepShot,SCENE.driverShot,SCENE.wolfShot,SCENE.attack,SCENE.joltShot,SCENE.crash,SCENE.heroShot,SCENE.settle]);
 const RIDE=(()=>{const speed=.85,ease=2.2,stop=SCENE.attack;return Object.freeze({speed,ease,stop,length:speed*(stop-ease/2)});})();
 // In time order. line: index into DIALOGUES['ambush-scene'].
 const SCENE_LINES=Object.freeze([{at:SCENE.tense+.05,line:5},{at:SCENE.attack+.1,line:2},{at:SCENE.bite+.05,line:0},{at:SCENE.joltShot+.05,line:1},{at:SCENE.crash+.9,line:3},{at:SCENE.heroShot+1.1,line:4}]);
 // Nodding off: the head sinks slowly and comes up with a start, NOD seconds a nod; "z z Z" over him.
 // 2026-12-08 (user, twice): "..zzZZ" is one floating word from his nose each time his head drops, two in
// all (it had been a bubble over his head, then four words beside his hair).
const NOD=1.6,SNORES=Object.freeze([0,1].map(nod=>SCENE.sleepShot+(nod+.3)*NOD));
 const faces=new WeakMap(),facePoint=new Vector3(),faceScreen=new Vector3();
 // A word at his face on screen: the rig's own face marker (headfront), a little up for lift > 0.
 function puffAtFace(root,text,lift=0,seconds=1.1){
  const bscene=api.world?.scene,engine=bscene?.getEngine?.(),camera=api.world?.camera;if(!root||!engine||!camera?.globalPosition||!bscene.getTransformMatrix)return;
  let face=faces.get(root);
  if(face===undefined){
   const nodes=root.getDescendants?.(false)??[];
   face=nodes.find(node=>node.name==='headfront')??nodes.find(node=>node.name==='mixamorig:Head'||node.name.endsWith(':Head'))??null;faces.set(root,face);
  }
  if(face&&!face.isDisposed?.()){face.computeWorldMatrix(true);facePoint.copyFrom(face.getAbsolutePosition());}
  else{const at=root.position;facePoint.set(at.x,heightAt(at.x,at.z)+1.05,at.z);}
  facePoint.y+=lift;
  const eye=camera.globalPosition,look=camera.target;
  if((facePoint.x-eye.x)*(look.x-eye.x)+(facePoint.y-eye.y)*(look.y-eye.y)+(facePoint.z-eye.z)*(look.z-eye.z)<=0)return;
  Vector3.TransformCoordinatesToRef(facePoint,bscene.getTransformMatrix(),faceScreen);
  const scale=engine.getHardwareScalingLevel(),width=engine.getRenderWidth()*scale,height=engine.getRenderHeight()*scale;
  hud.puff?.(text,(faceScreen.x*.5+.5)*width,(1-(faceScreen.y*.5+.5))*height,{seconds});
 }
 // The wagon falls to its left, away from the road side where the driver and
 // the warrior end up; the wolf comes from the right.
 const WAGON_FALL=-1,WOLF_SIDE=1;
 const scene={active:false,pending:false,time:0,beat:0,shot:-1,driver:null,wolf:null,points:null,rolled:false,rollWindow:false,radius:0,beta:0,focus:{x:0,y:0,z:0,snap:true},cameraFocus:null,hidden:null,shake:0};
 const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 const heightAt=(x,z)=>api.world.terrain?.heightAt?.(x,z)??0;
 const alphaFrom=(from,to)=>Math.atan2(from.z-to.z,from.x-to.x);// camera on `from`'s side looking at `to`
 function freeNear(point){const nav=api.world.navigation;try{return nav?.free?.(point,.6)?point:nav?.findFree?.(point,.6)??point;}catch{return point;}}
 // The story wagon's prop on this map (read many times a frame in the opening): looked up again only
 // when the map or the chapter's PROPS list changes (the rows are chapter data, never edited).
 let wagonProps=null,wagonPropsMap=null,wagonProp=null;
 const openingWagon=()=>{
  const list=content.PROPS??NO_ROWS,map=api.world?.mapId??mapId;
  if(list!==wagonProps||map!==wagonPropsMap){
   let found=null;for(let i=0;i<list.length;i++){const prop=list[i];if(prop.asset==='covered-wagon'&&prop.map===map){found=prop;break;}}
   wagonProps=list;wagonPropsMap=map;wagonProp=found;
  }
  return wagonProp;
 };
 // This map's props for the final shot's camera (clearAlpha reads them): filtered once per map and PROPS list.
 let shotProps=null,shotPropsMap=null,shotPropsList=NO_ROWS;
 function propsOnMap(map){
  const list=content.PROPS??NO_ROWS;
  if(list!==shotProps||map!==shotPropsMap){const rows=[];for(let i=0;i<list.length;i++)if(list[i].map===map)rows.push(list[i]);shotProps=list;shotPropsMap=map;shotPropsList=rows;}
  return shotPropsList;
 }
 const wagonRig=createWagonRig({getRoot:()=>wagonModel?.root??null,getContact:()=>wagonModel?.contact??null,heightAt:(x,z)=>heightAt(x,z)});
 // The map's placed wagon stays for collision; the shafted story wagon is drawn instead.
 function hidePlacedWagon(){
  if(!wagonModel?.root)return;
  const id=openingWagon()?.id;if(!id)return;
  const record=api.world?.authoredPlacements?.records?.get?.(id);if(!record||record===hiddenWagon)return;
  for(const mesh of record.meshes??[])if(mesh.isVisible){mesh.isVisible=false;hiddenWagonMeshes.push(mesh);}
  hiddenWagon=record;
 }
 // The horse: gallops on the ride, rears at the wolf, stays nervous while the
 // wagon is down, calm again once it stands.
 // Outside the scene: down while the wagon is, then up on its feet and calm.
 const horseState={down:false,rising:0};
 function horseMotion(dt=0){
  if(!wagonHorse||scene.active)return;
  if(wagonDown()){horseState.down=true;horseState.rising=0;wagonHorse.play('Horse_Down');return;}
  if(horseState.down){horseState.down=false;horseState.rising=4.4;wagonHorse.play('Horse_GetUp');}
  if(horseState.rising>0){horseState.rising-=dt;if(horseState.rising>0)return;}
  wagonHorse.play('Horse_Idle');
 }
 // The shafts go down with the horse and come back up as it stands
 // (2026-11-20, user: they hung in the air over the fallen horse).
 const SHAFTS_FALL=Object.freeze({after:.1,seconds:1.1}),SHAFTS_RISE=Object.freeze({after:.9,seconds:1.6,clip:4.4});
 function shaftDrop(){
  if(scene.active)return ease((scene.time-SCENE.tipStart-SHAFTS_FALL.after)/SHAFTS_FALL.seconds);
  if(wagonDown()||horseState.down)return 1;
  if(horseState.rising>0)return 1-ease((SHAFTS_RISE.clip-horseState.rising-SHAFTS_RISE.after)/SHAFTS_RISE.seconds);
  return 0;
 }
 function shaftMotion(){wagonModel?.dropShafts(shaftDrop(),wagonRig.tip,WAGON_FALL);}
 // The wagon lies on its side from the ambush until the driver and the
 // warrior set it back up (M00 fight / wagon steps), also after a reload.
 const wagonDown=()=>{if(log.quest()?.id!=='M00')return false;const id=log.step()?.id;return id==='fight'||id==='wagon';};
 // Searched once per map visit from the walkable map: ahead of the wagon on the
 // wolf's side, open around it, and a straight walkable line to the horse.
 // Sized like the map's own bushes (2026-11-20, user: still far too big, over
 // the firewood and the handcart). Measured in the game: the map's bush roots
 // are scaled 0.23-0.31 (placement scale x 0.33, 1.3-2.2 m across) while these
 // were made at 0.9-1.0, 6-7 m across and 4 m tall. `scale` is a placement
 // scale now, a little over the map's largest so a wolf fits behind one.
 const AMBUSH_BUSHES=Object.freeze([{dx:0,df:.35,yaw:.4,scale:1.15},{dx:1.25,df:-.25,yaw:2.1,scale:.95},{dx:-1.2,df:-.1,yaw:4.0,scale:1.05}]);
 let coverNodes=[];const cover=[];
 function clearCover(){for(const node of coverNodes)try{node.dispose(false,false);}catch{}coverNodes=[];cover.length=0;}
 // The cover fades like the map's trees when it stands between the camera and
 // the player (or the scene's subject), checked every 0.1 s.
 const COVER_SEEN=.15,coverAim={x:0,y:0,z:0};let coverCheck=0;
 function updateCover(dt){
  if(!cover.length)return;
  const camera=api.world?.camera,eye=camera?.globalPosition;if(!eye)return;
  coverCheck-=dt;
  if(coverCheck<=0){
   coverCheck=.1;
   const subject=scene.active?scene.cameraFocus:null,player=api.getPlayer?.()?.position;
   if(subject){coverAim.x=subject.x;coverAim.y=subject.y;coverAim.z=subject.z;}else if(player){coverAim.x=player.x;coverAim.y=player.y+1;coverAim.z=player.z;}else return;
   for(const bush of cover)bush.target=blocksView(eye,coverAim,bush.min,bush.max,0)?COVER_SEEN:1;
  }
  const step=Math.min(dt,.1)*4;
  for(const bush of cover){
   if(bush.coverage===bush.target)continue;
   bush.coverage+=Math.sign(bush.target-bush.coverage)*Math.min(step,Math.abs(bush.target-bush.coverage));
   for(const mesh of bush.meshes)mesh.instancedBuffers.treeCoverage=bush.coverage;
  }
 }
 let coverAt=null;
 function placeCover(hide){
  clearCover();coverAt=hide;
  const bushes=(api.world?.villageRenderRecords??[]).filter(row=>row.placement?.asset==='bush'&&row.root&&!row.root.isDisposed?.());
  const template=bushes.find(row=>row.root.isEnabled())??bushes[0];
  const scene=api.world?.scene;if(!template||!scene)return;
  // Plain instances of the bush's own source meshes (createInstance carries the
  // source's instanced buffers such as treeCoverage). instantiateHierarchy made
  // instances without them and the shared draw read null: the frame loop
  // stopped (2026-11-19, measured on the deploy).
  template.root.computeWorldMatrix(true);const inverse=template.root.getWorldMatrix().clone().invert();
  const parts=[];
  for(const mesh of template.meshes??[]){
   const source=mesh.sourceMesh??null;if(!source||source.isDisposed?.())continue;
   mesh.computeWorldMatrix(true);parts.push({source,local:mesh.getWorldMatrix().multiply(inverse)});
  }
  if(!parts.length)return;
  // The map scales a bush's root by its placement scale times the model's own unit.
  const unit=(template.root.scaling.x||1)/(template.placement?.scale||1);
  // Off the props around the hide (firewood, handcart): the first clear spot, stepping away from the driver.
  const nav=api.world?.navigation,clear=(x,z)=>{try{return nav?.free?nav.free({x,z},.9):true;}catch{return true;}};
  for(const [i,bush] of AMBUSH_BUSHES.entries()){
   try{
    const R=hide.coverR??hide.r,F=hide.coverF??hide.f;let x=hide.x+bush.dx*R.x+bush.df*F.x,z=hide.z+bush.dx*R.z+bush.df*F.z;
    if(!clear(x,z))search:for(const back of [.5,1,1.5,2])for(const side of [0,.7,-.7]){const cx=x+F.x*back+R.x*side,cz=z+F.z*back+R.z*side;if(clear(cx,cz)){x=cx;z=cz;break search;}}
    const root=new TransformNode('v03-ambush-bush-'+i,scene);root.position.set(x,heightAt(x,z),z);root.rotation.y=bush.yaw;root.scaling.setAll(bush.scale*unit);const meshes=[];
    for(const part of parts){
     const instance=part.source.createInstance('v03-ambush-bush-'+i+'-'+part.source.name);
     if(part.source.instancedBuffers)for(const key of Object.keys(part.source.instancedBuffers))instance.instancedBuffers[key]=key==='treeCoverage'?1:part.source.instancedBuffers[key];
     instance.parent=root;part.local.decompose(instance.scaling,instance.rotationQuaternion??=new Quaternion(),instance.position);
     instance.isPickable=false;meshes.push(instance);
    }
    root.computeWorldMatrix(true);for(const node of root.getDescendants()){node.computeWorldMatrix?.(true);node.freezeWorldMatrix?.();}root.freezeWorldMatrix();
    coverNodes.push(root);
    const min={x:Infinity,y:Infinity,z:Infinity},max={x:-Infinity,y:-Infinity,z:-Infinity};
    for(const mesh of meshes){const box=mesh.getBoundingInfo().boundingBox;for(const k of ['x','y','z']){min[k]=Math.min(min[k],box.minimumWorld[k]);max[k]=Math.max(max[k],box.maximumWorld[k]);}}
    if(meshes.length&&Number.isFinite(min.x))cover.push({meshes,min,max,coverage:1,target:1});
   }catch(error){console.warn('[MoonForest 0.3] ambush cover',error);break;}
  }
 }
 let hideCache=null;
 // Behind the roadside firewood as the driver sees it (2026-11-19, user), with a
 // way out round the side nearer the horse. Falls back to open grass ahead.
 function ambushHide(id){
  const prop=(content.PROPS??[]).find(row=>row.asset==='covered-wagon'&&row.map===id);if(!prop)return null;
  if(hideCache?.map===id)return hideCache.spot;
  const nav=api.world?.navigation,free=(x,z,radius)=>{try{return nav?.free?nav.free({x,z},radius):true;}catch{return true;}};
  const yaw=prop.yaw??0,f={x:Math.sin(yaw),z:Math.cos(yaw)},r={x:Math.cos(yaw),z:-Math.sin(yaw)};
  const H={x:prop.x+f.x*3.55,z:prop.z+f.z*3.55},charge={x:H.x+r.x*WOLF_SIDE*4.2,z:H.z+r.z*WOLF_SIDE*4.2};
  const driver=(content.NPCS??[]).find(npc=>npc.id==='driver'&&npc.map===id),from=driver?{x:driver.x,z:driver.z}:{x:prop.x,z:prop.z};
  let wood=null,best=26*26;
  for(const row of api.world?.villageRenderRecords??[]){const p=row.placement;if(p?.asset!=='firewood')continue;const dx=p.x-prop.x,dz=p.z-prop.z,d=dx*dx+dz*dz;if(d<best){best=d;wood=p;}}
  let spot=null;
  if(wood){
   const dx=wood.x-from.x,dz=wood.z-from.z,length=Math.hypot(dx,dz)||1,ux=dx/length,uz=dz/length,px=-uz,pz=ux;
   const a={x:wood.x+px*2.3,z:wood.z+pz*2.3},b={x:wood.x-px*2.3,z:wood.z-pz*2.3};
   const out=Math.hypot(a.x-H.x,a.z-H.z)<Math.hypot(b.x-H.x,b.z-H.z)?a:b;
   for(const back of [2.3,2.7,1.9,3.1]){const x=wood.x+ux*back,z=wood.z+uz*back;if(free(x,z,.9)){spot={x,z,f,r,charge,out,coverF:{x:ux,z:uz},coverR:{x:px,z:pz}};break;}}
   if(spot){hideCache={map:id,spot};return spot;}
  }
  search:for(const ahead of [10,12,8,14])for(const side of [10,9,11,8,12,7]){
   const x=prop.x+f.x*ahead+r.x*WOLF_SIDE*side,z=prop.z+f.z*ahead+r.z*WOLF_SIDE*side;
   if(!free(x,z,1.6))continue;
   const dx=charge.x-x,dz=charge.z-z,length=Math.hypot(dx,dz);let clear=true;
   for(let d=.5;d<length;d+=.5)if(!free(x+dx*d/length,z+dz*d/length,.55)){clear=false;break;}
   if(clear){spot={x,z,f,r,charge};break search;}
  }
  // Not cached: the firewood may only be streamed in later this visit.
  return spot;
 }
 function poseWagonForStory(){if(!scene.active&&!scene.pending&&!lift.active&&wagonDown()&&!wagonRig.holds(1))wagonRig.pose({along:0,tip:1,side:WAGON_FALL},{rest:true});}
 // One clip per shot, on the scene's own clock: the snarl and watch, the charge
 // run, then watching the warrior who now stands between them.
 // A story-driven wolf's gait from its real travel speed v (m/s), with the clip's own rate, so the paws keep
 // to the ground (2026-12-08, user: it walked on the spot and slid). The run clip covers its runSourceSpeed
 // (model units/s) at 1x, as the wolf's own brain plays it (wolf-v02-spec.js). The walk clip's paws slide
 // back about 0.19 of that (measured on the gray wolf's Wolf_Walk_R5 and Wolf_Run_R5 stance phases: ~0.47
 // and ~2.6 model units/s; an estimate from paw tracks, not a tuned value).
 const WOLF_WALK_SHARE=.19;
 const wolfRunSpeed=foe=>(foe?.brain?.gait?.runSourceSpeed??2.18)*(foe?.brain?.modelScale??1.35);
 function wolfGait(foe,v){
  const run=wolfRunSpeed(foe),walk=run*WOLF_WALK_SHARE;
  // Stationary ambush wait holds the planted four-paw stance ('stand') instead of 'watch'
  // (Circle_Watch_R5 has circular root travel that made the wolf walk and slide in place).
  if(!(v>.05)){scene.wolfGait='stand';scene.wolfRate=1;return;}
  if(v<walk*1.7){scene.wolfGait='walk';scene.wolfRate=Math.max(.35,Math.min(1.7,v/walk));return;}
  scene.wolfGait='run';scene.wolfRate=Math.max(.35,Math.min(2.4,v/run));
 }
 // 2026-12-08 (user video: the wolf still walked on the spot and slid). Measured on the model: its 'watch'
 // clip (Circle_Watch_R5) is a slow prowl round a 2.1 m circle carried by the root node, and the bite clips
 // travel with the root too. The wolf's own update cancels that root travel every frame (alignPose); the
 // story hold did not, so a waiting wolf crept on the spot and a strike slid forward and snapped back.
 // Now: every story gait but the opening's own two (feed, watch: their root travel is the motion) is
 // aligned, and a wolf that waits stands ('stand': one frame of the prowl with all four paws down; held
 // still, because even a tenth of a second of that clip to either side slides a paw 4 to 7 cm).
 const WOLF_STAND=2,WOLF_FLINCH='Hit_Cower_R5';
 const holdTurn=new Quaternion(),holdOffset=new Vector3();
 function holdWolf(foe){
  const animator=foe.animator,clips=foe.config?.animations??{};if(!animator)return;
  let clip=null,clock=0,aligned=false;
  foe.storyHold=dt=>{
   // Gait chosen by updateScene from the wolf's real travel speed, so the feet
   // never walk or run on the spot.
   const gait=scene.wolfGait,watch=clips.watch??'Circle_Watch_R5';
   const want=gait==='feed'?(clips.feed??'Pin_Throat_Bite_R5'):gait==='lunge'?(clips.lunge??'Run_Dodge_Lunge_R5'):gait==='snap'?(animator.durations?.[WOLF_V02_SNAP]?WOLF_V02_SNAP:clips.lunge??'Run_Dodge_Lunge_R5'):gait==='run'?(clips.run??'Wolf_Run_R5'):gait==='walk'?(clips.walk??'Wolf_Walk_R5'):gait==='flinch'&&animator.durations?.[WOLF_FLINCH]?WOLF_FLINCH:watch;
   const stand=gait==='stand'||(gait==='flinch'&&want===watch),key=want+(stand?'/stand':'');
   if(key!==clip){clip=key;clock=0;}
   clock+=dt*(scene.wolfRate??1);const length=animator.durations?.[want]??1;
   // The run loops the gallop keys only (the glTF repeats its first frame: the brain skips it too).
   const run=foe.brain?.gait,loop=want===(clips.run??'Wolf_Run_R5')&&run?.runSourceDuration>0;
   // A strike or a flinch plays once and holds its end.
   const at=stand?WOLF_STAND:gait==='lunge'||gait==='snap'||gait==='flinch'?Math.min(clock,length-.02):loop?Math.min(length,run.runSourceStart+clock%run.runSourceDuration):clock%length;
   animator.transition(want,{clipTime:at,actionId:'story-'+key,blendDuration:.18});animator.update(dt);
   // The same cancel as WolfEncounter.alignPose, without the fight's procedural layers (they read the
   // brain's state, which a held wolf does not advance).
   const root=animator.root,q=root?.rotationQuaternion,carrier=foe.carrier;
   if(gait!=='feed'&&gait!=='watch'&&q&&carrier?.position){
    Quaternion.RotationYawPitchRollToRef(-Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),0,0,holdTurn);
    (carrier.rotationQuaternion??=Quaternion.Identity()).copyFrom(holdTurn);
    holdOffset.set(-root.position.x,0,-root.position.z);holdOffset.rotateByQuaternionToRef(holdTurn,holdOffset);carrier.position.copyFrom(holdOffset);
    foe.actor?.computeWorldMatrix?.(true);carrier.computeWorldMatrix?.(true);animator.ensurePoseCurrent?.();aligned=true;
   }
   else if(aligned){aligned=false;const carrier=foe.carrier;if(carrier){carrier.position?.set(0,0,0);carrier.rotationQuaternion?.set(0,0,0,1);}}
  };
 }
 function releaseWolf(foe){
  if(foe)foe.storyTell=null;
  if(!foe?.storyHold)return;foe.storyHold=null;
  const brain=foe.brain;
  // It charged and stands facing the warrior: never fall back to the lying
  // rest it was summoned in (it used to lie down, then get up again).
  if(brain&&/_Lie_|Rise_From_Lie/.test(brain.state??'')&&typeof brain.start==='function'){brain.start('Circle_Watch_R5','idle');brain.behavior='observe';brain.observation=Math.max(brain.observation??0,.6);}
  if(brain&&foe.animator)foe.animator.transition(brain.state,{clipTime:brain.time??0,actionId:brain.serial,blendDuration:.25});
 }
 function showPlayer(on){
  const root=api.getPlayer?.();if(!root?.setEnabled)return;
  if(!on){if(scene.hidden===null){scene.hidden=root.isEnabled?.()!==false;root.setEnabled(false);}return;}
  if(scene.hidden!==null){root.setEnabled(scene.hidden);scene.hidden=null;}
 }
 function beginAmbushScene(){
  const player=api.getPlayer()?.position,camera=api.world.camera,lines=content.DIALOGUES['ambush-scene'];
  const foe=(api.battle.encounters??[]).find(row=>row.active&&row.brain?.hp>0),member=cast.find(row=>row.npc.id==='driver');
  if(!player||!camera||!foe||!lines||!member)return false;
  const prop=openingWagon(),S=prop?{x:prop.x,z:prop.z}:{x:member.x,z:member.z},yaw=prop?.yaw??(member.npc.yaw??0);
  const f={x:Math.sin(yaw),z:Math.cos(yaw)},r={x:Math.cos(yaw),z:-Math.sin(yaw)};
  const H={x:S.x+f.x*3.55,z:S.z+f.z*3.55},D={x:member.x,z:member.z};
  const hide=ambushHide(api.world?.mapId??mapId);
  if(hide&&hide!==coverAt)placeCover(hide);
  const far=hide?{x:hide.x,z:hide.z}:freeNear({x:S.x+f.x*13+r.x*WOLF_SIDE*13,z:S.z+f.z*13+r.z*WOLF_SIDE*13});
  const out=hide?.out??far;
  // It springs at the horse's flank on its side of the road.
  const charge={x:H.x+r.x*WOLF_SIDE*2.2,z:H.z+r.z*WOLF_SIDE*2.2};
  // The warrior is thrown out behind the wagon and rolls clear of it, well
  // back from the wolf, which stays on the horse (2026-11-20, user).
  const emerge={x:S.x-f.x*3.3+r.x*WAGON_FALL,z:S.z-f.z*3.3+r.z*WAGON_FALL};
  const guard=freeNear({x:S.x-f.x*4.6+r.x*WOLF_SIDE*2.6,z:S.z-f.z*4.6+r.z*WOLF_SIDE*2.6});
  const at=feedSpot(),feed=at?{x:at.x,z:at.z}:charge,bite=at?{x:biteAt.x,z:biteAt.z}:H;
  resetDriver();
  foe.actor.position.x=far.x;foe.actor.position.z=far.z;foe.actor.position.y=heightAt(far.x,far.z);
  if(foe.actor.rotation)foe.actor.rotation.y=Math.atan2(out.x-far.x,out.z-far.z);
  scene.driver=member;scene.wolf=foe;scene.points={S,H,D,far,out,charge,guard,emerge,feed,bite,f,r,yaw,start:{x:player.x,z:player.z}};
  scene.wolfAt={x:far.x,z:far.z};scene.wolfYaw=null;scene.wolfSpeed=0;scene.wolfGait='stand';scene.wolfRate=1;scene.wolfOut=false;
  holdWolf(foe);
  // The shots need a longer arm than play allows; restored at the end.
  scene.upper=camera.upperRadiusLimit;camera.upperRadiusLimit=Math.max(camera.upperRadiusLimit??0,80);
  Object.assign(scene,{active:true,time:0,beat:0,shot:-1,rolled:false,rollWindow:false,radius:camera.radius,beta:camera.beta,shake:0,thrown:false,placed:false,landed:false,sleeping:true,doze:1,horse:null,snore:0,ride:null,inside:null,woke:false,tensed:false,bitten:false});
  // The warrior sleeps in the wagon bed (held off the ground by holdsPlayer).
  showPlayer(true);startSleepPose();
  api.input.setSuspended(true);
  return true;
 }
 // Camera at an eye point looking at a target point (both in world units).
 function frameEye(ex,ey,ez,tx,ty,tz){
  const camera=api.world.camera,dx=ex-tx,dy=ey-ty,dz=ez-tz,radius=Math.max(.3,Math.hypot(dx,dy,dz));
  scene.focus.x=tx;scene.focus.y=ty;scene.focus.z=tz;scene.cameraFocus=scene.focus;
  camera.alpha=Math.atan2(dz,dx);camera.beta=Math.acos(Math.max(-1,Math.min(1,dy/radius)));camera.radius=radius;
 }
 function frame(target,height,alpha,radius,beta){
  const camera=api.world.camera;
  scene.focus.x=target.x;scene.focus.z=target.z;scene.focus.y=heightAt(target.x,target.z)+height;scene.cameraFocus=scene.focus;
  camera.alpha=alpha;camera.beta=beta;camera.radius=Math.max(camera.lowerRadiusLimit??1,radius);
 }
 // Metres the wagon still has to roll before it stops where the wolf strikes.
 // The ride (2026-11-30, user: the horse's legs did not match the ground it covered, the wheels never
 // turned): the wagon rolls at an even walk and eases to a stop as the wolf strikes (it used to roll on
 // 1.2 m under the rearing horse, 14 m in all at a speed the walk clip's hooves covered at a third).
 // rideAlong: metres still to go before the stop; rideSpeed: metres per second.
 function rideAlong(now){const left=RIDE.stop-now;return left<=0?0:left>=RIDE.ease?RIDE.speed*(left-RIDE.ease/2):RIDE.speed*left*left/(2*RIDE.ease);}
 function rideSpeed(now){const left=RIDE.stop-now;return left<=0?0:RIDE.speed*Math.min(1,left/RIDE.ease);}
 // The eyes-opening veil (one CSS animation, removed with the scene).
 function wakeVeil(on){
  if(!on){scene.veil?.remove();scene.veil=null;return;}
  if(scene.veil||typeof document==='undefined')return;
  const veil=document.createElement('div');veil.className='v03-wake-veil';veil.setAttribute('aria-hidden','true');document.body.append(veil);scene.veil=veil;
 }
 // Seated in the bed (2026-11-20, user: lying with sword and shield looked odd):
 // back to the tailgate, facing the bench, legs out along the boards, dozing
 // with the head down, unarmed. The limbs are set by sit-pose.js each frame
 // after the animation (the model has no sitting clip). The sword and shield
 // (and their outline shells) are hidden while he sits and come back with him.
 const sitPoses=new WeakMap();
 // The bed's floor, measured in the game by a ray on the wagon model.
 const BED=1.01,SEAT_BACK=1.05,SEAT_HIPS=.13;
 const ARMS=/^(Golden_Oathblade|Bunnyguard_Shield)( \/|$)/;
 function hideArms(root,hide){
  if(hide){scene.arms=[];for(const mesh of root.getChildMeshes?.(false)??[])if(ARMS.test(mesh.name)&&mesh.isEnabled(false)){mesh.setEnabled(false);scene.arms.push(mesh);}}
  else{for(const mesh of scene.arms??[])if(!mesh.isDisposed?.())mesh.setEnabled(true);scene.arms=null;}
 }
 function startSleepPose(){
  const root=api.getPlayer?.(),bscene=api.world?.scene;if(!root||!bscene)return;
  let pose=sitPoses.get(root);if(!pose){try{pose=createSitPose(root);}catch(error){console.warn('[MoonForest 0.3] sit pose skipped',error);return;}sitPoses.set(root,pose);}
  hideArms(root,true);
  scene.sleepWeight=1;scene.doze=1;scene.hipsAbove=0;scene.sleepObserver=bscene.onBeforeRenderObservable.add(()=>{if(scene.active&&scene.sleeping){pose.apply(scene.sleepWeight,scene.doze);scene.hipsAbove=pose.hipsAbove();}});scene.sleepScene=bscene;scene.sleepRoot=root;
 }
 function stopSleepPose(){if(scene.sleepObserver){scene.sleepScene?.onBeforeRenderObservable.remove(scene.sleepObserver);}scene.sleepObserver=null;scene.sleepScene=null;if(scene.sleepRoot){hideArms(scene.sleepRoot,false);scene.sleepRoot=null;}}
 // Where he sits: near the back of the bed, facing the bench (the wagon's front).
 // One reused point: called several times a frame during the scene.
 const seatSpot={x:0,z:0};
 // The rolling wagon's spot and the wagon rig's input during the scene (read during the call only).
 const sceneWagon={x:0,z:0},rigPose={along:0,tip:0,side:1},rigRest={rest:false};
 function seatAt(W0){const P=scene.points;seatSpot.x=W0.x-P.f.x*SEAT_BACK;seatSpot.z=W0.z-P.f.z*SEAT_BACK;return seatSpot;}
 function poseSleeper(player,W0,ground){
  const P=scene.points,p=player.position,seat=seatAt(W0);
  p.x=seat.x;p.z=seat.z;p.y=ground+BED+SEAT_HIPS-(scene.hipsAbove??0);
  if(player.rotation){player.rotation.y=P.yaw;player.rotation.x=0;player.rotation.z=0;}
 }
 // He goes over with the wagon (2026-12-08, user: he vanished as it tipped): from tipStart his body keeps
 // its place and turn in the wagon's frame, so the wagon's roll carries him; he lies in it until his shot.
 const rideInv=new Matrix(),rideQ=new Quaternion();
 function rideWagon(player){
  const root=wagonModel?.root;if(!root||root.isDisposed?.()||!root.rotationQuaternion)return false;
  root.computeWorldMatrix(true);
  if(!scene.ride){
   root.getWorldMatrix().invertToRef(rideInv);
   const own=player.rotationQuaternion??Quaternion.FromEulerAngles(player.rotation.x,player.rotation.y,player.rotation.z);
   scene.ride={at:Vector3.TransformCoordinates(player.position,rideInv),q:Quaternion.Inverse(root.rotationQuaternion).multiply(own),ownQ:player.rotationQuaternion??null};
  }
  Vector3.TransformCoordinatesToRef(scene.ride.at,root.getWorldMatrix(),player.position);
  root.rotationQuaternion.multiplyToRef(scene.ride.q,rideQ);(player.rotationQuaternion??=new Quaternion()).copyFrom(rideQ);
  return true;
 }
 function leaveWagon(player){
  if(!scene.ride)return;const own=scene.ride.ownQ;scene.ride=null;
  if(player){player.rotationQuaternion=own;if(player.rotation){player.rotation.x=0;player.rotation.z=0;}}
 }
 function updateScene(dt){
  const lines=content.DIALOGUES['ambush-scene'],P=scene.points,wolf=scene.wolf,player=api.getPlayer();scene.time+=dt;const now=scene.time;
  // The driver's shouts go over his head; the warrior's thoughts stay a caption.
  while(scene.beat<SCENE_LINES.length&&now>=SCENE_LINES[scene.beat].at){const line=lines[SCENE_LINES[scene.beat++].line];if(!line)continue;if(line.who==='마부'&&scene.driver?.visual?.position){hud.setCaption(null);sayOver(scene.driver,line.text,2.6);}else hud.setCaption({who:speaker(line.who),text:line.text});}
  let shot=0;while(shot<SHOT_STARTS.length&&now>=SHOT_STARTS[shot])shot++;
  if(shot!==scene.shot){
   scene.shot=shot;
   // A word left floating belongs to the shot it rose in (it hung over the driver's chest in the next).
   hud.clearPuffs?.();
   // The driver's "…응?" stays with his shot.
   if(shot===3)clearBubble();
   if(shot===4){api.playSound?.('boss_warning',{position:wolf.actor.position,volume:.7});cueCombat(true);}
   if(shot===5){scene.shake=.5;clearBubble();}
   if(shot===6)scene.shake=.3;
  }
  // One-off beats inside the shots.
  if(scene.snore<SNORES.length&&now>=SNORES[scene.snore]){if(player&&shot===1)puffAtFace(player,t('scene.snore0'));scene.snore++;}
  // Jerked awake by the horse's scream (2026-12-08, user): a startled word at his face.
  if(!scene.woke&&now>=SCENE.joltShot+.12){scene.woke=true;if(player)puffAtFace(player,t('scene.wake'),.16,1.3);}
  if(!scene.tensed&&now>=SCENE.tense){scene.tensed=true;scene.shake=Math.max(scene.shake,.22);}
  if(!scene.bitten&&now>=SCENE.bite){scene.bitten=true;scene.shake=Math.max(scene.shake,.4);api.playSound?.('v03_horse_whinny',{position:wolf.actor.position,volume:.9});api.playSound?.('boss_warning',{position:wolf.actor.position,rate:1.25,volume:.6});}
  // Wagon and horse: rolling at a walk, stopping as the wolf strikes, then over.
  const along=rideAlong(now),fx=P.f.x,fz=P.f.z;
  const W0=sceneWagon;W0.x=P.S.x-fx*along;W0.z=P.S.z-fz*along;const ground=heightAt(W0.x,W0.z);
  const tip=ease((now-SCENE.tipStart)/SCENE.tipSeconds);
  if(!scene.landed){const landed=now>=SCENE.tipStart+SCENE.tipSeconds;rigPose.along=along;rigPose.tip=landed?1:tip*tip;rigPose.side=WAGON_FALL;rigRest.rest=landed;wagonRig.pose(rigPose,rigRest);if(landed){scene.landed=true;scene.shake=Math.max(scene.shake,.52);api.playSound?.('land',{volume:.95,rate:.68});api.world?.v03?.surfaceImpact?.({x:W0.x,y:ground,z:W0.z},true,false,'heavy',true);}}
  shaftMotion();
  wagonModel?.roll?.(RIDE.length-along);
  if(wagonHorse){
   wagonHorse.place(W0.x+fx*3.55,W0.z+fz*3.55,P.yaw);
   const speed=rideSpeed(now);
   // Nervous from the wolf's break, rearing under its bite, down as the wagon goes over.
   const clip=now<SCENE.attack?(speed>.06?'Horse_Walk':'Horse_Idle'):now<SCENE.bite?'Horse_Nervous':now<SCENE.crash?'Horse_Rear':now<SCENE.crash+1.7?'Horse_Fall':'Horse_Down';
   wagonHorse.play(clip);if(clip==='Horse_Walk')wagonHorse.speed?.(horseRate(clip,speed));
  }
  // The driver rides seated on the bench (2026-12-02, user: he stood on the wagon; the coachman's seated
  // clip, feet on the footboard), then is thrown clear by the fall.
  if(now<SCENE.throw){
   // On the bench he rides the wagon's jolts (a small bounce while it rolls), still once it stops.
   const F=WAGON_SEAT.feet,x=W0.x+fx*F[2],z=W0.z+fz*F[2],bob=rideSpeed(now)>.05?Math.abs(Math.sin(now*6.3))*.014:0;
   scene.driver.x=x;scene.driver.z=z;scene.driver.visual.hold?.('Sit_Ride',0);scene.driver.visual.place(x,ground+F[1]+bob,z,P.yaw);
  }
  else if(!scene.thrown){scene.thrown=true;if(!layDriver(scene.driver,'thrown')){scene.driver.visual.hold?.(null);scene.driver.x=P.D.x;scene.driver.z=P.D.z;scene.driver.visual.place(P.D.x,heightAt(P.D.x,P.D.z),P.D.z,Math.atan2(P.charge.x-P.D.x,P.charge.z-P.D.z));}}
  // The warrior: asleep in the bed, sits up after the scream, thrown out in the fall.
  if(player&&now<SCENE.tipStart){
   // Nodding off (the head sinks slowly, comes up with a start), then awake with a jolt as the horse screams.
   const phase=((Math.max(0,now-SCENE.sleepShot))/NOD)%1,nod=phase<.8?ease(phase/.8):1-ease((phase-.8)/.2);
   const awake=ease((now-SCENE.joltShot)/.25);scene.doze=(.55+.45*nod)*(1-awake);scene.sleepWeight=1;
   poseSleeper(player,W0,ground);
  }else if(player&&scene.sleeping&&now<SCENE.heroShot&&rideWagon(player)){scene.doze=0;}
  else if(scene.sleeping){scene.sleeping=false;stopSleepPose();if(!scene.ride&&player?.rotation){player.rotation.x=0;player.rotation.z=0;}
   // Detach from the tipped wagon while still hidden so the upright idle pose never clips inside the wreck.
   if(player&&scene.ride){const p=player.position;scene.inside={x:p.x,z:p.z};leaveWagon(player);}
   showPlayer(false);}
  // The wolf: waits behind the firewood, breaks out round its side, springs at the horse.
  {const Wf=scene.wolfAt,bal=wolf.brain?.balance??NO_FIELDS,run=bal.runSpeed??4.2;
   // It breaks cover, runs at the horse and arrives as its spring starts (pounce): the bite clip leaps
   // from where it stands onto the horse, which rears under it (bite), and keeps tearing at it as it falls.
   let target=P.far;const pouncing=now>=SCENE.pounce;
   if(pouncing)target=P.feed;else if(now>=SCENE.attack){if(!scene.wolfOut&&Math.hypot(P.out.x-Wf.x,P.out.z-Wf.z)<.6)scene.wolfOut=true;target=scene.wolfOut?P.feed:P.out;}
   const dx=target.x-Wf.x,dz=target.z-Wf.z,dist=Math.hypot(dx,dz);
   // Paced so it reaches the horse as the spring starts; anything left then closes in 0.2 s.
   const left=Math.max(.25,SCENE.pounce-now),path=dist+(scene.wolfOut?0:Math.hypot(P.feed.x-P.out.x,P.feed.z-P.out.z));
   const want=now<SCENE.attack||dist<.03?0:pouncing?dist/.2:Math.min(run*1.7,Math.max(run*.8,path/left));
   scene.wolfSpeed+=pouncing?want-scene.wolfSpeed:Math.max(-14*dt,Math.min(14*dt,want-scene.wolfSpeed));
   const step=Math.min(dist,scene.wolfSpeed*dt);if(dist>1e-6){Wf.x+=dx/dist*step;Wf.z+=dz/dist*step;}
   const v=scene.wolfSpeed;
   if(pouncing){scene.wolfGait='feed';scene.wolfRate=1;}else wolfGait(wolf,v);
   wolf.actor.position.x=Wf.x;wolf.actor.position.z=Wf.z;wolf.actor.position.y=heightAt(Wf.x,Wf.z);
   // It faces the way it runs (2026-11-20, user: its body swung from side to
   // side as it came out: it ran one way looking another) and turns smoothly;
   // standing, springing and feeding it faces the horse.
   // Track the approaching horse while crouched in cover, face the travel path on the sprint, then lock onto the bite spot.
   const lookX=now<SCENE.attack?W0.x+fx*3.55:P.bite.x,lookZ=now<SCENE.attack?W0.z+fz*3.55:P.bite.z,running=!pouncing&&scene.wolfSpeed>.3&&dist>.3;
   if(wolf.actor.rotation&&(running||Math.hypot(lookX-Wf.x,lookZ-Wf.z)>.2)){
    const want=running?Math.atan2(dx,dz):Math.atan2(lookX-Wf.x,lookZ-Wf.z),from=scene.wolfYaw??wolf.actor.rotation.y;
    let turn=want-from;turn=Math.atan2(Math.sin(turn),Math.cos(turn));
    scene.wolfYaw=from+Math.max(-7*dt,Math.min(7*dt,turn));wolf.actor.rotation.y=scene.wolfYaw;
   }}
  const Wf=scene.wolfAt,rx=P.r.x,rz=P.r.z;
  scene.shake=Math.max(0,scene.shake-dt);const jolt=scene.shake>0&&!reducedMotion()?Math.sin(now*61)*.05*scene.shake/.45:0;
  if(shot===0){
   // High over the plains, coming down on the wagon and holding half way (2026-12-03, user: wider, not all
   // the way down, three seconds there before the cut).
   const k=ease(now/SCENE.plainsDown),hold=Math.max(0,now-SCENE.plainsDown)/(SCENE.sleepShot-SCENE.plainsDown);
   const back=48-26*k-1.6*hold,side=24-13*k-.8*hold,up=42-29*k-.8*hold,ahead=14-8*k;
   frameEye(W0.x-fx*back+rx*side,ground+up,W0.z-fz*back+rz*side,W0.x+fx*ahead,ground+1,W0.z+fz*ahead);
  }else if(shot===1){
   // Inside the canopy from the bench end: the warrior dozing against the tailgate.
   const k=ease((now-SCENE.sleepShot)/(SCENE.driverShot-SCENE.sleepShot)),seat=seatAt(W0),B=ground+BED,near=1.5-.35*k;
   frameEye(seat.x+fx*near+rx*.3,B+1.02,seat.z+fz*near+rz*.3,seat.x,B+.62,seat.z);
  }else if(shot===2){
   // The driver from the front quarter, chest up, the reins in his lap; he stiffens (tense) and the
   // camera closes on him.
   const F=WAGON_SEAT.feet,dx0=W0.x+fx*F[2],dz0=W0.z+fz*F[2],k=ease((now-SCENE.tense)/.22),near=1.55-.5*k;
   frameEye(dx0+fx*near*.68+rx*WOLF_SIDE*near*.74,ground+F[1]+1.02+jolt,dz0+fz*near*.68+rz*WOLF_SIDE*near*.74,dx0,ground+F[1]+.92+.06*k,dz0);
  }else if(shot===3){
   // Close on the wolf in the bushes, low, from in front of it; the camera creeps in.
   // 2026-12-03 deployed check: at 0.6 m and 2 m only its legs were in the frame; the gray wolf stands about
   // 1.2 m, so the eye is at its head and further off.
   const yaw=wolf.actor.rotation?.y??0,wx=Math.sin(yaw),wz=Math.cos(yaw),k=ease((now-SCENE.wolfShot)/(SCENE.attack-SCENE.wolfShot)),near=3.4-.7*k,g=heightAt(Wf.x,Wf.z);
   frameEye(Wf.x+wx*near-wz*.7,g+1.05,Wf.z+wz*near+wx*.7,Wf.x+wx*.55,g+.85,Wf.z+wz*.55);
  }else if(shot===4){
   // The run and the spring, side on to the line from the wolf to the horse, on the side ahead of the
   // wagon (it never stands between): closer as the wolf closes in.
   const hx=W0.x+fx*3.55,hz=W0.z+fz*3.55,mx=(hx+Wf.x)/2,mz=(hz+Wf.z)/2,lx=hx-Wf.x,lz=hz-Wf.z,length=Math.hypot(lx,lz)||1;
   let px=-lz/length,pz=lx/length;if(px*fx+pz*fz<0){px=-px;pz=-pz;}
   const out=Math.max(4.6,length*.85+2.2),g=heightAt(mx,mz);
   frameEye(mx+px*out,g+2.1+jolt,mz+pz*out,mx,g+.95+jolt,mz);
  }else if(shot===5){
   // The warrior jerks awake in the bed (the horse's scream).
   const seat=seatAt(W0),B=ground+BED;
   frameEye(seat.x+fx*1.1+rx*.4,B+1.08+jolt,seat.z+fz*1.1+rz*.4,seat.x,B+.78+jolt*.5,seat.z);
  }else if(shot===6){
   // Wide from the front quarter, high enough that horse and wolf stay in the frame: the horse goes down,
   // the driver is thrown clear ahead and the wagon goes over.
   const mx=(P.S.x+P.H.x)/2,mz=(P.S.z+P.H.z)/2,g=heightAt(mx,mz);
   frameEye(mx+fx*10+rx*WOLF_SIDE*8,g+6+jolt,mz+fz*10+rz*WOLF_SIDE*8,mx+fx*.6,g+.5+jolt,mz+fz*.6);
  }else if(shot===7){
   // The warrior rolls directly out from behind the fallen wagon's open tail without exposing an upright idle pose inside the wreck.
   if(player&&!scene.placed){scene.placed=true;const p=player.position;p.x=P.emerge.x;p.z=P.emerge.z;p.y=heightAt(p.x,p.z);if(player.rotation)player.rotation.y=Math.atan2(P.guard.x-p.x,P.guard.z-p.z);}
   {const mx=(P.emerge.x+P.guard.x)/2,mz=(P.emerge.z+P.guard.z)/2,g=heightAt(mx,mz);frameEye(P.S.x-fx*8+rx*WOLF_SIDE*6.2,g+2.3+jolt,P.S.z-fz*8+rz*WOLF_SIDE*6.2,mx,g+.9,mz);}
   if(!scene.rolled&&now>=SCENE.rollAt&&player){
    scene.rolled=true;const p=player.position;p.x=P.emerge.x;p.z=P.emerge.z;p.y=heightAt(p.x,p.z);
    if(player.rotation)player.rotation.y=Math.atan2(P.guard.x-p.x,P.guard.z-p.z);
    scene.rollWindow=true;try{api.actions?.dodge?.();}finally{scene.rollWindow=false;}
   }
   showPlayer(scene.rolled&&now>=SCENE.rollAt+.05);
  }else{
   // Settle on the guard spot facing the wolf, then swing behind.
   showPlayer(true);
   const camera=api.world.camera;
   if(player){const p=player.position,k=Math.min(1,dt*6);p.x+=(P.guard.x-p.x)*k;p.z+=(P.guard.z-p.z)*k;p.y=heightAt(p.x,p.z);if(player.rotation)player.rotation.y=Math.atan2(Wf.x-p.x,Wf.z-p.z);}
   const k=ease((now-SCENE.settle)/1.3),behind=clearAlpha(alphaFrom(P.guard,Wf),P.guard,propsOnMap(mapId));
   scene.cameraFocus=null;
   let turn=behind-camera.alpha;turn=Math.atan2(Math.sin(turn),Math.cos(turn));camera.alpha+=turn*Math.min(1,dt*4);
   camera.beta+=(scene.beta-camera.beta)*Math.min(1,dt*3);camera.radius+=(scene.radius-camera.radius)*k*Math.min(1,dt*3);
  }
  if(now>=SCENE.end)endScene();
 }
 function endScene(){
  const camera=api.world.camera;scene.active=false;scene.cameraFocus=null;wakeVeil(false);
  if(camera&&scene.upper!==undefined){camera.upperRadiusLimit=scene.upper;scene.upper=undefined;}
  if(camera){camera.radius=scene.radius;camera.beta=scene.beta;}
  const player=api.getPlayer?.();leaveWagon(player);scene.inside=null;if(player?.rotation){player.rotation.x=0;player.rotation.z=0;}scene.sleeping=false;stopSleepPose();
  showPlayer(true);
  wagonHorse?.play('Horse_Down');horseState.down=true;
  wagonRig.pose({along:0,tip:1,side:WAGON_FALL},{rest:true});
  // The wolf stays on the horse while the first lessons run (directWolf lets it go).
  if(lessonWolf()==='feed'&&scene.wolf?.storyHold){scene.wolfGait='feed';scene.wolfRate=1;}else releaseWolf(scene.wolf);
  if(fallen.state==='thrown')fallen.time=Math.max(fallen.time,DRIVER_DOWN.throwSeconds);
  // The scene state outlives the map: drop what it borrowed (CLAUDE.md, memory review 4).
  scene.wolf=null;scene.driver=null;scene.points=null;
  hud.setCaption(null);clearBubble();hud.clearPuffs?.();api.input.setSuspended(false);coach();coachState.alpha=camera?.alpha??coachState.alpha;
 }
 // ----- the wagon's own collision -----
 // The map's placed wagon does not collide (its box was the rotated model's
 // square bounds and blocked both the standing and the fallen spot; 2026-11-19,
 // user). One box follows the story wagon: standing (with the horse in the
 // shafts) or lying on its fall side. The navigation is replaced, never edited,
 // and only weakly referenced here (it belongs to the map).
 let navBase=null,navOurs=null,blockState=null,blockSerial=0;
 function wagonCollision(state){
  const world=api.world,nav=world?.navigation;if(!nav)return;
  const ours=navOurs?.deref();
  if(nav!==ours){if(ours||!navBase||navBase.deref()!==nav){navBase=new WeakRef(nav);}navOurs=null;blockState=null;}
  if(state===blockState)return;
  const base=navBase?.deref(),prop=openingWagon();
  if(!state||!base||!prop||mapId!==prop.map){if(ours&&world.navigation===ours&&base)world.navigation=base;navOurs=null;blockState=state??null;return;}
  const yaw=prop.yaw??0,f={x:Math.sin(yaw),z:Math.cos(yaw)},r={x:Math.cos(yaw),z:-Math.sin(yaw)};
  // Wagon frame: standing spans -2.6..4.6 along (bed to horse), +-1.3 across.
  // Lying, the body spans -2.7..1.4 along and the canopy reaches out to 4.35
  // on the fall side; the horse lies ahead of it. 2026-11-20 (user: the
  // ground in front of the fallen wagon could not be walked on): the lying
  // box used to reach 4.3 m ahead for the shafts, which now lie on the
  // ground; only the wagon's body and the horse block the way.
  const up=state==='up',along=up?1:-.65,across=up?0:WAGON_FALL*2.6,halfWidth=up?1.3:1.75,halfDepth=up?3.6:2.05;
  const box=(id,a,s,w,d)=>({id,shape:'box',x:prop.x+f.x*a+r.x*s,z:prop.z+f.z*a+r.z*s,yaw,halfWidth:w,halfDepth:d,radius:Math.hypot(w,d),height:1.6,source:'v03-story-wagon'});
  const blocks=[box('v03-story-wagon-'+state,along,across,halfWidth,halfDepth)];
  if(!up)blocks.push(box('v03-story-horse-down',3.45,.15,.65,1.15));
  try{const next=createAuthoredPlacementNavigation(base,blocks,'v03-wagon-'+(++blockSerial),{removedIds:['v03-story-wagon-up','v03-story-wagon-down','v03-story-horse-down']});world.navigation=next;navOurs=new WeakRef(next);blockState=state;}
  catch(error){console.warn('[MoonForest 0.3] wagon collision skipped',error);blockState=state;}
 }
 // ----- talking is safe (2026-11-20, user) -----
 // The world keeps moving while a conversation is open (it used to freeze),
 // so nothing may hurt the warrior meanwhile: his own hit guard is kept up
 // (player-combat.js counts it down) and foes that are not already striking
 // watch instead of attacking.
 function shieldTalk(){
  if(!talking&&!dialogue.open)return;
  const combat=api.battle.combat;if(combat&&!(combat.invulnerable>.3))combat.invulnerable=.3;
  for(const foe of api.battle.encounters??[]){
   const brain=foe.brain;if(!foe.active||!brain||!(brain.hp>0)||brain.mode==='attack'||brain.mode==='down'||brain.mode==='recover')continue;
   brain.behavior='observe';brain.observation=Math.max(brain.observation??0,.6);
  }
 }
 // ----- a line over the speaker's head (2026-11-20, user: the driver's
 // shouts belong at the driver, not at the bottom of the screen) -----
 // One bubble (play-hud.js) over one cast member for a few seconds. It is placed once, where the
 // speaker is when the line appears, and stays there (2026-12-02, user: a bubble that followed the
 // driver and the horse around in the ambush, or slid when another line came, was busy on the eyes).
 const bubble={member:null,left:0,placed:false,point:new Vector3(),screen:new Vector3()};
 function sayOver(member,text,seconds=2.4,float=false){bubble.member=member;bubble.left=seconds;bubble.placed=false;hud.setBubble(text,{float});}
 function clearBubble(){if(!bubble.member)return;bubble.member=null;hud.setBubble(null);}
 function updateBubble(dt){
  const member=bubble.member;if(!member)return;
  bubble.left-=dt;if(bubble.left<=0){clearBubble();return;}
  if(bubble.placed)return;
  const at=member.visual.position,bscene=api.world?.scene,camera=api.world?.camera,engine=bscene?.getEngine?.();if(!at||!engine||!camera?.globalPosition||!bscene.getTransformMatrix)return;
  // Over his head: on the bench, lying on the ground, or on his feet.
  const lying=fallen.member===member&&fallen.state!=='up',riding=scene.active&&!scene.thrown,point=bubble.point,eye=camera.globalPosition,look=camera.target;
  // Just over the head (2026-11-20, user: it hung far above him).
  const tall=member.visual.height??1.7;
  point.set(at.x,heightAt(at.x,at.z)+(riding?1.05+tall:lying?.45:tall)+.06,at.z);
  const scale=engine.getHardwareScalingLevel(),width=engine.getRenderWidth()*scale,height=engine.getRenderHeight()*scale;
  // Behind the camera there is no place on screen: top centre.
  hudSpace??=createHudOccupancy({doc,canvas:engine.getRenderingCanvas?.()??null});
  bubble.placed=true;
  if((point.x-eye.x)*(look.x-eye.x)+(point.y-eye.y)*(look.y-eye.y)+(point.z-eye.z)*(look.z-eye.z)<=0){hud.moveBubble(width/2,height*.18,width,height,hudSpace);return;}
  Vector3.TransformCoordinatesToRef(point,bscene.getTransformMatrix(),bubble.screen);
  hud.moveBubble((bubble.screen.x*.5+.5)*width,(1-(bubble.screen.y*.5+.5))*height,width,height,hudSpace);
 }
 // ----- the wolf on the fallen horse -----
 // Where it stands to tear at the horse (beside the legs, at the chest) and
 // the point it bites; both reused (the scene copies them).
 const FEED=Object.freeze({ahead:.35,side:1.5}),feedAt={x:0,z:0},biteAt={x:0,z:0};
 function feedSpot(){
  const prop=openingWagon();if(!prop)return null;
  const yaw=prop.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw),ahead=3.55+FEED.ahead;
  biteAt.x=prop.x+fx*ahead;biteAt.z=prop.z+fz*ahead;feedAt.x=biteAt.x+rx*WOLF_SIDE*FEED.side;feedAt.z=biteAt.z+rz*WOLF_SIDE*FEED.side;return feedAt;
 }
 // Outside the scene (a reload in the first fight): put it there and hold it.
 function feedWolf(foe){
  const at=feedSpot(),actor=foe.actor;if(!at||!actor)return;
  actor.position.x=at.x;actor.position.z=at.z;actor.position.y=heightAt(at.x,at.z);if(actor.rotation)actor.rotation.y=Math.atan2(biteAt.x-at.x,biteAt.z-at.z);
  scene.wolfGait='feed';scene.wolfRate=1;holdWolf(foe);
 }
 // ----- the driver thrown from the bench (2026-11-20, user) -----
 // He goes over with the wagon, to the side it falls to: he tilts with the
 // bench as it tips, comes off it sideways, lands beyond the shafts on the
 // horse's far side and slides to rest on his back, limbs loose on the ground
 // (story-poses.js). He lies there through the fight; when the wolf is beaten
 // he sits up and gets to his feet. His place in the data (NPCS) is where his
 // hips lie and where he stands afterwards.
 // head: which way his head points, [along the wagon's heading, to its fall side].
 // 2026-12-02 (Fable; the sequence posed on coachman.glb outside the game and measured at 60 a second):
 // - flail [in from, over, out from, over]: arms and a knee thrown up in the air, gone as he lands.
 // - release: the seated clip under the throw lets go as he lands, over the clip fade (in one frame at
 //   throwSeconds it jumped his fingers 19 cm and his cape 11-13 cm).
 // - impact, jolt [rise seconds, decay per second]: the landing lifts chest, knee and hand once.
 // - the rise: he sits up holding his head (sitSeconds), lowers the hand (holdSeconds), draws his feet
 //   under him (crouchSeconds) and stands (standSeconds). 2.4 s before; an old man thrown from a wagon
 //   takes longer. riseIn: seconds for the rise's first pose to take over from the stirring one.
 const DRIVER_DOWN=Object.freeze({hips:.13,bench:WAGON_SEAT.feet,throwSeconds:1.4,leave:[.15,.5],turn:[.5,.6],travel:[.15,.8],loosen:[.55,.42],flail:[.12,.3,.5,.4],release:.95,impact:.95,jolt:[.1,4.5],slide:[.85,.5,.3],arc:.2,riseIn:.25,sitSeconds:1.25,holdSeconds:.5,crouchSeconds:1,standSeconds:1,head:[.8,.6]});
 const fallen={ahead:{x:0,z:1},state:'up',time:0,stir:0,groan:0,member:null,lie:null,flail:null,rise:null,contact:null,ankle:0,headYaw:0,hipUp:0,thrown:false,released:false,at:{x:0,z:0},dir:{x:0,z:0},bench:new Vector3(),upQ:new Quaternion(),riseQ:new Quaternion(),sideQ:new Quaternion(),lieQ:new Quaternion(),freeQ:new Quaternion()};
 function resetDriver(){if(fallen.member){try{fallen.member.visual.overlay?.(null);fallen.member.visual.hold?.(null);}catch{}}fallen.state='up';fallen.time=0;fallen.stir=0;fallen.groan=0;fallen.thrown=false;fallen.released=false;fallen.member=null;fallen.lie=null;fallen.flail=null;fallen.rise=null;fallen.contact=null;}
 const span=(time,row)=>ease((time-row[0])/row[1]);
 function driverOverlay(root,asset,dt){
  const F=fallen,D=DRIVER_DOWN;if(F.state==='up'||!root.rotationQuaternion)return;
  // The poses, and how high his ankles stand over the root on his feet (read before any pose is set).
  if(!F.lie){const nodes=asset.transformNodes;F.lie=createLiePose(root,{nodes});F.flail=createFlailPose(root,{nodes});F.rise=createRisePoses(root,{nodes});F.contact=createBodyContact(root,{nodes});F.ankle=F.lie.feetAbove();}
  const hips=F.lie.hips;if(!hips)return;
  F.time+=dt;
  const at=F.at,ground=heightAt(at.x,at.z),time=F.time;
  let lie=1,flail=0,sit=0,hand=0,feet=0,stand=0,hx=at.x,hy=ground+D.hips,hz=at.z;
  const feetAt=D.sitSeconds+D.holdSeconds,standAt=feetAt+D.crouchSeconds;
  if(F.state==='thrown'){
   // Leaving the bench, turning from the wagon's tilt onto his side and on to
   // his back, crossing to where he lands, limbs loosening as he goes.
   const wagon=wagonModel?.root??null,leave=span(time,D.leave),k=span(time,D.travel);
   Quaternion.SlerpToRef(F.sideQ,F.lieQ,span(time,D.turn),F.freeQ);
   Quaternion.SlerpToRef(wagon?.rotationQuaternion??F.upQ,F.freeQ,leave,root.rotationQuaternion);
   lie=span(time,D.loosen);flail=ease((time-D.flail[0])/D.flail[1])*(1-ease((time-D.flail[2])/D.flail[3]));
   if(wagon){wagon.computeWorldMatrix(true);Vector3.TransformCoordinatesFromFloatsToRef(D.bench[0],D.bench[1]+F.hipUp,D.bench[2],wagon.getWorldMatrix(),F.bench);}
   // He comes down short of his place and slides the rest.
   const short=(1-ease((time-D.slide[0])/D.slide[1]))*D.slide[2],lx=at.x-F.dir.x*short,lz=at.z-F.dir.z*short;
   // Forward off the footboard first, then out to the side (2026-12-03, user: he went through the falling
   // canopy): the way along the wagon eases out, the way across it eases in.
   const gx=lx-F.bench.x,gz=lz-F.bench.z,along=gx*F.ahead.x+gz*F.ahead.z,ka=1-(1-k)*(1-k),ks=k*k;
   hx=F.bench.x+F.ahead.x*along*ka+(gx-F.ahead.x*along)*ks;hz=F.bench.z+F.ahead.z*along*ka+(gz-F.ahead.z*along)*ks;hy=F.bench.y+(hy-F.bench.y)*k+Math.sin(k*Math.PI)*D.arc;
   // Landing: the seated clip under the throw lets go into the idle over the clip fade.
   if(!F.released&&time>=D.release){F.released=true;F.member?.visual.hold?.(null,true);}
   if(time>=D.throwSeconds)F.state='down';
  }else{
   // Up again: he sits up holding his head, lowers the hand, draws his feet under him, then stands.
   if(F.state==='rising'){sit=ease(time/D.sitSeconds);hand=ease((time-D.sitSeconds)/D.holdSeconds);feet=ease((time-feetAt)/D.crouchSeconds);stand=ease((time-standAt)/D.standSeconds);lie=1-sit;}
   // riseQ: on his feet facing the way his feet point (upQ is the wagon's heading when he was thrown
   // from it: rising toward it turned him 143 degrees on the way up, and he snapped back at the end).
   Quaternion.SlerpToRef(F.riseQ,F.lieQ,lie,root.rotationQuaternion);
   // Lying, he stirs: two slow waves that never quite repeat, and now and
   // then a sharper wince. Eased in after the fall, let go as he gets up.
   if(F.state==='down'){F.stir+=dt;const s=F.stir,wince=Math.max(0,Math.sin(s*.47+.6));F.groan=Math.min(1,s/1.5)*Math.max(0,Math.min(1,.42+.24*Math.sin(s*.83)+.2*Math.sin(s*1.37+1.1)+.5*wince*wince*wince*wince*wince*wince));}
   else F.groan=Math.max(0,F.groan-dt*3);
  }
  // The landing's jolt rides the stir's second direction (thrown from the bench only, not laid down by a save).
  const since=time-D.impact,jolt=F.thrown&&F.state!=='rising'&&since>0?ease(since/D.jolt[0])*Math.exp(-Math.max(0,since-D.jolt[0])*D.jolt[1]):0;
  root.computeWorldMatrix(true);
  if(F.state==='rising'){
   // One stack, always in this order and at full weight, each pose blending its own rows from where the
   // one before ends (story-poses.js createRisePoses); standing up, the joints go back to the clip.
   F.rise.fade.keep();
   F.lie.apply(1,F.groan);F.rise.sitUp.apply(ease(time/D.riseIn),sit);
   if(time>=D.sitSeconds)F.rise.hand.apply(1,hand);
   if(time>=feetAt)F.rise.feet.apply(1,feet);
   if(stand>0)F.rise.fade.release(stand);
  }else{
   if(flail>0)F.flail.apply(flail);
   if(lie>0)F.lie.apply(lie,Math.max(F.groan,jolt));
  }
  hips.computeWorldMatrix(true);
  const ox=hips.absolutePosition.x-root.position.x,oy=hips.absolutePosition.y-root.position.y,oz=hips.absolutePosition.z-root.position.z;
  // The root goes where it puts the hips there, and never lower than where his lowest joint rests on
  // the ground (story-poses.js BODY_CONTACT): lying the hips rest on it, sitting up and kneeling whatever
  // is lowest does, standing his soles do. (Hips lying and ankles standing with a blend between sank
  // him up to 18 cm on the way up.)
  const rest=ground+F.contact.lift(F.ankle),lying=hy-oy;
  root.position.set(hx-ox+(at.x-hx+ox)*stand,F.state==='thrown'?Math.max(rest,lying):rest+Math.max(0,lying-rest)*lie,hz-oz+(at.z-hz+oz)*stand);
  if(F.state==='rising'&&time>=standAt+D.standSeconds){const member=F.member,yaw=F.headYaw+Math.PI;resetDriver();member?.visual.place(at.x,ground,at.z,yaw);}
  // Lying, the slow stir is enough at 30 a second; falling and getting up run every frame.
  return F.state==='down'?1/30:0;
 }
 // state: 'thrown' (off the bench of the wagon as it tips) or 'down' (already lying).
 function layDriver(member,state){
  const prop=openingWagon();if(!member?.visual?.overlay||!prop)return false;
  const yaw=prop.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw),sx=Math.cos(yaw)*WAGON_FALL,sz=-Math.sin(yaw)*WAGON_FALL,H=DRIVER_DOWN.head,B=DRIVER_DOWN.bench;
  // Thrown from the bench seated, he keeps the seated clip under the throw; his hips start at the seat.
  const seated=state==='thrown'?member.visual.holding??null:null,height=member.visual.height??1.7;
  resetDriver();
  fallen.member=member;fallen.state=state;fallen.thrown=state==='thrown';fallen.released=false;fallen.time=0;fallen.ahead.x=fx;fallen.ahead.z=fz;fallen.at.x=member.npc.x;fallen.at.z=member.npc.z;fallen.hipUp=seated?WAGON_SEAT.hips*height/WAGON_SEAT.height:.95*height/1.85;
  if(seated)member.visual.hold(seated,0);
  fallen.headYaw=Math.atan2(fx*H[0]+sx*H[1],fz*H[0]+sz*H[1]);layOnBack(fallen.lieQ,fallen.headYaw);
  tipQuaternion(fallen.sideQ,yaw,WAGON_FALL,Math.PI/2);
  Quaternion.RotationYawPitchRollToRef(state==='thrown'?yaw:fallen.headYaw+Math.PI,0,0,fallen.upQ);
  Quaternion.RotationYawPitchRollToRef(fallen.headYaw+Math.PI,0,0,fallen.riseQ);
  const ground=heightAt(fallen.at.x,fallen.at.z),bx=prop.x+fx*B[2],bz=prop.z+fz*B[2],gap=Math.hypot(fallen.at.x-bx,fallen.at.z-bz)||1;
  fallen.dir.x=(fallen.at.x-bx)/gap;fallen.dir.z=(fallen.at.z-bz)/gap;fallen.bench.set(bx,heightAt(bx,bz)+B[1]+fallen.hipUp,bz);
  member.x=fallen.at.x;member.z=fallen.at.z;member.visual.place(fallen.at.x,ground,fallen.at.z,fallen.headYaw+Math.PI);
  member.visual.overlay(driverOverlay);return true;
 }
 // ----- the driver's way round the wreck (2026-11-20, user: he must not walk
 // through the horse or the wagon) -----
 // In the wagon's frame (metres along its heading, and across toward its fall
 // side) two boxes hold what lies there: the wagon on its side, and the
 // shafts with the fallen horse. He walks the shortest way between two points
 // that crosses neither, turning at the boxes' corners (a margin out).
 // [back, front, toward the road, toward the fall side]
 const WRECK=Object.freeze([[-3.2,1.5,.2,4.35],[1.5,5.3,-1.2,2.3]]),WRECK_MARGIN=.5,DRIVER_PACE=1.8;
 const route={member:null,points:[],index:0,yaw:null,then:null};
 // True when the segment passes through a box (grown by the margin).
 function crossesWreck(a0,s0,a1,s1){
  for(const box of WRECK){
   const loA=box[0]-WRECK_MARGIN+.02,hiA=box[1]+WRECK_MARGIN-.02,loS=box[2]-WRECK_MARGIN+.02,hiS=box[3]+WRECK_MARGIN-.02,da=a1-a0,ds=s1-s0;
   let enter=0,leave=1,hit=true;
   // Liang-Barsky: the part of the segment inside the box, if any.
   for(let i=0;i<4&&hit;i++){
    const p=i===0?-da:i===1?da:i===2?-ds:ds,q=i===0?a0-loA:i===1?hiA-a0:i===2?s0-loS:hiS-s0;
    if(p===0){if(q<0)hit=false;}else{const t=q/p;if(p<0){if(t>leave)hit=false;else if(t>enter)enter=t;}else{if(t<enter)hit=false;else if(t<leave)leave=t;}}
   }
   if(hit&&leave-enter>1e-4)return true;
  }
  return false;
 }
 // Run when he is sent somewhere (a few times in the opening), not per frame.
 function buildRoute(fromX,fromZ,toX,toZ){
  const prop=openingWagon(),points=route.points;points.length=0;
  if(!prop){points.push({x:toX,z:toZ});return points;}
  const yaw=prop.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw),sx=Math.cos(yaw)*WAGON_FALL,sz=-Math.sin(yaw)*WAGON_FALL,m=WRECK_MARGIN;
  // Nodes: 0 the start, 1 the end, then every box corner that is not inside the other box.
  const nodes=[[(fromX-prop.x)*fx+(fromZ-prop.z)*fz,(fromX-prop.x)*sx+(fromZ-prop.z)*sz],[(toX-prop.x)*fx+(toZ-prop.z)*fz,(toX-prop.x)*sx+(toZ-prop.z)*sz]];
  for(const box of WRECK)for(const a of [box[0]-m,box[1]+m])for(const c of [box[2]-m,box[3]+m])if(!WRECK.some(other=>other!==box&&a>other[0]-m&&a<other[1]+m&&c>other[2]-m&&c<other[3]+m))nodes.push([a,c]);
  // Shortest path over the few nodes (Dijkstra).
  const cost=nodes.map((_,i)=>i?Infinity:0),before=nodes.map(()=>-1),done=nodes.map(()=>false);
  for(;;){
   let best=-1;for(let i=0;i<nodes.length;i++)if(!done[i]&&cost[i]<Infinity&&(best<0||cost[i]<cost[best]))best=i;
   if(best<0||best===1)break;done[best]=true;
   for(let i=0;i<nodes.length;i++){
    if(done[i]||crossesWreck(nodes[best][0],nodes[best][1],nodes[i][0],nodes[i][1]))continue;
    const next=cost[best]+Math.hypot(nodes[i][0]-nodes[best][0],nodes[i][1]-nodes[best][1]);if(next<cost[i]){cost[i]=next;before[i]=best;}
   }
  }
  // No clear way (an end inside a box): straight there.
  if(cost[1]<Infinity)for(let i=before[1];i>0;i=before[i])points.unshift({x:prop.x+fx*nodes[i][0]+sx*nodes[i][1],z:prop.z+fz*nodes[i][0]+sz*nodes[i][1]});
  points.push({x:toX,z:toZ});return points;
 }
 function stepRoute(){
  const member=route.member,p=route.points[route.index],from=member.visual.position,last=route.index===route.points.length-1;
  member.visual.walkTo(p.x,p.z,{yaw:last&&route.yaw!==null?route.yaw:Math.atan2(p.x-(from?.x??p.x),p.z-(from?.z??p.z)),heightAt,speed:DRIVER_PACE});
 }
 // Sends him to a spot (then facing yaw); then() runs once he is there.
 function sendDriver(member,x,z,yaw=null,then=null){
  const from=member?.visual?.position;if(!from||!member.visual.walkTo)return false;
  buildRoute(from.x,from.z,x,z);route.member=member;route.index=0;route.yaw=yaw;route.then=then;stepRoute();return true;
 }
 function stopRoute(){route.member=null;route.then=null;route.points.length=0;}
 function followRoute(){
  const member=route.member;if(!member)return;
  const at=member.visual.position,p=route.points[route.index];if(!at||!p){stopRoute();return;}
  const dx=p.x-at.x,dz=p.z-at.z;if(dx*dx+dz*dz>.09)return;
  if(++route.index<route.points.length){stepRoute();return;}
  const then=route.then;stopRoute();then?.();
 }
 // The wolf beaten: on his feet again he comes round to the warrior and
 // thanks him (the wagon step's talk starts by itself when he gets there).
 const THANKS_RANGE=2.4,THANKS_STAND=1.9,thanks={done:false};
 function driverThanks(){
  if(thanks.done||fallen.state!=='up'||lift.active||talking||dialogue.open||route.member||scene.active)return;
  const player=api.getPlayer?.()?.position,at=driverMember.visual.position;if(!player||!at)return;
  const dx=at.x-player.x,dz=at.z-player.z,gap=Math.hypot(dx,dz)||1;
  if(gap<=THANKS_RANGE){if(api.battle.combatCount>0)return;thanks.done=true;near=driverMember;void interact();return;}
  sendDriver(driverMember,player.x+dx/gap*THANKS_STAND,player.z+dz/gap*THANKS_STAND,Math.atan2(-dx,-dz));
 }
 // Outside the scene: lying while the first fight lasts (also after a reload), up after it.
 function driverMotion(){
  if(!driverMember)return;
  const quest=log.quest()?.id==='M00',step=quest?log.step()?.id:null,down=step==='fight';
  if(down&&fallen.state==='up')layDriver(driverMember,'down');
  else if(!down&&fallen.state==='down'){fallen.state='rising';fallen.time=0;}
  if(step==='wagon')driverThanks();
  followRoute();
 }
 // ----- setting the wagon back up (M00, after the fight) -----
 // The driver's 'right-wagon' line sends him to the toppled wagon; the warrior
 // walks round to the roof side next to him and pushes (E, three heaves on the
 // driver's count). The wagon rises a third per heave and drops onto its
 // wheels on the last; then the driver's thanks play (2026-11-19, user).
 // 2026-11-20 (user: the heave was a shield shove, not a push, and the half
 // lifted wagon stood in the air on its own): from the first heave both men
 // lean into the wagon with their hands on it (story-poses.js), keep hold of
 // it between heaves and step in after it as it comes up.
 const PUSHES=3,HEAVE_SECONDS=.55,PUSH_RANGE=2.5,PUSH_RANGE_SQ=PUSH_RANGE*PUSH_RANGE;
 // [tip, metres out from the wagon's centre line on its fall side, hand height]:
 // beyond the roof while it lies, under the roof edge half way up, at the side
 // wall as it comes upright (from the model's cross section).
 const LIFT_REACH=Object.freeze([[0,2.05,1.3],[1/3,2.75,1.45],[2/3,4.05,1.9],[1,4.95,1]]);
 const LIFT_ALONG=Object.freeze({player:-.7,helper:.9}),reach={out:0,hands:0};
 function liftReach(tip){
  const rows=LIFT_REACH;let i=1;while(i<rows.length-1&&tip>rows[i][0])i++;
  const a=rows[i-1],b=rows[i],k=Math.max(0,Math.min(1,(tip-a[0])/(b[0]-a[0])));
  reach.out=a[1]+(b[1]-a[1])*k;reach.hands=a[2]+(b[2]-a[2])*k;return reach;
 }
 const lift={active:false,spot:null,helper:null,count:0,from:1,to:1,time:0,member:null,cued:false,caption:0,called:-1,callIn:0,holding:false,clip:false,weight:0,high:0,step:0,pose:null,rest:0,observer:null,scene:null,root:null,helperPose:null,helperRest:0,helperWeight:0,letGo:null,cheer:0,cheerMember:null};
 const pushPoses=new WeakMap();
 const COUNT_KEYS=Object.freeze(['lift.one','lift.two','lift.three']),CHEER_SECONDS=1.6;
 // The driver must stand at his place before the first heave (it used to be
 // pushable while he was still walking over; 2026-11-19, user).
 function driverPlaced(){if(lift.holding)return true;const at=lift.member?.visual?.position;if(!at||!lift.helper)return !lift.member?.visual?.walkTo;const dx=at.x-lift.helper.x,dz=at.z-lift.helper.z;return dx*dx+dz*dz<.36;}
 function driverSays(key){if(lift.member)sayOver(lift.member,t(key),30);else hud.setCaption({who:speaker('마부'),text:t(key)});lift.caption=1.3;}
 function liftSpots(){
  const prop=openingWagon();if(!prop)return null;const yaw=prop.yaw??0,f={x:Math.sin(yaw),z:Math.cos(yaw)},r={x:Math.cos(yaw),z:-Math.sin(yaw)};
  // The wagon lies on its WAGON_FALL side: its roof edge is out there.
  const out=liftReach(1).out,A=LIFT_ALONG;
  return {player:freeNear({x:prop.x+r.x*WAGON_FALL*out+f.x*A.player,z:prop.z+r.z*WAGON_FALL*out+f.z*A.player}),helper:freeNear({x:prop.x+r.x*WAGON_FALL*out+f.x*A.helper,z:prop.z+r.z*WAGON_FALL*out+f.z*A.helper}),face:{x:prop.x,z:prop.z}};
 }
 // The warrior's pushing pose: set after the animation each frame while he
 // has hold of the wagon; the feet stay on the ground (the stance is lower).
 function startPushPose(){
  const root=api.getPlayer?.(),bscene=api.world?.scene;if(!root||!bscene||lift.observer)return;
  let pose=pushPoses.get(root);if(!pose){try{pose=createPushPose(root);}catch(error){console.warn('[MoonForest 0.3] push pose skipped',error);return;}pushPoses.set(root,pose);}
  lift.pose=pose;lift.rest=pose.feetAbove();lift.root=root;lift.scene=bscene;
  lift.observer=bscene.onBeforeRenderObservable.add(()=>{
   if(!(lift.weight>0)||!lift.pose||!lift.root)return;
   lift.pose.apply(lift.weight,lift.high,lift.step);
   const at=lift.root.position;at.y=heightAt(at.x,at.z)-(lift.pose.feetAbove()-lift.rest);
  });
 }
 function stopPushPose(){if(lift.observer)lift.scene?.onBeforeRenderObservable.remove(lift.observer);lift.observer=null;lift.scene=null;lift.root=null;lift.pose=null;lift.weight=0;}
 // The driver pushes with both hands in his own clip (2026-12-02, user: he pushed one-handed, the pose drawn
 // over his idle; 'Push_Wagon' is the rig's Step_Forward_and_Push, 0.8-3.0 s, in place). It is held at a time
 // that leans in heave by heave. A model without the clip keeps the drawn pose (helperOverlay).
 const PUSH_CLIP='Push_Wagon',PUSH_AT=Object.freeze({grip:.35,lean:1.9});
 function pushClipTime(){
  const heave=lift.time<HEAVE_SECONDS?ease(lift.time/HEAVE_SECONDS):1;
  return PUSH_AT.grip+(PUSH_AT.lean-PUSH_AT.grip)*Math.max(0,Math.min(1,(lift.count-1+heave)/PUSHES));
 }
 function helperOverlay(root,asset){
  if(!lift.helperPose){lift.helperPose=createPushPose(root,{nodes:asset.transformNodes,leftOnly:true});lift.helperRest=lift.helperPose.feetAbove();}
  if(!(lift.helperWeight>0))return;
  lift.helperPose.apply(lift.helperWeight,lift.high,1-lift.step);
  root.position.y=heightAt(root.position.x,root.position.z)-(lift.helperPose.feetAbove()-lift.helperRest);
 }
 // Drops the lift at once (map change, dispose).
 function endLift(){
  if(lift.holding){lift.holding=false;try{api.input.setSuspended(false);}catch{}}
  try{(lift.member?.visual??lift.letGo)?.overlay?.(null);}catch{}
  if(lift.clip){try{lift.member?.visual.hold?.(null);}catch{}lift.clip=false;}
  stopPushPose();lift.active=false;lift.member=null;lift.cheerMember=null;lift.letGo=null;lift.helperPose=null;lift.helperWeight=0;
 }
 function startLift(member){
  const spots=liftSpots();if(!spots||!member)return false;
  Object.assign(lift,{active:true,spot:spots.player,helper:spots.helper,face:spots.face,count:0,from:1,to:1,time:HEAVE_SECONDS,member,cued:false,caption:0,called:-1,callIn:0,holding:false,clip:false,faced:false,weight:0,high:0,step:0,helperPose:null,helperWeight:0,letGo:null});
  const yaw=Math.atan2(spots.face.x-spots.helper.x,spots.face.z-spots.helper.z);
  // Round the wreck to his place at the roof, not through it.
  if(member.visual.walkTo)sendDriver(member,spots.helper.x,spots.helper.z,yaw);
  else{member.x=spots.helper.x;member.z=spots.helper.z;member.visual.place(spots.helper.x,heightAt(spots.helper.x,spots.helper.z),spots.helper.z,yaw);}
  return true;
 }
 // Called by interact() while the lift waits for the warrior.
 function nearLift(player){if(!lift.active||!player||!lift.spot)return false;if(lift.holding)return true;const dx=player.x-lift.spot.x,dz=player.z-lift.spot.z;return dx*dx+dz*dz<=PUSH_RANGE_SQ;}
 function push(){
  if(!lift.active||lift.time<HEAVE_SECONDS||lift.count>=PUSHES||!driverPlaced()||lift.called!==lift.count)return false;
  // The first heave: both take hold and stay on it to the end.
  if(!lift.holding){
   lift.holding=true;api.input.setSuspended(true);startPushPose();
   lift.clip=!!lift.member?.visual.has?.(PUSH_CLIP);if(!lift.clip)lift.member?.visual.overlay?.(helperOverlay);
  }
  lift.count++;lift.from=lift.to;lift.to=1-lift.count/PUSHES;lift.time=0;lift.callIn=.35;lift.caption=.5;
  api.playSound?.(lift.count<PUSHES?'shield_up':'land',{volume:.75});
  return true;
 }
 function updateLift(dt,player){
  if(!lift.active){
   // Letting go: ease out of the pose, then hand the bodies back.
   if(lift.weight>0){lift.weight=Math.max(0,lift.weight-dt*5);if(lift.weight===0)stopPushPose();}
   if(lift.cheerMember){lift.cheer-=dt;if(lift.cheer<=0){const member=lift.cheerMember;lift.cheerMember=null;if(!disposed&&!talking&&!dialogue.open&&api.battle.combatCount===0){near=member;void interact();}}}
   if(lift.helperWeight>0||lift.letGo){lift.helperWeight=Math.max(0,lift.helperWeight-dt*5);if(lift.helperWeight===0){try{lift.letGo?.overlay?.(null);}catch{}lift.letGo=null;lift.helperPose=null;}}
   return false;
  }
  if(lift.caption>0){lift.caption-=dt;if(lift.caption<=0){hud.setCaption(null);clearBubble();}}
  const placed=driverPlaced();
  if(placed&&!lift.cued){lift.cued=true;driverSays('lift.ready');lift.caption=0;lift.callIn=1.6;}
  // The driver calls the count first ("하나!"), then the warrior pushes.
  if(placed&&lift.cued&&lift.count<PUSHES&&lift.time>=HEAVE_SECONDS&&lift.called!==lift.count){lift.callIn-=dt;if(lift.callIn<=0){lift.called=lift.count;driverSays(COUNT_KEYS[lift.count]);lift.caption=0;}}
  if(lift.time<HEAVE_SECONDS){
   lift.time=Math.min(HEAVE_SECONDS,lift.time+dt);const k=ease(lift.time/HEAVE_SECONDS);
   // A heave lifts past the mark and settles back a little; the last drops it home.
   const over=lift.count<PUSHES?Math.sin(k*Math.PI)*.04:0;
   wagonRig.pose({along:0,tip:Math.max(0,lift.from+(lift.to-lift.from)*k-over),side:WAGON_FALL},{rest:lift.time>=HEAVE_SECONDS&&lift.count<PUSHES});
   if(lift.time>=HEAVE_SECONDS&&lift.count>=PUSHES){
    wagonRig.upright();const member=lift.member;lift.active=false;lift.member=null;lift.letGo=member?.visual??null;
    if(lift.clip){lift.clip=false;try{member?.visual.hold?.(null,true);}catch{}}setPrompt(null);hud.setCaption(null);clearBubble();lift.caption=0;
    if(lift.holding){lift.holding=false;api.input.setSuspended(false);}
    emit({type:'talk',npc:'driver'});
    // The wagon is up: he throws both hands up (the coachman's Cheer clip, 2026-12-03 user: his motions were
    // all alike), then talks. Without the clip he talks at once.
    if(member&&!disposed){
     if(member.visual.has?.('Cheer')){member.visual.gesture?.('Cheer');lift.cheer=CHEER_SECONDS;lift.cheerMember=member;}
     else{near=member;void interact();}
    }
    return true;
   }
  }
  if(lift.holding){
   // Hands on the wagon: both follow it in as it comes up.
   const prop=openingWagon(),root=api.getPlayer?.();
   if(prop&&root){
    const yaw=prop.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw),rx=Math.cos(yaw)*WAGON_FALL,rz=-Math.sin(yaw)*WAGON_FALL,R=liftReach(wagonRig.tip),k=Math.min(1,dt*10),at=root.position,face=Math.atan2(-rx,-rz);
    at.x+=(prop.x+rx*R.out+fx*LIFT_ALONG.player-at.x)*k;at.z+=(prop.z+rz*R.out+fz*LIFT_ALONG.player-at.z)*k;if(root.rotation)root.rotation.y=face;
    const hx=prop.x+rx*R.out+fx*LIFT_ALONG.helper,hz=prop.z+rz*R.out+fz*LIFT_ALONG.helper,stands=lift.member?.visual.position;
    if(stands&&(Math.abs(stands.x-hx)>.004||Math.abs(stands.z-hz)>.004||!lift.faced)){lift.faced=true;lift.member.visual.place(hx,heightAt(hx,hz),hz,face);}
    lift.high=Math.max(0,Math.min(1,(R.hands-1)/.9));
   }
   if(lift.clip)lift.member?.visual.hold?.(PUSH_CLIP,pushClipTime());
   const blend=Math.min(1,dt*8);lift.weight+=(1-lift.weight)*blend;lift.helperWeight+=(1-lift.helperWeight)*blend;
   lift.step+=(lift.count%2-lift.step)*Math.min(1,dt*6);
  }
  if(lift.count<PUSHES&&!talking&&!dialogue.open){
   // A fight keeps the sword (interact() does not push then either).
   if(api.battle.combatCount>0)setPrompt(null);
   else if(!nearLift(player))showLiftPrompt(2);
   else showLiftPrompt(placed&&lift.called===lift.count?1:0);
  }
  return false;
 }
 // ----- slow motion -----
 // In the first fight, the start of every attack (the warrior's or the
 // wolf's) plays a moment of real time at 18 % speed: the moment reads clearly.
 // 2026-11-20 (user): longer and with a stronger push-in, the player's choice
 // in the settings (slow-fx.js), and in later fights too: there only when the
 // warrior's own attack starts and not within SLOW_REST of the last beat, so
 // a pack of wolves does not keep the screen slow.
 // 2026-11-20 16:15 (user: repeated this often, the tension drops): one beat
 // per fight, on the first attack of that fight, the warrior's or a foe's,
 // whichever comes first. The tutorial fight too. A fight ends after
 // SLOW_CALM seconds with nothing in combat.
 const SLOW_SCALE=.18,SLOW_CALM=4,ATTACK_STATES=new Set(['attack','slash','judgment','moveAttack']);
 const slow={left:0,player:null,foes:new WeakMap(),used:false,calm:0,first:false};
 const slowSetting=()=>slowFx?.value??SLOW_FX_DEFAULT;
 // The battle music from the wolf's ambush on (2026-12-02 user: "튜토리얼에서 늑대 습격부터 일반 전투 음악"): held
 // from the alert through the first lessons until the fight's own combat music takes over (game-audio
 // holdCombat) or no foe is left alive (updateSlow). Only a flag here; the audio keeps no story reference.
 let combatCue=false;
 function cueCombat(on){if(combatCue===on)return;combatCue=on;try{api.holdCombatMusic?.(on);}catch{/* music is optional */}}
 function updateSlow(dt){
  slow.left=Math.max(0,slow.left-dt);
  const fx=slowSetting(),first=log.quest()?.id==='M00'&&log.step()?.id==='fight'&&!scene.active;
  const state=api.getController()?.state??null,attacking=ATTACK_STATES.has(state);
  const mine=attacking&&!ATTACK_STATES.has(slow.player);let theirs=false;slow.player=state;
  let living=false;
  for(const foe of api.battle.encounters??[]){const mode=foe.brain?.mode;if(mode==='attack'&&slow.foes.get(foe)!=='attack')theirs=true;slow.foes.set(foe,mode);if(foe.active&&foe.brain?.hp>0)living=true;}
  if(combatCue&&!living)cueCombat(false);
  // One combat read per frame serves the slow beat, the HUD's folded quest (play-hud.js setCombat) and runTips.
  const engaged=api.battle.combatCount>0;tips.engaged=engaged;const fighting=first||engaged;
  // U33 (2026-11-29): the fixed boss bar (top centre) covered a long quest objective whenever it was up
  // while the quest stood unfolded (a corpse still showing its bar, a boss in sight before a hit). The quest
  // folds while the bar is up too; the bar is looked up five times a second, not every frame.
  if((bossBarCheck-=dt)<=0){bossBarCheck=.2;bossBarShown=hud.bossBarUp?.()===true;}
  hud.setCombat((engaged||bossBarShown)&&!scene.active,dt);
  if(first!==slow.first){slow.first=first;if(first)slow.used=false;}
  if(fighting)slow.calm=0;else if(slow.calm<SLOW_CALM&&(slow.calm+=dt)>=SLOW_CALM)slow.used=false;
  if(!fx.on)slow.left=0;
  else if((mine||theirs)&&!slow.used&&!scene.active&&(first||fx.everywhere&&fighting)){slow.used=true;slow.left=Math.max(slow.left,fx.seconds);}
  updateSlowZoom();
 }
 // FOV follows real time. The extra Starfall close-up eases off on release so the target
 // comes back into view during the dash, even if a separate slow-motion beat is active.
 const SLOW_ZOOM_IN=.1,SLOW_ZOOM_OUT=.45,STARFALL_ZOOM_IN=.20,STARFALL_ZOOM_OUT=.20;
 const zoom={weight:0,base:null,last:0,camera:null,skillWeight:0};
 function chargingGreatAttack(){
  if(!started||disposed||scene.active||dialogue.open)return null;
  const cast=api.getController?.()?.action?.greatAttack;
  // The slow motion and zoom come with the gathering light, from the gauge's first third.
  return cast?.charging&&starfallGather(cast.chargeProgress)>0?cast:null;
 }
 function restoreSlowZoom(){
  if(zoom.base!==null&&zoom.camera){zoom.camera.fov=zoom.base;unpinScreenArea(zoom.camera);}
  zoom.base=null;zoom.weight=0;zoom.skillWeight=0;zoom.last=0;
 }
 function cancelGreatAttackFocus(){if(zoom.skillWeight>0){restoreSlowZoom();hud.setFocus(false);}}
 function updateSlowZoom(){
  const camera=api.world?.camera;if(!camera||!Number.isFinite(camera.fov))return;
  const now=performance.now(),dt=zoom.last?Math.min(.1,(now-zoom.last)/1000):0;zoom.last=now;
  if(zoom.camera!==camera){restoreSlowZoom();zoom.camera=camera;}
  const skill=chargingGreatAttack(),target=slow.left>0||skill?1:0;
  zoom.skillWeight=skill?Math.min(1,zoom.skillWeight+dt/STARFALL_ZOOM_IN):Math.max(0,zoom.skillWeight-dt/STARFALL_ZOOM_OUT);
  // Focus lines at the screen's edge for as long as the beat lasts (hud: one
  // small canvas, written only when the value changes).
  // Reduced motion (accessibility.js): no focus lines and no push-in; the slow beat itself stays.
  const calm=reducedMotion();
  hud.setFocus(target===1&&!calm&&slowSetting().on&&slowSetting().lines);
  if(zoom.weight===0&&target===0){zoom.base=null;return;}
  // Scenery detail keeps the un-zoomed view for the length of the push-in (zoom-lod-pin.js).
  if(zoom.base===null){zoom.base=camera.fov;pinScreenArea(camera);}
  zoom.weight=target?Math.min(1,zoom.weight+dt/SLOW_ZOOM_IN):Math.max(0,zoom.weight-dt/SLOW_ZOOM_OUT);
  const eased=zoom.weight*zoom.weight*(3-2*zoom.weight);
  const skillEase=zoom.skillWeight*zoom.skillWeight*(3-2*zoom.skillWeight);
  camera.fov=calm?zoom.base:zoom.base*(1-slowSetting().zoom*eased)*(1-.10*skillEase);
  if(zoom.weight===0&&!target)restoreSlowZoom();
 }
 // ----- light combat (M3 prototype: Genshin-like) -----
 // Taps chain two hits (slash → thrust);
 // a shield raised within JUST_WINDOW before contact is a just guard: longer
 // enemy stagger, stamina back, a short slow-motion beat.
 // 2026-11-21 (user): taps chain two hits only. The third, the judgment finisher, comes back later as a skill;
 // holding the button still charges the strong attack.
 const COMBAT_COMBO=Object.freeze(['slash','attack']),COMBO_COST=Object.freeze({});
 // Normal combo hits flinch smaller foes and push them back ~0.4 m; the
 // warrior steps forward into each swing (main.js reads lunge per state).
 const LIGHT_HIT=Object.freeze({push:2.5,skip:Object.freeze(['bear','elena','mourning-elena'])});
 const JUST_WINDOW=.25,JUST_STAGGER=1.6,JUST_REFUND=20,JUST_SLOW=.4;
 const combatState={controller:null,combat:null,justCount:0};
 function configureCombat(){
  const controller=api.getController?.();
  if(controller&&controller!==combatState.controller&&'combo' in controller){controller.combo=COMBAT_COMBO;controller.comboCost=COMBO_COST;controller.heldHeavyOnly=true;combatState.controller=controller;}
  const combat=api.battle?.combat;
  if(combat&&combat!==combatState.combat){combat.justGuard={window:JUST_WINDOW,stagger:JUST_STAGGER};combat.lightHit=LIGHT_HIT;
   // Foes that are neither drawn nor near the player update every third frame.
   api.battle.farUpdateInterval=3;api.battle.enableAmbientUpdates?.();combat.onJustGuard=justGuard;combatState.combat=combat;}
 }
 function justGuard(foe){
  combatState.justCount++;if(slowSetting().on)slow.left=Math.max(slow.left,JUST_SLOW);
  const controller=api.getController?.();if(controller&&Number.isFinite(controller.stamina))controller.stamina=Math.min(controller.maxStamina??100,controller.stamina+JUST_REFUND);
  hud.flash(t('combat.justGuard'),{now:true,seconds:1.3});api.playSound?.('parry',{volume:.75});api.playSound?.('charge_ready',{volume:.45,rate:1.25});
  try{onJustGuard?.(foe);}catch(error){console.warn('[MoonForest 0.3] just guard reward',error);}
 }
 // ----- first-fight tutorial -----
 // Each lesson allows only its own action (main.js asks allows()), the wolf
 // plays its part (holds still, charges for the dodge lesson, snaps for the
 // shield lesson) and neither side can die until the lessons are done.
 const lessonActive=()=>started&&log.quest()?.id==='M00'&&log.step()?.id==='fight'&&coachState.index<(content.COMBAT_HINTS?.length??0);
 const lessonWolf=()=>lessonActive()?content.COMBAT_HINTS[coachState.index]?.wolf??null:null;
 const LOCKABLE=['move','camera','attack','dodge','guard','potion','jump'];
 let finishLine=null;
 let lockKey='';
 function allows(kind){
  if(scene.active)return kind==='dodge'&&scene.rollWindow;
  if(!lessonActive())return true;
  const allow=content.COMBAT_HINTS[coachState.index]?.allow;
  return !allow||allow.includes(kind);
 }
 // The lock list for one allow list (content arrays, never edited): rebuilt only when that list changes.
 let lockAllow=null,lockFor='';
 function lockList(allow){if(allow!==lockAllow){lockFor=LOCKABLE.filter(kind=>!allow.includes(kind)).join(' ');lockAllow=allow;}return lockFor;}
 function showLocks(){
  const allow=scene.active?NO_ROWS:lessonActive()?content.COMBAT_HINTS[coachState.index]?.allow:null;
  const key=allow?lockList(allow):'';
  if(key===lockKey)return;lockKey=key;
  if(key)doc.documentElement.dataset.v03Lock=key;else delete doc.documentElement.dataset.v03Lock;
 }
 let wolfPlay=null;
 // The first fight's wolf does what the lesson in hand is about, and nothing else (2026-12-08, user video:
 // it trotted back to the horse after a dodge, snapped during the attack lessons, walked on the spot).
 //  feed   (move, camera): busy with the horse.
 //  charge (dodge): a marked lane, then a gallop along it and past; again after a breath until one is dodged.
 //  snap   (guard): close in, a marked bite; again until one is blocked on the raised shield.
 //  stand  (attack, shove, heavy): stays within reach, facing him, and takes it: it flinches and gives ground.
 // It never returns to the horse once it has turned on him. Driven here like the opening scene (storyHold),
 // every clip at the speed it really moves (wolfGait) and standing when it waits; its warnings are the same
 // ground zones the real attacks draw (attack-telegraph-fx.js storyTell). Once the lessons end it is let go.
 const DRILL=Object.freeze({turn:.5,breath:.6,rest:1.3,flinch:.5,near:1.65,far:2.3,
  charge:Object.freeze({ready:.85,speed:7,past:2.6,min:4.6,max:10.5,half:.95,damage:40,push:.9}),
  snap:Object.freeze({ready:.55,impact:.33,seconds:.8,surge:1.2,reach:2,cone:.75,damage:30,push:.6})});
 const strike={foe:null,play:null,phase:'feed',time:0,wait:0,serial:0,hp:0,yaw:0,dx:0,dz:0,sx:0,sz:0,left:0,along:0,dodged:false,hit:false,judged:false,slide:0};
 const wolfTell={shape:2,x:0,y:0,z:0,yaw:0,width:0,length:0,startOffset:0,radius:0,halfAngle:0,progress:0,danger:1,serial:0},wolfSpot={x:0,z:0};
 const wolfFree=(foe,x,z)=>{const nav=api.world?.navigation;if(!nav?.free)return true;wolfSpot.x=x;wolfSpot.z=z;return nav.free(wolfSpot,foe.radius??.5);};
 // One step of dist metres along (ux, uz); false when the way is shut (the wreck, a fence).
 function wolfMove(foe,ux,uz,dist){
  const P=foe.actor.position,x=P.x+ux*dist,z=P.z+uz*dist;if(!wolfFree(foe,x,z))return false;
  P.x=x;P.z=z;P.y=heightAt(x,z);return true;
 }
 function wolfFace(actor,tx,tz,dt,rate=7){
  if(!actor.rotation)return;
  let turn=Math.atan2(tx-actor.position.x,tz-actor.position.z)-actor.rotation.y;turn=Math.atan2(Math.sin(turn),Math.cos(turn));
  const step=rate*dt;actor.rotation.y+=Math.abs(turn)<=step?turn:Math.sign(turn)*step;
 }
 const wolfRest=(foe,wait)=>{strike.phase='rest';strike.time=0;strike.wait=wait;foe.storyTell=null;};
 // hurt: it lost health since the last frame (his shove or his sword).
 function drillWolf(foe,play,dt,hurt){
  const actor=foe.actor,player=api.getPlayer?.();
  if(!actor?.position||!player?.position){if(foe.storyHold)releaseWolf(foe);return;}
  // Taken over from its own fight (a reload, or it was let go): held again; a new wolf starts the drill afresh.
  if(strike.foe!==foe){strike.foe=foe;strike.play=null;}
  if(!foe.storyHold)holdWolf(foe);
  const P=actor.position,W=player.position,controller=api.getController?.(),state=controller?.guarding?'guard':controller?.state;
  if(strike.play!==play){
   // Off the horse it turns on him with a snarl; between two drills it only takes a breath.
   const turned=strike.play===null||strike.play==='feed';strike.play=play;wolfRest(foe,turned?DRILL.turn:DRILL.breath);
   if(turned)api.playSound?.('boss_warning',{position:P,volume:.7});
  }
  // coach() looks twice a frame (the second time with no time passed, to unlock at once): nothing moves then.
  if(!(dt>0))return;
  strike.time+=dt;P.y=heightAt(P.x,P.z);scene.wolfRate=1;
  const gapX=W.x-P.x,gapZ=W.z-P.z,dist=Math.hypot(gapX,gapZ);
  if(hurt&&strike.phase!=='charge'){
   // Shoved or cut: it flinches and gives ground (further for the shove and the heavy blow).
   strike.phase='flinch';strike.time=0;foe.storyTell=null;
   strike.slide=controller?.state==='shieldPush'?1.1:controller?.state==='judgment'?1.6:.3;
  }
  if(strike.phase==='flinch'){
   scene.wolfGait='flinch';const k=Math.max(0,1-strike.time/DRILL.flinch);
   if(dist>1e-3&&k>0&&!wolfMove(foe,-gapX/dist,-gapZ/dist,strike.slide*2/DRILL.flinch*k*dt))strike.slide=0;
   if(strike.time>=DRILL.flinch)wolfRest(foe,DRILL.breath);
   return;
  }
  if(strike.phase==='close'){
   // In to arm's length at the run's own pace; it stops there.
   const speed=wolfRunSpeed(foe);
   if(dist<=DRILL.near||!wolfMove(foe,gapX/dist,gapZ/dist,Math.min(dist-DRILL.near+.05,speed*dt))){wolfRest(foe,.2);scene.wolfGait='stand';return;}
   wolfFace(actor,W.x,W.z,dt,12);wolfGait(foe,speed);return;
  }
  if(strike.phase==='ready'){
   scene.wolfGait='stand';
   const spec=DRILL[play];wolfTell.progress=Math.max(.04,Math.min(1,strike.time/spec.ready));
   if(play==='charge'&&wolfTell.progress>=.4&&state==='dodge')strike.dodged=true;
   if(strike.time<spec.ready)return;
   strike.phase=play==='charge'?'charge':'bite';strike.time=0;if(play!=='charge')strike.dodged=false;strike.hit=false;strike.judged=false;strike.along=0;strike.sx=P.x;strike.sz=P.z;
   if(play==='charge')api.playSound?.('boss_warning',{position:P,volume:.6,rate:1.25});
   return;
  }
  if(strike.phase==='charge'){
   // Along the marked lane and past him: struck if he stands in it as it passes, not if he rolls.
   const C=DRILL.charge,step=Math.min(strike.left,C.speed*dt);
   wolfTell.progress=.96;strike.dodged||=state==='dodge';
   const moved=step>0&&wolfMove(foe,strike.dx,strike.dz,step);if(moved){strike.left-=step;strike.along+=step;}
   wolfGait(foe,C.speed);
   const ahead=(W.x-strike.sx)*strike.dx+(W.z-strike.sz)*strike.dz;
   if(!strike.judged&&strike.along>=ahead-.35){
    strike.judged=true;
    const aside=Math.abs((W.x-strike.sx)*strike.dz-(W.z-strike.sz)*strike.dx);
    if(aside<=C.half&&ahead>-.5&&foe.brain?.hp>0){
     foe.player??=player;
     if(state==='dodge')foe.onDamage?.(W.clone?W.clone():W,'Dodge',false,'evade');
     else{strike.hit=true;foe.hitPlayer?.(C.damage,P,{push:C.push});}
    }
   }
   if(!moved||strike.left<=0){
    if(!strike.judged)strike.judged=true;
    if(!strike.hit&&strike.dodged)coachState.evaded=true;
    wolfRest(foe,DRILL.rest);
   }
   return;
  }
  if(strike.phase==='bite'){
   const S=DRILL.snap;scene.wolfGait='snap';
   if(strike.time<S.impact){const yaw=actor.rotation?.y??strike.yaw;wolfMove(foe,Math.sin(yaw),Math.cos(yaw),S.surge*(1-strike.time/S.impact)*dt);}
   if(!strike.judged&&strike.time>=S.impact){
    strike.judged=true;foe.storyTell=null;
    let off=Math.atan2(gapX,gapZ)-(actor.rotation?.y??strike.yaw);off=Math.abs(Math.atan2(Math.sin(off),Math.cos(off)));
    if(dist<=S.reach&&off<=S.cone+.2&&foe.brain?.hp>0){
     foe.player??=player;const at=W.clone?W.clone():W;
     if(state==='dodge')foe.onDamage?.(at,'Dodge',false,'evade');
     else if(state==='guard'||state==='shieldPush'){foe.onDamage?.(at,'BLOCK',false,'block');api.playSound?.('block',{position:W,volume:.8});if(state==='guard'||controller?.shieldPending)coachState.blocked=true;}
     else foe.hitPlayer?.(S.damage,P,{push:S.push});
    }
   }
   if(strike.time>=S.seconds)wolfRest(foe,DRILL.rest);
   return;
  }
  // rest: it stands and watches him, turning as he moves.
  scene.wolfGait='stand';wolfFace(actor,W.x,W.z,dt);
  if(play==='stand'){if(dist>DRILL.far){strike.phase='close';strike.time=0;}return;}
  if(strike.time<strike.wait)return;
  if(play==='snap'&&dist>DRILL.near+.1){strike.phase='close';strike.time=0;return;}
  // The warning is laid where the strike will go and stays there (the zone does not follow him).
  if(actor.rotation&&dist>1e-3)actor.rotation.y=Math.atan2(gapX,gapZ);
  strike.phase='ready';strike.time=0;strike.dodged=false;const yaw=actor.rotation?.y??Math.atan2(gapX,gapZ);strike.yaw=yaw;
  wolfTell.x=P.x;wolfTell.y=P.y;wolfTell.z=P.z;wolfTell.yaw=yaw;wolfTell.progress=.04;wolfTell.serial=++strike.serial;
  if(play==='charge'){
   const C=DRILL.charge,length=Math.max(C.min,Math.min(C.max,dist+C.past));
   strike.dx=Math.sin(yaw);strike.dz=Math.cos(yaw);strike.left=length;
   wolfTell.shape=2;wolfTell.width=Math.max(1.35,(foe.radius??.65)*2.15+.55);wolfTell.length=length;wolfTell.startOffset=-.2;wolfTell.radius=length;wolfTell.halfAngle=0;wolfTell.danger=1;
  }else{
   const S=DRILL.snap;
   wolfTell.shape=1;wolfTell.radius=S.reach;wolfTell.width=S.reach*2;wolfTell.length=S.reach;wolfTell.startOffset=0;wolfTell.halfAngle=S.cone;wolfTell.danger=0;
  }
  foe.storyTell=wolfTell;
 }
 function directWolf(dt=0){
  const lesson=lessonActive()?content.COMBAT_HINTS[coachState.index]:null,play=scene.active?'hold':lesson?.wolf??null;
  for(const foe of api.battle.encounters??[]){
   const brain=foe.brain;if(!foe.active||!brain||!(brain.hp>0))continue;
   const hurt=strike.foe===foe&&brain.hp<strike.hp-.01;
   if(play){
    // Nobody dies mid-lesson: the wolf keeps a third of its health, the player too.
    brain.hp=Math.max(brain.hp,brain.maxHp*.35);
    const combat=api.battle.combat;if(combat&&combat.hp<combat.maxHp*.35)combat.hp=combat.maxHp*.35;
   }
   // Busy with the horse for the first lessons; it turns on the warrior after.
   if(play==='feed'){if(!foe.storyHold&&!scene.active)feedWolf(foe);strike.foe=foe;strike.play='feed';strike.phase='feed';}
   else if((play==='charge'||play==='snap'||play==='stand')&&!scene.active)drillWolf(foe,play,dt,hurt);
   else if(!scene.active&&(foe.storyHold||foe.storyTell)){strike.foe=null;strike.play=null;releaseWolf(foe);api.playSound?.('boss_warning',{position:foe.actor?.position,volume:.7});}
   if(strike.foe===foe)strike.hp=brain.hp;
   if(play==='hold'&&brain.mode!=='attack'&&brain.mode!=='down'&&brain.mode!=='recover'){brain.behavior='observe';brain.observation=Math.max(brain.observation??0,.6);}
   if(play!==wolfPlay)brain.configureAttacks?.({});
  }
  wolfPlay=play;
 }
 function coach(dt=0){
  const quest=log.quest(),step=log.step(),hints=content.COMBAT_HINTS??[];
  directWolf(dt);showLocks();
  if(scene.active){hud.setHint(null);return;}
  // The lessons done, the fight still on: what is left to do (2026-11-20, user).
  if(quest?.id==='M00'&&step?.id==='fight'&&coachState.index>=hints.length){hud.setHint(finishLine??=t('hint.finishWolf'));if(!tips.showing)hud.setRing(null);return;}
  if(quest?.id!=='M00'||step?.id!=='fight'){hud.setHint(null);if(!tips.showing)hud.setRing(null);return;}
  const controller=api.getController(),player=api.getPlayer()?.position,camera=api.world.camera;
  if(player){
   if(coachState.lastX!==null)coachState.moved+=Math.hypot(player.x-coachState.lastX,player.z-coachState.lastZ);
   coachState.lastX=player.x;coachState.lastZ=player.z;
  }
  if(coachState.alpha===null&&camera)coachState.alpha=camera.alpha;
  const stateName=controller?.guarding?'guard':controller?.state;
  // Skip past everything already done this frame, then show the next line.
  for(;coachState.index<hints.length;coachState.index++){
   const done=hints[coachState.index].done;
   // A line nobody acts on must not block the lessons after it.
   // combo: the chain's nth hit (the finisher); charged: the held attack, not the chain's.
   const chained=controller?.attackIndex??0,acting=done.states?done.states.includes(stateName)&&(!done.combo||chained>=done.combo)&&(!done.charged||chained===0):false;
   // hold: the action kept up for that long in all (the guard stance).
   if(done.hold){if(acting)coachState.held+=dt;}
   // evade / block: the wolf's own strike was rolled through or taken on the raised shield (drillWolf).
   const finished=coachState.shown>=HINT_SECONDS||(done.moved!==undefined?coachState.moved>=done.moved:done.camera!==undefined?Math.abs((camera?.alpha??0)-(coachState.alpha??0))>=done.camera:done.evade?coachState.evaded:done.block?coachState.blocked:done.hold?coachState.held>=done.hold:acting);
   if(!finished)break;
   coachState.shown=0;coachState.moved=0;coachState.held=0;coachState.nudge=0;coachState.evaded=false;coachState.blocked=false;coachState.alpha=camera?.alpha??null;
  }
  // Lessons finished this frame unlock at once.
  showLocks();directWolf();
  coachState.shown+=dt;
  const hint=hints[coachState.index];
  // A hold lesson answered with a tap (2026-12-08, user: the guard and heavy lessons kept getting
  // a shield shove or a plain swing): say to keep the button held, for a few seconds.
  const tapped=hint?.done.hold||hint?.done.block?stateName==='shieldPush':hint?.done.charged?(stateName==='attack'||stateName==='slash')&&(controller?.attackIndex??0)>0:false;
  if(tapped&&coachState.nudgeFrom!==stateName)coachState.nudge=3;
  coachState.nudgeFrom=tapped?stateName:null;coachState.nudge=Math.max(0,coachState.nudge-dt);
  if(hint)hud.setHint(coachState.nudge>0?t('hint.holdLonger'):hint.text,touch?hint.touch:hint.keys);else hud.setHint(finishLine??=t('hint.finishWolf'));
  // The ring marks the one control this lesson is about, on PC and touch alike.
  if(!tips.showing)hud.setRing(hint?.target??null);
 }
 // 'step:quest/step' for the tips, built when the step changes.
 let tipQuest=null,tipStep=null,tipKey=null;
 function contextTips(){
  const quest=log.quest(),step=log.step();
  if(quest!==tipQuest||step!==tipStep){tipKey=quest&&step?`step:${quest.id}/${step.id}`:null;tipQuest=quest;tipStep=step;}
  const key=tipKey;
  if(key!==tips.step){tips.step=key;if(key)trigger(key);}
  if(near)trigger('near-npc');
  const combat=api.battle.combat;
  if(combat&&combat.maxHp>0&&combat.hp>0&&combat.hp/combat.maxHp<.6)trigger('low-hp');
  // Stamina: explained the first time it runs low (2026-12-08: no longer at the end of the first-fight
  // lessons, where it opened beside "finish the wolf" in the middle of the fight).
  if(tips.seen.has('stamina'))return;
  const controller=api.getController?.(),max=controller?.maxStamina;
  const low=max>0&&Number.isFinite(controller.stamina)&&controller.stamina<max*.3;
  if(low)trigger('low-stamina');
 }
 const onKey=event=>{
  if(event.code!=='KeyE'||event.repeat||event.defaultPrevented||!started||dialogue.open)return;
  if(doc.querySelector('dialog[open]'))return;
  if(near||lift.active||caveGate.near){event.preventDefault();event.stopPropagation();void interact();}
 };
 // Capture phase: the game's own key handler on window (E = potion) must not
 // also receive the key that starts a conversation.
 doc.addEventListener('keydown',onKey,true);
 // Roads the story keeps shut for now (chapter one; 2026-12-02, user), each with the hero's own line:
 // the forest before the foster father's visit (M10), the witch's cave before Jeffrey is met in the
 // goblin forest (M07, its last step).
 const ROAD_GATES=Object.freeze([
  Object.freeze({destination:'warrior-v4',until:'M10',line:'forest-home'}),
  Object.freeze({destination:'warrior-v5',until:'M07',line:'cave-wait'}),
 ]);
 function roadGate(destination){
  if(!started||disposed)return null;
  for(let i=0;i<ROAD_GATES.length;i++){
   const gate=ROAD_GATES[i];
   if(gate.destination===destination&&content.QUESTS?.some?.(quest=>quest.id===gate.until)===true&&!log.isDone(gate.until))return gate;
  }
  return null;
 }
 function travelBlocked(destination){return !!roadGate(destination);}
 return {
  travelBlocked,
  // The hero's own line in the dialogue window (not a toast); the road is disarmed by map-travel.
  refuseTravel(destination){const gate=roadGate(destination);if(gate&&!talking&&!dialogue.open)void sceneTalk(gate.line);},
  // combat-feel.js: a one-time tip by its when (TIPS), and the short banner line.
  tip(when){if(started)trigger(when);},
  flash(text,options){if(started&&!disposed)hud.flash(text,options);},
  // What the player must do or why an action failed: the centre guide line (play-hud.js guide()).
  guide(text,options){if(started&&!disposed)hud.guide(text,options);},
  // The top-centre lane (play-hud.js), for the level-up banner in boot.js.
  bannerBusy(){return hud.bannerBusy();},levelCanTake(){return hud.levelCanTake?.()??!hud.bannerBusy();},holdBanner(seconds){hud.holdBanner(seconds);},
  // Touch layout only (the card is at the top there): the quest's end card goes before the
  // level-up banner, any other card makes way for it.
  // From the moment the end card is queued (Astra 0009: the level-up came 3 s before it).
  get tipHoldsTop(){return touch&&(tips.showing?.questDone===true||queuedQuestDone()&&tips.questDoneWait<QUEST_DONE_HOLD);},
  yieldTip(seconds){
   if(!touch)return;
   if(tips.showing){tips.queue.unshift(tips.showing);tips.showing=null;hud.setTip(null);hud.setRing(null);}
   tips.yieldFor=Math.max(tips.yieldFor,seconds);
  },
  get dialogueOpen(){return dialogue.open;},
  get near(){return near!==null||lift.active||caveGate.near;},
  configureCombat,
  tickSlow(dt){slow.left=Math.max(0,slow.left-dt);updateSlowZoom();},
  resetSlow(){slow.left=0;},
  canVisitSanctuary(){return !content.QUESTS.some(quest=>quest.id===ELENA_FIGHT.quest)||log.isDone(ELENA_FIGHT.quest);},
  allows,
  beginAmbushScene,
  get sceneActive(){return scene.active;},
  // True while a new game's opening scene has not been able to start yet.
  get scenePending(){return scene.pending;},
  get cameraFocus(){return scene.active?scene.cameraFocus:elenaFight.cameraFocus;},
  // main.js death restart: Elena's phase to bring back (2 once she has turned in M08).
  elenaRetryPhase:()=>elenaFight.retryPhase(),
  // main.js cave arrival: Vivian took her at the end of M08; the saint no longer waits at the altar.
  // Not in chapter two either (no M08 there): its replayed fight summons her itself (stageFight).
  elenaResidentWanted:()=>elenaFight.residentWanted(!content.QUESTS.some(quest=>quest.id===ELENA_FIGHT.quest)||log.isDone(ELENA_FIGHT.quest)),
  resetCombatTransient(){slow.left=0;elenaFight.resetCombat?.();},
  get cutActive(){return elenaFight.cutActive;},
  get endingActive(){return elenaFight.endingActive;},
  // The warrior lies in the wagon bed during the opening: main.js keeps him off the ground snap.
  get holdsPlayer(){return scene.active&&scene.sleeping===true;},
  cancelGreatAttackFocus,
  get timeScale(){
   if(slow.left>0)return SLOW_SCALE;
   const windup=chargingGreatAttack();
   return windup&&windup.chargeProgress<1?GREAT_ATTACK_SLOW:1;
  },
  get lunge(){return scene.active?null:STRIKE_LUNGE;},
  // Where the current step is fought on this map (monster groups near it load first).
  // Where this quest's fight on the current map is: the current step, or a later
  // step of the same quest (M06 talks to the driver first, then the alpha pack
  // fights far across the plains). The map prepares that pack first.
  get questSpot(){
   if(!started)return null;const map=api.world?.mapId??mapId,step=log.step(),steps=log.quest()?.steps??[];
   // "Defeat any N" here and now: the nearest packs to the player come first,
   // not a later step's fight across the map (that queued the hunt behind it).
   if(step?.type==='defeat'&&!step.at)return null;
   for(const row of steps.slice(Math.max(0,steps.indexOf(step))))if(row.type==='defeat'&&row.at&&row.map===map)return row.at;
   return null;
  },
  get started(){return started;},
  // The quest panel's page: an errand id, or null for the main quest.
  get questPage(){return questPage;},
  selectPage,
  get replaying(){return replaying;},
  get log(){return log;},
  start({fresh=false,key,replay=false,onComplete=null}={}){
   if(api.world)api.world.ridingBlockers=castBlocks;
   if(openingCast){
    if(fresh){unbindOpening(openingCast);openingCast=null;}else cancelOpeningCast();
   }
   replaying=replay;onChapterEnd=onComplete;const settle=!replay&&api.settleQuest?settleQuest:null;
   log=createQuestLog({quests:content.QUESTS,storage:save.journey,key,settle});
   if(fresh||!log.load())log.reset();
   // Errands and greetings follow the same record (a replay keeps its own under its key).
   errands=createErrandLog({errands:content.ERRANDS??[],storage:save.journey,key:key?key+':errands':undefined,settle});
   if(fresh||!errands.load())errands.reset();
   // An old save read in the 11/27 order (quest-migration.js): settle the errand that took
   // over a main quest, then write the cursor in the new format.
   if(!fresh&&log.migration){const moved=log.migration.errand;if(moved)errands.adopt(moved.id,moved.state);log.save();}
   waves.bind(errands,key,replay,fresh);
   if(!fresh&&!replay&&api.hasSettledQuest){
    if(log.recoverSettled(api.hasSettledQuest)&&log.finished)onChapterEnd?.();
    errands.recoverSettled(api.hasSettledQuest);
   }
   if(errands.step('S08')?.id==='blade'&&(api.itemCount?.('alpha-fang-blade')??0)>0){
    errands.notify({type:'town',action:'craft',item:'alpha-fang-blade'});
   }
   caveGate.bind(key,fresh);
   errandPoll=0;greetKey=key?key+':greeted':GREET_KEY;loadGreeted();
   if(fresh){greeted.clear();try{save.journey.removeItem(greetKey);}catch{/* optional */}}
   pageKey=key?key+':page':PAGE_KEY;loadPage();if(fresh){questPage=null;storePage();}
   pickKey=key?key+':picks':PICK_KEY;if(fresh){try{save.journey.removeItem(pickKey);}catch{/* optional */}}
   elenaPhaseKey=key?key+':elena-phase':ELENA_PHASE_KEY;if(fresh){savedElenaPhase=1;try{save.journey.removeItem(elenaPhaseKey);}catch{/* optional */}}else loadElenaPhase();
   api.onTownEvent?.(event=>errandEvent(event));
   // A new game opens on the wolf at the wagon (once the cast is placed).
   scene.pending=fresh===true&&log.quest()?.id==='M00';scene.pendingFor=0;
   started=true;mapId=null;warmStoryVisuals();warmLoot();Object.assign(coachState,{index:0,moved:0,lastX:null,lastZ:null,alpha:null,shown:0,held:0,evaded:false,blocked:false});strike.foe=null;strike.play=null;
   rewardNotices.length=0;tips.queue.length=0;tips.showing=null;tips.step=null;hud.setTip(null);loadTips();if(fresh&&!replay){tips.seen.clear();try{save.journey.removeItem(TIP_KEY);}catch{/* optional */}}
   refresh();
   const quest=log.quest();if(quest)save.touch({title:quest.title,titleKey:quest.id});
  },
  // The reverse of start() (user, 2026-11-21: going back to the title reloaded the page and
  // ran the whole loading again). The play is put away, cast, wagon, markers, guide light,
  // tips, a scene or a talk in hand, so the title can stand on the same loaded world. The
  // record is not touched: start({fresh:false}) picks it up again.
  cancelRaidWarning,
  stop(){
   cancelOpeningCast();
   if(!started)return false;
   cancelRaidWarning();
   if(scene.active){try{endScene();}catch(error){console.warn('[MoonForest 0.3] scene left open',error);scene.active=false;showPlayer(true);api.input.setSuspended(false);}}
   scene.pending=false;scene.pendingFor=0;
   try{dialogue.cancel();}catch{/* nothing open */}talking=false;
   elenaFight.reset();heldDefeat=null;
   clearCast();caveGate.release();mapId=null;started=false;
   api.onTownEvent?.(null);hud.setQuestPages(null);errandMarks.clear();waves.stop();
   guide.visual?.hide();guide.key=null;guide.shown=false;
   try{api.setMapMarkers?.([]);}catch{/* optional */}
   rewardNotices.length=0;tips.queue.length=0;tips.showing=null;tips.step=null;
   hud.setTip(null);hud.setCaption(null);setPrompt(null);hud.setHint(null);hud.setRing(null);hud.setFocus(false);
   slow.left=0;slow.calm=0;
   restoreSlowZoom();
   staged.key=null;staged.busy=false;staged.next=0;
   return true;
  },
  // Jeffrey's defense errand: marks wave down while letting YOU DIED show, then restores on Restart (2026-12-04).
  interceptDeath:()=>started&&waves.playerDown(),
  restartAfterDeath:()=>started&&waves.onDeathRestart(),
  get waves(){return waves;},
  questDrops,
  defeat(event){
   if(!started||!event)return;
   const step=log.step(),row={type:'defeat',kind:event.family&&step?.kind===event.family?event.family:event.kind,family:event.family??null,source:event.kind,actor:event.actorDefinitionId??null,map:mapId};
   if(event.kind&&!event.wave)visitKills.add(event.kind);
   if(event.kind==='elena'&&event.phase===2&&elenaFight.holdsDefeat(step)){heldDefeat=row;return;}
   if(!step?.phase||event.phase===step.phase)emit(row);else errandEvent(row);
  },
  // Called behind the prologue: scenery and the path grid are ready before
  // the player sees the stage.
  prepare(id){
   placeProps(id);warmOpening(id);
  },
  prepareOpeningCast,cancelOpeningCast,
  update(dt,s){
   if(!started||disposed||!s.ready)return;
   hud.watchCover?.();flushRewardNotices(dt);
   if(s.mapId!==mapId){
    // arrive() may have built this place's cast behind the loading picture already.
    mapId=s.mapId;hudSpace?.rescan();visitKills.clear();if(castMap!==mapId)buildCast(mapId);if(!log.step()?.reading)emit({type:'reach',map:mapId});
    // The place's name in the middle of the screen on arrival (2026-11-20,
    // user). Not over the opening scene.
    if(!scene.pending&&!scene.active){const key='place.'+s.character,name=t(key);if(name!==key)hud.showPlace(name);}
   }
   // It waits for the wolf and the driver to be there (a few seconds at most): the stage stays covered meanwhile (boot.js).
   if(scene.pending){scene.pendingFor=(scene.pendingFor??0)+dt;try{if(beginAmbushScene()||scene.pendingFor>4){scene.pending=false;scene.pendingFor=0;}}catch(error){scene.pending=false;scene.pendingFor=0;console.warn('[MoonForest 0.3] ambush scene skipped',error);scene.active=false;releaseWolf(scene.wolf);api.input.setSuspended(false);}}
   const reading=log.step();
   // early (QUESTS): the camp's resident of this kind already fell on this visit (it does not come back until the next one).
   if(reading?.early&&reading.type==='defeat'&&reading.map===mapId&&visitKills.has(reading.kind)&&!livingFoe(reading.kind)){visitKills.delete(reading.kind);emit({type:'defeat',kind:reading.kind,map:mapId});}
   if(reading?.reading&&reading.type==='reach'&&reading.map===mapId&&!talking&&!dialogue.open&&api.battle.combatCount===0){
    talking=true;api.input.setSuspended(true);
    const playing=dialogue.play(content.DIALOGUES[reading.reading]);
    if(dialogue.open)onScene?.(reading.reading);
    void playing.then(played=>{if(played&&started&&log.step()===reading)emit({type:'reach',map:mapId});}).finally(()=>{talking=false;if(started&&!disposed)api.input.setSuspended(false);});
   }
   clueItems(dt);
   waves.update(dt,mapId,talking||dialogue.open);
   hidePlacedWagon();updateCover(dt);
   if(scene.active){try{updateScene(dt);}catch(error){console.warn('[MoonForest 0.3] ambush scene stopped',error);try{endScene();}catch{scene.active=false;showPlayer(true);api.input.setSuspended(false);}}cinema(scene.active);coach(0);updateGuide(dt,null);updateBubble(dt);return;}
   // Elena's turn plays as a short cut: captions and lines only, nothing else moves on.
   elenaInput.mapId=mapId;elenaInput.step=log.step();elenaInput.player=api.getPlayer?.()??null;
   elenaFight.update(dt,elenaInput);elenaInput.step=null;elenaInput.player=null;
   cinema(elenaFight.cutActive);
   if(elenaFight.cutActive){updateBubble(dt);updateGuide(dt,null);return;}
   // Strolling actors: talk range and markers follow where they stand now.
   for(const member of cast){const at=member.visual.position;if(at){member.x=at.x;member.z=at.z;}if(member.walkingIn)walkingIn(member,dt);}
   const playerActor=api.getPlayer?.()??null,player=playerActor?.position;
   if(wagonDown())poseWagonForStory();horseMotion(dt);wagonCollision(scene.active?null:wagonDown()||lift.active?'down':'up');
   driverMotion();
   caveGate.update(dt,{mapId,player:player??null,cleared:!content.QUESTS.some(quest=>quest.id===ELENA_FIGHT.quest)||log.isDone(ELENA_FIGHT.quest),free:!talking&&!dialogue.open&&!lift.active});
   const lifted=updateLift(dt,player);shaftMotion();if(lifted)return;
   if(player&&!talking&&!dialogue.open&&!lift.active){
    let best=null,bestSq=TALK_RANGE_SQ,inRange=0;
    for(const member of cast){if(member===fallen.member)continue;const dx=member.x-player.x,dz=member.z-player.z,sq=dx*dx+dz*dz;if(sq<TALK_RANGE_SQ){inRange++;if(sq<bestSq){best=member;bestSq=sq;}}}
    // When two NPCs stand inside TALK_RANGE (e.g. Halifa and Valtan, 2.5 m apart), prefer the one
    // the player/camera is actually facing so standing in front of one never talks to the one behind.
    if(inRange>1){
     let fx=0,fz=0,hasFacing=false;
     const fp=api.world?.firstPerson;
     if(fp?.active&&typeof fp.heading==='function'){const h=fp.heading();if(Number.isFinite(h)){fx=Math.sin(h);fz=Math.cos(h);hasFacing=true;}}
     else if(Number.isFinite(playerActor?.rotation?.y)){const h=playerActor.rotation.y-(api.forwardYaw?.()??0);fx=Math.sin(h);fz=Math.cos(h);hasFacing=true;}
     if(hasFacing){
      let bestScore=Infinity;
      for(const member of cast){
       if(member===fallen.member)continue;
       const dx=member.x-player.x,dz=member.z-player.z,sq=dx*dx+dz*dz;
       if(sq>=TALK_RANGE_SQ)continue;
       const dist=Math.sqrt(sq),dot=dist>1e-4?(dx*fx+dz*fz)/dist:1;
       const score=dist-dot*.85;
       if(score<bestScore){bestScore=score;best=member;}
      }
     }
    }
    near=best;
    // A quest target or clue in reach while foes are still fighting: say why nothing opens (2026-11-27
    // browser playtest: the cave trace looked dead while a shaman behind the hobgoblin was alive).
    const blocked=near&&api.battle.combatCount>0?near:null;
    if(blocked)near=null;
    if(blocked&&(blocked.npc.clue===true||log.isTarget(blocked.npc.id)||errandMarks.has(blocked.npc.id)))showTalkPrompt(blocked,'blocked');
    else if(near){
     const quest=log.isTarget(near.npc.id)||(near.npc.waves===false?quietMarks:errandMarks).has(near.npc.id),clue=near.npc.clue===true;
     showTalkPrompt(near,clue?'inspect':quest?'quest':'idle');
    }else{const alt=caveGate.near?caveGate.prompt:api.world?.treasureInteract?.prompt??null;setPrompt(alt&&api.battle.combatCount===0?alt:null);}
   }
   if((errandPoll-=dt)<=0){errandPoll=1;if(deliveryOpen())refreshErrands();}
   updateBubble(dt);shieldTalk();coach(dt);updateSlow(dt);configureCombat();contextTips();runTips(dt);stageFight(player);updateGuide(dt,player);updateMarkers(player);
  },
  // main.js, after the warrior's own step and before the map's solids: people and living monsters are
  // bodies (body-block.js). Not in a scene that places him itself, at the wagon lift, or under a gallop
  // charge's monsters (the charge rams them). bodyList is reused; nothing here is kept between calls.
  blockBodies(position,previous,radius,monsters=true){
   if(!started||disposed||scene.active||lift.holding||elenaFight.cutActive)return 0;
   let count=0;
   for(const member of cast){
    if(member.npc.clue===true||member===fallen.member)continue;
    const at=member.visual.position;if(!at)continue;
    bodyList[count*3]=at.x;bodyList[count*3+1]=at.z;bodyList[count*3+2]=radius+NPC_BODY_RADIUS;count++;
   }
   if(monsters&&!api.world.riding?.galloping){
    const foes=api.battle.encounters;
    if(foes)for(let index=0;index<foes.length;index++){
     const foe=foes[index],at=foe.actor?.position;
     if(!at||!foe.brain||foe.storyHold||!isEnemySolid(foe))continue;
     // Its own contact distance (boss-encounter.js) or wider: stopped here, the warrior no longer shoves it.
     const own=foe.contactSeparation?.()??0;
     bodyList[count*3]=at.x;bodyList[count*3+1]=at.z;bodyList[count*3+2]=Math.max(own,(foe.radius??.4)+radius)+.01;count++;
    }
   }
   return count?blockBodies(position,previous,bodyList,count):0;
  },
  // QA: a cast member's visual (gesture, position) by NPC id.
  castVisual:id=>cast.find(member=>member.npc.id===id)?.visual??null,
  // Zero-allocation iterator over visible story NPCs & wagon horse for actor-contact-shadows.js.
  forEachCastShadow(fn){
   if(!started||disposed)return;
   for(let i=0;i<cast.length;i++){
    const member=cast[i];if(member.npc.clue===true||member===fallen.member)continue;
    const at=member.visual?.position;if(!at)continue;
    const r=member.npc.kind==='animal'?0.48:0.56;
    fn(at.x,at.y,at.z,r,r,member.visual?.root?.rotation?.y??0);
   }
   if(wagonHorse?.root?.position&&wagonHorse.root.isEnabled?.()){
    const p=wagonHorse.root.position;
    fn(p.x,p.y,p.z,1.0,1.55,wagonHorse.root.rotation?.y??0);
   }
  },
  // The map's cast once it has been built (first frame there): a promise for all its models, else null.
  castReady:id=>castMap===id?castSettled:null,
  // A map trip, behind its loading picture: build the place's cast now, so its
  // models load and upload while the picture still covers the stage. update()
  // cannot do it then (the game is not ready until the trip ends), and waiting
  // for it only ran out the wait: the cover stayed 4 s longer and the five
  // village folk still loaded in play (2026-11-23 record: a 235 ms task and
  // five 2048 px uploads at +5.5 s). A promise for the models, else null.
  arrive(id){
   if(!started||disposed||!id)return null;if(castMap!==id)buildCast(id);
   // Pre-decode this map's speaker portraits (plus hero) behind the arrival cover so the first
   // dialogue line after entering a map never opens with a blank portrait frame.
   const arts=[portraitFor('나')];
   for(const member of cast){const art=portraitFor(member.npc.name);if(art)arts.push(art);}
   const portraits=dialogue.warm?.(arts)??null;
   // The cut pieces of Elena's fight (arms, rift) compile behind the loading picture in her cave.
   const cut=log.quest?.()?.id===ELENA_FIGHT.quest&&!log.isDone(ELENA_FIGHT.quest)?elenaFight.prepare(id):null,castReady=castMap===id?castSettled:null;
   // The quest marks read this map's variant behind the same cover (2026-12-01: built in play, 48 ms).
   let marks=null;try{if(createMarkers&&api.world?.scene){markers??=createMarkers(api.world.scene);marks=markers.warm?.()??null;}}catch{/* built on first use instead */}
   const parts=[castReady,portraits,cut,marks].filter(Boolean);
   return parts.length>1?Promise.all(parts).then(([settled])=>settled):parts[0]??null;
  },
  inspectDialogueOpen:()=>dialogue.inspectOpen(),
  inspect:()=>({sceneTime:scene.active?+scene.time.toFixed(2):null,driver:fallen.state,lift:lift.active?{x:lift.spot.x,z:lift.spot.z,count:lift.count}:null,started,mapId,cast:cast.map(member=>({id:member.npc.id,x:member.x,z:member.z})),near:near?.npc.id??null,quest:log.quest()?.id??null,step:log.step()?.id??null,objective:log.objective(),dialogue:dialogue.open,hint:coachState.index,guideVisible:guide.visual?.visible===true,guide:guide.key,guideAt:guide.key?{x:+guide.track.position.x.toFixed(1),z:+guide.track.position.z.toFixed(1)}:null,tips:[...tips.seen],tip:tips.showing?.id??null,justGuards:combatState.justCount}),
  dispose(){if(disposed)return;cueCombat(false);disposed=true;caveGate.dispose();elenaFight.dispose();cinema(false);if(api.world?.ridingBlockers===castBlocks)api.world.ridingBlockers=null;hudSpace?.dispose();hudSpace=null;restoreSlowZoom();zoom.camera=null;cancelOpeningCast();cancelRaidWarning();api.onTownEvent?.(null);stopSleepPose();doc.removeEventListener('keydown',onKey,true);guide.visual?.dispose();guide.visual=null;clearCast();markers?.dispose();markers=null;api.setMapMarkers?.([]);dialogue.dispose();hud.dispose();},
 };
}
