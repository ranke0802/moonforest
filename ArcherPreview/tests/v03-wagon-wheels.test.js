// 2026-11-30 (user): in the opening the wagon's wheels never turned, and the horse's legs did not
// match the ground it covered. The wheels are cut out of the one-mesh wagon at load and spin on their
// hubs by the distance rolled; the horse clips play at the rate their hooves cover the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,Vector3,RawTexture} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/2.0/index.js';
import {GLTFLoader} from '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {createWagonModel} from '../src/v03/wagon-model.js';
import {HORSE_STRIDE,horseRate,HORSE_WALK_MAX} from '../src/v03/horse-gait.js';

// The shipped opening wagon (with the driver's bench since 2026-12-02).
const glb=readFileSync(new URL('../src/v03/models/covered-wagon-seat-v2.glb',import.meta.url));
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));

test('the wagon wheels: two axles cut from the body, rolling forward by the distance, nothing left after dispose',async t=>{
 t.mock.method(GLTFLoader.prototype,'_loadTextureAsync',function(_c,texture,assign){const image=RawTexture.CreateRGBATexture(new Uint8Array([90,70,50,255]),1,1,this.babylonScene,false,false);image.getInternalTexture().isReady=true;assign(image);return Promise.resolve(image);});
 const fetch=globalThis.fetch;globalThis.fetch=async()=>new Response(glb);
 const engine=new NullEngine(),scene=new Scene(engine);
 const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onDisposeObservable.observers.length].join('/');
 try{
  // The first load makes the scene's shared outline material and BRDF table (they stay with the
  // scene); every load after it must leave the counts where the first left them.
  let after1=null;
  for(let round=0;round<4;round++){
   const yaw=.7,model=createWagonModel({scene,wagon:{x:3,z:-2,yaw},heightAt:()=>0,signal:new AbortController().signal});
   const root=await model.ready;assert.ok(root,'loaded');
   assert.equal(model.wheels,2,'front and rear axle');
   const wheels=scene.meshes.filter(mesh=>/-wheels-\d$/.test(mesh.name));assert.equal(wheels.length,2);
   const body=scene.meshes.find(mesh=>mesh.name==='covered_wagon_primitive0');
   // 13,551 indices of the shafted wagon + 84 triangles of the driver's bench (2026-12-02).
   assert.ok(body.getIndices().length<13803,'the wheel triangles left the body');
   const total=body.getIndices().length+wheels.reduce((sum,mesh)=>sum+mesh.getIndices().length,0);assert.equal(total,13803,'no triangle lost or doubled');
   // Rims, spokes, hubs and axles turn; nothing of the bed does (the first cut left the rims and
   // turned the under-bed brackets through the floor, 2026-11-30 user).
   assert.deepEqual(wheels.map(mesh=>mesh.getIndices().length/3).sort((a,b)=>a-b),[676,732]);assert.equal(body.getIndices().length/3,3193,'the bench stays with the bed');
   for(const mesh of wheels){const p=mesh.getVerticesData('position'),hub=mesh.parent.position;let top=-Infinity;for(let i=1;i<p.length;i+=3)top=Math.max(top,p[i]);assert.ok(top<1.3,'nothing above the rims');}
   assert.deepEqual(model.wheelRadii.map(r=>+r.toFixed(2)).sort(),[.57,.65],'radii in metres');
   // Rolling one metre forward: the bottom of each wheel moves back relative to its hub.
   const ahead=new Vector3(Math.sin(yaw),0,Math.cos(yaw));
   for(const mesh of wheels){
    const hub=mesh.parent,low=()=>{root.computeWorldMatrix(true);hub.computeWorldMatrix(true);mesh.computeWorldMatrix(true);
     const box=mesh.getBoundingInfo().boundingBox;return Vector3.TransformCoordinates(new Vector3(0,-1,0).scale((box.maximum.y-box.minimum.y)/2),hub.getWorldMatrix());};
    model.roll(0);const a=low();model.roll(.05);const b=low();
    assert.ok(Vector3.Dot(b.subtract(a),ahead)<0,mesh.name+': the contact point moves back as the wagon rolls on');
   }
   model.roll(Math.PI);model.dispose();await tick();
   if(round===0)after1=count();else assert.equal(count(),after1,'load '+(round+1)+' leaves the scene as the first did');
  }
  assert.deepEqual(scene.meshes.length+scene.geometries.length+scene.transformNodes.length,0,'no mesh, geometry or node stays');
 }finally{globalThis.fetch=fetch;scene.dispose();engine.dispose();}
});

test('horse clips play at the pace their hooves cover the ground',()=>{
 assert.ok(Math.abs(HORSE_STRIDE.Horse_Walk-.695)<.01&&Math.abs(HORSE_STRIDE.Horse_Gallop-5.905)<.01,JSON.stringify(HORSE_STRIDE));
 assert.equal(horseRate('Horse_Walk',HORSE_STRIDE.Horse_Walk),1);assert.ok(Math.abs(horseRate('Horse_Gallop',11.81)-2)<.01);
 assert.equal(horseRate('Horse_Walk',9),2.4,'a walk never sprints');assert.equal(horseRate('Horse_Gallop',.5),.45);assert.equal(horseRate('Horse_Idle',3),1);
 assert.ok(horseRate('Horse_Walk',HORSE_WALK_MAX)<2.4,'the ridden walk hands over to the gallop before it races');
});
