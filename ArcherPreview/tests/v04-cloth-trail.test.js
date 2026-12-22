import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createClothTrail,CLOTH} from '../src/v03/cloth-trail.js';

function body(scale=1){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const root=new TransformNode('elena',scene),spine=new TransformNode('mixamorig:Spine2',scene),cape=new TransformNode('cloth_cape',scene);
 root.scaling.setAll(scale);spine.parent=root;spine.position.set(0,1.26,0);spine.rotationQuaternion=Quaternion.RotationYawPitchRoll(.2,.1,0);
 // upright in the bind pose, whatever its bone does
 cape.parent=spine;cape.position.set(0,.04,-.02);cape.rotationQuaternion=spine.rotationQuaternion.clone().invert();
 const trail=createClothTrail(scene,[spine,cape],root,{random:()=>0});return {engine,scene,root,spine,cape,trail};
}
const end=(cape,l=.24)=>{cape.computeWorldMatrix(true);return Vector3.Down().rotateByQuaternionToRef(cape.absoluteRotationQuaternion,new Vector3()).scale(l).add(cape.getAbsolutePosition());};

test('a body without cloth joints gets no trail',()=>{const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('r',scene);assert.equal(createClothTrail(scene,[root],root),null);engine.dispose();});

test('at rest the cloth hangs where the model has it',()=>{
 const b=body();for(let i=0;i<240;i++)b.trail.update(1/60);
 const e=end(b.cape),p=b.cape.getAbsolutePosition();assert.ok(Math.hypot(e.x-p.x,e.z-p.z)<.03,'only a breath of wind');b.engine.dispose();
});

test('running forward the cape trails behind and never further than its room; standing it comes back',()=>{
 for(const fps of [30,60,120]){
  const b=body();for(let i=0;i<fps*2;i++){b.root.position.z+=5/fps;b.trail.update(1/fps);}
  const e=end(b.cape),p=b.cape.getAbsolutePosition(),behind=p.z-e.z;assert.ok(behind>.05&&behind<=CLOTH.cloth_cape.back+.02,fps+' fps: '+behind);
  for(let i=0;i<fps*3;i++)b.trail.update(1/fps);const q=end(b.cape),r=b.cape.getAbsolutePosition();assert.ok(Math.hypot(q.x-r.x,q.z-r.z)<.03);b.engine.dispose();
 }
});

test('walking backward the cape does not go into the back',()=>{
 const b=body();for(let i=0;i<120;i++){b.root.position.z-=3/60;b.trail.update(1/60);}
 const e=end(b.cape),p=b.cape.getAbsolutePosition();assert.ok(e.z-p.z<CLOTH.cloth_cape.front+.01,String(e.z-p.z));b.engine.dispose();
});

test('a cut to another place starts the cloth at rest, and a long frame does not throw it',()=>{
 const b=body(1.1);for(let i=0;i<30;i++)b.trail.update(1/60);
 b.root.position.set(40,0,-12);b.trail.update(1/60);let e=end(b.cape,.264),p=b.cape.getAbsolutePosition();assert.ok(Math.hypot(e.x-p.x,e.z-p.z)<.04);
 b.root.position.x+=.6;b.trail.update(.5);for(const k of ['x','y','z','w'])assert.ok(Number.isFinite(b.cape.rotationQuaternion[k]));b.engine.dispose();
});
