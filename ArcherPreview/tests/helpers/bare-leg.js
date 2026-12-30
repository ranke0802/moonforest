// How much of her thighs is to be seen from round about (user 2026-12-26: neither bare leg nor what is under the skirt may show). Everything drawn is laid out as it
// is drawn and rastered from each side into a small depth picture; what counts is a picture point whose nearest triangle hangs on a thigh bone, with neighbours that
// do too (a lone point is a seam between two triangles). bareLeg(asset) → (others, centre) → square centimetres from the worst side.
export const SIDES=[];for(const up of [-.12,.18,.55])for(let k=0;k<10;k++)SIDES.push([k*Math.PI/5+up,up]);
// skin: not the four faces of the disc that closes the apprentice's skirt from within (flat, 60 cm over the ground as it was made, its corners carried by the thighs): cloth, painted as cloth.
export function bareLeg(asset,{size=170,far=3.2,fov=.62,skin=false}={}){
 const legs=new Map(),drawn=mesh=>mesh.getTotalVertices?.()&&mesh.isEnabled()&&!/silhouette|outline/i.test(mesh.name)&&!mesh.metadata?.moonforestOutline;
 for(const mesh of asset.meshes){if(!mesh.getTotalVertices?.()||!mesh.skeleton||/silhouette|outline/i.test(mesh.name))continue;const joints=mesh.getVerticesData('matricesIndices'),weights=mesh.getVerticesData('matricesWeights'),tri=mesh.getIndices(),thigh=mesh.skeleton.bones.map(bone=>/UpLeg$/.test(bone.name)),is=i=>{let b=0;for(let k=1;k<4;k++)if(weights[i*4+k]>weights[i*4+b])b=k;return thigh[joints[i*4+b]];},own=new Uint8Array(tri.length/3),made=skin?mesh.getVerticesData('position'):null,disc=i=>[0,1,2].every(k=>Math.abs(made[tri[i*3+k]*3+1]-.605)<.012);for(let i=0;i<own.length;i++)own[i]=is(tri[i*3])&&is(tri[i*3+1])&&is(tri[i*3+2])&&!(made&&disc(i))?1:0;legs.set(mesh,own);}
 const depth=new Float32Array(size*size),what=new Uint8Array(size*size),zoom=size/2/Math.tan(fov/2);
 if(![...legs.values()].some(own=>own.includes(1)))throw new Error('no thighs found');
 return (others,centre)=>{
  const parts=[...new Set([...legs.keys(),...others.filter(drawn)])].map(mesh=>{mesh.skeleton?.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,out=new Float32Array(p.length);for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++)out[i+k]=p[i]*m[k]+p[i+1]*m[4+k]+p[i+2]*m[8+k]+m[12+k];return {out,tri:mesh.getIndices(),end:mesh.subMeshes?.[0]?.indexCount??mesh.getIndices().length,own:legs.get(mesh)};});
  let most=0,side=null;
  for(const [round,up] of SIDES){
   const f=[-Math.sin(round)*Math.cos(up),-Math.sin(up),-Math.cos(round)*Math.cos(up)],l=Math.hypot(f[0],f[2]),r=[-f[2]/l,0,f[0]/l],u=[-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]],ex=centre.x-f[0]*far,ey=centre.y-f[1]*far,ez=centre.z-f[2]*far;depth.fill(1e9);what.fill(0);
   for(const {out,tri,end,own} of parts){const s=new Float32Array(out.length);for(let i=0;i<out.length;i+=3){const x=out[i]-ex,y=out[i+1]-ey,z=out[i+2]-ez,d=x*f[0]+y*f[1]+z*f[2];s[i]=size/2+(x*r[0]+z*r[2])/d*zoom;s[i+1]=size/2-(x*u[0]+y*u[1]+z*u[2])/d*zoom;s[i+2]=d;}
    for(let t=0;t<end;t+=3){const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3;if(s[a+2]<.05||s[b+2]<.05||s[c+2]<.05)continue;const ax=s[a],ay=s[a+1],bx=s[b],by=s[b+1],cx=s[c],cy=s[c+1],x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(size-1,Math.floor(Math.max(ax,bx,cx))),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(size-1,Math.floor(Math.max(ay,by,cy))),area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(x0>x1||y0>y1||Math.abs(area)<1e-9)continue;
     for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const p=((bx-x)*(cy-y)-(by-y)*(cx-x))/area,q=((cx-x)*(ay-y)-(cy-y)*(ax-x))/area;if(p<0||q<0||p+q>1)continue;const d=p*s[a+2]+q*s[b+2]+(1-p-q)*s[c+2],at=y*size+x;if(d<depth[at]){depth[at]=d;what[at]=own?own[t/3]:0;}}}}
   let seen=0;for(let i=size;i<what.length-size;i++)if(what[i]&&what[i-1]+what[i+1]+what[i-size]+what[i+size]>1)seen+=(depth[i]/zoom)**2*1e4;if(seen>most){most=seen;side=[round,up].map(v=>Math.round(v*180/Math.PI));}
  }
  return {most,side};
 };
}
