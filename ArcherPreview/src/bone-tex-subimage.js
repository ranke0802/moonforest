import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import {ThinEngine} from '@babylonjs/core/Engines/thinEngine.js';
import {fastSwitch} from './fast-switch.js';

// In-place WebGL2 texSubImage2D for RawTexture updates (skeleton bone matrix textures, one-shade carried textures, etc.).
// Babylon 9.31.0 ThinEngine.prototype.updateRawTexture unconditionally calls gl.texImage2D, reallocating the GPU texture storage
// on every animated skeleton update (4.7x/frame in village). When the underlying WebGLTexture handle, dimensions, and formats match
// a prior allocation (no compression, no mipmaps, mipLevel 0), update in place with gl.texSubImage2D and skip 1D float uploads
// whose contents are bit-identical to what is already on the GPU.
// Off: ?fast-bonetex=0 (or ?fast=0).
export const boneTexStats={subImageUploads:0,unchangedSkips:0,fullAllocs:0};
let on=fastSwitch('bonetex',value=>{on=value;},boneTexStats);
export function setBoneTexSubImage(value){on=!!value;}

const ALLOC=Symbol('raw texture allocation for in-place texSubImage2D');
const MAX_DIFF_FLOATS=4096;

const native=ThinEngine.prototype.updateRawTexture;
if(typeof native==='function'){
 ThinEngine.prototype.updateRawTexture=function(texture,data,format,invertY,compression=null,type=0,useSRGBBuffer=false,mipLevel=0){
  if(!texture)return;
  const gl=this._gl;
  const canTrack=!this.isWebGPU&&gl&&typeof gl.texSubImage2D==='function'&&!compression&&!texture.generateMipMaps&&!(mipLevel>0);
  if(!canTrack){
   texture[ALLOC]=undefined;
   return native.apply(this,arguments);
  }
  const internalSizedFormat=this._getRGBABufferInternalSizedFormat(type,format,useSRGBBuffer);
  const internalFormat=this._getInternalFormat(format);
  const textureType=this._getWebGLTextureType(type);
  const flip=invertY===undefined?true:!!invertY;
  const hw=texture._hardwareTexture??null;
  const res=hw?.underlyingResource??null;
  const prev=texture[ALLOC];

  if(on&&data&&hw&&res&&prev&&prev.hw===hw&&prev.res===res&&prev.w===texture.width&&prev.h===texture.height&&prev.sf===internalSizedFormat&&prev.fmt===internalFormat&&prev.typ===textureType){
   if(texture.height===1&&data instanceof Float32Array&&data.length<=MAX_DIFF_FLOATS&&prev.invY===flip){
    const len=data.length;
    let copy=prev.copy;
    if(copy&&copy.length===len){
     let i=0;
     while(i<len&&copy[i]===data[i])i++;
     if(i===len){
      if(!this._doNotHandleContextLost){
       texture._bufferView=data;
       texture.format=format;
       texture.type=type;
       texture.invertY=invertY;
       texture._compression=compression;
      }
      texture.isReady=true;
      boneTexStats.unchangedSkips++;
      return;
     }
    }else{
     copy=prev.copy=new Float32Array(len);
    }
    copy.set(data);
   }else{
    prev.copy=null;
   }
   this._bindTextureDirectly(gl.TEXTURE_2D,texture,true);
   this._unpackFlipY(flip);
   if(!this._doNotHandleContextLost){
    texture._bufferView=data;
    texture.format=format;
    texture.type=type;
    texture.invertY=invertY;
    texture._compression=compression;
   }
   if(texture.width%4!==0){
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
   }
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,texture.width,texture.height,internalFormat,textureType,data);
   this._bindTextureDirectly(gl.TEXTURE_2D,null);
   texture.isReady=true;
   prev.invY=flip;
   boneTexStats.subImageUploads++;
   return;
  }

  native.apply(this,arguments);
  boneTexStats.fullAllocs++;
  const newHw=texture._hardwareTexture??null;
  const newRes=newHw?.underlyingResource??null;
  if(newHw&&newRes){
   let copy=null;
   if(on&&data&&texture.height===1&&data instanceof Float32Array&&data.length<=MAX_DIFF_FLOATS){
    copy=new Float32Array(data.length);
    copy.set(data);
   }
   texture[ALLOC]={hw:newHw,res:newRes,w:texture.width,h:texture.height,sf:internalSizedFormat,fmt:internalFormat,typ:textureType,invY:flip,copy};
  }else{
   texture[ALLOC]=undefined;
  }
 };
}
