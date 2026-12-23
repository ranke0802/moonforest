// Chapter 2: Elena and Joachim each have their own things and their own page (user 2026-12-23: "성녀가 검을 착용하고있네. 상태창을
// 성녀랑 요아힘이 공유함. 구분해줘."). Nothing in a record and no number of the fight changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createCharacterMenu} from '../src/v03/character-menu.js';
import {personRows,personState,saintGear} from '../src/v03/party-gear.js';
import {createTownEconomy,normalizeTown} from '../src/v03/town-economy.js';
import {TOWN_ITEMS,itemName} from '../src/v03/town-items.js';
import {blowsOf,lightBolt} from '../src/v03/strike-power.js';
import {CHAPTER_KITS} from '../src/v03/data/chapter-kits.js';
import {levelAttack} from '../src/v03/character-progression.js';
import {SAINT_TREE} from '../src/v03/character-menu-data.js';
import {TIP_TEXT} from '../src/v03/data/chapter2/text.js';
import {t,setPack} from '../src/v03/i18n.js';

// The chapter's ledger as an older record left it, with whatever was bought and forged in it.
function ledger(town=null){
 const wallet={town,balance:500,credits:{},saveState:'saved',tradeTown(delta,next,credits){this.balance+=delta;this.town=structuredClone(next);Object.assign(this.credits,credits??{});return true;}},economy=createTownEconomy(wallet,{});
 if(!town)economy.begin(CHAPTER_KITS[2]);return {wallet,economy};
}
const bagOf=economy=>Object.keys(economy.state.bag).map(id=>{const it=TOWN_ITEMS[id],gear=it.slot?economy.gear(id):null;return {id,name:itemName(id),type:it.type,icon:id,quantity:economy.state.bag[id],worn:!!it.slot&&economy.state.equipped[it.slot]===id,slot:it.slot,tradeId:id,quick:it.quick,quickSlot:-1,...(gear?{level:gear.level,stat:it.slot==='sword'?'attack':'defense',value:gear[it.slot==='sword'?'attack':'defense'],delta:0,forgeGrades:''}:{})};});
const worth=economy=>({attack:economy.attack,defense:economy.defense-economy.state.progression.skills.guardTraining});
function window2(economy,{active='elena',members=['elena','joachim'],dark=false}={}){
 const power=economy.attack+levelAttack(economy.progression.level),party={on:true,active,members,dark,vitals:id=>({hp:id==='joachim'?.4:.9,breath:.5})};
 const base=()=>({name:null,equipment:{sword:'original',shield:null},tradeBag:bagOf(economy),attackBonus:power,blows:blowsOf({style:active==='elena'?'light':'longsword',attack:power}),rearCritical:active!=='elena',defense:economy.defense,progression:economy.progression,quickSlots:economy.state.quickSlots,canUseSlot:()=>true,hp:150,maxHp:200,stamina:80,maxStamina:100,gold:500,potions:5,canUsePotion:true,touch:false,allows:()=>true});
 return {party,read:who=>personState(base(),{party,who,worth:worth(economy),blowsFor:light=>blowsOf({style:light?'light':'longsword',attack:power})})};
}

test('she wears her emblem and her clothes, he his sword and armour; neither page shows the other’s',()=>{
 const {economy}=ledger(),{read}=window2(economy),hers=read(null),his=read('joachim');
 assert.equal(hers.person,'elena');assert.equal(his.person,'joachim');
 const worn=state=>state.tradeBag.filter(state.fits).filter(row=>row.worn).map(row=>row.id);
 assert.deepEqual(worn(hers),['saint-emblem','saint-robe']);assert.deepEqual(worn(his).sort(),['field-sword','leather-coat']);
 // Nothing with a blade or a shield fits her page; whatever the bag holds is his to wear.
 economy.grant('moon-longsword');economy.grant('oak-shield');const page=window2(economy).read(null);
 assert.ok(page.tradeBag.filter(page.fits).every(row=>!row.slot||row.fixed));assert.ok(!page.slots.includes('shield'));
 assert.ok(page.tradeBag.filter(row=>row.slot&&!row.fixed).every(row=>row.person==='joachim'));
});
test('what the window says of each is what the fight counts, and that is what it was before',()=>{
 const {economy}=ledger();
 for(const change of [()=>{},()=>economy.equip((economy.grant('moon-longsword'),'moon-longsword')),()=>economy.equip((economy.grant('guard-armor'),'guard-armor'))]){
  change();const power=economy.attack+levelAttack(economy.progression.level),{read}=window2(economy),hers=read(null),his=read('joachim');
  assert.equal(hers.defense,economy.defense);assert.equal(his.defense,economy.defense);
  const [emblem,robe]=hers.tradeBag.filter(row=>row.fixed);assert.equal(emblem.value,economy.attack);assert.equal(robe.value+economy.state.progression.skills.guardTraining,economy.defense);
  assert.equal(hers.blows[0].swings[0][0],Math.round(lightBolt(power)));assert.deepEqual(his.blows,blowsOf({style:'longsword',attack:power}));assert.equal(hers.rearCritical,false);assert.equal(his.rearCritical,true);
 }
});
test('health and breath are of the one who is looked at',()=>{
 const {read}=window2(ledger().economy);assert.equal(read(null).hp,150);assert.equal(read('joachim').hp,80);assert.equal(read('joachim').stamina,50);
 assert.deepEqual(read(null).people.map(one=>[one.id,one.playing]),[['elena',true],['joachim',false]]);
});
test('an old record opens as it is: his gear on him, nothing lost, nothing written',()=>{
 const old={version:1,stance:'longsword',bag:{'field-sword':1,'moon-longsword':1,'leather-coat':1,potion:3},equipped:{sword:'moon-longsword',shield:null,armor:'leather-coat'},condition:{'moon-longsword':{level:3,bonus:5,max:120,hp:80}},progression:{curveVersion:2,totalXp:3000}};
 const {economy,wallet}=ledger(structuredClone(old)),before=JSON.stringify(wallet.town),his=window2(economy).read('joachim'),hers=window2(economy).read(null);
 assert.equal(JSON.stringify(wallet.town),before);assert.deepEqual(his.tradeBag.filter(his.fits).filter(row=>row.worn).map(row=>row.id).sort(),['leather-coat','moon-longsword']);
 assert.ok(hers.tradeBag.some(row=>row.id==='saint-emblem'));assert.ok(!('saint-emblem' in economy.state.bag));
 // Her things can never be sold, dropped or forged: the catalog does not know them, and a ledger that claims them is cleaned.
 assert.equal(TOWN_ITEMS['saint-emblem'],undefined);assert.equal(normalizeTown({...old,bag:{...old.bag,'saint-robe':1}}).bag['saint-robe'],undefined);
});
test('alone she has her own page only; after her emblem broke it is a broken one',()=>{
 const {economy}=ledger(),alone=window2(economy,{members:['elena']}).read('joachim');
 assert.equal(alone.person,'elena');assert.equal(alone.people.length,1);assert.equal(alone.equipFor,null);assert.ok(!alone.tradeBag.some(row=>row.slot&&row.worn&&!row.fixed),'what he wears is with him');
 assert.equal(saintGear({dark:true})[0].id,'saint-emblem-broken');assert.equal(window2(economy,{members:['elena'],dark:true}).read(null).tradeBag[0].name,t('item.saint-emblem-broken'));
 assert.equal(personRows('joachim',[]).length,2);
 const he=window2(economy,{active:'joachim',members:['joachim']}).read(null);assert.ok(!he.tradeBag.some(row=>row.person==='elena'));assert.equal(he.equipFor,'joachim');
 // Chapter 1 has nothing to do with any of it.
 const base={};assert.equal(personState(base,{party:{on:false}}),base);assert.equal(personState(base,{party:null}),base);
});
test('the window: two names over the page, hers when she is played, his by one press, his sword put on from either',()=>{
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),root=document.getElementById('app');
 window.ResizeObserver=class{observe(){}disconnect(){}};window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
 const {economy}=ledger();economy.grant('moon-longsword');const asked=[],menu=createCharacterMenu({root,read:who=>window2(economy).read(who),subject:who=>{asked.push(who);return null;},onPause(){},usePotion(){},equip(){},equipItem:id=>economy.equip(id),unequipItem:slot=>economy.unequip(slot),learnSkill:()=>false,refundSkills:()=>false});
 const dialog=root.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new window.Event('close'));};
 const slot=id=>root.querySelector(`[data-gear-slot=${id}]`),name=id=>root.querySelector(`.mf-menu-people [data-person=${id}]`);
 menu.show('Status');assert.equal(name('elena').getAttribute('aria-pressed'),'true');assert.match(slot('sword').textContent,new RegExp(t('item.saint-emblem')));assert.match(slot('sword').textContent,new RegExp(t('char.slot.emblem')));
 assert.equal(slot('shield'),null);assert.doesNotMatch(root.textContent,/장검/);assert.match(root.querySelector('.mf-menu-stats').textContent,new RegExp(t('char.blow.bolt')));
 name('joachim').click();assert.equal(asked.at(-1),'joachim','his portrait');assert.match(slot('sword').textContent,/장검/);assert.match(root.querySelector('.mf-menu-stats').textContent,new RegExp(t('char.blow.guard')));assert.ok(slot('shield'));
 // The bag, from her: whose each thing is, and what is put on goes on him.
 menu.show('Inventory');name('elena');const tile=[...root.querySelectorAll('.mf-menu-grid button')].find(node=>node.title.startsWith(itemName('moon-longsword')));tile.click();
 const wear=[...root.querySelectorAll('.mf-menu-item button')].find(node=>node.textContent===t('char.equipFor',{who:'요아힘'}));assert.ok(wear);wear.click();assert.equal(economy.state.equipped.sword,'moon-longsword');
 [...root.querySelectorAll('.mf-menu-grid button')].find(node=>node.title===t('item.saint-robe')).click();assert.ok(![...root.querySelectorAll('.mf-menu-item button')].length,'hers cannot be taken off');assert.match(root.querySelector('.mf-menu-item').textContent,new RegExp(t('char.wornBy',{who:'엘레나'})));
 // Closed and opened again: the one who is played.
 menu.close();menu.show('Status');assert.equal(name('elena').getAttribute('aria-pressed'),'true');
 menu.show('Skills');assert.match(root.querySelector('.mf-skill-tree').textContent,new RegExp(TIP_TEXT['c2-heal'][0][0]));assert.doesNotMatch(root.querySelector('.mf-skill-nodes').textContent,/검기|강공격/);assert.equal(root.querySelectorAll('.mf-skill-node').length,SAINT_TREE.length+2);
 name('joachim').click();assert.match(root.querySelector('.mf-skill-nodes').textContent,/검기/);menu.dispose();
});
test('every word of it in five languages, and a picture for each of her things',async()=>{
 const keys=['char.slot.emblem','char.slot.robe','item.saint-emblem','item.saint-emblem-broken','item.saint-robe','item.note.saint-emblem','item.note.saint-emblem-broken','item.note.saint-robe','char.wornBy','char.equipFor','char.unfit','char.playing','char.people','char.branch.light','char.branch.prayer','char.skill.lightBolt','char.skillText.lightBolt','pickup.wearFor'];
 for(const lang of ['ko','en','ja','vi','zh']){const {default:pack}=await import(`../src/v03/locales/${lang}.js`);for(const key of keys)assert.ok(pack.ui[key]?.length,lang+' '+key);}
 const css=readFileSync(new URL('../src/v03/character-menu.css',import.meta.url),'utf8');assert.match(css,/saint-gear\.webp/);assert.ok(readFileSync(new URL('../src/v03/art/saint-gear.webp',import.meta.url)).length<40000);void setPack;
});

test('from E32 on her blows are magic, not light, in every language',async()=>{
 const base={slots:[],tradeBag:null,maxHp:1,maxStamina:1,hp:1,stamina:1},of=dark=>personState(base,{party:{on:true,active:'elena',members:['elena'],dark,vitals:()=>null},worth:{},blowsFor:light=>blowsOf({style:light?'light':'longsword',attack:10})}).blows.map(row=>row.key);
 assert.deepEqual(of(true),of(false).map(key=>'dark-'+key));
 for(const l of ['ko','en','ja','zh','vi']){const pack=Object.values(await import(`../src/v03/locales/${l}.js`)).map(v=>JSON.stringify(v)).join();for(const key of of(true))assert.ok(pack.includes('char.blow.'+key),l+' '+key);}
});
