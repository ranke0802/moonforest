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
import {createSaintFallPose} from './elena-fall-pose.js';
import {createElenaDomain,DOMAIN_CRACK_SECONDS} from './elena-domain.js';
import {playElenaSfx} from './elena-sfx.js';
import {reducedMotion} from './accessibility.js';

export const ELENA_FIGHT=Object.freeze({
 quest:'M08',step:'saint',map:'witch-cave',
 half:.5,pull:2.2,
 // The entrance (2026-12-04, user Option B): wide over-the-shoulder two-shot alongside the 2D portrait.
 // Speaker stands center-right facing the foreground listener on the far right, keeping the speaker's face
 // clear of both the left 2D portrait and the listener.
 intro:Object.freeze({burst:3,last:5,body:.78,heroEye:1.22,face:4.8,close:3.9,hero:4.7,side:.52,beta:1.38,shift:.82,stand:3.7,blend:.28}),
 // The turn, seconds from her fall (~7.7 s total): her limbs erupt over 2.7 s in a crimson-violet
 // vortex -> 0.28 s abyssal blackout + moonlight silhouette burst swaps cleanly into full 1:1 4.5 m
 // Mourning Witch (zero balloon scaling) -> 0.55 s still beat -> Mirror of Sorrow Domain Expansion.
 // climb (2026-12-22, user: the omen of the first road pays off here): the eyes open on her pale hand on the floor,
 // go up her slowly and stop at her face; only then the view opens and the domain bursts. The seconds before it are
 // quiet (hush). hand/face: seconds at which the climb starts and ends; look: seconds on her face.
 climb:Object.freeze({hand:.85,face:3.0,look:.75,near:Object.freeze([2.1,3.1]),turn:Object.freeze([.62,.10]),beta:Object.freeze([1.40,1.63])}),
 turn:Object.freeze({grow:Object.freeze([.3,3.0]),pulse:1.0,pulse2:2.1,blackout:3.18,flash:3.46,veilAt:4.5,veilCap:12.5,domainDelay:.55,retract:1.9,crane:3.2,frontBeta:1.54,near:.92,back:.12,line:.75,title:1.85,hold:4.6,cap:20}),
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
const clamp01=v=>v<0?0:v>1?1:v,ease=v=>{v=clamp01(v);return v*v*(3-2*v);};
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
const ENDING_SHOTS={SWORD,SAINT,HAND,PLEA,TEAR,REVEAL,PAIR,VIVIAN,CARRY,CLOTH,HESITATE,LOOK_BACK,DEPART,EMPTY};
const FALL_LINES=[SWORD,SAINT,HAND,PLEA],VIVIAN_LINES=[REVEAL,PAIR,VIVIAN],SHROUD_LINES=[CLOTH,HESITATE,LOOK_BACK];
// A held foe that keeps its last pose (the fallen witch: nothing of hers runs while the camera stays on her).
const still=()=>{};
// The framing's results, reused every frame: the distance her box needs, and the tan(fov/2) it needs at a distance.
const FIT={need:0,tan:0};
// The camera on `from`'s side of `to`, looking at it (ArcRotate alpha).
const alphaFrom=(from,to)=>Math.atan2(from.z-to.z,from.x-to.x);

export function createElenaFight({api,doc=globalThis.document,line,say,t=key=>key,onStage=()=>{},onCutEnd=()=>{},playScene=()=>Promise.resolve(),cancelScene=()=>{},introduced=()=>false,ground=()=>0,reduced=reducedMotion,makeVivian=createVivianVisual,savedPhase=()=>1,savePhase=()=>{}}){
 const F=ELENA_FIGHT;
 // camera/fov/target: the camera as the cut found it, put back by end().
 const cut={active:false,done:false,kind:null,time:0,revealAt:null,radius:null,limit:null,lower:null,beta:null,betaLimit:null,alpha:null,veil:null,veilOn:false,held:null,lineSaid:false,introShot:-1,
  focus:{x:0,y:0,z:0,snap:false},view:{x:0,y:0,z:0,snap:false},shot:{alpha:null,beta:null,radius:null,rate:1.5},shake:0,applied:0,at:{x:0,y:0,z:0},
  camera:null,fov:null,target:{x:0,y:0,z:0},aimed:false,
  pulsed:false,pulsed2:false,blackedOut:false,flashed:false,domainFired:false,titled:false,hushed:false,opened:false,climbOf:null,climbHead:null,climbHand:null,introLine:-1,introWho:null,introDone:false};
 // end: the opening turn about the falling witch (planEnding, updateEnding); halo holds her nodes only while the cut plays.
 const fall={revision:0,line:0,lineAt:0,shot:null,phase:null,done:false,at:{x:0,z:0},away:{x:0,z:1},summoned:null,talking:false,blocks:[],rift:{x:0,y:0,z:0},vivian:null,shroud:null,from:{x:0,z:0},to:{x:0,z:0},flashed:false,step2:false,
  staged:false,pose:null,posed:null,poseScene:null,reach:0,plea:0,altar:{x:0,z:-1},warmed:false,saint:{foe:null,x:0,y:0,z:0,sx:1,sy:1,sz:1},
  turnScale:{foe:null,sx:1,sy:1,sz:1,baseY:0},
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
 function applyTurnScale(foe,factor,liftY=0){
  const actor=foe?.actor;if(!actor?.scaling)return;
  const keep=fall.turnScale;
  if(keep.foe!==foe){restoreTurnScale();keep.foe=foe;keep.sx=actor.scaling.x;keep.sy=actor.scaling.y;keep.sz=actor.scaling.z;keep.baseY=actor.position?.y??0;}
  actor.scaling.x=keep.sx*factor;actor.scaling.y=keep.sy*factor;actor.scaling.z=keep.sz*factor;
  if(actor.position&&Number.isFinite(keep.baseY))actor.position.y=keep.baseY+liftY;
 }
 function restoreTurnScale(){
  const keep=fall.turnScale,actor=keep.foe?.actor;keep.foe=null;
  if(actor?.scaling&&!actor.isDisposed?.()){
   actor.scaling.x=keep.sx;actor.scaling.y=keep.sy;actor.scaling.z=keep.sz;
   if(actor.position&&Number.isFinite(keep.baseY))actor.position.y=keep.baseY;
  }
 }
 function put(visual,x,y,z,yaw,scale=1){if(!visual)return;visual.root?.scaling?.setAll?.(scale);visual.place(x,y,z,yaw);const at=visual.at??={};at.x=x;at.y=y;at.z=z;at.yaw=yaw;}
 let stage=0,halfSaid=false,fightStep=false,player=null,frameDom=null,fx=null,fxScene=null,fxReady=null,dropped=false;
 // Over a foe's head for story.js sayOver (it reads visual.position and visual.height).
 const anchor={foe:null,visual:{get position(){return anchor.foe?.actor?.position??null;},height:ELENA_SIZE.bodyHeight}};
 const over=(foe,height)=>{anchor.foe=foe;anchor.visual.height=height;return anchor;};
 const isFightStep=step=>step?.id===F.step&&step.kind==='elena';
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
  fx={arms:createTurnArms(scene),rift:createRift(scene),domain};
  return fx;
 }
 function disposeEffects(){if(fxReady)dropped=true;fx?.domain?.dispose();fx?.vivian?.dispose();fx?.shroud?.dispose();fx?.arms.dispose();fx?.rift.dispose();fx=null;fxScene=null;fxReady=null;}
 function setStage(next){if(next===2)savePhase(2);if(next!==stage){stage=next;onStage(stage);}}
 function hold(foe,pose){
  if(cut.held===foe)return;release();cut.held=foe;
  if(pose==='still'){foe.storyHold=still;return;}
  let clock=0;
  // The boss loop skips a held foe's own AI (BossBattle storyHold): the witch prays; the fallen
  // saint stays down at the end of her knock-down; at her entrance the saint stands in her idle.
  const lying=pose==='down',end=Math.max(0,(foe.brain?.durations?.Knock_Down??1.6)-.05);
  // One options object for this hold (the animators destructure it); only clipTime moves.
  const motion={clipTime:0,actionId:lying?'story-fall':'story-turn',loop:!lying};
  foe.storyHold=dt=>{
   clock+=dt;
   const clip=lying?'Knock_Down':foe.brain.idle;
   const dur=Math.max(.1,foe.animator?.durations?.[clip]??foe.brain?.durations?.[clip]??4);
   motion.clipTime=lying?end:(clock%dur);
   foe.animator?.transition?.(clip,motion);foe.animator?.update?.(dt);
  };
 }
 function release(){const foe=cut.held;cut.held=null;if(foe?.storyHold)foe.storyHold=null;}
 // Written only when it changes; the element goes when the cut ends (its fade is over by then).
 function veil(on){
  if(on===cut.veilOn)return;cut.veilOn=on;
  if(on&&!cut.veil&&doc?.createElement){const v=doc.createElement('div');v.className='v03-turn-veil';v.setAttribute('aria-hidden','true');doc.body?.append(v);cut.veil=v;void v.offsetWidth;}
  cut.veil?.classList.toggle('is-on',on);
 }
 function start(kind,x,y,z){
  const camera=api.world?.camera;
  cut.active=true;cut.kind=kind;cut.time=0;cut.revealAt=null;cut.hushed=false;cut.opened=false;cut.climbOf=null;cut.lineSaid=false;cut.pulsed=false;cut.pulsed2=false;cut.blackedOut=false;cut.flashed=false;cut.domainFired=false;cut.titled=false;cut.shake=0;
  if(kind==='turn')savePhase(2);
  cut.radius=camera?.radius??null;cut.limit=camera?.upperRadiusLimit??null;cut.lower=camera?.lowerRadiusLimit??null;cut.beta=camera?.beta??null;cut.betaLimit=camera?.upperBetaLimit??null;cut.alpha=camera?.alpha??null;
  cut.camera=camera??null;cut.fov=Number.isFinite(camera?.fov)?camera.fov:null;
  // At the default zoom the radius already sits at its upper limit (Astra 0023): the limits open for the cut
  // (close-ups, the crane back from the witch, a level look at a face; her fall: all of her, looked up at).
  const fallen=kind==='fall';
  if(camera&&cut.radius!==null){camera.upperRadiusLimit=Math.max(cut.limit??0,cut.radius+F.pull+.5,fallen||kind==='turn'?16:12);if(Number.isFinite(cut.lower))camera.lowerRadiusLimit=Math.min(cut.lower,2.2);if(Number.isFinite(cut.betaLimit))camera.upperBetaLimit=Math.max(cut.betaLimit,(fallen||kind==='turn')?Math.PI/2+F.ending.lookMax+.05:1.48);}
  cut.shot.alpha=null;cut.shot.beta=null;cut.shot.radius=null;cut.introShot=-1;
  const target=camera?.target;cut.aimed=Number.isFinite(target?.x)&&Number.isFinite(target?.y)&&Number.isFinite(target?.z);
  if(cut.aimed){cut.target.x=target.x;cut.target.y=target.y;cut.target.z=target.z;}
  cut.focus.x=target?.x??x;cut.focus.y=target?.y??y;cut.focus.z=target?.z??z;cut.focus.snap=false;cut.veilOn=false;cut.at.x=x;cut.at.y=y;cut.at.z=z;
  api.input?.setSuspended?.(true);frame().bars(true);
  if(kind==='fall'){
   fall.revision++;fall.shot=null;
   if(doc?.documentElement)doc.documentElement.dataset.elenaEnding='';
   frame().ending?.(t('opening.skip'),skipFall);
  }
 }
 // complete: the cut played to its end (a reset or a stop is not: nothing is counted then, Astra 0026).
 function end(complete=false){
  if(!cut.active)return;
  const kind=cut.kind;cut.active=false;cut.kind=null;release();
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
  unshrink();restoreTurnScale();unpose();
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
 // The camera eases toward the shot (alpha, beta, radius; null leaves that one).
 function aim(alpha,beta,radius,rate=1.5){cut.shot.alpha=alpha;cut.shot.beta=beta;cut.shot.radius=radius;cut.shot.rate=rate;}
 function steer(dt){
  const camera=api.world?.camera;if(!camera)return;const k=1-Math.exp(-cut.shot.rate*dt);
  if(cut.shot.alpha!==null&&Number.isFinite(camera.alpha))camera.alpha+=wrap(cut.shot.alpha-camera.alpha)*k;
  if(cut.shot.beta!==null&&Number.isFinite(camera.beta))camera.beta+=(cut.shot.beta-camera.beta)*k;
  if(cut.shot.radius!==null&&Number.isFinite(camera.radius))camera.radius+=(cut.shot.radius-camera.radius)*k;
 }
 // What the camera is given: the focus, shaken (not with reduced motion).
 function view(){
  const v=cut.view,f=cut.focus,a=reduced()===true?0:cut.shake,s=cut.time;cut.applied=a;
  v.x=f.x+Math.sin(s*37)*a;v.y=f.y+Math.sin(s*29+1)*a*.6;v.z=f.z+Math.cos(s*31)*a;v.snap=f.snap;v.lowSubject=cut.kind==='fall'&&!!fall.shot;f.snap=false;
 }
 // A point on the ground seen from above, its view centre moved toward the camera (fallLead).
 function framed(dt,x,y,z,snap=false){
  const a=api.world?.camera?.alpha??0,lx=x+Math.cos(a)*F.fallLead,lz=z+Math.sin(a)*F.fallLead;
  if(snap)jump(lx,y,lz);else look(dt,lx,y,lz);
 }
 function look(dt,x,y,z,rate=4){const f=cut.focus,k=1-Math.exp(-rate*dt);f.x+=(x-f.x)*k;f.y+=(y-f.y)*k;f.z+=(z-f.z)*k;}
 function jump(x,y,z){const f=cut.focus;f.x=x;f.y=y;f.z=z;f.snap=true;}
 // From her hand on the floor up to her face. The joints are looked up once per cut.
 function climb(witch,k,floor,yaw,first){
  const C=F.climb,camera=cut.camera;if(!camera)return false;
  if(cut.climbOf!==witch){cut.climbOf=witch;const nodes=witch.asset?.transformNodes??[],find=re=>nodes.find(node=>re.test(node.name));cut.climbHead=find(/(^|[:._ ])Head$/i)??find(/head/i)??null;cut.climbHand=find(/FrontHand[._]?R|MidHand[._]?R|RightHand$/i)??null;}
  const p=witch.actor.position,head=cut.climbHead?.getAbsolutePosition?.(),hand=cut.climbHand?.getAbsolutePosition?.(),fx=Math.sin(yaw),fz=Math.cos(yaw);
  const hx=hand?.x??p.x+fx*1.1,hz=hand?.z??p.z+fz*1.1,hy=Math.max(floor+.32,Math.min(floor+.8,hand?.y??floor+.4)),tx=head?.x??p.x,tz=head?.z??p.z,ty=head?.y??floor+3.4;
  const u=ease((k-C.hand)/(C.face-C.hand)),mix=(a,b)=>a+(b-a)*u,alpha=Math.PI/2-yaw+mix(C.turn[0],C.turn[1]),beta=mix(C.beta[0],C.beta[1]),want=mix(C.near[0],C.near[1])-(k>C.face?.25*ease((k-C.face)/C.look):.18*Math.min(1,k/C.hand));
  // A little forward of the body on the way up, so the eye follows her front.
  const swell=Math.sin(Math.PI*u)*.35,x=mix(hx,tx)+fx*swell,y=mix(hy,ty),z=mix(hz,tz)+fz*swell;
  if(first)jump(x,y,z);else{const f=cut.focus;f.x=x;f.y=y;f.z=z;}
  camera.alpha=alpha;camera.beta=beta;camera.radius=Math.min(want,room(cut.focus,alpha,beta,want));camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0;
  return true;
 }
 function findSaint(){const foes=api.battle?.encounters;if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase!==2&&foe.active&&foe.brain)return foe;}return null;}
 // ── the entrance ───────────────────────────────────────────────────────────────────────────
 // Wide over-the-shoulder two-shot per speaker (2026-12-04, user Option B): keeps both Elena and the hero
 // in the 3D frame clear of the left 2D portrait, with the speaker's face unobstructed in center-right and
 // the listener in the far-right foreground.
 function updateIntro(dt,first){
  common(dt);const I=F.intro,p=first?.actor?.position??cut.at,hero=player?.position,camera=cut.camera;
  if(first&&first.brain?.hp>0)hold(first,'idle');
  const mine=cut.introWho==='나'&&!!hero,burst=!mine&&cut.introLine===I.burst,key=mine?1:burst?2:0;
  const baseAlpha=mine?alphaFrom(p,hero):(hero?alphaFrom(hero,p):(cut.alpha??0));
  // +I.side places the listener on screen-right foreground and the speaker in center-right facing them.
  const alpha=baseAlpha+I.side;
  const gap=hero?Math.hypot(hero.x-p.x,hero.z-p.z):I.stand;
  const baseWant=mine?I.hero:burst?I.close:I.face;
  const want=Math.min(6,Math.max(baseWant,gap*1.12+(burst?.4:.95)));
  const shift=I.shift*(want/I.face);
  // Screen left is (-sin alpha, cos alpha): moving the focus left pushes both actors right of the 2D portrait.
  const sx=-Math.sin(alpha)*shift,sz=Math.cos(alpha)*shift;
  const sp=mine?hero:p,ls=mine?p:(hero??p),b=burst?I.blend*.45:I.blend;
  const fx=sp.x+(ls.x-sp.x)*b+sx,fz=sp.z+(ls.z-sp.z)*b+sz;
  const fy=mine?(hero.y??0)+I.heroEye:(p.y??0)+ELENA_SIZE.bodyHeight*I.body;
  if(cut.introShot!==key){cut.introShot=key;jump(fx,fy,fz);}else look(dt,fx,fy,fz,6);
  if(camera){
   camera.alpha=alpha;camera.beta=I.beta;camera.radius=Math.min(want,room(cut.focus,alpha,I.beta,want));
   camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;
  }
 }
 // ── the turn (abyssal blackout -> moonlight silhouette reveal -> full 1:1 4.5 m Witch + Domain) ─
 function updateTurn(dt,first,second){
  common(dt);const T=F.turn,now=cut.time,made=effects(),arms=made?.arms,rift=made?.rift;
  if(second?.brain?.hp>0)hold(second,'pray');
  const witch=cut.held;
  if(!witch){
   const sp=first?.actor?.position;
   if(sp){cut.at.x=sp.x;cut.at.y=fall.turnScale.foe===first?fall.turnScale.baseY:(sp.y??0);cut.at.z=sp.z;}
   const yaw=first?.actor?.rotation?.y??0;
   // Staged metamorphosis without cartoon balloon scaling: sorrow seal gathers, her own limbs erupt
   // in 1:1 anatomical scale, then a sharp 0.28 s blackout + moonlight flash reveals the full 4.5 m Witch.
   const gather=ease(clamp01(now/.85));
   const grow=clamp01((now-T.grow[0])/(T.grow[1]-T.grow[0])),eg=ease(grow);
   const surge=ease(clamp01((now-T.grow[1])/Math.max(.18,T.flash-T.grow[1])));
   const climax=now>T.grow[1]?.05*Math.sin((now-T.grow[1])*12):0;
   const lift=.22*ease(clamp01((now-.45)/2.4))+.06*surge;
   if(first)applyTurnScale(first,1,lift);
   arms?.update(cut.at.x,cut.at.y+lift*.45,cut.at.z,.95+.55*eg+climax,grow,now,yaw);
   rift?.setPillar?.(cut.at.x,cut.at.y,cut.at.z,Math.min(1,gather*.55+eg*.45+surge*.3),{
    height:2.4+eg*2.2+surge*1.6,radius:1.0+eg*.75+surge*.4,glow:1.15+.75*surge,time:now,crimson:true,seal:true,
   });
   const camRad=now<1.0?(4.5-1.15*gather):(3.35+1.85*eg+.65*surge);
   const camBeta=1.44-.14*eg-.04*surge;
   look(dt,cut.at.x,cut.at.y+1.05+lift*.75+.2*eg,cut.at.z,4.8);
   aim((cut.alpha??0)+.26*now,camBeta,camRad,1.9);
   cut.shake=Math.max(cut.shake,.022+.095*ease(clamp01(now/T.flash))+(now>=T.grow[1]?.065:0));
   if(!cut.pulsed&&now>=T.pulse){cut.pulsed=true;frame().flash('#6a0716',.36,640);playElenaSfx(api.playSound,'turnGather',{position:cut.at});}
   if(!cut.pulsed2&&now>=T.pulse2){cut.pulsed2=true;frame().flash('#8f0a28',.46,660);cut.shake=Math.max(cut.shake,.13);playElenaSfx(api.playSound,'turnPulse',{position:cut.at});}
   // Crisp 0.28 s abyssal blackout right before the moonlight swap hides the 1P->2P silhouette cut.
   if(!cut.blackedOut&&now>=T.blackout){cut.blackedOut=true;frame().flash('#07020e',.95,340);cut.shake=Math.max(cut.shake,.17);}
   if(!cut.flashed&&now>=T.flash){cut.flashed=true;frame().flash('#d9cfe6',.62,420);cut.shake=.26;playElenaSfx(api.playSound,'turnReveal',{position:cut.at});}
   // The witch late: dark veil only if asset preparation is still pending past the flash.
   if(now>=T.veilAt)veil(true);
   if(now>=T.veilCap){end(true);setStage(2);}
  }else{
   const reveal=cut.revealAt===null;
   if(reveal){
    restoreTurnScale();
    cut.revealAt=now;veil(false);cut.shake=Math.max(cut.shake,.16);
    if(!cut.flashed){cut.flashed=true;frame().flash('#d9cfe6',.62,420);playElenaSfx(api.playSound,'turnReveal',{position:witch.actor?.position??cut.at});}
   }
   const k=now-cut.revealAt,p=witch.actor.position,yaw=witch.actor.rotation?.y??0;
   // Full 1:1 4.5 m silhouette immediately on reveal (zero 0.52->1.0 balloon scaling).
   const baseY=Number.isFinite(p?.y)?p.y:ground(p.x,p.z);
   // Her hand, her body, her face (climb); then the still beat and the Mirror of Sorrow.
   const C=F.climb,climbing=reduced()!==true&&k<C.face+C.look,after=reduced()===true?k:k-C.face-C.look;
   if(!cut.hushed){cut.hushed=true;api.hush?.(C.face+C.look+T.domainDelay-.2);}
   if(!cut.domainFired&&after>=T.domainDelay){
    cut.domainFired=true;
    made?.domain?.expand?.(p);
    playElenaSfx(api.playSound,'domainOpen',{position:p});
    cut.shake=Math.max(cut.shake,.14);
   }
   arms?.update(p.x,baseY,p.z,1.45,clamp01(1-k/T.retract),now,yaw);
   // The light dies down quickly: it used to stand before her at full strength and burn her out white.
   rift?.setPillar?.(p.x,baseY,p.z,clamp01(1-k/.8)*.42,{
    height:5.2,radius:2.1+ease(clamp01(k/1.2))*.9,glow:.7,time:now,crimson:true,seal:true,
   });
   if(reveal){fall.end.floor=baseY;haloOf(witch);}
   if(climbing&&climb(witch,k,baseY,yaw,reveal)){/* up her body */}
   else{const open=!cut.opened;cut.opened=true;wholeBody(dt,witch,Math.PI/2-(witch.actor.rotation?.y??0),T.frontBeta,open,T.near+T.back*ease(clamp01(after/T.crane)));}
   aim(null,null,null);
   if(!cut.lineSaid&&after>=T.line){cut.lineSaid=true;say(over(witch,MOURNING_SIZE.bodyHeight),line('elena-turn',0),3);}
   if(!cut.titled&&after>=T.title){cut.titled=true;frame().title(t('cine.witch'),t('cine.elena'));}
   if(after>=T.hold){end(true);setStage(2);return;}
  }
  if(cut.active){
   made?.domain?.update?.(dt,{player,boss:second??first});
   steer(dt);if(now>=T.cap){end(true);setStage(2);}
  }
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
 function wholeBody(dt,witch,alpha,beta,snap,scale){
  const E=F.ending,camera=cut.camera;if(!camera||!bodyBox(witch))return;
  const b=fall.end.box,o=cut.focus,cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,cz=(b.z0+b.z1)/2;
  if(snap)jump(cx,cy,cz);else look(dt,cx,cy,cz,5);
  const aspect=camera.getEngine?.()?.getAspectRatio?.(camera),wide=Number.isFinite(aspect)&&aspect>0?aspect:16/9;
  const lens=Math.max(cut.fov??0,E.fov),tan=Math.tan(lens/2),want=fit(o,alpha,beta,tan,wide,0).need*scale,r=Math.min(want,room(o,alpha,beta,want));
  camera.alpha=alpha;camera.beta=beta;camera.radius=r;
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
  else if(phase==='vanish')shot=DEPART;
  else if(phase==='elena-gone'||phase==='over')shot=EMPTY;
  if(!shot)return;
  // The last shot is along the line to the altar; the rest along the stage's.
  const a=shot===EMPTY?fall.altar:fall.away,at=fall.at,gentle=fall.end.gentle;
  const elapsed=fall.talking?cut.time-fall.lineAt:cut.time;
  const u=gentle?0:ease(elapsed/(shot===REVEAL?1.75:1.5));
  const x=at.x+a.x*shot.along-a.z*shot.side,z=at.z+a.z*shot.along+a.x*shot.side;
  let y=floor+shot.y;
  if(shot===REVEAL)y+=(gentle||phase==='elena-vivian'?1:u)*.66;
  const alpha=Math.atan2(-a.z,-a.x)+shot.angle;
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
  fall.pose=typeof saint.actor.getDescendants==='function'?createSaintFallPose(saint.actor):null;fall.reach=0;fall.plea=0;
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
    if(now>=F.shroud.talk){if(fall.shroud)setVisualVisibility(fall.shroud,1);rift?.setPillar?.(sx,sy,sz,0);talk('elena-shroud','vanish');}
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
   return fxReady=Promise.all([made.arms.prepare(),made.rift.prepare(),made.domain?.prepare?.(),made.vivian.settled,shroudReady]).then(()=>true,()=>false);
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
   start('intro',p.x,p.y??0,p.z);cut.introLine=-1;cut.introWho=null;hold(first,'idle');updateIntro(0,first);view();
   return true;
  },
  // dialogue.js onLine: each line of the entrance sets its shot; her outburst shakes and flashes red.
  line(index,said){
   if(cut.kind==='fall'){
    fall.line=index;fall.lineAt=cut.time;
    if(fall.phase==='elena-shroud'&&index===2&&fall.vivian){
     const at=fall.vivian.at,hero=player?.position;
     if(at&&hero)put(fall.vivian,at.x,at.y,at.z,Math.atan2(hero.x-at.x,hero.z-at.z));
     fall.vivian.play?.('Hand_on_Hip_Gesture');
    }
    return;
   }
   if(cut.kind!=='intro')return;
   cut.introLine=index;cut.introWho=said?.who??null;
   if(index===F.intro.burst){cut.shake=.22;frame().flash('#7a0a1c',.45,520);}
  },
  // The entrance talk closed: the title, then the fight (played false: cut short, nothing shown).
  endIntro(played=true){
   if(cut.kind!=='intro')return;
   end(played!==false);if(played!==false)frame().title(t('cine.saint'),t('cine.elena'));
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
    effects()?.arms.feed(api.battle?.mourningModels);
   }
   if(first&&stage===1){
    const hp=first.brain.hp;
    if(!halfSaid&&hp>0&&hp<=first.brain.maxHp*F.half){halfSaid=true;say(over(first,ELENA_SIZE.bodyHeight),line('elena-half',0),2.6);}
    if(hp<=0&&!cut.done&&first.risesAgain===true&&typeof first.onTransform==='function'){
     // The swap waits for the arms (EncounterElena transformDelay).
     first.transformDelay=F.turn.flash;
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
    fall.phase='collapse';fall.flashed=false;start('fall',p.x,p.y+2,p.z);planEnding(second);updateFall(0,second);view();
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
  resetCombat(){halfSaid=false;fx?.domain?.reset?.();},
  reset(){end(false);cut.done=false;cut.introDone=false;fall.phase=null;fall.done=false;fall.talking=false;fall.warmed=false;stage=0;halfSaid=false;anchor.foe=null;disposeEffects();frameDom?.dispose();frameDom=null;},
  dispose(){this.reset();},
  inspect(){return {stage,cut:cut.active?{kind:cut.kind,time:+cut.time.toFixed(2),reveal:cut.revealAt,held:!!cut.held,shake:+cut.applied.toFixed(3)}:null,cutDone:cut.done,fall:fall.phase,fallDone:fall.done,halfSaid,effects:!!fx,
   endingShot:fall.shot?Object.keys(ENDING_SHOTS).find(key=>ENDING_SHOTS[key]===fall.shot):null,
   ending:fall.phase==='collapse'?{clip:fall.end.clip,sweep:+fall.end.sweep.toFixed(3),gentle:fall.end.gentle}:null,
   domain:fx?.domain?.inspect?.()??null};},
 };
}
