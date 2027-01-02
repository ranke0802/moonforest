// Story runtime for 0.3: places the cast for the current map, runs
// conversations, feeds quest events and coaches the first fight. It is driven
// by boot.js from the game frame; it owns no timer or frame loop.
import {seesFirst} from './first-sight.js';
import {createGather} from './story-gather.js';
import {cherryPlaces} from './cherry-layout.js';
import {createCherryRoad} from './cherry-trees.js';
import {createVillageBlossoms} from './village-blossoms.js';
import {landIsNew} from './look/sky-old.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {STRIKE_LUNGE} from './strike-approach.js';
import {WOLF_V02_BRACE,WOLF_V02_SNAP} from '../wolf-v02-spec.js';
import {blockBodies,NPC_BODY_RADIUS} from './body-block.js';
import {isEnemySolid} from '../enemy-collision.js';
import {GONE} from '../foe-seen.js';
import {createQuestLog} from './quests.js';
import {createErrandLog} from './errands.js';
import {createWaveErrand} from './defense-waves.js';
import {createCaveDepths} from './cave-depths.js';
import {createSuppressor} from './suppressor.js';
import {V03_MONSTER_HP_MULTIPLIER} from './monster-hp.js';
import {itemName,STOCK,RECIPES} from './town-items.js';
import {createDialogue} from './dialogue.js';
import {createPlayHud} from './play-hud.js';
import {keepOnScreen} from './guide-on-screen.js';
import {createHudOccupancy} from './hud-occupancy.js';
import {createGuideTrack} from './guide-track.js';
import {guideRoadWeight} from './guide-roads.js';
import {createGuideCue,guideLight} from './guide-light-mode.js';
import {PLAINS_MONSTER_GROUPS} from '../plains-monster-spawns.js';
import {PORTRAITS,portraitFor} from './portraits.js';
import {t,speaker,language,setCalled} from './i18n.js';
import {SERVICE_MENUS,STORY_SERVICES,serviceMenu,smithingMenu,baltanMenu,doppelgangerDifficultyMenu} from './service-menu.js';
import {clearAlpha} from './title-camera.js';
import {createAuthoredPlacementNavigation} from '../authored-placement-navigation.js';
import {createWagonHorse} from './wagon-horse.js';
import {createReinsman} from './wagon-reins.js';
import {horseRate} from './horse-gait.js';
import {createWagonRig,jolt as roadJolt} from './wagon-rig.js';
import {createCaveGate} from './cave-gate.js';
import {createCaveDoors} from './cave-new/doors.js';
import {createCaveDungeon} from './cave-dungeon.js';
import {createWagonModel,STORY_WAGONS,WAGON_SEAT} from './wagon-model.js';
import {createSitPose} from './sit-pose.js';
import {createCoachDrillController} from './story-coach-drill.js';
import {createPartyLessons} from './party/party-lessons.js';
import {ridingLabels} from './riding-locale.js';
import {BASICS} from './chapter-progress.js';
import {createTalkRoom} from './talk-room.js';
import {createTalkShots} from './talk-shots.js';
import {thingsOf} from './lens-things.js';
import {SCENE,omenPlace,openingLens} from './opening-lens.js';
import {speakingMs} from './typewriter.js';
import {createHeroBlink} from './hero-blink.js';
import {createSeasonTint} from './season-tint.js';
import {SIGNATURE_SFX} from './combat-feel.js';
import {createWagonCoverController} from './story-wagon-cover.js';
import {createDriverLiftController,LIFT_PUSHES} from './story-driver-lift.js';
import {SLOW_FX_DEFAULT} from './slow-fx.js';
import {reducedMotion} from './accessibility.js';
import {GREAT_ATTACK_SLOW,starfallGather} from './great-attack.js';
import {pinScreenArea,unpinScreenArea} from './zoom-lod-pin.js';
import {MapLoadLifetime,mapLoadAbortError} from '../map-load-lifetime.js';
import {createElenaFight,ELENA_FIGHT} from './elena-fight.js';
import {createOmen} from './omen.js';
import {createSceneSkip} from './scene-skip.js';
import {createSceneryItems} from './scenery-items.js';
import {createRainShelter} from './rain-shelter.js';
import {fastSwitch} from '../fast-switch.js';

// Whoever is seen in a talk has his eyes 15 to 22 cm under the top the camera reckons with (talk-shots.js TALK.drop, eye), which puts them 68 to 73 % up the picture. Rika's
// are at 1.38 m, under a great deal of hair: reckoned as somebody of 1.70 hers were at 60 % in every picture of her (user 2026-12-28: "다른 캐릭터들에 비해 너무 아래를 잡는거 같음").
const RIKA_FACE=1.54;
// Ten times a second instead of every picture: what only asks (ASKS, below).
const askings={every:0,rest:0};let asks=fastSwitch('asks',value=>{asks=value;},askings);
const TALK_RANGE=2.7,TALK_RANGE_SQ=TALK_RANGE*TALK_RANGE;
// Village north gate (village-works.js VILLAGE_GATE; Jeffrey inside it at x=-2.4, z=51.5):
// when M01/jeffrey is active, walking past Jeffrey through the gate triggers his greeting automatically.
// hailZ: from here on he calls to her, as soon as nothing stands between them, on ground as broad as she is, which the talk's own camera needs too (user 2026-12-28: "제프리 지나서 말걸지말고 좀 앞에서 말 걸게");
// passZ: past him at the latest.
const JEFFREY_GATE=Object.freeze({hailZ:55.4,passZ:50.4,minZ:41,halfX:6.2});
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
// Metres between two people who walk past each other (cast-models.js people): their sleeves do not touch.
const ELBOWS=.72;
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
export function createStory({api,doc,save,content,createVisual,createGuide=null,createMarkers=null,slowFx=null,combatFeel=null,flashPoint=null,combatLocksTravel=()=>api.battle.combatCount>0,stageMark=null,onScene=null,onReward=null,onJustGuard=null}){
 const view=doc.defaultView,touch=view?.matchMedia?.('(pointer: coarse)')?.matches===true;
 // Memo of stepKey() (declared first: npcHere may run while the story is set up).
 let keyQuest=null,keyStep=null,keyText='';
 let log=createQuestLog({quests:content.QUESTS,storage:save.journey}),replaying=false,onChapterEnd=null;
 // Optional errands (errands.js) and who has been greeted once (NPCS greet), per slot.
 let errands=createErrandLog({errands:content.ERRANDS??[],storage:save.journey});
 const GREET_KEY='v03-greeted-v1',greeted=new Set(),errandMarks=new Map(),quietMarks=new Map();let greetKey=GREET_KEY,errandPoll=0,gateGreeted=false;// quietMarks: errandMarks without the palisade (NPCS waves:false)
 // The quest panel's page (quest-pages.js): an errand id, or null for the main quest. Saved per record.
 // A quest's reward pick (QUESTS choice, 2026-11-27): {questId: optionId}, per record.
 const PICK_KEY='v03-reward-pick-v1';let pickKey=PICK_KEY;
 const PAGE_KEY='v03-quest-page-v1';let pageKey=PAGE_KEY,questPage=null,firstErrand=null;// firstErrand: the panel's first errand page (refreshErrands)
 // M08 Elena phase 2 (Mourning Witch) persistence per record (2026-12-04): once she transforms, reload/death resumes at phase 2.
 const ELENA_PHASE_KEY='v03-elena-phase-v1';let elenaPhaseKey=ELENA_PHASE_KEY,savedElenaPhase=1,elenaTurnOwed=false;
 // Her turn, watched to its end in this game (elena-fight.js: then it is told short). Kept with the game: until 2026-12-28 it was kept for the whole phone.
 const elenaTurnSeen=()=>{try{return save.journey.getItem(elenaPhaseKey+':turn')==='1';}catch{return false;}},markElenaTurn=()=>{try{save.journey.setItem(elenaPhaseKey+':turn','1');}catch{/* told whole again */}};
 function loadElenaPhase(){let v=null;try{v=save.journey.getItem(elenaPhaseKey);}catch{/* phase 1 */}savedElenaPhase=v==='2'&&!log.isDone(ELENA_FIGHT.quest)?2:1;elenaTurnOwed=v==='turn'&&!log.isDone(ELENA_FIGHT.quest);}
 function storeElenaPhase(phase){
  // 'turn': she is turning now; until that is over the record says so, and coming back begins there.
  if(phase==='turn'){elenaTurnOwed=true;try{if(!log.isDone(ELENA_FIGHT.quest))save.journey.setItem(elenaPhaseKey,'turn');}catch{/* kept in memory */}return;}
  const next=phase===2&&!log.isDone(ELENA_FIGHT.quest)?2:1;
  if(next===savedElenaPhase&&phase!==0&&!elenaTurnOwed)return;
  elenaTurnOwed=false;
  savedElenaPhase=next;
  try{if(next===2)save.journey.setItem(elenaPhaseKey,'2');else save.journey.removeItem(elenaPhaseKey);}catch{/* kept in memory */}
 }
 // onLine: the entrance cut of Elena's fight takes a shot per line (elena-fight.js line).
 const dialogue=createDialogue({doc,portraitFor,faceFor:key=>PORTRAITS[key]??null,faces:false,onLine:(index,said,total)=>{speaks(said.who,said.text,said.mood,told?.stage?.idOf?.(said.cue?.by));gather?.line(index,said.who);if(index===1&&comer)withTalk();shots?.line(said.who,index,total,said.shot??null);elenaFight?.line(index,said);told?.stage?.line(said,index===0&&told.opened);if(said?.cue)told?.party?.mood?.(said.cue);},running:()=>told?.stage?.showing!==false,onBefore:before=>{const stage=told?.stage;if(!stage?.active)return false;stage.line({cue:before});return ()=>!stage.covered;},onOpenMeasure:ms=>api.world?.frameDiagnostics?.set?.('dialogueOpenMs',ms)});
 // Warm the art cache through dialogue.warm() so decodedArts stays populated before the first line.
 const hud=createPlayHud({doc,onInteract:()=>interact(),onQuestPage:id=>selectPage(id)});
 // "Skip" on a wagon scene that was watched to its end before: the opening below, and told scenes whose step says so (QUESTS skip).
 const sceneSkip=createSceneSkip({doc,save,label:()=>t('opening.skip')});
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
  const seated=mounted()&&plucked(member.npc);
  if(talkPrompt.value!==null&&talkPrompt.member===member&&talkPrompt.kind===kind&&talkPrompt.lang===lang&&talkPrompt.seated===seated)return;
  const name=member.npc.word&&content.WORDS?.[member.npc.word]||speaker(member.npc.name),own=member.npc.act&&content.WORDS?.[member.npc.act]||null,act=seated?t('prompt.getDown',{act:own??t('prompt.actionInspect')}):own;
  const value=kind==='blocked'?{key:null,name,action:t('prompt.clearFoes'),mark:null,label:t('prompt.clearFoes'),blocked:true}
   // No ? or ! after the button (2026-11-20, user): the mark over the actor's head says it.
   :{key:touch?null:'E',name,action:act??t(kind==='inspect'?'prompt.actionInspect':kind==='quest'?'prompt.actionQuest':'prompt.actionIdle'),mark:null,label:act?name+' · '+act:t(kind==='inspect'?'prompt.inspect':kind==='quest'?'prompt.talkQuest':'prompt.talkIdle',{name}),act:'talk'};
  setPrompt(value);talkPrompt.value=value;talkPrompt.member=member;talkPrompt.kind=kind;talkPrompt.lang=lang;talkPrompt.seated=seated;
 }
 // From the saddle everything goes on: chests, finds, what is looked at, whoever is talked to (user 2026-12-29: "이건 꽃 채집 같은거에만 적용해줘 … 퀘스트 진행은 말 탄 상태에서도 진행 가능하게 해줘").
 // Only what is plucked out of the ground is not.
 const plucked=npc=>npc.clue===true&&npc.act==='dig';
 // What is done with the hands is done on foot, in both chapters (user 2026-12-28: a herb had been taken from the saddle, with no motion at all): the button says so, they
 // get off, and it goes on by itself (interact). Talk leaves the saddle as it always did (converse).
 const mounted=()=>api.world?.riding?.active===true;
 const downPrompt={of:null,lang:null,value:null},upPrompt={lang:null,value:null},HORSE_NEAR=3.2;
 function afoot(prompt){
  if(!prompt||!mounted())return prompt;const lang=language();
  if(downPrompt.of!==prompt||downPrompt.lang!==lang){const action=t('prompt.getDown',{act:prompt.action??prompt.label});downPrompt.of=prompt;downPrompt.lang=lang;downPrompt.value={...prompt,action,label:action};}
  return downPrompt.value;
 }
 // Their horse stands and waits (riding-horse.js waitingAt): near it the button is for getting on again.
 function horseNear(p=api.getPlayer?.()?.position){const at=api.world?.riding?.waitingAt;return !!at&&!!p&&(p.x-at.x)**2+(p.z-at.z)**2<HORSE_NEAR*HORSE_NEAR;}
 function mountPrompt(){
  if(!horseNear())return null;const lang=language();if(upPrompt.lang!==lang){const action=ridingLabels(doc).mount;upPrompt.lang=lang;upPrompt.value={key:touch?null:'E',action,label:action,mark:null,act:'push'};}return upPrompt.value;
 }
 // The horse may stand and wait while they are at `at`: it is not in the way there, nor on the way to it.
 function horseClear(at){
  const actor=api.getPlayer?.(),p=actor?.position;if(!p||!at)return true;const yaw=actor.rotation.y-(api.forwardYaw?.()??0),s=Math.sin(yaw),c=Math.cos(yaw),dx=at.x-p.x,dz=at.z-p.z,ahead=dx*s+dz*c,side=dx*c-dz*s;
  for(let i=0;i<=8;i++){const a=-.09+(ahead+.09)*i/8,b=.94+(side-.94)*i/8,off=a>.91?a-.91:a<-1.44?-1.44-a:0;if(Math.hypot(off,b)<.78)return false;}
  return true;
 }
 // Off the horse, then the same again. at: where it is done.
 let gettingDown=false;
 async function onFoot(at,again){
  if(gettingDown)return true;gettingDown=true;const mine=life,waits=horseClear(at);setPrompt(null);
  try{if(!await api.world.riding.getDown({wait:waits}))return false;if(!waits)await new Promise(resolve=>setTimeout(resolve,700));}finally{gettingDown=false;}
  return started&&!disposed&&mine===life&&!talking&&!dialogue.open&&api.battle.combatCount===0?again():false;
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
 // What else shuts a way in the new cave (?cave=new); nothing at all in the old one.
 const caveDoors=createCaveDoors({api,hud,t,storage:()=>save.journey}),doorInput={mapId:null,player:null,cleared:false,broken:false,free:true};
 // 0.3 Witch Cave 4-chamber sealed dungeon & Saint Elena clue relics (cave-dungeon.js).
 const caveDungeon=createCaveDungeon({api,hud,t,storage:()=>save.journey,touch,doc,onModalChange:open=>api.input?.setSuspended?.(open),think:(id,at)=>thinkAloud(id,at)});
 const waves=createWaveErrand({api,storage:()=>save.journey,hud,content,results:rows=>errandResults(rows),announce:(parts,summary)=>announceReward(parts,summary),refresh:()=>refreshErrands(),focus:id=>selectPage(id)});
 // What held the mana stone down, and the cave since it is broken (0.4, suppressor.js, cave-depths.js).
 const stoneInput={mapId:null,soon:false,broken:false,hidden:false},depthInput={mapId:null,player:null,free:true};
 const suppressor=createSuppressor({api}),depths=createCaveDepths({api,storage:()=>save.journey,hud,content,touch,busy:()=>talking||dialogue.open,results:rows=>errandResults(rows),announce:(parts,summary)=>announceReward(parts,summary),refresh:()=>refreshErrands(),focus:id=>selectPage(id)});
 setCalled(name=>content.CALLED?.(name,log)??null);
 // The told chapter's own hands (0.4, party/): stage (stage-director.js), party (who is played), set by boot.js.
 let told=null,recordKey=null,still=false,heldPlace=null;
 // Eye to eye (eye-line.js). Whoever looks at the hero is given the hero's eyes, and the hero those of whom the talk is with: the warrior's rig (main.js), or the body that is
 // drawn for her (party.js). One object, written anew each time it is asked for.
 const heroMark={x:0,y:0,z:0,eyes:out=>told?.party?.eyes?.(out)===true||api.heroEyes?.(out)===true},heroSeen=()=>{const at=api.getPlayer?.()?.position;if(!at)return null;heroMark.x=at.x;heroMark.y=at.y;heroMark.z=at.z;return heroMark;};
 function partner(visual){const eyes=visual?.eyes?.bind(visual)??null;api.viewPartner?.(visual?.position??null,visual?.height,eyes);told?.party?.regard?.(eyes);}
 // Elena's turn is up: the one that is fought (elena-fight.js) or the one that is played (party/elena-turn-play.js).
 const turning=()=>elenaFight.cutActive||told?.turn?.cutActive===true;
 const cast=[];let mapId=null,near=null,started=false,talking=false,disposed=false,sparringTold=false,life=0; // life: one per start(), so a scene left at the title does not come back into the next
 const gather=createGather({api,cast,log:{step:()=>log.step()},stroll:member=>{if(api.world)stroll(member.npc,member.visual,api.world);},
  // The two of chapter 2, the horse and the wagon, as the camera of a talk has them (below).
  mate:()=>withHer(),stand:spot=>told?.party?.beside?.(spot)??false,played:()=>told?.party?.active??null,solid:()=>solids(),things:(x,z)=>thingsOf(api.world,x,z),heroHeight:()=>told?.party?.body?.(told.party.active)?.height??1.7});
 // They get out of the rain (rain-shelter.js), as long as nobody else has them and no scene is told.
 const shelter=createRainShelter({api,cast,home:npc=>findFreeSpot(api.world?.navigation,npc),stroll:member=>{if(api.world)stroll(member.npc,member.visual,api.world);},others:(member,list,n,room)=>othersOf(member,list,n,room),asked:id=>log.isTarget(id)||errandMarks.has(id),
  taken:member=>{
   const {npc,visual}=member,step=log.step(),rows=step?.gather;if(member.walkingIn||member.tied||visual.driven===true||step?.lead?.id===npc.id||npc.near&&api.world?.chapterResidents?.gate?.raid===true)return true;
   if(rows)for(let i=0;i<rows.length;i++)if(rows[i].id===npc.id)return true;return false;
  },
  paused:member=>scene.active||gather.active||told?.stage?.active===true||told?.leaving===true||(talking||dialogue.open)&&near===member});
 // The camera of a talk with somebody who stands there (talk-shots.js). bystanders: rewritten for each talk.
 const PLAYED={elena:'엘레나',joachim:'요아힘'},bystanders=()=>{const out=[];for(const member of cast)if(member.npc.clue!==true){const at=member.visual.position??member;out.push({get x(){return at.x;},get z(){return at.z;},height:member.visual.height??1.7,member});}const beside=told?.party?.ally;if(beside)out.push(beside);return out;};
 const shaftHorse={x:0,z:0,yaw:0,wide:.42,back:1.15,ahead:1.75},horseThere=()=>{const root=wagonHorse?.root;if(!root||root.isDisposed?.()||horseState.down)return null;shaftHorse.x=root.position.x;shaftHorse.z=root.position.z;shaftHorse.yaw=root.rotation.y;return shaftHorse;};
 // What stands there and is no part of the map's paths: the horse, and the wagon behind it. Two boxes, written again each time.
 const upright={x:0,z:0,yaw:0,wide:.95,back:2.1,ahead:2.1},solidRows=[],solids=()=>{const horse=horseThere();solidRows.length=0;if(!horse)return null;const yaw=horse.yaw;upright.x=horse.x-Math.sin(yaw)*3.55;upright.z=horse.z-Math.cos(yaw)*3.55;upright.yaw=yaw;solidRows.push(horse,upright);return solidRows;};
 const withHer=()=>{const id=told?.party?.companion?told.party.ally?.id:null;return id?{id,name:PLAYED[id],height:told.party.body?.(id)?.height??1.7}:null;};
 const shots=createTalkShots({api,people:bystanders,solid:solids,things:(x,z)=>thingsOf(api.world,x,z),heroName:()=>PLAYED[told?.party?.active]??'나',heroHeight:()=>told?.party?.body?.(told.party.active)?.height??api.getPlayer?.()?.metadata?.rikaNew?.face??RIKA_FACE,heroTop:()=>told?.party?.body?.(told.party.active)?.height??1.7,
  third:withHer,veil:(one,on)=>one.member?.visual.veil?.(on),stand:spot=>told?.party?.beside?.(spot)??false});
 // The cast of castMap, settled when every member's model is on stage (cast-models.js).
 const leaves=createSeasonTint();
 let castMap=null,castSettled=null,scenery=null,cherries=null,blossoms=null;
 // How light it is, 0..1, for things drawn without the scene's lamps.
 const daylight=world=>{const hour=world?.v03Remaster?.hour;if(!Number.isFinite(hour))return 1;const h=(hour%24+24)%24;return h<5||h>20.5?.3:h<7?.3+(h-5)*.35:h>18?1-(h-18)*.28:1;};
 // The cast's models and the map's story scenery (scenery-items.js) settle together behind the arrival cover.
 const settleCast=()=>Promise.allSettled([...cast.map(member=>member.visual.settled),scenery?.settled,cherries?.settled].filter(Boolean));
 // Tutorial state: sequential fight coaching and one-time tips (saved per slot).
 const TIP_KEY='v03-tips-v1',TIP_SECONDS=7.5;
 const HINT_SECONDS=40,coachState={index:0,moved:0,lastX:null,lastZ:null,alpha:null,shown:0,held:0,nudge:0,nudgeFrom:null,evaded:false,blocked:false},tips={seen:new Set(),queue:[],showing:null,left:0,step:null,engaged:false,yieldFor:0,questDoneWait:0,named:0,deeds:Infinity};
 // The quest's end card is shorter than a lesson: it says one thing (U15, 2026-11-29).
 const QUEST_DONE_SECONDS=5;
 // A queued end card holds the level-up back at most this long (a boss, a cutscene or a
 // paused screen can keep the card from starting; the level-up then goes first).
 const QUEST_DONE_HOLD=4;
 const PLACE_FIRST=4.3; // no longer than the name stands there (play-hud.js PLACE_SECONDS)
 function loadTips(){tips.seen=new Set();try{const value=JSON.parse(save.journey.getItem(TIP_KEY)??'[]');if(Array.isArray(value))for(const id of value)if(typeof id==='string')tips.seen.add(id);}catch{/* start fresh */}}
 function saveTips(){try{save.journey.setItem(TIP_KEY,JSON.stringify([...tips.seen]));}catch{/* shown anyway */}}
 // Learnt by doing in this chapter (content.LESSONS, same id): no card.
 const taught=tip=>{if(!tip.lesson||!content.LESSONS)return false;for(const row of content.LESSONS)if(row.id===tip.id)return true;return false;};
 // Begun anew. Chapter 2 after chapter 1 of the same record: what both have (chapter-progress.js BASICS) was read there.
 function forgetTips(){
  let before=false;try{before=!!content.PARTY&&save.journey.getItem('v03-story-v1')!=null;}catch{/* no storage */}
  for(const id of [...tips.seen])if(!before||!BASICS.includes(id))tips.seen.delete(id);
  if(tips.seen.size)saveTips();else try{save.journey.removeItem(TIP_KEY);}catch{/* optional */}
 }
 function trigger(when){
  lessons.open(when);
  // Nothing is written over these steps (content.STILL): it is said, if it is still wanted, after them.
  if(still)return;
  for(const tip of content.TIPS??[]){
   if(tip.when!==when||tips.seen.has(tip.id)||taught(tip))continue;
   tips.queue.push(tip);
   // A lesson that is learnt by doing it is known when it was done, not when it was due.
   if(tip.until)continue;tips.seen.add(tip.id);saveTips();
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
  // One at a time: while a lesson is said, a picture is up or nothing is to be written (still), a card steps back and comes whole after.
  // Only the notices (an errand taken, a quest done: they have no id) go before a lesson. The ring is the lesson's then.
  const hushed=still||told?.stage?.active===true||lessons.up;
  if(hushed&&tips.showing?.id){tips.queue.unshift(tips.showing);tips.showing=null;hud.setTip(null);if(!lessons.up)hud.setRing(null);return;}
  // On a touch screen the card sits at the top, where the level-up banner plays: a card
  // steps back while it does (yieldTip) and comes back whole after (U13, 2026-11-29).
  if(tips.yieldFor>0){tips.yieldFor-=dt;if(!tips.showing)return;}
  // The card and the name of a place one has come to stand on each other, on a phone (2026-12-24) and on a computer's window of 1280 x 720 (2026-12-31): first the name, then the card.
  const named=hud.placeUp===true&&tips.named<PLACE_FIRST;tips.named=hud.placeUp===true?tips.named+dt:0;
  tips.questDoneWait=queuedQuestDone()?tips.questDoneWait+(named&&!tips.engaged?0:dt):0;
  const engaged=tips.engaged===true,boss=engaged&&(tips.showing!==null||tips.queue.length>0)&&hud.bossBarUp?.()===true;
  if(tips.showing){
   if(boss||engaged&&tips.showing.combat!==true){tips.queue.unshift(tips.showing);tips.showing=null;hud.setTip(null);hud.setRing(null);return;}
   const until=tips.showing.until;if(until&&(told?.party?.deeds?.[until]??0)>tips.deeds){
    // Done: a breath, and the next one.
    tips.seen.add(tips.showing.id);try{save.journey.setItem(TIP_KEY,JSON.stringify([...tips.seen]));}catch{/* learnt anyway */}
    tips.deeds=Infinity;tips.left=Math.min(tips.left,.9);
   }
   tips.left-=dt;if(tips.left<=0){tips.showing=null;hud.setTip(null);hud.setRing(null);}return;
  }
  if(!tips.queue.length||dialogue.open||boss||named)return;
  let at=0;
  if(engaged){at=-1;for(let i=0;i<tips.queue.length;i++)if(tips.queue[i].combat===true){at=i;break;}if(at<0)return;}
  if(hushed&&tips.queue[at].id)return;
  const tip=at?tips.queue.splice(at,1)[0]:tips.queue.shift();tips.showing=tip;tips.deeds=tip.until?told?.party?.deeds?.[tip.until]??0:Infinity;tips.left=tip.seconds??TIP_SECONDS;hud.setTip({title:tip.title,lead:touch?tip.touch:tip.keys,text:tip.text,seconds:tips.left});if(touch&&tip.target)hud.setRing(tip.target);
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
  const id=await dialogue.choose(options.map(option=>({id:option.id,label:rewardLabel(option.reward)})),{who:hello?.who??null,line:hello?.text??null,escapeCloses:false});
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
  announceReward(parts,{xp:paid.xp,gold:paid.gold,potions:paid.potions,armor:paid.armor,items:paid.items??null,boss:quest.id===ELENA_FIGHT.quest?'elena':null,special:quest.special?{kind:'done',title:quest.title}:null},quest.id);return true;
 }
 // summary: the same reward as numbers, for the gold burst and chips (reward-celebration.js).
 const REWARD_NOTICE_DELAY=1.4,BOSS_NOTICE_DELAY=.5,rewardNotices=[];
 function screenCovered(){return talking||dialogue.open||scene.active||turning()||caveDungeon.modalOpen||!!doc.querySelector?.('dialog[open]');}
 // U26 (2026-11-29): the play HUD steps back while the opening scene plays, as it does in a talk
 // (html[data-v03-cinema], v03.css). Written only when it changes.
 let cinemaShown=false,bossBarCheck=0,bossBarShown=false;
 // People standing about keep a called horse (and a dismount) out of them (U47): radius 0.45 m each.
 const CAST_BODY=.45,HORSE_BODY=Object.freeze([.45,-.35,-1.1]);
 // (A herb or a trace on the ground is nobody: they get off beside it.)
 function castBlocks(p,radius){for(let i=0;i<cast.length;i++){const m=cast[i];if(m.npc.clue===true||!Number.isFinite(m.x)||!Number.isFinite(m.z))continue;const r=radius+CAST_BODY,dx=m.x-p.x,dz=m.z-p.z;if(dx*dx+dz*dz<r*r)return true;}return false;}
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
 function announceReward(parts,summary=null,of=null){
  if(!parts.length||of&&content.QUIET?.includes(of))return;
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
  try{if(reward.gold&&api.creditGold?.('v03-quest-'+quest.id,reward.gold)){parts.push(t('reward.gold',{n:reward.gold}));summary.gold=reward.gold;}}catch(error){console.warn('[MoonForest 0.4] gold reward',error);}
  try{if(reward.potions){const n=api.addPotions?.(reward.potions)??0;if(n>0){parts.push(t('reward.potions',{n}));summary.potions=n;}}}catch(error){console.warn('[MoonForest 0.4] potion reward',error);}
  try{if(reward.armor&&api.grantArmor?.(reward.armor)){parts.push(t('reward.armor.'+reward.armor));summary.armor=reward.armor;}}catch(error){console.warn('[MoonForest 0.4] armor reward',error);}
  announceReward(parts,summary,quest.id);
 }
 // An objective names its key, "(F)": on a touch screen the button that does the same (content.WORDS touchF, touchTab).
 const byTouch=text=>touch&&content.WORDS?text.replace(/([(（])(F|Tab)([)）])/,(all,open,key,close)=>content.WORDS['touch'+key]?open+content.WORDS['touch'+key].replaceAll(' ','\u00a0')+close:all):text;
 function refresh(){
  stirred();const quest=log.quest();
  hud.setAside(told?.summer?.offer()??null);
  if(quest)hud.setQuest(quest.title,told?.summer?.objective()??byTouch(log.objective(elenaFight.stepText(log.step()))));else hud.setQuest(t('hud.chapterNext'),content.CHAPTER_END_NOTE);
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
  stirred();
  if(questPage&&!errands.isActive(questPage)){questPage=null;storePage();}
  const pages=errands.accepted().map(errand=>{const step=errands.step(errand.id);return {id:errand.id,title:errand.title,step:waves.objective(errand.id)??depths.objective(errand.id)??errands.objective(errand.id,step?.type==='deliver'?api.itemCount?.(step.item)??0:null),special:!!errand.special};});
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
  try{if(reward.gold&&api.creditGold?.(errand.goldSource??'v03-errand-'+errand.id,reward.gold)){parts.push(t('reward.gold',{n:reward.gold}));summary.gold=reward.gold;}}catch(error){console.warn('[MoonForest 0.4] errand gold',error);}
  try{if(reward.potions){const n=api.addPotions?.(reward.potions)??0;if(n>0){parts.push(t('reward.potions',{n}));summary.potions=n;}}}catch(error){console.warn('[MoonForest 0.4] errand potions',error);}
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
   if(!content.QUIET?.includes(done.id)){
   if(tips.showing){tips.queue.unshift(tips.showing);tips.showing=null;hud.setRing(null);}
   tips.queue.unshift({title:t('hud.questDone'),keys:done.title,touch:done.title,text:next?t('hud.questNext',{next:next.title}):'',questDone:true,seconds:QUEST_DONE_SECONDS});}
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
 const guide={visual:null,track:createGuideTrack(),key:null,originX:0,originZ:0,age:0,time:0,failed:false,shown:false,x:0,y:0,z:0,ox:0,oy:0,oz:0,sway:0,lift:1.25,lead:GUIDE_LEAD.far,waitSpin:0,goalX:0,goalZ:0},guidePoint={x:0,z:0},guideCue=createGuideCue();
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
 // The beasts a step itself sends onto the plains (its raid, wild): among all that live there the way leads to these.
 const RAIDERS='#raid',wildKind=step=>step.raid?.wild?RAIDERS:step.kind;
 // A defeat step's way: out toward its map, its spot, the nearest living foe of
 // its kind, the nearest plains den; null when there (circle the player).
 function defeatTarget(player,step){
  if(step.map&&step.map!==mapId){const exit=content.ROUTES?.[mapId]?.[step.map];if(!exit)return null;guidePoint.x=exit.x;guidePoint.z=exit.z;return setGoal(keyFor(exitKey,'exit:',step.map),false,0);}
  if(step.at&&!livingFoe(wildKind(step),step.phase)){if((step.at.x-player.x)**2+(step.at.z-player.z)**2<16)return null;guidePoint.x=step.at.x;guidePoint.z=step.at.z;return setGoal(keyFor(spotKey,'spot:',step.id),false,1);}
  // Lead toward the nearest living foe, stopping short of it.
  let best=null,bestSq=Infinity;
  const quota=step.quota&&openKinds;
  for(const foe of api.battle.encounters??NO_ROWS){if(!foe.active||foe.storyHold===GONE||!(foe.brain?.hp>0)||!matchesFoe(foe,wildKind(step),step.phase)||quota&&!openKinds.has(foe.summonKind??foe.kind))continue;const p=foe.actor.position,sq=(p.x-player.x)**2+(p.z-player.z)**2;if(sq<bestSq){best=p;bestSq=sq;}}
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
  // Jeffrey's defense errand: the giver while a stage waits, the palisade during one. The cave awake: its stone, then room after room.
  else if(step.type==='waves'||step.type==='depths'){
   const goal=step.type==='depths'?depths.guide():waves.guide();if(step.type==='depths'&&!goal)return null;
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
  // A run through the cave (cave-depths.js) leads on by itself, whatever the panel shows, also when its errand is long over.
  if(depths.running){const deep=depths.guide();if(!deep||(deep.x-player.x)**2+(deep.z-player.z)**2<16)return null;guidePoint.x=deep.x;guidePoint.z=deep.z;return setGoal(keyFor(spotKey,'spot:','depths'),false,1);}
  // By night at the palisade: a torch, or the place before the gate; never the chief, who is in bed.
  if(told?.summer?.on){const to=told.summer.goal;if(!to||(to.x-player.x)**2+(to.z-player.z)**2<4)return null;guidePoint.x=to.x;guidePoint.z=to.z;return setGoal(keyFor(spotKey,'spot:','summer'),false,1);}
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
    // It lies here: the light leads to it.
    const lies=step.items?.[id]?api.lyingItem?.(step.items[id]):null;if(lies){guidePoint.x=lies.x;guidePoint.z=lies.z;return setGoal(keyFor(npcKey,'npc:',id),false,.6);}
    // A find left lying (QUESTS items): the light leads back to the map whose foes drop it.
    else away??=npcHome(id)??(step.items?.[id]?log.quest()?.steps.find(row=>row.drops?.some(drop=>drop.item===step.items[id])):null)??null;
   }
   if(best){guidePoint.x=best.x;guidePoint.z=best.z;return setGoal(keyFor(npcKey,'npc:',best.npc.id),false,1.4);}
   const exit=away&&content.ROUTES?.[mapId]?.[away.map];if(!exit)return null;
   guidePoint.x=exit.x;guidePoint.z=exit.z;return setGoal(keyFor(exitKey,'exit:',away.map),false,0);
  }
  // Everything else a step may ask (0.4: a place to reach, a told scene, her light, hands changed, a bell, a bout):
  // the way out to its own map, and on that map its spot when it has one.
  if(step.map&&step.map!==mapId){
   const exit=content.ROUTES?.[mapId]?.[step.map];if(!exit)return null;
   guidePoint.x=exit.x;guidePoint.z=exit.z;return setGoal(keyFor(exitKey,'exit:',step.map),false,0);
  }
  if(!step.at||(step.at.x-player.x)**2+(step.at.z-player.z)**2<9)return null;
  guidePoint.x=step.at.x;guidePoint.z=step.at.z;return setGoal(keyFor(spotKey,'spot:',step.id),false,1);
 }
 // A foe counts until its defeat has been reported (the event fires one frame
 // after the killing blow): otherwise the last kill of a wave summons one more.
 function matchesFoe(foe,kind,phase){
  if(kind===RAIDERS)return foe.raider===true;
  return (!kind||(foe.summonKind??foe.kind)===kind||foe.questFamily===kind)&&(!phase||foe.phase===phase);
 }
 const livingFoe=(kind,phase)=>{
  const list=api.battle.encounters??NO_ROWS;
  for(let i=0;i<list.length;i++){const foe=list[i];if(foe.active&&foe.storyHold!==GONE&&foe.brain&&(foe.brain.hp>0||foe.death&&!foe.death.started)&&matchesFoe(foe,kind,phase))return true;}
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
 // Is this the visit in which Vivian breaks it? Chapter 1 enters the cave while M12 ("to the cave") is still open.
 const breaksSoon=()=>{const id=log.quest()?.id;return content.SUPPRESSOR?id==='E33':id===ELENA_FIGHT.quest||id==='M12';};
 const elenaFight=createElenaFight({api,doc,t,touch,lang:language,relic:id=>caveDungeon.hasClue(id),suppressor:()=>suppressor.state?suppressor:null,line:(id,index)=>content.DIALOGUES[id]?.[index]?.text??'',
  say:(member,text,seconds)=>{if(text)sayOver(member,text,seconds);else if(!member)clearBubble();},onStage:()=>refresh(),playScene:sceneTalk,cancelScene:()=>dialogue.cancel(),ground:(x,z)=>heightAt(x,z),onCutEnd:fallEnded,
  introduced:()=>elenaTurnOwed||staged.introduced.has(ELENA_FIGHT.quest+'/'+ELENA_FIGHT.step),turnSeen:elenaTurnSeen,onTurnSeen:markElenaTurn,turnOwed:()=>elenaTurnOwed,tell:(who,text)=>tellCut(who==='hero'?'나':who?'엘레나':null,text),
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
 const clueSeen=new Map(),clueQueue=[],clueDropped=new Set();let clueClock=0,clueMap=null,clueRest=0;
 // Seconds between a find in the bag, or the end of the fight it fell in, and the scene about it: its name and picture are read first (user 2026-12-29: "무슨 아이템을 습득했는지 확인이 안됨").
 const CLUE_READ=3,clueLies=item=>api.itemLying?.(item)===true;
 const questReads=quest=>{for(let i=0;i<quest.steps.length;i++)if(quest.steps[i].items)return true;return false;};
 function readingItems(step){return step?.type==='talk'&&step.items?step.items:null;}
 function questDrops(event){
  if(!started||!event||event.wave)return null;
  const step=log.step();if(!step)return null;
  const kindOf=row=>row.kind===event.kind||row.kind===event.family;
  let out=null;const quest=log.quest();
  if(step.type==='defeat'&&step.drops&&kindOf(step)&&(!step.map||step.map===mapId)){
   const next=log.snapshot().count+1;
   for(const drop of step.drops)if(drop.at===next&&!(api.itemCount?.(drop.item)>0)&&!clueDropped.has(drop.item)){(out??={})[drop.item]=1;clueDropped.add(drop.item);}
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
   const item=items[npc];if(!item||api.itemCount?.(item)>0||clueDropped.has(item)||clueLies(item)||log.snapshot().done.includes(npc))continue;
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
   if(have>seen&&!clueQueue.includes(npc)){clueQueue.push(npc);clueRest=CLUE_READ;}
   clueSeen.set(item,have);
  }
  if(items){
   // In hand already (read before this step began, or in an older save): it counts now.
   for(const npc of step.targets){const item=items[npc];if(item&&!clueQueue.includes(npc)&&log.isTarget(npc)&&(api.itemCount?.(item)??0)>0)emit({type:'talk',npc});}
   // The step began, or the player arrived where it is, and an item never dropped this session: handed over.
   if(mapId+'/'+step.id!==clueMap){clueMap=mapId+'/'+step.id;const from=quest.steps.find(row=>row.drops);if(from?.map===mapId)for(const npc of step.targets){const item=items[npc];if(item&&log.isTarget(npc)&&!(api.itemCount?.(item)>0)&&!clueDropped.has(item)&&!clueLies(item)&&!quest.steps.slice(quest.steps.indexOf(step)).some(row=>row.drops?.some(drop=>drop.item===item)))api.grantItem?.(item,1);}}
  }
  if(!clueQueue.length||talking||dialogue.open)return;
  if(api.battle.combatCount>0){clueRest=CLUE_READ;return;}
  // Another find of the quest still lies there: they pick it up first, or its fall is lost behind the scene.
  for(const row of quest.steps)if(row.items)for(const npc in row.items)if(clueLies(row.items[npc]))return;
  if((clueRest-=.25)>0)return;
  const npc=clueQueue.shift(),id=content.DIALOGUES[npc]?npc:null;
  if(!id){if(log.isTarget(npc))emit({type:'talk',npc});return;}
  api.input.setSuspended(true);
  void sceneTalk(id).then(()=>{if(started&&log.isTarget(npc))emit({type:'talk',npc});}).finally(()=>{if(started&&!disposed)api.input.setSuspended(false);});
 }
 function sceneTalk(id){
  const lines=content.DIALOGUES[id];if(!lines?.length||disposed)return Promise.resolve(null);
  musing(lines);talking=true;return dialogue.play(lines).catch(()=>null).finally(()=>{talking=false;});
 }
 // What the hero of chapter 1 says to herself is told in two shots (talk-shots.js alone; the lines ask for them: shot, sees). kind: the foe it
 // is about. at: the place of the step. A cut or a told scene that is up keeps its own picture; update() ends it with the talk.
 function musing(lines,kind=null,at=null){
  if(content.PARTY||!lines?.[0]?.shot||scene.active||turning()||gather.shotUp||told?.stage?.active===true)return false;
  const here=api.getPlayer?.()?.position,foes=[];let seen=lines[0].sees??null,least=Infinity;if(!here)return false;
  for(const foe of api.battle.encounters??NO_ROWS){
   const p=foe.active&&foe.brain?.hp>0?foe.actor?.position:null,far=p?(p.x-here.x)**2+(p.z-here.z)**2:Infinity;if(!p||far>900)continue;foes.push(p);
   if(kind&&far<least&&matchesFoe(foe,kind)){least=far;seen=p;}
  }
  if(kind&&!seen||!shots.alone(seen??at,lines,foes))return false; // a foe that is not there yet: the play's own view
  atEase();return true;
 }
 // A thought of her own that nothing waits on (cave-dungeon.js: the relics). false: not now, ask again.
 function thinkAloud(id,at=null){
  const lines=content.DIALOGUES[id];
  if(!lines?.length||!started||disposed||talking||dialogue.open||scene.active||turning()||depths.running||api.battle.combatCount>0)return false;
  api.input.setSuspended(true);talking=true;musing(lines,null,at);const mine=life;
  void dialogue.play(lines).catch(()=>null).finally(()=>{if(mine!==life)return;talking=false;if(started&&!disposed)api.input.setSuspended(false);});
  return true;
 }
 // The sword goes back as a talk begins (warrior-scabbard.js, about a second): here it is in its sheath with the cut, so that no line is
 // said over arms still on their way. With a foe upon her it stays out, in the low guard.
 function atEase(){if(!(api.battle.combatCount>0))api.world?.warriorScabbard?.resetPeaceful?.();}
 // Kinds felled on this map visit (QUESTS defeat early).
 const visitKills=new Set();
 // The breath before a told scene opens (QUESTS type 'scene').
 const sceneWait={step:null,left:0,there:false},AFTER_FIGHT=3,afterFight={left:0,map:null};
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
   if(inside&&step.intro&&wantPhase!==2&&!(step.kind==='elena'&&elenaTurnOwed)&&!staged.introduced.has(key)&&content.DIALOGUES[step.intro]&&api.battle.combatCount===0){
    staged.introduced.add(key);staged.busy=true;talking=true;api.input.setSuspended(true);
    // Elena's entrance is a cut: the camera takes her lines and the hero's (elena-fight.js).
    const framed=step.intro==='elena-start'&&elenaFight.beginIntro();
    const introLines=content.DIALOGUES[step.intro];
    if(framed)atEase();else musing(introLines,step.kind);
    void dialogue.play(introLines).catch(()=>null).then(played=>{if(framed)elenaFight.endIntro(!!played&&!disposed);}).finally(()=>{talking=false;staged.busy=false;if(!disposed){api.input.setSuspended(false);if(step.arrival)hud.flash(step.arrival);}});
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
     const introSpeaker=step.intro==='raid-start'?cast.find(member=>member.npc.id==='youth'):null;
     if(introSpeaker?.visual?.position)partner(introSpeaker.visual);
     try{
      const lines=dialogue.play(content.DIALOGUES[step.intro]);
      // This wave is now due. Start only its shared source while the warning
      // is on screen. summon() joins the same load and owns all four actors.
      if(step.intro==='raid-start'&&step.summon?.kind==='goblin'&&dialogue.open){
       warning=raidWarning=new AbortController();
       void api.battle.goblinModels?.load({preloadSignal:warning.signal}).catch(()=>{});
      }
      if(!await lines||warning?.signal.aborted){staged.introduced.delete(key);return;}
     }finally{if(introSpeaker)partner(null);if(raidWarning===warning)raidWarning=null;talking=false;if(started&&!disposed)api.input.setSuspended(false);}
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
   }catch(error){console.warn('[MoonForest 0.4] story fight unavailable',error);}
   finally{warning?.abort();staged.busy=false;staged.key=key;staged.next=guide.time+4;}
  })();
 }
 // 0.3 balance for an early story fight: lower HP and hit damage of the
 // summoned foes only (the 0.2 encounters keep their own numbers).
 function tuneFoes(kind,tune){
  for(const foe of api.battle.encounters??[]){
   if(!foe.active||foe.v03Tuned||(foe.summonKind??foe.kind)!==kind||!foe.brain)continue;
   if(tune.hp){const scaled=Math.round(tune.hp*V03_MONSTER_HP_MULTIPLIER);foe.brain.maxHp=scaled;foe.brain.hp=Math.min(foe.brain.hp,scaled);}
   if(tune.damage)foe.damageScale=tune.damage;
   // rest: seconds between the foe's blows; telegraph: the hold before a heavy blow (boss-spec.js, 1127-combat).
   if(tune.rest!=null)foe.brain.restWait=tune.rest;if(tune.telegraph)foe.brain.telegraph=tune.telegraph;
   foe.v03Tuned=true;
  }
 }
 function restGuide(){guide.visual?.hide();guide.key=null;guide.shown=false;guide.ox=0;guide.oy=0;guide.oz=0;guide.waitSpin=0;}
 // Cosine between the camera's direction and the goal: 1 straight ahead, -1 behind.
 function guideFacing(player){
  const camera=api.world?.camera,eye=camera?.globalPosition??camera?.position,aim=camera?.getTarget?.();if(!eye||!aim)return 1;
  const fx=aim.x-eye.x,fz=aim.z-eye.z,dx=guidePoint.x-player.x,dz=guidePoint.z-player.z,size=Math.hypot(fx,fz)*Math.hypot(dx,dz);
  return size>1e-6?(fx*dx+fz*dz)/size:1;
 }
 // Both chapters (chapter 1 since 2026-12-25; its first fight has its own camera lesson). Red team 2026-12-24: a talk or a told scene gave the play back with the camera where it had been, five times out of six
 // with its back to the way on. Once for every new goal of a step the view comes round to the way ahead, softly; a hand on the camera
 // ends it. Never on the horse or in first person, and not for somebody already looking about where it lies.
 // A raid: the view comes round to where they come from (on a phone they stood at the very edge, behind the stick, half the picture the tower).
 const LOOK=Object.freeze({off:1.05,raid:.55,near:.16,rate:3.4,top:2.7,seconds:1.8}),lookOn={key:null,left:0,alpha:0};
 function lookAhead(dt,player,at=null){
  const camera=api.world?.camera,now=log.step();if(!now||!content.PARTY&&now.id==='fight'&&log.quest().id==='M00'||!camera||!Number.isFinite(camera.alpha)||api.world.riding?.active||api.world.firstPerson?.active){lookOn.left=0;return;}
  const id=stepKey(log.quest(),now),way=at??guide.track.ahead,dx=way.x-player.x,dz=way.z-player.z;if(dx*dx+dz*dz<.8)return;
  const want=Math.atan2(-dz,-dx),off=Math.atan2(Math.sin(want-camera.alpha),Math.cos(want-camera.alpha));
  if(lookOn.key!==id){lookOn.key=id;lookOn.left=Math.abs(off)>(at?LOOK.raid:LOOK.off)?LOOK.seconds:0;lookOn.alpha=camera.alpha;}
  if(!(lookOn.left>0))return;
  if(Math.abs(camera.inertialAlphaOffset??0)>1e-4||Math.abs(camera.alpha-lookOn.alpha)>.02||Math.abs(off)<LOOK.near){lookOn.left=0;return;}
  lookOn.left-=dt;const most=LOOK.top*dt;camera.alpha+=Math.max(-most,Math.min(most,off*(1-Math.exp(-dt*LOOK.rate))));lookOn.alpha=camera.alpha;
 }
 const raidFrom=()=>{const step=log.step();return step?.raid?.from&&step.map===mapId?step.raid.from:null;};
 function updateGuide(dt,player){
  guide.time+=dt;if(player&&!talking&&!dialogue.open){const from=raidFrom();if(from)lookAhead(dt,player,from);}
  // While a quest is open the light never leaves: with a goal it leads the
  // way, without one (a fight, a goal it cannot path to) it circles the player.
  // Not during the opening fight and its tutorial (the light starts with the
  // driver's talk), and not while a fight is on: it would only add glare and
  // overdraw around the player where the combat effects already are.
  const opening=log.quest()?.id==='M00'&&log.step()?.id==='fight';
  // A sparring with the ink shadow is a fight too, though no monster is counted.
  if(!createGuide||guide.failed||talking||dialogue.open||!player||!(log.step()||questPage||afterLine())||opening||combatLocksTravel()||api.world?.villageDoppelganger?.active
   // Somebody goes before them himself (chapter 2: Jeffrey, party/party-guide.js); the light comes when they have lost him.
   ||told?.leading===true){restGuide();guideCue.block();
   // The view comes round to whoever goes before them, as it does for the light (E31: Vivian set out behind the camera, 2026-12-24).
   if(told?.leading===true&&player&&!talking&&!dialogue.open&&!raidFrom()){const to=told.toward;if(to)lookAhead(dt,player,to);}return;}
  // The player's choice (guide-light-mode.js). While the light is away no way is looked for.
  const mode=guideLight(),target=mode==='off'?null:guideTarget(player);
  if(!guideCue.update(dt,mode,player,mapId,target?.key??null,target?Math.hypot(guidePoint.x-player.x,guidePoint.z-player.z):0,mode==='brief'&&target?guideFacing(player):1)){restGuide();return;}
  try{guide.visual??=createGuide(api.world.scene);}catch(error){guide.failed=true;console.warn('[MoonForest 0.4] guide light unavailable',error);return;}
  // Its explanation card comes with the light's first appearance (once per record).
  trigger('guide-shown');
  const time=guide.time,blend=1-Math.exp(-dt*1.6);
  if(!target){
   guide.key=null;guide.sway+=(GUIDE_DRIFT.waiting-guide.sway)*blend;guide.lift+=(1.9-guide.lift)*blend;
   // Circle the player slowly and close, but never inside a wall, tree or prop: fall back to
   // hovering just above the player's shoulder.
   const angle=time*GUIDE_DRIFT.orbitRate;let wantX=player.x+Math.cos(angle)*GUIDE_DRIFT.orbit,wantZ=player.z+Math.sin(angle)*GUIDE_DRIFT.orbit;
   if(!walkable(wantX,wantZ)||!clearLine(player,wantX,wantZ)){wantX=player.x+.35;wantZ=player.z+.35;}
   const wantY=(api.world.terrain?.heightAt?.(wantX,wantZ)??0)+guide.lift+Math.sin(time*1.3)*GUIDE_DRIFT.bob;
   chase(dt,wantX,wantY,wantZ);showGuide(dt,time,false);return;
  }
  guide.age+=dt;
  // Rebuild when the goal changes, a chasing foe moves, or after 5 m / stray (REJOIN=12 in
  // guide-track.js keeps the light anchored on the new path without snapping behind the player).
  // Whoever it leads to may have gone somewhere else meanwhile (out of the rain: rain-shelter.js).
  if(target.key!==guide.key||(target.chase&&guide.age>1.2)||(guide.age>GUIDE_LEAD.every&&(Math.hypot(guidePoint.x-guide.goalX,guidePoint.z-guide.goalZ)>2.5||Math.hypot(player.x-guide.originX,player.z-guide.originZ)>5||guide.track.offRoute>GUIDE_LEAD.stray))){
   let n=wayAt(0,player.x,player.z);
   // Walkable route at the player's own width, so the light only goes where the player can.
   // Along the roads where the map has them (guide-roads.js, 2026-12-08), else the shortest way.
   try{const nav=api.world.navigation,roads=nav?.pathPreferring?guideRoadWeight(api.world.mapId):null;
    for(const p of (roads?nav.pathPreferring(player,guidePoint,GUIDE_PATH_RADIUS,roads):nav?.path?.(player,guidePoint,GUIDE_PATH_RADIUS))??NO_ROWS)n=wayAt(n,p.x,p.z);}catch{/* fall back to a straight line */}
   // The path search stays inside the map's enemy area; exits on a road
   // beyond it (the village gate road) are reached by the last straight leg.
   const last=guideWay[n-1];
   if(n<2||Math.hypot(last.x-guidePoint.x,last.z-guidePoint.z)>1)n=wayAt(n,guidePoint.x,guidePoint.z);
   guideWay.length=n;guide.track.setPath(guideWay);guide.key=target.key;guide.originX=player.x;guide.originZ=player.z;guide.goalX=guidePoint.x;guide.goalZ=guidePoint.z;guide.age=0;
  }
  const before=guide.track.distance;
  trackInput.stopShort=target.stopShort;trackInput.mounted=api.world.riding?.active;trackInput.lead=guideLead(player,blend,time);
  const arrived=guide.track.update(dt,player,trackInput),moving=guide.track.distance-before>dt*1.5;
  const p=guide.track.position;if(!raidFrom())lookAhead(dt,player);
  // Every wobble blends in and out; nothing switches in one frame.
  guide.sway+=((moving?GUIDE_DRIFT.moving:GUIDE_DRIFT.waiting)-guide.sway)*blend;guide.lift+=((arrived?1.7:1.35)-guide.lift)*blend;
  guide.waitSpin+=((moving?0:1)-guide.waitSpin)*(1-Math.exp(-dt*(moving?4.5:2.2)));
  // Gentle figure-like circling around the waiting spot when the player stands still (never hovering dead-still).
  const waitR=Math.min(.75,Math.max(.38,trackInput.lead*.14))*guide.waitSpin;
  const orbitX=Math.cos(time*1.45)*waitR,orbitZ=Math.sin(time*1.45)*waitR*.76;
  const orbitY=Math.sin(time*2.1)*.16*guide.waitSpin;
  // Drift: two incommensurate sines per axis, so the path never looks mechanical.
  const sx=(Math.sin(time*.83)+Math.sin(time*.51+1.3)*.6)*guide.sway/1.6+orbitX,sz=(Math.cos(time*.71+.4)+Math.sin(time*.43+2.1)*.6)*guide.sway/1.6+orbitZ;
  const sy=(Math.sin(time*1.3)+Math.sin(time*.67+.7)*.5)*GUIDE_DRIFT.bob/1.5+orbitY;
  let wantX=p.x+sx,wantZ=p.z+sz;
  // The drift never pushes the light into scenery: near walls step halfway before falling back to the route.
  if(!walkable(wantX,wantZ)){
   if(walkable(p.x+sx*.5,p.z+sz*.5)){wantX=p.x+sx*.5;wantZ=p.z+sz*.5;}
   else{wantX=p.x;wantZ=p.z;}
  }
  // Stay on screen: when the player has wandered off, the route is rebuilt from
  // where they stand (the light comes back along it) instead of cutting across.
  if(Math.hypot(p.x-player.x,p.z-player.z)>GUIDE_MAX_GAP+2.5&&guide.age>.9)guide.key=null;
  const wantY=(api.world.terrain?.heightAt?.(wantX,wantZ)??0)+guide.lift+sy;
  chase(dt,wantX,wantY,wantZ);showGuide(dt,time,moving);
 }
 // Drawn where the player can see it: off screen it waits at the nearest edge (U10).
 // ...and out from behind the HUD that is actually up (Astra 0012): measured when it changes.
 const guideShown={x:0,y:0,z:0,moved:false};let hudSpace=null;
 function showGuide(dt,time,moving){
  hudSpace??=createHudOccupancy({doc,canvas:api.world?.scene?.getEngine?.()?.getRenderingCanvas?.()??null});
  const p=keepOnScreen(api.world?.camera,guide.x,guide.y,guide.z,guideShown,hudSpace,heightAt);
  // Smooth only the keepOnScreen / HUD-avoid offset so screen-edge clamps glide seamlessly
  // without adding extra lag behind a sprinting or galloping player when already in view.
  const dx=p.x-guide.x,dy=p.y-guide.y,dz=p.z-guide.z;
  const sf=1-Math.exp(-dt*14);
  guide.ox+=(dx-guide.ox)*sf;guide.oy+=(dy-guide.oy)*sf;guide.oz+=(dz-guide.oz)*sf;
  if(Math.abs(guide.ox)<1e-4&&dx===0)guide.ox=0;
  if(Math.abs(guide.oy)<1e-4&&dy===0)guide.oy=0;
  if(Math.abs(guide.oz)<1e-4&&dz===0)guide.oz=0;
  guide.visual.show(guide.x+guide.ox,guide.y+guide.oy,guide.z+guide.oz,time,moving,guideCue.level);
 }
 // The visible light chases its goal with a smooth lag: path rebuilds,
 // corners and mode changes become curves instead of jumps.
 function chase(dt,x,y,z){
  if(!guide.shown){guide.x=x;guide.y=y;guide.z=z;guide.shown=true;return;}
  // Keep pace cleanly with sprinting and galloping so the light never lags behind the camera near plane.
  const follow=1-Math.exp(-dt*(api.world.riding?.active?10:6.5));guide.x+=(x-guide.x)*follow;guide.y+=(y-guide.y)*follow;guide.z+=(z-guide.z)*follow;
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
  if(createMarkers&&!markers&&cast.length){try{markers=createMarkers(api.world.scene);}catch(error){console.warn('[MoonForest 0.4] quest markers unavailable',error);createMarkers=null;}}
  markCount=0;marksChanged=markerMap!==mapId;markerMap=mapId;
  for(const member of cast){
   // No quest mark over a head that has a speech bubble on it.
   const glyph=dialogue.open||told?.stage?.active===true||bubble.member===member?null:markFor(member.npc.id,member.npc);
   if(glyph){
    markers?.set(member.npc.id,glyph,member.x,(api.world.terrain?.heightAt?.(member.x,member.z)??0)+2.55,member.z);
    member.showingQuestMark=true;member.questGlyph=glyph;addMapMark(member.x,member.z,glyph);
   }else if(member.showingQuestMark){
    markers?.set(member.npc.id,null);member.showingQuestMark=false;
   }
  }
  // Goals on another map or combat spot: follow the currently tracked quest page (errand/special or main).
  const shownErrand=questPage&&errands.isActive(questPage)?errands.errand(questPage):afterLine();
  const trackedStep=shownErrand?errands.step(shownErrand.id):log.step();
  let away=null,spotGoal=null;
  if(shownErrand&&trackedStep){
   if(trackedStep.type==='defeat'){
    if(trackedStep.map&&trackedStep.map!==mapId)away=trackedStep.map;
    else if(trackedStep.at)spotGoal=trackedStep.at;
    else if(!trackedStep.kind&&mapId==='great-plains'&&player)spotGoal=nearestDen(player,null);
   }else if(trackedStep.type==='deliver'&&trackedStep.source&&!deliverReady(shownErrand)){
    if(trackedStep.source.map&&trackedStep.source.map!==mapId)away=trackedStep.source.map;
    else if(trackedStep.source.at)spotGoal=trackedStep.source.at;
    else if(mapId==='great-plains'&&player)spotGoal=nearestDen(player,trackedStep.source.kind?[trackedStep.source.kind]:null);
   }else if(trackedStep.type==='reach'){
    away=trackedStep.map;
   }else if(trackedStep.type==='waves'||trackedStep.type==='depths'){
    const g=trackedStep.type==='depths'?depths.guide():waves.guide();
    if(g&&!g.npc){if(g.map&&g.map!==mapId)away=g.map;else spotGoal=g;}
   }else{
    const ids=trackedStep.type==='town'?[townHost(trackedStep)].filter(Boolean):(trackedStep.targets??[shownErrand.giver]);
    for(const id of ids){
     let present=false;for(const member of cast)if(member.npc.id===id){present=true;break;}
     if(!present&&(away=npcHome(id)?.map))break;
    }
   }
  }else if(trackedStep){
   if(trackedStep.type==='talk')for(const id of trackedStep.targets){
    if(!log.isTarget(id))continue;
    let present=false;for(const member of cast)if(member.npc.id===id){present=true;break;}
    if(!present&&(away=npcHome(id)?.map))break;
   }
   // Whatever else it asks for: the way out to its map, or its spot on this one (as the guide light, guideTarget).
   else if(trackedStep.map&&trackedStep.map!==mapId)away=trackedStep.map;
   else if(trackedStep.type!=='defeat')spotGoal=trackedStep.at??null;
   else if(trackedStep.id!=='fight'){
    const den=!trackedStep.at&&!trackedStep.kind&&mapId==='great-plains'&&player?nearestDen(player,trackedStep.quota?openKinds:null):null;
    spotGoal=trackedStep.at??den;
   }
  }
  if(told?.summer?.on){away=null;spotGoal=told.summer.goal;}
  const exit=away&&away!==mapId?content.ROUTES?.[mapId]?.[away]:null;
  if(exit)addMapMark(exit.x,exit.z,'>');
  if(spotGoal)addMapMark(spotGoal.x,spotGoal.z,'*');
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
  try{if(createGuide&&!guide.failed){guide.visual??=createGuide(api.world.scene);guide.visual.warm?.();}}catch(error){console.warn('[MoonForest 0.4] guide warm skipped',error);}
  try{if(createMarkers){markers??=createMarkers(api.world.scene);markers.warm?.();}}catch(error){console.warn('[MoonForest 0.4] marker warm skipped',error);}
 }
 // The coin material was prepared at page load under the title's lights; the
 // variant used in play differed and was built in the frame of the first kill
 // (measured 2026-11-20). Prepared again here, behind the prologue or cover.
 function warmLoot(){try{const job=api.world?.goldLootView?.prepare?.();job?.catch?.(()=>{});}catch{/* built on first use instead */}}
 let wagonHorse=null,wagonModel=null,driverMember=null;const hiddenWagons=new Set();
 let wagonMap=null,wagonScene=null,openingCast=null;
 const hiddenWagonMeshes=[],reinsman=createReinsman(()=>wagonHorse?.reins);
 function clearWagon(){
  for(const mesh of hiddenWagonMeshes)if(!mesh.isDisposed?.())mesh.isVisible=true;
  hiddenWagonMeshes.length=0;
  wagonHorse?.dispose();wagonHorse=null;wagonModel?.dispose();wagonModel=null;
  carriage.drop();wagonMap=null;wagonScene=null;hiddenWagons.clear();wagonRig.dispose();
 }
 // ----- the omen of the Witch of Grief (omen.js): on the first road and at the mouth of her cave -----
 let omen=null,omenScene=null;
 function getOmen(){
  const bscene=api.world?.scene;if(!bscene||bscene.isDisposed||typeof bscene.getUniqueId!=='function')return null;
  if(omen&&omenScene!==bscene)dropOmen();
  if(!omen){try{omen=createOmen({scene:bscene,ground:heightAt,hush:seconds=>api.hush?.(seconds)});omenScene=bscene;}catch(error){console.warn('[MoonForest 0.4] omen skipped',error);return null;}}
  return omen;
 }
 function dropOmen(){omen?.dispose();omen=null;omenScene=null;}
 // Where she stands on the first road: beside a trunk at the edge of the trees, on the side the wolf comes from.
 function omenSpot(S,f,r){
  const trees=[];for(const row of api.world?.villageRenderRecords??NO_ROWS)if(/^tree-/.test(row.placement?.asset??'')&&row.root&&!row.root.isDisposed?.())trees.push(row.root.getAbsolutePosition?.()??row.root.position);
  return omenPlace(trees,S,f,r,WOLF_SIDE);
 }
 // The eyes shut and open once: what stood there does not stand there any more.
 function blink(){
  if(typeof document==='undefined')return;const veil=document.createElement('div');veil.className='v03-blink';veil.setAttribute('aria-hidden','true');veil.addEventListener('animationend',()=>veil.remove());document.body.append(veil);setTimeout(()=>veil.remove(),700);
 }
 function clearCast(keepWagon=false){gather.clear();shelter.clear();reinsman.letGo();if(!keepWagon)dropOmen();clearCover();if(!keepWagon)clearWagon();endLift();resetDriver();stopRoute();clearBubble();thanks.done=false;driverMember=null;for(const member of cast)member.visual.dispose();cast.length=0;scenery?.dispose();scenery=null;cherries?.dispose();cherries=null;blossoms?.dispose();blossoms=null;castMap=null;castSettled=null;near=null;setPrompt(null);markers?.clear();markerMap=null;}
 function placeProps(id,signal){
  const props=(content.PROPS??[]).filter(prop=>prop.map===id&&(!prop.quests||prop.quests.includes(log.quest()?.id)));
  // The wolf's hiding place: a bush clump on open ground with a clear run to
  // the horse (2026-11-19: it used to start between trees and shake against them).
  const hide=props.some(prop=>prop.id==='v03-opening-wagon')?ambushHide(id):null;
  // The wagon first; then the wolf's cover: copies of the map's own bushes
  // (the placement runtime cannot load a new asset type: its cache is full).
  if(props.length)void Promise.resolve(api.placeProps?.(props)).then(()=>{if(!disposed)poseWagonForStory();}).catch(error=>console.warn('[MoonForest 0.4] story scenery unavailable',error));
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
   const options={scene,world:api.world,wagon,signal,shadows:api.world.shadows??null,heightAt:(x,z)=>api.world.terrain?.heightAt?.(x,z)??0};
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
  // By night at the palisade everybody else is in bed (party/summer-watch.js).
  if(told?.summer?.away(npc))return false;
  if(!npc.during&&!npc.absent)return true;
  // He has shown them the way and gone home (party/party-guide.js).
  if(npc.guide&&told?.gone?.(npc))return false;
  const quest=log.quest(),step=log.step(),key=quest&&step?stepKey(quest,step):'';
  return (!npc.during||npc.during.includes(key))&&!npc.absent?.includes(key);
 }
 // A thing on the ground (NPCS clue) is there while the step waits for it. seen: steps before that in which it stands there already and is only looked at (the plants on the far bank, as they come to the stream: E25).
 const clueHere=npc=>{if(log.isTarget(npc.id))return true;const quest=log.quest(),step=log.step();return !!npc.seen&&npc.seen.includes(quest&&step?stepKey(quest,step):'');};
 // Where a person is now (the entry for this step), for the way out to another map.
 function npcHome(id){
  const list=content.NPCS;if(!list)return undefined;
  let first;
  for(let i=0;i<list.length;i++){const npc=list[i];if(npc.id!==id)continue;if(npcHere(npc))return npc;first??=npc;}
  return first;
 }
 function stroll(npc,visual,world){
  if(npc.clue||npc.roam===false||npc.id==='driver')return;
  visual.roam?.({radius:npc.roam??3.2,free:(x,z)=>{if(talkRoom.on&&talkRoom.crosses(x,z))return false;for(const other of cast){if(other.npc.id===npc.id||other.npc.clue===true)continue;const ox=other.x-x,oz=other.z-z;if(ox*ox+oz*oz<4)return false;}try{return world.navigation?.free?.({x,z},.4)??true;}catch{return true;}},heightAt:(x,z)=>world.terrain?.heightAt?.(x,z)??0,player:()=>besideTalk(npc)?null:heroSeen()});
 }
 // Back to his own place and his stroll (a told scene had him elsewhere: party/stage-director.js).
 function rehome(member){
  const world=api.world;if(!cast.includes(member)||!world)return;const {npc,visual}=member;
  // The story has gone on to a step he is not here for.
  if(!npcHere(npc)){dropMember(member);return;}
  const spot=findFreeSpot(world.navigation,npc),was=visual.position??member,far=Math.hypot(was.x-spot.x,was.z-spot.z);shelter.release(member);
  visual.talk?.(false);visual.place(spot.x,world.terrain?.heightAt?.(spot.x,spot.z)??0,spot.z,npc.yaw??0);member.x=spot.x;member.z=spot.z;stroll(npc,visual,world);
  // Set down at home from elsewhere while it rains: under his roof at once. Whoever has walked up to his place goes there on foot.
  if(far>1.2)shelter.settle(member);
 }
 function addMember(npc,world,scene,openingSignal){
  // Waiting for a told scene (QUESTS gather) he stands at his post there, not at his own place.
  const stand=gather.place(npc),visual=createVisual(scene,npc.visual,{id:npc.id,requireModel:!!openingSignal&&npc.id==='driver'}),spot=findFreeSpot(world.navigation,stand);
  visual.place(spot.x,world.terrain?.heightAt?.(spot.x,spot.z)??0,spot.z,stand.yaw??0);
  // Village folk stroll around their spot and return near home when they drift; the driver stays by his wagon.
  if(stand===npc)stroll(npc,visual,world);
  if(npc.held)visual.hold?.(npc.held.clip,npc.held.at);
  const member={npc,visual,x:spot.x,z:spot.z};cast.push(member);if(npc.id!=='driver'&&!npc.clue)visual.people?.((list,n)=>othersOf(member,list,n));
  // It rains as he is made: he is under a roof already.
  if(stand===npc)shelter.settle(member);return member;
 }
 // Nobody walks through anybody (user 2026-12-25: "캐릭터들이 이동할 때 서로 관통함"): everyone else of the cast, the one who is played and the one
 // beside them, as circles for whoever walks (cast-models.js people). In the opening's scene the bodies go where it puts them.
 function othersOf(member,list,n,room=ELBOWS){
  if(scene.active)return n;
  for(const other of cast){if(other===member||other.npc.clue===true)continue;const at=other.visual.position;if(!at)continue;list[n*3]=at.x;list[n*3+1]=at.z;list[n*3+2]=room;n++;}
  const he=api.getPlayer?.()?.position,by=told?.party?.besideAt;if(he){list[n*3]=he.x;list[n*3+1]=he.z;list[n*3+2]=room;n++;}if(by){list[n*3]=by.x;list[n*3+1]=by.z;list[n*3+2]=room;n++;}
  return talkRoom.on&&member!==near?talkRoom.circles(list,n):n;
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
 // A scene has the camera (the opening, a gathering's shot, a told picture of chapter 2): the blossom trees just stand there.
 const inPicture=()=>scene.active?(scene.time>=SCENE.settle?'leaving':true):gather.shotUp||shots.active||told?.stage?.active===true;
 // ----- calm play (2026-12-30): most of update() only asks. Who is near, which mark, which tip, is there a fight at this spot, what does the step wait on: the answers change when she
 // has gone some way or something has happened. So they are asked ten times a second or after half a metre, and in the very next picture when the quest, an errand, the map, a talk, a foe
 // or a cut has begun or ended. What moves in the picture (her eyes, the guide light, a mark over somebody who walks, petals, a bubble, the lens) goes on in every picture.
 // Not in the first fight, not in the cave, not while anything is told, lifted, driven or fought: then every picture asks as before. A trial, off until a whole game has been played with it: ?fast-asks=1.
 const ASKS=Object.freeze({every:.1,stride:.5}),asked={x:0,z:0,step:null,lang:null};let owed=0,stir=true,leafSeason=null,lastState=null,self=null;
 function stirred(){stir=true;}
 function askedAt(){const p=api.getPlayer?.()?.position;asked.x=p?.x??NaN;asked.z=p?.z??NaN;asked.step=log.step();asked.lang=language();}
 const calmPlay=()=>!(scene.pending||scene.active||talking||dialogue.open||lift.active||carriage.on||gettingDown||lent||still||heldPlace!==null||gather.active||gather.shotUp||shots.active||combatCue||raidWarning||staged.busy||
  slow.left>0||zoom.base!==null||tips.engaged||rewardNotices.length>0||horseState.down||horseState.rising>0||depths.running||waves.phase!==null||
  api.battle.combatCount>0||api.world?.villageDoppelganger?.active)&&!turning()&&!(told&&(told.stage?.active===true||told.leaving===true||told.leading===true||told.summer?.on));
 function rests(dt,s){
  if(!asks||stir||owed+dt>=ASKS.every||s.mapId!==mapId||mapId==='witch-cave')return false;const step=log.step();
  if(step!==asked.step||language()!==asked.lang||step?.type==='scene'||log.quest()?.id==='M00'||!calmPlay())return false;
  const p=api.getPlayer?.()?.position;if(!p||!((p.x-asked.x)**2+(p.z-asked.z)**2<=ASKS.stride*ASKS.stride))return false;
  owed+=dt;askings.rest++;return true;
 }
 // What is seen to move, between two askings.
 function between(dt){
  const player=api.getPlayer?.()?.position??null;blinkHero(dt);leaves.update(dt,api.world?.scene,leafSeason);gather.update(dt);updateCover(dt);
  for(let i=0;i<cast.length;i++){
   const member=cast[i],at=member.visual.position;if(!at||at.x===member.x&&at.z===member.z)continue;member.x=at.x;member.z=at.z;
   if(member.showingQuestMark)markers?.set(member.npc.id,member.questGlyph,member.x,(api.world.terrain?.heightAt?.(member.x,member.z)??0)+2.55,member.z);
  }
  blossoms?.update(dt,player?.z??0);hidePlacedWagon();updateBubble(dt);updateSlowZoom();updateGuide(dt,player);
 }
 // A key or the button: who is near is asked anew first, as the last picture would have done it.
 function lookNow(event=null){if(!(owed>0)||!started||disposed||!lastState?.ready||event&&event.code!=='KeyE'&&event.code!=='KeyF')return;stir=true;self.update(0,lastState);}
 function buildCast(id,openingSignal){
  // The prologue may have imported both GLBs already, or still be importing
  // them on a skip. Transfer ownership for this map visit in either case.
  clearCast(wagonMap===id&&wagonScene===api.world?.scene);placeProps(id,openingSignal);
  const world=api.world,scene=world.scene;if(!scene||scene.isDisposed)return;
  for(const npc of content.NPCS){
   if(npc.map!==id||npc.near||npc.clue&&!clueHere(npc)||!npcHere(npc))continue;
   try{
    const member=addMember(npc,world,scene,openingSignal);if(npc.id==='driver')driverMember=member;
   }catch(error){console.warn('[MoonForest 0.4] cast member unavailable',npc.id,error);}
  }
  // Decoration only: a failure (or a stand-in scene) never stops the cast.
  // The blossom road of the plains (cherry-trees.js), in the season the chapter is told in. Where the new land is worn its own trees stand on the same places (look/trees-part.js): nothing of the old road is fetched.
  cherries?.dispose();cherries=null;if(id==='great-plains'&&!landIsNew(world)&&typeof scene?.getUniqueId==='function')try{cherries=createCherryRoad({world,scene,places:cherryPlaces(world.placements??[]),season:content.season?.(log)??'bloom',day:()=>daylight(world),told:inPicture});}catch(error){console.warn('[MoonForest 0.4] cherry trees skipped',error);}
  blossoms?.dispose();blossoms=id==='village'&&!landIsNew(world)&&typeof scene?.getUniqueId==='function'?createVillageBlossoms({world,scene,season:content.season?.(log)??'bloom',day:()=>daylight(world),told:inPicture}):null;
  scenery?.dispose();scenery=null;try{scenery=createSceneryItems(scene,id,{heightAt:(x,z)=>world.terrain?.heightAt?.(x,z)??0});}catch(error){if(typeof scene?.getUniqueId==='function')console.warn('[MoonForest 0.4] map scenery skipped',error);}
  castMap=id;castSettled=settleCast();
 }
 function dropMember(member){
  const index=cast.indexOf(member);if(index<0)return;cast.splice(index,1);if(near===member){near=null;setPrompt(null);}
  if(member.showingQuestMark)markers?.set(member.npc.id,null);member.visual.dispose();
 }
 // Forest clues (NPCS clue, M07): one appears when its step starts waiting on it and goes
 // once it has been looked at. Map-scoped like the rest of the cast (clearCast disposes them).
 function syncClues(){
  const world=api.world,scene=world?.scene;if(!castMap||castMap!==mapId||!scene||scene.isDisposed)return;
  for(const npc of content.NPCS){
   if(!npc.clue&&!npc.during&&!npc.absent||npc.near||npc.map!==castMap)continue;
   const index=cast.findIndex(member=>member.npc===npc),want=npc.clue?clueHere(npc):npcHere(npc);
   if(want&&index<0){
    try{const member=addMember(npc,world,scene);if(npc.walkIn)walkIn(member,world);}
    catch(error){console.warn('[MoonForest 0.4] clue unavailable',npc.id,error);}
   }else if(!want&&index>=0){
    // Somebody who is gone from the next step stays in the picture until it is down (rehome).
    if(!told?.stage?.keeps?.(cast[index]))dropMember(cast[index]);
   }
  }
 }
 // People who are only there while the player is about (NPCS near, metres: Baltan's pupils, data/trainees.js): made when he comes,
 // let go when he is well past, and kept at home by whoever plays them (a raid; told.away).
 let nearAt=0;
 function syncNear(dt){
  if((nearAt-=dt)>0)return;nearAt=.5;const world=api.world,scene=world?.scene,p=api.getPlayer?.()?.position;if(!castMap||castMap!==mapId||!scene||scene.isDisposed||!p)return;
  for(let i=0;i<content.NPCS.length;i++){
   const npc=content.NPCS[i];if(!npc.near||npc.map!==castMap)continue;let member=null;for(let k=0;k<cast.length;k++)if(cast[k].npc===npc){member=cast[k];break;}
   const far=Math.hypot(p.x-npc.x,p.z-npc.z),want=npcHere(npc)&&far<npc.near+(member?9:0)&&told?.away?.(npc.id,member)!==true;
   if(want&&!member)try{addMember(npc,world,scene);}catch(error){console.warn('[MoonForest 0.4] cast member unavailable',npc.id,error);}
   else if(!want&&member&&!talking)dropMember(member);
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
   Promise.resolve(getOmen()?.prepare()).catch(error=>console.warn('[MoonForest 0.4] omen programs',error)),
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
 function restAtInn(){api.rest?.();told?.rested?.();save.touch({});hud.flash(t('hud.rested'));trigger('effect:rest');}
 // rest: false where resting is the menu's own choice (the innkeeper, 2026-11-27): his lines then only talk.
 function runEffects(lines,{rest=true}={}){
  for(const line of lines)for(const effect of line.effects??[]){
   if(effect==='right-wagon')continue;// handled by interact (needs the member)
   if(effect==='rest'){if(rest)restAtInn();else trigger('effect:rest');continue;}
   // give:<item>:<count> — the speaker hands bag items over (errand materials).
   if(effect.startsWith('give:')){const [,item,count]=effect.split(':'),n=Number(count)||1;if(!replaying&&api.grantItem?.(item,n)){hud.flash(t('errand.received',{items:itemName(item)+' ×'+n}));refreshErrands();}}
  }
 }
 // A line of a chapter with two people to be: '@joachim' when he is the one who speaks to them, '~2' once the village
 // knows them (content.FAMILIAR 'quest/step'); the plain line when there is no other.
 function voiced(id){
  const lines=content.DIALOGUES;if(!id||!content.FAMILIAR)return lines[id];
  const [quest,step]=content.FAMILIAR.split('/'),later=log.hasReached(quest,step)?'~2':'',who=told?.party?.active&&told.party.active!=='elena'?'@'+told.party.active:'';
  return (who&&later&&lines[id+who+later])||(who&&lines[id+who])||(!who&&later&&lines[id+later])||lines[id];
 }
 // Everybody but the two goes on with his day while they talk (user 2026-12-28), without a look at her and out of their picture (talk-room.js).
 const talkRoom=createTalkRoom(),chatting=()=>(talking||dialogue.open)&&!scene.active&&!turning()&&told?.stage?.active!==true&&told?.leaving!==true,besideTalk=npc=>talkRoom.on&&near?.npc!==npc&&comer?.id!==npc.id;
 function keepRoom(){
  if(!chatting()){if(talkRoom.on)talkRoom.clear();return;}
  const camera=api.world?.camera;talkRoom.set(api.getPlayer?.()?.position,near?.visual.position??(comer?castMember(comer.id,false)?.visual.position:null)??null,shots.film??gather.film,camera?.globalPosition??camera?.position??null);
 }
 // A told scene in which somebody runs up to them and they talk (QUESTS scene: talkWith, an id of its gather): he is seen coming with his
 // first line; from the second on the camera is that of a talk, on whoever speaks (talk-shots.js).
 let comer=null;
 function withTalk(){
  const {id,lines}=comer,member=castMember(id,false);if(!member||shots.active)return;gather.settle();
  if(shots.begin(member,lines.map(line=>line.who))){member.visual.talk?.(true,heroSeen);partner(member.visual);}
 }
 function endSceneTalk(){if(!comer)return;const member=castMember(comer.id,false);comer=null;shots.end();member?.visual.talk?.(false);partner(null);}
 // A thing on the ground that is taken, not talked to (NPCS clue with no line: herbs, a bell).
 async function useSpot(member){
  talking=true;setPrompt(null);
  let had=true;try{had=await told?.use?.(member.npc,member);}finally{talking=false;}
  if(had!==false&&started&&!disposed&&log.isTarget(member.npc.id)){const event={type:'talk',npc:member.npc.id},light=await (told?.part?.(event)??null);if(started&&!disposed&&log.isTarget(member.npc.id))emit(event);light?.();}
  return true;
 }
 // ----- chapter 1: what a step asks of the music, the hour and the road (0.4, 2026-12-25; chapter 2 has its own rows, party/chapter-stage.js) -----
 // music (QUESTS step): a piece for as long as its talk lasts, lent over the place's own (game-audio.js lendMusic). It is kept over the
 // breath before a told scene that asks for the same one, and given back by whatever else happens: a talk left, a fight, the title, a trip.
 let lent=null;
 function lend(name){if(!name||content.PARTY||lent===name)return;try{if(api.lendMusic?.(name,2.2)===true)lent=name;}catch{/* music is optional */}}
 function giveBack(now=false){
  if(!lent)return;const next=!now&&started&&!disposed?log.step():null;
  if(!now&&(talking||next?.type==='scene'&&next.music===lent&&next.map===mapId&&!next.at&&api.battle.combatCount===0))return;
  lent=null;try{api.takeMusicBack?.(2.2);}catch{/* music is optional */}
 }
 // hour (QUESTS step): she comes home early in the morning. Set where nobody sees the light change: behind a trip's cover, behind that of
 // a record that is opened, or behind the dark a scene opens with (dark:true). The clock stands until the step is over. Somebody who
 // chose a time of day in the settings keeps it (remaster-theme.js).
 let hourStep=null,hourHeld=false;
 function setHour(step){const sky=api.world?.v03Remaster;if(!sky?.setHour)return;hourStep=step;holdHour(true);sky.setHour(step.hour);}
 function hourOn(id,covered){const step=log.step();if(content.PARTY||step?.hour==null||step.map!==id||!covered&&(step.dark||step===hourStep)||step.dark&&step.at)return;setHour(step);}
 function holdHour(on){if(on===hourHeld)return;hourHeld=on;api.world?.v03Remaster?.holdHour?.(on);}
 // A scene of another hour (the letter at night): the light goes, the hour turns, and its first picture is up as the light comes back.
 // Its painting is asked for as the step begins (warmed) and the dark waits a moment for it: else the night village stood there first.
 let warmed=null;
 const warmFor=step=>{warmed=step?.dark&&!content.PARTY?dialogue.warm(content.DIALOGUES[step.scene]?.map(line=>line.illustration)):null;};
 async function inDark(step,say){
  if(warmed)await Promise.race([warmed,new Promise(resolve=>setTimeout(resolve,900))]);
  return new Promise(resolve=>{const turn=()=>{if(started&&!disposed&&log.step()===step)setHour(step);resolve(say());};if(told?.stage?.through)void told.stage.through(turn);else turn();});
 }
 // leave (QUESTS step): {from: map, by: the portal's own destination, to: character}. That way out leads straight there, in the dark.
 let leaving=false;
 function leaveFor(destination,go){
  const way=log.step()?.leave;if(!started||disposed||content.PARTY||!way||way.from!==mapId||way.by!==destination)return false;
  if(leaving)return true;if(talking||dialogue.open)return false;
  leaving=true;const mine=life,stage=told?.stage;api.input.setSuspended(true);setPrompt(null);
  void (async()=>{
   try{stage?.black?.(true);await new Promise(resolve=>setTimeout(resolve,320));if(!disposed&&mine===life)await go(way.to);}
   catch(error){console.warn('[MoonForest 0.4] the way home',error);}
   finally{leaving=false;stage?.black?.(false);if(!disposed)api.input.setSuspended(false);}
  })();
  return true;
 }
 // Lines told in the world that belong to no step (party/summer-watch.js), on their own stage when the first cue has one. stay: the picture, or the
 // dark, is left up for whoever asked. Resolves with whether they were read to the end.
 // within: a talk of the village (tellTalk): so many milliseconds at most its picture keeps the words waiting; what is late comes behind them. A told scene waits as long as the stage itself does.
 async function tell(lines,{stay=false,within=null}={}){
  if(!started||disposed||talking||dialogue.open||!lines?.length)return false;
  talking=true;setPrompt(null);api.input.setSuspended(true);const mine=life,stage=told?.stage??null,lead=lines[0].cue??null;
  try{
   if(stage&&(lead?.set||lead?.black)){
    const opens=stage.open(lead,within?{within}:undefined),up=await(within?Promise.race([Promise.resolve(opens).catch(()=>false),new Promise(resolve=>setTimeout(resolve,within+(lead.hold??0)*1000+1000,false))]):opens);
    if(told)told.opened=up;if(disposed||!started||mine!==life)return false;
   }
   return !!await dialogue.play(lines)&&mine===life&&started&&!disposed;
  }finally{if(mine===life){if(!stay)stage?.close();talking=false;if(!stay&&started&&!disposed)api.input.setSuspended(told?.leaving===true);}}
 }
 // A talk of the story whose first line has a set of its own (c2-day-smith) is told on that stage, as a scene is: its people stand where the set has them and the lens is the set's (2026-12-30: at the smith's
 // elbow Joachim told her what the smith was not to hear). The rest of it is any talk's: the step counts it, and the picture stays until the story has gone on. Only where that picture can go up as it is (interact()):
 // nobody waits for a model at somebody's elbow; else it is an ordinary talk.
 async function tellTalk(member,lines){
  const npc=member.npc.id,mine=life;deeds.talk++;told.heed?.(member);
  try{
   if(!await tell(lines,{stay:true,within:1000})||disposed||mine!==life)return true;
   const event={type:'talk',npc},light=await (told?.part?.(event)??null);if(disposed||mine!==life)return true;emit(event);light?.();markGreeted(npc);
  }finally{if(mine===life){told?.stage?.close?.();if(started&&!disposed&&told?.stage?.active!==true)api.input.setSuspended(told?.leaving===true);}}
  return true;
 }
 // The smith, the herbalist and the innkeeper ask what the visit is for (service-menu.js).
 async function interact(){
  lookNow();
  // In the fight with her, the button is a word to her (elena-plea.js).
  if(started&&!talking&&!dialogue.open&&elenaFight.pleaPrompt)return elenaFight.plead();
  if(!started||talking||dialogue.open||api.battle.combatCount>0||api.world?.villageDoppelganger?.active)return false;
  // While the wagon waits, E means push (at the roof side next to the driver).
  if(lift.active)return nearLift(api.getPlayer?.()?.position)?push():false;
  if(gettingDown)return false;
  if(mounted()&&api.world.riding.getDown&&(near?plucked(near.npc):caveGate.near)){const one=near;return onFoot(one?.visual.position??null,()=>{if(one&&cast.includes(one))near=one;return interact();});}
  if(!near&&horseNear()&&!(caveGate.near||told?.summer?.near||api.world?.treasureInteract?.open)){void api.world.riding.getOn?.();return true;}
  if(!near)return caveDungeon.inspectNear()||caveGate.turn()||depths.begin()||told?.summer?.act()||api.world?.treasureInteract?.open?.()===true||api.world?.chapterResidents?.pets?.act()===true;
  const member=near,npc=member.npc.id,menu=SERVICE_MENUS[npc];
  // With a sword in hand only: the saint of chapter 2 has none to spar with (party/party.js).
  const isBaltanSparring=npc==='foster-father'&&typeof api.startDoppelgangerDuel==='function'&&api.world?.mapId==='village'&&told?.party?.casting!==true;
  const services=!!(dialogue.choose&&(isBaltanSparring||(menu&&(api.openTownShop||menu.every(id=>STORY_SERVICES.includes(id))))));
  const restInMenu=services&&!!menu?.includes('rest');
  const script=()=>{
   const questLine=log.dialogueFor(npc),errand=questLine?null:errandTalk(npc,{withWaves:member.npc.waves!==false});
   // The first meeting in a save is a reunion (NPCS greet, 2026-11-27): it comes once,
   // before the quest or errand line when there is one (service folk hear it before their menu).
   const greeting=content.REUNIONS!==false&&!greeted.has(npc)&&!member.npc.clue&&!services?content.DIALOGUES[member.npc.greet]:null;
   const main=content.DIALOGUES[questLine??errand?.dialogue],sore=main||greeting?null:told?.sore?.(member)??null;
   return {questLine,errand,lines:main&&greeting?[...greeting,...main]:main??greeting??(sore&&[...sore,...(voiced('c2-idle-sore')??[])])??voiced(member.npc.idleAt&&log.step()&&member.npc.idleAt[stepKey(log.quest(),log.step())]||member.npc.idle)};
  };
  if(!services&&!script().lines)return member.npc.clue&&log.isTarget(npc)&&told?.use?useSpot(member):false;
  if(member===driverMember){thanks.done=true;if(route.member===member)stopRoute();}
  {const own=script(),set=own.questLine?own.lines?.[0]?.cue?.set:null;if(set&&told?.party?.on&&told.stage?.can?.(set)===true)return tellTalk(member,own.lines);}
  let stage=null;
  // before: lines said first in the same window (a service NPC's reunion ahead of a waiting quest line).
  async function converse(before=null){
   const {questLine,errand,lines:own}=script();
   if(!own)return null;
   // (a picture that could not go up now is not waited for in the dark either: told.stage.line)
   const lines=(before?[...before,...own]:own).map(line=>line.cue?.set?{...line,cue:undefined}:line);
   // 0.4: what the story has to say is said on foot. From the saddle the camera stayed up there and the lines lay over the two of
   // them (the council before the raid, E26, 2026-12-24); the horse goes with the cut, and comes when it is called.
   if(questLine&&told?.party?.on&&api.world?.riding?.active)api.world.riding.leave?.();
   if(member.npc.clue!==true)shots.begin(member,lines.map(line=>line.who));else musing(lines,null,member.visual.position);
   if(questLine)lend(log.step()?.music);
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
    // What he has just told is not run into the list of rewards: a short dark between them, and the list comes up in it.
    if(ending){const mine=life;let picked=null;const pick=()=>{if(!disposed&&mine===life)picked=pickReward(ending);};if(told?.stage?.through)await told.stage.through(pick);else pick();await picked;if(mine!==life)return;}
    if(disposed)return;
    if(heave&&startLift(member)){}else if(questLine){const event={type:'talk',npc:member.npc.id},light=await (told?.part?.(event)??null);shots.end();if(disposed)return;emit(event);light?.();}
    if(!member.npc.clue)markGreeted(npc);afterErrandTalk(errand,npc);
    // The horse (2026-11-30, user): the foster father kept the foal she left behind and hands it over at
    // the first visit (M10); after that, a talk with him gives it to a record that has none yet.
    if(member.npc.id==='foster-father'&&(questLine==='instructor-call'||log.isDone('M10')&&api.ownsMount?.()===false))api.offerMount?.();
   }
   return played;
  }
  if(member.npc.clue===true)deeds.inspect++;else deeds.talk++;
  talking=true;setPrompt(null);api.input.setSuspended(true);told?.heed?.(member);
  member.visual.talk?.(true,heroSeen);partner(member.visual);
  // The camera goes to them (talk-shots.js); in front of a bench or a shop it is back where it was.
  const film=()=>{if(member.npc.clue!==true)shots.begin(member,(script().lines??[]).map(line=>line.who));},release=()=>shots.end();film();
  try{
   if(!services)await converse();
   else{
   const reunion=content.REUNIONS!==false&&!greeted.has(npc)?content.DIALOGUES[member.npc.greet]:null;
   // A quest line waiting at the first meeting follows the reunion in the same window, with no
   // menu between (2026-11-30, user: the innkeeper's hello, then 대화하기 again, then the M01 talk).
   // Whoever the story sends her to is spoken to at once, without the list of services (chapter 1 too since 2026-12-25: the
   // sparring menu stood before "…왔느냐."). The services come when he is spoken to again.
   const straight=!!script().questLine;
   if(straight)await converse(reunion??null);
   else if(!reunion||await dialogue.play(reunion))for(let after=null;!disposed;){
    markGreeted(npc);
    const waiting=script();
    // The same window as any talk: the speaker's art, one greeting line, the choices below it.
    // Somebody who is hurt says so first (militia/militia.js).
    const hello=told?.sore?.(member)?.[0]??voiced(member.npc.menu)?.[0];
    // Back from a talk, the next entry is highlighted, not the talk again: pressing E through the
    // lines no longer replays the same chat (checklist U22, 2026-11-29).
    const options=isBaltanSparring?baltanMenu(waiting.questLine||waiting.errand):serviceMenu(npc,waiting.questLine||waiting.errand),at=after?options.findIndex(option=>option.id===after):-1;
    film();shots.on('them');speaks(member.npc.name,hello?.text,hello?.mood);const choice=await dialogue.choose(options,{who:hello?.who??member.npc.name,line:hello?.text??null,selected:at>=0?at+1:0});
    if(disposed||!choice||choice==='leave')break;
    after=choice;
    if(choice==='talk'){
     const played=await converse();
     // A making errand taken or under way here goes straight to the bench or the brew, and its hand-in
     // follows in the same visit (2026-12-08, user: no talking again for every crafting quest).
     const job=played&&!disposed&&!waiting.questLine?serviceJob(npc):null;
     if(job){
      release();
      await api.openTownShop(npc,job);
      if(!disposed&&api.world.mapId===member.npc.map&&errands.waitingOn(npc))await converse();
      break;
     }
     if(!played||waiting.questLine||waiting.errand)break;
    }
    else if(choice==='rest'){release();restAtInn();break;}
    else if(choice==='duel-doppelganger'){
     // Once a visit to the page: what he asks of whoever takes up his longsword.
     if(!sparringTold){sparringTold=true;if(!await dialogue.play([{who:hello?.who??member.npc.name,text:t('talk.doppelgangerSchool')}])||disposed)break;}
     const diff=await dialogue.choose(doppelgangerDifficultyMenu(),{who:hello?.who??member.npc.name,line:t('talk.doppelgangerPrompt'),selected:2});
     release();
     if(!disposed&&diff&&diff!=='leave'){
      const seat=member.visual.position??member.npc;
      void api.startDoppelgangerDuel?.({difficulty:diff,origin:seat,watcher:{x:seat.x,z:seat.z,yaw:member.npc.yaw??0,watch:at=>member.visual.watch?.(at)}});
     }
     break;
    }
    // Closing a shop or the forge ends the visit; no second "end the talk" (U23).
    else{
     if(choice!=='forge')release();
     let next=choice==='forge'?'smithing':await api.openTownShop(npc,choice);
     while(next==='smithing'&&npc==='smith'&&!disposed&&api.world.mapId===member.npc.map){
      const action=await dialogue.choose(smithingMenu(),{who:hello?.who??member.npc.name,line:t('talk.smithingPrompt')});
      release();if(disposed||!action||action==='leave')break;
      next=await api.openTownShop(npc,action);
     }
     if(!disposed&&api.world.mapId===member.npc.map&&errands.waitingOn(npc))await converse();
     break;
    }
   }
   }
  }finally{shots.end();talking=false;giveBack();member.visual.talk?.(false);partner(null);if(!disposed)api.input.setSuspended(false);}
  if(stage&&!disposed)stageMark('play');
  return true;
 }
 // ----- opening scene (2026-11-19 second rework, user storyboard; shots again 2026-12-03, user) -----
 // Played once as the prologue fades out, as shots on the live scene (no
 // extra loop; input suspended, the wolf held by the tutorial):
 //  0. the wagon on its way down the road of blossoms, from behind; the lens comes up beside it (2026-12-30, user)
 //  1. through the wagon's back: the warrior nodding off in the bed ("z z Z")
 //  2. the driver from the front, reins in hand; he stiffens ("…응?")
 //  3. what the driver sees at the edge of the trees: the Witch of Grief, for a second (omen.js; until
 //     2026-12-22 the wolf was shown waiting in the bushes here, and nothing was left to startle)
 //  4. it breaks out, runs at the horse and springs: the horse rears and screams under the bite
 //  5. the warrior jerks awake in the bed
 //  6. wide: the horse goes down, the driver is thrown clear ahead and the wagon goes over
 //  7. the warrior is on his feet by the wreck and rolls in between
 //  8. the camera settles behind him: the fight starts with horse and wagon down
 // Without the wagon and horse models (tests, a failed load) the shots still run.
 // 2026-12-03 (user): the wolf sprang 2 m short of the horse and the horse reared on its own; the driver
 // crossed the falling canopy. The spring now lands on the horse when it rears (bite), and the driver
 // leaves the bench (throw) before the wagon tips (tipStart), forward first.
 // SCENE, the times of all this, and where the lens stands in each shot: opening-lens.js.
 const SHOT_STARTS=Object.freeze([SCENE.sleepShot,SCENE.driverShot,SCENE.wolfShot,SCENE.attack,SCENE.joltShot,SCENE.crash,SCENE.heroShot,SCENE.settle]);
 const RIDE=(()=>{const speed=.85,ease=2.2,stop=SCENE.attack;return Object.freeze({speed,ease,stop,length:speed*(stop-ease/2)});})();
 // In time order. line: index into DIALOGUES['ambush-scene'].
 // The first one is said over the sleeping warrior; chapter 2 begins and turns on the same words (data/chapter2 c2-wagon, c2-road).
 const SCENE_LINES=Object.freeze([{at:SCENE.sleepShot+.9,line:6,voice:true},{at:SCENE.tense+.05,line:5},{at:SCENE.attack+.1,line:2},{at:SCENE.bite+.05,line:0},{at:SCENE.joltShot+.05,line:1},{at:SCENE.crash+.9,line:3},{at:SCENE.heroShot+1.1,line:4}]);
 // Nodding off: one slow, long floating "..zzZZ" rising gently near the hero's face (2026-12-11, user).
const NOD=1.6,SNORES=Object.freeze([SCENE.sleepShot+.35]),SNORE_SECONDS=2.55;
 const faces=new WeakMap(),facePoint=new Vector3(),faceScreen=new Vector3();
 // A word at his face on screen: the rig's own face marker (headfront), a little up for lift > 0.
 function puffAtFace(root,text,lift=0,seconds=1.1,{slow=false}={}){
  const bscene=api.world?.scene,engine=bscene?.getEngine?.(),camera=api.world?.camera;if(!root||!engine||!camera?.globalPosition||!bscene.getTransformMatrix)return;
  let face=faces.get(root);
  if(face===undefined){
   const nodes=root.getDescendants?.(false)??[];
   face=root.metadata?.rikaNew?.joint('Head')??nodes.find(node=>node.name==='headfront')??nodes.find(node=>node.name==='mixamorig:Head'||node.name.endsWith(':Head'))??null;faces.set(root,face);
  }
  if(face&&!face.isDisposed?.()){face.computeWorldMatrix(true);facePoint.copyFrom(face.getAbsolutePosition());}
  else{const at=root.position;facePoint.set(at.x,heightAt(at.x,at.z)+1.05,at.z);}
  facePoint.y+=root.metadata?.rikaNew?lift+.07:lift;
  const eye=camera.globalPosition,look=camera.target;
  if((facePoint.x-eye.x)*(look.x-eye.x)+(facePoint.y-eye.y)*(look.y-eye.y)+(facePoint.z-eye.z)*(look.z-eye.z)<=0)return;
  Vector3.TransformCoordinatesToRef(facePoint,bscene.getTransformMatrix(),faceScreen);
  const scale=engine.getHardwareScalingLevel(),width=engine.getRenderWidth()*scale,height=engine.getRenderHeight()*scale;
  hud.puff?.(text,(faceScreen.x*.5+.5)*width,(1-(faceScreen.y*.5+.5))*height,{seconds,slow});
 }
 // Her violet in a tainted wolf's eyes, in its head joint's own space.
 const WOLF_EYES=Object.freeze([new Vector3(.06,.05,.1),new Vector3(-.06,.05,.1)]);
 // The wagon falls to its left, away from the road side where the driver and
 // the warrior end up; the wolf comes from the right.
 const WAGON_FALL=-1,WOLF_SIDE=1;
 const scene={active:false,pending:false,time:0,beat:0,shot:-1,driver:null,wolf:null,points:null,rolled:false,rollWindow:false,radius:0,beta:0,focus:{x:0,y:0,z:0,snap:true},cameraFocus:null,last:{shot:-1,alpha:0,beta:0,radius:0,x:0,y:0,z:0},hidden:null,shake:0};
 const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 const heightAt=(x,z)=>api.world.terrain?.heightAt?.(x,z)??0;
 const alphaFrom=(from,to)=>Math.atan2(from.z-to.z,from.x-to.x);// camera on `from`'s side looking at `to`
 function freeNear(point){const nav=api.world.navigation;try{return nav?.free?.(point,.6)?point:nav?.findFree?.(point,.6)??point;}catch{return point;}}
 // The story wagon's prop on this map (read many times a frame in the opening): looked up again only
 // when the map or the chapter's PROPS list changes (the rows are chapter data, never edited).
 let wagonProps=null,wagonPropsMap=null,wagonProp=null,wagonQuest=null;
 const openingWagon=()=>{
  const list=content.PROPS??NO_ROWS,map=api.world?.mapId??mapId;
  const quest=log.quest()?.id;
  if(list!==wagonProps||map!==wagonPropsMap||quest!==wagonQuest){
   // Two wagons on one road (chapter 2: hers in E21, the warrior's in E32): the one of the quest that is on.
   let found=null;for(let i=0;i<list.length;i++){const prop=list[i];if(prop.asset!=='covered-wagon'||prop.map!==map)continue;if(!prop.quests||prop.quests.includes(quest)){found=prop;break;}found??=prop;}
   wagonProps=list;wagonPropsMap=map;wagonQuest=quest;wagonProp=found;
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
 // The map's placed wagon stays for collision; the shafted story wagon is drawn instead. The other chapter's own wagon,
 // left on the map when the player went from one chapter to the other on this page, belongs to nobody here.
 function hidePlacedWagon(){
  const records=api.world?.authoredPlacements?.records;if(!records?.get)return;const own=openingWagon(),due=!!own&&(!own.quests||own.quests.includes(log.quest()?.id));
  for(let i=0;i<STORY_WAGONS.length;i++){
   const id=STORY_WAGONS[i],record=records.get(id);if(!record||hiddenWagons.has(record)||id===own?.id&&due&&!wagonModel?.root)continue;
   if(!record.meshes?.length)continue;for(const mesh of record.meshes)if(mesh.isVisible){mesh.isVisible=false;hiddenWagonMeshes.push(mesh);}
   hiddenWagons.add(record);
  }
 }
 // The horse: gallops on the ride, rears at the wolf, stays nervous while the
 // wagon is down, calm again once it stands.
 // Outside the scene: down while the wagon is, then up on its feet and calm.
 const horseState={down:false,rising:0};
 function horseMotion(dt=0){
  wagonHorse?.lame?.(log.step()?.lame===true);
  if(!wagonHorse||scene.active||carriage.on)return;
  if(wagonDown()){horseState.down=true;horseState.rising=0;wagonHorse.play('Horse_Down');return;}
  if(horseState.down){horseState.down=false;horseState.rising=4.4;wagonHorse.play('Horse_GetUp');}
  if(horseState.rising>0){horseState.rising-=dt;if(horseState.rising>0)return;}
  wagonHorse.play('Horse_Idle');
 }
 // ----- the wagon driven by a told scene (0.4, user 2026-12-23: Elena comes by the same road, in the same wagon, half a
 // year before the warrior; party/stage-director.js, a set with `ride`) -----
 // The opening's own wagon, horse and driver: how far it still has to go before its place is all the scene has to say.
 const FIRST_ROAD=Object.freeze({x:-71.49,z:-25.83,yaw:-2.078});
 const carriage=(()=>{
  const at={x:0,y:0,z:0,yaw:0,along:0};let on=false,total=0,beat=0,aside=0,gone=false;
  // point: his leg; middle: under his body; mend(): the light is there.
  const patient={at:{x:0,y:0,z:0},point:out=>wagonHorse?.wound?.(out)===true,middle(out){const root=wagonHorse?.root;if(!root)return false;out.x=root.position.x;out.y=root.position.y;out.z=root.position.z;return true;},mend(){wagonHorse?.mend?.();}};
  const driver=()=>cast.find(member=>member.npc.id==='driver')??null;
  return {
   // The horse as somebody her light can go to (party/chapter-stage.js), or null: he is not here, or not hurt.
   get patient(){return wagonHorse?.root&&log.step()?.lame===true&&wagonHorse.wound?.(patient.at)?patient:null;},
   at,seat:WAGON_SEAT,get bed(){return BED;},get back(){return SEAT_BACK;},get on(){return on;},get driver(){return driver();},
   get ready(){return !!(openingWagon()&&wagonModel?.root&&!wagonModel.root.isDisposed?.()&&wagonHorse?.root&&driver());},
   // Whether it can still come: a map with the wagon in its story, on an engine that loads models.
   get comes(){return !!openingWagon()&&typeof api.world?.scene?.addPendingData==='function';},
   settled:()=>Promise.all([wagonModel?.ready,wagonHorse?.ready,driver()?.visual?.settled]),
   // Out of a picture of that road in which it has no part (party/spring-film.js), until it is over.
   veil(away){if(away===gone)return;gone=away;for(const one of [wagonModel?.root,wagonHorse?.root])if(one&&!one.isDisposed?.())one.setEnabled(!away);driver()?.visual?.veil?.(away);},
   // aside: metres the driver makes room on his bench, to his left (somebody sits beside him).
   begin(from,room=0){if(!this.ready)return false;on=true;total=from;beat=0;aside=room;this.roll(from,0,0);return true;},
   // along: metres still to go; speed: metres a second; clip: the horse's own when it does not walk.
   roll(along,speed,dt,clip=null){
    const prop=openingWagon();if(!on||!prop||!wagonModel?.root)return at;
    const yaw=prop.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw);beat+=dt;at.x=prop.x-fx*along;at.z=prop.z-fz*along;at.y=heightAt(at.x,at.z);at.yaw=yaw;at.along=along;
    rigPose.along=along;rigPose.tip=0;rigPose.side=WAGON_FALL;rigRest.rest=false;wagonRig.pose(rigPose,rigRest);wagonModel.roll?.(total-along);
    if(wagonHorse){wagonHorse.place(at.x+fx*3.55,at.z+fz*3.55,yaw);const walks=speed>.06,play=clip??(walks?'Horse_Walk':'Horse_Idle');wagonHorse.play(play);if(play==='Horse_Walk')wagonHorse.speed?.(horseRate(play,speed));}
    const member=driver(),F=WAGON_SEAT.feet;if(member){const x=at.x+fx*F[2]+fz*aside,z=at.z+fz*F[2]-fx*aside;member.x=x;member.z=z;member.visual.hold?.('Sit_Ride',0);reinsman.drive(member,speed);member.visual.place(x,at.y+F[1]+roadJolt(beat,speed),z,yaw);}
    return at;
   },
   // The edge of the trees where the driver of the warrior's wagon will see the Witch of Grief (omenSpot above).
   edge(){const yaw=FIRST_ROAD.yaw;return omenSpot(FIRST_ROAD,{x:Math.sin(yaw),z:Math.cos(yaw)},{x:Math.cos(yaw),z:-Math.sin(yaw)});},
   end(){
    this.veil(false);if(!on)return;on=false;const prop=openingWagon(),member=driver();
    if(prop&&wagonModel?.root&&!wagonModel.root.isDisposed?.()){const yaw=prop.yaw??0;rigPose.along=0;rigPose.tip=0;rigPose.side=WAGON_FALL;rigRest.rest=true;wagonRig.pose(rigPose,rigRest);wagonHorse?.place(prop.x+Math.sin(yaw)*3.55,prop.z+Math.cos(yaw)*3.55,yaw);}
    reinsman.leave();if(member){member.visual.hold?.(null);rehome(member);}
   },
   drop(){on=false;reinsman.letGo();},
  };
 })();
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
 // Opening ambush roadside bush cover controller (story-wagon-cover.js, R5).
 const wagonCover=createWagonCoverController({api,scene,getContent:()=>content,heightAt,wolfSide:WOLF_SIDE});
 const {clearCover,updateCover,placeCover,ambushHide}=wagonCover;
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
   const want=gait==='feed'?(clips.feed??'Pin_Throat_Bite_R5'):gait==='lunge'?(clips.lunge??'Run_Dodge_Lunge_R5'):gait==='snap'?(animator.durations?.[WOLF_V02_SNAP]?WOLF_V02_SNAP:clips.lunge??'Run_Dodge_Lunge_R5'):gait==='brace'&&animator.durations?.[WOLF_V02_BRACE]?WOLF_V02_BRACE:gait==='run'?(clips.run??'Wolf_Run_R5'):gait==='walk'?(clips.walk??'Wolf_Walk_R5'):gait==='flinch'&&animator.durations?.[WOLF_FLINCH]?WOLF_FLINCH:watch;
   const stand=gait==='stand'||((gait==='flinch'||gait==='brace')&&want===watch),key=want+(stand?'/stand':'');
   if(key!==clip){clip=key;clock=0;}
   clock+=dt*(scene.wolfRate??1);const length=animator.durations?.[want]??1;
   // The run loops the gallop keys only (the glTF repeats its first frame: the brain skips it too).
   const run=foe.brain?.gait,loop=want===(clips.run??'Wolf_Run_R5')&&run?.runSourceDuration>0;
   // A strike, crouch brace or flinch plays once and holds its end.
   const at=stand?WOLF_STAND:gait==='lunge'||gait==='snap'||gait==='flinch'||gait==='brace'?Math.min(clock,length-.02):loop?Math.min(length,run.runSourceStart+clock%run.runSourceDuration):clock%length;
   animator.transition(want,{clipTime:at,actionId:'story-'+key,blendDuration:gait==='flinch'?.08:.18});animator.update(dt);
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
 function ambushGuardPose(){
  const prop=openingWagon()??(content.PROPS??NO_ROWS).find(row=>row.asset==='covered-wagon')??null;
  if(!prop)return null;
  const yaw=prop.yaw??0,f={x:Math.sin(yaw),z:Math.cos(yaw)},r={x:Math.cos(yaw),z:-Math.sin(yaw)};
  const guard=freeNear({x:prop.x-f.x*4.6+r.x*WOLF_SIDE*2.6,z:prop.z-f.z*4.6+r.z*WOLF_SIDE*2.6});
  const ahead=3.55+FEED.ahead,bx=prop.x+f.x*ahead,bz=prop.z+f.z*ahead;
  const look={x:bx+r.x*WOLF_SIDE*FEED.side,z:bz+r.z*WOLF_SIDE*FEED.side};
  return {map:prop.map,x:guard.x,z:guard.z,yaw:Math.atan2(look.x-guard.x,look.z-guard.z),lookX:look.x,lookZ:look.z};
 }
 function beginAmbushScene(){
  const player=api.getPlayer()?.position,camera=api.world.camera,lines=content.DIALOGUES['ambush-scene'];
  const foe=(api.battle.encounters??[]).find(row=>row.active&&row.brain?.hp>0),member=cast.find(row=>row.npc.id==='driver');
  if(!player||!camera||!foe||!lines||!member)return false;
  const prop=openingWagon(),S=prop?{x:prop.x,z:prop.z}:{x:member.x,z:member.z},yaw=prop?.yaw??(member.npc.yaw??0);
  const f={x:Math.sin(yaw),z:Math.cos(yaw)},r={x:Math.cos(yaw),z:-Math.sin(yaw)};
  const H={x:S.x+f.x*3.55,z:S.z+f.z*3.55},D={x:member.x,z:member.z};
  const hide=ambushHide(api.world?.mapId??mapId);
  if(hide&&hide!==wagonCover.coverAt)placeCover(hide);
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
  scene.omen=getOmen();scene.omenAt=omenSpot(S,f,r);scene.crowed=scene.stood=scene.seen=scene.blinked=scene.tainted=false;
  scene.wolfAt={x:far.x,z:far.z};scene.wolfYaw=null;scene.wolfSpeed=0;scene.wolfGait='stand';scene.wolfRate=1;scene.wolfOut=false;
  holdWolf(foe);
  // The shots need a longer arm than play allows; restored at the end.
  scene.upper=camera.upperRadiusLimit;camera.upperRadiusLimit=Math.max(camera.upperRadiusLimit??0,80);
  scene.last.shot=-1;Object.assign(scene,{active:true,time:0,beat:0,shot:-1,rolled:false,rollWindow:false,radius:camera.radius,beta:camera.beta,shake:0,thrown:false,placed:false,landed:false,sleeping:true,doze:1,horse:null,snore:0,ride:null,inside:null,woke:false,tensed:false,bitten:false});
  // The warrior sleeps in the wagon bed (held off the ground by holdsPlayer).
  showPlayer(true);startSleepPose();
  api.world?.v03Remaster?.apply?.({instantWeather:true});
  api.input.setSuspended(true);
  scene.leaving=false;sceneSkip.open('ambush-scene',()=>{const P=scene.points,pass=()=>{if(scene.active&&scene.points===P)skipScene();};if(told?.stage?.through)void told.stage.through(pass);else pass();});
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
  // The gear was put on while he slept: a shield that is not worn stays away (0.4 starts without one).
  else{const bare=api.shieldWorn?.()===false;for(const mesh of scene.arms??[])if(!mesh.isDisposed?.()&&!(bare&&mesh.name.startsWith('Bunnyguard_Shield')))mesh.setEnabled(true);scene.arms=null;}
 }
 function startSleepPose(){
  const root=api.getPlayer?.(),bscene=api.world?.scene;if(!root||!bscene)return;
  let pose=sitPoses.get(root);if(!pose){try{pose=createSitPose(root);}catch(error){console.warn('[MoonForest 0.4] sit pose skipped',error);return;}sitPoses.set(root,pose);}
  hideArms(root,true);
  scene.sleepWeight=1;scene.doze=1;scene.hipsAbove=0;scene.sleepObserver=bscene.onBeforeRenderObservable.add(()=>{if(scene.active&&scene.sleeping){pose.apply(scene.sleepWeight,scene.doze);scene.hipsAbove=pose.hipsAbove();root.metadata?.rikaNew?.told('sit',scene.sleepWeight,scene.doze);}});scene.sleepScene=bscene;scene.sleepRoot=root;
 }
 function stopSleepPose(){if(scene.sleepObserver){scene.sleepScene?.onBeforeRenderObservable.remove(scene.sleepObserver);}scene.sleepObserver=null;scene.sleepScene=null;if(scene.sleepRoot){hideArms(scene.sleepRoot,false);scene.sleepRoot=null;}}
 // Where he sits: near the back of the bed, facing the bench (the wagon's front).
 // One reused point: called several times a frame during the scene.
 const seatSpot={x:0,z:0};
 // The rolling wagon's spot and the wagon rig's input during the scene (read during the call only).
 // What openingLens is asked with and what it answers: read during the call only.
 const lensIn={now:0,W:null,ground:0,f:null,r:null,jolt:0,O:null,wolf:null,feed:null,S:null,H:null,emerge:null,guard:null,heightAt:(x,z)=>heightAt(x,z),side:WOLF_SIDE,feet:WAGON_SEAT.feet,bed:BED,back:SEAT_BACK},lensOut={ex:0,ey:0,ez:0,tx:0,ty:0,tz:0};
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
  if(scene.leaving){endScene();return;}
  const lines=content.DIALOGUES['ambush-scene'],P=scene.points,wolf=scene.wolf,player=api.getPlayer();scene.time+=dt;const now=scene.time;
  // The driver's shouts go over his head; the warrior's thoughts stay a caption.
  while(scene.beat<SCENE_LINES.length&&now>=SCENE_LINES[scene.beat].at){const cue=SCENE_LINES[scene.beat++],line=lines[cue.line];if(!line)continue;if(line.who==='마부'&&!cue.voice&&scene.driver?.visual?.position){hud.setCaption(null);sayOver(scene.driver,line.text,2.6,false,line.mood);}else hud.setCaption({who:speaker(line.who),text:line.text});scene.voice=cue.voice?now+3:0;}
  if(scene.voice&&now>=scene.voice){scene.voice=0;hud.setCaption(null);}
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
  if(scene.snore<SNORES.length&&now>=SNORES[scene.snore]){if(player&&shot===1)puffAtFace(player,t('scene.snore0'),.16,SNORE_SECONDS,{slow:true});scene.snore++;}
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
   const F=WAGON_SEAT.feet,x=W0.x+fx*F[2],z=W0.z+fz*F[2],bob=roadJolt(now,rideSpeed(now));
   scene.driver.x=x;scene.driver.z=z;scene.driver.visual.hold?.('Sit_Ride',0);reinsman.drive(scene.driver,rideSpeed(now));scene.driver.visual.place(x,ground+F[1]+bob,z,P.yaw);
   // What he sees he looks at (user 2026-12-28: "마부가 정면만 보고 있음 늑대오는거 발견하고 늑대를 봐야함"): the edge of the trees when something is there,
   // then the wolf, from the moment it breaks out until he is thrown.
   driverSees(now,x,ground,z,P.yaw);
  }
  else if(!scene.thrown){scene.thrown=true;throwDriver();}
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
   // Out of sight in its bush until it breaks out: nothing of it shows over the leaves.
   wolf.actor.position.x=Wf.x;wolf.actor.position.z=Wf.z;wolf.actor.position.y=heightAt(Wf.x,Wf.z)-(now<SCENE.attack?1.3:Math.max(0,1.3-(now-SCENE.attack)*7));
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
  const Wf=scene.wolfAt,O=scene.omenAt;
  if(scene.omen&&O){
   const sign=scene.omen;
   if(!scene.crowed&&now>=SCENE.tense-.5){scene.crowed=true;sign.crows({x:O.x,z:O.z,height:4.4,spread:6.5,toward:W0,quiet:SCENE.attack-now-.1});}
   if(!scene.stood&&now>=SCENE.wolfShot){scene.stood=true;scene.seen=sign.stand({x:O.x,z:O.z,seconds:1.24,mist:.26});}
   // Nobody was seen there: the crows break out over him, and there is nothing to blink away.
   if(!scene.blinked&&now>=SCENE.wolfShot+1.12){scene.blinked=true;if(scene.seen&&!reducedMotion())blink();}
   if(!scene.tainted&&now>=SCENE.attack+.05){scene.tainted=true;const head=(wolf.asset?.transformNodes??NO_ROWS).find(node=>/head$/i.test(node.name));if(head)sign.taint(head,WOLF_EYES,{seconds:SCENE.crash-SCENE.attack+1,size:.15});}
   sign.update(dt);
  }
  scene.shake=Math.max(0,scene.shake-dt);const jolt=scene.shake>0&&!reducedMotion()?Math.sin(now*61)*.05*scene.shake/.45:0;
  if(shot<8){
   const L=lensIn;L.now=now;L.W=W0;L.ground=ground;L.f=P.f;L.r=P.r;L.jolt=jolt;L.O=O;L.wolf=Wf;L.feed=P.feed;L.S=P.S;L.H=P.H;L.emerge=P.emerge;L.guard=P.guard;const at=openingLens(shot,L,lensOut);
   // The warrior rolls directly out from behind the fallen wagon's open tail without exposing an upright idle pose inside the wreck.
   if(shot===7&&player&&!scene.placed){scene.placed=true;const p=player.position;p.x=P.emerge.x;p.z=P.emerge.z;p.y=heightAt(p.x,p.z);if(player.rotation)player.rotation.y=Math.atan2(P.guard.x-p.x,P.guard.z-p.z);}
   frameEye(at.ex,at.ey,at.ez,at.tx,at.ty,at.tz);
   if(shot===7){
    if(!scene.rolled&&now>=SCENE.rollAt&&player){
     scene.rolled=true;const p=player.position;p.x=P.emerge.x;p.z=P.emerge.z;p.y=heightAt(p.x,p.z);
     if(player.rotation)player.rotation.y=Math.atan2(P.guard.x-p.x,P.guard.z-p.z);
     scene.rollWindow=true;try{api.actions?.dodge?.();}finally{scene.rollWindow=false;}
    }
    showPlayer(scene.rolled&&now>=SCENE.rollAt+.05);
   }
  }else{
   // Settle on the guard spot facing the wolf, then swing behind.
   showPlayer(true);
   const camera=api.world.camera;
   if(player){const p=player.position,k=Math.min(1,dt*6);p.x+=(P.guard.x-p.x)*k;p.z+=(P.guard.z-p.z)*k;p.y=heightAt(p.x,p.z);if(player.rotation)player.rotation.y=Math.atan2(Wf.x-p.x,Wf.z-p.z);}
   // One move from where the last shot stood to the play's own view: it used to let go of the last shot's point at once
   // (the picture jumped 1.7 m by a turn of 6 degrees) and then whip round behind her.
   const from=scene.last;if(from.shot!==shot){from.shot=shot;from.alpha=camera.alpha;from.beta=camera.beta;from.radius=camera.radius;from.x=scene.focus.x;from.y=scene.focus.y;from.z=scene.focus.z;}
   const k=ease((now-SCENE.settle)/(SCENE.end-SCENE.settle-.1)),behind=clearAlpha(alphaFrom(P.guard,Wf),P.guard,propsOnMap(mapId)),turn=Math.atan2(Math.sin(behind-from.alpha),Math.cos(behind-from.alpha));
   camera.alpha=from.alpha+turn*k;camera.beta=from.beta+(scene.beta-from.beta)*k;camera.radius=from.radius+(scene.radius-from.radius)*k;
   scene.focus.x=from.x+(P.guard.x-from.x)*k;scene.focus.y=from.y+(heightAt(P.guard.x,P.guard.z)+1.45-from.y)*k;scene.focus.z=from.z+(P.guard.z-from.z)*k;scene.cameraFocus=scene.focus;
  }
  if(now>=SCENE.end){sceneSkip.close(true);endScene();}
 }
 // Past the rest of it (scene-skip.js), in the dark: everything where the last shot leaves it, without its sounds and words.
 // One frame is drawn from the play's own view before it is over, so the camera does not travel there from the shot.
 function skipScene(){
  const P=scene.points,wolf=scene.wolf,player=api.getPlayer(),camera=api.world.camera,W=P.feed;
  cueCombat(true);hud.setCaption(null);clearBubble();hud.clearPuffs?.();
  if(!scene.thrown){scene.thrown=true;throwDriver();}
  wagonModel?.roll?.(RIDE.length);wagonHorse?.place(P.H.x,P.H.z,P.yaw);
  wolf.actor.position.x=W.x;wolf.actor.position.z=W.z;wolf.actor.position.y=heightAt(W.x,W.z);
  if(wolf.actor.rotation)wolf.actor.rotation.y=Math.atan2(P.bite.x-W.x,P.bite.z-W.z);
  leaveWagon(player);
  if(player){const p=player.position;p.x=P.guard.x;p.z=P.guard.z;p.y=heightAt(p.x,p.z);if(player.rotation)player.rotation.y=Math.atan2(W.x-p.x,W.z-p.z);}
  camera.alpha=clearAlpha(alphaFrom(P.guard,W),P.guard,propsOnMap(mapId));camera.beta=scene.beta;camera.radius=scene.radius;
  scene.focus.x=P.guard.x;scene.focus.z=P.guard.z;scene.focus.y=heightAt(P.guard.x,P.guard.z)+1.45;scene.cameraFocus=scene.focus;scene.leaving=true;
 }
 const seenAt=new Vector3(),seenHow={keep:true,further:0};
 function driverSees(now,x,y,z,yaw){
  const visual=scene.driver?.visual;if(!visual?.look)return;
  const wolf=now>=SCENE.attack,at=now>=SCENE.crash?null:wolf?scene.wolfAt:now>=SCENE.tense?scene.omenAt:null;if(!at){visual.look(null);reinsman.face(0,true);return;}
  seenAt.set(at.x,heightAt(at.x,at.z)+(wolf?.75:1.5),at.z);const rel=Math.atan2(at.x-x,at.z-z)-yaw;
  seenHow.further=reinsman.face(Math.atan2(Math.sin(rel),Math.cos(rel)));visual.look(seenAt,seenHow);
 }
 // Off the bench as the wagon goes over (story-driver-lift.js); without his skeleton he stands where he would have landed.
 function throwDriver(){
  const P=scene.points,member=scene.driver;member?.visual?.look?.(null);reinsman.letGo();if(layDriver(member,'thrown'))return;
  member.visual.overlay?.(null);member.visual.hold?.(null);member.x=P.D.x;member.z=P.D.z;member.visual.place(P.D.x,heightAt(P.D.x,P.D.z),P.D.z,Math.atan2(P.charge.x-P.D.x,P.charge.z-P.D.z));
 }
 function endScene(){
  const camera=api.world.camera;scene.active=false;scene.leaving=false;sceneSkip.close();scene.cameraFocus=null;wakeVeil(false);
  if(camera&&scene.upper!==undefined){camera.upperRadiusLimit=scene.upper;scene.upper=undefined;}
  if(camera){camera.radius=scene.radius;camera.beta=scene.beta;}
  const player=api.getPlayer?.();leaveWagon(player);scene.inside=null;if(player?.rotation){player.rotation.x=0;player.rotation.z=0;}scene.sleeping=false;stopSleepPose();
  showPlayer(true);
  wagonHorse?.play('Horse_Down');horseState.down=true;
  wagonRig.pose({along:0,tip:1,side:WAGON_FALL},{rest:true});
  // The wolf stays on the horse while the first lessons run (directWolf lets it go).
  if(lessonWolf()==='feed'&&scene.wolf?.storyHold){scene.wolfGait='feed';scene.wolfRate=1;}else releaseWolf(scene.wolf);
  if(fallen.state==='thrown')fallen.time=Math.max(fallen.time,DRIVER_DOWN.throwSeconds);
  scene.omen?.clear();scene.omen=null;scene.omenAt=null;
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
  // Nor once the wagon has driven on (PROPS quests): nothing may stand in the way there unseen.
  if(!state||!base||!prop||mapId!==prop.map||prop.quests&&!prop.quests.includes(log.quest()?.id)){if(ours&&world.navigation===ours&&base)world.navigation=base;navOurs=null;blockState=state??null;return;}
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
  catch(error){console.warn('[MoonForest 0.4] wagon collision skipped',error);blockState=state;}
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
 // The plate carries the name alone; the role before the dot is the dialogue box's.
 const nameOver=member=>member?.npc?.name?speaker(member.npc.name).split(' · ').at(-1):null;
 // Rika's eyes (hero-blink.js): lids for the body of this map visit, made behind its cover; they move only while a picture has her face in it, and are shut while she
 // sleeps in the wagon. In chapter 2 she is not the one played.
 const lids={of:null,made:null};
 function heroLids(){
  const model=content.PARTY||api.world?.dressHero?null:api.playerModel?.()??null;/* (not dressed yet, rika-new/later.js: the lids are her new body's) */if((lids.of?.deref()??null)===model)return null;
  lids.made?.dispose();lids.made=null;lids.of=model?new WeakRef(model):null;if(!model?.meshes||!api.world?.scene)return null;
  return createHeroBlink({scene:api.world.scene,model}).then(made=>{if(disposed||lids.of?.deref()!==model)made?.dispose();else{lids.made=made;/* rika-new/face.js */made?.moods?.(content.DIALOGUES);}});
 }
 function dropLids(){lids.made?.dispose();lids.made=null;lids.of=null;}
 function blinkHero(dt){
  // Where she stands at ease in play too (hero-life.js): the camera may be right before her face.
  const own=content.PARTY?null:api.world?.heroLife,on=!content.PARTY&&(!!inPicture()||own?.awake===true);if(on)void heroLids();lids.made?.update(dt,on,scene.active&&scene.sleeping&&scene.doze>.35,own?.awake?own.lids:0,own?.awake?own.living:null);
 }
 // Whoever says a line moves the mouth as long as it takes to say it (cast-life.js), or until the next line; whoever spoke before is silent. mood: the face for it (chapter1.js).
 function speaks(who,text,mood=null,id=null){
  let one=null;const me=api.getPlayer?.()?.position;let least=Infinity;
  for(const member of cast){if(member.npc.name!==who||id&&member.npc.id!==id||!member.visual?.speak)continue;const at=member.visual.position??member,far=me?(at.x-me.x)**2+(at.z-me.z)**2:0;if(far<least){least=far;one=member;}}
  for(const member of cast)if(member!==one)member.visual?.speak?.(0);
  const seconds=text?speakingMs(text)/1000:0;one?.visual.speak(seconds,mood,text);told?.party?.speak?.(who,seconds,text);
  // The saint of the cave has a face of her own in 0.4 (fallen-boss.js).
  const foes=api.battle?.encounters;if(foes)for(let i=0;i<foes.length;i++)foes[i].life?.speak(who==='엘레나'&&!one?seconds:0);
  lids.made?.speak(who==='나'?seconds:0,text,who==='나'?mood:null);
 }
 function sayOver(member,text,seconds=2.4,float=false,mood=null){if(!float)member.visual?.speak?.(Math.min(seconds,speakingMs(text)/1000),mood,text);bubble.member=member;bubble.left=seconds;bubble.placed=false;hud.setBubble(text,{float,who:nameOver(member)});}
 // A line of a cut that goes on by itself, under its picture (elena-fight.js). null: it is over.
 function tellCut(who,text){if(!text){hud.setCaption(null);return;}speaks(who,text);hud.setCaption({who:speaker(who),text});}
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
 // ----- fallen driver, wreck routing & wagon lift (story-driver-lift.js, R5) -----
 const DRIVER_DOWN=Object.freeze({hips:.13,bench:WAGON_SEAT.feet,throwSeconds:1.4,leave:[.15,.5],turn:[.5,.6],travel:[.15,.8],loosen:[.55,.42],flail:[.12,.3,.5,.4],release:.95,impact:.95,jolt:[.1,4.5],slide:[.85,.5,.3],arc:.2,riseIn:.25,sitSeconds:1.25,holdSeconds:.5,crouchSeconds:1,standSeconds:1,head:[.8,.6]});
 const PUSHES=LIFT_PUSHES;
 const driverLift=createDriverLiftController({
  api,hud,getLog:()=>log,scene,wagonRig,wagonFall:WAGON_FALL,driverDown:DRIVER_DOWN,ease,
  openingWagon,heightAt,freeNear,getWagonModel:()=>wagonModel,getDriverMember:()=>driverMember,
  isDisposed:()=>disposed,isTalking:()=>talking,isDialogueOpen:()=>dialogue.open,
  setNearAndInteract:member=>{near=member;void interact();},setPrompt,sayOver,clearBubble,emit,easeHands:reinsman.ease,
 });
 const {fallen,route,lift,thanks,resetDriver,layDriver,sendDriver,stopRoute,followRoute,driverMotion,endLift,startLift,nearLift,push}=driverLift;
 function updateLift(dt,player){
  const step=driverLift.stepLiftPhysics(dt,nearLift(player));
  if(!step.active)return step.finished;
  if(lift.count<PUSHES&&!talking&&!dialogue.open){
   // A fight keeps the sword (interact() does not push then either).
   if(api.battle.combatCount>0)setPrompt(null);
   else if(!nearLift(player))showLiftPrompt(2);
   else showLiftPrompt(step.placed&&lift.called===lift.count?1:0);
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
  if(api.world?.v03?.previewCutActive===true){if(zoom.base!==null)restoreSlowZoom();return;}
  const now=performance.now(),dt=zoom.last?Math.min(.1,(now-zoom.last)/1000):0;zoom.last=now;
  if(zoom.camera!==camera){restoreSlowZoom();zoom.camera=camera;}
  const skill=chargingGreatAttack(),legacyTarget=slow.left>0||skill?1:0;
  const feelFov=!scene.active&&!turning()?(combatFeel?.fovScale??1):1;
  const target=legacyTarget||(feelFov<.9999)?1:0;
  zoom.skillWeight=skill?Math.min(1,zoom.skillWeight+dt/STARFALL_ZOOM_IN):Math.max(0,zoom.skillWeight-dt/STARFALL_ZOOM_OUT);
  // Focus lines at the screen's edge for as long as the beat lasts (hud: one
  // small canvas, written only when the value changes).
  // Reduced motion (accessibility.js): no focus lines and no push-in; the slow beat itself stays.
  const calm=reducedMotion();
  hud.setFocus(legacyTarget===1&&!calm&&slowSetting().on&&slowSetting().lines);
  if(zoom.weight===0&&zoom.skillWeight===0&&target===0){if(zoom.base!==null)restoreSlowZoom();return;}
  // Scenery detail keeps the un-zoomed view for the length of the push-in (zoom-lod-pin.js).
  if(zoom.base===null){zoom.base=camera.fov;pinScreenArea(camera);}
  zoom.weight=legacyTarget?Math.min(1,zoom.weight+dt/SLOW_ZOOM_IN):Math.max(0,zoom.weight-dt/SLOW_ZOOM_OUT);
  const eased=zoom.weight*zoom.weight*(3-2*zoom.weight);
  const skillEase=zoom.skillWeight*zoom.skillWeight*(3-2*zoom.skillWeight);
  camera.fov=calm?zoom.base:zoom.base*(1-slowSetting().zoom*eased)*(1-.10*skillEase)*feelFov;
  if(zoom.weight===0&&zoom.skillWeight===0&&!target)restoreSlowZoom();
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
  hud.flash(t('combat.justGuard'),{now:true,seconds:1.3});api.playSound?.(SIGNATURE_SFX.emberParry,{volume:.75});if(SIGNATURE_SFX.emberParryAccent)api.playSound?.(SIGNATURE_SFX.emberParryAccent,{volume:.45,rate:1.25});
  try{onJustGuard?.(foe);}catch(error){console.warn('[MoonForest 0.4] just guard reward',error);}
 }
 // ----- first-fight tutorial (story-coach-drill.js, R5) -----
 const coachDrill=createCoachDrillController({
  api,doc,hud,getLog:()=>log,scene,tips,coachState,hintSeconds:HINT_SECONDS,touch,
  getStarted:()=>started,getContent:()=>content,heightAt,wolfRunSpeed,wolfGait,holdWolf,releaseWolf,feedWolf,t,
  lessonUp:()=>lessons.up,flashPoint,onEncounterBeat:spec=>combatFeel?.encounterBeat?.(spec),
  isCameraControlled:()=>!!(api.input?.cameraPointers?.size>0||api.input?.mousePointer!=null),
 });
 const {strike,lessonWolf,allows,showLocks,directWolf,coach}=coachDrill;
 // The lessons learnt by doing them (content.LESSONS, party/party-lessons.js). Chapter 1 has them after its first fight's own.
 // deeds: what the hero of chapter 1 has done himself on this page.
 const deeds={talk:0,inspect:0,potion:0},rideButton={node:null};
 const lessonMoments={
  deeds:name=>name==='counter'?combatFeel?.tally?.counterHits??0:name==='heavy'?combatFeel?.tally?.heavy??0:name==='parry'?combatFeel?.tally?.parries??0:deeds[name]??0,
  here(name){
   if(name==='npc')return near!==null&&near.npc.clue!==true;
   if(name==='clue')return near!==null&&near.npc.clue===true;
   if(name==='potion'){const c=api.battle?.combat;return !!c&&c.hp>0&&c.hp<c.maxHp*.75&&api.canDrink?.()!==false;}
   if(name==='horse'){if(!rideButton.node?.isConnected)rideButton.node=doc.querySelector('.v03-ride-toggle');return !!rideButton.node&&!rideButton.node.hidden&&!rideButton.node.disabled;}
   return false;
  },
  style:()=>api.combatStyle?.()??'longsword',
  // The first night at the palisade in summer: his sword is shown there.
  schooling:()=>told?.summer?.schooling===true,
  // Kept with the cards as well: chapter 2 has a card for some of it.
  learnt(id){if(!tips.seen.has(id)){tips.seen.add(id);saveTips();}},
 };
 const lessons=createPartyLessons({api,hud,touch,html:doc.documentElement,rows:()=>content.LESSONS??null,party:()=>told?.party??null,alone:()=>!content.PARTY,own:lessonMoments,talks:()=>told?.speaking===true}),lessonState={ready:false,engaged:false};
 function teach(dt){
  if(!content.LESSONS){coach(dt);return;}
  if(!content.PARTY){
   coach(dt);
   // The first fight has its own, in its own order, until they are through.
   const quest=log.quest();if(quest?.id==='M00'&&log.step()?.id==='fight'&&coachState.index<(content.COMBAT_HINTS?.length??0))return;
  }
  lessonState.ready=!talking&&!dialogue.open&&!scene.active&&told?.stage?.active!==true&&(!!content.PARTY||!tips.showing&&!lift.active&&!api.world?.villageDoppelganger?.active);lessonState.engaged=tips.engaged===true;
  lessons.update(dt,log.quest(),log.step(),lessonState);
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
  lookNow(event);
  // F is the guard: it is a word to her only while the button for it is up. E stays the potion.
  if(event.code==='KeyF'&&!event.repeat&&!event.defaultPrevented&&started&&!talking&&!dialogue.open&&elenaFight.pleaPrompt&&!doc.querySelector('dialog[open]')){event.preventDefault();event.stopPropagation();void interact();return;}
  if(event.code!=='KeyE'||event.repeat||event.defaultPrevented||!started||dialogue.open)return;
  if(doc.querySelector('dialog[open]'))return;
  if(near||horseNear()||lift.active||caveGate.near||caveDungeon.near||depths.near||told?.summer?.near||api.world?.chapterResidents?.pets?.near){event.preventDefault();event.stopPropagation();void interact();}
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
 // After the last foe has fallen no road is open for a moment, nor while a told scene is about to begin on this map (user
 // 2026-12-23: with the last blow she stepped into the road and the scene that follows the fight was left behind).
 function travelBlocked(destination){const step=log.step();return !!roadGate(destination)||afterFight.left>0||step?.type==='scene'&&step.map===mapId&&!step.at;}
 return {
  travelBlocked,
  // The hero's own line in the dialogue window (not a toast); the road is disarmed by map-travel.
  leaveFor,
  // main.js: she comes to the village for the first time (first-sight.js).
  firstSight(map){return started&&!disposed&&!content.PARTY&&seesFirst(log,map);},
  refuseTravel(destination){const gate=roadGate(destination);if(gate&&!talking&&!dialogue.open)void sceneTalk(gate.line);},
  // combat-feel.js: a one-time tip by its when (TIPS), and the short banner line.
  tip(when){if(started)trigger(when);},
  flash(text,options){if(started&&!disposed)hud.flash(text,options);},
  // What the player must do or why an action failed: the centre guide line (play-hud.js guide()).
  guide(text,options){if(started&&!disposed&&!still)hud.guide(text,options);},
  // What the loading picture may say now (content.LORE): null: whatever it has.
  get lore(){return started&&content.LORE?content.LORE(log):null;},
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
  // Two talk in the world (a shop or a bench they went to from there counts too), and no told picture is up: everybody else goes on (main.js, village-trainees.js).
  // talksWith: this one is spoken to now. keepsOut: a place an animal is not to walk into meanwhile.
  get chatting(){return started&&!disposed&&chatting();},talksWith:member=>(talking||dialogue.open)&&near===member,keepsOut:(x,z,room)=>talkRoom.on&&talkRoom.crosses(x,z,room),
  // main.js: something the hero has done himself, counted for the lessons.
  deed(name){if(started&&typeof deeds[name]==='number')deeds[name]++;},
  get teaching(){return content.LESSONS?lessons.holds:false;},/** The words of a lesson stand on the screen. */get lessonUp(){return lessons.up;},get lessons(){return lessons;},get shots(){return shots;},
  get near(){return near!==null||lift.active||caveGate.near||caveDungeon.near||depths.near||told?.summer?.near===true;},
  get suppressor(){return suppressor;},get depths(){return depths;},
  get caveDungeon(){return caveDungeon;},
  configureCombat,
  tickSlow(dt){slow.left=Math.max(0,slow.left-dt);updateSlowZoom();},
  syncFov(){updateSlowZoom();},
  // Signature kill beats: tutorial first wolf (M00/fight) & Mourning Elena Phase 2 climax.
  isSignatureFoe(foe){
   if(!started||disposed||scene.active||!foe)return false;
   if(foe.kind==='elena')return foe.phase===2;
   const quest=log.quest(),step=log.step();
   return quest?.id==='M00'&&step?.id==='fight';
  },
  get elenaLimbs(){return elenaFight.limbs;},
  triggerElenaDomainShockwave(pos=null,options=undefined){elenaFight.triggerDomainShockwave?.(pos,options);},
  resetSlow(){slow.left=0;},
  canVisitSanctuary(){if(content.PARTY)return false; /* half a year before there is none (chapter 2) */ return !content.QUESTS.some(quest=>quest.id===ELENA_FIGHT.quest)||log.isDone(ELENA_FIGHT.quest);},
  allows,
  ambushGuardPose,
  beginAmbushScene,
  get sceneActive(){return scene.active;},speaks,
  // The season the land wears now (v03/look): spring blossom, the green of summer, autumn. A told picture may have one of its own, winter too (party/stage-director.js cue `season`).
  landSeason(){const own=told?.stage?.season;if(own)return own==='bloom'?'spring':own==='green'?'summer':own;return content.leaves?.(log)==='autumn'?'autumn':content.season?.(log)==='green'?'summer':'spring';},
  // Season explicitly dictated by the running story/scene (overrides player season preference without mutating saved settings).
  // Returns null on the title screen, after chapter completion (#end free roam), or in chapters without prescribed seasonal progression.
  scenarioSeason(){
   const own=told?.stage?.season;
   if(own)return own==='bloom'?'spring':own==='green'?'summer':own;
   if(!started||disposed||log.finished)return null;
   if(typeof content.leaves==='function'||typeof content.season==='function'){
    return content.leaves?.(log)==='autumn'?'autumn':content.season?.(log)==='green'?'summer':'spring';
   }
   return null;
  },
  // Lock/unlock story-prescribed hour for staged Chapter 1 scenes (e.g. M13/letter night scene when user fixed time='morning').
  holdSceneHour(on){if(on){hourStep=log.step();holdHour(true);}else{hourStep=null;holdHour(false);}},
  // The camera stands before somebody: a talk's shot, people gathered for one, a told picture.
  get nearPicture(){return gather.shotUp||shots.active||told?.stage?.active===true;},
  // True while a new game's opening scene has not been able to start yet.
  get scenePending(){return scene.pending;},
  get cameraFocus(){return scene.active?scene.cameraFocus:gather.cameraFocus??shots.cameraFocus??told?.stage?.cameraFocus??told?.turn?.cameraFocus??elenaFight.cameraFocus;},
  // boot.js: {stage, party, use(npc), busy} of a chapter played by two (party/chapter-stage.js); its steps' own events.
  attach(hands){told=hands;},
  // Off the horse first, then `again` (a chest: town-treasure.js). at: {x, z}.
  afoot(at,again){if(gettingDown)return false;void onFoot(at,again);return true;},
  tell,
  refresh(){if(started&&!disposed)refresh();},get touch(){return touch;},
  chapterEvent(event){return started&&!disposed?emit(event):null;},
  member:id=>castMember(id)??null,
  // A word over somebody's head in play, and one of the cast who goes for good.
  say(member,text,seconds){if(cast.includes(member))sayOver(member,text,seconds);},dismiss:member=>dropMember(member),
  homeOf:id=>npcHome(id)??null,get people(){return cast;},rehome,carriage,
  // main.js death restart: Elena's phase to bring back (2 once she has turned in M08).
  elenaRetryPhase:()=>elenaFight.retryPhase(),
  // main.js cave arrival: Vivian took her at the end of M08; the saint no longer waits at the altar.
  // Not in chapter two either (no M08 there): its replayed fight summons her itself (stageFight).
  elenaResidentWanted:()=>elenaFight.residentWanted(!content.QUESTS.some(quest=>quest.id===ELENA_FIGHT.quest)||log.isDone(ELENA_FIGHT.quest)),
  resetCombatTransient(){told?.party?.revive?.();slow.left=0;restoreSlowZoom();elenaFight.resetCombat?.();},
  tellCut,
  // A picture is told: no animal that goes along with her stands in it (village-pets.js). A talk's own camera is not one.
  get pictured(){return scene.active||turning()||gather.shotUp||told?.stage?.active===true||told?.leaving===true;},
  // A word or a heart that drifts up from a point of the world.
  puff(text,point,options){
   const world=api.world,camera=world?.camera,engine=world?.scene?.getEngine?.();if(!started||disposed||!camera||!engine)return;const scale=engine.getHardwareScalingLevel(),width=engine.getRenderWidth()*scale,height=engine.getRenderHeight()*scale;
   Vector3.TransformCoordinatesToRef(point,world.scene.getTransformMatrix(),bubble.screen);if(bubble.screen.z<0||bubble.screen.z>1)return;hud.puff?.(text,(bubble.screen.x*.5+.5)*width,(1-(bubble.screen.y*.5+.5))*height,options);
  },
  get cutActive(){return turning()||gather.shotUp||shots.active||told?.stage?.active===true;},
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
  // The chapter is told to its end: a button in the quest panel that leads on (boot.js).
  setOnward(label,act){hud.setOnward?.(label,act);},
  get log(){return log;},/** The key this record of the chapter is kept under, or null for the first one. */get storeKey(){return recordKey;},
  start({fresh=false,key,replay=false,onComplete=null}={}){
   if(api.world)api.world.ridingBlockers=castBlocks;
   if(openingCast){
    if(fresh){unbindOpening(openingCast);openingCast=null;}else cancelOpeningCast();
   }
   stirred();replaying=replay;onChapterEnd=onComplete;recordKey=key??null;if(fresh)told?.fresh?.(recordKey);const settle=!replay&&api.settleQuest?settleQuest:null;
   log=createQuestLog({quests:content.QUESTS,storage:save.journey,key,settle});
   if(fresh||!log.load())log.reset();
   // A step may have got a picture it begins with after this record was written (QUESTS opens: that scene's step): nothing of the step is done yet, and it has never been seen here, so it begins with it.
   else{const now=log.step(),first=now?.opens?log.quest().steps.find(row=>row.id===now.opens):null;if(first&&sceneSkip.knows&&!sceneSkip.seen(first.scene)&&!log.snapshot().done.length)log.back(first.id);}
   // Errands and greetings follow the same record (a replay keeps its own under its key).
   errands=createErrandLog({errands:content.ERRANDS??[],storage:save.journey,key:key?key+':errands':undefined,settle});
   if(fresh||!errands.load())errands.reset();
   // An old save read in the 11/27 order (quest-migration.js): settle the errand that took
   // over a main quest, then write the cursor in the new format.
   if(!fresh&&log.migration){const moved=log.migration.errand;if(moved)errands.adopt(moved.id,moved.state);log.save();}
   waves.bind(errands,key,replay,fresh);depths.bind(errands,key,replay,fresh);lessons.bind(save.journey,key??'v03-story-v1',fresh);
   if(!fresh&&!replay&&api.hasSettledQuest){
    if(log.recoverSettled(api.hasSettledQuest)&&log.finished)onChapterEnd?.();
    errands.recoverSettled(api.hasSettledQuest);
   }
   if(errands.step('S08')?.id==='blade'&&(api.itemCount?.('alpha-fang-blade')??0)>0){
    errands.notify({type:'town',action:'craft',item:'alpha-fang-blade'});
   }
   caveGate.bind(key,fresh);caveDoors.bind(key,fresh);
   caveDungeon.bind(key,fresh);
   errandPoll=0;greetKey=key?key+':greeted':GREET_KEY;loadGreeted();
   if(fresh){greeted.clear();try{save.journey.removeItem(greetKey);}catch{/* optional */}}
   pageKey=key?key+':page':PAGE_KEY;loadPage();if(fresh){questPage=null;storePage();}
   pickKey=key?key+':picks':PICK_KEY;if(fresh){try{save.journey.removeItem(pickKey);}catch{/* optional */}}
   elenaPhaseKey=key?key+':elena-phase':ELENA_PHASE_KEY;if(fresh){savedElenaPhase=1;elenaTurnOwed=false;try{save.journey.removeItem(elenaPhaseKey);save.journey.removeItem(elenaPhaseKey+':turn');}catch{/* optional */}}else loadElenaPhase();
   api.onTownEvent?.(event=>errandEvent(event));
   // A new game opens on the wolf at the wagon (once the cast is placed).
   // A record continued during M00/fight restarts from the post-ambush tutorial fight
   // (move step, wolf tearing at the fallen horse) without replaying the wagon ride.
   const resumingTutorial=!fresh&&log.quest()?.id==='M00'&&log.step()?.id==='fight';
   scene.pending=fresh===true&&log.quest()?.id==='M00';scene.pendingFor=0;
   endLift();resetDriver();stopRoute();thanks.done=false;gateGreeted=false;coachDrill.resetStrike();
   started=true;mapId=null;void heroLids();warmStoryVisuals();warmLoot();Object.assign(coachState,{index:0,moved:0,lastX:null,lastZ:null,alpha:null,shown:0,held:0,nudge:0,nudgeFrom:null,evaded:false,blocked:false});
   cueCombat(resumingTutorial);
   rewardNotices.length=0;tips.queue.length=0;tips.showing=null;tips.step=null;hud.setTip(null);hud.setHint(null);hud.setRing(null);loadTips();if(fresh&&!replay)forgetTips();else if(!fresh)lessons.adopt(tips.seen);
   refresh();showLocks();hourStep=null;hourOn(api.world?.mapId,true);
   const quest=log.quest();if(quest)save.touch({title:quest.title,titleKey:quest.id});
  },
  // The reverse of start() (user, 2026-11-21: going back to the title reloaded the page and
  // ran the whole loading again). The play is put away, cast, wagon, markers, guide light,
  // tips, a scene or a talk in hand, so the title can stand on the same loaded world. The
  // record is not touched: start({fresh:false}) picks it up again.
  cancelRaidWarning,
  stop(){
   cancelOpeningCast();
   if(!started)return false;dropLids();heldPlace=null;hud.leavePlace?.();
   cancelRaidWarning();lessons.leave();
   if(scene.active){try{endScene();}catch(error){console.warn('[MoonForest 0.4] scene left open',error);scene.active=false;showPlayer(true);api.input.setSuspended(false);}}
   scene.pending=false;scene.pendingFor=0;giveBack(true);holdHour(false);hourStep=null;
   try{dialogue.cancel();}catch{/* nothing open */}sceneSkip.close();talking=false;life++;comer=null;gather.end();shots.end();talkRoom.clear();
   elenaFight.reset();heldDefeat=null;
   clearCast();caveGate.release();caveDoors.release();caveDungeon.release();suppressor.release();depths.stop();mapId=null;started=false;gateGreeted=false;
   api.onTownEvent?.(null);hud.setQuestPages(null);errandMarks.clear();waves.stop();
   guide.visual?.hide();guide.key=null;guide.shown=false;guide.ox=0;guide.oy=0;guide.oz=0;guide.waitSpin=0;
   try{api.setMapMarkers?.([]);}catch{/* optional */}
   rewardNotices.length=0;tips.queue.length=0;tips.showing=null;tips.step=null;
   hud.setTip(null);hud.setCaption(null);setPrompt(null);hud.setHint(null);hud.setRing(null);hud.setFocus(false);
   slow.left=0;slow.calm=0;
   combatFeel?.cancelFocus?.();
   restoreSlowZoom();
   staged.key=null;staged.busy=false;staged.next=0;
   return true;
  },
  // Jeffrey's defense errand: marks wave down while letting YOU DIED show, then restores on Restart (2026-12-04).
  // told: the fight he is meant to lose ends in the story's own way (chapter 2, E30), not on the death screen.
  interceptDeath:()=>started&&(told?.catchDeath?.()===true||depths.playerDown()||waves.playerDown()),
  restartAfterDeath:()=>{lookOn.key=null; /* and sees again where they come from */return started&&(depths.onDeathRestart()||waves.onDeathRestart());},
  get waves(){return waves;},
  questDrops,
  defeat(event){
   if(!started||!event)return;
   caveDungeon.noteDefeat({...event,map:mapId});
   const step=log.step(),row={type:'defeat',kind:event.family&&step?.kind===event.family?event.family:event.kind,family:event.family??null,source:event.kind,actor:event.actorDefinitionId??null,map:mapId};
   if(event.kind&&!event.wave)visitKills.add(event.kind);
   if(event.kind==='elena'&&event.phase===2&&elenaFight.holdsDefeat(step)){heldDefeat=row;return;}
   // A step that sends its own foes counts those (user 2026-12-26: the two scouts on the way to the camp of E28 were counted for its shaman, who
   // stands first in the row and then never came).
   if((!step?.phase||event.phase===step.phase)&&!(step?.raid&&event.wave==null))emit(row);else errandEvent(row);
  },
  // Called behind the prologue: scenery and the path grid are ready before
  // the player sees the stage.
  prepare(id){
   placeProps(id);warmOpening(id);
  },
  prepareOpeningCast,cancelOpeningCast,
  update(dt,s){
   if(!started||disposed||!s.ready)return;
   if(rests(dt,s)){between(dt);return;}
   askings.every++;const all=dt+owed;owed=0;stir=false;self=this;lastState=s;askedAt();
   if(lent)giveBack();
   hud.watchCover?.();flushRewardNotices(dt);
   let pendingPlaceName=null;
   if(s.mapId!==mapId){
    // arrive() may have built this place's cast behind the loading picture already.
    mapId=s.mapId;gateGreeted=false;hudSpace?.rescan();visitKills.clear();if(castMap!==mapId)buildCast(mapId);shelter.arrive();if(!log.step()?.reading)emit({type:'reach',map:mapId});if(hourStep?.map!==mapId)hourStep=null;hourOn(mapId,false);
    // The place's name in the middle of the screen on arrival (2026-11-20,
    // user). Not over the opening scene; if an arrival monologue plays immediately, wait until it closes.
    if(!scene.pending&&!scene.active){
     const key='place.'+s.character,name=t(key);
     if(name!==key){
      const nextStep=log.step();
      if(nextStep?.reading&&nextStep.type==='reach'&&nextStep.map===mapId)pendingPlaceName=name;
      // Carried here by the story: its name comes with the light.
      else if(told?.leaving)heldPlace=name;
      else hud.showPlace(name);
     }
    }
   }
   // It waits for the wolf and the driver to be there (a few seconds at most): the stage stays covered meanwhile (boot.js).
   if(scene.pending){scene.pendingFor=(scene.pendingFor??0)+dt;try{if(beginAmbushScene()||scene.pendingFor>4){scene.pending=false;scene.pendingFor=0;}}catch(error){scene.pending=false;scene.pendingFor=0;console.warn('[MoonForest 0.4] ambush scene skipped',error);scene.active=false;releaseWolf(scene.wolf);api.input.setSuspended(false);}}
   const reading=log.step();holdHour(hourStep!==null&&hourStep===reading&&reading.map===mapId);
   // early (QUESTS): the camp's resident of this kind already fell on this visit (it does not come back until the next one).
   if(reading?.early&&reading.type==='defeat'&&reading.map===mapId&&visitKills.has(reading.kind)&&!livingFoe(reading.kind)){visitKills.delete(reading.kind);emit({type:'defeat',kind:reading.kind,map:mapId});}
   // A place to walk to on this map, and a told scene (0.4, chapter 2): at its spot when it has one, after a breath.
   const here=api.getPlayer?.()?.position??null,onSpot=!reading?.at||!!here&&(reading.at.x-here.x)**2+(reading.at.z-here.z)**2<=(reading.at.radius??3)**2;
   // told.behind: whoever this step begins with has not been put in their place yet. Joachim falls where Elena is to run to, and she had
   // arrived before she set out: the run through the village was skipped (E30, seen 2026-12-24).
   if(reading?.type==='reach'&&reading.at&&!reading.reading&&reading.map===mapId&&onSpot&&told?.behind!==true&&!talking&&!dialogue.open)emit({type:'reach',map:mapId,at:reading.id});
   if(tips.engaged){afterFight.left=AFTER_FIGHT;afterFight.map=mapId;}else if(afterFight.left>0)afterFight.left=afterFight.map===mapId?afterFight.left-all:0;
   if(reading?.type!=='scene'||reading!==sceneWait.step){sceneWait.step=reading?.type==='scene'?reading:null;sceneWait.left=reading?.wait??.6;sceneWait.there=reading?.type==='scene'&&reading.linger>0&&onSpot;if(sceneWait.there)sceneWait.left=reading.linger;warmFor(sceneWait.step);}
   // linger (QUESTS): she stood there as the step began, and has gone now: from here on it begins as she comes.
   else if(sceneWait.there&&!onSpot){sceneWait.there=false;sceneWait.left=reading.wait??.6;}
   const isTold=reading?.type==='scene'&&!told?.busy&&(!reading.map||reading.map===mapId)&&onSpot&&s.ready&&(sceneWait.left-=dt)<=0;
   if((isTold||reading?.reading&&reading.type==='reach'&&reading.map===mapId&&onSpot)&&!talking&&!dialogue.open&&api.battle.combatCount===0){
    talking=true;api.input.setSuspended(true);const mine=life;
    const placeAfter=pendingPlaceName;pendingPlaceName=null;
    const line=isTold?reading.scene:reading.reading,/* again (QUESTS): told shorter once it was seen */lines=(isTold&&reading.again&&sceneSkip.seen(line)?content.DIALOGUES[reading.again]:null)??told?.lines?.(line)??content.DIALOGUES[line],lead=isTold?lines?.[0]?.cue:null,stage=told?.stage??null;
    // A scene with a set of its own is played on the stage (its people are put there); else the villagers come up.
    const staged=!!stage&&(!!lead?.set||!!lead?.black||stage.active);if(isTold&&!lead?.set){
     if(reading.talkWith){comer={id:reading.talkWith,lines};if(told?.party?.on&&api.world?.riding?.active)api.world.riding.leave?.();}
     gather.begin(reading,lines?.[0]?.who??null);
    }if(told)told.opened=!!lead?.set;
    // skip: seen before, the rest is passed over (scene-skip.js) as if its last line had been read, also while the picture is still coming.
    if(isTold)lend(reading.music);
    let passed=false,leave=null;const say=()=>{if(!staged&&!isTold)musing(lines);const run=dialogue.play(lines);if(dialogue.open)onScene?.(line);return run;};
    const watched=staged?stage.open(lead).then(up=>{if(passed)return null;if(told)told.opened=up;return disposed||!started||mine!==life?null:say();}):isTold&&reading.dark&&!content.PARTY?inDark(reading,()=>disposed||!started||mine!==life?null:say()):say();
    const playing=reading.skip&&isTold?Promise.race([watched,new Promise(resolve=>{leave=resolve;})]):watched;
    if(leave)sceneSkip.open(line,()=>{if(passed||mine!==life)return;passed=true;stage?.pass?.(lines);if(!dialogue.pass())onScene?.(line);leave(lines);},reading.first===true);
    // The picture may have to go dark before the story steps on (party/chapter-stage.js part).
    const event=isTold?{type:'scene',id:reading.id}:{type:'reach',map:mapId,at:reading.at?reading.id:undefined},over=()=>{if(started&&!disposed&&mine===life&&log.step()===reading)emit(event);};
    void playing.then(async played=>{if(!played||!started||mine!==life||log.step()!==reading)return;if(leave)sceneSkip.close(!passed);const light=await (told?.part?.(event,{passed})??null);over();light?.();}).finally(()=>{if(mine!==life)return;if(leave)sceneSkip.close();endSceneTalk();gather.end();stage?.close(passed?0:undefined);talking=false;giveBack();if(started&&!disposed){api.input.setSuspended(told?.leaving===true);if(placeAfter&&mapId===s.mapId)hud.showPlace(placeAfter);}});
   }else if(pendingPlaceName){hud.showPlace(pendingPlaceName);}
   blinkHero(dt);leaves.update(dt,api.world?.scene,leafSeason=content.leaves?.(log)??null);clueItems(all);gather.update(dt);if(!talking)told?.party?.mood?.(null);if(shots.active){if(talking)shots.update(dt);else shots.end();}
   keepRoom();waves.update(all,mapId,talking||dialogue.open);
   // Before anything that ends this frame early: it breaks in the middle of a cut.
   stoneInput.mapId=mapId;stoneInput.soon=mapId===ELENA_FIGHT.map&&breaksSoon();stoneInput.broken=content.SUPPRESSOR?.broken?.(log)??log.isDone(ELENA_FIGHT.quest);stoneInput.hidden=content.SUPPRESSOR?.hidden?.(log)===true;suppressor.update(dt,stoneInput);
   doorInput.mapId=mapId;doorInput.player=api.getPlayer?.()?.position??null;doorInput.cleared=!content.QUESTS.some(quest=>quest.id===ELENA_FIGHT.quest)||log.isDone(ELENA_FIGHT.quest);doorInput.broken=stoneInput.broken||suppressor.state==='broken';doorInput.free=!talking&&!dialogue.open;caveDoors.update(dt,doorInput);doorInput.player=null;
   // Nothing of the game is written over these steps (content.STILL; v03.css [data-v04-still]).
   {const on=!!content.STILL&&!log.finished&&content.STILL.includes(log.quest()?.id+'/'+log.step()?.id);if(on!==still){still=on;doc.documentElement.toggleAttribute?.('data-v04-still',on);if(on)hud.guide?.(null);}}
   hidePlacedWagon();updateCover(dt);
   if(scene.active){try{updateScene(dt);}catch(error){console.warn('[MoonForest 0.4] ambush scene stopped',error);try{endScene();}catch{scene.active=false;showPlayer(true);api.input.setSuspended(false);}}cinema(scene.active);coach(0);updateGuide(dt,null);updateBubble(dt);return;}
   // Elena's turn plays as a short cut: captions and lines only, nothing else moves on.
   elenaInput.mapId=mapId;elenaInput.step=log.step();elenaInput.player=api.getPlayer?.()??null;
   elenaFight.update(dt,elenaInput);elenaInput.step=null;elenaInput.player=null;
   cinema(turning()||gather.shotUp||told?.stage?.active===true||told?.leaving===true);
   if(heldPlace&&!told?.leaving){if(!talking&&!dialogue.open)hud.showPlace(heldPlace);heldPlace=null;}
   if(turning()){if(zoom.base!==null)restoreSlowZoom();updateBubble(dt);updateGuide(dt,null);return;}
   // Strolling actors: talk range and markers follow where they stand now.
   for(const member of cast){const at=member.visual.position;if(at){member.x=at.x;member.z=at.z;}if(member.walkingIn)walkingIn(member,all);/* The meadow bends down round a plant they are to find. */if(plucked(member.npc))api.world?.lookClear?.(member.x,member.z,.5,.6);}
   shelter.update(all);syncNear(all);blossoms?.update(dt,api.getPlayer?.()?.position?.z??0);
   const playerActor=api.getPlayer?.()??null,player=playerActor?.position;
   if(wagonDown())poseWagonForStory();horseMotion(dt);wagonCollision(scene.active||carriage.on?null:wagonDown()||lift.active?'down':'up');
   driverMotion();
   // The relics of the lost saint belong to the search for her: in chapter two she stands there herself.
   const search=content.QUESTS.some(quest=>quest.id===ELENA_FIGHT.quest),caveCleared=!search||log.isDone(ELENA_FIGHT.quest);
   caveGate.update(dt,{mapId,player:player??null,cleared:caveCleared,free:!talking&&!dialogue.open&&!lift.active&&!caveDungeon.modalOpen});
   depthInput.mapId=mapId;depthInput.player=player??null;depthInput.free=!talking&&!dialogue.open&&!lift.active&&!caveDungeon.near&&!caveDungeon.modalOpen;depths.update(dt,depthInput);depthInput.player=null;
   caveDungeon.update(dt,{mapId,player:player??null,cleared:caveCleared,relics:search,free:!talking&&!dialogue.open&&!lift.active});
   const lifted=updateLift(dt,player);shaftMotion();if(lifted)return;
   if((told?.stage?.active||told?.leaving)&&near){near=null;setPrompt(null);}
   if(player&&!talking&&!dialogue.open&&!lift.active&&told?.stage?.active!==true&&told?.leaving!==true){
    let best=null,bestSq=TALK_RANGE_SQ,inRange=0;
    for(const member of cast){if(member===fallen.member||told?.fighting?.(member)||member.npc.seen&&!log.isTarget(member.npc.id))continue;const dx=member.x-player.x,dz=member.z-player.z,sq=dx*dx+dz*dz;if(sq<TALK_RANGE_SQ){inRange++;if(sq<bestSq){best=member;bestSq=sq;}}}
    // When two NPCs stand inside TALK_RANGE (e.g. Halifa and Valtan, 2.5 m apart), prefer the one
    // the player/camera is actually facing so standing in front of one never talks to the one behind.
    if(inRange>1){
     let fx=0,fz=0,hasFacing=false;
     const fp=api.world?.firstPerson;
     if(fp?.active&&typeof fp.heading==='function'){const h=fp.heading();if(Number.isFinite(h)){fx=Math.sin(h);fz=Math.cos(h);hasFacing=true;}}
     else if(Number.isFinite(playerActor?.rotation?.y)){const h=playerActor.rotation.y-(api.forwardYaw?.()??0);fx=Math.sin(h);fz=Math.cos(h);hasFacing=true;}
     if(hasFacing){
      // Whom the story asks for comes before a bystander who is a little nearer (2026-12-24: beside Baltan the prompt was the pupil's).
      const asked=log.step()?.type==='talk'?log.step().targets:null,spoken=asked?log.snapshot().done:null;
      let bestScore=Infinity;
      for(const member of cast){
       if(member===fallen.member||told?.fighting?.(member)||member.npc.seen&&!log.isTarget(member.npc.id))continue;
       const dx=member.x-player.x,dz=member.z-player.z,sq=dx*dx+dz*dz;
       if(sq>=TALK_RANGE_SQ)continue;
       const dist=Math.sqrt(sq),dot=dist>1e-4?(dx*fx+dz*fz)/dist:1;
       // So does whoever an errand waits on (his mark): after a stage at the palisade six stand together, and it is Jeffrey she has to tell.
       const score=dist-dot*.85-(asked?.includes(member.npc.id)&&!spoken.includes(member.npc.id)?1:errandMarks.has(member.npc.id)&&member.npc.waves!==false?.6:0);
       if(score<bestScore){bestScore=score;best=member;}
      }
     }
    }
    near=best;
    // A quest target or clue in reach while foes are still fighting: say why nothing opens (2026-11-27
    // browser playtest: the cave trace looked dead while a shaman behind the hobgoblin was alive).
    const blocked=near&&api.battle.combatCount>0?near:null;
    if(blocked)near=null;
    if(!gateGreeted&&mapId==='village'&&log.quest()?.id==='M01'&&log.step()?.id==='jeffrey'&&
      Math.abs(player.x)<=JEFFREY_GATE.halfX&&player.z>=JEFFREY_GATE.minZ&&player.z<=JEFFREY_GATE.hailZ&&api.battle.combatCount===0){
     const jeffrey=cast.find(member=>member.npc.id==='youth');
     if(jeffrey&&(player.z<=JEFFREY_GATE.passZ||api.world.navigation?.segmentClear?.({x:player.x,y:0,z:player.z},{x:jeffrey.x,y:0,z:jeffrey.z},.40,true)!==false)){gateGreeted=true;near=jeffrey;void interact();}
    }
    if(talking||dialogue.open||gettingDown&&near){}
    else if(api.world?.villageDoppelganger?.active)setPrompt(null);
    else if(elenaFight.pleaPrompt)setPrompt(elenaFight.pleaPrompt);
    else if(blocked&&(blocked.npc.clue===true||log.isTarget(blocked.npc.id)||errandMarks.has(blocked.npc.id)))showTalkPrompt(blocked,'blocked');
    else if(near){
     const quest=log.isTarget(near.npc.id)||(near.npc.waves===false?quietMarks:errandMarks).has(near.npc.id),clue=near.npc.clue===true;
     showTalkPrompt(near,clue?'inspect':quest?'quest':'idle');
    }else if(gettingDown)setPrompt(null);
    else{const alt=caveDungeon.near?caveDungeon.prompt:caveGate.near?afoot(caveGate.prompt):depths.near?depths.prompt:told?.summer?.prompt??api.world?.treasureInteract?.prompt??mountPrompt()??api.world?.chapterResidents?.pets?.prompt??null;setPrompt(alt&&api.battle.combatCount===0?alt:null);}
   }
   if((errandPoll-=all)<=0){errandPoll=1;if(deliveryOpen())refreshErrands();}
   updateBubble(dt);shieldTalk();teach(all);updateSlow(all);configureCombat();contextTips();runTips(all);stageFight(player);updateGuide(dt,told?.stage?.active===true?null:player);updateMarkers(player);
  },
  // main.js, after the warrior's own step and before the map's solids: people and living monsters are
  // bodies (body-block.js). Not in a scene that places him itself, at the wagon lift, or under a gallop
  // charge's monsters (the charge rams them). bodyList is reused; nothing here is kept between calls.
  blockBodies(position,previous,radius,monsters=true){
   if(!started||disposed||scene.active||lift.holding||turning())return 0;
   let count=0;
   for(const member of cast){
    if(member.npc.clue===true||member===fallen.member)continue;
    const at=member.visual.position;if(!at)continue;
    bodyList[count*3]=at.x;bodyList[count*3+1]=at.z;bodyList[count*3+2]=radius+NPC_BODY_RADIUS;count++;
   }
   // The companion steps out of the way by himself (party.js); one who cannot, between two walls, is not walked through.
   const by=position===told?.party?.besideAt?null:told?.party?.besideAt;if(by&&monsters){bodyList[count*3]=by.x;bodyList[count*3+1]=by.z;bodyList[count*3+2]=.42;count++;}
   // Their horse, while it waits: two rounds along its back.
   const horse=api.world.riding?.waitingAt;if(horse)for(const along of HORSE_BODY){bodyList[count*3]=horse.x+Math.sin(horse.yaw)*along;bodyList[count*3+1]=horse.z+Math.cos(horse.yaw)*along;bodyList[count*3+2]=radius+.42;count++;}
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
  rainShelter:()=>shelter.inspect(),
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
   if(!started||disposed||!id)return null;giveBack(true);hourOn(id,true);if(castMap!==id)buildCast(id);
   // The cut pieces of Elena's fight (arms, rift, domain, Vivian, shroud) compile behind the loading
   // picture on every cave arrival before M08 is done — including first entry while M12 ("reach witch-cave")
   // is still active before the first play frame advances it to M08 (2026-12-16 iPhone 227 ms P2 stall fix).
   const cut=id===ELENA_FIGHT.map&&!log.isDone(ELENA_FIGHT.quest)?elenaFight.prepare(id):null,castReady=castMap===id?castSettled:null;
   // The quest marks read this map's variant behind the same cover (2026-12-01: built in play, 48 ms).
   let marks=null;try{if(createMarkers&&api.world?.scene){markers??=createMarkers(api.world.scene);marks=markers.warm?.()??null;}}catch{/* built on first use instead */}
   // A step told on a wagon: the wagon, its horse and its driver come behind the same cover (the first line waited for them in the dark).
   const prop=openingWagon(),wagon=prop?.quests?.includes(log.quest()?.id)&&prop.map===id&&(wagonModel||wagonHorse)?carriage.settled():null;
   // Vivian's suppressor, and what it turns into if this is the visit in which she breaks it.
   const told2=content.SUPPRESSOR,over=told2?told2.broken(log):log.isDone(ELENA_FIGHT.quest),device=id===ELENA_FIGHT.map?suppressor.prepare({broken:over,hidden:told2?.hidden(log)===true,soon:breaksSoon()}):null;
   const parts=[castReady,cut,marks,wagon,device,heroLids()].filter(Boolean);
   return parts.length>1?Promise.all(parts).then(([settled])=>settled):parts[0]??null;
  },
  inspectDialogueOpen:()=>dialogue.inspectOpen(),
  inspect:()=>({sceneTime:scene.active?+scene.time.toFixed(2):null,driver:fallen.state,lift:lift.active?{x:lift.spot.x,z:lift.spot.z,count:lift.count}:null,started,mapId,cast:cast.map(member=>({id:member.npc.id,x:member.x,z:member.z})),near:near?.npc.id??null,quest:log.quest()?.id??null,step:log.step()?.id??null,objective:log.objective(),dialogue:dialogue.open,hint:coachState.index,guideVisible:guide.visual?.visible===true,guide:guide.key,guideAt:guide.key?{x:+guide.track.position.x.toFixed(1),z:+guide.track.position.z.toFixed(1)}:null,tips:[...tips.seen],tip:tips.showing?.id??null,justGuards:combatState.justCount}),
  dispose(){if(disposed)return;cueCombat(false);giveBack(true);holdHour(false);disposed=true;dropLids();leaves.dispose();sceneSkip.dispose();caveGate.dispose();caveDoors.dispose();caveDungeon.dispose();suppressor.dispose();depths.stop();elenaFight.dispose();cinema(false);if(api.world?.ridingBlockers===castBlocks)api.world.ridingBlockers=null;hudSpace?.dispose();hudSpace=null;restoreSlowZoom();zoom.camera=null;cancelOpeningCast();cancelRaidWarning();api.onTownEvent?.(null);stopSleepPose();doc.removeEventListener('keydown',onKey,true);guide.visual?.dispose();guide.visual=null;clearCast();markers?.dispose();markers=null;api.setMapMarkers?.([]);dialogue.dispose();hud.dispose();},
 };
}
