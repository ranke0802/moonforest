import test from 'node:test';
import assert from 'node:assert/strict';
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
