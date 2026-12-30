import {Skeleton} from '@babylonjs/core/Bones/skeleton.js';
import {Buffer,VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Geometry} from '@babylonjs/core/Meshes/geometry.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {SubMesh} from '@babylonjs/core/Meshes/subMesh.js';
import {fastSwitch} from '../fast-switch.js';
import {staticShadowCasters} from '../static-shadow-cache.js';
import {shadowFadeAttribute} from '../village-shadow-fade.js';
import {atOnce} from './in-turn.js';

// A figure is one body in the shadow map (0.4, 2026-12-30).
//
// In the picture a figure comes in parts, one for each paint: head, body, hair. A shadow has no paint, and parts that hang on the same bones from the same place are
// bent by the very same numbers. So in the shadow map they are drawn as one: the triangles each of them has there (its lighter copy, cast-lighter.js), one after the
// other, over a list of corners that holds only what these triangles use. The corners are copied byte for byte, so every triangle falls on the same points as
// before; what is saved is a draw for each further part, and the graphics chip no longer picks a few thousand corners out of forty thousand.
// Two things may differ between parts: a head often needs three bones a corner and its body four (then the fourth weight is nought, and four are drawn), and one may
// keep its normals as bytes, the other as floats (then both are floats here, with the value the chip makes of a byte).
//
// What a figure carries (sword, sheath, shield, belts) hangs on joints of its own, and each thing goes its own way. It is one body here all the same: every corner says which
// thing it belongs to, just as the corner of a skin says which bone holds it, and the "bones" are the places of the things themselves, read when the map is drawn. So it does not matter what
// they hang from: the sword goes from the hand into the sheath, the shield onto her back. (Once its place and nought times three others is its place, to the last digit.)
//
// One body stands in for a part only while that part would be drawn as it was when it was joined: there, whole, opaque, with the same bones and corners, and on the map's list.
// Of parts that share a place that has to be so for all of them, otherwise every one is drawn by itself, in the same picture; a thing carried is set down far outside of the light and goes
// the usual way alone. Whoever of them is asked for first brings the body, the others then bring nothing.
// Lifetime: with the copies it is made of; dispose() before them. Off: ?fast-oneshade=0 for the skins, ?fast-carried=0 for what is carried (or ?fast=0).
let on=fastSwitch('oneshade',value=>{on=value;}),things=fastSwitch('carried',value=>{things=value;});
export const oneShadeOn=()=>on;
export function setOneShade(value){on=!!value;}
export function setCarried(value){things=!!value;}

const KINDS=['position','normal','matricesIndices','matricesWeights','matricesIndicesExtra','matricesWeightsExtra'],CARRIED=['position','normal'],WIDE={5120:1,5121:1,5122:2,5123:2,5124:4,5125:4,5126:4};
const isInk=mesh=>mesh.metadata?.moonforestOutline===true;
// Neither clear nor cut out of a picture, and nothing of its own in the shadow map (its own program, the old laboratory of the cave).
const opaque=mesh=>{const paint=mesh.material;return !!paint&&!paint.shadowDepthWrapper&&!paint.metadata?.caveLegacyLaboratoryClip&&!paint.needAlphaBlendingForMesh(mesh)&&!paint.needAlphaTestingForMesh(mesh);};
// Its shadow is not one that comes or goes (village-shadow-fade.js).
const full=mesh=>(mesh.instancedBuffers?.[shadowFadeAttribute]??1)>=.999;
// What stands still for good is drawn into a map of its own, once (static-shadow-cache.js): it cannot go with somebody who moves.
const plain=mesh=>!!mesh.geometry&&!mesh.isDisposed()&&!staticShadowCasters.has(mesh)&&!mesh.isAnInstance&&mesh.subMeshes?.length===1&&!mesh.morphTargetManager&&!mesh.hasThinInstances&&!mesh.instances?.length&&!mesh.bakedVertexAnimationManager;
// Two parts of a skin stand on one place, whatever nodes they hang from, if all sixteen numbers of it are the same.
const together=(mesh,other)=>{const a=mesh.getWorldMatrix().m,b=other.getWorldMatrix().m;for(let i=0;i<16;i++)if(a[i]!==b[i])return false;return true;};
// The triangles a part has in the shadow map: its lighter copy, or itself. A shape that keeps several lists in one buffer says which is the whole one (getIndices of its own, hero-net.js).
const listOf=mesh=>(mesh.metadata?.shadowStandIn??mesh).geometry?.getIndices()??null;
const wholeRange=mesh=>{const part=mesh.subMeshes[0];return part.indexStart===0&&part.indexCount===mesh.getTotalIndices()||mesh.geometry.getIndices!==Geometry.prototype.getIndices;};
// The kinds of numbers its corners have, or null: some are written anew while the game runs, or are not at hand.
function cornersOf(geometry,kinds,words){
 for(const kind of kinds){
  const vertices=geometry.getVertexBuffer(kind);if(!vertices){if(kind.endsWith('Extra')){words.push('-');continue;}return null;}
  if(vertices.isUpdatable()||vertices.getIsInstanced()||!vertices.getData()||!WIDE[vertices.type])return null;
  words.push(vertices.getSize());
 }
 return words;
}

/** What a part has to share with the others; null: it stays by itself. */
function kindOf(mesh){
 const {geometry,skeleton,material}=mesh;
 if(!skeleton||!plain(mesh)||isInk(mesh)||!mesh.computeBonesUsingShaders||!opaque(mesh)||!(mesh.metadata?.shadowStandIn||wholeRange(mesh)))return null;
 return cornersOf(geometry,KINDS,[skeleton.uniqueId,mesh.numBoneInfluencers>4,material.backFaceCulling,material.cullBackFaces,material.sideOrientation??mesh.sideOrientation,mesh.sideOrientation,mesh.renderingGroupId,...mesh.computeWorldMatrix(true).m])?.join()??null;
}
/** The same for what is carried: only which sides of it are drawn. */
function carriedKind(mesh){
 const {geometry,material}=mesh;
 if(mesh.skeleton||!plain(mesh)||isInk(mesh)||mesh._masterMesh||mesh.billboardMode!==0||mesh.infiniteDistance||!opaque(mesh)||!(mesh.metadata?.shadowStandIn||wholeRange(mesh))||mesh._getWorldMatrixDeterminant()<0&&material.backFaceCulling)return null;
 return cornersOf(geometry,CARRIED,[material.backFaceCulling,material.backFaceCulling&&material.cullBackFaces,material.backFaceCulling?material.sideOrientation??mesh.sideOrientation:'',mesh.renderingGroupId])?.join()??null;
}
const sideOf=mesh=>mesh.material.sideOrientation??mesh.sideOrientation;
const partOf=(mesh,kinds)=>{const {geometry,material}=mesh;return {mesh,copy:mesh.metadata?.shadowStandIn??null,indices:listOf(mesh),skeleton:mesh.skeleton??null,bones:mesh.numBoneInfluencers,geometry,material,cull:material.backFaceCulling,back:material.cullBackFaces,side:sideOf(mesh),buffers:kinds.map(k=>geometry._vertexBuffers[k])};};
const bytesOf=data=>data instanceof ArrayBuffer?new Uint8Array(data):ArrayBuffer.isView(data)?new Uint8Array(data.buffer,data.byteOffset,data.byteLength):new Uint8Array(Float32Array.from(data).buffer);

// One number of a corner as the graphics chip reads it.
const FLOAT=5126,BYTE=5121,READ={5120:v=>v.getInt8.bind(v),5121:v=>v.getUint8.bind(v),5122:v=>v.getInt16.bind(v),5123:v=>v.getUint16.bind(v),5124:v=>v.getInt32.bind(v),5125:v=>v.getUint32.bind(v),5126:v=>v.getFloat32.bind(v)},MOST={5120:127,5121:255,5122:32767,5123:65535};
export function readerOf(vertices){
 const bytes=bytesOf(vertices.getData()),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),read=READ[vertices.type](view),wide=WIDE[vertices.type],most=vertices.normalized?MOST[vertices.type]??0:0,{byteOffset,byteStride}=vertices;
 return (corner,k)=>{const value=read(byteOffset+corner*byteStride+k*wide,true);return most?Math.max(-1,value/most):value;};
}

/**
 * The corners the triangles of these parts use, each once, and the triangles over them. parts: [{mesh, indices}]; carried: every corner says whose it is.
 * It rests after every SLICE corners (yield), for those who do it between two pictures. The answer is null if one of them needs more bones a corner than it says, or has gone.
 */
const SLICE=500;
export function* packing(parts,carried=false){
 const layout=[],kinds=carried?CARRIED:KINDS,bones=carried?4:Math.max(...parts.map(({mesh})=>mesh.numBoneInfluencers));let stride=0;
 for(const kind of kinds){
  const all=parts.map(({mesh})=>mesh.geometry.getVertexBuffer(kind)),v=all[0];if(!v)continue;
  const alike=all.every(one=>one.type===v.type&&one.normalized===v.normalized),type=alike?v.type:FLOAT,size=v.getSize()*WIDE[type];layout.push({kind,at:stride,size,type,normalized:alike&&v.normalized,count:v.getSize(),alike});stride+=size+3&~3;
 }
 // (whose it is, once in full and three times not at all)
 const read=layout.length,whose=stride;if(carried){layout.push({kind:'matricesIndices',at:stride,size:4,type:BYTE,normalized:false,count:4},{kind:'matricesWeights',at:stride+4,size:4,type:BYTE,normalized:true,count:4});stride+=8;}
 let most=0,length=0;for(const {mesh,indices} of parts){most+=Math.min(indices.length,mesh.getTotalVertices());length+=indices.length;}
 const bytes=new Uint8Array(most*stride),numbers=new DataView(bytes.buffer),triangles=new Uint32Array(length);let corners=0,n=0;
 // A model has a corner twice where its picture is cut, and there both are the same to a shadow: one is enough. Found by all of their numbers.
 const words=new Uint32Array(bytes.buffer),wide=stride/4;let room=16;while(room<most*2)room*=2;const table=new Int32Array(room).fill(-1);
 const settle=own=>{
  const from=own*wide;let h=2166136261;for(let k=0;k<wide;k++){h=Math.imul(h^words[from+k],16777619);h^=h>>>13;}
  for(let at=(h>>>0)&room-1;;at=at+1&room-1){const other=table[at];if(other<0){table[at]=own;corners++;return own;}const start=other*wide;let k=0;while(k<wide&&words[start+k]===words[from+k])k++;if(k===wide){words.fill(0,from,from+wide);return other;}}
 };
 let rest=SLICE;
 for(let p=0;p<parts.length;p++){
  // (one of them may have gone since the last step)
  if(!parts[p].mesh.geometry)return null;
  const {mesh,indices}=parts[p],place=new Int32Array(mesh.getTotalVertices()).fill(-1),from=layout.slice(0,read).map(({kind,alike})=>{const v=mesh.geometry.getVertexBuffer(kind);return {bytes:bytesOf(v.getData()),at:v.byteOffset,stride:v.byteStride,read:alike?null:readerOf(v)};});
  // Drawn with more bones than it has: those it has not must weigh nothing.
  const few=mesh.numBoneInfluencers,weight=!carried&&few<bones?readerOf(mesh.geometry.getVertexBuffer(few<4?'matricesWeights':'matricesWeightsExtra')):null;
  for(let i=0;i<indices.length;i++){
   const old=indices[i];let own=place[old];
   if(own<0){
    own=corners;if(weight!==null)for(let k=few;k<bones;k++)if(weight(old,k&3)!==0)return null;
    for(let k=0;k<read;k++){
     const {at,size,count}=layout[k],source=from[k],b=own*stride+at;if(source.read!==null){for(let j=0;j<count;j++)numbers.setFloat32(b+4*j,source.read(old,j),true);continue;}
     const a=source.at+old*source.stride;for(let j=0;j<size;j++)bytes[b+j]=source.bytes[a+j];
    }
    if(carried){bytes[own*stride+whose]=p;bytes[own*stride+whose+4]=255;}
    own=place[old]=settle(own);if(--rest<0){rest=SLICE;yield;}
   }
   triangles[n++]=own;
  }
 }
 return {bytes:bytes.slice(0,corners*stride),stride,layout,corners,bones,triangles:corners<65536?Uint16Array.from(triangles):triangles};
}

// The one body in the scene: drawn only where the shadow map asks for one of its parts.
function bodyOf(name,packed,scene){
 const engine=scene.getEngine(),geometry=new Geometry(name+' / corners',scene),buffer=new Buffer(engine,packed.bytes,false,packed.stride,false,false,true);
 packed.layout.forEach((row,i)=>geometry.setVerticesBuffer(new VertexBuffer(engine,buffer,row.kind,false,false,packed.stride,false,row.at,row.count,row.type,row.normalized,true,1,i===0),packed.corners));
 geometry.setIndices(packed.triangles,packed.corners);const mesh=new Mesh(name,scene);geometry.applyToMesh(mesh);mesh.numBoneInfluencers=packed.bones;mesh.computeBonesUsingShaders=true;mesh.isPickable=false;mesh.receiveShadows=false;
 mesh.releaseSubMeshes();new SubMesh(0,0,packed.corners,0,packed.triangles.length,mesh);return mesh;
}
class Joined{
 constructor(parts,packed,generator,scene,mesh){
  this.parts=parts;this.generator=generator;this.scene=scene;this.mesh=mesh;this.asked=-1;this.good=false;this.first=null;this.ready=false;this.gone=false;this.corners=packed.corners;this.triangles=packed.triangles.length/3;
  for(const part of parts)(part.mesh.metadata??={}).oneShade=this;
 }
 // Its program is made by the map itself, in the picture that asks first.
 made(){return this.ready||(this.ready=this.generator.isReady(this.mesh.subMeshes[0],false,false));}
 /** Who is drawn for this part in the map that is being drawn: the one body, nobody (another part has brought it), or undefined: the part by itself. */
 standFor(mesh){
  const id=this.scene.getRenderId();if(this.asked!==id){this.asked=id;this.first=null;this.good=!this.gone&&this.fits();}
  if(!this.good||!this.holds(mesh))return undefined;if(this.first===null)this.first=mesh;return mesh===this.first?this.mesh:null;
 }
 dispose(){if(this.gone)return;this.gone=true;for(const {mesh} of this.parts)if(mesh.metadata?.oneShade===this)delete mesh.metadata.oneShade;this.parts.length=0;this.first=null;this.mesh.dispose(true,false);}
}
const sameCorners=(own,kinds)=>{const {mesh,geometry,buffers}=own;if(mesh.geometry!==geometry||(mesh.metadata?.shadowStandIn??null)!==own.copy||listOf(mesh)!==own.indices)return false;for(let k=0;k<buffers.length;k++)if(geometry._vertexBuffers[kinds[k]]!==buffers[k])return false;return true;};

/** Parts that hang on the same bones and stand on the same place: all of them, or none. */
class OneShade extends Joined{
 constructor(parts,packed,generator,scene){
  const {mesh:source}=parts[0],mesh=bodyOf(source.name+' / one shade',packed,scene);super(parts,packed,generator,scene,mesh);
  mesh.material=source.material;mesh.skeleton=source.skeleton;mesh.updatePoseMatrix(source.getPoseMatrix());mesh.renderingGroupId=source.renderingGroupId;mesh.sideOrientation=source.sideOrientation;
  // From its master it has its place, and with one it is never drawn on its own.
  mesh._masterMesh=source;
 }
 // (a copy of a mesh has its metadata: somebody else)
 holds(mesh){const {parts}=this;for(let i=0;i<parts.length;i++)if(parts[i].mesh===mesh)return true;return false;}
 // Would each of them be drawn now just as it was when it was joined?
 fits(){
  const {parts}=this,cast=on?this.generator.getShadowMap()?.renderList:null;if(!cast)return false;
  for(let i=0;i<parts.length;i++){
   const own=parts[i],{mesh}=own;
   if(mesh.isDisposed()||!mesh.isEnabled()||!mesh.isVisible||!(mesh.visibility>=1)||!full(mesh)||mesh.skeleton!==own.skeleton||mesh.numBoneInfluencers!==own.bones||mesh.material!==own.material||!mesh.computeBonesUsingShaders||mesh.morphTargetManager||staticShadowCasters.has(mesh)||!opaque(mesh)||!cast.includes(mesh)||!sameCorners(own,KINDS)||i!==0&&!together(mesh,parts[0].mesh))return false;
   const {material}=mesh;if(material.backFaceCulling!==own.cull||material.cullBackFaces!==own.back||sideOf(mesh)!==own.side)return false;
  }
  return this.made();
 }
}

// The places of carried things in the form a skeleton has. It stands in no list of the scene, and nobody but its owner writes it.
class Places extends Skeleton{
 constructor(name,scene,count){
  super(name,name,scene);scene.removeSkeleton(this);this.bones.length=count;const numbers=this._transformMatrices=new Float32Array(16*(count+1));for(let i=0;i<4;i++)numbers[16*count+5*i]=1;
  this._textureWidth=4*(count+1);this._textureHeight=1;this._transformMatrixTexture=RawTexture.CreateRGBATexture(numbers,this._textureWidth,1,scene,false,false,1,1);this._isDirty=false;
 }
 prepare(){}
 getTransformMatrices(){return this._transformMatrices;}
}
// Where a thing is that throws no shadow through this body: a point some thirteen thousand kilometres off, aside from every light. (Not nought: a normal must keep its direction.)
const AWAY=Float32Array.of(1e-3,0,0,0,0,1e-3,0,0,0,0,1e-3,0,7e6,8e6,9e6,1);
/** What a figure carries: each for itself in it or not. */
class Carried extends Joined{
 constructor(parts,packed,generator,scene){
  const {mesh:source}=parts[0],mesh=bodyOf(source.name+' / carried, one shade',packed,scene);super(parts,packed,generator,scene,mesh);
  mesh.material=source.material;this.places=mesh.skeleton=new Places(mesh.name,scene,parts.length);mesh.renderingGroupId=source.renderingGroupId;mesh.sideOrientation=parts[0].side;
  // Its own place is the middle of the world. In no list of the scene it is never drawn on its own.
  mesh.freezeWorldMatrix();scene.removeMesh(mesh);this.inside=new Uint8Array(parts.length);this.stale=false;
 }
 holds(mesh){const {parts,inside}=this;for(let i=0;i<parts.length;i++)if(parts[i].mesh===mesh)return inside[i]===1;return false;}
 fits(){
  const {parts,inside,places}=this,cast=things?this.generator.getShadowMap()?.renderList:null;if(!cast)return false;let count=0,paint=null;const numbers=places._transformMatrices;
  for(let i=0;i<parts.length;i++){
   const own=parts[i],{mesh}=own;let m=AWAY;inside[i]=0;
   if(!mesh.isDisposed()&&mesh.isEnabled()&&mesh.isVisible&&mesh.visibility>=1&&cast.includes(mesh)&&!staticShadowCasters.has(mesh)&&full(mesh)&&!mesh.skeleton&&!mesh.morphTargetManager&&mesh.billboardMode===0&&opaque(mesh)&&sameCorners(own,CARRIED)){
    const {material}=mesh,world=mesh.getWorldMatrix();
    // Drawn out of shape its normals ask for a program of their own.
    if(material.backFaceCulling===own.cull&&(!own.cull||material.cullBackFaces===own.back&&sideOf(mesh)===own.side&&mesh._getWorldMatrixDeterminant()>=0)&&!mesh.nonUniformScaling){m=world.m;inside[i]=1;count++;paint??=material;}
   }
   for(let k=0,at=16*i;k<16;k++,at++){const value=Math.fround(m[k]);if(numbers[at]!==value){numbers[at]=value;this.stale=true;}}
  }
  if(count<2)return false;
  // Which sides are drawn, and that it is not clear, the map asks of the paint: it is that of a thing that is in it now. (The first one's may have changed since.)
  if(this.mesh.material!==paint){this.mesh.material=paint;this.ready=false;}
  if(!this.made())return false;if(this.stale){this.stale=false;places._transformMatrixTexture.update(numbers);}return true;
 }
 dispose(){if(this.gone)return;super.dispose();this.places.dispose();}
}

const asRead=(list,kinds)=>list.every(own=>!own.mesh.isDisposed()&&sameCorners(own,kinds));
/** Joins what can be joined of these parts, as they stand in the shadow map now. → {made, dispose()} */
export function joinShades(generator,meshes){return atOnce(joiningShades(generator,meshes));}
/** The same a little at a time (in-turn.js): somebody may come in while the game goes on. */
export function* joiningShades(generator,meshes){
 const groups=new Map(),ones=[];
 if(on&&generator?.getShadowMap?.())for(const mesh of meshes){
  const kind=kindOf(mesh);if(kind===null||!listOf(mesh)?.length)continue;let list=groups.get(kind);if(!list)groups.set(kind,list=[]);list.push(partOf(mesh,KINDS));
 }
 for(const list of groups.values())if(list.length>1){const packed=yield* packing(list);if(packed!==null&&asRead(list,KINDS))ones.push(new OneShade(list,packed,generator,list[0].mesh.getScene()));yield;}
 return {made:ones,dispose(){for(const one of ones.splice(0))one.dispose();}};
}

const rootOf=node=>{while(node.parent)node=node.parent;return node;};
// Looked at every so many pictures; the same so many times before anything is joined; all of it once more after so many. A slice of the work: milliseconds.
const LOOK=15,CALM=4,AGAIN=40,A_LITTLE=1;
/**
 * Joins what figures carry, and does it again when somebody has taken up another sword: looks through the moving casters now and then, and when they have been the same for a second, what stands
 * under the same root becomes one, a little in every picture. movers(): the casters of the generator's map that are not among the still ones. look(): once a picture, before the map is drawn.
 */
export function joinCarried(generator,scene,movers){
 const made=new Map();let wait=LOOK,seen=0,calm=0,known=0,work=null;
 const drop=name=>{made.get(name)?.dispose();made.delete(name);};
 function* join(){
  const groups=new Map();
  for(const mesh of [...movers()]){
   const kind=mesh?carriedKind(mesh):null;if(kind===null||!listOf(mesh)?.length)continue;const name=rootOf(mesh).uniqueId+' '+kind;let list=groups.get(name);if(!list)groups.set(name,list=[]);if(list.length<250)list.push(partOf(mesh,CARRIED));
  }
  for(const name of [...made.keys()])if(!(groups.get(name)?.length>1))drop(name);
  for(const [name,list] of groups){
   if(list.length<2)continue;const old=made.get(name);if(old&&old.parts.length===list.length&&list.every((own,i)=>{const was=old.parts[i];return was.mesh===own.mesh&&sameCorners(was,CARRIED);}))continue;
   const packed=yield* packing(list,true);if(packed===null||!generator.getShadowMap()||!asRead(list,CARRIED))return;
   drop(name);made.set(name,new Carried(list,packed,generator,scene));yield;
  }
 }
 return {
  get made(){return [...made.values()];},
  look(){
   if(work!==null&&things){const start=performance.now();let step;do step=work.next();while(!step.done&&performance.now()-start<A_LITTLE);if(step.done)work=null;return;}
   if(--wait>0)return;wait=LOOK;
   if(!things){if(made.size!==0)this.release();return;}
   // Who moves in this map, and in what shape.
   const all=movers();let word=17;for(let i=0;i<all.length;i++){const mesh=all[i];if(!mesh||mesh.isAnInstance||mesh.skeleton)continue;word=Math.imul(word^mesh.uniqueId,16777619);word=Math.imul(word^(mesh.geometry?.uniqueId??0),16777619);word=Math.imul(word^(mesh.metadata?.shadowStandIn?.uniqueId??0),16777619);}
   for(const [name,one] of made)if(one.parts.some(own=>own.mesh.isDisposed()))drop(name);
   if(word!==seen){seen=word;calm=0;return;}
   // (and every ten seconds again: one of them may have been half seen, or not ready, when they were joined)
   if(++calm<CALM||word===known&&calm<AGAIN)return;known=word;calm=CALM;work=join();
  },
  /** Another map: nothing of the last one is held. */
  release(){work=null;for(const name of [...made.keys()])drop(name);wait=LOOK;seen=known=calm=0;}
 };
}
