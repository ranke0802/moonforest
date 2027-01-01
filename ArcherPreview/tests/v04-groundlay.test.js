import test from 'node:test';
import assert from 'node:assert/strict';
import {fastOn, setFast} from '../src/fast-switch.js';
import {groundLayOn, groundLayStats} from '../src/v03/look/ground-lay-fast.js';

test('groundlay fast switch defaults on and can be toggled cleanly via setFast', () => {
 assert.equal(fastOn('groundlay'), true);
 assert.equal(groundLayOn(), true);
 assert.equal(setFast.counts.groundlay, groundLayStats);

 setFast('groundlay', false);
 assert.equal(groundLayOn(), false);

 setFast('groundlay', true);
 assert.equal(groundLayOn(), true);
});
