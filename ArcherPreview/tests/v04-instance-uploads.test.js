import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,DirectionalLight,Mesh,MeshBuilder,NullEngine,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {prepareVillageInstancing} from '../src/village-instancing.js';
import {installVillageShadowFade} from '../src/village-shadow-fade.js';
import {instanceUploads,setInstanceUploadSkip} from '../src/instance-upload-skip.js';

async function yard(t){
 const engine=new NullEngine(),scene=new Scene(engine);engine.getCaps().instancedArrays=true;
 const camera=new ArcRotateCamera('camera',0,1.1,14,Vector3.Zero(),scene),sun=new DirectionalLight('sun',new Vector3(-.4,-1,-.6),scene),shadows=new ShadowGenerator(256,sun);installVillageShadowFade(shadows);
 const source=MeshBuilder.CreateBox('fence',{size:1},scene);source.material=new StandardMaterial('wood',scene);source.isVisible=false;prepareVillageInstancing([source]);
 const row=[];for(let i=0;i<6;i++){const one=source.createInstance('post-'+i);one.position.x=i-2.5;one.instancedBuffers.villageShadowFade=1;shadows.addShadowCaster(one,false);row.push(one);}

 await source.material.forceCompilationAsync(source,{useInstances:true});await shadows.forceCompilationAsync({useInstances:true});
 // What the graphics chip holds: every store with what was written to it.
 const store=new Map(),update=engine.updateDynamicVertexBuffer,create=engine.createDynamicVertexBuffer;let sent=0;
 engine.createDynamicVertexBuffer=function(data,...rest){const gpu=create.call(this,data,...rest);store.set(gpu,typeof data==='number'?new Float32Array(data/4):Float32Array.from(data));gpu.capacity=store.get(gpu).byteLength;return gpu;};
 engine.updateDynamicVertexBuffer=function(gpu,data,offset=0,bytes){sent++;const held=store.get(gpu);if(held)held.set(data.subarray(0,Math.min(held.length,(bytes??data.byteLength)/4)),offset/4);return update.call(this,gpu,data,offset,bytes);};
 const seen=[],draw=source._draw;
 source._draw=function(sub,fill,count){
  const pass=source._userInstancedBuffersStorage.renderPasses[engine.currentRenderPassId],bytes={};
  for(const kind of ['world0','villageShadowFade']){const vb=pass[kind];if(!vb)continue;const held=store.get(vb.getBuffer());bytes[kind]=Array.from(held.subarray(0,count*vb._buffer.byteStride/4));}
  seen.push({count,bytes});return draw.call(this,sub,fill,count);
 };
 t.after(()=>{setInstanceUploadSkip(true);scene.dispose();engine.dispose();});
 return {engine,scene,camera,source,row,store,frame(){seen.length=0;sent=0;scene.render();return {sent,seen:structuredClone(seen)};}};
}
const standing=row=>row.map(one=>[...one.getWorldMatrix().asArray()]).flat();

test('what stands still is sent once and drawn from the same bytes',async t=>{
 const y=await yard(t);for(let i=0;i<4;i++)y.frame();
 setInstanceUploadSkip(false);const always=y.frame();
 setInstanceUploadSkip(true);y.frame();const quiet=y.frame();
 assert.equal(always.sent,3,'without the memory: two passes send their places, the shadow its shade as well');
 assert.equal(quiet.sent,0,'nothing moved, nothing is sent');
 assert.ok(quiet.seen.length>=2,'the picture and the shadow are still drawn');
 assert.deepEqual(quiet.seen,always.seen);
});

test('a moved, changed, hidden or new post is sent in that very frame',async t=>{
 const y=await yard(t);for(let i=0;i<4;i++)y.frame();assert.equal(y.frame().sent,0);
 const check=(what)=>{const f=y.frame();assert.ok(f.sent>0,what+' is sent');for(const d of f.seen){const live=y.row.filter(one=>one.isEnabled());assert.equal(d.count,live.length);
   const x=d.bytes.world0.filter((_,i)=>i%16===12).sort((a,b)=>a-b);assert.deepEqual(x,live.map(one=>one.position.x).sort((a,b)=>a-b),what);}
  for(let i=0;i<2;i++)y.frame();assert.equal(y.frame().sent,0,'and quiet again after '+what);};
 y.row[2].position.x=-.25;check('a moved post');
 y.row[4].setEnabled(false);check('a hidden post');
 y.row[4].setEnabled(true);check('a post shown again');
 const extra=y.source.createInstance('extra');extra.position.x=7.5;extra.instancedBuffers.villageShadowFade=1;y.row.push(extra);
 {const f=y.frame();assert.ok(f.sent>0);assert.ok(f.seen.some(d=>d.count===7));for(let i=0;i<2;i++)y.frame();assert.equal(y.frame().sent,0);}
 y.row[1].instancedBuffers.villageShadowFade=.25;
 const f=y.frame();assert.ok(f.sent>0);const shade=f.seen.filter(d=>d.bytes.villageShadowFade);assert.ok(shade.length);assert.ok(shade.every(d=>d.bytes.villageShadowFade.includes(.25)));
});

test('a store made anew after a lost context is filled again',async t=>{
 const y=await yard(t);for(let i=0;i<4;i++)y.frame();const before=y.frame();assert.equal(before.sent,0);
 for(const pass of Object.values(y.source._userInstancedBuffersStorage.renderPasses))for(const kind of ['world0','villageShadowFade'])pass[kind]?._buffer._rebuild();
 const after=y.frame();assert.ok(after.sent>0);assert.deepEqual(after.seen,before.seen);
});

test('only prepared scenery remembers; a plain instanced mesh is untouched',async t=>{
 const y=await yard(t),plain=MeshBuilder.CreateBox('plain',{size:1},y.scene);plain.createInstance('one');
 assert.equal(Object.hasOwn(plain,'_updateInstancedBuffers'),false);assert.equal(plain._updateInstancedBuffers,Mesh.prototype._updateInstancedBuffers);
 instanceUploads.same=0;for(let i=0;i<5;i++)y.frame();assert.ok(instanceUploads.same>0);
});
