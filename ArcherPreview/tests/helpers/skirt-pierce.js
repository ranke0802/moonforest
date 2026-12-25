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
 return ({horse,saddle=[],others=[],centre})=>{
  const P=place(mesh),end=mesh.subMeshes[0].indexCount;cuts(P,end);
  const parts=[{o:P,t:tri,end,own:true},...horse.map(m=>({m,z:'h'})),...saddle.map(m=>({m,z:'s'})),...others.filter(m=>m!==mesh).map(m=>({m}))].map(row=>row.own?row:{...row,o:place(row.m),t:row.m.getIndices(),end:row.m.getIndices().length}),out={horse:0,leg:0,below:0,at:{}};
  for(const [round,up] of sides){
   const f=[-Math.sin(round)*Math.cos(up),-Math.sin(up),-Math.cos(round)*Math.cos(up)],l=Math.hypot(f[0],f[2]),r=[-f[2]/l,0,f[0]/l],u=[-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]],ex=centre.x-f[0]*far,ey=centre.y-f[1]*far,ez=centre.z-f[2]*far;for(const z of [S,L,O,D,near,off])z.fill(FAR);
   for(const {o,t,end,own,z} of parts){
    const s=new Float32Array(o.length);for(let i=0;i<o.length;i+=3){const x=o[i]-ex,y=o[i+1]-ey,q=o[i+2]-ez,d=x*f[0]+y*f[1]+q*f[2];s[i]=size/2+(x*r[0]+q*r[2])/d*zoom;s[i+1]=size/2-(x*u[0]+y*u[1]+q*u[2])/d*zoom;s[i+2]=d;}
    for(let q=0;q<end;q+=3){
     const i=t[q],j=t[q+1],k=t[q+2],a=i*3,b=j*3,c=k*3;if(s[a+2]<.05||s[b+2]<.05||s[c+2]<.05)continue;const ax=s[a],ay=s[a+1],bx=s[b],by=s[b+1],cx=s[c],cy=s[c+1],x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(size-1,Math.floor(Math.max(ax,bx,cx))),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(size-1,Math.floor(Math.max(ay,by,cy)));if(x0>x1||y0>y1)continue;
     const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(area)<1e-9)continue;const what=own?kind[q/3]:0,Z=z==='s'?D:what===1?S:what===2?L:O,bad=what===2&&cut[i]+cut[j]+cut[k]>1?1:0;
     for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const v=((bx-x)*(cy-y)-(by-y)*(cx-x))/area,w=((cx-x)*(ay-y)-(cy-y)*(ax-x))/area;if(v<0||w<0||v+w>1)continue;const d=v*s[a+2]+w*s[b+2]+(1-v-w)*s[c+2],at=y*size+x;
      if(z==='h'){if(d<near[at]){if(near[at]-d>.004)off[at]=near[at];near[at]=d;}else if(d<off[at]&&d-near[at]>.004)off[at]=d;}else if(d<Z[at]){Z[at]=d;if(what===2)deep[at]=bad;}}
    }
   }
   const popped=i=>{const h=near[i],d=D[i],first=Math.min(h,d);if(!(first<S[i]&&first<L[i]&&first<O[i]&&S[i]<FAR))return false;return d<h?S[i]-d<.03:S[i]<off[i]&&S[i]-h<.4&&off[i]<FAR;},seen=i=>L[i]<FAR&&L[i]<S[i]&&L[i]<O[i]&&L[i]<D[i]&&L[i]<near[i],through=i=>seen(i)&&deep[i]===1,sum=(test,z)=>{let cm=0;for(let i=size;i<S.length-size;i++)if(test(i)&&test(i-1)+test(i+1)+test(i-size)+test(i+size)>1)cm+=(z(i)/zoom)**2*1e4;return cm;};
   const now={horse:sum(popped,i=>Math.min(near[i],D[i])),leg:sum(through,i=>L[i]),below:sum(i=>seen(i)&&!through(i),i=>L[i])};for(const k in now)if(now[k]>out[k]){out[k]=now[k];out.at[k]=[round,up].map(v=>Math.round(v*180/Math.PI)).join('/');if(process.env.MARK&&k!=='below'&&now[k]>5)(out.pictures??={})[k]={size,of:i=>popped(i)?1:through(i)?2:[S,L,near,D,O].reduce((m,z,n)=>z[i]<m[1]?[n+3,z[i]]:m,[0,FAR])[0]};if(out.pictures?.[k]?.of)out.pictures[k]={size,dots:Uint8Array.from({length:size*size},(_,i)=>out.pictures[k].of(i))};}
  }
  return out;
 };
}
