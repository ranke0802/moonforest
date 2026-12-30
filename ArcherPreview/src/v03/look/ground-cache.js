// What the lean program of the ground (ground-cache-glsl.js) finds ready made: a table of 128 x 8 dots, half floats, 8 KB: the season's rows of colours as linear light and the section through a wheel track.
// One for all grounds of a visit (the tone has it: ground-cover.js createGroundTone), written anew only while the season turns, freed with the ground's part. After a lost picture chip the engine lays it down again from its numbers.
// ?ground-cache=0: the ground goes on with its full program (ground-glsl.js); the picture is the same.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {TABLE,tableNumbers} from './ground-cache-glsl.js';

/** Whether the ground may wear its lean program. */
export function leanGround(search=globalThis.location?.search??''){try{return new URLSearchParams(search).get('ground-cache')!=='0';}catch{return true;}}
const view=new Float32Array(1),bits=new Int32Array(view.buffer);
/** a number as a half float (0 .. 65000, enough for colours and lengths) */
export function half(v){view[0]=v;const x=bits[0],s=(x>>16)&0x8000,e=((x>>23)&255)-112;if(e<=0)return s;if(e>=31)return s|0x7bff;return s|(e<<10)|((x>>13)&0x3ff);}
export function createGroundTable(scene,ramp){
 const {wide,high}=TABLE,numbers=new Float32Array(wide*high*4),words=new Uint16Array(numbers.length),fill=row=>{tableNumbers(row,numbers);for(let i=0;i<words.length;i++)words[i]=half(numbers[i]);};
 fill(ramp);const texture=new RawTexture(words,wide,high,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_HALF_FLOAT);
 texture.name='look-ground-table';texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;texture.gammaSpace=false;let gone=false;
 return {texture,bytes:words.byteLength,
  /** the season has turned a little */
  update(row){if(gone)return;fill(row);texture.update(words);},
  dispose(){if(gone)return;gone=true;texture.dispose();},
 };
}
