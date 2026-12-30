// The painted grounds as textures (new look of the land, L1). scripts/look/paint_ground.py paints them by formula, pack_ground.py lays the four things a texel
// says into the quarters of one grey picture; here they are put together again: one texture of five layers (turf, earth, litter, gravel, rock) and one small noise.
// Lifetime: one set per scene, kept from map to map (the same five grounds lie everywhere); releaseGroundArt() when the look is switched off, and with the scene.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {RawTexture2DArray} from '@babylonjs/core/Materials/Textures/rawTexture2DArray.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {turn} from './turns.js';
export const LAYERS=Object.freeze(['turf','earth','litter','gravel','rock']),LAYER_SIZE=512,NOISE_SIZE=256;
// metres one tile of each layer covers (METRES in paint_ground.py)
export const TILE=Object.freeze({turf:2.4,earth:2.4,litter:2.0,gravel:1.6,rock:3.0});
const kept=new WeakMap();

/** the four quarters of a grey sheet (rgba bytes, 2n wide) back into n x n texels of four bytes */
export function gather(sheet,n,out,at=0){
 const w=2*n,quarter=[0,n,w*n,w*n+n];
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){const k=at+(r*n+c)*4,s=r*w+c;for(let i=0;i<4;i++)out[k+i]=sheet[(s+quarter[i])*4];}
 return out;
}
const pictureOf=(url,doc)=>{const image=new (doc.defaultView??globalThis).Image();image.decoding='async';image.src=url;return image;};
async function sheetOf(image,n,doc){
 await image.decode();
 const canvas=doc.createElement('canvas');canvas.width=canvas.height=2*n;const pen=canvas.getContext('2d',{willReadFrequently:true});pen.drawImage(image,0,0);
 const data=pen.getImageData(0,0,2*n,2*n).data;canvas.width=canvas.height=0;return data;
}
// (the lab page has its files in itself: where it stands nothing may be fetched)
async function fileOf(asset,name){const own=globalThis.__lookBytes?.(name);if(own)return own.buffer.slice(own.byteOffset,own.byteOffset+own.byteLength);try{const answer=await fetch(asset(name));return answer.ok?await answer.arrayBuffer():null;}catch{return null;}}
/** art.ready becomes true when both textures lie on the graphics card; art.promise tells when. One picture is taken apart in a task of its own. */
export function groundArt({scene,asset,doc=globalThis.document}){
 const had=kept.get(scene);if(had)return had;
 // rocks: the forms of the great rocks as their file has them (ground-rocks.js), or null when it did not come: then the land goes without them. forms: the table of all forms of stone (ground-part.js), once it has been worked out
 const art={ready:false,failed:false,layers:null,noise:null,noiseData:null,promise:null,bytes:0,rocks:fileOf(asset,'ground-rocks.bin'),forms:null};let gone=false;kept.set(scene,art);
 const observer=scene.onDisposeObservable.addOnce(()=>free());
 function free(){if(gone)return;gone=true;kept.delete(scene);scene.onDisposeObservable.remove(observer);art.layers?.dispose();art.noise?.dispose();art.layers=art.noise=art.noiseData=art.rocks=art.forms=null;art.ready=false;}
 art.free=free;
 art.promise=(async()=>{
  // all of them are asked for at once and taken apart one after the other (one by one, each was asked for when the last had been unpacked: six ways there and back on a first visit)
  const n=LAYER_SIZE,all=new Uint8Array(n*n*4*LAYERS.length),sheets=[...LAYERS.map(name=>`ground-${name}.webp`),'ground-noise.webp'].map(name=>pictureOf(asset(name),doc));
  for(let i=0;i<LAYERS.length;i++){gather(await sheetOf(sheets[i],n,doc),n,all,i*n*n*4);if(gone)return art;await turn();}
  const small=gather(await sheetOf(sheets[LAYERS.length],NOISE_SIZE,doc),NOISE_SIZE,new Uint8Array(NOISE_SIZE*NOISE_SIZE*4));if(gone)return art;
  const layers=new RawTexture2DArray(all,n,n,LAYERS.length,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);layers.name='look-ground-layers';layers.wrapU=layers.wrapV=Texture.WRAP_ADDRESSMODE;layers.anisotropicFilteringLevel=4;layers.gammaSpace=false;
  const noise=RawTexture.CreateRGBATexture(small,NOISE_SIZE,NOISE_SIZE,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);noise.name='look-ground-noise';noise.wrapU=noise.wrapV=Texture.WRAP_ADDRESSMODE;noise.gammaSpace=false;
  art.layers=layers;art.noise=noise;art.noiseData=small;art.bytes=Math.round((all.length+small.length)*4/3);art.ready=true;return art;
 })();
 art.promise.catch(()=>{art.failed=true;free();});
 return art;
}
export function releaseGroundArt(scene){kept.get(scene)?.free();}
