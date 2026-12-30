// node scripts/look-water/bodies.mjs [--check] : the stones of the plains' stream that one has to walk round, written to src/generated/brook-stones.js.
// They come from the same plan the picture is grown from (water-grow.js planBank), so that nobody walks through a stone or stops before nothing. Run it after every change of that plan; tests/v04-look-water.test.js compares.
import fs from 'node:fs';
import {createGreatPlainsV03Terrain} from '../../src/great-plains-terrain.js';
import {PLAINS_STREAM} from '../../src/great-plains-layout-base.js';
import PLAINS from '../../src/generated/great-plains-placements.js';
import {calm,streamLine,wetRuns} from '../../src/v03/look/water-shape.js';
import {awayFromRoads,bodiesOf,planBank} from '../../src/v03/look/water-grow.js';
import {STREAM_LEVEL} from '../../src/v03/look/water-ground.js';
export function brookStones(){
 const terrain=createGreatPlainsV03Terrain(),h=(x,z)=>terrain.heightAt(x,z),run=calm(wetRuns(streamLine(PLAINS_STREAM,{step:.5,level:STREAM_LEVEL}),h).reduce((a,b)=>b.rows.length>a.rows.length?b:a));
 const rocks=PLAINS.filter(p=>p.kind==='rock'&&p.colliderRadius&&!p.background).map(p=>({x:p.x,z:p.z,r:p.colliderRadius*.92}));
 return bodiesOf(planBank(run,h,{avoid:awayFromRoads(run,rocks)}),h);
}
const file=new URL('../../src/generated/brook-stones.js',import.meta.url),text=()=>'// Made by scripts/look-water/bodies.mjs, not by hand: x, z, radius (m) of the stones in the plains\' stream that are higher than a step.\nexport default Object.freeze('+JSON.stringify(brookStones())+');\n';
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 if(process.argv.includes('--check')){if(fs.readFileSync(file,'utf8')!==text()){console.error('src/generated/brook-stones.js is old: node scripts/look-water/bodies.mjs');process.exit(1);}console.log('as planned');}
 else{fs.writeFileSync(file,text());console.log(brookStones().length,'stones');}
}
