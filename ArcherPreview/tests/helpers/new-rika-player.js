// The game's swordsman put together as main.js loadCharacter() does it and stepped as its render() and its layers of the pose do, with or without the new Rika over her (src/v03/rika-new/).
// Nothing here asks for a file or a page of its own: new-rika-stage.js gives it both in Node, a check page in a browser gives its own.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {careForClips} from '../../src/v03/joint-care.js';
import {CharacterAnimator} from '../../src/animation.js';
import {WarriorV2Controller} from '../../src/warrior-v2.js';
import {configurePlayerSize,playerDimensions} from '../../src/player-dimensions.js';
import {dodgeDirection,dodgeDistanceAt} from '../../src/dodge.js';
import {PlayerStrikeSampler} from '../../src/player-strikes.js';
import {PlayerMeleeAim} from '../../src/player-melee-aim.js';
import {createWarriorScabbard} from '../../src/v03/warrior-scabbard.js';
import {createJumpPose} from '../../src/v03/jump-pose.js';
import {prepareWarriorJumpClips} from '../../src/v03/warrior-jump-clips.js';
import {createBackpedalPose} from '../../src/v03/backpedal-pose.js';
import {createPlayerGaze} from '../../src/v03/player-gaze.js';
import {createStrikeWhip} from '../../src/v03/strike-whip.js';
import {createV03LongswordRuntime} from '../../src/v03/v03-longsword-runtime.js';

const ATTACK=new Set(['attack','slash','judgment']);
// st: {scene, document, root}   load(): the warrior's container   sheath: loadModel of her scabbard, or nothing (its own)   world: what the new body is lit and shadowed by   dress(container): her look
export async function buildPlayer(st,{load,config,sheath=null,newRika=false,height=()=>0,world:drawn=null,files=async()=>{},dress=()=>{}}){
 const {scene,document,root}=st,container=await load(scene);container.addAllToScene();for(const g of container.animationGroups)g.stop();
 const actor=new TransformNode('player-world-transform',scene),lift=new TransformNode('player-jump-lift',scene),saddle=new TransformNode('rider-saddle-offset',scene);lift.parent=actor;saddle.parent=lift;actor.metadata={jumpLift:lift,saddleOffset:saddle};
 for(const n of new Set([...container.meshes,...container.transformNodes]))if(!n.parent)n.parent=saddle;const dims=configurePlayerSize(actor,config,{warrior:true});actor.rotation.y=0;
 dress(container);careForClips(container,{id:'warrior-v3',scene,keep:/^Left/});
 const animator=new CharacterAnimator(container.animationGroups,config.animations,{bindingCacheSize:Object.keys(config.animations).length,prewarmBindings:true}),speeds=Object.fromEntries(Object.entries(config.speeds).map(([k,v])=>[k,v*dims.ratio])),clock={t:0};
 const controller=new WarriorV2Controller({durations:animator.durations,speeds,holdNow:()=>clock.t*1000,shieldGuardMoveEnabled:true});controller.staminaEnabled=false;controller.doubleJumpLevel=1;controller.enableJump();
 const sword=container.meshes.find(m=>m.name==='Golden_Oathblade'),shield=container.meshes.find(m=>m.name==='Bunnyguard_Shield');shield.setEnabled(false);
 const scabbard=createWarriorScabbard({scene,actor,nodes:container.transformNodes,sword,shield,initialMode:'noncombat',...(sheath?{loadModel:sheath}:{lighting:drawn?.lighting,shadows:drawn?.shadows})});await scabbard.ready;
 const jumpPose=createJumpPose({scene,actor,lift,nodes:container.transformNodes,animator,sword,mapId:()=>'village'});{const {groups}=await prepareWarriorJumpClips(container);jumpPose.adoptClips(Object.values(groups));}
 const backpedal=createBackpedalPose({actor,nodes:container.transformNodes}),gaze=createPlayerGaze({actor,nodes:container.transformNodes}),meleeAim=new PlayerMeleeAim(container),whip=createStrikeWhip({scene}),sampler=new PlayerStrikeSampler();
 animator.transition('idle',{clipTime:0,loop:true});animator.update(0);
 const move={x:0,y:0,run:false},world={scene,v03:{}};let result=null,roll={x:0,z:1},moved=0,dtNow=0,combat=false,played=null;
 const longsword=createV03LongswordRuntime({doc:document,root,canvas:document.getElementById('viewport'),getWorld:()=>world,getPlayer:()=>actor,getAnimator:()=>animator,getController:()=>controller,getCamera:()=>scene.activeCamera,getBattle:()=>({combatCount:0,encounters:[],nearestTarget:()=>null}),getScabbard:()=>scabbard,getMoveInput:()=>move,getBaseRunSpeed:()=>controller.runSpeed,isEligible:()=>!controller.airborne&&!controller.captured&&!controller.groggy&&!controller.dead,getDoppelganger:()=>null,getSprintHeld:()=>!!controller.sprintHeld,getThreat:()=>null,getRestGuard:()=>null,getStyle:()=>'longsword',onTapAttack(){},onDodgeRoll(){},constrainPlayer(){},playSound(){},showDamageNumber(){},toast(){}});
 const attackingNow=()=>ATTACK.has(result.state)&&!result.staggered,get={result:()=>result,controller:()=>controller,scabbard:()=>scabbard,longsword:()=>longsword,moved:()=>moved,roll:()=>roll,dt:()=>dtNow,gaze:()=>gaze,animator:()=>animator,other:()=>false};
 const p={actor,lift,saddle,container,controller,animator,scabbard,longsword,sword,shield,jumpPose,gaze,move,world,clock,sample:null,get result(){return result;},get played(){return played;},get moved(){return moved;},set combat(v){combat=v;},get combat(){return combat;},
  // main.js render(): controller, travel, clips
  before(dt){
   clock.t+=dt;dtNow=dt;const camera=scene.activeCamera,a=camera.alpha,m={x:move.x,y:move.y,run:move.run,alive:p.alive!==false,backpedal:false,backpedalPeaceful:true};m.backpedal=!!p.backs&&!controller.sprintHeld&&m.y<-.25&&-m.y>=Math.abs(m.x)*.55;m.worldX=-Math.cos(a)*m.y+Math.sin(a)*m.x;m.worldZ=-Math.sin(a)*m.y-Math.cos(a)*m.x;
   const ring=longsword.stepBeforeAnim(dt,m)===true;result=controller.update(dt,ring?{x:0,y:0,run:false}:m);
   // (p.taps: the ordinary attack is one of the four cuts from guard to guard, as in the game; without it the fighter's own clip of a swing)
   const taps=p.taps===true&&longsword.tapBeforeAnim(dt,result,controller.durations)===true;
   if(result.rollFrom!=null){const d=(dodgeDistanceAt(result.rollTo,config.dodge)-dodgeDistanceAt(result.rollFrom,config.dodge))*dims.ratio;actor.position.x+=roll.x*d;actor.position.z+=roll.z*d;}
   longsword.restore();jumpPose.restore();meleeAim.restore();backpedal.restore();scabbard.restore();gaze.restore();
   const shown=jumpPose.animation(result)??null;if(ring){const run=longsword.useLowerWalkClip;animator.transition(run?'run':'idle',{loop:true,timeScale:run?longsword.lowerWalkTimeScale:.7,blendDuration:.12});}else if(taps)animator.transition('idle',{loop:true,timeScale:.7,blendDuration:.1});else animator.transition(shown?shown.state:result.state,shown??result);
   animator.update(result.captured||result.staggered||result.hitStopped?0:dt);const attacking=!result.captured&&attackingNow();
   if(attacking&&result.actionId!==p.shot){p.shot=result.actionId;meleeAim.begin(result,actor,null,true);}
   let went=0;if(result.airborne&&result.jump&&(result.jump.dx||result.jump.dz)){const d=Math.hypot(result.jump.dx,result.jump.dz);actor.position.x+=result.jump.dx;actor.position.z+=result.jump.dz;controller.jump.commitTravel(d,d);}
   if(result.moving){const fx=-Math.cos(a),fz=-Math.sin(a);let dx=fx*m.y-fz*m.x,dz=fz*m.y+fx*m.x;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;went=result.speed*(result.movementDt??dt);actor.position.x+=dx*went;actor.position.z+=dz*went;const to=Math.atan2(result.backpedaling?-dx:dx,result.backpedaling?-dz:dz),d=Math.atan2(Math.sin(to-actor.rotation.y),Math.cos(to-actor.rotation.y));if(!attacking)actor.rotation.y+=d*(1-Math.exp(-18*dt));}
   controller.commitSprintMovement(went,went);moved=went;actor.position.y=height(actor.position.x,actor.position.z);jumpPose.face(controller.jump,dt,attacking||!!result.guarding);jumpPose.update(result,dt,{});
  },
  // main.js onAfterAnimationsObservable: the layers of the pose, then the blade is read
  after(dt){
   const now=p.taps===true?!!longsword.holds:longsword.active;if(result.airborne||now)meleeAim.restore();else meleeAim.apply(result,actor,dt);if(!now)jumpPose.apply(result);if(!now)whip.apply(result,actor,animator,true,dt);
   const feet=!now&&!result.airborne&&!result.captured&&!result.staggered;backpedal.apply({dt,active:!!(result.backpedaling&&result.moving&&feet),movedDist:moved,floorY:actor.position.y,bodyScale:dims.ratio,mode:'backpedal',localFwd:0,localRight:0});
   scabbard.update({dt,state:result.state,moving:!!result.moving,sprinting:!!controller.sprinting,inCombat:combat,charging:(result.chargeProgress??0)>0,guarding:!!result.guarding||now,captured:!!result.captured,staggered:!!result.staggered,groggy:!!result.groggy,dead:!!controller.dead,airborne:!!result.airborne,...(p.taps===true?{raised:now?longsword.raised:null}:{}),weaponProfile:'moon-longsword',weaponId:'moon-longsword'});
   const ready=scabbard.consumeReadyAttackDraw();if(ready&&!longsword.consumeAttackDraw(ready)){if(ready==='hold'&&p.holding)controller.setAttackHeld(true);else controller.attack();}
   gaze.apply(dt,!now&&!result.airborne&&!attackingNow());const lifted=jumpPose.strikeLift(),cut=longsword.applyAfterAnim(0,playerDimensions(actor));p.sample=cut??sampler.sample(result,sword,null,true,actor.rotation.y,0,playerDimensions(actor),lifted);
  },
  guard(name){longsword.lever.clearStrikeCooldown?.();longsword.lever.triggerGuard(name,{keepHolding:true});},loose(){longsword.lever.releaseToIdle();},
  attack(){if(scabbard.needsAttackDraw({airborne:controller.airborne})&&scabbard.beginAttackDraw({held:false}))return;controller.attack();},
  dodge(){if(controller.dodge()&&controller.action?.state==='dodge'){roll=dodgeDirection(move,scene.activeCamera.alpha,actor.rotation.y);actor.rotation.y=Math.atan2(roll.x,roll.z);longsword.cancelForDodge();}},
  jump(){return controller.requestJump(dodgeDirection(move,scene.activeCamera.alpha,actor.rotation.y));},
  // the new body put on, as main.js does behind its switch
  async wear(){await files();const {playNewRika}=await import('../../src/v03/rika-new/frame.js');return played=await playNewRika({world:drawn??{scene,shadows:{addShadowCaster(){},removeShadowCaster(){}},lighting:{registerMeshes(){}}},scene,actor,container,sword,shield,get});},
  takeOff(){played?.dispose();played=null;},
  dispose(){p.takeOff();longsword.dispose?.();scabbard.dispose();jumpPose.dispose?.();container.dispose();actor.dispose();}};
 if(newRika)await p.wear();return p;
}
/** One frame of the game for these players: their own work, then what stands before and after a picture. between(): when the picture would be drawn. */
export function stepPlayers(st,players,dt=1/60,between=null){
 for(const p of players)p.before(dt);for(const p of players)p.after(dt);st.scene._renderId++;st.scene.onBeforeRenderObservable.notifyObservers(st.scene);between?.();st.scene.onAfterRenderObservable.notifyObservers(st.scene);
}
