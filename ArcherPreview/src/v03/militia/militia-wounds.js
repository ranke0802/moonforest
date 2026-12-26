// Who of the village is hurt, and until when (0.4, 2026-12-24). Kept with the record under a key of its own, one per chapter: nothing
// that was saved before is touched, and a record without it, or with nonsense in it, is a healthy village.
//
// Days: chapter 1 counts the game's own clock (a day is 24 of its hours, remaster-theme.js; the inn's night counts too). A told
// chapter holds the clock where the story wants it, so there each quest is a day (`story()` says how many are behind them).
import {HEALING} from '../data/militia.js';

export const WOUND_KEY='v04-militia-v1';
const clean=value=>{
 const out={days:0,hurt:{},owed:{}};if(!value||typeof value!=='object')return out;
 if(Number.isFinite(value.days)&&value.days>=0)out.days=value.days;
 if(value.hurt&&typeof value.hurt==='object')for(const [id,row] of Object.entries(value.hurt))if(/^[\w-]{1,32}$/.test(id)&&Number.isFinite(row?.until)&&row.until<out.days+1e6)out.hurt[id]={until:row.until,eased:row.eased===true};
 if(Array.isArray(value.owed))for(const id of value.owed.slice(0,16))if(typeof id==='string'&&/^[\w-]{1,32}$/.test(id))out.owed[id]=true;
 return out;
};
export function createWounds({storage=()=>null}={}){
 let key=WOUND_KEY,state=clean(null),hour=null,saved=0,told=null;
 const now=()=>told??state.days;
 function save(){saved=state.days;try{const store=storage();const owed=Object.keys(state.owed);if(!Object.keys(state.hurt).length&&!owed.length&&state.days<.02)store?.removeItem?.(key);else store?.setItem(key,JSON.stringify({v:1,days:+state.days.toFixed(3),hurt:state.hurt,...(owed.length?{owed}:{})}));}catch{/* storage is full: well again after a reload */}}
 return {
  bind(name,{fresh=false}={}){key=name;hour=null;told=null;state=clean(null);if(fresh){try{storage()?.removeItem?.(key);}catch{/* optional */}return;}try{state=clean(JSON.parse(storage()?.getItem(key)??'null'));}catch{/* healthy */}saved=state.days;},
  get days(){return now();},
  is(id){const row=state.hurt[id];return !!row&&row.until>now();},
  get list(){return Object.keys(state.hurt).filter(id=>state.hurt[id].until>now());},
  left:id=>Math.max(0,(state.hurt[id]?.until??0)-now()),
  hurt(id){state.hurt[id]={until:now()+(told!=null?HEALING.told:HEALING.days),eased:false};save();},
  // Her light has healed him and he has not fought for her since (militia.js, a told chapter only).
  owes:id=>state.owed[id]===true,
  owe(id){if(state.owed[id])return;state.owed[id]=true;save();},
  quit(id){if(!state.owed[id])return;delete state.owed[id];save();},
  // Whether her light would still do something for it.
  open(id){const row=state.hurt[id];return !!row&&row.until>now()&&!row.eased;},
  // Her light: one day sooner, once for a wound. Returns 'well' | 'eased' | null.
  ease(id){const row=state.hurt[id];if(!row||row.until<=now()||row.eased)return null;row.until-=HEALING.light;row.eased=true;const well=row.until<=now()+1e-6;if(well)delete state.hurt[id];save();return well?'well':'eased';},
  // Once a second or so. story: days of a told chapter, or null. Returns true when somebody has got well.
  pass(clock,story=null){
   told=Number.isFinite(story)?story:null;
   if(told===null&&Number.isFinite(clock)){if(hour!==null){const by=((clock-hour)%24+24)%24;if(by>0&&by<20){state.days+=by/24;}}hour=clock;}
   let well=false;for(const id in state.hurt)if(state.hurt[id].until<=now()+1e-6){delete state.hurt[id];well=true;}
   if(well||told===null&&Object.keys(state.hurt).length&&state.days-saved>.12)save();return well;
  },
  inspect:()=>({key,days:now(),hurt:structuredClone(state.hurt),owed:Object.keys(state.owed)}),
 };
}
