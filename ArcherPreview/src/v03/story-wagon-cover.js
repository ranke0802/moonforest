// Opening ambush roadside bush cover controller extracted from story.js (R5, 2026-12-10).
// Handles cover spot search behind roadside firewood, instanced bush spawning, and camera-ray fade.
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {blocksView} from '../tree-occlusion.js';

const AMBUSH_BUSHES = Object.freeze([
 {dx: 0, df: .35, yaw: .4, scale: 1.15},
 {dx: 1.25, df: -.25, yaw: 2.1, scale: .95},
 {dx: -1.2, df: -.1, yaw: 4.0, scale: 1.05},
]);
const COVER_SEEN = .15;

export function createWagonCoverController({api, scene, getContent, heightAt, wolfSide}) {
 let coverNodes = [];
 const coverShadowCasters = [];
 const cover = [];
 const coverAim = {x: 0, y: 0, z: 0};
 let coverCheck = 0;
 let coverAt = null;
 let hideCache = null;

 function clearCover() {
  const shadows = api.world?.shadows;
  for (const mesh of coverShadowCasters) {
   try { shadows?.removeShadowCaster?.(mesh, false); } catch {}
  }
  coverShadowCasters.length = 0;
  for (const node of coverNodes) {
   try { node.dispose(false, false); } catch {}
  }
  coverNodes = [];
  cover.length = 0;
 }

 function updateCover(dt) {
  if (!cover.length) return;
  const camera = api.world?.camera, eye = camera?.globalPosition;
  if (!eye) return;
  coverCheck -= dt;
  if (coverCheck <= 0) {
   coverCheck = .1;
   const subject = scene.active ? scene.cameraFocus : null, player = api.getPlayer?.()?.position;
   if (subject) {
    coverAim.x = subject.x; coverAim.y = subject.y; coverAim.z = subject.z;
   } else if (player) {
    coverAim.x = player.x; coverAim.y = player.y + 1; coverAim.z = player.z;
   } else return;
   for (const bush of cover) {
    bush.target = blocksView(eye, coverAim, bush.min, bush.max, 0) ? COVER_SEEN : 1;
   }
  }
  const step = Math.min(dt, .1) * 4;
  for (const bush of cover) {
   if (bush.coverage === bush.target) continue;
   bush.coverage += Math.sign(bush.target - bush.coverage) * Math.min(step, Math.abs(bush.target - bush.coverage));
   for (const mesh of bush.meshes) mesh.instancedBuffers.treeCoverage = bush.coverage;
  }
 }

 function placeCover(hide) {
  clearCover();
  coverAt = hide;
  const bushes = (api.world?.villageRenderRecords ?? []).filter(row => row.placement?.asset === 'bush' && row.root && !row.root.isDisposed?.());
  const template = bushes.find(row => row.root.isEnabled()) ?? bushes[0];
  const bscene = api.world?.scene;
  if (!template || !bscene) return;
  template.root.computeWorldMatrix(true);
  const inverse = template.root.getWorldMatrix().clone().invert();
  const parts = [];
  for (const mesh of template.meshes ?? []) {
   const source = mesh.sourceMesh ?? null;
   if (!source || source.isDisposed?.()) continue;
   mesh.computeWorldMatrix(true);
   parts.push({source, local: mesh.getWorldMatrix().multiply(inverse)});
  }
  if (!parts.length) return;
  const unit = (template.root.scaling.x || 1) / (template.placement?.scale || 1);
  const nav = api.world?.navigation;
  const clear = (x, z) => { try { return nav?.free ? nav.free({x, z}, .9) : true; } catch { return true; } };
  for (const [i, bush] of AMBUSH_BUSHES.entries()) {
   try {
    const R = hide.coverR ?? hide.r, F = hide.coverF ?? hide.f;
    let x = hide.x + bush.dx * R.x + bush.df * F.x, z = hide.z + bush.dx * R.z + bush.df * F.z;
    if (!clear(x, z)) {
     search: for (const back of [.5, 1, 1.5, 2]) {
      for (const side of [0, .7, -.7]) {
       const cx = x + F.x * back + R.x * side, cz = z + F.z * back + R.z * side;
       if (clear(cx, cz)) { x = cx; z = cz; break search; }
      }
     }
    }
    const root = new TransformNode('v03-ambush-bush-' + i, bscene);
    root.position.set(x, heightAt(x, z) - .05, z);
    root.rotation.y = bush.yaw;
    root.scaling.setAll(bush.scale * unit);
    const meshes = [];
    const shadows = api.world?.shadows;
    for (const part of parts) {
     const instance = part.source.createInstance('v03-ambush-bush-' + i + '-' + part.source.name);
     if (part.source.instancedBuffers) {
      for (const key of Object.keys(part.source.instancedBuffers)) {
       instance.instancedBuffers[key] = key === 'treeCoverage' ? 1 : part.source.instancedBuffers[key];
      }
     }
     instance.parent = root;
     part.local.decompose(instance.scaling, instance.rotationQuaternion ??= new Quaternion(), instance.position);
     instance.isPickable = false;
     if (shadows?.addShadowCaster) {
      shadows.addShadowCaster(instance, false);
      coverShadowCasters.push(instance);
     }
     meshes.push(instance);
    }
    root.computeWorldMatrix(true);
    for (const node of root.getDescendants()) { node.computeWorldMatrix?.(true); node.freezeWorldMatrix?.(); }
    root.freezeWorldMatrix();
    coverNodes.push(root);
    const min = {x: Infinity, y: Infinity, z: Infinity}, max = {x: -Infinity, y: -Infinity, z: -Infinity};
    for (const mesh of meshes) {
     const box = mesh.getBoundingInfo().boundingBox;
     for (const k of ['x', 'y', 'z']) {
      min[k] = Math.min(min[k], box.minimumWorld[k]);
      max[k] = Math.max(max[k], box.maximumWorld[k]);
     }
    }
    if (meshes.length && Number.isFinite(min.x)) cover.push({meshes, min, max, coverage: 1, target: 1});
   } catch (error) { console.warn('[MoonForest 0.4] ambush cover', error); break; }
  }
 }

 function ambushHide(id) {
  const content = getContent();
  const prop = (content.PROPS ?? []).find(row => row.asset === 'covered-wagon' && row.map === id);
  if (!prop) return null;
  if (hideCache?.map === id) return hideCache.spot;
  const nav = api.world?.navigation;
  const free = (x, z, radius) => { try { return nav?.free ? nav.free({x, z}, radius) : true; } catch { return true; } };
  const yaw = prop.yaw ?? 0, f = {x: Math.sin(yaw), z: Math.cos(yaw)}, r = {x: Math.cos(yaw), z: -Math.sin(yaw)};
  const H = {x: prop.x + f.x * 3.55, z: prop.z + f.z * 3.55};
  const charge = {x: H.x + r.x * wolfSide * 4.2, z: H.z + r.z * wolfSide * 4.2};
  const driver = (content.NPCS ?? []).find(npc => npc.id === 'driver' && npc.map === id);
  const from = driver ? {x: driver.x, z: driver.z} : {x: prop.x, z: prop.z};
  let wood = null, best = 26 * 26;
  for (const row of api.world?.villageRenderRecords ?? []) {
   const p = row.placement;
   if (p?.asset !== 'firewood') continue;
   const dx = p.x - prop.x, dz = p.z - prop.z, d = dx * dx + dz * dz;
   if (d < best) { best = d; wood = p; }
  }
  let spot = null;
  if (wood) {
   const dx = wood.x - from.x, dz = wood.z - from.z, length = Math.hypot(dx, dz) || 1, ux = dx / length, uz = dz / length, px = -uz, pz = ux;
   const a = {x: wood.x + px * 2.3, z: wood.z + pz * 2.3}, b = {x: wood.x - px * 2.3, z: wood.z - pz * 2.3};
   const out = Math.hypot(a.x - H.x, a.z - H.z) < Math.hypot(b.x - H.x, b.z - H.z) ? a : b;
   for (const back of [2.3, 2.7, 1.9, 3.1]) {
    const x = wood.x + ux * back, z = wood.z + uz * back;
    if (free(x, z, .9)) { spot = {x, z, f, r, charge, out, coverF: {x: ux, z: uz}, coverR: {x: px, z: pz}}; break; }
   }
   if (spot) { hideCache = {map: id, spot}; return spot; }
  }
  search: for (const ahead of [10, 12, 8, 14]) {
   for (const side of [10, 9, 11, 8, 12, 7]) {
    const x = prop.x + f.x * ahead + r.x * wolfSide * side, z = prop.z + f.z * ahead + r.z * wolfSide * side;
    if (!free(x, z, 1.6)) continue;
    const dx = charge.x - x, dz = charge.z - z, length = Math.hypot(dx, dz);
    let clear = true;
    for (let d = .5; d < length; d += .5) if (!free(x + dx * d / length, z + dz * d / length, .55)) { clear = false; break; }
    if (clear) { spot = {x, z, f, r, charge}; break search; }
   }
  }
  return spot;
 }

 return {
  clearCover,
  updateCover,
  placeCover,
  ambushHide,
  get coverAt() { return coverAt; },
 };
}
