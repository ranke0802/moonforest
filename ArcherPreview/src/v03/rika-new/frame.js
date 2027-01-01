// The new Rika played: once a frame, when the game's own frame is complete (its layers, its blows, the saddle, the scenes), what the game did is told to her body in the words her movements know
// (page/src/motions/index.js), in the order of the comparison page (its src/play.js, side by side with main.js). Nothing here writes anything that the game reads.
//
//  const played=await playNewRika({world,actor,container,sword,shield,get});   get: what main.js has right now, each asked when it is needed:
//   {result(), controller(), scabbard(), longsword(), moved() (metres on foot in this frame), roll() ({x,z}, world), dt(), gaze(), animator(), other() (somebody else is played: she is not there),
//    fight() (a foe is near and awake), scene() (the story has her face: a told scene, a talk)}, the last two may be left out
//  played.meets('player'|'block'): a blow has just hit her, or she has just caught one (main.js damageFeedback): her face takes it in the next picture (page/src/battle-face.js).
//  played.scene(fn): what a scene, the saddle or the menu asks for: fn(dt, state) is called before each picture; it may set state.plain, .adapt, .skirt, .holds, .look (body.js) or leave them be.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createNewRika} from './body.js';
import {NO_TAP,swordAtRest,tellSword} from './sword-words.js';
import {STANCE_TIMING} from '../scabbard-stance.js';
import {WARRIOR_SCABBARD_POLICY} from '../warrior-scabbard.js';
import {wornSeat} from '../party/party-sword.js';
import {SLIM_SEAT} from './sheath.js';
import {nativeRikaOn} from '../native-rika-fast.js';

const ATTACKS=new Set(['attack','slash','judgment']),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// What of her own takes the place of the old Rika's pose (the page's RIKA_OWN): standing at ease and a slow walk. Running, leaping, rolling and all sword work are the old one's, mended.
export const OWNED=Object.freeze(['ease','walk']);
// Metres a second under which her slow walk is shown: begins, ends.
export const STROLL=Object.freeze([1.75,2.05]);
// The sheath on her own hip: the slim one's place is its own (sheath.js SLIM_SEAT). This one is for the game's thick one, where the slim one did not come: its throat on the slanting belt, the hilt before her so that
// a swinging left arm goes past it.
export const SEAT=Object.freeze({out:-.004,up:0,fwd:.04,swing:-.6,splay:.205});
export const seatOf=body=>body.sheath?SLIM_SEAT:wornSeat(SEAT);
const GRIP_AT=.62;// along the sword, in its own measure
// (before the four cuts from guard to guard, longsword-review/tap-cuts.js, a tap was a clip of the fighter's and the ring had nothing of it)

export async function playNewRika({world,scene=world.scene,actor,container,sword,shield=null,get,signal=null}){
 const scab=()=>get.scabbard?.()??null;await scab()?.ready;if(signal?.aborted||scene.isDisposed)return null;
 const animator=get.animator?.()??null,rika=await createNewRika({world,scene,container,actor,carrier:actor.metadata?.saddleOffset??null,sword,shield,scabbard:scab,run:()=>get.animator?.()?.clips?.run??null,idle:animator?.clips?.idle??null,camera:world.camera??null,signal});if(!rika)return null;
 const {puppet,release}=rika,body=rika.rika,saddle=puppet.body.saddle,hips=puppet.joint('mixamorig:Hips')??puppet.joint('Hips'),spine=puppet.joint('Spine'),seat=seatOf(rika);let worn=null,asks=null,disposed=false,met=null,fell=false;
 const own=new Set(OWNED),has=k=>own.has(k);
 // ---- what is told (one object of each, written anew every frame)
 const told={state:'idle',moving:false,sprinting:false,speed:0,back:false,strolls:false,airborne:false,jump:null,plunge:false,landed:9,rollT:null,rollWay:{x:0,z:1},...swordAtRest(),attackT:null,drawing:null,drawT:0,inSheath:true,hilt:null,mouth:null,holds:null,yaw:0,result:null,id:undefined,tapId:undefined,scene:false,fight:false,struck:null,caught:null};
 const mouth={p:new Vector3(),d:new Vector3()},hilt={p:new Vector3(),t:new Vector3(),on:false},hold=[false,false],on=[false,false];
 const carry={mode:null,still:true,mouth,full:true,closes:.8,rise:0,pace:0,step:null,yaw:0,lean:0,aside:0,stretch:1,rest:1,sole:false,lunge:0,hilt:null,moved:o=>{saddle.position.copyFrom(o).scaleInPlace(rika.scale/puppet.body.actor.scaling.x);}};
 const foot={bears:0,own:false,terrain:null},state={plain:false,adapt:null,footing:foot,skirt:null,hands:true,grip:false,holds:hold,on,look:null,looks:false,ground:null,now:told,carry,nativePose:false};
 let last=null,drawn=0,kindWas=null,after=9,speedNow=0,speedWas=0,yawWas=0,strolls=false,rode=1,calm=0,fresh=true,lastSceneBusy=false,animWasSkipped=false;const at=new Vector3(NaN,0,0),turned=new Quaternion(),h0=new Quaternion(),p0=new Vector3(),h1=new Quaternion(),a=new Vector3(),b=new Vector3();
 // Whether New Rika's own moves.json clip (ease/walk) currently owns 100% of her body pose with sword sheathed.
 function canNative(result,controller,s,ls,speedHint){
  if(!nativeRikaOn()||disposed||!rika.worn||!rika.shown||!body.nativeReady||fresh||lastSceneBusy||release.active)return false;
  if(!result||!controller||get.other?.()||!actor.isEnabled())return false;
  if(world.riding?.active||(world.riding?.phase??'on-foot')!=='on-foot')return false;
  if(world.firstPerson?.active||world.v03?.story?.sceneActive||world.v03?.holdsPlayer||world.chapterResidents?.pets?.busy)return false;
  if(ls?.holds||ls?.active||ls?.tap?.state?.active)return false;
  if(!s||!s.swordInScabbard||s.transitioning||s.mode!=='noncombat')return false;
  if(shield&&!shield.isDisposed?.()&&shield.isEnabled())return false;
  if(result.captured||result.staggered||result.knockedDown||result.groggy||controller.dead||result.guarding||result.chargeProgress>0)return false;
  if(result.airborne||controller.airborne||result.backpedaling||controller.sprinting||result.jump?.phase==='crouch'||told.landed<.3)return false;
  if(carry.hilt)return false;
  if(result.state==='idle')return body.moves?.has('ease')===true;
  if(result.state==='run'){
   const pace=Number.isFinite(speedHint)?speedHint:speedNow;
   return has('walk')&&body.moves?.has('walk')===true&&pace>.12&&pace<(strolls?STROLL[1]:STROLL[0]);
  }
  return false;
 }
 // Her hips are led by her clip (page/src/cast.js lead); in the page that happens before belt, sheath and the two hands are laid on them, here the game's pose is complete already. So the trunk of the copy
 // keeps its turn, and either goes along with the hips (standing with the blade ready: hands and hilt keep their places seen from the hips) or stays (a blow: the hilt is where the game has it).
 function lead(dt,clip,speed,goes,nativePose=false){
  h0.copyFrom(hips.rotationQuaternion);p0.copyFrom(hips.position);body.lead(dt,puppet.asset,clip,speed,nativePose);rode+=((goes?1:0)-rode)*(dt>0?1-Math.exp(-dt*20):0);if(nativePose||!(body.real>0)||!spine)return;
  // in the frame the hips hang in: the trunk's root as it was, and where it is to be
  spine.position.rotateByQuaternionToRef(h0,a);a.addInPlace(p0);hips.position.subtractToRef(p0,b);a.addInPlace(b.scaleInPlace(rode)).subtractInPlace(hips.position);Quaternion.InverseToRef(hips.rotationQuaternion,h1);a.rotateByQuaternionToRef(h1,spine.position);
  h1.multiplyInPlace(h0).multiplyToRef(spine.rotationQuaternion,spine.rotationQuaternion);spine.rotationQuaternion.normalize();
 }
 // Where the hilt is, seen from her. (Out of her stand into a plain cut the right hand alone has it, until the guard is up.)
 const grip=from=>{if(!sword)return false;const M=sword.computeWorldMatrix(true);Vector3.TransformCoordinatesFromFloatsToRef(0,GRIP_AT,0,M,hilt.p);hilt.p.subtractInPlace(from).rotateByQuaternionToRef(turned,hilt.p);hilt.p.scaleInPlace(1/rika.scale);Vector3.TransformNormalToRef(Vector3.DownReadOnly,M,hilt.t);hilt.t.normalize().rotateByQuaternionToRef(turned,hilt.t);return true;};
 // The frame of the game that has just been worked out, for her body. dt: its seconds.
 function tell(dt,nativePose=false){
  const result=get.result(),controller=get.controller(),ls=get.longsword?.()??null,s=scab(),N=told,T=ls?.tap?.state??NO_TAP,ring=!!(ls?.holds??ls?.active),back=!!result.backpedaling,attacking=ATTACKS.has(result.state)&&!result.staggered,air=!!(result.airborne||controller.airborne),moved=get.moved?.()??0,yaw=actor.rotation.y,v=dt>0?moved/dt:0,drawing=!!s?.transitioning,draws=s?.transitionKind==='draw',sheathed=!!s?.swordInScabbard;
  {const pace=dt>0?v:speedNow;strolls=has('walk')&&result.state==='run'&&!controller.sprinting&&!back&&pace>.12&&pace<(strolls?STROLL[1]:STROLL[0]);}
  const going=!!body.moves&&(has('run')||has('walk')&&strolls)&&(result.state==='run'||result.moving&&back&&!attacking&&result.state!=='dodge')&&!result.airborne&&!ring&&!result.captured,steps=result.moving||moved>1e-4;
  // at rest: nothing goes on that asks for the fighter's legs. (A blow that hits her freezes the old clip where it is, an arm flung out: she keeps her own stand and flinches.)
  const rests=result.state==='idle'&&!result.knockedDown&&!result.groggy&&!back&&result.jump?.phase!=='crouch'&&!(N.landed<.3)&&!(drawing&&draws),m=result.captured||air?null:result.state==='dodge'?'dodge':ring?'guard':attacking?'strike':going||rests&&body.moves?.has('ease')?'clip':rests?'ease':result.state==='run'&&!back?'run':null;
  carry.mode=m==='guard'||m==='strike'||m==='run'||m==='dodge'?has(m)?m:null:m;carry.sole=carry.mode==='clip'&&!going;carry.still=!steps;
  // ---- standing and walking by her own clips, leaning into a start, against a stop, into a turn
  speedNow+=(v-speedNow)*(1-Math.exp(-dt*14));
  const useNative=nativePose&&carry.mode==='clip'&&sheathed&&!drawing&&!ring&&!attacking&&!air;
  lead(dt,going?(back?'back':strolls||speedNow<1.9&&v<1.9?'walk':'run'):carry.sole?'ease':null,v,!attacking&&!ring,useNative);
  {const pull=dt>0?(speedNow-speedWas)/dt:0,turn=dt>0?wrap(yaw-yawWas)/dt:0,way=back?-1:1,L=result.staggered&&!ring?-.15:going||carry.sole?Math.max(-.12,Math.min(.14,pull*.006*way))+(going&&controller.sprinting?.07:0):0,A=going?Math.max(-.13,Math.min(.13,turn*speedNow*.011)):0,ease=1-Math.exp(-dt*(result.staggered?22:9));speedWas=speedNow;yawWas=yaw;
   carry.lean+=(L-carry.lean)*ease;carry.aside+=(A-carry.aside)*ease;carry.stretch=going&&!back&&body.moves?Math.max(1,Math.min(1.13,v/(body.moves.clips.run.speed*1.3))):1;}
  carry.yaw=yaw;{const j=result.jump??controller.jump?.view;carry.rise=0;carry.pace=Math.min(1,Math.hypot(j?.dx??0,j?.dz??0)/Math.max(1e-4,dt)/5);}
  // ---- a guard let go: the arms keep where they were and go on from there
  if(!useNative){release.apply(dt,ring,!attacking&&!result.airborne&&result.state!=='dodge');puppet.settle();}
  else puppet.settleHipsOnly();
  state.nativePose=useNative;
  // ---- the right hand has the sword unless it is in its sheath (and while it draws or puts it away), the left in a guard and at a shield
  drawn=drawing?(kindWas===s.transitionKind?drawn+dt/(!draws?STANCE_TIMING.sheatheSeconds:s.isAttackDrawing?.()?WARRIOR_SCABBARD_POLICY.attackDrawSeconds:STANCE_TIMING.drawSeconds):0):0;kindWas=drawing?s.transitionKind:null;
  const shielded=!!shield&&!shield.isDisposed?.()&&shield.isEnabled()&&/LeftHand|LeftForeArm|forearm/.test(shield.parent?.name??'');hold[0]=ring||shielded;hold[1]=drawing?(draws?drawn>=.15:drawn<=.80):!sheathed;Quaternion.RotationAxisToRef(Vector3.UpReadOnly,-yaw,turned);const from=saddle.getAbsolutePosition(),n=s?.scabbardAnchor;
  if(n){n.computeWorldMatrix(true).getTranslationToRef(mouth.p);mouth.p.subtractInPlace(from).rotateByQuaternionToRef(turned,mouth.p);mouth.p.scaleInPlace(1/rika.scale);Vector3.TransformNormalToRef(Vector3.UpReadOnly,n.getWorldMatrix(),mouth.d);mouth.d.normalize().rotateByQuaternionToRef(turned,mouth.d);}
  carry.full=sheathed&&!drawing;{const has=!ring&&(drawing||!sheathed);carry.hilt=has||carry.hilt&&(after+=dt)<.25?hilt:null;if(has)after=0;hilt.on=has&&(!drawing||draws||drawn<=.80);
   if(carry.hilt)grip(from);}
  carry.closes=carry.mode==='ease'||carry.mode==='run'||carry.mode==='air'||carry.mode==='dodge'||carry.mode==='clip'?.8:.45;
  calm=carry.sole&&sheathed&&!drawing?calm+dt:0;// how long she has stood at ease
  // ---- the words
  tellSword(N,dt,{tap:T,lever:ls?.state??null,ring,raised:ls?.raised??1,cuts:!!result.cut});
  N.landed=air?0:N.landed+dt;if(result.jump?.phase==='crouch')N.landed=9;N.state=result.state;N.moving=!!result.moving;N.sprinting=!!controller.sprinting;if(dt>0)N.speed=v;N.back=back;N.strolls=strolls;N.airborne=air;N.jump=controller.jump?.view??null;N.plunge=!!result.plunge;
  N.rollT=result.state==='dodge'?Math.min(1,(result.rollTo??0)/controller.durations.dodge):null;{const r=get.roll?.()??null,c=Math.cos(yaw),q=Math.sin(yaw);if(r){N.rollWay.x=r.x*c-r.z*q;N.rollWay.z=r.x*q+r.z*c;}}
  N.attackT=attacking&&!result.cut?Math.min(1,result.actionTime??result.progress??0):null;N.drawing=drawing?s.transitionKind:null;N.drawT=drawn;N.inSheath=sheathed;N.hilt=hilt.on||T.active&&N.raised<.98&&grip(from)?hilt:null;N.mouth=mouth;N.holds=hold;N.yaw=yaw;N.result=result;
  // her face: a blow that has just hit her (told by the game, or she staggers or falls from one frame to the next), one she has just caught, a foe who is awake; none of it where the story has her face
  {const down=!!(result.staggered||result.knockedDown||result.captured);N.struck=met==='player'||down&&!fell||null;N.caught=met==='block'||null;fell=down;met=null;N.fight=!!get.fight?.();N.scene=!!get.scene?.();}
  // Her own stand, walk, run, guard, leap and roll have their soles on the ground; where the pose is the old Rika's alone (blows given and taken) footing.js puts them there.
  {const down=!!result.knockedDown||!!controller.dead,borrowed=!air&&!ring&&result.state!=='dodge'&&(attacking||down||!!result.staggered||!!result.groggy||carry.mode===null&&result.state!=='run'&&!back);foot.bears=borrowed?1:0;foot.own=carry.mode==='clip'&&body.real>.999;foot.terrain=result.state==='dodge'?null:world.terrain??null;state.footing=air||result.captured?null:foot;}
  state.hands=!/^dodge/.test(result.state);state.grip=ring;on[0]=ring&&!result.captured;on[1]=ring||hilt.on;
 }
 function draw(){
  if(disposed)return;const result=get.result?.();if(!result||get.other?.()||!actor.isEnabled()){rika.leave();rika.show(false);fresh=true;if(get.other?.())worn=null;return;}
  const s=scab();if(s&&worn!==s){worn=s;s.wear(seat);}
  const again=result===last,dt=again?0:Math.max(0,Math.min(.1,get.dt?.()??0));
  // (the same picture once more; but whoever has been put somewhere else between two frames of the game is seen there: her body stands in the world, not on the fighter)
  if(again&&!fresh&&Math.abs(actor.position.x-at.x)+Math.abs(actor.position.y-at.y)+Math.abs(actor.position.z-at.z)<.05){rika.take(0);return;}last=result;
  // somewhere else at once (a trip, a scene, a new game): everything begins at rest there
  if(fresh||Math.hypot(actor.position.x-at.x,actor.position.z-at.z)>1.6||!(at.x===at.x)){rika.rest();speedNow=speedWas=0;yawWas=actor.rotation.y;fresh=false;}at.copyFrom(actor.position);
  rika.show(true);if(puppet.worn)rika.leave();state.plain=false;state.adapt=state.skirt=null;state.nativePose=false;state.look=get.gaze?.()?.target??null;state.looks=calm>1.2&&!state.look;
  const moved=get.moved?.()??0,v=dt>0?moved/dt:speedNow;
  const native=canNative(result,get.controller?.(),s,get.longsword?.()??null,v);
  if(!native&&animWasSkipped){get.animator?.()?.update?.(0);animWasSkipped=false;}
  rika.begin(actor.position.y,false,native);tell(dt,native);asks?.(dt,state);
  lastSceneBusy=!!(state.plain||state.adapt);
  // If a scene/ride/pet hook unexpectedly activated mid-frame, fall back cleanly to full puppet copy before finish().
  if(native&&(!state.nativePose||state.plain||state.adapt)){
   if(animWasSkipped){get.animator?.()?.update?.(0);animWasSkipped=false;}
   state.nativePose=false;puppet.copy(actor.position.y);puppet.settle();
  }
  animWasSkipped=false;
  rika.finish(dt,state);
  // (without time her cape does not come along by itself)
  if(again){rika.cloak?.rest();rika.cloak?.again();}
 }
 // The last of the frame's layers: whoever poses the old skeleton later (the saddle, a scene) stands before it (as party/party.js watch()).
 const before=scene.onBeforeRenderObservable,behind=scene.onAfterRenderObservable;let drawer=null;const leaver=behind.add(()=>rika.leave());
 function watch(){if(disposed||get.other?.()&&drawer)return;const all=before.observers;if(drawer&&all.at(-1)===drawer)return;if(drawer)before.remove(drawer);drawer=before.add(step);}
 // (an observer that is added while the others are being called is called next time only: the place is looked after when the picture is done)
 const step=()=>draw(),keeper=behind.add(watch);watch();
 const played={
  rika,told,state,get asks(){return asks;},get calm(){return calm;},scene(fn){asks=fn??null;},
  isNativePose(result=get.result?.(),controller=get.controller?.(),s=scab(),ls=get.longsword?.()??null){
   const speedHint=result?.state==='run'&&Number.isFinite(result.speed)?result.speed:speedNow;
   return canNative(result,controller,s,ls,speedHint);
  },
  noteAnimSkipped(skipped){animWasSkipped=!!skipped;},
  get meshes(){return rika.meshes;},show:on=>rika.show(on),meets(kind){met=kind;},
  dispose(){if(disposed)return;disposed=true;if(drawer)before.remove(drawer);behind.remove(leaver);behind.remove(keeper);if(worn){try{worn.wear(null);}catch{/* it has gone already */}}rika.dispose();asks=null;last=null;},
 };
 return played;
}
