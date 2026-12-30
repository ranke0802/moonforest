// The warrior's jump clips (0.3, 2026-11-30), authored in Blender on the shipped
// warrior-v2 rig (content 867a6286…) and delivered apart from the model, so the
// content-addressed player model (and 0.2) stay byte-identical.
//
//   Jump_Start        0.10 s  tiny dip, push, stretch (feet planted, toes last)
//   Jump_Air          0.50 s  loop: body afloat, knees folded toward the chest
//   Jump_Land         0.25 s  contact on planted feet, absorb, ends on Idle_02 frame 0
//   Jump_Flip         0.50 s  double jump: forward somersault about the side axis,
//                             starts and ends on the air pose (turn the actor's yaw
//                             toward the input; the roll is inside the clip)
//   Jump_Plunge       0.35 s  sword overhead, whipped down (hips → spine → shoulder →
//                             elbow → wrist), overshoot and settle; hold the last frame
//   Jump_Plunge_Land  0.30 s  slam: the body sinks, the blade arrives last, recovery
//                             to Idle_02 frame 0
// All clips are in place: no horizontal root travel; the game moves the actor (vertical
// too). Only Hips height dips a few cm in Start / Land / Plunge_Land (model space,
// before the manifest's scale).
//
// Data: src/v03/data/warrior-jump-clips.json holds only the channels that differ from
// Idle_02 frame 0 (moving channels as reduced 60 fps keys). install…() builds, per clip,
// one AnimationGroup with exactly the targets and properties of the model's own Idle_02
// (complete TRS channels), so CharacterAnimator's binding cache stays valid and the
// clips cross-fade like the model's own clips.
//
// Lifetime: the groups are pushed into the player's AssetContainer.animationGroups and
// are disposed with it (container.dispose()). The parsed key data is module scope
// (one copy for the session, ~0.2 MB of JSON).
import {Animation} from '@babylonjs/core/Animations/animation.js';
import {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {asItCame,careForClips} from './joint-care.js';
import {careOnce,clipKey,keptClips} from './kept-clips.js';
import {packAnimationGroup} from '../animation-packing.js';

export const WARRIOR_JUMP_SOURCE='867a628605740bc662fc1bb7b1c35e5f7ac594c5405737d62d47cae3872c5aab';
export const WARRIOR_JUMP_BASE_CLIP='Idle_02';
export const WARRIOR_JUMP_CLIPS=Object.freeze({start:'Jump_Start',air:'Jump_Air',land:'Jump_Land',flip:'Jump_Flip',plunge:'Jump_Plunge',plungeLand:'Jump_Plunge_Land'});
export const WARRIOR_JUMP_CLIP_NAMES=Object.freeze(Object.values(WARRIOR_JUMP_CLIPS));
// Clips meant to be played with loop:true.
export const WARRIOR_JUMP_LOOPS=Object.freeze(['Jump_Air']);
// Suggested CharacterAnimator states (config.animations entries).
export const WARRIOR_JUMP_ANIMATIONS=Object.freeze({jumpStart:'Jump_Start',jumpAir:'Jump_Air',jumpLand:'Jump_Land',jumpFlip:'Jump_Flip',jumpPlunge:'Jump_Plunge',jumpPlungeLand:'Jump_Plunge_Land'});

const PROPERTY={translation:'position',rotation:'rotationQuaternion',scale:'scaling'};
const PATH={position:'translation',rotationQuaternion:'rotation',scaling:'scale'};
let dataTask=null;
const installed=new WeakMap();

/** Lazily loads the key data (its own chunk). Call it behind the loading cover. */
export function loadWarriorJumpClipData(){
 dataTask??=import('./warrior-jump-clip-data.js').then(module=>module.default).catch(error=>{dataTask=null;throw error;});
 return dataTask;
}

function checkData(data){
 if(data?.format!=='moonforest-authored-clips-1'||data.sourceContentHash!==WARRIOR_JUMP_SOURCE)throw Error('Warrior jump clips need the warrior-v2 rig '+WARRIOR_JUMP_SOURCE.slice(0,8));
 for(const name of WARRIOR_JUMP_CLIP_NAMES)if(!data.clips.some(clip=>clip.name===name))throw Error('Warrior jump clip missing: '+name);
}

function keyValue(path,values,index){
 // Stored with 4 decimals, so renormalise (a non-unit quaternion would scale the bone).
 return path==='rotation'?Quaternion.FromArray(values,index*4).normalize():Vector3.FromArray(values,index*3);
}

/**
 * Adds the six jump AnimationGroups to a loaded warrior-v2 container (idempotent).
 * container: {animationGroups, scene?}; options.model: the manifest's model path (checked
 * against the rig the clips were authored on). Returns {groups, animations, durations}.
 */
export function installWarriorJumpClips(container,data,{model=null}={}){
 if(installed.has(container))return installed.get(container);
 checkData(data);
 if(model!=null&&!String(model).includes(WARRIOR_JUMP_SOURCE))throw Error('Warrior jump clips were authored on another model revision');
 const base=container.animationGroups.find(group=>group.name===WARRIOR_JUMP_BASE_CLIP);
 if(!base)throw Error('Warrior jump clips need the model clip '+WARRIOR_JUMP_BASE_CLIP);
 const channels=new Map();
 for(const {target,animation}of base.targetedAnimations){
  const path=PATH[animation.targetProperty];
  if(!path)throw Error('Unexpected idle channel '+animation.targetProperty);
  channels.set(target.name+'|'+path,{target,animation});
 }
 // Validate the whole mapping before adding anything to the live container.
 for(const clip of data.clips)for(const channel of clip.channels){
  if(!channels.has(channel.node+'|'+channel.path))throw Error('Warrior jump clip targets an unknown channel: '+channel.node+'/'+channel.path);
  const width=channel.path==='rotation'?4:3;
  if(channel.values.length!==channel.frames.length*width||!channel.frames.length)throw Error('Incomplete warrior jump keys: '+clip.name+' '+channel.node);
 }
 const scene=container.scene??base.getScene?.()??base._scene;
 const groups={},durations={},added=[];
 try{
  for(const clip of data.clips){
   const own=new Map(clip.channels.map(channel=>[channel.node+'|'+channel.path,channel]));
   const group=new AnimationGroup(clip.name,scene);added.push(group);
   for(const [key,{target,animation:idle}]of channels){
    const path=PATH[idle.targetProperty],type=path==='rotation'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3;
    const animation=new Animation(clip.name+':'+key,idle.targetProperty,clip.fps,type,Animation.ANIMATIONLOOPMODE_CONSTANT);
    const channel=own.get(key);let keys;
    if(channel){
     keys=channel.frames.map((frame,index)=>({frame,value:keyValue(path,channel.values,index)}));
     if(keys.length===1)keys.push({frame:clip.frames,value:keys[0].value.clone()});
     else if(keys.at(-1).frame<clip.frames)keys.push({frame:clip.frames,value:keys.at(-1).value.clone()});
    }else{
     // what the clips were authored over: the idle as it came, before its joints were put right (joint-care.js)
     const value=asItCame(idle)??idle.getKeys()[0].value;
     keys=[{frame:0,value:value.clone()},{frame:clip.frames,value:value.clone()}];
    }
    animation.setKeys(keys,true);
    group.addTargetedAnimation(animation,target);
   }
   group.normalize(0,clip.frames);
   groups[clip.name]=group;durations[clip.name]=clip.duration;
  }
 }catch(error){for(const group of added)group.dispose();throw error;}
 for(const group of added){packAnimationGroup(group);container.animationGroups.push(group);} // their keys in number arrays, as every loaded clip's (animation-packing.js)
 const result={groups,animations:WARRIOR_JUMP_ANIMATIONS,durations};
 installed.set(container,result);
 return result;
}

/** Loads the data (cached) and installs the clips into the container. file: the model's file, under whose name the joints put right are kept (kept-clips.js). */
export async function prepareWarriorJumpClips(container,{file=null,...options}={}){
 const key=file&&clipKey('warrior-v3-jump',file),written=key?keptClips().read(key):null;
 const made=installWarriorJumpClips(container,await loadWarriorJumpClipData(),options),care={id:'warrior-v3',keep:/^Left/};
 try{if(key)careOnce(container,care,{key,written:await written});else careForClips(container,care);}catch(error){console.warn('[jump clips] joints',error);}
 return made;
}
