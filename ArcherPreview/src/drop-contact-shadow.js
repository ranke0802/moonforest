import {Constants, Mesh, ShaderMaterial, VertexData} from '@babylonjs/core';
import {CAVE_FOG_GLSL} from './cave-fog-cover.js';
import {bindCaveFogMaterial} from './cave-fog-binding.js';

// Soft radial ground contact shadow shared across chest, monster, and gold drops (2026-12-07).
// Cost: 1 shared 2-triangle quad geometry + 1 shared ShaderMaterial per map visit; zero textures,
// zero per-frame allocations, compiled behind the map loading cover (0 in-play shaders).
// Respects caveFogHidesInk so shadows never bleed past cave visibility walls.

const VERTEX = `
 precision highp float;
 attribute vec3 position;
 attribute vec2 uv;
 uniform mat4 world;
 uniform mat4 viewProjection;
 varying vec2 vUV;
 varying vec3 vWorld;
 void main(){
  vUV = uv;
  vec4 w = world * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = viewProjection * w;
 }`;

const FRAGMENT = `
 precision mediump float;
 varying vec2 vUV;
 varying vec3 vWorld;
 ${CAVE_FOG_GLSL}
 void main(){
  if(caveFogHidesInk(vWorld)) discard;
  float r2 = dot(vUV, vUV);
  if(r2 >= 1.0) discard;
  float core = exp(-r2 * 4.2);
  float edge = 1.0 - r2;
  float a = clamp((core * 0.62 + edge * edge * 0.38) * 0.50, 0.0, 0.52);
  gl_FragColor = vec4(0.025 * a, 0.03 * a, 0.025 * a, a);
 }`;

const CAVE_UNIFORMS = ['caveFogRect', 'caveFogActive', 'caveFogOrigin'];
const SHADOW_LIFT = 0.022;

export function createDropContactShadows(scene) {
  let source = null, material = null, disposed = false;

  function ensure() {
    if (disposed || scene.isDisposed) return null;
    if (!source) {
      const data = new VertexData();
      data.positions = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
      data.indices = [0, 2, 1, 0, 3, 2];
      data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
      data.uvs = [-1, -1, 1, -1, 1, 1, -1, 1];
      source = new Mesh('drop-contact-shadow-source', scene);
      data.applyToMesh(source);
      source.setEnabled(false);
      source.isPickable = false;
    }
    if (!material) {
      material = new ShaderMaterial('drop-contact-shadow', scene, {vertexSource: VERTEX, fragmentSource: FRAGMENT}, {
        attributes: ['position', 'uv'],
        uniforms: ['world', 'viewProjection', ...CAVE_UNIFORMS],
        samplers: ['caveFogMap'],
        needAlphaBlending: true,
      });
      material.backFaceCulling = false;
      material.disableDepthWrite = true;
      material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
      bindCaveFogMaterial(scene, material);
      material.onBindObservable.add(() => bindCaveFogMaterial(scene, material, material._activeEffect));
    }
    return {source, material};
  }

  return {
    spawn(name) {
      const shared = ensure();
      if (!shared) return null;
      const mesh = new Mesh(name, scene);
      shared.source.geometry.applyToMesh(mesh);
      mesh.material = shared.material;
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      return mesh;
    },
    place(mesh, x, groundY, z, rx, rz, yaw = 0, altitude = 0) {
      if (!mesh) return;
      // Subtle perspective shrink as the item floats higher or launches through the air
      const shrink = Math.max(0.42, 1 - Math.max(0, altitude) * 0.34);
      mesh.position.set(x, groundY + SHADOW_LIFT, z);
      mesh.scaling.set(rx * shrink, 1, rz * shrink);
      mesh.rotation.y = yaw;
    },
    prepare() {
      const shared = ensure();
      if (!shared) return Promise.resolve();
      return shared.material.forceCompilationAsync(shared.source).catch(() => {});
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (material) { material.dispose(true, false); material = null; }
      if (source) { source.dispose(false, false); source = null; }
    },
  };
}
