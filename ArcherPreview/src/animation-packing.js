import {Animation} from '@babylonjs/core/Animations/animation.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// The keys of a loaded clip, kept in number arrays (2026-12-26). As Babylon makes them, one key is seven things on the script's heap: {frame,value}, the
// Quaternion or Vector3, and each of its numbers. The village keeps about a million keys, and every whole sweep of the heap (GC) has to visit all of them:
// S23 record 2026-12-26, 20 of the 36 worst stops of 17 minutes stood within a second of one. Here a key is one small object that knows its place in two arrays
// of its clip, which the sweep does not enter. It is its own value: a Quaternion (or Vector3) in every way it is read, down to _x, and what is written
// into it is written into the arrays. No number changes: the arrays are 32-bit only where every number of the clip is one (as glTF stores them), else 64-bit.
//
// Left alone: numbers, matrices, keys with tangents, steps or easing. The list of keys stays the same list (bindings compare it by identity).
// Off: ?keypack=0 (or globalThis.moonforestKeyPack=false before a model is loaded). Lifetime: the arrays go with the last key that points into them.
export const animationPacking={channels:0,keys:0,ms:0};
export const keyPackingOn=()=>globalThis.moonforestKeyPack??!/[?&]keypack=0\b/.test(globalThis.location?.search??'');

// v: values (four to a key), f: frames, i: where. One shape and one constructor per kind; the readers below are what a sampler's inner loop calls.
function Turn(v,f,i){this.v=v;this.f=f;this.i=i;}
function Place(v,f,i){this.v=v;this.f=f;this.i=i;}
const KEY={
 frame:{get(){return this.f[this.i];},set(frame){this.f[this.i]=frame;}},
 value:{get(){return this;},set(value){this.copyFrom(value);}},
 // Whoever takes the value itself for a joint's turn looks at it every time.
 _isDirty:{get(){return true;},set(){}},
 _x:{get(){return this.v[this.i*4];},set(n){this.v[this.i*4]=n;}},
 _y:{get(){return this.v[this.i*4+1];},set(n){this.v[this.i*4+1]=n;}},
 _z:{get(){return this.v[this.i*4+2];},set(n){this.v[this.i*4+2]=n;}},
};
Turn.prototype=Object.create(Quaternion.prototype,{...KEY,_w:{get(){return this.v[this.i*4+3];},set(n){this.v[this.i*4+3]=n;}}});
Place.prototype=Object.create(Vector3.prototype,KEY);
const {fround}=Math,single=n=>fround(n)===n;
/** One channel's keys, if they can be packed and are not yet; exact: whether 32 bits hold every number. */
function open(animation,turn){
 const keys=animation.getKeys?.(),Base=turn?Quaternion:Vector3,Key=turn?Turn:Place;if(!Array.isArray(keys)||!keys.length)return null;let done=true,exact=true;
 for(let i=0;i<keys.length;i++){
  const key=keys[i];if(key instanceof Key){if(key.v.BYTES_PER_ELEMENT!==4)exact=false;continue;}
  done=false;const value=key.value;
  if(typeof key.frame!=='number'||value?.constructor!==Base||key.inTangent!==undefined||key.outTangent!==undefined||key.interpolation!==undefined||key.easingFunction!==undefined||key.lockedTangent!==undefined)return null;
  if(exact&&!(single(value._x)&&single(value._y)&&single(value._z)&&(!turn||single(value._w))))exact=false;
 }
 return done?null:{keys,turn,exact};
}

/** Packs the keys of one clip (an AnimationGroup). Returns how many were packed. */
export function packAnimationGroup(group,{on=keyPackingOn()}={}){
 const channels=group?.targetedAnimations;if(!on||!channels)return 0;
 const started=performance.now(),rows=[];let total=0,exact=true;
 for(const {animation} of channels){
  const type=animation?.dataType,turn=type===Animation.ANIMATIONTYPE_QUATERNION;if(!turn&&type!==Animation.ANIMATIONTYPE_VECTOR3)continue;
  const row=open(animation,turn);if(row){rows.push(row);total+=row.keys.length;exact&&=row.exact;}
 }
 if(!total)return 0;
 const values=exact?new Float32Array(total*4):new Float64Array(total*4),frames=new Float64Array(total);let at=0;
 for(const {keys,turn} of rows){
  for(let i=0;i<keys.length;i++,at++){
   const key=keys[i],value=key.value,j=at*4;frames[at]=key.frame;values[j]=value._x;values[j+1]=value._y;values[j+2]=value._z;if(turn)values[j+3]=value._w;
   keys[i]=turn?new Turn(values,frames,at):new Place(values,frames,at);
  }
  animationPacking.channels++;
 }
 animationPacking.keys+=total;animationPacking.ms+=performance.now()-started;return total;
}
