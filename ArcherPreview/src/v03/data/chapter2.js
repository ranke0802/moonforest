import {JOURNAL_QUEST_IDS} from '../chapter-progress.js';
import {ROUTES} from './chapter1.js';
import {guards2} from './militia.js';
import {restPlaces} from '../village-works.js';
import {trainees2} from './trainees.js';
import {ACT1} from './chapter2/act1.js';
import {ACT2} from './chapter2/act2.js';
import {ACT3} from './chapter2/act3.js';
import {ACT4} from './chapter2/act4.js';
import {SUMMER,SUMMER_LINES,SUMMER_WORDS,TYING,countLines,summerCount} from './chapter2/summer.js';
import {IDLE,OBJECTIVES,TIP_TEXT,LESSON_TEXT,TITLES,WORDS} from './chapter2/text.js';
import {STREAM} from './chapter2/stream.js';
import {newer} from '../cave-new/switch.js';
import {HIDDEN_VIVIAN} from '../cave-new/places.js';

// Chapter 2 (0.4, new synopsis 2026-12-22): Elena's spring in Mondheim. "The one who rang the bell once every night, and
// the one who could only sleep once she had heard it." What binds it: "Relief" (교대, the Tab key), one stroke of the
// bell, showing a wound, the blossom road.
//
// Step types beside chapter 1's: scene {scene, at?, wait?, skip?} is told in the dialogue window (skip: once seen to its end it can be passed over, scene-skip.js) (a line with a painting fills
// the screen; cues before a line set the stage, party/stage-director.js); reach may name a place on the map ({at});
// tend {at} waits for her healing (F) near a place; swap waits for Tab; numb is his last fight (party/chapter-stage.js).
// A defeat step with `raid` brings its foes to the palisade. chat: lines said over the play (party/party-chat.js).
// PARTY: who stands in the world from that step on, whose light it is, the hour, the weather.
const LANG={ko:0,en:1,ja:2,zh:3,vi:4};
export const LINES=Object.freeze({...ACT1,...ACT2,...ACT3,...ACT4,...SUMMER_LINES,...IDLE});
// Pictures for a line between two scenes that used to stand on black (user 2026-12-29): shown while it is told, no page of their own in the gallery, which has one per scene under its quest's name.
const BRIDGES=new Set(['evening-ward','scarf-dawn','doze-dawn','full-moon-eve','torches','winter-vigil','winter-mouth','wolves-road','held-hand']);
const PAINTINGS=Object.freeze({
 'spring-wagon':new URL('../chapter2/spring-wagon.webp',import.meta.url).href,
 'first-aid':new URL('../chapter2/first-aid.webp',import.meta.url).href,
 excuse:new URL('../chapter2/excuse.webp',import.meta.url).href,
 'rain-tree':new URL('../chapter2/rain-tree.webp',import.meta.url).href,
 'treatment-night':new URL('../chapter2/treatment-night.webp',import.meta.url).href,
 'moon-talk':new URL('../chapter2/moon-talk.webp',import.meta.url).href,
 'palisade-moon':new URL('../chapter2/palisade-moon.webp',import.meta.url).href,
 'one-day':new URL('../chapter2/one-day.webp',import.meta.url).href,
 dart:new URL('../chapter2/dart.webp',import.meta.url).href,
 unreached:new URL('../chapter2/unreached.webp',import.meta.url).href,
 farewell:new URL('../chapter2/farewell.webp',import.meta.url).href,
 'empty-door':new URL('../chapter2/empty-door.webp',import.meta.url).href,
 'broken-emblem':new URL('../chapter2/broken-emblem.webp',import.meta.url).href,
 prayer:new URL('../chapter2/prayer.webp',import.meta.url).href,
 bargain:new URL('../chapter2/bargain.webp',import.meta.url).href,
 laboratory:new URL('../chapter2/laboratory.webp',import.meta.url).href,
 'demon-throne':new URL('../chapter2/demon-throne.webp',import.meta.url).href,
 hand:new URL('../chapter2/hand.webp',import.meta.url).href,
 // Where words had stood on plain black (user 2026-12-29: "검은 화면에 텍스트 치는거 자제 … gpt로 이미지 만들어서 webp로 변환 후 적용할 것. 대화면 피시 고려해서 고화질로"): 2560 wide.
 'evening-ward':new URL('../chapter2/evening-ward.webp',import.meta.url).href,
 'scarf-dawn':new URL('../chapter2/scarf-dawn.webp',import.meta.url).href,
 'doze-dawn':new URL('../chapter2/doze-dawn.webp',import.meta.url).href,
 'full-moon-eve':new URL('../chapter2/full-moon-eve.webp',import.meta.url).href,
 'torches':new URL('../chapter2/torches.webp',import.meta.url).href,
 'winter-vigil':new URL('../chapter2/winter-vigil.webp',import.meta.url).href,
 'winter-mouth':new URL('../chapter2/winter-mouth.webp',import.meta.url).href,
 'wolves-road':new URL('../chapter2/wolves-road.webp',import.meta.url).href,
 'held-hand':new URL('../chapter2/held-hand.webp',import.meta.url).href,
});
// WILD_…: beasts of the plains that the story brings (wild-beasts.js), as they are out there.
const WILD_BOAR='wild-boar',WILD_WOLF='wild-wolf';
const GOBLIN='goblin-warrior',ARCHER='goblin-archer',HOB='hobgoblin-boss',SHAMAN='goblin-shaman',RISEN='zombie',BEAST='corrupted-wolf';
const PALISADE={x:0,z:57,radius:15},FROM={x:0,z:68};
export const PLACES=Object.freeze({
 wagon:Object.freeze({x:-78.4,z:-29.4,yaw:-2.078}),horse:Object.freeze({x:-81.8,z:-31.4,radius:4}),
 ward:Object.freeze({x:-4.4,z:-2.8}),beds:Object.freeze({x:-6.0,z:-9.6,radius:3.4}),gate:Object.freeze({x:.2,z:52.9}),tower:Object.freeze({x:7,z:47}),
 fallen:Object.freeze({x:.6,z:59.2}),inside:Object.freeze({x:-1.4,z:30,yaw:.05}),

 // At the mouth of the forest; the grass beside the road of the plains; where three of its roads meet; Jeffrey before the gate (user 2026-12-26: they go out and help).
 edge:Object.freeze({x:3.6,z:33,radius:9}),field:Object.freeze({x:-50,z:-36,radius:44}),road:Object.freeze({x:-60,z:-20,radius:38}),met:Object.freeze({x:.2,z:65,radius:6}),
 stream:STREAM.bank,oak:STREAM.seat,rival:Object.freeze({x:29,z:-21,yaw:Math.PI}),
});
const SPRING_SUMMER_ONLY=['E30/bell','E30/stand','E30/dart','E30/numb','E30/run','E30/reach','E30/close1','E30/close2','E30/close3','E30/farewell','E30/silence','E30/rage'];
const DARK=['E31/door','E31/woods','E31/cave','E32/lab','E32/dark','E32/halian','E32/sleepless','E32/road','E33/rika','E33/duel','E33/fear','E33/turn','E33/witch','E33/fall','E34/table','E34/room','E34/relief','E34/vain','E34/again','E34/hand'];
const HALIAN_AWAY=['E22/alarm','E22/gate','E22/wound','E22/tend','E22/meet','E22/cover','E28/forest','E28/camp','E28/vial',...SPRING_SUMMER_ONLY,...DARK];
// From the last alarm on the village is behind its doors (he sends the wounded to the inn), and it knows nothing yet of
// that evening: nobody stands in the street with a summer day's talk while he lies at the gate, nor when she comes by later.
const INDOORS=Object.freeze([...SPRING_SUMMER_ONLY.filter(key=>key!=='E30/bell'),...DARK]);
// The first evening, past ten: only the sickroom is still up.
const ABED=Object.freeze([...INDOORS,'E22/bell']);
// Where Joachim is while he is not beside her: at his palisade. She goes there to him (PARTY place): he waits until she comes.
const JOACHIM_AT_POST=['E22/bell','E23/valtan','E27/soup'],POST=Object.freeze({map:'village',x:2.5,z:52.1,yaw:-.5});
// Where he fell, as the stage has him (data/chapter2/stage.js fallen).
const STAY=['E22/gate','E22/wound','E22/tend','E22/meet','E22/cover'];
const FALLEN_LIE=Object.freeze({map:'village',x:.6,z:59.7,yaw:Math.PI/2});
// While she runs to him he is still on his knees there, facing the road, his back to her (poses/act3.js lastStand; c2-reach begins with it).
const FALLEN_KNEEL=Object.freeze({map:'village',x:.6,z:59.7,yaw:0,pose:'lastStand'});
// And where he lies in the cave, from the day he was brought there: on the slab of the altar she guards (stage.js altar, altarFall; up: metres over the floor).
const ALTAR_LIE=Object.freeze({map:'witch-cave',x:29,z:-39.55,up:2.12,yaw:Math.PI*1.5});
// Jeffrey leads to the smoke he saw (party/party-guide.js, user 2026-12-23): out of the gate, along the road of the plains, to the
// edge of the shaman's camp. There Joachim sends him home: he does not see the poison, as chapter 1 has him tell it.
// Halian carries her bags to the clinic, as he said he would (E22): the first walk through the village is not made alone.
const LEAD_HALIAN=Object.freeze({id:'halian',calls:['c2-halian-call'],ways:Object.freeze({
 village:Object.freeze({start:'c2-halian-go',handover:'c2-halian-here',home:Object.freeze({x:9.1,z:10.6}),to:[{x:.3,z:30},{x:-.6,z:10},{x:-2.4,z:1.4}]}),
})});
const LEAD=Object.freeze({id:'youth',calls:['c2-lead-call-1','c2-lead-call-2','c2-lead-call-3'],ride:'c2-lead-ride',ahead:'c2-lead-beast',ways:Object.freeze({
 village:Object.freeze({start:'c2-lead-go',to:[{x:-.2,z:58},{x:.35,z:66},{x:1.9,z:72.4}]}),
 'great-plains':Object.freeze({to:[[-77.8,-29.4],[-69.8,-25.1],[-61.7,-20.4],[-53.7,-15.8],[-45.6,-11],[-37.8,-5.8],[-30.3,-.2],[-23,6],[-16.3,12.7],[-10.2,19.3],[-3.8,24],[3.6,18.3],[10.9,12.2],[17.8,6],[24.5,-.4],[31.1,-7.3],[37.3,-14.6],[43,-22],[48.2,-29.6],[53.1,-37.6],[56.2,-45.9],[63.7,-50.5],[62.4,-59.7],[60.4,-66.6]].map(([x,z])=>Object.freeze({x,z}))}),
 'monster-forest':Object.freeze({start:'c2-lead-forest',handover:'c2-lead-camp',home:Object.freeze({x:0,z:56.2}),to:[{x:3.5,z:36.9},{x:5.1,z:30.8},{x:4.4,z:24.7},{x:3.4,z:19.6}]}),
})});
// The witch goes before her, down to the cave (E31; seen 2026-12-24: "follow Vivian", and nobody was there), from where she helped her up (data/chapter2/stage-act4a.js bargain; until
// 2026-12-30 that was in the middle of the goblins' camp, between their carts).
const LEAD_VIVIAN=Object.freeze({id:'vivian',calls:['c2-vivian-call-1','c2-vivian-call-2'],ways:Object.freeze({
 'monster-forest':Object.freeze({start:'c2-vivian-go',arrive:'c2-vivian-here',to:[[3.7,-34],[9.6,-32.3],[15.6,-31.9],[21.3,-32.3],[25.4,-35.2]].map(([x,z])=>Object.freeze({x,z}))}),
})});
const LEADING=['E28/forest','E28/camp'];
const COT=restPlaces[2],SICK=['E22/herbalist','E22/ward','E22/mend','E22/eased'],ILL=['E22/arrive',...SICK,'E22/alarm','E22/gate','E22/wound','E22/tend','E22/meet','E22/cover','E22/rounds','E22/thanks'];
const TENDER='v03_elena_saint';
const NPCS=Object.freeze([
 {id:'youth',name:'제프리',visual:'youth',map:'village',x:-2.4,z:51.5,yaw:.5,roam:false,idle:'c2-idle-youth',idleAt:Object.fromEntries(LEADING.map(key=>[key,'c2-idle-youth-lead'])),absent:[...ABED,...STAY]},
 // On the way to the smoke: a little ahead of where they come in.
 {id:'youth',name:'제프리',visual:'youth',map:'great-plains',x:-81.4,z:-30.6,yaw:-1.9,roam:false,idle:'c2-idle-youth-lead',during:LEADING,guide:true},
 {id:'youth',name:'제프리',visual:'youth',map:'monster-forest',x:.9,z:40.6,yaw:-.2,roam:false,idle:'c2-idle-youth-lead',during:LEADING,guide:true},
 // "여기 있어요. 알았죠?": he stays where she told him to (c2-alarm), not at the gate he ran from.
 {id:'youth',name:'제프리',visual:'youth',map:'village',x:-1.4,z:12,yaw:.1,roam:false,idle:'c2-idle-youth-stay',during:STAY},
 {id:'innkeeper',name:'여관 주인',visual:'innkeeper',map:'village',x:-3.4,z:10.6,yaw:1.2,idle:'c2-idle-inn',absent:ABED,menu:'inn-menu'},
 {id:'foster-father',name:'발탄',visual:'sword-instructor',map:'village',x:6.7,z:16.9,yaw:Math.PI,roam:false,idle:'c2-idle-valtan',absent:ABED},
 {id:'chief',name:'촌장',visual:'chief',map:'village',x:7.2,z:9.4,yaw:-2.2,idle:'c2-idle-chief',absent:ABED},
 {id:'halian',name:'할리안',visual:'chief-son',map:'village',x:9.1,z:10.6,yaw:-2.0,roam:false,idle:'c2-idle-halian',idleAt:{'E22/herbalist':'c2-idle-halian-led'},absent:HALIAN_AWAY},
 {id:'smith',name:'대장장이',visual:'smith',map:'village',x:10.55,z:4.6,yaw:-1.35,roam:false,idle:'c2-idle-smith',absent:ABED,menu:'smith-menu'},
 // The watch of the palisade (data/militia.js): not at night, when he stands there alone, nor from the last evening on.
 ...guards2(ABED),
 // Baltan's pupils (data/trainees.js): by day; at night and from the last evening on they are at home.
 ...trainees2([...new Set([...ABED,...STAY,'E24/night','E24/hold','E24/swap','E24/after','E24/count','E26/raid','E27/soup','E27/moon','E27/ring','E27/wish','E29/promise','E30/water'])],ILL),
 // One of them on her first day (party/sickbed.js): he is well the next morning.
 {id:'sick-boy',name:'꼬마 훈련병',visual:'trainee-boy',map:'village',x:COT.x-.09,z:COT.z-.36,yaw:COT.yaw,roam:false,idle:'c2-idle-sick-boy',during:['E22/arrive',...SICK]},
 {id:'herbalist',name:'약초사',visual:'herbalist',map:'village',x:PLACES.ward.x,z:PLACES.ward.z,yaw:.9,roam:1.1,idle:'c2-idle-herbalist',absent:INDOORS,menu:'herbalist-menu'},
 {id:'elder',name:'할머니',visual:'elder',map:'village',x:4.2,z:-2.6,yaw:-1.9,roam:1.4,idle:'c2-idle-elder',absent:ABED},
 {id:'driver',name:'마부',visual:'driver',map:'great-plains',x:-79.6,z:-26.9,yaw:-2.4,roam:false,during:['E21/prologue','E21/wagon','E21/horse','E21/thanks','E21/village']},
 {id:'driver',name:'마부',visual:'driver',map:'great-plains',x:-72.6,z:-23.4,yaw:-2.4,roam:false,during:['E32/road']},
 {id:'joachim',name:'요아힘',visual:'joachim',...POST,roam:false,idle:'c2-idle-joachim',during:JOACHIM_AT_POST},
 // She who breaks the suppressor (c2-fall comes with her mark in the picture of the device). Until then she waits out of sight in the
 // laboratory, so that her model has come long before she is seen (it was a plain block for a moment, 2026-12-24).
 {id:'vivian',name:'비비앙',visual:'vivian',map:'witch-cave',...newer({x:-35,z:-20},HIDDEN_VIVIAN),yaw:2.2,roam:false,during:['E33/turn','E33/witch','E33/fall','E34/table']},
 {id:'vivian',name:'비비앙',visual:'vivian',map:'monster-forest',x:-1.07,z:-36.5,yaw:-.58,roam:false,during:['E31/woods','E31/cave']},
 // In the heart of the cave that winter: she by the stone, and Halian, whom she has laid on it (c2-lab, c2-halian). E31/cave: they are made behind the picture of the way down. Between the two
 // scenes nobody of the living stands about there: he is away while she is at the ones who got up (E32/dark).
 {id:'vivian',name:'비비앙',visual:'vivian',map:'witch-cave',x:32.6,z:-35.4,yaw:-2.5,roam:false,during:['E31/cave','E32/lab','E32/dark','E32/halian','E32/sleepless']},
 {id:'halian',name:'할리안',visual:'chief-son',map:'witch-cave',x:29,z:-39.4,yaw:0,roam:false,during:['E31/cave','E32/lab','E32/halian']},
 {id:'halian',name:'할리안',visual:'chief-son',map:'monster-forest',x:3.4,z:4.6,yaw:-2.4,roam:false,walkIn:true,idle:'c2-idle-halian',during:['E28/vial']},
 {id:'halian',name:'할리안',visual:'chief-son',map:'village',x:4.6,z:50.6,yaw:-.4,roam:false,idle:'c2-idle-halian',during:['E22/cover','E30/silence','E30/rage']},
 // Beyond the torches, too far off to hear them (c2-rage; stage.js rage, y): in the picture only, there is no word with him that evening.
 {id:'youth',name:'제프리',visual:'youth',map:'village',x:2.25,z:46.4,yaw:0,roam:false,during:['E30/silence','E30/rage']},
 // The back Joachim gave him to watch: he is there from the last fight's beginning until the dart.
 {id:'halian',name:'할리안',visual:'chief-son',map:'village',x:4.6,z:50.6,yaw:-.4,roam:false,idle:'c2-idle-halian-watch',during:['E30/stand','E30/dart']},
 ...STREAM.herbs.map((spot,i)=>({id:'herb-'+(i+1),name:'달맞이풀',visual:'clue-herb',map:'great-plains',...spot,yaw:i,roam:false,clue:true,seen:['E25/stream'],word:'herb',act:'dig'})),
]);
export function elenaJournal(lang){
 const i=LANG[lang]??1,word=key=>WORDS[key][i];
 const told=rows=>{
  // crop, fx (dialogue.js, painted-fx.js): how the painting is looked at from here on, and what happens in it, until a cue says otherwise.
  const lines=[];let cue=null,crop=null,fx=null;
  for(const row of rows){
   if(!Array.isArray(row)){const {crop:look,fx:show,...rest}=row;if(look!==undefined){crop=look;fx=null;}if(show!==undefined)fx=show;if(Object.keys(rest).length)cue={...cue,...rest};continue;}
   const [who,picture,...texts]=row;
   lines.push({who,text:texts[i],...(typeof picture==='string'?{illustration:PAINTINGS[picture],...(BRIDGES.has(picture)?{bridge:true}:{}),...(crop?{crop}:{}),...(fx?{fx}:{})}:picture===1?{face:'saint',...(texts[0].startsWith('(')?{self:true}:{})}:{}),...(cue?{cue}:{})});cue=null;
  }
  return lines;
 };
 const DIALOGUES=Object.fromEntries(Object.entries(LINES).map(([id,rows])=>[id,told(rows)]));
 // Their wagon under the blossoms cut into the ride (user 2026-12-26: "갑자기 원화 나오는게 좀 위화감드네"): the scene stays in the world, the painting in the gallery.
 // The same for every scene that is told by the models since 2026-12-30: the page it had, so that nobody loses one he has found.
 const PAINTED=Object.fromEntries(Object.entries({'c2-wagon':'spring-wagon','c2-meet':'first-aid','c2-wake':'treatment-night','c2-moon':'moon-talk','c2-promise':'one-day','c2-dart':'dart','c2-reach':'unreached',
  'c2-farewell':'farewell','c2-door':'empty-door','c2-woods':'bargain','c2-lab':'laboratory','c2-halian':'laboratory','c2-fear':'laboratory','c2-table':'demon-throne','c2-hand':'hand'}).map(([id,name])=>[id,PAINTINGS[name]]));
 const step=(quest,id,row)=>({id,text:OBJECTIVES[quest+'/'+id][i],...row});
 const quest=(id,gold,rows)=>({id,title:TITLES[id][i],reward:{gold},steps:rows.map(([name,row])=>step(id,name,row))});
 const talk=(npc,line,more)=>({type:'talk',targets:[npc],dialogues:{[npc]:line},...more});
 const scene=(map,line,more)=>({type:'scene',map,scene:line,...more});
 const raid=(queue,more)=>({queue,from:FROM,maxAlive:4,...more});
 const tip=(id,when,more)=>{const [title,keys,touch,text]=TIP_TEXT[id];return {id,when,title:title[i],keys:keys[i],touch:touch[i],text:text[i],...more};};
 // What she and he can do, taught where it is first needed (party-lessons.js).
 const lesson=(id,at,more)=>{const [text,keys,touch]=LESSON_TEXT[id];return {id,at,text:text[i],keys:keys[i],touch:touch[i],...more};};
 const LIGHT='.v03-party-heal',FIGHTS=['E22/gate','E24/hold','E26/raid','E28/camp'],LATER=['E24/hold','E28/camp'],HIS=['E26/plan','E26/raid'];
 // A key inside the picture (party/chapter-stage.js ACTS).
 const beat=(key,word,act,more)=>({key,codes:[key==='Tab'?'Tab':'Key'+key,'Enter'],word,act,...more});
 const vain=(cam,say)=>beat('F','close','heal',{vain:true,pose:'kneelLow',say,cue:{set:'fallen',cam,e:{pose:'kneelLow',look:'arm'}}});
 const near=(p,radius)=>({x:p.x,z:p.z,radius});
 // wild: they live there (a territory of their own round the place), are nobody's band, and stand on every side of it.
 // They are made as soon as she is on the plains, some fifty metres off: at, whose radius takes in the road from the village.
 const WILD={wild:true,front:-Infinity},MET={id:'youth',x:-.6,z:60.4,near:1.6,pace:3.4,yaw:0};
 const QUESTS=[
  quest('E21',40,[
   // From where chapter 1 left her to the same road a year before; it can be passed over the first time already.
   ['prologue',scene('great-plains','c2-prologue',{wait:0,skip:true,first:true})],
   ['wagon',scene('great-plains','c2-wagon',{wait:0,skip:true,lame:true})],
   // lame: the wagon's horse holds up his near foreleg (wagon-horse.js). The driver speaks as soon as he stands on it again.
   ['horse',{type:'tend',map:'great-plains',at:PLACES.horse,lame:true}],
   ['thanks',scene('great-plains','c2-horse',{wait:.3,gather:[{id:'driver',x:-83.4,z:-29.6,near:1.8,pace:1.8}],shots:[{two:'driver'},{on:'driver'},{on:'hero',from:'driver'},{on:'driver'}]})],
   // The wagon takes her there (red team 2026-12-24: the village lay behind her back and the camera's, and a wolf on the way).
   // away: what is seen of her leaving, before it goes dark (chapter-stage.js): the wagon, the two on its bench, moving on.
   ['village',{type:'reach',map:'village',carry:'warrior-v3',away:{set:'leave',cam:'away',seconds:2.6,sound:'whinny'}}],
  ]),
  quest('E22',80,[
   // Before the gate, and a few steps through it (user 2026-12-25; until then they waited some six metres further in). Their places: from wherever she
   // steps in they come and go home abreast (tests/v04-abreast.test.js).
   ['arrive',scene('village','c2-arrive',{at:{x:.4,z:46.8,radius:4.6},wait:.2,gather:[{id:'chief',x:-.4,z:44.2,near:2.8,pace:1.5},{id:'halian',x:.65,z:43.8,near:3.3,pace:1.5,beside:'chief'}],
    // Who speaks is in the picture, and her face when it is she (story-gather.js). As she thanks him his hand goes to the red cord of his sword, and it is there when she sees it.
    shots:[{wide:true},{on:'hero',from:'chief'},{on:'chief'},{on:'halian'},{on:'hero',from:'halian',act:{halian:'Touch_Cord'}},{on:'halian',act:{halian:'Touch_Cord'}},{two:'chief'},{on:'hero',from:'chief'}]})],
   ['herbalist',talk('herbalist','c2-herbalist',{lead:LEAD_HALIAN})],
   // First of all the one who is worst off, and it is she who does it (F inside the picture); then the relief, and after that the kettle (user 2026-12-28).
   ['ward',scene('village','c2-ward',{wait:.1})],
   ['mend',{type:'tend',map:'village',beat:beat('F','close','heal',{patient:'g',wakes:'abedWake',pose:'tendBed',cue:{set:'cot',cam:'hands',e:{pose:'tendBed',look:'arm'}}})}],
   ['eased',scene('village','c2-eased',{wait:.2})],
   ['alarm',scene('village','c2-alarm',{wait:1.6,gather:[{id:'youth',x:-1.4,z:12,near:1.6,pace:3.4}],shots:[{on:'youth',near:.88},{on:'hero',from:'youth'},{on:'youth',near:.88},{on:'hero',from:'youth'}]})],
   ['gate',{type:'defeat',map:'village',count:3,school:true,at:PALISADE,arrival:word('gate'),raid:raid([GOBLIN,GOBLIN,GOBLIN],{maxAlive:3,hp:.4,damage:.5,near:11})}],
   ['wound',scene('village','c2-wound',{wait:1.2})],
   ['tend',{type:'tend',map:'village',beat:beat('F','close','heal',{cue:{set:'gate',cam:'hands',j:{pose:'sitOffer',look:'e'},e:{pose:'kneel',look:'arm',at:[-.02,.72,170]}}})}],
   ['meet',scene('village','c2-meet',{wait:1})],
   ['cover',scene('village','c2-cover',{wait:.6})],
   ['bell',scene('village','c2-bell-first',{wait:.6})],
   // The next morning, in play: what she came for, before three days of splinters are told (red team 2026-12-24: from the end of the
   // first fight on nothing was played for four minutes). sick: whom she finds on the cots (militia.js).
   ['rounds',{type:'tend',map:'village',at:PLACES.beds,sick:['guard-1','guard-2']}],
   // Until 2026-12-30 nobody said a word, and the next line was that days had gone by.
   ['thanks',scene('village','c2-rounds-done',{wait:.5})],
  ]),
  quest('E23',60,[
   ['excuse',scene('village','c2-excuse',{at:near(PLACES.ward,10),wait:.8})],
   ['coal',talk('smith','c2-coal')],
   // They go there themselves, and the first horse of the chapter is learnt on the way (user 2026-12-28: "바로 마물의 숲으로 이동함. 이런거 없애줘. 플레이어가 이동할
   // 수 있게 해주고 … 말타고 가는 튜토리얼을 여기에 달아줘"). The blossoms of the road have fallen by now (season, c2-excuse).
   ['out',{type:'reach',map:'great-plains',chat:'c2-coal-out',chatWhen:'moving'}],
   ['horse',scene('great-plains','c2-horse-call',{wait:.7})],
   // herald: he whistles for it this once, whoever is played (party-mount.js).
   ['ride',{type:'reach',map:'monster-forest',herald:true,chat:'c2-ride',chatWhen:'riding'}],
   ['edge',{type:'defeat',map:'monster-forest',chat:'c2-edge-down',chatWhen:'now',count:4,at:PLACES.edge,raid:raid([GOBLIN,GOBLIN,GOBLIN,GOBLIN],{from:{x:4.4,z:20},front:12,maxAlive:3,hp:.45,damage:.4})}],
   ['coal2',talk('smith','c2-coal-done',{map:'village',chat:'c2-coal-walk',chatWhen:'before',chatNext:'c2-coal-home',nextWhen:'riding',nextOn:'great-plains'})],
   ['well',scene('village','c2-excuse-well',{at:near(PLACES.ward,10),wait:.6})],
   ['valtan',talk('foster-father','c2-valtan')],
  ]),
  quest('E24',120,[
   ['night',scene('village','c2-relief',{at:near(PLACES.gate,4.5),wait:.4})],
   ['swap',{type:'swap',map:'village'}],
   ['after',scene('village','c2-relief-done',{wait:1})],
   ['hold',{type:'defeat',map:'village',count:7,at:PALISADE,raid:raid([GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN,ARCHER,GOBLIN],{hp:.62,damage:.6})}],
   ['count',scene('village','c2-count',{wait:1.3})],
  ]),
  quest('E25',160,[
   ['fever',talk('innkeeper','c2-fever')],
   ['ride',{type:'reach',map:'great-plains',chat:'c2-ride-again',chatWhen:'riding'}],
   // At the stream a picture begins by itself: the lens goes along the water to the far bank, where the plant is in flower (the author 2026-12-30: "컷씬에서 냇가가 자연스럽게 냇가쪽으로 유인하고 냇가를
   // 첨벙첨벙 건너서"). cuts: what they were saying on the way is broken off by it.
   ['stream',scene('great-plains','c2-stream',{at:near(PLACES.stream,11),wait:0,skip:true,chat:'c2-herb-look',chatWhen:'moving',cuts:true})],
   // They wade over; what is said in the water is said there (chatAt), whichever way one comes. opens: a record from before there was the picture begins with it, if nothing is dug yet.
   ['herbs',{type:'talk',map:'great-plains',targets:['herb-1','herb-2','herb-3'],dialogues:{},opens:'stream',chat:'c2-wade',chatWhen:'water',chatAt:STREAM.ford,
    // With the second herb the wind gets up and the sky goes dark; with the last it begins to rain, and they run back through the water to the tree (user 2026-12-26).
    sky:{after:2,weather:'cloudy',cloud:.9,seconds:6,chat:'c2-wind'}}],
   // Somebody says that it is a shower as it begins; under the tree it is told to its end, the clouds open, and they go home in the sun (user 2026-12-28).
   ['rain',scene('great-plains','c2-rain',{at:near(PLACES.oak,4.2),wait:.4,chat:'c2-shower',chatWhen:'now'})],
   ['back',{type:'reach',map:'village',chat:'c2-after-rain',chatWhen:'moving'}],
   ['wake',scene('village','c2-wake',{at:near(PLACES.ward,7),wait:.4})],
   ['boar',talk('elder','c2-boar')],
   ['field',{type:'defeat',map:'great-plains',count:2,at:PLACES.field,raid:raid([WILD_BOAR,WILD_BOAR],{...WILD,from:{x:-41,z:-38.5},maxAlive:2,hp:1.1,damage:.9})}],
   // He runs up to them as they come home; from the second line on the camera is that of a talk (story.js talkWith).
   ['cart',scene('village','c2-cart',{at:PLACES.met,wait:.3,chat:'c2-field-walk',chatWhen:'before',talkWith:'youth',gather:[MET],shots:[{wide:true}]})],
   ['road',{type:'defeat',map:'great-plains',count:4,at:PLACES.road,raid:raid([WILD_WOLF,WILD_WOLF,WILD_WOLF,WILD_WOLF],{...WILD,from:{x:-48.5,z:-13},maxAlive:4,hp:.95,damage:.8})}],
   ['salt',scene('village','c2-salt',{at:PLACES.met,wait:.3,talkWith:'youth',gather:[MET],shots:[{wide:true}]})],
  ]),
  quest('E26',200,[
   ['plan',talk('chief','c2-plan')],
   ['raid',{type:'defeat',map:'village',count:8,at:PALISADE,raid:raid([GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN,ARCHER,GOBLIN,HOB],{hp:.5,damage:.7})}],
   ['captain',scene('village','c2-captain',{wait:1.4,gather:[{id:'chief',x:.5,z:47,near:1.9,pace:1.9},{id:'halian',x:1.55,z:46.6,near:2.7,pace:1.8,beside:'chief'},{id:'youth',x:-2.6,z:50,near:2.6,pace:2}]})],
   ['back',scene('village','c2-your-back',{wait:.8,gather:[{id:'halian',x:3.4,z:46,near:1.8,pace:1.4}]})],
  ]),
  quest('E27',60,[
   ['soup',talk('elder','c2-soup')],
   ['moon',scene('village','c2-moon',{at:near(PLACES.tower,3.2),wait:.3})],
   ['ring',{type:'use',map:'village',beat:beat('E','ring','bell',{cue:{set:'tower',cam:'bell',e:{pose:'ring',look:'j',at:[.215,-.275,215]},j:{pose:'sleepWall',at:[-.46,.42,175]}}})}],
   ['wish',scene('village','c2-ring',{wait:.2})],
  ]),
  quest('E28',160,[
   ['forest',{type:'reach',map:'monster-forest',chat:'c2-autumn',chatWhen:'moving',lead:LEAD}],
   ['camp',{type:'defeat',map:'monster-forest',lead:LEAD,kind:'goblin',count:5,at:{x:0,z:1,radius:12},raid:raid([SHAMAN,GOBLIN,GOBLIN,ARCHER,GOBLIN],{from:{x:0,z:9},maxAlive:3,hp:.68,damage:.65})}],
   ['vial',scene('monster-forest','c2-vial',{wait:1.6})],
   ['home',{type:'reach',map:'village'}],
  ]),
  quest('E29',80,[
   ['walk',{type:'talk',targets:['smith','elder','foster-father','youth'],dialogues:{smith:'c2-day-smith',elder:'c2-day-elder','foster-father':'c2-day-valtan',youth:'c2-day-youth'},need:3,must:['foster-father']}],
   ['ask',talk('chief','c2-ask')],
   ['promise',scene('village','c2-promise',{at:near(PLACES.gate,5),wait:.4})],
  ]),
  quest('E30',0,[
   ['water',scene('village','c2-water',{at:near(PLACES.ward,6),wait:.4})],
   ['bell',scene('village','c2-alarm-last',{wait:1.2,gather:[{id:'youth',x:-1.4,z:12,near:1.6,pace:3.6}],
    // All three of them have their words here (user 2026-12-29: whoever speaks is seen): the one of the two who is not played stands beside her.
    shots:[{on:'youth'},{on:'youth'},{on:'joachim',from:'youth'},{on:'joachim',from:'youth'},{on:'elena',from:'youth'},{on:'joachim',from:'youth'}]})],
   ['stand',{type:'defeat',map:'village',count:7,at:PALISADE,raid:raid([GOBLIN,GOBLIN,ARCHER,GOBLIN,GOBLIN,GOBLIN,GOBLIN],{maxAlive:5,hp:.38,damage:.6,fury:true}),uncounted:true,horde:true}],
   ['dart',scene('village','c2-dart',{wait:.9,horde:true})],
   ['numb',{type:'numb',horde:true,map:'village',at:PALISADE,chat:'c2-numb',raid:raid([GOBLIN,GOBLIN,GOBLIN,HOB],{maxAlive:4,hp:9,damage:.34})}],
   ['run',{type:'reach',map:'village',at:{x:PLACES.fallen.x,z:PLACES.fallen.z,radius:7},chat:'c2-run',chatWhen:'now'}],
   ['reach',scene('village','c2-reach',{wait:0})],
   ['close1',{type:'tend',map:'village',beat:vain('near','c2-close-1')}],
   ['close2',{type:'tend',map:'village',beat:vain('over','c2-close-2')}],
   ['close3',{type:'tend',map:'village',beat:vain('near','c2-close-3')}],
   ['farewell',scene('village','c2-farewell',{wait:0})],
   ['silence',{type:'swap',map:'village',beat:beat('Tab','call','swap',{vain:true,say:'c2-no-answer',cue:{set:'fallen',cam:'over',e:{pose:'kneelLow',look:'j'}}})}],
   ['rage',scene('village','c2-rage',{wait:.9})],
  ]),
  quest('E31',0,[
   ['door',scene('village','c2-door',{wait:0})],
   ['woods',scene('monster-forest','c2-woods',{carry:'warrior-v4',wait:.4})],
   ['cave',{type:'reach',map:'witch-cave',lead:LEAD_VIVIAN}],
  ]),
  quest('E32',120,[
   ['lab',scene('witch-cave','c2-lab',{wait:1})],
   // Where they stood in the last picture before it (c2-lab), between the stone and the ways out; until 2026-12-30 she had to walk 70 m to the workshop for it, and back.
   ['dark',{type:'defeat',map:'witch-cave',count:4,at:{x:29,z:-27,radius:14},raid:raid([RISEN,BEAST,RISEN,BEAST],{from:{x:28,z:-19.5},maxAlive:3,hp:.6,damage:.7})}],
   ['halian',scene('witch-cave','c2-halian',{wait:1.2})],
   ['sleepless',scene('witch-cave','c2-sleepless',{wait:.8})],
   // The spring they had spoken of, and the wagon chapter 1 begins with, seen from where its driver sees her.
   ['road',scene('great-plains','c2-road',{carry:'warrior-plains',wait:0,skip:true})],
  ]),
  quest('E33',0,[
   ['rika',scene('witch-cave','c2-rika',{carry:'warrior-v5',wait:1.6})],
   // She cannot be killed (party-rival.js): she comes in again, whole, and only her blade costs Elena anything. The first bout ends when she has got
   // up twice and is struck down again, or Elena is at half; the second only one way: now she falls to a few blows, and gets up all the same.
   ['duel',{type:'duel',map:'witch-cave',at:near(PLACES.rival,14),chat:'c2-duel',bout:{rises:2,skill:[0,1],blow:.43,least:34,ends:.46,longest:130},says:['c2-rise-1','c2-rise-2','c2-rise-3']}],
   ['fear',scene('witch-cave','c2-fear',{wait:.2})],
   // The turn of chapter 1, seen from inside it (party/elena-turn-play.js).
   ['turn',{type:'turn',map:'witch-cave',stand:{x:29,z:-27.4}}],
   ['witch',{type:'duel',map:'witch-cave',at:near(PLACES.rival,20),chat:'c2-witch',form:'witch',stand:{x:29,z:-27.4},bout:{rises:4,final:true,skill:[1,1],might:2.4,blow:.46,steady:true,mark:true,least:36,whole:true,ends:.2,longest:150,reach:1.15},says:['c2-witch-1','c2-rise-4','c2-witch-2','c2-rise-5']}],
   ['fall',scene('witch-cave','c2-fall',{wait:.2,lowered:true})],
  ]),
  quest('E34',0,[
   ['table',scene('witch-cave','c2-table',{wait:.6})],
   ['room',scene('witch-cave','c2-room',{wait:.6})],
   ['relief',{type:'swap',map:'witch-cave',beat:beat('Tab','call','swap',{vain:true,cue:{set:'room',cam:'near',e:{pose:'kneelLow',look:'j'}}})}],
   // Not the first time she says it, nor the tenth (red team, 2026-12-24).
   ['vain',scene('witch-cave','c2-vain',{wait:.6})],
   ['again',{type:'swap',map:'witch-cave',beat:beat('Tab','call','swap',{cue:{set:'room',cam:'near',e:{pose:'kneelLow',look:'j'}}})}],
   ['hand',scene('witch-cave','c2-hand',{wait:.8})],
  ]),
 ];
 const both=['elena','joachim'];
 return {PROPS:[{id:'v04-spring-wagon',asset:'covered-wagon',map:'great-plains',...PLACES.wagon,collision:'none',quests:['E21']},
  // The warrior's wagon a year later (data/chapter1.js PROPS v03-opening-wagon), on its way.
  {id:'v04-rika-wagon',asset:'covered-wagon',map:'great-plains',x:-71.49,z:-25.83,yaw:-2.078,collision:'none',quests:['E32']}],COMBAT_HINTS:[],REUNIONS:false,ERRANDS:[],NPCS,ROUTES,QUESTS,PAINTED,DIALOGUES,CHAPTER_END_NOTE:word('end'),
  WORDS:Object.fromEntries(Object.keys(WORDS).map(key=>[key,word(key)])),
  // Idle talk changes once the summer has been spent together (user 2026-12-22: careful at first).
  // The blossom road of the plains: in flower when she comes and once all is told, green through the summer between.
  // The other trees (season-tint.js): autumn from the smoke in the woods to that night.
  // Vivian's suppressor (suppressor.js): she breaks it as she takes the two of them away (c2-fall). The throne and the room stand on the same stone: none there.
  SUPPRESSOR:Object.freeze({broken:log=>!!log&&(log.finished||log.hasReached('E34')),hidden:log=>!!log&&(log.finished||log.hasReached('E34'))}),
  leaves:log=>log&&!log.finished&&log.hasReached('E28')&&!log.hasReached('E32')?'autumn':null,
  season:log=>!log||log.finished||!log.hasReached('E23')||log.hasReached('E32')?'bloom':'green',
  // The hill of the old oak: the bear of chapter 1 has not come to it yet, nor the one by the river at the forest's road
  // (user 2026-12-23: "그리즐리 베어 뜨네"). dens: groups of plains-monster-spawns.js that stay empty; the circle: no beast stands in it.
  PEACE:{map:'great-plains',x:-27,z:-19,radius:14,dens:Object.freeze(['plains-lookout-bear','plains-riverbank-bear'])},
  // The shaman's camp is his and the ones with him: the goblins who live in that wood kept coming at them in the fight, and stood
  // there the moment Halian had said that none was left (seen 2026-12-24).
  // Out on the errands of the summer only those come whom the story brings, and nothing bites on the way home.
  HUSH:Object.freeze([Object.freeze({at:Object.freeze(['E23/edge','E23/coal2']),map:'monster-forest',x:3,z:30,radius:34}),
   Object.freeze({at:Object.freeze(['E23/horse','E23/ride','E23/coal2']),map:'great-plains',x:0,z:0,radius:400}),
   Object.freeze({at:Object.freeze(['E25/field','E25/cart','E25/road','E25/salt']),map:'great-plains',x:-60,z:-26,radius:60}),
   Object.freeze({at:Object.freeze(['E28/camp','E28/vial','E28/home']),map:'monster-forest',x:0,z:1,radius:24}),
   // What they say to each other on the horse is not said while a wolf bites (red team, 2026-12-24).
   Object.freeze({at:Object.freeze(['E25/ride','E25/stream','E25/herbs','E25/rain','E25/back']),map:'great-plains',x:0,z:0,radius:400}),
   // That night she gets up at the witch's hand and goes down with her: nothing of the wood comes near the witch.
   Object.freeze({at:Object.freeze(['E31/woods','E31/cave']),map:'monster-forest',x:0,z:0,radius:400})]),
  RIVAL_AT:PLACES.rival,
  FAMILIAR:'E26/captain',
  // Elena is the apprentice saint until the night she gives herself away (E32), and again once all is told and it is spring.
  // Joachim is only Joachim once she has called him by his name (E24), and whoever comes in with the sword wears no rank for her.
  CALLED:(name,log)=>name==='엘레나'&&log?.step?.()?.id==='prologue'?'#엘레나':name==='엘레나'&&(!log||log.finished||!log.hasReached('E32'))?'견습성녀 엘레나':name==='요아힘'&&log&&(log.finished||log.hasReached('E25'))?'#요아힘':name==='리카'&&log&&(log.finished||log.hasReached('E33'))?'#리카':null,
  // Quests that end on something no number should follow: what they give is given without a word (red team, 2026-12-24).
  QUIET:Object.freeze(['E25','E27','E29','E30','E31','E32','E33','E34']),
  // Steps over which nothing of the game is written: no loot, no "out of breath". Before they have spoken she is not asked to dress him either.
  STILL:Object.freeze(['E22/gate','E22/wound','E22/tend','E22/meet','E30/stand','E30/dart','E30/numb','E30/run','E30/reach','E30/close1','E30/close2','E30/close3','E30/farewell','E30/silence','E30/rage','E33/turn','E33/witch','E33/fall']),
  // What the loading picture says in this chapter (loading-lore.js); from E30 on, nothing.
  LORE:log=>log&&!log.finished&&log.hasReached('E30')?[]:['relief','bell','road'],
  // From here on the ribbon is on Joachim's arm; she ties it in the scene before (act1.js c2-meet, cue ribbon).
  RIBBON:'E22/cover',
  // The summer nights at the palisade, and what is said with a number in it (data/chapter2/summer.js).
  SUMMER:Object.freeze({...SUMMER,tying:TYING,words:Object.fromEntries(Object.keys(SUMMER_WORDS).map(key=>[key,SUMMER_WORDS[key][i]])),count:(night,counts,all)=>told(summerCount(night,counts,all))}),
  COUNTED:Object.freeze({'c2-count':counts=>told(countLines(LINES['c2-count'],counts))}),
  // Tab after that evening.
  SILENCE:'c2-no-answer',
  TIPS:[tip('c2-relief','step:E26/plan')],
  LESSONS:[
   lesson('walk',['E21/horse'],{until:'near',needs:true}),
   lesson('heal',['E21/horse'],{until:'heal',near:true,needs:true,target:LIGHT}),
   lesson('relief',['E24/swap'],{until:'swap',needs:true,target:'.v03-party button:not(.is-active)'}),
   lesson('back',LATER,{until:'who:elena',holds:true,target:'.v03-party button[data-member=elena]'}),
   lesson('bless',LATER,{until:'bless',who:'elena',after:'back',holds:true,target:LIGHT}),
   lesson('bolt',FIGHTS,{until:'quick',times:2,who:'elena',fight:true,target:'#attack-button'}),
   lesson('lance',FIGHTS,{until:'lance',who:'elena',fight:true,target:'#attack-button'}),
   lesson('dodge',FIGHTS,{until:'dodge',who:'elena',fight:true,close:4.5,target:'#dodge-button'}),
   // His sword, the first time he is the one who begins: the first summer night at the palisade (party/summer-watch.js), or else the full moon's fight.
   lesson('his-cut',HIS,{until:'cut',times:2,who:'joachim',fight:true,target:'#attack-button'}),
   lesson('his-guard',HIS,{until:'guard',who:'joachim',fight:true,close:6,target:'#attack-button'}),
   lesson('his-dodge',HIS,{until:'dodge',who:'joachim',fight:true,close:4.5,target:'#dodge-button'}),
   // The horse is theirs from here on, and its button stands there for the first time: called, ridden, made to run, and left where the wood begins.
   lesson('ride',['E23/ride','E25/ride','E25/stream'],{until:'ride',seconds:75,target:'.v03-ride-toggle'}),
   lesson('run',['E23/ride','E25/ride','E25/stream'],{until:'run',mounted:true,target:'#dodge-button'}),
   lesson('alight',['E23/edge'],{until:'foot',mounted:true,holds:true,target:'.v03-ride-toggle'}),
  ],
  // She comes on a hired wagon and has no horse; Joachim calls one for the two of them ("한 필뿐이라서요", c2-horse-call).
  HORSE:'E23/ride',
  // Where the sun falls first as a scene lets the clouds open (nature-weather.js): on the plants of the far bank as they come to the stream; after the rain on the water before the two under the oak.
  SUNBREAK:Object.freeze({'E25/stream':STREAM.herbs[0],'E25/rain':STREAM.ford}),
  // Their horse stands by the water while they are on the other side, also for a record that is opened there (chapter-stage.js, riding-horse.js keep).
  TETHER:Object.freeze({at:Object.freeze(['E25/herbs','E25/rain','E25/back']),map:'great-plains',...STREAM.horse,drinks:true}),
  // And that night she goes on foot: the horse does not come at her whistle.
  ON_FOOT:Object.freeze(['E30/run','E31/cave']),
  PARTY:[
   {at:'E21/prologue',members:['elena'],hour:9.5,from:{x:-87.2,z:-32.7,yaw:1.35},music:TENDER},
   {at:'E21/wagon',members:['elena'],hour:9.5,from:{x:-87.2,z:-32.7,yaw:1.35}},
   // She is where the story is: set down before the gate, at the gate when the goblins come, at the clinic that night. Five times
   // fifty-five metres to and fro across the village with nothing on the way were most of this act (red team 2026-12-24).
   {at:'E22/arrive',members:['elena'],hour:11,from:{x:.2,z:58.6,yaw:Math.PI}},
   {at:'E22/alarm',members:['elena'],hour:17.2},
   // She runs there herself (until 2026-12-28 the last word had set her down at the gate): the goblins wait until she is near (raid.near).
   {at:'E22/gate',members:both,swap:false,hour:17.2,eased:true,place:{map:'village',x:.6,z:58.5}},
   {at:'E22/meet',members:both,swap:false,hour:18.2},
   {at:'E22/bell',members:['elena'],hour:22.2,from:{x:-3.2,z:-.9,yaw:Math.PI}},
   {at:'E22/rounds',members:['elena'],hour:8.6,from:{x:-3.4,z:-4.2,yaw:Math.PI+.35}},
   {at:'E23/excuse',members:both,swap:false,hour:10.5,place:{map:'village',x:-2.4,z:-.4,yaw:-2.4,once:true}},
   {at:'E23/well',members:both,swap:false,hour:18.2,from:{x:-3.2,z:.6,yaw:Math.PI}},
   {at:'E23/valtan',members:['elena'],hour:11.5},
   {at:'E24/night',members:both,swap:false,hour:21.6,place:POST,from:{x:.4,z:31,yaw:0}},
   {at:'E24/swap',members:both,hour:21.8},
   // Another morning: she is up and about by the inn, not where last night's watch ended, fifty metres outside.
   // A grey sky: it will rain (c2-fever says so). Past noon: on the horse the stream is near ("타고 가면 금방"), and they are home in the evening.
   {at:'E25/fever',members:both,hour:13,weather:'cloudy',from:{x:.4,z:20.5,yaw:Math.PI}},
   // As they come to the stream the clouds have opened for a while (c2-stream: weather): they wade over in the sun.
   {at:'E25/herbs',members:both,hour:13.2,weather:'clear',eased:true},
   // No dark between: the first drops, then rain, while they still walk (chapter-stage.js gentle). It stops in the scene itself (E25/back).
   {at:'E25/rain',members:both,hour:13.3,weather:'rain',gentle:{seconds:4,wait:5.5},music:TENDER},
   // The scene under the tree has brought the sun out itself (c2-rain: hour, weather), so nothing goes dark here; and it stays dry on the way home.
   {at:'E25/back',members:both,hour:15.6,weather:'clear',eased:true},
   {at:'E25/wake',members:both,hour:19.4,weather:'clear'},
   // Summer mornings: what the village asks of them.
   {at:'E25/boar',members:both,hour:9.5,weather:'clear'},
   {at:'E26/plan',members:both,hour:14.5,from:{x:.4,z:20.5,yaw:Math.PI}},
   // It begins with him: nobody had been made to take his sword until then (user 2026-12-26). Tab is free as ever.
   {at:'E26/raid',members:both,active:'joachim',hour:17.6},
   {at:'E26/captain',members:both,hour:18.8},
   {at:'E27/soup',members:['elena'],hour:20.6},
   {at:'E27/moon',members:both,hour:21.2,music:TENDER,place:POST},
   {at:'E28/forest',members:both,hour:11,weather:'cloudy'},
   // It begins as the last of them falls (four hours had gone by in that second until 2026-12-26).
   {at:'E28/vial',members:both,hour:11.3,weather:'rain',gentle:{seconds:3.5,wait:3.5}},
   {at:'E29/walk',members:both,hour:13,weather:'clear'},
   {at:'E29/promise',members:both,hour:18.5,music:TENDER},
   {at:'E30/water',members:both,hour:19.6,weather:'cloudy'},
   {at:'E30/stand',members:['joachim'],hour:20.8,weather:'cloudy'},
   {at:'E30/dart',members:['joachim'],hour:20.9,weather:'cloudy',music:'none'},
   {at:'E30/numb',members:['joachim'],call:'elena',hour:20.9,weather:'cloudy',music:'none'},
   {at:'E30/run',members:['elena'],ghost:'joachim',ghostAt:FALLEN_KNEEL,from:PLACES.inside,hour:21,weather:'cloudy',music:'none'},
   {at:'E30/close1',members:['elena'],ghost:'joachim',ghostAt:FALLEN_LIE,hour:21,weather:'cloudy',music:'none'},
   {at:'E31/door',members:['elena'],ghost:'joachim',hour:23.6,weather:'rain',music:'none'},
   {at:'E31/woods',members:['elena'],ghost:'joachim',hour:.6,weather:'cloudy',music:'none'},
   {at:'E32/lab',members:['elena'],ghost:'joachim',ghostAt:ALTAR_LIE,dark:true,hour:1},
   {at:'E32/road',members:['elena'],ghost:'joachim',dark:true,from:{x:-88.6,z:-14.0,yaw:2.2},hour:9.5,weather:'clear',music:'none'},
   {at:'E33/rika',members:['elena'],ghost:'joachim',ghostAt:ALTAR_LIE,dark:true,hour:1},
   {at:'E34/table',members:['elena'],dark:true,ghost:'joachim',ghostAt:ALTAR_LIE,hour:1,music:'none'},
   {at:'#end',members:both,hour:10,weather:'clear'},
  ]};
}
void JOURNAL_QUEST_IDS;
