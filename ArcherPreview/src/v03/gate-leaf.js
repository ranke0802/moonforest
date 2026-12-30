// The free edge of the gate's leaves (0.4; seen on the author's PC, 2026-12-30: two black slabs in the gateway, in c2-meet and for everybody who walks through). The generator painted the narrow sides with
// the darkest wood of the leaf's picture, flat, without one line of grain: in the shade of the gatehouse nothing of it is left but black. Two bare boards lie in the same picture; the free edge looks there
// now, each of the three layers of the door at a piece of its own, at the size the wood has on the rest of the leaf, with the dark edge of a board where two layers meet. The side at the hinge stays as it
// was: it is only seen through the gap beside the post, and that is dark (light, it was two bright lines from top to bottom, seen from outside on the same day). No new file and no other model: the
// numbers that say where these few triangles look are written once, when the model has come (village-streamed-environment.js), for all its levels and for the leaves of both gates.
import {VertexBuffer} from '@babylonjs/core';

export const GATE_LEAF_ASSET='gate-leaf';
const SIZE=1024,HEIGHT=4.42,FREE=2.3; // the picture the pieces are measured in; how high the leaf is and where its free edge begins (metres, from its foot and its hinge)
// From the leaf's foot to its head along the grain, and across it from one z to another (metres) as rows of the picture. a: the upper board, b: the lower one; 802: the dark edge under it.
const LAYERS=Object.freeze({middle:{along:[345,822],z:[-.142,.104],rows:[741,769]},front:{along:[382,858],z:[.09,.212],rows:[802.5,789]},back:{along:[858,382],z:[-.10,-.212],rows:[802.5,790]}});

// Pure. The picture's coordinates with the free edge on bare boards, a new array; null where there is none (another model). positions, indices and uvs as the model has them: the free edge at x 2.36, the
// hinge at x 0, the three layers one behind the other in z. What is changed is a piece of the picture by itself, so no other face moves with it.
export function gateLeafEdge(positions,indices,uvs){
 const n=positions.length/3,up=Array.from({length:n},(_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;};
 for(let i=0;i<indices.length;i+=3){up[root(indices[i])]=root(indices[i+1]);up[root(indices[i+2])]=root(indices[i+1]);}
 const pieces=new Map();
 for(let i=0;i<n;i++){const k=root(i);let p=pieces.get(k);if(!p)pieces.set(k,p={own:[],x:[9,-9],y:[9,-9],z:[9,-9]});p.own.push(i);[p.x,p.y,p.z].forEach((r,c)=>{const v=positions[i*3+c];if(v<r[0])r[0]=v;if(v>r[1])r[1]=v;});}
 let out=null;
 for(const p of pieces.values()){
  if(p.x[0]<FREE||p.y[1]-p.y[0]<3.5||p.x[1]-p.x[0]>.06||p.z[1]-p.z[0]>.3)continue;
  const middle=(p.z[0]+p.z[1])/2,layer=LAYERS[Math.abs(middle)<.06?'middle':middle>0?'front':'back'],[a,b]=layer.along,[z0,z1]=layer.z,[r0,r1]=layer.rows;out??=Float32Array.from(uvs);
  for(const i of p.own){out[i*2]=(a+(b-a)*positions[i*3+1]/HEIGHT)/SIZE;out[i*2+1]=(r0+(r1-r0)*Math.max(0,Math.min(1,(positions[i*3+2]-z0)/(z1-z0))))/SIZE;}
 }
 return out;
}

export function dressGateLeaf(meshes){
 let done=0;
 for(const mesh of meshes){
  const uvs=mesh.getVerticesData(VertexBuffer.UVKind),positions=mesh.getVerticesData(VertexBuffer.PositionKind),indices=mesh.getIndices();if(!uvs||!positions||!indices)continue;
  const next=gateLeafEdge(positions,indices,uvs);if(next){mesh.setVerticesData(VertexBuffer.UVKind,next,false);done++;}
 }
 return done;
}
