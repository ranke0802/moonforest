// What a sole looks like, drawn once (0.4, 2026-12-30): one small picture of five soles: a boot with its heel, a soft shoe, a paw, a horse's shoe, a wheel's track. The ground looks a print up in it (trace-glsl.js PRINT_GLSL) where it used to work the sole
// out by formula, 48 times over in one program: the dearest thing in the ground on both of the author's phones, and the reason why that program took 7.7 s to build on Windows.
// It is not the paint of a sole but how far it is to its edge: so a print stays as sharp as the formula made it, however near one stands. One picture will do for all prints of a kind: one is only bigger or smaller than the other, turned and mirrored.
//   x: how far to the edge, in lengths of the sole (inside less than 0) · y, z: straight away from it (y: to the side of the other foot, z: ahead) · w: how much of the weight stands on that piece of it
// Lifetime: the numbers are worked out once in a page and kept (820 KB); the picture belongs to who asks for it (createSoles).
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {half} from './ground-cache.js';
import {soleAt} from './trace-shape.js';

/** One sole in the picture: so many dots across and ahead, 80 to a length: from -ACROSS to ACROSS lengths beside its middle, -ALONG to ALONG before and behind. KINDS of them stand side by side. */
export const SOLES=Object.freeze({wide:128,high:160,ACROSS:.8,ALONG:1,KINDS:5});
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
