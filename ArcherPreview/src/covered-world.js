import {Vector3} from '@babylonjs/core';
import {fastSwitch} from './fast-switch.js';

// Under a painting that fills the screen the world is not drawn.
//
// A quarter of chapter 2 (116 of 609 lines, 21 scenes) and the letters of chapter 1 are told over a painting (v03/dialogue.js, v03.css .is-journal). It lies on
// a ground of its own that nothing shines through, and behind it the whole world went on being drawn, 30 to 60 times a second. Now everything of a frame
// happens as before, people walk, clips and timers run, the camera moves; only choosing what is seen, the shadow maps and the drawing are left out. One
// frame of EVERY is drawn all the same: somebody who comes in meanwhile has his programs and pictures by the time he is seen, as before.
//
// The moment something of the page says that the painting goes (its class, `hidden`), the world is drawn, before the browser puts the page together again:
// what appears is what the last frame made, never an older picture.
// The world counts as covered only when the page itself says so: the layer is whole (opacity 1, nothing of it moving in or out, a ground without holes), lies
// over all of the canvas and its painting is up. A browser that does not know :has() never gives it that ground, and nothing is left out.
// Lifetime: one for the page. It holds the scene only while a picture of it is owed. Off: ?fast-cover=0 (or ?fast=0).
let on=fastSwitch('cover',value=>{on=!!value;});
export const COVER_EVERY=8,COVER_LOOK_MS=100;
export const coverCounts={leftOut:0,drawn:0,shown:0};

let leaving=null;
/** True while a frame of this scene runs whose picture is left out: whoever asks the graphics chip about what was just drawn has nothing to ask. */
export const pictureLeftOut=scene=>leaving!==null&&leaving===scene;

// Where the frame that was left out had its camera. A guard moves it for the length of a frame only (outdoor-camera-guard.js, witch-cave-camera.js).
const eye={camera:null,alpha:0,beta:0,radius:0,fov:0,target:new Vector3()};
const turns=camera=>typeof camera?.alpha==='number'&&typeof camera.beta==='number'&&typeof camera.radius==='number'&&!!camera.target&&typeof camera.setTarget==='function';
function note(camera){eye.camera=turns(camera)?camera:null;if(eye.camera){eye.alpha=camera.alpha;eye.beta=camera.beta;eye.radius=camera.radius;eye.fov=camera.fov;eye.target.copyFrom(camera.target);}}
function put(camera,alpha,beta,radius,fov,target){camera.alpha=alpha;camera.beta=beta;camera.radius=radius;camera.fov=fov;camera.setTarget(target,false,false,true);}

const HOOKED=Symbol('its picture can be left out');
// What stands in the engine's place only while `leaving` is this scene; else the function that was there is called (late-clear.js may be one of them).
function hook(scene){
 if(scene[HOOKED])return true;
 const wipe=scene._clearFrameBuffer,cameras=scene._processSubCameras;if(typeof wipe!=='function'||typeof cameras!=='function')return false;
 scene[HOOKED]=true;
 scene._clearFrameBuffer=function(camera){if(leaving!==this)return wipe.call(this,camera);};
 scene._processSubCameras=function(camera,bind){
  if(leaving!==this)return cameras.call(this,camera,bind);
  // Who asks a thing for its place gets it worked out anew once per drawing; the count goes on.
  this._renderId+=2;
  // Where things are on the screen is asked for by the numbers over heads and the like.
  this._activeCamera=camera;this.updateTransformMatrix();note(camera);
  // Shadow maps and the like were written down for the drawing that does not come; else the next one draws each of them eight times.
  this._renderTargets.reset();
  // Sparks and smoke grow older as in a frame that is drawn (Scene._evaluateActiveMeshes).
  if(this.particlesEnabled)for(const one of this.particleSystems){if(!one.isStarted()||!one.emitter)continue;const from=one.emitter;if(!from.position||from.isEnabled())one.animate();}
 };
 return true;
}
// The picture that was left out last, with everything as that frame left it.
function drawOwed(scene){
 const camera=scene.activeCamera,moved=eye.camera===camera&&!!camera,was=moved?{alpha:camera.alpha,beta:camera.beta,radius:camera.radius,fov:camera.fov,target:camera.target.clone()}:null;
 if(moved)put(camera,eye.alpha,eye.beta,eye.radius,eye.fov,eye.target);
 try{
  // The shadow maps, too, also when they are drawn for every second picture only.
  for(const light of scene.lights)light.getShadowGenerator?.()?.getShadowMap?.()?.resetRefreshCounter?.();
  // As Scene._renderFrame does it.
  scene._defaultFrameBufferCleared=false;scene._clearFrameBuffer(camera);for(const step of scene._gatherRenderTargetsStage)step.action(scene._renderTargets);
  scene._processSubCameras(camera,!!camera.outputRenderTarget);scene.getEngine().restoreDefaultFramebuffer?.();
 }finally{if(moved)put(camera,was.alpha,was.beta,was.radius,was.fov,was.target);}
}

const whole=value=>value===undefined||value===''||Number(value)===1;
const SOLID=/^rgb\(/,HOLES=['maskImage','webkitMaskImage','clipPath','filter'];
/** Does this element lie over all of the canvas with nothing shining through, now and until something of the page changes? */
export function coversCanvas(layer,canvas,styleOf){
 const style=styleOf(layer);
 if(style.display==='none'||style.visibility!=='visible'||!whole(style.opacity)||!SOLID.test(style.backgroundColor)||style.mixBlendMode&&style.mixBlendMode!=='normal'||HOLES.some(name=>style[name]&&style[name]!=='none'))return false;
 if(layer.getAnimations?.().some(one=>one.playState==='running'))return false;
 for(let up=layer.parentElement;up;up=up.parentElement){const s=styleOf(up);if(s.display==='none'||!whole(s.opacity)||s.clipPath&&s.clipPath!=='none')return false;}
 const a=layer.getBoundingClientRect(),b=canvas.getBoundingClientRect();
 return b.width>0&&a.left<=b.left+.5&&a.top<=b.top+.5&&a.right>=b.right-.5&&a.bottom>=b.bottom-.5;
}

export function createCoveredWorld({doc=globalThis.document,canvas,view=doc?.defaultView??globalThis,now=()=>view.performance?.now?.()??Date.now(),Watcher=view?.MutationObserver,redraw=draw=>draw()}={}){
 let layer=null,art=null,watcher=null,covered=false,perhaps=false,asked=-Infinity,count=0,owed=null,disposed=false;
 const up=()=>layer.isConnected!==false&&!layer.hidden&&!art.hidden&&art.classList.contains('is-journal')&&!layer.classList.contains('is-away');
 const lies=()=>{asked=now();try{return coversCanvas(layer,canvas,node=>view.getComputedStyle(node));}catch{return false;}};
 // Something of the page changed. If the world may be seen again, what was left out last is drawn now.
 function look(){
  if(disposed||!layer)return;const is=up();if(covered&&is&&lies())return;
  perhaps=is;asked=-Infinity;if(!covered)return;
  covered=false;const scene=owed;owed=null;if(!scene||scene.isDisposed||!scene.activeCamera)return;
  coverCounts.shown++;redraw(()=>drawOwed(scene));
 }
 // The talk's window is made once, before its first line; it is looked for when somebody speaks.
 function find(){
  if(layer&&layer.isConnected===false){look();watcher.disconnect();layer=art=watcher=null;}
  if(layer)return true;const root=doc.documentElement;
  if(root?.dataset?.v03Talk===undefined||typeof Watcher!=='function')return false;
  layer=doc.querySelector('.v03-dialogue');art=layer?.querySelector('.v03-dialogue-portrait')??null;if(!art){layer=null;return false;}
  watcher=new Watcher(look);for(const node of [layer,art])watcher.observe(node,{attributes:true,attributeFilter:['class','hidden','style']});watcher.observe(root,{attributes:true});look();return true;
 }
 function covers(){
  if(!on||disposed||!canvas||!find())return false;
  if(covered)return true;if(!perhaps||now()-asked<COVER_LOOK_MS)return false;
  if(lies()){covered=true;perhaps=false;count=0;}return covered;
 }
 return {
  get covered(){return covered;},
  /** Instead of scene.render(update). */
  render(scene,update){
   if(!covers()||count++%COVER_EVERY===0||!hook(scene)){owed=null;coverCounts.drawn++;scene.render(update);return;}
   const targets=scene.renderTargetsEnabled;leaving=scene;scene.renderTargetsEnabled=false;owed=scene;coverCounts.leftOut++;
   try{scene.render(update);}finally{leaving=null;scene.renderTargetsEnabled=targets;}
  },
  dispose(){disposed=true;watcher?.disconnect();watcher=layer=art=owed=null;eye.camera=null;covered=perhaps=false;},
 };
}
