import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fastOn, setFast} from '../src/fast-switch.js';
import {rikaClothOn, rikaClothStats} from '../src/v03/rika-cloth-fast.js';

test('rikacloth fast switch defaults on and can be toggled cleanly via setFast', () => {
 assert.equal(fastOn('rikacloth'), true);
 assert.equal(rikaClothOn(), true);
 assert.equal(setFast.counts.rikacloth, rikaClothStats);

 setFast('rikacloth', false);
 assert.equal(rikaClothOn(), false);

 setFast('rikacloth', true);
 assert.equal(rikaClothOn(), true);
});

test('rikacloth never throttles live idle breathing motion (threshold stays sub-millimetre <=0.0005)', () => {
 for (const rel of [
  '../src/v03/rika-new/page/src/fur-cape/index.js',
  '../src/v03/rika-new/page/skirt-fit.js',
  '../src/v03/rika-new/page/src/sheath-straps.js',
 ]) {
  const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
  const m = /diff<\.(\d+)/.exec(src);
  assert.ok(m, `${rel} keeps sub-pixel frozen skip guard`);
  assert.ok(Number('0.' + m[1]) <= 0.0005, `${rel} skip threshold ${'0.' + m[1]} must stay <=0.5mm so breathing is never stepped`);
 }
});
