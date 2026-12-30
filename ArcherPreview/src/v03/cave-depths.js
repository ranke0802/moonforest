// The cave awake (0.4, user 2026-12-24: "마녀의 동굴이 던전화 되도록"; Docs/0.3/PLAN.md: the way down past the broken suppressor, on the
// waves of the palisade). Since Vivian broke what held the mana stone down (suppressor.js), what sleeps in the cave gets up again and
// again. At the small broken suppressor by the mouth of the cave a run begins: a level, a way through the rooms that is another each
// time, and in every room those who have got up there. A room is empty: the light leads to the next. The last one is the altar.
//
// Pure rules first (depthPlan: level and number of the run -> rooms, foes, what is odd about them), then the run itself, which only
// asks the raid of the visit (defense-waves.js) for one room after another. Nothing of a map is kept past the visit.
// The errand that opens it (data/chapter1.js W02, step type 'depths') is over after its last level; the cave goes on for ever.
import {t} from './i18n.js';
import {SUPPRESSORS} from './suppressor.js';
import {newer} from './cave-new/switch.js';
import {DEPTHS,DEPTH_WAYS as NEW_WAYS} from './cave-new/places.js';

const STORE_KEY='v04-depths-v1';
// Where the cave is wide enough to fight; near: how near its middle one has to come.
export const DEPTH_ROOMS=newer(Object.freeze({
 refuge:Object.freeze({x:-30,z:19,near:8}),lab:Object.freeze({x:-35,z:-17,near:8.5}),hall:Object.freeze({x:7,z:27,near:8.5}),plaza:Object.freeze({x:35,z:9,near:9}),altar:Object.freeze({x:29,z:-28,near:11}),
}),DEPTHS);
// Ways from the mouth to the altar, each along the cave's own paths (witch-cave-layout.js CAVE_ROUTES).
export const DEPTH_WAYS=newer(Object.freeze([['refuge','lab','altar'],['hall','plaza','altar'],['refuge','hall','plaza','altar'],['refuge','lab','plaza','altar']].map(Object.freeze)),NEW_WAYS);
// What may be odd about a level, from the second on.
export const DEPTH_ODDS=Object.freeze({tough:Object.freeze({hp:1.25}),fierce:Object.freeze({damage:1.2}),many:Object.freeze({more:1})});
const dice=seed=>{let s=seed>>>0||1;return ()=>{s=(s+0x6D2B79F5)>>>0;let v=Math.imul(s^s>>>15,1|s);v=v+Math.imul(v^v>>>7,61|v)^v;return ((v^v>>>14)>>>0)/4294967296;};};
export function depthPlan(level,run=0){
 const n=Math.max(1,level|0),rnd=dice(n*7919+run*104729+17),ways=n<2?DEPTH_WAYS.slice(0,2):DEPTH_WAYS,way=ways[Math.floor(rnd()*ways.length)],odds=Object.keys(DEPTH_ODDS),odd=n<2?null:odds[Math.floor(rnd()*odds.length)],twist=DEPTH_ODDS[odd]??{};
 // Played 2026-12-25: with .14 a level, a bear of full life in every room and more foes each level, the third had three times the life of
 // the first to cut through (530 s of fighting). Now a level is about a fifth longer than the one before it.
 const hp=(1+.06*(n-1))*(twist.hp??1),damage=(1+.07*(n-1))*(twist.damage??1);
 const pick=()=>{const v=rnd();return n>=3&&v<.14?'corrupted-bear':n>=2&&v<.38?'ghoul-warrior':v<(n>=2?.62:.3)?'corrupted-wolf':'zombie';};
 const rooms=way.map((id,i)=>{
  const last=i===way.length-1,count=Math.min(8,3+Math.floor((n-1)*.34)+(i>0?1:0)+(twist.more??0)),queue=Array.from({length:count},pick);
  // One bear a room is enough; at the altar the last to get up is a ghoul in arms, and from the fourth level on a bear beside it.
  // So is one ghoul in arms: two in every room made a room of the second level a hundred seconds long (played 2026-12-25).
  for(let k=0,bears=0,lords=0;k<queue.length;k++)if(queue[k]==='corrupted-bear'&&bears++||queue[k]==='ghoul-warrior'&&(last||lords++))queue[k]='zombie';
  if(last){queue.push('ghoul-warrior');if(n>=4)queue.push('corrupted-bear');}
  return Object.freeze({id,at:DEPTH_ROOMS[id],queue:Object.freeze(queue),last});
 });
 // lord: what the last to get up has of a ghoul's life, less in the first levels (at the first it alone took 100 s, 2026-12-24); guard: one
 // in a room on the way.
 return Object.freeze({level:n,odd,hp,damage,lord:Math.min(1,.52+.04*n),guard:Math.min(.7,.24+.03*n),bear:Math.min(1,.16+.04*n),maxAlive:n>=4?5:4,rooms:Object.freeze(rooms)});
}
// The first time a level is quieted, and every time after.
export function depthReward(level,first){return first?{gold:100+30*level,shards:1+Math.floor(level/3),potions:level%2?0:1}:{gold:40+10*level,shards:level%2,potions:0};}

export function createCaveDepths({api,storage=()=>null,hud,content,touch=false,busy=()=>false,announce=()=>{},results=()=>{},refresh=()=>{},focus=()=>{}}){
 const errand=(content.ERRANDS??[]).find(row=>row.steps.some(step=>step.type==='depths'))??null,id=errand?.id??null,step=errand?.steps.find(row=>row.type==='depths')??null,goal=step?.stages.length??0;
 const spot={map:SUPPRESSORS.map,x:0,z:0,radius:3},npcGoal={map:null,npc:null},stone=SUPPRESSORS.small;
 let log=null,key=STORE_KEY,best=0,runs=0,replaying=false,run=null,kept=null,near=false,prompt=null,promptLevel=-1,promptWord='';
 const world=()=>api.world,open=()=>!!(errand&&log)&&(log.isActive(id)&&log.step(id)===step||log.isFinished(id));
 function load(){best=runs=0;try{const v=JSON.parse(storage()?.getItem(key)??'null');if(v){best=Math.max(0,v.best|0);runs=Math.max(0,v.runs|0);}}catch{/* from the beginning */}}
 function save(){try{storage()?.setItem(key,JSON.stringify({best,runs}));}catch{/* this visit only */}}
 const next=()=>Math.max(best,log?.isActive(id)?log.count(id):0)+1;
 // where: 'mouth', the stone a run begins at; 'altar', the great one by the altar, from which one is back at the mouth (130 m of empty cave
 // after every level were a chore: played 2026-12-24).
 let where=null;const seen={x:0,z:0};
 function setNear(at){
  // Asked every frame while one stands there: the words are made only when the stone, the level or the language is another.
  const level=at==='mouth'?next():0,word=at?t('depths.stone'):'';if(at===where&&level===promptLevel&&word===promptWord)return;where=at;near=at!==null;promptLevel=level;promptWord=word;
  const label=at==='altar'?t('depths.back'):t('depths.enter',{n:level});prompt=near?{key:touch?null:'E',name:t('depths.stone'),action:label,mark:null,label,act:'push'}:null;
 }
 const byAltar=()=>Math.hypot(seen.x-SUPPRESSORS.great.x,seen.z-SUPPRESSORS.great.z)<20;let altar=false;
 const residents=on=>world()?.chapterResidents?.rest?.(on);
 function stop(){run?.raid?.stop?.();if(run)residents(false);run=null;}
 // Beaten: she wakes at the broken stone by the mouth, whole again. (Until 2026-12-24 the run only ended: she stood up where she
 // had fallen, with no life left. Seen in play.)
 function toMouth(){try{api.resetStage?.({x:stone.x+Math.sin(stone.yaw)*2.6,z:stone.z+Math.cos(stone.yaw)*2.6,map:SUPPRESSORS.map});}catch(error){console.warn('[MoonForest 0.4] depths restore',error);}}
 function wakeAtStone(){
  toMouth();
  const combat=api.battle?.combat,controller=api.getController?.();if(combat)combat.hp=combat.maxHp??combat.hp;
  if(controller&&Number.isFinite(controller.maxStamina))controller.stamina=controller.maxStamina;
  try{api.battle?.onChange?.(api.battle);}catch{/* HUD refresh only */}
  api.playSound?.('revive');
 }
 function begin(){
  if(!near||run||!open())return false;if(where==='altar'){setNear(null);toMouth();api.playSound?.('v04_light_gather',{volume:.7,rate:.9});return true;}
  const level=next(),same=kept?.plan.level===level?kept:null;const plan=same?.plan??depthPlan(level,runs);run={plan,k:same?.k??0,phase:'walk',raid:null,left:-1,wait:0};kept=null;if(!same){runs++;save();}setNear(null);residents(true);
  // What she has quieted is behind her: from the stone straight to the last of those rooms (24 s of empty cave after every fall, 2026-12-25).
  if(run.k>0){const at=plan.rooms[run.k-1].at,to=plan.rooms[run.k].at;try{api.resetStage?.({x:at.x,z:at.z,yaw:Math.atan2(to.x-at.x,to.z-at.z),map:SUPPRESSORS.map});}catch(error){console.warn('[MoonForest 0.4] depths way',error);}}
  api.playSound?.('boss_warning',{volume:.5,rate:.8});const odd=run.plan.odd;hud.flash?.(t('depths.start',{n:level})+(odd?' · '+t('depths.odd.'+odd):''),{now:true,seconds:3,tone:'crimson'});focus(id);refresh();return true;
 }
 function wake(player){
  const room=run.plan.rooms[run.k],at=room.at,raid=world()?.chapterResidents?.raid?.();if(!raid)return;
  // They get up on the far side of the room.
  const dx=at.x-player.x,dz=at.z-player.z,far=Math.hypot(dx,dz)||1,from={x:at.x+dx/far*4.5,z:at.z+dz/far*4.5};
  if(!raid.begin({stage:run.plan.level,queue:[...room.queue],hp:run.plan.hp,damage:run.plan.damage,elite:{hp:room.last?run.plan.lord:run.plan.guard,damage:1},eliteKind:'ghoul-warrior',kindHp:{'corrupted-bear':run.plan.bear},at,from,front:-Infinity,rise:true,family:'own',maxAlive:run.plan.maxAlive}))return;
  raid.go();run.raid=raid;run.phase='fight';run.left=-1;api.playSound?.('boss_warning',{volume:.45,rate:1});hud.flash?.(t('depths.room',{k:run.k+1,m:run.plan.rooms.length}),{now:true,seconds:2,tone:'crimson'});
 }
 function emptied(){
  run.raid.end();run.raid=null;run.k++;run.phase='walk';
  if(run.k<run.plan.rooms.length){hud.flash?.(t('depths.next',{k:run.k,m:run.plan.rooms.length}),{seconds:2.6});refresh();return;}
  const level=run.plan.level,first=level>best;run=null;residents(false);if(first){best=level;save();}
  hud.flash?.(t('depths.done',{n:level}),{seconds:3.2});if(!replaying)pay(level,first);if(log.isActive(id)&&level<=goal)results([log.clear(id,level)]);refresh();
 }
 function pay(level,first){
  const row=depthReward(level,first),parts=[],summary={xp:0,gold:0,potions:0,armor:null};
  try{if(api.creditGold?.(`v04-depths-${level}-${first?'first':runs}`,row.gold)){parts.push(t('reward.gold',{n:row.gold}));summary.gold=row.gold;}}catch(error){console.warn('[MoonForest 0.4] depths gold',error);}
  try{if(row.shards&&api.grantItem?.('rune-shard',row.shards))parts.push(t('depths.shards',{n:row.shards}));}catch(error){console.warn('[MoonForest 0.4] depths shards',error);}
  try{if(row.potions){const n=api.addPotions?.(row.potions)??0;if(n>0){parts.push(t('reward.potions',{n}));summary.potions=n;}}}catch(error){console.warn('[MoonForest 0.4] depths potions',error);}
  if(parts.length)announce(parts,summary);
 }
 return {
  get errand(){return errand;},get near(){return near;},get prompt(){return prompt;},get running(){return !!run;},get best(){return best;},
  bind(errands,storeKey,replay=false,fresh=false){stop();setNear(null);log=errands;replaying=replay;key=storeKey?storeKey+':depths':STORE_KEY;if(fresh){best=runs=0;try{storage()?.removeItem(key);}catch{/* optional */}}else load();},
  begin,stop,
  objective(errandId){
   if(errandId!==id||!open()||!log.isActive(id))return null;
   if(run)return run.phase==='fight'?t('depths.objective.fight',{n:run.plan.level,k:run.k+1,m:run.plan.rooms.length,left:run.raid?.left??0}):t('depths.objective.walk',{n:run.plan.level,k:run.k+1,m:run.plan.rooms.length});
   // By the altar the light leads to the great stone: it says so.
   const done=log.count(id);return done>=goal?t('depths.objective.report'):byAltar()?t('depths.back'):t('depths.objective.idle',{n:done+1,total:goal});
  },
  // Where the light leads: the next room while a run is on; else the stone, or whoever is to be told.
  guide(){
   if(run){const at=run.plan.rooms[run.k]?.at;if(!at||run.phase!=='walk')return null;spot.x=at.x;spot.z=at.z;return spot;}
   if(!open()||!log.isActive(id))return null;if(log.count(id)>=goal){npcGoal.map='village';npcGoal.npc=step.targets[0];return npcGoal;}
   // By the altar the light leads to the great stone, which brings one back to the mouth.
   const G=SUPPRESSORS.great,by=byAltar()?G:stone,out=by===G?2.2:1.6;
   spot.x=by.x+Math.sin(by.yaw)*out;spot.z=by.z+Math.cos(by.yaw)*out;return spot;
  },
  playerDown(){if(run)run.phase='down';return false;},
  // Rooms already quieted stay so, for this visit: only the one she fell in begins again.
  onDeathRestart(){if(run?.phase!=='down')return false;kept={plan:run.plan,k:run.k};stop();wakeAtStone();hud.flash?.(t('depths.lost'));refresh();return true;},
  update(dt,{mapId,player,free=true}){
   if(player){seen.x=player.x;seen.z=player.z;}
   if(mapId===SUPPRESSORS.map&&!run&&altar!==byAltar()){altar=!altar;refresh();}
   if(mapId!==SUPPRESSORS.map){kept=null;if(run){run=null;api.toast?.(t('depths.left'));refresh();}setNear(null);return;}
   if(!run){setNear(!player||!free||!open()?null:Math.hypot(player.x-stone.x,player.z-stone.z)<2.2?'mouth':Math.hypot(player.x-SUPPRESSORS.great.x,player.z-SUPPRESSORS.great.z)<3?'altar':null);return;}
   setNear(null);if(run.phase==='down'||!player)return;
   if(run.phase==='walk'){
    if(run.wait>0){run.wait-=dt;return;}const room=run.plan.rooms[run.k];
    if(!busy()&&Math.hypot(player.x-room.at.x,player.z-room.at.z)<room.at.near){run.wait=1;wake(player);}
    return;
   }
   if(run.raid.disposed){run=null;residents(false);api.toast?.(t('depths.left'));refresh();return;}
   const left=run.raid.left;if(left!==run.left){run.left=left;refresh();}if(run.raid.done)emptied();
  },
  inspect:()=>({best,runs,run:run?{level:run.plan.level,k:run.k,phase:run.phase,rooms:run.plan.rooms.map(row=>row.id),odd:run.plan.odd}:null}),
 };
}
