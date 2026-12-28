// Cracks in the nets of the village's animals (user 2026-12-28, over the dog: "너무 지저분해"). Each patch of their paint was thinned out on its own, so along the seams one side kept corners that the
// other lost, and between them the net is open: half of the dog's edges have no neighbour. The black ink hull and the far side of the body showed through. The files stay as they are; where the open
// edges close to a small ring, the ring is filled here, once, when the model is loaded, from the corners that are there and in the paint of the side it touches.
export const CRACK=Object.freeze({most:24});   // corners of the longest ring that is a crack; what is wider open was made open
// {indices, positions, uvs}: the net. Answers with the corners of the new triangles (indices past the last corner are `copies`: [corner copied, corner whose paint it takes]).
export function crackFill({indices,positions,uvs},{most=CRACK.most}={}){
 const total=positions.length/3,spot=new Int32Array(total),ids=new Map(),at=[],root=Int32Array.from({length:total},(_,i)=>i);
 let low=Infinity,high=-Infinity;for(const v of positions){if(v<low)low=v;if(v>high)high=v;}const step=(high-low)*1e-5||1;
 for(let i=0;i<total;i++){const key=(Math.round((positions[i*3]-low)/step)*131072+Math.round((positions[i*3+1]-low)/step))*131072+Math.round((positions[i*3+2]-low)/step);let id=ids.get(key);if(id===undefined){ids.set(key,id=at.length);at.push([]);}spot[i]=id;at[id].push(i);}
 // patches of paint: corners that triangles hold together
 const patch=i=>{while(root[i]!==i){root[i]=root[root[i]];i=root[i];}return i;},side=(a,b)=>a<b?a*total+b:b*total+a,used=new Map();
 for(let t=0;t<indices.length;t+=3)for(let k=0;k<3;k++){const a=indices[t+k],b=indices[t+(k+1)%3],key=side(spot[a],spot[b]);root[patch(a)]=patch(b);used.set(key,(used.get(key)??0)+1);}
 // the open sides as the hole sees them: against the way of their triangle
 const ways=new Map(),open=[];
 for(let t=0;t<indices.length;t+=3)for(let k=0;k<3;k++){const a=indices[t+k],b=indices[t+(k+1)%3],from=spot[b],to=spot[a];if(from===to||used.get(side(from,to))!==1)continue;const edge={from,to,patch:patch(a),gone:false};open.push(edge);if(!ways.has(from))ways.set(from,[]);ways.get(from).push(edge);}
 const long=(a,b)=>{const i=at[a][0]*3,j=at[b][0]*3;return Math.hypot(positions[i]-positions[j],positions[i+1]-positions[j+1],positions[i+2]-positions[j+2]);};
 // the shortest way back to where an open side began
 const ring=first=>{
  const seen=new Map([[first.to,null]]);let now=[first.to];
  for(let hop=1;hop<most&&now.length;hop++){const next=[];for(const s of now)for(const edge of ways.get(s)??[]){if(edge.gone||edge===first||seen.has(edge.to))continue;seen.set(edge.to,edge);if(edge.to===first.from){const way=[];for(let e=edge;e;e=seen.get(e.from))way.unshift(e);return [first,...way];}next.push(edge.to);}now=next;}
  return null;
 };
 const out=[],copies=[],made=new Map();let rings=0;
 for(const first of open){
  if(first.gone)continue;const found=ring(first);if(!found)continue;for(const edge of found)edge.gone=true;if(found.length<3)continue;rings++;
  const patches=[...new Set(found.map(edge=>edge.patch))],left=found.map(edge=>edge.from);
  while(left.length>2){
   const n=left.length;let best=0;if(n>3){let least=Infinity;for(let i=0;i<n;i++){const d=long(left[(i+n-1)%n],left[(i+1)%n]);if(d<least){least=d;best=i;}}}
   const corners=[left[(best+n-1)%n],left[best],left[(best+1)%n]];left.splice(best,1);if(new Set(corners).size<3)continue;
   let own=patches[0],count=-1;for(const p of patches){const has=corners.filter(s=>at[s].some(i=>patch(i)===p)).length;if(has>count){count=has;own=p;}}
   const mine=corners.map(s=>at[s].find(i=>patch(i)===own)??-1);
   for(let k=0;k<3;k++)if(mine[k]<0){
    let near=-1,least=Infinity;for(let q=0;q<3;q++)if(q!==k&&mine[q]>=0&&mine[q]<total){const d=long(corners[k],corners[q]);if(d<least){least=d;near=mine[q];}}
    const source=at[corners[k]][0],key=source*total+near;let id=made.get(key);if(id===undefined){id=total+copies.length;copies.push([source,near<0?source:near]);made.set(key,id);}mine[k]=id;
   }
   out.push(...mine);
  }
 }
 return {triangles:out,copies,rings,open:open.length,left:open.reduce((n,edge)=>n+!edge.gone,0)};
}
// On a loaded mesh, before anything shares or copies its net (the ink hull). Answers with the triangles added.
export function closeCracks(mesh){
 const positions=mesh.getVerticesData?.('position'),uvs=mesh.getVerticesData?.('uv'),indices=mesh.getIndices?.();if(!positions||!uvs||!indices?.length||mesh.morphTargetManager||mesh.subMeshes?.length!==1)return 0;
 const {triangles,copies}=crackFill({indices,positions,uvs});if(!triangles.length)return 0;
 const total=positions.length/3,next=mesh.getVerticesDataKinds().map(kind=>{const old=mesh.getVerticesData(kind),wide=old.length/total,all=new Float32Array(old.length+copies.length*wide);all.set(old);copies.forEach(([source,paint],n)=>{const from=(kind==='uv'?paint:source)*wide;for(let k=0;k<wide;k++)all[old.length+n*wide+k]=old[from+k];});return [kind,all,wide];}),all=new Uint32Array(indices.length+triangles.length);
 all.set(indices);all.set(triangles,indices.length);
 for(const [kind,data,wide] of next)mesh.setVerticesData(kind,data,false,wide);mesh.setIndices(all,total+copies.length);
 return triangles.length/3;
}
