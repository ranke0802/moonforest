// How fond each animal of the village is of whoever is played (user 2026-12-29: "일정이상 호감도 달성하면 해당 동물이 플레이어 따라다니게 해줘. 여러 동물에게 호감도 올려서 따라오면 한 번에
// 여러마리 따라다니게 해줘"). Points only: no scene, no DOM.
//  - A stroke and something to eat each count once a minute of play for each animal; what comes sooner is only pleasant. Both a minute: it follows after three; food alone five, the hand alone eight.
//  - Kept with the record in a key of its own (save-slots.js: each chapter's people have their own). A record without it is one in which no animal has been touched yet; 0.3 never writes it.
export const PET_KEY='v04-pets-v1';
export const BOND=Object.freeze({pet:2,feed:3,every:60,full:18,hearts:3});
export const PET_IDS=Object.freeze(['adventurer-dog','scarf-cat','courier-bird','map-mouse']);
// What each of them eats, the plain thing first: what somebody may still want for a potion or an errand is given only when there is none of it (the button says what it will be).
export const PET_FOOD=Object.freeze({
 'adventurer-dog':Object.freeze(['pet-treat','wolf-bone','boar-meat','bear-meat']),
 'scarf-cat':Object.freeze(['pet-treat','boar-meat','bear-meat']),
 'courier-bird':Object.freeze(['pet-treat','moon-herb']),
 'map-mouse':Object.freeze(['pet-treat','moon-herb']),
});
/** What of it is in the bag: bag: {id: count}. Null: nothing it would eat. */
export function foodFor(id,bag){const rows=PET_FOOD[id];if(rows&&bag)for(let i=0;i<rows.length;i++)if(bag[rows[i]]>0)return rows[i];return null;}

const whole=(n,most)=>Number.isFinite(n)&&n>0?Math.min(most,n):0;
/** A record as it may be used: whatever is missing or bent is left out. */
export function normalizeBonds(raw){
 const pets={},source=raw&&typeof raw==='object'&&!Array.isArray(raw)&&raw.pets&&typeof raw.pets==='object'?raw.pets:{},clock=whole(raw?.clock,1e9);
 for(const id of PET_IDS){const row=source[id];if(!row||typeof row!=='object')continue;
  pets[id]={points:whole(row.points,BOND.full),pet:Number.isFinite(row.pet)?Math.min(clock,row.pet):-BOND.every,fed:Number.isFinite(row.fed)?Math.min(clock,row.fed):-BOND.every,home:row.home===true};}
 return {clock,pets};
}
export function createPetBonds({storage=null}={}){
 let state=normalizeBonds(null),revision=NaN;
 function load(){revision=storage?.bindingRevision??0;let raw=null;try{raw=JSON.parse(storage?.getItem(PET_KEY)??'null');}catch{raw=null;}state=normalizeBonds(raw);}
 function save(){try{storage?.setItem(PET_KEY,JSON.stringify({v:1,clock:Math.round(state.clock*10)/10,pets:state.pets}));}catch{/* a full store: the animal still knows her until the page is left */}}
 const row=id=>state.pets[id]??=(PET_IDS.includes(id)?{points:0,pet:-BOND.every,fed:-BOND.every,home:false}:null);
 // {counted, points, won}: whether it was worth anything, and whether it follows from now on.
 function give(id,field,worth){
  const one=row(id);if(!one)return null;const counted=state.clock-one[field]>=BOND.every,was=one.points;if(counted){one[field]=state.clock;one.points=Math.min(BOND.full,one.points+worth);}
  if(field==='fed'&&!counted)return {counted,points:was,won:false};if(counted)save();return {counted,points:one.points,won:was<BOND.full&&one.points>=BOND.full};
 }
 load();
 return {
  load,
  // Another record has been opened, or another chapter's people are played: theirs then.
  sync(){if((storage?.bindingRevision??0)!==revision){load();return true;}return false;},
  tick(dt){if(dt>0)state.clock+=dt;},
  get clock(){return state.clock;},
  petted:id=>give(id,'pet',BOND.pet),fed:id=>give(id,'fed',BOND.feed),
  /** Whether it has eaten so lately that it wants nothing. */
  sated:id=>{const one=state.pets[id];return !!one&&state.clock-one.fed<BOND.every;},
  points:id=>state.pets[id]?.points??0,
  fond:id=>(state.pets[id]?.points??0)>=BOND.full,
  /** It goes with her: fond of her, and not sent home. */
  follows:id=>{const one=state.pets[id];return !!one&&one.points>=BOND.full&&!one.home;},
  get anyone(){for(const id of PET_IDS){const one=state.pets[id];if(one&&one.points>=BOND.full&&!one.home)return true;}return false;},
  stay(id,home){const one=state.pets[id];if(!one||one.points<BOND.full||one.home===home)return false;one.home=home;save();return true;},
  /** One, two or three hearts. */
  hearts:id=>Math.max(1,Math.min(BOND.hearts,Math.ceil((state.pets[id]?.points??0)/BOND.full*BOND.hearts))),
 };
}
