import {questKey} from './chapter-progress.js';
import {readCursor} from './quests.js';

export const CHAPTER_LEVEL_CAP=20;
export const SKILL_REFUND_GOLD=100;
// doubleJump (2026-11-30): one rank, the jump's second leap (v03/warrior-jump.js). Older records read 0.
export const PASSIVE_LIMITS=Object.freeze({weaponCare:5,guardTraining:10,endurance:10,greatAttack:5,doubleJump:1,swordWave:5});
export const weaponWearInterval=rank=>10+5*rank;
// Every level past the first adds a little to the warrior himself (1127-combat). Derived from the
// level alone, so an older record gets the values of the level it already reached.
export const PLAYER_BASE_HP=120,LEVEL_GROWTH=Object.freeze({hp:10,attack:1});
export const levelHp=level=>PLAYER_BASE_HP+LEVEL_GROWTH.hp*Math.max(0,(level|0)-1);
export const levelAttack=level=>LEVEL_GROWTH.attack*Math.max(0,(level|0)-1);

const QUEST_XP=Object.freeze({
  // 2026-12-04 (user): Lv2 at father talk (M10), Lv3 on chief's beast hunt (M03), Lv4 on bear defeat (M04/bear).
  M00:45,M01:35,M02:70,M03:105,M04:120,M05:180,M06:220,M07:240,M08:300,M09:180,
  // 2026-11-27 homecoming line: M02 and M05 left it (kept for saves that earned them); M06 is the driver's errand.
  M10:45,M11:120,M12:60,M14:40,M13:60,
  S01:55,S02:50,S03:65,S04:50,S05:95,S06:100,S07:75,S08:90,E01:80,E02:180,
  // 0.4, chapter 2 (Elena's spring): its raids pay their foes on top.
  E21:60,E22:120,E23:60,E24:160,E25:140,E26:240,E27:60,E28:180,E29:80,E30:240,E31:40,E32:160,E33:220,E34:60,
  // Jeffrey's defense errand: its stages already pay kill XP (about 84 foes); this is the report.
  W01:120,
  // The cave awake (cave-depths.js): the word to Valtan after five levels.
  W02:160,
});
const MONSTER_XP=Object.freeze({
  fox:10,boar:16,'wild-boar':16,'gray-wolf':18,'stylized-wolf':18,'wolf-2':18,'wolf-3':18,
  wolf:100,'alpha-wolf':100,bear:175,'guardian-bear':175,goblin:18,'hooded-goblin':18,
  'goblin-warrior':24,'goblin-archer':26,'goblin-shaman':34,hobgoblin:72,'hobgoblin-boss':72,
  zombie:28,'ghoul-warrior':42,'corrupted-wolf':45,'black-wolf':45,'corrupted-bear':80,'black-bear':80,
  elena:180,'mourning-elena':180,
});
export const monsterExperience=kind=>Object.hasOwn(MONSTER_XP,kind)?MONSTER_XP[kind]:0;
export const questExperience=id=>Object.hasOwn(QUEST_XP,id)?QUEST_XP[id]:0;

// Level 2 costs 120 XP; each following level costs another 30.
const threshold=level=>(level-1)*(120+15*(level-2));
export const MAX_TOTAL_XP=threshold(CHAPTER_LEVEL_CAP);
const integer=(n,max)=>Number.isSafeInteger(n)?Math.max(0,Math.min(n,max)):0;
// The experience a level begins at: a chapter whose people are trained already starts there (data/chapter-kits.js).
export const levelExperience=level=>threshold(Math.max(1,Math.min(CHAPTER_LEVEL_CAP,level|0)));
function levelAt(xp){
  let level=1;
  while(level<CHAPTER_LEVEL_CAP&&xp>=threshold(level+1))level++;
  return level;
}
export function normalizeProgression(raw){
  // Convert saved XP units once, preserving earned levels, skill points and progress within the level.
  const oldCurve=raw?.curveVersion==null;
  const totalXp=oldCurve?3*integer(raw?.totalXp,MAX_TOTAL_XP/3):integer(raw?.totalXp,MAX_TOTAL_XP),skills={};
  let available=levelAt(totalXp);
  for(const [id,max] of Object.entries(PASSIVE_LIMITS)){
    skills[id]=integer(raw?.skills?.[id],Math.min(max,available));
    available-=skills[id];
  }
  const known=new Set(Array.isArray(raw?.quests)?raw.quests:[]);
  return {curveVersion:2,totalXp,skills,quests:Object.keys(QUEST_XP).filter(id=>known.has(id))};
}
export function progressionStatus(state){
  const level=levelAt(state.totalXp),spent=Object.values(state.skills).reduce((a,b)=>a+b,0);
  return {level,cap:CHAPTER_LEVEL_CAP,totalXp:state.totalXp,xp:state.totalXp-threshold(level),
    nextXp:level===CHAPTER_LEVEL_CAP?0:threshold(level+1)-threshold(level),points:level-spent,spent,skills:{...state.skills}};
}
// Uses only normal chapter logs of the current slot. This also repairs a quest saved
// immediately before its XP transaction was interrupted. Replay logs are separate.
export function recordedQuestIds(storage,questSets){
  function read(key){try{return JSON.parse(storage?.getItem(key)??'null');}catch{return null;}}
  const ids=[];
  for(const [chapter,quests] of Object.entries(questSets)){
    if(!Array.isArray(quests))continue;
    const key=questKey(Number(chapter)),log=read(key);
    // Read as the quest log reads it (format 2, or an old index moved by quest-migration.js).
    const cursor=readCursor(log,quests);
    if(cursor)for(const row of quests.slice(0,cursor.quest))ids.push(typeof row==='string'?row:row.id);
    // An old record moved to the 11/27 line: the errand that took over a finished main quest (M06) counts
    // from this first read, not only once story.start() has written it (2026-11-27 playtest).
    if(cursor?.errand?.state==='finished'&&questExperience(cursor.errand.id))ids.push(cursor.errand.id);
    const errands=read(key+':errands');
    if(Array.isArray(errands?.finished))ids.push(...errands.finished.filter(id=>questExperience(id)));
  }
  // Only chapter 1 has them.
  const legacy=questSets[1]?read('v03-errands-v1'):null;
  if(Array.isArray(legacy?.finished))ids.push(...legacy.finished.filter(id=>questExperience(id)));
  return [...new Set(ids)];
}
