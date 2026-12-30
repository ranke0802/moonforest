// Elena's ring: a lit circle, a dark band, warm mouths and a cold altar (src/v03/cave-arena-light.js).
import './helpers/november-cave.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENA_FLOOR,ARENA_FLOOR_GLSL,ARENA_LIGHT,arenaLight} from '../src/v03/cave-arena-light.js';
import {buildV03SanctuaryLightBytes} from '../src/cave-painted-light-runtime.js';
import {getCavePaintLight,caveRockPaintReceiver} from '../src/cave-painted-light.js';
import {createWitchCaveTerrain,caveClearance} from '../src/witch-cave-terrain.js';
import {CAVE_BOSS} from '../src/witch-cave-layout.js';

const bright=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
const map=getCavePaintLight(createWitchCaveTerrain(),{receiverAt:caveRockPaintReceiver}),before=buildV03SanctuaryLightBytes(map,{arena:false}),after=buildV03SanctuaryLightBytes(map);
const spot=(data,x,z)=>{const [rx,rz,rw,rh]=map.rect,i=(Math.floor((z-rz)/rh*map.height)*map.width+Math.floor((x-rx)/rw*map.width))*4;return [data[i],data[i+1],data[i+2]];};
const {x:X,z:Z}=CAVE_BOSS;

test('the ring was evenly lit and now falls from the circle to a dark band at the rock',()=>{
 const line=data=>[0,4,8,10,12,13].map(d=>bright(spot(data,X+d,Z)));
 const flat=line(before),shaped=line(after);
 assert.ok(Math.max(...flat)-Math.min(...flat)<10,'even before: '+flat.map(Math.round));
 assert.ok(shaped[0]>shaped[2]&&shaped[2]>shaped[4],'falls outwards: '+shaped.map(Math.round));
 assert.ok(shaped[0]>shaped[5]*2,'the band is clearly darker: '+shaped.map(Math.round));
 assert.ok(shaped[2]>=flat[2]*.95,'the fight itself is not darker than it was');
});

test('the two mouths are warm, the altar is cold',()=>{
 for(const mouth of ARENA_LIGHT.mouths){const [r,,b]=spot(after,mouth.x,mouth.z);assert.ok(r>b*1.5,'warm '+[r,b]);assert.ok(caveClearance(mouth.x,mouth.z)>1,'on the road');}
 const [r,g,b]=spot(after,ARENA_LIGHT.altar.x,ARENA_LIGHT.altar.z);assert.ok(b>r*2&&g>r,'cold '+[r,g,b]);
});

test('no walkable spot of the ring is darker than the road to it, and nothing outside the ring changes',()=>{
 const road=bright(spot(before,8,-27.6));let changed=0;
 for(let z=-54;z<=-6;z+=1.1)for(let x=3;x<=55;x+=1.1){
  const d=Math.hypot(x-X,z-Z),a=spot(before,x,z),b=spot(after,x,z);
  if(d>ARENA_LIGHT.fade+1)assert.deepEqual(b,a,`outside at ${x},${z}`);
  else if(a.some((v,i)=>v!==b[i]))changed++;
  if(d<CAVE_BOSS.r&&caveClearance(x,z)>0)assert.ok(bright(b)>=road*.85,`${bright(b).toFixed(0)} at ${x.toFixed(0)},${z.toFixed(0)}`);
 }
 assert.ok(changed>500);assert.equal(after.length,before.length);for(let i=3;i<after.length;i+=4)assert.equal(after[i],before[i],'the packed floor height stays');
});

test('the light has no step: neighbouring texels differ a little',()=>{
 for(let a=0;a<360;a+=15){let last=null;for(let d=0;d<24;d+=.25){const rgb=arenaLight(X+Math.sin(a)*d,Z+Math.cos(a)*d,[.2,.19,.35]),v=bright(rgb);if(last!==null)assert.ok(Math.abs(v-last)<.03,`${a} deg, ${d} m`);last=v;}}
});

test('the carved edge lies inside the walkable ring and its shader is plain float code',()=>{
 for(let a=0;a<360;a+=5){const s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180);assert.ok(caveClearance(X+s*ARENA_FLOOR.edge,Z+c*ARENA_FLOOR.edge)>0,`${a} deg`);}
 assert.equal(ARENA_FLOOR_GLSL.split('{').length,ARENA_FLOOR_GLSL.split('}').length);assert.equal(ARENA_FLOOR_GLSL.split('(').length,ARENA_FLOOR_GLSL.split(')').length);
 const code=ARENA_FLOOR_GLSL.replace(/\/\/.*$/gm,'').replace(/\bvec[234]\b/g,'');assert.deepEqual(code.match(/(?<![\w.])\d+(?![\w.])/g),null,'no integer literal in float maths');
 assert.ok(!/fwidth|dFdx/.test(code),'no derivative extension needed');
});
