// Title-screen plains wolf showcase controller extracted from boot.js (R5, 2026-12-10).
// Owns alpha-wolf soft fade-in, orbit camera crown avoidance, and attract AI pilot loop.
import {TITLE_TURN, crownBoxes, clearView} from './title-camera.js';
import {STORY_WAGONS} from './wagon-model.js';
import {coverPreparation} from '../boss-preparation.js';
import {fastOn} from '../fast-switch.js';

// Free of the jaws at the title: the wolf is thrown back (metres a second, which fall off: about a sixth of it in metres) and he gets up. longest:
// seconds he is ever held there.
const FREED = Object.freeze({shove: 4.6, longest: 5});
// turn: radians the eye stands off the line hero → beast; sway, pace: it is never quite still; rate, most: how it goes there. left,
// right: where the first and the last of them stand in the picture (-1..1). body, beast: half widths, metres. near, back: the arm. up: looked at.
const VIEW = Object.freeze({turn: TITLE_TURN, sway: .16, pace: .22, rate: .7, most: .5, left: -.30, right: .95, body: .55, beast: 3.9, near: 6.5, back: 13, up: 1.05});

// The two are the picture of this title: until they stand on the road it stays behind a black curtain and the menu is there alone (user 2026-12-26:
// the road was seen first, and they stood on it long after). settle: ms behind it for the camera to find them; whole: ms at most until their first pictures
// have all they are drawn with; longest: ms it is ever drawn.
const CURTAIN = Object.freeze({settle: 260, whole: 2500, longest: 6000});

export function createTitleAttractController({
 api, battle, input, actions, pilot, pilotInput, state,
 titleFoe, titleFoeFadeSeconds, titleCamera, titleLookAhead,
 swordPilot = null, lines = null, party = null, missing = () => 0, pair = () => false, curtain = () => {}, wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
}) {
 // Where the beast will come: the picture is composed for it before it is there.
 const place = {x: 0, y: 0, z: 0}, coming = {actor: {position: place}, radius: 1.1};
 const partyFrame = {playing: true, blocked: false, ready: true, talking: false};
 const lever = () => api.world?.v03Longsword?.lever ?? null;
 let drawn = 0, drawings = 0, pictures = 0;
 function drawCurtain() { const mine = drawn = ++drawings; curtain(true); void wait(CURTAIN.longest).then(() => openCurtain(mine)); }
 function openCurtain(which = drawn) { if (!drawn || which !== drawn) return; drawn = 0; curtain(false); }
 // Drawn once behind the curtain, and whatever of them waited for a program (missing: how many a picture still waits for) is there: they are seen whole. (Until 2026-12-30 it opened after `settle` whatever stood there.)
 async function openWhole(which) {
  for (let left = CURTAIN.whole; drawn === which && left > 0 && (pictures < 2 || missing() > 0); left -= 40) await wait(40);
  openCurtain(which);
 }
 function setFoeVisibility(foe, alpha) {
  const value = alpha >= .999 ? 1 : Math.max(0, Math.min(1, alpha));
  const meshes = foe?.actor?.getChildMeshes?.(false) ?? [];
  for (let i = 0; i < meshes.length; i++) meshes[i].visibility = value;
  if (Array.isArray(foe?.meshes)) for (let i = 0; i < foe.meshes.length; i++) foe.meshes[i].visibility = value;
  if (foe?.actor && 'visibility' in foe.actor) foe.actor.visibility = value;
 }

 // The story's wagon stays on the map when somebody comes back to the title from play, and nothing keeps a beast out of it while no
 // story runs: the wolf stood in the middle of it (user 2026-12-29, who wants no wagon here at all). Its meshes are let go again with the title.
 const wagonMeshes = [];
 function putWagonsAway() {
  const records = api.world?.authoredPlacements?.records; if (!records?.get) return;
  for (let i = 0; i < STORY_WAGONS.length; i++) {
   const meshes = records.get(STORY_WAGONS[i])?.meshes; if (!meshes) continue;
   for (let k = 0; k < meshes.length; k++) if (meshes[k].isVisible) { meshes[k].isVisible = false; wagonMeshes.push(meshes[k]); }
  }
 }
 function bringWagonsBack() {
  for (const mesh of wagonMeshes) if (!mesh.isDisposed?.()) mesh.isVisible = true;
  wagonMeshes.length = 0;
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
  if (state.revealed && !(focus.weight > 0)) camera.alpha += dt * titleCamera.orbit;
  const spot = player.position, crowns = state.crowns;
  if (!crowns || Math.hypot(spot.x - crowns.x, spot.z - crowns.z) > 6) {
   state.crowns = {x: spot.x, z: spot.z, boxes: crownBoxes(api.world.villageRenderRecords, spot)};
  }
  const lower = camera.lowerRadiusLimit ?? 1, upper = camera.upperRadiusLimit ?? 60;
  const arm = Math.max(lower, Math.min(upper, focus.weight > 0 ? state.arm : titleCamera.radius)), k = Math.min(1, dt * 1.5);
  let wanted = arm, pitch = titleCamera.beta;
  for (let i = 0; i < titleLookAhead.length; i++) {
   const ahead = titleLookAhead[i];
   const view = clearView(state.crowns.boxes, camera.target ?? spot, camera.alpha + ahead, titleCamera.beta, arm, Math.max(lower, 2.5));
   wanted = Math.min(wanted, view.radius);
   pitch = Math.max(pitch, view.beta);
  }
  const snap = drawn || state.stagingTitle === true;
  const quick = snap ? 1 : Math.min(1, k * 2.5);
  camera.radius += (wanted - camera.radius) * (snap || wanted < camera.radius ? quick : k);
  camera.beta += (pitch - camera.beta) * (snap || pitch > camera.beta ? quick : k);
 }

 // The picture of the title: whoever fights stands right of the menu with the beast beyond them, wholly in it, and their faces are
 // seen (2026-12-24: from behind, small, the wolf cut off). The eye goes round to `turn` off the line hero → beast, on its nearer
 // side where the beast is to the right, and stands as far back as all of them need. focus: main.js takes it as `cameraFocusOffset`.
 const focus = {x: 0, y: 0, z: 0, weight: 0};
 function compose(dt, player, target, camera) {
  const at = target?.actor.position; if (!at || (!state.revealed && !state.stagingTitle) || !(dt > 0)) return;
  const snap = drawn || state.stagingTitle === true;
  const p = player.position, dx = at.x - p.x, dz = at.z - p.z, far = Math.hypot(dx, dz); if (!(far > .3) || far > 14) return;
  const sway = Math.sin((state.sway = (state.sway ?? 0) + (state.revealed ? dt : 0)) * VIEW.pace) * VIEW.sway, off = Math.atan2(dz, dx) + VIEW.turn + sway - camera.alpha, by = Math.atan2(Math.sin(off), Math.cos(off));
  camera.alpha += snap ? by : Math.sign(by) * Math.min(Math.abs(by) * VIEW.rate, VIEW.most) * Math.min(.1, dt); // nobody sees it go there behind the veil/curtain
  // Along the picture's right, from the hero: everybody's near and far end.
  const rx = Math.sin(camera.alpha), rz = -Math.cos(camera.alpha), foe = dx * rx + dz * rz, wide = VIEW.beast * Math.max(1, (target.radius ?? 1) / 1.1), ally = state.pair ? party.ally : null;
  let low = Math.min(-VIEW.body, foe - wide), high = Math.max(VIEW.body, foe + wide), ax = 0, az = 0;
  if (ally) { const s = Math.max(-5, Math.min(5, (ally.x - p.x) * rx + (ally.z - p.z) * rz)); low = Math.min(low, s - VIEW.body); high = Math.max(high, s + VIEW.body); ax = ally.x - p.x; az = ally.z - p.z; }
  const aspect = Math.max(.8, api.world.scene?.getEngine?.()?.getAspectRatio?.(camera) || 1.78), half = (high - low) / (VIEW.right - VIEW.left);
  state.arm = Math.max(VIEW.near, Math.min(VIEW.back, half / (Math.tan((camera.fov ?? .65) / 2) * aspect) + 1));
  // In depth between them; across so that the nearest end stands beside the menu.
  const mid = low - VIEW.left * half, depth = ((dx + ax) * rz - (dz + az) * rx) / (ally ? 3 : 2), k = focus.weight > 0 && !snap ? 1 - Math.exp(-2.2 * dt) : 1;
  const x = p.x + rx * mid + rz * depth, z = p.z + rz * mid - rx * depth;
  focus.x += (x - focus.x) * k; focus.z += (z - focus.z) * k; focus.y = p.y + VIEW.up; focus.weight = 1;
 }

 function showHero(on) { const actor = api.getPlayer?.(); if (state.heroHidden === !on) return; state.heroHidden = !on; actor?.setEnabled?.(on); }
 // She alone. The start has not dressed her where the two were to stand (rika-new/later.js): then nobody is on the road until she is.
 async function herself() {
  const job = api.dressHero?.(); if (!job) return;
  showHero(false);
  const done = Promise.resolve(job).catch(() => {});
  const maxMs = state.stagingTitle ? 6000 : 0;
  await (maxMs > 0 ? Promise.race([done, wait(maxMs)]) : done);
  if (state.screen === 'title' || state.screen === 'boot') showHero(true);
 }
 // Joachim and Elena once chapter 1 has been told (user 2026-12-24). When staged behind the loading veil (`fastFail`),
 // fail fast on a broken cast file and fall back cleanly to Rika instead of trapping on the loading screen.
 async function gatherPair({fastFail = false} = {}) {
  if (!party || !pair()) { await herself(); return false; }
  const activeScreen = () => state.screen === 'title' || (fastFail && state.screen === 'boot');
  showHero(false);
  try {
   party.set({members: ['joachim', 'elena'], active: 'joachim', swap: false, title: true});
   const tries = fastFail ? 2 : 3, cap = fastFail ? 6000 : 20000, gap = fastFail ? 120 : 400;
   for (let i = 0; i < tries && !party.ready && activeScreen(); i++) {
    await Promise.race([Promise.resolve(party.prepare()).catch(() => {}).then(() => party.ready ? null : (i + 1 < tries ? wait(gap) : null)), wait(cap)]);
   }
  } catch (error) { console.warn('[MoonForest 0.4] title pair unavailable', error); }
  if (!activeScreen()) return false;
  if (party.ready) return true;
  party.set(null); await herself(); if (activeScreen()) showHero(true); return false;
 }

 function stopAttract() {
  openCurtain();
  for (const foe of battle.encounters ?? []) setFoeVisibility(foe, 1);
  if (state.attract && swordPilot) { api.world?.v03Longsword?.reset?.(); lines?.reset(); }
  state.attract = false; state.stagingTitle = false; state.held = 0; state.attractFade = 1; state.crowns = null; pictures = 0; pilot.reset(); swordPilot?.reset();
  state.pair = false; focus.weight = 0; showHero(true);
  bringWagonsBack();
  if (state.savedCamera) {
   const camera = api.world.camera, saved = state.savedCamera;
   camera.alpha = saved.alpha; camera.beta = saved.beta; camera.radius = saved.radius;
   state.savedCamera = null;
  }
 }

 async function startAttract({behindVeil = false} = {}) {
  const validScreen = () => state.screen === 'title' || (behindVeil && state.screen === 'boot');
  if (state.summoning || state.attract || !validScreen()) return;
  state.summoning = true;
  if (behindVeil) state.stagingTitle = true;
  else if (party && pair()) drawCurtain();
  const releaseVeilCover = behindVeil && fastOn('earlytitle') ? coverPreparation() : null;
  putWagonsAway();
  try {
   input.setSuspended(true);
   if (swordPilot) api.dressAgain?.();
   if (behindVeil) {
    // Stage longsword, hero/pair and title wolf IN PARALLEL behind the progress-visible loading veil:
    // never show a black screen under a visible menu, and a single failed file never traps loading.
    const summonWolf = Promise.resolve().then(() => battle.summon(api.getPlayer(), titleFoe.count, titleFoe.kind)).catch(error => {
     console.warn('[MoonForest 0.4] title wolf unavailable', error);
     return false;
    });
    const [, two, ok] = await Promise.all([
     swordPilot ? Promise.resolve(api.longsword?.()).catch(error => console.warn('[MoonForest 0.4] title longsword unavailable', error)) : null,
     gatherPair({fastFail: true}),
     summonWolf,
    ]);
    if (!validScreen() || state.disposed) {
     if (ok) {
      for (const foe of battle.encounters ?? []) setFoeVisibility(foe, 1);
      battle.resetBattle();
     }
     return;
    }
    ensureSavedCamera();
    if (two) {
     const at = api.getPlayer(), yaw = at?.rotation?.y ?? 0;
     if (at?.position) { place.x = at.position.x + Math.sin(yaw) * 5; place.y = at.position.y; place.z = at.position.z + Math.cos(yaw) * 5; }
    }
    state.attractFade = 1;
    if (ok) for (const foe of battle.encounters ?? []) setFoeVisibility(foe, 1);
    state.pair = two; showHero(true); state.attract = true; pictures = 0;
    return;
   }
   // The longsword and the two bodies come side by side.
   const [, two] = await Promise.all([swordPilot ? Promise.resolve(api.longsword?.()).catch(error => console.warn('[MoonForest 0.4] title longsword unavailable', error)) : null, gatherPair()]);
   // The two stand there as soon as they have come; the wolf comes to them (measured 2026-12-25: ready, they waited unseen for it for two
   // seconds more).
   if (two && state.screen === 'title') {
    ensureSavedCamera(); const at = api.getPlayer(), yaw = at.rotation?.y ?? 0; place.x = at.position.x + Math.sin(yaw) * 5; place.y = at.position.y; place.z = at.position.z + Math.cos(yaw) * 5;
    state.attractFade = 1; state.pair = true; showHero(true); state.attract = true; pictures = 0;
    const mine = drawn; void wait(CURTAIN.settle).then(() => openWhole(mine));
   } else openCurtain();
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
  finally { releaseVeilCover?.(); state.summoning = false; if (!behindVeil && !state.pair) openCurtain(); }
 }

 function shoveOff(player, foe) {
  const p = player.position, q = foe.actor.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1;
  foe.brain?.parry?.(); foe.knockVelocity?.set?.(dx / d * FREED.shove, 0, dz / d * FREED.shove);
 }

 function driveAttract(dt) {
  pictures++;
  const player = api.getPlayer(), controller = api.getController();
  if (!player || !controller) return;
  battle.combat.hp = battle.combat.maxHp;
  putWagonsAway(); // it may be loaded only now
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
  // Caught, and out of it: he pushes the beast off and gets on his feet.
  if (controller.captured === true) {
   state.held = (state.held ?? 0) + dt;
   if (state.held > FREED.longest) battle.combat.grabOwner?.grab?.reset?.();
  } else if (state.held > 0) {
   state.held = 0; if (target) shoveOff(player, target); controller.rise?.();
  }
  const camera = api.world.camera;
  orbitTitleCamera(dt, player);
  compose(dt, player, target ?? (state.pair && !(battle.encounters?.length) ? coming : null), camera);
  pilotInput.player = player.position;
  pilotInput.target = target?.actor.position ?? null;
  pilotInput.targetRadius = target?.radius ?? 1;
  const targetRam = !!(target?.brain.chargeWindup?.pending || target?.brain.action?.momentumRam);
  pilotInput.targetAttacking = target?.brain.mode === 'attack' || targetRam;
  pilotInput.targetRam = targetRam;
  pilotInput.cameraAlpha = camera.alpha;
  pilotInput.captured = controller.captured === true;
  pilotInput.down = controller.knockedDown === true;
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
  get stagedPictures() { return pictures; },
 };
}
