// Minimal glTF 2.0 loader registration for MoonForest.
// Replaces the barrel `@babylonjs/loaders/glTF` (which pulls in glTF 1.0,
// glTFValidation, KHR_gaussian_splatting, KHR_interactivity, Draco, MSFT_*
// and 25+ unused material/light extensions) with the exact extensions used
// across MoonForest assets plus lightweight core glTF 2.0 standard extensions.
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_texture_basisu.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_meshopt_compression.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_specular.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_unlit.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_volume.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_clearcoat.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_texture_transform.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_ior.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_emissive_strength.js';

export const REGISTERED_GLTF_EXTENSIONS = Object.freeze([
  'KHR_texture_basisu',
  'EXT_meshopt_compression',
  'KHR_materials_specular',
  'KHR_materials_unlit',
  'EXT_texture_webp',
  'KHR_materials_volume',
  'KHR_materials_clearcoat',
  'KHR_mesh_quantization',
  'KHR_texture_transform',
  'KHR_materials_ior',
  'KHR_materials_emissive_strength',
]);
