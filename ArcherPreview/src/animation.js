import {Animatable,Animation,AnimationGroup,Quaternion,RuntimeAnimation,Vector3} from '@babylonjs/core';
import {clipRowsOn,layGroup,layGroups,rowsHold,rowsOfGroup,sameJoints} from './clip-rows.js';
import './v03/live-animatables.js';
import {skelCleanStats} from './v03/skel-clean-fast.js';
// group.goToFrame(frame,true) without Babylon's new Quaternion/Vector3 per LINEAR channel and frame (Quaternion.Slerp,
// Vector3.Lerp): the same *ToRef math into one module scratch per type. RuntimeAnimation.setValue copies the value
// into the runtime's own currentValue (or blends from it) before returning, so no channel keeps the scratch.
const GROUP_SEEK=AnimationGroup.prototype.goToFrame,ANIMATABLE_SEEK=Animatable.prototype.goToFrame,RUNTIME_SEEK=RuntimeAnimation.prototype.goToFrame;
const SLERP=Animation.prototype.quaternionInterpolateFunction,LERP=Animation.prototype.vector3InterpolateFunction,ROTATION=new Quaternion(),TRANSLATION=new Vector3();
const Q_LIST=[],W_LIST=[];
const attackClip=state=>state==='attack'||state==='moveAttack';
// Off with ?solowrite=0 / ?animblend=native (see CharacterAnimator.update).
const SOLO_DIRECT=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('solowrite')!=='0';}catch{return true;}})();
const BLEND_DIRECT=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('animblend')!=='native';}catch{return true;}})();
// Evaluate a single RuntimeAnimation at frame without Babylon's per-channel Vector3/Quaternion allocation
// on LINEAR keys; STEP, cubic, eased, computed or non-standard loops use Babylon's own _interpolate.
function evaluateChannel(runtime,frame){
  const animation=runtime._animation,state=runtime._animationState,loop=state.loopMode,quaternion=animation.dataType===Animation.ANIMATIONTYPE_QUATERNION;
  const keys=animation.getKeys(),last=keys.length-1;
  if(frame<keys[0].frame)frame=keys[0].frame;else if(frame>keys[last].frame)frame=keys[last].frame;
  const events=runtime._events;
  if(events.length)for(let i=0;i<events.length;i++)if(!events[i].onlyOnce)events[i].isDone=events[i].frame<frame;
  runtime._currentFrame=frame;
  if((quaternion?animation.quaternionInterpolateFunction!==SLERP:animation.dataType!==Animation.ANIMATIONTYPE_VECTOR3||animation.vector3InterpolateFunction!==LERP)||animation._coreAnimation||animation._easingFunction||!(loop===1||loop===4||loop===2&&!(state.repeatCount>0))){
    return animation._interpolate(frame,state);
  }
  let key=state.key;
  while(key>=0&&frame<keys[key].frame)--key;
  while(key+1<=last&&frame>=keys[key+1].frame)++key;
  state.key=key;
  if(key<0||key+1>last){const value=keys[key<0?0:last].value;return typeof value==='function'?value():value;}
  const a=keys[key],b=keys[key+1];
  // STEP, cubic tangents, eased or computed keys: Babylon's own interpolation (the same key is found again).
  if(a.interpolation===1||a.outTangent!==undefined&&b.inTangent!==undefined||a.easingFunction||typeof a.value==='function'||typeof b.value==='function')return animation._interpolate(frame,state);
  animation._key=key;const t=(frame-a.frame)/(b.frame-a.frame);
  return quaternion?Quaternion.SlerpToRef(a.value,b.value,t,ROTATION):Vector3.LerpToRef(a.value,b.value,t,TRANSLATION);
}
// RuntimeAnimation.goToFrame + Animation._interpolate (Babylon 9.31); anything but LINEAR quaternion/vector3 keys in
// CYCLE/CONSTANT/YOYO goes to Babylon's own code.
function seekChannel(runtime,frame,weight,solo=false){
  const animation=runtime._animation,state=runtime._animationState,loop=state.loopMode,quaternion=animation.dataType===Animation.ANIMATIONTYPE_QUATERNION;
  if(runtime.goToFrame!==RUNTIME_SEEK||(quaternion?animation.quaternionInterpolateFunction!==SLERP:animation.dataType!==Animation.ANIMATIONTYPE_VECTOR3||animation.vector3InterpolateFunction!==LERP)||animation._coreAnimation||animation._easingFunction||!(loop===1||loop===4||loop===2&&!(state.repeatCount>0))){runtime.goToFrame(frame,weight);return;}
  const value=evaluateChannel(runtime,frame);
  if(solo&&weight===1&&soloWrite(runtime,value))return;
  runtime.setValue(value,weight);
}
// The value of a clip seeking alone at weight 1, copied into the target's own value object.
// Babylon's weighted write (setValue at weight 1) registers the channel for late binding: a holder object and
// two arrays per channel per frame, and a fresh holder map per target, all to arrive at this same value in
// scene._animate (rotations: Slerp(original, value, 1) into the target's quaternion; vectors: the value
// object itself). The warrior's idle has 408 channels: about 60 KB a frame (PC, deployed 6eae5b3d, 2026-12-03).
// Babylon's own unweighted write (weight -1) is not used: it makes the target's property the runtime
// animation's value object, and a later three-clip blend writes its partial result into that shared object
// before reading it (measured: pose error 1.06 in animation-cache-budget's interrupted fades).
// Left to Babylon: array targets, blended runtimes, targets without a value object of their own.
function soloWrite(runtime,value){
  if(runtime._targetIsArray||runtime._enableBlending)return false;
  const destination=runtime._directTarget,own=destination?.[runtime._targetPath];
  if(!own||own===value||typeof own.copyFrom!=='function')return false;
  // Babylon skips a channel whose runtime has no original value, and blends a rotation as
  // Slerp(original, value, min(1, weight)) into the target's quaternion: the same call here, so the stored
  // numbers are the ones it stores, to the last bit (enemy-frame-reuse compares them with native sampling).
  const original=runtime._originalValue[0];
  if(original===undefined||original===null)return false;
  const rotation=original.w!==undefined;
  if(rotation&&own.w===undefined)return false;
  // What a weighted write leaves in the runtime (read by a blend that starts later).
  const current=runtime._currentValue;
  if(!current)runtime._currentValue=value.clone();
  else if(current!==own&&typeof current.copyFrom==='function')current.copyFrom(value);
  if(rotation)Quaternion.SlerpToRef(original,value,1,own);else own.copyFrom(value);
  runtime._currentActiveTarget=destination;runtime._weight=1;
  const target=runtime._target;
  if(target.markAsDirty)target.markAsDirty(runtime._animation.targetProperty);
  return true;
}
// Direct cross-fade blend matching Babylon 9.31 ProcessLateAnimationBindings / ProcessLateAnimationBindingsForQuaternions
// (animatable.core.js:493-675) without per-channel holder objects or arrays. Any ineligible channel flushes its slot to
// Babylon's native weighted path in the exact same order so partial mixing cannot occur.
function flushSlotNative(slot){
  slot.native=true;
  const count=slot.count,runtimes=slot.runtimes,weights=slot.weights;
  for(let k=0;k<count;k++){
    const r=runtimes[k];runtimes[k]=null;
    r.setValue(r._currentValue,weights[k]);
  }
  slot.count=0;slot.totalWeight=0;slot.original=null;
}
function recordBlendChannel(slot,runtime,frame,weight,touched,touchedRef){
  if(slot.native){runtime.goToFrame(frame,weight);return;}
  const destination=runtime._directTarget,path=runtime._targetPath,own=destination?.[path],original=runtime._originalValue[0];
  const ok=runtime.goToFrame===RUNTIME_SEEK
    &&!runtime._targetIsArray&&!runtime._enableBlending&&!runtime.isAdditive
    &&runtime._animationState.loopMode!==Animation.ANIMATIONLOOPMODE_RELATIVE_FROM_CURRENT
    &&original!==undefined&&original!==null&&!original.m
    &&own&&typeof own.copyFrom==='function'&&own!==runtime._currentValue
    &&(original.w!==undefined?own.w!==undefined:(typeof original.scaleToRef==='function'&&typeof original.scaleAndAddToRef==='function'))
    &&!destination._lateAnimationHolders?.[path];
  if(!ok){
    if(slot.count===0)touched[touchedRef.count++]=slot;
    flushSlotNative(slot);
    runtime.goToFrame(frame,weight);
    return;
  }
  const value=evaluateChannel(runtime,frame);
  if(!value||value===own||typeof value.copyFrom!=='function'){
    if(slot.count===0)touched[touchedRef.count++]=slot;
    flushSlotNative(slot);
    runtime.setValue(value,weight);
    return;
  }
  const current=runtime._currentValue;
  if(!current)runtime._currentValue=value.clone();
  else if(current!==own&&typeof current.copyFrom==='function')current.copyFrom(value);
  else{
    if(slot.count===0)touched[touchedRef.count++]=slot;
    flushSlotNative(slot);
    runtime.setValue(value,weight);
    return;
  }
  runtime._currentActiveTarget=destination;runtime._weight=weight;
  const idx=slot.count;
  if(idx===0){slot.original=original;touched[touchedRef.count++]=slot;}
  slot.runtimes[idx]=runtime;slot.weights[idx]=weight;
  slot.count=idx+1;slot.totalWeight+=weight;
}
// One clip of a cross-fade, channel by channel.
function recordEntry(entry,frame,touched,touchedRef){
  const animatables=entry.group.animatables,slots=entry._slots;
  let s=0;
  for(let a=0;a<animatables.length;a++){
    const animatable=animatables[a],runtimes=animatable._runtimeAnimations;
    if(!animatable.paused&&runtimes[0]){const fps=runtimes[0].animation.framePerSecond;animatable._frameToSyncFromJump=animatable._frameToSyncFromJump??runtimes[0].currentFrame;const delay=animatable.speedRatio===0?0:(((frame-animatable._frameToSyncFromJump)/fps)*1000)/animatable.speedRatio;animatable._manualJumpDelay=-delay;}
    for(let r=0;r<runtimes.length;r++)recordBlendChannel(slots[s++],runtimes[r],frame,animatable.weight,touched,touchedRef);
    if(!animatable.paused)animatable._goToFrame=frame;
  }
}
// A cross-fade of plain clips over the same joints in one walk (clip-rows.js layGroups): what the loop of update() found out about each.
const HELD=[],ROWS=[],FRAMES=[],WEIGHTS=[];
function finalizeBlends(touched,touchedRef){
  const n=touchedRef.count;touchedRef.count=0;
  for(let i=0;i<n;i++){
    const slot=touched[i];touched[i]=null;
    if(slot.native){slot.native=false;slot.count=0;slot.totalWeight=0;slot.original=null;continue;}
    const count=slot.count,totalWeight=slot.totalWeight,original=slot.original;
    const own=slot.destination[slot.path],runtimes=slot.runtimes,weights=slot.weights;
    if(original.w!==undefined){
      // animatable.core.js:493-563 (ProcessLateAnimationBindingsForQuaternions, non-additive)
      if(totalWeight!==0){
        if(count===1){
          Quaternion.SlerpToRef(original,runtimes[0]._currentValue,Math.min(1.0,totalWeight),own);
        }else if(totalWeight>=1.0&&count===2){
          Quaternion.SlerpToRef(runtimes[0]._currentValue,runtimes[1]._currentValue,weights[1]/totalWeight,own);
        }else{
          let qLen=0,normalizer=1.0;
          if(totalWeight<1.0){Q_LIST[0]=original;W_LIST[0]=1.0-totalWeight;qLen=1;}
          else normalizer=totalWeight;
          for(let k=0;k<count;k++){Q_LIST[qLen]=runtimes[k]._currentValue;W_LIST[qLen]=weights[k]/normalizer;qLen++;}
          Quaternion.SlerpToRef(Q_LIST[0],Q_LIST[1],W_LIST[1]/(W_LIST[0]+W_LIST[1]),own);
          let cum=W_LIST[0]+W_LIST[1];
          for(let k=2;k<qLen;k++){cum+=W_LIST[k];Quaternion.SlerpToRef(own,Q_LIST[k],W_LIST[k]/cum,own);}
          for(let k=0;k<qLen;k++)Q_LIST[k]=null;
        }
      }
    }else{
      // animatable.core.js:589-653 (ProcessLateAnimationBindings Vector3, non-additive)
      let startIndex=0,normalizer=1.0;
      if(totalWeight<1.0){
        original.scaleToRef(1.0-totalWeight,own);
      }else{
        normalizer=totalWeight;
        const scale=weights[0]/normalizer;
        if(scale!==1)runtimes[0]._currentValue.scaleToRef(scale,own);
        else own.copyFrom(runtimes[0]._currentValue);
        startIndex=1;
      }
      for(let k=startIndex;k<count;k++){
        const scale=weights[k]/normalizer;
        if(scale)runtimes[k]._currentValue.scaleAndAddToRef(scale,own);
      }
    }
    for(let k=0;k<count;k++)runtimes[k]=null;
    if(slot.target.markAsDirty)slot.target.markAsDirty(slot.prop);
    slot.count=0;slot.totalWeight=0;slot.original=null;
  }
}
// AnimationGroup.goToFrame + Animatable.goToFrame (Babylon 9.31). A replaced goToFrame (a test probe) keeps its own call.
// Paused animatables (all CharacterAnimator clips) never enter Animatable._animate's jump-sync path, so writing
// _frameToSyncFromJump / _manualJumpDelay / _goToFrame allocates unused HeapNumbers per channel every frame (6.4 KB/frame
// on the warrior rig); skip those three fields while paused.
function seekGroup(group,frame,solo=false){
  if(group.goToFrame!==GROUP_SEEK){group.goToFrame(frame,true);return;}
  if(!group.isStarted)return;
  const animatables=group.animatables;
  for(let a=0;a<animatables.length;a++){
    const animatable=animatables[a],runtimes=animatable._runtimeAnimations;
    if(animatable.goToFrame!==ANIMATABLE_SEEK){animatable.goToFrame(frame,true);continue;}
    if(!animatable.paused&&runtimes[0]){const fps=runtimes[0].animation.framePerSecond;animatable._frameToSyncFromJump=animatable._frameToSyncFromJump??runtimes[0].currentFrame;const delay=animatable.speedRatio===0?0:(((frame-animatable._frameToSyncFromJump)/fps)*1000)/animatable.speedRatio;animatable._manualJumpDelay=-delay;}
    for(let r=0;r<runtimes.length;r++)seekChannel(runtimes[r],frame,animatable.weight,solo);
    if(!animatable.paused)animatable._goToFrame=frame;
  }
}

// Module-level Map.forEach visitors (CLAUDE.md: avoid MapIterator allocations on the frame path).
let activeOwner=null,activeDt=0,activeTotalWeight=0,activeSeeking=0,activeCanBlend=true;
function stepActiveEntry(entry,state){
  const step=activeDt/Math.max(.001,entry.blendDuration);
  entry.weight=entry.target>entry.weight?Math.min(entry.target,entry.weight+step):Math.max(entry.target,entry.weight-step);
  if(entry.weight<=0&&entry.target===0){
    if(activeOwner.retainBindings){
      if(entry.appliedWeight!==0){entry.group.setWeightForAllAnimatables(0);entry.appliedWeight=0;}
      if(!entry._idleAt)entry._idleAt=++activeOwner._idleSeq;
      if(activeOwner.retainBindingsMax<Infinity&&activeOwner.active.size>activeOwner.retainBindingsMax+1){
        activeOwner._evictRetained();
      }
    }
    else{if(!activeOwner.cacheBindings(state,entry))entry.group.stop();activeOwner.active.delete(state);}
    return;
  }
  activeTotalWeight+=entry.weight;
  activeOwner._seekEntries[activeSeeking++]=entry;
  if(activeCanBlend){
    const g=entry.group;
    if(g.goToFrame!==GROUP_SEEK||!g.isStarted||g.isAdditive||g.enableBlending||g.mask)activeCanBlend=false;
  }
}
let fadeDuration=.14;
function markFadeOut(entry){entry.target=0;entry.blendDuration=fadeDuration;}

/** Cross-fades authored full-body clips. Moving attacks already contain the walking leg cycle. */
export class CharacterAnimator {
  constructor(groups, names, {bindingCacheSize=0,prewarmBindings=false,directBlend=BLEND_DIRECT}={}) {
    this.clips = {};
    this.active = new Map();
    this.current = null;
    this.actionId = null;
    this.directBlend = directBlend;
    this._slotMap = null;
    this._touchedSlots = [];
    this._touchedRef = {count: 0};
    this._seekEntries = [];
    this._rowsLike = null;
    // Opt-in inactive bindings only; active fades keep their original lifetime.
    // The budget never exceeds the distinct clip count (one binding set per clip).
    this.bindingCacheSize=Math.min(Object.keys(names).length,Math.max(0,Math.floor(bindingCacheSize)||0));
    this.bindingCache=new Map();
    this.bindingCounts={created:0,reused:0,evicted:0,prewarmed:0};
    this.retainBindingsMax=Infinity;
    this._idleSeq=0;
    this._strippedPattern=null;
    for (const [state, name] of Object.entries(names)) {
      const group = groups.find(g => g.name === name);
      if (!group) throw new Error(`필수 동작을 찾지 못했습니다: ${name}`);
      group.stop();
      this.clips[state] = group;
    }
    this.durations = Object.fromEntries(Object.entries(this.clips).map(([state, group]) => {
      const fps = group.targetedAnimations[0]?.animation.framePerSecond || 60;
      return [state, (group.to - group.from) / fps];
    }));
    // Reusing native original values is safe only when every fade covers the
    // same complete TRS channels. Sparse/additive animation keeps normal starts.
    const clips=Object.values(this.clips),channels=new Map();
    this.bindingCacheOwners=this.bindingCacheSize?{...this.clips}:null;
    this.bindingCacheCompatible=this.bindingCacheSize>0&&clips.length>0&&new Set(clips).size===clips.length;
    if(this.bindingCacheCompatible){
      for(const [index,{target,animation}]of clips[0].targetedAnimations.entries()){
        let properties=channels.get(target);if(!properties)channels.set(target,properties=new Map());
        if(!['position','rotationQuaternion','scaling'].includes(animation.targetProperty)||properties.has(animation.targetProperty))this.bindingCacheCompatible=false;
        properties.set(animation.targetProperty,index);
      }
      for(const group of clips){
        const seen=new Set();
        if(group.targetedAnimations.length!==clips[0].targetedAnimations.length)this.bindingCacheCompatible=false;
        for(const {target,animation}of group.targetedAnimations){const index=channels.get(target)?.get(animation.targetProperty);if(index===undefined||seen.has(index))this.bindingCacheCompatible=false;seen.add(index);}
      }
    }
    if(prewarmBindings)this.prewarmBindings();
  }
  // Native start: ~3 Animatables per bone. Paused at weight 0; controller time drives goToFrame.
  startBindings(group,loop,entry){
    group.start(loop, 1, group.from, group.to, false);
    this.bindingCounts.created+=group.animatables?.length??0;
    group.pause();group.setWeightForAllAnimatables(0);
    if(this.bindingCacheCompatible){
      entry.nativeCallbacks=group.animatables.flatMap(native=>[native.onAnimationEnd,native.onAnimationLoop]);
      entry.nativeChannels=group.targetedAnimations.flatMap(({target,animation})=>[target,animation,animation.getKeys()]);
      entry.bindingFrom=group.from;entry.bindingTo=group.to;
    }
    return entry;
  }
  // Loading-time warm-up: create every clip's paused binding set once so a clip
  // change during play only reuses (no Animatable/RuntimeAnimation allocation).
  // A paused native animatable returns at the top of Animatable._animate.
  prewarmBindings(){
    if(!this.bindingCacheCompatible||!this.bindingCacheSize)return 0;
    let warmed=0;
    for(const [state,group]of Object.entries(this.clips)){
      if(this.bindingCache.size>=this.bindingCacheSize)break;
      if(this.active.has(state)||this.bindingCache.has(state)||group.isStarted)continue;
      const before=this.bindingCounts.created;
      const entry=this.startBindings(group,false,{group,weight:0,target:0,clipTime:0,blendDuration:.14});
      if(this.cacheBindings(state,entry)){warmed+=this.bindingCounts.created-before;}else group.stop();
    }
    this.bindingCounts.prewarmed+=warmed;
    return warmed;
  }
  // A clip added after construction (0.3: the jump clips that arrive as their own asset, bound to
  // this skeleton by bone name). One with the same complete channels as the others joins the binding
  // cache and is warmed now; any other one switches the cache off on its first use (transition).
  addClip(state,group){
    if(!group||this.clips[state])return false;
    group.stop();
    if(this._strippedPattern&&Array.isArray(group._targetedAnimations)){
      const arr=group._targetedAnimations;
      for(let i=arr.length-1;i>=0;i--){
        if(this._strippedPattern.test(arr[i]?.target?.name??'')){arr.splice(i,1);skelCleanStats.strippedTargets++;}
      }
    }
    this.clips[state]=group;
    const fps=group.targetedAnimations[0]?.animation.framePerSecond||60;
    this.durations[state]=(group.to-group.from)/fps;
    if(!this.bindingCacheCompatible||!this.bindingCacheOwners)return true;
    const first=Object.values(this.bindingCacheOwners)[0],channels=new Map();
    for(const {target,animation}of first?.targetedAnimations??[]){let properties=channels.get(target);if(!properties)channels.set(target,properties=new Set());properties.add(animation.targetProperty);}
    let compatible=!!first&&group.targetedAnimations.length===first.targetedAnimations.length;
    const seen=new Set();
    for(const {target,animation}of group.targetedAnimations){const key=channels.get(target)?.has(animation.targetProperty)?target.uniqueId+':'+animation.targetProperty:null;if(!key||seen.has(key)){compatible=false;break;}seen.add(key);}
    if(!compatible)return true;
    // The cache held every clip: it grows by this one.
    if(this.bindingCacheSize>=Object.keys(this.clips).length-1)this.bindingCacheSize++;
    this.bindingCacheOwners[state]=group;
    if(this.bindingCacheSize>this.bindingCache.size&&!group.isStarted){
      const entry=this.startBindings(group,false,{group,weight:0,target:0,clipTime:0,blendDuration:.14});
      if(this.cacheBindings(state,entry))this.bindingCounts.prewarmed+=group.animatables?.length??0;else group.stop();
    }
    return true;
  }
  canCacheBindings(entry){
    const group=entry.group;
    if(!this.bindingCacheCompatible||!group.isStarted||group.isAdditive||group.enableBlending||group.mask||group.from!==entry.bindingFrom||group.to!==entry.bindingTo)return false;
    for(const name of ['onAnimationEndObservable','onAnimationLoopObservable','onAnimationGroupLoopObservable','onAnimationGroupEndObservable','onAnimationGroupPauseObservable','onAnimationGroupPlayObservable'])if(group[name]?.hasObservers())return false;
    if(group.targetedAnimations.some(({target,animation},index)=>animation.enableBlending||target.animationPropertiesOverride?.enableBlending||animation.getEvents().length||target!==entry.nativeChannels[index*3]||animation!==entry.nativeChannels[index*3+1]||animation.getKeys()!==entry.nativeChannels[index*3+2]))return false;
    return group.animatables.length===group.targetedAnimations.length&&group.animatables.every((native,index)=>native.paused&&!native.onAnimationEndObservable.hasObservers()&&!native.onAnimationLoopObservable.hasObservers()&&native.onAnimationEnd===entry.nativeCallbacks[index*2]&&native.onAnimationLoop===entry.nativeCallbacks[index*2+1]);
  }
  cacheBindings(state,entry){
    if(!this.bindingCacheSize||!this.canCacheBindings(entry))return false;
    entry.group.setWeightForAllAnimatables(0);entry.appliedWeight=0;
    this.bindingCache.set(state,entry);
    while(this.bindingCache.size>this.bindingCacheSize){
      const oldest=this.bindingCache.keys().next().value;
      // An inactive cached clip has no end/play observers or animation events.
      // Eviction must not deliver a stale completion to a subsequently added listener.
      this.bindingCache.get(oldest).group.stop(true);this.bindingCache.delete(oldest);
      this.bindingCounts.evicted++;
    }
    return true;
  }
  // Explicit development actor pools retain the paused native animatables for
  // clips already used by this actor. A warm life resets playback state without
  // rebuilding animation targets/bindings; callers without a cache keep stop/delete.
  resetForReuse() {
    this.current=null;this.actionId=null;
    for(const entry of this.active.values()){
      entry.weight=0;entry.target=0;entry.clipTime=0;entry.actionId=null;
      entry.controlled=false;entry.timeScale=1;entry.loop=false;entry.blendDuration=.14;
      entry.group.setWeightForAllAnimatables(0);entry.appliedWeight=0;
    }
    return this;
  }
  transition(state, { phase = 0, clipTime, timeScale = 1, actionId = null, loop = false, blendDuration = .14, freezeOnExit = false } = {}) {
    if (!this.clips[state]) throw new Error(`필수 동작을 찾지 못했습니다: ${state}`);
    const previous = this.current;
    const changed = previous !== state || this.actionId !== actionId;
    this.current = state;
    this.actionId = actionId;
    if (changed) {
      fadeDuration = blendDuration;
      this.active.forEach(markFadeOut);
    }
    const group = this.clips[state];
    // A replaced group is outside the constructor's complete-channel proof.
    if(this.bindingCacheCompatible&&this.bindingCacheOwners[state]!==group){
      this.bindingCacheCompatible=false;
      // A new state can alias a cached owner. Drain before starting that group
      // so one native binding set cannot be both inactive and active.
      for(const cached of this.bindingCache.values()){cached.group.stop(true);this.bindingCounts.evicted++;}
      this.bindingCache.clear();
    }
    let entry = this.active.get(state);
    if (!entry) {
      const cached=this.bindingCache.get(state);this.bindingCache.delete(state);
      const reused=cached&&cached.group===group&&this.canCacheBindings(cached);
      if(cached&&!reused){cached.group.stop(true);this.bindingCounts.evicted++;}
      // Sample from the controller's seconds, not a second Babylon wall clock.
      // This also prevents hidden tabs / dropped frames from moving the arrow ahead of its event.
      if(reused){
        // Reuse the cached entry object: its native proofs stay valid; reset playback fields.
        this.bindingCounts.reused+=group.animatables?.length??0;
        entry=cached;entry.weight=previous === null ? 1 : 0;entry.target=1;entry.clipTime=0;entry.blendDuration=blendDuration;
        entry.appliedWeight=undefined;entry.controlled=false;entry.freezeOnExit=false;entry.actionId=null;
      }
      else entry=this.startBindings(group,loop,{ group, weight: previous === null ? 1 : 0, target: 1, clipTime: 0, blendDuration });
      // update() iterates active values (entry.state), not [state, entry] pairs.
      entry.state=state;
      this.active.set(state, entry);
    }
    if(this.retainBindings&&previous===null)entry.weight=1;
    entry.target = 1;
    entry._idleAt = 0;
    entry.loop = loop;
    entry.actionId = actionId;
    entry.timeScale = timeScale;
    entry.freezeOnExit = freezeOnExit;
    if (changed) entry.blendDuration = blendDuration;
    entry.controlled = Number.isFinite(clipTime);
    if (entry.controlled) entry.clipTime = clipTime;
    else if (changed) entry.clipTime = phase * this.durations[state];
    if(group.loopAnimation!==loop)group.loopAnimation = loop;
    if(group.speedRatio!==timeScale){
      // Paused animatables never run Animatable._animate; clearing _goToFrame avoids Babylon's
      // speedRatio setter calling unweighted goToFrame(frame) (weight -1), which aliases target[path]
      // to runtime._currentValue and corrupts subsequent multi-clip blends.
      for(let i=0;i<group.animatables.length;i++)if(group.animatables[i].paused)group.animatables[i]._goToFrame=null;
      group.speedRatio = timeScale;
    }
  }
  _slotsFor(entry){
    const animatables=entry.group.animatables,count=animatables.length,first=count?animatables[0]:null;
    if(entry._slots&&entry._slotFirst===first&&entry._slotCount===count)return entry._slots;
    const map=this._slotMap??=new Map(),slots=[];
    for(let a=0;a<count;a++){
      const animatable=animatables[a];
      if(animatable.goToFrame!==ANIMATABLE_SEEK){entry._slots=null;return null;}
      const runtimes=animatable._runtimeAnimations;
      for(let r=0;r<runtimes.length;r++){
        const runtime=runtimes[r],destination=runtime._directTarget,path=runtime._targetPath;
        if(!destination||!path){entry._slots=null;return null;}
        let byPath=map.get(destination);if(!byPath){byPath=new Map();map.set(destination,byPath);}
        let slot=byPath.get(path);
        if(!slot){slot={target:runtime._target,destination,path,prop:runtime._animation.targetProperty,original:null,count:0,totalWeight:0,native:false,runtimes:[],weights:[]};byPath.set(path,slot);}
        slots.push(slot);
      }
    }
    entry._slots=slots;entry._slotFirst=first;entry._slotCount=count;
    return slots;
  }
  // The rows of an entry's clip, made once for its bindings; a clip that cannot be read that way is not asked again until it is bound anew.
  _rowsFor(entry){
    const lead=entry.group.animatables[0];
    if(entry._rows&&rowsHold(entry._rows,entry.group))return true;
    if(entry._rows===null&&entry._rowsLead===lead)return false;
    entry._rowsLead=lead;entry._rows=rowsOfGroup(entry.group,this._rowsLike);if(entry._rows)this._rowsLike=entry._rows;
    return entry._rows!==null&&rowsHold(entry._rows,entry.group);
  }
  _sameJoints(entries,count){
    for(let i=0;i<count;i++)if(!this._rowsFor(entries[i])||i&&!sameJoints(entries[i]._rows,entries[0]._rows))return false;
    return count<=8;
  }
  update(dt, {skipWrite = false} = {}) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    activeOwner=this;activeDt=dt;activeTotalWeight=0;activeSeeking=0;activeCanBlend=this.directBlend;
    this.active.forEach(stepActiveEntry);
    const totalWeight=activeTotalWeight,seeking=activeSeeking,entries=this._seekEntries;
    if (skipWrite) {
      activeOwner = null;
      const current = this.active.get(this.current);
      for (let i = 0; i < seeking; i++) {
        const entry = entries[i]; entries[i] = null;
        const state = entry.state;
        if (totalWeight > 0) entry.weight /= totalWeight;
        const duration = this.durations[state];
        const sharedAttack = state !== this.current && attackClip(state) && attackClip(this.current) && entry.actionId === this.actionId && current.controlled;
        if (sharedAttack) entry.clipTime = current.clipTime / this.durations[this.current] * duration;
        else if ((!entry.controlled || state !== this.current) && !(entry.freezeOnExit && state !== this.current)) entry.clipTime += dt * entry.timeScale;
        entry.clipTime = entry.loop && duration > 0 ? entry.clipTime % duration : Math.min(duration, Math.max(0, entry.clipTime));
      }
      return;
    }
    let directBlend=activeCanBlend&&seeking>1;
    activeOwner=null;
    if(directBlend){
      for(let i=0;i<seeking;i++)if(!this._slotsFor(entries[i])){directBlend=false;break;}
    }
    // A clip seeking alone at full weight has nothing to blend with (soloWrite below). Two or more seeking
    // clips use direct per-slot blending matching Babylon 9.31 ProcessLateAnimationBindings (off with ?animblend=native).
    const solo = SOLO_DIRECT && seeking === 1;
    const current = this.active.get(this.current);
    const flat=directBlend&&clipRowsOn()&&this._sameJoints(entries,seeking);
    const touched=this._touchedSlots,touchedRef=this._touchedRef;
    for (let i=0;i<seeking;i++) {
      const entry=entries[i];entries[i]=null;
      const state=entry.state;
      // Interrupted fades can leave three groups active. Never mix the rest pose into that gap.
      if (totalWeight > 0) entry.weight /= totalWeight;
      if(entry.appliedWeight!==entry.weight){entry.group.setWeightForAllAnimatables(entry.weight);entry.appliedWeight=entry.weight;}
      const duration = this.durations[state];
      const sharedAttack = state !== this.current && attackClip(state) && attackClip(this.current) && entry.actionId === this.actionId && current.controlled;
      if (sharedAttack) entry.clipTime = current.clipTime / this.durations[this.current] * duration;
      // Only the current finite action gets an authoritative sampled time each update.
      else if ((!entry.controlled || state !== this.current) && !(entry.freezeOnExit && state !== this.current)) entry.clipTime += dt * entry.timeScale;
      entry.clipTime = entry.loop && duration > 0 ? entry.clipTime % duration : Math.min(duration, Math.max(0, entry.clipTime));
      const phase = duration > 0 ? entry.clipTime / duration : 0;
      const frame = entry.group.from + phase * (entry.group.to - entry.group.from);
      if(directBlend){
        if(flat){HELD[i]=entry;ROWS[i]=entry._rows;FRAMES[i]=frame;WEIGHTS[i]=entry.group.animatables[0].weight;continue;}
        recordEntry(entry,frame,touched,touchedRef);
      }else{
        // Alone at full weight: the whole clip in one walk (clip-rows.js).
        const alone=solo&&entry.weight===1;
        if(alone&&clipRowsOn()&&this._rowsFor(entry)&&layGroup(entry._rows,frame))continue;
        // useWeight=true is essential: otherwise goToFrame bypasses the cross-fade.
        seekGroup(entry.group,frame,alone);
      }
    }
    if(flat){
      if(!layGroups(ROWS,FRAMES,WEIGHTS,seeking)){for(let i=0;i<seeking;i++)recordEntry(HELD[i],FRAMES[i],touched,touchedRef);finalizeBlends(touched,touchedRef);}
      for(let i=0;i<seeking;i++)HELD[i]=ROWS[i]=null;
    }else if(directBlend)finalizeBlends(touched,touchedRef);
  }
  _evictRetained(keepMax=this.retainBindingsMax){
    if(!(keepMax>=0)||keepMax===Infinity)return 0;
    let inactive=0;
    for(const [state,entry] of this.active)if(state!==this.current&&entry.weight<=0&&entry.target===0)inactive++;
    let evicted=0;
    while(inactive>keepMax){
      let oldestState=null,oldestEntry=null,oldestSeq=Infinity;
      for(const [state,entry] of this.active){
        if(state===this.current||entry.weight>0||entry.target!==0)continue;
        const seq=entry._idleAt||0;
        if(seq<oldestSeq){oldestSeq=seq;oldestState=state;oldestEntry=entry;}
      }
      if(!oldestState)break;
      oldestEntry.group.stop(true);
      oldestEntry._slots=null;oldestEntry._slotFirst=null;oldestEntry._rows=undefined;oldestEntry._rowsLead=null;
      this.active.delete(oldestState);
      inactive--;evicted++;skelCleanStats.evictedRetained++;
    }
    return evicted;
  }
  pruneInactiveBindings(keepMax=0){
    return this._evictRetained(keepMax);
  }
  stripTargets(pattern){
    if(!pattern||this._strippedPattern===pattern)return 0;
    this._strippedPattern=pattern;
    const hadCache=this.bindingCache.size>0||this.bindingCounts.prewarmed>0;
    const live=[];
    for(const [state,entry] of this.active){
      if(entry.weight>0||entry.target>0||state===this.current){
        live.push({state,clipTime:entry.clipTime,loop:entry.loop,timeScale:entry.timeScale,actionId:entry.actionId,controlled:entry.controlled,freezeOnExit:entry.freezeOnExit});
      }
    }
    const prevCurrent=this.current,prevActionId=this.actionId;
    for(const group of this.bindingGroups())group.stop(true);
    for(const entry of this.active.values()){entry._slots=null;entry._slotFirst=null;entry._rows=undefined;entry._rowsLead=null;}
    for(const entry of this.bindingCache.values()){entry._slots=null;entry._slotFirst=null;entry._rows=undefined;entry._rowsLead=null;}
    this.active.clear();this.bindingCache.clear();this._slotMap?.clear();this._rowsLike=null;
    let removed=0;
    const seen=new Set();
    for(const group of Object.values(this.clips)){
      if(!group||seen.has(group))continue;seen.add(group);
      const arr=group._targetedAnimations;
      if(!Array.isArray(arr))continue;
      for(let i=arr.length-1;i>=0;i--){
        if(pattern.test(arr[i]?.target?.name??'')){arr.splice(i,1);removed++;skelCleanStats.strippedTargets++;}
      }
    }
    if(this.bindingCacheSize>0){
      const clips=Object.values(this.clips);
      this.bindingCacheCompatible=clips.length>0&&clips.every(g=>g.targetedAnimations.length>0);
      this.bindingCacheOwners={...this.clips};
      if(this.bindingCacheCompatible){
        const channels=new Map();
        for(const [index,{target,animation}] of clips[0].targetedAnimations.entries()){
          let props=channels.get(target);if(!props)channels.set(target,props=new Map());
          if(props.has(animation.targetProperty))this.bindingCacheCompatible=false;
          props.set(animation.targetProperty,index);
        }
        for(const group of clips){
          const seenIdx=new Set();
          if(group.targetedAnimations.length!==clips[0].targetedAnimations.length)this.bindingCacheCompatible=false;
          for(const {target,animation} of group.targetedAnimations){
            const idx=channels.get(target)?.get(animation.targetProperty);
            if(idx===undefined||seenIdx.has(idx))this.bindingCacheCompatible=false;
            seenIdx.add(idx);
          }
        }
      }
    }
    this.current=null;this.actionId=null;
    const activeState=live.find(x=>x.state===prevCurrent)||live[0];
    if(activeState){
      this.transition(activeState.state,{clipTime:activeState.controlled?activeState.clipTime:undefined,timeScale:activeState.timeScale,actionId:prevActionId,loop:activeState.loop,blendDuration:.001,freezeOnExit:activeState.freezeOnExit});
      const entry=this.active.get(activeState.state);
      if(entry){entry.clipTime=activeState.clipTime;entry.weight=1;entry.target=1;}
      this.update(0);
    }
    if(hadCache)this.prewarmBindings();
    return removed;
  }
  inspectBindingCache(){
    return {enabled:this.bindingCacheSize>0,eligible:this.bindingCacheCompatible,limit:this.bindingCacheSize,cached:this.bindingCache.size,...this.bindingCounts,
      currentBindings:[...this.bindingGroups()].reduce((sum,group)=>sum+(group.animatables?.length??0),0)};
  }
  bindingGroups(){
    return new Set([...Object.values(this.clips),...[...this.active.values()].map(entry=>entry.group),...[...this.bindingCache.values()].map(entry=>entry.group)]);
  }
  dispose() {
    const cached=new Set([...this.bindingCache.values()].map(entry=>entry.group));
    for (const group of this.bindingGroups()) group.stop(cached.has(group));
    for (const entry of this.active.values()){entry._slots=null;entry._slotFirst=null;entry._rows=undefined;entry._rowsLead=null;}
    for (const entry of this.bindingCache.values()){entry._slots=null;entry._slotFirst=null;entry._rows=undefined;entry._rowsLead=null;}
    this._slotMap?.clear();this._slotMap=null;this._rowsLike=null;
    this._touchedSlots.length=0;this._touchedRef.count=0;this._seekEntries.length=0;
    this.bindingCache.clear();this.active.clear();
  }
}
