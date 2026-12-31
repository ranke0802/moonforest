// User 2026-12-29: "화면 확대하면 화질 좋은데 캐릭터와 점점 멀어질 수록 해상도 흐려지고 선명하지 못한 이유는 뭘까" ... "메인 케릭터 이야기임". The picture was drawn smaller than the screen and stretched.
import test from 'node:test';import assert from 'node:assert/strict';
import {defaultRenderScale,normalizeRenderScale,RENDER_SCALE_PERCENTAGES,renderPixelRatio,touchRatioLimit} from '../src/render-policy.js';
import {playerDetailBias,playerSharpBias} from '../src/player-detail.js';

test('a monitor starts crisp at 125% by default unless somebody chooses another scale',()=>{
 assert.equal(defaultRenderScale(),125);assert.equal(renderPixelRatio(1,'high',false,normalizeRenderScale(null)),1.25);assert.equal(renderPixelRatio(1,'high',false,100),1);assert.equal(renderPixelRatio(1,'high',false,150),1.5);assert.deepEqual(RENDER_SCALE_PERCENTAGES,[75,85,100,125,150]);
});
// 2027-01-01 (author: "최초 125%~ 줄여서 100% 정도로"): auto thermal profiles start at 125% and step down at most to 100% with no hidden DPR cap.
test('a phone starts at 125% and automatic thermal stepping lowers at most to 100% without hidden DPR caps',async()=>{
 const {THERMAL_PROFILES:T}=await import('../src/v03/thermal-guard.js');
 for(const p of [T.auto0,T.auto1,T.auto1fill,T.auto2,T.auto2b,T.auto2c,T.auto2d]){
  assert.equal(p.maxTouchPixelRatio,Infinity);
  assert.equal(touchRatioLimit(p,125),Infinity);
 }
 const s23=(quality,percent)=>[T.auto0,T.auto1,T.auto2,T.auto2b,T.auto2c,T.auto2d].map(p=>{
  const base=renderPixelRatio(2.8125,quality,true,100);
  const raw=renderPixelRatio(2.8125,quality,true,percent)*p.renderScaleMul;
  return +Math.max(percent<100?.75:base,Math.min(touchRatioLimit(p,percent),raw)).toFixed(3);
 });
 // high base=2.0 -> 125% = 2.5 down to 100% floor = 2.0
 assert.deepEqual(s23('high',125),[2.5,2.4,2.25,2.15,2.05,2]);
 // balanced base=1.5 -> 125% = 1.875 down to 100% floor = 1.5
 assert.deepEqual(s23('balanced',125),[1.875,1.8,1.688,1.613,1.537,1.5]);
 // explicit 100% stays at 100% floor across all auto thermal stages
 assert.deepEqual(s23('high',100),[2,2,2,2,2,2]);
 // explicit 150% steps 150% -> 120%
 assert.deepEqual(s23('balanced',150),[2.25,2.16,2.025,1.935,1.845,1.8]);
});
test('at the distance of play her painted strokes keep the sharpness they have near',()=>{
 for(const d of [6,8.5,9])assert.ok(Math.abs(playerSharpBias(d)-playerDetailBias(d)*1.55)<1e-12,d+' m');assert.ok(playerSharpBias(17)>-.45,'far off they still melt together');
});
