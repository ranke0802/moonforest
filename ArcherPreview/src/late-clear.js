import {fastSwitch} from './fast-switch.js';

// The canvas is wiped when its picture begins, not before the shadows.
//
// Babylon (9.31, Scene._renderForCamera) binds the canvas and wipes it, then draws the shadow maps, pictures of their own, then binds the canvas again and
// draws. The graphics chip of a phone works in a small memory of its own: sent from one picture to another it has to put the first one away and fetch it back
// later. So in every frame an empty canvas (4 samples for each pixel, colour and depth) was put away and fetched again, for nothing. Nothing is drawn on the
// canvas between the two places, so the picture is the same.
// That is the plain case: a camera that draws straight onto the canvas. Off: ?fast-clear=0 (or ?fast=0).
//
// WITH PASSES OVER THE PICTURE (the new look of the land, v03/look/sky-final.js) the world is drawn into a picture of its own, which is wiped when it is opened, and on the canvas comes nothing but the last pass, all over it.
// The engine wiped the canvas first of all the same: it was put away empty (colour, depth and stencil), and fetched again for the last pass, for nothing: 16 bytes a dot of the screen in every picture, 19 MB at 810 x 1463.
// Now it is opened once, for the last pass: wiped as the first thing (so nothing of it is fetched), and its depth and stencil, which nobody has used, are let go before it is closed (so they are not put away). What is
// seen is what the last pass writes, every dot of it, as before. Only for a pass that says it covers the canvas (`coversCanvas`). Should it not be ready, the canvas is wiped all the same. Off: ?fast-canvas=0.
//
// With any other picture in between (outputRenderTarget, other passes, pre-pass, two eyes) the engine's own order stays. Lifetime: one for the scene; it goes with the scene.
let on=fastSwitch('clear',value=>{on=value;}),once=fastSwitch('canvas',value=>{once=value;});

const plain=(scene,camera)=>!!camera&&!camera.outputRenderTarget&&!camera._multiviewTexture&&!camera._renderingMultiview&&!camera._skipRendering&&!camera.isRigCamera
 &&!(camera._rigCameras?.length>0)&&!(scene.activeCameras?.length>0)&&!scene.prePass&&!scene._useCurrentFrameBuffer;
const NONE=[],passesOf=camera=>camera._postProcesses??NONE;
const straight=(scene,camera)=>plain(scene,camera)&&!passesOf(camera).some(Boolean);
// The pass that covers the canvas, when the picture before it wipes itself; else null.
function coverOf(scene,camera){
 if(!plain(scene,camera)||!scene.postProcessesEnabled)return null;
 const list=passesOf(camera);let first=null,last=null;for(let i=0;i<list.length;i++)if(list[i]){first??=list[i];last=list[i];}
 return first!==null&&first.autoClear===true&&first.alphaMode===0&&last.coversCanvas===true&&last.alphaMode===0?last:null;
}

export function installLateClear(scene){
 const wipe=scene?._clearFrameBuffer,after=scene?.onAfterRenderTargetsRenderObservable;
 if(typeof wipe!=='function'||!after)return null;
 const engine=scene.getEngine(),gl=engine._gl,stats={late:0,once:0,letGo:0},known=new WeakSet();let waiting=null,owed=null;
 // The engine asks twice in a frame, everything first and then depth and stencil once more, both before the shadows. One wipe of everything after them does for both.
 scene._clearFrameBuffer=function(camera){
  if(on&&(waiting===null||waiting===camera)&&straight(this,camera)){waiting=camera;return;}
  const cover=once&&(owed===null||owed===camera)?coverOf(this,camera):null;if(cover!==null){meet(cover);owed=camera;return;}owed=null;
  wipe.call(this,camera);
 };
 // First of all who wait for this moment: whoever draws here draws on a wiped canvas, as before.
 const observer=after.add(()=>{
  if(waiting===null)return;const camera=waiting;waiting=null;stats.late++;
  // The shadow pass may leave writing turned off, and what is not written is not wiped either.
  engine.setColorWrite?.(true);engine.setDepthWrite?.(true);
  wipe.call(scene,camera);
 },undefined,true);
 // The last pass has the canvas before it and draws next. Its own state (no depth) is put back.
 const meet=pass=>{if(known.has(pass))return;known.add(pass);pass.onApplyObservable.add(open);pass.onAfterRenderObservable.add(close);};
 const open=()=>{if(owed===null||engine._currentFramebuffer)return;const camera=owed;owed=null;stats.once++;engine.setColorWrite(true);engine.setDepthWrite(true);wipe.call(scene,camera);engine.setDepthWrite(false);};
 const close=()=>{if(once&&!engine._currentFramebuffer&&typeof gl?.invalidateFramebuffer==='function'){gl.invalidateFramebuffer(gl.FRAMEBUFFER,DEEP);stats.letGo++;}};
 const DEEP=[gl?.DEPTH??0x1801,gl?.STENCIL??0x1802];
 // Its program was not ready: the canvas shows the colour it was wiped with, as before.
 const ended=scene.onAfterCameraRenderObservable.add(camera=>{if(owed===null||owed!==camera)return;owed=null;if(engine._currentFramebuffer)return;engine.setColorWrite?.(true);engine.setDepthWrite?.(true);wipe.call(scene,camera);});
 const api={stats,dispose(){after.remove(observer);scene.onAfterCameraRenderObservable.remove(ended);waiting=owed=null;delete scene._clearFrameBuffer;}};
 scene.onDisposeObservable.addOnce(()=>api.dispose());
 return api;
}
