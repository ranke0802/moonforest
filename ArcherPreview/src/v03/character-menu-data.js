import {equipmentStats,equipmentStyles} from '../equipment-stats.js';
import {POTION} from '../healing-potion.js';
import {t} from './i18n.js';
import {TOWN_ITEMS,itemName} from './town-items.js';

// Slot ids; the label is t('char.slot.<id>').
export const SLOTS = ['sword','shield','helmet','armor','gloves','boots','charm1','charm2'];

// Rows use stable ids for logic (type: Gear/Supplies/Materials, stat:
// attack/defense) and carry the translated name the page shows.
export function characterItems(state){
  if(Array.isArray(state.tradeBag))return state.tradeBag;
  const items=[];
  const equipped=equipmentStats(state.equipment);
  for(const slot of ['sword','shield']){
    const attack=slot==='sword',stat=attack?'attack':'defense';
    for(const style of equipmentStyles(slot)){
      const value=attack?style.attackBonus:style.defense;
      const icon=Object.keys(TOWN_ITEMS).find(id=>TOWN_ITEMS[id].slot===slot&&TOWN_ITEMS[id].finish===style.id&&!TOWN_ITEMS[id].profile);
      items.push({id:slot+'/'+style.id,name:t('char.gear.'+slot+'.'+style.id),type:'Gear',icon,
        slot,style:style.id,worn:state.equipment[slot]===style.id,
        stat,value,delta:value-(attack?equipped.attackBonus:equipped.defense)});
    }
  }
  if(state.armorDefense>0)items.push({id:'armor/leather',name:itemName('leather-coat'),type:'Gear',slot:'armor',
    icon:'leather-coat',worn:true,stat:'defense',value:state.armorDefense,delta:0});
  if(state.potions>0)items.push({id:'potion',name:itemName('potion'),type:'Supplies',icon:'potion',quantity:state.potions,
    note:t('char.potionNote',{amount:POTION.amount,seconds:POTION.pulses})});
  return items;
}

export function bagContents(items,filter,sort,lang='ko'){
  const list=items.filter(item=>filter==='All'||item.type===filter);
  if(sort==='Name')list.sort((a,b)=>a.name.localeCompare(b.name,lang));
  else{
    const group=row=>row.worn?0:row.type==='Gear'?1:row.type==='Supplies'?2:3;
    list.sort((a,b)=>group(a)-group(b)||(b.level??0)-(a.level??0));
  }
  return list;
}

// The skills page is a tree that grows left to right (the approved mockup,
// opus-wip/status-sample-8o96): three branches of two rows each, sword /
// shield / footwork, and a line from each skill to the one it builds on.
// row/col are grid cells (1-based); open cells are where later skills go.
export const SKILL_BRANCHES=Object.freeze(['sword','shield','footwork']);
export const SKILL_TREE=Object.freeze([
  {id:'combo',action:'attack',branch:'sword',row:1,col:1,need:[]},
  {id:'heavy',action:'attack',branch:'sword',row:2,col:2,need:['combo']},
  {id:'guard',action:'guard',branch:'shield',row:3,col:1,need:[]},
  {id:'justGuard',action:'guard',branch:'shield',row:3,col:2,need:['guard']},
  {id:'push',action:'guard',branch:'shield',row:4,col:1,need:['guard']},
  {id:'dodge',action:'dodge',branch:'footwork',row:5,col:1,need:[]},
  {id:'sprint',action:'dodge',branch:'footwork',row:6,col:1,need:['dodge']}
]);
export const SKILL_OPEN=Object.freeze([[1,2],[2,3],[3,3],[4,2],[5,2],[6,2]]);
export const SKILL_COLUMNS=3;
// Elena's own page (chapter 2): light, prayer, and the same footwork. The words of the three lessons come from her chapter
// (data/chapter2/text.js TIP_TEXT), so the page and the lesson never say two things.
export const SAINT_BRANCHES=Object.freeze(['light','prayer','footwork']);
export const SAINT_TREE=Object.freeze([
  {id:'lightBolt',action:'attack',branch:'light',row:1,col:1,need:[]},
  {id:'lance',tip:'c2-light',action:'attack',branch:'light',row:2,col:2,need:['lightBolt']},
  {id:'heal',tip:'c2-heal',action:'guard',branch:'prayer',row:3,col:1,need:[]},
  {id:'bless',tip:'c2-bless',action:'guard',branch:'prayer',row:4,col:2,need:['heal']},
  {id:'dodge',action:'dodge',branch:'footwork',row:5,col:1,need:[]},
  {id:'sprint',action:'dodge',branch:'footwork',row:6,col:1,need:['dodge']}
]);
// What the shared training gives her as well: breath and the second leap. The blade's and the shield's are on Joachim's page.
export const SAINT_PASSIVES=Object.freeze(['endurance','doubleJump']);
// tips: TIP_TEXT; lang: its column (ko, en, ja, zh, vi).
export function saintSkills(content,touch,allows,tips,lang){
  const lesson=id=>content.COMBAT_HINTS.find(row=>row.id===id),attack=lesson('attack'),column=Math.max(0,['ko','en','ja','zh','vi'].indexOf(lang));
  return SAINT_TREE.map(node=>{
    const said=node.tip?tips[node.tip].map(row=>row[column]):null,plain=node.id==='lightBolt'?attack:node.id==='dodge'?lesson('dodge'):content.TIPS.find(row=>row.id==='sprint'),keys=said?said[1]:plain.keys,tap=said?said[2]:plain.touch;
    return {...node,name:said?said[0]:t('char.skill.'+node.id),text:said?said[3]:t('char.skillText.'+node.id),keys,touch:tap,control:touch?tap:keys,available:allows(node.action)};
  });
}

// Optional training occupies the existing empty cells. Unlike the seven
// tutorial controls, players may train these immediately and refund them.
export const PASSIVE_CELLS=Object.freeze([
  {id:'weaponCare',branch:'sword',row:1,col:2},
  {id:'greatAttack',branch:'sword',row:2,col:3,need:['heavy']},
  // Sword wave: under the normal attack it grows from (every normal swing sends one).
  {id:'swordWave',branch:'sword',row:2,col:1,need:['combo']},
  {id:'guardTraining',branch:'shield',row:4,col:2},
  {id:'endurance',branch:'footwork',row:5,col:2},
  {id:'doubleJump',branch:'footwork',row:6,col:2,need:['sprint']}
]);

// The controls come from the lessons the same combat runtime already teaches.
// content: the chapter's COMBAT_HINTS and TIPS, already in the player's language
// (cloneChapter + localizeChapter). control is the current input mode's line.
// shield: worn or not. Without one the middle row is the blade's: the same places (the training beside them keeps its lines), other names.
export function combatSkills(content,touch,allows,shield=true){
  const lesson=id=>content.COMBAT_HINTS.find(row=>row.id===id);
  const sprint=content.TIPS.find(row=>row.id==='sprint');
  const controls={combo:lesson('attack'),heavy:lesson('heavy'),guard:lesson('guard'),push:lesson('push'),
    justGuard:{keys:t('char.skill.justGuardKeys'),touch:t('char.skill.justGuardTouch')},dodge:lesson('dodge'),sprint};
  const text={combo:'guide.comboText',justGuard:'guide.justGuardText'};
  const blade=shield?{}:{
    heavy:{name:t('char.skill.stanceCut'),text:t('char.skillText.stanceCut'),keys:lesson('cut').keys,touch:lesson('cut').touch},
    guard:{name:t('char.skill.bladeGuard'),text:t('char.skillText.bladeGuard'),keys:t('char.skill.bladeGuardKeys'),touch:t('char.skill.bladeGuardTouch')},
    justGuard:{name:t('guide.answer'),text:t('char.skillText.bladeAnswer'),keys:t('guide.answerKeys'),touch:t('guide.answerTouch')},
    push:{name:t('guide.withShield',{name:t('char.skill.push')}),text:t('char.skillText.push'),keys:lesson('push').keys,touch:lesson('push').touch}};
  return SKILL_TREE.map(node=>{
    const own=blade[node.id],{keys,touch:tap}=own??controls[node.id];
    return {...node,name:own?.name??t('char.skill.'+node.id),text:own?.text??t(text[node.id]??'char.skillText.'+node.id),
      keys,touch:tap,control:touch?tap:keys,available:allows(node.action)};
  });
}
