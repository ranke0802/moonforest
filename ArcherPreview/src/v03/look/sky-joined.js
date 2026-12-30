// The land on the canvas's own samples, and the last pass as it is (0.4, 2026-12-30). A trial: OFF; ?fast-samples=1 turns it on, until a phone has said that it is quicker.
//
// A phone's chip draws in small tiles of its own memory. With a last pass (sky-final.js) the land is drawn into a picture of ours with four samples a dot: those have to be put into memory (16 bytes a dot) and fetched again (16) to be
// joined into one (4), because WebGL has no word for "join them before they leave". A canvas made with samples is another matter: Chrome on Android has the driver join them inside the tile, so that only the joined colour leaves it.
// So the land is drawn straight onto such a canvas (4), the finished canvas is copied (4 fetched, 4 put away), and the last pass, the same program with the same numbers, draws the copy back over it (4). By count 16 bytes a dot
// instead of 40 (tests/helpers/tile-chip.js); at 810 x 1463 that is 28 MB less in every picture. Not on the iPhone and the iPad: Safari keeps a canvas's samples in memory (canvas.js).
//
// What is on the canvas while the last pass draws is wiped first, and depth and stencil are let go before each of the two leaves the tiles, so nothing is fetched for nothing. While the programs of the two passes are not there yet the land
// stands on the canvas as it was drawn. The copy has three colours: a canvas without opacity has no fourth to give.
// Lifetime: with sky-final.js, which makes it: one picture of the canvas's size (the picture with four samples, 32 bytes a dot, is never made).
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';

// Whether this canvas has samples to give: asked for, and really there (a browser may refuse them).
export const canvasHasSamples=engine=>engine.webGLVersion>=2&&engine.getCreationOptions?.().antialias===true&&typeof engine._gl?.copyTexSubImage2D==='function'&&typeof engine._gl.invalidateFramebuffer==='function'&&engine._gl.getContextAttributes?.()?.antialias!==false;

/** first, last: the two passes of sky-final.js, not on the camera while this is on. shines(): are there rays to be seen in this picture. */
export function createJoined({scene,engine,camera,first,last,shines=()=>true}){
 const gl=engine._gl,DEEP=[gl.DEPTH??0x1801,gl.STENCIL??0x1802],both=[first,last],alone=[last],counts={pictures:0,rays:0,plain:0};let copy=null,on=false,mine=false,disposed=false;
 const letDeep=()=>gl.invalidateFramebuffer(gl.FRAMEBUFFER,DEEP);
 function fit(){
  const w=engine.getRenderWidth(),h=engine.getRenderHeight();if(copy&&copy.width===w&&copy.height===h)return;copy?.dispose();
  copy=engine.createRenderTargetTexture({width:w,height:h},{generateDepthBuffer:false,generateStencilBuffer:false,generateMipMaps:false,samplingMode:Texture.BILINEAR_SAMPLINGMODE,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,format:Constants.TEXTUREFORMAT_RGB,label:'look-joined'});first.inputTexture=copy;
 }
 // The land is drawn, and whatever else belongs to this camera's picture.
 const drawn=scene.onAfterCameraRenderObservable.add(at=>{
  if(!on||at!==camera||scene.activeCamera!==camera||camera.outputRenderTarget||engine._currentFramebuffer||!scene.postProcessesEnabled)return;
  if(!last.isReady()||!first.isReady()){counts.plain++;return;}
  fit();letDeep();engine._bindTextureDirectly(gl.TEXTURE_2D,copy.texture,true);gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,copy.width,copy.height);engine._bindTextureDirectly(gl.TEXTURE_2D,null);
  const rays=shines();counts.pictures++;if(rays)counts.rays++;mine=true;try{scene.postProcessManager.directRender(rays?both:alone);}finally{mine=false;}engine.setAlphaMode(Constants.ALPHA_DISABLE);
 });
 // The canvas lies before the last pass, which draws next: its own state (no depth) is put back.
 last.onApplyObservable.add(()=>{if(!mine)return;engine.setColorWrite(true);engine.setDepthWrite(true);engine.clear(scene.clearColor,true,true,true);engine.setDepthWrite(false);});
 last.onAfterRenderObservable.add(()=>{if(mine)letDeep();});
 return {
  counts,get on(){return on;},get copy(){return copy;},
  /** wear(on): puts the two passes on the camera or takes them off. */
  set on(v){v=!!v&&!disposed;if(v===on)return;on=v;if(!on){first.restoreDefaultInputTexture();copy?.dispose();copy=null;}},
  dispose(){if(disposed)return;disposed=true;on=false;scene.onAfterCameraRenderObservable.remove(drawn);first.restoreDefaultInputTexture();copy?.dispose();copy=null;},
 };
}
