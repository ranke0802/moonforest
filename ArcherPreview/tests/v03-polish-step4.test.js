// 0.3 polishing verification (2026-12-04): localized title stage copy,
// per-role cast cadence profiles, inline title crest, and zero-alloc particle slot reuse.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import ko from '../src/v03/locales/ko.js';
import en from '../src/v03/locales/en.js';
import ja from '../src/v03/locales/ja.js';
import vi from '../src/v03/locales/vi.js';
import zh from '../src/v03/locales/zh.js';
import {CAST_PROFILES} from '../src/v03/cast-models.js';
import {createTitleScreen} from '../src/v03/title-screen.js';
import {createEffectWorld} from '../src/effect-world.js';

test('title loading stage strings match the approved Korean copy and exist in all 5 locales',()=>{
 assert.equal(ko.ui['title.stage.ground'],'초원의 길을 펼치는 중이에요');
 assert.equal(ko.ui['title.stage.trees'],'숲과 나무를 그리고 있어요');
 assert.equal(ko.ui['title.stage.people'],'세계를 살아가는 사람들을 그리고 있어요');
 assert.equal(ko.ui['title.stage.critters'],'초원의 작은 짐승들을 깨우고 있어요');
 assert.equal(ko.ui['title.stage.beasts'],'사나운 들짐승들을 불러오고 있어요');
 assert.equal(ko.ui['title.stage.monsters'],'어둠 속 마물들이 고개를 들어요');
 const keys=['title.stage.ground','title.stage.trees','title.stage.people','title.stage.critters','title.stage.beasts','title.stage.monsters'];
 for(const [code,pack] of [['en',en],['ja',ja],['vi',vi],['zh',zh]]){
  for(const key of keys){
   assert.equal(typeof pack.ui[key],'string',`${code} has ${key}`);
   assert.ok(pack.ui[key].trim().length>0,`${code} ${key} is non-empty`);
  }
 }
});

test('CAST_PROFILES differentiates villager animation cadence and preserves innkeeper walk baseline',()=>{
 assert.ok(CAST_PROFILES.elder.animRate<CAST_PROFILES.innkeeper.animRate);
 assert.ok(CAST_PROFILES.innkeeper.animRate<CAST_PROFILES.youth.animRate);
 assert.ok(CAST_PROFILES.elder.walkRate<CAST_PROFILES.youth.walkRate);
 assert.equal(CAST_PROFILES.innkeeper.walkRate,1);
 for(const [role,profile] of Object.entries(CAST_PROFILES)){
  // Some have one of each since a clip did not suit their rig (cast-models.js says which and why).
  assert.ok(profile.fidgets.length>=1,`${role} has fidget clips`);
  assert.ok(profile.talk.length>=1,`${role} has talk clips`);
 }
});

test('title screen renders decorative inline SVG crest without altering logo text',()=>{
 const {document}=parseHTML('<!doctype html><html><body></body></html>');
 const screen=createTitleScreen({doc:document});
 try{
  const logo=document.querySelector('.v03-title-logo');
  const crest=document.querySelector('.v03-title-crest');
  assert.equal(logo?.textContent,'MOONFOREST');
  assert.ok(crest,'crest wrapper exists');
  assert.equal(crest.getAttribute('aria-hidden'),'true');
  const svg=crest.querySelector('svg');
  assert.ok(svg,'inline SVG crest rendered');
  assert.equal(svg.querySelectorAll('rect').length,2,'A-1 minimal pixel dot + left-aligned fade rule');
  assert.equal(svg.querySelector('linearGradient')?.getAttribute('id'),'v03-crest-fade');
 }finally{
  screen.dispose();
 }
});

test('effect-world emits and recycles bursts cleanly without errors after zero-alloc slot reuse',async()=>{
 const engine=new NullEngine();
 const scene=new Scene(engine);
 const world=createEffectWorld(scene);
 try{
  await world.warm();
  world.setMode('rich');
  const origin=new Vector3(1,1,2);
  for(let cycle=0;cycle<4;cycle++){
   assert.equal(world.burst(origin,{coverage:.05}),true);
   assert.ok(world.inspect().activeSlots>0);
   for(let f=0;f<80;f++)world.update(1/60);
   assert.equal(world.inspect().activeSlots,0);
  }
  assert.equal(world.burst(origin,{coverage:.05}),true);
  world.clear();
  assert.equal(world.inspect().activeSlots,0);
 }finally{
  world.dispose();
  scene.dispose();
  engine.dispose();
 }
});
