// Title-screen plains wolf showcase controller extracted from boot.js (R5, 2026-12-10).
// Owns alpha-wolf soft fade-in, orbit camera crown avoidance, and attract AI pilot loop.
import {crownBoxes, clearView} from './title-camera.js';

export function createTitleAttractController({
 api, battle, input, actions, pilot, pilotInput, state,
 titleFoe, titleFoeFadeSeconds, titleCamera, titleLookAhead,
}) {
 function setFoeVisibility(foe, alpha) {
  const value = alpha >= .999 ? 1 : Math.max(0, Math.min(1, alpha));
  const meshes = foe?.actor?.getChildMeshes?.(false) ?? [];
  for (let i = 0; i < meshes.length; i++) meshes[i].visibility = value;
  if (Array.isArray(foe?.meshes)) for (let i = 0; i < foe.meshes.length; i++) foe.meshes[i].visibility = value;
  if (foe?.actor && 'visibility' in foe.actor) foe.actor.visibility = value;
 }

 function ensureSavedCamera() {
  if (state.savedCamera) return;
  const camera = api.world?.camera;
  if (!camera) return;
  state.savedCamera = {alpha: camera.alpha, beta: camera.beta, radius: camera.radius};
 }

 function orbitTitleCamera(dt, player) {
  const camera = api.world?.camera;
  if (!camera || !player) return;
  if (state.revealed) camera.alpha += dt * titleCamera.orbit;
  const spot = player.position, crowns = state.crowns;
  if (!crowns || Math.hypot(spot.x - crowns.x, spot.z - crowns.z) > 6) {
   state.crowns = {x: spot.x, z: spot.z, boxes: crownBoxes(api.world.villageRenderRecords, spot)};
  }
  const lower = camera.lowerRadiusLimit ?? 1, upper = camera.upperRadiusLimit ?? 60;
  const arm = Math.max(lower, Math.min(upper, titleCamera.radius)), k = Math.min(1, dt * 1.5);
  let wanted = arm, pitch = titleCamera.beta;
  for (let i = 0; i < titleLookAhead.length; i++) {
   const ahead = titleLookAhead[i];
   const view = clearView(state.crowns.boxes, camera.target ?? spot, camera.alpha + ahead, titleCamera.beta, arm, Math.max(lower, 2.5));
   wanted = Math.min(wanted, view.radius);
   pitch = Math.max(pitch, view.beta);
  }
  const quick = Math.min(1, k * 2.5);
  camera.radius += (wanted - camera.radius) * (wanted < camera.radius ? quick : k);
  camera.beta += (pitch - camera.beta) * (pitch > camera.beta ? quick : k);
 }

 function stopAttract() {
  for (const foe of battle.encounters ?? []) setFoeVisibility(foe, 1);
  state.attract = false; state.attractFade = 1; state.crowns = null; pilot.reset();
  if (state.savedCamera) {
   const camera = api.world.camera, saved = state.savedCamera;
   camera.alpha = saved.alpha; camera.beta = saved.beta; camera.radius = saved.radius;
   state.savedCamera = null;
  }
 }

 async function startAttract() {
  if (state.summoning || state.attract || state.screen !== 'title') return;
  state.summoning = true;
  try {
   input.setSuspended(true);
   const ok = await battle.summon(api.getPlayer(), titleFoe.count, titleFoe.kind);
   if (state.screen !== 'title' || state.disposed) {
    if (ok) {
     for (const foe of battle.encounters ?? []) setFoeVisibility(foe, 1);
     battle.resetBattle();
    }
    return;
   }
   if (ok) {
    ensureSavedCamera();
    state.attractFade = 0;
    for (const foe of battle.encounters ?? []) setFoeVisibility(foe, .02);
    state.attract = true;
   }
  } catch (error) { console.warn('[MoonForest 0.4] title battle unavailable', error); }
  finally { state.summoning = false; }
 }

 function driveAttract(dt) {
  const player = api.getPlayer(), controller = api.getController();
  if (!player || !controller) return;
  battle.combat.hp = battle.combat.maxHp;
  if (state.attractFade < 1) {
   state.attractFade = Math.min(1, state.attractFade + Math.max(0, dt) / titleFoeFadeSeconds);
   const u = state.attractFade, alpha = u >= 1 ? 1 : .02 + .98 * u * u * (3 - 2 * u);
   for (const foe of battle.encounters ?? []) setFoeVisibility(foe, alpha);
  }
  let target = null;
  for (const foe of battle.encounters) {
   if (foe.ring?.isEnabled?.()) foe.ring.setEnabled(false);
   const brain = foe.brain;
   if (!foe.active || !brain) continue;
   const floor = brain.maxHp * titleFoe.hpFloor;
   if (brain.hp < floor) brain.hp = floor;
   target ??= foe;
  }
  const camera = api.world.camera;
  orbitTitleCamera(dt, player);
  pilotInput.player = player.position;
  pilotInput.target = target?.actor.position ?? null;
  pilotInput.targetRadius = target?.radius ?? 1;
  const targetRam = !!(target?.brain.chargeWindup?.pending || target?.brain.action?.momentumRam);
  pilotInput.targetAttacking = target?.brain.mode === 'attack' || targetRam;
  pilotInput.targetRam = targetRam;
  pilotInput.cameraAlpha = camera.alpha;
  pilotInput.captured = controller.captured === true;
  pilotInput.busy = controller.groggy === true || controller.dead === true;
  pilotInput.actions = actions;
  pilot.update(dt, pilotInput);
  pilotInput.player = null;
  pilotInput.target = null;
 }

 return {
  setFoeVisibility,
  ensureSavedCamera,
  orbitTitleCamera,
  stopAttract,
  startAttract,
  driveAttract,
 };
}
