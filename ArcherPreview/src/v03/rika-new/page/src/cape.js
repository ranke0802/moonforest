// (copied from the comparison page by sync.sh: do not change here)
// The old Rika's cape (the game's own, royal-cape-mesh.js: purple, gathered at the shoulders, two gold clasps) on the new one. The cloth itself is the game's (cape-cloth-sim.js, untouched). What it
// hangs from is made anew here: there it rode on the steel of her breast alone; here it lies on a shirt, round its standing collar, over the shoulders and down to the clasps, and goes with her collar
// bones. All of it is one sheet from the collar to the hem. Nothing is made before the cape is put on for the first time; taken off it costs nothing.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {writeVertices} from '../../../../vertex-write.js';
import {createJointLine} from '../../../../pose-matrices.js';
import {applyCharacterSurfaceStyle} from '../../../../character-style.js';
import {CAPE_WIND_PRESETS,CAPSULE_STRIDE,CLOTH_TUNING,GUARD_STRIDE,createClothSim} from '../../../../v03/cape-cloth-sim.js';
import {picture} from '../../files.js';
import {dataUrl} from '../../files.js';

const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
// Metres of her bind pose with the arms let down (`hang`). A place on her shoulders is told by x (her left), by the angle round a line from shoulder to shoulder at y, z (0 up, + to the front) and by
// the height over the shirt there.
export const CAPE=Object.freeze({
 hang:74*D,y:1.215,z:0,
 // the cloth as the game reckons it (rows, columns), `by`: columns drawn for each of them; its length in the middle, how much less at the sides, its width at the hem, half its thickness
 rows:11,cols:13,by:3,long:.80,side:.06,hem:.90,half:.0022,
 // the upper edge from the middle of her neck round the collar and out along the shoulder: x, angle
 rim:[[0,-17.5],[.022,-16.5],[.042,-12.5],[.061,-6],[.086,-4],[.113,-2.5],[.141,-1],[.168,0]],
 // the outer edge, one line from the clasp over the shoulder and down the back of the sleeve: angle, x
 edge:[[-110,.162],[-75,.170],[-45,.176],[-20,.176],[0,.168],[22,.148],[43,.119],[64,.093],[70,.088]],
 // with an arm up the cloth slides off that shoulder towards the neck: the same two lines then, and between which angles of the upper arm (hanging 0) it goes from one to the other
 up:{rim:[[0,-17.5],[.022,-16.5],[.042,-12.5],[.060,-7],[.072,-7],[.084,-8],[.096,-10],[.107,-13]],edge:[[-110,.152],[-75,.146],[-45,.132],[-25,.115],[-13,.107],[10,.101],[40,.097],[64,.093],[70,.088]],share:.97,from:62*D,to:122*D},
 // where the cloth begins to hang: angle in the middle and at the ends; rows laid on her down to there; how deep it is gathered there
 line:[-53,-68],deep:6,gather:.006,
 clasp:{x:[.071,.093],angle:64,size:.0185},stations:7,
 // folds of a heavy cloth: where the hollows between them run (share of the width), how high they stand
 hollows:[0,.105,.235,.36,.49,.625,.75,.885,1],fold:.021,
 // in the air: how much of her rise and fall the cloth does not feel (all of it threw the cape up round her neck like a scarf); falling: how hard the air spreads it sideways and backwards and how much
 // it fills it (m/s2); how far under her shoulders the hem stays at least; landed: what draws it down again
 fly:{spare:.56,wide:22,back:15,fill:15,under:.36,down:12,settle:.5},
 // of what the upper arm would take along, the shoulder piece gives this much to the collar bone; the rest: how it keeps off the shirt
 share:.62,air:.0075,least:.0062,sink:.05,reach:.026,most:.045,shirted:5,beside:.045,stray:.022,thin:.0145,
});
// joints whose skin lies under the cape or beside it
const UNDER=/^(Spine\d?|Neck|(Left|Right)(Shoulder|Arm|ForeArm)|half_arm[LR]|scapula[LR]|trap[LR]|delt[LR]|sleeve[LR]|pit[LR]|axfront[LR]|axrear[LR]|half_fore[LR]|cloth_puff[LR]\d?|cloth_bl\d|cloth_col[LR]|cloth_lace|cloth_side[LR]|bust_[LR]|fold_[LR]|Hips)$/;
const short=n=>n.replace(/^.*mixamorig:/,'');
const shade=(nx,ny,nz,k)=>(.81+.23*clamp((nx*-.45+ny*.56+nz*-.69)*.5+.5,0,1))*k;// royal-cape-mesh.js matteFoldShade
// a smooth line through points [t, value]
const line=(T,at,v=1)=>{let i=0;while(i<T.length-2&&at>T[i+1][0])i++;const p=T[i],q=T[i+1],o=T[i-1]??p,r=T[i+2]??q,h=q[0]-p[0],t=clamp((at-p[0])/h,0,1),m0=(q[v]-o[v])/(q[0]-o[0])*h,m1=(r[v]-p[v])/(r[0]-p[0])*h,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*p[v]+(t3-2*t2+t)*m0+(3*t2-2*t3)*q[v]+(t3-t2)*m1;};

// ---- her body with the arms down: every corner under the cape, and how far out the shirt lies in each direction
function readBody(rika){
 const mesh=rika.record.encounter.asset.meshes.filter(m=>m.skeleton&&m.getTotalVertices()&&!m.metadata?.moonforestOutline&&!/outline/i.test(m.name)&&m.metadata?.skirtLining===undefined).map(m=>{const w=m.getVerticesData('matricesWeights'),j=m.getVerticesData('matricesIndices'),b=m.skeleton.bones;let n=0;for(let i=0;i<w.length;i+=4)if(/^(bust_|LeftArm|half_arm)/.test(short(b[j[i]].name)))n++;return [n,m];}).sort((a,b)=>b[0]-a[0])[0][1];
 const bones=mesh.skeleton.bones,names=bones.map(b=>short(b.name)),joints=[],slot=new Map();
 const P=mesh.getVerticesData('position'),N=mesh.getVerticesData('normal'),J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),I=mesh.getIndices();
 names.forEach((n,i)=>{if(!UNDER.test(n))return;slot.set(i,joints.length);const inv=bones[i].getAbsoluteInverseBindMatrix().clone(),at=Matrix.Invert(inv);joints.push({name:n,node:bones[i].getTransformNode?.()??bones[i]._linkedTransformNode,inv,at:[at.m[12],at.m[13],at.m[14]]});});
 const still=[0,1].map(i=>rika.girdle?.skin?.still(i,CAPE.hang)),ref=joints.map(j=>{const own=still[0]?.get(j.name)??still[1]?.get(j.name);if(own)return own;const s=/^(Left|.*L\d?$)/.test(j.name)?1:-1,arm=/^(Left|Right)(Arm|ForeArm)$|^half_fore|^cloth_puff/.test(j.name),half=/^half_arm/.test(j.name);if(!arm&&!half)return Matrix.Identity();
  const pivot=joints.find(k=>k.name===(s>0?'LeftArm':'RightArm')).at,a=-s*CAPE.hang*(half?.5:1);return Matrix.Translation(-pivot[0],-pivot[1],-pivot[2]).multiply(Matrix.RotationZ(a)).multiply(Matrix.Translation(...pivot));});
 const n=P.length/3,Q=new Float32Array(P.length),K=new Float32Array(P.length),use=new Uint8Array(n);
 for(let i=0;i<n;i++){const y=P[i*3+1];if(y<1.0||Math.abs(P[i*3])>.36)continue;let ok=true;const p=[0,0,0],q=[0,0,0];for(let k=0;k<4;k++){const w=W[i*4+k];if(!w)continue;const s=slot.get(J[i*4+k]);if(s===undefined){ok=false;break;}const m=ref[s].m;for(let a=0;a<3;a++){p[a]+=w*(P[i*3]*m[a]+P[i*3+1]*m[4+a]+P[i*3+2]*m[8+a]+m[12+a]);q[a]+=w*(N[i*3]*m[a]+N[i*3+1]*m[4+a]+N[i*3+2]*m[8+a]);}}
  if(!ok)continue;use[i]=1;Q.set(p,i*3);K.set(q,i*3);}
 const tris=[];for(let t=0;t<I.length;t+=3)if(use[I[t]]&&use[I[t+1]]&&use[I[t+2]])tris.push(I[t],I[t+1],I[t+2]);
 return {mesh,joints,slot,ref,P,N,J,W,Q,K,use,tris};
}
// how far out the shirt lies: a table over x and angle
function relief(body){
 const X0=-.20,DX=.01,NX=41,A0=-150,DA=5,NA=47,r=new Float32Array(NX*NA),{Q,tris}=body,y0=CAPE.y,z0=CAPE.z;
 // each triangle cut with the planes x = const: pieces of line, and these with the rays
 for(let t=0;t<tris.length;t+=3){const a=tris[t]*3,b=tris[t+1]*3,c=tris[t+2]*3,lo=Math.min(Q[a],Q[b],Q[c]),hi=Math.max(Q[a],Q[b],Q[c]);for(let i=Math.max(0,Math.ceil((lo-X0)/DX));i<NX;i++){const x=X0+i*DX;if(x>hi)break;const cut=[];for(const [p,q] of [[a,b],[b,c],[c,a]]){const u=Q[p],v=Q[q];if((u-x)*(v-x)>0||u===v)continue;const k=(x-u)/(v-u);cut.push([Q[p+1]+(Q[q+1]-Q[p+1])*k-y0,Q[p+2]+(Q[q+2]-Q[p+2])*k-z0]);}if(cut.length<2)continue;
  const [p,q]=cut,g0=Math.atan2(p[1],p[0])/D,g1=Math.atan2(q[1],q[0])/D;if(Math.abs(g0-g1)>120)continue;for(let k=Math.max(0,Math.ceil((Math.min(g0,g1)-.6-A0)/DA));k<NA&&A0+k*DA<=Math.max(g0,g1)+.6;k++){const g=(A0+k*DA)*D,dy=Math.cos(g),dz=Math.sin(g),ey=q[0]-p[0],ez=q[1]-p[1],det=dy*ez-dz*ey;let far;if(Math.abs(det)<1e-9)far=Math.hypot(...p);else far=(p[0]*ez-p[1]*ey)/det;if(far>0&&far<.26)r[i*NA+k]=Math.max(r[i*NA+k],Math.min(far,Math.max(Math.hypot(...p),Math.hypot(...q))+.004));}}}
 for(let pass=0;pass<4;pass++)for(let i=0;i<NX;i++)for(let k=0;k<NA;k++)if(!r[i*NA+k]){let s=0,n=0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=k+b;if(u<0||v<0||u>=NX||v>=NA||!r[u*NA+v])continue;s+=r[u*NA+v];n++;}if(n)r[i*NA+k]=s/n;}
 return {r,at(x,deg){const i=clamp((x-X0)/DX,0,NX-1.001),k=clamp((deg-A0)/DA,0,NA-1.001),a=Math.floor(i),b=Math.floor(k),f=i-a,g=k-b,v=(u,w)=>r[u*NA+w];return (v(a,b)*(1-g)+v(a,b+1)*g)*(1-f)+(v(a+1,b)*(1-g)+v(a+1,b+1)*g)*f;}};
}
// ---- the part laid on her, as a net of places: rows from the collar down to where the cloth hangs, columns from her right to her left; two wings in front
function net(shape,lie=CAPE){
 const F=(CAPE.cols-1)*CAPE.by+1,M=(F-1)/2,H=CAPE.deep,rows=[],V=[],total=.16+CAPE.long,put=(x,deg,h,u,v,ao,out)=>{const far=shape.at(x,deg)+h;V.push({p:[x,CAPE.y+Math.cos(deg*D)*far,CAPE.z+Math.sin(deg*D)*far],h,out,slide:smooth(.38,.62,out),uv:[.03+u*.94,(.03+v*.94)*.80],ao});return V.length-1;};
 const T=lie.rim.map(([x,d],i)=>[i/(lie.rim.length-1),x,d]),mirror=[[-T[1][0],-T[1][1],T[1][2]],...T],rim=a=>[line(mirror,a,1),line(mirror,a,2)],edge=deg=>line(lie.edge,deg),top=rim(1)[1];
 for(let r=0;r<=H;r++){const row=[],t=r/H,k=t*t*(3-2*t),out=mix(top,CAPE.line[1],t),wide=edge(CAPE.line[1]);for(let c=0;c<F;c++){const frac=c/M-1,a=Math.abs(frac),s=Math.sign(frac)||1,wave=Math.cos(frac*Math.PI*4)*(1-a**6),[x0,d0]=rim(a),d1=mix(CAPE.line[0],CAPE.line[1],a*a);
   const x=mix(x0,a*wide,k)+a**5*(edge(out)-mix(rim(1)[0],wide,k)),deg=mix(d0,d1,t);
   row.push(put(s*x,deg,mix(.0065,.0100,t)*(1-.4*a**6)+CAPE.gather*wave*t**1.3,.02+c/(F-1)*.96,t*.16/total,(r?1:.95)*(1+wave*.07*t),a));}rows.push(row);}
 const quads=[],parts=[],flat=(g,f)=>{const start=quads.length;for(let r=0;r<g.length-1;r++)for(let c=0;c<g[0].length-1;c++)quads.push(f?[g[r][c+1],g[r][c],g[r+1][c+1],g[r+1][c]]:[g[r][c],g[r][c+1],g[r+1][c],g[r+1][c+1]]);parts.push([start,quads.length]);};flat(rows,false);
 // the wings go on from the outer part of the upper edge: from beside the collar to the end of the shoulder
 const S=CAPE.stations,first=Math.round(M*3/(CAPE.rim.length-1)),e=CAPE.clasp,wings=[-1,1].map(s=>{const cols=[];for(let c=first;c<=M;c++)cols.push(c);const g=[cols.map(c=>rows[0][M+s*c])],lo=rim(first/M)[0],hi=rim(1)[0];
  for(let r=1;r<=S;r++){const t=r/S,row=[];cols.forEach((c,i)=>{const [x0,d0]=rim(c/M),q=i/(cols.length-1),deg=mix(d0,e.angle+(q-.5)*-3,t),outer=edge(mix(top,e.angle-1.5,t)),inner=mix(lo,e.x[0],t**1.35),w=mix((x0-lo)/(hi-lo),q,t),fold=Math.cos(q*Math.PI*3.2);
    row.push(put(s*(inner+(outer-inner)*w),deg,(.0085+.0045*Math.sin(t*Math.PI)+fold*.0022*(.3+t*.7))*(1-.35*q**4*(1-t)),s>0?.60+q*.36:.40-q*.36,t*.30,(t>.95?.90:1-.02*t)*(1+fold*.075*t),.5+q*.5));});g.push(row);}
  flat(g,s>0);return g;});
 return {V,rows,quads,parts,wings,F,M};
}

// Rods that stand for her trunk and her skirt: each from one place to another, each place told in the frame of a joint. The skirt: strips 1..7 (0 is in front), from the strip's lower joint to the hem,
// moved in from the cloth by the rod's own thickness.
function rodsOf(mesh,r=.082){
 const bones=mesh.skeleton.bones,names=bones.map(b=>short(b.name)),P=mesh.getVerticesData('position'),J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),at=i=>{const m=Matrix.Invert(bones[i].getAbsoluteInverseBindMatrix()).m;return [m[12],m[13],m[14]];},out=[],node=i=>bones[i].getTransformNode?.()??bones[i]._linkedTransformNode,
  rod=(a,p,b,q,r)=>{const i=names.indexOf(a),j=names.indexOf(b);if(i<0||j<0)return;const line=[];for(const [k,v] of [[i,p],[j,q]]){const t=Vector3.TransformCoordinates(new Vector3(...v),bones[k].getAbsoluteInverseBindMatrix());line.push(t.x,t.y,t.z);}out.push({a:node(i),b:node(j),line,r});};
 for(const x of [-1,1])rod('Spine',[x*.058,1.015,.012],'Spine2',[x*.068,1.225,-.004],.086);
 rod('Hips',[-.052,.970,.012],'Hips',[.052,.970,.012],.100);
 const ring=[0,1,2,3,4,5,6,7].map(i=>names.indexOf('cloth_sk'+i+'B'));if(ring.some(i=>i<0))return out;const mid=ring.map(at),mx=mid.reduce((s,p)=>s+p[0],0)/8,mz=mid.reduce((s,p)=>s+p[2],0)/8;
 for(let i=1;i<8;i++){const b=ring[i],own=[],a=Math.atan2(mid[i][0]-mx,mid[i][2]-mz);for(let v=0;v<P.length/3;v++){let w=0;for(let k=0;k<4;k++)if(J[v*4+k]===b)w+=W[v*4+k];if(w<.45)continue;const x=P[v*3]-mx,y=P[v*3+1],z=P[v*3+2]-mz,g=Math.atan2(x,z)-a;if(Math.abs(Math.atan2(Math.sin(g),Math.cos(g)))<.42)own.push([Math.hypot(x,z),y]);}
  if(own.length<6)continue;const lo=Math.min(...own.map(q=>q[1])),hi=Math.max(...own.map(q=>q[1])),far=(y0,y1)=>{const l=own.filter(q=>q[1]>=y0&&q[1]<=y1).map(q=>q[0]).sort((p,q)=>p-q);return l.length?l[Math.floor(l.length*.85)]:mid[i][0];},y1=lo+.034,y0=Math.min(hi,mid[i][1]+.02),R1=far(lo,lo+.03)-r,R0=far(y0-.03,y0+.03)-r,p=(R,y)=>[mx+Math.sin(a)*R,y,mz+Math.cos(a)*R];rod(names[b],p(R0,y0),names[b],p(R1,y1),r);if(i>1&&i<7)rod('cloth_sk'+i+'A',p(.098-r+(i===4?0:.006),1.02),names[b],p(R0,y0),r);}
 return out;
}

export function createCape({scene,rika,shadows=null,sheath=()=>null}){
 let on=false,made=null;const root=rika.root;
 function build(){
  const body=readBody(rika),shape=relief(body),{V,rows,quads,parts,wings,F}=net(shape),n=V.length,nj=body.joints.length;
  // which corners of the shirt each place lies on: the nearest few, their joints shared out, then smoothed over the neighbours
  const near=[];for(let i=0;i<body.use.length;i++)if(body.use[i])near.push(i);
  const beside=V.map(()=>new Set());for(const [a,b,c,d] of quads)for(const [p,q] of [[a,b],[c,d],[a,c],[b,d]]){beside[p].add(q);beside[q].add(p);}
  const idx=name=>body.joints.findIndex(j=>j.name===name);
  // the nearest few corners share out their joints, smoothed over the neighbours; then back into the bind pose, so that her joints carry the place as they carry the shirt
  const bind=(V,give)=>{
   const share=V.map(v=>{const best=[];for(const i of near){const d=(body.Q[i*3]-v.p[0])**2+(body.Q[i*3+1]-v.p[1])**2+(body.Q[i*3+2]-v.p[2])**2;if(best.length<10||d<best[9][0]){best.push([d,i]);best.sort((a,b)=>a[0]-b[0]);if(best.length>10)best.pop();}}
    const w=new Float64Array(nj);let sum=0;for(const [d,i] of best){const g=1/(d+1e-5);for(let k=0;k<4;k++){const q=body.W[i*4+k];if(q){w[body.slot.get(body.J[i*4+k])]+=q*g;sum+=q*g;}}}for(let k=0;k<nj;k++)w[k]/=sum;return w;});
   for(const w of share)for(const s of ['Left','Right']){const to=idx(s+'Shoulder'),c=s[0];for(const from of [s+'Arm','half_arm'+c,'delt'+c,'sleeve'+c,'pit'+c,'axfront'+c,'axrear'+c,s+'ForeArm','cloth_puff'+c]){const k=idx(from);if(k<0)continue;const g=w[k]*(/^(Left|Right)Arm|half|delt|sleeve|pit|ax/.test(from)?give:1);w[k]-=g;w[to]+=g;}}
   for(let pass=0;pass<4;pass++){const old=share.map(w=>w.slice());V.forEach((_,i)=>{const w=share[i];for(let k=0;k<nj;k++){let s=0;for(const j of beside[i])s+=old[j][k];w[k]=old[i][k]*.5+s/beside[i].size*.5;}});}
   const B=new Float32Array(n*3),jn=[],wt=[],from=[0],tmp=new Matrix(),v=new Vector3();
   V.forEach((o,i)=>{const list=[...share[i]].map((w,k)=>[w,k]).filter(q=>q[0]>.012);const sum=list.reduce((s,q)=>s+q[0],0),m=new Float32Array(16);for(const [w,k] of list){for(let e=0;e<16;e++)m[e]+=body.ref[k].m[e]*w/sum;jn.push(k);wt.push(w/sum);}from.push(jn.length);Matrix.FromArrayToRef(m,0,tmp);tmp.invert();Vector3.TransformCoordinatesFromFloatsToRef(...o.p,tmp,v);B.set([v.x,v.y,v.z],i*3);});
   return {B,jn:Uint8Array.from(jn),wt:Float32Array.from(wt),from:Uint16Array.from(from)};};
  const lies=[bind(V,CAPE.share),bind(net(shape,CAPE.up).V,CAPE.up.share)];
  // the shirt itself, thinned out: what the cape may not sink into, wherever her arms are (its collar stands free)
  const cell=new Map(),outer=i=>{const x=body.Q[i*3],y=body.Q[i*3+1]-CAPE.y,z=body.Q[i*3+2]-CAPE.z;return Math.hypot(y,z)-shape.at(x,Math.atan2(z,y)/D);};
  for(const i of near){const x=body.Q[i*3],y=body.Q[i*3+1],z=body.Q[i*3+2];if(y<1.10||Math.abs(x)>.26||y>1.332&&Math.abs(x)<.066)continue;const o=outer(i);if(Math.abs(x)<.13&&o<-.007)continue;const key=[x,y,z].map(q=>Math.round(q/CAPE.thin)).join(),h=cell.get(key);if(!h||o>h[0])cell.set(key,[o,i]);}
  let shirt=[...cell.values()].map(q=>q[1]),ns=shirt.length;const q3=(a,i)=>[a[i*3],a[i*3+1],a[i*3+2]];
  // for each place on her the corners it can come to lie on; for the cloth below, those of her back
  const to=V.map(o=>shirt.map((i,s)=>[Math.hypot(...q3(body.Q,i).map((v,e)=>v-o.p[e])),s*3]).filter(q=>q[0]<CAPE.beside+CAPE.stray*smooth(.35,.75,o.out)).map(q=>q[1])),behind=[...shirt.reduce((m,i,s)=>{if(body.K[i*3+2]>.15||body.Q[i*3+1]>1.30)return m;const key=q3(body.Q,i).map(v=>Math.round(v/.024)).join(),h=m.get(key),o=outer(i);if(!h||o>h[0])m.set(key,[o,s*3]);return m;},new Map()).values()].map(q=>q[1]);
  // corners of the shirt that nothing comes near are not carried along
  {const asked=new Set(behind);for(const l of to)for(const s of l)asked.add(s);const kept=[],now=new Map();shirt.forEach((i,s)=>{if(asked.has(s*3)){now.set(s*3,kept.length*3);kept.push(i);}});shirt=kept;ns=kept.length;for(const l of [...to,behind])for(let q=0;q<l.length;q++)l[q]=now.get(l[q]);}
  return assemble({body,V,rows,quads,parts,wings,F,n,lies,shirt,ns,to:to.map(l=>Uint16Array.from(l)),behind:Uint16Array.from(behind),beside});
 }
 function assemble(k){
  const {body,V,rows,wings,F,n,shirt,ns,to,behind}=k,R=CAPE.rows,C=CAPE.cols,BY=CAPE.by,RF=2*R-1,nj=body.joints.length,last=rows[CAPE.deep],total=n+(RF-1)*F,id=(r,c)=>r?n+(r-1)*F+c:last[c];
  const mats=body.joints.map(()=>new Matrix()),joints=createJointLine(root,[...body.joints.map(j=>j.node),...['Hips','Neck','Head','LeftHand','RightHand','LeftHandMiddle1','RightHandMiddle1','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot'].map(q=>rika.joint(q))].filter(Boolean));
  const ties=k.beside.map(q=>[...q]),give=new Float32Array(n),mid=new Float32Array(total*3),nor=new Float32Array(total*3),sp=new Float32Array(ns*3),sn=new Float32Array(ns*3);
  // the thinned shirt by itself: place, way, joints in order of weight
  const sb=new Float32Array(ns*3),nb=new Float32Array(ns*3),sj=new Uint8Array(ns*4),sw=new Float32Array(ns*4);shirt.forEach((i,s)=>{for(let e=0;e<3;e++){sb[s*3+e]=body.P[i*3+e];nb[s*3+e]=body.N[i*3+e];}[0,1,2,3].filter(q=>body.W[i*4+q]>0).sort((a,b)=>body.W[i*4+b]-body.W[i*4+a]).forEach((q,k)=>{sj[s*4+k]=body.slot.get(body.J[i*4+q]);sw[s*4+k]=body.W[i*4+q];});});
  const across=new Float32Array(R*(C-1)),down=new Float32Array((R-1)*C);
  {let arc=0;const p=c=>V[last[c]].p;for(let c=0;c<F-1;c++)arc+=Math.hypot(...[0,1,2].map(e=>p(c+1)[e]-p(c)[e]));for(let r=0;r<R;r++)for(let c=0;c<C-1;c++)across[r*(C-1)+c]=(arc+(CAPE.hem-arc)*Math.pow(r/(R-1),.75))/(C-1);for(let c=0;c<C;c++){const f=c/(C-1)*2-1;for(let r=0;r<R-1;r++)down[r*C+c]=(CAPE.long-CAPE.side*f*f)/(R-1);}}
  const sim=createClothSim({rows:R,cols:C,tuning:{...CLOTH_TUNING,acrossStiff:.96,shearStiff:.5},downLengths:down,acrossLengths:across});sim.setEnvironment(CAPE_WIND_PRESETS.village);
  // ---- what is drawn: outer side, inner side and the edge between them
  const quads=k.quads.slice(),cloth=quads.length;for(let r=0;r<RF-1;r++)for(let c=0;c<F-1;c++)quads.push([id(r,c),id(r,c+1),id(r+1,c),id(r+1,c+1)]);
  // which way the faces of each piece look, asked of all its faces together
  const side=quads.map(()=>false),votes=([a,b,c])=>{const P=[a,b,c].map(i=>V[i].p),e=[0,1,2].map(i=>P[1][i]-P[0][i]),f=[0,1,2].map(i=>P[2][i]-P[0][i]),m=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];return m[0]*P[0][0]*.3+m[1]*(P[0][1]-CAPE.y)+m[2]*(P[0][2]-CAPE.z)<0?1:-1;};
  k.parts.forEach(([a,b],i)=>{let s=0;for(let q=a;q<b;q++)s+=votes(quads[q]);side.fill(s>0,a,b);if(!i)side.fill(s>0,cloth);});
  const idx=[],faceOf=[],rim=new Map();quads.forEach(([a,b,c,d],q)=>{const t=side[q]?[a,b,c,b,d,c]:[a,c,b,b,c,d];faceOf.push(...t);idx.push(...t);for(let i=0;i<6;i+=3)idx.push(t[i]+total,t[i+2]+total,t[i+1]+total);for(let i=0;i<6;i+=3)for(let e=0;e<3;e++){const p=t[i+e],v=t[i+(e+1)%3];if(rim.has(v+'>'+p))rim.delete(v+'>'+p);else rim.set(p+'>'+v,[p,v]);}});for(const [p,q] of rim.values())idx.push(q,p,p+total,q,p+total,q+total);
  const tri=Uint16Array.from(faceOf),laid=cloth*6;
  const pos=new Float32Array(total*6),way=new Float32Array(total*6),col=new Float32Array(total*8).fill(1),uv=new Float32Array(total*4),tone=new Float32Array(total),high=new Float32Array(total),deep=new Float32Array(total);
  {const all=.16+CAPE.long,V0=.16/all,put=(i,u,v)=>{uv.set([u,v],i*2);uv.set([u,v],(total+i)*2);};V.forEach((o,i)=>{put(i,...o.uv);tone[i]=o.ao;});
   // the folds: round backs with narrow hollows between them, each a little different and none quite straight; from nothing where the cloth begins to their full height at half its length
   const G=CAPE.hollows,rnd=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};for(let r=1;r<RF;r++)for(let c=0;c<F;c++){const i=id(r,c),t=r/(RF-1),u=clamp(c/(F-1)+.016*Math.sin(t*4.2+c*.21)*Math.sin(c/(F-1)*Math.PI),0,1);let g=0;while(g<G.length-2&&u>G[g+1])g++;const w=(u-G[g])/(G[g+1]-G[g]),back=Math.pow(Math.sin(Math.PI*clamp(w,0,1)),.75);
    high[i]=CAPE.fold*(.78+.44*rnd(g+1))*smooth(-.04,.55,t)*(.9+.2*t)*back;deep[i]=(1-back)*smooth(0,.4,t);tone[i]=(1+Math.cos((c/(F-1)*2-1)*Math.PI*4)*.07*(1-t))*(1-.06*t);put(i,.03+(.02+c/(F-1)*.96)*.94,(.03+(V0+t*(1-V0))*.94)*.80);}}
  const node=new TransformNode('rika cape',scene),{texture,ready:painted}=picture(scene,dataUrl('cape.webp'),{name:'rika-cape (Base Color)'}),mat=new PBRMaterial('rika-cape',scene);mat.unlit=true;mat.metallic=0;mat.roughness=.9;mat.albedoTexture=texture;mat.backFaceCulling=true;
  const hangsOn=rika.joint('Spine2');
  const mesh=(name,data,updatable,extra={})=>{const m=new Mesh(name,scene),d=new VertexData();Object.assign(d,data);d.applyToMesh(m,updatable);m.parent=node;m.material=mat;m.useVertexColors=true;m.isPickable=false;m.receiveShadows=false;m.alwaysSelectAsActiveMesh=true;m.metadata={characterStyleGroup:'player',hangsOn,...extra};return m;};
  const sheet=mesh('rika-cape',{positions:pos,normals:way,uvs:uv,colors:col,indices:idx},true,{royalCape:true});
  // the clasps: a rimmed button, its paint laid on flat
  const clasps=[-1,1].map(s=>{const p=[],nn=[],uv=[],col=[],ix=[],seg=18,z=CAPE.clasp.size,ring=[[0,.0062,0,1],[.40,.0056,.3,.99],[.62,.0040,.55,.90],[.70,.0046,-.4,.84],[.84,.0062,.0,1.08],[.97,.0044,.75,1.0],[1,.0008,1,.82],[.94,-.006,1,.70]];for(const [r,h,lean,sh] of ring)for(let i=0;i<seg;i++){const a=i/seg*2*Math.PI,x=Math.cos(a),y=Math.sin(a);p.push(x*r*z,y*r*z,h);const l=Math.hypot(lean,1-Math.abs(lean)*.8);nn.push(x*lean/l,y*lean/l,(1-Math.abs(lean)*.8)/l);uv.push((24+x*Math.min(r,.96)*21)/256,(232-y*Math.min(r,.96)*21)/256);const q=sh*(1+.10*y*r);col.push(q,q,q,1);}for(let r=0;r<ring.length-1;r++)for(let i=0;i<seg;i++){const a=r*seg+i,b=r*seg+(i+1)%seg,c=a+seg,d=b+seg;ix.push(a,b,c,b,d,c);}
   return {m:mesh('rika-cape-clasp',{positions:p,normals:nn,uvs:uv,colors:col,indices:ix},false),s,g:wings[s<0?0:1]};});
  const meshes=[sheet,...clasps.map(c=>c.m)];applyCharacterSurfaceStyle({meshes},'player');
  // her own line of ink round it
  const own=rika.record.encounter.asset.meshes.find(m=>m.metadata?.moonforestOutline===true&&m.material),inks=[];for(const m of meshes){const s=new Mesh(m.name+'-ink',scene);m.geometry.applyToMesh(s);s.parent=m;s.material=own.material;s.isPickable=false;s.receiveShadows=false;s.alwaysSelectAsActiveMesh=true;s.renderingGroupId=own.renderingGroupId;s.alphaIndex=own.alphaIndex;s.metadata={...own.metadata,characterInkRegistered:false};inks.push(s);}
  shadows?.addShadowCaster(sheet,false);
  // it is shown when paint and shader are there, or its ink alone would stand in the picture for a moment
  node.setEnabled(false);const whole=painted.catch(()=>{}).then(()=>Promise.all(meshes.map(m=>mat.forceCompilationAsync(m)))).catch(()=>{});
  // ---- each frame
  const guard=new Float32Array(GUARD_STRIDE),capsules=new Float32Array(40*CAPSULE_STRIDE),opts={capsules,capsuleCount:0,floorY:null,bodyGuard:guard,virtualVelX:0,virtualVelY:0,virtualVelZ:0,backX:0,backY:0,backZ:-1,scale:1},home=new Vector3();
  const J=q=>rika.joint(q),at=q=>q.getWorldMatrix().m;let fx=0,fz=1,rx=1,rz=0,loose=1,pace=0;const was=new Vector3();
  // her limbs as they are clothed (measured on the model): from, to, thickness, the part of the way. The cloth is reckoned at places a hand apart and keeps a finger more from them (GAP).
  const GAP=.011,LIMBS=[['Neck','Head',.050,0,1]];
  for(const s of ['Left','Right'])LIMBS.push([s+'Shoulder',s+'Arm',.050,0,1],[s+'Arm',s+'ForeArm',.060,.05,.45],[s+'Arm',s+'ForeArm',.056,.45,.92],[s+'ForeArm',s+'Hand',.040,-.08,1],[s+'Hand',s+'HandMiddle1',.042,.1,1.1],[s+'UpLeg',s+'Leg',.080,.30,.62],[s+'UpLeg',s+'Leg',.066,.62,.85],[s+'UpLeg',s+'Leg',.055,.8,1],[s+'Leg',s+'Foot',.062,.05,.42],[s+'Leg',s+'Foot',.052,.5,1.05]);
  const rods=rodsOf(body.mesh);
  const limbs=LIMBS.map(([a,b,r,s,e])=>[J(a),J(b),r,s,e]).filter(l=>l[0]&&l[1]);
  const other=new Float32Array(n*3),rise=[0,0],arms=[['LeftArm','LeftForeArm'],['RightArm','RightForeArm']].map(l=>l.map(J)),spine=body.joints.findIndex(j=>j.name==='Spine2');
  function carry({B,jn,wt,from},out,_,on){for(let i=0;i<n;i++){if(on&&(!V[i].slide||on[V[i].p[0]>0?0:1]<=.001))continue;let x=0,y=0,z=0;const a=B[i*3],b=B[i*3+1],c=B[i*3+2];for(let e=from[i];e<from[i+1];e++){const m=mats[jn[e]].m,w=wt[e];x+=w*(a*m[0]+b*m[4]+c*m[8]+m[12]);y+=w*(a*m[1]+b*m[5]+c*m[9]+m[13]);z+=w*(a*m[2]+b*m[6]+c*m[10]+m[14]);}out[i*3]=x;out[i*3+1]=y;out[i*3+2]=z;}}
  function lay(){
   home.copyFrom(root.position);joints.freshen();for(let q=0;q<nj;q++)body.joints[q].inv.multiplyToRef(body.joints[q].node.getWorldMatrix(),mats[q]);
   for(let q=0;q<2;q++){const [a,e]=arms[q],p=at(a),b=at(e),x=b[12]-p[12],y=b[13]-p[13],z=b[14]-p[14],m=mats[spine].m,u=m[4],v=m[5],w=m[6];rise[q]=smooth(CAPE.up.from,CAPE.up.to,Math.acos(clamp(-(x*u+y*v+z*w)/Math.sqrt((x*x+y*y+z*z)*(u*u+v*v+w*w)),-1,1)));}
   carry(k.lies[0],mid,0,null);if(rise[0]>.001||rise[1]>.001){carry(k.lies[1],other,0,rise);for(let i=0;i<n;i++){const g=rise[V[i].p[0]>0?0:1]*V[i].slide;if(g<=.001)continue;const o=i*3;mid[o]+=(other[o]-mid[o])*g;mid[o+1]+=(other[o+1]-mid[o+1])*g;mid[o+2]+=(other[o+2]-mid[o+2])*g;}}
   for(let s=0,o=0;s<ns;s++,o+=3){const a=sb[o],b=sb[o+1],c=sb[o+2],d=nb[o],e=nb[o+1],f=nb[o+2];let x=0,y=0,z=0,u=0,v=0,t=0;for(let q=s*4;q<s*4+4;q++){const w=sw[q];if(w===0)break;const m=mats[sj[q]].m;x+=w*(a*m[0]+b*m[4]+c*m[8]+m[12]);y+=w*(a*m[1]+b*m[5]+c*m[9]+m[13]);z+=w*(a*m[2]+b*m[6]+c*m[10]+m[14]);u+=w*(d*m[0]+e*m[4]+f*m[8]);v+=w*(d*m[1]+e*m[5]+f*m[9]);t+=w*(d*m[2]+e*m[6]+f*m[10]);}sp[o]=x;sp[o+1]=y;sp[o+2]=z;sn[o]=u;sn[o+1]=v;sn[o+2]=t;}
   faces(0,laid,0,n);wrap();
   // where an arm is up the shirt is all creases: the cloth over them drawn smooth, and laid on once more
   if(rise[0]>.02||rise[1]>.02){for(let q=0;q<3;q++)relax(.6);faces(0,laid,0,n);wrap();relax(.35);}
  }
  function relax(k){for(let i=0;i<n;i++){const g=rise[V[i].p[0]>0?0:1]*near1[i]*k,o=i*3;if(g<.004){other[o]=mid[o];other[o+1]=mid[o+1];other[o+2]=mid[o+2];continue;}const b=ties[i],l=1/b.length;let x=0,y=0,z=0;for(let q=0;q<b.length;q++){const s=b[q]*3;x+=mid[s];y+=mid[s+1];z+=mid[s+2];}other[o]=mid[o]+(x*l-mid[o])*g;other[o+1]=mid[o+1]+(y*l-mid[o+1])*g;other[o+2]=mid[o+2]+(z*l-mid[o+2])*g;}mid.set(other,0);}
  // laid on the shirt: each place along its own outward way so far that the highest corner of the shirt under it is `h` below; out of it at once, down onto it, where it floats, with its neighbours
  const lies=Float32Array.from(V,o=>Math.max(CAPE.least,o.h)),near1=Float32Array.from(V,(o,i)=>last.includes(i)||wings.some(g=>g[CAPE.stations].includes(i))?0:smooth(.25,.5,o.out));
  function wrap(){const S=rika.scale,r2=CAPE.reach**2,most=CAPE.most;for(let i=0;i<n;i++){const o=i*3,x=mid[o],y=mid[o+1],z=mid[o+2],u=nor[o],v=nor[o+1],w=nor[o+2],list=to[i];let top=-1;for(let q=0;q<list.length;q++){const s=list[q],dx=sp[s]-x,dy=sp[s+1]-y,dz=sp[s+2]-z,up=dx*u+dy*v+dz*w;if(up<=top||up>most)continue;if(dx*dx+dy*dy+dz*dz-up*up<r2&&sn[s]*u+sn[s+1]*v+sn[s+2]*w>-.4)top=up;}ask[i]=top<-CAPE.sink?0:top+lies[i]*S;}
   for(let i=0;i<n;i++){let g=0;const b=ties[i],a=ask[i];for(let q=0;q<b.length;q++)g+=ask[b[q]];g/=b.length;give[i]=a>0?Math.max(a,g*.9):(a+g)*.5;}ask.set(give);push(0,n);}
  // the hanging cloth: only out of the shirt
  const ask=new Float32Array(total);
  function need(first,end,air,by=1){const r2=CAPE.reach**2,most=CAPE.most,list=behind;for(let i=first;i<end;i+=by){const o=i*3,x=mid[o],y=mid[o+1],z=mid[o+2],u=nor[o],v=nor[o+1],w=nor[o+2];let g=0;for(let q=0;q<list.length;q++){const s=list[q],dx=sp[s]-x,dy=sp[s+1]-y,dz=sp[s+2]-z,up=dx*u+dy*v+dz*w;if(up+air<=g||up>most)continue;if(dx*dx+dy*dy+dz*dz-up*up<r2&&sn[s]*u+sn[s+1]*v+sn[s+2]*w>-.4)g=up+air;}ask[i]=g;}}
  function push(first,end){for(let i=first;i<end;i++){const g=ask[i];if(!g)continue;const o=i*3;mid[o]+=nor[o]*g;mid[o+1]+=nor[o+1]*g;mid[o+2]+=nor[o+2]*g;}}
  // the outward way at each place, from the faces round it
  function faces(t0,t1,first,end){nor.fill(0,first*3,end*3);for(let t=t0;t<t1;t+=3){const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3,ax=mid[b]-mid[a],ay=mid[b+1]-mid[a+1],az=mid[b+2]-mid[a+2],bx=mid[c]-mid[a],by=mid[c+1]-mid[a+1],bz=mid[c+2]-mid[a+2],x=az*by-ay*bz,y=ax*bz-az*bx,z=ay*bx-ax*by;nor[a]+=x;nor[a+1]+=y;nor[a+2]+=z;nor[b]+=x;nor[b+1]+=y;nor[b+2]+=z;nor[c]+=x;nor[c+1]+=y;nor[c+2]+=z;}for(let o=first*3;o<end*3;o+=3){const l=Math.sqrt(nor[o]*nor[o]+nor[o+1]*nor[o+1]+nor[o+2]*nor[o+2])||1;nor[o]/=l;nor[o+1]/=l;nor[o+2]/=l;}}
  function pins(){for(let c=0;c<C;c++){const o=last[c*BY]*3;for(let e=0;e<3;e++)sim.pin[c*3+e]=mid[o+e];}rx=sim.pin[(C-1)*3]-sim.pin[0];rz=sim.pin[(C-1)*3+2]-sim.pin[2];const l=Math.hypot(rx,rz)||1;rx/=l;rz/=l;fx=-rz;fz=rx;
   const h=at(J('Hips')),t=at(J('Spine2')),s=rika.scale;guard[0]=h[12];guard[1]=h[13];guard[2]=h[14];guard[3]=fx;guard[4]=0;guard[5]=fz;guard[6]=rx;guard[7]=0;guard[8]=rz;guard[9]=h[13];guard[10]=at(J('Neck'))[13];const w=smooth(.30,.62,(t[13]-h[13])/Math.hypot(t[12]-h[12],t[13]-h[13],t[14]-h[14]));/* the game's wall behind her back pushes level with the ground: only while she is upright */guard[11]=.165*s*w;guard[12]=.17*s*w;guard[13]=-.112*s;guard[14]=-.120*s;guard[15]=t[12];guard[16]=t[13];guard[17]=t[14];}
  function bodies(){let k=0;const s=rika.scale,put=(ax,ay,az,bx,by,bz,r)=>{const o=k*CAPSULE_STRIDE;capsules[o]=ax;capsules[o+1]=ay;capsules[o+2]=az;capsules[o+3]=bx;capsules[o+4]=by;capsules[o+5]=bz;capsules[o+6]=(r+GAP)*s;k++;};
   for(const [a,b,r,f,t] of limbs){const p=at(a),q=at(b);put(p[12]+(q[12]-p[12])*f,p[13]+(q[13]-p[13])*f,p[14]+(q[14]-p[14])*f,p[12]+(q[12]-p[12])*t,p[13]+(q[13]-p[13])*t,p[14]+(q[14]-p[14])*t,r);}
   // her hair: round the head and down to the nape
   {const m=at(J('Head')),o=(g,e)=>m[12+e]+(m[e]*g[0]+m[4+e]*g[1]+m[8+e]*g[2]),[a,b]=heads;put(o(a,0),o(a,1),o(a,2),o(b,0),o(b,1),o(b,2),.110);}
   // her trunk, her skirt, and the strap from the belt to the sheath (in a roll the skirt's joints are drawn out, and the rods with them)
   const wide=m=>Math.sqrt(m[0]*m[0]+m[1]*m[1]+m[2]*m[2])/s;
   for(const o of rods){o.a.computeWorldMatrix(true);if(o.b!==o.a)o.b.computeWorldMatrix(true);const a=o.a.getWorldMatrix().m,b=o.b.getWorldMatrix().m,g=o.line,X=(m,q,e)=>g[q]*m[e]+g[q+1]*m[4+e]+g[q+2]*m[8+e]+m[12+e];put(X(a,0,0),X(a,0,1),X(a,0,2),X(b,3,0),X(b,3,1),X(b,3,2),o.r*(o.a===o.b?wide(b):(wide(a)+wide(b))/2)+.001);}
   const c=sheath();if(c&&!c.isDisposed()&&c.isEnabled()){c.computeWorldMatrix(true);const m=c.getWorldMatrix().m;put(m[12]+m[4]*.05,m[13]+m[5]*.05,m[14]+m[6]*.05,m[12]-m[4]*.44,m[13]-m[5]*.44,m[14]-m[6]*.44,.040);
    const h=at(J('Hips'));put(m[12],m[13],m[14],h[12]+rx*.085*s,h[13]+.03*s,h[14]+rz*.085*s,.014);}
   opts.capsuleCount=k;}
  // the middle of her hair in the head's own frame, from her bind pose
  const heads=(()=>{const inv=rika.rig.joint('Head').restQ.clone().invert();return [[0,.16,-.035],[0,.045,-.045]].map(p=>{const q=new Vector3(...p).rotateByQuaternionToRef(inv,new Vector3());return [q.x,q.y,q.z];});})();
  let lift=0,rise0=0,falls=0,landed=9,dirtyReset=false;
  // the cloth is reckoned in a room of its own that goes most of the way up and down with her
  function room(d){for(let k=0;k<opts.capsuleCount;k++){const o=k*CAPSULE_STRIDE;capsules[o+1]+=d;capsules[o+4]+=d;}}
  function near(){const P=sim.pos;let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(let o=0;o<P.length;o+=3){const x=P[o],y=P[o+1],z=P[o+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
   const K=capsules,S=CAPSULE_STRIDE,g=.055;let k=0;for(let q=0;q<opts.capsuleCount;q++){const o=q*S,r=K[o+6]+g;if(Math.max(K[o],K[o+3])+r<x0||Math.min(K[o],K[o+3])-r>x1||Math.max(K[o+1],K[o+4])+r<y0||Math.min(K[o+1],K[o+4])-r>y1||Math.max(K[o+2],K[o+5])+r<z0||Math.min(K[o+2],K[o+5])-r>z1)continue;if(k<q)K.copyWithin(k*S,o,o+S);k++;}opts.capsuleCount=k;}
  function ready(){lay();pins();bodies();lift=CAPE.fly.spare*Math.max(0,home.y-rika.rig.body.ground);for(let c=0;c<C;c++)sim.pin[c*3+1]-=lift;for(const q of [1,9,10,16])guard[q]-=lift;room(-lift);opts.scale=rika.scale;opts.backX=-fx;opts.backZ=-fz;opts.floorY=rika.rig.body.ground+.02-lift;}
  // what the air does to it in a fall: told to the cloth as speed, before it is reckoned
  function air(dt){
   const F=CAPE.fly,over=home.y-rika.rig.body.ground,v=(over-rise0)/dt,f=over>.03?smooth(.6,3.6,-v):0;rise0=over;falls+=(f-falls)*(1-Math.exp(-dt*14));landed=over>.03?0:landed+dt;const drop=landed<F.settle&&falls<.6?F.down*(1-landed/F.settle):0;if(falls<.01&&!drop)return;
   const p=sim.prev,h=dt*dt;for(let r=1;r<R;r++){const t=r/(R-1),wide=F.wide*falls*t*h,back=F.back*falls*(.3+.7*t)*h,up=(F.fill*falls*Math.sin(Math.PI*Math.min(1,t*1.1))-drop*t)*h;for(let c=0;c<C;c++){const o=(r*C+c)*3,q=c/(C-1)*2-1;p[o]-=rx*q*wide-fx*back;p[o+1]-=up;p[o+2]-=rz*q*wide-fz*back;}}}
  // and nowhere higher than her shoulders
  function under(){const top=sim.pin[(C>>1)*3+1],P=sim.pos,p=sim.prev;if((guard[16]-guard[1])<.10*rika.scale)return;for(let r=2;r<R;r++){const t=(r-1)/(R-2),lim=top-(.012+CAPE.fly.under*t*Math.sqrt(t))*rika.scale;for(let c=0;c<C;c++){const o=(r*C+c)*3+1;if(P[o]>lim){const d=P[o]-lim;P[o]=lim;p[o]=Math.max(p[o]-d,lim-.004);}}}}
  function step(dt){
   if(dirtyReset){reset();return;}
   ready();node.position.setAll(0);node.computeWorldMatrix(true);
   // blown out by her own way the cloth has less of its folds
   if(dt>0){const v=Math.min(9,Math.hypot(home.x-was.x,home.z-was.z)/dt);pace+=(v-pace)*(1-Math.exp(-dt*5));}was.copyFrom(home);loose=1-.5*Math.max(smooth(1.2,4.2,pace),falls);
   if(dt>0&&sim.started){near();air(dt);sim.step(dt,opts);under();}else if(!sim.started)sim.reset(-fx,0,-fz,rika.scale);
   room(lift);draw();
  }
  // off arms, legs, skirt and sheath with the places drawn between those reckoned
  function clear(first,end){const K=capsules,less=(GAP-.004)*rika.scale;for(let k=0;k<opts.capsuleCount;k++){const o=k*CAPSULE_STRIDE,ax=K[o],ay=K[o+1],az=K[o+2],bx=K[o+3]-ax,by=K[o+4]-ay,bz=K[o+5]-az,rad=K[o+6]-less,r2=rad*rad,l=1/Math.max(1e-9,bx*bx+by*by+bz*bz),cx=ax+bx*.5,cy=ay+by*.5,cz=az+bz*.5,far=(.5/Math.sqrt(l)+rad)**2;
    for(let i=first*3;i<end*3;i+=3){const x=mid[i],y=mid[i+1],z=mid[i+2],ex=x-cx,ey=y-cy,ez=z-cz;if(ex*ex+ey*ey+ez*ez>far)continue;let t=((x-ax)*bx+(y-ay)*by+(z-az)*bz)*l;t=t<0?0:t>1?1:t;const dx=x-ax-bx*t,dy=y-ay-by*t,dz=z-az-bz*t,d=dx*dx+dy*dy+dz*dz;if(d<r2&&d>1e-10){const g=rad/Math.sqrt(d)-1;mid[i]+=dx*g;mid[i+1]+=dy*g;mid[i+2]+=dz*g;}}}}
  // between four places in a row, at the share f of the way from the second to the third
  const W3=[0,1/3,2/3].slice(0,BY).map((_,i)=>{const t=i/BY,t2=t*t,t3=t2*t;return [(-t+2*t2-t3)/2,(2-5*t2+3*t3)/2,(t+4*t2-3*t3)/2,(t3-t2)/2];});
  function draw(){
   const P=sim.pos,edge0=n*3;
   for(let r=1;r<R;r++)for(let c=0;c<C;c++){const p=(r*C+c)*3,o=id(r*2,c*BY)*3;for(let q=0;q<(c<C-1?BY:1);q++){const [w0,w1,w2,w3]=W3[q];for(let e=0;e<3;e++){const b=P[p+e];if(!q){mid[o+e]=b;continue;}const d=P[p+3+e],a=c?P[p-3+e]:2*b-d,g=c<C-2?P[p+6+e]:2*d-b;mid[o+q*3+e]=w0*a+w1*b+w2*d+w3*g;}mid[o+q*3+1]+=lift;}}
   for(let r=1;r<RF;r+=2)for(let c=0;c<F;c++){const o=id(r,c)*3,u=id(r-1,c)*3,d=id(r+1,c)*3,a=r>1?id(r-3,c)*3:-1,g=r<RF-2?id(r+3,c)*3:-1;for(let e=0;e<3;e++){const p=mid[u+e],q=mid[d+e];mid[o+e]=(-(a<0?2*p-q:mid[a+e])+9*p+9*q-(g<0?2*q-p:mid[g+e]))/16;}}
   faces(laid,tri.length,n,total);{const end=n+CAPE.shirted*F;for(let i=n;i<end;i+=F)need(i,i+F,CAPE.air*rika.scale,2);for(let r=0;r<CAPE.shirted;r++)for(let c=1;c<F;c+=2){const i=n+r*F+c;ask[i]=Math.max(ask[i-1],ask[i+1]);}push(n,end);}clear(n,total);
   for(let i=n;i<total;i++){const h=high[i]*loose,o=i*3;mid[o]+=nor[o]*h;mid[o+1]+=nor[o+1]*h;mid[o+2]+=nor[o+2]*h;}
   faces(0,tri.length,0,total);
   const h=CAPE.half*rika.scale;for(let i=0,o=0;i<total;i++,o+=3){const x=nor[o],y=nor[o+1],z=nor[o+2],j=(total+i)*3,a=i*4,b=(total+i)*4;pos[o]=mid[o]+x*h;pos[o+1]=mid[o+1]+y*h;pos[o+2]=mid[o+2]+z*h;way[o]=x;way[o+1]=y;way[o+2]=z;pos[j]=mid[o]-x*h;pos[j+1]=mid[o+1]-y*h;pos[j+2]=mid[o+2]-z*h;way[j]=-x;way[j+1]=-y;way[j+2]=-z;
    // painted light, as on the old cape, in her own frame: it does not change as she turns
    const tx=x*rx+z*rz,tz=x*fx+z*fz,k=tone[i]*(1-.24*deep[i]*loose);col[a]=col[a+1]=col[a+2]=shade(tx,y,tz,k);col[b]=col[b+1]=col[b+2]=shade(-tx,-y,-tz,.76*(2-k));}
   writeVertices(sheet,'position',pos);writeVertices(sheet,'normal',way);writeVertices(sheet,'color',col);
   // each clasp on the end of its wing
   for(const c of clasps){const g=c.g,S=CAPE.stations,w=g[0].length,a=g[S][0]*3,b=g[S][w-1]*3,m=g[S][w>>1]*3;const X=ax3.copyFromFloats(mid[b]-mid[a],mid[b+1]-mid[a+1],mid[b+2]-mid[a+2]).scaleInPlace(c.s).normalize(),Z=az3.setAll(0);for(let q=S-3;q<=S;q++)for(const i of g[q]){Z.x+=nor[i*3];Z.y+=nor[i*3+1];Z.z+=nor[i*3+2];}Z.normalize();Vector3.CrossToRef(Z,X,ay3);ay3.normalize();Vector3.CrossToRef(ay3,Z,ax3);const s=rika.scale;Matrix.FromValuesToRef(ax3.x*s,ax3.y*s,ax3.z*s,0,ay3.x*s,ay3.y*s,ay3.z*s,0,Z.x*s,Z.y*s,Z.z*s,0,mid[m]+Z.x*.006,mid[m+1]+Z.y*.006,mid[m+2]+Z.z*.006,1,world);world.decomposeToTransformNode(c.m);}
  }
  const ax3=new Vector3(),ay3=new Vector3(),az3=new Vector3(),world=new Matrix();
  // where she is shown for the picture alone (the two side by side) her cape is shown too
  const sync=()=>{if(on&&made?.ready){root.position.subtractToRef(home,node.position);node.computeWorldMatrix(true);}};
  const watch=scene.onBeforeRenderObservable.add(()=>{if(on&&made?.ready&&!dirtyReset)sync();});
  function reset(){dirtyReset=false;ready();node.position.setAll(0);node.computeWorldMatrix(true);was.copyFrom(home);rise0=home.y-rika.rig.body.ground;pace=falls=0;loose=1;landed=9;sim.reset(-fx,0,-fz,rika.scale);for(let i=0;i<45;i++)sim.step(1/60,opts);room(lift);draw();}
  return {gone(){scene.onBeforeRenderObservable.remove(watch);shadows?.removeShadowCaster(sheet,false);for(const m of [...inks,...meshes])m.dispose(true,false);mat.dispose();texture.dispose();node.dispose();},node,whole,ready:false,get dirty(){return dirtyReset;},needRest(){dirtyReset=true;},sync,rods,limbs,parts:{lay,pins,bodies,draw,faces,need,push,clear,sheet,tri,nor},meshes:[...meshes,...inks],step,sim,mid,V,rows,wings,shirt,sp,sn,capsules,guard,opts,body,n,total,
   // hung on her and let come to rest
   reset};
 }
 const show=()=>{if(!made)return;const seen=on&&made.ready;if(seen){made.reset();made.needRest();}made.node.setEnabled(seen);};
 return {
  get on(){return on;},get made(){return made;},get meshes(){return made?.meshes??[];},get dirty(){return !!made?.dirty;},
  wear(v){v=!!v;if(v===on)return;on=v;if(v&&!made){made=build();const m=made;m.whole.then(()=>{if(made!==m)return;m.ready=true;show();});}show();},
  dispose(){on=false;made?.gone();made=null;},
  update(dt){if(on&&made.ready)made.step(dt);},rest(){if(on&&made.ready)made.reset();},needRest(){made?.needRest?.();},
 };
}
