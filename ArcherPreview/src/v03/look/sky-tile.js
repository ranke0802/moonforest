// One small picture of noise for the whole land (256 px, RGBA, goes on over its own edges), made by formula when the look is put on; nothing to download.
// r: clouds (soft, big), g: flecks of sun that fall through leaves (its values are spread evenly, so that "g > 1-x" lets through just the share x), b: grain, a: dither.
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {twigShade} from './trees-shade-tile.js';
export const TILE=256;
export function tilePixels(n=TILE){
 const out=new Uint8Array(n*n*4),fade=t=>t*t*t*(t*(t*6-15)+10);let seed=20261230;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // value noise that goes on over its edge: `cells` across
 const lattice=cells=>{const v=new Float32Array(cells*cells);for(let i=0;i<v.length;i++)v[i]=rnd();return (x,y)=>{const u=x/n*cells,w=y/n*cells,i=Math.floor(u),j=Math.floor(w),a=fade(u-i),b=fade(w-j),at=(p,q)=>v[((q%cells+cells)%cells)*cells+((p%cells+cells)%cells)];return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;};};
 const c=[4,8,16,32].map(lattice),f=[24,56,116].map(lattice),field=new Float32Array(n*n);
 // The gaps between leaves throw small pictures of the sun: a few as broad as two hands, more like a palm, most like a coin, each run together from one to three (perfectly round ones of one size
 // looked like the leaves of water lilies: the author's pictures, 2026-12-30). What lies highest shows first; their heights, stretched to even shares, are the threshold.
 const drops=(count,small,wide,least)=>{for(let k=0;k<count;k++){
  const x=rnd()*n,y=rnd()*n,l0=small+(wide-small)*rnd(),h=least+(1-least)*rnd(),many=1+Math.floor(rnd()*3);
  for(let q=0;q<many;q++){
   const X=Math.floor(x+(rnd()-.5)*l0*1.3),Y=Math.floor(y+(rnd()-.5)*l0*1.3),l=l0*(q?.45+.4*rnd():1),e=.72+.5*rnd(),a=rnd()*3.1416,ca=Math.cos(a),sa=Math.sin(a),r=Math.ceil(l*1.6);
   for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const u=(i*ca+j*sa)/l*e,v=(j*ca-i*sa)/l/e,d=u*u+v*v;if(d>=1)continue;const at=((Y+j)%n+n)%n*n+((X+i)%n+n)%n,t=h*(1-d*d);if(t>field[at])field[at]=t;}
  }}};
 drops(26,8.5,12,.55);drops(260,4.6,6.6,.40);drops(1500,2.2,3.4,.30);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)field[y*n+x]+=.14*(c[2](x,y)-.5)+.07*(c[3](x,y)-.5);
 let lo=Infinity,hi=-Infinity;for(let i=0;i<field.length;i++){if(field[i]<lo)lo=field[i];if(field[i]>hi)hi=field[i];}
 // value and place in one number: the engine sorts plain numbers in a few milliseconds
 const order=new Float64Array(n*n);for(let i=0;i<order.length;i++)order[i]=Math.round((field[i]-lo)/(hi-lo)*1048575)*65536+i;order.sort();for(let i=0;i<order.length;i++)out[(order[i]%65536)*4+1]=Math.round(255*i/(order.length-1));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;out[i]=Math.round(255*Math.min(1,Math.max(0,(c[0](x,y)*.5+c[1](x,y)*.27+c[2](x,y)*.15+c[3](x,y)*.08-.5)*1.5+.5)));out[i+2]=Math.round(255*(f[0](x,y)*.4+f[1](x,y)*.35+f[2](x,y)*.25));
  // interleaved gradient noise: even at every size, no clumps
  out[i+3]=Math.floor(256*((52.9829189*((.06711056*x+.00583715*y)%1))%1));}
 return out;
}
const KEPT=new WeakMap();
export function createTile(scene){const px=tilePixels(),t=RawTexture.CreateRGBATexture(px,TILE,TILE,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.name='look-tile';t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=2;KEPT.set(t,{px,to:NaN,twigs:null});return t;}
// Under bare trees the sun comes between twigs, not between leaves: channel g becomes the shade of twigs that falls towards `to` (trees-shade-tile.js), and leaves again when `to` is NaN. The picture stays the same one, so every program keeps it.
// A tenth of a second, with the season or an arrival and never while one walks: on the way to the forest road the light turns a little in every frame, and twigs that lie twenty degrees off tell nobody. Returns whether something was to do.
const NEAR=.35;
export function turnTile(t,to){
 const own=KEPT.get(t);if(!own||(Number.isNaN(to)?Number.isNaN(own.to):Math.abs(own.to-to)<NEAR))return false;
 if(Number.isNaN(to)){own.to=NaN;t.update(own.px);return true;}
 if(!own.twigs||Math.abs(own.made-to)>=NEAR){own.twigs=twigShade(TILE,to);own.made=to;}const out=own.px.slice();for(let i=0;i<own.twigs.length;i++)out[i*4+1]=own.twigs[i];own.to=to;t.update(out);return true;
}
