// The look of a figure made of ink: the doppelganger of Baltan's sparring wears the hero's own model, and in her
// colours she read as a second Rika (red-team report, 2026-12-22). Here the painted model is reduced to a dark ink
// silhouette, the outline turns from black to a faint moon blue, and the blade stays the lightest part so a swing
// can be read. While it strikes, the rim and the blade brighten.
// - One material plugin and the hulls that are already drawn: no mesh, texture, pass or render target of its own.
// - The smoke is the shared particle pool of boss-skill-vfx.js (`shadowWisp`), a few puffs a second, none with
//   reduced motion.
// - Only for an actor that owns its materials (its container was loaded for it). The runtime hull material is shared
//   by every character of the scene and is never changed: its colour is per mesh (`metadata.outlineTint`).
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { prepareModelShaders } from '../boss-shader-warmup.js';
import { reducedMotion } from './accessibility.js';

// Colours are linear light. Every value that decides the picture is here.
export const INK_SHADOW = Object.freeze({
  deep: Object.freeze([.0045, .0055, .0120]),      // the darkest wash
  lift: Object.freeze([.0260, .0320, .0620]),      // where the painting was light: folds and face stay a hint
  bladeDeep: Object.freeze([.0350, .0480, .0880]),
  bladeLift: Object.freeze([.2400, .3200, .4600]),
  toneFrom: .03, toneTo: .60,                      // painted brightness that maps from deep to lift
  rim: Object.freeze([.1500, .3000, .6800]),       // moon blue
  rimFrom: .58,                                    // where the rim starts (0 facing the eye, 1 the very edge)
  rimCalm: .38, rimAttack: 1.15,
  hullCalm: Object.freeze([.0600, .1150, .2500]),  // the outline, at rest and while it strikes
  hullAttack: Object.freeze([.2000, .3700, .7600]),
  hullPixels: .55,                                 // added to the hull's baked width, CSS px (the hero has .15)
  attackIn: 16, attackOut: 4.5,                    // per second
  smokeEvery: .17, smokeEveryAttack: .09,          // seconds between puffs: 4 to 8 alive
});

const glsl3 = c => `vec3(${c.map(v => v.toFixed(4)).join(',')})`;

export class InkShadowPaint extends MaterialPluginBase {
  constructor(material, state) {
    // After MoonforestCharacterStyle (335): whatever the surface painted is only read as brightness.
    super(material, 'MoonforestInkShadow', 345, { MOONFOREST_INK_SHADOW: true }, true, false);
    this.doNotSerialize = true; this.registerForExtraEvents = true; this.state = state;
    this._enable(true);
  }
  getClassName() { return 'MoonforestInkShadowPaint'; }
  getUniforms() { return { ubo: [{ name: 'inkShadow', size: 2, type: 'vec2' }], fragment: 'uniform vec2 inkShadow;' }; }
  hardBindForSubMesh(buffer, _scene, _engine, subMesh) {
    // x: rim strength, y: 1 for the blade.
    buffer.updateFloat2('inkShadow', INK_SHADOW.rimCalm + (INK_SHADOW.rimAttack - INK_SHADOW.rimCalm) * this.state.attack,
      subMesh.getRenderingMesh().metadata?.inkShadowBlade ? 1 : 0);
  }
  getCustomCode(type) {
    if (type !== 'fragment') return null;
    return { CUSTOM_FRAGMENT_BEFORE_FOG: `
    {
      float inkTone = smoothstep(${INK_SHADOW.toneFrom.toFixed(3)}, ${INK_SHADOW.toneTo.toFixed(3)}, dot(finalColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
      vec3 inkBody = mix(${glsl3(INK_SHADOW.deep)}, ${glsl3(INK_SHADOW.lift)}, inkTone);
      vec3 inkBlade = mix(${glsl3(INK_SHADOW.bladeDeep)}, ${glsl3(INK_SHADOW.bladeLift)}, inkTone) * (0.55 + 0.45 * inkShadow.x);
      float inkFacing = 1.0 - abs(dot(normalize(normalW), viewDirectionW));
      float inkRim = smoothstep(${INK_SHADOW.rimFrom.toFixed(3)}, 1.0, inkFacing);
      // The moon stands above: shoulders and hair catch more of it than the hem.
      inkRim *= (0.70 + 0.30 * normalW.y) * inkShadow.x;
      finalColor.rgb = mix(inkBody, inkBlade, inkShadow.y) + ${glsl3(INK_SHADOW.rim)} * inkRim;
    }
  ` };
  }
}

const isAuthoredHull = (mesh, material) => /outline/i.test(mesh.name) || /outline/i.test(material?.name ?? '');
const srgb = v => (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055);
const SMOKE_BONES = Object.freeze(['Spine2', 'LeftArm', 'RightForeArm', 'LeftUpLeg', 'Hips', 'RightLeg', 'Neck']);

// root: the actor's root node, whose meshes (equipment included) belong to this actor alone.
// worn: meshes of a body worn over it that stand elsewhere in the scene (rika-new/double.js), or none.
export function createInkShadowLook({ root, nodes = root.getDescendants(false), worn = null, random = Math.random } = {}) {
  const state = { attack: 0 };
  // One colour object each: the hulls hold it, so a strike changes them all without touching a mesh.
  const hullLinear = new Color3(...INK_SHADOW.hullCalm), hullDisplay = new Color3();
  const hullStyle = Object.freeze({ outline: true, outlineWidth: INK_SHADOW.hullPixels, internal: false, internalStrength: 0, brightness: 1 });
  const plugins = new Map(), meshes = [];
  const bones = SMOKE_BONES
    .map(name => nodes.find(node => node?.name === `mixamorig:${name}` || node?.name?.endsWith?.(` mixamorig:${name}`)))
    .filter(Boolean);
  let disposed = false, smokeIn = 0, smokeAt = 0;

  function paintHull() {
    const k = state.attack, a = INK_SHADOW.hullCalm, b = INK_SHADOW.hullAttack;
    hullLinear.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    // The runtime hull writes its colour straight to the picture, the glTF hull goes through the material's own encoding.
    hullDisplay.set(srgb(hullLinear.r), srgb(hullLinear.g), srgb(hullLinear.b));
  }

  function apply() {
    for (const mesh of worn ? [...root.getChildMeshes(false), ...worn] : root.getChildMeshes(false)) {
      const material = mesh.material;
      if (!mesh.getTotalVertices?.() || !material || mesh.metadata?.inkShadow) continue;
      mesh.metadata = { ...mesh.metadata, inkShadow: true };
      meshes.push(mesh);
      if (mesh.metadata.moonforestOutline) {
        mesh.metadata.outlineTint = hullDisplay; mesh.metadata.npcCharacterStyle = hullStyle;
      } else if (material.getClassName() === 'PBRMaterial') {
        if (isAuthoredHull(mesh, material)) { material.emissiveColor = hullLinear; mesh.metadata.npcCharacterStyle = hullStyle; continue; }
        if (/Golden_Oathblade/.test(mesh.name)) mesh.metadata.inkShadowBlade = true;
        if (!plugins.has(material)) plugins.set(material, new InkShadowPaint(material, state));
      }
    }
  }

  paintHull();
  apply();

  return {
    state, meshes,
    // The programs of this look, before it is first seen. A failure only means they are made at the first draw.
    async prepare({ shadows, timeoutMs = 9000 } = {}) {
      apply();
      try { await prepareModelShaders({ meshes }, { shadows, includeInstanceVariants: false, keepPrograms: true, ahead: true, timeoutMs }); return true; }
      catch (error) { if (!disposed) console.warn('[MoonForest 0.4] ink shadow programs', error); return false; }
    },
    // striking: a cut is on its way or landing. vfx: boss-skill-vfx.js of this map, or nothing.
    update(dt, { striking = false, vfx = null } = {}) {
      if (disposed || !(dt > 0)) return;
      const target = striking ? 1 : 0, was = state.attack;
      if (was !== target) {
        const next = was + (target - was) * (1 - Math.exp(-(striking ? INK_SHADOW.attackIn : INK_SHADOW.attackOut) * dt));
        state.attack = Math.abs(target - next) < .004 ? target : next;
        paintHull();
      }
      if (!bones.length || !vfx?.shadowWisp || reducedMotion()) return;
      smokeIn -= dt;
      if (smokeIn > 0) return;
      smokeIn = striking ? INK_SHADOW.smokeEveryAttack : INK_SHADOW.smokeEvery;
      smokeAt = (smokeAt + 1) % bones.length;
      const at = bones[smokeAt].getAbsolutePosition(), turn = random() * Math.PI * 2;
      const side = Math.sin(turn), front = Math.cos(turn);
      vfx.shadowWisp(at.x + side * .13, at.y + (random() - .4) * .18, at.z + front * .13, side * .22, front * .22);
    },
    // The materials and meshes go with the actor; only the references are let go here.
    dispose() { disposed = true; plugins.clear(); meshes.length = 0; bones.length = 0; },
  };
}
