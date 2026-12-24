// A crown that fills a corner of the picture goes out of the way (0.4, 2026-12-24).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {CreateSphere} from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CROWN_SHARE,crownShare,lensDepth,readLens} from '../src/crown-share.js';
import {TreeOcclusion,prepareTreeOcclusion} from '../src/tree-occlusion.js';

function view(aspect,right=true){
 const engine=new NullEngine({renderWidth:Math.round(400*aspect),renderHeight:400}),scene=new Scene(engine);scene.useRightHandedSystem=right;
 const camera=new FreeCamera('c',new Vector3(0,10,9),scene);camera.fov=.65;camera.setTarget(new Vector3(0,1.4,0));camera.computeWorldMatrix(true);camera.getViewMatrix(true);
 return {engine,scene,camera,lens:readLens(camera,aspect)};
}
test('the share is that of the picture: larger the nearer, none behind the lens, beyond her or outside the frame',()=>{
 for(const right of [true,false]){
  const v=view(1.78,right),her=lensDepth(v.lens,0,1.4,0);assert.ok(Math.abs(her-Math.hypot(8.6,9))<.02,her);
  const near=crownShare(v.lens,2.5,5,5,2.4,her),far=crownShare(v.lens,2.5,3,2,2.4,her);
  assert.ok(near>far&&far>0,near+' '+far);assert.equal(crownShare(v.lens,0,10,14,2.4),0,'behind');
  assert.equal(crownShare(v.lens,3,1,-9,3,her),0,'farther off than she is');assert.equal(crownShare(v.lens,40,5,4,3),0,'outside');
  assert.ok(crownShare(v.lens,0,8,7,5)<=1);v.engine.dispose();
 }
});
test('a tree in the corner is taken out of the picture and comes back when it has left it; without a lens nothing is new',()=>{
 const v=view(2.17),root=new TransformNode('tree',v.scene);root.metadata={viewCrown:true};
 const crown=CreateSphere('crown',{diameter:4.4},v.scene);crown.parent=root;crown.position.set(4.3,4.6,4);prepareTreeOcclusion([crown]);crown.computeWorldMatrix(true);crown.refreshBoundingInfo();
 const eye=v.camera.globalPosition,her=new Vector3(0,0,0),run=(o,lens)=>{for(let i=0;i<12;i++)o.update(eye,her,.1,undefined,false,lens);return crown.instancedBuffers.treeCoverage;};
 const make=()=>{const o=new TreeOcclusion([root]);return o;};
 assert.equal(run(make(),null),1);const o=make();assert.equal(run(o,v.lens),0);
 v.camera.position.set(-9,10,9);v.camera.setTarget(new Vector3(-9,1.4,0));v.camera.computeWorldMatrix(true);v.camera.getViewMatrix(true);readLens(v.camera,2.17,v.lens);her.x=-9;assert.equal(run(o,v.lens),1);
 assert.ok(CROWN_SHARE.back<CROWN_SHARE.out);v.engine.dispose();
});
test('0.4 hands its lens to both kinds of trees',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),cherry=readFileSync(new URL('../src/v03/cherry-trees.js',import.meta.url),'utf8');
 assert.match(main,/treeOcclusion\?\.update\([^;]*readLens\(/);assert.match(cherry,/crownShare\(lens/);
});
