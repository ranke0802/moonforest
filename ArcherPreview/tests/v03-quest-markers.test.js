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
  // 2026-12-04: in the world's own rendering group, so a tree in front of it hides it.
  assert.equal(scene.getMeshByName('v03-marker-smith').renderingGroupId,0);
  let mesh=look(10);assert.equal(mesh.scaling.x,1);assert.equal(mesh.isVisible,true);
  mesh=look(3);assert.ok(Math.abs(mesh.scaling.x-3/MARKER_NEAR.full)<.03,'same size on screen as at '+MARKER_NEAR.full+' m: '+mesh.scaling.x);assert.equal(mesh.isVisible,true);
  mesh=look(1);assert.equal(mesh.isVisible,false,'not drawn inside the camera');
  mesh=look(12);assert.equal(mesh.scaling.x,1);assert.equal(mesh.isVisible,true,'back to normal when the camera moves away');
 }finally{markers.dispose();scene.dispose();engine.dispose();}
});

test('warm prepares the variant a mark draws with now, and again after a scene setting changes between maps',async()=>{
 const {cameraRenderPass}=await import('../src/render-variant-state.js');
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('eye',new Vector3(0,2,-10),scene);
 const markers=createQuestMarkers(scene),pass=cameraRenderPass(scene);
 const probes=()=>scene.meshes.filter(m=>m.name.startsWith('v03-marker-warm-'));
 const markTexturesReady=()=>{for(const m of scene.materials)m.diffuseTexture?.getInternalTexture?.()&&(m.diffuseTexture.getInternalTexture().isReady=true);};
 try{
  const first=markers.warm(['?']);markTexturesReady();assert.equal(await first,true);
  const [probe]=probes(),before=probe.subMeshes[0]._getDrawWrapper(pass,false)?.effect;
  assert.ok(before?.isReady(),'the probe holds a ready program');
  scene.imageProcessingConfiguration.toneMappingEnabled=!scene.imageProcessingConfiguration.toneMappingEnabled;
  assert.equal(await markers.warm(['?']),true);assert.equal(probes().length,1,'the probe is reused');
  const after=probe.subMeshes[0]._getDrawWrapper(pass,false)?.effect;
  assert.ok(after?.isReady());assert.notEqual(after,before,'the changed scene setting is read again');
 }finally{markers.dispose();scene.dispose();engine.dispose();}
});
