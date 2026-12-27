// 2026-12-28, user: only cuts from Vom Tag stagger; nothing breaks off a foe's blow but a parry or a guard; after a parry Vom Tag throws down, the rest
// knocks back. For every foe.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BLADE,createBladeRules,isStriking} from '../src/v03/blade-rules.js';
import {CHAPTER_COMBAT,ChapterEnemyBrain} from '../src/v03/chapter-enemy-brain.js';
import {BossBrain} from '../src/boss-spec.js';
import {ElenaBrain} from '../src/elena-spec.js';
import {GoblinBrain} from '../src/goblin-spec.js';
import {WolfBrain} from '../src/wolf-spec.js';
import {WolfV02Brain} from '../src/wolf-v02-spec.js';
import {RegularBoarBrain} from '../src/regular-boar-brain.js';
import {evaluateSwordParry} from '../src/v03/sword-parry.js';

const any=new Proxy({},{get:()=>2,has:()=>true});
const FOES={
 ...Object.fromEntries(Object.keys(CHAPTER_COMBAT).map(kind=>[kind,()=>{const b=new ChapterEnemyBrain(CHAPTER_COMBAT[kind],{idle:1,walk:1,hit:1,death:3.5,attack:2},kind);b.engaged=b.hasSight=true;return b;}])),
 bear:()=>new BossBrain(any),goblin:()=>new GoblinBrain(any),wolf:()=>new WolfBrain(any),saint:()=>new ElenaBrain(any),alpha:()=>new WolfV02Brain(any),boar:()=>{const b=new RegularBoarBrain(any);b.boarPreparation=null;return b;},
};
const foeOf=make=>{const brain=make();brain.hp=brain.maxHp=100000;return {brain,kind:'x',knockVelocity:{x:0,z:0,set(x,y,z){this.x=x;this.z=z;}}};};
const strike=foe=>{const b=foe.brain;if(b.start)b.start(b.state,'attack');else b.change('attack','attack');b.stagger=0;assert.ok(isStriking(b));};
const cut=(rules,foe,roof)=>{assert.equal(foe.brain.hit(rules.take(foe,{damage:10},{roof})),true);rules.shove(foe,0,1);return rules.verdict;};

test('every foe: a cut wounds it, one from Vom Tag staggers it once in a while, and its own blow goes on under either',()=>{
 for(const [kind,make] of Object.entries(FOES)){
  const rules=createBladeRules(),foe=foeOf(make),b=foe.brain;
  let hp=b.hp,mode=b.mode;assert.equal(cut(rules,foe,false),'none',kind);assert.ok(b.hp<hp&&!(b.stagger>0)&&b.mode===mode,kind+': hurt, not staggered');assert.equal(foe.knockVelocity.z,0);
  assert.equal(cut(rules,foe,true),'stagger',kind);assert.ok((b.stagger>0||b.mode==='hit')&&b.mode!=='down',kind+' staggers and stands');
  // Up and down, up and down: the next ones do not hold it there.
  b.stagger=0;const was=b.serial;rules.step(.5);assert.equal(cut(rules,foe,true),'none',kind);assert.ok(!(b.stagger>0)&&b.serial===was);rules.step(BLADE.stagger.again);assert.equal(cut(rules,foe,true),'stagger');
  for(const roof of [false,true]){strike(foe);rules.step(5);const {serial,time,state}=b;for(let i=0;i<5;i++)assert.equal(cut(rules,foe,roof),'none',kind);assert.ok(b.mode==='attack'&&b.state===state&&b.serial===serial&&b.time===time&&!(b.stagger>0),kind+' goes on with its blow');}
 }
});
test('every foe: open after a parry, Vom Tag throws it down and any other cut knocks it back; not for ever, and not once it strikes again',()=>{
 for(const [kind,make] of Object.entries(FOES)){
  const rules=createBladeRules(),foe=foeOf(make),b=foe.brain;
  strike(foe);b.parry();b.stagger=Math.max(b.stagger,1.8);rules.open(foe);assert.equal(cut(rules,foe,false),'back',kind);assert.ok(b.mode!=='down'&&(b.stagger>0||b.mode==='hit')&&foe.knockVelocity.z>4,kind+' is knocked back');
  assert.equal(cut(rules,foe,true),'fall',kind);assert.equal(b.mode,'down',kind+' goes down');assert.equal(rules.isOpen(foe),false);
  const other=foeOf(make);strike(other);other.brain.parry();rules.open(other);rules.step(BLADE.open.seconds+.1);other.brain.stagger=0;assert.equal(rules.isOpen(other),false,'it closes');
  const third=foeOf(make);strike(third);third.brain.parry();rules.open(third);third.brain.stagger=0;strike(third);assert.equal(cut(rules,third,true),'none',kind+': striking again');
 }
});
test('a guard only checks it',()=>{const rules=createBladeRules(),foe=foeOf(FOES.goblin);strike(foe);const at=foe.brain.serial;rules.check(foe);assert.equal(foe.checked,BLADE.check.seconds);assert.equal(foe.brain.serial,at);assert.equal(foe.brain.mode,'attack');});
test('a cut turns a blow only when it goes to the side the blow comes from',()=>{
 const at=(toGuard,line)=>evaluateSwordParry({eligible:true,line,lsState:{active:true,mode:'lever_move',currentGuard:'vom_tag',toGuard,phase:.3,transition:{isStrike:true}},guardChangeAge:9},{}).outcome;
 assert.equal(at('alber','high_left'),'none','straight down, without looking');assert.equal(at('ochs_left','high_left'),'clash_parry','to its own side');assert.equal(at('alber',null),'clash_parry','a blow without a line: as before');
});

test('the witch of sorrow: no cut stirs her; a parry opens her, and Vom Tag then breaks her stance',()=>{
 const rules=createBladeRules(),foe=foeOf(()=>{const b=new ElenaBrain(any,()=>.5,{mourning:true});b.mourning=true;b.chapterMagic=true;return b;}),b=foe.brain;
 strike(foe);const at=b.serial;for(const roof of [false,true])assert.equal(cut(rules,foe,roof),'none');assert.equal(b.serial,at);b.parry();b.stagger=.2;rules.open(foe);assert.equal(cut(rules,foe,true),'fall');assert.ok(b.stagger>=1&&b.mode!=='down');
});
