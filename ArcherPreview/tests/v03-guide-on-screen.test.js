import assert from 'node:assert/strict';
import test from 'node:test';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {keepOnScreen} from '../src/v03/guide-on-screen.js';

// 2026-11-29 (user, U10/U12): the guide light is always on screen. A point outside the
// view is drawn at the nearest place inside it; a point already in view is untouched.
function fixture(t){
 const engine=new NullEngine({renderWidth:1560,renderHeight:720}),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const camera=new ArcRotateCamera('c',Math.PI/2,1.1,10,new Vector3(0,1.5,0),scene);camera.fov=.65;
 t.after(()=>engine.dispose());
 return {camera,engine};
}
function ndc(camera,p){
 const vp=camera.getViewMatrix().multiply(camera.getProjectionMatrix()),v=Vector3.TransformCoordinates(new Vector3(p.x,p.y,p.z),vp);
 const m=camera.getViewMatrix().m,depth=-(m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14]);
 return {x:v.x,y:v.y,depth};
}
test('a point in view is left alone',t=>{
 const {camera}=fixture(t),out={};
 keepOnScreen(camera,0,1.5,0,out);
 assert.equal(out.moved,false);assert.deepEqual([out.x,out.y,out.z],[0,1.5,0]);
});
test('points to the side, far ahead and behind the camera are drawn inside the view, clear of the edges',t=>{
 const {camera}=fixture(t),out={};
 const eye=camera.position.clone();
 for(const [x,y,z] of [[60,1,0],[-60,1,0],[0,1,-120],[eye.x*2,eye.y,eye.z*2],[0,40,0],[0,-30,0]]){
  keepOnScreen(camera,x,y,z,out);
  const p=ndc(camera,out);
  assert.ok(out.moved,`${x},${y},${z} was outside`);
  assert.ok(p.depth>=8-1e-6,`in front, not at the lens (${p.depth})`);
  assert.ok(Math.abs(p.x)<=.61&&p.y<=.31&&p.y>=-.41,`inside the middle of the screen (${p.x.toFixed(2)},${p.y.toFixed(2)}) for ${x},${y},${z}`);
  // Astra 0009 (1280x720 PC): minimap at (1152,137), quest panel at (128,137).
  const px=(p.x+1)/2*1280,py=(1-p.y)/2*720;assert.ok(!(py<200&&(px>1060||px<300)),`clear of the corner HUD (${px.toFixed(0)},${py.toFixed(0)})`);
 }
 // The side is kept: a point far to one side stays on that side of the screen.
 const right=ndc(camera,keepOnScreen(camera,60,1,0,{})),left=ndc(camera,keepOnScreen(camera,-60,1,0,{}));
 assert.ok(Math.sign(right.x)!==Math.sign(left.x));
});
test('no camera: the point is drawn where it is',()=>{
 const out=keepOnScreen(null,1,2,3,{});assert.deepEqual([out.x,out.y,out.z,out.moved],[1,2,3,false]);
});
