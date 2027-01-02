// Speed 9D (?fast-smalllod=0): village NPCs (cast-models.js) and militia 3,100-tri swords (militia-arms.js)
// pass explicit smallest: 2500 to lightenCast while keeping CAST_LIGHTER.smallest = 6000 unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,MeshBuilder,NullEngine,PBRMaterial,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {CAST_LIGHTER,lightenCast} from '../src/v03/cast-lighter.js';

test('Speed 9D: explicit smallest=2500 simplifies 3,700-tri sub-parts at 30m while default CAST_LIGHTER.smallest stays 6000', async () => {
 const engine = new NullEngine(), scene = new Scene(engine);
 const camera = new ArcRotateCamera('c', 0, 1.2, 30, new Vector3(0, .8, 0), scene);
 scene.activeCamera = camera;
 const world = {scene, gameplayV03: true, touchDevice: true};
 const root = new TransformNode('npc', scene);
 const part = MeshBuilder.CreateSphere('npc-subpart', {diameter: 1.2, segments: 31}, scene);
 part.parent = root; part.position.y = .8; part.material = new PBRMaterial('p', scene);
 const origTris = part.getTotalIndices() / 3;
 assert.ok(origTris > 2500 && origTris < CAST_LIGHTER.smallest, `test part tris ${origTris} must lie in (2500, 6000)`);

 // Default smallest=6000 preserves legacy threshold
 const def = lightenCast(world, {encounter: {actor: root, asset: {meshes: [part]}}}, 1.6);
 await def.settled;
 assert.equal(def.made, 0, 'default CAST_LIGHTER.smallest=6000 unchanged');
 def.dispose();

 // Explicit smallest=2500 (passed by cast-models.js & militia-arms.js when ?fast-smalllod!=0)
 const small = lightenCast(world, {encounter: {actor: root, asset: {meshes: [part]}}}, 1.6, {smallest: 2500});
 await small.settled;
 scene.incrementRenderId(); root.computeWorldMatrix(true);
 assert.equal(small.made, 3, 'builds far, distant, and shadow stand-in for 3,700-tri mesh');
 const distTris = part.getLOD(camera).getTotalIndices() / 3;
 assert.ok(distTris < origTris * 0.45, `distant 30m tris must drop >=55%: ${origTris} -> ${distTris}`);
 small.dispose();

 // Verify cast-models.js & militia-arms.js gate smallest=2500 behind fastOn('smalllod')
 const castModels = readFileSync(new URL('../src/v03/cast-models.js', import.meta.url), 'utf8');
 const militiaArms = readFileSync(new URL('../src/v03/militia/militia-arms.js', import.meta.url), 'utf8');
 assert.match(castModels, /fastOn\('smalllod'\)\?\{smallest:2500\}:\{\}/);
 assert.match(militiaArms, /fastOn\('smalllod'\)\)lighters\.push\(lightenCast/);
 scene.dispose(); engine.dispose();
});
