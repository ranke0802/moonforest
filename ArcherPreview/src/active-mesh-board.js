import {AbstractMesh,InstancedMesh,Mesh,Node,TransformNode} from '@babylonjs/core';
import {fastSwitch} from './fast-switch.js';
import {BIN,ROW} from './same-shape.js';
import {singleWorldCounts,singleWorldOn} from './v03/single-world-fast.js';
import {staticBatchOn,staticBatchStats} from './v03/static-batch-fast.js';

// Which meshes the camera sees, and which stand of a house or tree is drawn how often: Babylon's Scene._evaluateActiveMeshes (9.31) for the maps of the
// game, with what stands still written down once instead of being asked for again on every frame. 2026-12-30.
//
// Babylon walks to every mesh of the map and asks it some twelve questions, though a village has nine hundred still things and the plains two thousand:
// each question is a jump to another place in the memory. Here a still thing is a row of numbers (its sphere, its eight corners, enabled or not), and only
// what the picture shows is touched at all. The result is the same: the same meshes in the same order, the same levels of detail, the same lists of instances
// (tests/v04-active-mesh-board.test.js).
//
// Four kinds of rows:
//  NONE   nothing to do: switched off, or standing in for another mesh far away (it is drawn in that one's name). Told by events.
//  STILL  an instance of the scenery that does not move.
//  USUAL  a mesh of its own (people, animals, the sky, the sources of the scenery): Babylon's steps in Babylon's order, read from the parts of the mesh that are
//         at hand; its place is worked out anew only if it or somebody it hangs from has moved, and that is asked once for all that hang from the same node.
//  PLAIN  whatever is out of the ordinary: Babylon's own steps, call by call.
//
// The lists of instances: Babylon makes an object and an array for every source on every frame (its number of the pass as a key, so V8 keeps a hash table
// for one entry). Here each source keeps one list, written over in place. `version` on `visibleInstances` goes up exactly when the list or the place of
// something in it has changed: who draws may ask it instead of comparing.
//
// How a row stays true: enabled or not by Node._syncParentEnabledState (every way ends there); the place of a still thing by _afterComputeWorldMatrix (every way
// Babylon has to move something), a new box by setBoundingInfo/_updateBoundingInfo, a stand-in by addLODLevel/removeLODLevel; and one in SWEEP of all rows is
// compared with its mesh on every frame. Off: ?fast-view=0 (or ?fast=0).
//
// Whether a still thing is in the picture is not asked of all of them any more. Whoever was asked says how far it is from the nearest edge of the picture that
// could change the answer; the board adds up how far the edges can have come to anything on this map since then (their turn times the greatest distance, and their
// way), and only whom that has reached is asked again. While the lens rests nobody, in a run the few that stand near an edge. It is a bound and no guess: the
// answer is the same in every picture (tests/v04-edge-of-the-picture.test.js). Off: ?fast-edge=0.
const SWEEP=64,NONE=0,STILL=1,PLAIN=2,USUAL=3;
// What the engine's own loop gets when the board has done its work.
export const NOTHING=Object.freeze({data:Object.freeze([]),length:0});
const instances=InstancedMesh.prototype,meshes=Mesh.prototype,every=AbstractMesh.prototype,places=TransformNode.prototype,nodes=Node.prototype;
const nativeInFrustum=instances.isInFrustum,nativeReady=instances.isReady,nativeActivate=instances._activate,nativeAfter=instances._postActivate,nativeEnabled=nodes.isEnabled;
let on=fastSwitch('view',value=>{on=value;});
export const boardOn=()=>on;
export function setActiveMeshBoard(value){on=!!value;}
let edges=0,edge=fastSwitch('edge',value=>{edge=!!value;edges++;});
let compactLive=fastSwitch('floorchunks',value=>{compactLive=value;});
export const compactBoardOn=()=>compactLive;
export function setCompactBoard(value){compactLive=!!value;}

// ---- where a node stands ----
// Node.isSynchronized with the parts of the node at hand. A part that is replaced marks the node, and a marked node that is worked out gets a new number
// (_childUpdateId): then they are fetched again.
// They go with the map (dispose): one that belongs to somebody who lives longer would else still hold the bench of the last map he sat on.
let JOINTS=new WeakMap(),maps=0,rounds=0;
class Joint{
 constructor(node){
  this.node=node;this.round=-1;this.made=-1;this.above=-1;this.position=null;this.scaling=null;this.rotation=null;this.turn=null;this.cache=null;this.parent=null;this.frozen=false;this.odd=false;
  this.native=node.isSynchronized===nodes.isSynchronized&&node._isSynchronized===places._isSynchronized;this.learn();
 }
 learn(){
  const node=this.node,parent=node._parentNode;this.made=node._childUpdateId;this.above=node._parentUpdateId;this.frozen=node._isWorldMatrixFrozen===true;
  if(this.native){this.position=node._position;this.scaling=node._scaling;this.rotation=node._rotation;this.turn=node._rotationQuaternion??null;this.cache=node._cache;this.odd=node._billboardMode!==0||node._infiniteDistance;}
  if(!parent)this.parent=null;else if(this.parent===null||this.parent.node!==parent)this.parent=jointOf(parent);
 }
 // Nothing of its own has changed since it was worked out (TransformNode._isSynchronized).
 get quiet(){const turn=this.turn,cache=this.cache;return !this.odd&&cache.billboardMode===0&&!cache.pivotMatrixUpdated&&!this.position._isDirty&&!this.scaling._isDirty&&!this.rotation._isDirty&&(turn===null||!turn._isDirty);}
 // Neither marked nor behind anybody above it. Once a round for all that hang from it: while the choice is made nothing is moved.
 holds(round){
  if(this.round===round)return true;
  const node=this.node;if(node._isDirty)return false;
  if(!this.native){if(!node.isSynchronized())return false;this.round=round;return true;}
  if(node._childUpdateId!==this.made)this.learn();
  if(!this.quiet||this.parent!==null&&(this.parent.node._childUpdateId!==this.above||!this.parent.holds(round)))return false;
  this.round=round;return true;
 }
}
function jointOf(node){let joint=JOINTS.get(node);if(joint===undefined)JOINTS.set(node,joint=new Joint(node));return joint;}

// ---- the rows ----
class Row{
 constructor(board,mesh){
  this.board=board;this.mesh=mesh;this.index=-1;this.stale=false;this.gone=false;this.record=undefined;this.bin=null;this.joint=null;
  this.data=mesh._nodeDataStorage;this.info=mesh._internalAbstractMeshDataInfo;this.levels=NOTHING.data;this.instances=NOTHING.data;this.sourced=true;
 }
}
// Goes up with every word of a still thing of the map (moved, hidden, switched, taken off the map's list, another level of detail): who has worked something out
// from still things asks it.
export const stillness={count:0};
// Does it tell of itself: a still thing of a map that has a board.
export function tellsOfItself(mesh){const row=mesh[ROW];return row!==undefined&&row.record?.kind===1;}
// A mesh was moved, hidden, switched on or off: its row is looked at anew before the next choice. placed: what is drawn of it is no longer the same.
function told(mesh,placed){
 const row=mesh[ROW];if(row===undefined)return;
 if(row.record?.kind===1)stillness.count++;
 if(placed&&row.bin!==null)row.bin.changed=true;
 if(!row.stale){row.stale=true;row.board.moved.push(row);}
}
function forget(row){if(row.mesh[ROW]===row){row.mesh[ROW]=undefined;if(row.record?.kind===1)stillness.count++;}}
let taught=false;
function teach(){
 if(taught)return;taught=true;
 for(const name of ['_afterComputeWorldMatrix','setBoundingInfo','_updateBoundingInfo']){
  const native=instances[name];
  instances[name]=function(argument){const result=native.call(this,argument);if(this._villageLodOwned===true)told(this,true);return result;};
 }
 const setter=(on,name,say)=>{
  let owner=on;while(owner&&!Object.hasOwn(owner,name))owner=Object.getPrototypeOf(owner);
  const native=Object.getOwnPropertyDescriptor(owner,name);
  Object.defineProperty(on,name,{configurable:true,enumerable:native.enumerable,get:native.get,set(value){native.set.call(this,value);say(this);}});
 };
 for(const name of ['isVisible','layerMask'])setter(instances,name,mesh=>{if(mesh._villageLodOwned===true)told(mesh,false);});
 for(const name of ['billboardMode','infiniteDistance'])setter(places,name,node=>{const joint=JOINTS.get(node);if(joint!==undefined)joint.learn();});
 const sync=nodes._syncParentEnabledState;every._syncParentEnabledState=function(){sync.call(this);const row=this[ROW];if(row===undefined)return;if(row.record===undefined&&this.isEnabled===nativeEnabled){const prev=row.board.kind[row.index],active=this.isEnabled()&&!this.isBlocked;if((prev===NONE)!==active)return;}told(this,false);};
 for(const [name,at] of [['addLODLevel',1],['removeLODLevel',0]]){
  const native=meshes[name];meshes[name]=function(first,second){const result=native.call(this,first,second),level=at===1?second:first;if(level)told(level,false);stillness.count++;return result;};
 }
}

// What is seen of one source (or of one of its levels) by the camera. `shown` stands where Babylon keeps its throwaway object: no pass has a list under its
// own number there, so Babylon falls back to the default one, 'seen'.
class Bin{
 constructor(mesh,source){
  this.mesh=mesh;this.source=source;this.list=[];this.count=0;this.round=-1;this.good=false;this.engine=false;this.shared=false;this.changed=false;this.sign=1;this.flag=-1;this.storage=null;
  this.own=mesh._instanceDataStorage;this.note=mesh._internalMeshDataInfo;this.data=mesh._nodeDataStorage;this.info=mesh._internalAbstractMeshDataInfo;this.sourceData=source._nodeDataStorage;this.sourceInfo=source._internalAbstractMeshDataInfo;
  this.usual=source.isReady===meshes.isReady;
  this.shown={defaultRenderId:'seen',selfDefaultRenderId:-1,intermediateDefaultRenderId:-1,seen:this.list,version:1};
 }
 // Once a round, before the first of its things: what Babylon asks of every single one but what is the same for all of one source. False: not by this list.
 open(round,id,pass){
  const lod=this.mesh,own=this.own;this.round=round;this.count=0;this.engine=false;
  if(this.data._isDisposed||!(this.usual?this.sourceData._isReady:this.source.isReady(false,true))||!(this.sourceInfo._visibility>0))return this.good=false;
  this.engine=true;
  if(this.shared||own.useMonoDataStorageRenderPass!==false||own.isFrozen||lod._billboardMode!==0)return this.good=false;
  const storage=own.renderPasses[pass]??lod._getInstanceDataStorage(),note=this.note,there=storage.visibleInstances;
  // Somebody of another kind has already been put on this source's list in this round: then all of them go there.
  if(note._preActivateId===id&&there!==null&&there!==undefined&&there!==this.shown)return this.good=false;
  this.engine=false;const world=(lod._masterMesh??lod)._worldMatrix;
  if(this.flag!==world.updateFlag){this.flag=world.updateFlag;this.sign=lod._getWorldMatrixDeterminant()>=0?1:0;}
  note._preActivateId=id;storage.visibleInstances=this.shown;this.storage=storage;
  return this.good=true;
 }
}

export class ActiveMeshBoard{
 // candidates: the VillageActiveCandidates of this map (who is a still thing, who an empty root, which level is held).
 constructor(scene,candidates){
  this.scene=scene;this.candidates=candidates;this.dirty=true;this.moved=[];this.count=0;this.at=0;this.inside=false;this.disposed=false;this.known=null;this.map=maps;
  this.rows=[];this.used=[];this.before=[];this.opened=0;this.extra=0;this.planes=new Float64Array(24);this.room(0);
  this.liveIdx=new Int32Array(0);this.liveCount=0;this.liveDirty=true;
  // way: how far the edges can have come up to now; last: the planes of the last choice; reach: how far from the middle of the map the farthest still thing reaches.
  this.way=0;this.last=new Float64Array(24);this.fresh=true;this.edges=edges;this.reach=0;
  this.stats={rows:0,seen:0,builds:0,read:0,reread:0,mismatches:0,frames:0,edge:0};
  teach();
  const board=this,own=Object.hasOwn(scene,'_evaluateActiveMeshes')?scene._evaluateActiveMeshes:null,native=scene._evaluateActiveMeshes;
  this.evaluate=function(){if(!on||board.disposed)return native.call(this);board.inside=true;try{return native.call(this);}finally{board.inside=false;}};
  this.evaluate.board=this;scene._evaluateActiveMeshes=this.evaluate;
  this.restore=()=>{if(scene._evaluateActiveMeshes===this.evaluate){if(own)scene._evaluateActiveMeshes=own;else delete scene._evaluateActiveMeshes;}};
 }
 // kind; bit 1 of plus: not mirrored, bit 2: the sphere alone decides; sphere: middle and radius; corners: the eight of the box; until: the frame its level of
 // detail is chosen again; vertices and layer as Babylon asks them. state: 0 out of the picture, 1 only its ball is in it, 2 in it; due: the way at which that has to be asked again (-1: now).
 room(size){
  const before=this.kind===undefined?null:[this.kind,this.plus,this.until,this.vertices,this.layer,this.sphere,this.corners,this.state,this.due];
  this.kind=new Uint8Array(size);this.plus=new Uint8Array(size);this.until=new Int32Array(size);this.vertices=new Int32Array(size);this.layer=new Int32Array(size);this.sphere=new Float64Array(size*4);this.corners=new Float64Array(size*24);this.state=new Uint8Array(size);this.due=new Float64Array(size);
  if(before!==null&&size>0)[this.kind,this.plus,this.until,this.vertices,this.layer,this.sphere,this.corners,this.state,this.due].forEach((to,k)=>to.set(before[k]));
 }
 // Only in the choice itself, only for one camera with this map's own way to pick a level, and nothing frozen.
 get fits(){
  const scene=this.scene,camera=scene.activeCamera;
  return this.inside&&on&&!this.disposed&&camera!==null&&camera!==undefined&&!(scene.activeCameras?.length>1)&&!scene.frameGraph&&!scene._skipFrustumClipping&&!!scene._frustumPlanes&&
   !!this.candidates.lodSelector&&scene.customLODSelector===this.candidates.lodSelector;
 }
 // Meshes came or went: the rows close up, only the new ones are read. The engine keeps the order (a new mesh is the last one); any other order: all anew.
 arrange(){
  const list=this.scene.meshes,n=list.length,rows=this.rows,old=this.count;let from=0,start=0,shift=0;
  this.dirty=false;if(this.kind.length<n)this.room(Math.ceil(n*1.25)+16);
  const close=end=>{if(shift>0&&end>start)for(const [table,step] of [[this.kind,1],[this.plus,1],[this.until,1],[this.vertices,1],[this.layer,1],[this.sphere,4],[this.corners,24],[this.state,1],[this.due,1]])table.copyWithin((start-shift)*step,start*step,end*step);};
  let to=0;
  for(;to<n&&from<old;to++){
   const mesh=list[to];
   while(from<old&&rows[from].mesh!==mesh&&rows[from].gone){close(from);forget(rows[from]);from++;start=from;shift=from-to;}
   if(from===old)break;
   const row=rows[from];if(row.mesh!==mesh)return this.build();
   row.gone=false;if(from!==to){rows[to]=row;row.index=to;}
   from++;
  }
  close(from);
  while(from<old){const row=rows[from++];if(!row.gone)return this.build();forget(row);}
  for(;to<n;to++)this.enter(list[to],to);
  rows.length=n;this.count=n;this.stats.rows=n;this.liveDirty=true;
 }
 build(){
  const list=this.scene.meshes,n=list.length;this.dirty=false;this.reach=0;
  for(let i=0;i<this.count;i++)forget(this.rows[i]);
  if(this.kind.length<n)this.room(Math.ceil(n*1.25)+16);
  for(let i=0;i<n;i++)this.enter(list[i],i);
  this.rows.length=n;this.count=n;this.moved.length=0;this.stats.builds++;this.stats.rows=n;this.liveDirty=true;
 }
 enter(mesh,i){const row=mesh[ROW]=new Row(this,mesh);row.index=i;this.rows[i]=row;this.read(row);this.stats.read++;}
 // Which kind of row a mesh is.
 kindOf(mesh,record){
  if(mesh.isEnabled!==nativeEnabled)return PLAIN;
  if(!mesh.isEnabled()||mesh.isBlocked)return NONE;
  if(record!==undefined){
   if(record.kind===2&&this.candidates.isEmptyRoot(mesh))return NONE;
   if(record.kind===1){
    if(!mesh.inheritVisibility&&!mesh.isVisible)return NONE;
    if(singleWorldOn()&&mesh.layerMask===0){singleWorldCounts.boardLayerZero++;return NONE;}
    return this.plainStill(mesh)?STILL:PLAIN;
   }
  }
  if(staticBatchOn()&&(mesh.name==='__root__'||mesh.name.endsWith('-__root__'))&&!mesh.isAnInstance&&mesh.getTotalVertices()===0&&mesh.instances.length===0&&!mesh.hasThinInstances&&mesh._internalMeshDataInfo._LODLevels.length===0&&!mesh.actionManager&&!mesh._edgesRenderer&&!mesh.renderOutline&&!mesh.renderOverlay){staticBatchStats.emptyRootsSkipped++;return NONE;}
  return !mesh.isAnInstance&&mesh.isReady===meshes.isReady&&mesh.delayLoadState===0&&mesh.getLOD===meshes.getLOD&&mesh._preActivate===meshes._preActivate&&mesh._activate===every._activate&&mesh._postActivate===meshes._postActivate&&!mesh.edgesShareWithInstances&&
   mesh.computeWorldMatrix===places.computeWorldMatrix&&mesh.isSynchronized===nodes.isSynchronized&&mesh._isSynchronized===places._isSynchronized&&!mesh.actionManager?USUAL:PLAIN;
 }
 plainStill(mesh){
  return mesh.isWorldMatrixFrozen&&!mesh._isDirty&&mesh.isInFrustum===nativeInFrustum&&mesh.isReady===nativeReady&&mesh._activate===nativeActivate&&mesh._postActivate===nativeAfter&&!mesh.alwaysSelectAsActiveMesh&&!mesh.actionManager&&!mesh._edgesRenderer&&!mesh.inheritVisibility&&
   !mesh._sourceMesh.edgesShareWithInstances&&!mesh.scaling.hasAZeroComponent&&(mesh.cullingStrategy===0||mesh.cullingStrategy===1);
 }
 // How many of each kind there are (the performance record, the tests).
 get kinds(){const n=[0,0,0,0];for(let i=0;i<this.count;i++)n[this.kind[i]]++;return {none:n[NONE],still:n[STILL],plain:n[PLAIN],usual:n[USUAL]};}
 // One mesh, read into its row.
 read(row){
  const mesh=row.mesh,i=row.index,record=row.record=this.candidates.tracked.get(mesh),kind=this.kindOf(mesh,record);
  row.bin=null;this.until[i]=-1;this.due[i]=-1;
  if(kind===STILL){
   const box=mesh.getBoundingInfo(),ball=box.boundingSphere,c=ball.centerWorld,o=i*4,S=this.sphere,C=this.corners,v=box.boundingBox.vectorsWorld;
   S[o]=c._x;S[o+1]=c._y;S[o+2]=c._z;S[o+3]=ball.radiusWorld;this.plus[i]=(mesh._getWorldMatrixDeterminant()>=0?1:0)|(mesh.cullingStrategy===1?2:0);this.layer[i]=mesh.layerMask;
   let far=c._x*c._x+c._y*c._y+c._z*c._z;for(let k=0,q=i*24;k<8;k++,q+=3){const p=v[k];C[q]=p._x;C[q+1]=p._y;C[q+2]=p._z;far=Math.max(far,p._x*p._x+p._y*p._y+p._z*p._z);}
   far=Math.sqrt(far);if(!(far<=this.reach))this.reach=far;
  }else if(kind===USUAL){row.joint??=jointOf(mesh);row.levels=mesh._internalMeshDataInfo._LODLevels;row.instances=mesh.instances;row.sourced=true;this.vertices[i]=mesh.getTotalVertices();}
  // getBoundingInfo above may have brought the box up to date and so told of itself.
  row.stale=false;if(this.kind[i]!==kind)this.liveDirty=true;this.kind[i]=kind;
 }
 rebuildLive(){
  const n=this.count,kind=this.kind;
  if(this.liveIdx.length<n)this.liveIdx=new Int32Array(Math.ceil(n*1.25)+16);
  const out=this.liveIdx;let c=0;
  for(let i=0;i<n;i++)if(kind[i]!==NONE)out[c++]=i;
  this.liveCount=c;this.liveDirty=false;
 }
 // Rows whose mesh told of itself.
 reread(){
  const moved=this.moved;
  for(let k=0;k<moved.length;k++){const row=moved[k];if(row.mesh[ROW]===row&&this.rows[row.index]===row){this.read(row);this.stats.reread++;}else row.stale=false;}
  moved.length=0;
 }
 // This map's list took a mesh in, or let it go (village-active-candidates.js).
 touch(mesh){told(mesh,true);}
 left(mesh){const row=mesh[ROW];if(row!==undefined&&row.board===this)row.gone=true;this.dirty=true;}
 // A few rows a frame against their meshes, round and round: a change that came by no known way is seen within a second.
 sweep(){
  const n=this.count;if(n===0)return;
  for(let k=Math.ceil(n/SWEEP);k>0;k--){
   const i=this.at<n?this.at:0;this.at=i+1;
   const row=this.rows[i],mesh=row.mesh,kind=this.kind[i];let same=this.kindOf(mesh,row.record)===kind;
   if(same&&kind===USUAL)this.vertices[i]=mesh.getTotalVertices();
   else if(same&&kind===STILL){const ball=mesh._boundingInfo?.boundingSphere,c=ball?.centerWorld,o=i*4,S=this.sphere;same=c!==undefined&&this.layer[i]===mesh.layerMask&&c._x===S[o]&&c._y===S[o+1]&&c._z===S[o+2]&&ball.radiusWorld===S[o+3]&&!mesh._boundingInfoIsDirty;}
   if(!same){if(row.bin!==null)row.bin.changed=true;this.read(row);this.stats.mismatches++;}
  }
 }
 // ---- the choice ----
 // In place of the loop of Scene._evaluateActiveMeshes; the engine goes on with an empty list.
 run(){
  const scene=this.scene,camera=scene.activeCamera,frame=scene._frameId,id=scene._renderId,mask=camera.layerMask,planes=scene._frustumPlanes,P=this.planes,selector=scene.customLODSelector,pass=scene._engine.currentRenderPassId;
  const all=scene.meshes;if(this.map!==maps){this.map=maps;this.build();}
  if(this.dirty||all.length!==this.count||this.count!==0&&all[this.count-1]!==this.rows[this.count-1].mesh)this.arrange();
  if(this.moved.length!==0)this.reread();
  if(this.known!==camera){this.known=camera;this.until.fill(-1);this.fresh=true;}
  this.sweep();
  for(let p=0,o=0;p<6;p++,o+=4){const plane=planes[p],n=plane.normal;P[o]=n._x;P[o+1]=n._y;P[o+2]=n._z;P[o+3]=plane.d;}
  const a0=P[0],a1=P[1],a2=P[2],a3=P[3],b0=P[4],b1=P[5],b2=P[6],b3=P[7],c0=P[8],c1=P[9],c2=P[10],c3=P[11],d0=P[12],d1=P[13],d2=P[14],d3=P[15],e0=P[16],e1=P[17],e2=P[18],e3=P[19],f0=P[20],f1=P[21],f2=P[22],f3=P[23];
  if(edge)this.go(camera.globalPosition);
  const near=edge,way=this.way,due=this.due,state=this.state,kind=this.kind,S=this.sphere,plus=this.plus,until=this.until,rows=this.rows,n=this.count,pre=scene._preActiveMeshStage,active=scene._activeMeshes,actives=camera._activeMeshes;
  const useCompact=compactLive;
  if(useCompact&&this.liveDirty)this.rebuildLive();
  const liveIdx=this.liveIdx,loopEnd=useCompact?this.liveCount:n;
  const round=++rounds;this.opened=0;this.extra=0;let vertices=0,asked=0;
  for(let li=0;li<loopEnd;li++){
   const i=useCompact?liveIdx[li]:li,what=kind[i];if(what===NONE)continue;
   if(what===STILL){
    if(near){if(way>=due[i])this.ask(i);if(state[i]===0)continue;}
    else{const o=i*4,x=S[o],y=S[o+1],z=S[o+2],r=-S[o+3];
    // BoundingSphere.isInFrustum
    if(a0*x+a1*y+a2*z+a3<=r||b0*x+b1*y+b2*z+b3<=r||c0*x+c1*y+c2*z+c3<=r||d0*x+d1*y+d2*z+d3<=r||e0*x+e1*y+e2*z+e3<=r||f0*x+f1*y+f2*z+f3<=r)continue;}
    asked++;
    const row=rows[i];let bin=row.bin;
    if(bin===null||frame>=until[i]||bin.round!==round||!bin.good||(plus[i]&1)!==bin.sign){bin=this.choose(row,scene,camera,selector,frame,id,round,pass);if(bin===null)continue;}
    vertices+=this.vertices[i];
    if((this.layer[i]&mask)===0||(near?state[i]===1:(plus[i]&2)===0&&!this.box(i)))continue;
    const mesh=row.mesh;active.push(mesh);actives.push(mesh);
    if(pre.length!==0)for(let k=0;k<pre.length;k++)pre[k].action(mesh);
    const list=bin.list,at=bin.count++;if(list[at]!==mesh){list[at]=mesh;bin.changed=true;}
    if(at===0){const info=bin.info;if(!info._isActive){info._onlyForInstances=true;info._isActive=true;scene._activeMesh(mesh,bin.mesh);}}
    continue;
   }
   if(what===USUAL){
    const row=rows[i],mesh=row.mesh,data=row.data,info=row.info,joint=row.joint;asked++;vertices+=this.vertices[i];
    if(!data._isReady)continue;
    const marked=mesh._isDirty;if(marked||mesh._childUpdateId!==joint.made)joint.learn();
    const size=joint.scaling;if(size._x*size._y*size._z===0)continue;
    // AbstractMesh.computeWorldMatrix
    if(joint.frozen){if(marked)mesh.computeWorldMatrix();}
    else{const above=joint.parent;if(!marked&&joint.quiet&&(above===null||above.node._childUpdateId===joint.above&&above.holds(round)))mesh._currentRenderId=id;else mesh.computeWorldMatrix();}
    let drawn=mesh;
    if(row.levels.length!==0||mesh.metadata?.oneInk!==undefined){drawn=selector(mesh,camera);if(drawn===undefined||drawn===null)continue;if(drawn!==mesh&&drawn._billboardMode!==0)drawn.computeWorldMatrix();}
    // The list of its instances starts anew; without any there is none.
    const sourced=row.instances.length!==0;if(sourced||row.sourced){row.sourced=sourced;mesh._preActivate();}
    if(!(info._visibility>0)||(info._layerMask&mask)===0||!(data._inheritVisibility?mesh.isVisible:data._isVisible)||!mesh.alwaysSelectAsActiveMesh&&!sees(mesh,planes,round))continue;
    active.push(mesh);actives.push(mesh);
    if(drawn!==mesh)drawn._activate(id,false);
    if(pre.length!==0)for(let k=0;k<pre.length;k++)pre[k].action(mesh);
    const own=drawn===mesh?info:drawn._internalAbstractMeshDataInfo;own._onlyForInstances=false;own._isActive=true;scene._activeMesh(mesh,drawn);
    continue;
   }
   // Everything else, as Babylon does it.
   const mesh=rows[i].mesh;if(!mesh.isEnabled())continue;
   asked++;
   if(mesh.isBlocked)continue;
   vertices+=mesh.getTotalVertices();
   if(!mesh.isReady()||mesh.scaling.hasAZeroComponent)continue;
   mesh.computeWorldMatrix();
   if(mesh.actionManager&&mesh.actionManager.hasSpecificTriggers2(12,13))scene._meshesForIntersections.pushNoDuplicate(mesh);
   const drawn=selector(mesh,camera);
   if(drawn===undefined||drawn===null)continue;
   if(drawn!==mesh&&drawn.billboardMode!==0)drawn.computeWorldMatrix();
   // One of another kind on a list of ours: that list is handed over first.
   if(mesh.isAnInstance){const bin=drawn[BIN];if(bin!==undefined&&bin.round===round&&bin.good)this.handOver(bin,id);}
   this.engines(mesh,drawn,scene,camera,id);
  }
  this.finish(round);
  scene._totalVertices.addCount(vertices+this.extra,false);
  const stats=this.stats,shown=this.candidates.stats;stats.seen=active.length;stats.frames++;shown.scanned=n;shown.submitted=asked;shown.skipped=n-asked;
 }
 // The second half of Babylon's round for one mesh: is it seen, and onto which list.
 engines(mesh,drawn,scene,camera,id){
  mesh._preActivate();
  if(!mesh.isVisible||!(mesh.visibility>0)||(mesh.layerMask&camera.layerMask)===0||!mesh.alwaysSelectAsActiveMesh&&!mesh.isInFrustum(scene._frustumPlanes))return;
  scene._activeMeshes.push(mesh);camera._activeMeshes.push(mesh);
  if(drawn!==mesh)drawn._activate(id,false);
  const pre=scene._preActiveMeshStage;for(let k=0;k<pre.length;k++)pre[k].action(mesh);
  if(mesh._activate(id,false)){
   if(!mesh.isAnInstance)drawn._internalAbstractMeshDataInfo._onlyForInstances=false;
   else if(mesh._internalAbstractMeshDataInfo._actAsRegularMesh)drawn=mesh;
   drawn._internalAbstractMeshDataInfo._isActive=true;scene._activeMesh(mesh,drawn);
  }
  mesh._postActivate();
 }
 // A still thing whose level of detail is due, or whose source has not been asked in this round: the list it belongs on, or null if it is done with
 // (not ready, nothing to draw at this distance, or put on Babylon's own list).
 choose(row,scene,camera,selector,frame,id,round,pass){
  const mesh=row.mesh,i=row.index,source=mesh._sourceMesh;let bin=row.bin;
  if(bin===null||frame>=this.until[i]||bin.data._isDisposed){
   const vertices=this.vertices[i]=source.getTotalVertices();row.bin=null;
   if(!source.isReady(false,true)){this.extra+=vertices;return null;}
   const lod=selector(mesh,camera);
   if(lod===undefined||lod===null){this.extra+=vertices;return null;}
   this.until[i]=mesh._villageLodUntil;bin=row.bin=binOf(lod,source);
  }
  if(bin.round!==round&&bin.open(round,id,pass))this.used[this.opened++]=bin;
  if(bin.good&&(this.plus[i]&1)===bin.sign)return bin;
  this.extra+=this.vertices[i];
  // A mirrored one is drawn by itself; a source without a store for each pass shares it with the shadows: Babylon's own way.
  if(bin.good||bin.engine){mesh._currentLOD=bin.mesh;this.engines(mesh,bin.mesh,scene,camera,id);}
  return null;
 }
 // How far the six planes can have come to any still thing since the last choice. eye: any place will do, the nearer to the lens the closer the bound: a plane that turns about the lens has no way there, and its turn counts with the
 // distance from there. For a thing at c: |(n'-n)(c-eye) + (n' eye + d') - (n eye + d)|.
 go(eye){
  const P=this.planes,L=this.last,x=eye._x,y=eye._y,z=eye._z;
  if(this.fresh||this.edges!==edges){this.fresh=false;this.edges=edges;this.way=0;this.due.fill(-1);L.set(P);return;}
  const reach=this.reach+Math.sqrt(x*x+y*y+z*z);let most=0;
  for(let o=0;o<24;o+=4){const a=P[o]-L[o],b=P[o+1]-L[o+1],c=P[o+2]-L[o+2],d=P[o+3]-L[o+3],far=Math.sqrt(a*a+b*b+c*c)*reach+Math.abs(a*x+b*y+c*z+d);if(far>most||far!==far)most=far;L[o]=P[o];L[o+1]=P[o+1];L[o+2]=P[o+2];L[o+3]=P[o+3];}
  this.way+=most;if(!(this.way<1e6)){this.way=Infinity;this.fresh=true;}   // (a lens out of its senses, or after hours: everybody now, and from the beginning next time)
 }
 // One still thing: is it in the picture (as the round below asks it: its ball, then its box), and how far may the edges come before that can be otherwise.
 ask(i){
  const P=this.planes,S=this.sphere,o=i*4,x=S[o],y=S[o+1],z=S[o+2],r=-S[o+3];let inner=Infinity,outer=-1;this.stats.edge++;
  for(let p=0;p<24;p+=4){const v=P[p]*x+P[p+1]*y+P[p+2]*z+P[p+3];if(v<=r){if(r-v>outer)outer=r-v;}else if(v-r<inner)inner=v-r;}
  if(outer>=0){this.state[i]=0;this.due[i]=this.way+outer-1e-6;return;}
  let on=2;
  if((this.plus[i]&2)===0){
   const C=this.corners,from=i*24,to=from+24;let out=-1,least=Infinity;
   for(let p=0;p<24;p+=4){const a=P[p],b=P[p+1],c=P[p+2],d=P[p+3];let best=-Infinity;for(let q=from;q<to;q+=3){const v=a*C[q]+b*C[q+1]+c*C[q+2]+d;if(v>best)best=v;}if(best>=0){if(best<least)least=best;}else if(-best>out)out=-best;}
   if(out>=0){on=1;inner=Math.min(inner,out);}else inner=Math.min(inner,least);
  }
  this.state[i]=on;this.due[i]=this.way+inner-1e-6;
 }
 // BoundingBox.IsInFrustum: one corner on the inner side of every plane.
 box(i){
  const C=this.corners,P=this.planes,from=i*24,to=from+24;
  for(let o=0;o<24;o+=4){
   const x=P[o],y=P[o+1],z=P[o+2],d=P[o+3];let q=from;
   while(q<to&&!(x*C[q]+y*C[q+1]+z*C[q+2]+d>=0))q+=3;
   if(q===to)return false;
  }
  return true;
 }
 // The lists come to their end; one that nobody is on any more is taken away.
 finish(round){
  const used=this.used,before=this.before,count=this.opened;
  for(let k=0;k<count;k++){
   const bin=used[k];if(!bin.good)continue;
   if(bin.list.length!==bin.count){bin.list.length=bin.count;bin.changed=true;}
   if(bin.changed){bin.changed=false;bin.shown.version++;}
  }
  for(let k=0;k<before.length;k++){
   const bin=before[k];if(bin.round===round&&bin.good)continue;
   if(bin.storage!==null&&bin.storage.visibleInstances===bin.shown)bin.storage.visibleInstances=null;
   bin.list.length=0;bin.changed=true;bin.storage=null;
  }
  used.length=count;this.used=before;this.before=used;
 }
 handOver(bin,id){
  bin.good=false;bin.engine=true;bin.storage.visibleInstances=null;const mesh=bin.mesh,list=bin.list,n=bin.count;
  for(let k=0;k<n;k++)mesh._registerInstanceForRenderId(list[k],id);
  bin.list.length=0;bin.changed=true;bin.storage=null;
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;this.restore();JOINTS=new WeakMap();maps++;
  for(const row of this.rows)forget(row);
  for(const bin of this.before){if(bin.storage?.visibleInstances===bin.shown)bin.storage.visibleInstances=null;bin.list.length=0;bin.storage=null;}
  this.rows.length=this.used.length=this.before.length=this.moved.length=0;this.count=0;this.known=null;this.candidates=null;this.kind=undefined;this.room(0);
 }
}
// Is it in the picture. The meshes of one body that decide by the whole figure (`round` on their isInFrustum: mourning-camera-culling.js, v03/cast-lighter.js)
// get one answer a round.
function sees(mesh,planes,round){
 const once=mesh.isInFrustum.round;if(once===undefined)return mesh.isInFrustum(planes);
 if(once.at!==round){once.at=round;once.seen=mesh.isInFrustum(planes);}
 return once.seen;
}
// The list of a source or of one of its levels: one for as long as it lives. A level that two sources share (Babylon does not allow it) stays Babylon's.
function binOf(mesh,source){const bin=mesh[BIN];if(bin===undefined)return mesh[BIN]=new Bin(mesh,source);if(bin.source!==source)bin.shared=true;return bin;}
