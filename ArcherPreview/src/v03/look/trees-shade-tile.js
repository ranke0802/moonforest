// The shade a bare tree lays on the snow: limbs and twigs, long thin lines that run away from the sun and part like the wood itself. It takes the place of the flecks between leaves (sky-tile.js, channel g) for as long as it is winter, and is read by the same rule:
// its values are spread evenly, "g > 1-x" lets just the share x of the light through, and what is shut out first is the middle of the thickest line. 256 px, goes on over its edges; made by formula within some milliseconds, nothing to download.
// to: which way the shade falls on the map (radians, from x towards z).
import {seeded} from './trees-math.js';
export function twigShade(n=256,to=Math.PI,seed=5){
 const {sin,cos,min,max,floor,ceil,hypot,PI}=Math,R=seeded(seed),near=new Float32Array(n*n).fill(64),k=n/256;
 // one straight piece, w thick: every place learns how many thicknesses away it is
 const stroke=(x0,y0,x1,y1,w)=>{
  const r=w*3+2.5*k,i0=floor(min(x0,x1)-r),i1=ceil(max(x0,x1)+r),j0=floor(min(y0,y1)-r),j1=ceil(max(y0,y1)+r),dx=x1-x0,dy=y1-y0,q=dx*dx+dy*dy||1e-6;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const t=max(0,min(1,((i-x0)*dx+(j-y0)*dy)/q)),d=hypot(i-x0-dx*t,j-y0-dy*t)/w,at=((j%n)+n)%n*n+((i%n)+n)%n;if(d<near[at])near[at]=d;}};
 const grow=(x,y,a,long,w,order)=>{
  let side=R()<.5?1:-1;const steps=max(3,Math.round(long/(17*k)));
  for(let s=0;s<steps;s++){
   const l=long/steps*(.7+.6*R()),b=w*(1-.62*s/steps);a+=(R()-.5)*.42;const x1=x+cos(a)*l,y1=y+sin(a)*l;stroke(x,y,x1,y1,b);
   if(order<2&&s<steps-1&&R()<(order?.52:.88)){const c=a+side*(.42+.50*R());side=-side;grow(x1,y1,c,long*(.34+.34*R())*(1-.45*s/steps),max(.75*k,b*(.46+.2*R())),order+1);}
   x=x1;y=y1;}};
 for(let i=0;i<9;i++)grow((i+R())/9*n,((i*4)%9+R())/9*n,to+(R()-.5)*1.2,n*(.60+.45*R()),(i%3?1.5:2.3)*k*(.85+.4*R()),0);
 // places in order of how far they are from a line, spread evenly over 0..255 (as sky-tile.js does)
 const order=new Float64Array(n*n),out=new Uint8Array(n*n);for(let i=0;i<order.length;i++)order[i]=Math.round(min(64,near[i])*16384)*65536+i;order.sort();for(let i=0;i<order.length;i++)out[order[i]%65536]=Math.round(255*i/(order.length-1));return out;
}
