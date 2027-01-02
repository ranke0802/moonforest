import {Geometry,Mesh,SubMesh,VertexBuffer} from '@babylonjs/core';
import {MeshoptSimplifier} from 'meshoptimizer/simplifier';
import {simplifierCoreReady,simplifyAsked} from './mesh-simplify-core.js';
import {fastSwitch} from './fast-switch.js';

// Index-only simplification (meshoptimizer). Vertices, skin weights, UVs and
// normals stay exactly as authored; only fewer triangles reference them, so
// the GPU shades fewer vertices. Used where the shape is all that matters:
// the terrain surface and the inverted-hull outlines (2026-11-19: on the
// plains the ground was 93K triangles and character hulls 74–150K).
// 0.3 only, opt-in with ?simplify=1.
let ready=null,available=false;
export const simplifierAvailable=()=>available;
export function simplifierReady(){return ready??=MeshoptSimplifier.ready.then(()=>{available=!!MeshoptSimplifier.supported;return available;},()=>false);}
// Opt-in (?simplify=1): triangles only; the phone was not GPU-bound (2026-11-19).
export const simplifyEnabled=()=>{const data=globalThis.document?.documentElement?.dataset;return !!data?.edition&&new URLSearchParams(globalThis.location?.search??'').get('simplify')==='1';};

// → Uint32Array of the reduced indices, or null when it would not save enough.
export function simplifyIndices(positions,indices,{ratio=.5,error=.01,absolute=false,minSaving=.15}={}){
 if(!available||!positions||!indices?.length)return null;
 const source=indices instanceof Uint32Array?indices:Uint32Array.from(indices);
 const target=Math.max(3,Math.floor(source.length*ratio/3)*3);
 const [result]=MeshoptSimplifier.simplify(source,positions instanceof Float32Array?positions:Float32Array.from(positions),3,target,error,absolute?['ErrorAbsolute']:[]);
 if(!result?.length||result.length>source.length*(1-minSaving))return null;
 return result;
}
// A mesh that owns its geometry (terrain, baked outline meshes).
export function simplifyOwnMesh(mesh,options){
 if(!simplifyEnabled()||!available||mesh.geometry?.meshes?.length>1||mesh.subMeshes?.length!==1)return false;
 const reduced=simplifyIndices(mesh.getVerticesData(VertexBuffer.PositionKind),mesh.getIndices(),options);if(!reduced)return false;
 const before=mesh.getTotalIndices();mesh.setIndices(reduced,mesh.getTotalVertices());
 mesh.metadata={...mesh.metadata,simplifiedTriangles:[before/3,reduced.length/3]};return true;
}
// Fewer triangles for a drawn mesh, worked out beside the game (mesh-simplify-worker.js): one body of 50,000 triangles takes a
// phone some tenths of a second, and nothing has to wait for it. wants: [{error, painted}] → [Uint32Array | null].
// Without workers (tests) it is worked out here. Speed 8A (?fast-simppool=0): bounded parallel pool (up to 3 workers) with
// 8 s idle shutdown so map entry simplifies Rika, NPCs and field monsters concurrently without re-initializing WASM per mesh.
let poolOn=fastSwitch('simppool',v=>{poolOn=v;});
const IDLE_TERMINATE_MS=8000;
let asked=0;const pool=[];
const maxWorkers=()=>{if(!poolOn)return 1;const c=Number(globalThis.navigator?.hardwareConcurrency)||2;return Math.min(3,Math.max(1,c>>1));};
function dropSlot(slot,error){
 clearTimeout(slot.idle);slot.idle=null;
 const rest=[...slot.waiting.values()];slot.waiting.clear();
 const idx=pool.indexOf(slot);if(idx>=0)pool.splice(idx,1);
 try{slot.worker.terminate();}catch{}
 if(error)for(const one of rest)one.reject(error);
}
function pickSlot(){
 const cap=maxWorkers();
 let best=null;
 for(const s of pool)if(!best||s.waiting.size<best.waiting.size)best=s;
 if(best&&(best.waiting.size===0||pool.length>=cap)){clearTimeout(best.idle);best.idle=null;return best;}
 const w=new Worker(new URL('./mesh-simplify-worker.js',import.meta.url),{type:'module'});
 const slot={worker:w,waiting:new Map(),idle:null};
 w.onmessage=({data})=>{
  const one=slot.waiting.get(data.id);slot.waiting.delete(data.id);
  if(!slot.waiting.size){
   if(!poolOn)dropSlot(slot,null);
   else{clearTimeout(slot.idle);slot.idle=setTimeout(()=>{if(!slot.waiting.size)dropSlot(slot,null);},IDLE_TERMINATE_MS);}
  }
  if(data.error)one?.reject(new Error(data.error));else one?.resolve(data.lists);
 };
 w.onerror=event=>{event.preventDefault?.();dropSlot(slot,new Error(event.message||'mesh simplify worker'));};
 pool.push(slot);return slot;
}
export const fewerTriangles=(positions,normals,uvs,indices,wants,skin=null)=>askSimplifier({positions:Float32Array.from(positions),normals:normals?Float32Array.from(normals):null,uvs:uvs?Float32Array.from(uvs):null,joints:skin?.joints?Float32Array.from(skin.joints):null,weights:skin?.weights?Float32Array.from(skin.weights):null,extraJoints:skin?.extraJoints?Float32Array.from(skin.extraJoints):null,extraWeights:skin?.extraWeights?Float32Array.from(skin.extraWeights):null,indices:Uint32Array.from(indices)},wants);
// The nets of the heroine (v03/hero-net.js): shape also with joints, weights and keep; wants: [{error, ink}]. Its arrays are given away.
export const lighterNets=(shape,wants)=>askSimplifier(shape,wants.map(want=>({...want,net:true})));
async function askSimplifier(shape,wants){
 if(typeof Worker!=='function'){await simplifierCoreReady();return wants.map(want=>simplifyAsked(shape,want));}
 const slot=pickSlot(),id=++asked;
 return new Promise((resolve,reject)=>{slot.waiting.set(id,{resolve,reject});slot.worker.postMessage({id,shape,wants},[...new Set(Object.values(shape).filter(Boolean).map(part=>part.buffer))]);});
}
// The same (non-owned) vertex buffers under another index list: no vertex data is copied.
function indexGeometry(name,geometry,indices){
 const scene=geometry.getScene(),engine=scene.getEngine(),own=new Geometry(name,scene),total=geometry.getTotalVertices();
 for(const kind of geometry.getVerticesDataKinds()){
  const vb=geometry.getVertexBuffer(kind),buffer=vb?._buffer;if(!buffer)return own.dispose(),null;
  own.setVerticesBuffer(new VertexBuffer(engine,buffer,kind,false,undefined,vb.byteStride,vb.getIsInstanced(),vb.byteOffset,vb.getSize(),vb.type,vb.normalized,true,vb.getInstanceDivisor(),false),total);
 }
 own.setIndices(indices,total);return own;
}
// A mesh drawn in the place of `source` with fewer triangles: same skin, material and flags. The caller makes it a level of
// the source (addLODLevel) or sets its master (a shadow's stand-in): from the master it has its place, and with one it is
// never drawn on its own. The caller disposes it before the source.
export function lighterMesh(source,name,indices){
 if(!source.geometry||source.subMeshes?.length!==1||source.morphTargetManager)return null;
 const own=indexGeometry(name+' / indices',source.geometry,indices);if(!own)return null;
 const mesh=new Mesh(name,source.getScene());own.applyToMesh(mesh);
 mesh.material=source.material;mesh.metadata=source.metadata;mesh.skeleton=source.skeleton;mesh.numBoneInfluencers=source.numBoneInfluencers;mesh.computeBonesUsingShaders=source.computeBonesUsingShaders;
 mesh.updatePoseMatrix(source.getPoseMatrix());mesh.renderingGroupId=source.renderingGroupId;mesh.alphaIndex=source.alphaIndex;mesh.layerMask=source.layerMask;mesh.receiveShadows=source.receiveShadows;
 mesh.sideOrientation=source.sideOrientation;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=source.alwaysSelectAsActiveMesh;
 mesh.releaseSubMeshes();new SubMesh(0,0,source.getTotalVertices(),0,indices.length,mesh);return mesh;
}
// A runtime outline shell shares its body's vertex buffers. It gets its own
// index buffer over the same (non-owned) vertex buffers, so the body keeps
// every triangle and no vertex data is copied. One reduction per body geometry.
const reductions=new WeakMap();
export function simplifySharedShell(shell,options){
 if(!simplifyEnabled()||!available)return false;
 const geometry=shell.geometry;if(!geometry||shell.subMeshes?.length!==1)return false;
 let reduced=reductions.get(geometry);
 if(reduced===undefined){reduced=simplifyIndices(geometry.getVerticesData(VertexBuffer.PositionKind),geometry.getIndices(),options);reductions.set(geometry,reduced);}
 if(!reduced)return false;
 return redrawShell(shell,reduced);
}
// A shell that draws only these triangles of the net it shares (also face-care.js bareInk).
export function redrawShell(shell,reduced){
 const geometry=shell.geometry;if(!geometry||shell.subMeshes?.length!==1)return false;
 const own=indexGeometry(shell.name+' / ink indices',geometry,reduced);if(!own)return false;
 const total=geometry.getTotalVertices();
 const bounds=shell.getBoundingInfo(),min=bounds.minimum.clone(),max=bounds.maximum.clone();
 geometry.releaseForMesh(shell,false);own.applyToMesh(shell);
 shell.releaseSubMeshes();new SubMesh(0,0,total,0,reduced.length,shell);
 // Keep the posed bounds the shell was given at creation (culling).
 shell.getBoundingInfo().reConstruct(min,max,shell.getWorldMatrix());
 shell.metadata={...shell.metadata,simplifiedTriangles:[geometry.getTotalIndices()/3,reduced.length/3]};return true;
}
