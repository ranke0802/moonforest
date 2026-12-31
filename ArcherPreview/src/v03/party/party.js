// Party play of chapter 2 (0.4, user 2026-12-22): Elena and Joachim both stand in the world; the player chooses which
// one to be, the other fights beside them.
//
// The warrior's controller stays the only one that moves, dodges, is hit and swings: it carries whoever is played.
// Her own model is hidden and the companion's body follows it.
//  - Joachim takes her pose bone by bone (party-rig.js): the guards, cuts and binds of the longsword are the ones
//    Baltan taught them both. Her blade and scabbard stay visible in his hands and at his hip.
//  - Elena plays her own clips and casts light instead of the blade (party-magic.js); what she has no clip for (a roll,
//    a fall, a blow taken) is the warrior's motion on her body.
// The one not played is an ally (party-ally.js) with a place of its own; changing hands swaps the two places.
//
// Lifetime: bodies and light belong to one player model (one map visit); a new one rebuilds them behind the arrival
// cover (prepare()). Nothing runs while the chapter has no party. No allocation in the frame path.
import {setLeathers} from '../riding-saddle.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {t} from '../i18n.js';
import {ALLY,createAlly} from './party-ally.js';
import {createDuelist,foeBody} from './party-duelist.js';
import {createPartyFencer} from './party-fencer.js';
import {createPartyBody} from './party-body.js';
import {ELENA_PACE,HER_FALL,elenaMotionOn,neckTo,throwOf} from '../elena-motion.js';
import {SKIRT_PACE,stepRate} from '../step-rate.js';
import {createPartyHud} from './party-hud.js';
import {createPartyMagic,strikeFoe} from './party-magic.js';
import {loadStrokes} from './party-strokes.js';
import {openSpot} from './party-ground.js';
import {PASSIVE_HEALTH_REGEN} from '../../passive-health-regen.js';
import {V2_STAMINA_MAX,V2_STAMINA_REGEN} from '../../warrior-v2.js';
import {SWORD_SADDLE,SWORD_SEAT,createPartySword,wornSeat} from './party-sword.js';
import {allyBolt,allyCut,allySwing,lightBolt,lightLance,lightRain} from '../strike-power.js';
import {POSES,createActorPose,layBody} from './party-poses.js';
import {createPartyMount} from './party-mount.js';
import {createKills} from './party-kills.js';
import {createHands,handsAsWere} from './party-blow.js';
import {canStrike} from '../../foe-seen.js';
import {isLowMeleeTarget} from '../../player-melee-aim.js';
import {WHISTLE,createClimber} from './party-climb.js';
import {prepareSwordPrograms} from '../sword-programs.js';

export const PARTY=Object.freeze({
 // dark: the body she has once Vivian has taken her in (chapter 2 from E32).
 elena:Object.freeze({cast:'apprentice-elena',dark:'fallen-elena',height:1.60,style:'light'}),
 joachim:Object.freeze({cast:'joachim',height:1.80,style:'blade'}),
});
export const CAST=Object.freeze({
 // clip, from: where the throw starts, at: when the light leaves the hand, end; rate.
 quick:Object.freeze({clip:'mage_soell_cast_6',from:.60,at:.90,end:1.42,rate:1.75,stamina:6}),
 charge:Object.freeze({clip:'mage_soell_cast_3',from:.40,hold:.72,rate:1.5}),
 lance:Object.freeze({clip:'mage_soell_cast_3',from:.72,at:1.03,end:1.62,rate:1.5,stamina:20}),
 heal:Object.freeze({clip:'mage_soell_cast',from:.34,at:.75,end:1.30,rate:1.45,wait:12}),
 // F held (user 2026-12-22): stamina comes back twice as fast for a while.
 bless:Object.freeze({clip:'mage_soell_cast',from:.20,at:.80,end:1.45,rate:1.05,wait:24,seconds:90,circle:4.5,stamina:2}),
 hold:.42,skillHold:.40,reach:15,heal_:.26,
});
const TURN=Math.PI/180;
// Two on one horse (user 2026-12-22): he sits in front with the reins, she behind with her hands at his waist. Measured
// with scripts/check-penetration.js, standing, walking and galloping. Measure again before changing.
// raise: her seat pressed 2 cm into the horse's back, no more and no air under it.
// sit: her thighs go forward round the horse and past his hips, the shins down its sides (user 2026-12-23: the skirt shows the line of the
// thigh; until then they stood straight out to both sides): 2 cm of air to the horse and 3 to him, in a gallop too.
// wrap, drop, curl: her palms lie against his sides and her fingers close on them (until then her flat hands stood in the air beside him).
export const PILLION=Object.freeze({behind:.37,raise:-.03,sit:Object.freeze({out:52*TURN,down:25*TURN,shinOut:20*TURN,shinBack:10*TURN,toe:.30}),limp:.70,lean:.05,hold:Object.freeze({out:.20,up:-.20,fwd:.22,wrap:.5,drop:.2,curl:.42})});
// Metres a second her walk covers when it is played backwards at its own speed: the steps are shorter than forward.
const BACKWARD=1.3;
// Elena alone in the saddle: her own seat, and the irons hung as much shorter as her legs are (metres up and out).
export const LADY=Object.freeze({irons:true,sit:Object.freeze({out:58*TURN,down:27*TURN,shinOut:18*TURN,shinBack:12*TURN,toe:.12}),leathers:Object.freeze({up:.083,out:.036})});
const FRONT=Object.freeze({irons:true}),CUT=Object.freeze({cut:true}),BUSY=Object.freeze({still:false}),STEPS=Object.freeze({rate:.9,share:.42});
const BASE=(()=>{try{return import.meta.env.BASE_URL??'./';}catch{return './';}})();
// What the warrior does that a caster has no clip for.
const BORROWED=/^(dodge|jump|air|land|plunge|fall|hit|stagger|knock|down|dead|death|groggy|grab|captured)/i;
// A change of hands in a fight does what he says at the palisade (user 2026-12-26: "힘들면 교대라고 말하면 옆 사람이 이유를 묻지 않고 바로
// 앞에 섭니다"): the other steps in between the one who called and the foe, meets what comes in that moment, and the one who called goes
// back behind them and gets their breath (party-ally.js rest). ?swap=old: the two change places, as until then.
// wait, fight: seconds until the next one, nobody near and with a foe within `near` metres. cover: seconds a blow is met. reach: metres
// from the foe's body they stand; ahead: how far before the caller at most. walk: from further than this they come as light, not on foot.
// quick, perMetre: seconds of the step in. bows: metres the way bends aside to go round whoever stands on it.
export const SWAP=Object.freeze({wait:.7,fight:4,near:9,cover:.9,reach:1.05,ahead:2,behind:.95,walk:6,quick:.13,perMetre:.02,bows:Object.freeze([0,.9,-.9,1.7,-1.7]),guard:'ochs_right'});
const swapAsWas=()=>globalThis.moonforestSwapOld??/[?&]swap=old\b/.test(globalThis.location?.search??'');
// ?lance=old: the one spear that went through them, as until 2026-12-26.
const lanceAsWas=()=>globalThis.moonforestLanceOld??/[?&]lance=old\b/.test(globalThis.location?.search??'');
const SHADE=.56,KEEP=/oathblade|longsword|scabbard|sword/i;
// Whom Joachim looks at (user 2026-12-23: "요아힘은 성녀 근처에 있을 때 항상 성녀를 봤으면 함. 적이 나타나지 않는다면"): Elena while she is near,
// a foe as soon as one is. Standing he keeps his eyes on her and turns to her (party-ally.js regard); on the way he looks where he goes and
// over to her again and again. near, foe: metres; straight: radians aside within which she is on his way anyway; run, back: no glance
// further round than this at a run, played; ahead, glance: seconds, spread added at random.
export const SIGHT=Object.freeze({near:9,foe:11,straight:.55,run:1.0,back:1.75,ahead:1.3,aheadMore:1.5,glance:1.1,glanceMore:.8,eyes:.05,foeUp:.62});
// Her steps cover the ground she goes (elena-motion.js); without that, and for him, as before.
const STEPS_AS_WERE=Object.freeze({least:.8}),HER_STEPS=Object.freeze({...ELENA_PACE,least:.6}),stepsOf=id=>id==='elena'&&elenaMotionOn()?HER_STEPS:STEPS_AS_WERE;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};

// The two of them, elbow to elbow: room, metres between them; rate, busy: how fast he makes it (metres a second), and in the middle of a blow.
const ELBOW=Object.freeze({room:.68,rate:5.4,busy:1.8});
export function createParty({api,doc,root,game=()=>null,combat={},sound=()=>{},bodies:makeBody=createPartyBody,magic:makeMagic=createPartyMagic,strokes:getStrokes=loadStrokes,programs:makePrograms=prepareSwordPrograms,sword:makeSword=createPartySword,fencer:makeFencer=createPartyFencer,onEvent=()=>{},played=null,tally=null}){
 const world=()=>api.world,battle=()=>api.battle,hero=()=>api.getPlayer?.()??null,controller=()=>api.getController?.()??null;
 let wanted=null,members=[],active=null,dark=false,owner=null,scene=null,job=null,turn=0,built=0,visit=0,again=0,fails=0,disposed=false,shownHero=true,fresh=null,bladeAsked=false;
 let magic=null,hud=null,strokes=null,sword=null,ally=null,allyId=null,swapWait=0,swapSpan=0,collectIn=0,playing=false,striking=false,raining=null;
 const bodies=new Map(),health=new Map(),breath=new Map(),hidden=[];
 let tied=true,patients=null,sent=null,casting=null,press=null,gather=false,healWait=0,blessWait=0,blessed=0,skill=null,circles=[],queued=false,holding=0,lastX=0,lastZ=0,pace=0,ahead=1,allyStroke=null,strokeAt=0,post=null,met=true,observer=null,drawDt=0,fencer=null,duelist=null,fencing=false,pillion=false,cutId=-1;
 // What the story asks besides who is there: roster.swap false keeps the played one; ghost: a companion who is gone (a
 // picture without light; ghostAt: where he lies); call: someone who can be called and does not stand here. stageAct:
 // party/stage-director.js draws both bodies. numb 0..1: his last fight. performing: one clip of its own (a herb pulled).
 let rival=null,lying=null,mayswap=true,ghost=null,ghostAt=null,call=null,stageAct=null,numb=0,performing=null,acting=null,veiled=false;const soon={id:null,heavy:true,seconds:0},slowed={x:0,y:0,run:false};
 // roster.place: where the one who is not played waits until the leader comes near ({x,z,yaw?,map}). Until they have met
 // he is there and nowhere else: not at her side after a load, a trip or another map (0.4, 2026-12-23).
 const waiting=()=>post!==null&&!met,atPost=()=>waiting()&&(!post.map||post.map===world()?.mapId);
 const face={members:null,active:null,shown:false,heals:false,fresh:null,ghost:null,call:null,swap:true}; // the HUD's row, rewritten each frame
 const struck={id:-1,set:new Set()},aim=new Vector3(),vfx=()=>world()?.v03?.bossSkillVfx??null;
 const leader={x:0,z:0,yaw:0,hurt:0},beforeAlly={x:0,z:0},hand={x:0,y:0,z:0},here={x:0,y:0,z:0};
 const on=()=>members.length>0;
 // How their blows act on a foe (party-blow.js): while the chapter's two fight, not at the title and not for Rika.
 const hands=createHands();function grip(){const combat=battle()?.combat;if(combat)combat.hands=on()&&!deaf&&!disposed&&!handsAsWere()?hands:null;}
 const kills=createKills({foes:()=>battle()?.encounters??null,active:()=>active,store:tally});
 const casterNow=()=>on()&&PARTY[active]?.style==='light';
 const heightAt=(x,z)=>world()?.terrain?.heightAt?.(x,z)??0;
 const carrier=()=>hero()?.metadata?.saddleOffset??hero();
 const heading=()=>(hero()?.rotation.y??0)-(api.forwardYaw?.()??0);

 // ---- the warrior's own model steps out of sight ----
 function collect(){
  const actor=hero();if(!actor)return;const keep=active==='joachim'&&!stageAct&&!climbing();
  for(const mesh of actor.getChildMeshes?.(false)??[]){
   if(!mesh.getTotalVertices?.()||bodyOwns(mesh))continue;
   let node=mesh,held=false;if(keep)for(;node&&node!==actor;node=node.parent)if(KEEP.test(node.name)&&!/shield/i.test(node.name)){held=true;break;}
   const row=hidden.find(item=>item.mesh===mesh);
   if(held){if(row){mesh.isVisible=row.was;hidden.splice(hidden.indexOf(row),1);}continue;}
   if(!row)hidden.push({mesh,was:mesh.isVisible});
  }
 }
 const bodyOwns=mesh=>{for(const body of bodies.values())if(body.root&&mesh.isDescendantOf?.(body.root))return true;return false;};
 function hideHero(){for(const row of hidden)if(!row.mesh.isDisposed?.()&&row.mesh.isVisible){row.was=true;row.mesh.isVisible=false;}shownHero=false;}
 function showHero(){for(const row of hidden)if(!row.mesh.isDisposed?.())row.mesh.isVisible=row.was;hidden.length=0;shownHero=true;}

 // ---- bodies ----
 function release(){
  for(const one of climbers.values())one.dispose();climbers.clear();
  job=null;owner=null;visit++;settling=0;dash.t=0;lower();if(sent){sent=null;healWait=0;}if(observer){scene?.onBeforeRenderObservable?.remove(observer);observer=null;}endCast();magic?.reset();magic?.dispose();magic=null;
  sword?.dispose();sword=null;fencer?.dispose();fencer=null;duelist=null;fencing=false;bladeAsked=false;pillion=false;dropCircles();for(const body of bodies.values())body.dispose();bodies.clear();ally=null;allyId=null;allyStroke=null;lying=null;struck.id=-1;struck.set.clear();both.length=0;around.foes=null;
  if(!shownHero)showHero();
 }
 function wants(){return wanted&&!disposed;}
 // Everyone this visit needs a body for: who is there, who is gone, and who joins later in the act (roster.soon).
 const everyone=()=>[...new Set([...wanted.members,...wanted.soon,...(ghost?[ghost]:[])])];
 // The hidden fencer and recorded strokes are only ever used when Joachim fights as the companion (ally), never on the title where he is played with swap off.
 const wantsAllyBlade=()=>everyone().includes('joachim')&&(active!=='joachim'||mayswap);
 const lacking=()=>everyone().some(id=>!bodies.has(id))||(wantsAllyBlade()&&!bladeAsked);
 // current(): this is still the visit the build was asked for (the roster may turn dark while the bodies are on their way).
 async function build(sceneNow,current){
  const need=everyone().filter(id=>!bodies.has(id));
  const needBlade=wantsAllyBlade()&&!bladeAsked;if(needBlade)bladeAsked=true;
  magic??=makeMagic({scene:sceneNow,encounters:foesNow,navigation:()=>world()?.navigation,ground:heightAt,warned:()=>world()?.v03?.warningUp===true,onHit:(foe,blow)=>{if(casterNow())ally?.assist(foe);return blowOf(foe,blow,'elena');},onSound:(kind,small)=>kind==='ray'?sound(dark?'v04_dark_bolt':'v04_light_bolt',{volume:.62,rate:1.16+(small%3)*.07+Math.random()*.06}):kind==='prick'&&!small?undefined:sound('v04_light_burst',{volume:kind==='burst-heavy'?1.3:small?.6:1,rate:kind==='burst-heavy'?.92:.98+Math.random()*.08})});
  // Those a build that was given up had already asked for are waited for too.
  await Promise.all([...bodies.values()].filter(body=>!body.ready).map(body=>body.load()).concat(need.map(async id=>{
   const spec=PARTY[id],body=makeBody({world:world(),id:dark&&spec.dark||spec.cast,height:spec.height});bodies.set(id,body);if(id==='joachim')body.tie?.(tied);
   try{await body.load();}catch(error){if(bodies.get(id)===body){bodies.delete(id);body.dispose();}throw error;}
  }),needBlade?[getStrokes().then(found=>{strokes=found;}),
   // The longsword he fences with beside the player: the duel's own, on a skeleton nobody sees.
   Promise.resolve(makeFencer({scene:sceneNow,home:world()?.warriorScabbard?.swordHomeInfo??null,base:new URL(BASE+'assets/',doc.defaultView?.location?.href??'http://localhost/'),isCurrent:current,trails:()=>api.swordTrails?.()!==false}))
    .then(made=>{if(!current()){made?.dispose();return;}fencer=made;duelist=made?createDuelist({low:isLowMeleeTarget}):null;}).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] fencer unavailable',error);})]:[]));
 }
 // His sword's programs, whoever is played and whatever the shadows do later (sword-programs.js). A failure leaves them to the first drawing.
 async function warmSword(current,{currentShadowOnly=false}={}){
  const worn=world()?.warriorScabbard;await worn?.ready;if(!current())return;await ownSheath();if(!current())return;await api.wornReady?.();/* the blade in his hand is the one that is worn, or its copy: with its painting */if(!current())return;const roots=[hero()?.getDescendants?.(false).find(node=>node.name==='Golden_Oathblade'),worn?.scabbardAnchor,worn?.beltHarnessMesh].filter(Boolean);
  try{await makePrograms(new Set(roots.flatMap(node=>[node,...node.getDescendants(false)])),{current,currentShadowOnly});}catch(error){if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] sword programs',error);}
 }
 // Both bodies stand ready (models, programs, light); joined by the arrival cover.
 function prepare(){
  if(!wants())return Promise.resolve(false);
  const actor=hero(),sceneNow=world()?.scene;if(!actor||!sceneNow||sceneNow.isDisposed)return Promise.resolve(false);
  // A build that failed (somebody's model took too long on a slow machine) is taken up where it stopped: whoever stands there stays. Until
  // 2026-12-23 everybody went and was made anew, and Elena was gone in the middle of her arrival because Joachim, still to come, was late.
  if(owner===actor&&scene===sceneNow)return job??grow();
  release();owner=actor;scene=sceneNow;
  // Last of all layers: the frame's own animations and the warrior's pose are complete by now.
  watch();return grow();
 }
 // Builds who is still missing; whoever stands ready stays (someone joins in the middle of a raid).
 // A build given up for a newer visit leaves that one alone: both belong to the same actor (light, then dark).
 function grow(){
  const mine=visit,now=++turn,current=()=>visit===mine&&!disposed;
  return job=Promise.all([job,build(scene,current)]).then(async()=>{if(!current())return false;if(now===turn){built=now;fails=0;settle();if(members.includes('joachim'))await warmSword(current,{currentShadowOnly:deaf});}return true;})
   .catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] party unavailable',error);if(current()&&now===turn){job=null;built=now;fails++;}return false;});
 }
 const draw=()=>{const dt=drawDt;drawDt=0;pose(dt);if(!on()||disposed)return;behold(dt);aimHerEyes();meetEyes();const riding=world()?.riding;for(const body of bodies.values())body.live?.(dt,riding);acting?.after?.();};
 // Always the last of the layers: a horse mounted later adds its rider's seat behind this one.
 function watch(){
  const line=scene?.onBeforeRenderObservable,all=line?.observers;if(!line||observer&&all?.at(-1)===observer)return;
  if(observer)line.remove(observer);observer=line.add(draw)??null;
 }
 const ready=()=>{if(!on())return false;for(let i=0;i<members.length;i++)if(!bodies.get(members[i])?.ready)return false;return !ghost||!!bodies.get(ghost)?.ready;};
 const makeAlly=id=>createAlly({style:PARTY[id].style,duelist:PARTY[id].style==='blade'?duelist:null,close:()=>deaf});
 // The bodies take the roster's places: the played one with the warrior, the other two steps behind.
 function settle(){
  for(const [id,body] of bodies){if(!members.includes(id)){body.show(false);}}
  const other=members.find(id=>id!==active)??null;
  if(other&&waiting()&&!atPost()){ally=null;allyId=null;bodies.get(other)?.show(false);}
  else if(other&&bodies.get(other)?.ready){
   if(allyId!==other||!ally){allyId=other;ally=makeAlly(other);const actor=hero(),yaw=heading(),spot={x:actor.position.x-Math.sin(yaw)*1.5+Math.cos(yaw)*.9,z:actor.position.z-Math.cos(yaw)*1.5-Math.sin(yaw)*.9},free=openSpot(api,spot);ally.set(free.x,free.z,yaw);
    if(atPost()){const at=openSpot(api,post);if(Math.hypot(at.x-actor.position.x,at.z-actor.position.z)>9){ally.set(at.x,at.z,post.yaw??0);ally.stand();}else met=true;}}
  }else{ally=null;allyId=null;}
  attachSword();collectIn=0;
 }
 // ---- the sword of the one who is not played: in his hand in a fight, else at his hip ----
 // Told scenes show the copy whoever is played: the original waits with the warrior out of the picture.
 function copied(){return posing||allyId==='joachim'||!!stageAct?.holds?.('joachim')||climbing()&&mount.front.id==='joachim';}
 // The page is opened before the chapter is known (main.js, the first figure): then the new Rika waits under this chapter, her slim sheath and her straps on the very nodes his are copied from, and the game's
 // own sheath came without its picture (warrior-scabbard.js bare). He carries the game's own: hers are taken off, and the picture is asked for, once.
 function ownSheath(){const rika=world()?.newRika?.rika;rika?.sheath?.letGo?.();rika?.straps?.dispose?.();/* and her sword's place nearer to the eye than it is (arm-over.js): his blade lay over the leather it is in */rika?.over?.letGo?.();return world()?.warriorScabbard?.paint?.();}
 function attachSword(){
  void ownSheath();wear();
  const body=bodies.get('joachim'),show=copied();if(!body?.ready){return;}
  if(!show){sword?.show(false);return;}
  const actor=hero(),source=world().warriorScabbard;
  if(sword&&(sword.source!==source?.swordHomeInfo||sword.stale)){sword.dispose();sword=null;}
  // Copied from her own seat, not from his.
  if(!sword){if(worn&&wornAt){worn.wear(null);wornAt=null;}carrier().computeWorldMatrix(true);sword=makeSword({scene,actor,scabbard:source,body,heroAsset:api.playerModel(),heroScale:carrier().absoluteScaling.x});if(sword)sword.source=source.swordHomeInfo;wear();}
  sword?.show(true);sword?.put('hip');sword?.saddle(pillion);
 }
 // Another sword is worn since his copy was made (the record's own after the title's, the window of what is worn, the smith): a new copy, when its shape and painting are there.
 let renewing=false;function renewSword(){if(renewing)return;renewing=true;void Promise.resolve(api.wornReady?.()).then(()=>{renewing=false;if(!disposed&&sword?.stale)attachSword();});}
 const placeSword=drawn=>sword?.put(drawn?'hand':'hip');

 // ---- blows of the companions ----
 const attack=()=>Math.max(0,api.attackPower?.()??0);
 // Who can be struck: the field's own foes, and whoever has come for her (party-rival.js).
 const both=[];
 function foesNow(){const list=battle()?.encounters;if(!rival?.active)return list;both.length=0;if(list)for(const foe of list)if(foe.played!==true)both.push(foe);both.push(rival.foe);return both;}
 // who: whose blow it is (party-kills.js); all light is hers, whoever is played by the time it lands.
 function blowOf(foe,blow,who=allyId){if(foe?.rival)return rival?.take(blow)??'missed';kills.step();striking=true;raining=blow.rain?blow:null;try{return strikeFoe(foe,blow);}finally{striking=false;raining=null;kills.fell(foe,who);}}
 function nearestFoe(from,reach,yaw=null){
  let best=null,score=Infinity;
  for(const foe of foesNow()??[]){
   if(!canStrike(foe))continue;
   const p=foe.actor.position,dx=p.x-from.x,dz=p.z-from.z,d=Math.hypot(dx,dz);if(d>reach)continue;
   const value=d+(yaw===null?0:Math.abs(wrap(Math.atan2(dx,dz)-yaw))*3.2);if(value<score){score=value;best=foe;}
  }
  return best;
 }
 const cameraYaw=()=>{const a=world()?.camera?.alpha;return Number.isFinite(a)?Math.atan2(-Math.cos(a),-Math.sin(a)):heading();};
 // As the witch (veiled) she is a head and a half above her own height: the light leaves her hands there.
 function handOf(body,yaw,forward=.55,up=1.2){if(veiled&&body===bodies.get(active)){forward+=.4;up*=1.8;}hand.x=body.place.x+Math.sin(yaw)*forward;hand.y=body.place.y+up;hand.z=body.place.z+Math.cos(yaw)*forward;return hand;}

 // ---- Elena played: light instead of the blade ----
 const canAct=()=>{const c=controller(),b=battle();return playing&&!mount.on&&ready()&&!!c&&!c.dead&&!c.captured&&!c.groggy&&!(c.staggerRemaining>0)&&!c.airborne&&c.state!=='dodge'&&!(b?.active&&!b.playerAlive);};
 // gather: light is drawn together at her hand and the wide circle grows (party-magic.js charge), until it is let go.
 function endCast(){if(gather||casting||magic?.pouring)magic?.drop(0);gather=false;casting=null;press=null;queued=false;holding=0;}
 // The motion of a cast (elena-motion.js): its length and the moment the light goes are CAST's, which clip is seen and which moment of it are chosen there.
 let shown=null,recoil=0;
 function throwing(body,kind,chain=0,at=null){
  const spec=CAST[kind];shown=elenaMotionOn()?throwOf(kind==='heal'&&casting?.care?'tend':kind,chain):null;if(shown&&body.length?.(shown.clip)===0)shown=null;
  body.play(shown?.clip??spec.clip,{rate:spec.rate,loop:false,restart:true,time:at??spec.from,at:shown?.at??null});return shown;
 }
 function begin(kind){
  const spec=CAST[kind],body=bodies.get(active);if(!body)return false;
  if(spec.stamina&&controller()?.spendStamina?.('slash',spec.stamina)===false)return false;
  const actor=hero(),target=kind==='heal'||kind==='bless'?null:nearestFoe(actor.position,CAST.reach,cameraYaw());
  const calm=kind==='heal'||kind==='bless',care=kind==='heal'?whom():null,yaw=care?Math.atan2(care.x-actor.position.x,care.z-actor.position.z):target?Math.atan2(target.actor.position.x-actor.position.x,target.actor.position.z-actor.position.z):calm?heading():cameraYaw();
  if(!calm){const was=heading();actor.rotation.y=yaw+(api.forwardYaw?.()??0);body.swing?.(wrap(yaw-was));}
  // He goes for what she aims at, before the light has even landed.
  if(target)ally?.assist(target);
  casting={kind,spec,target,yaw,care:!!care,t:spec.from,loosed:false};if(care)onEvent({type:'tending',x:care.x,z:care.z});const chain=kind==='quick'?magic.tap(0,actor.position,yaw,handOf(body,yaw,.5,1.18),dark?1:0)??0:0;throwing(body,kind,chain);casting.shown=shown;return true;
 }
 function loose(){
  const c=casting,body=bodies.get(active);c.loosed=true;gather=false;
  if(c.kind in deeds)deeds[c.kind]++;
  if(c.kind==='heal'){healAll();return;}
  if(c.kind==='bless'){bless();return;}
  // The gathered light pours out of the circles before her (party-volley.js), and she stands behind it until it has.
  if(c.kind==='lance'&&magic.pour&&!lanceAsWas()){const seconds=magic.pour((power,circles)=>lightRain(attack(),power,circles));if(seconds>0){c.pour=seconds;sound(dark?'v04_dark_bolt':'v04_light_lance',{volume:.8,rate:dark?.9:1.12});return;}}
  const lance=c.kind==='lance';if(c.target&&!canStrike(c.target))c.target=nearestFoe(hero().position,CAST.reach,c.yaw);
  magic.cast({from:handOf(body,c.yaw,lance?.62:.5,1.18),yaw:c.yaw,target:c.target,damage:lance?lightLance(attack()):lightBolt(attack()),heavy:lance,dark:dark?1:0,pierce:lance?1:0});
  sound(dark?'v04_dark_bolt':lance?'v04_light_lance':'v04_light_bolt',{volume:1,rate:lance?dark?.93:1:.97+Math.random()*.07});
 }
 // How often she has done each of these herself (party-lessons.js).
 const deeds={quick:0,lance:0,heal:0,bless:0,swap:0};
 // Who the light has reached: it closes round the body, the outline lights up, the number stands over the head and the picture's
 // bar flashes (user 2026-12-24: one could not tell). got: health given back; nobody is told of nothing.
 const mends=new Map(),MEND=1.15;
 function mend(id,got){
  const at=placeOf(id);if(!at)return;const y=heightAt(at.x,at.z);
  mends.set(id,{t:0,slots:dark?[]:vfx()?.mended?.({x:at.x,y,z:at.z})??[]});hud?.mended?.(id);
  if(got>0)api.showHealNumber?.(got,id===active?null:{x:at.x,y:y+(bodies.get(id)?.height??1.75)+.25,z:at.z});
 }
 function stepMends(dt){
  for(const [id,row] of mends){row.t+=dt;const at=placeOf(id);if(row.t>=MEND||!at){mends.delete(id);continue;}for(const slot of row.slots)if(slot.active)slot.mesh.position.set(at.x,heightAt(at.x,at.z),at.z);}
 }
 // Up at once, down slowly.
 const mendLight=id=>{const row=mends.get(id);if(!row)return 0;const k=row.t/MEND;return k<.12?k/.12:(1-k)*(1-k)*1.3;};
 // The circle of a healing under whoever is played, whoever of the two prays. (Until 2026-12-26 her prayer as the companion still drew the
 // first ring of leaves: seen behind the title, where she prays for him.)
 function prayer(){const actor=hero();if(!vfx()?.blessing?.(actor.position,{kind:'heal'})?.length)magic.ring({radius:1.9,seconds:1.5,dark:dark?1:0,follow:()=>actor.position});}
 function healAll(){
  const b=battle(),max=b?.playerMaxHp??1,gain=Math.round(max*CAST.heal_),away=sendLight();healWait=CAST.heal.wait;
  if(b?.combat){const before=b.combat.hp;b.combat.hp=Math.min(max,before+gain);if(!away)mend(active,Math.round(b.combat.hp-before));}
  for(const id of members)if(id!==active){const before=health.get(id)??1,now=Math.min(1,before+CAST.heal_);health.set(id,now);if(!away)mend(id,Math.round((now-before)*max));}
  const actor=hero();if(!away)prayer();/* away: the light goes to somebody else: no circle under her, no number over her */if(!away&&ally&&!mends.has(allyId))magic.ring({x:ally.self.x,y:heightAt(ally.self.x,ally.self.z),z:ally.self.z,radius:1.3,seconds:1.3,dark:dark?1:0,turn:1});
  sound('v04_heal_prayer',{volume:1});b?.onChange?.(b);if(!sent)onEvent({type:'tend',x:actor.position.x,z:actor.position.z});
 }
 // ---- her light for somebody who is not of the party ----
 // User 2026-12-25: "말을 치유하는 퀘스트인데 엘레나만 힐을 함". Whom the story asks her to tend (chapter-stage.js) and who is hurt round her
 // (militia.js) are asked for as she casts (patients): then the light leaves her hands for them, and what is seen of the healing is seen on
 // them, once it is there ('tend', told by `sent`). 'only': none of it is hers (the step is about them, or nobody of the two is hurt);
 // 'both': in a fight, or while one of the two is hurt, the prayer is for everybody.
 const sick=[],near={x:0,z:0},wound={x:0,y:0,z:0};
 function whom(){
  sick.length=0;const how=patients?.(sick)??null;if(!how||!sick.length)return null;
  let n=0;near.x=near.z=0;for(const one of sick)if(one.point(wound)){near.x+=wound.x;near.z+=wound.z;n++;}if(!n)return null;near.x/=n;near.z/=n;near.how=how;return near;
 }
 const whole=()=>{const b=battle();if((b?.playerHp??1)<(b?.playerMaxHp??1)-.5)return false;for(const id of members)if(id!==active&&(health.get(id)??1)<.995)return false;return true;};
 // Returns whether it is theirs alone.
 function sendLight(){
  const at=whom(),body=bodies.get(active),actor=hero();if(!at||!body)return false;const only=at.how==='only'||at.how==='calm'&&whole();
  const from=handOf(body,heading(),.46,1.16);let n=0;for(const one of sick)if(n<3&&one.point(wound)){magic.send?.(from,wound,dark?1:0);n++;}
  sent={left:magic.reach??0,x:actor.position.x,z:actor.position.z};return only;
 }
 // It is there.
 function stepSent(dt){if(!sent||(sent.left-=dt)>0)return;const {x,z}=sent;sent=null;onEvent({type:'tend',x,z,sent:true});}
 // The blessing (user 2026-12-23: ninety seconds, for both of them): stamina comes back twice as fast, to whoever is played and to
 // whoever stands behind. The circle opens under each of them and goes; a quiet gold light on them says it lasts (character-aura.js).
 function bless(){
  blessWait=CAST.bless.wait;blessed=CAST.bless.seconds;const c=controller();if(c)c.staminaBlessing=CAST.bless.stamina;
  dropCircles();for(const id of members){const at=placeOf(id);if(!at)continue;const slots=vfx()?.blessing?.(at,{kind:'bless',dur:CAST.bless.circle})??[];if(slots.length)circles.push({id,slots});
  }
  sound('charge_ready',{volume:.4,rate:.82});sound('v04_heal_prayer',{volume:.6,rate:.92});
 }
 const placeOf=id=>id===active?hero()?.position??null:id===allyId&&ally?ally.self:null;
 function dropCircles(){for(const {slots} of circles)for(const slot of slots)slot.age=Math.max(slot.age,slot.dur-.3);circles=[];}
 function endBless(){blessed=0;dropCircles();const c=controller();if(c&&c.staminaBlessing!==1)c.staminaBlessing=1;}
 // A record is taken up, or a chapter begun: nothing of the one before is on them (user 2026-12-25: the blessing of an earlier try shone on in a
 // chapter begun anew, and stamina came back twice as fast).
 function anew(){endBless();healWait=blessWait=0;mends.clear();lit=0;health.clear();breath.clear();kills.forget();const c=controller();if(c&&Number.isFinite(c.maxStamina))c.stamina=c.maxStamina;}
 function stepBless(dt){
  blessWait=Math.max(0,blessWait-dt);if(blessed<=0)return;blessed-=dt;const c=controller();if(c)c.staminaBlessing=CAST.bless.stamina;
  if(blessed<=0){endBless();return;}
  if(blessed<CAST.bless.seconds-CAST.bless.circle)circles.length=0; // their slots go back to the pool: somebody else's circle next
  for(const {id,slots} of circles){const at=placeOf(id);if(at)for(const slot of slots)if(slot.active)slot.mesh.position.set(at.x,heightAt(at.x,at.z)+.055,at.z);}
 }
 // lit: the moment after a change of hands, on the one who is played now: the outline alone lights up as the light arrives
 // (a quarter of a second: 1.4 down to 1) and goes.
 let lit=0;
 // The light on them: comes and goes softly, breathes slowly, and is not worn in a told scene.
 function shine(dt){
  const want=blessed>0&&!stageAct?Math.min(1,blessed/2):0;lit=Math.max(0,lit-dt*1.7);
  for(const [id,body] of bodies){const aura=body.aura;if(!aura)continue;const to=members.includes(id)?want:0;aura.calm=(aura.calm??0)+(to-(aura.calm??0))*Math.min(1,dt*2.4);if(aura.calm<.004&&!to)aura.calm=0;aura.strength=Math.max(Math.min(1,mendLight(id)),id===active&&!stageAct?Math.max(aura.calm,lit>1?(1.4-lit)*2.5:lit*lit):aura.calm);aura.phase=(aura.phase+dt*1.5)%(Math.PI*2);}
 }
 // Each has a breath of their own: the one who is played has the controller's, the other one's comes back behind.
 const breathOf=id=>{const c=controller();return id===active&&Number.isFinite(c?.stamina)?c.stamina/(c.maxStamina||100):breath.get(id)??1;};
 function changeBreath(from,to){const c=controller();if(!Number.isFinite(c?.stamina))return;const max=c.maxStamina||100;if(from)breath.set(from,c.stamina/max);c.stamina=max*(breath.get(to)??1);}
 // F goes down and up: a tap heals, a hold blesses.
 function skillHeld(held){
  if(held){if(!casterNow()||skill)return false;if(canAct())skill={t:0,done:false};return true;}
  const was=skill;skill=null;if(!was)return false;if(!was.done)heal();return true;
 }
 function attackHeld(source,held){
  if(!casterNow())return false;
  if(!playing||!ready())return true;
  // holding: seconds the button has been down since it was pressed in the middle of a cast. Still down when that cast ends, it is
  // an attack held, not one more tap (until 2026-12-23 tap, tap, tap, then hold did nothing).
  if(held){if(!canAct())return true;if(casting&&(!casting.loosed||casting.t<casting.spec.end-.22)){queued=true;holding=1e-4;return true;}holding=0;press={t:0,source};return true;}
  holding=0;
  if(!press)return true;const long=press.t>=CAST.hold;press=null;
  if(!canAct()){endCast();return true;}
  if(long){if(!begin('lance'))endCast();}else begin('quick');
  return true;
 }
 function heal(){if(!casterNow()||!canAct()||casting&&!casting.loosed)return false;if(healWait>0){sound('ui_error',{volume:.3});return false;}press=null;if(gather){magic.drop(0);gather=false;}return begin('heal');}
 function stepCast(dt){
  if(skill&&!skill.done){skill.t+=dt;if(!canAct())skill=null;else if(skill.t>=CAST.skillHold){skill.done=true;if(blessWait>0)sound('ui_error',{volume:.3});else{press=null;if(gather){magic.drop(0);gather=false;}begin('bless');}}}
  const body=bodies.get(active);if(press){
   press.t+=dt;if(!canAct()){endCast();return;}
   if(press.t>=CAST.hold*.55&&!gather){throwing(body,'charge');gather=true;sound('v04_light_gather',{volume:1});}
   if(gather){const spec=CAST.charge;casting=null;if(!shown&&body.clipTime>spec.hold)body.play(spec.clip,{rate:0,loop:false});magic.charge(0,hero().position,heading(),handOf(body,heading(),.40,1.15),press.t,dark?1:0,lanceAsWas());const foe=nearestFoe(hero().position,CAST.reach,cameraYaw());if(foe){const want=Math.atan2(foe.actor.position.x-hero().position.x,foe.actor.position.z-hero().position.z)+(api.forwardYaw?.()??0);hero().rotation.y+=wrap(want-hero().rotation.y)*Math.min(1,dt*10);}}
   return;
  }
  if(!casting)return;
  if(!canAct()){endCast();return;}
  if(casting.care)hero().rotation.y+=wrap(casting.yaw+(api.forwardYaw?.()??0)-hero().rotation.y)*Math.min(1,dt*10);
  casting.t+=dt*casting.spec.rate;if(holding>0)holding+=dt;
  // While the rays pour out her hands stay where they let them go, and give a little with every one.
  if(casting.pour){
   if(magic.pouring){casting.t=Math.min(casting.t,casting.spec.at+.09);recoil+=dt;const show=casting.shown;body.play(show?.clip??casting.spec.clip,{rate:Math.cos(recoil*44.9)*1.1,loop:false,at:show?.at??null});return;}
   casting.pour=0;recoil=0;const show=casting.shown;body.play(show?.clip??casting.spec.clip,{rate:casting.spec.rate,loop:false,at:show?.at??null});
  }
  if(!casting.loosed&&casting.t>=casting.spec.at)loose();
  if(casting.t>=casting.spec.end){casting=null;if(queued){queued=false;if(holding>0){press={t:Math.min(holding,CAST.hold*.55),source:null};holding=0;}else begin('quick');}}
 }

 // ---- the one who is not played ----
 // How they look while they talk, outside a told picture (there party/stage-director.js has their faces): a line's cue {e:{face},j:{face}};
// null: the talk is over. Each keeps the face until another is asked for.
let moody=false;const FACED=Object.freeze([['e','elena'],['j','joachim']]),NAMED=Object.freeze({elena:'엘레나',joachim:'요아힘',rika:'리카'});
function mood(cue){
 if(stageAct||!cue&&!moody)return;moody=!!cue&&(moody||!!(cue.e?.face||cue.j?.face));
 for(const [role,id] of FACED){const face=cue?cue[role]?.face:'neutral';if(face)bodies.get(id)?.record?.living?.face?.(face);}
}
// Whose words are on the screen: that mouth moves for so many seconds, the other's is still. text: the line; Joachim's and Rika's mouths say its words (speech-line.js), Elena's moves as it always has.
function speak(who,seconds=0,text=null){for(const [,id] of FACED)bodies.get(id)?.record?.living?.speak?.(who===NAMED[id]?seconds:0,null,id==='elena'?null:text);rival?.speak?.(who===NAMED.rika?seconds:0,text);}
const shade=(id,fn)=>{const body=bodies.get(id),at=hero()?.position;if(body?.shown&&(id!==active||stageAct&&at&&Math.hypot(body.place.x-at.x,body.place.z-at.z)>.5))fn(body.place.x,body.place.y,body.place.z,SHADE,SHADE,body.yaw);};
 const around={leader,foes:null,alert:false,navigation:null,limit:null,regards:null}; // what the ally looks at, rewritten each frame
 function fenced(foe,{power,heavy}){
  const p=foe.actor.position,dx=p.x-ally.self.x,dz=p.z-ally.self.z,d=Math.hypot(dx,dz)||1,result=blowOf(foe,{damage:allyCut(attack(),power),heavy,stun:heavy?.32:.17,force:heavy?4.2:2.6,x:dx/d,z:dz/d});
  if(result==='hit')sound('sword_hit_flesh',{volume:.34,rate:.95+Math.random()*.12,position:p});
 }
 // She turns back or runs up to him: he steps aside, past her shoulder, before their sleeves meet (user 2026-12-25: they went through each other).
 function giveWay(dt,out){
  const self=ally.self,dx=self.x-leader.x,dz=self.z-leader.z,d=Math.hypot(dx,dz);if(d>=ELBOW.room||d<1e-4&&!(dt>0))return;
  const hx=Math.sin(leader.yaw),hz=Math.cos(leader.yaw),ax=d>.02?dx/d:hz,az=d>.02?dz/d:-hx,side=hz*dx-hx*dz>=0?1:-1,front=Math.max(0,hx*ax+hz*az);
  const x=ax*(1-.75*front)+hz*side*front,z=az*(1-.75*front)-hx*side*front,l=Math.hypot(x,z)||1,step=Math.min(ELBOW.room-d,(ally.busy?ELBOW.busy:ELBOW.rate)*dt);
  self.x+=x/l*step;self.z+=z/l*step;world().navigation?.constrain?.(self,beforeAlly,ALLY.radius,around.limit?.(beforeAlly));
  if(out.gait==='idle'&&!ally.busy&&step>.004){out.gait='walk';out.speed=Math.max(out.speed,1.3);}
 }
 let allyThrow=0;
 function stepAlly(dt,inFight){
  if(!ally)return;const body=bodies.get(allyId),w=world(),nav=w.navigation,actor=hero(),b=battle();
  leader.x=actor.position.x;leader.z=actor.position.z;leader.yaw=heading();leader.hurt=1-(b?.playerHp??1)/(b?.playerMaxHp||1);around.unblessed=blessed<=0&&blessWait<=0&&!numb;
  const limit=api.movementLimit??null;around.foes=b?.encounters??null;around.alert=inFight;around.navigation=nav;around.limit=limit;around.regards=regards();beforeAlly.x=ally.self.x;beforeAlly.z=ally.self.z;const out=ally.update(dt,around);
  if(!out.placed)giveWay(dt,out);
  // Nor does the one beside her walk through a villager, or through whoever leads them (body-block.js).
  if(!out.placed&&w.v03?.blockBodies?.(ally.self,beforeAlly,ALLY.radius,false)>0)nav?.constrain?.(ally.self,beforeAlly,ALLY.radius,limit?.(beforeAlly));
  fencing=out.gait==='duel'&&!!fencer&&!!duelist;
  const blade=PARTY[allyId].style==='blade';
  if(fencing){
   allyStroke=null;
   if(duelist.loud&&duelist.stroke!==cutId){cutId=duelist.stroke;const heavy=duelist.heavy;sound(heavy?'v04_sword_heavy':'v04_sword_swing',{volume:heavy?.34:.3,rate:(heavy?1:.98)+Math.random()*.14,position:body.place});}
   duelist.blows(b?.encounters,ally.self,struck,fenced);
  }else if(out.act==='strike'&&strokes){
   const cut=strokes.cuts[Math.floor(Math.random()*strokes.cuts.length)];allyStroke={cut,target:out.target,hit:false};strokeAt=0;ally.hold(cut.seconds*.92);body.stroke(cut.write,{restart:true});placeSword(true);sound('v04_sword_swing',{volume:.3,rate:.94+Math.random()*.12,position:actor.position});
  }else if(out.act==='cast'){
   const spec=CAST.quick;allyStroke={cast:spec,target:out.target,hit:false};strokeAt=0;ally.hold((spec.end-spec.from)/spec.rate);throwing(body,'quick',(allyThrow=(allyThrow+2)%4));body.swing?.(wrap(ally.self.yaw-body.yaw));magic.tap(1,body.place,ally.self.yaw,handOf(body,ally.self.yaw,.5,1.18),dark?1:0);
  }else if(out.act==='bless'){
   const spec=CAST.bless;allyStroke={cast:spec,bless:true,hit:false};strokeAt=0;ally.hold((spec.end-spec.from)/spec.rate);throwing(body,'bless');
  }else if(out.act==='heal'){
   const spec=CAST.heal;allyStroke={cast:spec,heal:true,hit:false};strokeAt=0;ally.hold((spec.end-spec.from)/spec.rate);throwing(body,'heal');
  }
  if(allyStroke){
   strokeAt+=dt;const s=allyStroke;
   if(s.cut){
    const u=strokeAt/s.cut.seconds;if(u>.18&&u<.55&&s.target?.active){const p=s.target.actor.position,gap=Math.hypot(p.x-ally.self.x,p.z-ally.self.z)-(s.target.radius??.5);if(gap>.95)ally.lunge(Math.min(gap-.95,dt*2.6),nav,limit);}
    if(!s.hit&&strokeAt>=s.cut.hit){s.hit=true;const foe=s.target;if(foe?.active&&foe.brain?.hp>0){const p=foe.actor.position,dx=p.x-ally.self.x,dz=p.z-ally.self.z,d=Math.hypot(dx,dz)||1;if(d<2.1+(foe.radius??.5)){const result=blowOf(foe,{damage:allySwing(attack(),s.cut.power),heavy:false,stun:.16,x:dx/d,z:dz/d});if(result==='hit')sound('boss_hit',{volume:.26,rate:1.06,position:p});}}}
    sword?.edge?.(s.cut.edge?.(strokeAt)??null,Math.min(strokeAt,s.cut.seconds-strokeAt)/.14);if(strokeAt>=s.cut.seconds)allyStroke=null;
   }else{
    const lead=(s.cast.at-s.cast.from)/s.cast.rate;
    if(!s.hit&&strokeAt>=lead){s.hit=true;const yaw=ally.self.yaw;if(s.bless)bless();
     else if(s.heal){const max=b.playerMaxHp??1,before=b.combat.hp;if(before>0){b.combat.hp=Math.min(max,before+Math.round(max*.18));mend(active,Math.round(b.combat.hp-before));b.onChange?.(b);}prayer();sound('v04_heal_prayer',{volume:.6});}
     else if(s.target?.active){magic.cast({from:handOf(body,yaw,.5,1.18),yaw,target:s.target,damage:allyBolt(attack()),dark:dark?1:0,who:1});sound(dark?'v04_dark_bolt':'v04_light_bolt',{volume:.6,rate:.97+Math.random()*.07,position:body.place});}}
    if(strokeAt>=(s.cast.end-s.cast.from)/s.cast.rate)allyStroke=null;
   }
  }
  if(!allyStroke?.cut)sword?.edge?.(null);
  if(performing?.id===allyId){/* its own clip runs */}
  else if(!allyStroke&&!fencing){
   const drawn=blade&&(inFight||!!ally.focus);if(blade)placeSword(drawn);
   const step=stepsOf(allyId);if(out.gait==='run')body.play('Running',{rate:Math.max(step.least,Math.min(1.3,stepRate(out.speed/(step.run??4.3))))});
   else if(out.gait==='walk')body.play('Casual_Walk',{rate:Math.max(step.least,Math.min(1.6,out.speed/(step.walk??1.3)))});
   else if(out.gait==='back')body.play('Casual_Walk',{rate:-Math.max(step.least,Math.min(1.55,out.speed/(step.back??BACKWARD)))});
   else if(out.gait==='turn'&&!drawn)body.play('Casual_Walk',STEPS);
   else if(out.gait==='guard'&&blade&&strokes)body.stroke(strokes.guard);
   else if(drawn&&strokes)body.stroke(strokes.guard);
   else body.play('Idle_Stand');
  }
  body.at(ally.self.x,heightAt(ally.self.x,ally.self.z),ally.self.z,ally.self.yaw);
 }
 // Somebody talks in the plain window: he stands with them (until 2026-12-23 he went on walking on the spot if they had begun on the way),
 // and turns to her.
 let stood=null;   // where talk-shots.js has put him for a talk he has a part in: whom he looks at there
 function standBy(dt){
  if(!ally||ally.posted||allyStroke||fencing||performing?.id===allyId)return;const body=bodies.get(allyId),out=ally.stay(dt,stood??regards());
  if(PARTY[allyId].style==='blade')placeSword(false);if(out.gait==='turn')body.play('Casual_Walk',STEPS);else body.play('Idle_Stand');body.at(ally.self.x,heightAt(ally.self.x,ally.self.z),ally.self.z,ally.self.yaw);
 }

 // ---- whom he looks at ----
 const sight=new Vector3();let seen=null,looks=false,lookFor=0;
 // The one he looks at: a foe (his own target, else the nearest) or her; null: she is not here. Writes `sight`, the height of their eyes.
 function beholds(){
  const he=bodies.get('joachim'),she=bodies.get('elena');if(!he?.shown||!members.includes('joachim'))return null;const at=he.place;
  // Beside them in a talk he has a part in (beside): between the two, where the lens is; turned to her he was seen half from the side.
  if(stood&&allyId==='joachim'){sight.set(stood.x,faced?.(facing)===true?facing.y:at.y+1.52,stood.z);return 'talk';}
  let foe=allyId==='joachim'?ally?.target??null:null,near=SIGHT.foe;if(!canStrike(foe)){foe=null;for(const one of foesNow()??[]){if(!canStrike(one)||one.storyHold)continue;const p=one.actor.position,d=Math.hypot(p.x-at.x,p.z-at.z);if(d<near){near=d;foe=one;}}}
  if(foe){const p=foe.actor.position;sight.set(p.x,p.y+SIGHT.foeUp*(foe.height??1.7),p.z);return 'foe';}
  const head=members.includes('elena')&&she?.shown?she.rig?.joint?.('Head')?.node??null:null;if(!head||Math.hypot(she.place.x-at.x,she.place.z-at.z)>SIGHT.near)return null;
  if(!she.record?.living?.eyes?.at(sight)){sight.copyFrom(head.absolutePosition);sight.y+=SIGHT.eyes;}return 'elena';
 }
 const regards=()=>allyId==='joachim'&&seen?sight:null;
 // Whom the talk is with (story.js partner): the one who is played looks them in the eyes, sitting, small or tall (eye-line.js).
 let faced=null;const facing=new Vector3();
 function meetEyes(){if(!faced||stageAct||mount.on||pillion)return;const body=bodies.get(active);if(body?.shown&&body.mode==='clip'&&faced(facing)===true)body.record?.living?.watch?.(facing);}
 // Whom Elena looks at: whoever she casts at, and in a fight the foe nearest to her while she stands or gives way before it; running she looks where she goes.
 const herEyes={x:0,y:0,z:0},herArms=[null,null];let herHead=null,herRig=null;
 function aimHerEyes(){
  if(!elenaMotionOn()||stageAct||mount.on||pillion||!members.includes('elena'))return;const she=bodies.get('elena'),living=she?.record?.living;if(!living?.watch||!she.shown||she.mode!=='clip')return;
  const played=active==='elena',busy=played?!!casting||gather:!!allyStroke?.cast;if(played&&!playing||!busy&&(played?pace:ally?.pace??0)>2.3)return;
  let foe=played?casting?.target??null:ally?.target??null,x,y,z;if(played&&casting?.care){x=near.x;z=near.z;y=she.place.y+.9;}
  else{if(played&&casting&&(casting.kind==='heal'||casting.kind==='bless'))return;if(!canStrike(foe))foe=nearestFoe(she.place,busy?CAST.reach:SIGHT.near);if(!foe)return;const p=foe.actor.position;x=p.x;y=p.y+SIGHT.foeUp*(foe.height??1.7);z=p.z;}
  if(herRig!==she.rig){herRig=she.rig;herHead=herRig.joint('Head')?.node??null;herArms[0]=herRig.joint('LeftArm')?.node??null;herArms[1]=herRig.joint('RightArm')?.node??null;}if(!herHead)return;
  const mark=neckTo(herEyes,herHead,herArms,x,y,z,she.yaw);if(mark)living.watch(mark);
 }
 function behold(dt){
  seen=stageAct||mount.on||pillion?null:beholds();if(!seen){looks=false;lookFor=0;return;}
  const he=bodies.get('joachim'),played=active==='joachim',speed=played?pace:ally?.pace??0;
  // His sword has the word in a fight (party-fencer.js), and so has whoever plays him.
  if(!he.record?.living||fencing&&!played||played&&(!playing||seen==='foe'||!/^(idle|walk|run)$/.test(controller()?.state??'idle')))return;
  const aside=Math.abs(wrap(Math.atan2(sight.x-he.place.x,sight.z-he.place.z)-(played?heading():he.yaw)));
  if(seen==='foe'||speed<.35)looks=!played||aside<SIGHT.back;
  else if(aside<SIGHT.straight)looks=true;
  else if((lookFor-=dt)<=0){looks=!looks&&aside<(speed>2.3?SIGHT.run:played?SIGHT.back:9);lookFor=looks?SIGHT.glance+Math.random()*SIGHT.glanceMore:SIGHT.ahead+Math.random()*SIGHT.aheadMore;}
  if(looks)he.record.living.watch(sight);
 }

 // Whoever stands behind gets their breath back as the one in front does (player-combat.js recover), a little at a time:
 // what the hint of the first change of hands says.
 function rest(dt){const max=battle()?.playerMaxHp||1,quiet=ally?.resting===true;for(const id of members){if(id===active)continue;const own=quiet&&id===allyId,left=health.get(id)??1;if(left<1)health.set(id,Math.min(1,left+dt*(own?ALLY.rest.health:1)*PASSIVE_HEALTH_REGEN.amount/PASSIVE_HEALTH_REGEN.interval/max));const air=breath.get(id)??1;if(air<1)breath.set(id,Math.min(1,air+dt*(own?ALLY.rest.breath:1)*V2_STAMINA_REGEN/V2_STAMINA_MAX*(blessed>0?CAST.bless.stamina:1)));}}
 // ---- change of hands ----
 function canSwap(){const c=controller(),b=battle();return playing&&!mount.on&&mayswap&&ready()&&members.length>1&&swapWait<=0&&!waiting()&&!ally?.posted&&!!c&&!c.dead&&!c.captured&&!c.airborne&&c.state!=='dodge'&&!(b?.active&&!b.playerAlive)&&!world().riding?.active&&!(swapAsWas()&&(c.groggy||c.staggerRemaining>0));}
 function swap(to=null){
  if(!canSwap())return false;const next=to??members.find(id=>id!==active);if(!next||next===active||!members.includes(next))return false;
  kills.step();dash.t=0;lower();const actor=hero(),b=battle(),spot={x:ally?.self.x??actor.position.x,z:ally?.self.z??actor.position.z,yaw:ally?.self.yaw??heading()},old={x:actor.position.x,z:actor.position.z,yaw:heading()},previous=active;
  const asWas=swapAsWas(),threat=asWas?null:threatTo(old);
  endCast();allyStroke=null;api.cancelAttack?.();if(!asWas)upright();
  if(b?.combat){const max=b.playerMaxHp||1;health.set(previous,b.combat.hp/max);b.combat.hp=Math.max(1,Math.round(max*(health.get(next)??1)));}
  changeBreath(previous,next);
  const radius=api.playerRadius?.()??.35,plan=threat?between(old,spot,threat,radius):null,free=plan?.front??openSpot(api,spot,radius),walks=plan&&plan.bow!==null,at=walks?spot:free;
  actor.position.x=at.x;actor.position.z=at.z;world().terrain?.place?.(actor.position);actor.rotation.y=(plan?plan.yaw:spot.yaw)+(api.forwardYaw?.()??0);
  active=next;allyId=previous;ally=makeAlly(previous);
  if(plan){
   const {rear,front}=plan,quick=walks?SWAP.quick+SWAP.perMetre*Math.hypot(front.x-spot.x,front.z-spot.z):0;if(walks)ally.set(old.x,old.z,plan.yaw);else ally.set(rear.x,rear.z,plan.yaw);ally.relieve(plan.away.x,plan.away.z,walks?rear:null,quick);
   if(walks)setOff(spot,front,plan.bow,quick);
  }else ally.set(old.x,old.z,old.yaw);
  swapSpan=swapWait=plan?SWAP.fight:SWAP.wait;deeds.swap++;settle();collect();hideHero();applyMode();lastX=actor.position.x;lastZ=actor.position.z;
  // From far off their light goes ahead of them; else it goes over from the one who called.
  const start=plan&&!walks?spot:old;magic?.pass?.({x:start.x,y:heightAt(start.x,start.z),z:start.z},{x:free.x,y:heightAt(free.x,free.z),z:free.z},dark?1:0);lit=1.4;sound('v04_party_swap',{volume:1});
  if(plan)raise(threat,plan.yaw,SWAP.cover+dash.t);
  played?.set(active);b?.onChange?.(b);api.onPartySwap?.(active);onEvent({type:'swap',to:active});return true;
 }
 // The story begins with the other one (a row's `active`, the same two there): no step in front of anybody and no light, the picture is dark.
 // The one who was played stands behind.
 function beginWith(next){
  kills.step();dash.t=0;lower();swapWait=0;const b=battle(),previous=active,max=b?.playerMaxHp||1;if(b?.combat){health.set(previous,b.combat.hp/max);b.combat.hp=Math.max(1,Math.round(max*(health.get(next)??1)));}
  changeBreath(previous,next);endCast();allyStroke=null;api.cancelAttack?.();active=next;ally=null;allyId=null;if(owner&&ready()){settle();collect();hideHero();}applyMode();
  played?.set(active);b?.onChange?.(b);api.onPartySwap?.(active);
 }
 // ---- relief: in between, and what comes in that moment ----
 // Whoever is upon the one who calls: a foe in the middle of a blow first, then the nearest; one that is busy with a villager last.
 function threatTo(from,reach=SWAP.near){
  let best=null,score=Infinity;const list=foesNow();if(list)for(let i=0;i<list.length;i++){
   const foe=list[i];if(!canStrike(foe)||foe.storyHold)continue;const p=foe.actor.position,d=Math.hypot(p.x-from.x,p.z-from.z);if(d>reach)continue;
   const value=d-(foe.brain.mode==='attack'&&d<4?3:0)+(foe.prey?4:0);if(value<score){score=value;best=foe;}
  }
  return best;
 }
 // Reeling, out of breath or on the ground was the one who called: whoever steps in stands on their feet.
 function upright(){const c=controller();if(c.staggerRemaining>0||c.groggy||c.knockedDown){if(c.releaseCapture)c.releaseCapture();else{c.staggerRemaining=0;c.staggerLocked=false;c.hitPose=null;}}battle()?.combat?.reaction?.cancelRecoil?.();}
 const probe={x:0,z:0},wide={x:0,z:0};
 // Nobody's body is there: no foe, no villager. room: half the width of whoever is to stand there.
 function clear(x,z,room){
  const list=foesNow();if(list)for(let i=0;i<list.length;i++){const foe=list[i];if(!canStrike(foe))continue;const p=foe.actor.position;if(Math.hypot(p.x-x,p.z-z)<foeBody(foe)+room)return false;}
  probe.x=x;probe.z=z;wide.x=x+40;wide.z=z;return !(world()?.v03?.blockBodies?.(probe,wide,room,false)>0);
 }
 const straight=(a,b)=>world()?.navigation?.segmentClear?.(a,b,.3)!==false;
 // Where the two stand after it: {front, rear, yaw to the foe, away (one metre from the foe), bow: how the way in bends, null: they come as light}.
 function between(old,spot,threat,radius){
  const p=threat.actor.position,far=Math.hypot(p.x-old.x,p.z-old.z)||1e-3,ux=(p.x-old.x)/far,uz=(p.z-old.z)/far,body=foeBody(threat),ahead=Math.max(0,Math.min(SWAP.ahead,far-body-SWAP.reach));
  const stands=(x,z,from,room)=>{const at=openSpot(api,{x,z},room);return Math.hypot(at.x-x,at.z-z)<.25&&clear(at.x,at.z,room)&&straight(from,at)?{x:at.x,z:at.z}:null;};
  let front=null;for(const k of [1,.5,0]){for(const aside of [0,.5,-.5]){front=stands(old.x+ux*ahead*k+uz*aside,old.z+uz*ahead*k-ux*aside,old,radius);if(front)break;}if(front||!ahead)break;}
  front??={x:old.x,z:old.z}; // the place she stood in is one that can be stood in
  let rear=null;const back=Math.max(SWAP.behind,Math.hypot(front.x-old.x,front.z-old.z));
  for(const turn of [0,.6,-.6,1.2,-1.2,1.9,-1.9]){const c=Math.cos(turn),q=Math.sin(turn),dx=-ux*c-uz*q,dz=-uz*c+ux*q,k=turn?SWAP.behind:back;rear=stands(front.x+dx*k,front.z+dz*k,front,ALLY.radius);if(rear)break;}
  const direct=Math.hypot(front.x-spot.x,front.z-spot.z);rear??=direct>SWAP.behind?openSpot(api,spot):openSpot(api,{x:front.x-ux*SWAP.behind,z:front.z-uz*SWAP.behind});
  let bow=null;if(direct<=SWAP.walk)for(const by of SWAP.bows)if(way(spot,front,by,rear)){bow=by;break;}
  return {front,rear,bow,yaw:Math.atan2(p.x-front.x,p.z-front.z),away:{x:-ux,z:-uz}};
 }
 // The step in: a short way that bends aside by `bow` metres.
 const dash={t:0,seconds:0,x0:0,z0:0,x1:0,z1:0,bx:0,bz:0},stepAt={x:0,z:0},stepFrom={x:0,z:0};
 function bend(u){const w=4*u*(1-u);stepAt.x=dash.x0+(dash.x1-dash.x0)*u+dash.bx*w;stepAt.z=dash.z0+(dash.z1-dash.z0)*u+dash.bz*w;return stepAt;}
 function lay(a,b,bow){const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;dash.x0=a.x;dash.z0=a.z;dash.x1=b.x;dash.z1=b.z;dash.bx=dz/l*bow;dash.bz=-dx/l*bow;}
 function way(a,b,bow,rear){
  lay(a,b,bow);stepFrom.x=a.x;stepFrom.z=a.z;
  for(let i=1;i<=8;i++){const at=bend(i/8);if(!straight(stepFrom,at)||Math.hypot(at.x-rear.x,at.z-rear.z)<.6||i<8&&!clear(at.x,at.z,.3))return false;stepFrom.x=at.x;stepFrom.z=at.z;}
  return true;
 }
 function setOff(a,b,bow,seconds){lay(a,b,bow);dash.t=dash.seconds=seconds;}
 function stepDash(dt){
  if(!(dash.t>0))return;const c=controller(),actor=hero();if(!c||c.dead||c.captured||c.airborne||c.state==='dodge'||c.knockedDown){dash.t=0;return;}
  dash.t=Math.max(0,dash.t-dt);const u=1-dash.t/dash.seconds,at=bend(u*(2-u));actor.position.x=at.x;actor.position.z=at.z;world().terrain?.place?.(actor.position);lastX=at.x;lastZ=at.z;pace=0;
 }
 // Whoever has stepped in meets what comes: he with the blade up, she with a veil of light. No health is lost by it. A grip is not a blow.
 const cover={left:0,yaw:0,style:null,slots:null,raised:false},answer={outcome:'blade_block',reason:'',damageScale:0,staminaDelta:0,point:null,way:null},touch={x:0,y:0,z:0};
 function raise(foe,yaw,seconds){
  cover.left=seconds;cover.yaw=yaw;cover.style=PARTY[active].style;const combat=battle()?.combat;if(combat)combat.invulnerable=Math.max(combat.invulnerable??0,seconds);
  const at=hero().position,sword=world()?.v03Longsword;
  if(cover.style==='blade'){if(sword?.eligible){sword.lever?.triggerGuard?.(SWAP.guard,{keepHolding:true,defensiveOnly:true});cover.raised=true;}}
  else{cover.slots=vfx()?.ward?.({x:at.x+Math.sin(yaw)*.62,y:heightAt(at.x,at.z)+1.12,z:at.z+Math.cos(yaw)*.62},yaw,{dur:seconds+.25,dark})??null;sound(dark?'v04_dark_bolt':'v04_light_gather',{volume:.7,rate:1.2});}
 }
 function lower(){
  cover.left=0;if(cover.slots)for(const slot of cover.slots)if(slot.active&&slot.age<slot.dur-.25)slot.age=slot.dur-.25;cover.slots=null;
  if(cover.raised){cover.raised=false;const sword=world()?.v03Longsword,now=sword?.lever?.state;if(now?.mode==='lever_hold'&&now.currentGuard===SWAP.guard)sword.lever.releaseToIdle();}
 }
 function stepCover(dt){
  if(!(cover.left>0))return;if((cover.left-=dt)<=0){lower();return;}
  if(cover.slots){const at=hero().position,y=heightAt(at.x,at.z)+1.12;for(const slot of cover.slots)if(slot.active)slot.mesh.position.set(at.x+Math.sin(cover.yaw)*.62,y,at.z+Math.cos(cover.yaw)*.62);}
 }
 // Asked by the foe at the moment of its blow (main.js trySwordParry): what becomes of it, or null: as ever. The same object every time.
 function coverFrom(foe,blow){
  if(!(cover.left>0)||blow?.grab||!on())return null;const at=hero()?.position,from=blow?.source??foe?.actor?.position;if(!at)return null;
  const yaw=from?Math.atan2(from.x-at.x,from.z-at.z):cover.yaw,light=cover.style==='light',k=light?.62:.5;touch.x=at.x+Math.sin(yaw)*k;touch.y=heightAt(at.x,at.z)+1.2;touch.z=at.z+Math.cos(yaw)*k;answer.point=touch;answer.reason=light?'veil':'relief';
  if(light){magic?.burst?.(touch.x,touch.y,touch.z,{size:1.05,dark:dark?1:0,seconds:.4});sound('v04_light_burst',{volume:.9,rate:1.12,position:at});}
  return answer;
 }
 function applyMode(){if(root)root.dataset.party=on()?PARTY[active].style:'';if(root&&!on())delete root.dataset.party;wear();}
 // Her scabbard sits on his hip while he is played, and is hers again before anyone copies it (party-sword.js).
 // The copy shares the belt's shape, which is cut anew for each seat: while the copy is shown, the original hangs as it is hers.
 let worn=null,wornAt=null;function wear(){const scabbard=world()?.warriorScabbard,at=on()&&active==='joachim'&&!copied()?pillion?SWORD_SADDLE:SWORD_SEAT:null;if(!scabbard?.wear||(worn===scabbard?wornAt:null)===at)return;scabbard.wear(at?wornSeat(at):null);worn=scabbard;wornAt=at;}

 // ---- the character window ----
 // Whoever is played, whole and standing. Their body follows the warrior into the saddle, so while they rode only the legs were in the
 // picture (user 2026-12-23); she stands in hers as well (character-menu-camera.js). In the saddle the sword on his hip is hers and
 // sits in her pose: for the picture he has the copy, until the game's next frame.
 let posing=false;
 // id: the other one (character-menu.js, a page for each): that body stands where the played one is, for the picture only.
 function figure(id=active){
  const own=id===active,body=on()?bodies.get(id):null,actor=hero();if(!actor||!body?.ready||!body.root)return null;
  if(!own)return {meshes:body.root.getChildMeshes(false),height:body.height,stand:render=>{const seen=body.shown,at=actor.position;if(!seen)body.show(true);try{return body.stood(at.x,at.y,at.z,heading(),render);}finally{if(!seen)body.show(false);}}};
  const riding=mount.on||!!world().riding?.active;if(riding&&!posing&&active==='joachim'){posing=true;attachSword();sword?.saddle(0);}
  const meshes=body.root.getChildMeshes(false);
  // On his feet the blade and the sheath are hers, in his hands and at his hip: nothing else of hers is visible (collect).
  if(!riding&&active==='joachim')meshes.push(...actor.getChildMeshes(false));
  return {meshes,height:body.height,stand:riding?render=>{const at=actor.position;return body.stood(at.x,at.y,at.z,heading(),render);}:null};
 }

 // Does Elena take her pose from the warrior's model in this picture? In the air, down, held, hurt or on a horse she does; standing, walking and casting she has motions of her own.
 const borrows=(state,c,riding)=>BORROWED.test(state)||!!(c?.airborne||c?.captured||c?.dead||c?.staggerRemaining>0||c?.groggy)||riding;
 // Right before the frame is drawn, after every layer of the warrior's own pose.
 function pose(dt){
   if(posing){posing=false;attachSword();}if(sword?.stale)renewSword();
   if(!on()||disposed)return;
   if(settling>0&&((settling-=dt)<=0||!/^(idle|walk|run)$/.test(controller()?.state??'idle')))settling=0;
   const own=climbing();if(own!==lent){lent=own;attachSword();sword?.saddle(pillion||own&&mount.duo&&mount.front.t>.6);collectIn=0;}
   if((collectIn-=dt)<=0||hidden.length===0){collectIn=.5;collect();}hideHero();
   const actor=hero();if(!actor||!ready())return;
   const body=bodies.get(active),enabled=actor.isEnabled?.()!==false;
   if(ghost){const gone=bodies.get(ghost);if(gone&&!stageAct?.holds?.(ghost)){const here=!!ghostAt&&(!ghostAt.map||ghostAt.map===world()?.mapId);gone.show(enabled&&here);if(here)lie(gone,dt);}}
   // A told scene: the director sets them down.
   if(stageAct){if(!sword&&stageAct.holds('joachim'))attachSword();sword?.show(stageAct.holds('joachim')&&!stageAct.lying?.('joachim'));const laid=stageAct.laid?.('joachim');if(laid)sword?.lay(laid);else sword?.put('hip');fencer?.rest();stageAct.draw(dt,bodies);return;}
   if(mount.on){drawRiders(dt,enabled);if(!mount.duo)drawAlly(dt,enabled);return;}
   if(pillion){
    // One horse, two riders: her riding pose on both, he where she sits, she behind him.
    const first=bodies.get('joachim'),second=bodies.get('elena'),model=api.playerModel(),yaw=api.forwardYaw?.()??0;
    for(const one of [first,second]){one.show(enabled);one.follow(model);}
    first.pose(dt,{carrier:carrier(),forwardYaw:yaw,saddle:FRONT,shared:true});second.pose(dt,{carrier:carrier(),forwardYaw:yaw,saddle:PILLION,lean:PILLION.lean,hold:PILLION.hold});fencer?.rest();return;
   }
   body.show(enabled);
   const state=controller()?.state??'idle',c=controller();
   const riding=!!world().riding?.active;
   if(PARTY[active].style==='blade')body.follow(api.playerModel());
   else{
    const step=stepsOf(active);
    const borrowed=borrows(state,c,riding);
    // Down on the ground or out of a blow's way she has motions of her own (elena-motion.js): as long and as far as the warrior's.
    const down=state==='knockdown'||state==='getUp',own=(down||state==='dodge')&&active==='elena'&&elenaMotionOn()&&!c?.airborne&&!c?.captured&&!riding&&!!body.length?.(HER_FALL.clip),rolls=own&&!down&&!!body.tumble?.(c?.action?.time??0);body.stoop?.(own&&!down&&!rolls?HER_FALL.dart:0);
    if(borrowed&&!own)body.follow(api.playerModel());
    else{
     here.x=actor.position.x;here.y=actor.position.y;here.z=actor.position.z;body.at(here.x,here.y,here.z,heading());
     if(rolls){/* her own roll (elena-roll.js) is as far as the controller is */}
     else if(own){if(state==='getUp'&&(c?.action?.time??0)>=HER_FALL.rise)body.play('Idle_Stand',{rise:HER_FALL.rising});else if(down)body.play(HER_FALL.clip,{loop:false,time:c?.action?.time??0,at:HER_FALL[state]});else body.play('Running',{rate:Math.max(.9,Math.min(1.5,pace/ELENA_PACE.run))});}
     else if(acting&&active==='elena'&&acting.at>=0)body.play('Idle_Stand');
     else if(performing?.id===active){/* its own clip runs */}
     else if(casting||gather){/* the cast's clip runs */if(body.mode!=='clip'){const spec=casting?.spec??CAST.charge,show=casting?casting.shown:shown;body.play(show?.clip??spec.clip,{rate:casting||show?spec.rate:0,loop:false,time:casting?.t??spec.hold,at:show?.at??null});}}
     // Her hands held up behind the veil (cover).
     else if(cover.left>0&&pace<1.5)body.play(CAST.charge.clip,{rate:0,loop:false,time:CAST.charge.hold});
     // Backing away with her face to it (user 2026-12-23: she had run forward on the spot while she went back): her own walk, backwards, with short steps.
     else if(pace>.35&&ahead<-.35)body.play('Casual_Walk',{rate:-Math.max(step.least,Math.min(1.55,pace/(step.back??BACKWARD)))});
     else if(pace>2.3)body.play('Running',{rate:Math.max(step.least,Math.min(1.45,stepRate(pace/(step.run??4.2))))});
     else if(pace>.35)body.play('Casual_Walk',{rate:Math.max(step.least,Math.min(1.7,pace/(step.walk??1.25)))});
     else body.play('Idle_Stand');
    }
   }
   if(riding)hangIrons(active,1);
   body.pose(dt,{carrier:carrier(),forwardYaw:api.forwardYaw?.()??0,hands:!/^(dodge|death|dead)/.test(state),saddle:riding?seatOf(active):null});
   if(acting&&(acting.who??'elena')===active&&!riding)acting.draw(dt,body);
   if(veiled)body.root?.setEnabled(false);
   drawAlly(dt,enabled);
  }
 function drawAlly(dt,enabled){
   if(ally){
    const other=bodies.get(allyId);other.show(enabled);
    if(fencing&&enabled){
     const at=ally.self,foe=ally.target?.actor?.position,y=heightAt(at.x,at.z);if(foe)aim.set(foe.x,y,foe.z);else aim.set(at.x+Math.sin(at.yaw)*2,y,at.z+Math.cos(at.yaw)*2);
     fencer.pose(dt,{state:duelist.state,cut:duelist.blow,x:at.x,y,z:at.z,yaw:at.yaw,aim,walk:duelist.walk});other.follow(fencer.asset);other.pose(dt,{carrier:fencer.root});sword?.follow(fencer.sword);fencer.trail(dt);
    }else{fencer?.rest();other.pose(dt);}
   }
  }

 // ---- on and off the horse: party-mount.js says who, when and where; each body climbs by itself (party-climb.js) ----
 let herald=false;const mount=createPartyMount({openSpot:p=>openSpot(api,p),onStage:mountStage}),climbers=new Map();
 // From the whistle on his body moves by itself, so his sword is the copy on his own hip; until he has settled into the
 // warrior's stance again when he is played (settling, seconds). Before the whistle he puts the real one away.
 let lent=false,settling=0;function climbing(){return settling>0||mount.on&&world()?.riding?.phase!=='sheathing';}
 const seat={dt:0,front:{carrier:null,forwardYaw:0,saddle:FRONT,shared:false,mounted:1},behind:{carrier:null,forwardYaw:0,saddle:PILLION,mounted:1,lean:PILLION.lean,hold:PILLION.hold}},climb={saddle:null,seated:null,down:false,heading:0};
 // Where on the way who is, for a skirt (skirt-drop.js).
 const falls={saddle:null,t:0,down:false,before:null};
 function climber(one){
  let made=climbers.get(one.id);const second=one===mount.rear;if(made&&made.second===second)return made;made?.dispose();
  const body=bodies.get(one.id);made=createClimber(body,{scene,pillion:second?PILLION:null,whistle:WHISTLE[one.id]});made.second=second;
  const at=second?seat.behind:seat.front;made.seated=()=>{if(!second)at.saddle=seatOf(one.id);at.carrier=carrier();at.forwardYaw=api.forwardYaw?.()??0;body.follow(api.playerModel(),CUT);body.pose(seat.dt,at);};
  climbers.set(one.id,made);return made;
 }
 // Its place and pose at the foot of the horse: where a climb begins and a descent ends.
 function stands(one,{idle=false}={}){
  const body=bodies.get(one.id),y=heightAt(one.x,one.z);if(idle)body.play('Idle_Stand',CUT);
  body.at(one.x,y,one.z,one.yaw);if(body.mode==='clip')body.pose(0);here.x=one.x;here.y=y;here.z=one.z;climber(one).stand(here,one.yaw);
 }
 function mountStage(stage){
  if(!ready())return;
  if(stage==='call'){
   endCast();allyStroke=null;fencing=false;duelist?.leave();performing=null;placeSword(false);
  }else if(stage==='up')stands(mount.front);
  else if(stage==='follow')stands(mount.rear);
  else if(stage==='down'||stage==='last'&&mount.rear.id===null){
   // Both ends of the way are known at once: they are seated again before anything is drawn.
   endCast();pillion=false;stands(mount.front,{idle:true});if(mount.duo)stands(mount.rear,{idle:true});
  }else if(stage==='seated'){if(mount.duo)ride(true);}
  else if(stage==='off'){
   if(mount.duo&&ally){const other=mount.played===mount.front?mount.rear:mount.front;ally.set(other.x,other.z,other.yaw);}
   // He stood with his arms at his sides, sheath and all; the warrior's stance follows without a jump.
   if(active==='joachim'&&bodies.get(active)?.shown)settling=bodies.get(active).settle?.()??0;
  }
 }
 // Two in the saddle, or not any more.
 function ride(two){pillion=two;sword?.saddle(two);wear();fencing=false;duelist?.leave();allyStroke=null;if(two)placeSword(false);}
 // The irons as long as the legs of whoever sits in the saddle alone.
 // Her own seat goes with her own skirt (ride-cloth.js); what she wears from E32 on is another model.
 function seatOf(id){return id==='elena'&&!dark?LADY:FRONT;}
 function hangIrons(id,share){const l=id&&seatOf(id).leathers;setLeathers(world()?.riding?.saddle,(l?.up??0)*share,(l?.out??0)*share);}
 function drawRider(one,dt,enabled,riding){
  const body=bodies.get(one.id);if(!body)return;body.show(enabled);const made=climber(one);
  if(one.t>0&&riding.saddle){
   seat.dt=dt;(one===mount.rear?seat.behind:seat.front).mounted=ease(.80,.97,one.t);seat.front.shared=mount.duo&&mount.rear.t>.45;{const at=one===mount.rear?seat.behind:seat.front;at.falls=one.t<1?falls:null;falls.saddle=riding.saddle;falls.t=one.t;falls.down=one.down;falls.before=one===mount.rear?bodies.get(mount.front.id)?.rig??null:null;}climb.saddle=riding.saddle;climb.seated=made.seated;climb.down=one.down;climb.heading=mount.heading;made.draw(one.t,climb);
   if(one===mount.front){
    hangIrons(mount.duo?null:one.id,ease(.72,1,one.t));
    if(mount.iron>0&&one.t>=1)made.lend(ease(0,1,mount.iron),riding.saddle);
    const grips=made.reins(ease(.16,.30,one.t),riding.saddle);riding.holdReins?.(grips[0],grips[1]);
    sword?.saddle(mount.duo?ease(.60,.86,one.t):0,ease(0,1,mount.room));
   }
   return;
  }
  // While the blade goes home the motion is the warrior's; else each stands as they stand, the arms at their sides.
  if(one.played&&riding.phase==='sheathing'){body.follow(api.playerModel());seat.dt=dt;body.pose(dt,{carrier:carrier(),forwardYaw:api.forwardYaw?.()??0});}
  else{
   if(one.gait==='run')body.play('Running',{rate:Math.max(.8,Math.min(1.3,one.speed/4.2))});
   else if(one.gait==='walk')body.play('Casual_Walk',{rate:Math.max(.8,Math.min(1.6,one.speed/1.25))});
   else body.play('Idle_Stand');
   body.at(one.x,heightAt(one.x,one.z),one.z,one.yaw);body.pose(dt);body.record?.living?.set(BUSY);
  }
  if(mount.whistler===one)made.whistle(riding.whistling??0);
 }
 function drawRiders(dt,enabled){const riding=world().riding;fencer?.rest();drawRider(mount.front,dt,enabled,riding);if(mount.duo)drawRider(mount.rear,dt,enabled,riding);}

 // Tab, or the other picture: hands change; one who is not here is called; one who is gone does not answer.
 function ask(){if(!playing)return;if(call)onEvent({type:'call',to:call});else if(ghost&&members.length<2)onEvent({type:'silence',to:ghost});else if(!swap()&&swapWait>0&&members.length>1)sound('ui_error',{volume:.3});}
 // He lies where he fell, as the told scenes have him.
 function lie(body,dt){
  if(lying?.body!==body)lying={body,rig:createActorPose(body.root,{nodes:body.rig.joints.map(joint=>joint.node),height:body.height}),raise:0,one:{x:0,z:0,y:0,yaw:0,height:body.height,raise:0}};
  const one=lying.one;one.x=ghostAt.x;one.z=ghostAt.z;one.y=heightAt(ghostAt.x,ghostAt.z)+(ghostAt.up??0);one.yaw=ghostAt.yaw??0;one.raise=lying.raise;
  // Until she is with him he is not down yet (ghostAt.pose, E30/run): on his knees before the gate, his back to her.
  const pose=POSES[ghostAt.pose]??POSES.lying,down=!!pose.lay;body.at(one.x,one.y+(down?0:one.raise),one.z,one.yaw);body.play(pose.clip,{rate:down?0:1,loop:!down,time:0});lying.rig.set(pose,{cut:true});body.pose(dt);const living=body.record?.living;if(living){living.set({look:false,breath:down?0:1});living.shut(down?1:pose.eyes??0);}if(down)layBody(one,body.root);lying.raise=lying.rig.apply(dt,{facing:one.yaw,down:pose.bowed??0});
 }
 // At the title they fight by themselves: Tab belongs to its menu.
 let deaf=false;
 const onKey=event=>{
  if(deaf||event.code!=='Tab'||event.repeat||event.altKey||event.ctrlKey||event.metaKey||!playing||members.length<2&&!ghost&&!call)return;
  if(doc.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName??''))return;
  event.preventDefault();event.stopPropagation();ask();
 };
 doc.addEventListener('keydown',onKey,true);

 return {
  // roster: {members, active?, dark?, soon?} or null. Called whenever the story's place changes.
  set(roster){
   // Out of the title's fight into a record: the bodies stay, who is played and how they are is the record's.
   if(deaf&&roster&&roster.title!==true){active=null;health.clear();breath.clear();}deaf=roster?.title===true;const list=roster?.members??[];wanted=list.length?{members:list,soon:roster.soon??[]}:null;const had=ghost;mayswap=roster?.swap!==false;ghost=roster?.ghost??null;ghostAt=roster?.ghostAt??null;call=roster?.call??null;numb=0;performing=null;
   const place=roster?.place??null;if(place!==post){post=place;met=!place;}
   if(!wanted){if(blessed>0)endBless();if(on()||owner){members=[];active=null;release();hud?.set({members:[],active:null,shown:false,heals:false});applyMode();}grip();return;}
   const same=list.length===members.length&&list.every((id,i)=>id===members[i]);const joined=same?null:list.find(id=>members.length&&!members.includes(id))??null;
   // Light or dark is another body: everybody is built anew, on the same places.
   const turned=dark!==!!roster.dark&&!!owner;dark=!!roster.dark;
   if(same&&!turned&&active){if(mayswap&&roster.active&&roster.active!==active&&list.includes(roster.active))beginWith(roster.active);if(owner&&lacking())void grow();else if(ghost!==had&&owner&&built===turn)settle();return;}
   members=[...list];if(joined)fresh=joined;
   if(!active||!members.includes(active)){const last=mayswap?played?.get():null,next=roster.active&&members.includes(roster.active)?roster.active:last&&members.includes(last)?last:members[0];if(active&&battle()?.combat){health.set(active,battle().combat.hp/(battle().playerMaxHp||1));}if(active&&next&&next!==active)changeBreath(active,next);active=next;}
   // Whoever is played is played again after a reload (played: boot.js keeps it with the record).
   if(played&&members.length>1&&mayswap&&played.get()!==active)played.set(active);
   for(const id of members){if(!health.has(id))health.set(id,1);if(!breath.has(id))breath.set(id,1);}
   endCast();allyStroke=null;applyMode();
   if(owner&&turned){release();void prepare();}else if(owner&&lacking())void grow();else if(owner&&built===turn)settle();
  },
  // Who is about to join: the next prepare() builds them too.
  expect(ids){if(wanted)wanted.soon=[...new Set([...wanted.soon,...ids.filter(id=>!wanted.members.includes(id))])];},
  prepare,release,swap,cover:coverFrom,heal,skillHeld,attackHeld,
  // Who gets on the horse that is called now (riding-horse.js `partner`), or null: nobody of theirs is here.
  // herald: the next time it is Joachim who whistles, whoever is played (chapter-stage.js).
  set herald(on){herald=on===true;},
  mountCrew(){
   if(!on()||disposed||stageAct||!ready())return null;const duo=!!ally&&members.length>1&&!waiting()&&!ally.posted;
   return mount.with({members,active,ally:duo?ally.self:null,herald});
  },
  get active(){return on()?active:null;},/** Of the player's pace on foot. */get footPace(){return on()&&active==='elena'?SKIRT_PACE:1;},get members(){return members;},get on(){return on();},get ready(){return ready();},/** Their bodies are still on the way (not: given up twice). */get coming(){return on()&&!ready()&&fails<2;},get casting(){return casterNow();},get striking(){return striking;},/** The ray of a volley that is landing now ({last}), or null. */get raining(){return raining;},get dark(){return dark;},
  get style(){return on()?(casterNow()?'light':'longsword'):null;},
  /** The warrior's model is out of the picture and nobody takes a pose from it: Elena is played, on her feet, in motions of her own (warrior-scabbard.js: then nobody works out how the hidden arms hang). */
  get unseen(){if(!casterNow()||shownHero||posing||pillion||mount.on)return false;const c=controller();return !borrows(c?.state??'idle',c,!!world()?.riding?.active);},
  // The companion's own place on the ground (no copy), while he walks on his own feet; null in a told picture and on a horse.
  // Where the companion stands in play, for those who walk round them. (Until 2026-12-26 it bore the name of beside(spot) below, which hid it.)
  get besideAt(){return ally&&allyId&&!stageAct&&!mount.on&&bodies.get(allyId)?.shown?ally.self:null;},
  get ally(){return ally&&allyId?{id:allyId,x:ally.self.x,z:ally.self.z,yaw:ally.self.yaw}:null;},
  /** Where the one who is not played stands ({x, z, yaw}, the same object every frame), or null. */get companion(){return ally&&allyId?ally.self:null;},
  body:id=>bodies.get(id)??null,figure,
  mood,
  // spot {x,z,yaw,at}: he stands there, looking at `at`, while they talk; null: as ever. Returns whether he is there.
  beside(spot){
   if(!spot){stood=null;return true;}if(!ally||!allyId||ally.posted||stageAct||mount.on||pillion||world().riding?.active)return false;
   ally.set(spot.x,spot.z,spot.yaw);stood=spot.at;bodies.get(allyId)?.at(spot.x,heightAt(spot.x,spot.z),spot.z,spot.yaw);return true;
  },
  // What is left to somebody of theirs, played or not: health and breath, 0..1.
  vitals:id=>({hp:id===active?(battle()?.playerHp??1)/(battle()?.playerMaxHp||1):health.get(id)??1,breath:breathOf(id)}),
  // The round shadows of the lowest quality (actor-contact-shadows.js): everyone who stands there beside the played one,
  // whose own is where the player is. On one horse the horse has it.
  forEachShadow(fn){
   if(!pillion||stageAct)for(const id of members)if(!mount.on||!mount.duo||(id===mount.front.id?mount.front:mount.rear).t<.3)shade(id,fn);if(ghost)shade(ghost,fn);
   if(rival?.active)fn(rival.self.x,heightAt(rival.self.x,rival.self.z),rival.self.z,SHADE,SHADE,rival.self.yaw);
  },
  // Movement of the played one: a caster stands to cast (a roll breaks it off).
  steer(value,still){
   if(performing)return still;
   if(numb>0&&value!==still){slowed.x=value.x*(1-.68*numb);slowed.y=value.y*(1-.68*numb);value=slowed;}
   if(!casterNow())return value;return press&&gather||casting&&casting.t<casting.spec.at+.18?still:value;},
  // party/stage-director.js: {holds(id), draw(dt, bodies)} while a told scene stands, null after it; place: where the one
  // who is not played was left.
  stage(act,place=null){
   if(stageAct&&!act){for(const [id,body] of bodies)if(!members.includes(id))body.show(false);if(ally&&place){const at=openSpot(api,place);ally.set(at.x,at.z,place.yaw??0);}collectIn=0;}
   if(act){if(dash.t>0)stepDash(9);lower();}stageAct=act;endCast();allyStroke=null;fencing=false;collectIn=0;attachSword();
  },
  get staged(){return !!stageAct;},
  // The middle between the eyes of the one who is played, as she is drawn; false while there is no body.
  eyes(out){const body=bodies.get(active);if(!body?.shown||!body.record?.living?.eyes)return false;body.record.living.eyes.at(out);return true;},
  // eyes(out): those of whom she talks to, or null.
  regard(eyes=null){faced=eyes;},
  // Another body stands for the one who is played (elena-turn-play.js): this one goes on under it, unseen. cast, gathering: what she is doing.
  get veiled(){return veiled;},set veiled(on){on=on===true;if(on===veiled)return;veiled=on;const body=bodies.get(active);if(!on&&body?.shown)body.root?.setEnabled(true);},
  // What of her light is on its way to a foe (party-magic.js coming); a lance is seen from the moment it leaves the wide circle.
  incoming(foe){
   const c=casting;if(c?.kind==='lance'&&(!c.loosed||magic?.pouring)&&foe?.actor){const p=foe.actor.position,q=hero()?.position;if(q){soon.id=c;soon.heavy=true;soon.seconds=Math.max(0,(c.spec.at-c.t)/c.spec.rate)+Math.hypot(p.x-q.x,p.z-q.z)/24;return soon;}}
   return magic?.coming?.(foe)??null;
  },
  get cast(){return casting;},get gathering(){return gather;},
  // Whom her light is for besides the two: fills the list with {point(out)} and says how ('only', 'calm', 'fight'), or null. Asked as she casts.
  set patients(fn){patients=typeof fn==='function'?fn:null;},
  // Somebody to fight who is not of the field (party-rival.js), or null.
  set rival(value){rival=value;},get rival(){return rival;},
  // One clip of Elena's own, in play (a herb pulled out of the ground).
  perform(clip,{id='elena',seconds=null,rate=1,from=0}={}){const body=bodies.get(id);if(!members.includes(id)||!body?.length(clip))return 0;endCast();const time=seconds??(body.length(clip)-from)/rate;performing={id,left:time};body.play(clip,{rate,loop:false,restart:true,time:from});if(id===allyId)ally?.hold(time);return time;},
  // What she does with her hands in play, over her standing clip (party-gather.js: {at, draw(dt,body)}), or null.
  act(what){acting=what??null;},
  // His arms and legs stop answering: 0 as ever, 1 hardly at all.
  set numb(value){numb=Math.max(0,Math.min(1,value));},get numb(){return numb;},get ghost(){return ghost;},
  // Her light at a place, outside of play (a beat of a told scene). vain: it comes and does not hold.
  glow(at,{vain=false,fade=1,chest=null,close=false}={}){if(!magic)return;const y=heightAt(at.x,at.z);
   // A picture taken near the two (close): the light is under her hands, not a sign over their faces. It has less left each
   // time it is asked for in vain.
   if(close){const k=vain?Math.max(.25,1.1-fade*.34):1,seconds=vain?.8+.5*k:1.8,under={x:chest?.x??at.x,y:at.y??y,z:chest?.z??at.z};
    // The circle is that of her healing in play (user 2026-12-29: "이 장면에서 나오는 회복 이펙트가 예전 이펙트임"), and nothing of the light of before with it: its star and broken ring stood over his chest.
    // In vain it is small and goes at once. Only without the pictures of light (vfx) is there the plain one.
    if(!vfx()?.blessing?.(under,{kind:'heal',dur:seconds,size:vain?.3+.2*k:.7,column:false})?.length){const s=magic.gather({dark:dark?1:0});s.held=false;s.x=under.x;s.y=(chest?.y??(at.y??y)+.9)+.12;s.z=under.z;s.size=.30+.34*k;s.seconds=seconds-.1;s.strength=k;magic.ring({...under,radius:vain?.5+.35*k:1.15,seconds,dark:dark?1:0,strength:vain?.45*k:.8});}
    sound('v04_heal_prayer',{volume:vain?.32+.4*k:1,rate:vain?.92+.04*k:1});return;}
   const lit=vfx()?.blessing?.({x:at.x,y:at.y??y,z:at.z},{kind:'heal',...(vain?{dur:1.1,size:.72,column:false}:{})});if(!lit?.length)magic.ring({x:at.x,y:at.y??y,z:at.z,radius:vain?1.25:1.7,seconds:vain?1.1:1.8,dark:dark?1:0,strength:vain?.8:1});magic.burst(at.x,(at.y??y)+.55,at.z,{size:vain?.9:1.35,dark:dark?1:0,seconds:vain?.7:.9});sound('v04_heal_prayer',{volume:vain?.68:1,rate:vain?.92:1});},
  // The next heal and blessing are there at once (a step or a lesson that asks for one).
  anew,speak,freshen(){healWait=blessWait=0;},unbless(){if(blessed>0)endBless();},
  // Once per game frame. state: {playing, blocked}.
  update(dt,state){
   playing=!!state?.playing&&!state.blocked;drawDt=Math.min(.1,drawDt+Math.max(0,dt));
   grip();if(!on()||disposed)return;hands.step(Math.max(0,dt));
   const actor=hero();if(!actor)return;kills.step();
   // A model that did not arrive is asked for again: without a body nobody can be played, and no scene of theirs goes on.
   if(state?.ready&&(owner!==actor||scene!==world()?.scene||!job&&(again-=dt)<=0)){again=5;void prepare();}
   if(performing&&(performing.left-=dt)<=0)performing=null;
   if(numb>0){const c=controller();if(c&&Number.isFinite(c.stamina))c.stamina=Math.min(c.stamina,(c.maxStamina??100)*Math.max(.06,1-numb*1.05));}
   swapWait=Math.max(0,swapWait-dt);if(swapWait>SWAP.wait&&!threatTo(actor.position,14))swapWait=SWAP.wait;stepDash(dt);stepCover(dt);healWait=Math.max(0,healWait-dt);stepBless(dt);stepMends(dt);stepSent(dt);
   if(!ready()){face.members=members;face.active=active;face.shown=face.heals=false;face.fresh=face.ghost=face.call=null;face.swap=true;hud?.set(face);return;}
   const dx=actor.position.x-lastX,dz=actor.position.z-lastZ,went=Math.hypot(dx,dz);lastX=actor.position.x;lastZ=actor.position.z;if(dt>0&&went<2){pace+=(went/dt-pace)*Math.min(1,dt*14);if(went>1e-3){const yaw=heading();ahead+=((dx*Math.sin(yaw)+dz*Math.cos(yaw))/went-ahead)*Math.min(1,dt*12);}}
   const inFight=(battle()?.combatCount??0)>0;
   const both=!!ally&&members.includes('elena')&&members.includes('joachim')&&!ally.posted&&!!world().riding?.active;
   if(both!==pillion&&!mount.on){ride(both);if(!pillion&&ally){const yaw=heading(),spot={x:actor.position.x+Math.cos(yaw)*1.15,z:actor.position.z-Math.sin(yaw)*1.15},free=openSpot(api,spot);ally.set(free.x,free.z,yaw);}}
   if(pillion){ally.self.x=actor.position.x;ally.self.z=actor.position.z;ally.self.yaw=heading();}
   if(mount.on&&mount.duo&&ally){const other=mount.played===mount.front?mount.rear:mount.front;ally.self.x=other.x;ally.self.z=other.z;ally.self.yaw=other.yaw;}
   if(playing){if(casterNow())stepCast(dt);if(!pillion&&!(mount.on&&mount.duo))stepAlly(dt,inFight);}
   else if(state?.talking&&!stageAct&&!mount.on&&!pillion)standBy(dt);
   if(!met&&ally&&!ally.posted)met=true;
   if(playing)rest(dt);
   magic?.update(dt);shine(dt);watch();
   hud??=createPartyHud({doc,host:root,onPick:id=>{if(id!==active)ask();},onSkill:held=>skillHeld(held)});
   const b=battle();face.members=members;face.active=active;face.shown=playing;face.heals=casterNow()&&!world().riding?.active;face.fresh=playing?fresh:null;face.ghost=ghost;face.call=call;face.swap=mayswap;hud.set(face);if(playing)fresh=null;
   for(const id of members){hud.life(id,id===active?(b?.playerHp??1)/(b?.playerMaxHp||1):health.get(id)??1);hud.breath(id,breathOf(id));}hud.cooldown(healWait/CAST.heal.wait);hud.blessing(blessed/CAST.bless.seconds);hud.waiting(swapSpan>SWAP.wait&&swapWait>0?swapWait/swapSpan:0);
  },
  // A map trip or the title: bodies and light go with the player model that is leaving.
  leave(){faced=null;endCast();dropCircles();stageAct=null;veiled=false;performing=null;release();hud?.set({members,active,shown:false,heals:false});},
  // Elena's ribbon on Joachim's arm: not before she ties it there (content.RIBBON, chapter-stage.js).
  tie(on){if(on===tied)return;tied=on;bodies.get('joachim')?.tie?.(on);},
  deeds,
  // How many of the raid each of them has brought down ({elena, joachim}; null: not counted), and a new raid (party-kills.js).
  get kills(){return kills.counts;},resetKills(){kills.reset();},spared(foe){kills.fell(foe,null);},
  revive(){for(const id of members){health.set(id,1);breath.set(id,1);}endCast();},
  inspect:()=>({members:[...members],active,ready:ready(),pace,casting:casting?.kind??null,ally:ally?{id:allyId,...ally.self,busy:ally.busy}:null,hidden:hidden.length,magic:magic?.inspect()??null,healWait,blessed,blessWait,pillion,mount:mount.on?mount.stage:null,fencing,ghost,call,numb,staged:!!stageAct,fencer:!!fencer,target:ally?.target?.id??ally?.target?.kind??null}),
  dispose(){if(disposed)return;this.leave();disposed=true;grip();doc.removeEventListener('keydown',onKey,true);hud?.dispose();hud=null;},
 };
}
