// Canonical @babylonjs/core v9.31 subpath map for MoonForest src/ modules.
// Used by the Vite transform plugin so all 150 barrel imports tree-shake cleanly
// without touching SHA-256 frozen source files on disk.
export const BABYLON_SUBPATH_MAP=Object.freeze({
  Vector2:'Maths/math.vector.js',
  Vector3:'Maths/math.vector.js',
  Vector4:'Maths/math.vector.js',
  Quaternion:'Maths/math.vector.js',
  Matrix:'Maths/math.vector.js',
  Color3:'Maths/math.color.js',
  Color4:'Maths/math.color.js',
  Plane:'Maths/math.plane.js',
  Viewport:'Maths/math.viewport.js',
  Frustum:'Maths/math.frustum.js',
  Node:'node.js',
  TransformNode:'Meshes/transformNode.js',
  AbstractMesh:'Meshes/abstractMesh.js',
  AssetContainer:'assetContainer.js',
  Mesh:'Meshes/mesh.js',
  GroundMesh:'Meshes/groundMesh.js',
  InstancedMesh:'Meshes/instancedMesh.js',
  SubMesh:'Meshes/subMesh.js',
  Geometry:'Meshes/geometry.js',
  VertexBuffer:'Buffers/buffer.js',
  VertexData:'Meshes/mesh.vertexData.js',
  MeshBuilder:'Meshes/meshBuilder.js',
  TrailMesh:'Meshes/trailMesh.js',
  BoundingInfo:'Culling/boundingInfo.js',
  Ray:'Culling/ray.js',
  Scene:'scene.js',
  Engine:'Engines/engine.js',
  Constants:'Engines/constants.js',
  Effect:'Materials/effect.js',
  ShaderStore:'Engines/shaderStore.js',
  Material:'Materials/material.js',
  StandardMaterial:'Materials/standardMaterial.js',
  PBRMaterial:'Materials/PBR/pbrMaterial.js',
  ShaderMaterial:'Materials/shaderMaterial.js',
  MaterialPluginBase:'Materials/materialPluginBase.js',
  Texture:'Materials/Textures/texture.js',
  ThinTexture:'Materials/Textures/thinTexture.js',
  RawTexture:'Materials/Textures/rawTexture.js',
  RawTexture2DArray:'Materials/Textures/rawTexture2DArray.js',
  RawTexture3D:'Materials/Textures/rawTexture3D.js',
  DynamicTexture:'Materials/Textures/dynamicTexture.js',
  RenderTargetTexture:'Materials/Textures/renderTargetTexture.js',
  MirrorTexture:'Materials/Textures/mirrorTexture.js',
  Camera:'Cameras/camera.js',
  ArcRotateCamera:'Cameras/arcRotateCamera.js',
  HemisphericLight:'Lights/hemisphericLight.js',
  DirectionalLight:'Lights/directionalLight.js',
  ShadowGenerator:'Lights/Shadows/shadowGenerator.js',
  Animation:'Animations/animation.js',
  AnimationGroup:'Animations/animationGroup.js',
  Animatable:'Animations/animatable.core.js',
  RuntimeAnimation:'Animations/runtimeAnimation.js',
  SceneLoader:'Loading/sceneLoader.js',
  LoadAssetContainerAsync:'Loading/sceneLoader.js',
  MorphTargetManager:'Morph/morphTargetManager.js',
  SceneInstrumentation:'Instrumentation/sceneInstrumentation.js',
  RenderingGroup:'Rendering/renderingGroup.js',
  ParticleSystem:'Particles/particleSystem.js',
  SolidParticleSystem:'Particles/solidParticleSystem.js',
  PostProcess:'PostProcesses/postProcess.js',
  SharpenPostProcess:'PostProcesses/sharpenPostProcess.js',
  DefaultRenderingPipeline:'PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js',
  EffectRenderer:'Materials/effectRenderer.js',
  EffectWrapper:'Materials/effectRenderer.js',
  MeshoptCompression:'Meshes/Compression/meshoptCompression.js',
  KhronosTextureContainer2:'Misc/khronosTextureContainer2.js',
  PointerEventTypes:'Events/pointerEvents.js',
  Observable:'Misc/observable.js',
});

const BARREL_IMPORT=/import\s*\{([^}]+)\}\s*from\s*['"]@babylonjs\/core['"]\s*;?/g;

export function rewriteBabylonBarrelImports(code){
  if(!code.includes('@babylonjs/core'))return null;
  let changed=false;
  const out=code.replace(BARREL_IMPORT,(full,specifiers)=>{
    const groups=new Map(),unknown=[];
    for(const raw of specifiers.split(',')){
      const entry=raw.trim();
      if(!entry)continue;
      const m=entry.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
      if(!m){unknown.push(entry);continue;}
      const sub=BABYLON_SUBPATH_MAP[m[1]];
      if(!sub){unknown.push(entry);continue;}
      let list=groups.get(sub);
      if(!list){list=[];groups.set(sub,list);}
      list.push(m[2]?`${m[1]} as ${m[2]}`:m[1]);
    }
    if(unknown.length)return full;
    changed=true;
    const lines=[];
    for(const [sub,list] of groups)lines.push(`import {${list.join(', ')}} from '@babylonjs/core/${sub}';`);
    return lines.join('\n');
  });
  return changed?out:null;
}
