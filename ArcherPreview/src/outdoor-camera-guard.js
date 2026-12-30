import {Vector3} from '@babylonjs/core';
import {CAMERA_LOWER_BETA, upwardFocusLift} from './camera-pitch.js';
import {playerDimensions} from './player-dimensions.js';

export const OUTDOOR_CAMERA_PADDING = .52;
export const OUTDOOR_MAX_BETA_LIFT = .46;
const NEIGHBOR_OFFSET = .28;
const MIN_OUTDOOR_RADIUS = .9;

// Sample center + 4 tight neighbor offsets so steep hill crests next to the eye
// never poke through the camera near plane. Pure O(1) heightfield lookups, 0 alloc.
export function outdoorTerrainBlocked(terrain, x, y, z, padding = OUTDOOR_CAMERA_PADDING) {
  if (!terrain?.heightAt) return false;
  let maxH = terrain.heightAt(x, z);
  const h1 = terrain.heightAt(x + NEIGHBOR_OFFSET, z);
  const h2 = terrain.heightAt(x - NEIGHBOR_OFFSET, z);
  const h3 = terrain.heightAt(x, z + NEIGHBOR_OFFSET);
  const h4 = terrain.heightAt(x, z - NEIGHBOR_OFFSET);
  if (h1 > maxH) maxH = h1;
  if (h2 > maxH) maxH = h2;
  if (h3 > maxH) maxH = h3;
  if (h4 > maxH) maxH = h4;
  // The stream one can wade through (0.4, look/water-part.js): the eye stays over its surface, not only over its bed.
  const water = terrain.waterAt?.(x, z);
  if (water > maxH) maxH = water;
  return Number.isFinite(maxH) && maxH + padding >= y;
}

export function outdoorSafeCameraRadius(
  terrain,
  base,
  alpha,
  beta,
  requested,
  {padding = OUTDOOR_CAMERA_PADDING, step = .4, minimum = MIN_OUTDOOR_RADIUS, bodyScale = 1, upward = true} = {},
) {
  const cos = Math.cos(beta), sin = Math.sin(beta);
  const dx = Math.cos(alpha) * sin, dz = Math.sin(alpha) * sin;
  const blocked = r => {
    const lift = upward ? Math.max(0, -.35 * bodyScale - r * cos) : 0;
    return outdoorTerrainBlocked(terrain, base.x + dx * r, base.y + lift + cos * r, base.z + dz * r, padding);
  };
  let safe = Math.min(minimum, requested);
  if (blocked(safe)) return safe;
  for (let r = Math.min(safe + step, requested); r <= requested;) {
    if (blocked(r)) {
      let end = r;
      for (let i = 0; i < 8; i++) {
        const mid = (safe + end) * .5;
        if (blocked(mid)) end = mid;
        else safe = mid;
      }
      return safe;
    }
    safe = r;
    if (r === requested) break;
    r = Math.min(r + step, requested);
  }
  return safe;
}

// Hybrid outdoor slope guard:
// 1) Fast path: if the requested orbit ray clears terrain, return untouched.
// 2) Gentle slope: softly lift eye (decrease beta up to OUTDOOR_MAX_BETA_LIFT) to keep
//    the player's full camera radius without nauseating sudden zoom-ins.
// 3) Steep slope / cliff: pull radius inward to the exact safe terrain clearance.
export function outdoorReadableCamera(terrain, base, alpha, beta, requested, options = {}) {
  const baseRadius = outdoorSafeCameraRadius(terrain, base, alpha, beta, requested, options);
  if (baseRadius >= requested - .01) {
    return {radius: requested, beta, baselineRadius: requested, reason: 'requested'};
  }
  const maxLift = Number.isFinite(options.maxBetaLift) ? options.maxBetaLift : OUTDOOR_MAX_BETA_LIFT;
  const minBeta = Math.max(CAMERA_LOWER_BETA, beta - maxLift);
  let bestBeta = beta, bestRadius = baseRadius;
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const candidate = beta - (beta - minBeta) * (i / steps);
    const safe = outdoorSafeCameraRadius(terrain, base, alpha, candidate, requested, options);
    if (safe >= requested - .01) {
      // Refine minimal beta lift that still clears the full requested radius (4 binary steps).
      let lo = i === 1 ? beta : beta - (beta - minBeta) * ((i - 1) / steps);
      let hi = candidate;
      for (let k = 0; k < 4; k++) {
        const mid = (lo + hi) * .5;
        if (outdoorSafeCameraRadius(terrain, base, alpha, mid, requested, options) >= requested - .01) hi = mid;
        else lo = mid;
      }
      return {radius: requested, beta: hi, baselineRadius: baseRadius, reason: 'slope-lift'};
    }
    if (safe > bestRadius + .12) {
      bestRadius = safe;
      bestBeta = candidate;
    }
  }
  return {
    radius: bestRadius,
    beta: bestBeta,
    baselineRadius: baseRadius,
    reason: bestBeta < beta - 1e-4 ? 'slope-hybrid' : 'slope-pull',
  };
}

// 0.3 outdoor terrain camera guard mirroring CaveCameraGuard's beginFrame/endFrame lifecycle:
// prevents camera eyes from clipping under hills/slopes without mutating the player's
// stored zoom or pitch preferences.
export class OutdoorCameraGuard {
  constructor(world) {
    this.world = world;
    this.base = new Vector3();
    this.savedTarget = new Vector3();
    this.renderTarget = new Vector3();
    this.lastKey = new Float64Array(6).fill(NaN);
    this.lastTerrain = null;
    this.framing = null;
    this.applied = false;
    this.ready = false;
    this.effectiveRadius = Infinity;
    this.pitchCorrection = 0;
    this.dt = 0;
    this.exact = false;
    this.bodyScale = null;
    this.disposed = false;
    this.sceneDispose = world.scene?.onDisposeObservable?.addOnce(() => this.dispose()) ?? null;
  }

  follow(baseFocus, dt = 0, {exact = false, bodyScale = null} = {}) {
    if (!baseFocus) return;
    this.base.copyFrom(baseFocus);
    this.dt = Math.max(0, Math.min(.1, dt));
    this.exact = exact === true;
    this.bodyScale = Number.isFinite(bodyScale) && bodyScale > 0 ? bodyScale : null;
    this.ready = true;
  }

  beginFrame() {
    this.endFrame();
    const {world} = this, camera = world.camera;
    if (
      this.disposed || !this.ready || !camera || !world.gameplayV03 || world.cave ||
      world.villageOverview || world.elenaDomainActive || this.exact ||
      !world.terrain?.heightAt || camera.metadata?.moonforestFirstPerson
    ) {
      this.effectiveRadius = Infinity;
      this.pitchCorrection = 0;
      this.framing = null;
      this.lastKey.fill(NaN);
      return false;
    }
    camera.update();
    this.savedRadius = camera.radius;
    this.savedBeta = camera.beta;
    this.savedTarget.copyFrom(camera.target);

    this.base.x = camera.target.x;
    this.base.z = camera.target.z;
    const pivotFloor = world.terrain.heightAt(this.base.x, this.base.z) + .35;
    if (Number.isFinite(pivotFloor) && this.base.y < pivotFloor) this.base.y = pivotFloor;

    const bodyScale = this.bodyScale ?? playerDimensions(world.playerActor ?? null).ratio;
    const key = this.lastKey;
    if (
      this.lastTerrain !== world.terrain ||
      this.base.x !== key[0] || this.base.y !== key[1] || this.base.z !== key[2] ||
      camera.alpha !== key[3] || camera.beta !== key[4] || this.savedRadius !== key[5]
    ) {
      this.framing = outdoorReadableCamera(
        world.terrain, this.base, camera.alpha, camera.beta, this.savedRadius, {bodyScale, upward: true},
      );
      key[0] = this.base.x; key[1] = this.base.y; key[2] = this.base.z;
      key[3] = camera.alpha; key[4] = camera.beta; key[5] = this.savedRadius;
      this.lastTerrain = world.terrain;
    }

    const targetCorrection = this.framing.beta - this.savedBeta;
    const ease = 1 - Math.exp(-this.dt * 9);
    // Lift immediately when entering a slope (zero 1-frame ground clip); ease back smoothly when leaving.
    if (targetCorrection < this.pitchCorrection) {
      this.pitchCorrection = targetCorrection;
    } else {
      this.pitchCorrection += (targetCorrection - this.pitchCorrection) * ease;
      if (Math.abs(this.pitchCorrection - targetCorrection) < .001) this.pitchCorrection = targetCorrection;
    }

    const nextBeta = Math.max(CAMERA_LOWER_BETA, this.savedBeta + this.pitchCorrection);
    const allowed = Math.abs(nextBeta - this.framing.beta) < 1e-4
      ? this.framing.radius
      : outdoorSafeCameraRadius(world.terrain, this.base, camera.alpha, nextBeta, this.savedRadius, {bodyScale, upward: true});

    if (!Number.isFinite(this.effectiveRadius) || allowed < this.effectiveRadius) {
      this.effectiveRadius = allowed;
    } else {
      this.effectiveRadius += (allowed - this.effectiveRadius) * ease;
      if (this.savedRadius - this.effectiveRadius < .005 && allowed >= this.savedRadius - .005) {
        this.effectiveRadius = this.savedRadius;
      }
    }
    const nextRadius = Math.min(this.savedRadius, this.effectiveRadius);

    if (Math.abs(nextBeta - this.savedBeta) < 1e-4 && this.savedRadius - nextRadius < 1e-3) {
      return false;
    }

    camera.beta = nextBeta;
    camera.radius = nextRadius;
    this.renderTarget.copyFrom(this.base);
    this.renderTarget.y += upwardFocusLift(camera, true, bodyScale);
    camera.setTarget(this.renderTarget, false, false, true);
    camera.getViewMatrix(true);
    world.scene?.updateTransformMatrix?.(true);
    this.applied = true;
    return true;
  }

  endFrame() {
    if (!this.applied) return;
    const camera = this.world?.camera;
    this.applied = false;
    if (!camera) return;
    camera.radius = this.savedRadius;
    camera.beta = this.savedBeta;
    camera.setTarget(this.savedTarget, false, false, true);
  }

  inspect() {
    return {
      active: !this.disposed && !!this.world?.gameplayV03 && !this.world?.cave,
      applied: this.applied,
      effectiveRadius: Number.isFinite(this.effectiveRadius) ? +this.effectiveRadius.toFixed(2) : null,
      pitchCorrection: +this.pitchCorrection.toFixed(3),
      reason: this.framing?.reason ?? null,
    };
  }

  dispose() {
    if (this.disposed) return;
    this.endFrame();
    this.disposed = true;
    this.ready = false;
    this.framing = null;
    this.lastTerrain = null;
    if (this.sceneDispose) {
      this.world.scene?.onDisposeObservable?.remove(this.sceneDispose);
      this.sceneDispose = null;
    }
  }
}
