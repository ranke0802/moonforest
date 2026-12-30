import {Quaternion,Vector3} from '@babylonjs/core';
import {orderPoseNodes,refreshPoseMatrices} from './pose-matrices.js';
import {WOLF_CLIPS} from './wolf-spec.js';
import {lie} from './clip-rows.js';
import {foesOn,markPose} from './calm-foes.js';
import {layWolfDown,risen} from './wolf-lie.js';
// All R8 exported channels are LINEAR TRS or scalar Breath weights. Keep one
// bounded sampler table for the actor life; no native bindings on transitions.
// constant: every key holds the first key's value (two thirds of a wolf clip's channels: bone
// positions and scales). Such a channel needs no key search or interpolation, only its value.
function track(animation){
 const keys=animation.getKeys(),last=Math.max(0,keys.length-2),scalar=typeof keys[0].value==='number',quaternion=animation.targetProperty==='rotationQuaternion';let index=0;
 const out=scalar?null:keys[0].value.clone(),first=keys[0].value;
 let constant=true;for(let i=1;i<keys.length&&constant;i++)constant=scalar?keys[i].value===first:keys[i].value.equals(first);
 return {constant,value:scalar?first:first.clone(),sample(time){
  const f=time*animation.framePerSecond;
  // Normal playback needs only neighbouring keys. A maul repeat, interrupted
  // action or seek can jump across hundreds: never restart a linear scan at0.
  if(f<keys[index].frame||index<last&&f>keys[index+1].frame){
   let steps=0;
   if(f<keys[index].frame){while(index>0&&f<keys[index].frame&&steps++<2)index--;}
   else{while(index<last&&f>keys[index+1].frame&&steps++<2)index++;}
   if(f<keys[index].frame||index<last&&f>keys[index+1].frame){
    let low=0,high=keys.length-1;
    while(low<high){const middle=(low+high)>>>1;if(keys[middle].frame<f)low=middle+1;else high=middle;}
    index=Math.max(0,Math.min(last,low-1));
   }
  }
  const a=keys[index],b=keys[Math.min(keys.length-1,index+1)],t=Math.max(0,Math.min(1,(f-a.frame)/Math.max(1e-9,b.frame-a.frame)));
  if(scalar)return a.value+(b.value-a.value)*t;
  if(quaternion)Quaternion.SlerpToRef(a.value,b.value,t,out);else Vector3.LerpToRef(a.value,b.value,t,out);return out;
 }};
}
// The same clip as rows (2026-12-30). Two thirds of its channels hold one value; the others share one or two rows of times, so the place among the keys is looked for
// once for all of them, by the search above. The numbers of the keys stay where they are (animation-packing.js); the arithmetic is Quaternion.SlerpToRef's and
// Vector3.LerpToRef's in its order, so the joints get the same numbers to the last bit (tests/v04-calm-foes.test.js). What is not plain is done as before (others).
const TURN=0,PLACE=1,SIZE=2,PART={rotationQuaternion:TURN,position:PLACE,scaling:SIZE};
const part=(node,kind)=>kind===TURN?node._rotationQuaternion:kind===PLACE?node._position:node._scaling;
class Times{
 constructor(f,first,count,fps){this.f=f;this.first=first;this.last=Math.max(0,count-2);this.count=count;this.fps=fps;this.index=0;this.part=0;}
 same(at,fps){if(fps!==this.fps||at.keys.length!==this.count)return false;for(let i=0;i<this.count;i++)if(at.f[at.first+i]!==this.f[this.first+i])return false;return true;}
 seek(time){
  const {f,first,last}=this,now=time*this.fps;let index=this.index;
  if(now<f[first+index]||index<last&&now>f[first+index+1]){
   let steps=0;
   if(now<f[first+index]){while(index>0&&now<f[first+index]&&steps++<2)index--;}
   else{while(index<last&&now>f[first+index+1]&&steps++<2)index++;}
   if(now<f[first+index]||index<last&&now>f[first+index+1]){let low=0,high=this.count-1;while(low<high){const middle=(low+high)>>>1;if(f[first+middle]<now)low=middle+1;else high=middle;}index=Math.max(0,Math.min(last,low-1));}
   this.index=index;
  }
  const a=f[first+index];this.part=Math.max(0,Math.min(1,(now-a)/Math.max(1e-9,f[first+index+1]-a)));
 }
}
function flatten(rows,times=[]){
 const still=[],moving=[],others=[];
 for(const c of rows){
  const kind=PART[c.property],node=c.target,plain=kind!==undefined&&typeof node?.computeWorldMatrix==='function'&&!!part(node,kind);
  if(plain&&c.track.constant){still.push(c);continue;}
  const at=plain?lie(c.animation,kind===TURN):null;if(!at||at.keys.length<2){others.push(c);continue;}
  let grid=times.find(t=>t.same(at,c.animation.framePerSecond));if(!grid)times.push(grid=new Times(at.f,at.first,at.keys.length,c.animation.framePerSecond));
  moving.push({c,at,grid});
 }
 const kindOf=c=>PART[c.property];still.sort((p,q)=>kindOf(p)-kindOf(q));moving.sort((p,q)=>times.indexOf(p.grid)-times.indexOf(q.grid)||kindOf(p.c)-kindOf(q.c));
 return {still:still.map(c=>c.target),stillKind:Uint8Array.from(still,kindOf),stillFrom:still.map(c=>c.from),
  value:Float64Array.from(still.flatMap(c=>{const v=c.track.value;return [v._x,v._y,v._z,v._w??0];})),
  node:moving.map(m=>m.c.target),kind:Uint8Array.from(moving,m=>kindOf(m.c)),from:moving.map(m=>m.c.from),v:moving.map(m=>m.at.v),first:Int32Array.from(moving,m=>m.at.first),grid:moving.map(m=>m.grid),times,others};
}
// Quaternion.SlerpToRef(left, right, amount, to) with the numbers at hand.
function slerp(ax,ay,az,aw,bx,by,bz,bw,t,to){
 let n=ax*bx+ay*by+az*bz+aw*bw,p,q,other=false;if(n<0){other=true;n=-n;}
 if(n>.999999){p=1-t;q=other?-t:t;}else{const w=Math.acos(n),s=1/Math.sin(w);p=Math.sin((1-t)*w)*s;q=other?-Math.sin(t*w)*s:Math.sin(t*w)*s;}
 to._x=p*ax+q*bx;to._y=p*ay+q*by;to._z=p*az+q*bz;to._w=p*aw+q*bw;to._isDirty=true;
}
const MID=new Quaternion();
function lay(flat,mix){
 const {still,stillKind,stillFrom,value,node,kind,from,v,first,grid}=flat,whole=mix>=1;
 for(let i=0,a=0;i<still.length;i++,a+=4){
  const k=stillKind[i],to=part(still[i],k);
  if(whole){to._x=value[a];to._y=value[a+1];to._z=value[a+2];if(k===TURN)to._w=value[a+3];to._isDirty=true;continue;}
  const f=stillFrom[i];if(k===TURN){slerp(f._x,f._y,f._z,f._w,value[a],value[a+1],value[a+2],value[a+3],mix,to);continue;}
  to._x=f._x+(value[a]-f._x)*mix;to._y=f._y+(value[a+1]-f._y)*mix;to._z=f._z+(value[a+2]-f._z)*mix;to._isDirty=true;
 }
 for(let i=0;i<node.length;i++){
  const k=kind[i],to=part(node[i],k),keys=v[i],g=grid[i],t=g.part,a=(first[i]+g.index)*4,b=a+4;
  if(k===TURN){
   if(whole){slerp(keys[a],keys[a+1],keys[a+2],keys[a+3],keys[b],keys[b+1],keys[b+2],keys[b+3],t,to);continue;}
   slerp(keys[a],keys[a+1],keys[a+2],keys[a+3],keys[b],keys[b+1],keys[b+2],keys[b+3],t,MID);const f=from[i];slerp(f._x,f._y,f._z,f._w,MID._x,MID._y,MID._z,MID._w,mix,to);continue;
  }
  const ax=keys[a],ay=keys[a+1],az=keys[a+2],x=ax+(keys[b]-ax)*t,y=ay+(keys[b+1]-ay)*t,z=az+(keys[b+2]-az)*t;
  if(whole){to._x=x;to._y=y;to._z=z;}else{const f=from[i];to._x=f._x+(x-f._x)*mix;to._y=f._y+(y-f._y)*mix;to._z=f._z+(z-f._z)*mix;}
  to._isDirty=true;
 }
}
export class WolfAnimator{
 constructor(asset,config){this.asset=asset;this.clips=new Map();this.durations={};this.nodes=orderPoseNodes([...asset.transformNodes,...asset.meshes.filter(mesh=>mesh.getTotalVertices()===0)]);this.current=null;this.actionId=null;this.blend=1;this.samples=0;this.channels=0;this.lieFrom=0;
  // The three lying clips of a known kind have a pose of their own (wolf-lie.js); everything else plays as it is in the file.
  const laid=layWolfDown(asset,config);
  for(const group of asset.animationGroups){group.stop();const fps=group.targetedAnimations[0]?.animation.framePerSecond??60;this.durations[group.name]=(group.to-group.from)/fps;const rows=group.targetedAnimations.map(({target,animation:own})=>{const animation=laid?.get(own)??own,property=animation.targetProperty,value=target[property];this.channels++;return {target,property,animation,track:track(animation),from:typeof value==='number'?value:value.clone()};});this.clips.set(group.name,rows);}
  // flats: the clips that have been played, as rows. later: the pose may wait until alignPose() or somebody asks (calm-foes.js); late: it is waiting.
  // whole: every joint a clip moves is the root or hangs from it, so whoever asks one of them comes by the root.
  this.flats=new Map();this.later=this.late=false;this.whole=false;
  for(const name of Object.values(config.animations))if(!this.clips.has(name))throw Error('늑대 동작 누락: '+name);
  this.root=asset.transformNodes.find(n=>n.name==='root');if(!this.root)throw Error('늑대 루트 누락');
  {const below=new Set([this.root]);for(const node of this.nodes)if(below.has(node.parent))below.add(node);this.whole=[...this.clips.values()].every(rows=>rows.every(c=>typeof c.target.computeWorldMatrix!=='function'||below.has(c.target)));}this.rootPosition=new Vector3();this.rootRotation=Quaternion.Identity();this.transition(WOLF_CLIPS.rest,{clipTime:0,blendDuration:0});this.update(0);
 }
 transition(state,{clipTime=0,actionId=null,blendDuration=.16}={}){if(!this.clips.has(state))throw Error('늑대 동작 누락: '+state);if(state!==this.current||actionId!==this.actionId){if(this.late)this.write();this.lieFrom=this.lieShare();this.current=state;this.actionId=actionId;this.blend=0;this.blendDuration=blendDuration;for(const c of this.clips.get(state)){const v=c.target[c.property];if(typeof v==='number')c.from=v;else c.from.copyFrom(v);}}this.time=clipTime;}
 update(dt){this.blend=this.blendDuration>0?Math.min(1,this.blend+Math.max(0,dt)/this.blendDuration):1;this.samples++;
  if(this.later&&this.whole&&foesOn()){this.late=true;const flat=this.flat();for(let i=0;i<flat.times.length;i++)flat.times[i].seek(this.time);for(let i=0;i<flat.others.length;i++)flat.others[i].track.sample(this.time);return;}
  this.write();
 }
 flat(){
  let flat=this.flats.get(this.current);
  if(flat===undefined){const rows=this.clips.get(this.current);this.flats.set(this.current,flat=flatten(rows));flat.top=flatten(rows.filter(c=>c.target===this.root),flat.times);}
  return flat;
 }
 // The root alone at the present moment: where the body stands in the clip. The rest of the pose stays late.
 writeRoot(){
  const flat=this.flat(),mix=this.blend*this.blend*(3-2*this.blend);for(let i=0;i<flat.times.length;i++)flat.times[i].seek(this.time);lay(flat.top,mix);this.layOthers(flat.top.others,mix);
 }
 // The clip's pose at its present moment, into the joints.
 write(){this.late=false;const mix=this.blend*this.blend*(3-2*this.blend);let rows=this.clips.get(this.current);
  if(foesOn()){const flat=this.flat();for(let i=0;i<flat.times.length;i++)flat.times[i].seek(this.time);lay(flat,mix);rows=flat.others;}
  // Once the cross-fade is over the pose is the clip's own: write the sampled value, with no second
  // interpolation from the previous pose, and a constant channel's value as it is. Measured 2026-11-22
  // (PC, 19 plains monsters): this update was 0.76 ms a frame, more than half of all monster work.
  this.layOthers(rows,mix);
  this.rootPosition.copyFrom(this.root.position);this.rootRotation.copyFrom(this.root.rotationQuaternion);
 }
 layOthers(rows,mix){
  if(mix>=1)for(let i=0;i<rows.length;i++){const c=rows[i],track=c.track,v=track.constant?track.value:track.sample(this.time);if(typeof v==='number')c.target[c.property]=v;else c.target[c.property].copyFrom(v);}
  else for(let i=0;i<rows.length;i++){const c=rows[i],track=c.track,v=track.constant?track.value:track.sample(this.time);if(typeof v==='number')c.target[c.property]=c.from+(v-c.from)*mix;else if(c.property==='rotationQuaternion')Quaternion.SlerpToRef(c.from,v,mix,c.target[c.property]);else Vector3.LerpToRef(c.from,v,mix,c.target[c.property]);}
 }
 // How much of the lying is in the picture: 1 for one that rests, less while it gets up, mixed as the pose is when one clip gives way to another (wolf-lie.js leanWithGround).
 lieShare(){
  const clip=this.current,own=clip===WOLF_CLIPS.rest||clip===WOLF_CLIPS.alert?1:clip===WOLF_CLIPS.rise?1-risen(this.time/this.durations[clip]):0;
  if(this.blend>=1)return own;const mix=this.blend*this.blend*(3-2*this.blend);return this.lieFrom+(own-this.lieFrom)*mix;
 }
 ensurePoseCurrent(){if(foesOn())markPose(this.nodes);else refreshPoseMatrices(this.nodes);}
 resetForReuse(){this.late=this.later=false;this.current=null;this.actionId=null;this.transition(WOLF_CLIPS.rest,{clipTime:0,blendDuration:0});this.update(0);return this;}
 inspectBindingCache(){return {enabled:true,eligible:true,mode:'bounded-authored-sampler',created:0,reused:this.samples,currentBindings:0,channels:this.channels,clips:this.clips.size};}
 dispose(){this.clips.clear();this.flats.clear();}
}
