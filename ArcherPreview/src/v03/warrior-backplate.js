// The back of Rika's cuirass (2026-12-29, user: "리카 등 부분 모델이 이상함"). Her body was generated with the cape on it and has no back
// under it: a hole 28 cm wide, with a torn edge, from the shoulder blades to the trim over the belt. It had been closed with flat black
// cloth, which showed whenever the cape flew up. Here is the plate that belongs there: the breastplate's own steel, a border like the
// one along its lower edge, two shoulder blades and a seam down the spine, drawn with the dark lines the rest of her armour has.
// Pure data in the body's own space (metres of the bind pose: +y up, -z behind her). royal-cape-mesh.js puts it into the one mesh that
// closes the holes, so it costs no draw of its own; it lives and goes with that mesh.
const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v,mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
// Read between rows of [key, value].
function read(rows,k){let i=0;while(i<rows.length-2&&rows[i+1][0]<k)i++;const [a,va]=rows[i],[b,vb]=rows[i+1],t=smooth(clamp((k-a)/(b-a),0,1));return mix(va,vb,t);}
// Lower edge (over the torn rim, along the middle of the V of the trim), half width, and how far behind her the middle and the side lie.
const LOWER=[[0,1.165],[.036,1.1735],[.07,1.189],[.104,1.196],[.115,1.2]],WIDE=[[0,.116],[.2,.136],[.42,.1435],[.66,.134],[.84,.112],[1,.086]],TOP=1.4;
const MIDDLE=[[1.16,.0005],[1.19,-.0035],[1.225,-.0125],[1.265,-.0265],[1.305,-.0385],[1.345,-.0445],[1.4,-.0425]];
const SIDE=[[1.19,.0215],[1.23,.024],[1.26,.0225],[1.3,.0035],[1.34,-.0125],[1.4,-.012]];
export function backplateZ(x,y){
 const r=clamp((y-1.18)/(TOP-1.18),0,1),u=clamp(Math.abs(x)/read(WIDE,r),0,1.15);
 let z=mix(read(MIDDLE,y),read(SIDE,y),Math.pow(u,2.5));
 // The shoulder blades stand out a little, the spine lies in between.
 z-=.0055*Math.exp(-(((Math.abs(x)-.062)/.034)**2)-(((y-1.312)/.04)**2));
 return z+.0045*Math.exp(-((x/.011)**2))*clamp((y-1.17)/.05,0,1);
}
// Whether a place on her back lies well under the plate.
export function underPlate(x,y,z){const w=Math.abs(x);return y>read(LOWER,Math.min(.115,w))+.004&&y<1.395&&z<.06&&w<read(WIDE,clamp((y-1.18)/(TOP-1.18),0,1))-.006;}
const point=(s,t)=>{const a=Math.abs(s),x=s*read(WIDE,t),y0=read(LOWER,Math.min(.115,a*.116)),y=mix(y0,TOP,t);return [x,y,backplateZ(x,y)];};
// How the plate follows her: with the trim it is riveted to at the bottom, with the chest above.
function weights(y){
 const t=smooth(clamp((y-1.17)/.15,0,1)),spine=mix(.3,0,t),second=mix(.16,.72,t);return [['Spine',spine],['Spine1',1-spine-second],['Spine2',second]];
}
export const BACKPLATE=Object.freeze({columns:28,rows:22,border:.0095,line:.0021,ink:.2});
// {positions (metres), shade, bone weights per corner, indices}: the steel, then the lines on it.
export function buildBackplate(){
 const {columns:C,rows:R,border,line,ink}=BACKPLATE,rows=[],shade=[],index=[];
 const add=(p,k)=>{rows.push(p);shade.push(k);return rows.length-1;};
 const quad=(a,b,c,d)=>index.push(a,b,c,b,d,c);
 for(let r=0;r<=R;r++)for(let c=0;c<=C;c++){
  const s=c/C*2-1,t=r/R,p=point(s,t);
  // Matte paint: light over the blades, darker towards the waist, the sides and the spine.
  add(p,(.90+.09*t)*(1-.10*Math.abs(s)**3)*(1-.09*Math.exp(-((p[0]/.012)**2)))+.05*Math.exp(-(((Math.abs(p[0])-.062)/.03)**2)-(((p[1]-1.318)/.035)**2)));
 }
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){const a=r*(C+1)+c;quad(a+C+1,a+C+2,a,a+1);}
 // A band along a path on the plate, `off` over it: from and to are how far it reaches to either side of the path.
 function band(path,from,to,off,k){
  let last=null;
  for(let i=0;i<path.length;i++){
   const [x,y]=path[i],[ax,ay]=path[Math.max(0,i-1)],[bx,by]=path[Math.min(path.length-1,i+1)],l=Math.hypot(bx-ax,by-ay)||1,nx=-(by-ay)/l,ny=(bx-ax)/l;
   const at=d=>{const px=x+nx*d,py=y+ny*d;return [px,py,backplateZ(px,py)-off];};
   const f=typeof from==='function'?from(i/(path.length-1)):from,g=typeof to==='function'?to(i/(path.length-1)):to,pair=[add(at(f),k),add(at(g),k)];
   if(last)quad(last[1],pair[1],last[0],pair[0]);last=pair;
  }
 }
 // Up the right side, along the bottom and up the left side; the top lies under the cowl.
 const rim=[],n=26;for(let i=0;i<=n;i++)rim.push(point(-1,1-i/n));for(let i=1;i<2*n;i++)rim.push(point(i/n-1,0));for(let i=0;i<=n;i++)rim.push(point(1,i/n));
 band(rim,.0002,border,.0022,1.03);                       // the raised border
 band(rim,-.0004,line,.0028,ink);band(rim,border-line*.5,border+line*.5,.0028,ink);
 const taper=(w,side)=>t=>side*w*.5*Math.sin(Math.PI*clamp(t,.04,.96))**.6;
 const curve=(list,m=16)=>{const out=[];for(let i=0;i<=m;i++){const t=i/m,a=(1-t)**2,b=2*t*(1-t),c=t*t;out.push([list[0][0]*a+list[1][0]*b+list[2][0]*c,list[0][1]*a+list[1][1]*b+list[2][1]*c]);}return out;};
 band(curve([[0,1.183],[0,1.29],[0,1.395]]),taper(.0024,-1),taper(.0024,1),.0012,ink*1.15);
 for(const s of [-1,1])band(curve([[s*.026,1.246],[s*.062,1.258],[s*.112,1.302]]),taper(.0022,-1),taper(.0022,1),.0012,ink*1.6);
 return {rows,shade,index,weights:rows.map(p=>weights(p[1]))};
}
