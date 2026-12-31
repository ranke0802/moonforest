// Joachim's swordsmanship when he is not the one being played (0.4, chapter 2). The warrior's skeleton is loaded once
// more without paint or skin, stood where he stands and posed by the duel's own longsword biomechanics from his
// controller's state (party-duelist.js); his body then takes that pose exactly as it takes hers when he is played
// (party-body.js follow), and the blade in his hands is where the pose holds it. Nothing of this skeleton is drawn.
// His ordinary attack is shown as hers is (longsword-review/tap-cuts.js): the cut's own way from guard to guard, each foot standing where it stands.
//
// Lifetime: with the party of one map visit. Runs only while he fights.
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {CharacterAnimator} from '../../animation.js';
import {configurePlayerSize} from '../../player-dimensions.js';
import {createLongswordBiomechanics} from '../../longsword-review/longsword-biomechanics.js';
import {createTapStance} from '../../longsword-review/tap-cuts.js';
import {applyCharacterSurfaceStyle} from '../../character-style.js';
import {attachCharacterOutlines} from '../../character-outlines.js';
import {createCapeTuner} from '../../motion-review/cape-tuner.js';
import {SWORD_COMBAT_LENGTH_SCALE,createWarriorScabbard} from '../warrior-scabbard.js';
import {createSwordTrailV03} from '../sword-trail-v03.js';
import {createHeroBlink} from '../hero-blink.js';
import {dressHeroHead} from '../hero-head.js';
import {careForClips} from '../joint-care.js';import {careOnce,clipKey,keptClips} from '../kept-clips.js';
import {bonesOf} from '../joint-settle.js';
import {wantsNewRika} from '../rika-new/flag.js';

const short=name=>String(name??'').replace(/^.* /,'');
// trails(): whether the player wants blades to leave a trail (the setting of the warrior's own).
// visible: the whole warrior stands there, painted and inked as ever (party-rival.js: Rika at the cave's heart).
export async function createPartyFencer({scene,world=null,visible=false,home=null,base,isCurrent=()=>true,trails=()=>true,load=LoadAssetContainerAsync,fetchJson=url=>fetch(url).then(response=>{if(!response.ok)throw new Error('fencer '+response.status);return response.json();})}){
 const config=await fetchJson(new URL('warrior-v3-mobile2k.json',base));
 // The new Rika over this one (rika-new/double.js): her old skin is not drawn, nor are its pictures fetched; no cape, no old lids.
 const file=new URL(config.model,base),other=visible&&world&&wantsNewRika()?await import('../rika-new/double.js').catch(()=>null):null,bare=other?await other.bare(file):null;let double=null,painted=null;const how={y:0,state:null,roll:null,moving:false,stands:null,look:null};
 const laid=visible?keptClips().read(clipKey('warrior-v3',config.model)):null;
 const container=await load(bare?.text??file.href,scene,bare?{rootUrl:new URL('.',file).href,pluginExtension:'.gltf'}:visible?{}:{pluginOptions:{gltf:{skipMaterials:true}}});
 const drop=()=>{try{container.dispose();}catch{/* gone with the scene */}};
 if(scene.isDisposed||!isCurrent()){drop();return null;}
 container.addAllToScene();for(const group of container.animationGroups)group.stop();
 let written=null;if(visible){if(!bare)await dressHeroHead({scene,container});written=await laid;if(scene.isDisposed||!isCurrent()){drop();return null;}}
 const root=new TransformNode('v03-party-fencer',scene);
 for(const node of new Set([...container.meshes,...container.transformNodes]))if(!node.parent)node.parent=root;
 configurePlayerSize(root,config,{warrior:true});
 if(visible){
  for(const mesh of container.meshes){if(!mesh.getTotalVertices?.())continue;mesh.isPickable=false;if(mesh.skeleton){if(mesh.isVerticesDataPresent(VertexBuffer.MatricesWeightsExtraKind))mesh.numBoneInfluencers=8;mesh.skeleton.useTextureToStoreBoneMatrices=true;mesh.alwaysSelectAsActiveMesh=true;}try{world?.shadows?.addShadowCaster?.(mesh,false);}catch{/* no shadows here */}}
  world?.lighting?.registerMeshes?.(container.meshes);applyCharacterSurfaceStyle(container,'player');attachCharacterOutlines(container,'warrior');
  if(bare)painted=other.paintGear({scene,container,config,base});// (her sword is the old one: its picture did not come with the bare model)
 }
 // Only joints are needed: the skin is let go, the sword stays as a place in the hand.
 else for(const mesh of [...container.meshes]){mesh.isVisible=false;mesh.isPickable=false;mesh.layerMask=0;mesh.receiveShadows=false;}
 if(!visible)for(const mesh of container.meshes.filter(row=>row.skeleton)){for(const child of [...mesh.getChildren()])child.parent=mesh.parent;mesh.skeleton=null;mesh.geometry?.dispose?.();}
 const names={idle:config.animations.idle,...(visible?{dodge:config.animations.dodge}:{})};
 if(visible){const key=clipKey('warrior-v3',config.model);careOnce(container,{id:'warrior-v3',scene},{key,written});}
 const animator=new CharacterAnimator(container.animationGroups,names,{bindingCacheSize:1,prewarmBindings:true});animator.transition('idle',{clipTime:0,loop:true});animator.update(0);
 const nodes=[...container.transformNodes,...container.meshes],find=name=>nodes.find(node=>short(node.name)===name)??null,sword=find('Golden_Oathblade');
 // Where the blade sits in the hand: her own sword's place in combat, on this skeleton's joint.
 const parent=home?find(short(home.parent?.name)):null;
 const bio=createLongswordBiomechanics({scene,actor:root,nodes,manageShield:true,applyInitialScale:false,bones:bonesOf(container),fists:visible,...(parent?{swordHomeOverride:{parent,pos:home.pos,rot:home.rot,scale:home.scale}}:{})});
 bio.setSwordScale(SWORD_COMBAT_LENGTH_SCALE);
 let scabbard=null,cape=null,anew=true,hungX=0,hungZ=0;
 if(visible){
  try{scabbard=createWarriorScabbard({scene,actor:root,nodes,sword,shield:null,lighting:world?.lighting,shadows:world?.shadows,initialMode:'combat',combatSwordScale:SWORD_COMBAT_LENGTH_SCALE});await scabbard.ready;}catch(error){console.warn('[MoonForest 0.4] rival scabbard',error);}
  if(!other)try{cape=createCapeTuner({scene,root,scabbardAnchor:scabbard?.scabbardAnchor,shadows:world?.shadows});}catch(error){console.warn('[MoonForest 0.4] rival cape',error);}
  if(scene.isDisposed||!isCurrent()){drop();root.dispose();return null;}
 }
 if(other){try{double=await other.createDouble({world,scene,container,root,sword,scabbard,idle:animator.clips.idle});}catch(error){console.warn('[MoonForest 0.4] new Rika',error);}if(!double)void other.dressAgain(scene,container,bare);}
 await painted;let trail=null;try{trail=createSwordTrailV03(scene,{shown:trails});}catch{trail=null;}
 // She blinks where a told scene looks at her (stage-director.js marks it on the scene), not in the bout.
 const blink=visible?await createHeroBlink({scene,model:container}):null;if(scene.isDisposed||!isCurrent()){blink?.dispose();trail?.dispose?.();double?.dispose();drop();root.dispose();return null;}
 const blade=[[0,0,0],[0,0,0]],previous=[[0,0,0],[0,0,0]],sample={contacts:[{blade,previous}]},put=(row,p)=>{row[0]=p.x;row[1]=p.y;row[2]=p.z;};
 const asset={skeletons:container.skeletons,transformNodes:container.transformNodes,meshes:container.meshes};let clock=0,disposed=false,shown=false,seen=null;
 // The cut of the ordinary attack that is on (cut: party-duelist.js `blow`), or a leap aside; and after it the guard he is in then, until the lever takes the sword on from there or his
 // steps have taken over.
 const stance=createTapStance(),under={x:0,z:0,floor:0,yaw:0,size:1,ahead:0,goX:0,goZ:0,hops:false,walks:false,moves:false,ankles:out=>bio.anklesNow(out)};let hopped=false;
 function stands(dt,state,cut,walk,x,y,z,yaw){
  if(!cut||!cut.on&&!cut.hops&&!stance.state.active)return state;
  under.x=x;under.z=z;under.floor=y;under.yaw=yaw;under.size=bio.bodyScale||1;under.ahead=cut.on?cut.ahead:0;under.hops=cut.hops;under.goX=cut.goX;under.goZ=cut.goZ;under.walks=walk?.blend>.02;
  if(cut.on){if(!stance.state.active&&cut.from)stance.from(cut.from);return stance.show(dt,cut,false,under);}
  if(state.mode!=='lever_hold'||stance.state.active&&state.currentGuard!==stance.guard||!cut.hops&&walk?.blend>.97){stance.drop();return state;}
  if(!stance.state.active||cut.hops&&!hopped&&under.walks)stance.stand(state.currentGuard);hopped=cut.hops;// (out of his steps: from where his feet are)
  return stance.show(dt,null,true,under);
 }
 // Nothing goes on (a told scene): she stands by her own clip, the sword in her right hand or in its sheath, and puts it away or draws it as she who is played does (main.js: the same layers in the same order).
 let eased=null;
 function rests(dt,kind,x,y,z,yaw){
  bio.restore();scabbard.restore();root.position.set(x,y,z);root.rotation.y=yaw;animator.transition('idle',{loop:true,timeScale:.7,blendDuration:.12});animator.update(dt);root.computeWorldMatrix(true);
  if(!eased){stance.drop();seen=null;trail?.update(null,'idle',clock+=1);}bio.apply({leverState:null,floorY:y});if(!eased)scabbard.resetPeaceful({combat:kind!=='sheathed'});eased=kind;
  scabbard.update({dt,state:'idle',inCombat:kind!=='sheathed',dialogueOpen:kind==='sheathed'});shown=true;how.state=null;how.roll=null;how.moving=false;how.stands=scabbard;blink?.update(dt,scene.metadata?.toldScene===true);
 }
 function rises(){if(!eased)return;eased=null;how.stands=null;scabbard.restore();scabbard.resetPeaceful({combat:true});}
 return {
  asset,root,sword,metrics:bio.metrics,config,get disposed(){return disposed;},
  // state: the controller's snapshot; cut: the cut of the ordinary attack; at {x,y,z}; aim: the point he faces; walk: footwork. rest: 'drawn' | 'sheathed': none of it, she only stands there (visible only). look: a point in the world
  // for her eyes, or null.
  pose(dt,{state,cut=null,x,y,z,yaw,aim,walk,rest=null,look=null}){
   if(disposed)return;how.look=look;if(rest&&scabbard){rests(dt,rest,x,y,z,yaw);return;}rises();bio.restore();root.position.set(x,y,z);root.rotation.y=yaw;
   animator.transition('idle',{loop:true,timeScale:.7,blendDuration:.12});animator.update(dt);root.computeWorldMatrix(true);
   seen=stands(dt,state,cut,walk,x,y,z,yaw);bio.apply({leverState:seen,floorY:y,targetWorldPos:aim,walk,bindPull:null,eases:dt});shown=true;how.state=seen;how.roll=null;how.moving=walk?.blend>.05;blink?.update(dt,scene.metadata?.toldScene===true);
  },
  // The warrior's own roll, t seconds into its clip: the clip has her whole body, the sword stays in the hand.
  roll(dt,{x,y,z,yaw,t}){
   if(disposed||!names.dodge)return;rises();stance.drop();seen=null;bio.restore();root.position.set(x,y,z);root.rotation.y=yaw;animator.transition('dodge',{clipTime:t,actionId:'roll',loop:false,blendDuration:.06});animator.update(dt);root.computeWorldMatrix(true);shown=true;how.state=null;how.roll=t/(animator.durations.dodge||1);trail?.update(null,'idle',clock+=dt);
  },
  // The blade's path through the air, as in the duel: of what pose() has shown.
  trail(dt){
   clock+=dt;if(!trail)return;const tr=seen?.transition;
   if(seen?.mode==='lever_move'&&(tr?.isStrike||seen.activeCut)&&(!tr.tap||seen.phase>=.2&&seen.phase<=.84)){
    const m=bio.metrics;put(blade[0],m.guardWorld);put(blade[1],m.tipWorld);put(previous[0],m.prevGuardWorld);put(previous[1],m.prevTipWorld);
    trail.update(sample,'longsword',clock,'original',0,(tr.powerTier??1)>=3?'ember':'slash');
   }else trail.update(null,'idle',clock);
  },
  speak(seconds=0,text=null){blink?.speak(seconds,text);},
  // Out of the world and back (party-rival.js): her body with all it carries.
  show(on){if(!disposed){root.setEnabled(on!==false);anew=true;}},
  // The next pose is another one at once (a new picture): nothing glides, the cloth hangs anew.
  cut(){anew=true;double?.rest();},
  rest(){if(!shown)return;shown=false;rises();stance.drop();seen=null;bio.restore();bio.apply({leverState:null});trail?.update(null,'idle',clock+=1);},
  // The cloth, once the pose is complete (visible only).
  // Set down somewhere else, it hangs anew: it had stayed behind, six metres from her, when she came in again (seen in play 2026-12-24).
  cloth(dt,y){
   const p=root.position;if(anew||Math.hypot(p.x-hungX,p.z-hungZ)>1.2){anew=false;cape?.reset?.();}hungX=p.x;hungZ=p.z;cape?.step?.(dt,y);if(double){how.y=y;double.draw(dt,how);}
  },get meshes(){return container.meshes;},
  /** The new Rika's body over hers (rika-new/double.js), or null. */
  get worn(){return double;},
  dispose(){if(disposed)return;disposed=true;blink?.dispose();double?.dispose();try{cape?.dispose?.();scabbard?.dispose?.();}catch{/* gone with the scene */}trail?.dispose?.();animator.dispose?.();bio.dispose?.();drop();root.dispose(false,false);},
 };
}
