// The Fallen Saint of 0.4 as chapter 1's boss: the same model, look, cloth and living face as chapter 2 has (fallen-elena.js, cast-direct.js), on the boss's own
// loading, pooling and release (boss-models.js, elena-encounter.js). Loaded only for her: 0.3 never asks for this file.
//
// Lifetime: the model belongs to the boss library (release() frees it with the cave); life (face sheet, breath, cloth) belongs to one encounter: made with it
// before her programs are built, disposed before its body goes (dormant-encounter-pool.js, actor-encounter-adapter.js).
import {applyMonsterToon} from '../monster-toon.js';
import {applyNpcLook} from '../npc-look.js';
import {ElenaPaint} from '../elena-style.js';
import {isRuntimeOutline} from '../character-outlines.js';
import {FALLEN_LOOK} from './cast-direct.js';
import {FALLEN_ELENA,newFallen} from './fallen-elena.js';
import {createFaceSheet} from './face-sheet.js';
import {createLiving} from './living-face.js';
import {createClothTrail} from './cloth-trail.js';
import {closeStance} from './elena-stance.js';

// For BossModelLibrary: null leaves the library its own manifest (the old one).
export async function fallenSource(){
 if(!newFallen())return null;
 const config=(m=>m.default??m)(await import('./data/fallen-elena-boss.json',{with:{type:'json'}}));
 return {url:FALLEN_ELENA.url,config:{...config,dress:'fallen',poses:FALLEN_ELENA.poses}};
}
const drawn=asset=>asset.meshes.filter(mesh=>mesh.getTotalVertices?.()&&!isRuntimeOutline(mesh));
export const outlineProfile='scarecrow';
export function paint(asset){
 for(const mesh of drawn(asset))mesh.metadata={...mesh.metadata,fullInk:true};
 applyMonsterToon(asset);
 // The flash of a blow and the violet veins of her turn, in her own pass (elena-style.js).
 for(const mesh of drawn(asset))if(mesh.material?.getClassName()==='PBRMaterial'&&!mesh.material.pluginManager?.getPlugin('ElenaPaint'))new ElenaPaint(mesh.material);
}
// After the ink lines are there.
export function finish(asset,root,scale){
 applyNpcLook(asset,FALLEN_LOOK,{root,referenceHeight:FALLEN_ELENA.height,baseScale:scale});
 for(const mesh of drawn(asset))mesh.metadata={...mesh.metadata,elenaInlineFlash:true};
}
// Feet and knees of her casting clips (elena-stance.js), once for all who share them.
export const stand=asset=>closeStance(asset);
export async function enliven(foe){
 // acting (elena-motion.js): she is turned on her own place under the actor; what she looks at and how her cloth falls go by the body that is seen.
 const scene=foe.world.scene,asset=foe.asset,root=foe.motionKit?.elenaMotionOn()&&foe.carrier||foe.actor,nodes=asset.transformNodes,skin=drawn(asset)[0];let lids=null;
 try{lids=createFaceSheet({scene,nodes,skin,...FALLEN_ELENA.faces,data:(m=>m.default??m)(await FALLEN_ELENA.faces.data())});await lids?.ready().catch(()=>{});}
 catch(error){console.warn('[MoonForest 0.4] the saint\'s face',error);}
 if(scene.isDisposed||foe.asset!==asset||foe.actor.isDisposed()){lids?.dispose();return null;}
 const living=createLiving({scene,nodes,root,lids,id:'fallen-elena'}),cloth=createClothTrail(scene,nodes,root);living.lead();cloth?.lead();
 // On the finished pose of the frame, whoever wrote it: first life, then what hangs on it. Not while nobody can see her: her pose waits too then.
 let seen=false,mood='neutral';
 const observer=scene.onBeforeRenderObservable.add(()=>{
  if(!foe.active||foe.corpseGone||foe.renderVisible===false||foe.fogVisible===false||foe.residentPoseDeferred){if(seen){seen=false;mood='neutral';living.rest();cloth?.rest();}return;}
  seen=true;const seconds=(scene.getEngine().getDeltaTime()||0)/1000,brain=foe.brain,quiet=brain?.mode==='idle'&&brain.state===brain.idle;
  living.set({look:quiet&&!foe.engaged&&!foe.storyHold,breath:quiet||foe.storyHold?.7:.35});
  // storyFace: what a told moment asks of her (elena-fight.js); else a blow that brings her down shows.
  const next=foe.storyFace??(brain?.hp<=0||brain?.mode==='down'||brain?.stagger>0?'pain':'neutral');if(next!==mood){mood=next;living.face(next);}
  foe.acting?.give(seconds);living.watch(foe.acting?.gaze()??null);
  living.update(seconds);cloth?.update(seconds);
 });
 return {living,cloth,lids,
  speak(seconds=0){living.speak(seconds);},
  dispose(){scene.onBeforeRenderObservable.remove(observer);cloth?.dispose();living.dispose();}};
}
