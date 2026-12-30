// What the witch's cave leaves behind when it is left. Found on 2026-12-30 by counting in the whole game (village, forest, cave and back): every visit kept one body of
// the saint for good (2 meshes, 137 joints, her skeleton), the mirror of her domain and two copies of the mushrooms' picture. The alpha wolf stayed in the same way.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import {Engine,FreeCamera,MeshBuilder,NullEngine,PBRMaterial,RawTexture,Scene,Vector3} from '@babylonjs/core';
import {BossModelLibrary} from '../src/boss-models.js';
import {applyMonsterToon} from '../src/monster-toon.js';
import {ownCopy} from '../src/v03/cave-sanctuary.js';
import {createElenaDomain} from '../src/v03/elena-domain.js';
import {createLedger,createStandIn} from './helpers/gl-ledger.js';

v8.setFlagsFromString('--expose-gc');const gc=vm.runInNewContext('gc');
const alive=async(scene,refs)=>{for(let i=0;i<8;i++){scene.render();await new Promise(r=>setTimeout(r,5));gc();}return refs.map(ref=>ref.deref()?.name).filter(Boolean);};
const picture=(scene,name)=>{const t=RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene);t.name=name;return t;};

test('a boss that is let go of takes the painted copy of its surface along; nothing of the body stays',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const camera=new FreeCamera('eye',new Vector3(0,0,-6),scene);camera.setTarget(Vector3.Zero());
 const models=new BossModelLibrary(scene,'elena');
 // A visit is a function of its own: nothing of it may still lie on the stack when it is looked for.
 const visit=()=>{
  const source=new PBRMaterial('saint',scene),body=MeshBuilder.CreateBox('saint-body',{},scene);source.albedoTexture=picture(scene,'saint-picture');body.material=source;
  models.container={meshes:[body],materials:[source],dispose(){body.dispose(false,false);source.dispose(false,true);}};models.pending=Promise.resolve();
  applyMonsterToon({meshes:[body]});const painted=body.material;assert.notEqual(painted,source);assert.equal(painted.albedoTexture,source.albedoTexture);scene.render();assert.equal(scene.getActiveMeshes().length,1);
  assert.equal(models.release(),true);assert.ok(!scene.materials.includes(painted));return [new WeakRef(body),new WeakRef(painted)];
 };
 const refs=visit(),materials=scene.materials.length,textures=scene.textures.length;assert.equal(materials,0);refs.push(...visit(),...visit());assert.equal(scene.materials.length,materials);assert.equal(scene.textures.length,textures);
 assert.deepEqual(await alive(scene,refs),[]);
 // A library that is thrown away as a whole does the same.
 (()=>{const source=new PBRMaterial('saint',scene),body=MeshBuilder.CreateBox('saint-body',{},scene);body.material=source;models.container={materials:[source],dispose(){body.dispose();source.dispose();}};applyMonsterToon({meshes:[body]});})();
 models.dispose();assert.equal(scene.materials.length,materials);
});

test('her domain takes its mirror along, and the mirror its listener',async t=>{
 const gl=createStandIn(createLedger()),canvas=gl.canvas={width:780,height:360,clientWidth:780,clientHeight:360,getContext:()=>gl,addEventListener(){},removeEventListener(){},getBoundingClientRect:()=>({left:0,top:0,width:780,height:360})};
 const engine=new Engine(canvas,true,{stencil:true,loseContextOnDispose:false}),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});new FreeCamera('eye',new Vector3(0,2,-6),scene);
 const world={scene,cave:true,mapId:'witch-cave',touchDevice:true},listeners=()=>scene.imageProcessingConfiguration.onUpdateParameters.observers.length,before=listeners(),refs=[];
 const visit=()=>{const domain=createElenaDomain(world,{touch:true,doc:null}),made=domain.prepare(),mirror=scene.textures.find(one=>one.name==='v03-domain-mirror');assert.ok(mirror,'on a chip that can, there is a mirror');refs.push(new WeakRef(mirror));domain.dispose();return made;};
 for(let i=0;i<3;i++)await visit();
 // The engine takes a listener off its list a moment after it was told to.
 await new Promise(r=>setTimeout(r,10));assert.equal(listeners(),before);assert.ok(!scene.textures.some(one=>one.name==='v03-domain-mirror'));assert.deepEqual(await alive(scene,refs),[]);
});

test('a second colour of a surface: its copied pictures are known and can be thrown away, the first one keeps its own',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const source=new PBRMaterial('mushroom',scene);source.albedoTexture=picture(scene,'mushroom-picture');const textures=scene.textures.length,made=[],pictures=[];
 const cyan=ownCopy(source,'cyan',made,pictures),violet=ownCopy(source,'violet',made,pictures);
 assert.deepEqual(made,[cyan,violet]);assert.equal(pictures.length,2);assert.equal(scene.textures.length,textures+2);assert.ok(pictures.includes(cyan.albedoTexture)&&pictures.includes(violet.albedoTexture)&&!pictures.includes(source.albedoTexture));
 for(const one of [...made,...pictures])one.dispose();assert.equal(scene.textures.length,textures);assert.ok(scene.textures.includes(source.albedoTexture)&&source.albedoTexture.getInternalTexture());
});
