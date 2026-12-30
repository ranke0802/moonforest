// Two windows of the game draw a figure straight into the canvas: the character window (character-menu-camera.js) and the smith's bench (forge-bench.js). With the new look the canvas does not smooth its edges, its last pass
// does (sky-final.js); so what these two draw goes first into that pass's own picture, four samples a pixel, and is copied over as it is. Without the new look, and in 0.3, everything is as it was.
const pictures=new WeakMap();   // engine → () => the picture with the samples
export function givePicture(engine,picture){pictures.set(engine,picture);return ()=>{if(pictures.get(engine)===picture)pictures.delete(engine);};}
// In place of engine.restoreDefaultFramebuffer(). Gives back the function that ends it: called with true it puts what was drawn on the canvas. Call it after the scissor is off.
export function canvasPicture(engine){
 const target=pictures.get(engine)?.(),gl=engine._gl,w=engine.getRenderWidth(),h=engine.getRenderHeight();
 if(!target?._framebuffer||target.width!==w||target.height!==h||typeof gl?.blitFramebuffer!=='function'){engine.restoreDefaultFramebuffer();return ()=>{};}
 engine.bindFramebuffer(target);
 return drawn=>{
  engine.unBindFramebuffer(target,true);if(!drawn)return;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target._framebuffer);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 };
}
