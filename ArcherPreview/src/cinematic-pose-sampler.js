import {Animation,Matrix,Quaternion,Vector3} from '@babylonjs/core';
import {orderPoseNodes,refreshPoseBranch,refreshPoseMatrices} from './pose-matrices.js';
import {deathHaloAdvance} from './mourning-motion-v2.js';
import {OLD,clipRowsOn,layClip,layClips,markRows,rowsOfClip} from './clip-rows.js';

const copy=value=>value?.clone?.()??value;

// Animation.evaluate (Babylon 9.31) without its new Quaternion/Vector3 per LINEAR key pair: the same *ToRef math
// into one module scratch per type, which the sampler consumes before the next evaluation (the evaluate() contract
// below). STEP, cubic, eased, computed keys and other types keep Babylon's own evaluate.
const EVALUATE=Animation.prototype.evaluate,SLERP=Animation.prototype.quaternionInterpolateFunction,LERP=Animation.prototype.vector3InterpolateFunction,ROTATION=new Quaternion(),TRANSLATION=new Vector3();
function evaluateLinear(animation,frame){
 const quaternion=animation.dataType===Animation.ANIMATIONTYPE_QUATERNION;
 if(animation.evaluate!==EVALUATE||animation._coreAnimation||animation._easingFunction||(quaternion?animation.quaternionInterpolateFunction!==SLERP:animation.dataType!==Animation.ANIMATIONTYPE_VECTOR3||animation.vector3InterpolateFunction!==LERP))return animation.evaluate(frame);
 // Found from where the last sample was, not from the first key (222 keys in the clip Joachim stands with): the same key.
 const keys=animation.getKeys(),last=keys.length-1;let key=animation._key>0&&animation._key<=last?animation._key:0;
 while(key>=0&&frame<keys[key].frame)--key;
 while(key+1<=last&&frame>=keys[key+1].frame)++key;
 if(key<0||key+1>last){const value=keys[key<0?0:last].value;return typeof value==='function'?value():value;}
 const a=keys[key],b=keys[key+1];
 if(a.interpolation===1||a.outTangent!==undefined&&b.inTangent!==undefined||a.easingFunction||typeof a.value==='function'||typeof b.value==='function')return animation.evaluate(frame);
 animation._key=key;const t=(frame-a.frame)/(b.frame-a.frame);
 return quaternion?Quaternion.SlerpToRef(a.value,b.value,t,ROTATION):Vector3.LerpToRef(a.value,b.value,t,TRANSLATION);
}
function assign(binding,value){
 if(typeof value==='number')binding.target[binding.property]=value;
 else if(binding.target[binding.property]?.copyFrom)binding.target[binding.property].copyFrom(value);
 else binding.target[binding.property]=copy(value);
 binding.target.markAsDirty?.();
}

// Public Babylon Animation.evaluate reads the authored interpolation directly.
// No AnimationGroup wall clock or late-animation queue survives a seek. The
// same absolute adapter is used for editor scrubbing and in-game playback.
export function createCinematicPoseSampler(encounter){
 const asset=encounter.asset,groups=new Map(asset.animationGroups.map(group=>[group.name,group])),bindings=[],byTarget=new Map(),animator=encounter.animator;
 const defaultClip=encounter.config.animations?.idle??groups.keys().next().value;
 for(const [clipId,group]of groups)for(const {target,animation}of group.targetedAnimations){
  const property=animation.targetProperty;
  if(!['position','rotationQuaternion','scaling','influence'].includes(property))throw new Error('Unsupported cinematic animation channel: '+property);
  let properties=byTarget.get(target);if(!properties){properties=new Map();byTarget.set(target,properties);}
  let binding=properties.get(property);
  if(!binding){const rest=copy(target[property]);binding={target,property,rest,scratch:copy(rest),clips:new Map()};properties.set(property,binding);bindings.push(binding);}
  binding.clips.set(clipId,{animation,group});
 }
 for(const group of groups.values())group.stop();
 const poseNodes=orderPoseNodes([...asset.transformNodes,...asset.meshes]);
 const mourning=!!animator?.deathChannels&&!!animator?.applyCloth;
 const stateByClip=new Map(Object.entries(encounter.config.animations??{}).map(([state,name])=>[name,state]));
 // Reuse the approved Mourning channel corrections, including knee tracks,
 // rather than substituting uncorrected raw GLTF channels for that rig.
 if(mourning){
  for(const channel of animator.deathChannels){const binding=byTarget.get(channel.target)?.get(channel.property);if(binding)binding.clips.set(encounter.config.animations.dead,{track:channel.track});}
 }
 function groundAt(clipId,time){const catalog=encounter.config.catalog;let clip;if(catalog)for(let i=0;i<catalog.length;i++)if(catalog[i].name===clipId){clip=catalog[i];break;}const track=clip?.groundTrack;if(!track?.length)return .075;const frame=Math.max(0,Math.min(track.length-1,time*(clip.fps??30))),i=Math.floor(frame);return track[i]+(track[Math.min(i+1,track.length-1)]-track[i])*(frame-i);}
 // Per-sampler scratch, used within one sample(): the weighted input clips (plain data, rewritten by the
 // next sample), the default idle clip, and the inverse root matrix and point (invertToRef reads every source
 // element before writing, the same values as clone().invert()).
 // rowsByClip: the clips that have been sampled alone, read into rows (clip-rows.js); they go with this sampler.
 const rowsByClip=new Map(),several=[],rowsFor=id=>{let rows=rowsByClip.get(id);if(rows===undefined)rowsByClip.set(id,rows=rowsOfClip(bindings,id,groups.get(id)));return rows;};
 const active=[],idle=defaultClip?[{clipId:defaultClip,time:0,weight:1}]:[],inverse=new Matrix(),rootPoint=new Vector3();
 return {
  defaultClip,bindings:bindings.length,
  // palette: false for a caller that runs once a frame before the drawing (cast-models.js, party/party-body.js): the frame makes
  // the bones' palette itself however fresh it is, so the one made here was thrown away (two of three in the village).
  // build: false for a caller whose further steps ask each joint for its place themselves (cast-models.js: gaze, crossed arms, the fight): the
  // joints are only marked, and each is built once, from what it is in the end, when it is asked for.
  sample(input,time=0,palette=true,build=true){
   const inPlaceNpc=encounter.config.npc?.rootMotion==='in-place'&&encounter.npcCarrier&&encounter.npcMotionRoot&&encounter.npcMotionAnchor;if(inPlaceNpc)encounter.npcCarrier.position.copyFrom(encounter.npcCarrierOrigin);
   let count=0;if(input)for(let i=0;i<input.length;i++){const item=input[i];if(item.weight>0)active[count++]=item;}if(count)active.length=count;
   const animations=count?active:idle,poseTime=count?time:0;
   for(let i=0;i<animations.length;i++)if(!groups.has(animations[i].clipId))throw new Error('Cinematic clip is not prepared: '+animations[i].clipId);
   // One clip alone, as nearly always, or a fade between plain ones: in one walk, the same numbers.
   let rows=null,laid=false;
   if(!mourning&&clipRowsOn()){
    if(animations.length===1){const id=animations[0].clipId;rows=rowsFor(id);if(rows!==null){if(layClip(rows,bindings,animations[0].time))markRows(rows);else{rowsByClip.delete(id);rows=null;}}laid=rows!==null&&rows.old===0;}
    else{
     let all=true;for(let i=0;i<animations.length&&all;i++)all=(several[i]=rowsFor(animations[i].clipId))!==null;
     if(all){if(layClips(several,bindings,animations)){markRows(several[0]);laid=true;}else for(let i=0;i<animations.length;i++)if(several[i].old===0)rowsByClip.delete(animations[i].clipId);}
    }
   }
   if(!laid)for(let b=0;b<bindings.length;b++){
    if(rows!==null&&rows.kind[b]!==OLD)continue;
    const binding=bindings[b];
    // evaluate() may reuse its internal work value. Consume each sample into
    // the binding scratch before evaluating the same track again.
    let total=0,out=binding.scratch;
    for(let i=0;i<animations.length;i++){
     const item=animations[i],channel=binding.clips.get(item.clipId),value=channel?.track?channel.track.sample(item.time):channel?evaluateLinear(channel.animation,Math.max(channel.group.from,Math.min(channel.group.to,channel.group.from+item.time*channel.animation.framePerSecond))):binding.rest,weight=item.weight;
     if(!total){if(typeof value==='number')out=value;else out.copyFrom(value);}
     else if(typeof value==='number')out+=(value-out)*weight/(total+weight);
     else if(binding.property==='rotationQuaternion')Quaternion.SlerpToRef(out,value,weight/(total+weight),out);
     else Vector3.LerpToRef(out,value,weight/(total+weight),out);
     total+=weight;
    }
    assign(binding,out);
   }
   if(inPlaceNpc){encounter.actor.computeWorldMatrix(true);encounter.npcCarrier.computeWorldMatrix(true);/* Only the joint that is asked about; the whole body is brought up to date once, below. */refreshPoseBranch(encounter.npcMotionRoot,encounter.npcCarrier);const relative=Vector3.TransformCoordinatesToRef(encounter.npcMotionRoot.getAbsolutePosition(),encounter.actor.getWorldMatrix().invertToRef(inverse),rootPoint);encounter.npcCarrier.position.x-=relative.x-encounter.npcMotionAnchor.x;encounter.npcCarrier.position.z-=relative.z-encounter.npcMotionAnchor.z;encounter.npcCarrier.computeWorldMatrix(true);}
   if(mourning){
    const weights={walk:0,cast:0,idle:0,hit:0};let death=null,cast=null;
    Object.assign(animator,{walkTime:0,hairTime:0,idleTime:0,castTime:0,hitTime:0,deathTime:0,breathClock:poseTime,haloTime:poseTime%48,gaitBlend:0,hitPulseWeight:0,hitPulseTime:1,clothInitialized:false,deathStarted:false});
    for(const item of animations){const state=stateByClip.get(item.clipId);if(state==='dead'){death=item;continue;}if(state?.startsWith('cast')){weights.cast+=item.weight;cast=item;animator.castTime=item.time;animator.castVariant=state;}else if(state in weights){weights[state]+=item.weight;animator[state+'Time']=item.time;if(state==='walk')animator.hairTime=item.time;}}
    animator.weights=weights;animator.gaitBlend=weights.walk;animator.current=death?'dead':cast?'cast':weights.walk?'walk':'idle';animator.deathStarted=!!death;animator.deathTime=death?.time??0;
    if(death)animator.haloTime=deathHaloAdvance(0,death.time)%48;
    for(const channel of animator.halo)channel.target[channel.property].copyFrom(channel.track.sample(animator.haloTime));
    animator.applyMorphs(!!cast,!!death);encounter.alignPose();animator.refreshPose();animator.applyCloth(0);animator.cachePoseRoots();
   }else if(encounter.carrier&&encounter.nodes?.['mixamorig:Hips']){
    encounter.carrier.position.setAll(0);encounter.actor.computeWorldMatrix(true);encounter.carrier.computeWorldMatrix(true);
    const hip=encounter.nodes['mixamorig:Hips'];hip.computeWorldMatrix(true);
    const relative=Vector3.TransformCoordinatesToRef(hip.getAbsolutePosition(),encounter.actor.getWorldMatrix().invertToRef(inverse),rootPoint);
    let weight=0,ground=0;for(let i=0;i<animations.length;i++)weight+=animations[i].weight;for(let i=0;i<animations.length;i++)ground+=groundAt(animations[i].clipId,animations[i].time)*animations[i].weight;ground/=weight;
    encounter.carrier.position.set(-relative.x,ground,-relative.z);
   }
   if(!mourning){if(build)refreshPoseMatrices(poseNodes);else for(let i=0;i<poseNodes.length;i++)poseNodes[i].markAsDirty();}
   // A second explicit seek can change the pose within the same render ID.
   // The public force flag refreshes that palette; the subsequent scene draw
   // then reuses it instead of skinning with a previous seek's cached matrices.
   const skeletons=asset.skeletons;if(palette&&skeletons)for(let i=0;i<skeletons.length;i++)skeletons[i].prepare(true);
  },
 };
}
