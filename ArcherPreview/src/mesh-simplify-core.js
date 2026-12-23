// Index-only simplification without the engine: shared by the page (tests) and mesh-simplify-worker.js.
import {MeshoptSimplifier} from 'meshoptimizer/simplifier';

export const simplifierCoreReady=()=>MeshoptSimplifier.ready;
// error, in the shape's own units: how far the surface may move; painted: and how far the texture and the normals may slide
// over it (paint, shade: their weight against it); rim: open edges stay where they are (another mesh goes on from there). → Uint32Array, or null when it would not save minSaving.
export function simplifyShape({positions,normals,uvs,indices},{error,painted=false,minSaving=.15,paint=.5,shade=.1,rim=false}){
 if(!MeshoptSimplifier.supported||!positions?.length||!indices?.length||!(error>0))return null;
 const limit=error/MeshoptSimplifier.getScale(positions,3),flags=rim?['LockBorder']:[];let list;
 if(painted&&uvs&&normals){
  const n=positions.length/3,extra=new Float32Array(n*5);for(let i=0;i<n;i++){extra[i*5]=uvs[i*2];extra[i*5+1]=uvs[i*2+1];extra[i*5+2]=normals[i*3];extra[i*5+3]=normals[i*3+1];extra[i*5+4]=normals[i*3+2];}
  [list]=MeshoptSimplifier.simplifyWithAttributes(indices,positions,3,extra,5,[paint,paint,shade,shade,shade],null,3,limit,flags);
 }else [list]=MeshoptSimplifier.simplify(indices,positions,3,3,limit,flags);
 return list?.length&&list.length<=indices.length*(1-minSaving)?Uint32Array.from(list):null;
}
