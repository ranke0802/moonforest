// The controls window (settings > controls) was still the one of sword and shield: it named the shield first, and never the
// eight guards, meeting a blow, the thrust, or how the two of chapter 2 change places and heal.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {guideRows,mountControlsGuide} from '../src/v03/controls-guide.js';
import {LANGUAGES,cloneChapter,localizeChapter,t,useLanguage} from '../src/v03/i18n.js';

test('the guide teaches how 0.4 is played, on keys and on touch, in five languages',async()=>{
 try{
  for(const {id} of LANGUAGES){
   await useLanguage(id);const content=cloneChapter(chapter1);localizeChapter(content,chapter1);
   const hint=key=>content.COMBAT_HINTS.find(row=>row.id===key),tip=key=>content.TIPS.find(row=>row.id===key),rows=guideRows({hint,tip}),names=rows.map(([name])=>name);
   for(const name of [hint('cut').text,t('guide.thrust'),tip('lines').title,t('guide.answer'),t('guide.swap'),t('guide.light'),t('guide.menus')])assert.ok(names.includes(name),id+' '+name);
   assert.equal(rows.length,23,id+': no row is lost for a missing word');assert.equal(new Set(names).size,names.length,id);
   // What needs a shield says so, and stands after what everyone has.
   const shield=names.findIndex(name=>name===t('guide.withShield',{name:t('guide.guard')}));assert.ok(shield>names.indexOf(t('guide.light')),id);
   for(const [name,row] of rows){assert.ok(row.keys&&row.touch,id+' '+name);if(id!=='ko')assert.doesNotMatch(name+row.keys+row.touch,/[가-힣]/,id);assert.doesNotMatch(name+row.keys+row.touch,/\{\w+\}|guide\./,id);}
  }
 }finally{await useLanguage('ko');}
});
test('it is put into the help window once',()=>{
 const {document}=parseHTML('<html><body><dialog id="help-dialog"></dialog></body></html>');
 mountControlsGuide(document,chapter1);mountControlsGuide(document,chapter1);
 assert.equal(document.querySelectorAll('.v03-guide').length,1);assert.equal(document.querySelectorAll('.v03-guide-row').length,23);
});
// User, 2026-12-24: "리카 튜토리얼도 검술모드로 잘 개선됐는지 검토해주고". The longsword is what a new game holds: outside the rows for a
// worn shield no hint, tip, loading line or skill speaks of one.
test('a new player with the longsword is told of no shield, and every lesson points at a button that is there',async()=>{
 const SHIELD=/방패|저스트|shield|just guard|盾|khiên/i;
 const {combatSkills}=await import('../src/v03/character-menu-data.js'),{LOAD_TIPS}=await import('../src/v03/loading-lore.js');
 try{
  for(const {id} of LANGUAGES){
   await useLanguage(id);const content=cloneChapter(chapter1);localizeChapter(content,chapter1);
   const said=[...content.COMBAT_HINTS.filter(row=>row.style!=='shield'),...content.TIPS].flatMap(row=>[row.title,row.text,row.keys,row.touch]);
   // The bash alone needs one, and says so.
   const bash=t('guide.withShield',{name:t('char.skill.push')});assert.ok(combatSkills(content,true,()=>true,false).some(row=>row.name===bash),id);
   for(const touch of [true,false])said.push(...combatSkills(content,touch,()=>true,false).filter(row=>row.name!==bash).flatMap(row=>[row.name,row.text,row.control]));
   said.push(...LOAD_TIPS.map(key=>t('load.tip.'+key)),...['guide.airKeys','guide.airTouch','guide.answerKeys','guide.answerTouch','guide.thrustKeys','guide.thrustTouch','char.skill.guardTraining','char.branch.parry'].map(key=>t(key)));
   for(const line of said)if(line)assert.doesNotMatch(line,SHIELD,id+': '+line);
   assert.equal(new Set(combatSkills(content,true,()=>true,false).map(row=>row.name)).size,7,id);
  }
 }finally{await useLanguage('ko');}
 for(const row of chapter1.COMBAT_HINTS.filter(row=>row.style!=='shield'))assert.notEqual(row.target,'#guard-button',row.id);
});
