// Jeffrey's defense errand for 0.3 (W01, 2026-11-27, user: "점점 강해지게
// 마물들이 몰려오고 있어요" in ten stages; a loss goes back to before the talk).
//
// Two parts with different lifetimes:
//  - createWaveRaid: the foes of one village visit (map scope). Owned by
//    chapter-resident-visits.js, disposed with the visit. It reuses the chapter
//    foe factory (shared source model per kind, skeleton/animator/state per
//    actor) and spawns one actor at a time, at most maxAlive alive.
//  - createWaveErrand: the errand side inside the story (scene scope). It keeps
//    no map object past a stage: the raid is looked up when a stage starts and
//    dropped when it ends, is cancelled or the map changes.
import {t,speaker} from './i18n.js';
import {ENEMY_ARENA_RADIUS,enemyLimitAt} from '../world-limits.js';
import {stacklessError} from '../map-load-lifetime.js';
import {CHAPTER_ONE_HP,V03_MONSTER_HP_MULTIPLIER} from './monster-hp.js';

const STORE_KEY='v03-waves-v1';
export const WAVE_KINDS=Object.freeze({goblin:'goblin-warrior',archer:'goblin-archer',elite:'hobgoblin-boss'});
// The wave elite starts at 60% of the forest boss's HP and 75% of its attack, then takes the stage multiplier.
export const WAVE_ELITE=Object.freeze({hp:.6,damage:.75});
// Metres from the palisade spot: wide enough to cover the whole village so wave
// foes invade into Montheim instead of leashing back to the north entrance.
const WILD_GROUND=Object.freeze({radius:15,combatRadius:9,wanderRadius:2.4,returnRadius:1,reengageRadius:13});
const HOLD_RADIUS=160,ENGAGE_RADIUS=160,TICK=.25,SPAWN_CLEARANCE=.42;

// The stage's foes in arrival order: archers spread among the goblins, the
// elites last (they come in once the first ones fall).
export function waveQueue(row,kinds=WAVE_KINDS){
 const goblins=Math.max(0,row?.goblin|0),archers=Math.max(0,row?.archer|0),elites=Math.max(0,row?.elite|0),queue=[];
 let placed=0;
 for(let i=0;i<goblins;i++){
  queue.push(kinds.goblin);
  if(archers&&placed<archers&&Math.floor((i+1)*archers/goblins+.5)>placed){queue.push(kinds.archer);placed++;}
 }
 for(;placed<archers;placed++)queue.push(kinds.archer);
 for(let i=0;i<elites;i++)queue.push(kinds.elite);
 return queue;
}
export function wavePlan(step,stage){
 const row=step?.stages?.[stage-1];if(!row)return null;
 const kinds={...WAVE_KINDS,...step.kinds};
 return {stage,queue:waveQueue(row,kinds),hp:row.hp??1,damage:row.damage??1,elite:{...WAVE_ELITE,...step.elite},eliteKind:kinds.elite,kindHp:CHAPTER_ONE_HP,
  at:step.at,from:step.from,maxAlive:Math.max(1,step.maxAlive??6)};
}

// Formation slots: rows of three from a point along (dx,dz), free of walls when the map can tell.
function spot(navigation,point,index,spacing,dx,dz,frontZ){
 const col=index%3-1,row=Math.floor(index/3)%4,side=col+(row%2)*.5;
 const x=point.x+(dx*row-dz*side)*spacing,z=point.z+(dz*row+dx*side)*spacing;
 // The enemy limit where the slot is: in 0.3 the village's north exit road reaches past the 48 m circle.
 const free=(px,pz)=>{if(pz<frontZ)return false;if(!navigation?.free)return true;try{const p={x:px,z:pz};return navigation.free(p,SPAWN_CLEARANCE,enemyLimitAt(p));}catch{return true;}};
 if(free(x,z))return {x,z};
 for(let ring=1;ring<=4;ring++)for(let i=0;i<8;i++){
  const angle=i/8*Math.PI*2,cx=x+Math.cos(angle)*ring*.7,cz=z+Math.sin(angle)*ring*.7;
  if(free(cx,cz))return {x:cx,z:cz};
 }
 return {x:point.x,z:point.z};
}
const cancelled=()=>stacklessError(()=>Object.assign(new Error('wave cancelled'),{name:'AbortError'}));

// plan.fury: "다쳐도 물러서질 않아요" (chapter 2, E30; user 2026-12-26). An ordinary cut hurts it and stops nothing it does, it is not pushed
// back by one and never steps back of itself. A heavy blow still throws it down: that is how such a one is held off.
export function enrage(enc){
 const b=enc.brain;if(!b)return;enc.unshaken=true;b.retreatCooldown=Infinity;const hit=b.hit;
 b.hit=function(how={}){return hit.call(this,how.heavy||how.stun||how.knockdown||how.forceDown?how:{...how,keepPattern:true});};
}

// tune: the stage's scale on one foe (HP once; damage on every hit and shot).
export function tuneWaveFoe(enc,kind,plan){
 const elite=kind===plan.eliteKind,hpScale=plan.hp*(elite?plan.elite.hp:1)*(plan.kindHp?.[kind]??1),damageScale=plan.damage*(elite?plan.elite.damage:1);
 const base=enc.profile;
 if(base){
  const profile={...base,damage:Math.round(base.damage*damageScale)};enc.profile=profile;
  // Melee and boss moves carry the brain's (unscaled) damage; shots read enc.profile.
  enc.attackDamage=event=>event?.damage!=null?Math.round(event.damage*damageScale):profile.damage;
  const v03Mul=enc.world?.gameplayV03===true?V03_MONSTER_HP_MULTIPLIER:1;
  if(enc.brain){enc.brain.maxHp=enc.brain.hp=Math.max(1,Math.round(base.hp*hpScale*v03Mul));}
 }
 enc.waveElite=elite;enc.v03Tuned=true;if(plan.fury)enrage(enc);
 // One of a raid on the village: it may turn to the villagers who fight (militia/militia-prey.js).
 enc.raider=true;
}

export function createWaveRaid({world,battle,getPlayer,onDefeat,loadEnemies,loadBeasts=null,loadWild=null,onError=console.warn}){
 const map=world.mapId;
 let disposed=false,factory=null,factoryJob=null,beasts=null,beastJob=null,run=null,clock=0,next=0;
 const current=()=>!disposed&&world.mapId===map&&!world.scene?.isDisposed;
 function defeated(event){
  const r=run,record=r?.byId.get(event.id);
  if(!record||record.killed)return;
  record.killed=true;r.killed++;
  onDefeat?.({...event,family:r.plan.family==='own'||r.plan.wild?event.kind:'goblin',wave:r.plan.stage,...(r.plan.purse===false?{purse:false}:{})});
 }
 function getFactory(){
  return factoryJob??=Promise.resolve().then(loadEnemies).then(module=>{
   if(!current())throw cancelled();
   factory=module.createChapterEnemyFactory({world,battle,onDefeat:defeated,keepPrograms:true});return factory;
  }).catch(error=>{factoryJob=null;throw error;});
 }
 // Beasts gone over to the dark (chapter 2, E32): made by their own factory, held by their own territory.
 // The plains' own (wild-…, chapter 2's summer): theirs too, from the library the map holds anyway (wild-beasts.js).
 const isWild=kind=>kind.startsWith('wild-'),isBeast=kind=>kind.startsWith('corrupted-')||isWild(kind);
 let wild=null,wildJob=null;
 function getWild(){
  return wildJob??=Promise.resolve().then(()=>loadWild?.()).then(module=>{
   if(!current())throw cancelled();if(!module)throw new Error('no beasts here');
   wild=module.createWildBeastFactory({world,battle,onDefeat:defeated});return wild;
  }).catch(error=>{wildJob=null;throw error;});
 }
 function getBeasts(){
  return beastJob??=Promise.resolve().then(()=>loadBeasts?.()).then(module=>{
   if(!current())throw cancelled();if(!module)throw new Error('no beasts here');
   beasts=module.createCorruptedBeastFactory({world,battle,onDefeat:defeated});return beasts;
  }).catch(error=>{beastJob=null;throw error;});
 }
 const alive=r=>{let n=0;for(const record of r.records)if(!record.killed)n++;return n;};
 function march(record){const b=record.handle.encounter.brain;if(b&&b.hp>0&&!b.engaged)b.returning=true;}
 function pump(r){
  if(r!==run||!current()||r.ended||r.pending||!r.queue.length||clock<r.retryAt||alive(r)>=r.plan.maxAlive)return;
  const kind=r.queue.shift(),index=r.spawned++,plan=r.plan,navigation=world.navigation;
  // Rows stack away from the palisade, so every foe arrives outside it (2026-11-30, user: they appeared inside).
  const front=plan.front??plan.at.z,from=spot(navigation,r.origin,index,isWild(kind)?2.7:1.5,-r.dx,-r.dz,front),rally=spot(navigation,r.rally,index,1.7,-r.dx,-r.dz,front);
  const id=`wave-${plan.stage}-${index+1}`,valid=()=>current()&&run===r;
  r.pending++;
  (isWild(kind)?getWild():isBeast(kind)?getBeasts():getFactory()).then(made=>valid()?made.create({kind,id,x:from.x,z:from.z,yaw:Math.atan2(plan.at.x-from.x,plan.at.z-from.z),
   home:plan.wild?{x:plan.from.x,z:plan.from.z,...WILD_GROUND}:{x:plan.at.x,z:plan.at.z,radius:HOLD_RADIUS,combatRadius:8},player:getPlayer(),isCurrent:valid,...(plan.rise&&kind==='zombie'?{emerge:true}:{})}):null)
   .then(handle=>{
    if(!handle)return;
    if(!valid()){handle.dispose();return;}
    // sent: one of a raid's, whatever its kind; those who live on the map have no part in it (chapter-stage.js).
    const enc=handle.encounter;enc.sent=true;
    if(isBeast(kind)){
     const b=enc.brain;if(b)b.hp=b.maxHp=Math.max(1,Math.round((b.maxHp??b.hp)*plan.hp));
     if(isWild(kind)){enc.raider=enc.v03Tuned=true;if(plan.damage!==1&&enc.attackDamage){const whole=enc.attackDamage.bind(enc);enc.attackDamage=event=>Math.round(whole(event)*plan.damage);}}
     const record={id,kind,handle,killed:false,own:true};r.records.push(record);r.byId.set(id,record);return;
    }
    tuneWaveFoe(enc,kind,plan);
    // Its "home spot" is a place at the palisade: walking back there is the march in.
    enc.spawn.x=rally.x;enc.spawn.z=rally.z;
    const record={id,kind,handle,killed:false};r.records.push(record);r.byId.set(id,record);
    if(r.engaged)march(record);
   })
   .catch(error=>{
    if(!valid()||error?.name==='AbortError')return;
    // A beast that cannot come (its model, no safe ground): once more, then one of the dead comes in its place. The count is a quest's: nobody is missing.
    // Of the plains' own nothing else can take the place: asked for again until it comes.
    if(isWild(kind)){r.queue.unshift(kind);r.spawned--;r.retryAt=clock+2;onError('[MoonForest] wave beast '+kind,error);return;}
    if(isBeast(kind)){r.queue.unshift((r.beastless=(r.beastless??0)+1)<2?kind:'zombie');r.spawned--;r.retryAt=clock+1;onError('[MoonForest] wave beast '+kind,error);return;}
    // Try that foe again a little later; after three failures the stage goes on without it.
    if(++r.failures<3){r.queue.unshift(kind);r.spawned--;r.retryAt=clock+2;}else r.total--;
    onError('[MoonForest] wave foe '+kind,error);
   })
   .finally(()=>{r.pending--;pump(r);});
 }
 function stop(){
  const r=run;run=null;
  if(r)for(const record of r.records)record.handle.dispose();
 }
 function tick(r){
  const p=getPlayer()?.position,at=r.plan.at;
  for(let i=r.records.length-1;i>=0;i--){
   const record=r.records[i],enc=record.handle.encounter;
   if(record.killed){
    // A corpse leaves once it has faded; the last one of a kind still to come
    // stays (its source model would otherwise be released and loaded again).
    if(enc.corpseGone&&(r.ended||!r.queue.includes(record.kind)||r.records.some(other=>other!==record&&other.kind===record.kind))){r.records.splice(i,1);record.handle.dispose();}
    continue;
   }
   if(record.own||!r.engaged||r.ended||!p)continue;
   const b=enc.brain,a=enc.actor?.position;if(!b||!(b.hp>0)||!a)continue;
   const home=(p.x-at.x)**2+(p.z-at.z)**2<=HOLD_RADIUS*HOLD_RADIUS,near=(p.x-a.x)**2+(p.z-a.z)**2<=ENGAGE_RADIUS*ENGAGE_RADIUS;
   if(home&&near){if(!b.engaged){b.returning=false;b.engaged=true;}}
   else if(!b.engaged&&!b.returning&&(a.x-enc.spawn.x)**2+(a.z-enc.spawn.z)**2>.36)b.returning=true;
  }
  if(r.ended&&!r.records.length&&run===r)run=null;
  pump(r);
 }
 // The foes of a fight that is to come on this visit, behind the arrival picture: one of each kind goes through its whole preparation and is freed, its programs and
 // its model stay (chapter-enemy-encounter.js warm). S23 record 2026-12-26: the first goblin of a raid was put together as it came, with eight programs of its body
 // and its dagger, the longest stop of them 733 ms. isCurrent: ends where the picture goes.
 async function warm(kinds,{isCurrent=()=>true}={}){
  const own=[...new Set(kinds)].filter(kind=>!isBeast(kind)),valid=()=>current()&&!run&&isCurrent();if(!own.length||!valid())return [];
  try{const made=await getFactory();return valid()&&made.warm?await made.warm(own,{isCurrent:valid}):[];}
  catch(error){if(error?.name!=='AbortError')onError('[MoonForest] raid warm',error);return [];}
 }
 return {
  warm,
  get disposed(){return disposed||!current();},
  get running(){return !!run&&!run.ended;},
  get stage(){return run?.plan.stage??0;},
  get total(){return run?.total??0;},
  get killed(){return run?.killed??0;},
  get left(){return run?Math.max(0,run.total-run.killed):0;},
  get alive(){return run?alive(run):0;},
  get pending(){return run?.pending??0;},
  get done(){const r=run;return !!r&&!r.ended&&!r.queue.length&&!r.pending&&r.killed>=r.total;},
  // Prepare outside the towers. On go(), advance only to the exterior rally line.
  begin(plan){
   if(!current()||!plan?.queue?.length)return false;
   stop();
   // Formation and summon both honour the northern exit corridor beyond the village circle.
   const radius=Math.max(1,(enemyLimitAt(plan.from)??ENEMY_ARENA_RADIUS??48)-1.5),far=Math.hypot(plan.from.x,plan.from.z),k=far>radius?radius/far:1;
   const origin={x:plan.from.x*k,z:plan.from.z*k},length=Math.hypot(plan.at.x-origin.x,plan.at.z-origin.z)||1,dx=(plan.at.x-origin.x)/length,dz=(plan.at.z-origin.z)/length;
   run={plan,queue:[...plan.queue],total:plan.queue.length,killed:0,pending:0,spawned:0,records:[],byId:new Map(),engaged:false,ended:false,failures:0,retryAt:0,
    origin,dx,dz,rally:{x:plan.at.x-dx*2,z:plan.at.z-dz*2}};
   pump(run);return true;
  },
  go(){const r=run;if(!r||r.ended)return false;r.engaged=true;for(const record of r.records)if(!record.killed)march(record);pump(r);return true;},
  // The stage is over: no one else comes; corpses fade out on their own.
  end(){if(run)run.ended=true;},
  stop,
  update(dt){
   clock+=dt;if(!run||clock<next)return;next=clock+TICK;
   if(!current()){stop();return;}
   tick(run);
  },
  dispose(){if(disposed)return;disposed=true;stop();factory?.dispose();factory=null;factoryJob=null;beasts?.dispose();beasts=null;beastJob=null;wild?.dispose();wild=null;wildJob=null;},
 };
}

// ----- the errand side (story) -----
export function createWaveErrand({api,storage=()=>null,hud,content,results=()=>{},focus=()=>{},announce=()=>{},refresh=()=>{}}){
 const errand=(content.ERRANDS??[]).find(row=>row.steps.some(step=>step.type==='waves'))??null;
 const id=errand?.id??null,step=errand?.steps.find(row=>row.type==='waves')??null,total=step?.stages.length??0;
 // guide() hands back one of these two (the story's guide reads it at once, each frame).
 const spotGoal={map:null,x:0,z:0,radius:0},npcGoal={map:null,npc:null};
 // owed: the stage just held, waiting for Jeffrey's thanks (2026-11-30, user: the report talk started the
 // next stage at once; now it thanks and ends, and the next talk starts the next stage). Kept with the receipts.
 let log=null,key=STORE_KEY,receipts=new Set(),replaying=false,run=null,lost=false,owed=0;
 function loadReceipts(){
  receipts=new Set();owed=0;
  try{const value=JSON.parse(storage()?.getItem(key)??'null');if(Array.isArray(value?.paid))for(const n of value.paid)if(Number.isInteger(n)&&n>=1&&n<=total)receipts.add(n);if(Number.isInteger(value?.owed)&&value.owed>=1&&value.owed<total)owed=value.owed;}catch{/* none paid */}
 }
 function saveReceipts(){try{storage()?.setItem(key,JSON.stringify(owed?{paid:[...receipts],owed}:{paid:[...receipts]}));return true;}catch{return false;}}
 const ready=()=>!!(errand&&log);
 const cleared=()=>!ready()?0:log.isFinished(id)?total:log.count(id);
 const onStep=()=>ready()&&log.isActive(id)&&log.step(id)===step;
 const raidNow=()=>api.world?.mapId===step.map?api.world?.chapterResidents?.raid?.()??null:null;
 function stop(){run?.raid.stop();run=null;}
 function warm(stage){
  if(run){if(run.phase==='warm'&&run.stage===stage)run.idle=0;return;}
  const raid=raidNow(),plan=wavePlan(step,stage);
  if(!raid||!plan||!raid.begin(plan))return;
  run={stage,phase:'warm',raid,idle:0,snapshot:null,left:-1};
 }
 function snapshotNow(){
  const player=api.getPlayer?.(),controller=api.getController?.(),position=player?.position;
  if(!position)return null;
  return {x:position.x,z:position.z,hp:api.battle?.combat?.hp??api.battle?.playerHp??null,stamina:Number.isFinite(controller?.stamina)?controller.stamina:null,
   potions:api.itemCount?.('potion')??null,gear:api.gearCondition?.()??null};
 }
 function begin(stage){
  if(!onStep()||stage!==cleared()+1)return false;
  if(run&&(run.phase!=='warm'||run.stage!==stage))stop();
  warm(stage);
  if(!run){api.toast?.(t('waves.unavailable'));return false;}
  run.snapshot=snapshotNow();run.phase='fight';run.raid.go();lost=false;
  hud.flash?.(t('waves.start',{n:stage}),{now:true,seconds:2.6,tone:'crimson'});api.playSound?.('boss_warning',{volume:.52,rate:.95});focus(id);
  return true;
 }
 function pay(stage){
  if(replaying||receipts.has(stage))return;
  const row=step.stages[stage-1],parts=[],summary={xp:0,gold:0,potions:0,armor:null};
  // Gold ledger is idempotent per sourceId; record the local receipt only after credit succeeds so a storage/credit failure does not drop the reward.
  let goldOk=!row.gold||!api.creditGold;
  try{if(row.gold&&api.creditGold){const credited=api.creditGold(`v03-errand-${id}-${stage}`,row.gold);goldOk=credited!==false;if(credited){parts.push(t('reward.gold',{n:row.gold}));summary.gold=row.gold;}}}catch(error){goldOk=false;console.warn('[MoonForest 0.4] wave gold',error);}
  try{if(row.potions){const n=api.addPotions?.(row.potions)??0;if(n>0){parts.push(t('reward.potions',{n}));summary.potions=n;}}}catch(error){console.warn('[MoonForest 0.4] wave potions',error);}
  if(goldOk){receipts.add(stage);saveReceipts();}
  // The same reward show as quests and errands (reward-celebration.js via the story).
  announce(parts,summary);
 }
 function clear(){
  const stage=run.stage;run.raid.end();run=null;
  // The last stage is reported through the errand's own hand-in; the others are thanked first.
  if(stage<total)owed=stage;
  pay(stage);if(stage<total)saveReceipts();
  hud.flash?.(stage>=total?t('waves.allCleared',{n:stage}):t('waves.cleared',{n:stage}));
  results([log.clear(id,stage)]);
 }
 // A lost stage: back to the moment of the talk (place, health, stamina,
 // potions, gear wear). Stages already cleared stay cleared.
 function restore(){
  const snap=run.snapshot;run.raid.stop();run=null;lost=true;
  if(snap){
   try{api.resetStage?.({x:snap.x,z:snap.z,map:step.map});}catch(error){console.warn('[MoonForest 0.4] wave restore',error);}
   const combat=api.battle?.combat;
   if(combat&&Number.isFinite(snap.hp))combat.hp=Math.max(1,Math.min(combat.maxHp??snap.hp,snap.hp));
   const controller=api.getController?.();
   if(controller&&snap.stamina!==null)controller.stamina=Math.min(controller.maxStamina??snap.stamina,snap.stamina);
   const now=api.itemCount?.('potion');
   if(Number.isInteger(snap.potions)&&Number.isInteger(now)){
    if(now<snap.potions)api.grantItem?.('potion',snap.potions-now);else if(now>snap.potions)api.spendItem?.('potion',now-snap.potions);
   }
   if(snap.gear)api.restoreGearCondition?.(snap.gear);
   try{api.battle?.onChange?.(api.battle);}catch{/* HUD refresh only */}
  }
  api.playSound?.('revive');
  hud.flash?.(t('waves.lost'));refresh();
 }
 return {
  get errand(){return errand;},
  // Whether the stages are this one's to begin, and have been taken.
  leads(npc){return ready()&&step.targets.includes(npc)&&log.isActive(id);},
  get stage(){return run?.stage??0;},
  get phase(){return run?.phase??null;},
  get lost(){return lost;},
  cleared,
  bind(errands,storeKey,replay=false,fresh=false){stop();log=errands;replaying=replay;lost=false;key=storeKey?storeKey+':waves':STORE_KEY;loadReceipts();if(fresh&&(receipts.size||owed)){receipts.clear();owed=0;saveReceipts();}},
  // What the giver says now, or null (offer, the last report: errands.js).
  talk(npc,mainDone){
   if(!ready()||!step.targets.includes(npc))return null;
   if(!log.isActive(id)){if(!log.isFinished(id)&&log.offerFor(npc,mainDone)===errand)warm(1);return null;}
   if(!onStep())return null;
   const done=cleared();if(done>=total)return null;
   if(run&&run.phase!=='warm')return {kind:'wave-hold',errand,dialogue:errand.wait};
   if(owed&&owed===done)return {kind:'wave-thanks',errand,stage:done,dialogue:step.lines?.thanks??errand.wait};
   const stage=done+1;warm(stage);
   return {kind:'wave',errand,stage,dialogue:lost&&step.lines?.retry?step.lines.retry:step.stages[stage-1].line??errand.wait};
  },
  // After the talk was played. The offer's talk starts stage 1 once accepted.
  after(talk){
   if(!talk||talk.errand!==errand||!errand)return false;
   if(talk.kind==='offer'){begin(1);return true;}
   if(talk.kind==='wave'){begin(talk.stage);return true;}
   if(talk.kind==='wave-thanks'){owed=0;saveReceipts();refresh();return true;}
   return talk.kind==='wave-hold';
  },
  // The HUD line: "3/10단계 · 남은 마물 4" during a stage.
  objective(errandId){
   if(!ready()||errandId!==id||!onStep())return null;
   const done=cleared();
   if(run&&run.phase!=='warm')return t('waves.objective.fight',{n:run.stage,total,left:run.raid.left});
   const who=speaker((content.NPCS??[]).find(npc=>npc.id===step.targets[0])?.name??'');
   return done>=total?t('waves.objective.report',{total,who}):t('waves.objective.idle',{n:done+1,total,who});
  },
  // ! over the giver while a stage waits to be started (or the last report).
  mark(marks){if(onStep()&&(!run||run.phase==='warm'))marks.set(step.targets[0],'!');},
  // For the guide: talk to the giver, or the palisade while a stage is on.
  guide(){
   if(!onStep())return null;
   if(run&&run.phase!=='warm'){spotGoal.map=step.map;spotGoal.x=step.at.x;spotGoal.z=step.at.z;spotGoal.radius=step.at.radius;return spotGoal;}
   npcGoal.map=step.map;npcGoal.npc=step.targets[0];return npcGoal;
  },
  // main.js asks before the death screen; mark the wave as down so Restart restores
  // cleanly, while returning false so the YOU DIED death screen still opens (2026-12-04, user).
  playerDown(){if(run?.phase==='fight')run.phase='down';return false;},
  // Called by main.js when the player confirms Restart on the death screen.
  onDeathRestart(){if(run?.phase!=='down')return false;restore();return true;},
  update(dt,mapId,talking){
   if(!run)return;
   if(mapId!==step.map||run.raid.disposed){
    const fighting=run.phase!=='warm';run=null;
    if(fighting){api.toast?.(t('waves.cancelled'));refresh();}
    return;
   }
   if(run.phase==='warm'){if(talking)run.idle=0;else if((run.idle+=dt)>.75)stop();return;}
   if(run.phase==='down')return;
   const left=run.raid.left;if(left!==run.left){run.left=left;refresh();}
   if(run.raid.done)clear();
  },
  stop,
 };
}
