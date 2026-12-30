import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {fastSwitch} from './fast-switch.js';
import {NO_DRAWING,wholeNumbers} from './whole-numbers.js';

// Where a joint (or a mesh, or an empty node) stands: Babylon's TransformNode.computeWorldMatrix (9.31) for the plain case, without its detours. 2026-12-30.
// A frame asks for 700 to 5,400 of these. Two things are saved; the numbers are the engine's to the last bit (tests/v04-world-matrix.test.js).
//
// 1. The short way: compose and multiply in one go, in the engine's own order of additions, each number stored in 32 bits where the engine stores it.
// 2. A matrix whose ten numbers (place, turn, size) and whose parent's matrix are the ones it was made of the last time is left as it is: the same numbers
//    in give the same numbers out. In a walk with both companions that is a third of all, and nearly half of the forced ones: computeWorldMatrix(true)
//    builds every ancestor up to the root again, on every call. The numbers themselves are compared, no "dirty" flag is trusted; and whoever hangs from the
//    node is told to look again exactly when the engine tells him (_childUpdateId), so that a number written past the marks still arrives when it did.
//
// Everything out of the ordinary goes the engine's way: billboards, infinite distance, pivots, joints of a bone, turns that are added up.
// Off: ?fast-matrix=0 (or ?fast=0).
export const worldMatrices={made:0,kept:0,engine:0};
let on=fastSwitch('matrix',value=>{on=value;},worldMatrices);
export function setFastWorldMatrix(value){on=!!value;}

const P=TransformNode.prototype,ENGINE=P.computeWorldMatrix,EULER=new Quaternion(),{fround}=Math;
// The numbers of the last time, twelve to a node (place 3, turn 4, size 3, mark of the parent's matrix, own mark). They lie in blocks of 32 nodes, known only to
// the nodes' own `_cache` objects: a block goes when its nodes go.
const STEP=12,BLOCK=32;let open=null,used=BLOCK;
function remember(cache){
 if(used===BLOCK){open=new Float64Array(STEP*BLOCK).fill(NaN);used=0;}
 cache.madeOf=open;cache.madeAt=used++*STEP;
}

function computeWorldMatrix(force=false,camera=null){
 if(this._isWorldMatrixFrozen&&!this._isDirty)return this._worldMatrix;
 const id=this._scene._renderId;
 if(!this._isDirty&&!force&&(this._currentRenderId===id||this.isSynchronized())){this._currentRenderId=id;return this._worldMatrix;}
 if(!on||this._billboardMode!==0||this._infiniteDistance||this._usePivotMatrix||this._transformToBoneReferal||this.reIntegrateRotationIntoRotationQuaternion){worldMatrices.engine++;return ENGINE.call(this,force,camera);}
 // The parent first (the engine asks it between composing and multiplying: the same matrix).
 const parent=this._parentNode;let above=null;
 if(parent&&parent.getWorldMatrix){
  if(force)parent.computeWorldMatrix(force);
  above=parent.getWorldMatrix();const a=above._m;
  if(a[3]!==0||a[7]!==0||a[11]!==0||a[15]!==1){worldMatrices.engine++;return ENGINE.call(this,force,camera);}
 }
 const position=this._position,scaling=this._scaling,euler=this._rotation,k=this.scalingDeterminant,cache=this._cache,world=this._worldMatrix,told=this.onAfterWorldMatrixUpdateObservable;
 let turn=this._rotationQuaternion;
 if(turn)turn._isDirty=false;else{Quaternion.RotationYawPitchRollToRef(euler._y,euler._x,euler._z,EULER);turn=EULER;}
 const px=position._x,py=position._y,pz=position._z,x=turn._x,y=turn._y,z=turn._z,w=turn._w,sx=scaling._x*k,sy=scaling._y*k,sz=scaling._z*k;
 cache.pivotMatrixUpdated=false;cache.billboardMode=0;cache.infiniteDistance=false;cache.parent=parent;
 this._currentRenderId=id;this._isDirty=false;position._isDirty=false;euler._isDirty=false;scaling._isDirty=false;
 if(cache.madeOf===undefined)remember(cache);
 const row=cache.madeOf,at=cache.madeAt,mark=above===null?-1:above.updateFlag;
 if(row[at+10]===mark&&row[at+11]===world.updateFlag&&row[at]===px&&row[at+1]===py&&row[at+2]===pz&&row[at+3]===x&&row[at+4]===y&&row[at+5]===z&&row[at+6]===w&&row[at+7]===sx&&row[at+8]===sy&&row[at+9]===sz&&told._observers.length===0&&!told.notifyIfTriggered){
  this._childUpdateId+=1;if(parent)this._parentUpdateId=parent._childUpdateId;
  this._afterComputeWorldMatrix();worldMatrices.kept++;return world;
 }
 worldMatrices.made++;this._childUpdateId+=1;
 // Matrix.ComposeToRef
 const x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2,
  l0=fround((1-(yy+zz))*sx),l1=fround((xy+wz)*sx),l2=fround((xz-wy)*sx),l4=fround((xy-wz)*sy),l5=fround((1-(xx+zz))*sy),l6=fround((yz+wx)*sy),
  l8=fround((xz+wy)*sz),l9=fround((yz-wx)*sz),l10=fround((1-(xx+yy))*sz),l12=fround(px),l13=fround(py),l14=fround(pz),local=this._localMatrix,l=local._m;
 l[0]=l0;l[1]=l1;l[2]=l2;l[3]=0;l[4]=l4;l[5]=l5;l[6]=l6;l[7]=0;l[8]=l8;l[9]=l9;l[10]=l10;l[11]=0;l[12]=l12;l[13]=l13;l[14]=l14;l[15]=1;
 local.markAsUpdated();
 // Matrix.multiplyToRef with the parent's (its last column is 0 0 0 1, seen above; so is every plain node's).
 if(above===null||above._isIdentity)world.copyFrom(local);
 else{
  const a=above._m,m=world._m,a0=a[0],a1=a[1],a2=a[2],a4=a[4],a5=a[5],a6=a[6],a8=a[8],a9=a[9],a10=a[10],a12=a[12],a13=a[13],a14=a[14],t12=0*a12,t13=0*a13,t14=0*a14;
  m[0]=l0*a0+l1*a4+l2*a8+t12;m[1]=l0*a1+l1*a5+l2*a9+t13;m[2]=l0*a2+l1*a6+l2*a10+t14;m[3]=0;
  m[4]=l4*a0+l5*a4+l6*a8+t12;m[5]=l4*a1+l5*a5+l6*a9+t13;m[6]=l4*a2+l5*a6+l6*a10+t14;m[7]=0;
  m[8]=l8*a0+l9*a4+l10*a8+t12;m[9]=l8*a1+l9*a5+l10*a9+t13;m[10]=l8*a2+l9*a6+l10*a10+t14;m[11]=0;
  m[12]=l12*a0+l13*a4+l14*a8+a12;m[13]=l12*a1+l13*a5+l14*a9+a13;m[14]=l12*a2+l13*a6+l14*a10+a14;m[15]=1;
  world.markAsUpdated();
 }
 row[at]=px;row[at+1]=py;row[at+2]=pz;row[at+3]=x;row[at+4]=y;row[at+5]=z;row[at+6]=w;row[at+7]=sx;row[at+8]=sy;row[at+9]=sz;row[at+10]=mark;row[at+11]=world.updateFlag;
 if(parent)this._parentUpdateId=parent._childUpdateId;
 // Uneven size, as the lights ask for it.
 const vx=scaling._x,uneven=!this.ignoreNonUniformScaling&&((vx!==scaling._y||vx!==scaling._z)&&scaling.isNonUniformWithinEpsilon(.000001)||!!(parent&&parent._nonUniformScaling));
 if(this._nonUniformScaling!==uneven)this._updateNonUniformScalingState(uneven);
 this._afterComputeWorldMatrix();
 const m=world._m,stand=this._absolutePosition;stand._x=m[12];stand._y=m[13];stand._z=m[14];stand._isDirty=true;
 this._isAbsoluteSynced=false;
 if(told._observers.length!==0||told.notifyIfTriggered)told.notifyObservers(this);
 if(!this._poseMatrix)this._poseMatrix=Matrix.Invert(world);
 this._worldMatrixDeterminantIsDirty=true;
 return world;
}
if(typeof ENGINE==='function')P.computeWorldMatrix=computeWorldMatrix;

// The mark on a node and on what hangs from it (TransformNode.markAsDirty): the same marks in the same order, without an iterator for every node on the way.
const MARK=P.markAsDirty,UNDRAWN=wholeNumbers?NO_DRAWING:Number.MAX_VALUE;
function markAsDirty(property){
 if(!on)return MARK.call(this,property);
 if(this._isDirty)return this;
 const children=this._children;if(children)for(let i=0;i<children.length;i++)children[i].markAsDirty(property);
 this._currentRenderId=UNDRAWN;this._isDirty=true;return this;
}
if(typeof MARK==='function')P.markAsDirty=markAsDirty;
