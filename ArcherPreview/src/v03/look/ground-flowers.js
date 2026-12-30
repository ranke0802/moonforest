// Flowers of the meadow (new look, L1, 2026-12-30): four that one meets in a real meadow in May - ox-eye daisy, buttercup, cranesbill, red clover - in patches where the sun comes in, each with
// its own ground, all with their heads turned to the light. One draw: the same few stems, the sort and the square told by each copy (ground-flower-glsl.js bends the ten petals into the sort).
export const BED=2,STEMS=24,PETALS=10,NUMBERS=12;
export const SORTS=Object.freeze(['daisy','buttercup','cranesbill','clover']);
// How many of each stand in a season (0..1), and how large a share of the land its patches take.
export const SEASONS=Object.freeze({spring:[.75,1,.55,.35],summer:[1,.55,.8,.9],autumn:[.16,0,.10,.28],winter:[0,0,0,0]});
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
/** STEMS plants on a bed of 2 x 2 m, in small families. aRoot: x,z,seed,rank · aForm: height 0..1, lean x, lean z, turn · aPart: what (0 stem,1 petal,2 middle), angle or side, how far out or up, petal number */
export function growBed(seed=5150){
 const r=random(seed),data=[],index=[],far=[],dots=[],half=BED/2;let x=0,z=0,left=0;
 for(let i=0;i<STEMS;i++){
  if(left--<=0){x=(r()*2-1)*(half-.12);z=(r()*2-1)*(half-.12);left=2+Math.floor(r()*r()*9);}
  const a=r()*6.283,d=.03+.17*Math.sqrt(r()),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d,s=r(),rank=(i*.618+.13)%1,h=r(),lx=(r()-.5)*.5,lz=(r()-.5)*.5,turn=r()*6.283,put=(what,b,c,e)=>{data.push(px,pz,s,rank,h,lx,lz,turn,what,b,c,e);return data.length/NUMBERS-1;};
  const s0=put(0,-1,0,0),s1=put(0,1,0,0),s2=put(0,0,1,0);index.push(s0,s1,s2);
  const tips=[];for(let k=0;k<PETALS;k++){const c=k/PETALS*6.2832,w=.255,a0=put(1,c,0,k),b0=put(1,c-w,1,k),c0=put(1,c+w,1,k);index.push(a0,b0,c0);tips.push(b0);}
  const m=[];for(let k=0;k<5;k++)m.push(put(2,k/5*6.2832,1,k));index.push(m[0],m[1],m[2],m[0],m[2],m[3],m[0],m[3],m[4]);
  // farther off a head is six of its petal tips round a middle of one triangle, still a flower, no scrap of paper; far away a dot of its colour. Every plant is there at every distance: none appears as one comes nearer
  far.push(s0,s1,s2,tips[0],tips[2],tips[3],tips[0],tips[3],tips[5],tips[0],tips[5],tips[7],tips[0],tips[7],tips[8],m[0],m[2],m[3]);dots.push(put(1,0,1.35,0),put(1,2.0944,1.35,3),put(1,4.1888,1.35,7));
 }
 return {data:new Float32Array(data),indices:new Uint16Array(index),far:new Uint16Array(far),dots:new Uint16Array(dots),triangles:index.length/3,farTriangles:far.length/3};
}
/** The slow field that says where a sort has its patches, read the same way as in the shader: u,v of the noise picture for square metres x,z */
export const patchAt=(noise,n,x,z,sort)=>{const u=x*.0317+sort*.271+.13,v=z*.0317+sort*.613+.41,i=((Math.floor(u*n)%n)+n)%n,j=((Math.floor(v*n)%n)+n)%n;return noise[(j*n+i)*4+1]/255;};
/** PATCH: where the field is higher than this a sort may stand, all of it a little higher up. RICHEST: only squares that are at least so full of it (0..1) are drawn at all, about every fourth: so the flowers stand in patches
 *  a few steps wide with open grass between them, and a square that is sent is worth it. The same squares near and far. */
export const PATCH=.55,RICHEST=.365;

/** Where the beds are: for every square of 2 x 2 m and every sort 0 or 1..255, how full it is. A generator, row by row. */
export function* bedSteps({noise,n,site}){
 const wide=Math.round(site.half*2/BED),table=new Uint8Array(wide*wide*4),{way,place,half}=site,w=Math.sqrt(way.length/4),m=place?Math.sqrt(place.length/4):0,at=(v,n)=>{const i=Math.floor((v+half)/(2*half)*n);return i<0?0:i>=n?n-1:i;};
 for(let r=0;r<wide;r++){
  for(let c=0;c<wide;c++){
   const x=(c+.5)*BED-half,z=(r+.5)*BED-half,full=[0,0,0,0];
   for(let q=0;q<9;q++){
    const px=x+(q%3-1)*.66,pz=z+((q/3|0)-1)*.66;let crown=0;
    // not on the way, on no floor, in no trunk or stone; what loves the light not in the shade of a crown
    if(m){const i=(at(pz,w)*w+at(px,w))*4,k=(at(pz,m)*m+at(px,m))*4;crown=place[k+1]/255;if(way[i+2]/255*6.4-2.4<-.6||place[k+3]<64||place[k]<32)continue;}
    for(let sort=0;sort<4;sort++){if(crown>(sort===0?.7:.95))continue;const t=Math.max(0,Math.min(1,(patchAt(noise,n,px,pz,sort)-.60)/.20));full[sort]+=t*t*(3-2*t)/9;}
   }
   for(let sort=0;sort<4;sort++)if(full[sort]>=RICHEST)table[(r*wide+c)*4+sort]=Math.round(1+full[sort]*254);
  }
  if(r%2===1)yield 'beds';
 }
 return {wide,table};
}
