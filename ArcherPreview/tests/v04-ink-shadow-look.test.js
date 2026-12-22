// The doppelganger as an ink shadow (src/v03/ink-shadow-look.js): what it paints, what it leaves alone, how it strikes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, MeshBuilder, PBRMaterial, StandardMaterial, TransformNode, Color3 } from '@babylonjs/core';
import { pbrBlockFinalColorComposition } from '@babylonjs/core/Shaders/ShadersInclude/pbrBlockFinalColorComposition.js';
import { createInkShadowLook, InkShadowPaint, INK_SHADOW } from '../src/v03/ink-shadow-look.js';
import { characterStyleFor } from '../src/character-style.js';

function actor(t) {
  const engine = new NullEngine(), scene = new Scene(engine);
  t.after(() => { scene.dispose(); engine.dispose(); });
  const root = new TransformNode('root', scene);
  const make = (name, material, metadata) => {
    const mesh = MeshBuilder.CreateBox(name, {}, scene); mesh.parent = root; mesh.material = material;
    if (metadata) mesh.metadata = metadata;
    return mesh;
  };
  const skin = new PBRMaterial('skin', scene), hull = new PBRMaterial('Outline_Clean_Anime', scene), steel = new PBRMaterial('steel', scene);
  const shared = new StandardMaterial('moonforest-character-outline', scene);
  const meshes = {
    body: make('Warrior_Body', skin), hair: make('Warrior_Hair', skin), hull: make('Warrior_Hair_Outline', hull),
    blade: make('Golden_Oathblade', steel), bladeHull: make('Golden_Oathblade / silhouette', shared, { moonforestOutline: true, characterStyleGroup: 'player' }),
  };
  const bones = ['mixamorig:Spine2', 'mixamorig:Hips'].map((name, i) => { const node = new TransformNode(name, scene); node.position.set(1, 1 + i * .3, 2); node.parent = root; return node; });
  return { engine, scene, root, meshes, bones, materials: { skin, hull, steel, shared } };
}
const uniforms = (plugin, mesh) => { let out = null; plugin.hardBindForSubMesh({ updateFloat2: (_n, x, y) => { out = [x, y]; } }, null, null, { getRenderingMesh: () => mesh }); return out; };

test('every painted part becomes ink once per material, the hulls turn moon blue and the shared hull material is untouched', t => {
  const { root, meshes, materials } = actor(t), look = createInkShadowLook({ root });
  const plugin = material => material.pluginManager?.getPlugin('MoonforestInkShadow') ?? null;
  assert.ok(plugin(materials.skin) instanceof InkShadowPaint);
  assert.ok(plugin(materials.steel) instanceof InkShadowPaint);
  assert.equal(plugin(materials.hull), null);
  assert.equal(plugin(materials.shared), null, 'the hull material belongs to every character of the scene');
  assert.ok(materials.hull.emissiveColor.b > materials.hull.emissiveColor.r * 2, 'a blue line');
  assert.ok(meshes.bladeHull.metadata.outlineTint.b > .3);
  assert.equal(characterStyleFor(meshes.hull).outlineWidth, INK_SHADOW.hullPixels);
  assert.deepEqual(uniforms(plugin(materials.skin), meshes.body), [INK_SHADOW.rimCalm, 0]);
  assert.equal(uniforms(plugin(materials.steel), meshes.blade)[1], 1, 'the blade has its own lighter ink');
  look.dispose();
});

test('the silhouette stays dark and the blade is clearly lighter than the body', () => {
  const light = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
  assert.ok(light(INK_SHADOW.lift) < .04, 'no painted part of the body reads as her own colour');
  assert.ok(light(INK_SHADOW.bladeLift) > light(INK_SHADOW.lift) * 6);
  assert.ok(INK_SHADOW.rimAttack > INK_SHADOW.rimCalm * 2);
});

test('a strike brightens rim and outline at once and lets them fade after it', t => {
  const { root, meshes, materials } = actor(t), look = createInkShadowLook({ root }), calm = materials.hull.emissiveColor.b;
  for (let i = 0; i < 9; i++) look.update(1 / 60, { striking: true });
  assert.ok(look.state.attack > .85, `within 0.15 s: ${look.state.attack}`);
  assert.ok(materials.hull.emissiveColor.b > calm * 2);
  const tint = meshes.bladeHull.metadata.outlineTint;
  for (let i = 0; i < 120; i++) look.update(1 / 60, {});
  assert.equal(look.state.attack, 0);
  assert.ok(Math.abs(materials.hull.emissiveColor.b - calm) < 1e-6);
  assert.equal(meshes.bladeHull.metadata.outlineTint, tint, 'the same colour object the whole time');
});

test('smoke comes from the shared pool a few times a second and stops without one', t => {
  const { root } = actor(t), look = createInkShadowLook({ root, random: () => .5 }), puffs = [];
  const vfx = { shadowWisp: (...at) => puffs.push(at) };
  for (let i = 0; i < 60; i++) look.update(1 / 60, { vfx });
  assert.ok(puffs.length >= 4 && puffs.length <= 8, `${puffs.length} in a second`);
  assert.ok(puffs.every(p => p.every(Number.isFinite)));
  const calm = puffs.length;
  for (let i = 0; i < 60; i++) look.update(1 / 60, { striking: true, vfx });
  assert.ok(puffs.length - calm > calm);
  look.update(1 / 60, { vfx: null });
  look.dispose(); const after = puffs.length; look.update(1, { vfx }); assert.equal(puffs.length, after);
});

test('the shader point it uses exists in the installed Babylon, after the final colour is made', () => {
  const code = new InkShadowPaintCode().fragment;
  assert.match(pbrBlockFinalColorComposition.shader, /vec4 finalColor=[\s\S]*#define CUSTOM_FRAGMENT_BEFORE_FOG/);
  assert.equal(code.split('{').length, code.split('}').length);
  assert.ok(!/(?<![\d.])\d+(?![\d.])\s*[*+]/.test(code.replace(/vec[234]/g, '')), 'no integer literals in float maths');
});
class InkShadowPaintCode { get fragment() { return InkShadowPaint.prototype.getCustomCode.call(null, 'fragment').CUSTOM_FRAGMENT_BEFORE_FOG; } }
