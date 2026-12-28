// Elbows and knees of the witch of lament that bend at one place (0.4, user 2026-12-28: "관절처럼 보이게 해달라고 했는데", "바닥으로 내려올 때 여전히 휘어져").
//
// The skin round some of her elbows followed both bones over nearly half the length of the forearm (DEF_OuterHand.R, DEF_RearOuterHand.R),
// so the bones bent at a point and the skin like a hose. Where the skin goes over from the one bone to the other is made SHORT times
// shorter, about the same middle; what a vertex takes from any other bone stays, and no vertex is moved in the pose she was modelled in.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';

export const SHORT=3;
const PAIRS=Object.freeze([['_UpperArm',['_Forearm','_Forearm_Volume']],['_Thigh',['_Shin','_Shin_Volume']]]);

// Changes the weights in place; returns how many vertices were changed. bones: the skeleton's bone names in order.
export function shortenBends(indices,weights,bones,times=SHORT){
 const lower=new Map();
 bones.forEach((name,i)=>{for(const [up,downs] of PAIRS)if(name.startsWith('DEF_')&&name.endsWith(up)&&!name.includes('Prayer')){const id=name.slice(0,-up.length),list=downs.map(d=>bones.indexOf(id+d)).filter(k=>k>=0);if(list.length)lower.set(i,list);}});
 let changed=0;
 for(let i=0;i<weights.length;i+=4)for(let a=0;a<4;a++){
  const downs=weights[i+a]>0?lower.get(indices[i+a]):null;if(!downs)continue;
  let down=0;for(let k=0;k<4;k++)if(downs.includes(indices[i+k]))down+=weights[i+k];if(!(down>0))continue;
  const both=weights[i+a]+down,share=Math.max(0,Math.min(1,(down/both-.5)*times+.5));
  for(let k=0;k<4;k++)if(downs.includes(indices[i+k]))weights[i+k]*=both*share/down;
  weights[i+a]=both*(1-share);changed++;break;
 }
 return changed;
}

// Once for each geometry (her outline wears the same one).
export function bendAtTheJoint(meshes){
 const done=new Set();let changed=0;
 for(const mesh of meshes){
  const geometry=mesh.geometry;if(!mesh.skeleton||!geometry||done.has(geometry))continue;done.add(geometry);
  if(geometry.moonforestShortBends)continue;
  const indices=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),weights=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);if(!indices||!weights)continue;
  const own=Float32Array.from(weights),n=shortenBends(indices,own,mesh.skeleton.bones.map(b=>b.name));
  if(n){geometry.setVerticesData(VertexBuffer.MatricesWeightsKind,own,false,4);geometry.moonforestShortBends=true;changed+=n;}
 }
 return changed;
}
