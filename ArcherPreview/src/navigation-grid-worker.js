// Off-thread route-grid builder for VillageNavigation (R3).
// Runs the exact same VillageNavigation.buildRouteGrid() logic with zero @babylonjs/core
// dependency and returns compact bitset + edge-mask typed arrays as transferables.
import {linksOf} from './navigation.js';
import {VillageNavigation} from './village-navigation.js';
import {ARENA_RADIUS,setEnemyTravelRule,setWorldCharacter} from './world-limits.js';
import {VILLAGE_EXIT_LIMIT,villageTravelLimit} from './village-ground-layout.js';

function encodeGrid(nodes, radius, limit) {
  const step = limit > 12 ? .75 : .5;
  const n = Math.floor(limit * 2 / step) + 1;
  const links = linksOf(nodes);
  if (nodes.length !== n * n || n < 3 || !links || links.n !== n || links.step !== step || links.mask.length !== nodes.length) return null;
  const free = new Uint8Array(Math.ceil(nodes.length / 8));
  const edges = links.mask.slice();
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].free) free[i >> 3] |= 1 << (i & 7);
    else if (edges[i]) return null;
  }
  return {radius, limit, step, n, free, edges, bytes: free.byteLength + edges.byteLength};
}

globalThis.onmessage = event => {
  const {id, character, obstacles, radii, limits, fastRouteGrids, sharedRouteGrids, villageExitCorridor} = event.data || {};
  try {
    if (character) setWorldCharacter(character);
    if (villageExitCorridor) {
      setEnemyTravelRule({
        limit: (position, normal) => villageTravelLimit(position, normal + .5) - .5,
        outside: (point, limit) => limit > ARENA_RADIUS && Math.hypot(point.x, point.z) > ARENA_RADIUS && villageTravelLimit(point, 0) === 0,
        warmLimits: () => [VILLAGE_EXIT_LIMIT - .5],
      });
    } else {
      setEnemyTravelRule(null);
    }
    const nav = new VillageNavigation(obstacles || []);
    nav.fastRouteGrids = !!fastRouteGrids;
    nav.sharedRouteGrids = sharedRouteGrids !== false;
    const grids = [];
    const transfer = [];
    for (const limit of limits || []) {
      for (const radius of radii || []) {
        const nodes = nav.grid(radius, limit);
        const encoded = encodeGrid(nodes, radius, limit);
        if (!encoded) throw new Error('Route grid encoding mismatch');
        grids.push(encoded);
        transfer.push(encoded.free.buffer, encoded.edges.buffer);
      }
    }
    globalThis.postMessage({id, ok: true, grids}, transfer);
  } catch (error) {
    globalThis.postMessage({id, ok: false, error: error?.message ?? String(error)});
  }
};
