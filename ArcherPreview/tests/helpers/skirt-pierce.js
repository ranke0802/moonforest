// What comes through a skirt from within (user 2026-12-26: "왜 다시 말 뚫고 들어감?"), in square centimetres of the picture from the worst of many sides.
//   horse  the horse's body seen where cloth lies between its near and its far face: the cloth is in the horse. Of the saddle, open leather: cloth close behind it.
//   leg    leg seen whose cloth is in it: between that point of the skin and the bone. A leg that shows below the hem is not counted.
//   below  the rest of the leg that is seen: what shows under the hem.
//   skirtPierce({mesh, skirt, joint}) → ({horse, saddle, others, centre}) → {horse, leg, below, at}
// mesh: her body; skirt: numbers of the skirt's corners (ride-cloth.js index); joint(name): node of a joint of hers. horse, saddle, others: meshes.
export const ROUND=[];for(const up of [-.05,.2,.5,.9])for(let k=0;k<12;k++)ROUND.push([k*Math.PI/6+up,up]);
const LEGS=['Left','Right'].flatMap(side=>[[side+'UpLeg',side+'Leg'],[side+'Leg',side+'Foot']]),CELL=.05,FAR=1e9;
const place=mesh=>{mesh.skeleton?.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,out=new Float32Array(p.length);for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++)out[i+k]=p[i]*m[k]+p[i+1]*m[4+k]+p[i+2]*m[8+k]+m[12+k];return out;};

export function skirtPierce({mesh,skirt,joint},{size=200,far=3,fov=.7,sides=ROUND}={}){
 const cloth=new Set(skirt),J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),bones=mesh.skeleton.bones.map(bone=>LEGS.findIndex(([a])=>bone.name.replace('mixamorig:','')===a)),tri=mesh.getIndices();
 const boot=mesh.skeleton.bones.map(bone=>/(Foot|ToeBase)$/.test(bone.name)),count=J.length/4,on=new Int8Array(count).fill(-1);for(let i=0;i<count;i++){let b=0;for(let k=1;k<4;k++)if(W[i*4+k]>W[i*4+b])b=k;b=J[i*4+b];on[i]=boot[b]?9:bones[b];}
 const kind=new Uint8Array(tri.length/3);for(let t=0;t<kind.length;t++){const [a,b,c]=[tri[t*3],tri[t*3+1],tri[t*3+2]];kind[t]=cloth.has(a)&&cloth.has(b)&&cloth.has(c)?1:on[a]>=0&&on[b]>=0&&on[c]>=0?2:0;}
 if(!kind.includes(1)||!kind.includes(2))throw new Error('no skirt or no legs found');
 const S=new Float32Array(size*size),L=new Float32Array(size*size),O=new Float32Array(size*size),D=new Float32Array(size*size),near=new Float32Array(size*size),off=new Float32Array(size*size),deep=new Uint8Array(size*size),cut=new Uint8Array(count),zoom=size/2/Math.tan(fov/2);
 // Which corners of the legs have cloth between them and the bone.
 function cuts(P,end){
  cut.fill(0);const cells=new Map(),rods=LEGS.map(pair=>pair.map(name=>{const node=joint(name);node.computeWorldMatrix(true);const p=node.absolutePosition;return [p.x,p.y,p.z];})),key=(x,y,z)=>(x+512)*1048576+(y+512)*1024+z+512;
  for(let t=0;t<end;t+=3)if(kind[t/3]===1){const at=[0,1,2].map(k=>{const v=[P[tri[t]*3+k],P[tri[t+1]*3+k],P[tri[t+2]*3+k]];return [Math.floor(Math.min(...v)/CELL),Math.floor(Math.max(...v)/CELL)];});for(let x=at[0][0];x<=at[0][1];x++)for(let y=at[1][0];y<=at[1][1];y++)for(let z=at[2][0];z<=at[2][1];z++){const k=key(x,y,z),row=cells.get(k);row?row.push(t):cells.set(k,[t]);}}
  for(let i=0;i<count;i++)if(on[i]>=0&&on[i]<9){
   const [a,b]=rods[on[i]],p=[P[i*3],P[i*3+1],P[i*3+2]],d=b.map((v,k)=>v-a[k]),h=Math.max(0,Math.min(1,p.reduce((s,v,k)=>s+(v-a[k])*d[k],0)/d.reduce((s,v)=>s+v*v,0))),q=a.map((v,k)=>v+d[k]*h),r=q.map((v,k)=>v-p[k]),long=Math.hypot(...r);if(long<.01)continue;
   // a hair's breadth under the skin (two layers may touch) to near the bone
   const from=p.map((v,k)=>v+r[k]*Math.min(.5,.006/long)),to=r.map(v=>v*.7),seen=new Set();
   for(let s=0;s<=4&&!cut[i];s++){const row=cells.get(key(...from.map((v,k)=>Math.floor((v+to[k]*s/4)/CELL))));if(row)for(const t of row){if(seen.has(t))continue;seen.add(t);
    const A=tri[t]*3,B=tri[t+1]*3,C=tri[t+2]*3,e1=[P[B]-P[A],P[B+1]-P[A+1],P[B+2]-P[A+2]],e2=[P[C]-P[A],P[C+1]-P[A+1],P[C+2]-P[A+2]],n=[to[1]*e2[2]-to[2]*e2[1],to[2]*e2[0]-to[0]*e2[2],to[0]*e2[1]-to[1]*e2[0]],det=e1[0]*n[0]+e1[1]*n[1]+e1[2]*n[2];if(Math.abs(det)<1e-12)continue;
    const w=[from[0]-P[A],from[1]-P[A+1],from[2]-P[A+2]],u=(w[0]*n[0]+w[1]*n[1]+w[2]*n[2])/det;if(u<0||u>1)continue;const x=[w[1]*e1[2]-w[2]*e1[1],w[2]*e1[0]-w[0]*e1[2],w[0]*e1[1]-w[1]*e1[0]],v=(to[0]*x[0]+to[1]*x[1]+to[2]*x[2])/det;if(v<0||u+v>1)continue;const h2=(e2[0]*x[0]+e2[1]*x[1]+e2[2]*x[2])/det;if(h2>0&&h2<1){cut[i]=1;break;}}}
  }
 }
 // A picture from forty eight sides takes a hundred thousand triangles each, and most of them are smaller than a picture point: which points
 // a triangle can hold is known from whole numbers kept for its corners (the first point right of and below each, the last left of and above).
 let sheet=new Float32Array(0),spots=new Int32Array(0);const lists=new WeakMap(),flatList=m=>lists.get(m)??lists.set(m,Uint32Array.from(m.getIndices())).get(m),own=Uint32Array.from(tri);
 function flat(o,count,ex,ey,ez,f,r,u){
  if(sheet.length<count){sheet=new Float32Array(count);spots=new Int32Array(count/3*4);}const s=sheet,n=spots,[f0,f1,f2]=f,r0=r[0],r2=r[2],[u0,u1,u2]=u,half=size/2;
  for(let i=0,k=0;i<count;i+=3,k+=4){const x=o[i]-ex,y=o[i+1]-ey,q=o[i+2]-ez,d=x*f0+y*f1+q*f2;s[i]=half+(x*r0+q*r2)/d*zoom;s[i+1]=half-(x*u0+y*u1+q*u2)/d*zoom;s[i+2]=d;n[k]=Math.ceil(s[i]);n[k+1]=Math.floor(s[i]);n[k+2]=Math.ceil(s[i+1]);n[k+3]=Math.floor(s[i+1]);}return s;
 }
 function drawHorse(t,end,s){
  const last=size-1,n=spots;
  for(let q=0;q<end;q+=3){
   const i=t[q],j=t[q+1],k=t[q+2];
   const I=i*4,J=j*4,K=k*4;let x0=n[I],x1=n[I+1],y0=n[I+2],y1=n[I+3];if(n[J]<x0)x0=n[J];if(n[K]<x0)x0=n[K];if(n[J+1]>x1)x1=n[J+1];if(n[K+1]>x1)x1=n[K+1];if(x0<0)x0=0;if(x1>last)x1=last;if(x0>x1)continue;
   if(n[J+2]<y0)y0=n[J+2];if(n[K+2]<y0)y0=n[K+2];if(n[J+3]>y1)y1=n[J+3];if(n[K+3]>y1)y1=n[K+3];if(y0<0)y0=0;if(y1>last)y1=last;if(y0>y1)continue;
   const a=i*3,b=j*3,c=k*3,az=s[a+2],bz=s[b+2],cz=s[c+2];if(az<.05||bz<.05||cz<.05)continue;const ax=s[a],bx=s[b],cx=s[c],ay=s[a+1],by=s[b+1],cy=s[c+1],area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(area)<1e-9)continue;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const v=((bx-x)*(cy-y)-(by-y)*(cx-x))/area,w=((cx-x)*(ay-y)-(cy-y)*(ax-x))/area;if(v<0||w<0||v+w>1)continue;const d=v*az+w*bz+(1-v-w)*cz,at=y*size+x;
    if(d<near[at]){if(near[at]-d>.004)off[at]=near[at];near[at]=d;}else if(d<off[at]&&d-near[at]>.004)off[at]=d;}
  }
 }
 // kinds: of her own body, which triangle is skirt (1) and which leg (2); all else goes to one picture.
 function drawNearest(t,end,s,kinds,rest){
  const last=size-1,n=spots;
  for(let q=0,row=0;q<end;q+=3,row++){
   const i=t[q],j=t[q+1],k=t[q+2];
   const I=i*4,J=j*4,K=k*4;let x0=n[I],x1=n[I+1],y0=n[I+2],y1=n[I+3];if(n[J]<x0)x0=n[J];if(n[K]<x0)x0=n[K];if(n[J+1]>x1)x1=n[J+1];if(n[K+1]>x1)x1=n[K+1];if(x0<0)x0=0;if(x1>last)x1=last;if(x0>x1)continue;
   if(n[J+2]<y0)y0=n[J+2];if(n[K+2]<y0)y0=n[K+2];if(n[J+3]>y1)y1=n[J+3];if(n[K+3]>y1)y1=n[K+3];if(y0<0)y0=0;if(y1>last)y1=last;if(y0>y1)continue;
   const a=i*3,b=j*3,c=k*3,az=s[a+2],bz=s[b+2],cz=s[c+2];if(az<.05||bz<.05||cz<.05)continue;const ax=s[a],bx=s[b],cx=s[c],ay=s[a+1],by=s[b+1],cy=s[c+1],area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(area)<1e-9)continue;
   const what=kinds?kinds[row]:0,Z=what===1?S:what===2?L:rest,bad=what===2&&cut[i]+cut[j]+cut[k]>1?1:0;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const v=((bx-x)*(cy-y)-(by-y)*(cx-x))/area,w=((cx-x)*(ay-y)-(cy-y)*(ax-x))/area;if(v<0||w<0||v+w>1)continue;const d=v*az+w*bz+(1-v-w)*cz,at=y*size+x;if(d<Z[at]){Z[at]=d;if(what===2)deep[at]=bad;}}
  }
 }
 return ({horse,saddle=[],others=[],centre})=>{
  const P=place(mesh),end=mesh.subMeshes[0].indexCount;cuts(P,end);
  const parts=[{o:P,t:own,end,own:true},...horse.map(m=>({m,z:'h'})),...saddle.map(m=>({m,z:'s'})),...others.filter(m=>m!==mesh).map(m=>({m}))].map(row=>row.own?row:{...row,o:place(row.m),t:flatList(row.m),end:row.m.getIndices().length}),out={horse:0,leg:0,below:0,at:{}};
  for(const [round,up] of sides){
   const f=[-Math.sin(round)*Math.cos(up),-Math.sin(up),-Math.cos(round)*Math.cos(up)],l=Math.hypot(f[0],f[2]),r=[-f[2]/l,0,f[0]/l],u=[-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]],ex=centre.x-f[0]*far,ey=centre.y-f[1]*far,ez=centre.z-f[2]*far;for(const z of [S,L,O,D,near,off])z.fill(FAR);
   for(const part of parts){const s=flat(part.o,part.o.length,ex,ey,ez,f,r,u);
    if(part.z==='h')drawHorse(part.t,part.end,s);else drawNearest(part.t,part.end,s,part.own?kind:null,part.z==='s'?D:O);
   }
   const popped=i=>{const h=near[i],d=D[i],first=Math.min(h,d);if(!(first<S[i]&&first<L[i]&&first<O[i]&&S[i]<FAR))return false;return d<h?S[i]-d<.03:S[i]<off[i]&&S[i]-h<.4&&off[i]<FAR;},seen=i=>L[i]<FAR&&L[i]<S[i]&&L[i]<O[i]&&L[i]<D[i]&&L[i]<near[i],through=i=>seen(i)&&deep[i]===1,sum=(test,z)=>{let cm=0;for(let i=size;i<S.length-size;i++)if(test(i)&&test(i-1)+test(i+1)+test(i-size)+test(i+size)>1)cm+=(z(i)/zoom)**2*1e4;return cm;};
   const now={horse:sum(popped,i=>Math.min(near[i],D[i])),leg:sum(through,i=>L[i]),below:sum(i=>seen(i)&&!through(i),i=>L[i])};for(const k in now)if(now[k]>out[k]){out[k]=now[k];out.at[k]=[round,up].map(v=>Math.round(v*180/Math.PI)).join('/');if(process.env.MARK&&k!=='below'&&now[k]>5)(out.pictures??={})[k]={size,of:i=>popped(i)?1:through(i)?2:[S,L,near,D,O].reduce((m,z,n)=>z[i]<m[1]?[n+3,z[i]]:m,[0,FAR])[0]};if(out.pictures?.[k]?.of)out.pictures[k]={size,dots:Uint8Array.from({length:size*size},(_,i)=>out.pictures[k].of(i))};}
  }
  return out;
 };
}
