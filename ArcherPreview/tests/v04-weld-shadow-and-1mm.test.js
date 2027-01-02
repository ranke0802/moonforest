import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { simplifierCoreReady, simplifyShape } from '../src/mesh-simplify-core.js';

const SRC = resolve(import.meta.dirname, '../src');

test('Speed 4B: simplifyShape with weld=true welds UV-split cylinder seams far tighter than unwelded while preserving distinct bone zones', async () => {
  await simplifierCoreReady();
  // 32-segment cylinder split into 32 separate UV panels (each panel has unshared boundary vertices).
  // Lower half uses bone 1, upper half uses bone 2.
  const segs = 32, rings = 8;
  const pos = [], nrm = [], uv = [], jnt = [], wgt = [], idx = [];
  const addVert = (s, r, u, bone) => {
    const a = (s / segs) * Math.PI * 2;
    const x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, y = (r / rings) * 2.0;
    const id = pos.length / 3;
    pos.push(x, y, z);
    nrm.push(Math.cos(a), 0, Math.sin(a));
    uv.push(u, r / rings);
    jnt.push(bone, 0, 0, 0);
    wgt.push(1, 0, 0, 0);
    return id;
  };
  for (let s = 0; s < segs; s++) {
    const colA = [], colB = [];
    for (let r = 0; r <= rings; r++) {
      const bone = r < rings / 2 ? 1 : 2;
      colA.push(addVert(s, r, s * 0.03, bone));
      colB.push(addVert((s + 1) % segs, r, s * 0.03 + 0.015, bone));
    }
    for (let r = 0; r < rings; r++) {
      idx.push(colA[r], colB[r], colA[r + 1], colB[r], colB[r + 1], colA[r + 1]);
    }
  }
  const shape = {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    uvs: Float32Array.from(uv),
    joints: Float32Array.from(jnt),
    weights: Float32Array.from(wgt),
    indices: Uint32Array.from(idx),
  };
  const unwelded = simplifyShape(shape, { error: 0.05, weld: false });
  const welded = simplifyShape(shape, { error: 0.05, weld: true });
  const unweldedTris = unwelded ? unwelded.length / 3 : idx.length / 3;
  assert.ok(welded, 'welded shadow simplification should reduce UV-split cylinder');
  assert.ok(welded.length / 3 < unweldedTris * 0.7, `welded (${welded.length / 3}) should drop well below unwelded (${unweldedTris})`);
  const bonesUsed = new Set();
  for (let i = 0; i < welded.length; i++) bonesUsed.add(shape.joints[welded[i] * 4]);
  assert.ok(bonesUsed.has(1) && bonesUsed.has(2), 'both bone zones preserved without merging across distinct skin weights');
});

test('Speed 4B: cast-lighter gates shadow welding with ?fast-weldshadow=0 and stage.js gates 1mm Rika tier with ?fast-heronet1mm=0', () => {
  const castLighter = readFileSync(resolve(SRC, 'v03/cast-lighter.js'), 'utf8');
  assert.match(castLighter, /fastOn\('weldshadow'\)/);
  assert.match(castLighter, /weld:weldShadow/);

  const stage = readFileSync(resolve(SRC, 'v03/rika-new/stage.js'), 'utf8');
  assert.match(stage, /fastOn\('heronet1mm'\)/);
  assert.match(stage, /\[\.\.\.HERO_NET\.errors,\.001\]/);
});
