import {JOURNAL_QUEST_IDS} from '../chapter-progress.js';
import {ARRIVAL_TEXT,END_TEXT,LINES,OBJECTIVES,TIP_TEXT,TITLES} from './chapter2-lines.js';

// Chapter 2 (0.4, user's synopsis 2026-12-22): Elena's spring in Mondheim. She is played from the first step; from the
// fight at the gate Joachim is there too and the player chooses whom to be (party/). It ends with Drakari's clue and a
// movement of Joachim's hand.
//
// Step types beside chapter 1's: scene {scene, at?, wait?} is told in the dialogue window (a line with a painting fills
// the screen); reach may name a place on the map ({at}). A defeat step with `raid` brings its foes to the palisade
// (party/chapter-stage.js). PARTY: who stands in the world from that step on, whose light it is, the hour, the weather.
const LANG={ko:0,en:1,ja:2,zh:3,vi:4};
const PAINTINGS=Object.freeze({
 'spring-wagon':new URL('../chapter2/spring-wagon.webp',import.meta.url).href,
 'treatment-night':new URL('../chapter2/treatment-night.webp',import.meta.url).href,
 'moon-vow':new URL('../chapter2/moon-vow.webp',import.meta.url).href,
 dart:new URL('../chapter2/dart.webp',import.meta.url).href,
 farewell:new URL('../chapter2/farewell.webp',import.meta.url).href,
 'broken-emblem':new URL('../chapter2/broken-emblem.webp',import.meta.url).href,
 prayer:new URL('../chapter2/prayer.webp',import.meta.url).href,
 bargain:new URL('../chapter2/bargain.webp',import.meta.url).href,
 laboratory:new URL('../chapter2/laboratory.webp',import.meta.url).href,
 'demon-table':new URL('../chapter2/demon-table.webp',import.meta.url).href,
 hand:new URL('../chapter2/hand.webp',import.meta.url).href,
});
const GOBLIN='goblin-warrior',ARCHER='goblin-archer',HOB='hobgoblin-boss';
const PALISADE={x:0,z:57,radius:15},FROM={x:0,z:68};
// Who is where before the raid takes everything (keys: quest/step). Halian's posts follow the story.
const AFTER=Object.freeze(['E27/emblem','E27/prayer','E27/cave','E28/lab','E28/dark','E28/halian','E29/rika','E30/table','E30/hand']);
const NPCS=Object.freeze([
 {id:'youth',name:'제프리',visual:'youth',map:'village',x:-2.6,z:52,yaw:.5,roam:false,idle:'c2-idle-youth'},
 {id:'innkeeper',name:'여관 주인',visual:'innkeeper',map:'village',x:-3.4,z:10.6,yaw:1.2,idle:'c2-idle-inn'},
 {id:'foster-father',name:'발탄',visual:'sword-instructor',map:'village',x:6.3,z:-1.2,yaw:-1.38,roam:false,idle:'c2-idle-valtan'},
 {id:'chief',name:'촌장',visual:'chief',map:'village',x:7.2,z:9.4,yaw:-2.2,idle:'c2-idle-chief'},
 {id:'halian',name:'할리안',visual:'chief-son',map:'village',x:9.1,z:10.6,yaw:-2.0,roam:false,idle:'c2-idle-halian',absent:['E25/camp','E25/vial','E26/bell','E26/raid','E26/dart',...AFTER]},
 {id:'smith',name:'대장장이',visual:'smith',map:'village',x:7.4,z:3.5,yaw:-1.4,idle:'c2-idle-smith',menu:'smith-menu'},
 {id:'herbalist',name:'약초사',visual:'herbalist',map:'village',x:-4.4,z:-2.8,yaw:.9,idle:'c2-idle-herbalist',menu:'herbalist-menu'},
 {id:'elder',name:'할머니',visual:'elder',map:'village',x:4.2,z:-2.6,yaw:-1.9,roam:1.4,idle:'c2-idle-elder'},
 {id:'halian',name:'할리안',visual:'chief-son',map:'monster-forest',x:3.4,z:4.6,yaw:-2.4,roam:false,walkIn:true,idle:'c2-idle-halian',during:['E25/vial']},
]);
export function elenaJournal(lang){
 const i=LANG[lang]??1;
 const DIALOGUES=Object.fromEntries(Object.entries(LINES).map(([id,rows])=>[id,rows.map(([who,picture,...texts])=>({
  who,text:texts[i],...(typeof picture==='string'?{illustration:PAINTINGS[picture]}:picture===1?{face:'saint',self:true}:{})}))]));
 const step=(id,row)=>({id,text:OBJECTIVES[id][i],...row});
 const talk=(id,npc,line,more)=>step(id,{type:'talk',targets:[npc],dialogues:{[npc]:line},...more});
 const scene=(id,map,line,more)=>step(id,{type:'scene',map,scene:line,...more});
 const quest=(id,gold,steps)=>({id,title:TITLES[id][i],reward:{gold},steps});
 const tip=(id,when)=>{const [title,keys,touch,text]=TIP_TEXT[id];return {id,when,title:title[i],keys:keys[i],touch:touch[i],text:text[i]};};
 const QUESTS=[
  quest('E21',60,[
   scene('arrive','village','c2-arrive',{wait:1}),
   talk('chief','chief','c2-chief'),
   talk('herbalist','herbalist','c2-herbalist'),
   scene('alarm','village','c2-alarm',{wait:1.6}),
   step('gate',{type:'defeat',map:'village',count:3,at:PALISADE,arrival:ARRIVAL_TEXT.gate[i],raid:{queue:[GOBLIN,GOBLIN,GOBLIN],from:FROM,maxAlive:3,hp:.4,damage:.55}}),
   scene('meet','village','c2-meet',{wait:1.4}),
  ]),
  quest('E22',80,[
   talk('inn','innkeeper','c2-inn'),
   talk('valtan','foster-father','c2-valtan'),
  ]),
  quest('E23',120,[
   talk('plan','chief','c2-plan'),
   step('hold',{type:'defeat',map:'village',count:7,at:PALISADE,raid:{queue:[GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN,ARCHER,GOBLIN],from:FROM,maxAlive:4,hp:.5,damage:.65}}),
   talk('captain','chief','c2-captain'),
   scene('envy','village','c2-envy',{wait:.8}),
  ]),
  quest('E24',60,[scene('moon','village','c2-moon',{at:{x:1.2,z:3.2,radius:3.2},wait:.4})]),
  quest('E25',160,[
   step('forest',{type:'reach',map:'monster-forest'}),
   step('camp',{type:'defeat',map:'monster-forest',kind:'goblin',count:5,at:{x:0,z:1,radius:12}}),
   scene('vial','monster-forest','c2-vial',{wait:1.6}),
   step('back',{type:'reach',map:'village'}),
  ]),
  quest('E26',200,[
   scene('bell','village','c2-bell',{wait:1}),
   step('raid',{type:'defeat',map:'village',count:9,at:PALISADE,raid:{queue:[GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN,HOB],from:FROM,maxAlive:4,hp:.55,damage:.75}}),
   scene('dart','village','c2-dart',{wait:1.2}),
  ]),
  quest('E27',0,[
   scene('emblem','village','c2-emblem',{wait:.2}),
   scene('prayer','monster-forest','c2-prayer',{carry:'warrior-v4',wait:.4}),
   step('cave',{type:'reach',map:'witch-cave'}),
  ]),
  quest('E28',120,[
   scene('lab','witch-cave','c2-lab',{wait:1}),
   step('dark',{type:'defeat',map:'witch-cave',count:3}),
   scene('halian','witch-cave','c2-halian',{wait:1.2}),
  ]),
  quest('E29',0,[scene('rika','witch-cave','c2-rika',{wait:2.4})]),
  quest('E30',0,[scene('table','witch-cave','c2-drakari',{wait:.6}),scene('hand','witch-cave','c2-hand',{wait:.4})]),
 ];
 const both=['elena','joachim'];
 return {PROPS:[],COMBAT_HINTS:[],REUNIONS:false,ERRANDS:[],NPCS,QUESTS,DIALOGUES,CHAPTER_END_NOTE:END_TEXT[i],
  TIPS:[tip('c2-light','step:E21/gate'),tip('c2-party','step:E22/inn')],
  PARTY:[
   {at:'E21/arrive',members:['elena'],hour:9.5},
   {at:'E21/gate',members:both,hour:16.2,place:{x:.6,z:56.5}},
   {at:'E21/meet',members:both,hour:17.2},
   {at:'E22/inn',members:both,hour:19.2},
   {at:'E22/valtan',members:both,hour:10.5},
   {at:'E23/plan',members:both,hour:14.5},
   {at:'E23/hold',members:both,hour:17.6},
   {at:'E23/captain',members:both,hour:18.4},
   {at:'E24/moon',members:both,hour:22.4},
   {at:'E25/forest',members:both,hour:11,weather:'cloudy'},
   {at:'E25/vial',members:both,hour:15.5,weather:'rain'},
   {at:'E26/bell',members:both,hour:20.8,weather:'cloudy'},
   {at:'E26/dart',members:['elena'],hour:21.6,weather:'cloudy'},
   {at:'E27/emblem',members:['elena'],hour:23.6,weather:'rain'},
   {at:'E27/prayer',members:['elena'],hour:.6,weather:'cloudy'},
   {at:'E28/lab',members:['elena'],dark:true,hour:1},
   {at:'#end',members:both,hour:10,weather:'clear'},
  ]};
}
