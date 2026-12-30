import {InstancedMesh} from '@babylonjs/core/Meshes/instancedMesh.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {SubMesh} from '@babylonjs/core/Meshes/subMesh.js';
import {Scene} from '@babylonjs/core/scene.js';
import {fastOn} from './fast-switch.js';

// Every mesh is laid out alike in the memory. 2026-12-30.
//
// V8 remembers for each layout of an object where a property lies. A mesh gets its later properties (its parts, its lists of instances, the notes of the outline and
// of the occlusion test ...) whenever something first needs them, so each order of events makes another layout: 34 for the meshes of the plains, and with some hundred
// names asked on every frame that is more than V8's table of places holds (2,048 and 512). What has fallen out of it is searched for in the slow way, again and again:
// counted with V8's own record, 2,765 times in one frame of the plains (4,813 before the other savings of the day), 2.6 ns a read against 200.
// Here all of them are there from the start with the value they read before anyway: undefined, or the function every mesh has. Nothing else changes; the
// properties mean what they meant. A site that meets no more than four layouts is even done without the table.
// Must run before the first mesh is made. Off: ?fast-shape=0 (or ?fast=0), read when the page is loaded.
export const ROW=Symbol('row on the board'),BIN=Symbol('list of what is seen of this source');
export const sameShape=fastOn('shape');
// In the order in which they are laid out. A name that is missing here only costs time.
export const LATER_ON_A_MESH=['subMeshes','_delayInfo','instancedBuffers','_userInstancedBuffersStorage','__occlusionDataStorage','_onBeforeDrawObserver','edgesShareWithInstances','thinInstanceEnablePicking',
 'thinInstanceAllowAutomaticStaticBufferRecreation','_renderOutline','_renderOverlay','_decalMap','_showBoundingBox','_pivotMatrixInverse','_userThinInstanceBuffersStorage','_posedCloneComplete',ROW,BIN];
// Functions that some meshes get of their own (village-instance-attributes.js, instance-upload-skip.js, mourning-camera-culling.js, mountain-backdrop.js).
export const OWN_FUNCTIONS=['_processInstancedBuffers','_updateInstancedBuffers','isInFrustum','setEnabled'];
export const LATER_ON_AN_INSTANCE=['instancedBuffers','_currentLOD','_villageLodOwned','_villageLod','_villageLodUntil',ROW];
export const LATER_ON_A_PART=['_boundingInfo'];
// Who leaves a note of its own on a mesh, an instance or a part says so when its file is loaded: later('part',NOTE).
export function later(kind,...names){const list=kind==='mesh'?LATER_ON_A_MESH:kind==='instance'?LATER_ON_AN_INSTANCE:LATER_ON_A_PART;for(const name of names)if(!list.includes(name))list.push(name);}

function layOut(mesh){
 if(Object.hasOwn(mesh,ROW))return;
 const instance=mesh instanceof InstancedMesh,names=instance?LATER_ON_AN_INSTANCE:mesh instanceof Mesh?LATER_ON_A_MESH:null;if(names===null)return;
 for(let i=0;i<names.length;i++){const name=names[i];if(!Object.hasOwn(mesh,name))mesh[name]=undefined;}
 if(!instance)for(let i=0;i<OWN_FUNCTIONS.length;i++){const name=OWN_FUNCTIONS[i];if(typeof mesh[name]==='function'&&!Object.hasOwn(mesh,name))mesh[name]=mesh[name];}
}
if(sameShape&&typeof Scene.prototype.addMesh==='function'){
 // The constructor of every mesh hands it to the scene before its own part begins: the earliest moment, and the same one for all.
 const add=Scene.prototype.addMesh;Scene.prototype.addMesh=function(mesh,recursive){layOut(mesh);return add.call(this,mesh,recursive);};
 // The constructor of every part empties its wrappers.
 const reset=SubMesh.prototype.resetDrawCache;
 if(typeof reset==='function')SubMesh.prototype.resetDrawCache=function(pass,immediate){
  if(!Object.hasOwn(this,LATER_ON_A_PART[LATER_ON_A_PART.length-1]))for(let i=0;i<LATER_ON_A_PART.length;i++){const name=LATER_ON_A_PART[i];if(!Object.hasOwn(this,name))this[name]=undefined;}
  return reset.call(this,pass,immediate);
 };
}
