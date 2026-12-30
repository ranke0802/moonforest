// What a sole looks like, drawn once (0.4, 2026-12-30): one small picture of five soles: a boot with its heel, a soft shoe, a paw, a horse's shoe, a wheel's track. The ground looks a print up in it (trace-glsl.js PRINT_GLSL) where it used to work the sole
// out by formula, 48 times over in one program: the dearest thing in the ground on both of the author's phones, and the reason why that program took 7.7 s to build on Windows.
// It is not the paint of a sole but how far it is to its edge: so a print stays as sharp as the formula made it, however near one stands. One picture will do for all prints of a kind: one is only bigger or smaller than the other, turned and mirrored.
//   x: how far to the edge, in lengths of the sole (inside less than 0) · y, z: straight away from it (y: to the side of the other foot, z: ahead) · w: how much of the weight stands on that piece of it
// Lifetime: the numbers are worked out once in a page and kept (820 KB); the picture belongs to who asks for it (createSoles).
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {half} from './ground-cache.js';
import {SOLE} from './trace-map.js';

/** One sole in the picture: so many dots across and ahead, 80 to a length: from -ACROSS to ACROSS lengths beside its middle, -ALONG to ALONG before and behind. KINDS of them stand side by side. */
export const SOLES=Object.freeze({wide:128,high:160,ACROSS:.8,ALONG:1,KINDS:5});
/** The wheel is a strip of 6.8 cm, whatever a piece is long: pieces of this length show it right. */
export const WHEEL_LONG=.34;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,out=[0,0,0,1];
// an egg: how far to its edge, straight away from it
function egg(o,x,y,rx,ry){const ax=x/rx,ay=y/ry,bx=ax/rx,by=ay/ry,k=Math.sqrt(ax*ax+ay*ay),l=Math.sqrt(bx*bx+by*by)+1e-4;o[0]=k*(k-1)/l;o[1]=bx/l;o[2]=by/l;return o;}
const less=(a,b)=>a[0]<b[0]?a:b,A=[0,0,0],B=[0,0,0],C=[0,0,0],D=[0,0,0],J=[0,0,0];
// two that grow into one another over k
function join(o,a,b,k){const h=clamp(.5+.5*(b[0]-a[0])/k,0,1),d=mix(b[0],a[0],h)-k*h*(1-h),x=mix(b[1],a[1],h),y=mix(b[2],a[2],h);o[0]=d;o[1]=x;o[2]=y;return o;}
/** The same sums as trSole in trace-glsl.js, for a sole one long: x to the side of the other foot, y ahead. Gives [distance, away x, away y, weight at a walk] (written over at the next call). */
export function soleAt(kind,x,y){
 let d=null,part=1;
 if(kind<=SOLE.shoe){
  const t=y+.12,q=x-.10*t*Math.max(t,0),slim=1+.55*Math.max(y-.16,0),ball=egg(A,(q+.004)*slim,y-.180,.196,.320),heel=egg(B,q,y+.345,.140,.155);
  if(kind===SOLE.shoe){part=1-.26*Math.exp(-(y+.13)*(y+.13)/.012);d=join(J,join(J,ball,egg(C,q+.016,y+.14,.138,.27),.07),heel,.07);}
  else{const front=y+.232;if(front>heel[0]){heel[0]=front;heel[1]=0;heel[2]=1;}part=ball[0]<heel[0]?.86:1;d=less(ball,heel);}
 }else if(kind===SOLE.paw){
  const m=Math.abs(x),pad=egg(A,m,y+.20,.27,.21);d=less(less(pad,egg(B,m-.13,y-.29,.095,.160)),less(egg(C,m-.34,y-.06,.090,.150),egg(D,m-.12,y-.52,.022,.05)));part=d===pad?.85:1;if(x<0)d[1]=-d[1];
 }else if(kind===SOLE.hoof){
  const n=1+.42*clamp(-y,0,.5),ux=x*n,uy=Math.max(y,0),r=Math.sqrt(ux*ux+uy*uy)+1e-4,ring=Math.abs(r-.385)-.080,end=-.43-y,s=r>.385?1:-1;d=A;
  if(r<.306&&end<0){const frog=Math.abs(x)-.13*clamp(.62-(y+.43)/.62,0,1);if(frog<0){part=.80;d[0]=frog;d[1]=Math.sign(x);d[2]=0;}else{part=.40;d[0]=Math.max(r-.45,end);d[1]=ux/r;d[2]=uy/r;}}
  else if(end>ring){d[0]=end;d[1]=0;d[2]=-1;}else{d[0]=ring;d[1]=ux/r*s;d[2]=uy/r*s;}
 }else{d=A;d[0]=Math.abs(x)-.034/WHEEL_LONG;d[1]=Math.sign(x);d[2]=0;}   // it goes on before and behind: no wall between one piece of its track and the next
 out[0]=d[0];out[1]=d[1];out[2]=d[2];out[3]=part;return out;
}
let words=null;
/** The five soles as half floats: worked out once in a page, a line of dots at each step. */
export function* soleSteps(){
 if(words)return words;const {wide,high,ACROSS,ALONG,KINDS}=SOLES,all=new Uint16Array(wide*KINDS*high*4);
 for(let r=0;r<high;r++){for(let kind=0;kind<KINDS;kind++)for(let c=0;c<wide;c++){const s=soleAt(kind,((c+.5)/wide*2-1)*ACROSS,((r+.5)/high*2-1)*ALONG),o=(r*wide*KINDS+kind*wide+c)*4;for(let i=0;i<4;i++)all[o+i]=half(s[i]);}yield;}
 return words=all;
}
export const soleNumbers=()=>{const rows=soleSteps();for(;;){const row=rows.next();if(row.done)return row.value;}};
export function createSoles(scene){
 const {wide,high,KINDS}=SOLES,t=new RawTexture(soleNumbers(),wide*KINDS,high,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_HALF_FLOAT);
 t.name='look-soles';t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;t.gammaSpace=false;return t;
}
