// 2026-12-08 user: two or more foes struck at once; the others should hover near the hero.
// One attacker at a time (boss-encounter.js attack turn); a chapter foe waits a step outside its reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHAPTER_COMBAT,ChapterEnemyBrain} from '../src/v03/chapter-enemy-brain.js';

const clips={idle:1,walk:1,hit:1,death:3.5,attack:2};
const brain=kind=>{const b=new ChapterEnemyBrain(CHAPTER_COMBAT[kind],clips,kind);b.engaged=b.hasSight=true;return b;};

test('a chapter foe without the turn does not strike; it closes in only to a step outside its reach',()=>{
 const b=brain('goblin-warrior'),reach=CHAPTER_COMBAT['goblin-warrior'].reach;
 b.update(.36,reach+5);b.permit=false;
 assert.equal(b.update(.36,reach-.2).speed,0,'within reach: holds');assert.notEqual(b.mode,'attack');
 // Since December 2026 (0.3) a waiting foe circles outside its reach instead of freezing there: round the hero, not at him.
 const ring=b.update(.1,reach+1.2);assert.ok(ring.speed>0&&ring.speed<CHAPTER_COMBAT['goblin-warrior'].speed,'inside the waiting ring: circles');assert.equal(b.mode,'move');
 assert.ok(b.update(.1,reach+3).speed>0,'farther out: closes in');
 b.permit=true;b.update(.36,reach-.2);assert.equal(b.mode,'attack','strikes when its turn comes');
 b.permit=false;b.update(.05,reach-.2);assert.equal(b.mode,'attack','an attack under way is never taken back');
});

test('the encounter hands the turn to the foe whose attack is under way, and frees it with the battle',()=>{
 const source=readFileSync(new URL('../src/boss-encounter.js',import.meta.url),'utf8');
 assert.match(source,/turnFree=!dialoguePaused&&\(!turn\|\|!holder\|\|holder===this\|\|!holder\.active\|\|holder\.corpseGone\|\|!\(holder\.brain\?\.hp>0\)\|\|holderTooFar\|\|\(holder\.brain\.mode!=='attack'&&!holderWindup\)\)/);
 assert.match(source,/if\(turn&&turnFree&&\(this\.brain\.mode==='attack'\|\|[^)]*\)\)turn\.holder=this;/);
 assert.match(readFileSync(new URL('../src/boss-battle.js',import.meta.url),'utf8'),/if\(this\.world\.attackTurn\)this\.world\.attackTurn\.holder=null;/);
});
