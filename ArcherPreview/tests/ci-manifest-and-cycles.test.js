// 2026-12-10 (R7): Verifies the CI test manifest integrity, GitHub Actions wiring,
// and guarantees zero static ESM import cycles across the entire ArcherPreview/src/ tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {CI_TEST_TIERS, REPO_ROOT, listTierTests, shardOf} from '../scripts/ci-test-manifest.mjs';

test('CI test manifest entries all exist on disk, contain no duplicates, and cover both tiers', () => {
 const all = listTierTests('all');
 assert.ok(CI_TEST_TIERS.core.length >= 70, `core tier count ${CI_TEST_TIERS.core.length}`);
 assert.ok(CI_TEST_TIERS.playable.length >= 115, `playable tier count ${CI_TEST_TIERS.playable.length}`);
 const seen = new Set();
 const duplicates = [];
 const missing = [];
 for (const rel of all) {
  if (seen.has(rel)) duplicates.push(rel);
  seen.add(rel);
  if (!existsSync(resolve(REPO_ROOT, rel))) missing.push(rel);
 }
 assert.deepEqual(duplicates, [], 'no duplicate CI test entries across tiers');
 assert.deepEqual(missing, [], 'every manifest test file exists on disk');
});

test('GitHub Actions workflow invokes ci-test-manifest.mjs for both core and playable tiers', () => {
 const yml = readFileSync(resolve(REPO_ROOT, '.github/workflows/pages.yml'), 'utf8');
 assert.match(yml, /node ArcherPreview\/scripts\/ci-test-manifest\.mjs --tier=core --concurrency=2/);
 assert.match(yml, /node ArcherPreview\/scripts\/ci-test-manifest\.mjs --tier=playable --expose-gc --concurrency=2/);
 // Preserves existing staging contract verified by edition-deployment.test.js
 assert.ok(yml.includes('node ArcherPreview/scripts/stage-edition-pages.mjs _site'));
});

test('the jobs that run side by side run every test file of both tiers once, and nothing is published without all of them', () => {
 const yml = readFileSync(resolve(REPO_ROOT, '.github/workflows/pages.yml'), 'utf8');
 assert.match(yml, /deploy:\n    needs: \[build, test\]/);
 const rows = [...yml.matchAll(/\{tier: (\w+), shard: (\d+\/\d+)\}/g)].map(([, tier, shard]) => ({tier, shard}));
 for (const tier of Object.keys(CI_TEST_TIERS)) {
  const run = rows.filter(row => row.tier === tier).flatMap(row => shardOf(listTierTests(tier), row.shard));
  assert.deepEqual([...run].sort(), [...listTierTests(tier)].sort(), tier);
 }
 assert.throws(() => shardOf(listTierTests('core'), '3/2'));
 // The five languages of the long walk: each in exactly one of its three files.
 const spoken = ['a', 'b'].flatMap(part => [...readFileSync(resolve(REPO_ROOT, `ArcherPreview/tests/v03-playthrough-words-${part}.test.js`), 'utf8').matchAll(/'(\w\w)'/g)].map(([, lang]) => lang));
 assert.deepEqual(['ko', ...spoken], ['ko', 'en', 'ja', 'vi', 'zh']);
});

test('entire ArcherPreview/src/ ESM module graph has zero static circular import cycles', () => {
 const srcRoot = resolve(REPO_ROOT, 'ArcherPreview/src');
 const files = [];
 function walk(dir) {
  for (const name of readdirSync(dir)) {
   const full = join(dir, name);
   const st = statSync(full);
   if (st.isDirectory()) walk(full);
   else if (name.endsWith('.js')) files.push(full);
  }
 }
 walk(srcRoot);
 assert.ok(files.length > 600, `scanned ${files.length} source modules`);

 const adj = new Map();
 const importRe = /^\s*import\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]/gm;
 const exportFromRe = /^\s*export\s+(?:[\s\S]*?\s+from\s+)['"](\.[^'"]+)['"]/gm;
 for (const file of files) {
  const txt = readFileSync(file, 'utf8');
  const deps = [];
  for (const re of [importRe, exportFromRe]) {
   re.lastIndex = 0;
   let match;
   while ((match = re.exec(txt))) {
    const target = resolve(dirname(file), match[1]);
    if (target.endsWith('.js') && target.startsWith(srcRoot)) deps.push(target);
   }
  }
  adj.set(file, [...new Set(deps)]);
 }

 const visit = new Map(); // 1=visiting, 2=done
 const stack = [];
 const cycles = [];
 function dfs(u) {
  visit.set(u, 1);
  stack.push(u);
  for (const v of adj.get(u) ?? []) {
   if (visit.get(v) === 1) {
    const start = stack.indexOf(v);
    cycles.push(stack.slice(start).concat(v).map(p => relative(srcRoot, p).replaceAll('\\', '/')).join(' -> '));
   } else if (!visit.get(v)) {
    dfs(v);
   }
  }
  stack.pop();
  visit.set(u, 2);
 }
 for (const file of files) if (!visit.get(file)) dfs(file);
 assert.deepEqual(cycles, [], 'zero static circular imports in ArcherPreview/src');
});
