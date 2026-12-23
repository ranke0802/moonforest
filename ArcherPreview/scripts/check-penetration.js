// How deep two posed models stand inside each other (CLAUDE.md "모델 관통 금지", user 2026-12-22). Runs in the game page
// (no build step): paste it into the console or evaluate it, then
//   checkPenetration(rootA, rootB)  →  {worst, parts: [{part, depth, count, at}]}   depths in metres, deepest first.
// Every drawn vertex of A is taken where it is drawn (skeleton applied) and tested against B's drawn triangles: rays along
// the three axes count the walls they pass, a point is inside when two of the three say so, and its depth is the way to
// the nearest wall. Open shells (a skirt, a cape of B) say "inside" on one axis only and do not count.
// Limits: body, head and hips 1 cm; hands and arms 2 cm; check at least 8 moments of the motion (a gallop, a turn).
globalThis.checkPenetration=function checkPenetration(rootA,rootB,{cell=.03,min=.003,skip=null}={}){
 // the fingers (hand_…L) and the sleeves (cloth_sv…L, cloth_elL) count as hand and arm
 const partOf=raw=>{const n=raw.replace(/^hand_\w+([LR])$/,(_,s)=>(s==='L'?'Left':'Right')+'Hand').replace(/^cloth_(?:sv|el)(L|R)\w?$/,(_,s)=>(s==='L'?'Left':'Right')+'ForeArm');return partOfBone(n);};
 const partOfBone=name=>/Head|Neck/.test(name)?'head':/(Left|Right)(Hand|ForeArm|Arm)/.test(name)?(/Hand/.test(name)?'hand':'arm')+(/Left/.test(name)?'L':'R'):/(Left|Right)(UpLeg|Leg|Foot|Toe)/.test(name)?'leg'+(/Left/.test(name)?'L':'R'):'body';
 function collect(root,wantTriangles){
  const points=[],triangles=[];root.computeWorldMatrix(true);
  for(const mesh of [root,...root.getChildMeshes(false)]){
   if(!mesh.getTotalVertices?.()||!mesh.isVisible||!mesh.isEnabled()||mesh.metadata?.moonforestOutline||/outline|ink|shadow/i.test(mesh.name)||skip?.(mesh))continue;
   mesh.skeleton?.prepare?.(true);mesh.computeWorldMatrix(true);
   const p=mesh.getPositionData(true,true),idx=mesh.getVerticesData('matricesIndices'),w=mesh.getVerticesData('matricesWeights'),tri=mesh.getIndices();if(!p||!tri)continue;
   const m=mesh.getWorldMatrix().m,bones=mesh.skeleton?.bones,n=p.length/3,out=new Float32Array(n*3),used=new Uint8Array(n);for(const i of tri)used[i]=1;
   for(let i=0;i<n;i++){const x=p[i*3],y=p[i*3+1],z=p[i*3+2];out[i*3]=x*m[0]+y*m[4]+z*m[8]+m[12];out[i*3+1]=x*m[1]+y*m[5]+z*m[9]+m[13];out[i*3+2]=x*m[2]+y*m[6]+z*m[10]+m[14];
    if(!used[i]||wantTriangles)continue;let best=0,bone=0;if(idx)for(let k=0;k<4;k++)if(w[i*4+k]>best){best=w[i*4+k];bone=idx[i*4+k];}
    points.push([out[i*3],out[i*3+1],out[i*3+2],partOf(bones?.[bone]?.name??'')]);}
   if(wantTriangles)triangles.push({out,tri});
  }
  return wantTriangles?triangles:points;
 }
 const A=collect(rootA,false),B=collect(rootB,true);if(!A.length||!B.length)return {worst:0,parts:[],vertices:A.length};
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const v of A)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}
 // Triangles filed three times, by the two axes a ray does not run along.
 const axes=[[1,2],[0,2],[0,1]],grids=axes.map(()=>new Map()),key=(i,j)=>i*100003+j;
 const T=[];for(const {out,tri} of B)for(let i=0;i<tri.length;i+=3){
  const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,t=[out[a],out[a+1],out[a+2],out[b],out[b+1],out[b+2],out[c],out[c+1],out[c+2]],id=T.length;T.push(t);
  axes.forEach(([u,v],k)=>{const u0=Math.min(t[u],t[3+u],t[6+u]),u1=Math.max(t[u],t[3+u],t[6+u]),v0=Math.min(t[v],t[3+v],t[6+v]),v1=Math.max(t[v],t[3+v],t[6+v]);if(u1<lo[u]||u0>hi[u]||v1<lo[v]||v0>hi[v])return;
   for(let i=Math.floor(u0/cell);i<=Math.floor(u1/cell);i++)for(let j=Math.floor(v0/cell);j<=Math.floor(v1/cell);j++){const q=key(i,j);let row=grids[k].get(q);if(!row)grids[k].set(q,row=[]);row.push(id);}});
 }
 const found=new Map();
 for(const v of A){
  let votes=0,near=1e9;
  for(let k=0;k<3;k++){
   const [u,w]=axes[k],row=grids[k].get(key(Math.floor(v[u]/cell),Math.floor(v[w]/cell)));if(!row){if(votes+2-k<2)break;continue;}
   let above=0,below=0,na=1e9,nb=1e9;
   for(const id of row){const t=T[id],x=v[u]+1.7e-6,y=v[w]+2.3e-6,ax=t[u],ay=t[w],bx=t[3+u],by=t[3+w],cx=t[6+u],cy=t[6+w],d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-14)continue;
    const s=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,r=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,q=1-s-r;if(s<0||r<0||q<0)continue;const h=s*t[k]+r*t[3+k]+q*t[6+k]-v[k];if(h>0){above++;na=Math.min(na,h);}else{below++;nb=Math.min(nb,-h);}}
   if((above&1)&&(below&1)){votes++;near=Math.min(near,na,nb);}
  }
  if(votes<2||near<min)continue;const row=found.get(v[3])??{part:v[3],depth:0,count:0,at:null};row.count++;if(near>row.depth){row.depth=near;row.at=v.slice(0,3).map(n=>+n.toFixed(2));}found.set(v[3],row);
 }
 const parts=[...found.values()].sort((a,b)=>b.depth-a.depth).map(row=>({...row,depth:+row.depth.toFixed(3)}));
 return {worst:parts[0]?.depth??0,parts,vertices:A.length,triangles:T.length};
};
