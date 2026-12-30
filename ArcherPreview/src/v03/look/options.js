// The switches of the land's look (0.4, 2026-12-30; the author: "이거 전부 옵션으로 넣고 켜고 끌 수 있도록 하되 모든 옵션 다 켜둬"): his twelve, since 11:00 the splashing in the water (water-wade.js), since 12:00 that people get wet and dry again (wet.js).
// All of them are ON unless the player switched one off, on the phone too. One stored key; every part asks here, nothing in
// a frame reads storage, and a switch works at once: a part keeps its shader and turns a number between 0 and 1.
//
//  on(id)      the part is to be seen: its switch, the whole new look, and for blur also "움직임 줄이기".
//  amount(id)  the same as a number, 1 or 0, for a uniform.   amounts[INDEX[id]] is the same without a call.
//  pace(id)    0 full … 3 leanest: the word of the governor (sky-governor.js). A part answers with a smaller inner picture
//              or a slower refresh of its own, never by vanishing.
//  stamp()     goes up with every change of a switch or a pace: compare it once a frame instead of listening.
//  listen(fn)  fn(id,on); id is null when several changed at once. Gives back the function that ends it.
//
//  landSeason()  which season the player wants the land to wear, 'auto' = as the story says; listeners hear it as 'season'.
//
// Address, stronger than what is stored and not stored: ?look=0 the land as it was before, ?look-<id>=0|1 one switch, ?look-season=winter.
// Lifetime: one set of values for the page. A part that listens ends it in its own dispose().
import {reducedMotion,onAccessibilityChange} from '../accessibility.js';

export const LOOK_KEY='moonforest:look:v1';
export const LOOK_IDS=Object.freeze(['noise','normal','rough','ao','skylight','softshadow','mirror','scatter','motes','shafts','blur','grade','splash','wet','snow','steps']);
export const INDEX=Object.freeze(Object.fromEntries(LOOK_IDS.map((id,index)=>[id,index])));
export const PACE_LEAST=3;
// The season the land wears. auto: as the story tells it. The player's wish, kept beside the switches.
export const SEASONS=Object.freeze(['auto','spring','summer','autumn','winter']);
const COUNT=LOOK_IDS.length,wanted=new Uint8Array(COUNT).fill(1),paces=new Uint8Array(COUNT),forced=new Int8Array(COUNT).fill(-1);
// 1 or 0 for every id in the order of LOOK_IDS, what is really shown now.
export const amounts=new Float32Array(COUNT).fill(1);
const listeners=new Set();
let dress='auto',dressForced='';
let whole=true,wholeForced=-1,storage=null,number=0,stopMotion=null,read=false;

const place=id=>{const at=INDEX[id];if(at===undefined)throw new Error('look: no switch '+id);return at;};
function settle(){
 const all=wholeForced<0?whole:wholeForced===1;
 for(let at=0;at<COUNT;at++)amounts[at]=all&&(forced[at]<0?wanted[at]:forced[at])===1?1:0;
 if(reducedMotion())amounts[INDEX.blur]=0;
 number++;
}
function tell(id){for(const fn of listeners){try{fn(id,id===null?null:amounts[INDEX[id]]===1);}catch(error){console.warn('[MoonForest 0.4] look listener',error);}}}
function keep(){
 // Only what was switched off is written: a switch added later is on for everybody.
 try{storage?.setItem(LOOK_KEY,JSON.stringify({off:LOOK_IDS.filter((id,at)=>!wanted[at]),...(whole?{}:{look:0}),...(dress==='auto'?{}:{season:dress})}));}catch{/* kept for this visit */}
}
function ready(){
 if(read)return;read=true;
 try{storage??=globalThis.localStorage??null;}catch{storage=null;}
 try{
  const raw=JSON.parse(storage?.getItem(LOOK_KEY)??'null');
  if(raw&&Array.isArray(raw.off))for(const id of raw.off)if(id in INDEX)wanted[INDEX[id]]=0;
  if(raw?.look===0)whole=false;if(SEASONS.includes(raw?.season))dress=raw.season;
 }catch{/* unreadable: everything on */}
 settle();
 stopMotion=onAccessibilityChange(()=>{const before=amounts[INDEX.blur];settle();if(before!==amounts[INDEX.blur])tell('blur');});
}
// Called once by the boot (and by the lab page and the tests with their own store and address).
export function setupLook({store=null,search=globalThis.location?.search??''}={}){
 stopMotion?.();stopMotion=null;read=false;wanted.fill(1);paces.fill(0);forced.fill(-1);whole=true;wholeForced=-1;dress='auto';dressForced='';
 if(store)storage=store;
 let query=null;try{query=new URLSearchParams(search);}catch{query=null;}
 if(query){
  const word=query.get('look');if(word==='0'||word==='1')wholeForced=+word;if(SEASONS.includes(query.get('look-season')))dressForced=query.get('look-season');
  for(const id of LOOK_IDS){const value=query.get('look-'+id);if(value==='0'||value==='1')forced[INDEX[id]]=+value;}
 }
 ready();return amounts;
}
// Whether the programs of the game are made with the new look in them: not with ?look=0 (then everything is built as it was), and only on WebGL 2.
export function lookPossible(engine){ready();return wholeForced!==0&&engine?.webGLVersion>=2&&!engine.isWebGPU;}
export function on(id){ready();return amounts[place(id)]===1;}
export function amount(id){ready();return amounts[place(id)];}
// What the switch itself says (the settings row), also while the address or "움직임 줄이기" says otherwise.
export function chosen(id){ready();return wanted[place(id)]===1;}
export function change(id,value){
 ready();const at=place(id);value=value?1:0;
 if(wanted[at]===value&&forced[at]<0)return amounts[at]===1;
 wanted[at]=value;forced[at]=-1;settle();keep();tell(id);return amounts[at]===1;
}
// "모두 켜기 / 모두 끄기"
export function changeAll(value){ready();wanted.fill(value?1:0);forced.fill(-1);settle();keep();tell(null);}
// The whole new look, or the land as it was ("지금 게임 / 새 모습").
export function lookOn(){ready();return wholeForced<0?whole:wholeForced===1;}
export function setLook(value){ready();whole=!!value;wholeForced=-1;settle();keep();tell(null);}
export function landSeason(){ready();return dressForced||dress;}
export function chooseSeason(name){ready();if(!SEASONS.includes(name)||name===landSeason())return landSeason();dress=name;dressForced='';keep();tell('season');return dress;}
export function pace(id){return paces[place(id)];}
export function setPace(id,value){const at=place(id);value=Math.max(0,Math.min(PACE_LEAST,value|0));if(paces[at]===value)return;paces[at]=value;number++;}
export const stamp=()=>number;
export function listen(fn){ready();listeners.add(fn);return ()=>listeners.delete(fn);}
// For the tests and a page that is left.
export function disposeLook(){stopMotion?.();stopMotion=null;listeners.clear();storage=null;read=false;wanted.fill(1);paces.fill(0);forced.fill(-1);whole=true;wholeForced=-1;dress='auto';dressForced='';}
