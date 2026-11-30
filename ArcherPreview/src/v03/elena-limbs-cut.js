// Limbs cut out of the witch of sorrow's skinned body, for Elena's turn (2026-11-30, user: "기괴해도
// 괜찮으니까 비탄의 마녀 엘레나의 팔다리 부분을 잘라 활용"). No Babylon import here: the measurement script
// runs this on the model file itself.
//
// The model (mourning-elena glTF) is one skinned mesh; its extra arms and its front foot are weighted
// to their own bones (DEF_<Limb>_UpperArm, DEF_FrontFoot.R_Thigh, ...). A vertex belongs to the limb
// whose bones hold most of its weight; a triangle belongs to a limb when two of its three corners do.
// Each piece is copied (positions, normals, uvs; no bones, no morphs: the bind pose), never cut out
// of the source, and turned into its own frame: the shoulder rim's centre at the origin, the far tip
// on +Y at 1 (so an instance's scale is the limb's reach in metres).
export const LIMB_GROUP=/^DEF_([A-Za-z]+(?:Hand|Foot)\.[LR])_/;
export function limbGroup(name){const m=LIMB_GROUP.exec(name??'');return m?m[1]:null;}

// A Babylon mesh as the cut reads it (vertex data is only read). null when something is missing.
export function limbSourceFromMesh(mesh){
 const read=kind=>mesh?.getVerticesData?.(kind)??null;
 const positions=read('position'),normals=read('normal'),uvs=read('uv'),indices=mesh?.getIndices?.()??null;
 const joints=read('matricesIndices'),weights=read('matricesWeights'),bones=mesh?.skeleton?.bones;
 if(!positions||!normals||!uvs||!indices||!joints||!weights||!bones?.length)return null;
 const boneNames=[];for(const bone of bones){const i=bone.getIndex?.()??bones.indexOf(bone);if(i>=0)boneNames[i]=bone.name;}
 return {positions,normals,uvs,indices,joints,weights,jointsExtra:read('matricesIndicesExtra'),weightsExtra:read('matricesWeightsExtra'),boneNames};
}

// Generator: one chunk of work per next() (the caller runs each in the shared preparation budget).
// groups: limb names ('MidHand.R', 'FrontFoot.R', ...). Returns {vertices, triangles, pieces}; a piece
// is null when its limb has no triangle.
export function* cutLimbsWork(source,groups,{vertexChunk=3000,triangleChunk=8000}={}){
 const {positions,normals,uvs,indices,joints,weights,jointsExtra,weightsExtra,boneNames}=source;
 const count=positions.length/3,triangles=indices.length/3,n=groups.length;
 // Group id per bone: the requested limbs 0..n-1, other limbs and every other bone their own id.
 const ids=new Map(groups.map((g,i)=>[g,i])),bone=new Int32Array(boneNames.length);
 for(let b=0;b<boneNames.length;b++){const key=limbGroup(boneNames[b])??'bone:'+(boneNames[b]??b);let id=ids.get(key);if(id===undefined){id=ids.size;ids.set(key,id);}bone[b]=id;}
 const dominant=new Int32Array(count),sumG=new Int32Array(8),sumW=new Float64Array(8);
 for(let start=0;start<count;start+=vertexChunk){
  const end=Math.min(count,start+vertexChunk);
  for(let v=start;v<end;v++){
   let m=0;
   for(let k=0;k<8;k++){
    const J=k<4?joints:jointsExtra,W=k<4?weights:weightsExtra;if(!J||!W)break;
    const w=W[v*4+(k&3)];if(!(w>0))continue;const g=bone[J[v*4+(k&3)]]??-1;if(g<0)continue;
    let s=0;while(s<m&&sumG[s]!==g)s++;if(s===m){sumG[m]=g;sumW[m]=0;m++;}sumW[s]+=w;
   }
   let best=-1,weight=-1;for(let s=0;s<m;s++)if(sumW[s]>weight){weight=sumW[s];best=sumG[s];}
   dominant[v]=best;
  }
  yield 'weights';
 }
 const lists=groups.map(()=>[]);
 for(let start=0;start<triangles;start+=triangleChunk){
  const end=Math.min(triangles,start+triangleChunk);
  for(let t=start;t<end;t++){
   const a=dominant[indices[t*3]],b=dominant[indices[t*3+1]],c=dominant[indices[t*3+2]];
   const g=a>=0&&a<n&&(a===b||a===c)?a:b>=0&&b<n&&b===c?b:-1;
   if(g>=0)lists[g].push(t);
  }
  yield 'triangles';
 }
 const remap=new Int32Array(count).fill(-1),pieces=[];
 for(let g=0;g<n;g++){
  if(!lists[g].length){pieces.push(null);continue;}
  const cut=copyPiece(groups[g],lists[g],source,remap,dominant,g);yield groups[g];
  pieces.push(framePiece(cut));yield groups[g];
 }
 return {vertices:count,triangles,pieces};
}
export function cutLimbs(source,groups,options){const work=cutLimbsWork(source,groups,options);let next;do next=work.next();while(!next.done);return next.value;}

function copyPiece(group,list,{positions,normals,uvs,indices},remap,dominant,g){
 const order=[];
 for(const t of list)for(let k=0;k<3;k++){const v=indices[t*3+k];if(remap[v]<0){remap[v]=order.length;order.push(v);}}
 const size=order.length,P=new Float32Array(size*3),N=new Float32Array(size*3),U=new Float32Array(size*2),I=size>65535?new Uint32Array(list.length*3):new Uint16Array(list.length*3);
 for(let i=0;i<size;i++){const v=order[i];for(let c=0;c<3;c++){P[i*3+c]=positions[v*3+c];N[i*3+c]=normals[v*3+c];}U[i*2]=uvs[v*2];U[i*2+1]=uvs[v*2+1];}
 let straddle=0;
 for(let j=0;j<list.length;j++){const t=list[j];let own=0;for(let k=0;k<3;k++){const v=indices[t*3+k];I[j*3+k]=remap[v];if(dominant[v]===g)own++;}if(own<3)straddle++;}
 for(const v of order)remap[v]=-1;
 return {group,positions:P,normals:N,uvs:U,indices:I,vertices:size,triangles:list.length,straddle};
}
// 0.1 mm cells, ±3.2 m: one number per position.
const cell=x=>Math.max(0,Math.min(65535,Math.round(x*1e4)+32768));
function framePiece(cut){
 const {positions:P,normals:N,indices:I,vertices:size}=cut;
 // The rim: the edges used by one triangle once split vertices (uv seams) are welded by position.
 const weld=new Int32Array(size),seen=new Map();
 for(let i=0;i<size;i++){const key=(cell(P[i*3])*65536+cell(P[i*3+1]))*65536+cell(P[i*3+2]);let id=seen.get(key);if(id===undefined){id=seen.size;seen.set(key,id);}weld[i]=id;}
 const edges=new Map(),span=seen.size;
 for(let j=0;j<I.length;j+=3)for(let k=0;k<3;k++){const a=weld[I[j+k]],b=weld[I[j+(k+1)%3]];if(a===b)continue;const key=a<b?a*span+b:b*span+a;edges.set(key,(edges.get(key)??0)+1);}
 const rimIds=new Set();let rimEdges=0;
 for(const [key,uses] of edges)if(uses===1){rimEdges++;rimIds.add(Math.floor(key/span));rimIds.add(key%span);}
 const first=new Int32Array(span).fill(-1);for(let i=0;i<size;i++)if(first[weld[i]]<0)first[weld[i]]=i;
 let bx=0,by=0,bz=0;
 if(rimIds.size){for(const id of rimIds){const i=first[id];bx+=P[i*3];by+=P[i*3+1];bz+=P[i*3+2];}bx/=rimIds.size;by/=rimIds.size;bz/=rimIds.size;}
 else{for(let i=0;i<size;i++){bx+=P[i*3];by+=P[i*3+1];bz+=P[i*3+2];}bx/=size;by/=size;bz/=size;}
 // The far tip: the vertex farthest from the rim's centre.
 let far=0,tx=bx,ty=by+1,tz=bz;
 for(let i=0;i<size;i++){const d=Math.hypot(P[i*3]-bx,P[i*3+1]-by,P[i*3+2]-bz);if(d>far){far=d;tx=P[i*3];ty=P[i*3+1];tz=P[i*3+2];}}
 const length=far||1,yx=(tx-bx)/length,yy=(ty-by)/length,yz=(tz-bz)/length;
 // A right-handed frame with +Y along the limb (x = y × ref, z = x × y).
 let rx=0,ry=0,rz=1;if(Math.abs(yz)>.9){rx=1;rz=0;}
 let xx=yy*rz-yz*ry,xy=yz*rx-yx*rz,xz=yx*ry-yy*rx;const xl=Math.hypot(xx,xy,xz)||1;xx/=xl;xy/=xl;xz/=xl;
 const zx=xy*yz-xz*yy,zy=xz*yx-xx*yz,zz=xx*yy-xy*yx;
 let rimRadius=0,low=0;
 for(let i=0;i<size;i++){
  const px=P[i*3]-bx,py=P[i*3+1]-by,pz=P[i*3+2]-bz,nx=N[i*3],ny=N[i*3+1],nz=N[i*3+2];
  P[i*3]=(px*xx+py*xy+pz*xz)/length;P[i*3+1]=(px*yx+py*yy+pz*yz)/length;P[i*3+2]=(px*zx+py*zy+pz*zz)/length;
  N[i*3]=nx*xx+ny*xy+nz*xz;N[i*3+1]=nx*yx+ny*yy+nz*yz;N[i*3+2]=nx*zx+ny*zy+nz*zz;
  if(P[i*3+1]<low)low=P[i*3+1];
 }
 for(const id of rimIds){const i=first[id];rimRadius=Math.max(rimRadius,Math.hypot(P[i*3],P[i*3+1],P[i*3+2]));}
 return Object.assign(cut,{rimEdges,rimVertices:rimIds.size,rimRadius,low,length});
}
