import {Constants, Mesh, ShaderMaterial, VertexData} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {CAVE_FOG_GLSL} from './cave-fog-cover.js';
import {bindCaveFogMaterial} from './cave-fog-binding.js';

// Single-draw-call ThinInstance ground contact shadows (0 textures, 0 per-frame allocations).
// Stays completely disabled (0 draw calls, 0 CPU) while real-time shadows are active (Lv 0-5),
// so it never overlaps, blurs, or degrades real-time sun shadows.
// Activates ONLY when real-time shadows are disabled (Lv 6 thermal emergency or battery mode),
// grounding the player, mounted horse, monsters, NPCs, and nearby major scenery in 1 draw call
// so the world never looks flat or floating while letting the GPU skip 9-tap PCF + shadow FBOs.

const VERTEX = `
 precision highp float;
 attribute vec3 position;
 attribute vec2 uv;
 uniform mat4 viewProjection;
 #include<instancesDeclaration>
 varying vec2 vUV;
 varying vec3 vWorld;
 void main(){
  #include<instancesVertex>
  vUV = uv;
  vec4 w = finalWorld * vec4(position, 1.0);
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
  float core = exp(-r2 * 3.4);
  float edge = 1.0 - r2;
  float a = clamp((core * 0.56 + edge * edge * 0.44) * 0.42, 0.0, 0.44);
  gl_FragColor = vec4(0.025 * a, 0.03 * a, 0.025 * a, a);
 }`;

const CAVE_UNIFORMS = ['caveFogRect', 'caveFogActive', 'caveFogOrigin'];
const SHADOW_LIFT = 0.028;
const MAX_INSTANCES = 72;
const SCENERY_KINDS = new Set(['building', 'tower', 'landmark', 'tree', 'wagon', 'wall', 'rock']);

function footprintForFoe(foe) {
  const kind = foe?.summonKind ?? foe?.kind ?? '';
  if (kind === 'bear' || kind === 'alpha' || kind === 'alpha-wolf') return [1.32, 1.52];
  if (kind === 'elena' || kind === 'mourning-elena') return foe?.phase === 2 ? [1.45, 1.45] : [0.74, 0.74];
  if (kind === 'boar') return [0.78, 1.04];
  if (kind === 'fox') return [0.60, 0.80];
  if (kind === 'wolf' || kind === 'wolf-v02' || kind === 'regular-wolf') return [0.74, 1.10];
  const r = Number.isFinite(foe?.radius) && foe.radius > 0 ? foe.radius : 0.64;
  const clamped = Math.max(0.54, Math.min(1.5, r * 1.15));
  return [clamped, clamped * 1.12];
}

export function createActorContactShadows(scene) {
  let mesh = null, material = null, disposed = false, restoreObserver = null;
  const matrices = new Float32Array(MAX_INSTANCES * 16);
  let activeCount = 0;

  function writeMatrix(index, x, y, z, rx, rz, yaw) {
    const o = index * 16;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    matrices[o + 0] = rx * c; matrices[o + 1] = 0; matrices[o + 2] = -rx * s; matrices[o + 3] = 0;
    matrices[o + 4] = 0;      matrices[o + 5] = 1; matrices[o + 6] = 0;       matrices[o + 7] = 0;
    matrices[o + 8] = rz * s; matrices[o + 9] = 0; matrices[o + 10] = rz * c; matrices[o + 11] = 0;
    matrices[o + 12] = x;     matrices[o + 13] = y; matrices[o + 14] = z;     matrices[o + 15] = 1;
  }

  function ensure() {
    if (disposed || scene.isDisposed) return null;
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
    if (!mesh) {
      const data = new VertexData();
      data.positions = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
      data.indices = [0, 2, 1, 0, 3, 2];
      data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
      data.uvs = [-1, -1, 1, -1, 1, 1, -1, 1];
      mesh = new Mesh('actor-contact-shadow-batch', scene);
      data.applyToMesh(mesh);
      mesh.material = material;
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      mesh.doNotSyncBoundingInfo = true;
      mesh.alwaysSelectAsActiveMesh = true;
      writeMatrix(0, 0, -1000, 0, 1, 1, 0);
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
      mesh.thinInstanceCount = 0;
      mesh.setEnabled(false);
      const engine = scene.getEngine?.();
      if (engine?.onContextRestoredObservable && !restoreObserver) {
        restoreObserver = engine.onContextRestoredObservable.add(() => {
          if (disposed || !mesh || mesh.isDisposed()) return;
          mesh.thinInstanceBufferUpdated('matrix');
        });
      }
    }
    return {mesh, material};
  }

  function hideAll() {
    if (activeCount > 0 || mesh?.isEnabled(false)) {
      if (mesh && !mesh.isDisposed()) {
        mesh.thinInstanceCount = 0;
        mesh.setEnabled(false);
      }
      activeCount = 0;
    }
  }

  return {
    prepare(timeoutMs = 1500) {
      const shared = ensure();
      if (!shared) return Promise.resolve();
      const prevCount = shared.mesh.thinInstanceCount;
      const prevEnabled = shared.mesh.isEnabled(false);
      shared.mesh.thinInstanceCount = 1;
      let timer = null;
      return Promise.race([
        shared.material.forceCompilationAsync(shared.mesh, {useInstances: true}).catch(() => {}),
        new Promise(resolve => { timer = setTimeout(resolve, timeoutMs); timer.unref?.(); }),
      ]).finally(() => {
        if (timer !== null) clearTimeout(timer);
        if (!disposed && shared.mesh && !shared.mesh.isDisposed()) {
          shared.mesh.thinInstanceCount = prevCount;
          shared.mesh.setEnabled(prevEnabled);
        }
      });
    },
    update({player, playerVisible = true, horse, encounters, forEachNpc, sceneryRecords, lighting, terrain}) {
      if (disposed || scene.isDisposed || !lighting || !terrain) { hideAll(); return 0; }
      // Real-time shadows handle everything cleanly on Lv 0-5: stay completely off (0 draw calls).
      const realtimeOn = scene.shadowsEnabled !== false && lighting.shadowsActive !== false;
      if (realtimeOn) { hideAll(); return 0; }

      const shared = ensure();
      if (!shared) return 0;
      let used = 0;

      const emit = (x, y, z, rx, rz, yaw = 0) => {
        if (used >= MAX_INSTANCES || !Number.isFinite(x) || !Number.isFinite(z)) return;
        const groundY = typeof terrain.heightAt === 'function' ? terrain.heightAt(x, z) : (Number.isFinite(y) ? y : 0);
        const altitude = Number.isFinite(y) ? Math.max(0, y - groundY) : 0;
        const shrink = Math.max(0.45, 1 - altitude * 0.24);
        writeMatrix(used, x, groundY + SHADOW_LIFT, z, rx * shrink, rz * shrink, Number.isFinite(yaw) ? yaw : 0);
        used++;
      };

      const horseRoot = horse?.root ?? null;
      const horseVisible = !!horseRoot?.position && horseRoot.isEnabled?.() !== false;

      // 1. Player & mounted/approaching horse
      if (horse?.active && horseVisible) {
        const hp = horseRoot.position;
        emit(hp.x, hp.y, hp.z, 1.15, 1.85, horseRoot.rotation?.y ?? player?.rotation?.y ?? 0);
      } else {
        if (playerVisible && player?.position) {
          const p = player.position;
          emit(p.x, p.y, p.z, 0.66, 0.66, player.rotation?.y ?? 0);
        }
        if (horseVisible) {
          const hp = horseRoot.position;
          emit(hp.x, hp.y, hp.z, 1.15, 1.85, horseRoot.rotation?.y ?? 0);
        }
      }

      // 2. Active monsters & bosses
      if (encounters?.length) {
        for (let i = 0; i < encounters.length && used < MAX_INSTANCES; i++) {
          const foe = encounters[i];
          if (!foe?.active || foe.corpseGone || foe.renderVisible === false || foe.fogVisible === false || foe.actor?.isEnabled?.(false) === false) continue;
          const pos = foe.actor?.position;
          if (!pos) continue;
          const [rx, rz] = footprintForFoe(foe);
          emit(pos.x, pos.y, pos.z, rx, rz, foe.actor?.rotation?.y ?? 0);
        }
      }

      // 3. Village NPCs & wagon horse (zero-allocation callback)
      if (typeof forEachNpc === 'function' && used < MAX_INSTANCES) {
        forEachNpc((x, y, z, rx, rz, yaw) => emit(x, y, z, rx, rz, yaw));
      }

      // 4. Nearby major scenery footprints (trees, buildings, towers, landmarks) in the same 1 draw call
      if (sceneryRecords?.length && player?.position && used < MAX_INSTANCES) {
        const px = player.position._x ?? player.position.x ?? 0;
        const pz = player.position._z ?? player.position.z ?? 0;
        const rangeSq = 28 * 28;
        for (let i = 0; i < sceneryRecords.length && used < MAX_INSTANCES; i++) {
          const r = sceneryRecords[i];
          if (!r || r.authoredSuppressed === true || r.fogVisible === false || !r.min || !r.max) continue;
          const kind = r.placement?.kind ?? '';
          if (!SCENERY_KINDS.has(kind)) continue;
          const minX = r.min._x ?? r.min.x, maxX = r.max._x ?? r.max.x;
          const minZ = r.min._z ?? r.min.z, maxZ = r.max._z ?? r.max.z;
          const cx = (minX + maxX) * 0.5, cz = (minZ + maxZ) * 0.5;
          const dx = cx - px, dz = cz - pz;
          if (dx * dx + dz * dz > rangeSq) continue;
          const sx = (maxX - minX) * 0.5, sz = (maxZ - minZ) * 0.5;
          if (!(sx > 0.35 && sz > 0.35) || sx > 18 || sz > 18) continue;
          const scale = kind === 'tree' ? 0.68 : 0.92;
          emit(cx, terrain.heightAt?.(cx, cz) ?? 0, cz, Math.max(0.55, sx * scale), Math.max(0.55, sz * scale), 0);
        }
      }

      activeCount = used;
      if (used === 0) {
        shared.mesh.thinInstanceCount = 0;
        shared.mesh.setEnabled(false);
      } else {
        shared.mesh.thinInstanceCount = used;
        shared.mesh.thinInstanceBufferUpdated('matrix');
        if (!shared.mesh.isEnabled(false)) shared.mesh.setEnabled(true);
      }
      return used;
    },
    inspect() {
      return {activeCount, drawCalls: activeCount > 0 ? 1 : 0, capacity: MAX_INSTANCES, disposed};
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const engine = scene.getEngine?.();
      if (restoreObserver && engine?.onContextRestoredObservable) {
        engine.onContextRestoredObservable.remove(restoreObserver);
      }
      restoreObserver = null;
      activeCount = 0;
      if (mesh) { if (!mesh.isDisposed()) mesh.dispose(false, false); mesh = null; }
      if (material) { material.dispose(true, false); material = null; }
    },
  };
}
