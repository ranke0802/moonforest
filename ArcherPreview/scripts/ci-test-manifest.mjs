// Single source of truth for MoonForest 0.4 CI test tiers and local `npm run test:ci` runner (R7, 2026-12-10).
// Tiers mirror GitHub Actions (.github/workflows/pages.yml):
//   - core: fast source, release, graph, navigation, save and contract tests
//   - playable: full 0.3 chapter, combat, riding, UI/UX, audio, and GLSL/GC verification
import {spawnSync} from 'node:child_process';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export const CI_TEST_TIERS = Object.freeze({
 core: Object.freeze([
  'ArcherPreview/tests/release-route.test.js',
  'ArcherPreview/tests/v03-save-slots.test.js',
  'ArcherPreview/tests/v03-shell.test.js',
  'ArcherPreview/tests/v03-i18n.test.js',
  'ArcherPreview/tests/v03-vitality.test.js',
  'ArcherPreview/tests/adaptive-performance.test.js',
  'ArcherPreview/tests/v04-sky-clock.test.js',
  'ArcherPreview/tests/v04-cluster-decimate.test.js',
  'ArcherPreview/tests/v04-detail-lod.test.js',
  'ArcherPreview/tests/v04-meadow-scatter.test.js',
  'ArcherPreview/tests/v04-lod-coverage.test.js',
  'ArcherPreview/tests/v04-attack-lines.test.js',
  'ArcherPreview/tests/v04-chapter-trial.test.js',
  'ArcherPreview/tests/v04-chapter2.test.js',
  'ArcherPreview/tests/v04-party.test.js',
  'ArcherPreview/tests/v04-party-duelist.test.js',
  'ArcherPreview/tests/v03-title-camera.test.js',
  'ArcherPreview/tests/monster-group-scheduler.test.js',
  'ArcherPreview/tests/meshopt-worker-supervisor.test.js',
  'ArcherPreview/tests/village-active-candidates.test.js',
  'ArcherPreview/tests/village-active-candidates-registry.test.js',
  'ArcherPreview/tests/village-active-candidates-guard.test.js',
  'ArcherPreview/tests/camera-turn-watch.test.js',
  'ArcherPreview/tests/compare-performance-records.test.js',
  'ArcherPreview/tests/analyze-perf-record.test.js',
  'ArcherPreview/tests/navigation.test.js',
  'ArcherPreview/tests/large-actor-navigation.test.js',
  'ArcherPreview/tests/map-navigation-cache.test.js',
  'ArcherPreview/tests/chapter-quest.test.js',
  'ArcherPreview/tests/progress-save-recovery.test.js',
  'ArcherPreview/tests/gold-loot.test.js',
  'ArcherPreview/tests/context-recovery.test.js',
  'ArcherPreview/tests/source-provenance.test.js',
  'ArcherPreview/tests/release-deployment.test.js',
  'ArcherPreview/tests/stage-pages.test.js',
  'ArcherPreview/tests/navigation-search-workspace.test.js',
  'ArcherPreview/tests/village-texture-demand-cache.test.js',
  'ArcherPreview/tests/map-shader-budget.test.js',
  'ArcherPreview/tests/actor-camera-culling.test.js',
  'ArcherPreview/tests/frame-work-coordinator.test.js',
  'ArcherPreview/tests/authored-route-grids.test.js',
  'ArcherPreview/tests/quality-restore-settings.test.js',
  'ArcherPreview/tests/scheduler-prewarm.test.js',
  'ArcherPreview/tests/long-frame-recording-carry.test.js',
  'ArcherPreview/tests/player-mesh-merge.test.js',
  'ArcherPreview/tests/v03-bench.test.js',
  'ArcherPreview/tests/mesh-simplify.test.js',
  'ArcherPreview/tests/frame-rate-settings.test.js',
  'ArcherPreview/tests/recording-seconds.test.js',
  'ArcherPreview/tests/device-condition.test.js',
  'ArcherPreview/tests/combat-return.test.js',
  'ArcherPreview/tests/village-outline-batch.test.js',
  'ArcherPreview/tests/preparation-labels.test.js',
  'ArcherPreview/tests/scene-lighting.test.js',
  'ArcherPreview/tests/village-demand-slicing.test.js',
  'ArcherPreview/tests/animation-cache-budget.test.js',
  'ArcherPreview/tests/v03-typewriter.test.js',
  'ArcherPreview/tests/v03-dialogue-portrait-swap.test.js',
  'ArcherPreview/tests/v03-sword-parry.test.js',
  'ArcherPreview/tests/v03-cast-life.test.js',
  'ArcherPreview/tests/v03-i18n-runtime-labels.test.js',
  'ArcherPreview/tests/v03-actor-material-freeze.test.js',
  'ArcherPreview/tests/boss-align-first-frame.test.js',
  'ArcherPreview/tests/v03-actor-shadow-casters.test.js',
  'ArcherPreview/tests/v03-interact-button.test.js',
  'ArcherPreview/tests/fixed-layouts.test.js',
  'ArcherPreview/tests/v03-plains-monster-homes.test.js',
  'ArcherPreview/tests/runtime-module-graph.test.js',
  'ArcherPreview/tests/babylon-subpath-bundle.test.js',
  'ArcherPreview/tests/texture-retained-source.test.js',
  'ArcherPreview/tests/actor-source-cache.test.js',
  'ArcherPreview/tests/authored-monster-runtime.test.js',
  'ArcherPreview/tests/edition-deployment.test.js',
  'ArcherPreview/tests/edition-png-pruning.test.js',
  'ArcherPreview/tests/texture-replacements.test.js',
  'ArcherPreview/tests/v03-player-texture.test.js',
  'ArcherPreview/tests/v03-cave-platforms.test.js',
  'ArcherPreview/tests/v03-mobile-pc-frame-guard.test.js',
  'ArcherPreview/tests/v03-round3-polish.test.js',
  'ArcherPreview/tests/v03-character-sharpness.test.js',
  'ArcherPreview/tests/v03-swordsmanship-integration.test.js',
  'ArcherPreview/tests/v03-boss-skill-vfx.test.js',
  'ArcherPreview/tests/camera-framing.test.js',
  'ArcherPreview/tests/backpedal-pose.test.js',
  'ArcherPreview/tests/ci-manifest-and-cycles.test.js',
 ]),
 playable: Object.freeze([
  'ArcherPreview/tests/v03-opening-cast.test.js',
  'ArcherPreview/tests/v03-opening-first-contact.test.js',
  'ArcherPreview/tests/v03-adaptive-shadow-warmup.test.js',
  'ArcherPreview/tests/v03-scene-shadow-transition.test.js',
  'ArcherPreview/tests/v03-shadow-preservation.test.js',
  'ArcherPreview/tests/v03-next-map-prefetch.test.js',
  'ArcherPreview/tests/village-outline-render.test.js',
  'ArcherPreview/tests/village-instance-attributes.test.js',
  'ArcherPreview/tests/village-context-restore.test.js',
  'ArcherPreview/tests/village-occlusion-query-draws.test.js',
  'ArcherPreview/tests/village-stream-retry.test.js',
  'ArcherPreview/tests/v03-chapter-wildlife.test.js',
  'ArcherPreview/tests/v03-chapter-enemy-encounter.test.js',
  'ArcherPreview/tests/chapter-enemy-animation-cache.test.js',
  'ArcherPreview/tests/v03-low-melee.test.js',
  'ArcherPreview/tests/actor-encounter-adapter.test.js',
  'ArcherPreview/tests/resource-downloads.test.js',
  'ArcherPreview/tests/boss-cave-release.test.js',
  'ArcherPreview/tests/v03-talk-stage-trail.test.js',
  'ArcherPreview/tests/v03-dialog-1128.test.js',
  'ArcherPreview/tests/v03-opening-final-line.test.js',
  'ArcherPreview/tests/v03-audio-liveness.test.js',
  'ArcherPreview/tests/shader-birth-watch.test.js',
  'ArcherPreview/tests/v03-gallery.test.js',
  'ArcherPreview/tests/v03-quest-settlement.test.js',
  'ArcherPreview/tests/v03-first-person-view.test.js',
  'ArcherPreview/tests/camera-follow-lifecycle.test.js',
  'ArcherPreview/tests/input.test.js',
  'ArcherPreview/tests/player-resource-lifecycle.test.js',
  'ArcherPreview/tests/resource-cache-shell.test.js',
  'ArcherPreview/tests/v03-chapter-monster-models.test.js',
  'ArcherPreview/tests/v03-foe-weapons.test.js',
  'ArcherPreview/tests/v03-town-economy.test.js',
  'ArcherPreview/tests/v03-smith-texture.test.js',
  'ArcherPreview/tests/v03-forge-view.test.js',
  'ArcherPreview/tests/v03-weapon-durability-strikes.test.js',
  'ArcherPreview/tests/v03-character-progression.test.js',
  'ArcherPreview/tests/v03-starfall-visual.test.js',
  'ArcherPreview/tests/v03-great-attack-combat.test.js',
  'ArcherPreview/tests/v03-light-chain.test.js',
  'ArcherPreview/tests/v03-light-chain-rig.test.js',
  'ArcherPreview/tests/v03-grab-controls.test.js',
  'ArcherPreview/tests/v03-destruction.test.js',
  'ArcherPreview/tests/v03-heavy-impact.test.js',
  'ArcherPreview/tests/v03-destruction-visual.test.js',
  'ArcherPreview/tests/v03-destruction-progress.test.js',
  'ArcherPreview/tests/v03-destructible-world.test.js',
  'ArcherPreview/tests/map-manifest-retry.test.js',
  'ArcherPreview/tests/v03-module-recovery.test.js',
  'ArcherPreview/tests/v03-jump.test.js',
  'ArcherPreview/tests/v03-jump-surfaces.test.js',
  'ArcherPreview/tests/v03-warrior-jump-clips.test.js',
  'ArcherPreview/tests/v03-sword-wave.test.js',
  'ArcherPreview/tests/v03-sword-wave-motion.test.js',
  'ArcherPreview/tests/sword-trail-tiers.test.js',
  'ArcherPreview/tests/v03-polish-telegraph-loot.test.js',
  'ArcherPreview/tests/combat-updates.test.js',
  'ArcherPreview/tests/v03-potion-slots.test.js',
  'ArcherPreview/tests/v03-skill-training-menu.test.js',
  'ArcherPreview/tests/v03-weapon-condition-hud.test.js',
  'ArcherPreview/tests/v03-guide-wisp.test.js',
  'ArcherPreview/tests/v03-errands.test.js',
  'ArcherPreview/tests/v03-town-item-icons.test.js',
  'ArcherPreview/tests/v03-scenery-diagnostics.test.js',
  'ArcherPreview/tests/v03-field-chest-retry.test.js',
  'ArcherPreview/tests/v03-chest-vanish.test.js',
  'ArcherPreview/tests/chest-opening-lifecycle.test.js',
  'ArcherPreview/tests/v03-title-save-journeys.test.js',
  'ArcherPreview/tests/v03-duel-mode.test.js',
  'ArcherPreview/tests/v03-funnel-and-r2.test.js',
  'ArcherPreview/tests/v03-character-menu.test.js',
  'ArcherPreview/tests/v03-menu-language.test.js',
  'ArcherPreview/tests/v03-shop-cart.test.js',
  'ArcherPreview/tests/v03-dialogue-menu.test.js',
  'ArcherPreview/tests/v03-ui-tone.test.js',
  'ArcherPreview/tests/v03-load-diagnostics.test.js',
  'ArcherPreview/tests/v03-return-gate.test.js',
  'ArcherPreview/tests/cave-portal-facing.test.js',
  'ArcherPreview/tests/v03-riding-horse.test.js',
  'ArcherPreview/tests/dodge-sprint-hud-integration.test.js',
  'ArcherPreview/tests/shield-hud-integration.test.js',
  'ArcherPreview/tests/equipment-draw-ranges.test.js',
  'ArcherPreview/tests/hud-layout.test.js',
  'ArcherPreview/tests/v03-riding-geometry.test.js',
  'ArcherPreview/tests/v03-riding-horse-path.test.js',
  'ArcherPreview/tests/v03-riding-audio.test.js',
  'ArcherPreview/tests/audio.test.js',
  'ArcherPreview/tests/ios-audio.test.js',
  'ArcherPreview/tests/v03-riding-wardrobe.test.js',
  'ArcherPreview/tests/v03-riding-transfer-pose.test.js',
  'ArcherPreview/tests/v03-riding-landing-cape.test.js',
  'ArcherPreview/tests/v03-game-viewport.test.js',
  'ArcherPreview/tests/viewport-resize.test.js',
  'ArcherPreview/tests/camera-zoom.test.js',
  'ArcherPreview/tests/v03-riding-gallop-trail.test.js',
  'ArcherPreview/tests/v03-riding-profile.test.js',
  'ArcherPreview/tests/v03-village-pets.test.js',
  'ArcherPreview/tests/v03-village-pet-models.test.js',
  'ArcherPreview/tests/v03-settlement-scenery.test.js',
  'ArcherPreview/tests/v03-cave-gate.test.js',
  'ArcherPreview/tests/v03-stale-build.test.js',
  'ArcherPreview/tests/v03-ui-scale.test.js',
  'ArcherPreview/tests/v03-ux-readability.test.js',
  'ArcherPreview/tests/v03-accessibility.test.js',
  'ArcherPreview/tests/v03-cinema-hud.test.js',
  'ArcherPreview/tests/v03-elena-fight.test.js',
  'ArcherPreview/tests/minimap-travel.test.js',
  'ArcherPreview/tests/v03-save-transfer.test.js',
  'ArcherPreview/tests/v03-batch74.test.js',
  'ArcherPreview/tests/v03-batch75.test.js',
  'ArcherPreview/tests/v03-batch76.test.js',
  'ArcherPreview/tests/v03-batch77.test.js',
  'ArcherPreview/tests/v03-s23-review-fixes.test.js',
  'ArcherPreview/tests/v03-batch78-polish.test.js',
  'ArcherPreview/tests/v03-alchemy-brew.test.js',
  'ArcherPreview/tests/v03-save-store.test.js',
  'ArcherPreview/tests/combat-runtime-core.test.js',
  'ArcherPreview/tests/v03-fresh-eyes-polish.test.js',
  'ArcherPreview/tests/v03-remaster-nature.test.js',
  'ArcherPreview/tests/v03-cave-sanctuary-domain.test.js',
  'ArcherPreview/tests/v03-thermal-guard.test.js',
  'ArcherPreview/tests/v03-cave-dungeon.test.js',
  'ArcherPreview/tests/v03-signature-combat-core.test.js',
  'ArcherPreview/tests/outdoor-camera-guard.test.js',
  'ArcherPreview/tests/v03-player-gaze.test.js',
 ]),
});

export function listTierTests(tier = 'all') {
 if (tier === 'all') return [...CI_TEST_TIERS.core, ...CI_TEST_TIERS.playable];
 if (!Object.hasOwn(CI_TEST_TIERS, tier)) {
  throw new Error(`Unknown CI test tier: ${tier} (expected all | ${Object.keys(CI_TEST_TIERS).join(' | ')})`);
 }
 return [...CI_TEST_TIERS[tier]];
}

function runCli(argv) {
 let tier = 'all';
 let concurrency = null;
 let exposeGc = false;
 let listOnly = false;
 for (const arg of argv) {
  if (arg === '--list') listOnly = true;
  else if (arg === '--expose-gc') exposeGc = true;
  else if (arg.startsWith('--tier=')) tier = arg.slice('--tier='.length);
  else if (arg.startsWith('--concurrency=')) concurrency = Number(arg.slice('--concurrency='.length));
 }
 const tests = listTierTests(tier);
 if (listOnly) {
  console.log(JSON.stringify({tier, count: tests.length, tiers: {core: CI_TEST_TIERS.core.length, playable: CI_TEST_TIERS.playable.length}, tests}, null, 2));
  return 0;
 }
 const nodeArgs = [];
 if (exposeGc) nodeArgs.push('--expose-gc');
 nodeArgs.push('--test');
 if (Number.isInteger(concurrency) && concurrency > 0) nodeArgs.push(`--test-concurrency=${concurrency}`);
 nodeArgs.push(...tests);
 const res = spawnSync(process.execPath, nodeArgs, {cwd: REPO_ROOT, stdio: 'inherit'});
 if (res.error) throw res.error;
 return res.status ?? 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 process.exit(runCli(process.argv.slice(2)));
}
