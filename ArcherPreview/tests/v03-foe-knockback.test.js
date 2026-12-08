// 2026-12-08 user: goblins and the ghoul warrior knock the hero back; goblins attack in more than one way.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CHAPTER_COMBAT,ChapterEnemyBrain} from '../src/v03/chapter-enemy-brain.js';
import {CHAPTER_BOSS_ATTACKS} from '../src/v03/chapter-boss-attacks.js';
import {PlayerHitReaction} from '../src/hit-feedback.js';
import {BossEncounter} from '../src/boss-encounter.js';

const clips={idle:1,walk:1,hit:1,death:3.5,attack:2};

test('the goblin warrior cycles a cut, a lunge and a double cut, and each blow carries a shove',()=>{
 const b=new ChapterEnemyBrain(CHAPTER_COMBAT['goblin-warrior'],clips,'goblin-warrior');b.engaged=b.hasSight=true;
 const seen=[],pushes=[];
 for(let i=0;i<3;i++){
  b.wait=0;b.update(.01,.5);assert.equal(b.mode,'attack');seen.push(b.move.id);
  for(let t=0;t<40&&b.mode==='attack';t++)for(const e of b.update(.05,.5).events)pushes.push(e.push);
 }
 assert.deepEqual(seen,['goblin-cut','goblin-lunge','goblin-double']);
 assert.equal(pushes.length,4,'the double cut lands twice');
 assert.ok(pushes.every(p=>p>0)&&Math.max(...pushes)>=1,'every blow shoves; the strongest by a metre or more');
 assert.ok(CHAPTER_BOSS_ATTACKS['goblin-warrior'][1].startReach>1,'the lunge starts from further out');
});

test('the ghoul warrior and the goblin missiles knock back too',()=>{
 assert.ok(CHAPTER_BOSS_ATTACKS['ghoul-warrior'].flatMap(m=>m.hits).filter(h=>!h.heavy).every(h=>h.push>0));
 assert.ok(CHAPTER_COMBAT['goblin-archer'].push>0&&CHAPTER_COMBAT['goblin-shaman'].push>0);
});

test('a landed hit with a shove drives the player back that far instead of the 28 cm flinch',()=>{
 const reaction=new PlayerHitReaction(),player={position:new Vector3(0,0,0)};
 const enc=Object.assign(Object.create(BossEncounter.prototype),{externalHold:0,active:true,
  combat:{defense:0,hp:500,invulnerable:0,reaction,nodes:{}},player,onPlayerHit(){},onDamage(){},onChange(){}});
 enc.hitPlayer(10,new Vector3(0,0,-1),{critical:false,push:1.2});
 let moved=0;for(let i=0;i<60;i++)moved+=reaction.update(1/60,player);
 assert.ok(Math.abs(moved-1.2)<1e-6,`shoved ${moved}`);assert.ok(player.position.z>1.19);
 enc.combat.invulnerable=0;enc.hitPlayer(10,new Vector3(0,0,-1),{critical:false});
 assert.equal(reaction.distance,.28,'no shove: the usual flinch');
});
