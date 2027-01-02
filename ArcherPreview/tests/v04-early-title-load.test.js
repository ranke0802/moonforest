import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = resolve(import.meta.dirname, '../src');

test('Speed 5: earlytitle quantizes firstPlanKey, pre-warms title actor files after world-entered, and holds coverPreparation behind loading veil', () => {
  const main = readFileSync(resolve(SRC, 'main.js'), 'utf8');
  assert.match(main, /const firstPlanKey=\(\)=>fastOn\('earlytitle'\)\?/);
  assert.match(main, /loadMark\('load:world-entered'\);\r?\n\s*if\(world\.firstPicture&&fastOn\('earlytitle'\)\)world\.v03\?\.warmTitleActors\?\.\(\);/);

  const attract = readFileSync(resolve(SRC, 'v03/boot-attract.js'), 'utf8');
  assert.match(attract, /const releaseVeilCover = behindVeil && fastOn\('earlytitle'\) \? coverPreparation\(\) : null;/);
  assert.match(attract, /finally \{ releaseVeilCover\?\.\(\);/);
});
