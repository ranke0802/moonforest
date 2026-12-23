// Title-screen plains wolf showcase controller extracted from boot.js (R5, 2026-12-10).
// Owns alpha-wolf soft fade-in, orbit camera crown avoidance, and attract AI pilot loop.
import {crownBoxes, clearView} from './title-camera.js';

// clear: radians off the line hero → foe within which it hides her; rate, most: how fast the eye leaves it (radians a second).
const SIGHT = Object.freeze({clear: 1.35, rate: .55, most: .42});

export function createTitleAttractController({
 api, battle, input, actions, pilot, pilotInput, state,
 titleFoe, titleFoeFadeSeconds, titleCamera, titleLookAhead,
 swordPilot = null, lines = null, party = null, pair = () => false, wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
}) {
 const partyFrame = {playing: true, blocked: false, ready: true, talking: false};
 const lever = () => api.world?.v03Longsword?.lever ?? null;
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
  const arm = Math.max(lower, Math.min(upper, titleCamera.radius * (state.pair ? 1.2 : 1))), k = Math.min(1, dt * 1.5);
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

 // The beast is four times her size: the eye goes round to where it does not stand before her.
 function keepSight(dt, player, target, camera) {
  const at = target?.actor.position; if (!at || !state.revealed || !(dt > 0)) return;
  const dx = at.x - player.position.x, dz = at.z - player.position.z; if (dx * dx + dz * dz > 100) return;
  const off = Math.atan2(Math.sin(camera.alpha - Math.atan2(dz, dx)), Math.cos(camera.alpha - Math.atan2(dz, dx))), short = SIGHT.clear - Math.abs(off);
  if (short > 0) camera.alpha += (off < 0 ? -1 : 1) * Math.min(SIGHT.most, short * SIGHT.rate) * Math.min(.1, dt);
 }

 // Both of them in the picture, and beside the menu, not behind it: the eye looks between the two, a little to the left of that
 // (she stands back to cast and was off the edge, 2026-12-24). focus: main.js takes it as `cameraFocusOffset`; weight 0: her or him alone.
 const focus = {x: 0, y: 0, z: 0, weight: 0};
 function frameBoth(dt, player, camera) {
  const ally = state.pair ? party.ally : null; if (!ally) { focus.weight = 0; return; }
  const p = player.position, dx = ally.x - p.x, dz = ally.z - p.z, far = Math.hypot(dx, dz) || 1, half = Math.min(far, 7) * .5, aside = 1.5;
  const x = p.x + dx / far * half - Math.sin(camera.alpha) * aside, z = p.z + dz / far * half + Math.cos(camera.alpha) * aside, k = focus.weight > 0 ? 1 - Math.exp(-2.2 * dt) : 1;
  focus.x += (x - focus.x) * k; focus.z += (z - focus.z) * k; focus.y = p.y + 1; focus.weight = 1;
 }

 function showHero(on) { const actor = api.getPlayer?.(); if (state.heroHidden === !on) return; state.heroHidden = !on; actor?.setEnabled?.(on); }
 // Joachim and Elena once chapter 1 has been told (user 2026-12-24). Their bodies come after the title stands, never before it:
 // the way to the first picture is as long as it was. Until they are there nobody stands on the road; without them it is Rika.
 async function gatherPair() {
  if (!party || !pair()) return false;
  showHero(false);
  try {
   party.set({members: ['joachim', 'elena'], active: 'joachim', swap: false, title: true});
   for (let i = 0; i < 3 && !party.ready && state.screen === 'title'; i++) await Promise.race([Promise.resolve(party.prepare()).catch(() => {}).then(() => party.ready ? null : wait(1500)), wait(20000)]);
  } catch (error) { console.warn('[MoonForest 0.4] title pair unavailable', error); }
  if (state.screen !== 'title') return false;
  if (party.ready) return true;
  party.set(null); showHero(true); return false;
 }

 function stopAttract() {
  for (const foe of battle.encounters ?? []) setFoeVisibility(foe, 1);
  if (state.attract && swordPilot) { api.world?.v03Longsword?.reset?.(); lines?.reset(); }
  state.attract = false; state.attractFade = 1; state.crowns = null; pilot.reset(); swordPilot?.reset();
  state.pair = false; focus.weight = 0; showHero(true);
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
   if (swordPilot) { api.dressAgain?.(); await api.longsword?.(); }
   const two = await gatherPair();
   const ok = state.screen === 'title' && await battle.summon(api.getPlayer(), titleFoe.count, titleFoe.kind);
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
    state.pair = two; showHero(true); state.attract = true;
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
   // The white of a hit is for whoever plays: behind the title's words the whole beast went off like a lamp.
   if (brain.flash > 0) foe.triggerFlash?.(0);
   target ??= foe;
  }
  if (Number.isFinite(controller.maxStamina)) controller.stamina = controller.maxStamina;
  const camera = api.world.camera;
  orbitTitleCamera(dt, player);
  keepSight(dt, player, target, camera); frameBoth(dt, player, camera);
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
  const hold = swordPilot ? lever() : null;
  if (hold) {
   pilotInput.lever = hold; pilotInput.foe = target; pilotInput.threat = lines?.update() ?? null;
   swordPilot.update(dt, pilotInput); pilotInput.lever = pilotInput.foe = pilotInput.threat = null;
  } else pilot.update(dt, pilotInput);
  if (state.pair) party.update(dt, partyFrame);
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
  focus,
 };
}
