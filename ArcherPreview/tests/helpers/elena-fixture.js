// Both Elenas with their real models on an engine without a GPU (as in elena-two-phase.test.js).
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,TransformNode,Vector3,Quaternion,StandardMaterial,PBRMaterial,FreeCamera} from '@babylonjs/core';
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/index.js';
import {readRuntimeGltf} from './read-runtime-gltf.js';
import {instantiateBossModel,BossModelLibrary} from '../../src/boss-models.js';
import {BossBattle} from '../../src/boss-battle.js';
import {createWitchCaveTerrain} from '../../src/witch-cave-terrain.js';
import {CaveNavigation} from '../../src/witch-cave-navigation.js';
import {caveObstacles} from '../../src/witch-cave-layout.js';
import {setWorldCharacter} from '../../src/world-limits.js';
import {caveFogFallback} from '../../src/cave-fog-binding.js';

const base=new URL('../../public/assets/',import.meta.url),cache=new Map();
export async function elenaFixture(t,{pbr=false}={}){
  setWorldCharacter('warrior-v5');t.after(()=>setWorldCharacter('warrior'));
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.useConstantAnimationDeltaTime=true;
  // NullEngine has no GPU upload completion; prepare the shared outline sampler.
  caveFogFallback(scene).getInternalTexture().isReady=true;
  // Exercise the WebGL2 morph texture bindings used on S23/iPhone. NullEngine
  // keeps inert texture arrays with the real data/layout, without GPU upload.
  Object.assign(engine.getCaps(),{textureFloat:true,canUseGLVertexID:true,maxVertexTextureImageUnits:16,maxTextureSize:4096});
  engine.createRawTexture2DArray=(data,width,height,depth,format,mips,invertY,sampling,compression,type)=>{const texture=engine.createRawTexture(data,width,height,format,mips,invertY,sampling,compression,type);texture.depth=depth;texture.is2DArray=true;return texture;};
  engine._webGLVersion=2;engine._getShaderProcessor=()=>new WebGL2ShaderProcessor();engine.disableUniformBuffers=true;
  const camera=new FreeCamera('two-phase-review',new Vector3(29,9,-18),scene);camera.setTarget(new Vector3(29,7,-27));
  const loaded=[];
  async function library(name){
    const config=JSON.parse(readFileSync(new URL(name+'.json',base)));
    if(!cache.has(name))cache.set(name,readRuntimeGltf(new URL(config.model,base)));
    const source=await cache.get(name),gltf=structuredClone(source.gltf);
    for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression');
    for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+source.files.get(buffer.uri).data.toString('base64');
    const loader=new GLTFFileLoader();loader.skipMaterials=true;const container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');
    for(const group of container.animationGroups)group.stop();
    for(const mesh of container.meshes)if(mesh.getTotalVertices())mesh.material=pbr?new PBRMaterial(name+'-shader-color',scene):new StandardMaterial(name+'-offline-color',scene);
    loaded.push({loader,container});
    return {config,container,loads:0,instances:0,async load(){this.loads=1;},async instantiate(){this.instances++;return {config,asset:instantiateBossModel(container)};}};
  }
  const elenaModels=await library('elena'),mourningModels=await library('mourning-elena'),defeats=[];
  const world={scene,camera,mapId:'witch-cave',cave:true,terrain:createWitchCaveTerrain(),navigation:new CaveNavigation(caveObstacles()),shadows:{addShadowCaster(){},removeShadowCaster(){}}};
  const battle=new BossBattle(world,()=>{},()=>{},()=>true,{elenaModels,mourningModels,onDefeat:event=>defeats.push(event)}),player=new TransformNode('two-phase-player',scene);player.position.set(29,6,-22);
  t.after(()=>{battle.hide();for(const {container,loader} of loaded){container.dispose();loader.dispose();}scene.dispose();engine.dispose();});
  return {engine,scene,world,battle,player,elenaModels,mourningModels,defeats};
}
