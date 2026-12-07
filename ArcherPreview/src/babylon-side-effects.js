// Side-effect registrations required by MoonForest when @babylonjs/core barrel
// imports are narrowed to direct subpaths during Vite bundling.
// Kept strictly free of Gizmos, Physics, XR, WebGPU, Audio, Video and NodeMaterial.
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/core/Collisions/collisionCoordinator.js';
import '@babylonjs/core/Culling/ray.js';
import '@babylonjs/core/Engines/Extensions/engine.alpha.js';
import '@babylonjs/core/Engines/Extensions/engine.alphaToCoverage.js';
import '@babylonjs/core/Engines/Extensions/engine.cubeTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicBuffer.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.multiRender.js';
import '@babylonjs/core/Engines/Extensions/engine.prefilteredCubeTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.query.js';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.readTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetCube.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.textureSelector.js';
import '@babylonjs/core/Engines/Extensions/engine.uniformBuffer.js';
import '@babylonjs/core/Engines/Extensions/engine.views.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import '@babylonjs/core/Loading/loadingScreen.js';
import '@babylonjs/core/Materials/Textures/Loaders/ktxTextureLoader.js';
import '@babylonjs/core/Materials/Textures/Loaders/ddsTextureLoader.js';
import '@babylonjs/core/Materials/Textures/Loaders/envTextureLoader.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import '@babylonjs/core/Meshes/meshBuilder.js';
import '@babylonjs/core/Particles/particleSystemComponent.js';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent.js';
import '@babylonjs/core/Rendering/boundingBoxRenderer.js';
import '@babylonjs/core/Rendering/depthRendererSceneComponent.js';
import '@babylonjs/core/Rendering/outlineRenderer.js';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent.js';
