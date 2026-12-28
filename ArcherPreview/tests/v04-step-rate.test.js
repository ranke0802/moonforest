// Legs that go no faster than legs do (2026-12-29, user: "엘레나 달리기나 말타는 부분이 너무 빠르게 움직임").
import test from 'node:test';
import assert from 'node:assert/strict';
import {EASED,SKIRT_PACE,stepRate} from '../src/v03/step-rate.js';
import {horseRate} from '../src/v03/horse-gait.js';
import {ELENA_PACE} from '../src/v03/elena-motion.js';
import {RIDING_STATS} from '../src/v03/riding-wardrobe.js';
import {defaultMovementSpeed} from '../src/movement-speed-settings.js';
import {WARRIOR_SIZE_RATIO} from '../src/player-dimensions.js';

// The player's own paces as they stand in the settings (warrior-v3-mobile2k.json speeds.run).
const base=4.4371*WARRIOR_SIZE_RATIO,{walk,sprint}=defaultMovementSpeed(),RUN=.6333,GALLOP=.6;
test('Elena takes at most three and three quarter steps a second, also at a sprint',()=>{
 const steps=speed=>2/RUN*stepRate(speed*SKIRT_PACE/ELENA_PACE.run);
 assert.ok(steps(base*walk)<3.25,'running '+steps(base*walk));assert.ok(steps(base*sprint)<3.75,'sprinting '+steps(base*sprint));
 assert.ok(base*sprint*SKIRT_PACE>base*walk*SKIRT_PACE*1.2,'a sprint is still a sprint');
});
test('the horse goes two to two and a half strides a second, and at most three in a charge',()=>{
 const strides=speed=>horseRate('Horse_Gallop',speed)/GALLOP,usual=base*walk*RIDING_STATS.speedMultiplier,run=usual*RIDING_STATS.runMultiplier;
 assert.ok(strides(usual)<2.25,'riding '+strides(usual));assert.ok(strides(run)<2.5,'running '+strides(run));assert.ok(strides(run*RIDING_STATS.gallopOverRun)<3,'charge '+strides(run*RIDING_STATS.gallopOverRun));
 assert.ok(usual>base*sprint,'faster than anybody on foot');
});
test('the eased rate is the plain one up to its threshold and grows without a jump after it',()=>{
 for(const e of Object.values(EASED)){assert.equal(stepRate(.7,e),.7);assert.equal(stepRate(e.from,e),e.from);let last=0;for(let r=.5;r<4;r+=.01){const q=stepRate(r,e);assert.ok(q>last&&q<=r+1e-9);last=q;}}
});
