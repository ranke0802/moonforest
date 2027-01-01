// Slot-local gear IDs are independent of legacy equipment-preview presets.
// Player-facing names and notes are ui keys (item.<id>, item.usage.<id>,
// item.note.*) in locales/*.js; read them with itemName/itemNote/itemUsage.
import {t,tr} from './i18n.js';
import {POTION} from '../healing-potion.js';
import {CHAIN_RULES} from './data/light-chain.js';

const mat=sell=>({type:'Materials',sell});
const blade=(attack,max,finish,profile)=>({type:'Gear',slot:'sword',attack,max,finish,profile});
const shield=(defense,finish)=>({type:'Gear',slot:'shield',defense,max:145,finish});
const armor=defense=>({type:'Gear',slot:'armor',defense,max:120});
export const TOWN_ITEMS=Object.freeze({
 // The starter: a plain two-handed longsword (0.4, 2026-12-22, user: better ones are made or found). The id
 // stays, so older records keep their levels.
 'field-sword':blade(3,180,'basic-longsword',''),
 'oathblade':blade(5,120,'original',''),
 'violet-blade':blade(7,108,'violet-silver',''),
 'bronze-blade':blade(9,96,'teal-bronze',''),
 'wolf-blade':blade(10,100,'violet-silver','fang'),
 'goblin-cleaver':blade(8,96,'teal-bronze','cleaver'),
 'hunter-knife':blade(8,94,'soldier-sword','knife'),
 'ritual-blade':blade(12,82,'violet-silver','ritual'),
 'war-blade':blade(14,86,'teal-bronze','great'),
 'rust-blade':blade(8,82,'soldier-sword','cleaver'),
 'ghoul-blade':blade(16,80,'original','trophy:ghoul-cleaver'),
 'raider-dagger':blade(8,94,'original','trophy:goblin-warrior-dagger'),
 'field-bow':{...blade(7,98,'original','trophy:goblin-archer-bow'),usage:true},
 'crooked-staff':{...blade(12,88,'original','trophy:goblin-shaman-staff'),usage:true},
 'spiked-club':blade(14,103,'original','trophy:hobgoblin-club'),
 'cave-claw':blade(14,101,'teal-bronze','cleaver'),
 'cave-fang':blade(13,91,'violet-silver','fang'),
 'field-shield':shield(2,'original'),
 'oak-shield':shield(4,'teal-bronze'),
 'silver-shield':shield(6,'violet-silver'),
 'leather-coat':armor(2),'hunter-coat':armor(4),'guard-armor':armor(6),
 'potion':{type:'Supplies',quick:true},'stamina-tonic':{type:'Supplies',quick:true},
 'bear-bile':{type:'Supplies',quick:true,sell:18},
 'moon-herb':mat(2),'boar-meat':mat(4),'boar-tusk':mat(8),
 'bear-meat':mat(7),'bear-hide':mat(12),'bear-fur':mat(10),
 'wolf-pelt':mat(5),'wolf-bone':mat(4),'wolf-fang':mat(7),
 'fox-pelt':mat(5),'iron-scrap':mat(4),'grave-dust':mat(6),
 'rune-shard':mat(9),'tainted-fang':mat(11),
 'arrow-fletching':mat(5),'ward-cord':mat(8),
 'iron-stud':mat(9),'burial-clasp':mat(6),'ghoul-mail':mat(12),
 'alpha-wolf-fang':mat(0),
 'alpha-fang-blade':blade(17,100,'violet-silver','alpha-fang'),
 // The Chain of Light (2026-11-30, user): worn in the shield slot, it replaces the guard and the push
 // with a thrown chain (v03/light-chain.js). It never wears (nothing strikes it) and is not tempered.
 // Last in the catalog: the item pictures follow the catalog order (town-item-icons.css).
 'light-chain':{type:'Gear',slot:'shield',defense:0,max:100,finish:'original',chain:true,usage:true},
 // Quest finds (2026-12-04, user: M07 drops). No picture of their own: icon names the picture they borrow (the bag and
 // the ground drop); sell 0 keeps them out of every sale, quest out of the loot tables. After light-chain: the atlas
 // follows the order above.
 'goblin-poison':{type:'Materials',sell:0,quest:true,icon:'potion'},
 'halian-sword':{type:'Materials',sell:0,quest:true,icon:'oathblade'},
 'halian-armor':{type:'Materials',sell:0,quest:true,icon:'leather-coat'},
 // The moon hare's longsword (0.4): forged at the smith between the wolf fang and the ritual blade.
 'moon-longsword':{...blade(11,130,'moon-longsword',''),icon:'violet-blade'},
 // Secret cauldron elixirs (2026-12-10, herbalist alchemy): borrow existing bottle art after light-chain.
 'moon-elixir':{type:'Supplies',quick:true,sell:24,icon:'potion'},
 'crimson-tonic':{type:'Supplies',quick:true,sell:22,icon:'bear-bile'},
 // For the animals of the village (pet-bond.js PET_FOOD, 2026-12-29): the plain thing all four of them eat. Drawn as the meat.
 'pet-treat':{...mat(1),icon:'boar-meat'},
 // Wearable Rika cloaks (2027-01-02, user): cosmetic cloak slot items gifted by default in chapter 1; wearing/unequipping toggles visibility immediately.
 'fur-cape':{type:'Gear',slot:'cloak',cloak:'fur',defense:0,max:100,cosmetic:true,icon:'hunter-coat'},
 'purple-cloak':{type:'Gear',slot:'cloak',cloak:'purple',defense:0,max:100,cosmetic:true,icon:'leather-coat'},
});
export const STARTER_CLOAKS=Object.freeze(['fur-cape','purple-cloak']);
export const CLOAK_CHOICE_TO_ITEM=Object.freeze({fur:'fur-cape',purple:'purple-cloak',none:null});
export const cloakChoiceOfItem=id=>TOWN_ITEMS[id]?.cloak??'none';
// Who drops a material (LOOT_TABLES, the likeliest first), by the name over its head: said where a piece is short of it.
const DROPPED_BY=Object.freeze({'iron-scrap':['고블린'],'wolf-fang':['회색 늑대'],'wolf-bone':['회색 늑대'],'wolf-pelt':['회색 늑대'],'alpha-wolf-fang':['우두머리 늑대'],
 'boar-tusk':['멧돼지'],'boar-meat':['멧돼지'],'fox-pelt':['여우'],'bear-meat':['곰'],'rune-shard':['고블린 주술사'],'iron-stud':['홉고블린'],'tainted-fang':['검은 늑대'],
 'grave-dust':['좀비','구울 전사'],'ghoul-mail':['구울 전사']});
// 'Where: goblin, the smith' or null. A shop that sells it is named too.
export function itemSource(id){
 const from=(DROPPED_BY[id]??[]).map(tr);
 for(const shop of ['smith','herbalist'])if(STOCK[shop][id])from.push(t('shop.'+shop));
 return from.length?t('shop.from',{from:from.join(', ')}):null;
}
// The picture an item is drawn with (its own, or the one it borrows).
export const itemPicture=id=>TOWN_ITEMS[id]?.icon??id;
const wolf=[['wolf-pelt',.6],['wolf-bone',.45],['wolf-fang',.28]];
const bear=[['bear-meat',.85],['bear-hide',.55],['bear-fur',.48],['bear-bile',.27]];
// Rows: [item, chance, count (default 1)]. Boss kills give crafting materials, not finished gear
// (2026-12-08, user); the gear they used to give is forged at the smith (RECIPES.smith).
// Ordinary foes still drop the weapon they carry now and then.
export const LOOT_TABLES={
 fox:[['fox-pelt',.72]],boar:[['boar-meat',.80],['boar-tusk',.40]],bear,
 wolf:[...wolf,['alpha-wolf-fang',1]],'gray-wolf':wolf,'stylized-wolf':wolf,'wolf-2':wolf,'wolf-3':wolf,
 goblin:[['iron-scrap',.7],['goblin-cleaver',.15]],'goblin-warrior':[['iron-scrap',.7],['raider-dagger',.18]],
 'goblin-archer':[['arrow-fletching',.70],['field-bow',.20]],'goblin-shaman':[['ward-cord',.55],['rune-shard',.7],['crooked-staff',.18]],
 hobgoblin:[['iron-stud',1,3],['iron-scrap',.8,2],['wolf-bone',.45]],
 zombie:[['grave-dust',.67],['burial-clasp',.42],['rust-blade',.14]],'ghoul-warrior':[['grave-dust',.8,2],['ghoul-mail',1],['iron-scrap',.7,2]],
 'black-bear':[...bear,['tainted-fang',.9,2],['iron-scrap',.5,2]],'black-wolf':[...wolf,['tainted-fang',.5],['cave-fang',.15]],
 elena:[['rune-shard',1,3],['iron-stud',.6,2]],
};
const lootFamily={
 'hobgoblin-boss':'hobgoblin','corrupted-wolf':'black-wolf','corrupted-bear':'black-bear',
 'alpha-wolf':'wolf','guardian-bear':'bear','wild-boar':'boar',
};
export function monsterRewards(kind,random=Math.random){
 const table=LOOT_TABLES[lootFamily[kind]??kind]??[];
 const out={};for(const [id,chance,count=1] of table)if(random()<chance)out[id]=count;return out;
}
// Boxes hold crafting materials and supplies, not finished gear (2026-12-08, user). Each grade
// leans to the recipes of its tier (RECIPES.smith): grade 1 herbs and scrap, grade 5 the ghoul's
// mail, studs and runes for the best blades.
const gradePool=[
 [{'iron-scrap':2,'moon-herb':2,potion:1},{'fox-pelt':1,'iron-scrap':2,potion:1},{'moon-herb':3,potion:1},{potion:2}],
 [{'boar-tusk':1,'iron-scrap':2,potion:1},{'wolf-pelt':2,'fox-pelt':1},{'iron-scrap':3,'moon-herb':2},{'wolf-bone':2,potion:1}],
 [{'wolf-fang':2,'iron-scrap':2},{'wolf-bone':2,'rune-shard':1},{'iron-stud':2,'iron-scrap':2},{'moon-herb':2,'boar-meat':1,'stamina-tonic':1}],
 [{'rune-shard':2,'iron-scrap':2},{'iron-stud':3,'iron-scrap':1},{'tainted-fang':1,'iron-scrap':2},{'grave-dust':2,'burial-clasp':1,potion:1}],
 [{'ghoul-mail':1,'grave-dust':2},{'iron-stud':3,'iron-scrap':3},{'rune-shard':3,potion:1},{'tainted-fang':2,'iron-scrap':2}],
];
export function treasureRewards(tier,random=Math.random){
 const pool=gradePool[Math.max(0,Math.min(4,Math.floor(tier)-1))];
 return {...pool[Math.min(pool.length-1,Math.floor(random()*pool.length))]};
}
export const STOCK={
 smith:{'oathblade':55,'goblin-cleaver':95,'field-shield':30,'oak-shield':65,'silver-shield':155,'light-chain':120,'leather-coat':55,'guard-armor':165,'iron-scrap':7},
 herbalist:{potion:15,'stamina-tonic':29,'moon-herb':4,'pet-treat':3}
};
export const RECIPES={
 smith:{'alpha-fang-blade':{gold:0,inputs:{'alpha-wolf-fang':1,'iron-scrap':2}},
  'moon-longsword':{gold:30,inputs:{'wolf-fang':2,'rune-shard':2,'iron-stud':1}},
  'wolf-blade':{gold:22,inputs:{'wolf-fang':2,'iron-scrap':2}},'hunter-knife':{gold:12,inputs:{'boar-tusk':1,'iron-scrap':1}},'hunter-coat':{gold:12,inputs:{'wolf-pelt':2,'fox-pelt':1}},
  // About half the shop price in gold and materials (iron 3 × 7 G at the smith, wolf bone, a shaman's rune shard).
  'light-chain':{gold:25,inputs:{'iron-scrap':3,'wolf-bone':2,'rune-shard':1}},
  // What boxes and bosses used to give (2026-12-08): forged from the materials they give now.
  'oak-shield':{gold:15,inputs:{'iron-scrap':3}},
  'ritual-blade':{gold:30,inputs:{'rune-shard':3,'iron-scrap':2}},
  'cave-claw':{gold:30,inputs:{'tainted-fang':2,'iron-scrap':2}},
  'spiked-club':{gold:30,inputs:{'iron-stud':3,'wolf-bone':2}},
  'war-blade':{gold:35,inputs:{'iron-stud':3,'iron-scrap':3}},
  'silver-shield':{gold:40,inputs:{'iron-stud':2,'rune-shard':1,'iron-scrap':2}},
  'guard-armor':{gold:40,inputs:{'iron-stud':2,'wolf-pelt':2,'iron-scrap':2}},
  'ghoul-blade':{gold:45,inputs:{'ghoul-mail':1,'grave-dust':2,'iron-scrap':3}}},
 herbalist:{potion:{gold:2,inputs:{'moon-herb':2}},'stamina-tonic':{gold:4,inputs:{'moon-herb':1,'boar-meat':1}}}
};
// Stamina boosts: how long and how much faster stamina recovers (town-economy drink()).
export const BOOSTS=Object.freeze({
 'stamina-tonic':Object.freeze({seconds:45,rate:1.5}),
 'bear-bile':Object.freeze({seconds:90,rate:1.75}),
 'moon-elixir':Object.freeze({seconds:45,rate:1.5,heal:true}),
 'crimson-tonic':Object.freeze({seconds:75,rate:1.75}),
});
// A drop's grade, 1 (일반) .. 5 (전설), drawn in loot-rarity.js's colours (2026-11-30, user: drops
// framed in their grade's colour). The catalog has no grade of its own: gear goes by its stat,
// everything else by its price (supplies without one are common).
export function itemTier(id){
 const item=TOWN_ITEMS[id];if(!item)return 1;
 if(item.chain||item.quest)return 3;
 // Not for sale (its errand would be lost with it), so no price tells its grade: there is one, and a great blade comes of it.
 if(id==='alpha-wolf-fang')return 4;
 if(item.slot==='sword'){const a=item.attack;return a>=16?5:a>=14?4:a>=10?3:a>=6?2:1;}
 if(item.slot){const d=item.defense;return d>=6?3:d>=4?2:1;}
 const sell=item.sell??0;return sell>=20?4:sell>=12?3:sell>=8?2:1;
}
export const itemName=id=>t('item.'+id);
// Crafted gear's quality (2026-12-08, user): five hammer strikes at the smith's bench, each worth 3 (great),
// 2 (success), 1 (near miss) or 0 (failed); the sum names the piece. Best first. attack/defense: added to the
// piece's stat; frame: its icon's border (none up to plain). Shields and armour say "sturdy" for "sharp".
export const CRAFT_STRIKES=5;
export const QUALITY=Object.freeze([
 Object.freeze({key:'legendary',min:14,attack:3,defense:2,frame:'gold'}),
 Object.freeze({key:'excellent',min:12,attack:2,defense:1,frame:'red'}),
 Object.freeze({key:'sharp',min:9,attack:1,defense:1,frame:'green'}),
 Object.freeze({key:'plain',min:6,attack:0,defense:0,frame:null}),
 Object.freeze({key:'rough',min:3,attack:-1,defense:0,frame:null}),
 Object.freeze({key:'botched',min:0,attack:-2,defense:-1,frame:null}),
]);
export const QUALITY_KEYS=Object.freeze(QUALITY.map(q=>q.key));
const STRIKE_WORTH=Object.freeze({Perfect:3,Success:2,'Near miss':1,Failed:0});
export function craftQuality(grades){let sum=0;for(const grade of grades)sum+=STRIKE_WORTH[grade]??0;for(const q of QUALITY)if(sum>=q.min)return q.key;return 'botched';}
export const qualityOf=key=>QUALITY.find(q=>q.key===key)??null;
// The better of two qualities (a kind keeps its best piece's quality).
export const betterQuality=(a,b)=>!a?b:!b?a:QUALITY_KEYS.indexOf(a)<=QUALITY_KEYS.indexOf(b)?a:b;
export const qualityWord=(key,slot)=>t('item.quality.'+(key==='sharp'&&slot&&slot!=='sword'?'sturdy':key));
// A blessed piece carries the blessing in its name (crafted gear, 10%: town-economy craft()); a crafted one
// its quality in front.
export function gearName(id,blessed=false,quality=null){
 let name=blessed?t('item.blessed',{name:itemName(id)}):itemName(id);
 if(quality&&QUALITY_KEYS.includes(quality))name=t('item.withQuality',{q:qualityWord(quality,TOWN_ITEMS[id]?.slot),name});
 return name;
}
export const itemUsage=id=>TOWN_ITEMS[id]?.usage?t('item.usage.'+id):'';
export const boostText=(key,id)=>{const b=BOOSTS[id];return t(key,{seconds:b.seconds,pct:Math.round((b.rate-1)*100)});};
// What a supply does, or null for gear and materials.
export function itemNote(id){
 if(id==='potion')return t('item.note.potion',{amount:POTION.amount*POTION.pulses,seconds:POTION.pulses*POTION.interval});
 if(id==='pet-treat')return t('item.note.pet-treat');
 if(TOWN_ITEMS[id]?.chain)return t('item.note.'+id,{seconds:CHAIN_RULES.cooldown});
 if(BOOSTS[id]?.heal)return t('item.note.elixir',{amount:POTION.amount*POTION.pulses,seconds:BOOSTS[id].seconds,pct:Math.round((BOOSTS[id].rate-1)*100)});
 return BOOSTS[id]?boostText('item.note.boost',id):null;
}
export const FORGE_RULES=Object.freeze({
 // 2026-11-26 10:41, user: "+N" counts tempering attempts, up to 20, and each attempt is
 // saved. The grade decides how much the stat grows: failed 0, fair 1, success 2, great 3
 // (4 on blessed gear). Shields and armour grow at half the blade's rate (0/0/1/2, blessed 3).
 // An attempt wears the maximum durability by 3..6, 4 most often, never below the floor,
 // and never restores durability: the current value only follows a maximum below it.
 maxLevel:20,minDurability:32,
 attackGains:Object.freeze({Failed:0,'Near miss':1,Success:2,Perfect:3}),
 defenseGains:Object.freeze({Failed:0,'Near miss':0,Success:1,Perfect:2}),
 blessedBonus:1,blessChance:.1,
 // [maximum durability lost, chance]; the chances sum to 1.
 wear:Object.freeze([Object.freeze([3,.2]),Object.freeze([4,.5]),Object.freeze([5,.2]),Object.freeze([6,.1])]),
 // Saves from before this rule: +2 attack or +1 defence and 7 durability per level, cap +12.
 legacyAttackGain:2,legacyDefenseGain:1,legacyDurabilityCost:7,
 // The zones keep their size; the hammer sweeps faster with each attempt already made
 // (900 ms at +0, about 460 ms at +19).
 sweepMs:900,speedPerLevel:.05,
 // 2026-12-09 (user review): every temper grade wears maximum durability equally.
 gradeWear:Object.freeze({Perfect:1,Success:1,'Near miss':1,Failed:1}),
 // Narrowing of the great/success zones per attempt already made (0 = fixed zones, the
 // 2026-11-26 rule; .03 = the 2026-11-25 rule). The near-miss edge never moves.
 zoneShrink:0,minZoneScale:.4,
});
// What a temper consumes: the first of these the bag holds (town-economy forge()).
export const FORGE_MATERIALS=Object.freeze(['iron-scrap','wolf-fang','boar-tusk','grave-dust','tainted-fang','rune-shard']);
// Zone edges as the distance from the centre (0 centre .. 1 either end of the bar).
const ZONE_EDGES=Object.freeze({perfect:.12,success:.39,near:.69,scale:1});
const forgeLevel=level=>Math.max(0,Math.min(FORGE_RULES.maxLevel,level|0));
const scaledZones=new Map();
// The zones at this many attempts made; one shared object per level.
export function forgeZones(level=0,shrink=FORGE_RULES.zoneShrink){
 const scale=Math.max(FORGE_RULES.minZoneScale,1-shrink*forgeLevel(level));
 if(scale===1)return ZONE_EDGES;
 let zone=scaledZones.get(scale);
 if(!zone){zone=Object.freeze({perfect:ZONE_EDGES.perfect*scale,success:ZONE_EDGES.success*scale,near:ZONE_EDGES.near,scale});scaledZones.set(scale,zone);}
 return zone;
}
// Grade of a ring size (0 = closed on the centre .. 1 = widest).
export function gradeRing(error,level=0){
 const zone=forgeZones(level),e=Math.max(0,Math.min(1,error));
 return e<=zone.perfect?'Perfect':e<=zone.success?'Success':e<=zone.near?'Near miss':'Failed';
}
// position: the old bar's 0..1 (centre .5); the ring size is its distance from the centre.
export const forgeError=position=>Math.abs(Math.max(0,Math.min(1,position))-.5)*2;
export function gradeStrike(position,level=0){return gradeRing(forgeError(position),level);}
// A temper is three strikes (2026-12-08, user). Any failed strike fails it and any near miss makes it a near
// miss (the lowest result counts first); otherwise two or more great strikes make it great, else a success.
export const TEMPER_STRIKES=3;
export function combineForgeStrikes(grades){
 let perfect=0;
 for(const grade of grades){if(grade==='Failed')return 'Failed';}
 for(const grade of grades){if(grade==='Near miss')return 'Near miss';if(grade==='Perfect')perfect++;}
 return perfect>=2?'Perfect':'Success';
}
// Maximum durability this grade takes of the rolled wear.
export function forgeGradeWear(grade,wear){return Math.ceil(wear*(FORGE_RULES.gradeWear[grade]??1));}
// Stat gained by one attempt of this grade on a piece in `slot`.
export function forgeGain(slot,grade,blessed=false){
 const gain=(slot==='sword'?FORGE_RULES.attackGains:FORGE_RULES.defenseGains)[grade]??0;
 return grade==='Perfect'&&blessed?gain+FORGE_RULES.blessedBonus:gain;
}
// Maximum durability one attempt costs (random() in [0,1)).
export function forgeWear(random=Math.random){
 let roll=random();
 for(const [loss,chance] of FORGE_RULES.wear)if((roll-=chance)<0)return loss;
 return FORGE_RULES.wear.at(-1)[0];
}
export const FORGE_WEAR_RANGE=Object.freeze({min:Math.min(...FORGE_RULES.wear.map(([loss])=>loss)),max:Math.max(...FORGE_RULES.wear.map(([loss])=>loss))});
// The stat a piece carried under the rule before 2026-11-26 (a save without `bonus`).
export const legacyForgeBonus=(slot,level)=>forgeLevel(level)*(slot==='sword'?FORGE_RULES.legacyAttackGain:FORGE_RULES.legacyDefenseGain);
// Recover the effective maximum of saves written before per-strike durability.
export function forgeMax(id,level=0,loss=0){
 const item=TOWN_ITEMS[id];return item?.max?Math.max(FORGE_RULES.minDurability,item.max-level*FORGE_RULES.legacyDurabilityCost-loss):0;
}
// One attempt on a piece at `level` with maximum durability `max` that wears it by `wear`:
// the attempt always counts, the maximum never drops below the floor or rises.
export function forgeResult(level,max,wear){
 return {level:Math.min(FORGE_RULES.maxLevel,level+1),max:Math.min(max,Math.max(FORGE_RULES.minDurability,max-wear))};
}
// gradeStrike returns stable ids (saved and tested); this is what the player reads.
export const GRADE_KEYS=Object.freeze({Perfect:'perfect',Success:'success','Near miss':'near',Failed:'failed'});
// 2026-11-27: the grey grade reads "near miss" (아쉬움), not "fair" (forge.grade.*).
export const gradeLabel=grade=>t('forge.grade.'+GRADE_KEYS[grade]);
// Crafted gear's five strikes vary randomly between 80% and 170% ring speed per strike (2026-12-09, user).
export const CRAFT_SPEED_RANGE=Object.freeze({min:.8,max:1.7});
export function craftStrikeSpeed(random=Math.random){
 const r=Number(random());const u=Number.isFinite(r)?Math.max(0,Math.min(1,r)):.5;
 return CRAFT_SPEED_RANGE.min+(CRAFT_SPEED_RANGE.max-CRAFT_SPEED_RANGE.min)*u;
}
// One sweep of the hammer across the bar at this many attempts already made.
export function forgeSweepMs(level=0,speedScale=1){
 const scale=Number.isFinite(speedScale)&&speedScale>0?speedScale:1;
 return FORGE_RULES.sweepMs/(1+FORGE_RULES.speedPerLevel*forgeLevel(level))/scale;
}
// Position of the hammer mark (0..1..0).
export function forgeCursor(elapsed,level=0,speedScale=1){const sweep=forgeSweepMs(level,speedScale),phase=((elapsed%(2*sweep))+2*sweep)%(2*sweep)/sweep;return phase<=1?phase:2-phase;}
// The ring's size at this time: widest at the start, closed on the centre every sweep
// (the moment the old mark crossed the middle), so the timing is unchanged.
export function forgePulse(elapsed,level=0,speedScale=1){return forgeError(forgeCursor(elapsed,level,speedScale));}
