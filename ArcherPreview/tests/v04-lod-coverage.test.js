import test from 'node:test';
import assert from 'node:assert/strict';
import {lodCoverageFor,VILLAGE_LOD_COVERAGE,villageLodTier} from '../src/village-lod.js';

test('touch screens keep the lighter tier table; a pointer-driven screen holds the sharper tiers farther out',()=>{
 const touch=lodCoverageFor(true),desktop=lodCoverageFor(false);
 assert.deepEqual(touch,{mid:.22,far:.035});assert.ok(desktop.mid<touch.mid&&desktop.far<touch.far);
 // Outside a browser the module uses the lighter table.
 assert.deepEqual(VILLAGE_LOD_COVERAGE,touch);assert.deepEqual([1,.1,.01].map(villageLodTier),[0,1,2]);
});
test('the thresholds stay above the derived far tiers',()=>{
 for(const table of [lodCoverageFor(true),lodCoverageFor(false)]){
  assert.ok(table.mid>table.far);
  // src/v04/detail-lod.js switches its first derived tier at .0009 of the screen.
  assert.ok(table.far>.0009,'authored far tier must switch before a derived tier');
 }
});
