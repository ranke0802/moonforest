import {BoundingInfo, Color3, Mesh, ShaderMaterial, Vector3, VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {reducedMotion, onAccessibilityChange} from './accessibility.js';

// Actor-local metres (forward +Z): light footstep dust puffs behind the warrior's heels.
// Static single-draw GPU shader geometry with zero textures and zero per-frame allocations.
const vertexSource = `
  precision highp float;
  attribute vec3 position;
  attribute vec4 color;
  attribute vec2 uv;
  uniform mat4 worldViewProjection;
  uniform float cycle, strength;
  uniform vec3 tint;
  varying vec4 vColor;
  void main() {
    float age = fract(cycle + uv.x);
    vec3 p = position;
    p.x += sign(position.x) * age * 0.14;
    p.z -= age * (0.42 + 0.34 * strength);
    p.y += age * (0.28 - 0.14 * age);
    vColor = vec4(color.rgb * tint, color.a * strength * 4.0 * age * (1.0 - age));
    gl_Position = worldViewProjection * vec4(p, 1.0);
  }`;

const fragmentSource = `
  precision mediump float;
  varying vec4 vColor;
  void main() { gl_FragColor = vColor; }`;

const OUTDOOR_TINT = new Color3(.76, .65, .49);
const CAVE_TINT = new Color3(.56, .54, .58);

function dustGeometry() {
  const positions = [], colors = [], uvs = [], indices = [];
  function point(x, y, z, alpha, phase) {
    positions.push(x, y, z);
    colors.push(1, 1, 1, alpha);
    uvs.push(phase, 1);
  }
  function closeFan(start) {
    for (let i = 0; i < 6; i++) indices.push(start, start + 1 + i, start + 1 + (i + 1) % 6);
  }
  for (const side of [-1, 1]) {
    const stagger = side > 0 ? .5 : 0;
    for (const [baseX, baseY, baseZ, size, alpha, phase] of [
      [.13, .065, -.18, .092, .46, .05],
      [.18, .08, -.28, .078, .38, .38],
      [.11, .07, -.38, .066, .32, .70],
    ]) {
      const start = positions.length / 3, seed = (phase + stagger) % 1;
      point(side * baseX, baseY, baseZ, alpha, seed);
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3 + phase, across = Math.cos(angle), up = Math.sin(angle);
        point(side * (baseX + size * across), baseY + size * .72 * up, baseZ + size * .55 * up, 0, seed);
      }
      closeFan(start);
    }
  }
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.uvs = uvs;
  data.indices = indices;
  return data;
}

export function createFootDust(actorRoot) {
  const scene = actorRoot?.getScene?.();
  if (!scene) return {update() {}, dispose() {}};
  const mesh = new Mesh('v03-foot-dust', scene);
  dustGeometry().applyToMesh(mesh);
  mesh.setBoundingInfo(new BoundingInfo(new Vector3(-.6, 0, -1.4), new Vector3(.6, .5, .2)));
  const material = new ShaderMaterial('v03-foot-dust-mat', scene, {vertexSource, fragmentSource}, {
    attributes: ['position', 'color', 'uv'],
    uniforms: ['worldViewProjection', 'cycle', 'strength', 'tint'],
    needAlphaBlending: true,
  });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.setColor3('tint', OUTDOOR_TINT);
  mesh.material = material;
  mesh.parent = actorRoot;
  mesh.isPickable = false;
  mesh.setEnabled(false);

  let disposed = false, cycle = 0, level = 0, preparation = null, ready = false, lastCave = false;
  let reduced = reducedMotion();
  function prepare() {
    if (preparation || reduced) return;
    preparation = prepareModelShaders({meshes: [mesh]}, {includeInstanceVariants: false, keepPrograms: false})
      .then(() => { ready = !disposed; })
      .catch(error => { if (!disposed) console.warn('[MoonForest 0.4] foot dust unavailable', error); });
  }
  function motionChanged() {
    reduced = reducedMotion();
    if (reduced) { level = 0; mesh.setEnabled(false); }
    else prepare();
  }
  const stopListening = onAccessibilityChange(motionChanged);
  mesh.onDisposeObservable.addOnce(() => {
    disposed = true;
    stopListening();
    material.dispose();
  });
  prepare();
  return {
    update(dt, targetStrength, {cave = false} = {}) {
      if (disposed || !ready) return;
      if (reduced) {
        if (mesh.isEnabled(false)) mesh.setEnabled(false);
        return;
      }
      const step = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0;
      // No dust in water: there the feet splash (0.4, look/water-wade.js).
      const at = actorRoot.position, wet = scene.metadata?.wading?.at?.(at.x, at.z)?.deep > .02;
      const goal = wet ? 0 : Math.max(0, Math.min(1, targetStrength || 0));
      if (step === 0 && goal === 0) {
        level = 0;
        if (mesh.isEnabled(false)) mesh.setEnabled(false);
        return;
      }
      const rate = goal > level ? 14 : 9;
      level += (goal - level) * (1 - Math.exp(-step * rate));
      if (level < .015 && goal === 0) {
        level = 0;
        if (mesh.isEnabled(false)) mesh.setEnabled(false);
        return;
      }
      if (cave !== lastCave) {
        lastCave = cave;
        material.setColor3('tint', cave ? CAVE_TINT : OUTDOOR_TINT);
      }
      cycle = (cycle + step * (1.7 + 1.15 * level)) % 1;
      material.setFloat('cycle', cycle);
      material.setFloat('strength', level);
      if (!mesh.isEnabled(false)) mesh.setEnabled(true);
    },
    dispose() { if (!disposed) mesh.dispose(); },
  };
}
