import {fastSwitch} from './fast-switch.js';

// The canvas is wiped when its picture begins, not before the shadows.
//
// Babylon (9.31, Scene._renderForCamera) binds the canvas and wipes it, then draws the shadow maps, pictures of their own, then binds the canvas again and
// draws. The graphics chip of a phone works in a small memory of its own: sent from one picture to another it has to put the first one away and fetch it back
// later. So in every frame an empty canvas (4 samples for each pixel, colour and depth) was put away and fetched again, for nothing. Nothing is drawn on the
// canvas between the two places, so the picture is the same.
// Only the plain case: a camera that draws straight onto the canvas. With a picture in between (outputRenderTarget, post-process, pre-pass, two eyes) the
// engine's own order stays. Lifetime: one for the scene; it goes with the scene. Off: ?fast-clear=0 (or ?fast=0).
let on=fastSwitch('clear',value=>{on=value;});

const straight=(scene,camera)=>!!camera&&!camera.outputRenderTarget&&!camera._multiviewTexture&&!camera._renderingMultiview&&!camera._skipRendering&&!camera.isRigCamera
 &&!(camera._rigCameras?.length>0)&&!(scene.activeCameras?.length>0)&&!scene.prePass&&!scene._useCurrentFrameBuffer&&!(camera._postProcesses??[]).some(Boolean);

export function installLateClear(scene){
 const wipe=scene?._clearFrameBuffer,after=scene?.onAfterRenderTargetsRenderObservable;
 if(typeof wipe!=='function'||!after)return null;
 const engine=scene.getEngine(),stats={late:0};let waiting=null;
 // The engine asks twice in a frame, everything first and then depth and stencil once more, both before the shadows. One wipe of everything after them does for both.
 scene._clearFrameBuffer=function(camera){
  if(on&&(waiting===null||waiting===camera)&&straight(this,camera)){waiting=camera;return;}
  wipe.call(this,camera);
 };
 // First of all who wait for this moment: whoever draws here draws on a wiped canvas, as before.
 const observer=after.add(()=>{
  if(waiting===null)return;const camera=waiting;waiting=null;stats.late++;
  // The shadow pass may leave writing turned off, and what is not written is not wiped either.
  engine.setColorWrite?.(true);engine.setDepthWrite?.(true);
  wipe.call(scene,camera);
 },undefined,true);
 const api={stats,dispose(){after.remove(observer);waiting=null;delete scene._clearFrameBuffer;}};
 scene.onDisposeObservable.addOnce(()=>api.dispose());
 return api;
}
