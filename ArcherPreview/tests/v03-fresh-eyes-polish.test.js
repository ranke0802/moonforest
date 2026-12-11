// Regression coverage for the 2026-12-11 Fresh-Eyes Comprehensive Polish pass (Group A).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {WarriorV2Controller} from '../src/warrior-v2.js';
import {createCombatFeel} from '../src/v03/combat-feel.js';
import {GreatAttackCast} from '../src/v03/great-attack.js';
import {PlungeImpact} from '../src/v03/warrior-jump.js';
import {ElenaBrain} from '../src/elena-spec.js';
import {isRamBoss} from '../src/v03/riding-charge.js';
import {createDialogue} from '../src/v03/dialogue.js';
import {createAudioLiveness} from '../src/audio-liveness.js';
import {wipeSlot,writeSlotMeta} from '../src/v03/save-slots.js';
import {SKILL_COLUMNS} from '../src/v03/character-menu-data.js';
import {chapterWords} from '../src/v03/chapter-select.js';
import {DUEL_BOSSES} from '../src/v03/duel-mode.js';

test('short F-tap just guard does not force shieldPush or spend parry riposte, and wave consumes riposte once',()=>{
 const ctrl=new WarriorV2Controller({holdNow:()=>0});
 ctrl.stamina=100;ctrl.maxStamina=100;ctrl.staminaEnabled=true;
 assert.equal(ctrl.setShieldHeld(true),true);
 assert.equal(ctrl.shieldPending,true);
 // Simulate 0.3 just guard flagging the held shield action before release.
 ctrl.action.justGuarded=true;
 ctrl.setShieldHeld(false);
 assert.equal(ctrl.action,null,'just-guarded tap releases cleanly to idle instead of forcing shieldPush');
 assert.equal(ctrl.stamina,100,'no 20 stamina drained by accidental shieldPush');

 const mockCtrl={state:'shieldPush',action:{id:1}};
 const foe={kind:'wolf',brain:{hp:200,mode:'idle',serial:1},active:true,actor:{position:{x:2,y:0,z:0}}};
 const feel=createCombatFeel({camera:()=>null,controller:()=>mockCtrl,battle:()=>({combatCount:1,encounters:[foe]}),player:()=>({position:{x:0,y:0,z:0}}),reduced:()=>true,vibrate:()=>false,text:k=>k});
 feel.justGuard(foe);
 assert.equal(feel.parryCounterOpen,true);
 feel.note('enemy',foe,10,false);
 assert.equal(feel.parryCounterOpen,true,'shieldPush hit must not consume the parry riposte window');
 assert.equal(feel.inspect().parryRipostes,0);
 feel.wave(foe,true);
 assert.equal(feel.parryCounterOpen,false,'first sword wave hit consumes the parry riposte once');
 assert.equal(feel.inspect().parryRipostes,1);
 feel.dispose();
});

test('Starfall and Plunge AoE checks account for large boss radius at melee standoff',()=>{
 const cast=new GreatAttackCast(1,1,false,1);
 cast.impacted=true;cast.center={x:0,y:0,z:0}; // Lv.1 radius = 1.50 m
 // Alpha wolf centre at 2.20 m with radius 1.625 m overlaps the 1.50 m blast.
 assert.equal(cast.contains({x:0,y:0,z:2.2},null,0),false,'point-only misses');
 assert.equal(cast.contains({x:0,y:0,z:2.2},null,1.625),true,'circle-circle hits alpha wolf at standoff');

 const plunge=new PlungeImpact();
 plunge.place(0,0,0,1); // radius = 1.60 m
 assert.equal(plunge.contains({x:0,y:0,z:2.0},null,0),false);
 assert.equal(plunge.contains({x:0,y:0,z:2.0},null,1.625),true);
});

test('Elena 0.3 chapterMagic ringDue casts non-lethal Ring of Loss and phase-1 long poison clip is capped',()=>{
 const witch=new ElenaBrain({cast:3.0},{mourning:true,chapterMagic:true});
 witch.v03Phases=true;witch.summoned=true;witch.hp=witch.maxHp*.25;witch.movementTurn=3;
 witch.reposition();assert.equal(witch.moveKind,'charge');
 witch.finishReposition();
 assert.equal(witch.spell.pattern,'ring');
 assert.equal(witch.spell.magic,undefined,'must not accidentally cast instant-kill witchHands after charge');

 const saint=new ElenaBrain({mage_soell_cast_2:3.0,mage_soell_cast_3:3.33,mage_soell_cast_5:11.37},{mourning:false,chapterMagic:true});
 saint.start('mage_soell_cast_5','attack');
 assert.ok(saint.effectiveCastDuration<=3.4,'11.37 s clip is capped so phase-1 poison never freezes for 8+ s');
});

test('isRamBoss recognises chapter bosses like ghoul-warrior, and wipeSlot clears backup/preserved keys',()=>{
 assert.equal(isRamBoss({kind:'ghoul-warrior',brain:{profile:{boss:true}}}),true);
 assert.equal(isRamBoss({kind:'goblin-warrior',brain:{profile:{boss:false}}}),false);

 const store=new Map();
 const raw={
  get length(){return store.size;},
  key:i=>[...store.keys()][i]??null,
  getItem:k=>store.get(k)??null,
  setItem:(k,v)=>store.set(k,String(v)),
  removeItem:k=>store.delete(k),
 };
 writeSlotMeta(raw,'moonforest-0.3',1,{title:'테스트'});
 raw.setItem('moonforest-0.3:slot1:quest','{}');
 raw.setItem('moonforest-0.3:backup:slot1:v1','{}');
 raw.setItem('moonforest-0.3:preserved:slot1:v1','{}');
 assert.equal(wipeSlot(raw,'moonforest-0.3',1),true);
 assert.equal(raw.getItem('moonforest-0.3:slot1:quest'),null);
 assert.equal(raw.getItem('moonforest-0.3:backup:slot1:v1'),null);
 assert.equal(raw.getItem('moonforest-0.3:preserved:slot1:v1'),null);
});

test('dialogue.choose with escapeCloses:false refuses Escape so reward picks cannot auto-commit gold',async()=>{
 const {window,document}=parseHTML('<html><body></body></html>');
 let now=1000;
 const d=createDialogue({doc:document,now:()=>now,trusted:()=>false,later:fn=>{fn();return ()=>{};},blip:null});
 const picked=d.choose([{id:'leather',label:'Armor'},{id:'gold',label:'240 G'}],{escapeCloses:false});
 now=2000;
 document.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true,cancelable:true}),{code:'Escape'}));
 assert.equal(d.open,true,'Escape does not auto-select the last reward option');
 d.cancel();
 assert.equal(await picked,null);
 d.dispose();
});

test('audioLiveness.pulse keeps PC hidden sound alive and UI/locale polish invariants hold',async()=>{
 let tNow=0,beats=0,starves=0;
 const live=createAudioLiveness({
  doc:{hidden:true,addEventListener(){},removeEventListener(){}},
  view:{addEventListener(){},removeEventListener(){}},
  now:()=>tNow,playsHidden:()=>true,
  onBeat:()=>{beats++;},onStarve:()=>{starves++;},
  raf:()=>1,cancelRaf(){},every:()=>()=>{},
 });
 live.pulse();
 assert.equal(beats,1);assert.equal(starves,0);
 live.dispose();

 assert.equal(SKILL_COLUMNS,3,'unused empty 4th skill column removed');
 assert.equal(chapterWords('vi').chapters[0],'Chiến binh','Vietnamese chapter 1 warrior gender fixed');
 assert.equal(DUEL_BOSSES.bear.name,'그리즐리 베어');
 assert.equal(DUEL_BOSSES.wolf.name,'우두머리 · 늑대');

 for(const lang of ['ko','en','ja','vi','zh']){
  const pack=(await import(`../src/v03/locales/${lang}.js`)).default;
  assert.ok(pack.ui['char.swap'],lang+' char.swap');
  assert.ok(pack.ui['alchemy.stirBtnTouch'],lang+' alchemy.stirBtnTouch');
  assert.ok(pack.ui['alchemy.stirHintTouch'],lang+' alchemy.stirHintTouch');
  assert.doesNotMatch(pack.ui['alchemy.stirBtnTouch'],/Space/,lang+' touch stir button hides Space');
 }

 const bb=readFileSync(new URL('../src/boss-battle.js',import.meta.url),'utf8');
 assert.match(bb,/if\(this\.mourningWarmJob===job\)this\.mourningWarmJob=null;/,'mourningWarmJob cleared in finally so cave boss release is never permanently blocked');
 const sw=readFileSync(new URL('../public/resource-cache-0.3-r3.js',import.meta.url),'utf8');
 assert.match(sw,/wav/,'SW hashed cache covers Vite-emitted .wav audio');
 assert.match(sw,/addEventListener\('activate'[\s\S]*trimModuleCache/,'SW trims module cache on activate');
});
