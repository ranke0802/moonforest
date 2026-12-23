// Joachim's left arm without the ribbon (user 2026-12-23: at their first meeting he already wore what Elena had yet to tie).
// The ribbon is part of his one body mesh and nothing lies under it. scripts/cast-rig/bare_arm.py has written down which
// triangles are ribbon and what they are as plain sleeve; here the one is exchanged for the other in the mesh's own buffers:
// the same mesh, the same draw, no shader. Rare (a step of the story), never in a frame that goes on.
//
// Lifetime: one per body. The first numbers are kept only while the arm is bare; dispose() with the body.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
const KINDS=Object.freeze([['position',VertexBuffer.PositionKind,3],['normal',VertexBuffer.NormalKind,3],['uv',VertexBuffer.UVKind,2],['joints',VertexBuffer.MatricesIndicesKind,4],['weights',VertexBuffer.MatricesWeightsKind,4]]);
const URL_OF=new URL('../data/joachim-bare-arm.json',import.meta.url).href;
let loading=null;const data=()=>loading??=fetch(URL_OF).then(reply=>{if(!reply.ok)throw new Error('bare arm '+reply.status);return reply.json();}).catch(error=>{loading=null;throw error;});

/** The buffers of the bare arm: `given` ({indices, position, normal, uv, joints, weights}) with the ribbon's triangles on vertices of their own. */
export function bareArm(given,row,arm=null){
 const count=given.position.length/3,more=row.from.length,out={indices:Array.from(given.indices)};
 row.ribbon.forEach((triangle,i)=>{for(let k=0;k<3;k++)out.indices[triangle*3+k]=count+row.corners[i*3+k];});
 for(const [name,,size] of KINDS){
  const from=given[name];if(!from)continue;const to=new Float32Array((count+more)*size);to.set(from);
  for(let i=0;i<more;i++)for(let c=0;c<size;c++)to[(count+i)*size+c]=from[row.from[i]*size+c];
  if(row[name])to.set(row[name],count*size);out[name]=to;
 }
 // What was laid down on the arm goes with the arm, not with the ends of the knot.
 if(arm!==null&&out.joints&&out.weights)for(let i=0;i<more;i++)if(row.arm[i])for(let c=0;c<4;c++){out.joints[(count+i)*4+c]=c?0:arm;out.weights[(count+i)*4+c]=c?0:1;}
 return out;
}
// before/after: whatever was made from the body's buffers (its lighter copies, cast-lighter.js) goes before they are exchanged and is
// made anew: a copy is an index list over the old ones.
export function createBareArm(asset,{read=data,before=()=>{},after=()=>{}}={}){
 let bare=false,wanted=false,kept=null,busy=false,disposed=false;
 function lay(mesh,set){for(const [name,kind,size] of KINDS)if(set[name])mesh.geometry.setVerticesData(kind,set[name],false,size);mesh.geometry.setIndices(set.indices,set.position.length/3);}
 async function change(){
  if(busy||disposed)return;busy=true;
  try{
   while(!disposed&&bare!==wanted){
    if(!wanted){before();lay(kept.mesh,kept.given);kept=null;bare=false;after(false);continue;}
    const row=await read();if(disposed||!wanted)continue;
    const mesh=(asset.meshes??[]).find(one=>!one.metadata?.moonforestOutline&&one.getTotalIndices?.()===row.triangles*3&&one.getTotalVertices()===row.vertices);
    if(!mesh?.geometry){console.warn('[MoonForest 0.4] the bare arm does not fit this model');wanted=bare;break;}
    const given={indices:Array.from(mesh.getIndices())};for(const [name,kind] of KINDS){const values=mesh.getVerticesData(kind,true);if(values)given[name]=Float32Array.from(values);}
    const arm=mesh.skeleton?.bones.findIndex(bone=>/LeftArm$/.test(bone.name))??-1;
    before();lay(mesh,bareArm(given,row,arm>=0?arm:null));kept={mesh,given};bare=true;after(true);
   }
  }catch(error){if(!disposed)console.warn('[MoonForest 0.4] the bare arm',error);wanted=bare;}
  finally{busy=false;}
 }
 return {get bare(){return bare;},set(on){if(on===wanted)return;wanted=on;void change();},dispose(){disposed=true;kept=null;}};
}
