// Shared dynamic navigation layer composer for MoonForest 0.3 Witch Cave.
// Prevents cave-gate.js and cave-dungeon.js from overwriting each other's
// world.navigation wrapper every frame (which previously rebuilt A* route grids
// 120 times/sec while inside the cave).
import { createAuthoredPlacementNavigation } from '../authored-placement-navigation.js';

const states = new WeakMap();

function getState(world) {
  let st = states.get(world);
  if (!st) {
    st = { base: null, ours: null, layers: new Map(), serial: 0 };
    states.set(world, st);
  }
  return st;
}

function rebuild(world, st) {
  const base = st.base?.deref();
  if (!base) return;
  if (st.layers.size === 0) {
    if (st.ours?.deref() && world.navigation === st.ours.deref()) {
      world.navigation = base;
    }
    st.ours = null;
    return;
  }
  const combinedObstacles = [];
  const combinedRemoved = [];
  for (const layer of st.layers.values()) {
    if (layer.obstacles?.length) combinedObstacles.push(...layer.obstacles);
    if (layer.removedIds?.length) combinedRemoved.push(...layer.removedIds);
  }
  const next = createAuthoredPlacementNavigation(
    base,
    combinedObstacles,
    `v03-cave-nav-${++st.serial}`,
    { removedIds: combinedRemoved },
  );
  world.navigation = next;
  st.ours = new WeakRef(next);
}

// Register or update one named dynamic obstacle layer on world.navigation.
// Rebuilds only when the layer's revision changes OR an external wrapper (e.g.
// destruction-world / map reload) replaces world.navigation.
export function syncCaveNavLayer(world, layerId, { key, obstacles = [], removedIds = [] }) {
  const nav = world?.navigation;
  if (!nav) return false;
  const st = getState(world);
  const ours = st.ours?.deref();
  let externalChanged = false;
  if (nav !== ours) {
    st.base = new WeakRef(nav);
    st.ours = null;
    externalChanged = true;
  }
  const prev = st.layers.get(layerId);
  if (!externalChanged && prev && prev.key === key) return false;
  st.layers.set(layerId, { key, obstacles, removedIds });
  rebuild(world, st);
  return true;
}

export function releaseCaveNavLayer(world, layerId) {
  if (!world) return;
  const st = states.get(world);
  if (!st || !st.layers.has(layerId)) return;
  st.layers.delete(layerId);
  const nav = world.navigation;
  const ours = st.ours?.deref();
  if (nav && nav === ours) {
    rebuild(world, st);
  } else if (st.layers.size === 0) {
    st.ours = null;
    st.base = null;
  }
}
