// 2026-11-30 (user): in the opening the wagon's wheels never turned, and the horse's legs did not
// match the ground it covered. The wagon's two pairs of wheels are meshes of their own and spin on their
// axles by the distance rolled; the horse clips play at the rate their hooves cover the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,Vector3,RawTexture} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {GLTFLoader} from '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {createWagonModel,WAGON_SHAFTS,WAGON_WHEELS} from '../src/v03/wagon-model.js';
import {HORSE_STRIDE,horseRate,HORSE_WALK_MAX} from '../src/v03/horse-gait.js';

// The shipped wagon, through the real Meshopt extension; only the KTX2 upload needs a GPU.
const glb=readFileSync(new URL('../src/v03/models/covered-wagon-v3.glb',import.meta.url));
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function meshopt(){
 await MeshoptDecoder.ready;const saved=MeshoptCompression._Default;
 MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
 return ()=>{MeshoptCompression._Default=saved;};
}

test('the wagon wheels: two axles rolling forward by the distance, four draws and their ink, nothing left after dispose',async t=>{
 t.mock.method(GLTFLoader.prototype,'_loadTextureAsync',function(_c,texture,assign){const image=RawTexture.CreateRGBATexture(new Uint8Array([90,70,50,255]),1,1,this.babylonScene,false,false);image.getInternalTexture().isReady=true;assign(image);return Promise.resolve(image);});
 const restore=await meshopt(),fetch=globalThis.fetch;globalThis.fetch=async()=>new Response(glb);
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onDisposeObservable.observers.length].join('/');
 try{
  // The first load makes the scene's shared outline material and BRDF table (they stay with the
  // scene); every load after it must leave the counts where the first left them.
  let after1=null;
  for(let round=0;round<4;round++){
   const yaw=.7,model=createWagonModel({scene,wagon:{x:3,z:-2,yaw},heightAt:()=>0,signal:new AbortController().signal,initializeDecoders:async()=>{}});
   const root=await model.ready;assert.ok(root,'loaded');
   assert.equal(model.wheels,2,'front and rear axle');
   const wheels=scene.meshes.filter(mesh=>WAGON_WHEELS.includes(mesh.name));assert.equal(wheels.length,2);
   // What is drawn: the body, the shafts, two pairs of wheels, and one ink hull each; one painted material.
   const drawn=scene.meshes.filter(mesh=>mesh.getTotalVertices()>0),ink=drawn.filter(mesh=>mesh.metadata?.moonforestOutline);
   assert.deepEqual(drawn.filter(mesh=>!ink.includes(mesh)).map(mesh=>mesh.name).sort(),['covered_wagon',WAGON_SHAFTS.mesh,...WAGON_WHEELS].sort());assert.equal(ink.length,4);
   const paint=new Set(drawn.filter(mesh=>!ink.includes(mesh)).map(mesh=>mesh.material));assert.equal(paint.size,1);for(const one of paint)assert.equal(one.backFaceCulling,true,'closed parts: nothing is seen from behind');
   for(const mesh of drawn)assert.equal(mesh.hasVertexAlpha,false,'opaque: the light in its corners has no alpha');
   assert.deepEqual(model.wheelRadii.map(r=>+r.toFixed(2)).sort(),[.57,.65],'radii in metres');
   // Rolling one metre forward: the bottom of each wheel moves back relative to its hub.
   const ahead=new Vector3(Math.sin(yaw),0,Math.cos(yaw));
   for(const hub of wheels){
    root.computeWorldMatrix(true);hub.computeWorldMatrix(true);const at=hub.getAbsolutePosition(),radius=hub.name===WAGON_WHEELS[0]?.57:.65;assert.ok(Math.abs(at.y-radius)<.012,hub.name+' stands on the ground');
    assert.ok(Math.abs(Vector3.Dot(at.subtract(root.getAbsolutePosition()),ahead)-(hub.name===WAGON_WHEELS[0]?.51:-1.87))<1e-3,'its axle keeps its place under the bed');
    const spoke=hub.getVerticesData('position');let low=0;for(let i=0;i<spoke.length;i+=3)if(spoke[i+1]<spoke[low+1])low=i;
    const foot=()=>{root.computeWorldMatrix(true);hub.computeWorldMatrix(true);return Vector3.TransformCoordinates(new Vector3(spoke[low],spoke[low+1],spoke[low+2]),hub.getWorldMatrix());};
    model.roll(0);const a=foot();model.roll(.05);const b=foot();
    assert.ok(Math.abs(Vector3.Dot(b.subtract(a),ahead)+.05)<.004,hub.name+': the foot of the wheel moves back as far as the wagon rolls on');
   }
   model.roll(Math.PI);model.dispose();await tick();
   if(round===0)after1=count();else assert.equal(count(),after1,'load '+(round+1)+' leaves the scene as the first did');
  }
  assert.deepEqual(scene.meshes.length+scene.geometries.length+scene.transformNodes.length,0,'no mesh, geometry or node stays');
 }finally{globalThis.fetch=fetch;restore();scene.dispose();engine.dispose();}
});

test('horse clips play at the pace their hooves cover the ground',()=>{
 assert.ok(Math.abs(HORSE_STRIDE.Horse_Walk-.695)<.01&&Math.abs(HORSE_STRIDE.Horse_Gallop-5.905)<.01,JSON.stringify(HORSE_STRIDE));
 assert.equal(horseRate('Horse_Walk',HORSE_STRIDE.Horse_Walk),1);assert.equal(horseRate('Horse_Gallop',HORSE_STRIDE.Horse_Gallop),1);
 assert.equal(horseRate('Horse_Walk',9),2.4,'a walk never sprints');assert.equal(horseRate('Horse_Gallop',.5),.45);assert.equal(horseRate('Horse_Idle',3),1);
 assert.ok(horseRate('Horse_Walk',HORSE_WALK_MAX)<2.4,'the ridden walk hands over to the gallop before it races');
});
