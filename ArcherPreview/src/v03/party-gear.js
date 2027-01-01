// Whose things are whose in a chapter played by two (0.4, chapter 2, user 2026-12-23: "성녀가 검을 착용하고있네. 상태창을 성녀랑
// 요아힘이 공유함. 구분해줘."). The status window, the bag and the skills show one person at a time, and only what is theirs.
//
// Nothing of a record changes: the chapter's one ledger (town-economy.js, `town` of the slot) is Joachim's, as it was: the sword,
// the armour, whatever was bought, found or forged. Elena carries her own two things, always the same: the emblem her light
// gathers in and the clothes she came in. They are not in the ledger, so an old record opens as it is, with his gear on him.
// What they are worth is what the fight has always counted for whoever is played (town-services.js attackPower, economy.defense),
// so no number of either changes: her emblem grows with his sword, her clothes with his armour, and the window says so.
// Pure data and rows: no scene, no DOM, no storage.
import {speaker,t} from './i18n.js';
import {SLOTS} from './character-menu-data.js';

export const PEOPLE=Object.freeze({
 elena:Object.freeze({name:'엘레나',light:true,slots:Object.freeze(SLOTS.filter(slot=>slot!=='shield'&&slot!=='cloak')),labels:Object.freeze({sword:'char.slot.emblem',armor:'char.slot.robe'})}),
 joachim:Object.freeze({name:'요아힘',light:false,slots:Object.freeze(SLOTS.filter(slot=>slot!=='cloak')),labels:Object.freeze({})}),
});
// The bare name inside a sentence; with the title where it stands as a name plate.
export const personName=id=>PEOPLE[id]?t('party.name.'+id):null;
export const personTitle=id=>PEOPLE[id]?speaker(PEOPLE[id].name):null;
// Who wears what is bought, found and forged.
export const LEDGER_PERSON='joachim';

// Her two things. attack, defense: what the ledger's worn pieces are worth now. dark: after her emblem broke (chapter 2, E31 on).
export function saintGear({attack=0,defense=0,dark=false}={}){
 const emblem=dark?'saint-emblem-broken':'saint-emblem',row=(id,slot,stat,value)=>({id,name:t('item.'+id),type:'Gear',icon:id,slot,worn:true,fixed:true,person:'elena',wearer:'elena',stat,value,delta:0,note:t('item.note.'+id)});
 return [row(emblem,'sword','attack',attack),row('saint-robe','armor','defense',defense)];
}
// The rows of a person's page. rows: town-services.js bag(). gear: only what goes on a body (the status page) or the whole bag.
// together: the other one is there: Joachim (his things can be put on him from her page too), or Elena (what she wears is with her).
export function personRows(id,rows,{attack=0,defense=0,dark=false,together=true}={}){
 const his=rows.map(row=>row.slot?{...row,person:LEDGER_PERSON,wearer:row.worn?LEDGER_PERSON:null}:row);
 if(id!=='elena')return together?[...his,...saintGear({attack,defense,dark})]:his;
 // What he wears is with him while he is away; the rest of the gear in the bag is not for her.
 return [...saintGear({attack,defense,dark}),...(together?his:his.filter(row=>!row.slot||!row.worn))];
}
/** base: main.js's reading for whoever is played. who: the person looked at (null: the one who is played).
 *  party: party/party.js; worth: {attack, defense} of the worn pieces alone; blowsFor(light): strike-power.js rows. */
export function personState(base,{party,who=null,worth,blowsFor}){
 if(!party?.on||!party.active)return base;
 const people=party.members.filter(id=>PEOPLE[id]),id=people.includes(who)?who:party.active,row=PEOPLE[id];if(!row)return base;
 const own=id===party.active,life=own?null:party.vitals(id),his=people.includes(LEDGER_PERSON),together=people.length>1;
 return {...base,name:row.name,person:id,people:people.map(one=>({id:one,name:PEOPLE[one].name,playing:one===party.active})),
  slots:row.slots,slotLabels:row.labels,light:row.light,fits:item=>item.person===undefined||item.person===id,
  hp:life?Math.max(1,Math.round(base.maxHp*life.hp)):base.hp,stamina:life?base.maxStamina*life.breath:base.stamina,
  tradeBag:base.tradeBag?personRows(id,base.tradeBag,{...worth,dark:party.dark,together}):base.tradeBag,
  blows:blowsFor?blowsFor(row.light).map(one=>row.light&&party.dark?{...one,key:'dark-'+one.key}:one):base.blows,rearCritical:!row.light,equipFor:his?LEDGER_PERSON:null};
}
