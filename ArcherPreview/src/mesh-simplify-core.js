// Index-only simplification without the engine: shared by the page (tests) and mesh-simplify-worker.js.
import {MeshoptSimplifier} from 'meshoptimizer/simplifier';

export const simplifierCoreReady=()=>MeshoptSimplifier.ready;
// error, in the shape's own units: how far the surface may move; painted: and how far the texture and the normals may slide
// over it (paint, shade: their weight against it); rim: open edges stay where they are (another mesh goes on from there). → Uint32Array, or null when it would not save minSaving.
export function simplifyShape({positions,normals,uvs,joints=null,weights=null,extraJoints=null,extraWeights=null,indices},{error,painted=false,minSaving=.15,paint=.5,shade=.1,rim=false,weld=false}){
 if(!MeshoptSimplifier.supported||!positions?.length||!indices?.length||!(error>0))return null;
 const limit=error/MeshoptSimplifier.getScale(positions,3),flags=rim?['LockBorder']:[];let list;
 if(painted&&uvs&&normals){
  const n=positions.length/3,extra=new Float32Array(n*5);for(let i=0;i<n;i++){extra[i*5]=uvs[i*2];extra[i*5+1]=uvs[i*2+1];extra[i*5+2]=normals[i*3];extra[i*5+3]=normals[i*3+1];extra[i*5+4]=normals[i*3+2];}
  [list]=MeshoptSimplifier.simplifyWithAttributes(indices,positions,3,extra,5,[paint,paint,shade,shade,shade],null,3,limit,flags);
 }else{
  let src=indices;
  if(weld){const one=onePlace({positions,joints,weights,extraJoints,extraWeights});src=new Uint32Array(indices.length);for(let i=0;i<indices.length;i++)src[i]=one[indices[i]];flags.push('Permissive');}
  [list]=MeshoptSimplifier.simplify(src,positions,3,3,limit,flags);
 }
 return list?.length&&list.length<=indices.length*(1-minSaving)?Uint32Array.from(list):null;
}

// ---- The nets of the heroine (v03/hero-net.js): lists over the corners she has, for a place in the picture where four of her triangles share one point.
// One corner for each place that hangs on the same joints: ink has no picture and no shading. Where the corners of a place look different ways (the hull of her hair is
// made of loose triangles) it is the one that looks most like all of them together: the line is pushed out along it.
export function onePlace({positions,normals=null,joints=null,weights=null,extraJoints=null,extraWeights=null}){
 const n=positions.length/3,one=new Uint32Array(n),seen=new Map(),P=new Uint32Array(positions.buffer,positions.byteOffset,positions.length);
 for(let i=0;i<n;i++){const o=i*4;let key=P[i*3]+'/'+P[i*3+1]+'/'+P[i*3+2];if(weights){const parts=[];for(let k=0;k<4;k++)if(weights[o+k]>0)parts.push(joints[o+k]+':'+weights[o+k].toFixed(4));if(extraWeights&&extraJoints)for(let k=0;k<4;k++)if(extraWeights[o+k]>0)parts.push(extraJoints[o+k]+':'+extraWeights[o+k].toFixed(4));key+='/'+parts.sort().join();}const first=seen.get(key);if(first===undefined){seen.set(key,i);one[i]=i;}else one[i]=first;}
 if(!normals)return one;
 const sum=new Float32Array(n*3),best=new Int32Array(n).fill(-1),near=new Float32Array(n);for(let i=0;i<n;i++){const f=one[i]*3;sum[f]+=normals[i*3];sum[f+1]+=normals[i*3+1];sum[f+2]+=normals[i*3+2];}
 for(let i=0;i<n;i++){const k=one[i],f=k*3,d=sum[f]*normals[i*3]+sum[f+1]*normals[i*3+1]+sum[f+2]*normals[i*3+2];if(best[k]<0||d>near[k]){best[k]=i;near[k]=d;}}
 for(let i=0;i<n;i++)one[i]=best[one[i]];
 return one;
}
// Only the corners in use, close together (corners that no triangle uses would hold their neighbours in place). back: the old number of each.
function packed(indices){const to=new Map(),back=[],list=new Uint32Array(indices.length);for(let i=0;i<indices.length;i++){let k=to.get(indices[i]);if(k===undefined){k=back.length;to.set(indices[i],k);back.push(indices[i]);}list[i]=k;}return {list,back};}
// One step: the surface moves by `error` at most, its normals count `shade` against it. lock: Uint8Array, 1: this corner stays.
// Where two islands of the paint meet, the corners of both stay on their own side (2: they may only close up together); other seams (an edge that is sharp in the light) may go.
const ISLAND=.004;
function step({positions,normals,uvs},indices,{error,shade,paint,lock:kept}){
 const {list,back}=packed(indices),n=back.length,p=new Float32Array(n*3),x=new Float32Array(n*5),lock=new Uint8Array(n);
 for(let i=0;i<n;i++){const b=back[i];for(let k=0;k<3;k++){p[i*3+k]=positions[b*3+k];x[i*5+2+k]=normals[b*3+k];}if(uvs){x[i*5]=uvs[b*2];x[i*5+1]=uvs[b*2+1];}if(kept)lock[i]=kept[b];}
 if(uvs&&paint>0){
  const P=new Uint32Array(p.buffer),first=new Map(),next=new Int32Array(n).fill(-1);for(let i=0;i<n;i++){const key=P[i*3]+'/'+P[i*3+1]+'/'+P[i*3+2],f=first.get(key);if(f===undefined)first.set(key,i);else{next[i]=next[f];next[f]=i;}}
  for(const f of first.values()){let apart=false;for(let i=next[f];i>=0;i=next[i])if(Math.abs(x[i*5]-x[f*5])>ISLAND||Math.abs(x[i*5+1]-x[f*5+1])>ISLAND)apart=true;if(apart)for(let i=f;i>=0;i=next[i])lock[i]|=2;}
 }
 const [less]=MeshoptSimplifier.simplifyWithAttributes(list,p,3,x,5,[paint,paint,shade,shade,shade],lock,3,error/MeshoptSimplifier.getScale(p,3),['Permissive']);
 return less.map(i=>back[i]);
}
// error: how far her surface may move; shade: how much her normals count against it. Her face and her hands (keep: Uint8Array) stay whole, or move by `fine` of that error. ink: a hull, or
// what is drawn of a skin's own corners as ink: only its shape and the way it is pushed out count. → Uint32Array, or null when it would not save minSaving.
export function lighterNet(shape,{error,ink=false,shade=.1,fine=0,minSaving=.15}){
 if(!MeshoptSimplifier.supported||!shape.positions?.length||!shape.indices?.length||!shape.normals||!(error>0))return null;const {keep=null}=shape;let list=shape.indices;
 if(ink){const one=onePlace(shape);list=step(shape,list.map(i=>one[i]),{error,shade,paint:0});}
 else{if(keep&&fine>0)list=step(shape,list,{error:error*fine,shade,paint:.5});list=step(shape,list,{error,shade,paint:.5,lock:keep});}
 return list.length&&list.length<=shape.indices.length*(1-minSaving)?list:null;
}
export const simplifyAsked=(shape,want)=>want.net?lighterNet(shape,want):simplifyShape(shape,want);
