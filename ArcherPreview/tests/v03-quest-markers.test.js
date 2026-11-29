// U02 (2026-11-29 player review): a quest mark the camera passed close to filled the top of the screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createQuestMarkers,MARKER_NEAR} from '../src/v03/quest-markers.js';

// The glyph is drawn on a DynamicTexture: a 2D context that accepts every call is enough here.
{const ctx=new Proxy({},{get:(t,k)=>k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):typeof k==='string'?(t[k]??(()=>{})):undefined,set:(t,k,v)=>{t[k]=v;return true;}});
 globalThis.OffscreenCanvas??=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return ctx;}};}

test('a quest mark keeps its on-screen size when the camera comes near and is not drawn inside the camera',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),camera=new FreeCamera('eye',new Vector3(0,2.55,-10),scene);scene.activeCamera=camera;
 const markers=createQuestMarkers(scene),look=distance=>{camera.position.set(0,2.55,-distance);camera.getViewMatrix(true);markers.update(0);return scene.getMeshByName('v03-marker-smith');};
 try{
  markers.set('smith','?',0,2.55,0);
  let mesh=look(10);assert.equal(mesh.scaling.x,1);assert.equal(mesh.isVisible,true);
  mesh=look(3);assert.ok(Math.abs(mesh.scaling.x-3/MARKER_NEAR.full)<.03,'same size on screen as at '+MARKER_NEAR.full+' m: '+mesh.scaling.x);assert.equal(mesh.isVisible,true);
  mesh=look(1);assert.equal(mesh.isVisible,false,'not drawn inside the camera');
  mesh=look(12);assert.equal(mesh.scaling.x,1);assert.equal(mesh.isVisible,true,'back to normal when the camera moves away');
 }finally{markers.dispose();scene.dispose();engine.dispose();}
});
