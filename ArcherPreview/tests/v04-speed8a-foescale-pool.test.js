import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setFast} from '../src/fast-switch.js';

test('Speed 8A: mesh-simplify uses a bounded parallel worker pool (?fast-simppool=0) with idle shutdown and falls back cleanly', async t => {
  const created = [];
  const origWorker = globalThis.Worker;
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  class FakeWorker {
    constructor(url) {
      this.url = url;
      this.terminated = false;
      this.jobs = 0;
      created.push(this);
    }
    postMessage(msg) {
      this.jobs++;
      setTimeout(() => {
        if (!this.terminated) this.onmessage?.({data: {id: msg.id, lists: [new Uint32Array([0, 1, 2])]}});
      }, 15);
    }
    terminate() { this.terminated = true; }
  }
  globalThis.Worker = FakeWorker;
  Object.defineProperty(globalThis, 'navigator', {value: {hardwareConcurrency: 8}, configurable: true});
  t.after(() => {
    setFast('simppool', true);
    if (origWorker === undefined) delete globalThis.Worker; else globalThis.Worker = origWorker;
    if (origNav) Object.defineProperty(globalThis, 'navigator', origNav); else delete globalThis.navigator;
  });

  const {fewerTriangles} = await import('../src/mesh-simplify.js');
  const pos = new Float32Array([0,0,0, 1,0,0, 0,1,0]);
  const idx = new Uint32Array([0,1,2]);
  const res = await Promise.all([
    fewerTriangles(pos, null, null, idx, [{error: 0.01}]),
    fewerTriangles(pos, null, null, idx, [{error: 0.01}]),
    fewerTriangles(pos, null, null, idx, [{error: 0.01}]),
    fewerTriangles(pos, null, null, idx, [{error: 0.01}]),
  ]);
  assert.equal(res.length, 4);
  assert.equal(created.length, 3, 'bounded pool spawns up to 3 concurrent workers for 4 parallel jobs');
  assert.ok(created.every(w => w.jobs >= 1), 'work balanced across all pool workers');

  // Switch off (?fast-simppool=0): new jobs terminate on idle instead of keeping pool warm.
  setFast('simppool', false);
  await fewerTriangles(pos, null, null, idx, [{error: 0.01}]);
  assert.ok(created.some(w => w.terminated), 'single-worker mode terminates worker when idle');
  for (const w of created) w.terminate();
});

test('Speed 8A: boss-encounter computes bind-pose world height (?fast-foescale=0) instead of pose-inflated bounding box and buckets cache keys', () => {
  const src = readFileSync(new URL('../src/boss-encounter.js', import.meta.url), 'utf8');
  assert.match(src, /fastOn\('foescale'\)/, 'boss-encounter gates bind-pose height with ?fast-foescale=0');
  assert.match(src, /Math\.cbrt\(Math\.abs\(bodies\[0\]\.computeWorldMatrix\(true\)\.determinant\(\)\)\)/, 'derives true world scale from bind-pose matrix determinant');
  assert.match(src, /Math\.round\(h\*10\)\*10/, 'buckets monster cache key height to 10cm so same-species packs share simplified LODs');
});
