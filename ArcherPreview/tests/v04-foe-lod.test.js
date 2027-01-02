import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { releaseDormantEncounter } from '../src/dormant-encounter-pool.js';

const SRC = resolve(import.meta.dirname, '../src');

test('Speed 4A: BossEncounter wires cast-lighter under ?fast-foelod=0, keeps Elena intact, and syncs flash/fade', () => {
  const code = readFileSync(resolve(SRC, 'boss-encounter.js'), 'utf8');
  assert.match(code, /import \{ figureHeight, lightenCast \} from '\.\/v03\/cast-lighter\.js';/);
  assert.match(code, /fastOn\('foelod'\)/);
  assert.match(code, /this\.kind!=='elena'/);
  assert.match(code, /this\.lighter=lightenCast\(/);
  assert.match(code, /cull:false/);
  assert.match(code, /syncLighterFlash\(\)/);
  assert.match(code, /this\.lighter\?\.near\(flashing\)/);
  assert.match(code, /this\.lighter\?\.entire\(true\)/);
  assert.match(code, /this\.lighter\?\.entire\(false\)/);
});

test('Speed 4A: releaseDormantEncounter disposes enemy.lighter before disposing actor and meshes', () => {
  const order = [];
  const mesh = { isDisposed: () => false, dispose() { order.push('mesh'); } };
  const enemy = {
    assetPrepared: true,
    active: false,
    loading: false,
    hiddenPreparationPending: false,
    actor: { isEnabled: () => false, dispose() { order.push('actor'); } },
    asset: { meshes: [mesh], animationGroups: [], transformNodes: [], skeletons: [] },
    setShadowCasting() { order.push('shadows'); },
    lighter: { dispose() { order.push('lighter'); } },
  };
  const released = releaseDormantEncounter(enemy, {});
  assert.equal(released, true);
  assert.equal(enemy.lighter, null);
  assert.deepEqual(order, ['shadows', 'lighter', 'actor', 'mesh']);
});

test('Speed 4A: wagon-horse and wagon-model wire cast-lighter under ?fast-foelod=0 and receive world from callers', () => {
  const horse = readFileSync(resolve(SRC, 'v03/wagon-horse.js'), 'utf8');
  assert.match(horse, /lightenCast/);
  assert.match(horse, /fastOn\('foelod'\)/);
  assert.match(horse, /lighter\?\.entire\(value<1\)/);
  assert.match(horse, /lighter\?\.dispose\(\)/);

  const wagon = readFileSync(resolve(SRC, 'v03/wagon-model.js'), 'utf8');
  assert.match(wagon, /lightenCast/);
  assert.match(wagon, /fastOn\('foelod'\)/);
  assert.match(wagon, /lighter\?\.dispose\(\)/);

  const story = readFileSync(resolve(SRC, 'v03/story.js'), 'utf8');
  assert.match(story, /const options=\{scene,world:api\.world,wagon,signal/);

  const riding = readFileSync(resolve(SRC, 'v03/riding-horse.js'), 'utf8');
  assert.equal((riding.match(/makeHorse\(\{scene:world\.scene,world,shadows:world\.shadows/g) || []).length, 2);
});
