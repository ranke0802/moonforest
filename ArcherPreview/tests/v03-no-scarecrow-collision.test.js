import test from 'node:test';
import assert from 'node:assert/strict';
import {mapNavigation} from '../src/world.js';
import {TRAINING_OBSTACLES} from '../src/forest-layout.js';

// Astra 0014 (2026-11-29): 0.3 removed the practice scarecrow from every map, but its 0.3 m body
// stayed in the movement obstacles (village -1,-4; plains -55,37; forest -1,-4; cave spawn).
// 0.3 has none; 0.2 keeps it. The authored-map navigation starts from this one, so it follows.
const maps={village:{village:true},plains:{village:true,plains:true},forest:{village:true,forest:true},cave:{village:true,cave:true}};
const dummies=navigation=>navigation.obstacles.filter(o=>TRAINING_OBSTACLES.some(t=>t.id===o.id));
for(const [name,flags] of Object.entries(maps)){
 test(`${name}: no scarecrow body in 0.3, kept in 0.2`,()=>{
  const v03=mapNavigation({...flags,placements:[],gameplayV03:true});
  assert.deepEqual(dummies(v03),[],'0.3 has no scarecrow obstacle');
  const spot=name==='plains'?{x:-55,z:37}:name==='cave'?null:{x:-1,z:-4};
  if(spot)assert.equal(v03.obstacles.some(o=>Math.hypot(o.x-spot.x,o.z-spot.z)<.05&&o.radius===.3),false,'nothing left at the old spot');
  const v02=mapNavigation({...flags,gameplayV03:false});
  assert.equal(dummies(v02).length,1,'0.2 keeps its scarecrow');
 });
}
