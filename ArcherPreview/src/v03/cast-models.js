// Story cast with real models. Roles reuse the resident sheets the dialogue
// portraits already cast (driver = blacksmith, chief = merchant, innkeeper =
// farmer). Models load through the NPC world runtime, so they get exactly the
// NPC toon bands, outline and interior ink the rest of the game uses. Roles
// without a model (or any load failure) keep the block placeholder.
//
// Motion is driven here, once per rendered frame: a looping idle, and only
// while the player talks to an actor its gaze (neck + head, like the monsters'
// watch look) follows the player, easing back afterwards. Bodies never turn.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ACTOR_VISUALS,createActorVisual} from './placeholder-actor.js';
import {CAST_ENTRIES} from './cast-catalog.js';
import {AmbientView} from '../ambient-view.js';
import {createSeatedInstructor} from './seated-instructor.js';
import {withResidentFaceRig} from './resident-face-models.js';
import {createFaceLine} from './face-line.js';
import {shapeFace} from './face-care.js';
import jeffreyLines from './data/face-line-jeffrey.json' with {type:'json'};
import {castSpec,createDirectCastWorld} from './cast-direct.js';
import {createCastLife} from './cast-life.js';
import {createEyes} from './eye-line.js';
import {lightenCast} from './cast-lighter.js';
import {fastOn} from '../fast-switch.js';
import {STANCES,createStance} from './villager-stance.js';
import {createRunStep} from './cast-run.js';
import {blockBodies} from './body-block.js';
import {loadSharedPaint} from './shared-paint.js';
import {careForClipsInTurn} from './joint-care.js';
import {bossPreparationFrame,preparationCovered} from '../boss-preparation.js';
import {OWN,postureOn,standWellInTurn} from './posture.js';

// The driver (coachman), Halian (chief-son) and young Elena have models of their own (cast-direct.js,
// 2026-12-02); they used to borrow the blacksmith and the vigilante sheets.
export const CAST_MODELS=Object.freeze({
 smith:'moonforest-resident2-blacksmith',
 innkeeper:'moonforest-tripo-farmer',
 elder:'moonforest-tripo-elder-woman',
 herbalist:'moonforest-tripo-herbalist',
 youth:'moonforest-tripo-youth',
 chief:'moonforest-tripo-merchant',
});
const NECK=.62;   // the neck's share of a look aside: on these rigs a turn of the head alone pulls the jaw long
const MODEL_HEIGHT=1.85,IDLE='Idle_Stand',GAZE_IN=.35,GAZE_OUT=.8,GAZE_LINGER=1.2,EYE_HEIGHT=1.45;
// Living cast (2026-11-19, user: NPCs stood frozen): idle fidgets, a short
// stroll around home when given room (roam), a stop and a look when the player
// comes close, and the whole body turning to face whoever talks to them.
const WALK='Casual_Walk',WALK_SPEED=.95,TURN_RATE=3.2,FADE=.3,NOTICE=3.4;
// Natural in-place turn thresholds (radians): small angles use neck/head gaze only
// so boots stay planted; wider turns step around with Casual_Walk until aligned.
const PROXIMITY_TURN_START=.48,TALK_TURN_START=.42,TURN_STEP_STOP=.08;
const FIDGETS=Object.freeze(['Stand_and_Chat','Agree_Gesture','Listening_Gesture']);
// Clips a model cannot play cleanly. The blacksmith's apron is skinned to his
// right hand: in Agree_Gesture the hand to the chest drags the apron up like
// cheese (2026-11-20, user; seen at 1.0-1.5 s of the clip in the game).
const SKIP_CLIPS=Object.freeze({'moonforest-tripo-blacksmith':new Set(['Agree_Gesture'])});
const STAND_IN=Object.freeze({Agree_Gesture:'Talk_with_Hands_Open'});
const TALK_CLIPS=Object.freeze(['Talk_with_Hands_Open','Listening_Gesture']);
// Per-role animation cadence & gesture pools so villagers move and react with distinct personalities
// instead of sharing identical Mixamo timing and gestures.
// The grandmother, the innkeeper and the herbalist do not fidget with Agree_Gesture (2026-12-09, user:
// "their movement is grotesque"). Measured on their models: that clip lifts both upper arms to 79-88
// degrees twice in its 13 seconds, hands up to 16 cm above the shoulders, and nods the head through 46
// degrees; every other clip keeps the arms under 45 degrees and the hands below the shoulders.
export const CAST_PROFILES=Object.freeze({
 elder:Object.freeze({animRate:.84,walkRate:.86,fidgetChance:.26,roamChance:.32,fidgets:Object.freeze(['Listening_Gesture']),talk:Object.freeze(['Listening_Gesture','Talk_with_Hands_Open'])}),
 innkeeper:Object.freeze({animRate:.92,walkRate:1,fidgetChance:.40,roamChance:.55,fidgets:Object.freeze(['Listening_Gesture']),talk:Object.freeze(['Listening_Gesture','Talk_with_Hands_Open'])}),
 // The chief stands with his arms crossed, whether he is spoken to or not (villager-stance.js; user 2026-12-23), and does nothing else with them.
 chief:Object.freeze({animRate:.88,walkRate:.92,stance:'crossed',fidgetChance:0,roamChance:.38,fidgets:Object.freeze(['Idle_Stand']),talk:Object.freeze(['Idle_Stand'])}),
 herbalist:Object.freeze({animRate:.94,walkRate:.94,fidgetChance:.36,roamChance:.45,fidgets:Object.freeze(['Listening_Gesture']),talk:Object.freeze(['Listening_Gesture','Talk_with_Hands_Open'])}),
 smith:Object.freeze({animRate:.95,walkRate:.95,fidgetChance:.30,roamChance:.32,fidgets:Object.freeze(['Stand_and_Chat','Listening_Gesture']),talk:Object.freeze(['Talk_with_Hands_Open','Listening_Gesture'])}),
 youth:Object.freeze({animRate:1.06,walkRate:1.08,fidgetChance:.52,roamChance:.65,fidgets:FIDGETS,talk:Object.freeze(['Talk_with_Hands_Open','Listening_Gesture'])}),
 // On watch: they look about, they do not chat with their hands.
 'trainee-boy':Object.freeze({animRate:1.08,walkRate:1.12,fidgetChance:.4,roamChance:0,fidgets:FIDGETS,talk:Object.freeze(['Talk_with_Hands_Open','Listening_Gesture'])}),
 'trainee-girl':Object.freeze({animRate:1,walkRate:1.08,fidgetChance:.3,roamChance:0,fidgets:FIDGETS,talk:Object.freeze(['Stand_and_Chat','Listening_Gesture'])}),
 guard:Object.freeze({animRate:.96,walkRate:1,fidgetChance:.12,roamChance:.5,fidgets:Object.freeze(['Listening_Gesture']),talk:Object.freeze(['Listening_Gesture','Talk_with_Hands_Open'])}),
 // The coachman's rig has no Listening_Gesture: with the shared pool he raised his right hand on every
 // line (2026-12-08, user). He alternates his own calm chat with one made of his standing (posture.js makes): one hand, twice in six seconds.
 driver:Object.freeze({animRate:.97,walkRate:.97,fidgetChance:.35,roamChance:.45,fidgets:FIDGETS,talk:Object.freeze(['Stand_and_Chat','Listening_Gesture'])}),
 // Halian's Stand_and_Chat is a long stretch with both hands over his head (measured 2026-12-23: 1.87 m, his head at 1.52):
 // he had it while Elena accused him. He stands still, whether he is spoken to or not.
 // Joachim at his post (chapter 2): his eyes are on Elena from as far as he does it beside her (party.js SIGHT, user 2026-12-23), by
 // the same neck (living-face.js watch).
 joachim:Object.freeze({animRate:1,walkRate:1,fidgetChance:0,roamChance:0,notice:9,watches:true,fidgets:Object.freeze(['Idle_Stand']),talk:Object.freeze(['Idle_Stand'])}),
 vivian:Object.freeze({animRate:.9,walkRate:1,fidgetChance:0,roamChance:0,fidgets:Object.freeze(['Idle_Stand']),talk:Object.freeze(['Idle_Stand'])}),
 // (The clip he speaks with, and his hand on the red cord of his sword, are made of his idle: posture.js.)
 'chief-son':Object.freeze({animRate:.96,walkRate:1,fidgetChance:.5,roamChance:.4,fidgets:Object.freeze(['Touch_Cord','Idle_Stand']),talk:Object.freeze(['Talk_with_Hands_Open']),habit:'Touch_Cord'}),
});
// Who runs when the pace asks for it (cast-run.js), instead of a walk played ever faster.
const RUNNERS=new Set(['youth','trainee-boy','trainee-girl']);
// Lines that depend on where a face is seen from (face-line.js): the edge of the jaw on the camera's side, the ridge of the nose on the other. Only for a head of its own.
const LINES=Object.freeze({youth:jeffreyLines});
// A head too small for its body (user 2026-12-28, twice: "제프리 머리크기가 이상할정도로 작음"): the joint is made larger, so the approved net and paint stay as they are and all that
// hangs from the head (lids, mouth, jaw line, eyes, ink) grows with it. Jeffrey's was 28 cm from chin to hair, six of them to his height; at 1.18 it was as large as Joachim's,
// and the user asked for a little less ("보초병 조금만 더 키워줘. 제프리는 조금만 줄여줘"); the watchman's, an eighth of his height, grows a little too. No clip scales a joint.
// Baltan's two pupils the other way round (user 2026-12-29: "아이모델 크기가 비정상적으로 큼 특히 머리가 너무 큼. 다른 캐릭터들과 어느정도 규격을 맞춰야 함"): 32 cm of head on 132 cm, where Elena has 25 on 160.
// Now 23 cm on about 124, a child's share beside theirs.
export const HEADS=Object.freeze({youth:Object.freeze({head:1.13,neck:1.07}),guard:Object.freeze({head:1.12,neck:1.06}),'trainee-boy':Object.freeze({head:.72,neck:.84}),'trainee-girl':Object.freeze({head:.75,neck:.86})});
export function growHead(nodes,size){
 const joint=name=>nodes?.find(node=>new RegExp('(^|[: .])'+name+'$').test(node.name)),neck=joint('Neck'),head=joint('Head');if(!size||!neck||!head)return false;
 neck.scaling.setAll(size.neck);head.scaling.setAll(size.head/size.neck);neck.markAsDirty?.();head.markAsDirty?.();return true;
}
// Going round somebody: how much of each step goes to the side, and how near a corner that is taken counts as reached.
const PASS=Object.freeze({aside:.35,near:.95}),crowd=[],stepTo={x:0,z:0},stepFrom={x:0,z:0};
const DEFAULT_PROFILE=Object.freeze({animRate:1,walkRate:1,fidgetChance:.4,roamChance:.55,fidgets:FIDGETS,talk:TALK_CLIPS});
// What the living face may do of itself (cast-life.js): look about when nobody is there; only breathe under a story's own pose; and nothing else than what it is told on a held seat.
const AT_EASE=Object.freeze({look:true,breath:1}),TOLD=Object.freeze({look:false,breath:.8}),SEATED=Object.freeze({look:true,breath:1,seated:true}),LAID=Object.freeze({look:false,breath:.8,seated:true});
// Seconds somebody held in a seat goes on looking at whom he has just spoken to (look()).
const LOOK_AFTER=1.4;
// Held in a seat with somebody beside him: seconds (at least, at random) that he looks at them, and at the road before him.
const HEED=Object.freeze({speaks:[[1.7,1.3],[.9,.9]],listens:[[1.2,.9],[3.6,3.4]]});
// Seconds between two of the same gesture in a conversation, and until a habit shows in it.
const TALK_GAP=25,HABIT_AFTER=5;
const STANCE_FADE=.45,NO_STANCE=Object.freeze({apply(){}});
const RETRY_LIMIT=3,RETRY_MS=2500,LATE_RETRY_MS=30000;
const UP=new Vector3(0,1,0),clamp=(value,limit)=>Math.max(-limit,Math.min(limit,value));
const quatY=yaw=>[0,Math.sin(yaw/2),0,Math.cos(yaw/2)];
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const ease=value=>value*value*(3-2*value);

// Neck then head turn toward a world point, measured along the rig's own
// headfront marker; applied after each idle sample, so nothing accumulates.
function createGaze(asset){
 const find=name=>asset.transformNodes.find(node=>node.name===name||node.name.endsWith(' '+name)||node.name.endsWith('.'+name));
 const spine1=find('mixamorig:Spine1'),spine2=find('mixamorig:Spine2'),neck=find('mixamorig:Neck'),head=find('mixamorig:Head'),front=find('headfront');
 if(!neck||!head||!front)return null;
 const origin=new Vector3(),forward=new Vector3(),right=new Vector3(),delta=new Quaternion(),desired=new Quaternion(),parent=new Quaternion();
 // The sampler has just built every matrix of the body, parents first; what is turned after it is marked. So a plain
 // computeWorldMatrix() is right here and builds only what hangs from the turned joint (pose-matrices.js createJointLine): forced, each call
 // built the whole way up to the root again, a fifth of what the villagers cost a frame (2026-12-24).
 const belowNeck=neck.getDescendants(false),belowSpine=(spine1??spine2??neck).getDescendants(false);
 const direction=()=>{head.computeWorldMatrix();front.computeWorldMatrix();origin.copyFrom(head.getAbsolutePosition());forward.copyFrom(front.getAbsolutePosition()).subtractInPlace(origin);return forward.lengthSquared()>1e-10;};
 const rotate=(node,axis,radians)=>{
  if(Math.abs(radians)<1e-6||!node?.rotationQuaternion||!node.parent)return;
  node.computeWorldMatrix();Quaternion.RotationAxisToRef(axis,radians,delta);delta.multiplyToRef(node.absoluteRotationQuaternion,desired);
  node.parent.computeWorldMatrix();parent.copyFrom(node.parent.absoluteRotationQuaternion).conjugateInPlace();parent.multiplyToRef(desired,node.rotationQuaternion);node.rotationQuaternion.normalize();
  node.markAsDirty();
 };
 const aim=(node,target,weight,yawLimit,pitchLimit,downLimit=pitchLimit)=>{
  if(!direction())return;
  const yaw=Math.atan2(forward.x,forward.z),want=Math.atan2(target.x-origin.x,target.z-origin.z);
  rotate(node,UP,clamp(wrap(want-yaw),yawLimit)*weight);
  if(!direction())return;
  const now=Math.atan2(forward.x,forward.z);right.set(Math.cos(now),0,-Math.sin(now));
  const pitch=Math.atan2(forward.y,Math.hypot(forward.x,forward.z)),wantPitch=Math.atan2(target.y-origin.y,Math.hypot(target.x-origin.x,target.z-origin.z));
  const dp=wantPitch-pitch;
  rotate(node,right,-Math.max(-downLimit,Math.min(pitchLimit,dp))*weight);
 };
 // Horizontal yaw stays mostly on the neck (chin skinning), while downward pitch is shared across Spine1/Spine2, a strictly capped neck (<=0.08 rad), and head.
 return {apply(target,weight){
  if(weight<=0)return;
  let leanedSpine=false;
  if((spine1||spine2)&&direction()){
   const now=Math.atan2(forward.x,forward.z);
   const pitch=Math.atan2(forward.y,Math.hypot(forward.x,forward.z)),wantPitch=Math.atan2(target.y-origin.y,Math.hypot(target.x-origin.x,target.z-origin.z));
   const down=pitch-wantPitch;
   if(down>.04){
    right.set(Math.cos(now),0,-Math.sin(now));
    const s1=spine1?Math.min(down*.22,.16)*weight:0,s2=spine2?Math.min(down*.24,.18)*weight:0;
    if(s1){rotate(spine1,right,s1);spine2?.markAsDirty();leanedSpine=true;}
    if(s2){rotate(spine2,right,s2);leanedSpine=true;}
    if(leanedSpine){neck.markAsDirty();head.markAsDirty();}
   }
  }
  aim(neck,target,weight*.85,.42,.12,.08);
  aim(head,target,weight*.45,.12,.08,.16);
  const below=leanedSpine?belowSpine:belowNeck;
  for(let i=0;i<below.length;i++)below[i].computeWorldMatrix?.();
 }};
}

// The head stays on the shoulders (2026-12-22, user: "제나 목 왜저래 무섭다"). Measured on her model: Listening_Gesture
// leans the head 34 degrees, twice what she holds standing, while the neck stays where it is, so the throat looked
// broken. After each sample the neck and the head go part of the way back to the standing pose's own angles.
const CALM=Object.freeze({gesture:.66,rest:.28});
// Nothing here moves a joint: the herbalist's long neck is shortened in her model (scripts/cast-rig/neck/shorten.py, user 2026-12-24). It used to
// be set down here after each sample, and a held pose, which returns before this, stood with the long one.
function createCalmHead(asset){
 const find=name=>asset.transformNodes.find(node=>node.name===name||node.name.endsWith(' '+name)||node.name.endsWith('.'+name));
 const joints=[find('mixamorig:Neck'),find('mixamorig:Head')].filter(node=>node?.rotationQuaternion).map(node=>({node,rest:node.rotationQuaternion.clone()}));
 let known=false;
 return {
  get known(){return known;},
  // The pose on the nodes right now is the standing one.
  learn(){for(const joint of joints)joint.rest.copyFrom(joint.node.rotationQuaternion);known=true;},
  apply(weight){if(!known||!(weight>0))return;for(const {node,rest} of joints){Quaternion.SlerpToRef(node.rotationQuaternion,rest,weight,node.rotationQuaternion);node.markAsDirty();}},
 };
}

// direct: options for cast-direct.js models ({load, initializeDecoders}; tests).
export function createCastVisuals({getWorld,fallback=createActorVisual,loadRuntime,now=()=>performance.now(),direct:directOptions={}}={}){
 let runtime=null,runtimeScene=null,serial=0,observer=null,last=0;
 const actors=new Set();
 const view=new AmbientView();
 const load=loadRuntime??(async world=>{
  const [{createNpcWorld},{ASSET_CATALOG}]=await Promise.all([import('../npc-world.js'),import('../asset-catalog.js')]);
  const own=new Set(CAST_ENTRIES.map(entry=>entry.assetId));
  const catalog={...ASSET_CATALOG,entries:[...[...ASSET_CATALOG.entries.filter(entry=>!own.has(entry.assetId)),...CAST_ENTRIES].map(withResidentFaceRig)]};
  const npc=createNpcWorld({world,catalog,getCatalog:()=>catalog,hydrate:async()=>[],storage:null,onError:error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] cast model',error);}});
  npc.setPaused(true);// this module samples the clips itself
  return npc;
 });
 function ensure(){
  const world=getWorld();
  watchScene(world);
  if(!runtime){const loading=runtime=Promise.resolve().then(()=>load(world));loading.catch(()=>{if(runtime===loading)runtime=null;});}
  return runtime;
 }
 // The per-frame tick of this scene's actors (shared runtime or not); a new scene drops the old runtime.
 function watchScene(world){
  if(observer&&runtimeScene===world.scene)return;
  observer?.remove?.();observer=null;runtimeScene=world.scene;runtime=null;
  const scene=world.scene;last=0;
  observer=scene.onBeforeRenderObservable.add(()=>{const t=now(),dt=last?Math.min(.1,Math.max(0,(t-last)/1000)):0;last=t;view.prepare(world);for(const actor of actors)actor.tick(dt);});
  observer.remove=()=>scene.onBeforeRenderObservable.remove(observer);
 }
 function create(scene,key,{id=key,requireModel=false}={}){
  if(key==='sword-instructor')return createSeatedInstructor(scene,undefined,undefined,getWorld());
  // A role with a model of its own (cast-direct.js) loads it per actor; the rest share the NPC runtime.
  const direct=castSpec(key)??null,assetId=direct?.id??CAST_MODELS[key];
  if(!assetId)return fallback(scene,key,{id});
  const spec=ACTOR_VISUALS[key]??{label:key,height:1.7},scale=(spec.height??1.7)/(direct?.height??MODEL_HEIGHT);
  let eyes=null,directWorld=null,lighter=null,line=null,life=null,attention=null,fixed=false,further=0,attended=0,heeds=false,heedLeft=1.5,talked=false;
  const instanceId=`v03-cast-${String(id).replace(/[^A-Za-z0-9._:-]/g,'-')}-${++serial}`;
  let pose=null,ready=false,disposed=false,npc=null,block=null,wake=null,overlay=null,overlayEvery=0;
  let clock=Math.random()*4,watch=null,gaze=null,calm=null,run=null,calmWeight=CALM.rest,stance=null,stanceWeight=1,gazeWeight=0,releaseAt=0,time=0,pending=0;const eye=new Vector3();
  const stagger=(serial*.61803398875)%1;
  let unseen=false,sleeping=false,hiddenInterval=0,scriptedWalk=false,ownIdle=null;
  // A held pose (hold()): one clip at one time, sampled once; the story moves the root (the driver on the
  // wagon bench). An overlay still runs over it. heldSample is the sampler's input, reused.
  let held=null,heldSampled=false;
  // drive: somebody else moves this body ({x,y,z,yaw,speed}, militia/militia.js); it only steps in time. layer: a pose of its own over
  // whatever clip plays, every drawn frame; true: the head is its own too. easy: 1, or a slower walk (a wound).
  let drive=null,layer=null,easy=1;const heldSample=[{clipId:IDLE,time:0,weight:1}];
  // The sampler's input for one clip and for a fade between two (it reads them during the call only),
  // and the point position returns: rewritten in place each time.
  const oneClip=[{clipId:IDLE,time:0,weight:1}],twoClips=[{clipId:IDLE,time:0,weight:0},{clipId:IDLE,time:0,weight:1}],where={x:0,z:0};
  const transform=()=>({position:pose.position,rotation:quatY(pose.yaw),scale});
  // A failed load (often a transient abort while a map trip settles) shows the
  // block for now and retries; a later success replaces the block with the
  // model (2026-11-19: the driver stayed a block for the rest of the session).
  let attempts=0;
  const swapToBlock=error=>{
   if(disposed)return;actors.delete(actor);console.warn('[MoonForest 0.4] cast model unavailable',key,error);
   if(requireModel)return; // The opening owns its retry and keeps its cover.
   if(!block){block=fallback(scene,key,{id});if(pose)block.place(...pose.position,pose.yaw);}
   // After the quick tries it asks again every half minute: on a bad connection a person stayed a block for the whole session (2026-12-25).
   if(!scene.isDisposed)setTimeout(()=>{if(!disposed&&!scene.isDisposed)void spawn();},++attempts<=RETRY_LIMIT?RETRY_MS*attempts:LATE_RETRY_MS)?.unref?.();
  };
  // The face on the pose of this frame. at: somebody to look at, by the neck of living-face.js; undefined: the gaze below has done it.
  const alive=(record,dt,may,at)=>{const living=record.living;if(!living)return;living.set(may);if(at!==undefined)living.watch(at,NECK,at&&at===attention?further:0);living.update(dt);};
  // Pose the root directly: the shared runtime's own setters refuse records
  // once its map bookkeeping moves on, and this actor is owned by the story.
  const apply=record=>{const root=record.encounter.actor,yaw=pose.yaw,p=pose.position;root.position.copyFromFloats(p[0],p[1],p[2]);root.rotationQuaternion?.copyFromFloats(0,Math.sin(yaw/2),0,Math.cos(yaw/2));root.computeWorldMatrix(true);};
  // Behaviour state (all per actor, no per-frame allocation).
  const live={people:null,walkYaw:null,walkHeight:null,walkSpeed:WALK_SPEED,actualSpeed:WALK_SPEED,route:null,routeIndex:0,gestureLeft:0,mode:'idle',turning:false,clip:IDLE,from:null,fromTime:0,fade:0,fromStill:false,clipTime:0,next:2+Math.random()*4,target:{x:0,z:0},around:null,pushed:false,roam:null,talking:false,talkIndex:0,yaw:null,face:null,stand:null,turnsIn:false,free:null};
  const skip=SKIP_CLIPS[assetId];
  const profile=CAST_PROFILES[key]??DEFAULT_PROFILE;
  const notice=profile.notice??NOTICE;
  const roleFidgets=profile.fidgets??FIDGETS,roleTalk=profile.talk??TALK_CLIPS;
  const length=(record,clip)=>skip?.has(clip)?0:record.entry.geometry.clipDurations?.[clip]??0;
  // Some resident rigs (e.g. resident2-blacksmith) use Idle_02 instead of Idle_Stand; resolving
  // the actual idle clip prevents play() from silently staying stuck in Casual_Walk while stopped.
  const idleClip=record=>{
   if(length(record,IDLE))return IDLE;
   const fallbackIdle=record.encounter?.config?.animations?.idle??record.entry?.npc?.defaultClip;
   if(fallbackIdle&&length(record,fallbackIdle))return fallbackIdle;
   const names=Object.keys(record.entry?.geometry?.clipDurations??{});
   return names.find(name=>length(record,name)>0)??IDLE;
  };
  const play=(record,clip)=>{if(clip===live.clip||!length(record,clip))return;live.from=live.clip;live.fromTime=live.clipTime;live.fromStill=false;live.fade=FADE;live.clip=clip;live.clipTime=0;};
  const turnToward=(yaw,dt)=>{const step=wrap(yaw-live.yaw);live.yaw+=clamp(step,TURN_RATE*dt);pose.yaw=live.yaw;return Math.abs(step)<.05;};
  function chooseIdle(record){
   scriptedWalk=false;
   const baseIdle=idleClip(record);
   const fidget=Math.random()<profile.fidgetChance?roleFidgets[Math.floor(Math.random()*roleFidgets.length)]:baseIdle;
   // The clip runs at the role's own rate, so the wait is counted in the same seconds: the next choice
   // used to come before a slowed gesture had finished.
   play(record,length(record,fidget)?fidget:baseIdle);live.mode='idle';live.next=Math.max(3,length(record,live.clip)||3)/profile.animRate*(1+Math.random()*.6);
  }
  // A fidget is made once. When its clip ends the actor settles back on the standing idle, also while
  // the player stands close: the close branch in behave() returns before the next choice, so a gesture
  // used to loop for as long as someone stood there, and away from the player it ran on into a second
  // pass that was cut wherever the wait ran out (2026-12-09).
  function settleFidget(record){
   if(live.mode!=='idle'||live.gestureLeft>0)return;
   const base=idleClip(record);
   if(live.clip!==base&&live.clip!==WALK&&live.clipTime>=length(record,live.clip)-FADE)play(record,base);
  }
  function chooseWalk(record){
   const roam=live.roam;if(!roam||!length(record,WALK))return false;
   const fromHome=Math.hypot(pose.position[0]-roam.home.x,pose.position[2]-roam.home.z);
   const returnHome=fromHome>roam.radius*.85;
   const minStep=Math.min(.75,roam.radius*.3);
   for(let i=0;i<8;i++){
    const angle=Math.random()*Math.PI*2;
    const distance=returnHome?roam.radius*(.08+Math.random()*.32):roam.radius*(.35+Math.random()*.65);
    const x=roam.home.x+Math.cos(angle)*distance,z=roam.home.z+Math.sin(angle)*distance;
    if(Math.hypot(x-pose.position[0],z-pose.position[2])<minStep)continue;
    const mx=(x+pose.position[0])/2,mz=(z+pose.position[2])/2;
    if(roam.free&&(!roam.free(x,z)||!roam.free(mx,mz)))continue;
    live.target.x=x;live.target.z=z;live.mode='walk';live.actualSpeed=WALK_SPEED*profile.walkRate;play(record,WALK);live.next=12;return true;
   }
   if(returnHome&&(!roam.free||roam.free(roam.home.x,roam.home.z))){
    live.target.x=roam.home.x;live.target.z=roam.home.z;live.mode='walk';live.actualSpeed=WALK_SPEED*profile.walkRate;play(record,WALK);live.next=12;return true;
   }
   return false;
  }
  // In a conversation he stands and listens; the hand goes up while he speaks himself, and never twice within TALK_GAP seconds in the same way; what is a habit of his
  // (CAST_PROFILES habit) he does once in it, while he listens (user 2026-12-26: "대화 중 이런 행동 나오는건 좋다고 봄. 반복적으로 계속 나오지만 않으면 됨"). Until then the talk clips
  // followed on each other for as long as the window was open.
  const said=new Map();let talked2=0,habitDone=false;
  function nextTalk(record){
   const speaks=record.living?record.living.speaking===true:true,rest=idleClip(record);let next=null;
   if(speaks)for(let i=0;i<roleTalk.length&&!next;i++){live.talkIndex=(live.talkIndex+1)%roleTalk.length;const clip=roleTalk[live.talkIndex];if(clip!==rest&&length(record,clip)&&!(time-(said.get(clip)??-99)<TALK_GAP))next=clip;}
   else if(profile.habit&&!habitDone&&time-talked2>HABIT_AFTER&&length(record,profile.habit)){next=profile.habit;habitDone=true;}
   if(next)said.set(next,time);else next=rest;
   if(next!==live.clip&&length(record,next))play(record,next);
  }
   function behave(record,dt){
   live.yaw??=pose.yaw;live.next-=dt;
   if(!length(record,live.clip))live.clip=idleClip(record);
   const player=live.roam?.player?.()??null,at=watch?.();
   const base=idleClip(record),canWalkTurn=length(record,WALK)>0;
   if(at){
    if(live.mode!=='talk'){talked2=time;habitDone=time-(said.get(profile.habit)??-99)<TALK_GAP;}
    // In conversation: step around with Casual_Walk when facing away, then talk with the hands.
    const wantYaw=Math.atan2(at.x-pose.position[0],at.z-pose.position[2]);
    live.mode='talk';
    if(canWalkTurn){
     const diff=Math.abs(wrap(wantYaw-live.yaw));
     if(!live.turning&&diff>=TALK_TURN_START)live.turning=true;
     if(live.turning){
      play(record,WALK);
      turnToward(wantYaw,dt*1.35);
      if(Math.abs(wrap(wantYaw-live.yaw))<=TURN_STEP_STOP){live.turning=false;nextTalk(record);}
      return;
     }
    }else{
     turnToward(wantYaw,dt*2.1);
    }
    if(live.gestureLeft>0)live.gestureLeft-=dt;
    if(live.clip===base||live.clip===WALK||live.clipTime>=length(record,live.clip)-(live.clip===base?0:FADE))nextTalk(record);
    return;
   }
   // Out of a conversation the actor rests on the standing idle first: a fidget drawn here was cut 2.5 s in.
   if(live.mode==='talk'){live.turning=false;if(live.walkYaw!==null){live.mode='walk';play(record,WALK);live.next=20;}else{scriptedWalk=false;play(record,base);live.mode='idle';live.next=2.5;}}
   // Someone close by: stop strolling, look over with neck/head gaze, and step-turn with Casual_Walk
   // only when the player is wide enough to need a body turn (never sliding rigid feet in Idle_Stand).
   const dx=player?player.x-pose.position[0]:0,dz=player?player.z-pose.position[2]:0,close=player&&dx*dx+dz*dz<notice*notice;
   live.face=close?player:null;
   if(close&&live.walkYaw===null&&live.gestureLeft<=0){
    const wantYaw=Math.atan2(dx,dz),diff=Math.abs(wrap(wantYaw-live.yaw));
    if(live.mode==='walk'){
     scriptedWalk=false;live.mode='idle';
     if(canWalkTurn&&diff>TURN_STEP_STOP){live.turning=true;play(record,WALK);}
     else{live.turning=false;play(record,base);}
    }
    const inFidget=live.mode==='idle'&&live.clip!==base&&live.clip!==WALK;
    if(inFidget){
     if(live.clipTime>=length(record,live.clip)-FADE){
      if(canWalkTurn&&diff>=PROXIMITY_TURN_START){live.turning=true;play(record,WALK);}
      else play(record,base);
     }
     return;
    }
    if(canWalkTurn){
     if(!live.turning&&diff>=PROXIMITY_TURN_START){live.turning=true;play(record,WALK);}
     if(live.turning){
      play(record,WALK);
      turnToward(wantYaw,dt*.80);
      if(Math.abs(wrap(wantYaw-live.yaw))<=TURN_STEP_STOP){live.turning=false;play(record,base);}
     }else if(live.clip!==base){
      play(record,base);
     }
    }else{
     turnToward(wantYaw,dt*.5);
    }
    return;
   }
   // He keeps this place (stand()): turned to somebody, or just come, he steps round until he looks out again.
   if(live.stand!==null&&live.mode!=='walk'&&live.gestureLeft<=0){
    const off=Math.abs(wrap(live.stand-live.yaw));
    if(canWalkTurn?off>=(live.turning?TURN_STEP_STOP:PROXIMITY_TURN_START):off>.02){if(canWalkTurn){live.turning=true;play(record,WALK);}turnToward(live.stand,dt*.80);return;}
   }
   if(live.turning){live.turning=false;if(live.mode!=='walk')play(record,base);}
   settleFidget(record);
   if(live.gestureLeft>0){live.gestureLeft-=dt;if(live.gestureLeft<=0)chooseIdle(record);return;}
   if(live.mode==='walk'){
    // Somebody stands where the way goes: near enough is there (around, below).
    const tx=live.target.x-pose.position[0],tz=live.target.z-pose.position[2],far=Math.hypot(tx,tz)||1e-6,gap=far-(live.pushed?PASS.near:0);live.pushed=false;
    // A route (walkTo via): the next corner follows on without stopping.
    if(gap<.15&&live.route&&++live.routeIndex<live.route.length){const p=live.route[live.routeIndex];live.target.x=p.x;live.target.z=p.z;live.next=20;if(!(run?.weight>.5))return;return behave(record,dt);}
    if(gap<.15||live.next<=0){live.route=null;const turnsIn=live.turnsIn&&live.walkYaw!==null;if(turnsIn)live.stand=live.walkYaw;else if(live.walkYaw!==null){live.yaw=live.walkYaw;pose.yaw=live.walkYaw;}live.walkYaw=null;scriptedWalk=false;chooseIdle(record);if(turnsIn&&canWalkTurn){live.turning=true;play(record,WALK);}return;}
    const aligned=turnToward(Math.atan2(tx,tz),dt);const pace=live.walkYaw!==null?live.walkSpeed:WALK_SPEED*profile.walkRate*easy,
     // A runner takes a bend without slowing down to a creep.
     speed=aligned||run?.weight>.5&&Math.abs(wrap(Math.atan2(tx,tz)-live.yaw))<.9?pace:pace*.35,step=Math.min(far,speed*dt);
    let x=pose.position[0]+tx/far*step,z=pose.position[2]+tz/far*step;
    // He goes round whoever stands in his way (walkTo around): out on the edge of their place, always a little to one side.
    let n=live.around?live.around(crowd):0;if(live.people)n=live.people(crowd,n);stepTo.x=x;stepTo.z=z;stepFrom.x=pose.position[0];stepFrom.z=pose.position[2];
    if(n>0&&blockBodies(stepTo,stepFrom,crowd,n)>0){stepTo.x=x+tz/far*PASS.aside*step;stepTo.z=z-tx/far*PASS.aside*step;blockBodies(stepTo,stepFrom,crowd,n);x=stepTo.x;z=stepTo.z;live.pushed=true;if(live.free&&!live.free(x,z)){x=stepFrom.x;z=stepFrom.z;}}
    if(live.walkYaw===null&&!scriptedWalk&&live.roam?.free&&!live.roam.free(x,z)){chooseIdle(record);return;}
    pose.position[0]=x;pose.position[2]=z;pose.position[1]=(live.walkHeight??live.roam?.heightAt)?.(x,z)??pose.position[1];
    live.actualSpeed=dt>1e-5?step/dt:pace;
    // Stay within the authored roam range around home: if nudged outside, head back toward home.
    if(live.walkYaw===null&&!scriptedWalk&&live.roam&&Math.hypot(x-live.roam.home.x,z-live.roam.home.z)>live.roam.radius*1.05){
     live.target.x=live.roam.home.x;live.target.z=live.roam.home.z;
    }
    return;
   }
   if(live.next<=0){if(!(live.roam&&live.stand===null&&Math.random()<profile.roamChance&&chooseWalk(record)))chooseIdle(record);}
  }
  const actor={
   tick(dt,force=false){
    if(!ready||disposed)return;const record=npc.get(instanceId);if(!record?.ready)return;
    if(drive){const p=pose.position;p[0]=drive.x;p[1]=drive.y;p[2]=drive.z;pose.yaw=live.yaw=drive.yaw;}
    // Presentation tiers (CLAUDE.md): near or talking every frame, mid range
    // at 30 Hz, far at 15 Hz; behaviour and walking still advance by the
    // accumulated time (2026-11-20: five village folk sampled every frame).
    pending+=dt;
    const cam=scene.activeCamera?.globalPosition;let interval=0;
    if(overlay)interval=overlayEvery;
    else if(drive)interval=0;
    else if(cam&&!watch&&live.mode!=='talk'){const dx=cam.x-pose.position[0],dz=cam.z-pose.position[2],d2=dx*dx+dz*dz;interval=d2<144?0:d2<900?1/30:1/15;}
    const p=pose.position,player=live.roam?.player?.();
    const hidden=!force&&!overlay&&!watch&&!releaseAt&&!live.gestureLeft&&!scriptedWalk&&
      (!player||(p[0]-player.x)**2+(p[2]-player.z)**2>(notice+1)**2)&&view.hidden(p[0],p[1]+1,p[2],3);
    if(hidden){
     if(!sleeping)hiddenInterval=(live.mode==='walk' ? .5 : 1)*(.25+.75*stagger);
     sleeping=true;
     if(pending+1e-7<hiddenInterval)return;
    }else if(!sleeping&&pending<interval&&!force)return;
    dt=(sleeping||hidden)?pending:Math.min(.25,pending);pending=0;sleeping=hidden;
    time+=dt;clock+=dt;
    // A story pose owns the body (see overlay): no strolling, fidgets or gaze under it.
    const holding=held&&length(record,held.clip)>0;
    const baseIdle=idleClip(record);
    // Under a story pose he stands as his clip had him: it was fitted on that (posture.js keep).
    ownIdle??=length(record,baseIdle+OWN)>0?baseIdle+OWN:baseIdle;const under=overlay?ownIdle:baseIdle;
    if(!overlay&&ownIdle!==baseIdle&&live.clip===ownIdle)play(record,baseIdle);
    if(overlay||holding){if(!holding&&live.clip!==under)play(record,under);live.mode='idle';live.turning=false;live.gestureLeft=0;}
    else if(drive){play(record,drive.speed>.15?WALK:baseIdle);live.mode='idle';live.turning=false;live.gestureLeft=0;live.next=2;live.face=null;}
    else behave(record,dt);
    const clipRate=drive?drive.speed>.15?Math.min(2.1,Math.max(.6,drive.speed/WALK_SPEED)):profile.animRate:live.turning?(live.mode==='talk'?.85:.72)*profile.walkRate:live.mode==='walk'?Math.min(2.1,Math.max(.35,(live.actualSpeed??WALK_SPEED)/WALK_SPEED)):profile.animRate;
    live.clipTime+=dt*clipRate;if(!live.fromStill)live.fromTime+=dt*profile.animRate;live.fade=Math.max(0,live.fade-dt);
    if(hidden){
     hiddenInterval=live.mode==='walk' ? .5 : 1;
     gazeWeight=Math.max(0,gazeWeight-dt/GAZE_OUT);
     return;
    }
    if(holding){
     apply(record);
     if(!heldSampled||overlay){record.clipId=held.clip;record.clock=clock;record.loop=false;try{record.sampler.sample(heldSample,clock,false);}catch{return;}heldSampled=true;}
     if(overlay){try{const every=overlay(record.encounter.actor,record.encounter.asset,dt);overlayEvery=typeof every==='number'?every:0;}catch(error){overlay=null;console.warn('[MoonForest 0.4] cast pose stopped',error);}}
     // On the bench, with the reins (wagon-reins.js: `rides`), he looks about, breathes and turns to whom he speaks; under any other pose of the story he is told what to do. Until 2026-12-26
     // the reins counted as such a pose, and he sat there like a doll ("엘레나는 깜빡이고 자연스러운데 생활반응도 없음").
     const talks=record.living?.speaking===true;if(talks)attended=LOOK_AFTER;else attended-=dt;if((heedLeft-=dt)<=0){heeds=!heeds;const row=HEED[talks?'speaks':'listens'][heeds?0:1];heedLeft=row[0]+Math.random()*row[1];}else if(talks&&!talked){heeds=true;heedLeft=HEED.speaks[0][0]+Math.random()*HEED.speaks[0][1];}talked=talks;
     alive(record,dt,overlay&&!overlay.rides?LAID:SEATED,attention&&(fixed||(overlay&&!overlay.rides?attended>0:heeds))?attention:null);
     return;
    }
    const cur=length(record,live.clip)||4,w=live.fade>0?1-live.fade/FADE:1;
    record.clipId=live.clip;record.clock=clock;record.loop=true;
    apply(record);
    try{
     calm??=createCalmHead(record.encounter.asset);
     if(!calm.known){oneClip[0].clipId=baseIdle;oneClip[0].time=0;oneClip[0].weight=1;record.sampler.sample(oneClip,clock,false);calm.learn();}
     if(w<1&&live.from){const prev=length(record,live.from)||4,a=twoClips[0],b=twoClips[1];a.clipId=live.from;a.time=live.fromTime%prev;a.weight=1-w;b.clipId=live.clip;b.time=live.clipTime%cur;b.weight=w;record.sampler.sample(twoClips,clock,false,!!overlay);}
     else{const a=oneClip[0];a.clipId=live.clip;a.time=live.clipTime%cur;a.weight=1;record.sampler.sample(oneClip,clock,false,!!overlay);}
     calmWeight+=((live.clip===baseIdle||live.clip===ownIdle||live.clip===WALK?CALM.rest:CALM.gesture)-calmWeight)*Math.min(1,dt*6);calm.apply(calmWeight);
     // Its own stance over the standing clip; a walk or a gesture (a wave) has the arms.
     if(profile.stance){stance??=createStance(record.encounter.actor,record.encounter.asset.transformNodes??[],STANCES[profile.stance+(postureOn()?'Upright':'')]??STANCES[profile.stance],{kept:true})??NO_STANCE;const to=live.clip===baseIdle?1:0;stanceWeight+=Math.max(-dt/STANCE_FADE,Math.min(dt/STANCE_FADE,to-stanceWeight));stance.apply(ease(stanceWeight));}
     if(drive?run||drive.speed>2:RUNNERS.has(key)&&(run||live.mode==='walk')||run){run??=createRunStep(record.encounter.asset,{id:assetId});run?.update(drive?drive.speed:live.mode==='walk'&&!live.turning&&RUNNERS.has(key)?live.actualSpeed:0,dt,scale);}
     if(layer){let own=false;try{own=layer(record.encounter.actor,record.encounter.asset,dt)===true;}catch(error){layer=null;console.warn('[MoonForest 0.4] cast layer stopped',error);}if(own){alive(record,dt,TOLD);return;}}
    }catch{return;}
    if(overlay){try{const every=overlay(record.encounter.actor,record.encounter.asset,dt);overlayEvery=typeof every==='number'?every:0;}catch(error){overlay=null;console.warn('[MoonForest 0.4] cast pose stopped',error);}alive(record,dt,TOLD,null);return;}
    if(releaseAt&&time>=releaseAt){watch=null;releaseAt=0;}
    const at=watch?.()??live.face;
    gazeWeight=at?Math.min(1,gazeWeight+dt/GAZE_IN):Math.max(0,gazeWeight-dt/GAZE_OUT);
    // Their eyes, where they are (at.eyes), else a grown man's height over their feet.
    if(at&&at.eyes?.(eye)!==true)eye.set(at.x,(at.y??pose.position[1])+EYE_HEIGHT,at.z);
    if(record.living)alive(record,dt,at&&!profile.watches?TOLD:AT_EASE,at?eye:null);
    else{if(gazeWeight>0){gaze??=createGaze(record.encounter.asset);gaze?.apply(eye,ease(gazeWeight)*(watch?1:.7));}alive(record,dt,gazeWeight>0||drive?TOLD:AT_EASE,null);}
   },
  };
  let pendingSpawn=null;
  const runtimeFor=()=>direct?Promise.resolve().then(()=>{const world=getWorld();watchScene(world);return directWorld??=createDirectCastWorld(world,direct,direct.shared?{load:loadSharedPaint,...directOptions}:directOptions);}):ensure();
  // One slice a frame while the game goes on; behind a loading picture, one after the other.
  const ownTime=()=>preparationCovered()?new Promise(resolve=>setTimeout(resolve,0)):bossPreparationFrame();
  const spawn=()=>pendingSpawn??=runtimeFor().then(async world=>{
   npc=world;if(disposed)return;if(!pose)await new Promise(resolve=>{wake=resolve;});
   if(disposed)return;
   line?.dispose();line=null;life?.dispose();life=null;lighter?.dispose();lighter=null;run=null;try{world.remove(instanceId,{persist:false});}catch{}
   eyes=null;ownIdle=null;await world.add(assetId,{instanceId,...transform(),clipId:IDLE,loop:true,persist:false});
   if(disposed){world.remove(instanceId,{persist:false});return;}
   if(block){block.dispose();block=null;}
   world.setTransform(instanceId,transform());
   const rec=world.get(instanceId);if(rec?.ready&&!length(rec,live.clip))live.clip=idleClip(rec);
   if(rec?.ready)growHead(rec.encounter?.asset?.transformNodes,HEADS[key]);
   // The residents share their clips: whoever comes first has them put right (a model of its own did it while it was built).
   if(rec?.ready&&!direct){await standWellInTurn(rec.encounter?.asset,{id:assetId,root:rec.encounter?.actor,tall:(spec.height??1.7)/scale},ownTime);if(disposed)return;await careForClipsInTurn(rec.encounter?.asset,{id:assetId,scene},ownTime);if(disposed)return;}
   // From here on the body moves: its face, its lines and its lighter copies come to it as they are made.
   ready=true;actors.add(actor);if(unseen)rec?.encounter?.actor?.setEnabled(false);
   if(rec?.ready&&LINES[key]){
    const model=rec.encounter.asset,head=(model?.transformNodes??[]).find(node=>/(^|:)Head$/.test(node.name)),skin=(model?.meshes??[]).find(mesh=>/-head/.test(mesh.material?.name??''));
    line=skin?createFaceLine({scene:skin.getScene(),head,spec:LINES[key],skin,id:instanceId}):null;await line?.ready().catch(()=>{});if(disposed){line?.dispose();line=null;return;}
   }
   // A model of its own brings its life with it (cast-direct.js); whoever shares the residents' runtime gets it here. It is moved from tick(), after the pose.
   if(rec?.ready&&!direct){life=await createCastLife({scene,key,asset:rec.encounter.asset,root:rec.encounter.actor,alive:()=>!disposed&&npc?.get?.(instanceId)===rec});if(disposed){life?.dispose();life=null;return;}rec.living=life;}
   // His jaw's line goes with his chin (face-care.js); the lighter copies are made of the net as it is then: made before her jaw was given to her head (cast-life.js
   // firmJaw), Jena's kept the weights that were thrown away with it, and beyond seven metres nothing of her was drawn (user 2026-12-26: "제나가 안보이다가 아주 가까이 가야 나타남").
   if(line?.mesh&&rec?.encounter?.asset)shapeFace(key,rec.encounter.asset.meshes.filter(mesh=>mesh.getTotalVertices?.()&&mesh.skeleton),[line.mesh]);
   if(rec?.encounter?.asset)lighter=lightenCast(getWorld(),rec,spec.height??1.7,{key:assetId,cull:direct?true:'villager',...(fastOn('smalllod')?{smallest:2500}:{})});
   rec?.living?.lead?.();
  }).catch(swapToBlock).finally(()=>{pendingSpawn=null;});
  // Resolves once the model stands there (its textures uploaded) or the block took its place.
  const settled=spawn();
  return {
   id,key,label:spec.label,placeholder:false,height:spec.height??1.7,settled,
   async ensureModel(){
    if(!disposed&&!ready)await spawn();
    const record=ready&&!disposed?npc?.get(instanceId):null;
    return record?.ready?record.encounter.actor:null;
   },
   place(x,y,z,yaw=0){
    if(sleeping)actor.tick(0,true);
    scriptedWalk=false;live.route=null;live.turning=false;live.stand=null;
    pose={position:[x,y,z],yaw};live.yaw=yaw;if(live.roam){live.roam.home.x=x;live.roam.home.z=z;}if(live.mode==='walk')live.mode='idle';
    if(block)return block.place(x,y,z,yaw);
    if(wake){const resolve=wake;wake=null;resolve();}
    if(ready){const record=npc.get(instanceId);if(record?.ready)apply(record);}
   },
   // Lets the actor stroll within radius of home (the story owns placement:
   // place() moves home too). free(x,z): walkable; player(): {x,y,z} or null.
   roam(options){live.roam=options?{radius:options.radius??2.5,home:{x:pose?.position[0]??0,z:pose?.position[2]??0},free:options.free??null,heightAt:options.heightAt??null,player:options.player??null}:null;if(!live.roam&&live.mode==='walk')live.mode='idle';},
   // Left out of the picture of a told scene from one cut to another (clear-view.js): he is not drawn, and stands where he stands.
   veil(on){if(on===unseen)return;unseen=on;if(ready)npc?.get?.(instanceId)?.encounter?.actor?.setEnabled(!on);block?.root?.setEnabled?.(!on);},
   get veiled(){return unseen;},
   // A step of his own clock from outside the world's frames (forge-smithy.js: the world stands still behind the smith's bench, he does not).
   live(dt){actor.tick(dt,true);},
   // Where the actor stands now (it may have strolled off its placed spot).
   get position(){if(!pose)return null;where.x=pose.position[0];where.z=pose.position[2];return where;},
   // Story moves: walk to a spot (then face yaw), or play one gesture.
   // speed: metres a second (the clip keeps step with it).
   // via: corners ({x,z}) to pass on the way, in order (a navigation path).
   // around(list): fills list with (x, z, radius) of people to go round and returns how many (body-block.js); asked every step.
   // turn: he steps round to yaw where he stops and keeps looking there (stand()), instead of being turned at once. free(x,z): where he may be
   // pushed as he goes round somebody; elsewhere he waits.
   walkTo(x,z,{yaw=null,heightAt=null,speed=WALK_SPEED,via=null,around=null,turn=false,free=null}={}){
    if(!pose)return;live.around=around;live.pushed=false;live.stand=null;live.turnsIn=turn;live.free=free;
    if(sleeping)actor.tick(0,true);
    live.route=via?.length?[...via,{x,z}]:null;live.routeIndex=0;
    const first=live.route?.[0];
    held=null;heldSampled=false;scriptedWalk=true;live.turning=false;live.walkSpeed=speed;live.target.x=first?.x??x;live.target.z=first?.z??z;live.walkYaw=yaw;
    live.walkHeight=heightAt;live.mode='walk';live.next=20;live.gestureLeft=0;
    const record=npc?.get?.(instanceId);if(record?.ready)play(record,WALK);else live.clip=WALK;
   },
   // Everybody else on the map, for whatever way he goes (his stroll too): people(list, n) adds theirs from n on and returns how many.
   people(fn){live.people=typeof fn==='function'?fn:null;},
   // He stays where he is and looks that way whenever nobody is by him (no stroll); null: he goes about again.
   stand(yaw=null){live.stand=Number.isFinite(yaw)?yaw:null;},
   // Another pace on the way he is on.
   pace(speed){live.walkSpeed=speed;},
   get walking(){return live.mode==='walk'&&live.walkYaw!==null;},get yaw(){return pose?.yaw;},
   gesture(clip){const record=npc?.get?.(instanceId);if(record?.ready&&!length(record,clip)&&STAND_IN[clip])clip=STAND_IN[clip];if(!record?.ready||!length(record,clip))return;if(sleeping)actor.tick(0,true);live.mode='idle';live.turning=false;
    // Asked for again while the hand is there: it stays there (the way to it is gone already).
    if(clip===live.clip&&clip===profile.habit&&live.clipTime>2){live.from=clip;live.fromTime=live.clipTime;live.fromStill=false;live.fade=FADE;live.clipTime=1.4;}
    play(record,clip);live.gestureLeft=Math.min(2.2,length(record,clip));},
   // A story pose over the idle clip (lying thrown, pushing the wagon):
   // fn(root, asset, dt) runs each frame after the clip is sampled and may
   // set the root and turn bones; null hands the body back. It may return
   // the seconds until it needs to run again (a slow pose: 1/30), else it
   // runs every frame.
   overlay(fn){if(sleeping)actor.tick(0,true);overlay=typeof fn==='function'?fn:null;overlayEvery=0;},
   // See `drive` and `layer` above; null gives the body back. A stroll goes on from where it was left.
   drive(d){if(drive===d)return;if(sleeping)actor.tick(0,true);drive=d??null;live.route=null;live.walkYaw=null;live.stand=null;scriptedWalk=false;live.turning=false;if(live.mode==='walk')live.mode='idle';live.next=1.5;},
   get driven(){return drive!==null;},
   layer(fn){layer=typeof fn==='function'?fn:null;},get layered(){return layer!==null;},
   slow(rate=1){easy=rate;},
   // Holds one clip at one time (the seated driver: 'Sit_Ride', 0), or null to let go. A model without
   // that clip ignores it. Repeated calls with the same pose cost nothing.
   // hold(null,true) lets go over the usual clip fade, the held pose standing still under it (2026-12-02:
   // let go in one frame under the lying pose, the driver's fingers jumped 19 cm and his cape 11-13 cm,
   // measured on the model: hips, shoulders, hands and feet are not in that pose's chains).
   // Whether this model has that clip (a direct-cast model may carry its own, like the coachman's push).
   has(clip){const record=npc?.get?.(instanceId);return !!record?.ready&&length(record,clip)>0;},
   hold(clip,at=0){
    if(!clip){
     if(held){
      const record=npc?.get?.(instanceId),from=at===true&&record?.ready&&length(record,held.clip)>0?held:null;
      live.from=from?from.clip:null;live.fromTime=from?from.time:0;live.fromStill=!!from;live.fade=from?FADE:0;live.clipTime=0;live.next=0;
      if(from)live.clip=overlay&&ownIdle||idleClip(record);
      held=null;heldSampled=false;
     }
     return;
    }
    if(held?.clip===clip&&held.time===at)return;
    // The same clip at another time (the driver leaning into the wagon, every frame): no new object.
    if(held?.clip===clip){held.time=at;heldSample[0].time=at;heldSampled=false;return;}
    held={clip,time:at};heldSample[0].clipId=clip;heldSample[0].time=at;heldSampled=false;scriptedWalk=false;live.route=null;
    if(live.mode==='walk')live.mode='idle';
   },
   get holding(){return held?.clip??null;},
   // Only the actor the player is talking to turns and talks to them.
   talk(on,watchTarget){
    if(block||!pose)return;
    if(sleeping)actor.tick(0,true);
    if(on&&watchTarget){watch=watchTarget;releaseAt=0;}
    else if(!on)releaseAt=time+GAZE_LINGER;
   },
   // Speaks: the mouth moves for so many seconds (living-face.js); 0: is silent. mood: the face for this line.
   speak(seconds,mood=null,text=null){npc?.get?.(instanceId)?.living?.speak?.(seconds,mood,text);},
   // His expression (face-sheet.js FACES), kept until another is asked for: a told picture (party/stage-director.js).
   face(mood='neutral'){npc?.get?.(instanceId)?.living?.face?.(mood);},
   // His eyes, kept so until told otherwise: 0 open, 1 shut (the boy with the fever, party/sickbed.js).
   lids(amount=0){npc?.get?.(instanceId)?.living?.shut?.(amount);},
   // Whom somebody held in a seat (hold()) looks at while he speaks and a moment after, a point in the world; null: the road before him.
   // keep: he does not take his eyes off it (else he looks and looks away, as one does with company); further: radians his shoulders are turned to it.
   look(at=null,{keep=false,further:more=0}={}){attention=at;fixed=keep;further=more;},
   // The middle between his eyes, in the world (eye-line.js); false while there is no body to have them.
   eyes(out){
    const record=npc?.get?.(instanceId),own=record?.ready?eyes??=record.living?.eyes??createEyes(record.encounter.asset.transformNodes,key==='apprentice-elena'?'elena':key):null;if(!own||!pose)return false;
    // as he was last drawn, carried to where he has been put since (the wagon rolls on)
    own.at(out,true);const root=record.encounter.actor.position,p=pose.position;out.x+=p[0]-root.x;out.y+=p[1]-root.y;out.z+=p[2]-root.z;return true;
   },
   dispose(){
    disposed=true;attention=null;actors.delete(actor);block?.dispose();line?.dispose();line=null;life?.dispose();life=null;
    if(wake){const resolve=wake;wake=null;resolve();}
    lighter?.dispose();lighter=null;if(npc)try{npc.remove(instanceId,{persist:false});}catch{}
   },
  };
 }
 create.preload=()=>ensure().catch(()=>{});
 return create;
}
