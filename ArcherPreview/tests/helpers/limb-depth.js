// How deep somebody's own hands and forearms stand in the rest of him, where he is drawn (scripts/check-penetration.js for one body with itself): the skin is laid
// out once, each hand and forearm is tested against every triangle that is not of the same arm, by rays along the three axes, two of which have to say "inside".
// limbDepth(asset) → () => {handL, armL, handR, armR} in centimetres.
const L=1,R=2,NAME=n=>/^(LeftHand|LeftForeArm)|^hand_\w+L$|^cloth_(?:sv|el)L\w?$|^arm_\w+?L\w?$/.test(n)?L:/^(RightHand|RightForeArm)|^hand_\w+R$|^cloth_(?:sv|el)R\w?$|^arm_\w+?R\w?$/.test(n)?R:/^LeftArm/.test(n)?4|L:/^RightArm/.test(n)?4|R:0;
const CELL=.03,AXES=[[1,2],[0,2],[0,1]],key=(i,j)=>i*100003+j;
export function limbDepth(asset){
 const skins=asset.meshes.filter(m=>m.getTotalVertices?.()&&m.skeleton&&m.isVisible!==false&&!/outline|ink|shadow/i.test(m.name)&&!m.metadata?.moonforestOutline).map(mesh=>{
  const p=mesh.getVerticesData('position'),joints=mesh.getVerticesData('matricesIndices'),weights=mesh.getVerticesData('matricesWeights'),n=p.length/3,tri=mesh.getIndices(),names=mesh.skeleton.bones.map(b=>b.name.replace('mixamorig:','')),side=new Uint8Array(n),hand=new Uint8Array(n),used=new Uint8Array(n),own=new Uint8Array(tri.length/3);
  for(const i of tri)used[i]=1;for(let i=0;i<n;i++){let b=0;for(let k=1;k<4;k++)if(weights[i*4+k]>weights[i*4+b])b=k;const name=names[joints[i*4+b]]??'';side[i]=NAME(name);hand[i]=/^hand_|Hand/.test(name)?1:0;}
  for(let t=0;t<own.length;t++)for(let k=0;k<3;k++)own[t]|=side[tri[t*3+k]]&3;
  return {mesh,p,joints,weights,n,tri,side,hand,used,own,out:new Float32Array(n*3)};});
 return ()=>{
  const points=[],lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9],T=[],own=[],grids=AXES.map(()=>new Map()),found={handL:0,armL:0,handR:0,armR:0};
  for(const s of skins){s.mesh.skeleton.prepare(true);const B=s.mesh.skeleton.getTransformMatrices(s.mesh),w=s.mesh.computeWorldMatrix(true).m,{p,joints,weights,out}=s;
   for(let i=0;i<s.n;i++){if(!s.used[i])continue;const x=p[i*3],y=p[i*3+1],z=p[i*3+2];let a=0,b=0,c=0;for(let k=0;k<4;k++){const q=weights[i*4+k],o=joints[i*4+k]*16;if(!q)continue;a+=q*(x*B[o]+y*B[o+4]+z*B[o+8]+B[o+12]);b+=q*(x*B[o+1]+y*B[o+5]+z*B[o+9]+B[o+13]);c+=q*(x*B[o+2]+y*B[o+6]+z*B[o+10]+B[o+14]);}
    for(let k=0;k<3;k++)out[i*3+k]=a*w[k]+b*w[4+k]+c*w[8+k]+w[12+k];if(s.side[i]===L||s.side[i]===R){const v=[out[i*3],out[i*3+1],out[i*3+2]];points.push([v,s.side[i],(s.hand[i]?'hand':'arm')+(s.side[i]===L?'L':'R')]);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}}}}
  for(const {out,tri,own:mine} of skins)for(let q=0;q<tri.length;q+=3){if(mine[q/3]===3)continue;const a=tri[q]*3,b=tri[q+1]*3,c=tri[q+2]*3;let id=-1;
   for(let k=0;k<3;k++){const [u,v]=AXES[k],u0=Math.min(out[a+u],out[b+u],out[c+u]),u1=Math.max(out[a+u],out[b+u],out[c+u]),v0=Math.min(out[a+v],out[b+v],out[c+v]),v1=Math.max(out[a+v],out[b+v],out[c+v]);if(u1<lo[u]||u0>hi[u]||v1<lo[v]||v0>hi[v])continue;
    if(id<0){id=T.length;T.push([out[a],out[a+1],out[a+2],out[b],out[b+1],out[b+2],out[c],out[c+1],out[c+2]]);own.push(mine[q/3]);}
    for(let i=Math.floor(u0/CELL);i<=Math.floor(u1/CELL);i++)for(let j=Math.floor(v0/CELL);j<=Math.floor(v1/CELL);j++){const at=key(i,j),row=grids[k].get(at);if(row)row.push(id);else grids[k].set(at,[id]);}}}
  for(const [v,side,name] of points){let votes=0,near=9e9;
   for(let k=0;k<3;k++){const [u,w]=AXES[k],row=grids[k].get(key(Math.floor(v[u]/CELL),Math.floor(v[w]/CELL)));let above=0,below=0,most=9e9;if(!row)continue;
    for(const id of row){if(own[id]&side)continue;const t=T[id],x=v[u]+1.7e-6,y=v[w]+2.3e-6,cx=t[6+u],cy=t[6+w],d=(t[3+w]-cy)*(t[u]-cx)+(cx-t[3+u])*(t[w]-cy);if(Math.abs(d)<1e-14)continue;const s=((t[3+w]-cy)*(x-cx)+(cx-t[3+u])*(y-cy))/d,r=((cy-t[w])*(x-cx)+(t[u]-cx)*(y-cy))/d;if(s<0||r<0||s+r>1)continue;const h=s*t[k]+r*t[3+k]+(1-s-r)*t[6+k]-v[k];if(h>0)above++;else below++;most=Math.min(most,Math.abs(h));}
    if(above&1&&below&1){votes++;near=Math.min(near,most);}}
   if(votes>1)found[name]=Math.max(found[name],near*100);}
  return found;
 };
}
