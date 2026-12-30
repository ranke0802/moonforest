import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import {fastSwitch} from './fast-switch.js';

// A shadow map without the coloured picture nobody looks at.
//
// Babylon (9.31, ShadowGenerator._createTargetRenderTexture) gives every shadow map two pictures: the depth, and a coloured one of four half-floats a point,
// 8 MB at 1024 x 1024. With percentage-closer filtering, the only kind this game has, the shader reads the depth alone; the coloured one is never written
// (writing colour is switched off while the shadows are drawn) and never read. There are two such maps, the live one and that of the still shadows. The
// graphics chip of a phone, which keeps what it draws on in a small memory of its own, may have to fetch the picture and put it away again each time.
// So it is taken off the frame buffer and given back to the memory (one point is left, for the engine still holds its name).
//
// Checked at every binding: after a new size or a lost context the engine makes a new frame buffer, and that is treated in the same way. A map that is
// filtered in another way gets its coloured picture back before it is drawn. Lifetime: the mark lies on the frame buffer and goes with it.
// Off: ?fast-depth=0 (or ?fast=0).
let on=fastSwitch('depth',value=>{on=value;});
const bare=new WeakMap(); // frame buffer -> the coloured picture as it was
/** Whose map a render target is, from the first time it is bound on: whoever is in the middle of a draw asks here which sun it is for (mesh-pieces.js). */
export const sunOf=new WeakMap();

function colourOf(engine,texture){return {inner:engine._getRGBABufferInternalSizedFormat(texture.type,texture.format),format:engine._getInternalFormat(texture.format),type:engine._getWebGLTextureType(texture.type),width:texture.width,height:texture.height};}
function fill(engine,gl,texture,colour,width,height){
 engine._bindTextureDirectly(gl.TEXTURE_2D,texture,true);
 gl.texImage2D(gl.TEXTURE_2D,0,colour.inner,width,height,0,colour.format,colour.type,null);
 engine._bindTextureDirectly(gl.TEXTURE_2D,null);
}
function withFrame(engine,gl,frame,work){
 const before=engine._currentFramebuffer;engine._bindUnboundFramebuffer(frame);
 try{return work();}finally{engine._bindUnboundFramebuffer(before);}
}
const name=texture=>texture?._hardwareTexture?.underlyingResource??null;

export function installDepthOnly(generator){
 const map=generator?.getShadowMap?.(),engine=map?.getScene?.()?.getEngine?.(),gl=engine?._gl;
 if(!map||!gl||engine.isWebGPU||engine.webGLVersion<2||!map.onBeforeBindObservable)return null;
 const stats={bare:0,dressed:0,refused:0};
 const check=()=>{
  const target=map.renderTarget;if(target&&sunOf.get(target)!==generator)sunOf.set(target,generator);
  const frame=target?._framebuffer,texture=map.getInternalTexture?.(),depth=map.depthStencilTexture;
  if(!frame||!texture||!name(texture)||map.isCube||texture.samples>1||engine._contextWasLost)return;
  const wanted=on&&generator.filter===ShadowGenerator.FILTER_PCF&&!!depth,had=bare.get(frame);
  if(wanted===!!had)return;
  if(wanted){
   const colour=colourOf(engine,texture);
   const whole=withFrame(engine,gl,frame,()=>{
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,null,0);gl.drawBuffers([gl.NONE]);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE)return true;
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,name(texture),0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);return false;
   });
   // A driver that does not take it is left alone for good.
   if(!whole){stats.refused++;map.onBeforeBindObservable.remove(observer);return;}
   fill(engine,gl,texture,colour,1,1);bare.set(frame,colour);stats.bare++;
  }else{
   fill(engine,gl,texture,had,had.width,had.height);
   withFrame(engine,gl,frame,()=>{gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,name(texture),0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);});
   bare.delete(frame);stats.dressed++;
  }
 };
 const observer=map.onBeforeBindObservable.add(check,undefined,true);
 return {stats,check,dispose(){map.onBeforeBindObservable.remove(observer);}};
}
