// User 2026-12-29: "화면 확대하면 화질 좋은데 캐릭터와 점점 멀어질 수록 해상도 흐려지고 선명하지 못한 이유는 뭘까" ... "메인 케릭터 이야기임". The picture was drawn smaller than the screen and stretched.
import test from 'node:test';import assert from 'node:assert/strict';
import {defaultRenderScale,normalizeRenderScale,RENDER_SCALE_PERCENTAGES,renderPixelRatio,touchRatioLimit} from '../src/render-policy.js';
import {playerDetailBias,playerSharpBias} from '../src/player-detail.js';

test('a monitor is drawn at its own pixels unless somebody chooses less',()=>{
 assert.equal(defaultRenderScale(),100);assert.equal(renderPixelRatio(1,'high',false,normalizeRenderScale(null)),1);assert.equal(renderPixelRatio(1,'high',false,150),1.5);assert.deepEqual(RENDER_SCALE_PERCENTAGES,[75,85,100,125,150]);
});
test('a phone draws more than its usual limit only for whoever chose more, and not while it is hot (user 2026-12-29: blurred figures at play distance)',async()=>{
 const {THERMAL_PROFILES:T}=await import('../src/v03/thermal-guard.js');
 for(const percent of [75,85,100])for(const p of Object.values(T))assert.equal(touchRatioLimit(p,percent),p.maxTouchPixelRatio);
 const s23=percent=>[T.auto0,T.auto1,T.auto2].map(p=>Math.min(touchRatioLimit(p,percent),renderPixelRatio(2.8125,'balanced',true,percent)*p.renderScaleMul));
 assert.deepEqual(s23(100).map(v=>+v.toFixed(3)),[1.5,1.4,1.3]);assert.deepEqual(s23(150).map(v=>+v.toFixed(3)),[2.25,2.1,1.3]);
});
test('at the distance of play her painted strokes keep the sharpness they have near',()=>{
 for(const d of [6,8.5,9])assert.ok(Math.abs(playerSharpBias(d)-playerDetailBias(d)*1.55)<1e-12,d+' m');assert.ok(playerSharpBias(17)>-.45,'far off they still melt together');
});
