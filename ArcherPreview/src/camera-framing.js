// Third-person lower-half framing with true screen-center zoom for MoonForest 0.4.
//
// Applies a view-space vertical offset via ArcRotateCamera.targetScreenOffset.y
// using delta updates (like v03/combat-feel.js camera kick) so world camera.target,
// camera guards, portrait rendering and impact kicks stay independent and exact.
//
// Key optical invariant:
//   offsetY = -(yCenter - focusHeight) * sin(beta)
// Because offsetY is independent of camera.radius, the world point at height
// `yCenter` (headHeight + centerAboveHead * bodyScale) stays locked at EXACT screen
// center (NDC y = 0, 50% vertical) across EVERY zoom level and EVERY pitch angle.
// Zooming in/out therefore magnifies strictly around the screen center rather than
// drifting toward the character's head, while placing the warrior's full body cleanly
// in the lower half of the screen at normal and zoomed-out distances.
// Near by (state.close, 0..1: "upper body when zoomed in", camera-follow.js) the offset fades out: a close picture is of her upper body, not of
// the ground before her (user 2026-12-29).
// Zero per-frame heap allocation.

export const LOWER_FRAMING = Object.freeze({
  centerAboveHead: 0.40,  // World height above character head pinned to exact screen center (m at scale 1.0)
  blendRate: 12,          // Active transition ease rate (1/s); pitch tracking is immediate
});

/**
 * Compute exact view-space targetScreenOffset.y (in world meters) that pins
 * `yCenter = headHeight + centerAboveHead * bodyScale` at exact screen center (50%)
 * regardless of zoom radius or pitch angle.
 */
export function computeLowerFramingOffset(
  radius,
  beta,
  fov,
  focusHeight,
  headHeight,
  bodyScale = 1,
  config = LOWER_FRAMING,
) {
  if (!(radius > 0) || !Number.isFinite(radius) || !Number.isFinite(beta) || !(fov > 0) || !Number.isFinite(fov)) {
    return 0;
  }
  const scale = Number.isFinite(bodyScale) && bodyScale > 0 ? bodyScale : 1;
  const focusH = Number.isFinite(focusHeight) && focusHeight > 0 ? focusHeight : 1.35;
  const headH = Number.isFinite(headHeight) && headHeight > 0 ? headHeight : 1.60;
  const yCenter = headH + config.centerAboveHead * scale;
  const liftDelta = Math.max(0, yCenter - focusH);
  return -liftDelta * Math.sin(beta);
}

export function createLowerFraming(config = LOWER_FRAMING) {
  let appliedY = 0;
  let weight = 0;
  let activeCamera = null;
  let wasActive = false;

  function applyDelta(camera, nextY, scene) {
    const offset = camera?.targetScreenOffset;
    if (!offset) {
      appliedY = 0;
      activeCamera = null;
      return false;
    }
    if (activeCamera && activeCamera !== camera) {
      const prevOffset = activeCamera.targetScreenOffset;
      if (prevOffset && appliedY) prevOffset.y -= appliedY;
      appliedY = 0;
    }
    activeCamera = camera;
    const delta = nextY - appliedY;
    if (Math.abs(delta) <= 1e-6) return false;
    offset.y += delta;
    appliedY = nextY;
    camera.getViewMatrix?.(true);
    scene?.updateTransformMatrix?.(true);
    return true;
  }

  return {
    get appliedY() { return appliedY; },
    get weight() { return weight; },
    get active() { return wasActive; },

    reset(camera = activeCamera, scene = null) {
      weight = 0;
      wasActive = false;
      return applyDelta(camera ?? activeCamera, 0, scene);
    },

    update(camera, state, dt = 0) {
      if (!camera || !state?.active) {
        weight = 0;
        wasActive = false;
        return applyDelta(camera ?? activeCamera, 0, state?.scene ?? null);
      }

      const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
      if (state.snap || (!wasActive && safeDt === 0)) {
        weight = 1;
      } else if (weight < 1) {
        weight += (1 - weight) * (1 - Math.exp(-config.blendRate * safeDt));
        if (1 - weight < 0.002) weight = 1;
      }
      wasActive = true;

      const raw = computeLowerFramingOffset(
        camera.radius,
        camera.beta,
        camera.fov,
        state.focusHeight,
        state.headHeight,
        state.bodyScale ?? 1,
        config,
      );
      return applyDelta(camera, raw * weight * (1 - Math.max(0, Math.min(1, state.close ?? 0))), state.scene ?? null);
    },

    inspect() {
      return { active: wasActive, weight: +weight.toFixed(3), appliedY: +appliedY.toFixed(4) };
    },
  };
}
