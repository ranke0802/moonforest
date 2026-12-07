import {Constants, Mesh, ShaderMaterial, VertexData} from '@babylonjs/core';
import {CAVE_FOG_GLSL} from './cave-fog-cover.js';
import {bindCaveFogMaterial} from './cave-fog-binding.js';

// Ultra-light pooled ground contact shadows for actors (player, horse, monsters, bosses, NPCs).
// Cost: 1 shared 2-triangle quad + 1 shared ShaderMaterial (0 textures, 0 per-frame allocations),
// precompiled behind the loading cover (0 mid-play shaders).
// Automatically hides inside active real-time shadow range to prevent double-darkening, and
// seamlessly grounds distant actors + all actors in static-only / no-shadow modes.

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
  float core = exp(-r2 * 3.8);
  float edge = 1.0 - r2;
  float a = clamp((core * 0.58 + edge * edge * 0.42) * 0.46, 0.0, 0.48);
  gl_FragColor = vec4(0.025 * a, 0.03 * a, 0.025 * a, a);
 }`;

const CAVE_UNIFORMS = ['caveFogRect', 'caveFogActive', 'caveFogOrigin'];
const SHADOW_LIFT = 0.026;
const MAX_POOL = 48;

function footprintForFoe(foe) {
  const kind = foe?.summonKind ?? foe?.kind ?? '';
  if (kind === 'bear' || kind === 'alpha' || kind === 'alpha-wolf') return [1.28, 1.48];
  if (kind === 'elena' || kind === 'mourning-elena') return foe?.phase === 2 ? [1.45, 1.45] : [0.72, 0.72];
  if (kind === 'boar') return [0.76, 1.02];
  if (kind === 'fox') return [0.58, 0.78];
  if (kind === 'wolf' || kind === 'wolf-v02' || kind === 'regular-wolf') return [0.72, 1.08];
  const r = Number.isFinite(foe?.radius) && foe.radius > 0 ? foe.radius : 0.62;
  const clamped = Math.max(0.52, Math.min(1.5, r * 1.15));
  return [clamped, clamped * 1.12];
}

export function createActorContactShadows(scene) {
  let source = null, material = null, disposed = false;
  const pool = [];
  let activeCount = 0;

  function ensure() {
    if (disposed || scene.isDisposed) return null;
    if (!source) {
      const data = new VertexData();
      data.positions = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
      data.indices = [0, 2, 1, 0, 3, 2];
      data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
      data.uvs = [-1, -1, 1, -1, 1, 1, -1, 1];
      source = new Mesh('actor-contact-shadow-source', scene);
      data.applyToMesh(source);
      source.setEnabled(false);
      source.isPickable = false;
    }
    if (!material) {
      material = new ShaderMaterial('actor-contact-shadow', scene, {vertexSource: VERTEX, fragmentSource: FRAGMENT}, {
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

  function acquire(index) {
    let mesh = pool[index];
    if (mesh) return mesh;
    const shared = ensure();
    if (!shared) return null;
    mesh = new Mesh('actor-contact-shadow-' + index, scene);
    shared.source.geometry.applyToMesh(mesh);
    mesh.material = shared.material;
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.setEnabled(false);
    pool[index] = mesh;
    return mesh;
  }

  function hideAll() {
    for (let i = 0; i < activeCount; i++) {
      const mesh = pool[i];
      if (mesh && !mesh.isDisposed()) mesh.setEnabled(false);
    }
    activeCount = 0;
  }

  return {
    prepare(timeoutMs = 1500) {
      const shared = ensure();
      if (!shared) return Promise.resolve();
      let timer = null;
      return Promise.race([
        shared.material.forceCompilationAsync(shared.source).catch(() => {}),
        new Promise(resolve => { timer = setTimeout(resolve, timeoutMs); timer.unref?.(); }),
      ]).finally(() => { if (timer !== null) clearTimeout(timer); });
    },
    update({player, playerVisible = true, horse, encounters, forEachNpc, lighting, terrain}) {
      if (disposed || scene.isDisposed || !lighting || !terrain) { hideAll(); return 0; }
      const realtimeActorsOn = scene.shadowsEnabled !== false && lighting.shadowsActive !== false && lighting.shadowStaticOnly !== true;
      const frustumHalf = (lighting.key?.shadowFrustumSize ?? 48) * 0.46;
      const liveRange = realtimeActorsOn ? Math.min(frustumHalf, lighting.actorShadowRange ?? 32) : 0;
      // Start grounding slightly inside the live shadow edge so distant actors never pop out of shadow.
      const keepOutSq = liveRange > 2.5 ? (liveRange - 2.0) * (liveRange - 2.0) : 0;
      const focus = lighting.focus;
      const focX = focus?._x ?? focus?.x ?? 0;
      const focZ = focus?._z ?? focus?.z ?? 0;
      let used = 0;

      const emit = (x, y, z, rx, rz, yaw = 0, forceShow = false) => {
        if (used >= MAX_POOL || !Number.isFinite(x) || !Number.isFinite(z)) return;
        if (!forceShow && keepOutSq > 0) {
          const dx = x - focX, dz = z - focZ;
          if (dx * dx + dz * dz < keepOutSq) return;
        }
        const mesh = acquire(used);
        if (!mesh) return;
        const groundY = typeof terrain.heightAt === 'function' ? terrain.heightAt(x, z) : (Number.isFinite(y) ? y : 0);
        const altitude = Number.isFinite(y) ? Math.max(0, y - groundY) : 0;
        const shrink = Math.max(0.45, 1 - altitude * 0.24);
        mesh.position.set(x, groundY + SHADOW_LIFT, z);
        mesh.scaling.set(rx * shrink, 1, rz * shrink);
        mesh.rotation.y = Number.isFinite(yaw) ? yaw : 0;
        if (!mesh.isEnabled(false)) mesh.setEnabled(true);
        used++;
      };

      // 1. Player (and mounted horse)
      if (playerVisible && player?.position) {
        const p = player.position;
        if (horse?.active && horse.root?.position) {
          const hp = horse.root.position;
          emit(hp.x, hp.y, hp.z, 1.05, 1.65, horse.root.rotation?.y ?? player.rotation?.y ?? 0);
        } else {
          emit(p.x, p.y, p.z, 0.62, 0.62, player.rotation?.y ?? 0);
        }
      } else if (horse?.root?.position && horse.root.isEnabled?.()) {
        const hp = horse.root.position;
        emit(hp.x, hp.y, hp.z, 1.05, 1.65, horse.root.rotation?.y ?? 0);
      }

      // 2. Active monsters & bosses
      if (encounters?.length) {
        for (let i = 0; i < encounters.length && used < MAX_POOL; i++) {
          const foe = encounters[i];
          if (!foe?.active || foe.corpseGone || foe.renderVisible === false || foe.fogVisible === false) continue;
          const pos = foe.actor?.position;
          if (!pos) continue;
          const [rx, rz] = footprintForFoe(foe);
          emit(pos.x, pos.y, pos.z, rx, rz, foe.actor?.rotation?.y ?? 0);
        }
      }

      // 3. Village NPCs & wagon horse (zero-allocation callback)
      if (typeof forEachNpc === 'function' && used < MAX_POOL) {
        forEachNpc((x, y, z, rx, rz, yaw) => emit(x, y, z, rx, rz, yaw));
      }

      for (let i = used; i < activeCount; i++) {
        const mesh = pool[i];
        if (mesh && !mesh.isDisposed()) mesh.setEnabled(false);
      }
      activeCount = used;
      return used;
    },
    inspect() {
      return {activeCount, poolSize: pool.length, disposed};
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of pool) {
        if (mesh && !mesh.isDisposed()) mesh.dispose(false, false);
      }
      pool.length = 0;
      activeCount = 0;
      if (material) { material.dispose(true, false); material = null; }
      if (source) { source.dispose(false, false); source = null; }
    },
  };
}
