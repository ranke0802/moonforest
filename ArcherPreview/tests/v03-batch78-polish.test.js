import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene} from '@babylonjs/core';
import {createRift} from '../src/v03/elena-cinema.js';
import {createMagicView} from '../src/v03/elena-magic-view.js';
import {createPlayHud} from '../src/v03/play-hud.js';
import {ElenaBrain} from '../src/elena-spec.js';
import {BossHealthBars} from '../src/boss-health-bar.js';
import {REGULAR_WOLF_VARIANTS} from '../src/regular-wolf-spec.js';
import {ACTOR_DEFINITIONS} from '../src/actor-definitions.js';
import {CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import {speaker,tr,useLanguage} from '../src/v03/i18n.js';

const readSrc=rel=>readFileSync(new URL('../'+rel,import.meta.url),'utf8');

test('title screen locks 0.3 default to great plains, reveals menu early, and fades in the alpha wolf cleanly',()=>{
 const main=readSrc('src/main.js'),boot=readSrc('src/v03/boot.js'),attract=readSrc('src/v03/boot-attract.js');
 assert.match(main,/character='warrior-plains'/,'0.3 title boots on the fixed great-plains showcase');
 assert.match(boot,/const TITLE_FOE_FADE_SECONDS=1\.35;/);
 assert.match(attract,/function setFoeVisibility\(foe,\s*alpha\)/);
 assert.match(attract,/if\s*\(state\.attractFade\s*<\s*1\)\s*\{[\s\S]*setFoeVisibility\(foe,\s*alpha\)/,'alpha wolf fades in smoothly from hazy to solid');
 assert.match(attract,/for\s*\(const foe of battle\.encounters\s*\?\?\s*\[\]\)\s*setFoeVisibility\(foe,\s*1\)/,'stopAttract always restores full visibility');
 assert.match(boot,/if\(gameState\(\)\.character!=='warrior-plains'&&typeof api\.travel==='function'\)\{[\s\S]*api\.travel\('warrior-plains'\)/,'returning to title from another map restores great-plains showcase');
});

test('prologue shield-corrected webp art and crimson/ember presentation rules are bundled',()=>{
 for(const rel of ['src/v03/prologue/00.webp','src/v03/prologue/00-hd.webp']){
  const bytes=readFileSync(new URL('../'+rel,import.meta.url));
  assert.ok(bytes.length>100_000,rel+' should be a real high-res image');
  assert.equal(bytes.subarray(0,4).toString('ascii'),'RIFF',rel+' RIFF header');
  assert.equal(bytes.subarray(8,12).toString('ascii'),'WEBP',rel+' WEBP signature');
 }
 const css=readSrc('src/v03/v03.css');
 assert.match(css,/@keyframes v03-ember/);
 assert.match(css,/\.v03-banner\[data-tone="crimson"\]/);
});

test('Vivian rift creates vortex, shards, ground glow and light pillar and disposes cleanly',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 const before=[scene.meshes.length,scene.materials.length,scene.geometries.length].join('/');
 const rift=createRift(scene);
 assert.deepEqual(rift.meshes.map(m=>m.name),['v03-elena-rift','v03-elena-rift-shards','v03-elena-rift-ground','v03-elena-rift-pillar']);
 assert.ok(rift.meshes.every(m=>!m.isEnabled()));
 rift.set(1,0,2,.7,{height:2.8,glow:1.1,time:1.2});
 assert.equal(rift.meshes[0].isEnabled(),true);
 assert.equal(rift.meshes[1].isEnabled(),true);
 assert.equal(rift.meshes[2].isEnabled(),true);
 assert.equal(rift.meshes[3].isEnabled(),false);
 rift.setPillar(1,0,2,.85,{height:2.4,radius:1.1,time:1.5});
 assert.equal(rift.meshes[3].isEnabled(),true);
 rift.hide();
 assert.ok(rift.meshes.every(m=>!m.isEnabled()));
 rift.dispose();
 assert.equal([scene.meshes.length,scene.materials.length,scene.geometries.length].join('/'),before,'zero leaked meshes/materials/geometries');
 scene.dispose();engine.dispose();
});

test('Elena phase-1 chapter magic cycles across all 6 bundled cast clips while preserving spell spec',()=>{
 const durations={
  Elena_Idle:2,Walking:1.2,
  mage_soell_cast_2:2.4,mage_soell_cast_3:2.4,mage_soell_cast_4:2.4,
  mage_soell_cast_5:2.4,mage_soell_cast_6:2.4,mage_soell_cast_7:2.4,
 };
 const brain=new ElenaBrain(durations,{mourning:false,chapterMagic:true});
 const rayClips=[],poisonClips=[];
 // 0.4: five spells in a bag; each spell keeps turning through clips of its own.
 const cast=magic=>{for(let i=0;i<30;i++){brain.poisonWait=0;const spec=brain.cast();if(spec.magic===magic)return spec;}assert.fail(magic+' never came');};
 for(let i=0;i<3;i++){cast('ray');rayClips.push(brain.state);}
 assert.ok(rayClips.every(clip=>['mage_soell_cast_6','mage_soell_cast_4','mage_soell_cast_7'].includes(clip)),rayClips.join());
 for(let i=0;i<3;i++){cast('poison');poisonClips.push(brain.state);}
 assert.ok(poisonClips.every(clip=>['mage_soell_cast_2','mage_soell_cast_3','mage_soell_cast_5'].includes(clip)),poisonClips.join());
 // Never the same spell twice in a row, and the death ray at most once in a round of five.
 const seen=[];for(let i=0;i<60;i++){brain.poisonWait=0;seen.push(brain.cast().magic);}
 assert.ok(seen.every((magic,i)=>i===0||magic!==seen[i-1]),seen.join());// From 6 m her own circle (drain) does not reach, so four spells share the turns; from 4 m all five do.
 assert.ok(seen.filter(magic=>magic==='ray').length<=16,seen.join());brain.distance=4;
 const near=[];for(let i=0;i<60;i++){brain.poisonWait=0;near.push(brain.cast().magic);}assert.equal(new Set(near).size,5);assert.ok(near.filter(magic=>magic==='ray').length<=13,near.join());
});

test('Elena cast aura renders while chanting and clears cleanly on hide and dispose',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 const before=[scene.meshes.length,scene.materials.length,scene.geometries.length].join('/');
 const view=createMagicView(scene,false);
 assert.ok(view.castAura&&view.castAura.name==='elena-cast-aura','castAura mesh created');
 assert.equal(view.castAura.isEnabled(),false);
 view.castAura.setEnabled(true);
 assert.equal(view.castAura.isEnabled(),true);
 view.castAura.setEnabled(false);
 view.dispose();
 assert.equal([scene.meshes.length,scene.materials.length,scene.geometries.length].join('/'),before,'cast aura leaves nothing behind');
 scene.dispose();engine.dispose();
});

test('play HUD banner preserves crimson wave tone both immediately and through the banner queue',ctx=>{
 ctx.mock.timers.enable({apis:['setTimeout']});
 const {document}=parseHTML('<html><body><div id="mount"></div></body></html>');
 let now=1000;
 const hud=createPlayHud({doc:document,mount:document.querySelector('#mount'),now:()=>now,onInteract(){}});
 ctx.after(()=>hud.dispose());
 const banner=document.querySelector('.v03-banner');
 hud.flash('1차 습격 시작!',{now:true,seconds:2.6,tone:'crimson'});
 assert.equal(banner.dataset.tone,'crimson');
 assert.equal(banner.textContent,'1차 습격 시작!');
 // Queued crimson banner keeps its tone after current banner finishes.
 hud.flash('2차 습격 시작!',{seconds:2.6,tone:'crimson'});
 now+=2700;ctx.mock.timers.tick(2700);
 assert.equal(banner.dataset.tone,'crimson');
 assert.equal(banner.textContent,'2차 습격 시작!');
 // Plain banner clears tone.
 now+=2700;hud.flash('일반 안내');
 assert.equal(banner.dataset.tone,undefined);
});

test('wagon crash impact, NPC turn smoothing, and Vivian 1:1 shroud/departure contracts are wired',()=>{
 const boot=readSrc('src/v03/boot.js'),story=readSrc('src/v03/story.js'),fight=readSrc('src/v03/elena-fight.js'),cast=readSrc('src/v03/cast-models.js');
 assert.match(boot,/surfaceImpact\(point,heavy,cracked,kind=[^,]+,allowScene=false\)/);
 assert.match(story,/surfaceImpact\?\.\(.*true\)/);
 assert.match(cast,/const wantYaw=Math\.atan2\([^)]+\)/);
 assert.match(cast,/turnToward\(wantYaw,dt\*1\.35\)/);
 assert.match(cast,/turnToward\(wantYaw,dt\*2\.1\)/);
 assert.doesNotMatch(fight,/\.scaling\.setAll\(\.35\+/,'Joachim shroud no longer pops up as a 0.35 miniature');
 assert.doesNotMatch(fight,/\.scaling\.setAll\(Math\.max\(\.05,/,'departure no longer shrinks characters to 0.05');
});

test('NPC role-prefixed names, updated monster names, and 0.3 death health bar without defeated suffix',async()=>{
 await useLanguage('ko');
 assert.equal(speaker('제프리'),'정찰병 · 제프리');
 assert.equal(speaker('약초사'),'약제사 · 제나');
 assert.equal(speaker('여관 주인'),'여관주인 · 밀로나');
 assert.equal(speaker('양아버지'),'검술교관 · 발탄');
 assert.equal(speaker('마부'),'마부 · 군타');
 assert.equal(speaker('촌장'),'촌장 · 오르반');
 assert.equal(speaker('대장장이'),'대장장이 · 가릭');
 assert.equal(speaker('할머니'),'할리파 할머니');
 assert.equal(ACTOR_DEFINITIONS['alpha-wolf.r8'].label,'우두머리 · 늑대');
 assert.equal(ACTOR_DEFINITIONS['guardian-bear.standard'].label,'그리즐리 베어');
 assert.equal(ACTOR_DEFINITIONS['elena.fallen'].label,'타락한 성녀 · 엘레나');
 assert.equal(ACTOR_DEFINITIONS['elena.mourning'].label,'비탄의 마녀 · 엘레나');
 assert.equal(REGULAR_WOLF_VARIANTS['gray-wolf'].label,'회색 · 늑대');
 assert.equal(REGULAR_WOLF_VARIANTS['stylized-wolf'].label,'평원 · 늑대');
 assert.equal(REGULAR_WOLF_VARIANTS['wolf-3'].label,'어둠갈기 · 늑대');
 assert.equal(CHAPTER_COMBAT['hobgoblin-boss'].name,'홉 · 고블린');
 assert.equal(CHAPTER_COMBAT['goblin-shaman'].name,'주술사 · 고블린');
 assert.equal(CHAPTER_COMBAT['goblin-archer'].name,'궁수 · 고블린');
 assert.equal(CHAPTER_COMBAT['goblin-warrior'].name,'전사 · 고블린');
 assert.equal(CHAPTER_COMBAT['ghoul-warrior'].name,'전사 · 구울');
 assert.equal(CHAPTER_COMBAT.zombie.name,'좀비');
 // 0.3 monster health bars show only the monster name on death (never "여우 · 격파").
 const {document}=parseHTML('<html><body><div><div id="boss-hud"><progress></progress><span class="sr-only"></span><span></span></div></div></body></html>');
 const bars=new BossHealthBars(document.getElementById('boss-hud'),{showNumbers:false,underFeet:true,yieldToPlayer:true});
 const fox={id:1,active:true,kind:'wolf',regularWolfId:'fox',displayName:'여우',actor:{position:{x:0,y:0,z:0}},brain:{hp:0,maxHp:180,label:'격파',mode:'dead',stagger:0},healthBarPosition:()=>({x:0,y:1,z:0})};
 const projection={project:()=>({visible:true,x:100,y:100})};
 bars.update({activeCamera:{target:{x:0,y:0,z:0}}},[fox],projection,{playerPosition:{x:0,y:0,z:0}});
 assert.equal(bars.items.get(1).text.textContent,'여우','dead monster bar shows only its name');
 await useLanguage('en');
 assert.equal(tr('그리즐리 베어'),'Grizzly Bear');
 assert.equal(tr('홉 · 고블린'),'Hobgoblin');
 await useLanguage('ko');
});
