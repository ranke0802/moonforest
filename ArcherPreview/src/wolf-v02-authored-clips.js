import {Animation,AnimationGroup,Quaternion,Vector3} from '@babylonjs/core';
import feral from './wolf-v02-feral-live-clips.json' with {type:'json'};
import predator from './wolf-v02-predator-clips.json' with {type:'json'};
import combatR13 from './wolf-v02-combat-r13-clips.json' with {type:'json'};
import momentumR14 from './wolf-v02-momentum-r14-clips.json' with {type:'json'};

export const WOLF_V02_PREDATOR_CLIPS=predator.clips;
export const WOLF_V02_COMBAT_R13_CLIPS=combatR13.clips;
export const WOLF_V02_MOMENTUM_R14_CLIPS=momentumR14.clips;
// R9/R12 review-only keys live in wolf-v02-authored-history.js. Keeping their
// imports out of this live module avoids loading them in the published game.
// Historical R9/R10 attacks stay in their source data and review exports. Live
// actors only prepare the current bites, support reactions and lateral gaits.
// R10 ships only its two live orbit steps (wolf-v02-feral-live-clips.json, made by
// scripts/wolf-v02-live-clips.mjs); all four R10 clips stay in the source file
// and in wolf-v02-authored-history.js for review.
export const WOLF_V02_ACTIVE_CLIPS=[...feral.clips,...predator.clips,...combatR13.clips,...momentumR14.clips];
export const WOLF_V02_AUTHORED_CLIPS=WOLF_V02_ACTIVE_CLIPS;
export const WOLF_V02_AUTHORED_SOURCE=feral.sourceSha256;
if(predator.sourceSha256!==feral.sourceSha256)throw Error('R11 motions require the same approved R8 rig');
// R12 is historical data only; its source/binding is checked by its preserved
// preparation and asset tests. Only active R11/R13 sources are guarded here.
if(combatR13.sourceSha256!==feral.sourceSha256)throw Error('R13 motions require the same approved R8 rig');
if(momentumR14.sourceSha256!==feral.sourceSha256)throw Error('R14 motions require the same approved R8 rig');
const properties={translation:'position',rotation:'rotationQuaternion',scale:'scaling'};
const installed=new WeakMap();
// One immutable key-value table for the module, built lazily on first wolf spawn
// instead of synchronously allocating 68,601 Quaternion/Vector3 objects at import.
let cachedTemplates=null;
function getTemplates(){
 if(cachedTemplates)return cachedTemplates;
 cachedTemplates=WOLF_V02_AUTHORED_CLIPS.map(clip=>({clip,channels:clip.channels.map(channel=>{
  const property=properties[channel.path];if(!property)throw Error('Unsupported authored wolf channel: '+channel.path);
  if(channel.times.length!==channel.values.length||channel.times.length<2)throw Error('Incomplete authored wolf keys');
  const animation=new Animation(clip.name+':'+channel.node+':'+property,property,clip.fps,channel.path==='rotation'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3,Animation.ANIMATIONLOOPMODE_CONSTANT);
  const keys=channel.times.map((time,index)=>{
   const value=channel.values[index],width=channel.path==='rotation'?4:3;
   if(!Number.isFinite(time)||time<0||time>clip.duration+1e-6||(index&&time<=channel.times[index-1])||value.length!==width||!value.every(Number.isFinite))throw Error('Invalid authored wolf animation key');
   return {frame:time*clip.fps,value:channel.path==='rotation'?Quaternion.FromArray(value):Vector3.FromArray(value)};
  });animation.setKeys(keys,true);return {node:channel.node,property,animation};
 })}));
 return cachedTemplates;
}

export function installWolfV02AttackClips(asset,config){
 if(installed.has(asset))return installed.get(asset);
 if(config.sourceSha256!==WOLF_V02_AUTHORED_SOURCE)throw Error('Authored wolf attacks require the approved R8 model');
 const templates=getTemplates();
 const nodes=new Map([...asset.transformNodes,...asset.meshes].map(node=>[node.name,node]));
 // Validate the whole mapping before adding any groups to a live container.
 for(const {clip,channels}of templates){
  if(asset.animationGroups.some(group=>group.name===clip.name))throw Error('Duplicate authored wolf attack: '+clip.name);
  for(const {node,property}of channels)if(!nodes.get(node)?.[property])throw Error('Authored wolf target missing: '+node+'/'+property);
 }
 const added=[];
 try{
  for(const {clip,channels}of templates){
   const group=new AnimationGroup(clip.name,asset.scene??asset.rootNodes?.[0]?.getScene()??asset.meshes[0].getScene());added.push(group);
   for(const {node,animation}of channels)group.addTargetedAnimation(animation.clone(),nodes.get(node));
   group.normalize(0,clip.duration*clip.fps);asset.animationGroups.push(group);
  }
 }catch(error){for(const group of added){const index=asset.animationGroups.indexOf(group);if(index>=0)asset.animationGroups.splice(index,1);group.dispose();}throw error;}
 const prepared={...config,animations:{...config.animations,...Object.fromEntries(WOLF_V02_AUTHORED_CLIPS.map(clip=>[clip.name,clip.name]))},catalog:[...config.catalog,...WOLF_V02_AUTHORED_CLIPS.map(({channels,...clip})=>clip)]};
 installed.set(asset,prepared);return prepared;
}
