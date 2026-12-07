import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {BABYLON_SUBPATH_MAP,rewriteBabylonBarrelImports} from '../src/babylon-subpaths.js';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

function walkJs(dir,out=[]){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const full=path.join(dir,entry.name);
    if(entry.isDirectory())walkJs(full,out);
    else if(entry.name.endsWith('.js'))out.push(full);
  }
  return out;
}

test('every @babylonjs/core barrel import across src/ is completely mapped to verified subpaths',()=>{
  const files=walkJs(path.join(ROOT,'src'));
  const unmapped=[],nonNamed=[];
  for(const file of files){
    const src=fs.readFileSync(file,'utf8');
    if(!src.includes('@babylonjs/core'))continue;
    for(const m of src.matchAll(/import\s+([^;]+?)\s+from\s*['"]@babylonjs\/core['"]/g)){
      if(!m[1].trim().startsWith('{'))nonNamed.push(`${path.relative(ROOT,file)}: ${m[0]}`);
    }
    const rewritten=rewriteBabylonBarrelImports(src);
    if(rewritten&&/from\s*['"]@babylonjs\/core['"]/.test(rewritten)){
      unmapped.push(path.relative(ROOT,file));
    }
    if(!rewritten&&/from\s*['"]@babylonjs\/core['"]/.test(src)){
      unmapped.push(path.relative(ROOT,file));
    }
  }
  assert.deepEqual(nonNamed,[],'src/ must not use default or namespace imports from @babylonjs/core barrel');
  assert.deepEqual(unmapped,[],'every symbol imported from @babylonjs/core in src/ must be mapped in src/babylon-subpaths.js');
});

test('all mapped subpaths in BABYLON_SUBPATH_MAP resolve and export their named symbol',async()=>{
  const bySub=new Map();
  for(const [sym,sub] of Object.entries(BABYLON_SUBPATH_MAP)){
    let list=bySub.get(sub);if(!list){list=[];bySub.set(sub,list);}list.push(sym);
  }
  for(const [sub,syms] of bySub){
    const mod=await import('@babylonjs/core/'+sub);
    for(const sym of syms)assert.ok(sym in mod,`missing export ${sym} in @babylonjs/core/${sub}`);
  }
});

test('babylon-side-effects.js registers all required scene, mesh, material, shadow, animation and loader hooks without importing barrel',async()=>{
  await import('../src/babylon-side-effects.js');
  const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js');
  const {Scene}=await import('@babylonjs/core/scene.js');
  const {ArcRotateCamera}=await import('@babylonjs/core/Cameras/arcRotateCamera.js');
  const {DirectionalLight}=await import('@babylonjs/core/Lights/directionalLight.js');
  const {ShadowGenerator}=await import('@babylonjs/core/Lights/Shadows/shadowGenerator.js');
  const {MeshBuilder}=await import('@babylonjs/core/Meshes/meshBuilder.js');
  const {Mesh}=await import('@babylonjs/core/Meshes/mesh.js');
  const {StandardMaterial}=await import('@babylonjs/core/Materials/standardMaterial.js');
  const {PBRMaterial}=await import('@babylonjs/core/Materials/PBR/pbrMaterial.js');
  const {DynamicTexture}=await import('@babylonjs/core/Materials/Textures/dynamicTexture.js');
  const {RawTexture}=await import('@babylonjs/core/Materials/Textures/rawTexture.js');
  const {Animation}=await import('@babylonjs/core/Animations/animation.js');
  const {ParticleSystem}=await import('@babylonjs/core/Particles/particleSystem.js');
  const {Ray}=await import('@babylonjs/core/Culling/ray.js');
  const {Vector3}=await import('@babylonjs/core/Maths/math.vector.js');

  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    new ArcRotateCamera('cam',0,1,5,Vector3.Zero(),scene);
    const light=new DirectionalLight('dir',new Vector3(0,-1,0),scene);
    const shadows=new ShadowGenerator(512,light);
    assert.ok(scene.getOutlineRenderer(),'outlineRenderer registered');
    assert.ok(scene.getBoundingBoxRenderer(),'boundingBoxRenderer registered');
    const box=MeshBuilder.CreateBox('b',{size:1},scene);
    const sphere=MeshBuilder.CreateSphere('s',{diameter:1},scene);
    const cyl=MeshBuilder.CreateCylinder('c',{height:1},scene);
    const plane=MeshBuilder.CreatePlane('p',{size:1},scene);
    const disc=MeshBuilder.CreateDisc('d',{radius:1},scene);
    const torus=MeshBuilder.CreateTorus('t',{diameter:1},scene);
    const ground=MeshBuilder.CreateGround('g',{width:2,height:2},scene);
    const lathe=MeshBuilder.CreateLathe('l',{shape:[new Vector3(0,0,0),new Vector3(1,1,0)]},scene);
    assert.ok(box&&sphere&&cyl&&plane&&disc&&torus&&ground&&lathe);
    const inst=box.createInstance('b-inst');
    assert.ok(inst);
    assert.equal(typeof sphere.thinInstanceAdd,'function');
    const merged=Mesh.MergeMeshes([cyl,disc],true,true);
    assert.ok(merged);
    shadows.addShadowCaster(box);
    box.material=new StandardMaterial('std',scene);
    plane.material=new PBRMaterial('pbr',scene);
    const rawTex=RawTexture.CreateRGBATexture(new Uint8Array([255,255,255,255]),1,1,scene);
    assert.ok(rawTex);
    assert.equal(typeof DynamicTexture,'function');
    const anim=new Animation('a','position.x',60,Animation.ANIMATIONTYPE_FLOAT);
    anim.setKeys([{frame:0,value:0},{frame:10,value:1}]);
    const animatable=scene.beginDirectAnimation(box,[anim],0,10,false);
    assert.ok(animatable);
    animatable.stop();
    const pick=scene.pickWithRay(new Ray(new Vector3(0,5,0),new Vector3(0,-1,0),10));
    assert.ok(pick);
    const ps=new ParticleSystem('ps',16,scene);
    ps.dispose();
  }finally{
    scene.dispose();
    engine.dispose();
  }
});
