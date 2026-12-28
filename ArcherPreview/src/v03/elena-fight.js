// M08 · the fight with Elena (user's brief Docs/0.3/CAVE-DUNGEON-BRIEF.md, approved draft 2026-11-29):
//  0 · facing her: she raves at the altar (step intro 'elena-start', story.js stageFight);
//  1 · the fallen saint: the objective reads "stop her"; at half health one line over her head
//      (her moves between casts get shorter: ElenaBrain v03Phases);
//  · the turn, a ~4 s cut: the hero cannot be hurt or move, the camera pulls back to the altar,
//    a short dark veil hides the swap to the witch (BossBattle.transformResident), one line;
//  2 · the witch of sorrow: the objective reads "defeat her"; after a charge from 30 % comes the
//      ring of loss (ElenaBrain); dying in this phase restarts it here (retryPhase, main.js);
//  · her fall (the brief's "Vivian's intervention"): the witch falls, under a veil the saint lies
//    there again, they talk; a rift opens and Vivian steps out; the shrouded Joachim is brought
//    from the inner room; the three vanish. Elena does not die: she is taken. After M08 her
//    resident no longer comes back to the cave (residentWanted).
// Vivian uses her skinned NPC model. The shroud is a scenic prop.
// 2026-11-30 (user: the entrance was plain, the turn a dull fade, Vivian's coming without weight) the
// three moments are cuts with camera work (elena-cinema.js: letterbox, title cards, flashes; the
// reaching arms out of the saint; the torn space):
//  · entrance: shots follow the talk's lines (her face, the hero's shoulder), her outburst shakes;
//  · turn: arms grow out of the falling saint, a white flash covers the swap (black veil only if the
//    witch is late), the arms draw back into the witch while the camera pulls back and up; the arms
//    are the witch's own limbs once her model is in (elena-limbs.js), the stand-in ones before;
//  · her fall: the rift tears open before Vivian steps out of it, the shroud is carried out of it,
//    everything implodes into it in a white flash.
// 2026-11-30 (user: the clear was over too soon) her fall opens on the witch going down: the camera
// turns wide about her while her whole collapse plays and ends low on her left with all of her in view,
// stays on the fallen body a while, and after the last line a quiet beat on the empty altar comes before
// control and M08 come back (ELENA_FIGHT.ending). Reduced motion: a short slow move, no shake.
// 2026-12-02 (user, after playing it):
//  · entrance: no easing in and out; a cut per speaker, her upper body or the hero's;
//  · turn: only her own limbs ever grow (the pale stand-in sticks showed whenever the witch's model
//    was not in yet: it was fetched once the fight was joined, so a quick first phase or a slow phone
//    got them); her model is asked for as soon as the hero is in the cave on this step. Once she
//    stands the camera is in front of her with all of her in view;
//  · her fall: the camera crosses her front and ends low at the viewer's left of it, looking up (it
//    went round her back and ended on her side); the talk is staged under the veil: she lies across
//    the line from the hero to the rift, the hero stands before her, her hand reaches (elena-fall-pose.js);
//    level shots with the bodies clear of the subtitle band; the shroud comes round Vivian, not
//    through her; all of them are drawn into the middle of the rift; the last shot looks at the altar.
// 2026-12-24 (user: "팔만 뿜어져나오다가 갑자기 엘레나 모델이 툭 튀어나와서 생경함"): the turn is made anew, the first climax
// of the game. Flesh swells out of the kneeling saint and closes over her; the witch's own body is folded up inside it and
// crawls out limb by limb, rises, and prays. No swap can be seen: the saint goes and the witch comes while the flesh covers
// both. What happens when is in elena-turn-cut.js; here: who is held, the camera, the skip, the hand-over to the domain.
// 2026-12-28 (user: she turned at the last blow without any sign or reason): what comes before it, the first time, is elena-omen.js; and in the
// fight the violet shows in her veins with her heart from half health on, stronger as she weakens (sign).
// Lifetime: one per story runtime. The held foe, the veil, the blocks, the frame and the pulled camera
// live only while a cut plays; end() and reset() (map left, run stopped) drop them and put the camera
// back as it was (alpha, beta, radius, target, fov, limits). The arms and the rift live for the cave
// visit (prepare on arrival, dispose on leaving).
import {ELENA_HOME,ELENA_SIZE,MOURNING_SIZE} from '../elena-spec.js';
import {caveSafeCameraRadius} from '../witch-cave-camera.js';
import {createActorVisual} from './placeholder-actor.js';
import {createVivianVisual} from './vivian-visual.js';
import {createCinemaFrame,createRift} from './elena-cinema.js';
import {createTurnArms} from './elena-limbs.js';
import {createTurnMass,createTurnVeil} from './elena-turn-mass.js';
import {createTurnRig} from './elena-turn-rig.js';
import {createTurnInk} from './elena-turn-ink.js';
import {TURN_CUT,createTurnShow,turnBeat,turnSeconds} from './elena-turn-cut.js';
import {createSaintFallPose} from './elena-fall-pose.js';
import {ENTRANCE,entranceShots,entranceView} from './elena-entrance.js';
import {OMEN,createOmenPose,omenFlow,omenHeart,omenPool,omenReach,omenView} from './elena-omen.js';
import {createOmenSpill} from './elena-omen-spill.js';
import {createElenaDomain,DOMAIN_CRACK_SECONDS} from './elena-domain.js';
import {playElenaSfx} from './elena-sfx.js';
import {createElenaPlea} from './elena-plea.js';
import {speakingMs} from './typewriter.js';
import {reducedMotion} from './accessibility.js';


export const ELENA_FIGHT=Object.freeze({
 quest:'M08',step:'saint',map:'witch-cave',
 half:.5,pull:2.2,
 // The entrance: where the hero is stood when he comes from the far rim of the room (its shots: elena-entrance.js).
 intro:Object.freeze({stand:3.7}),
 // The turn (elena-turn-cut.js has its beats; the long version is 16.6 s to the domain, the one for those who have seen it 5.1 s).
 // lead: seconds in which the picture goes black over her last fall; under the black she is set on her knees at her own place
 // before the altar (kneel: the clip and the moment of it), the hero `hero` metres from her, `aside` radians off her front.
 // wait: seconds the flesh goes on heaving for a witch who is late before the dark veil; cap: the longest wait (it was 12.5 s in the old turn).
 // domainDelay, line, title, hold: seconds after the prayer.
 turn:Object.freeze({lead:.3,kneel:Object.freeze({clip:'Stand_Up9',time:1.16}),hero:7.2,aside:.86,wait:3,cap:16,domainDelay:.05,near:.92,back:.12,crane:3.2,frontBeta:1.54,line:.75,title:1.85,hold:4.6}),
 // Her fall: the witch's collapse before the veil is `ending` below (it was collapse: 2.2 s); the longest
 // wait for the saint, the pauses before the rift and the shroud, the vanishing.
 // The swap is asked for only once the veil is dark (its fade is .35 s: Astra 0024 saw opacity 0).
 // swapWait: the longest the veil stays waiting for her (Astra 0026: at 4 s a slow load began the talk
 // over the witch). fallBeta/fallLead: during the talk the camera looks down from higher and its centre
 // sits a little toward the camera, so the bodies on the ground show above a phone's talk box (0026:
 // the cave camera lifts a low view, and 98-100 % of them were behind the box).
 dark:.45,swapWait:10,revealAfter:.5,fallPull:2,fallBeta:.78,fallLead:1.3,
 // The talk's stage (2026-12-02), metres [along, across] the line from the hero through her to the rift
 // (across: to screen right): where the hero is stood under the veil (clear: the room he needs), where
 // the shroud leaves the rift (beside Vivian, who stands before its middle; it lies across the line, 1.9 m
 // long, and is a third of its size as it leaves: its near end stays clear of her), turns and is laid; the
 // seconds her hand takes to rise, to reach up, and the rate it sinks at.
 stage:Object.freeze({hero:Object.freeze([-1.9,-.6]),clear:.6,shroudFrom:Object.freeze([2.9,1]),shroudTurn:Object.freeze([2.7,1.7]),shroud:Object.freeze([1.7,1.55]),reach:2.2,plea:3,sink:1.2}),
 // Her fall's beats (seconds within each): the rift tears open (open), flashes, Vivian steps out
 // (step: from, to), the camera comes back to her (back), the talk (talk); the shroud is carried out
 // (carry) before its talk; the vanishing implodes (implode), flashes white and the rift closes.
 rift:Object.freeze({open:1.2,flash:.9,step:Object.freeze([1,1.9]),back:2.1,talk:2.5,height:2.9}),
 shroud:Object.freeze({carry:1.4,talk:1.7}),
 // Before she goes she breaks what held the mana stone down (user 2026-12-24, suppressor.js): her hand rises (look), the light draws together
 // round the device and it bursts (at look + .9), a while on what is left of it, then the talk.
 seal:Object.freeze({look:1.0,burst:1.9,talk:3.7}),
 vanish:Object.freeze({implode:1.05,flash:1.2,close:1.75,talk:2.0}),
 // Her fall opens on the witch going down (2026-11-30, user: the clear was over too soon; a wide turn
 // about her that ends low on her left with all of her in view while she collapses, then a while on her).
 // Before: 2.2 s of a slow 0.22 rad turn, then the veil over the middle of her 5.2 s collapse.
 // clip: her collapse (Chimera_Death_Lament_5p2s; the animator's own length wins); hold: seconds on the
 // fallen body before the veil (she is kept still then: her own update would begin the corpse fade
 // 0.65 s after the clip). The turn: orbit seconds; sweep: radians at least/at most, the way round
 // chosen to end nearest `side` radians from her front toward her left (glTF +x) through open air (cave
 // rock tested as the render guard does); high: the pitch while it turns; eye: metres above her floor
 // at the end, looking up at most lookMax radians; push: the slow push-in over the hold. Framing: her
 // body box (hurt capsules, pad, halo nodes or `halo` metres) inside the letterboxed view (bars: the
 // share of the height between the bars) with margin; the lens from at least fov to at most fovMax when
 // rock keeps the camera close. focusFloor: the look point never below this over her floor (the render
 // guard's pivot floor). gentle (reduced motion): at most gentle.sweep radians over the collapse and the
 // hold. after: seconds on the empty altar after her last line, before control and M08 come back.
 // 2026-12-02 (user: it showed what should least be shown, her back and side): the camera crosses her
 // front and ends `side` radians from it toward the viewer's left (her right, glTF -x), low. From where
 // the player's camera is when that is before her and at least `near` radians away; else it cuts to
 // `arc` radians short of the end. sweep, the old turn's range, is gone. close: the share of the distance
 // her padded box asks for (its margin is 8 %: at .93 all of her is still inside the bars).
 ending:Object.freeze({clip:5.2,hold:2.4,orbit:6.2,arc:1.1,near:.6,side:.55,close:.93,eye:.5,lookMax:.5,push:.12,
  bars:.78,margin:1.08,pad:.3,halo:.85,focusFloor:1.6,fov:.8,fovMax:1.08,after:1.8,gentle:Object.freeze({sweep:.3})}),
});
// The witch's own piece (bgm.js: Lament of the Fallen Saint, a loop of 24 s) under the end of her turn. It comes in as the
// moonlight reaches her face; offset: where in the piece, so that its swell (its 8th second) meets the full prayer.
export const TURN_MUSIC=Object.freeze({key:'elena_mourning',long:Object.freeze({fade:3.6,offset:6.3}),short:Object.freeze({fade:2,offset:7.1}),skip:Object.freeze({fade:.8,offset:8})});
const clamp01=v=>v<0?0:v>1?1:v,ease=v=>{v=clamp01(v);return v*v*(3-2*v);};
const mixed=(a,b,u)=>a+(b-a)*u;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const shot=(along,side,y,angle,beta,r,fov)=>Object.freeze({along,side,y,angle,beta,r,fov});
// 2026-12-02: set in the running game with the hero stood before her (ELENA_FIGHT.stage). angle: radians
// from behind the hero (negative: toward her feet). Level shots (beta near PI/2) keep the bodies above
// the subtitle band; PLEA alone looks down, from over her head, at the hand she reaches up.
// 2026-12-16 (iPhone 852x393 review): frame fallen Elena, Vivian and the shroud cleanly in the upper-right
// visible window (y 16-52%, x 42-88%) above the bottom dialogue box (~58%+) and clear of the left 2D portrait
// (~0-38%), without changing any dialogue UI or CSS. Every target keeps y >= 0.30 for CaveCameraGuard safety.
const SWORD=shot(-1.38,-.32,.42,-.26,1.22,4.15,.76), SAINT=shot(-1.05,-.35,.30,-.44,1.22,2.55,.62);
const HAND=shot(-.90,-.38,.36,-.42,1.24,2.65,.66), PLEA=shot(-.25,.20,.32,-1.30,.62,3.35,.66);
const TEAR=shot(.6,.2,.95,-.42,1.5,5.6,.8), REVEAL=shot(2.35,-.55,.28,.30,1.30,3.75,.72);
const PAIR=shot(-.40,-.50,.36,-.36,1.34,5.60,.80), VIVIAN=shot(2.20,-.45,.94,.72,1.30,3.35,.62);
const CARRY=shot(1.5,.5,.75,-.35,1.46,4.9,.72), CLOTH=shot(1.05,1.10,.30,.38,1.12,2.85,.58);
const HESITATE=shot(-.50,-.30,.38,-.22,1.32,5.85,.82), LOOK_BACK=shot(2.20,-.45,.92,-.26,1.32,3.45,.62);
// EMPTY is along the line from where she lay to the altar: the empty floor, the altar beyond.
const DEPART=shot(1.2,.2,1,-.42,1.5,6.2,.8), EMPTY=shot(3,0,1.2,0,1.48,7.5,.8);
// The cave's resurrection altar (its mesh bounds' centre, read in the running game).
const ALTAR=Object.freeze({x:29,z:-39.5});
// The suppressor (suppressor.js SUPPRESSORS.great), from the room: where it stands, not along the stage's line. DEVICE while it bursts, RUIN closer on what is left.
const device=(y,angle,beta,r,fov)=>Object.freeze({device:true,along:0,side:0,y,angle,beta,r,fov}),DEVICE=device(1.55,.10,1.40,7.6,.72),RUIN=device(1.25,-.16,1.33,5.4,.66);
// Rika's own face, once: she could strike and does not (user 2026-12-25). From where she stands and looks, not along the stage's line; angle: off her
// front, so that the lens is before her face (stage-lens.js). Without a clear metre and a half before her the shot of them all stays.
const RIKA=Object.freeze({hero:true,along:0,side:0,y:1.27,angle:-.16,beta:1.50,r:1.75,fov:.62,least:1.45});
const ENDING_SHOTS={RIKA,DEVICE,RUIN,SWORD,SAINT,HAND,PLEA,TEAR,REVEAL,PAIR,VIVIAN,CARRY,CLOTH,HESITATE,LOOK_BACK,DEPART,EMPTY};
const FALL_LINES=[SWORD,SAINT,HAND,PLEA],VIVIAN_LINES=[REVEAL,PAIR,VIVIAN],SHROUD_LINES=[CLOTH,RIKA],SEAL_LINES=[LOOK_BACK,RUIN,LOOK_BACK,LOOK_BACK];
// A held foe that keeps its last pose (the fallen witch: nothing of hers runs while the camera stays on her).
const still=()=>{};
// The framing's results, reused every frame: the distance her box needs, and the tan(fov/2) it needs at a distance.
const FIT={need:0,tan:0};
// The camera on `from`'s side of `to`, looking at it (ArcRotate alpha).
const alphaFrom=(from,to)=>Math.atan2(from.z-to.z,from.x-to.x);

export function createElenaFight({api,doc=globalThis.document,line,say,t=key=>key,onStage=()=>{},onCutEnd=()=>{},playScene=()=>Promise.resolve(),cancelScene=()=>{},introduced=()=>false,turnSeen=()=>false,onTurnSeen=()=>{},ground=()=>0,reduced=reducedMotion,makeVivian=createVivianVisual,suppressor=()=>null,savedPhase=()=>1,savePhase=()=>{},relic=()=>false,touch=false,lang=()=>null,prelude=true}){
 const F=ELENA_FIGHT;
 // camera/fov/target: the camera as the cut found it, put back by end().
 const cut={active:false,done:false,kind:null,time:0,revealAt:null,radius:null,limit:null,lower:null,beta:null,betaLimit:null,alpha:null,veil:null,veilOn:false,held:null,lineSaid:false,
  focus:{x:0,y:0,z:0,snap:false},view:{x:0,y:0,z:0,snap:false},shake:0,applied:0,at:{x:0,y:0,z:0},
  camera:null,fov:null,target:{x:0,y:0,z:0},aimed:false,
  pulsed:false,flashed:false,domainFired:false,titled:false,opened:false,scored:false,skipped:false,short:false,asking:0,staged:false,asked:false,wiped:false,seconds:0,late:0,after:0,saint:null,introLine:-1,introDone:false};
 // end: the opening turn about the falling witch (planEnding, updateEnding); halo holds her nodes only while the cut plays.
 const fall={revision:0,line:0,lineAt:0,shot:null,phase:null,done:false,at:{x:0,z:0},away:{x:0,z:1},summoned:null,talking:false,blocks:[],rift:{x:0,y:0,z:0},vivian:null,shroud:null,from:{x:0,z:0},to:{x:0,z:0},flashed:false,step2:false,sealed:false,broke:false,
  staged:false,pose:null,posed:null,poseScene:null,reach:0,plea:0,altar:{x:0,z:-1},warmed:false,saint:{foe:null,x:0,y:0,z:0,sx:1,sy:1,sz:1},
  end:{clip:5.2,from:0,sweep:0,beta:1.2,front:0,floor:0,gentle:false,halo:[],box:{x0:0,y0:0,z0:0,x1:0,y1:0,z1:0},base:{x:0,y:0,z:0}}};
 // A block's placement (placeholder-actor.js visuals freeze their matrices: moving or scaling means placing again).
 const shown=(visual,on)=>visual?.show?visual.show(on):visual?.root?.setEnabled?.(on);
 function setVisualVisibility(visual,alpha){
  if(!visual)return;
  const a=alpha>=.999?1:Math.max(0,Math.min(1,alpha));
  if(typeof visual.setVisibility==='function'){visual.setVisibility(a);return;}
  const list=visual.meshes??visual.root?.getChildMeshes?.(false)??[];
  for(let i=0;i<list.length;i++)list[i].visibility=a;
 }
 function setFoeVisibility(foe,alpha){
  const a=alpha>=.999?1:Math.max(0,Math.min(1,alpha));
  const list=foe?.actor?.getChildMeshes?.(false)??[];
  for(let i=0;i<list.length;i++)list[i].visibility=a;
 }
 function put(visual,x,y,z,yaw,scale=1){if(!visual)return;visual.root?.scaling?.setAll?.(scale);visual.place(x,y,z,yaw);const at=visual.at??={};at.x=x;at.y=y;at.z=z;at.yaw=yaw;}
 // The turn's own clock keeps running while it waits for her (t); one closure for its sounds.
 const turn={show:null,t:0};
 // What comes before the turn (elena-omen.js). t: its second, below 0 while her fall is seen.
 const omen={on:false,t:0,staged:false,quiet:false,said:0,beat:0,answered:false,pose:null,x:0,z:0,view:{x:0,y:0,z:0,alpha:0,beta:1.4,radius:4,fov:.7,cut:false,shot:-1}};
 const rika={visual:{get position(){return player?.position??null;},height:1.62}};
 let sign=0,signBeat=0,signed=false;
 let stage=0,halfSaid=false,fightStep=false,player=null,frameDom=null,fx=null,fxScene=null,fxReady=null,dropped=false;
 // Over a foe's head for story.js sayOver (it reads visual.position and visual.height).
 const anchor={foe:null,visual:{get position(){return anchor.foe?.actor?.position??null;},height:ELENA_SIZE.bodyHeight}};
 const over=(foe,height)=>{anchor.foe=foe;anchor.visual.height=height;return anchor;};
 const isFightStep=step=>step?.id===F.step&&step.kind==='elena';
 // What the relics of the cave say to her (elena-plea.js).
 const plea=createElenaPlea({api,relic,line,say,t,touch,lang,over:foe=>over(foe,foe.phase===2?MOURNING_SIZE.bodyHeight:ELENA_SIZE.bodyHeight)});
 const frame=()=>frameDom??=createCinemaFrame(doc);
 // The arms and the rift: made (and compiled) on arriving in the cave; made on first use otherwise.
 function effects(){
  const scene=api.world?.scene;if(!scene||scene.isDisposed||typeof scene.getClassName!=='function')return null;
  if(fx&&fxScene===scene){
   // Her model was let go on leaving the cave: cut new limbs from the reloaded one.
   if(fx.arms.stale){fx.arms.dispose();fx.arms=createTurnArms(scene);}
   return fx;
  }
  disposeEffects();fxScene=scene;
  const ios=doc?.documentElement?.dataset?.v03Ios==='1';
  const domain=createElenaDomain(api.world,{ios,touch:!!api.world?.touchDevice,doc,onEvent:kind=>{
   if(kind==='cave-hidden'&&cut.active&&cut.kind==='turn'){
    cut.shake=Math.max(cut.shake,.18);
    frame().flash('#7a26b8',.46,360);
    const bp=cut.held?.actor?.position??null;
    api.world?.v03?.onElenaDomainBurst?.(bp,cut.held?.actor?.rotation?.y??0);
   }else if(kind==='shatter-peak'){
    if(cut.active)cut.shake=Math.max(cut.shake,.24);
    playElenaSfx(api.playSound,'domainShatter',{position:fall.at});
   }
  }});
  const light=!!(api.world?.touchDevice||api.world?.lighting?.lowShadow),mass=createTurnMass(scene,{light}),veilMesh=createTurnVeil(scene);
  fx={arms:createTurnArms(scene),rift:createRift(scene),domain,mass,veil:veilMesh,rig:createTurnRig(),spill:createOmenSpill(scene),ink:createTurnInk(scene),show:null};
  fx.show=createTurnShow({mass:fx.mass,veil:fx.veil,rig:fx.rig,heightAt:ground});
  return fx;
 }
 function disposeEffects(){if(fxReady)dropped=true;fx?.domain?.dispose();fx?.vivian?.dispose();fx?.shroud?.dispose();fx?.spill?.dispose();fx?.arms.dispose();fx?.rift.dispose();fx?.show?.reset();fx?.rig?.release();fx?.ink?.dispose();fx?.mass?.dispose();fx?.veil?.dispose();fx=null;fxScene=null;fxReady=null;}
 function setStage(next){if(next===2)savePhase(2);if(next!==stage){stage=next;onStage(stage);}}
 function hold(foe,pose){
  if(cut.held===foe)return;release();cut.held=foe;
  // Beaten in the middle of a cast: from here on the story moves her, not her own step, so what lay on the floor goes now
  // (the red of the blow that never came was left lying through her fall and her turn, 2026-12-28).
  if(!(foe.brain?.hp>0))foe.spell?.endFight?.();
  if(pose==='still'){foe.storyHold=still;return;}
  if(pose==='rise'){
   // The witch: her idle, and the turn's pose over it (elena-turn-rig.js); then the tears where her limbs really are.
   const made=fx;if(made?.rig.bind(foe)){made.show.pose(turn.t);made.rig.apply(1/60);made.rig.apply(1/60);foe.storyHold=dt=>{if(!made.rig.bound)return;made.rig.apply(dt);made.show.settle(made.show.beat);};return;}
   pose='pray';
  }
  if(pose==='sink'){
   // The last blow: she does not fly back, her knees give and she goes down where she stands (elena-omen.js).
   foe.storyFace='pain';const K=foe.config?.poses?.kneel??F.turn.kneel,motion={clipTime:0,actionId:'story-sink',loop:false,blendDuration:.62};
   foe.storyHold=dt=>{const u=clamp01((omen.t+OMEN.fall)/(OMEN.fall-OMEN.dark));motion.clipTime=K.time*(OMEN.sink+(1-OMEN.sink)*u*u*(3-2*u));foe.animator?.transition?.(K.clip,motion);foe.animator?.update?.(dt);};return;
  }
  if(pose==='reach'){
   // On her knees before the altar, one hand held out to it.
   foe.storyFace='sad';const K=foe.config?.poses?.kneel??F.turn.kneel,motion={clipTime:K.time,actionId:'story-kneel',loop:false};omen.pose=typeof foe.actor?.getDescendants==='function'?createOmenPose(foe.actor):null;
   foe.storyHold=dt=>{motion.clipTime=K.time+.03*Math.sin(turn.t*2.1);foe.animator?.transition?.(K.clip,motion);foe.animator?.update?.(Math.max(dt,.3));omen.pose?.apply(omenReach(omen.t),turn.t);};return;
  }
  if(pose==='kneel'){
   // The saint in her robe has poses of her own: knees together, the robe closed round them (fallen-elena.js).
   foe.storyFace='pain';const K=foe.config?.poses?.kneel??F.turn.kneel,motion={clipTime:K.time,actionId:'story-kneel',loop:false};
   // Huddled where she fell: she breathes, and starts at every heave of what is on her back.
   foe.storyHold=dt=>{const b=fx?.show?.beat??0,H=TURN_CUT.heaves;let start=0;for(let i=0;i<H.length;i++){const u=b-H[i][0];if(u>0&&u<.8)start=Math.max(start,Math.exp(-u*5)*(.4+.6*H[i][1]));}
    motion.clipTime=K.time+.035*Math.sin(turn.t*2.4)-.16*start;
    // The magic shows through her with every beat of the heart.
    veins(foe,ease((b-.55)/1.6)*(.42+.5*(fx?.show?.heart(b)??0)));foe.animator?.transition?.(K.clip,motion);foe.animator?.update?.(Math.max(dt,.3));};return;
  }
  let clock=0;
  // The boss loop skips a held foe's own AI (BossBattle storyHold): the witch prays; the fallen
  // saint stays down at the end of her knock-down; at her entrance the saint stands in her idle.
  const lying=pose==='down',fallen=foe.config?.poses?.down??'Knock_Down',end=Math.max(0,(foe.brain?.durations?.[fallen]??1.6)-.05);
  if(lying)foe.storyFace='sad';
  // One options object for this hold (the animators destructure it); only clipTime moves.
  const motion={clipTime:0,actionId:lying?'story-fall':'story-turn',loop:!lying};
  foe.storyHold=dt=>{
   clock+=dt;
   const clip=lying?fallen:foe.brain.idle;
   const dur=Math.max(.1,foe.animator?.durations?.[clip]??foe.brain?.durations?.[clip]??4);
   motion.clipTime=lying?end:(clock%dur);
   foe.animator?.transition?.(clip,motion);foe.animator?.update?.(dt);
  };
 }
 // The magic under her skin and cloth (elena-style.js reads a flash below zero as its veins).
 function veins(foe,v){const list=foe?.asset?.meshes;if(list)for(let i=0;i<list.length;i++)if(list[i].metadata?.elenaInlineFlash)list[i].overlayAlpha=v>.004?-v:0;}
 // The first signs, in the fight itself: from half health her veins show violet with each beat of her heart; in the last quarter it is heard.
 function signs(dt,foe,left){
  if(!(left>0)||left>F.half){if(signed)veins(foe,0);signed=false;sign=signBeat=0;return;}
  signed=true;  const weak=1-left/F.half,every=mixed(1.9,.85,weak);if((sign+=dt)>=every){sign-=every;signBeat=1;if(left<=.25)playElenaSfx(api.playSound,'turnHeart',{position:foe.actor?.position,volumeScale:.35+.3*weak});}
  signBeat*=Math.exp(-dt*3.4);
  // A blow that lights her up has the same slot (overlayAlpha above zero): it goes first.
  const list=foe.asset?.meshes,v=(.10+.30*weak)*(.35+signBeat);if(list)for(let i=0;i<list.length;i++)if(list[i].metadata?.elenaInlineFlash&&!(list[i].overlayAlpha>0))list[i].overlayAlpha=-v;
 }
 function release(){const foe=cut.held;cut.held=null;if(foe?.storyHold)foe.storyHold=null;if(foe)foe.storyFace=null;}
 // Written only when it changes; the element goes when the cut ends (its fade is over by then).
 function veil(on){
  if(on===cut.veilOn)return;cut.veilOn=on;
  if(on&&!cut.veil&&doc?.createElement){const v=doc.createElement('div');v.className='v03-turn-veil';v.setAttribute('aria-hidden','true');doc.body?.append(v);cut.veil=v;void v.offsetWidth;}
  cut.veil?.classList.toggle('is-on',on);
 }
 function start(kind,x,y,z){
  const camera=api.world?.camera;plea.hush();
  cut.active=true;cut.kind=kind;cut.time=0;cut.revealAt=null;cut.opened=cut.scored=false;cut.staged=cut.asked=cut.wiped=false;cut.seconds=cut.late=cut.after=0;cut.lineSaid=false;cut.pulsed=false;cut.flashed=false;cut.domainFired=false;cut.titled=false;cut.shake=0;
  if(kind==='turn'){savePhase(2);turn.t=0;const seen=turnSeen()===true;cut.short=seen||reduced()===true;omen.on=prelude&&!seen;omen.t=-OMEN.fall;omen.staged=omen.quiet=false;omen.said=omen.beat=0;omen.answered=false;omen.pose=null;omen.view.shot=-1;}
  cut.radius=camera?.radius??null;cut.limit=camera?.upperRadiusLimit??null;cut.lower=camera?.lowerRadiusLimit??null;cut.beta=camera?.beta??null;cut.betaLimit=camera?.upperBetaLimit??null;cut.alpha=camera?.alpha??null;
  cut.camera=camera??null;cut.fov=Number.isFinite(camera?.fov)?camera.fov:null;
  // At the default zoom the radius already sits at its upper limit (Astra 0023): the limits open for the cut
  // (close-ups, the crane back from the witch, a level look at a face; her fall: all of her, looked up at).
  const fallen=kind==='fall';
  if(camera&&cut.radius!==null){camera.upperRadiusLimit=Math.max(cut.limit??0,cut.radius+F.pull+.5,fallen||kind==='turn'?16:12);if(Number.isFinite(cut.lower))camera.lowerRadiusLimit=Math.min(cut.lower,kind==='intro'?.8:2.2);if(Number.isFinite(cut.betaLimit))camera.upperBetaLimit=Math.max(cut.betaLimit,Math.PI/2+F.ending.lookMax+.05);}
  
  const target=camera?.target;cut.aimed=Number.isFinite(target?.x)&&Number.isFinite(target?.y)&&Number.isFinite(target?.z);
  if(cut.aimed){cut.target.x=target.x;cut.target.y=target.y;cut.target.z=target.z;}
  cut.focus.x=target?.x??x;cut.focus.y=target?.y??y;cut.focus.z=target?.z??z;cut.focus.snap=false;cut.veilOn=false;cut.at.x=x;cut.at.y=y;cut.at.z=z;
  api.input?.setSuspended?.(true);frame().bars(true);
  api.world?.authoredPlacements?.hideChests?.(true); // no treasure stands in the picture
  if(kind==='turn')frame().ending?.(t('opening.skip'),skipTurn);
  if(kind==='fall'){
   fall.revision++;fall.shot=null;
   if(doc?.documentElement)doc.documentElement.dataset.elenaEnding='';
   frame().ending?.(t('opening.skip'),skipFall);
  }
 }
 // complete: the cut played to its end (a reset or a stop is not: nothing is counted then, Astra 0026).
 function end(complete=false){
  if(!cut.active)return;
  if(cut.kind==='intro')unstageIntro();
  const kind=cut.kind,risen=kind==='turn'&&complete&&cut.held?.phase===2;cut.active=false;cut.kind=null;release();api.world?.authoredPlacements?.hideChests?.(false);
  if(kind==='fall'){
   fall.revision++;fall.shot=null;fall.talking=false;
   if(doc?.documentElement)delete doc.documentElement.dataset.elenaEnding;
   frameDom?.ending?.(null,null);cancelScene();
  }
  // The camera the cut began with, exactly as it was (the target in place: it is the follow's own vector).
  const camera=cut.camera;
  if(camera){
   if(cut.radius!==null)camera.radius=cut.radius;if(cut.limit!==null||cut.radius!==null)camera.upperRadiusLimit=cut.limit;if(cut.lower!==null&&cut.radius!==null)camera.lowerRadiusLimit=cut.lower;
   if(cut.beta!==null)camera.beta=cut.beta;if(cut.betaLimit!==null&&cut.radius!==null)camera.upperBetaLimit=cut.betaLimit;if(cut.alpha!==null)camera.alpha=cut.alpha;
   if(cut.fov!==null)camera.fov=cut.fov;
   const target=camera.target;if(cut.aimed&&target){target.x=cut.target.x;target.y=cut.target.y;target.z=cut.target.z;}
  }
  cut.radius=null;cut.limit=null;cut.lower=null;cut.beta=null;cut.betaLimit=null;cut.alpha=null;cut.shake=0;cut.applied=0;cut.camera=null;cut.fov=null;cut.aimed=false;fall.end.halo.length=0;
  cut.veil?.remove();cut.veil=null;cut.veilOn=false;anchor.foe=null;
  // The piece goes on into the fight as it is; skipped before it came in: it comes in now.
  if(risen){if(!cut.scored)api.enterMusic?.(TURN_MUSIC.key,TURN_MUSIC.skip);api.giveMusicBack?.(false);}else if(kind==='turn')api.giveMusicBack?.(true);
  if(kind==='turn'){omen.on=false;omen.pose=null;suppressor()?.stir?.(0);if(cut.saint){cut.saint.transformDelay=undefined;veins(cut.saint,0);}cut.saint=null;if(complete)onTurnSeen();frameDom?.ending?.(null,null);frameDom?.shade(0);fx?.ink?.release();fx?.show?.reset();fx?.rig?.release();}
  unshrink();unpose();
  for(const block of fall.blocks)block.dispose();fall.blocks.length=0;fall.vivian=null;fall.shroud=null;
  fx?.arms.hide();fx?.rift.hide();if(kind==='fall')fx?.domain?.reset?.();frameDom?.bars(false);
  if(kind==='turn')cut.done=true;else if(kind==='fall'){fall.done=complete;fall.phase=null;if(complete)savePhase(0);}else if(kind==='intro')cut.introDone=true;
  api.input?.setSuspended?.(false);
  if(complete)onCutEnd(kind);
 }
 function common(dt){
  cut.time+=dt;cut.shake*=Math.exp(-dt*2.6);
  const combat=api.battle?.combat;if(combat)combat.invulnerable=Math.max(combat.invulnerable??0,.5);
 }
 // What the camera is given: the focus, shaken (not with reduced motion).
 function view(){
  const v=cut.view,f=cut.focus,a=reduced()===true?0:cut.shake,s=cut.time;cut.applied=a;
  v.x=f.x+Math.sin(s*37)*a;v.y=f.y+Math.sin(s*29+1)*a*.6;v.z=f.z+Math.cos(s*31)*a;v.snap=f.snap;v.lowSubject=cut.kind==='turn'||cut.kind==='intro'||cut.kind==='fall'&&!!fall.shot;f.snap=false;
 }
 // A point on the ground seen from above, its view centre moved toward the camera (fallLead).
 function framed(dt,x,y,z,snap=false){
  const a=api.world?.camera?.alpha??0,lx=x+Math.cos(a)*F.fallLead,lz=z+Math.sin(a)*F.fallLead;
  if(snap)jump(lx,y,lz);else look(dt,lx,y,lz);
 }
 function look(dt,x,y,z,rate=4){const f=cut.focus,k=1-Math.exp(-rate*dt);f.x+=(x-f.x)*k;f.y+=(y-f.y)*k;f.z+=(z-f.z)*k;}
 function jump(x,y,z){const f=cut.focus;f.x=x;f.y=y;f.z=z;f.snap=true;}
 function findSaint(){const foes=api.battle?.encounters;if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase!==2&&foe.active&&foe.brain)return foe;}return null;}
 // ── the entrance ───────────────────────────────────────────────────────────────────────────
 // 2026-12-28 (user: she was only ever seen whole and from afar): her talk is staged before the altar, with shots of its own (elena-entrance.js).
 const entrance={name:'altar',since:0,turned:0,facing:false,leaving:0,back:null,view:{key:null,x:0,y:0,z:0,radius:4,alpha:0,beta:1.4,fov:.6,cut:false}};
 function updateIntro(dt,first){
  common(dt);const E=ENTRANCE,actor=first?.actor;
  if(first&&first.brain?.hp>0)hold(first,'idle');
  if(entrance.facing)entrance.turned=Math.min(1,entrance.turned+dt/E.turn);
  if(actor?.rotation)actor.rotation.y=Math.PI*(1-ease(entrance.turned))+entranceYaw()*ease(entrance.turned);
  if(entrance.leaving>0){
   // Her name over the last picture; then the fight.
   api.input?.setSuspended?.(true);if((entrance.leaving-=dt)<=0){end(true);return;}
  }
  const v=entranceView(entrance.view,entrance.name,cut.time-entrance.since,cut.at,reduced()===true),f=cut.focus,camera=cut.camera;f.x=v.x;f.y=v.y;f.z=v.z;if(v.cut)f.snap=true;
  if(camera){
   camera.alpha=v.alpha;camera.beta=v.beta;camera.radius=Math.min(v.radius,room(f,v.alpha,v.beta,v.radius));if(cut.fov!==null&&Number.isFinite(camera.fov))camera.fov=v.fov;
   camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0;
  }
 }
 // From her place to Rika.
 const entranceYaw=()=>{const hero=player?.position;return hero?Math.atan2(hero.x-cut.at.x,hero.z-cut.at.z):0;};
 // Both to their places at the altar; what is kept is where the fight will begin.
 function stageIntro(first){
  const E=ENTRANCE,p=first.actor.position,hero=player?.position,turn=first.actor.rotation;
  entrance.back={x:p.x,y:p.y,z:p.z,yaw:turn?.y??0,hero:hero?{x:hero.x,y:hero.y,z:hero.z,yaw:player.rotation?.y??0}:null,foe:first};
  const y=ground(E.her.x,E.her.z);p.x=E.her.x;p.z=E.her.z;if(Number.isFinite(y))p.y=y;if(turn)turn.y=Math.PI;
  cut.at.x=p.x;cut.at.y=p.y??0;cut.at.z=p.z;
  if(hero){hero.x=p.x+E.hero[0];hero.z=p.z+E.hero[1];hero.y=ground(hero.x,hero.z);if(player.rotation)player.rotation.y=Math.atan2(p.x-hero.x,p.z-hero.z);}
  entrance.name='altar';entrance.since=0;entrance.turned=0;entrance.facing=false;entrance.leaving=0;entrance.view.key=null;first.storyFace='sad';
 }
 function unstageIntro(){
  const b=entrance.back;entrance.back=null;entrance.leaving=0;if(!b)return;
  const p=b.foe?.actor?.position,hero=player?.position;if(p){p.x=b.x;p.y=b.y;p.z=b.z;if(b.foe.actor.rotation)b.foe.actor.rotation.y=b.yaw;}
  if(hero&&b.hero){hero.x=b.hero.x;hero.y=b.hero.y;hero.z=b.hero.z;if(player.rotation)player.rotation.y=b.hero.yaw;}
 }
 // ── the turn: hush, swelling, the crawl, the rise, the prayer (elena-turn-cut.js), then the domain ──────────
 // Under the black: she kneels at her own place (where the witch will stand: BossBattle.residentHome), the hero out of the
 // picture before her, so nothing stands where the flesh swells and no shot looks into rock.
 function stageTurn(first,made){
  if(cut.staged)return;cut.staged=true;
  const T=F.turn,home=api.battle?.residentHome??ELENA_HOME,actor=first?.actor,p=actor?.position;
  const x=Number.isFinite(home?.x)?home.x:cut.at.x,z=Number.isFinite(home?.z)?home.z:cut.at.z,y=ground(x,z);
  if(p){p.x=x;p.z=z;if(Number.isFinite(y))p.y=y;if(actor.rotation)actor.rotation.y=0;hold(first,'kneel');}
  cut.at.x=x;cut.at.y=Number.isFinite(y)?y:p?.y??0;cut.at.z=z;
  const hero=player?.position;
  if(hero)for(let i=0;i<4;i++){
   const a=T.aside*(i&1?-1:1)*(i<2?1:.55),spot=fall.from;spot.x=x+Math.sin(a)*T.hero;spot.z=z+Math.cos(a)*T.hero;
   if(api.world?.navigation?.free?.(spot,F.stage.clear)===false)continue;
   hero.x=spot.x;hero.z=spot.z;hero.y=ground(spot.x,spot.z);if(player.rotation)player.rotation.y=Math.atan2(x-hero.x,z-hero.z);break;
  }
  made?.ink.wear(first?.asset);
  made?.show.reset();made?.show.at(cut.at.x,cut.at.y,cut.at.z,0);
  // Quiet but for her: the fight's music goes, the cave falls silent; the piece of the fight to come is made ready.
  if(!omen.quiet){api.hush?.(turnSeconds(cut.short)+T.domainDelay-.2);api.takeMusic?.({fade:.9,next:TURN_MUSIC.key});}
 }
 // What the beats tell: sounds, and the camera's start at a blow.
 // (Heard where the camera is, not where the hero stands seven metres off.)
 function told(event){
  const gentle=reduced()===true,kind=event.kind;
  if(kind==='moon'){const M=cut.short?TURN_MUSIC.short:TURN_MUSIC.long;cut.scored=true;api.enterMusic?.(TURN_MUSIC.key,M);}
  if(kind==='land'){const hard=event.limb<3;if(!gentle)cut.shake=Math.max(cut.shake,hard?.055:.032);playElenaSfx(api.playSound,'turnSlap',{volumeScale:hard?1:.55});}
  else if(kind==='split'){if(!gentle)cut.shake=Math.max(cut.shake,.03);if(event.limb<5||!(event.limb&1))playElenaSfx(api.playSound,'turnTear',{volumeScale:event.limb<3?1:.6});}
  else if(kind==='heave'){if(!gentle)cut.shake=Math.max(cut.shake,.012+.005*event.limb);playElenaSfx(api.playSound,'turnHeave',{volumeScale:.45+.09*event.limb});}
  else if(kind==='heart')playElenaSfx(api.playSound,'turnHeart',{volumeScale:event.limb<2?1:.7});
  else if(kind==='bone')playElenaSfx(api.playSound,'turnBone');
  else if(kind==='rise')playElenaSfx(api.playSound,'turnRise');
  else if(kind==='prayer')playElenaSfx(api.playSound,'turnPrayer');
 }
 // The black the cut breathes through: over the staging, between the swallowing and the skin, before she rises.
 const dip=(b,a,z,open)=>b<a?0:b<z?(b-a)/(z-a):b<open?1-(b-z)/(open-z):0;
 function shadeOf(b){const lead=F.turn.lead;if(cut.time<lead)return ease(cut.time/(lead*.85));return Math.max(1-ease((cut.seconds-.08)/(cut.short?.3:.6)),dip(b,5.92,6.12,6.42),dip(b,10.66,10.82,11.12));}
 function skipTurn(){
  if(cut.kind!=='turn')return;
  // The witch in: the fight, as if it had been watched. Not in yet: the veil until she is.
  if(cut.held?.phase===2||!cut.active){end(true);setStage(2);return;}
  cut.skipped=true;frameDom?.ending?.(null,null);veil(true);
 }
 // ── what comes before the turn (elena-omen.js) ──
 function endOmen(first){
  if(!omen.on)return;omen.on=false;fx?.spill?.hide();omen.pose=null;if(omen.said)say(null,'',0);suppressor()?.stir?.(0);if(first){release();veins(first,0);}
  // On into the turn under the black this ends in.
  cut.time=F.turn.lead;
 }
 function stageOmen(first){
  omen.staged=true;const home=api.battle?.residentHome??ELENA_HOME,actor=first?.actor,p=actor?.position,x=Number.isFinite(home?.x)?home.x:cut.at.x,z=Number.isFinite(home?.z)?home.z:cut.at.z,y=ground(x,z);
  cut.at.x=x;cut.at.y=Number.isFinite(y)?y:p?.y??0;cut.at.z=z;
  if(p){p.x=x;p.y=cut.at.y;p.z=z;if(actor.rotation)actor.rotation.y=OMEN.yaw;release();hold(first,'reach');}
  const s=Math.sin(OMEN.yaw),c=Math.cos(OMEN.yaw),[side,fwd]=OMEN.hero;omen.x=x+side*c+fwd*s;omen.z=z-side*s+fwd*c;
  const hero=player?.position;if(hero){hero.x=omen.x;hero.z=omen.z;hero.y=ground(hero.x,hero.z);if(player.rotation)player.rotation.y=Math.atan2(x-hero.x,z-hero.z);}
  effects()?.ink.wear(first?.asset);
 }
 // true while it plays.
 function updateOmen(dt,first,made){
  const O=OMEN;omen.t+=dt;const t=omen.t;
  if(t<0){
   if(first&&cut.held!==first){hold(first,'sink');api.hush?.(O.fall+O.seconds+turnSeconds(cut.short)+F.turn.domainDelay-.2);api.takeMusic?.({fade:1.2,next:TURN_MUSIC.key});omen.quiet=true;}
   // Her fall, seen from where the player stood; the camera comes to her.
   const p=first?.actor?.position,camera=cut.camera;if(p)look(dt,p.x,(p.y??cut.at.y)+.75,p.z,3.2);if(camera&&cut.radius!==null)camera.radius+=(Math.min(cut.radius,4.6)-camera.radius)*(1-Math.exp(-1.6*dt));
   frame().shade(ease((t+O.dark)/(O.dark*.85)));return true;
  }
  if(!omen.staged)stageOmen(first);
  if(t>=O.seconds){endOmen(first);return false;}
  frame().shade(Math.max(1-ease(t/O.open),ease((t-O.seconds+O.shut)/(O.shut*.9))));
  // Rika's one step toward the place where he lies.
  const hero=player?.position,w=O.step,k=ease((t-w.at)/w.seconds)*w.metres;
  if(hero&&k>0&&k<w.metres+.001){const s=Math.sin(O.yaw),c=Math.cos(O.yaw);hero.x=omen.x+k*s;hero.z=omen.z+k*c;hero.y=ground(hero.x,hero.z);}
  if(omen.said<O.lines.length&&t>=O.lines[omen.said][0]){const [,i,who,seconds]=O.lines[omen.said++];say(who==='hero'?rika:over(first,ELENA_SIZE.bodyHeight*.62),line('elena-omen',i),seconds);if(who==='her')first?.life?.speak?.(seconds*.7);}
  if(omen.beat<O.hearts.length&&t>=O.hearts[omen.beat]){const n=omen.beat++;playElenaSfx(api.playSound,'turnHeart',{volumeScale:.5+.08*n});if(reduced()!==true&&n>1)cut.shake=Math.max(cut.shake,.008+.004*n);}
  const heart=omenHeart(t);veins(first,Math.min(1,ease((t-4.6)/4)*(.30+.45*heart)+.45*omenPool(t)));
  suppressor()?.stir?.(ease((t-O.answer+.5)/1.2)*(.45+.55*heart));
  // What the suppressor holds down runs to her over the floor, farther with every beat (elena-omen-spill.js).
  const from=suppressor()?.at,spill=made?.spill;
  if(!omen.answered&&t>=O.answer){omen.answered=true;if(from)spill?.lay(from,cut.at,ground);playElenaSfx(api.playSound,'turnRise',{volumeScale:.4});}
  if(omen.answered&&from)spill?.set(omenFlow(t),omenPool(t),heart,t);
  shootTurn(omenView(omen.view,t,cut.at,suppressor()?.at??null,reduced()===true));return true;
 }
 function updateTurn(dt,first,second){
  common(dt);const T=F.turn,made=effects(),show=made?.show,C=TURN_CUT;turn.t+=dt;
  if(omen.on){if(cut.skipped){endOmen(first);}else if(updateOmen(dt,first,made)){made?.domain?.update?.(dt,{player,boss:second??first});return;}}
  if(cut.time>=T.lead)stageTurn(first,made);
  if(cut.staged){
   takeWitch(second);if(cut.skipped&&cut.held?.phase===2){veil(false);end(true);setStage(2);return;}
   const witch=cut.held?.phase===2?cut.held:null;
   if(witch||turnBeat(cut.seconds+dt,cut.short)<C.gate)cut.seconds+=dt;else{cut.late+=dt;if(cut.late>=T.wait)veil(true);}
   if(witch&&cut.veilOn)veil(false);
   const b=turnBeat(cut.seconds,cut.short);
   // The flesh has closed over her: the saint goes and the witch comes inside it (EncounterElena.updateDeath, which a held foe
   // does not run).
   if(!cut.asked&&first&&(b>=C.swap||cut.skipped)){
    cut.asked=true;first.transformRequested=true;
    // She is folded up in the same breath that brings her in, not a frame later: no picture may ever show her standing there.
    // Not to be had (the network, a slow phone's loader giving up): asked for twice more while the flesh goes on heaving.
    const revision=++cut.asking,mine=()=>cut.active&&cut.kind==='turn'&&cut.asking===revision;
    const ask=(asking,left)=>Promise.resolve(asking).then(ok=>{if(!mine())return;const witch=findWitch();if(witch)takeWitch(witch);else if(ok===false&&left>0)ask(api.battle?.activateResident?.(player),left-1);},()=>{});
    ask(first.onTransform?.(first),2);
   }
   if(!witch&&first){const spine=first.nodes?.['mixamorig:Spine2']?.getAbsolutePosition?.();if(spine&&Number.isFinite(spine.y))show?.root(spine.x,spine.y,spine.z);}
   show?.update(b,turn.t,dt,told);
   // One drawing from the first hand to the prayer: her own flat paint and one line (2026-12-28, user: the turn was shaded and
   // inked another way than the finished Elena). The line thins to the fight's own at the end.
   if(made){if(witch&&!made.ink.has(witch.asset))made.ink.wear(witch.asset);made.ink.width(1-ease((b-C.end)/1.8));}
   frame().shade(cut.skipped?1:shadeOf(b));
   if(!cut.wiped&&b>=13.72&&!cut.short&&reduced()!==true){cut.wiped=true;frame().wipe?.();}
   if(witch&&b>=C.end){
    const after=cut.after;cut.after+=dt;const p=witch.actor.position;
    if(!cut.domainFired&&after>=T.domainDelay){cut.domainFired=true;made?.domain?.expand?.(p);playElenaSfx(api.playSound,'domainOpen',{position:p,volumeScale:.8});cut.shake=Math.max(cut.shake,.14);}
    if(!cut.opened){cut.opened=true;fall.end.floor=Number.isFinite(p?.y)?p.y:ground(p.x,p.z);haloOf(witch);}
    // Out from the prayer to all of her, without a cut: the domain opens behind her.
    wholeBody(dt,witch,Math.PI/2-(witch.actor.rotation?.y??0),T.frontBeta,false,T.near+T.back*ease(clamp01(after/T.crane)),after<1.6?ease(after/1.6):1);
    if(!cut.lineSaid&&after>=T.line){cut.lineSaid=true;say(over(witch,MOURNING_SIZE.bodyHeight),line('elena-turn',0),3);}
    if(!cut.titled&&after>=T.title){cut.titled=true;frame().title(t('cine.witch'),t('cine.elena'));}
    if(after>=T.hold){end(true);setStage(2);return;}
   }else if(show)shootTurn(show.shoot(b,turn.t,reduced()===true));
  }else frame().shade(shadeOf(0));
  made?.domain?.update?.(dt,{player,boss:second??first});
  if(cut.late>=T.cap||cut.time>=T.cap*2+turnSeconds(cut.short)){end(true);setStage(2);}
 }
 function takeWitch(witch){if(witch?.brain?.hp>0&&cut.held!==witch){hold(witch,'rise');fx?.ink.wear(witch.asset);cut.revealAt=cut.time;}}
 function findWitch(){const foes=api.battle?.encounters;if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase===2&&foe.active&&foe.brain)return foe;}return null;}
 // A shot of the turn: the camera is put where it says, never into rock.
 function shootTurn(v){
  const camera=cut.camera;if(!camera)return;const f=cut.focus;f.x=v.x;f.y=v.y;f.z=v.z;if(v.cut)f.snap=true;
  camera.alpha=v.alpha;camera.beta=v.beta;camera.radius=Math.min(v.radius,room(f,v.alpha,v.beta,v.radius));
  camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0;if(cut.fov!==null&&Number.isFinite(camera.fov))camera.fov=v.fov;
 }
 // ── her fall: the opening turn about the falling witch ───────────────────────────────────
 // Her body now, padded, from her floor up: the hurt capsules (bones and their radii, MourningHurtVolumes)
 // and the halo's cloth roots; without capsules her standing size. Written into fall.end.box.
 function bodyBox(foe){
  const E=F.ending,e=fall.end,b=e.box,p=foe?.actor?.position;
  let x0=Infinity,y1=-Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity,capsules=null,top=E.halo;
  try{capsules=typeof foe?.hurtCapsules==='function'?foe.hurtCapsules():null;}catch{capsules=null;}
  if(capsules)for(let i=0;i<capsules.length;i++){
   const c=capsules[i],r=Number.isFinite(c?.radius)?c.radius:0,points=c?.points;if(!points)continue;
   for(let k=0;k<points.length;k++){
    const q=points[k],x=q?.[0],y=q?.[1],z=q?.[2];if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))continue;
    if(x-r<x0)x0=x-r;if(x+r>x1)x1=x+r;if(y+r>y1)y1=y+r;if(z-r<z0)z0=z-r;if(z+r>z1)z1=z+r;
   }
  }
  if(x1>=x0){
   const halo=e.halo;
   for(let i=0;i<halo.length;i++){
    const q=halo[i].getAbsolutePosition?.();if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isFinite(q.z))continue;
    top=0;if(q.x<x0)x0=q.x;if(q.x>x1)x1=q.x;if(q.y>y1)y1=q.y;if(q.z<z0)z0=q.z;if(q.z>z1)z1=q.z;
   }
  }else if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z)){const r=MOURNING_SIZE.radius*1.3;x0=p.x-r;x1=p.x+r;z0=p.z-r;z1=p.z+r;y1=e.floor+MOURNING_SIZE.bodyHeight;}
  else return false;
  const pad=E.pad;b.x0=x0-pad;b.x1=x1+pad;b.z0=z0-pad;b.z1=z1+pad;b.y0=e.floor;b.y1=Math.max(y1,e.floor+.5)+pad+top;
  return true;
 }
 // How far back the camera must be at alpha/beta for the box, seen from o, to fit the letterboxed view at
 // tan(fov/2)=tan (FIT.need); and the tan(fov/2) the box needs at distance D (FIT.tan).
 function fit(o,alpha,beta,tan,aspect,D){
  const E=F.ending,b=fall.end.box,sa=Math.sin(alpha),ca=Math.cos(alpha),sb=Math.sin(beta),cb=Math.cos(beta);
  // e: toward the eye; up: the view's up; right: horizontal (-sin, 0, cos).
  const ex=ca*sb,ey=cb,ez=sa*sb,ux=-ca*cb,uy=sb,uz=-sa*cb,tv=tan*E.bars,th=tan*aspect;
  let need=0,wide=0;
  for(let i=0;i<8;i++){
   const vx=(i&1?b.x1:b.x0)-o.x,vy=(i&2?b.y1:b.y0)-o.y,vz=(i&4?b.z1:b.z0)-o.z;
   const de=vx*ex+vy*ey+vz*ez,h=Math.abs(vz*ca-vx*sa)*E.margin,v=Math.abs(vx*ux+vy*uy+vz*uz)*E.margin,depth=D-de;
   need=Math.max(need,de+h/th,de+v/tv);
   wide=depth>.25?Math.max(wide,h/(aspect*depth),v/(E.bars*depth)):Infinity;
  }
  FIT.need=need;FIT.tan=wide;return FIT;
 }
 // The longest radius up to R from o that keeps the eye out of cave rock: the render guard's own test
 // (witch-cave-camera.js; a scripted shot has no upward lift there). Outside the cave: R.
 function room(o,alpha,beta,R){
  const w=api.world,terrain=w?.terrain;
  if(!w?.cave||w.elenaDomainActive||typeof terrain?.heightAt!=='function')return R;
  return caveSafeCameraRadius(terrain,o,alpha,beta,R,{upward:false});
 }
 // The pitch along the turn (u 0..1): up to `high` while it turns, then down to look up at her from
 // `eye` metres over her floor (cy: the look point's height, R: the radius).
 function pathBeta(u,R,cy){
  const E=F.ending,e=fall.end,drop=cy-(e.floor+E.eye);
  const low=Math.PI/2+Math.asin(Math.max(0,Math.min(Math.sin(E.lookMax),drop/Math.max(1,R))));
  if(e.gentle)return e.beta+(low-e.beta)*ease(u);
  // Low by a little past half way and held there (2026-12-02: it rose first and looked down on her
  // for most of her collapse).
  return e.beta+(low-e.beta)*ease(u/.55);
 }
 // Her halo's cloth roots, for her body box (held only while a cut plays: end() empties the list).
 function haloOf(witch){
  const list=fall.end.halo,nodes=witch?.nodes;list.length=0;
  if(nodes&&typeof nodes==='object')for(const name in nodes)if(name.startsWith('DEF_HaloCloth_')&&name.endsWith('_1')&&typeof nodes[name]?.getAbsolutePosition==='function')list.push(nodes[name]);
 }
 // All of her from alpha/beta about her middle: the look point, the distance her box needs (scale: a
 // little more), never into rock; the lens opens when rock keeps the camera closer.
 // blend (0..1): how far the camera has come from where it was (1: it is there).
 function wholeBody(dt,witch,alpha,beta,snap,scale,blend=1){
  const E=F.ending,camera=cut.camera;if(!camera||!bodyBox(witch))return;
  const b=fall.end.box,o=cut.focus,cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,cz=(b.z0+b.z1)/2;
  if(snap)jump(cx,cy,cz);else look(dt,cx,cy,cz,5);
  const aspect=camera.getEngine?.()?.getAspectRatio?.(camera),wide=Number.isFinite(aspect)&&aspect>0?aspect:16/9;
  const lens=Math.max(cut.fov??0,E.fov),tan=Math.tan(lens/2),want=fit(o,alpha,beta,tan,wide,0).need*scale,r=Math.min(want,room(o,alpha,beta,want));
  if(blend<1){const k=1-Math.exp(-(1+7*blend)*dt);camera.alpha+=wrap(alpha-camera.alpha)*k;camera.beta+=(beta-camera.beta)*k;camera.radius+=(r-camera.radius)*k;}
  else{camera.alpha=alpha;camera.beta=beta;camera.radius=r;}
  if(snap){camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;}
  if(cut.fov!==null&&Number.isFinite(camera.fov)){
   const goal=Math.min(E.fovMax,Math.max(lens,2*Math.atan(fit(o,alpha,beta,tan,wide,r/scale).tan)));
   camera.fov=snap?goal:camera.fov+(goal-camera.fov)*(1-Math.exp(-6*dt));
  }
 }
 // At the witch's last blow: her clip, her body, where the camera starts and how far it turns (ELENA_FIGHT.ending).
 function planEnding(witch){
  const E=F.ending,e=fall.end,camera=api.world?.camera,p=witch?.actor?.position??cut.at,hero=player?.position;
  const clip=witch?.animator?.deathDuration;e.clip=Number.isFinite(clip)&&clip>0?clip:E.clip;
  e.gentle=reduced()===true;e.floor=Number.isFinite(p?.y)?p.y:ground(p.x,p.z);
  haloOf(witch);
  bodyBox(witch);
  const b=e.box;e.base.x=(b.x0+b.x1)/2;e.base.z=(b.z0+b.z1)/2;e.base.y=Math.max((b.y0+b.y1)/2,e.floor+E.focusFloor);
  // Her facing (sin yaw, cos yaw); the camera in front of her has alpha PI/2-yaw; her left (glTF +x) is a
  // quarter turn lower, so the viewer's left of her front is higher.
  const yaw=Number.isFinite(witch?.actor?.rotation?.y)?witch.actor.rotation.y:hero?Math.atan2(hero.x-p.x,hero.z-p.z):0;
  const front=Math.PI/2-yaw,goal=front+E.side,now=Number.isFinite(camera?.alpha)?camera.alpha:NaN;
  e.front=front;e.beta=Number.isFinite(camera?.beta)?camera.beta:1.2;
  if(e.gentle){const turn=Number.isFinite(now)?wrap(goal-now):0;e.sweep=Math.max(-E.gentle.sweep,Math.min(E.gentle.sweep,turn));e.from=Math.abs(turn)<=1.6?now:goal-e.sweep;return;}
  // From the player's camera when it is before her and far enough from the end to be a move; else a cut
  // across her front. Never round her back.
  const turn=Number.isFinite(now)?wrap(goal-now):NaN,before=Number.isFinite(now)&&Math.abs(wrap(now-front))<1.5;
  if(before&&Math.abs(turn)>=E.near){e.from=now;e.sweep=turn;}else{e.from=goal-E.arc;e.sweep=E.arc;e.beta=Math.min(e.beta,1.2);}
 }
 function updateEnding(dt,witch){
  const E=F.ending,e=fall.end,camera=api.world?.camera,now=cut.time;
  if(witch)bodyBox(witch);
  const b=e.box;look(dt,(b.x0+b.x1)/2,Math.max((b.y0+b.y1)/2,e.floor+E.focusFloor),(b.z0+b.z1)/2,3);
  // Once her collapse has played she is kept still (her own update would begin the corpse fade).
  if(witch&&!cut.held&&now>=e.clip&&(witch.animator?.deathFinished!==false||now>=e.clip+.3))hold(witch,'still');
  if(!cut.pulsed&&now>=.6){cut.pulsed=true;cut.shake=.16;}
  if(camera){
   const u=clamp01(now/(e.gentle?e.clip+E.hold:E.orbit)),alpha=e.from+e.sweep*ease(u),o=cut.focus;
   const radius=Number.isFinite(camera.radius)?camera.radius:8,beta=pathBeta(u,radius,o.y);
   camera.alpha=alpha;camera.beta=beta;
   const aspect=camera.getEngine?.()?.getAspectRatio?.(camera),wide=Number.isFinite(aspect)&&aspect>0?aspect:16/9;
   const lens=Math.max(cut.fov??0,E.fov),tan=Math.tan(lens/2),push=e.gentle?1:1-E.push*ease((now-e.clip)/E.hold);
   // Back as far as her whole body needs, never into rock; the lens opens when rock (or the pull-back
   // still under way) keeps it closer. The push-in over the hold is not undone by the lens.
   const want=fit(o,alpha,beta,tan,wide,0).need*push*E.close;
   let r=radius+(want-radius)*(1-Math.exp(-(e.gentle?1.6:3)*dt));
   r=Math.min(r,room(o,alpha,beta,r));camera.radius=r;
   if(cut.fov!==null&&Number.isFinite(camera.fov)){
    const goal=Math.min(E.fovMax,Math.max(lens,2*Math.atan(fit(o,alpha,beta,tan,wide,r/(push*E.close)).tan)));
    camera.fov+=(goal-camera.fov)*(1-Math.exp(-(goal>lens+1e-3?6:2)*dt));
   }
  }
  if(now>=e.clip+E.hold){veil(true);fall.phase='dark';cut.time=0;}
 }
 // ── her fall ───────────────────────────────────────────────────────────────────────────────
 // Her fall, one step after another; talks are story dialogues (playScene resolves when closed).
 function skipFall(){
  if(cut.kind!=='fall')return;
  api.battle?.hide?.();
  end(true);
 }
 function talk(id,next){
  const revision=fall.revision;
  fall.phase=id;fall.line=0;fall.lineAt=cut.time;fall.talking=true;
  Promise.resolve(playScene(id)).then(advance,()=>advance(null));
  function advance(played){
   if(revision!==fall.revision||cut.kind!=='fall'||fall.phase!==id)return;
   fall.talking=false;
   if(played===null){end(false);return;}
   fall.phase=next;cut.time=0;
  }
 }
 // The bearing of the hero's front (ArcRotate alpha), and how far a lens can stand off before her face.
 const heroFront=()=>{const yaw=player.rotation?.y??0;return Math.atan2(Math.cos(yaw),Math.sin(yaw));};
 const RIKA_AT={x:0,y:0,z:0};
 function heroRoom(){
  const p=player?.position;if(!p||!player.rotation)return 0;
  RIKA_AT.x=p.x;RIKA_AT.z=p.z;RIKA_AT.y=ground(p.x,p.z)+RIKA.y;return room(RIKA_AT,heroFront()+RIKA.angle,RIKA.beta,RIKA.r);
 }
 // Offsets are metres along/across the line from the fallen saint to the rift.
 // Keep the letterboxed image legible at every zoom; the cave guard still tests the actual eye.
 function endingShot(dt,floor){
  const phase=fall.phase,index=fall.line,camera=cut.camera;
  if(!camera)return;
  let shot;
  if(phase==='elena-fall')shot=FALL_LINES[index];
  else if(phase==='elena-vivian')shot=VIVIAN_LINES[index];
  else if(phase==='elena-shroud')shot=SHROUD_LINES[index];
  else if(phase==='rift')shot=cut.time<F.rift.step[0]?TEAR:REVEAL;
  else if(phase==='shroud')shot=CARRY;
  else if(phase==='seal')shot=cut.time<F.seal.look?LOOK_BACK:DEVICE;
  else if(phase==='elena-seal')shot=SEAL_LINES[index];
  else if(phase==='vanish')shot=DEPART;
  else if(phase==='elena-gone'||phase==='over')shot=EMPTY;
  if(!shot)return;
  // The last shot is along the line to the altar; the rest along the stage's.
  const a=shot===EMPTY?fall.altar:fall.away,at=fall.at,gentle=fall.end.gentle;
  const elapsed=fall.talking?cut.time-fall.lineAt:cut.time;
  const u=gentle?0:ease(elapsed/(shot===REVEAL?1.75:1.5));
  if(shot===RIKA&&!(heroRoom()>=RIKA.least))shot=HESITATE;
  const H=shot===RIKA?player.position:null,G=H??(shot.device?suppressor()?.at:null);if(shot.device&&!G)return;
  const x=G?G.x:at.x+a.x*shot.along-a.z*shot.side,z=G?G.z:at.z+a.z*shot.along+a.x*shot.side;
  let y=(G?ground(x,z):floor)+shot.y;
  if(shot===REVEAL)y+=(gentle||phase==='elena-vivian'?1:u)*.66;
  const alpha=(H?heroFront():G?Math.atan2(at.z-z,at.x-x):Math.atan2(-a.z,-a.x))+shot.angle;
  const changed=fall.shot!==shot;
  // A cut lands on the new subject immediately. Movement inside that shot is independent of reading speed.
  // Within a shot: a slow push toward her face, toward the hand she holds up, back from the empty floor.
  let radius=shot.r;
  if(shot===SAINT)radius-=.24*u;
  if(shot===PLEA)radius-=.35*u;
  if(shot===EMPTY)radius+=.55*u;
  if(changed){jump(x,y,z);fall.shot=shot;}else look(dt,x,y,z,7);
  camera.alpha=alpha;camera.beta=shot.beta;camera.radius=Math.min(radius,room({x,y,z},alpha,shot.beta,radius));
  if(cut.fov!==null)camera.fov=shot.fov;
 }
 function prepareVivian(made){
  const actor=makeVivian(api.world);
  actor.settled.catch(error=>{if(fx===made)console.warn('[MoonForest] Vivian',error);});
  return actor;
 }
 function block(key,x,z,yaw){
  const scene=api.world?.scene;if(!scene)return null;
  const made=effects();
  let visual;
  if(key==='vivian'){
   visual=made.vivian??prepareVivian(made);made.vivian=null;
  }else if(key==='joachim-shroud'&&made.shroud){
   visual=made.shroud;made.shroud=null;shown(visual,true);
  }else visual=createActorVisual(scene,key,{id:'elena-fall-'+key});
  visual.place(x,ground(x,z),z,yaw);fall.blocks.push(visual);return visual;
 }
 // One function for the runtime; it is observed only while her fall's talk is staged (stageFall, unpose).
 const poseSaint=()=>{if(fall.pose&&cut.held?.storyHold)fall.pose.apply(fall.reach,fall.plea,cut.time);};
 function unpose(){if(fall.posed)fall.poseScene?.onAfterAnimationsObservable?.remove(fall.posed);fall.posed=null;fall.poseScene=null;fall.pose=null;fall.staged=false;fall.reach=0;fall.plea=0;}
 // Under the veil, once she lies there (2026-12-02): she is turned to lie across the line from the hero
 // to the rift, her head to screen left and her left hand on the rift's side; the hero is stood before
 // her if there is room (a blow from across the room left him out of every shot); her pose is made.
 function stageFall(saint){
  if(fall.staged||!saint?.actor)return;fall.staged=true;
  const S=F.stage,a=fall.away,at=fall.at,hero=player?.position;
  if(saint.actor.rotation)saint.actor.rotation.y=Math.atan2(-a.z,a.x);
  fall.pose=typeof saint.actor.getDescendants==='function'?createSaintFallPose(saint.actor,{rest:saint.config?.poses?.rest}):null;fall.reach=0;fall.plea=0;
  // Her clips are native animation groups: their weighted result is written in scene.animate(), after
  // this frame's update. The pose goes over it there (in her storyHold it was overwritten: seen in the game).
  const scene=api.world?.scene;
  if(fall.pose&&scene?.onAfterAnimationsObservable&&!fall.posed){fall.poseScene=scene;fall.posed=scene.onAfterAnimationsObservable.add(poseSaint);}
  const dx=ALTAR.x-at.x,dz=ALTAR.z-at.z,far=Math.hypot(dx,dz);
  if(far>3){fall.altar.x=dx/far;fall.altar.z=dz/far;}else{fall.altar.x=a.x;fall.altar.z=a.z;}
  if(hero){
   // (fall.from is free until the rift opens: it is the point asked about here.)
   const x=at.x+a.x*S.hero[0]-a.z*S.hero[1],z=at.z+a.z*S.hero[0]+a.x*S.hero[1],spot=fall.from;
   spot.x=x;spot.z=z;
   if(api.world?.navigation?.free?.(spot,S.clear)!==false){hero.x=x;hero.z=z;hero.y=ground(x,z);if(player.rotation)player.rotation.y=Math.atan2(at.x-x,at.z-z);}
  }
 }
 // The saint dissolves into amethyst light at full 1:1 scale (no miniature shrinking).
 function shrink(k){
  const foe=cut.held,keep=fall.saint,actor=foe?.actor;if(!actor?.position||foe.phase===2)return;
  if(keep.foe!==foe){keep.foe=foe;keep.x=actor.position.x;keep.y=actor.position.y;keep.z=actor.position.z;keep.sx=actor.scaling?.x??1;keep.sy=actor.scaling?.y??1;keep.sz=actor.scaling?.z??1;}
  actor.position.x=keep.x;actor.position.y=keep.y+.28*k;actor.position.z=keep.z;
  setFoeVisibility(foe,clamp01(1-k*1.15));
 }
 function unshrink(){
  const keep=fall.saint,foe=keep.foe,actor=foe?.actor;keep.foe=null;
  if(foe)setFoeVisibility(foe,1);
  if(actor?.position&&!actor.isDisposed?.()){actor.position.x=keep.x;actor.position.y=keep.y;actor.position.z=keep.z;if(actor.scaling){actor.scaling.x=keep.sx;actor.scaling.y=keep.sy;actor.scaling.z=keep.sz;}}
 }
 function updateFall(dt,second){
  common(dt);const now=cut.time,at=fall.at,R=F.rift;
  const gy=ground(at.x,at.z),talking=fall.phase!=='collapse'&&fall.phase!=='dark'&&fall.phase!=='swap'&&fall.phase!=='over';
  const camera=api.world?.camera;
  // Her late arrival (a slow load past the wait) still lies down.
  if(talking&&!cut.held&&fall.phase!=='vanish'&&fall.phase!=='elena-gone'&&fall.phase!=='over'){const saint=findSaint();if(saint){hold(saint,'down');stageFall(saint);}}
  const rift=effects()?.rift;
  effects()?.domain?.update?.(dt,{player,boss:second});
  // Her hand: it rises over her third line, reaches up over her fourth, stays toward the rift while
  // Vivian comes, and sinks when the shroud is brought.
  {
   const S=F.stage,phase=fall.phase,line=fall.line,said=phase==='elena-fall';
   const reach=said?(line>=2?1:0):phase==='rift'||phase==='elena-vivian'?1:0,plea=said&&line>=3?1:0;
   fall.reach+=(reach-fall.reach)*(1-Math.exp(-dt*(reach>fall.reach?S.reach:S.sink)));
   fall.plea+=(plea-fall.plea)*(1-Math.exp(-dt*(plea>fall.plea?S.plea:S.sink*2)));
  }
  switch(fall.phase){
   // The witch goes down: the wide turn about her, a jolt as she lands, a while on the fallen body.
   case 'collapse':updateEnding(dt,second);break;
   case 'dark':{
    if(now>=F.dark){
     fall.phase='swap';cut.time=0;fall.summoned=null;const revision=fall.revision;
     // Under the dark veil the camera takes the talk's framing: its first angle, from above, its own lens.
     if(camera){if(cut.alpha!==null)camera.alpha=cut.alpha;if(Number.isFinite(camera.beta))camera.beta=F.fallBeta;if(cut.radius!==null)camera.radius=cut.radius+F.fallPull;if(cut.fov!==null)camera.fov=cut.fov;}
     // The saint again, where the witch fell (BossBattle hides the witch as she comes).
     Promise.resolve(api.battle?.activateResident?.(player,{reset:true,phase:1,home:{x:at.x,z:at.z}})).then(ok=>{if(fall.revision===revision)fall.summoned=ok!==false;},()=>{if(fall.revision===revision)fall.summoned=false;});
    }
    break;
   }
   case 'swap':{
    const saint=fall.summoned?findSaint():null;
    if(saint){hold(saint,'down');stageFall(saint);}
    // The veil lifts on her already down (held a few frames), or at the cap.
    if((fall.summoned!==null&&(cut.held||fall.summoned===false)&&now>=F.revealAfter)||now>=F.swapWait){
     // Still the witch (no saint in time): let her go, so a late saint is held down when she comes.
     if(cut.held?.phase===2)release();
     framed(dt,at.x,gy,at.z,true);veil(false);talk('elena-fall','rift');
    }
    break;
   }
   case 'rift':{
    const a=fall.away,qx=at.x+a.x*2.2,qz=at.z+a.z*2.2,rx=qx+a.x*.7,rz=qz+a.z*.7;
    if(!fall.blocks.length){
     fall.rift.x=rx;fall.rift.z=rz;fall.rift.y=ground(rx,rz);
     shown(block('rift',rx,rz,Math.atan2(a.x,a.z)+Math.PI/2),false);
     fall.vivian=block('vivian',rx,rz,Math.atan2(-a.x,-a.z));shown(fall.vivian,false);setVisualVisibility(fall.vivian,0);
     fall.from.x=rx;fall.from.z=rz;fall.to.x=qx;fall.to.z=qz;cut.shake=.06;cut.flashed=false;fall.step2=false;
    }
    const openK=ease((now-.25)/(R.open-.25));
    rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,openK,{height:R.height,glow:1.05+.55*Math.max(0,1-Math.abs(now-R.flash)*2.8),time:now});
    // Soft amethyst mist veil shrouds the rift threshold as Vivian emerges smoothly from the tear.
    const emergeMist=Math.sin(Math.PI*clamp01((now-.55)/(R.talk-.65)))*.78;
    rift?.setPillar?.(fall.rift.x,fall.rift.y,fall.rift.z,emergeMist,{height:2.75,radius:.95,glow:1.12,time:now});
    if(now>.25&&now<R.open)cut.shake=Math.max(cut.shake,.03);
    if(!cut.flashed&&now>=R.flash){cut.flashed=true;frame().flash('#b996ff',.22,360);api.playSound?.('foot_cave_0',{position:fall.rift,volume:.55});}
    if(!fall.step2&&now>=R.step[0]+.45){fall.step2=true;api.playSound?.('foot_cave_0',{position:fall.to,volume:.5});}
    const k=ease((now-R.step[0])/(R.step[1]-R.step[0]));
    if(now>=R.step[0]&&fall.vivian){
     shown(fall.vivian,true);
     setVisualVisibility(fall.vivian,ease(clamp01(k*1.38)));
     fall.vivian.play?.(k<.98?'Walking':'Idle_4',.96);
     const vx=fall.from.x+(fall.to.x-fall.from.x)*k,vz=fall.from.z+(fall.to.z-fall.from.z)*k;
     put(fall.vivian,vx,ground(vx,vz),vz,Math.atan2(-a.x,-a.z));
    }
    if(now>=R.talk){rift?.setPillar?.(fall.rift.x,fall.rift.y,fall.rift.z,0);if(fall.vivian)setVisualVisibility(fall.vivian,1);talk('elena-vivian','shroud');}
    break;
   }
   case 'shroud':{
    rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,1,{height:R.height,glow:1.05,time:now+3});
    // Vivian gestures gently toward the side while a soft moonlight-amethyst veil lowers the full 1:1 shroud onto the stone.
    const S=F.stage,a=fall.away,k=ease(now/F.shroud.carry);
    const sx=at.x+a.x*S.shroud[0]-a.z*S.shroud[1],sz=at.z+a.z*S.shroud[0]+a.x*S.shroud[1],sy=ground(sx,sz);
    if(fall.vivian){
     const va=fall.vivian.at;
     if(va){
      const toward=Math.atan2(sx-va.x,sz-va.z),back=Math.atan2(-a.x,-a.z);
      const yaw=k<.80?back+wrap(toward-back)*ease(k/.22):toward+wrap(back-toward)*ease((k-.80)/.20);
      put(fall.vivian,va.x,va.y,va.z,yaw);
     }
     fall.vivian.play?.(k<.78?'Hand_on_Hip_Gesture':'Idle_4');
    }
    if(!fall.shroud){fall.shroud=block('joachim-shroud',sx,sz,Math.atan2(a.x,a.z));setVisualVisibility(fall.shroud,0);}
    const settle=1-Math.pow(1-k,3);
    rift?.setPillar?.(sx,sy,sz,Math.sin(Math.PI*clamp01(k*1.04))*.82,{height:2.25,radius:1.08,glow:1.08,time:now});
    if(fall.shroud&&now<=F.shroud.carry+.1){
     setVisualVisibility(fall.shroud,ease(k*1.32));
     put(fall.shroud,sx,sy+.42*(1-settle),sz,Math.atan2(a.x,a.z),1);
    }
    if(now>=F.shroud.talk){if(fall.shroud)setVisualVisibility(fall.shroud,1);rift?.setPillar?.(sx,sy,sz,0);talk('elena-shroud','seal');}
    break;
   }
   case 'seal':{
    const S=F.seal,device=suppressor(),v=fall.vivian,at0=v?.at;
    if(!fall.sealed){
     fall.sealed=true;fall.broke=false;
     // She turns from them to it and lifts her hand.
     const G=device?.at;if(v&&at0&&G)put(v,at0.x,at0.y,at0.z,Math.atan2(G.x-at0.x,G.z-at0.z));v?.play?.('Hand_on_Hip_Gesture');
     if(!device){talk('elena-seal','vanish');break;}
    }
    if(!fall.broke&&now>=S.look){fall.broke=true;device?.burst?.({flash:()=>{cut.shake=Math.max(cut.shake,.34);frame().flash('#c79bff',.5,620);},sound:cue=>{const at={x:device.at.x,y:ground(device.at.x,device.at.z)+1.5,z:device.at.z};
     if(cue==='gather')api.playSound?.('v04_light_gather',{volume:.9,rate:.7,position:at});else{api.playSound?.('v04_emblem_shatter',{volume:1,rate:.72});api.playSound?.('boss_slam',{volume:.8,rate:.8});}}});}
    if(now>S.look&&now<S.burst)cut.shake=Math.max(cut.shake,.02+.05*(now-S.look));
    if(now>=S.talk)talk('elena-seal','vanish');
    break;
   }
   case 'vanish':{
    const V=F.vanish,k=ease(now/V.implode);
    // Elena and Joachim dissolve softly into rising silver-amethyst moonlight mist while Vivian
    // turns smoothly (no instant yaw snap), walks back into the glowing dimensional rift, and fades inside.
    if(now<V.flash){
     cut.shake=Math.max(cut.shake,.03+.065*k);
     const dissolve=ease(now/.88);
     shrink(dissolve);
     rift?.setPillar?.(at.x,gy,at.z,Math.sin(Math.PI*clamp01(dissolve))*.92,{height:2.95,radius:1.55,glow:1.3,time:now,seal:true});
     if(fall.shroud?.at){
      const from=fall.shroud.from??={x:fall.shroud.at.x,y:fall.shroud.at.y,z:fall.shroud.at.z};
      put(fall.shroud,from.x,from.y+.26*dissolve,from.z,fall.shroud.at.yaw,1);
      setVisualVisibility(fall.shroud,clamp01(1-dissolve*1.12));
     }
     if(fall.vivian?.at){
      const from=fall.vivian.from??={x:fall.vivian.at.x,y:fall.vivian.at.y,z:fall.vivian.at.z,yaw:fall.vivian.at.yaw??0};
      const turnK=ease(clamp01(now/.26));
      const walkK=ease(clamp01((now-.16)/(V.flash-.18)));
      const toRiftYaw=Math.atan2(fall.rift.x-from.x,fall.rift.z-from.z);
      const yaw=from.yaw+wrap(toRiftYaw-from.yaw)*turnK;
      const vx=from.x+(fall.rift.x-from.x)*walkK,vz=from.z+(fall.rift.z-from.z)*walkK;
      fall.vivian.play?.(walkK>.02?'Walking':'Idle_4',.96);
      put(fall.vivian,vx,ground(vx,vz),vz,yaw,1);
      setVisualVisibility(fall.vivian,clamp01(1-ease(clamp01((walkK-.25)/.72))));
     }
     rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,1,{height:R.height,glow:1.1+1.2*k,time:now+6});
    }else{
     if(!fall.flashed||fall.blocks.length||cut.held){
      if(!fall.flashed){fall.flashed=true;cut.shake=.03;frame().flash('#d8c4ff',.26,360);}
      rift?.setPillar?.(at.x,gy,at.z,0);
      unshrink();release();api.battle?.hide?.();for(const b of fall.blocks)b.dispose();fall.blocks.length=0;fall.vivian=null;fall.shroud=null;
     }
     const closeK=clamp01(1-(now-V.flash)/(V.close-V.flash));
     rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,ease(closeK),{height:R.height,glow:1.0+.65*closeK,time:now+6});
    }
    if(now>=V.talk){rift?.hide();talk('elena-gone','over');}
    break;
   }
   case 'over':{
    // A quiet beat on the empty altar before control (and M08) comes back: the camera drifts up and back.
    if(now>=F.ending.after)end(true);
    break;
   }
   default:break; // a talk is open
  }
  if(cut.active)endingShot(dt,gy);
 }
 return {
  get stage(){return stage;},
  get cutActive(){return cut.active;},
  get endingActive(){return cut.active&&cut.kind==='fall';},
  get cameraFocus(){return cut.active?cut.view:null;},
  // The objective for this step now: null keeps the step's own text.
  stepText(step){return isFightStep(step)&&stage>0&&Array.isArray(step.fight)?step.fight[stage-1]??null:null;},
  // main.js (death screen restart / continue): the witch again, not the saint, once she has turned.
  retryPhase(){return (fightStep&&api.battle?.residentPhase===2)||stage===2||cut.done||savedPhase()===2?2:1;},
  // story.js arrive (behind the loading picture): the cut pieces made and compiled for this visit.
  prepare(mapId){
   if(mapId!==F.map)return null;
   const made=effects();if(!made)return null;
   if(fxReady)return fxReady;
   dropped=false;made.vivian??=prepareVivian(made);
   made.shroud=createActorVisual(fxScene,'joachim-shroud',{id:'elena-fall-joachim-shroud'});
   shown(made.shroud,false);
   // The shroud model (prop-models.js) settles once it is loaded and its programs are built; the
   // block stand-in has no `settled` and compiles its one material here.
   const cloth=made.shroud.meshes[0],shroudReady=made.shroud.settled??cloth?.material?.forceCompilationAsync(cloth);
   return fxReady=Promise.all([made.mass.prepare(),made.veil.prepare(),made.spill.prepare(),made.arms.prepare(),made.rift.prepare(),made.domain?.prepare?.(),made.vivian.settled,shroudReady]).then(()=>true,()=>false);
  },
  // story.js: the entrance talk is about to play (true: this cut frames it).
  beginIntro(){
   if(cut.active||cut.introDone||!fightStep)return false;
   const first=findSaint();if(!first)return false;
   const p=first.actor.position,hero=player?.position;
   if(hero){
    const dx=hero.x-p.x,dz=hero.z-p.z,gap=Math.hypot(dx,dz);
    // Bring a hero who triggered the talk at the far rim of the room to confrontation distance so both fit the two-shot.
    if(gap>F.intro.stand+.9){
     const spot={x:p.x+dx/gap*F.intro.stand,z:p.z+dz/gap*F.intro.stand};
     if(api.world?.navigation?.free?.(spot,.45)!==false){hero.x=spot.x;hero.z=spot.z;hero.y=ground(spot.x,spot.z);}
    }
    if(first.actor.rotation)first.actor.rotation.y=Math.atan2(hero.x-p.x,hero.z-p.z);
    if(player?.rotation)player.rotation.y=Math.atan2(p.x-hero.x,p.z-hero.z);
   }
   start('intro',p.x,p.y??0,p.z);cut.introLine=-1;hold(first,'idle');stageIntro(first);updateIntro(0,first);view();
   return true;
  },
  // dialogue.js onLine: each line of the entrance sets its shot; her outburst shakes and flashes red.
  line(index,said){
   if(cut.kind==='fall'){
    fall.line=index;fall.lineAt=cut.time;if(cut.held?.life)cut.held.storyFace=fall.phase==='elena-fall'&&index>=2?'cry':'sad';
    if(fall.phase==='elena-seal'&&index===3&&fall.vivian){
     const at=fall.vivian.at,hero=player?.position;
     if(at&&hero)put(fall.vivian,at.x,at.y,at.z,Math.atan2(hero.x-at.x,hero.z-at.z));
     fall.vivian.play?.('Hand_on_Hip_Gesture');
    }
    return;
   }
   if(cut.kind!=='intro')return;
   // The line that breaks out of her is marked in the script (burst): the clues found on the way put lines of their own before it, and the
   // flash came on one of the hero's (2026-12-24).
   const hers=(said?.who??'엘레나')!=='나',name=entranceShots(said,hers),foe=cut.held;cut.introLine=index;entrance.name=name;entrance.since=cut.time;
   if(ENTRANCE.turned.includes(name))entrance.facing=true;
   if(hers&&foe){foe.storyFace=ENTRANCE.looks[name]??null;if(said?.text)foe.life?.speak?.(speakingMs(said.text)/1000);}
   if(said?.burst){cut.shake=.10;frame().flash('#7a0a1c',.45,520);}
  },
  // The entrance talk closed: the title, then the fight (played false: cut short, nothing shown).
  endIntro(played=true){
   if(cut.kind!=='intro')return;
   if(played===false){end(false);return;}
   // Her name comes up over the last picture of her, and the fight begins after it.
   frame().title(t('cine.saint'),t('cine.elena'));entrance.leaving=ENTRANCE.hold;
  },
  update(dt,{mapId,step,player:who=null,done=false}){
   player=who;fightStep=mapId===F.map&&isFightStep(step);
   if(mapId!==F.map){if(cut.active||stage||anchor.foe||fall.phase||fx||frameDom)this.reset();return;}
   if(!fightStep&&!cut.active&&stage===0)return;
   let first=null,second=null;
   const foes=api.battle?.encounters;
   if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind!=='elena'||!foe.active||!foe.brain)continue;if(fightStep)foe.brain.v03Phases=true;if(foe.phase===2)second=foe;else first=foe;}
   if(cut.active){if(cut.kind==='intro')updateIntro(dt,first);else if(cut.kind==='turn')updateTurn(dt,first,second);else updateFall(dt,second);if(cut.active)view();return;}
   if(fall.done||done)return;
   if(second||cut.done||(stage>=1&&api.battle?.residentPhase===2))setStage(2);
   else if(fightStep&&first&&(introduced()||first.engaged||first.brain.hp<first.brain.maxHp))setStage(Math.max(stage,1));
   // The witch's model in (preloaded once phase 1 is under way): her limbs are cut for the turn.
   // The witch's model is asked for as soon as the hero is here on this step (it was fetched only once
   // the fight was joined; the turn then had no limbs to grow), and her limbs are cut once it is in.
   // A restart in place (story.stop → reset) drops the prepared cut pieces without a new arrival: they are made
   // again here, within the shared budget, instead of when the rift opens (Vivian then loaded mid-cut).
   if(fightStep&&(dropped||(second&&second.engaged))&&!fxReady&&!fall.done)this.prepare(mapId);
   if(fightStep&&stage<2){
    if(!fall.warmed){fall.warmed=true;api.battle?.preloadMourning?.();}
    const made=effects();made?.arms.feed(api.battle?.mourningModels);
    // The turn's line on both of them, built while the fight goes on (once each): nothing is compiled in the cut.
    if(made){if(first)made.ink.warm(first.asset);if(api.battle?.mourningWarmStatus==='prepared')made.ink.warm(api.battle.mourningPool?.[0]?.asset);}
   }
   if(first&&stage===1){
    const hp=first.brain.hp;
    if(!halfSaid&&hp>0&&hp<=first.brain.maxHp*F.half){halfSaid=true;say(over(first,ELENA_SIZE.bodyHeight),line('elena-half',0),2.6);}
    signs(dt,first,hp/first.brain.maxHp);
    if(hp<=0&&!cut.done&&first.risesAgain===true&&typeof first.onTransform==='function'){
     // The witch is asked for when the flesh has closed over her (updateTurn), never by the encounter's own clock.
     first.transformDelay=Infinity;cut.skipped=false;cut.saint=first;
     const p=first.actor.position;start('turn',p.x,p.y??0,p.z);updateTurn(0,first,second);view();return;
    }
   }
   if(stage===2&&second&&second.brain.hp>0&&!fall.phase){
    const dom=effects()?.domain;
    if(dom){
     if(!dom.active)dom.activateImmediate(second.actor?.position,second.brain.hp/Math.max(1,second.brain.maxHp));
     dom.update(dt,{player,boss:second});
    }
   }
   if(fightStep&&stage>0)plea.update(dt,stage===2?second:first);else plea.hush();
   if(stage===2&&second&&second.brain.hp<=0&&!fall.phase){
    const p=second.actor.position,from=player?.position;
    fall.at.x=p.x;fall.at.z=p.z;
    if(effects()?.domain?.shatter?.({crackDuration:DOMAIN_CRACK_SECONDS})){
     playElenaSfx(api.playSound,'domainCrack',{position:p});
    }
    // "Away" is from the hero through her (2026-12-02: it was away from the camera, which put the hero
    // anywhere): he is stood before her under the veil, all that comes after her stands beyond her.
    // Without him, or on top of her: away from the camera (it looks along -cos/-sin of alpha).
    const alpha=api.world?.camera?.alpha;
    let ax=from?p.x-from.x:0,az=from?p.z-from.z:0;
    if(Math.hypot(ax,az)<.4){ax=Number.isFinite(alpha)?-Math.cos(alpha):0;az=Number.isFinite(alpha)?-Math.sin(alpha):1;}
    const n=Math.hypot(ax,az)||1;fall.away.x=ax/n;fall.away.z=az/n;
    fall.phase='collapse';fall.flashed=fall.sealed=fall.broke=false;start('fall',p.x,p.y+2,p.z);planEnding(second);updateFall(0,second);view();
   }
  },
  // story.js: the witch's defeat counts for M08 only when her fall has played (Astra 0024: the quest
  // was done 33 ms after the blow, so a save then skipped the ending).
  // Only when her fall plays or is about to (the witch is down); otherwise the defeat counts at once.
  holdsDefeat(step){
   if(!isFightStep(step)||stage!==2||fall.done)return false;
   if(fall.phase!==null)return true;
   const foes=api.battle?.encounters;
   if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase===2&&foe.active&&foe.brain&&foe.brain.hp<=0)return true;}
   return false;
  },
  // story.js and main.js: once she is taken (M08 done), her resident does not come back.
  residentWanted(done){return !done&&!fall.done;},
  // Her own arms, for the hands that come out of the floor (elena-chapter-magic.js); null until they are cut or during the turn.
  get limbs(){const arms=fx?.arms;return arms&&arms.kind===null&&arms.limbs?.ready&&!arms.stale?arms.limbs:null;},
  // Trigger a mirror-floor shockwave (e.g., on parry / shield-push posture break) when domain is live.
  triggerDomainShockwave(pos=null,options=undefined){fx?.domain?.triggerShockwave?.(pos,options);},
  // Map left or the run stopped: nothing held, the camera back, blocks, frame and effects gone.
  resetCombat(){halfSaid=false;plea.reset();fx?.domain?.reset?.();},
  reset(){plea.reset();end(false);cut.done=false;cut.introDone=false;fall.phase=null;fall.done=false;fall.talking=false;fall.warmed=false;stage=0;halfSaid=false;anchor.foe=null;disposeEffects();frameDom?.dispose();frameDom=null;},
  dispose(){this.reset();},
  // The button while she gathers a great spell and there is a relic to speak of (story.js shows it), and what it does.
  get pleaPrompt(){return cut.active||!fightStep?null:plea.prompt;},
  plead(){return !cut.active&&fightStep&&plea.call();},
  // For tests and the studio: the cut's state and its pieces.
  parts(){return {cut,fx,omen};},
  inspect(){return {stage,cut:cut.active?{kind:cut.kind,time:+cut.time.toFixed(2),reveal:cut.revealAt,held:!!cut.held,shake:+cut.applied.toFixed(3)}:null,cutDone:cut.done,fall:fall.phase,fallDone:fall.done,halfSaid,effects:!!fx,plea:plea.inspect(),
   endingShot:fall.shot?Object.keys(ENDING_SHOTS).find(key=>ENDING_SHOTS[key]===fall.shot):null,
   ending:fall.phase==='collapse'?{clip:fall.end.clip,sweep:+fall.end.sweep.toFixed(3),gentle:fall.end.gentle}:null,
   domain:fx?.domain?.inspect?.()??null};},
 };
}
