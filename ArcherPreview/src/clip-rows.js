import {Animation} from '@babylonjs/core/Animations/animation.js';
import {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import {Animatable} from '@babylonjs/core/Animations/animatable.js';
import {RuntimeAnimation} from '@babylonjs/core/Animations/runtimeAnimation.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {fastSwitch} from './fast-switch.js';

// A pose taken from a clip in one walk over number arrays (2026-12-30). The keys of a clip lie in two arrays already (animation-packing.js), but every channel was
// still asked through some eight objects and written through three: 370 ns a channel, 67 channels a villager, 408 the heroine. Here a clip is read once into
// rows (which joint, turn or place or size, where its keys lie), and a frame runs down the rows. The arithmetic is Babylon's (Quaternion.SlerpToRef,
// Vector3.LerpToRef, Animation._interpolate for plain keys), in its order: the joints get the same numbers to the last bit (tests/v04-clip-rows.test.js).
//
// What is not plain (keys that were never packed, steps, tangents, easing, a function for a value, morphs, tracks) is left to the caller's old way, channel by channel or as a whole.
// Every frame each row looks whether its animation still has the same list of keys; if not, the rows are made anew. Off: ?fast-rows=0 (or ?fast=0).
// Lifetime: rows belong to the sampler or the animator that made them and go with it; they copy no keys.
export const clipRows={made:0,frames:0,mixed:0,old:0};
let on=fastSwitch('rows',value=>{on=value;},clipRows);
export function setClipRows(value){on=!!value;}
export const clipRowsOn=()=>on;

const EVALUATE=Animation.prototype.evaluate,SLERP=Animation.prototype.quaternionInterpolateFunction,LERP=Animation.prototype.vector3InterpolateFunction;
const GROUP_SEEK=AnimationGroup.prototype.goToFrame,ANIMATABLE_SEEK=Animatable.prototype.goToFrame,RUNTIME_SEEK=RuntimeAnimation.prototype.goToFrame;
export const OLD=4;
const TURN=0,PLACE=1,SIZE=2,REST=3,KIND={rotationQuaternion:TURN,position:PLACE,scaling:SIZE};
// Where the keys of a plain channel lie: {v,f,first,keys}, or null.
export function lie(animation,turn){
 if(!animation||animation.evaluate!==EVALUATE||animation._coreAnimation||animation._easingFunction)return null;
 if(turn?animation.dataType!==Animation.ANIMATIONTYPE_QUATERNION||animation.quaternionInterpolateFunction!==SLERP:animation.dataType!==Animation.ANIMATIONTYPE_VECTOR3||animation.vector3InterpolateFunction!==LERP)return null;
 const keys=animation._keys;if(!Array.isArray(keys)||!keys.length)return null;const {v,f,i:first}=keys[0];if(!v?.BYTES_PER_ELEMENT||!(f instanceof Float64Array)||!(first>=0))return null;
 for(let k=0;k<keys.length;k++){const key=keys[k];if(key.v!==v||key.f!==f||key.i!==first+k||key.interpolation!==undefined||key.inTangent!==undefined||key.outTangent!==undefined||key.easingFunction!==undefined)return null;}
 return {v,f,first,keys};
}
class Rows{
 constructor(count){
  this.count=count;this.kind=new Uint8Array(count);this.node=new Array(count);this.animation=new Array(count).fill(null);this.keys=new Array(count).fill(null);this.many=new Int32Array(count);
  this.v=new Array(count).fill(null);this.f=new Array(count).fill(null);this.first=new Int32Array(count);this.last=new Int32Array(count);this.at=new Int32Array(count);
  this.old=0;this.marks=[];clipRows.made++;
 }
 lay(c,animation,at){this.animation[c]=animation;this.keys[c]=at.keys;this.many[c]=at.keys.length;this.v[c]=at.v;this.f[c]=at.f;this.first[c]=at.first;this.last[c]=at.first+at.keys.length-1;this.at[c]=at.first;}
}
// One channel at one frame, into X: the value two keys give between them (or the end key itself). Returns which key it stands at, -1 before the first.
const X=new Float64Array(4);
function value(rows,c,turn,frame){
 const v=rows.v[c],f=rows.f[c],first=rows.first[c],last=rows.last[c];let key=rows.at[c];
 while(key>=first&&frame<f[key])--key;
 while(key+1<=last&&frame>=f[key+1])++key;
 if(key<first||key+1>last){const a=(key<first?first:last)*4;X[0]=v[a];X[1]=v[a+1];X[2]=v[a+2];if(turn)X[3]=v[a+3];return key-first;}
 rows.at[c]=key;const a=key*4,b=a+4,t=(frame-f[key])/(f[key+1]-f[key]);
 if(turn){
  const ax=v[a],ay=v[a+1],az=v[a+2],aw=v[a+3],bx=v[b],by=v[b+1],bz=v[b+2],bw=v[b+3];let n=ax*bx+ay*by+az*bz+aw*bw,p,q,other=false;if(n<0){other=true;n=-n;}
  if(n>.999999){p=1-t;q=other?-t:t;}else{const w=Math.acos(n),s=1/Math.sin(w);p=Math.sin((1-t)*w)*s;q=other?-Math.sin(t*w)*s:Math.sin(t*w)*s;}
  X[0]=p*ax+q*bx;X[1]=p*ay+q*by;X[2]=p*az+q*bz;X[3]=p*aw+q*bw;
 }else{const ax=v[a],ay=v[a+1],az=v[a+2];X[0]=ax+(v[b]-ax)*t;X[1]=ay+(v[b+1]-ay)*t;X[2]=az+(v[b+2]-az)*t;}
 return key-first;
}
function put(node,kind){
 if(kind===TURN){const q=node._rotationQuaternion;q._x=X[0];q._y=X[1];q._z=X[2];q._w=X[3];q._isDirty=true;return;}
 const p=kind===PLACE?node._position:node._scaling;p._x=X[0];p._y=X[1];p._z=X[2];p._isDirty=true;
}
// Several clips at once: the mix so far lies in Y; X comes to it as Quaternion.SlerpToRef(Y, X, amount, Y) or Vector3.LerpToRef.
const Y=new Float64Array(4);
function slerp(ax,ay,az,aw,bx,by,bz,bw,t){
 let n=ax*bx+ay*by+az*bz+aw*bw,p,q,other=false;if(n<0){other=true;n=-n;}
 if(n>.999999){p=1-t;q=other?-t:t;}else{const w=Math.acos(n),s=1/Math.sin(w);p=Math.sin((1-t)*w)*s;q=other?-Math.sin(t*w)*s:Math.sin(t*w)*s;}
 Y[0]=p*ax+q*bx;Y[1]=p*ay+q*by;Y[2]=p*az+q*bz;Y[3]=p*aw+q*bw;
}
function putMix(node,kind){
 if(kind===TURN){const q=node._rotationQuaternion;q._x=Y[0];q._y=Y[1];q._z=Y[2];q._w=Y[3];q._isDirty=true;return;}
 const p=kind===PLACE?node._position:node._scaling;p._x=Y[0];p._y=Y[1];p._z=Y[2];p._isDirty=true;
}

// ---- 1. The absolute sampler of villagers, companions and scenes (cinematic-pose-sampler.js) ----
/** The rows of one clip, in the order of the sampler's bindings; null when the clip cannot be read this way at all. */
export function rowsOfClip(bindings,clipId,group){
 if(!on)return null;const rows=new Rows(bindings.length),seen=new Set();rows.group=group;
 for(let c=0;c<bindings.length;c++){
  const {target,property,rest,clips}=bindings[c],channel=clips.get(clipId),kind=KIND[property];
  if(channel?.track)return null;
  if(kind===undefined||!target||typeof target.computeWorldMatrix!=='function'||!target._position||!target._scaling){rows.kind[c]=OLD;rows.old++;continue;}
  rows.node[c]=target;if(!seen.has(target)){seen.add(target);rows.marks.push(target);}
  if(!channel){rows.kind[c]=REST;continue;}
  const at=lie(channel.animation,kind===TURN);if(!at){rows.kind[c]=OLD;rows.old++;continue;}
  rows.kind[c]=kind;rows.lay(c,channel.animation,at);
 }
 clipRows.old+=rows.old;return rows;
}
/** One clip alone: every plain channel at `time` seconds into its joint. false: something changed since the rows were made. */
export function layClip(rows,bindings,time){
 const {kind,node,animation,keys,many,count,group}=rows,from=group.from,to=group.to;let rate=NaN,frame=0;
 for(let c=0;c<count;c++){
  const k=kind[c];if(k===OLD)continue;const joint=node[c];
  if(k===REST){const {rest,property}=bindings[c];if(!rest)return false;const turn=property==='rotationQuaternion';X[0]=rest._x;X[1]=rest._y;X[2]=rest._z;if(turn)X[3]=rest._w;if(turn&&!joint._rotationQuaternion)return false;put(joint,KIND[property]);continue;}
  const a=animation[c],list=keys[c];if(a._keys!==list||list.length!==many[c]||k===TURN&&!joint._rotationQuaternion)return false;
  if(a.framePerSecond!==rate){rate=a.framePerSecond;frame=Math.max(from,Math.min(to,from+time*rate));}
  value(rows,c,k===TURN,frame);put(joint,k);
 }
 clipRows.frames++;return true;
}
/** Several clips at once, each at its own time and weight, mixed one after the other as the sampler does. False: something changed, or a channel is not plain. */
export function layClips(list,bindings,items){
 const count=bindings.length,many=items.length;for(let i=0;i<many;i++)if(list[i].old>0)return false;
 for(let c=0;c<count;c++){
  const {target:joint,property,rest}=bindings[c],kind=KIND[property],turn=kind===TURN;let total=0;if(turn&&!joint._rotationQuaternion)return false;
  for(let i=0;i<many;i++){
   const rows=list[i],weight=items[i].weight;
   if(rows.kind[c]===REST){if(!rest)return false;X[0]=rest._x;X[1]=rest._y;X[2]=rest._z;if(turn)X[3]=rest._w;}
   else{
    const a=rows.animation[c],keys=rows.keys[c],{from,to}=rows.group;if(a._keys!==keys||keys.length!==rows.many[c])return false;
    value(rows,c,turn,Math.max(from,Math.min(to,from+items[i].time*a.framePerSecond)));
   }
   if(!total){Y[0]=X[0];Y[1]=X[1];Y[2]=X[2];if(turn)Y[3]=X[3];}
   else{const t=weight/(total+weight);if(turn)slerp(Y[0],Y[1],Y[2],Y[3],X[0],X[1],X[2],X[3],t);else{Y[0]=Y[0]+(X[0]-Y[0])*t;Y[1]=Y[1]+(X[1]-Y[1])*t;Y[2]=Y[2]+(X[2]-Y[2])*t;}}
   total+=weight;
  }
  putMix(joint,kind);
 }
 clipRows.mixed++;return true;
}
/** The same marks as after writing each channel: every joint that was written, and what hangs from it. */
export function markRows(rows){const marks=rows.marks;for(let i=0;i<marks.length;i++)marks[i].markAsDirty();}

// ---- 2. The animator of the heroine, the fencer and the common foes (animation.js), one clip alone at full weight ----
// What the engine leaves in a channel's own object, for whoever blends from it or asks it next (tests/animation-direct-blend.test.js compares it): the frame, the
// key, the weight and the value as the clip has it.
function leave(runtime,joint,turn,key,frame,weight){
 runtime._currentFrame=frame;runtime._animationState.key=key;runtime._currentActiveTarget=joint;runtime._weight=weight;const v=runtime._currentValue;
 if(!v){runtime._currentValue=turn?new Quaternion(X[0],X[1],X[2],X[3]):new Vector3(X[0],X[1],X[2]);return;}
 v._x=X[0];v._y=X[1];v._z=X[2];if(turn)v._w=X[3];v._isDirty=true;
}
/** The rows of a started, paused group whose every channel is plain and drives one joint; null otherwise. */
export function rowsOfGroup(group,like=null){
 if(!on)return null;const list=group.animatables,rows=new Rows(list.length),seen=new Set();rows.group=group;rows.lead=list[0]??null;rows.origin=new Float64Array(list.length*4);rows.runtime=new Array(list.length);
 for(let c=0;c<list.length;c++){
  const one=list[c],runtimes=one._runtimeAnimations,runtime=runtimes[0],state=runtime?._animationState,loop=state?.loopMode,joint=runtime?._directTarget,kind=KIND[runtime?._targetPath],origin=runtime?._originalValue[0];
  if(runtimes.length!==1||one.goToFrame!==ANIMATABLE_SEEK||runtime.goToFrame!==RUNTIME_SEEK||runtime._targetIsArray||runtime._enableBlending||runtime._events.length||!(loop===1||loop===4||loop===2&&!(state.repeatCount>0)))return null;
  if(kind===undefined||!joint||joint!==runtime._target||typeof joint.computeWorldMatrix!=='function'||!joint._position||!joint._scaling||!origin||(kind===TURN)!==(origin.w!==undefined))return null;
  const at=lie(runtime._animation,kind===TURN);if(!at)return null;
  rows.kind[c]=kind;rows.node[c]=joint;rows.runtime[c]=runtime;rows.lay(c,runtime._animation,at);rows.origin[c*4]=origin._x;rows.origin[c*4+1]=origin._y;rows.origin[c*4+2]=origin._z;if(kind===TURN)rows.origin[c*4+3]=origin._w;
  if(!seen.has(joint)){seen.add(joint);rows.marks.push(joint);}
 }
 // The clips of one body drive the same joints from the same first pose: they share those lists.
 if(like&&sameJoints(rows,like)){rows.node=like.node;rows.kind=like.kind;rows.marks=like.marks;let same=true;for(let i=0;same&&i<rows.origin.length;i++)same=rows.origin[i]===like.origin[i];if(same)rows.origin=like.origin;}
 return rows;
}
/** Whether the rows still are this group's: the same bindings, paused, sought by the engine's own function. */
export function rowsHold(rows,group){const list=group.animatables;return rows.group===group&&list.length===rows.count&&list[0]===rows.lead&&group.goToFrame===GROUP_SEEK&&group.isStarted&&(!rows.lead||rows.lead.paused);}
/** The clip alone at `frame`, as animation.js soloWrite leaves it: turns by Slerp(origin, value, 1), places and sizes as they are. */
export function layGroup(rows,frame){
 const {kind,node,animation,keys,many,count,origin,runtime}=rows;
 for(let c=0;c<count;c++){const a=animation[c],list=keys[c];if(a._keys!==list||list.length!==many[c]||kind[c]===TURN&&!node[c]._rotationQuaternion)return false;}
 for(let c=0;c<count;c++){
  const k=kind[c],joint=node[c],f=rows.f[c],low=f[rows.first[c]],high=f[rows.last[c]],own=frame<low?low:frame>high?high:frame;
  leave(runtime[c],joint,k===TURN,value(rows,c,k===TURN,own),own,1);
  if(k===TURN){
   const o=c*4,ox=origin[o],oy=origin[o+1],oz=origin[o+2],ow=origin[o+3];let n=ox*X[0]+oy*X[1]+oz*X[2]+ow*X[3],p=0,q,other=false;if(n<0){other=true;n=-n;}
   // SlerpToRef with an amount of one: 1 - 1, sin(0) and sin(w)/sin(w), as they come out in numbers.
   if(n>.999999)q=other?-1:1;else{const w=Math.acos(n),sine=Math.sin(w),s=1/sine;p=0*s;q=other?-sine*s:sine*s;}
   X[0]=p*ox+q*X[0];X[1]=p*oy+q*X[1];X[2]=p*oz+q*X[2];X[3]=p*ow+q*X[3];
  }
  put(joint,k);
 }
 markRows(rows);clipRows.frames++;return true;
}
/** Whether two groups drive the same joints in the same order: then channel c of the one meets channel c of the other. */
export function sameJoints(rows,other){
 if(rows===other)return false;if(rows.node===other.node)return true;if(rows.beside===other)return rows.agrees;
 let agrees=rows.count===other.count;for(let c=0;agrees&&c<rows.count;c++)agrees=rows.node[c]===other.node[c]&&rows.kind[c]===other.kind[c];
 rows.beside=other;rows.agrees=agrees;return agrees;
}
const V=new Float64Array(32),PATH=['rotationQuaternion','position','scaling'];
/** A cross-fade of `many` clips (2 to 8), as animation.js finalizeBlends leaves it. False, before anything is written: the old way must do it. */
export function layGroups(list,frames,weights,many){
 if(many>8)return false;const lead=list[0],{count,node,kind,origin}=lead;let total=0;for(let i=0;i<many;i++)total+=weights[i];
 for(let c=0;c<count;c++){
  const joint=node[c],late=joint._lateAnimationHolders;if(kind[c]===TURN&&!joint._rotationQuaternion||late&&late[PATH[kind[c]]])return false;
  for(let i=0;i<many;i++){const rows=list[i],keys=rows.keys[c];if(rows.animation[c]._keys!==keys||keys.length!==rows.many[c])return false;}
 }
 for(let c=0;c<count;c++){
  const k=kind[c],turn=k===TURN,o=c*4;
  for(let i=0;i<many;i++){
   const rows=list[i],f=rows.f[c],low=f[rows.first[c]],high=f[rows.last[c]],frame=frames[i],own=frame<low?low:frame>high?high:frame;leave(rows.runtime[c],node[c],turn,value(rows,c,turn,own),own,weights[i]);
   const at=i*4;V[at]=X[0];V[at+1]=X[1];V[at+2]=X[2];V[at+3]=X[3];
  }
  if(turn){
   if(total===0)continue;
   if(many===1)slerp(origin[o],origin[o+1],origin[o+2],origin[o+3],V[0],V[1],V[2],V[3],Math.min(1,total));
   else if(total>=1&&many===2)slerp(V[0],V[1],V[2],V[3],V[4],V[5],V[6],V[7],weights[1]/total);
   else{
    // Below full weight the pose the bindings began with fills the gap; else the weights are shared out.
    let i,sum;if(total<1){const rest=1-total,w=weights[0];slerp(origin[o],origin[o+1],origin[o+2],origin[o+3],V[0],V[1],V[2],V[3],w/(rest+w));sum=rest+w;i=1;}
    else{const w0=weights[0]/total,w1=weights[1]/total;slerp(V[0],V[1],V[2],V[3],V[4],V[5],V[6],V[7],w1/(w0+w1));sum=w0+w1;i=2;}
    for(;i<many;i++){const w=total<1?weights[i]:weights[i]/total,at=i*4;sum+=w;slerp(Y[0],Y[1],Y[2],Y[3],V[at],V[at+1],V[at+2],V[at+3],w/sum);}
   }
  }else{
   let i=0,share=1;
   if(total<1){const gap=1-total;Y[0]=origin[o]*gap;Y[1]=origin[o+1]*gap;Y[2]=origin[o+2]*gap;}
   else{share=total;const w=weights[0]/share;if(w!==1){Y[0]=V[0]*w;Y[1]=V[1]*w;Y[2]=V[2]*w;}else{Y[0]=V[0];Y[1]=V[1];Y[2]=V[2];}i=1;}
   for(;i<many;i++){const w=weights[i]/share,at=i*4;if(w){Y[0]+=V[at]*w;Y[1]+=V[at+1]*w;Y[2]+=V[at+2]*w;}}
  }
  putMix(node[c],k);
 }
 markRows(lead);clipRows.mixed++;return true;
}
