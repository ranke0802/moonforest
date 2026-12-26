// The status window's damage rows are the fight's own numbers (src/v03/strike-power.js, 2026-12-22): checked against the
// strike sampler, every cut the guards can make, the party's light and cuts, and the window itself in five languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseHTML} from 'linkedom';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {PlayerStrikeSampler} from '../src/player-strikes.js';
import {boostSwordStrike} from '../src/equipment-stats.js';
import {rearDamage} from '../src/combat-damage.js';
import {classifyTransition,GUARDS} from '../src/longsword-review/meisterhau-data.js';
import {HEAVY_BONUS} from '../src/v03/combat-feel.js';
import {levelAttack} from '../src/v03/character-progression.js';
import {allyBolt,allyCut,allySwing,blowsOf,blowText,guardCutDamage,lightBolt,lightLance} from '../src/v03/strike-power.js';
import {createCharacterMenu} from '../src/v03/character-menu.js';
import {setPack} from '../src/v03/i18n.js';

// Where a foe stands in front of the player: the hit lands with the rounding the encounter uses, no rear bonus.
const landed=base=>rearDamage(base,{x:0,z:1},{x:0,z:0},0).damage;
const row=(style,attack,key)=>blowsOf({style,attack}).find(item=>item.key===key);

test('the quick combo is what the strike sampler hands to the fight, with weapon and level',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const sword=new TransformNode('sword',scene),attack=6+levelAttack(4),swings=[];
 for(const [state,times] of [['slash',[.5]],['attack',[.8,1.4]]]){
  const sampler=new PlayerStrikeSampler(),hits=[];
  for(const [i,time] of times.entries())for(const contact of sampler.sample({actionId:i+1,state,clipTime:time},sword,null,true,0,attack).contacts)hits.push(landed(contact.window.damage));
  swings.push(hits);
 }
 assert.deepEqual(row('longsword',attack,'quick').swings,swings);
 assert.equal(blowText(row('longsword',8,'quick')),'28 → 26+28');
});

test('every cut from guard to guard lands inside the shown range, and both ends are real cuts',()=>{
 const attack=9,{from,to}=row('longsword',attack,'guard'),seen=new Set();
 const cuts=[{arcStyle:'thrust',isStrike:true,powerTier:2}];
 for(const a of Object.keys(GUARDS))for(const b of Object.keys(GUARDS))if(a!==b)for(const inBind of [false,true])cuts.push(classifyTransition(a,b,{inBind}));
 for(const tr of cuts)if(tr.isStrike){const damage=landed(boostSwordStrike({damage:guardCutDamage(tr)},attack).damage);assert.ok(damage>=from&&damage<=to,`${tr.kind}: ${damage}`);seen.add(damage);}
 assert.equal(Math.min(...seen),from);assert.equal(Math.max(...seen),to);
 // A shield in the other hand keeps the same cuts; the runtime asks the same table.
 assert.deepEqual(blowsOf({style:'shield',attack}),blowsOf({style:'longsword',attack}));
 assert.match(fs.readFileSync(new URL('../src/v03/v03-longsword-runtime.js',import.meta.url),'utf8'),/const baseDmg = guardCutDamage\(tr\);/);
});

test('without the guards the held heavy blow stands in, each part of its burst with the bonus of the fight',()=>{
 const heavy=boostSwordStrike({damage:64,burst:[20,20,24]},7+HEAVY_BONUS);
 assert.deepEqual(row('plain',7,'heavy').swings,[heavy.burst]);assert.equal(row('plain',7,'guard'),undefined);
});

test('Elena shows her light, not a sword bonus; the companions keep the numbers they had',()=>{
 const rows=blowsOf({style:'light',attack:8});
 assert.deepEqual(rows.map(item=>item.key),['bolt','lance']);
 assert.deepEqual(rows.map(blowText),[String(Math.round(24+8*.95)),Math.round(74+8*2.6)+' – '+Math.round((74+8*2.6)*1.2)]);
 assert.equal(lightBolt(10),33.5);assert.equal(lightLance(10),100);
 assert.equal(allyBolt(10),30.5);assert.equal(allyCut(10,1.3),35.5*1.3);assert.equal(allySwing(10,1.1),40.5*1.1);
 // party.js holds no formula of its own beside the table.
 assert.doesNotMatch(fs.readFileSync(new URL('../src/v03/party/party.js',import.meta.url),'utf8'),/attack\(\)\s*\*/);
});

test('a broken weapon and odd input still give a blow of at least the bare base',()=>{
 for(const attack of [0,undefined,NaN,-3])assert.equal(blowText(row('longsword',attack,'quick')),'20 → 18+20');
});

for(const lang of ['ko','en','ja','vi','zh'])test(`the status window lists them (${lang})`,async t=>{
 const pack=(await import(`../src/v03/locales/${lang}.js`)).default;setPack(lang,pack);t.after(()=>setPack('ko',null));
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),root=document.getElementById('app');
 window.ResizeObserver=class{observe(){}disconnect(){}};window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
 const state={name:'리카',equipment:{sword:'original',shield:'original'},hp:320,maxHp:500,stamina:100,maxStamina:100,attackBonus:8,defense:2,armorDefense:0,potions:2,gold:65,canUsePotion:true,touch:true,allows:()=>true};
 const menu=createCharacterMenu({root,read:()=>state,subject:()=>null,onPause(){},usePotion(){},equip(){}}),dialog=root.querySelector('dialog');
 dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};t.after(()=>menu.dispose());
 const rows=()=>{menu.show('Status');return new Map([...root.querySelectorAll('.mf-menu-stats dl>div')].map(line=>[line.querySelector('dt').textContent,line.querySelector('dd').textContent]));};
 state.blows=blowsOf({style:'longsword',attack:8});let shown=rows();
 assert.equal(shown.get(pack.ui['char.blow.quick']),'28 → 26+28');assert.equal(shown.get(pack.ui['char.blow.guard']),'28 – 44');
 assert.equal(shown.has(pack.ui['char.attack']),false,'no bare bonus beside the real damage');assert.ok(shown.has(pack.ui['char.critical']));
 state.blows=blowsOf({style:'light',attack:8});state.rearCritical=false;shown=rows();
 assert.equal(shown.get(pack.ui['char.blow.bolt']),'32');assert.equal(shown.get(pack.ui['char.blow.lance']),'95 – 114');
 assert.equal(shown.has(pack.ui['char.critical']),false,'light has no rear strike');
 for(const key of ['quick','guard','heavy','bolt','lance'])assert.ok(pack.ui['char.blow.'+key],lang+' '+key);
});
