// Menu stability regression guard (2027-01-03):
// 1. Title attract battle never flashes Rika or the wolf with white renderOverlay (s23-0102d2-01.jpg).
// 2. First-picture deferred story wagon flush does not strip look-ground back to legacy forest-floor-material.
// 3. Post-menu askRestOfMap skips already-drawn meshes so live background props do not swap shader Effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Color3,Mesh,NullEngine,PBRMaterial,Scene} from '@babylonjs/core';
import {BossEncounter} from '../src/boss-encounter.js';

const src = rel => readFileSync(new URL('../src/' + rel, import.meta.url), 'utf8');

test('BossEncounter suppresses white renderOverlay hit flash during titleFight and restores it in live play', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const mesh = new Mesh('alpha-wolf-body', scene);
    mesh.material = new PBRMaterial('wolf-mat', scene);
    mesh.overlayColor = Color3.White();
    mesh.overlayAlpha = 0;
    mesh.renderOverlay = false;

    const fake = Object.create(BossEncounter.prototype);
    fake.world = {gameplayV03: true, v03: {titleFight: true}};
    fake.brain = {flash: 0.45, flashDuration: 0.45};
    fake._flashTint = null;
    fake.asset = {meshes: [mesh]};
    fake.lighter = null;
    fake._lighterNear = false;

    // During title attract: triggerFlash and _syncHitFlash must force flash=0 & renderOverlay=false.
    fake.triggerFlash(0.45);
    assert.equal(fake.brain.flash, 0, 'titleFight must zero brain.flash');
    assert.equal(mesh.renderOverlay, false, 'titleFight must never turn on wolf white renderOverlay');

    fake.brain.flash = 0.45;
    fake._syncHitFlash();
    assert.equal(fake.brain.flash, 0);
    assert.equal(mesh.renderOverlay, false);

    // During real play: hit flash still activates normally.
    fake.world.v03.titleFight = false;
    fake.triggerFlash(0.45);
    assert.ok(fake.brain.flash > 0);
    assert.equal(mesh.renderOverlay, true, 'live gameplay hit flash must remain active');
    assert.ok(mesh.overlayAlpha > 0.5);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('main.js suppresses player white flash on titleFight and drawnReady/askRestOfMap preserve instancing on LODs', () => {
  const main = src('main.js');
  assert.match(main, /if\s*\(\s*world\.v03\?\.titleFight\s*\)\s*\{\s*boss\.playerReaction\.flashRemaining\s*=\s*0;[^}]*applyHitFlash\(container\.meshes,\s*0\)/);
  assert.match(main, /alreadyDrawn\s*=\s*mesh\s*=>/);
  assert.match(main, /function\s+drawnReady\(mesh,\s*forceInstances\s*=\s*null,\s*seen\s*=\s*null\)/);
  assert.match(main, /nextSeen\.has\(lm\)/);
  assert.match(main, /instancedLods\.has\(mesh\)\s*\?\s*true\s*:\s*null/);
  assert.match(main, /drawable\(mesh\)\s*&&\s*!alreadyDrawn\(mesh\)\s*&&\s*!drawnReady\(mesh,/);
});

test('authored-placement-runtime publishes full placementOverlay upfront and ground-part swaps atomically without stripping', () => {
  const runtime = src('authored-placement-runtime.js');
  assert.match(runtime, /const\s+publishedOverlay\s*=\s*deferFull\s*\?\s*clone\(deferFull\)\s*:\s*clone\(next\)/);
  assert.match(runtime, /if\s*\(\s*!sameOverlay\s*\)\s*this\.world\.placementOverlay\s*=\s*publishedOverlay/);

  const ground = src('v03/look/ground-part.js');
  assert.match(ground, /const\s+overlaySig\s*=/);
  assert.match(ground, /if\s*\(\s*nextSig\s*===\s*laidSig\s*\)\s*\{\s*laid\s*=\s*nextOverlay;\s*\}\s*else\s*\{\s*ready\s*=\s*start\(\);\s*\}/);
  assert.doesNotMatch(ground, /if\s*\(\s*whole\s*&&\s*\(map\.placementOverlay\s*\?\?\s*null\)\s*!==\s*laid\s*\)\s*\{\s*strip\(\)/);

  const boot = src('v03/boot.js');
  assert.match(boot, /api\.world\?\.look\?\.readFigures\?\.\(\)/);
});
