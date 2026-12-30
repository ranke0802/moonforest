// (copied from the comparison page by sync.sh: do not change here)
import {writeVertices} from '../../../vertex-write.js';
// The skirt while she rolls: laid on her thighs, corner by corner. Eight strips of cloth (skirt-fit.js) cannot go round two legs: in a roll their hem stood off, and from behind one looked into the skirt. Here the
// skirt's own net (some 1900 corners) is taken out of her body's for as long as `hold` is over nought and laid along the tightest line round both thighs, a finger's breadth of air under it, drawn in a little
// between them; the lid that closes the skirt from within goes along and lies in shadow. Between the swinging skirt and this one every corner glides. Joints are only read. One draw more, only then.
import {Quaternion,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';

export const WRAP=Object.freeze({
 air:.008,          // cloth over the skin
 long:.034,         // so much farther down the thighs the hem lies
 sag:.032,          // drawn in between the thighs, before and behind
 free:[.945,.872],  // height (bound) over which the skirt stays as it is cut, on the hips (the slanting belt is there), and under which it is wholly laid on the legs
 seat:.006,         // more of it behind, where the skin bulges as the thigh comes up
 inner:.35,         // shade of the hem's turned-in side
 lid:.012,          // the lid over the hem
 dark:.13,          // its shade
});
const clamp=(v,a,b)=>v<a?a:v>b?b:v,ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);},short=n=>n.replace(/^.*mixamorig:/,'');
// src: her body's mesh; lining: skirt-fit.js createLining(); at(name): a joint as bonesOf() gives it; mx,mz: the skirt's middle; unit: metres of the bind pose's unit
export function createSkirtWrap({src,lining,at,mx,mz,unit=1,spec=WRAP}){
 const scene=src.getScene(),get=k=>src.getVerticesData(k),p=get('position'),nn=get('normal'),uv=get('uv'),ji=get('matricesIndices'),jw=get('matricesWeights'),names=src.skeleton.bones.map(b=>short(b.name)),idx=src.getIndices(),n=p.length/3;
 const isCloth=names.map(s=>/^cloth_sk/.test(s)),LEGS=['Hips','LeftUpLeg','RightUpLeg'],share=new Float32Array(n);for(let i=0;i<n;i++)for(let k=0;k<4;k++)if(isCloth[ji[i*4+k]])share[i]+=jw[i*4+k];
 // ---- her body's triangles with the skirt's last: drawing fewer of them leaves the skirt out
 const rest=[],tops=[],mine=[],leg=new Float32Array(n);let low=9;for(let i=0;i<n;i++){for(let k=0;k<4;k++)if(/^(Hips|LeftUpLeg|RightUpLeg)$/.test(names[ji[i*4+k]]))leg[i]+=jw[i*4+k];if(share[i]>0)low=Math.min(low,p[i*3+1]*unit);}
 // tops: the thighs' ends, high up under the cloth: left out as well as soon as it lies on them (a corner of theirs came through it)
 const high=i=>leg[i]>.95&&p[i*3+1]*unit>low-spec.long+.018;for(let t=0;t<idx.length;t+=3){const T=[idx[t],idx[t+1],idx[t+2]];(T.some(i=>share[i]>0)?mine:T.every(high)&&T.every(i=>p[i*3+1]*unit<.90)?tops:rest).push(...T);}if(!mine.length)return null;
 src.setIndices([...rest,...tops,...mine],n);const twins=scene.meshes.filter(m=>m.geometry&&m.geometry===src.geometry),shell=twins.find(m=>m!==src&&m.metadata?.moonforestOutline);
 const map=new Map(),old=[];for(const i of mine)if(!map.has(i)){map.set(i,old.length);old.push(i);}const N=old.length,faces=Uint32Array.from(mine,i=>map.get(i));
 // ---- what lies under it: the lining and the thighs, as triangles with their three joints (hips, left, right)
 const under=[];{const take=(P,J,W,I,ok)=>{const c=new Map(),corner=i=>{if(!c.has(i)){const w=[0,0,0];let all=0;for(let k=0;k<4;k++){const h=LEGS.indexOf(names[J[i*4+k]]);if(h>=0)w[h]+=W[i*4+k];all+=W[i*4+k];}const s=w[0]+w[1]+w[2];c.set(i,s<all*.95||!s?null:{x:P[i*3]*unit,y:P[i*3+1]*unit,z:P[i*3+2]*unit,w:w.map(v=>v/s)});}return c.get(i);};
   for(let t=0;t<I.length;t+=3){const T=[corner(I[t]),corner(I[t+1]),corner(I[t+2])];if(T.every(Boolean)&&T.every(ok))under.push(T);}};
  const m=lining.mesh;take(m.getVerticesData('position'),m.getVerticesData('matricesIndices'),m.getVerticesData('matricesWeights'),m.getIndices(),v=>v.y>.60&&v.y<1.06);take(p,ji,jw,[...rest,...tops],v=>v.y>.60&&v.y<.90);}
 if(under.length<100)return null;
 // the tightest line round them at height y: corners in order, from the middle in front over her left to the middle behind, and the same over her right
 const rows=new Map(),STEP=.006;
 function row(r){if(rows.has(r))return rows.get(r);const y=r*STEP,pts=[];
  for(const T of under)for(let e=0;e<3;e++){const a=T[e],b=T[(e+1)%3];if((a.y-y)*(b.y-y)<0){const f=(y-a.y)/(b.y-a.y);pts.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,w:a.w.map((v,i)=>v+(b.w[i]-v)*f)});}}
  let out=null;if(pts.length>8){pts.sort((a,b)=>a.x-b.x||a.z-b.z);const cross=(o,a,b)=>(a.x-o.x)*(b.z-o.z)-(a.z-o.z)*(b.x-o.x),half=list=>{const h=[];for(const q of list){while(h.length>1&&cross(h[h.length-2],h[h.length-1],q)<=1e-9)h.pop();h.push(q);}h.pop();return h;},ring=[...half(pts),...half(pts.slice().reverse())];/* against the clock seen from above with x to the right, z up */
   // cut at x 0, before and behind; two halves that run from the front to the back
   const m=ring.length,sides=[[],[]],at0=(a,b)=>({a,b,f:(0-a.x)/(b.x-a.x)});let front=null,back=null;for(let i=0;i<m;i++){const a=ring[i],b=ring[(i+1)%m];if((a.x<0)!==(b.x<0)){const c=at0(a,b),z=a.z+(b.z-a.z)*c.f;if(!front||z>front.z)front={...c,z,i};if(!back||z<back.z)back={...c,z,i};}}
   if(front&&back&&front.i!==back.i){const walk=(from,to,way,list)=>{// list of edges: {a,b,f0,f1,long}
     let i=from.i,first=true;for(let g=0;g<=m;g++){const a=ring[(i+m)%m],b=ring[(i+1+m)%m],last=!first&&(i+m)%m===to.i;let u=way>0?a:b,v=way>0?b:a,f0=0,f1=1;if(first)f0=way>0?from.f:1-from.f;if(last)f1=way>0?to.f:1-to.f;const l=Math.hypot(b.x-a.x,b.z-a.z);if(f1>f0)list.push({a:u,b:v,f0,f1,l:(f1-f0)*l,span:l,nx:(b.z-a.z)/(l||1),nz:-(b.x-a.x)/(l||1)});if(last)break;first=false;i+=way;}};
    // against the clock: +x to the right, z up: from the front (z most) one comes to -x first
    walk(front,back,1,sides[1]);walk(front,back,-1,sides[0]);out=sides.map(list=>({list,all:list.reduce((s,e)=>s+e.l,0)}));}}
  rows.set(r,out);return out;}
 // a place on it: side 0 her left, 1 her right; q 0 (front) .. 1 (back); over: how far off; -> twelve numbers: for each of the three joints a place and its weight
 function spot(y,side,q,over,out){const r0=Math.floor(y/STEP),k=y/STEP-r0;let any=0;out.fill(0);for(const [r,s] of [[r0,1-k],[r0+1,k]]){const o=row(r);if(!o||s<1e-6)continue;any+=s;const h=o[side];let d=clamp(q,0,1)*h.all,e=h.list[0];for(const x of h.list){e=x;if(d<=x.l)break;d-=x.l;}const f=e.f0+(e.f1-e.f0)*clamp(d/(e.l||1),0,1);
   // between her thighs: an edge from the one to the other
   const two=Math.abs(e.a.x-e.b.x)>.05&&e.a.x*e.b.x<0?ease((.868-y)/.05):0,g=over-two*spec.sag*4*f*(1-f);for(const [c,w0] of [[e.a,1-f],[e.b,f]])for(let j=0;j<3;j++){const w=c.w[j]*w0*s,b=j*4;out[b]+=w*(c.x+e.nx*g);out[b+1]+=w*y;out[b+2]+=w*(c.z+e.nz*g);out[b+3]+=w;}}
  if(any>0&&any<.999)for(let i=0;i<12;i++)out[i]/=any;return any>0;}
 // ---- each corner of the skirt: how far round, how deep in the cloth, how far down
 const BINS=48,outer=new Map(),angle=i=>Math.atan2(p[i*3]*unit-mx,p[i*3+2]*unit-mz),far=i=>Math.hypot(p[i*3]*unit-mx,p[i*3+2]*unit-mz),bin=a=>((Math.round(a/(2*Math.PI)*BINS)%BINS)+BINS)%BINS,key=(b,y)=>b*1000+Math.round(y/.015);
 for(const i of old)if(share[i]>.3)for(let db=-1;db<2;db++)for(let dy=-1;dy<2;dy++){const k=(bin(angle(i))+db+BINS)%BINS*1000+Math.round(p[i*3+1]*unit/.015)+dy,r=far(i);if(!(outer.get(k)>r))outer.set(k,r);}
 // the way round the hem, as a share of the whole from the middle in front to the middle behind
 const hemR=Array.from({length:BINS},(_,b)=>{let r=0;for(const i of old)if(share[i]>.9&&p[i*3+1]*unit<.83&&Math.abs(bin(angle(i))-b)%(BINS-1)<2)r=Math.max(r,far(i));return r||.14;}),round=[0,1].map(side=>{const s=[0],H=BINS/2;for(let i=0;i<H;i++){const b0=side?(BINS-i)%BINS:i,b1=side?(BINS-i-1)%BINS:i+1,a=2*Math.PI/BINS,r0=hemR[b0],r1=hemR[b1%BINS];s.push(s[i]+Math.sqrt(r0*r0+r1*r1-2*r0*r1*Math.cos(a)));}return s.map(v=>v/s[H]);}),shareOf=a=>{const side=a<0?1:0,g=Math.min(BINS/2-1e-6,Math.abs(a)/(2*Math.PI)*BINS),i=Math.floor(g),t=round[side];return [side,t[i]+(t[i+1]-t[i])*(g-i)];};
 const Q=new Float32Array(N*12),how=new Float32Array(N),tint=new Float32Array(N).fill(1),q12=new Float64Array(12),down=y=>y-spec.long*ease((spec.free[1]-y)/(spec.free[1]-low));
 for(let v=0;v<N;v++){const i=old[v],y=p[i*3+1]*unit,g=share[i]>0?ease((spec.free[0]-y)/(spec.free[0]-spec.free[1])):0;if(g<=0)continue;const a=angle(i),[side,q]=shareOf(a),back=nn[i*3]*Math.sin(a)+nn[i*3+2]*Math.cos(a)<-.12,/* the hem's turned-in side: it looks at her */deep=back?-.015:0,seat=spec.seat*ease((q-.40)/.2)*ease((y-.765)/.03)*ease((.91-y)/.04);if(back)tint[v]=spec.inner;if(spot(down(y),side,q,spec.air+seat+deep,q12)){Q.set(q12,v*12);how[v]=g;}}
 // ---- the lid: flat, its rim just over the hem, between the cloth before and the cloth behind (what lies over it is not drawn while it counts)
 const {R,rings,V}=lining,LQ=new Float32Array(V*12);{const mid=new Float64Array(12),rim=[];for(let i=0;i<R;i++){let a=i*2*Math.PI/R;if(a>Math.PI)a-=2*Math.PI;const [side,q]=shareOf(a);spot(down(low)+spec.lid,side,q,spec.air-.0065,q12);rim.push(q12.slice());for(let e=0;e<12;e++)mid[e]+=q12[e]/R;}
  const G=[1,.70,.36];for(let r=0;r<rings;r++)for(let i=0;i<R;i++)for(let e=0;e<12;e++)LQ[(r*R+i)*12+e]=rim[i][e]*G[r]+mid[e]*(1-G[r]);LQ.set(mid,(V-1)*12);}
 // ---- the thighs as they stand, for the cloth between them: radius by height and direction round the middle of each, bound
 const TY=[.60,.02,14],TA=24,tube=[1,-1].map(s=>{const c=[],r=new Float32Array(TY[2]*TA);for(let k=0;k<TY[2];k++){const y=TY[0]+k*TY[1],pts=[];for(const T of under)for(let e=0;e<3;e++){const a=T[e],b=T[(e+1)%3];if((a.y-y)*(b.y-y)<0&&a.x*s>0&&b.x*s>0){const f=(y-a.y)/(b.y-a.y);pts.push([a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f]);}}
   if(pts.length<6){c.push(c[k-1]??[s*.08,.019]);if(k)r.copyWithin(k*TA,(k-1)*TA,k*TA);continue;}const X=pts.map(q=>q[0]),Z=pts.map(q=>q[1]),m=[(Math.min(...X)+Math.max(...X))/2,(Math.min(...Z)+Math.max(...Z))/2];c.push(m);for(let i=0;i<TA;i++){const a=i*2*Math.PI/TA,dx=Math.sin(a),dz=Math.cos(a);let far=0;for(const [x,z] of pts)far=Math.max(far,(x-m[0])*dx+(z-m[1])*dz);r[k*TA+i]=far;}}return {c,r};});
 function push(o,M,j,air){// o: place in the hips' frame; M: thigh j's matrix (rows of three, then the place). Out of the thigh, across it
  const t=tube[j-1],b=j*12,X=o[0]-M[b+9],Y=o[1]-M[b+10],Z=o[2]-M[b+11],x=X*M[b]+Y*M[b+1]+Z*M[b+2],y=X*M[b+3]+Y*M[b+4]+Z*M[b+5],z=X*M[b+6]+Y*M[b+7]+Z*M[b+8],g=(y-TY[0])/TY[1];if(g<0||g>TY[2]-1.01)return;const k=Math.floor(g),f=g-k,cx=t.c[k][0]+(t.c[k+1][0]-t.c[k][0])*f,cz=t.c[k][1]+(t.c[k+1][1]-t.c[k][1])*f,dx=x-cx,dz=z-cz,d=Math.hypot(dx,dz)||1e-6;let a=Math.atan2(dx,dz)/(2*Math.PI)*TA;if(a<0)a+=TA;const a0=Math.floor(a)%TA,a1=(a0+1)%TA,u=a-Math.floor(a),r=q=>t.r[q*TA+a0]*(1-u)+t.r[q*TA+a1]*u,want=(r(k)*(1-f)+r(k+1)*f+air)*ease((.90-y)/.04),lack=(want-d)*ease((d/(want||1)-.2)/.4);if(lack<=0)return;/* (a corner in the very middle of a thigh knows no way out: it stays, and is not thrown from side to side) */const ex=dx/d*lack,ez=dz/d*lack;o[0]+=ex*M[b]+ez*M[b+6];o[1]+=ex*M[b+1]+ez*M[b+7];o[2]+=ex*M[b+2]+ez*M[b+8];}
 // how deep a place (hips' frame) lies in thigh j, metres; below nought: outside
 function inside(o,M,j){const t=tube[j-1],b=j*12,X=o[0]-M[b+9],Y=o[1]-M[b+10],Z=o[2]-M[b+11],x=X*M[b]+Y*M[b+1]+Z*M[b+2],y=X*M[b+3]+Y*M[b+4]+Z*M[b+5],z=X*M[b+6]+Y*M[b+7]+Z*M[b+8],g=(y-TY[0])/TY[1];if(g<0||g>TY[2]-1.01)return -1;const k=Math.floor(g),f=g-k,dx=x-t.c[k][0]-(t.c[k+1][0]-t.c[k][0])*f,dz=z-t.c[k][1]-(t.c[k+1][1]-t.c[k][1])*f;let a=Math.atan2(dx,dz)/(2*Math.PI)*TA;if(a<0)a+=TA;const a0=Math.floor(a)%TA,a1=(a0+1)%TA,u=a-Math.floor(a),r=q=>t.r[q*TA+a0]*(1-u)+t.r[q*TA+a1]*u;return (r(k)*(1-f)+r(k+1)*f)*ease((.90-y)/.04)-Math.hypot(dx,dz);}
 // ---- the net, hung on the hips' own joint like the lid
 const pos=Float32Array.from({length:N*3},(_,i)=>p[old[Math.floor(i/3)]*3+i%3]*unit),nor=Float32Array.from({length:N*3},(_,i)=>nn[old[Math.floor(i/3)]*3+i%3]),mesh=new Mesh('rika-skirt-held',scene),data=new VertexData();data.positions=pos;data.normals=nor;data.uvs=Float32Array.from({length:N*2},(_,i)=>uv[old[i>>1]*2+(i&1)]);data.colors=new Float32Array(N*4).fill(1);data.indices=faces;data.applyToMesh(mesh,true);
 const panel=lining.panel;mesh.material=src.material;mesh.metadata={...src.metadata,heldSkirt:true};mesh.useVertexColors=true;mesh.hasVertexAlpha=false;const dress=m=>{m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.receiveShadows=false;m.renderingGroupId=src.renderingGroupId;m.layerMask=src.layerMask;m.parent=panel.parent;m.position.copyFrom(panel.position);m.rotationQuaternion=panel.rotationQuaternion?.clone()??null;m.scaling.copyFrom(panel.scaling);m.isVisible=false;m.sideOrientation=src.sideOrientation;m.overrideMaterialSideOrientation=src.overrideMaterialSideOrientation;/* (which way round its triangles are, told by the mesh in this file: without it the light falls on the wrong side) */};dress(mesh);
 let ink=null;if(shell){ink=mesh.clone('rika-skirt-held / silhouette',null,true);ink.material=shell.material;ink.metadata={...shell.metadata};dress(ink);ink.alphaIndex=shell.alphaIndex;}
 // corners that lie in one place share one normal
 const weld=new Int32Array(N),seen=new Map();for(let v=0;v<N;v++){const i=old[v],k=Math.round(p[i*3]*1e5/1)+','+Math.round(p[i*3+1]*1e5)+','+Math.round(p[i*3+2]*1e5);weld[v]=seen.has(k)?seen.get(k):(seen.set(k,v),v);}
 const sum=new Float32Array(N*3);let flip=0;for(let t=0;t<faces.length;t+=3){const [a,b,c]=[0,1,2].map(e=>old[faces[t+e]]*3),x1=p[b]-p[a],y1=p[b+1]-p[a+1],z1=p[b+2]-p[a+2],x2=p[c]-p[a],y2=p[c+1]-p[a+1],z2=p[c+2]-p[a+2];flip+=(y1*z2-z1*y2)*nn[a]+(z1*x2-x1*z2)*nn[a+1]+(x1*y2-y1*x2)*nn[a+2];}flip=flip<0?-1:1;// which way round its triangles are
 // the skirt as it hangs: its joints seen from the hips
 const used=[],slot=new Int16Array(names.length).fill(-1),wj=new Uint8Array(N*4),ww=new Float32Array(N*4);for(let v=0;v<N;v++)for(let k=0;k<4;k++){const w=jw[old[v]*4+k];if(!(w>0))continue;const b=ji[old[v]*4+k];if(slot[b]<0){slot[b]=used.length;used.push(b);}wj[v*4+k]=slot[b];ww[v*4+k]=w;}
 const bound=used.map(b=>{const j=at(names[b]),q=Quaternion.Inverse(j.restQ),m=new Matrix();Matrix.ComposeToRef(panel.scaling.clone(),q,j.restP.applyRotationQuaternion(q).scaleInPlace(-1),m);return {node:j.node,m};}),J=new Float64Array(used.length*12),A=new Matrix(),B=new Matrix(),C=new Matrix();
 const down_=new Float32Array(N),aside=new Float32Array(N*3);// how far each is put out of the thighs: led after, so that none is thrown when it changes sides
 const o=new Float64Array(3);let on=0,shade=0,own=null,built=false;// on: 0 as ever, 1 the skirt by itself, 2 and nothing drawn that lies under it
 function show(v){if(v===on)return;const was=on;on=v;const count=rest.length+(v<2?tops.length:0)+(v<1?mine.length:0);for(const m of twins)if(m.subMeshes?.length===1){const o=m.subMeshes[0];o.indexStart=0;o.indexCount=count;o.setBoundingInfo(m.getBoundingInfo());/* a part of a net asks for bounds of its own */}
  lining.covered=v===2;if(!v){mesh.isVisible=false;if(ink)ink.isVisible=false;tone(null);}}
 const paint=new Float32Array(N*4).fill(1);// (the turned-in side of the hem goes into the shade with the lid, not all at once)
 function tone(k){const g=k===null?0:Math.round(k*20)/20;if(g===shade)return;shade=g;own??=panel.getVerticesData('color').slice();const c=1+(spec.dark/.8-1)*g;panel.updateVerticesData('color',own.map((v,i)=>i%4===3?v:v*c),false,false);for(let v=0;v<N;v++)if(tint[v]<1)paint[v*4]=paint[v*4+1]=paint[v*4+2]=1+(tint[v]-1)*g;mesh.updateVerticesData('color',paint,false,false);}
 return {mesh,ink,spec,corners:N,get on(){return on>0;},off(){const was=on;show(0);return was;},again(v){show(v);if(v){mesh.isVisible=src.isVisible;if(ink)ink.isVisible=src.isVisible;}},ready(){return built||=mesh.isReady(true)&&(!ink||ink.isReady(true));},dispose(){show(0);ink?.dispose(true,false);mesh.dispose(true,false);},
  // k: how far it is laid on the legs; M: hips and thighs in the hips' own frame (skirt-fit.js see()); lid(spots): the lid as the hanging skirt has it, to be led over
  lay(k,M,dt=0){
   if(!on){aside.fill(0);down_.fill(0);}const soon=dt>0?1-Math.exp(-dt*30):1,calm=dt>0?1-Math.exp(-dt*20):1;show(k>.5?2:1);const vis=src.isVisible&&src.isEnabled();mesh.isVisible=vis;if(ink)ink.isVisible=vis&&shell.isVisible&&shell.isEnabled();tone(k);
   panel.computeWorldMatrix(true).invertToRef(A);for(let e=0;e<bound.length;e++){const {node,m}=bound[e];node.computeWorldMatrix(true).multiplyToRef(A,B);m.multiplyToRef(B,C);const c=C.m,b=e*12;for(let r=0;r<4;r++)for(let i=0;i<3;i++)J[b+r*3+i]=c[r*4+i];}
   for(let v=0;v<N;v++){const i=old[v]*3,x=p[i]*unit,y=p[i+1]*unit,z=p[i+2]*unit,ax=nn[i],ay=nn[i+1],az=nn[i+2];let X=0,Y=0,Z=0,U=0,E=0,W=0;for(let e=v*4;e<v*4+4;e++){const w=ww[e];if(!w)continue;const b=wj[e]*12;X+=w*(x*J[b]+y*J[b+3]+z*J[b+6]+J[b+9]);Y+=w*(x*J[b+1]+y*J[b+4]+z*J[b+7]+J[b+10]);Z+=w*(x*J[b+2]+y*J[b+5]+z*J[b+8]+J[b+11]);U+=w*(ax*J[b]+ay*J[b+3]+az*J[b+6]);E+=w*(ax*J[b+1]+ay*J[b+4]+az*J[b+7]);W+=w*(ax*J[b+2]+ay*J[b+5]+az*J[b+8]);}
    const g=how[v]*k;if(g>0){const q=v*12;o[0]=o[1]=o[2]=0;for(let j=0;j<3;j++){const a=q+j*4,b=j*12,s=Q[a+3];if(!s)continue;o[0]+=Q[a]*M[b]+Q[a+1]*M[b+3]+Q[a+2]*M[b+6]+s*M[b+9];o[1]+=Q[a]*M[b+1]+Q[a+1]*M[b+4]+Q[a+2]*M[b+7]+s*M[b+10];o[2]+=Q[a]*M[b+2]+Q[a+1]*M[b+5]+Q[a+2]*M[b+8]+s*M[b+11];}
     if(how[v]>.6){const x=o[0],y=o[1],z=o[2],b=v*3;push(o,M,1,.004);push(o,M,2,.004);aside[b]+=(o[0]-x-aside[b])*soon;aside[b+1]+=(o[1]-y-aside[b+1])*soon;aside[b+2]+=(o[2]-z-aside[b+2])*soon;o[0]=x+aside[b];o[1]=y+aside[b+1];o[2]=z+aside[b+2];}X+=(o[0]-X)*g;Y+=(o[1]-Y)*g;Z+=(o[2]-Z)*g;
     // on the way from the one to the other it goes round the thighs as well, not through them
     if(g<.99&&how[v]>.25){const f=ease(k/.3)*ease((how[v]-.25)/.3),hx=o[0],hy=o[1],hz=o[2];o[0]=X;o[1]=Y;o[2]=Z;
      // (where a thigh comes up under it, the cloth lies down on the leg at once: the hanging skirt cannot give way there, the sheath holds it)
      const s=(down_[v]+=(ease((Math.max(inside(o,M,1),inside(o,M,2))+.012)/.018)-down_[v])*calm)*f;o[0]=X+=(hx-X)*s;o[1]=Y+=(hy-Y)*s;o[2]=Z+=(hz-Z)*s;const thick=tint[v]<1?-.006:.005;/* (its two sides one behind the other) */push(o,M,1,thick);push(o,M,2,thick);X+=(o[0]-X)*f;Y+=(o[1]-Y)*f;Z+=(o[2]-Z)*f;}}
    pos[v*3]=X;pos[v*3+1]=Y;pos[v*3+2]=Z;const l=Math.hypot(U,E,W)||1;nor[v*3]=U/l;nor[v*3+1]=E/l;nor[v*3+2]=W/l;}
   // the light on it: from the net as it lies now, the more the farther it is laid
   sum.fill(0);for(let t=0;t<faces.length;t+=3){const a=faces[t]*3,b=faces[t+1]*3,c=faces[t+2]*3,x1=pos[b]-pos[a],y1=pos[b+1]-pos[a+1],z1=pos[b+2]-pos[a+2],x2=pos[c]-pos[a],y2=pos[c+1]-pos[a+1],z2=pos[c+2]-pos[a+2],nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2;for(let e=0;e<3;e++){const w=weld[faces[t+e]]*3;sum[w]+=nx;sum[w+1]+=ny;sum[w+2]+=nz;}}
   for(let v=0;v<N;v++){const g=how[v]*k;if(g<.01)continue;const w=weld[v]*3,l=Math.hypot(sum[w],sum[w+1],sum[w+2])*flip||1;let x=nor[v*3]+(sum[w]/l-nor[v*3])*g,y=nor[v*3+1]+(sum[w+1]/l-nor[v*3+1])*g,z=nor[v*3+2]+(sum[w+2]/l-nor[v*3+2])*g;const m=Math.hypot(x,y,z)||1;nor[v*3]=x/m;nor[v*3+1]=y/m;nor[v*3+2]=z/m;}
   writeVertices(mesh,'position',pos);writeVertices(mesh,'normal',nor);
  },
  lid(k,M,spots){for(let v=0;v<V;v++){const q=v*12;o[0]=o[1]=o[2]=0;for(let j=0;j<3;j++){const a=q+j*4,b=j*12,s=LQ[a+3];if(!s)continue;o[0]+=LQ[a]*M[b]+LQ[a+1]*M[b+3]+LQ[a+2]*M[b+6]+s*M[b+9];o[1]+=LQ[a]*M[b+1]+LQ[a+1]*M[b+4]+LQ[a+2]*M[b+7]+s*M[b+10];o[2]+=LQ[a]*M[b+2]+LQ[a+1]*M[b+5]+LQ[a+2]*M[b+8]+s*M[b+11];}for(let e=0;e<3;e++)spots[v*3+e]+=(o[e]-spots[v*3+e])*k;}writeVertices(panel,'position',spots);},
 };
}
