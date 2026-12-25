// The apprentice's upper sleeves and the short cape over them, measured on her real body (scripts/cast-rig/elena-arm/): how wide the sleeve is across the bone, and what of
// it, or of her body, is to be seen in front of the outside of the cape it should be under. Only their own corners are skinned: a pose costs a few milliseconds.
import {readFileSync} from 'node:fs';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';

export const PARTS=JSON.parse(readFileSync(new URL('../fixtures/elena-arm-parts.json',import.meta.url),'utf8'));
export const marked=(runs,n)=>{const out=new Uint8Array(n);for(const [from,to] of runs)out.fill(1,from,to+1);return out;};
const plain=name=>name.replace('mixamorig:','');

export function createSleeveMeter(body,nodes){
 const I=body.getIndices(),J=body.getVerticesData('matricesIndices'),W=body.getVerticesData('matricesWeights'),X=body.getVerticesData('position'),n=X.length/3,names=body.skeleton.bones.map(bone=>plain(bone.name)),by=new Map(nodes.map(node=>[plain(node.name),node]));
 const sleeve={L:marked(PARTS.sleeveL,n),R:marked(PARTS.sleeveR,n)},cape=marked(PARTS.cape,n),torso=marked(PARTS.torso,n),joints=body.skeleton.bones,chest=by.get('Spine2'),upright=by.get('cloth_cape');
 const drape=i=>{let s=0;for(let k=0;k<4;k++)if(/^(drape_|cloth_cape)/.test(names[J[i*4+k]]))s+=W[i*4+k];return s;},low=i=>{let s=0;for(let k=0;k<4;k++)if(/ForeArm|_sv|Hand|hand_/.test(names[J[i*4+k]]))s+=W[i*4+k];return s>.5;};
 const rows=[],need=new Uint8Array(n),tubes={L:[],R:[]};
 for(let t=0;t<I.length;t+=3){
  const v=[I[t],I[t+1],I[t+2]],side=sleeve.L[v[0]]?'L':sleeve.R[v[0]]?'R':null;let kind=0;
  if(side){if(!v.some(low))kind=2;tubes[side].push(...v);}else if(v.every(i=>torso[i]))kind=3;
  else if(v.every(i=>cape[i])&&v.some(i=>drape(i)>.02)){const p=v.map(i=>[X[i*3],X[i*3+1],X[i*3+2]]),a=[0,1,2].map(k=>p[1][k]-p[0][k]),b=[0,1,2].map(k=>p[2][k]-p[0][k]),m=[0,1,2].map(k=>(p[0][k]+p[1][k]+p[2][k])/3);
   kind=(a[1]*b[2]-a[2]*b[1])*m[0]*.6+(a[2]*b[0]-a[0]*b[2])*.02+(a[0]*b[1]-a[1]*b[0])*(m[2]+.014)>0?1:5;}   // 1 the cape's outside, 5 its lining
  // all else of her above the hips: it only stands before or behind
  if(!kind&&v.every(i=>X[i*3+1]>.95))kind=6;
  if(kind||side)for(const i of v)need[i]=1;if(kind)rows.push(...v,kind);
 }
 const list=[...need.keys()].filter(i=>need[i]),P=new Float32Array(n*3),M=new Float32Array(joints.length*16),still=joints.map(bone=>bone.getAbsoluteInverseBindMatrix()),out=new Float32Array(16);
 const stand=(upright.rotationQuaternion??upright.rotation.toQuaternion()).clone();
 // Where every corner that is asked for stands now (world, metres).
 function pose(){
  joints.forEach((bone,b)=>{const node=bone.getTransformNode();node.computeWorldMatrix(true);still[b].multiplyToArray(node.getWorldMatrix(),out,0);M.set(out,b*16);});
  for(const i of list){let x=0,y=0,z=0;const px=X[i*3],py=X[i*3+1],pz=X[i*3+2];for(let k=0;k<4;k++){const w=W[i*4+k];if(!w)continue;const o=J[i*4+k]*16;x+=w*(px*M[o]+py*M[o+4]+pz*M[o+8]+M[o+12]);y+=w*(px*M[o+1]+py*M[o+5]+pz*M[o+9]+M[o+13]);z+=w*(px*M[o+2]+py*M[o+6]+pz*M[o+10]+M[o+14]);}P[i*3]=x;P[i*3+1]=y;P[i*3+2]=z;}
  return P;
 }
 // Across the bone, every 2 cm from 4 cm below the shoulder to the elbow: the girth of the cloth, as the diameter of a circle of the same girth (cm). [least, where]
 function girth(side){
  const s=side==='L'?'Left':'Right',A=by.get(s+'Arm').getAbsolutePosition(),E=by.get(s+'ForeArm').getAbsolutePosition(),u=E.subtract(A),long=u.length();u.scaleInPlace(1/long);const e=Vector3.Cross(u,Math.abs(u.y)>.9?new Vector3(1,0,0):new Vector3(0,1,0)).normalize(),f=Vector3.Cross(u,e),T=tubes[side];let least=[99,0];
  for(let c=4;c<=20;c+=2){const at=Math.min(c,19.5)/20.3*long,pts=[];
   for(let t=0;t<T.length;t+=3){const d=[0,1,2].map(k=>{const v=T[t+k]*3;return (P[v]-A.x)*u.x+(P[v+1]-A.y)*u.y+(P[v+2]-A.z)*u.z-at;});
    for(const [a,b] of [[0,1],[1,2],[2,0]])if((d[a]<0)!==(d[b]<0)){const w=d[a]/(d[a]-d[b]),x=T[t+a]*3,y=T[t+b]*3,q=[0,1,2].map(k=>P[x+k]*(1-w)+P[y+k]*w);q[0]-=A.x;q[1]-=A.y;q[2]-=A.z;const px=q[0]*e.x+q[1]*e.y+q[2]*e.z,py=q[0]*f.x+q[1]*f.y+q[2]*f.z;if(px*px+py*py<.0144)pts.push([px,py]);}}
   pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const half=P=>{const H=[];for(const p of P){while(H.length>1){const [a,b]=H.slice(-2);if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])<=0)H.pop();else break;}H.push(p);}return H.slice(0,-1);},H=[...half(pts),...half([...pts].reverse())];let g=0;for(let i=0;i<H.length;i++)g+=Math.hypot(H[i][0]-H[(i+1)%H.length][0],H[i][1]-H[(i+1)%H.length][1]);g*=100/Math.PI;if(g<least[0])least=[g,c];}
  return least;
 }
 // From seven sides, turned with her chest: the breadth (cm2) of sleeve and of body that lies in front of the cape's outside, no more than 3 cm before it. [mean of the
 // seven, the worst of them, the lining that shows through the outside (mean)]
 const WAYS=[[0,.15],[1.26,.15],[2.2,.3],[-2.2,.3],[-1.26,.15],[0,1.2],[Math.PI,.5]],px=.004,H=170,za=new Float32Array(H*H),zb=new Float32Array(H*H),seen=new Uint8Array(H*H),S=new Float32Array(n*3);
 function pokes(){
  const turn=chest.absoluteRotationQuaternion.multiply(stand),m=chest.getAbsolutePosition(),to=(x,y,z)=>new Vector3(x,y,z).applyRotationQuaternion(turn);let sum=0,lining=0,worst=0;
  for(const [yaw,pitch] of WAYS){
   const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),r=to(cy,0,-sy),f=to(-sy*cp,-sp,-cy*cp),u=to(-sy*sp,cp,-cy*sp);za.fill(9);zb.fill(9);seen.fill(0);
   for(const i of list){const x=P[i*3]-m.x,y=P[i*3+1]-m.y,z=P[i*3+2]-m.z;S[i*3]=(x*r.x+y*r.y+z*r.z)/px+H/2;S[i*3+1]=H/2-(x*u.x+y*u.y+z*u.z)/px;S[i*3+2]=x*f.x+y*f.y+z*f.z;}
   for(let t=0;t<rows.length;t+=4){const a=rows[t]*3,b=rows[t+1]*3,c=rows[t+2]*3,kind=rows[t+3],x0=Math.max(0,Math.ceil(Math.min(S[a],S[b],S[c]))),x1=Math.min(H-1,Math.floor(Math.max(S[a],S[b],S[c]))),y0=Math.max(0,Math.ceil(Math.min(S[a+1],S[b+1],S[c+1]))),y1=Math.min(H-1,Math.floor(Math.max(S[a+1],S[b+1],S[c+1])));if(x0>x1||y0>y1)continue;
    const A=(S[b]-S[a])*(S[c+1]-S[a+1])-(S[b+1]-S[a+1])*(S[c]-S[a]);if(Math.abs(A)<1e-6)continue;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const w0=((S[b]-x)*(S[c+1]-y)-(S[b+1]-y)*(S[c]-x))/A,w1=((S[c]-x)*(S[a+1]-y)-(S[c+1]-y)*(S[a]-x))/A,w2=1-w0-w1;if(w0<0||w1<0||w2<0)continue;const d=w0*S[a+2]+w1*S[b+2]+w2*S[c+2],o=y*H+x;if(d<za[o]){za[o]=d;seen[o]=kind;}if(kind===1&&A<0&&d<zb[o])zb[o]=d;}}
   let one=0;for(let o=0;o<H*H;o++){if(zb[o]>8||zb[o]-za[o]>.03||zb[o]<za[o]+.0005)continue;if(seen[o]===2||seen[o]===3)one+=px*px*1e4;else if(seen[o]===5&&zb[o]>za[o]+.001)lining+=px*px*1e4;}
   sum+=one;worst=Math.max(worst,one);}
  return [sum/WAYS.length,worst,lining/WAYS.length];
 }
 return {pose,girth,pokes};
}
