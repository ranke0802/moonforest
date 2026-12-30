// The joints of the shipped warrior told in degrees, frame by frame (joint-angles.js), by the bind of her own skeleton (v04-sword-joints.test.js, v04-alber-edge.test.js).
import {Matrix} from '@babylonjs/core';
import {HINGES,bonesOf} from '../../src/v03/joint-settle.js';
import {createMeter} from './joint-angles.js';
export function meterOf(rig){
 const bones=bonesOf(rig.container),nodes=[],index=new Map(),bind=new Map();
 for(const bone of rig.container.skeletons[0].bones){const node=bone.getTransformNode?.()??bone._linkedTransformNode;if(node)bind.set(node,Matrix.Invert(bone.getAbsoluteInverseBindMatrix()));}
 const visit=node=>{if(index.has(node))return index.get(node);const up=bind.has(node.parent)?visit(node.parent):-1;index.set(node,nodes.length);nodes.push({node,name:node.name,parent:up,bind:Array.from(bind.get(node).m)});return nodes.length-1;};
 for(const {node} of bones)visit(node);
 // Where a finger ends (no skin hangs from it): as it lies on its parent.
 for(const node of rig.nodes)if(/Hand(Thumb|Index|Middle|Ring|Pinky)4$/.test(node.name)&&!index.has(node)&&index.has(node.parent)){const up=index.get(node.parent),q=node.rotationQuaternion;nodes.push({node,name:node.name,parent:up,bind:Array.from(Matrix.Compose(node.scaling,q,node.position).multiply(Matrix.FromArray(nodes[up].bind)).m)});index.set(node,nodes.length-1);}
 const [l,r]=HINGES.warrior,meter=createMeter(nodes,{flexTo:{L:l,R:r}}),world=i=>nodes[i].node.getWorldMatrix().m;
 return {settle(){for(const row of nodes)row.node.computeWorldMatrix(true);},measure:()=>meter.measure(world),turns:()=>meter.turns(world)};
}
