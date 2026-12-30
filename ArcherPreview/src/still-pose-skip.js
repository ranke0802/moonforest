import {Skeleton} from '@babylonjs/core/Bones/skeleton.js';
import {Stage} from '@babylonjs/core/sceneComponent.js';
import {adoptSkeleton,holds,makePalette} from './pose-core.js'; // the palettes that did change, by the small module (?fast-pose=0)

// Two things Babylon does again every frame though nothing has changed. What is drawn is the same, bit for bit.
//
// 1. A skeleton whose joints stand where they stood. A person far off, or one who is only looked at, takes a pose 15 or 30 times a
//    second (v03/ambient-view.js), but his sixty-odd bones were copied, multiplied and sent to the graphics chip on every frame
//    between two poses too. Village of chapter 1, 2026-12-28: 12 skeletons a frame, 5 of them unchanged (309 of 656 bones).
//    Here the ten numbers of each joint are compared with those of the last time; equal ones leave the palette as it is.
//    Only the plain case is taken: joints linked to transform nodes, one palette for all meshes, nobody listening, no mark on the
//    skeleton since, the same texture on the chip (a lost and restored context makes a new one). Everything else goes the old way.
// 2. The lists of a frame's extra steps (Stage) are walked with for...of for every mesh and every part. They are not true arrays, so each walk
//    made new objects, 26 KB a frame, even where the list is empty. Here an empty list hands out one shared end, and another its own walker again.
//
// Off: ?posekeep=0.
const KEPT=Symbol('joints of the last palette');
export const poseSkips={asked:0,skipped:0};
let on=true;
if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('posekeep')==='0')on=false;
export function setStillPoseSkip(value){on=!!value;}

const chip=skeleton=>skeleton._transformMatrixTexture?.getInternalTexture?.()?._hardwareTexture??null;
// Writes the joints into `row`; true if every number was there already.
function same(bones,row){
 let equal=true;
 for(let i=0,at=0;i<bones.length;i++,at+=10){
  const node=bones[i]._linkedTransformNode;if(!node)continue;
  const p=node._position,s=node._scaling,q=node._rotationQuaternion,r=q??node._rotation,w=q?q._w:2;
  if(equal&&row[at]===p._x&&row[at+1]===p._y&&row[at+2]===p._z&&row[at+3]===r._x&&row[at+4]===r._y&&row[at+5]===r._z&&row[at+6]===w&&row[at+7]===s._x&&row[at+8]===s._y&&row[at+9]===s._z)continue;
  equal=false;row[at]=p._x;row[at+1]=p._y;row[at+2]=p._z;row[at+3]=r._x;row[at+4]=r._y;row[at+5]=r._z;row[at+6]=w;row[at+7]=s._x;row[at+8]=s._y;row[at+9]=s._z;
 }
 return equal;
}
// The same for a skeleton whose joints are at hand in a list (pose-core.js).
function sameJoints(nodes,row){
 let equal=true;
 for(let i=0,at=0;i<nodes.length;i++,at+=10){
  const node=nodes[i],p=node._position,s=node._scaling,q=node._rotationQuaternion,r=q??node._rotation,w=q?q._w:2;
  if(equal&&row[at]===p._x&&row[at+1]===p._y&&row[at+2]===p._z&&row[at+3]===r._x&&row[at+4]===r._y&&row[at+5]===r._z&&row[at+6]===w&&row[at+7]===s._x&&row[at+8]===s._y&&row[at+9]===s._z)continue;
  equal=false;row[at]=p._x;row[at+1]=p._y;row[at+2]=p._z;row[at+3]=r._x;row[at+4]=r._y;row[at+5]=r._z;row[at+6]=w;row[at+7]=s._x;row[at+8]=s._y;row[at+9]=s._z;
 }
 return equal;
}
const native=Skeleton.prototype.prepare;
if(typeof native==='function')Skeleton.prototype.prepare=function(dontCheckFrameId=false){
 if(!on||this.needInitialSkinMatrix||!(this._numBonesWithLinkedTransformNode>0)||this.onBeforeComputeObservable?.hasObservers())return native.call(this,dontCheckFrameId);
 const render=this.getScene().getRenderId();
 if(!dontCheckFrameId&&this._currentRenderId===render)return;
 const size=this.bones.length*10;let kept=this[KEPT];
 if(!kept||kept.row.length!==size||kept.body!==null&&!holds(this,kept.body))kept=this[KEPT]={row:new Float64Array(size).fill(NaN),palette:null,chip:null,body:null};
 poseSkips.asked++;
 if((kept.body===null?same(this.bones,kept.row):sameJoints(kept.body.nodes,kept.row))&&!this._isDirty&&kept.palette!==null&&kept.palette===this._transformMatrices&&kept.chip===chip(this)){
  if(!dontCheckFrameId)this._currentRenderId=render;
  poseSkips.skipped++;return;
 }
 if(kept.body===null&&kept.palette!==null){const body=adoptSkeleton(this);if(body){body.row.set(kept.row);kept.row=body.row;kept.body=body;}}
 if(kept.body!==null&&makePalette(this,kept.body)){if(!dontCheckFrameId)this._currentRenderId=render;kept.palette=this._transformMatrices;kept.chip=chip(this);return;}
 native.call(this,dontCheckFrameId);
 kept.palette=this._transformMatrices;kept.chip=chip(this);
};

const DONE=Object.freeze({done:true,value:undefined}),END=Object.freeze({next(){return DONE;}});
class Walk{
 constructor(list){this.list=list;this.at=0;this.busy=false;this.step={done:false,value:undefined};}
 next(){
  const step=this.step;
  if(this.at<this.list.length){step.value=this.list[this.at++];return step;}
  this.busy=false;step.value=undefined;return DONE;
 }
 return(){this.busy=false;this.step.value=undefined;return DONE;}
}
const WALK=Symbol('walk'),nativeWalk=Stage?.prototype?.[Symbol.iterator];
if(typeof nativeWalk==='function')Stage.prototype[Symbol.iterator]=function(){
 if(!on)return nativeWalk.call(this);
 if(!this.length)return END;
 let walk=this[WALK];
 if(!walk){walk=new Walk(this);Object.defineProperty(this,WALK,{value:walk,configurable:true});}
 // The same list walked inside its own walk gets a walker of its own.
 else if(walk.busy)walk=new Walk(this);
 walk.at=0;walk.busy=true;return walk;
};
