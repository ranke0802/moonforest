import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {fastSwitch,followFast} from './fast-switch.js';

// A foe that rests, gets up, lies down or strolls has a pose nobody asks for: its neck does not follow anybody, no step is planted, no blow given or taken. On the
// plains nineteen of them cost 1.5 ms a frame while one ran past: six awake, two in the picture. 2026-12-30.
//
// What decides (clock, steps, dice, distances, alarm) goes on exactly as before, on the same frames with the same numbers. Only this is put off until it is wanted:
// - the pose: the clip is read into the joints when the picture is made, once; for a foe that neither the picture nor its shadow can show, not at all. It is OWED:
//   whoever asks any joint for its place gets it first, and so does the picture (ambient-monster-updates.js). Two debts: where the body stands (the clip's root alone; a
//   mesh hangs from the carrier, and the engine asks each mesh for its place before it looks whether it can be seen), and all the joints (they hang from the root).
// - the joints' matrices: marked, not made; each is made when it is asked for (they were made two or three times a frame, all of them).
// - where the feet stood in the last picture: needed only where a step is planted (wolf-v02-encounter.js).
// - the view to the player across the whole map: its answer is used in a fight only.
// Off: ?fast-foes=0 (or ?fast=0). It leans on the short way of world-matrix.js (the parent is asked before a joint's own numbers are read) and is off without it.
export const calmFoes={owed:0,written:0,roots:0,asked:0,feet:0,passed:0};
let on=fastSwitch('foes',value=>{on=value;},calmFoes);
let leans=false;followFast('matrix',value=>{leans=value;});
export const foesOn=()=>on&&leans;
export function setCalmFoes(value){on=!!value;}

// The node that carries a foe's whole body. While its pose is owed everything below is marked, so the first who asks for any of it comes by here.
export class OwedCarrier extends TransformNode{
 constructor(name,scene,owner){super(name,scene);this.owner=owner;}
 computeWorldMatrix(force,camera){
  const owner=this.owner;if(owner!==null&&owner.rootOwed===true)owner.payRoot();
  return super.computeWorldMatrix(force,camera);
 }
 dispose(doNotRecurse,disposeMaterialAndTextures){this.owner=null;super.dispose(doNotRecurse,disposeMaterialAndTextures);}
}
// The joint all the others hang from: whoever asks one of them comes by here as well.
export function guardRoot(root,owner){
 root.computeWorldMatrix=function(force,camera){
  if(owner.poseOwed===true){calmFoes.asked++;owner.payPose();}
  return TransformNode.prototype.computeWorldMatrix.call(this,force,camera);
 };
}
// Every joint is out of date; each is worked out again when somebody asks. (All of them at once, parents first: pose-matrices.js refreshPoseMatrices.)
export function markPose(nodes){for(let i=0;i<nodes.length;i++)nodes[i].markAsDirty();}
