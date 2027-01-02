// MoonForest 0.4 Warrior Scabbard & Combat/Non-Combat Stance Controller.
//
// Manages:
//   - Left-hip stationary scabbard mesh (warrior-scabbard.glb, 730 tris) attached to mixamorig:Hips
//   - Combat vs Non-Combat sword draw/sheathe transitions:
//       * In combat (engaged enemies or title attract battle): smooth coaxial draw -> drawn idle & combat run
//       * Combat actions (attack/guard/judgment/plunge/chain): 0-delay instant draw so combat timing is untouched
//       * Post-combat (after calm delay): smooth coaxial sheathe -> relaxed idle & athletic non-combat run
//       * NPC dialogue / town services: immediate smooth sheathe
//       * Pre-mount horse ride: brisk coaxial sheathe BEFORE whistling & climbing onto the horse, keeping sword
//         cleanly seated inside the left-hip scabbard while riding (reins & saddle pose stay untouched)
//   - 0.2 stays 100% untouched (instantiated only when world.gameplayV03 && isV2()).
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader.js';
import { loadTrackedContainer } from '../map-container.js';
import { applyCharacterSurfaceStyle } from '../character-style.js';
import { attachCharacterOutlines } from '../character-outlines.js';
import { applyPlayerDetail } from '../player-detail.js';
import { compactRetainedTextureBuffer, releaseRetainedUrlTextureBuffer } from '../texture-memory.js';
import { initializeVillageKtx2 } from '../village-ktx2.js';
import { createScabbardStance, DEFAULT_SCABBARD_CONFIG, STANCE_TIMING } from './scabbard-stance.js';
import { fastSwitch } from '../fast-switch.js';
import { fetchCastBytes } from './cast-buffers.js';

// Chapter 2: her own model is hidden while Elena is played, and its arms were worked out in every picture all the same (3.8 % of the script, 2026-12-30). Off: ?fast-hiddenarms=0.
let hiddenArms = fastSwitch('hiddenarms', value => { hiddenArms = value; });

// -v2 (2026-12-24): the same model with its picture compressed (scripts/cast-rig/pack-sheath.mjs), 5.3 MB of graphics memory for 21.3.
const SCABBARD_GLB_URL = new URL('./models/props/warrior-scabbard-v2.glb', import.meta.url);
// The same without its picture, 34 KB for 2.8 MB (scripts/cast-rig/rika-new/bones.mjs): where a sheath of her own hangs over it (rika-new/sheath.js) nobody sees this one; fit, anchor and belt are read from it all the same.
const SCABBARD_BARE_URL = new URL('./models/props/warrior-scabbard-v2-bare.glb', import.meta.url);
const NON_SCABBARD_TROPHIES = new Set(['trophy:goblin-archer-bow', 'trophy:goblin-shaman-staff', 'trophy:hobgoblin-club']);

// 0.3 sword length standard: all swords are 1.15x longer in combat EXCEPT Alpha Fangblade (already 1.5x) & non-sword trophies.
export const SWORD_COMBAT_LENGTH_SCALE = 1.15;
export function combatSwordScaleFor(weaponProfile = '', weaponId = '') {
  if (weaponId === 'alpha-fang-blade' || weaponProfile === 'alpha-fang') return 1.0;
  if (NON_SCABBARD_TROPHIES.has(weaponProfile)) return 1.0;
  return SWORD_COMBAT_LENGTH_SCALE;
}

export const WARRIOR_SCABBARD_POLICY = Object.freeze({
  postCombatSheatheDelay: 2.6,
  preMountSheatheSeconds: 0.72,
  preMountSafetyTimeout: 1.05,
  attackDrawSeconds: 0.42,
  attackDrawReleaseAt: 0.86,
  attackDrawSafetyTimeout: 0.65,
});

const COMBAT_ACTIVE_STATES = new Set([
  'slash', 'attack', 'judgment', 'shieldPush', 'guard', 'plunge', 'chainThrow', 'flourish',
]);

export function createWarriorScabbard({
  scene,
  actor,
  nodes = null,
  sword = null,
  shield = null,
  lighting = null,
  shadows = null,
  loadModel = null,
  initialMode = 'noncombat',
  combatSwordScale = SWORD_COMBAT_LENGTH_SCALE,
  bare = false,
} = {}) {
  const stance = createScabbardStance({
    scene,
    actor,
    nodes,
    sword,
    shield,
    scabbardConfig: DEFAULT_SCABBARD_CONFIG,
  });
  let combatScaleOverride = null;
  stance.setCombatScale(combatSwordScale);
  // Keep shield naturally lowered on left arm in non-combat so it never clips her cape.
  stance.setShieldNonCombat('arm-low');
  stance.setMode(initialMode === 'combat' ? 'combat' : 'noncombat', { instant: true });

  let disposed = false;
  let scabbardContainer = null;
  let scabbardLoaded = false;
  let calmTimer = initialMode === 'combat' ? WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay : 0;
  let preMountActive = false;
  let preMountElapsed = 0;
  let attackDrawActive = false;
  let attackDrawHeld = false;
  let attackDrawReady = null;
  let attackDrawElapsed = 0;
  let lastDesiredReason = initialMode === 'combat' ? 'combat' : 'peaceful';
  const loadGlb = loadModel ?? (async (url, targetScene) => {
    const href = url?.href ?? String(url);
    let source = href, root = '';
    if (/\.glb(?:$|\?)/i.test(href) && typeof globalThis.fetch === 'function') {
      try {
        const bytes = await fetchCastBytes(url);
        if (bytes) { source = new Uint8Array(bytes); root = href.slice(0, href.lastIndexOf('/') + 1); }
      } catch { /* fall back to Babylon's own fetch */ }
    }
    return loadTrackedContainer(targetScene, () => SceneLoader.LoadAssetContainerAsync(root, source, targetScene, undefined, '.glb'));
  });

  // Load the 730-triangle stationary scabbard GLB asynchronously (safe no-op on NullEngine/test mocks).
  const hasRealWebGL = !!(scene && !scene.isDisposed && scene.getEngine?.()?._gl);
  const ready = (loadModel || hasRealWebGL)
    ? (loadModel ? Promise.resolve() : initializeVillageKtx2().catch(() => {})).then(() => loadGlb(bare ? SCABBARD_BARE_URL : SCABBARD_GLB_URL, scene)).then(container => {
      if (disposed || !container || scene?.isDisposed) {
        container?.dispose?.();
        return false;
      }
      scabbardContainer = container;
      // Critical: LoadAssetContainerAsync keeps meshes detached until added to the scene!
      if (typeof container.addAllToScene === 'function') {
        container.addAllToScene();
      }
      const roots = [];
      for (const node of [...(container.transformNodes ?? []), ...(container.meshes ?? [])]) {
        if (!node.parent) roots.push(node);
      }
      let scabbardMaterial = null;
      for (const mesh of container.meshes ?? []) {
        if (!mesh.getTotalVertices?.()) continue;
        mesh.isPickable = false;
        mesh.checkCollisions = false;
        mesh.receiveShadows = false;
        mesh.alwaysSelectAsActiveMesh = true;
        mesh.metadata = { ...mesh.metadata, warriorScabbard: true, characterStyleGroup: 'player' };
        if (mesh.material) {
          // Match warrior-v3's painted anime unlit body/belt material (Warrior_Body_Mesh uses unlit=true + albedoTexture)
          // so the scabbard and leather belt straps blend seamlessly with her brown waist belt under every lighting/weather state.
          // Unlit, it needs no light either: with them the programs (each light, with and without shadows) were all built, in play.
          if ('unlit' in mesh.material) { mesh.material.unlit = true; mesh.material.disableLighting = true; }
          if ('backFaceCulling' in mesh.material) mesh.material.backFaceCulling = false;
          if (!scabbardMaterial) scabbardMaterial = mesh.material;
        }
        if (shadows && typeof shadows.addShadowCaster === 'function') {
          try { shadows.addShadowCaster(mesh, false); } catch { /* optional */ }
        }
      }
      // Build the fitted dual-strap leather belt-frog harness sharing the scabbard's exact texture & material (0 extra textures!).
      const harness = stance.attachBeltHarness(scabbardMaterial);
      if (harness) {
        if (!container.meshes.includes(harness)) container.meshes.push(harness);
        if (shadows && typeof shadows.addShadowCaster === 'function') {
          try { shadows.addShadowCaster(harness, false); } catch { /* optional */ }
        }
      }
      for (const tex of container.textures ?? []) {
        if (!releaseRetainedUrlTextureBuffer(tex)) compactRetainedTextureBuffer(tex);
      }
      try { lighting?.registerMeshes?.(container.meshes ?? []); } catch { /* optional */ }
      try { if (scene?.activeCamera) applyPlayerDetail(container, scene.activeCamera, { v03Sharpen: true }); } catch { /* optional */ }
      try { applyCharacterSurfaceStyle(container, 'player'); } catch { /* optional */ }
      try { attachCharacterOutlines(container, 'warrior'); } catch { /* optional */ }
      stance.attachScabbardMeshes(roots);
      stance.syncSwordFit(true);
      scabbardLoaded = true;
      return true;
    }).catch(error => {
      if (!disposed) console.warn('[MoonForest 0.4] warrior scabbard unavailable', error);
      return false;
    })
    : Promise.resolve(false);

  // The picture after all: the new body, or the sheath of her own, could not be had.
  async function paint() {
    if (!bare || !(await ready) || disposed || !bare) return false;
    bare = false;
    const full = await loadGlb(SCABBARD_GLB_URL, scene).catch(() => null), from = full?.materials?.find(m => m.albedoTexture), picture = from?.albedoTexture;
    if (disposed || !picture) { full?.dispose?.(); return false; }
    const old = new Set();
    for (const material of scabbardContainer.materials ?? []) if (material.albedoTexture) { old.add(material.albedoTexture); material.albedoTexture = picture; }
    from.albedoTexture = null; full.textures.splice(full.textures.indexOf(picture), 1);
    scabbardContainer.textures = [...(scabbardContainer.textures ?? []).filter(t => !old.has(t)), picture];
    for (const t of old) t.dispose(); full.dispose();
    return true;
  }

  function beginPreMountSheathe() {
    if (disposed) return false;
    preMountActive = true;
    preMountElapsed = 0;
    calmTimer = 0;
    lastDesiredReason = 'pre-mount';
    if (stance.swordInScabbard && !stance.transitioning) return false;
    stance.setMode('noncombat', { duration: WARRIOR_SCABBARD_POLICY.preMountSheatheSeconds });
    return true;
  }

  function clearPreMount() {
    preMountActive = false;
    preMountElapsed = 0;
  }

  function cancelAttackDraw() {
    attackDrawActive = false;
    attackDrawHeld = false;
    attackDrawReady = null;
    attackDrawElapsed = 0;
  }

  function needsAttackDraw({ airborne = false, weaponProfile = '' } = {}) {
    if (disposed || airborne || !stance.scabbardVisible || NON_SCABBARD_TROPHIES.has(weaponProfile)) return false;
    return attackDrawActive || stance.swordInScabbard;
  }

  function beginAttackDraw({ held = false } = {}) {
    if (disposed || !stance.scabbardVisible) return false;
    clearPreMount();
    calmTimer = WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay;
    lastDesiredReason = 'attack-draw';
    if (attackDrawActive) {
      if (held) attackDrawHeld = true;
      return true;
    }
    if (!stance.swordInScabbard) return false;
    attackDrawActive = true;
    attackDrawHeld = !!held;
    attackDrawReady = null;
    attackDrawElapsed = 0;
    if (stance.transitionKind !== 'draw') {
      stance.setMode('combat', { duration: WARRIOR_SCABBARD_POLICY.attackDrawSeconds });
    }
    return true;
  }

  function setAttackDrawHeld(held) {
    if (!attackDrawActive) return;
    attackDrawHeld = !!held;
  }

  function isAttackDrawing() {
    return attackDrawActive;
  }

  function consumeReadyAttackDraw() {
    const ready = attackDrawReady;
    attackDrawReady = null;
    return ready;
  }

  function isPreMountSheathing() {
    if (!preMountActive) return false;
    if (stance.swordInScabbard && !stance.transitioning) {
      preMountActive = false;
      return false;
    }
    if (preMountElapsed >= WARRIOR_SCABBARD_POLICY.preMountSafetyTimeout) {
      stance.setMode('noncombat', { instant: true });
      preMountActive = false;
      return false;
    }
    return true;
  }

  function restore() {
    stance.restore();
  }

  function resetPeaceful({ combat = false } = {}) {
    clearPreMount();
    cancelAttackDraw();
    stance.restore();
    if (combat) {
      calmTimer = WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay;
      lastDesiredReason = 'combat';
      stance.setMode('combat', { instant: true });
    } else {
      calmTimer = 0;
      lastDesiredReason = 'peaceful';
      stance.setMode('noncombat', { instant: true });
    }
  }

  // Called once per frame in onAfterAnimationsObservable BEFORE playerGaze.
  function update({
    dt = 0,
    state = 'idle',
    moving = false,
    sprinting = false,
    inCombat = false,
    charging = false,
    guarding = false,
    dialogueOpen = false,
    ridingPhase = 'on-foot',
    sceneActive = false,
    holdsPlayer = false,
    firstPerson = false,
    dead = false,
    captured = false,
    staggered = false,
    groggy = false,
    airborne = false,
    isTitleAttract = false,
    raised = null,
    weaponProfile = '',
    weaponId = '',
    unseen = false,
    skipBodyIk = false,
  } = {}) {
    if (disposed) return false;
    stance.unseen = unseen === true && hiddenArms;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    if (preMountActive) preMountElapsed += step;

    // Keep all swords (except Alpha Fangblade & non-sword trophies) at 1.15x combat length while drawn,
    // and smoothly normalized to 1.0x inside the scabbard (0.000mm wall poke).
    stance.setCombatScale(combatScaleOverride ?? combatSwordScaleFor(weaponProfile, weaponId));

    // 1. Non-sword trophy shapes (bow / staff / club): keep in hand and hide scabbard.
    const incompatibleWeapon = NON_SCABBARD_TROPHIES.has(weaponProfile);
    if (incompatibleWeapon || firstPerson) {
      clearPreMount();
      cancelAttackDraw();
      stance.setScabbardVisible(false);
      return stance.apply({ dt: step, enabled: false, state, moving, sprinting });
    }

    // 2. Story cutscenes that hide player arms (e.g., sleeping in opening wagon): hide scabbard too.
    const swordHiddenByCutscene = !!(sceneActive && sword && !sword.isEnabled?.(false));
    if (swordHiddenByCutscene || holdsPlayer) {
      clearPreMount();
      cancelAttackDraw();
      stance.setScabbardVisible(false);
      stance.restore();
      return false;
    }
    stance.setScabbardVisible(true);

    // 3. Riding phases:
    //    - 'sheathing': play brisk coaxial sheathe BEFORE whistling & climbing on!
    //    - 'loading' / 'approaching' / 'mounting' / 'mounted' / 'dismounting':
    //      once seated in scabbard, keep sword seated cleanly in left-hip scabbard and yield all
    //      upper-body bones to riding-horse.js (whistle, transfer, reins)!
    const isHorseRidePhase = ridingPhase === 'loading' || ridingPhase === 'approaching' ||
      ridingPhase === 'mounting' || ridingPhase === 'mounted' || ridingPhase === 'dismounting';
    if (ridingPhase === 'sheathing' || preMountActive) {
      cancelAttackDraw();
      lastDesiredReason = 'pre-mount';
      calmTimer = 0;
      if (!stance.swordInScabbard && !stance.transitioning) {
        stance.setMode('noncombat', { duration: WARRIOR_SCABBARD_POLICY.preMountSheatheSeconds });
      }
      const applied = stance.apply({ dt: step, enabled: true, state: moving ? 'run' : 'idle', moving, sprinting });
      if (stance.swordInScabbard && !stance.transitioning) {
        preMountActive = false;
      }
      return applied;
    }
    if (isHorseRidePhase) {
      cancelAttackDraw();
      lastDesiredReason = 'mounted';
      calmTimer = 0;
      if (!stance.swordInScabbard || stance.transitioning) {
        stance.setMode('noncombat', { instant: true });
      }
      // Keep sword socketed in scabbard, zero arm/spine IK overrides so riding whistle/reins own the pose.
      stance.restore();
      return false;
    }

    // 4. Combat actions / combat states / airborne / knockdown:
    const combatAction = COMBAT_ACTIVE_STATES.has(state) || charging || guarding;
    const combatEngaged = !!inCombat || !!isTitleAttract;
    // The longsword is up in both hands (raised: how far, 0..1; null: it is not): under it she stands as she stood, less and less as it comes up, and more as it goes down again.
    const under = raised !== null && raised < 0.999 && !moving && !(dead || captured || staggered || groggy || airborne || guarding);
    if (under) {
      clearPreMount();
      cancelAttackDraw();
      calmTimer = WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay;
      lastDesiredReason = 'combat-action';
      if (stance.mode !== 'combat' || stance.transitioning || stance.swordInScabbard) {
        stance.setMode('combat', { instant: true });
      }
      return stance.apply({ dt: step, enabled: true, state: 'idle', moving: false, sprinting, yields: raised });
    }
    if (combatAction || raised !== null || dead || captured || staggered || groggy || airborne) {
      clearPreMount();
      cancelAttackDraw();
      if (combatAction || raised !== null || combatEngaged) {
        calmTimer = WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay;
        lastDesiredReason = 'combat-action';
        if (stance.mode !== 'combat' || stance.transitioning || stance.swordInScabbard) {
          stance.setMode('combat', { instant: true });
        }
      }
      // Yield all upper-body bones to combat clips, meleeAim, jumpPose, knockdowns & reactions.
      stance.restore();
      return false;
    }

    // 4b. Attack-button triggered brisk coaxial draw (sheathed -> draw -> chain seamlessly into attack/charge).
    if (attackDrawActive) {
      if (dialogueOpen) {
        cancelAttackDraw();
      } else {
        calmTimer = WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay;
        lastDesiredReason = 'attack-draw';
        attackDrawElapsed += step;
        if (stance.mode !== 'combat') {
          stance.setMode('combat', { duration: WARRIOR_SCABBARD_POLICY.attackDrawSeconds });
        }
        const applied = stance.apply({ dt: step, enabled: true, state: moving ? 'run' : 'idle', moving, sprinting });
        const bladeReady = !stance.swordInScabbard && (!stance.transitioning || stance.transitionProgress >= WARRIOR_SCABBARD_POLICY.attackDrawReleaseAt);
        if (bladeReady || attackDrawElapsed >= WARRIOR_SCABBARD_POLICY.attackDrawSafetyTimeout) {
          stance.setMode('combat', { instant: true });
          attackDrawReady = attackDrawHeld ? 'hold' : 'tap';
          attackDrawActive = false;
          attackDrawHeld = false;
          attackDrawElapsed = 0;
        }
        return applied;
      }
    }

    // 5. Dialogue / Town Shop open -> smoothly sheathe sword immediately!
    if (dialogueOpen && !combatEngaged) {
      calmTimer = 0;
      lastDesiredReason = 'dialogue';
      if (stance.mode !== 'noncombat') {
        stance.setMode('noncombat');
      }
      return stance.apply({ dt: step, enabled: true, state: moving ? 'run' : 'idle', moving, sprinting, skipBodyIk });
    }

    // 6. Active combat (engaged enemies or attract battle):
    //    - If sheathed -> smooth coaxial Draw!
    //    - While running in combat -> sword drawn, native combat run (no non-combat arm override!)
    //    - While idle in combat -> Centered Knight's Combat-Idle Guard!
    if (combatEngaged) {
      calmTimer = WARRIOR_SCABBARD_POLICY.postCombatSheatheDelay;
      lastDesiredReason = 'combat';
      if (stance.mode !== 'combat') {
        stance.setMode('combat');
      }
      return stance.apply({ dt: step, enabled: true, state: moving ? 'run' : 'idle', moving, sprinting });
    }

    // 7. Post-combat / peaceful exploration:
    //    - After calm delay -> smoothly sheathe back into scabbard!
    //    - Non-combat idle -> relaxed idle with sword in scabbard
    //    - Non-combat run -> athletic non-combat run with sword in scabbard
    if (calmTimer > 0) {
      calmTimer = Math.max(0, calmTimer - step);
    }
    if (calmTimer <= 0 && stance.mode !== 'noncombat') {
      lastDesiredReason = 'post-combat-sheathe';
      stance.setMode('noncombat');
    } else if (stance.mode === 'noncombat' && !stance.transitioning) {
      lastDesiredReason = moving ? 'noncombat-run' : 'noncombat-idle';
    } else if (stance.mode === 'combat' && !stance.transitioning) {
      lastDesiredReason = moving ? 'combat-linger-run' : 'combat-linger-idle';
    }
    return stance.apply({ dt: step, enabled: true, state: moving ? 'run' : 'idle', moving, sprinting, skipBodyIk });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stance.dispose();
    try { scabbardContainer?.dispose?.(); } catch { /* ignore */ }
    scabbardContainer = null;
    scabbardLoaded = false;
  }

  return {
    ready,
    get mode() { return stance.mode; },
    get transitioning() { return stance.transitioning; },
    get transitionKind() { return stance.transitionKind; },
    get swordInScabbard() { return stance.swordInScabbard; },
    get scabbardLoaded() { return scabbardLoaded; },
    get swordFit() { return stance.swordFit; },
    get swordBaseScale() { return stance.swordBaseScale; },
    get swordHomeInfo() { return stance.swordHomeInfo; },
    get sheathedPose() { return stance.sheathedPose; },
    get combatSwordScale() { return stance.combatScale; },
    setCombatScale(mul) {
      combatScaleOverride = Number.isFinite(mul) ? mul : null;
      if (combatScaleOverride !== null) stance.setCombatScale(combatScaleOverride);
    },
    get beltHarnessMesh() { return stance.beltHarnessMesh; },
    paint,
    // Another body wears it (0.4, chapter 2): its seat on the hip, or null for her own.
    wear(seat) { if (seat) stance.setConfig(seat); else stance.setConfig(DEFAULT_SCABBARD_CONFIG); },
    get scabbardAnchor() { return stance.scabbardAnchor; },
    get shieldOnBack() { return stance.shieldOnBack; },
    get calmTimer() { return calmTimer; },
    get reason() { return lastDesiredReason; },
    get timing() { return STANCE_TIMING; },
    beginPreMountSheathe,
    clearPreMount,
    isPreMountSheathing,
    needsAttackDraw,
    beginAttackDraw,
    setAttackDrawHeld,
    cancelAttackDraw,
    isAttackDrawing,
    consumeReadyAttackDraw,
    resetPeaceful,
    restore,
    update,
    judge: stance.judge,
    dispose,
    inspect() {
      return {
        mode: stance.mode,
        transitioning: stance.transitioning,
        transitionKind: stance.transitionKind,
        swordInScabbard: stance.swordInScabbard,
        scabbardLoaded,
        calmTimer: +calmTimer.toFixed(2),
        preMountActive,
        attackDrawActive,
        reason: lastDesiredReason,
      };
    },
  };
}
