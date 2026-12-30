// The clips of a body, put right once and kept (2026-12-30).
//
// posture.js, joint-care.js and elena-stance.js lay the clips of a body anew each time it is loaded: the heroine about 400 ms of the script's
// time at every start, everybody of the village 70 to 390 ms at every arrival there, in slices of four milliseconds a frame when he comes while
// somebody plays. What comes out depends on the body's file and the code alone. So it is written down the first time and laid in the next time:
// the very numbers, 64 bits each, times and turns; nothing is worked out again and nothing is rounded.
//
// Kept in the browser's own store, one entry a body. A record belongs to one file (its name is a hash of what is in it) and one release (the name of
// the running script); a new release writes its own and lets the old ones go. Without a store, or in development, everything is worked out as before.
// What does not fit the body to the last clip and channel is not used at all. ?fast-clips=0 (or ?fast=0): worked out each time.
import {Animation} from '@babylonjs/core/Animations/animation.js';
import {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {fastOn} from '../fast-switch.js';
import {packAnimationGroup} from '../animation-packing.js';
import {runningMainModule} from './stale-build.js';
import {careForClips,noteCared} from './joint-care.js';

export const CLIP_CACHE='moonforest-clips-v1';
const FORMAT=1,KINDS={[Animation.ANIMATIONTYPE_QUATERNION]:4,[Animation.ANIMATIONTYPE_VECTOR3]:3};
const packed=keys=>!!keys?.length&&keys[0].v!==undefined&&ArrayBuffer.isView(keys[0].v);

/** The clips as they are now, to be compared later. Holds the lists of keys, nothing is copied. */
export const noteClips=asset=>asset.animationGroups.map(group=>({group,name:group.name,from:group.from,to:group.to,channels:group.targetedAnimations.map(({target,animation})=>({target,animation,keys:animation.getKeys()}))}));

/** What has been changed since `before`, as one buffer; null: nothing, or something that cannot be written down. */
export function writeClips(asset,before){
 const parts=[],head={v:FORMAT,groups:[],made:[]};let at=0,changed=0;
 const names=new Map();for(const node of asset.transformNodes??[])names.set(node.name,names.has(node.name)?null:node);
 // One list of keys: how many, of what kind, where it begins.
 const list=(animation,keys)=>{
  const size=KINDS[animation.dataType];if(!size||!keys.length)return null;const out=new Float64Array(keys.length*(size+1));
  for(let i=0,j=0;i<keys.length;i++){const {frame,value}=keys[i];if(keys[i].inTangent!==undefined||keys[i].outTangent!==undefined||keys[i].interpolation!==undefined||keys[i].easingFunction!==undefined)return null;out[j++]=frame;out[j++]=value.x;out[j++]=value.y;out[j++]=value.z;if(size===4)out[j++]=value.w;}
  const row=[keys.length,at];parts.push(out);at+=out.length;changed++;return row;
 };
 const added=({target,animation},keys)=>{const node=names.get(target?.name);if(node!==target)return null;const row=list(animation,keys);return row&&[...row,target.name,animation.name,animation.targetProperty,animation.framePerSecond,animation.dataType,animation.loopMode??null];};
 for(let g=0;g<asset.animationGroups.length;g++){
  const group=asset.animationGroups[g],was=before[g],channels=group.targetedAnimations;
  if(was){
   if(was.group!==group||channels.length<was.channels.length)return null;
   const row={name:was.name,from:was.from,to:was.to,n:was.channels.length,set:[],add:[],packed:channels.some(({animation})=>packed(animation.getKeys()))?1:0};
   for(let c=0;c<channels.length;c++){
    const {animation}=channels[c],keys=animation.getKeys();
    if(c>=was.channels.length){const one=added(channels[c],keys);if(!one)return null;row.add.push(one);continue;}
    if(was.channels[c].animation!==animation)return null;if(was.channels[c].keys===keys)continue;
    const one=list(animation,keys);if(!one)return null;row.set.push([c,was.channels[c].keys.length,...one]);
   }
   head.groups.push(row);
  }else{
   // A clip that was made: from keys of its own, or a copy of one as it came.
   const row={name:group.name,from:group.from,to:group.to,channels:[],packed:channels.some(({animation})=>packed(animation.getKeys()))?1:0};
   for(const channel of channels){
    const keys=channel.animation.getKeys();let copy=null;for(let b=0;b<before.length&&!copy;b++){const c=before[b].channels.findIndex(o=>o.keys===keys);if(c>=0)copy=[b,c];}
    if(copy){if(before[copy[0]].channels[copy[1]].target!==channel.target)return null;row.channels.push({copy});}else{const one=added(channel,keys);if(!one)return null;row.channels.push({own:one});}
   }
   head.made.push(row);
  }
 }
 if(!changed&&!head.made.length)return null;
 const text=new TextEncoder().encode(JSON.stringify(head)),start=(8+text.length+7)&~7,bytes=new Uint8Array(start+at*8);
 new DataView(bytes.buffer).setUint32(0,FORMAT,true);new DataView(bytes.buffer).setUint32(4,text.length,true);bytes.set(text,8);
 let place=start/8;const numbers=new Float64Array(bytes.buffer);for(const part of parts){numbers.set(part,place);place+=part.length;}
 return bytes.buffer;
}

/**
 * Lays a record into a body that has just been loaded. Everything is compared before anything is changed: false, and the body is as it came.
 * onSet(animation,keys as they came,target) for every channel that got other keys; the clips are packed as the record's were.
 */
export function layClips(asset,buffer,{onSet=()=>{}}={}){
 let head,numbers,base;
 try{const view=new DataView(buffer);if(view.getUint32(0,true)!==FORMAT)return false;const length=view.getUint32(4,true);head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,length)));base=((8+length+7)&~7)/8;numbers=new Float64Array(buffer);}catch{return false;}
 const groups=asset.animationGroups,nodes=new Map((asset.transformNodes??[]).map(node=>[node.name,node]));
 const inside=([n,at],size)=>Number.isInteger(n)&&n>0&&Number.isInteger(at)&&at>=0&&base+at+n*(size+1)<=numbers.length;
 const fits=one=>nodes.has(one[2])&&KINDS[one[6]]!==undefined&&inside(one,KINDS[one[6]]);
 if(head?.v!==FORMAT||head.groups?.length!==groups.length)return false;
 for(let g=0;g<groups.length;g++){
  const row=head.groups[g],group=groups[g];if(row.name!==group.name||row.from!==group.from||row.to!==group.to||row.n!==group.targetedAnimations.length)return false;
  for(const [c,came,n,at] of row.set){const animation=group.targetedAnimations[c]?.animation;if(!animation||animation.getKeys().length!==came||!KINDS[animation.dataType]||!inside([n,at],KINDS[animation.dataType]))return false;}
  if(!row.add.every(fits))return false;
 }
 for(const row of head.made)for(const {copy,own} of row.channels)if(copy?!head.groups[copy[0]]||!groups[copy[0]].targetedAnimations[copy[1]]:!own||!fits(own))return false;
 const keysOf=(n,at,size)=>{const keys=new Array(n);let j=base+at;for(let i=0;i<n;i++){const frame=numbers[j++];keys[i]={frame,value:size===4?new Quaternion(numbers[j],numbers[j+1],numbers[j+2],numbers[j+3]):new Vector3(numbers[j],numbers[j+1],numbers[j+2])};j+=size;}return keys;};
 const add=(group,[n,at,target,name,property,fps,type,loop])=>{const animation=new Animation(name,property,fps,type,loop??undefined);animation.setKeys(keysOf(n,at,KINDS[type]),true);group.addTargetedAnimation(animation,nodes.get(target));};
 const came=groups.map(group=>group.targetedAnimations.map(({target,animation})=>({target,animation,keys:animation.getKeys()})));
 for(const row of head.made){
  const group=new AnimationGroup(row.name,(asset.transformNodes?.[0]??groups[0]).getScene?.());
  for(const {copy,own} of row.channels){if(own){add(group,own);continue;}const {target,animation,keys}=came[copy[0]][copy[1]],again=animation.clone();again.setKeys(keys,true);group.addTargetedAnimation(again,target);}
  group.normalize(row.from,row.to);asset.animationGroups.push(group);if(row.packed)packAnimationGroup(group);
 }
 for(let g=0;g<head.groups.length;g++){
  const row=head.groups[g],group=groups[g];
  for(const [c,,n,at] of row.set){const {target,animation}=group.targetedAnimations[c],keys=animation.getKeys();animation.setKeys(keysOf(n,at,KINDS[animation.dataType]),true);onSet(animation,keys,target);}
  for(const one of row.add)add(group,one);
  if(row.packed)packAnimationGroup(group);
 }
 return true;
}

// A page opened with one of the switches of the works themselves shows something else: it neither takes nor leaves anything.
const asMade=()=>!/[?&](jointcare|posture|elenamotion|keypack)=/i.test(globalThis.location?.search??'')&&['moonforestJointCare','moonforestPosture','moonforestKeyPack','moonforestElenaMotion'].every(name=>globalThis[name]===undefined);
export function createKeptClips({storage=(()=>{try{return globalThis.caches??null;}catch{return null;}})(),tag=()=>runningMainModule(globalThis.document),base=globalThis.location?.href,on=fastOn('clips')}={}){
 const stats={read:0,found:0,written:0,bytes:0,failed:null},off=!on||!storage||!base||!asMade();let cleaned=false;
 const address=(key,release)=>new URL('__clips__/'+encodeURIComponent(release)+'/'+encodeURIComponent(key),base).href;
 const fault=error=>{stats.failed=String(error?.message||error).slice(0,120);return null;};
 return {
  stats,get on(){return !off&&!!tag();},
  /** What was written down for this body, or null. key: whose clips, and which file. */
  async read(key){
   const release=off?null:tag();if(!release)return null;stats.read++;
   try{const kept=await(await storage.open(CLIP_CACHE)).match(address(key,release));if(!kept)return null;const buffer=await kept.arrayBuffer();stats.found++;return buffer;}catch(error){return fault(error);}
  },
  async write(key,buffer){
   const release=off?null:tag();if(!release||!buffer)return false;
   try{
    const cache=await storage.open(CLIP_CACHE);
    // The first of a release sweeps out what the last one left.
    if(!cleaned){cleaned=true;const own='/__clips__/'+encodeURIComponent(release)+'/';for(const request of await cache.keys?.()??[])if(!request.url.includes(own))await cache.delete(request);}
    await cache.put(address(key,release),new Response(buffer,{headers:{'Content-Type':'application/octet-stream'}}));stats.written++;stats.bytes+=buffer.byteLength;return true;
   }catch(error){fault(error);return false;}
  },
 };
}
let own=null;
/** The game's own store of clips. */
export const keptClips=()=>own??=createKeptClips();
/** Whose clips: the body's name in the code, and the file it came from. */
export const clipKey=(id,url)=>id+'/'+String(url).split(/[?#]/)[0].split('/').pop();
/** careForClips with the memory of the last time. written: what keptClips().read(key) gave (or null). Returns whether it was laid in. */
export function careOnce(asset,options,{key,written=null,store=keptClips()}={}){
 const changed=new Map();
 if(written&&layClips(asset,written,{onSet:(animation,keys)=>changed.set(animation,keys)})){noteCared(asset,changed,options);return true;}
 const before=store.on?noteClips(asset):null;careForClips(asset,options);
 const buffer=before&&writeClips(asset,before);if(buffer)void store.write(key,buffer);
 return false;
}
