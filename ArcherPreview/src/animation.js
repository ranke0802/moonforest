import {Animatable,Animation,AnimationGroup,Quaternion,RuntimeAnimation,Vector3} from '@babylonjs/core';
// group.goToFrame(frame,true) without Babylon's new Quaternion/Vector3 per LINEAR channel and frame (Quaternion.Slerp,
// Vector3.Lerp): the same *ToRef math into one module scratch per type. RuntimeAnimation.setValue copies the value
// into the runtime's own currentValue (or blends from it) before returning, so no channel keeps the scratch.
const GROUP_SEEK=AnimationGroup.prototype.goToFrame,ANIMATABLE_SEEK=Animatable.prototype.goToFrame,RUNTIME_SEEK=RuntimeAnimation.prototype.goToFrame;
const SLERP=Animation.prototype.quaternionInterpolateFunction,LERP=Animation.prototype.vector3InterpolateFunction,ROTATION=new Quaternion(),TRANSLATION=new Vector3();
const attackClip=state=>state==='attack'||state==='moveAttack';
// Off with ?solowrite=0 (see CharacterAnimator.update).
const SOLO_DIRECT=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('solowrite')!=='0';}catch{return true;}})();
// RuntimeAnimation.goToFrame + Animation._interpolate (Babylon 9.31); anything but LINEAR quaternion/vector3 keys in
// CYCLE/CONSTANT/YOYO goes to Babylon's own code.
function seekChannel(runtime,frame,weight,solo=false){
  const animation=runtime._animation,state=runtime._animationState,loop=state.loopMode,quaternion=animation.dataType===Animation.ANIMATIONTYPE_QUATERNION;
  if(runtime.goToFrame!==RUNTIME_SEEK||(quaternion?animation.quaternionInterpolateFunction!==SLERP:animation.dataType!==Animation.ANIMATIONTYPE_VECTOR3||animation.vector3InterpolateFunction!==LERP)||animation._coreAnimation||animation._easingFunction||!(loop===1||loop===4||loop===2&&!(state.repeatCount>0))){runtime.goToFrame(frame,weight);return;}
  const keys=animation.getKeys(),last=keys.length-1;
  if(frame<keys[0].frame)frame=keys[0].frame;else if(frame>keys[last].frame)frame=keys[last].frame;
  const events=runtime._events;
  if(events.length)for(let i=0;i<events.length;i++)if(!events[i].onlyOnce)events[i].isDone=events[i].frame<frame;
  runtime._currentFrame=frame;
  let key=state.key,value;
  while(key>=0&&frame<keys[key].frame)--key;
  while(key+1<=last&&frame>=keys[key+1].frame)++key;
  state.key=key;
  if(key<0||key+1>last){value=keys[key<0?0:last].value;if(typeof value==='function')value=value();}
  else{
    const a=keys[key],b=keys[key+1];
    // STEP, cubic tangents, eased or computed keys: Babylon's own interpolation (the same key is found again).
    if(a.interpolation===1||a.outTangent!==undefined&&b.inTangent!==undefined||a.easingFunction||typeof a.value==='function'||typeof b.value==='function')value=animation._interpolate(frame,state);
    else{animation._key=key;const t=(frame-a.frame)/(b.frame-a.frame);value=quaternion?Quaternion.SlerpToRef(a.value,b.value,t,ROTATION):Vector3.LerpToRef(a.value,b.value,t,TRANSLATION);}
  }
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
// AnimationGroup.goToFrame + Animatable.goToFrame (Babylon 9.31). A replaced goToFrame (a test probe) keeps its own call.
function seekGroup(group,frame,solo=false){
  if(group.goToFrame!==GROUP_SEEK){group.goToFrame(frame,true);return;}
  if(!group.isStarted)return;
  const animatables=group.animatables;
  for(let a=0;a<animatables.length;a++){
    const animatable=animatables[a],runtimes=animatable._runtimeAnimations;
    if(animatable.goToFrame!==ANIMATABLE_SEEK){animatable.goToFrame(frame,true);continue;}
    if(runtimes[0]){const fps=runtimes[0].animation.framePerSecond;animatable._frameToSyncFromJump=animatable._frameToSyncFromJump??runtimes[0].currentFrame;const delay=animatable.speedRatio===0?0:(((frame-animatable._frameToSyncFromJump)/fps)*1000)/animatable.speedRatio;animatable._manualJumpDelay=-delay;}
    for(let r=0;r<runtimes.length;r++)seekChannel(runtimes[r],frame,animatable.weight,solo);
    animatable._goToFrame=frame;
  }
}

/** Cross-fades authored full-body clips. Moving attacks already contain the walking leg cycle. */
export class CharacterAnimator {
  constructor(groups, names, {bindingCacheSize=0,prewarmBindings=false}={}) {
    this.clips = {};
    this.active = new Map();
    this.current = null;
    this.actionId = null;
    // Opt-in inactive bindings only; active fades keep their original lifetime.
    // The budget never exceeds the distinct clip count (one binding set per clip).
    this.bindingCacheSize=Math.min(Object.keys(names).length,Math.max(0,Math.floor(bindingCacheSize)||0));
    this.bindingCache=new Map();
    this.bindingCounts={created:0,reused:0,evicted:0,prewarmed:0};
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
    group.stop();this.clips[state]=group;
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
      for (const entry of this.active.values()) { entry.target = 0; entry.blendDuration = blendDuration; }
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
    entry.loop = loop;
    entry.actionId = actionId;
    entry.timeScale = timeScale;
    entry.freezeOnExit = freezeOnExit;
    if (changed) entry.blendDuration = blendDuration;
    entry.controlled = Number.isFinite(clipTime);
    if (entry.controlled) entry.clipTime = clipTime;
    else if (changed) entry.clipTime = phase * this.durations[state];
    if(group.loopAnimation!==loop)group.loopAnimation = loop;
    if(group.speedRatio!==timeScale)group.speedRatio = timeScale;
  }
  update(dt) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    let totalWeight = 0, seeking = 0;
    for (const entry of this.active.values()) {
      const state=entry.state;
      const step = dt / Math.max(.001, entry.blendDuration);
      entry.weight = entry.target > entry.weight ? Math.min(entry.target, entry.weight + step) : Math.max(entry.target, entry.weight - step);
      if (entry.weight <= 0 && entry.target === 0) {
        if(this.retainBindings){if(entry.appliedWeight!==0){entry.group.setWeightForAllAnimatables(0);entry.appliedWeight=0;}}
        else{if(!this.cacheBindings(state,entry))entry.group.stop();this.active.delete(state);}continue;
      }
      totalWeight += entry.weight;seeking++;
    }
    // A clip seeking alone at full weight has nothing to blend with (soloWrite below). A second seeking clip,
    // even at weight 0, keeps Babylon's weighted path for both.
    const solo = SOLO_DIRECT && seeking === 1;
    const current = this.active.get(this.current);
    for (const entry of this.active.values()) {
      const state=entry.state;
      if(this.retainBindings&&entry.weight<=0&&entry.target===0)continue;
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
      // useWeight=true is essential: otherwise goToFrame bypasses the cross-fade.
      seekGroup(entry.group,entry.group.from + phase * (entry.group.to - entry.group.from),solo&&entry.weight===1);
    }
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
    this.bindingCache.clear();this.active.clear();
  }
}
