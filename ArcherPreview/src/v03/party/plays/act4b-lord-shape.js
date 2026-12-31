// The one on the throne (chapter 2, c2-table), taken from the author's own painting (chapter2/demon-throne.webp): he leans on his left hand, his right lies open under an hourglass that floats there. Only his outline, a
// thin rim of light and how open each part of him lies to the sky are ever seen (act4b-hall-glsl.js). Nothing of the engine in here.
// His own frame: x to his left, y up from the floor under the throne, z ahead of him; a man's size (act4b-hall-shape.js THRONE.size makes him tall).
import {LORD} from './act4b-lord-data.js';
/** What a corner belongs to: 0 he himself, 1 his horns, 3 his mantle, 4 throne and brass, 5 glass. */
export const LORD_KIND=Object.freeze({body:0,horn:1,mantle:3,throne:4,glass:5});
/** Where his right arm bends, his fingertip as the hand lies open (from the elbow), his eyes, the middle of the hourglass. */
export const ELBOW=Object.freeze([-.320,.970,-.262]),TIP=Object.freeze([-.423,.137,.160]),EYES=Object.freeze([Object.freeze([.022,1.3725,-.079]),Object.freeze([.0835,1.3645,-.084])]),GLASS=Object.freeze([-.685,1.420,-.050]);
/** → {still, arm, glass}, each {positions, normals, paint (four numbers a corner: open to the sky, takes the rim 0..1, kind/8, 1), indices}. The arm stands about its elbow, the hourglass about its middle. */
export function lordShape(){
 const text=atob(LORD.data),bytes=new Uint8Array(text.length);for(let i=0;i<bytes.length;i++)bytes[i]=text.charCodeAt(i);let at=0;const out=[];
 for(let g=0;g<3;g++){
  const [n,faces,long]=LORD.head.slice(g*3,g*3+3),positions=new Float32Array(n*3),normals=new Float32Array(n*3),paint=new Float32Array(n*4),indices=new Uint32Array(faces*3);
  // three rows of low bytes, three of high ones: how far each corner lies from the one before it
  for(let k=0;k<3;k++){let v=0;for(let i=0;i<n;i++){const z=bytes[at+k*n+i]|bytes[at+(k+3)*n+i]<<8;v=v+(z>>>1^-(z&1))<<16>>16;positions[i*3+k]=v/8000;}}at+=6*n;
  const signed=i=>(bytes[i]<<24>>24)/127;
  for(let i=0;i<n;i++){let x=signed(at+i),y=signed(at+n+i);const z=1-Math.abs(x)-Math.abs(y);if(z<0){const a=x;x=(1-Math.abs(y))*(a<0?-1:1);y=(1-Math.abs(a))*(y<0?-1:1);}const l=Math.hypot(x,y,z)||1;normals[i*3]=x/l;normals[i*3+1]=y/l;normals[i*3+2]=z/l;}at+=2*n;
  for(let i=0;i<n;i++){const v=bytes[at+i];paint[i*4]=bytes[at+n+i]/255;paint[i*4+1]=(v&31)/31;paint[i*4+2]=(v>>5)/8;paint[i*4+3]=1;}at+=2*n;
  let top=0;const end=at+long;for(let i=0;at<end;i++){let c=0,shift=0,b;do{b=bytes[at++];c|=(b&127)<<shift;shift+=7;}while(b&128);indices[i]=top-c;if(c===0)top++;}
  out.push({positions,normals,paint,indices});
 }
 // User-approved small dragon horns (Candidate A, 2026-12-31): 0.56x length, 0.80 thickness, swept back 12 deg, 1.06 splay around each hairline root.
 const still=out[0],P=still.positions,N=still.normals,C=still.paint,nV=P.length/3,eyeMid=[(EYES[0][0]+EYES[1][0])/2,(EYES[0][1]+EYES[1][1])/2,(EYES[0][2]+EYES[1][2])/2],sides=[[],[]];
 for(let i=0;i<nV;i++)if(Math.round(C[i*4+2]*8)===LORD_KIND.horn)sides[P[i*3]>=eyeMid[0]?0:1].push([i,P[i*3],P[i*3+1],P[i*3+2]]);
 const rootOf=arr=>{if(!arr.length)return eyeMid;const s=[...arr].sort((a,b)=>a[3]-b[3]),base=s.slice(0,Math.max(8,Math.floor(s.length*.08)));let rx=0,ry=0,rz=0;for(const [,x,y,z] of base){rx+=x;ry+=y;rz+=z;}return [rx/base.length,ry/base.length,rz/base.length];};
 const roots=sides.map(rootOf),rad=12*Math.PI/180,cs=Math.cos(rad),sn=Math.sin(rad),sx=.56*1.06,sy=.56,sz=.56*(.75+.25*.80);
 for(let s=0;s<2;s++){
  const side=s===0?1:-1,root=roots[s],ax=root[0]-side*.012,ay=root[1]+.015,az=root[2];
  for(const [i,x,y,z] of sides[s]){
   const dx=x-ax,dy=y-ay,dz=z-az,ry=dy*cs-dz*sn,rz=dy*sn+dz*cs;
   P[i*3]=ax+dx*sx;P[i*3+1]=ay+ry*sy;P[i*3+2]=az+rz*sz;
   const nx=N[i*3],ny=N[i*3+1],nz=N[i*3+2],nry=ny*cs-nz*sn,nrz=ny*sn+nz*cs,nl=Math.hypot(nx,nry,nrz)||1;
   N[i*3]=nx/nl;N[i*3+1]=nry/nl;N[i*3+2]=nrz/nl;
  }
 }
 return {still,arm:out[1],glass:out[2]};
}
/** The same skin with every face that `near` names cut in four, the new corners laid on the round its normals tell of: no straight pieces in his outline where the lens comes near. */
export function rounder({positions:P0,normals:N0,paint:C0,indices:I0},near=()=>true){
 const P=[...P0],N=[...N0],C=[...C0],I=[],cut=new Map(),chosen=new Uint8Array(I0.length/3);
 for(let i=0;i<chosen.length;i++){const mid=A=>[0,1,2].map(k=>(A[I0[i*3]*3+k]+A[I0[i*3+1]*3+k]+A[I0[i*3+2]*3+k])/3);chosen[i]=near(mid(P),mid(N))?1:0;}
 const split=(a,b,make)=>{const key=a<b?a*65536+b:b*65536+a;let m=cut.get(key);if(m===undefined&&make){m=P.length/3;cut.set(key,m);let u=0,v=0;for(let k=0;k<3;k++){const d=P[b*3+k]-P[a*3+k];u+=d*N[a*3+k];v-=d*N[b*3+k];}const n=[0,1,2].map(k=>N[a*3+k]+N[b*3+k]),l=Math.hypot(...n)||1;for(let k=0;k<3;k++){P.push((P[a*3+k]+P[b*3+k])/2-(u*N[a*3+k]+v*N[b*3+k])/8);}for(let k=0;k<3;k++)N.push(n[k]/l);for(let k=0;k<4;k++)C.push(k===2?C[a*4+k]:(C[a*4+k]+C[b*4+k])/2);}return m;};
 for(let i=0;i<chosen.length;i++)if(chosen[i]){const [a,b,c]=[I0[i*3],I0[i*3+1],I0[i*3+2]];split(a,b,true);split(b,c,true);split(c,a,true);}
 // a face beside them takes over the corners on its edges, so that no slit opens
 for(let i=0;i<chosen.length;i++){const [a,b,c]=[I0[i*3],I0[i*3+1],I0[i*3+2]],x=split(a,b),y=split(b,c),z=split(c,a);
  if(x===undefined&&y===undefined&&z===undefined)I.push(a,b,c);else if(x!==undefined&&y!==undefined&&z!==undefined)I.push(a,x,z,x,b,y,z,y,c,x,y,z);
  else{const ring=[a,x,b,y,c,z].filter(v=>v!==undefined);let from=ring.findIndex((v,k)=>v===x||v===y||v===z);for(let k=1;k+1<ring.length;k++)I.push(ring[from],ring[(from+k)%ring.length],ring[(from+k+1)%ring.length]);}}
 return {positions:new Float32Array(P),normals:new Float32Array(N),paint:new Float32Array(C),indices:P.length/3<65536?new Uint16Array(I):new Uint32Array(I)};
}
/** What of him stands on his outline in the one picture that comes near (the lens `finger`, in his own frame), hair and throne apart. */
export function onOutline([x,y,z],n,[ex,ey,ez]=[.477,.605,2.14]){if(y<.84||y>1.60||x>.42||z<-.46||y>1.235&&Math.abs(x-.04)<.165&&!(z>-.115&&y<1.33))return false;const u=ex-x,v=ey-y,w=ez-z;return Math.abs(n[0]*u+n[1]*v+n[2]*w)<.52*Math.hypot(u,v,w)*(Math.hypot(...n)||1);}
/** The faces of one kind apart from the others: the glass is drawn through. */
export function facesOf(shape,kind,not=false){const I=[];for(let i=0;i<shape.indices.length;i+=3)if((Math.round(shape.paint[shape.indices[i]*4+2]*8)===kind)!==not)I.push(shape.indices[i],shape.indices[i+1],shape.indices[i+2]);return I;}
