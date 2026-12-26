// What one blow of the played character is worth, in one place (2026-12-22): the fight takes its numbers from here
// (v03-longsword-runtime.js, party/party.js) and the status window shows the same ones (character-menu.js), so the
// window can never say "+8" while the foe loses 28.
//
// attack = town-services attackPower: the worn weapon (item + forge + make; 0 when broken) + what the level adds.
//  Sword — Rika, and Joachim, who swings through the very same controller:
//   quick combo      PLAYER_STRIKES.slash, then PLAYER_STRIKES.attack (its thrust and its follow-up cut both land), each + attack
//   guard to guard   GUARD_CUT by the form of the cut + attack
//   without guards   the held heavy blow instead: every part of its burst + attack + HEAVY_BONUS
//  Light — Elena: bolt 24 + 0.95 × attack; gathered light 74 + 2.6 × attack, a fifth more when all of it is gathered, a third more for every
//  further foe that shares its rays
// Rounded once, where it lands (combat-damage.js rearDamage, party-magic.js strikeFoe).
// Not in the shown numbers, because they last a moment or depend on the foe: ×1.3 from behind and for the riposte, the
// counter's +14/+22 (combat-feel.js), and a foe that blocks. Pure numbers: no scene, no DOM.
import {PLAYER_STRIKES} from '../player-strikes.js';
import {HEAVY_BONUS} from './combat-feel.js';

export const GUARD_CUT=Object.freeze({plain:20,thrust:25,strong:26,behindHead:28,heavy:36});
// tr: a transition of longsword-review/meisterhau-data.js.
export function guardCutDamage(tr){
 if(!tr)return GUARD_CUT.plain;
 if(tr.arcStyle==='thrust')return GUARD_CUT.thrust;
 if(tr.arcStyle==='behind_head')return GUARD_CUT.behindHead;
 const tier=tr.arcStyle==='spin_cleave'?3:tr.powerTier??1;
 return tier>=3?GUARD_CUT.heavy:tier===2?GUARD_CUT.strong:GUARD_CUT.plain;
}
export const lightBolt=attack=>24+attack*.95;
export const lightLance=attack=>74+attack*2.6;
// All the rays of one gathered light together (party-volley.js). charge: 0 just ready .. 1 all of it. circles: one for each foe they
// are shared by; every further one brings a third more, so that a foe among several is still hit harder than by a tap. Shown: for one foe.
export const lightRain=(attack,charge=0,circles=1)=>lightLance(attack)*(1+.2*Math.max(0,Math.min(1,charge)))*(1+.35*(Math.max(1,circles)-1));
// The one who is not played: her smaller light, his cuts (fencing by the power of the cut, or one recorded stroke).
export const allyBolt=attack=>22+attack*.85;
export const allyCut=(attack,power=1)=>(26+attack*.95)*power;
export const allySwing=(attack,power=1)=>(30+attack*1.05)*power;

const land=value=>Math.max(1,Math.round(value));
const CUTS=Object.values(GUARD_CUT),LEAST=Math.min(...CUTS),MOST=Math.max(...CUTS);
/** style: 'longsword' | 'shield' (guards) | 'plain' (no guards) | 'light' (Elena). Rows for the status window:
 *  key names the label char.blow.<key>; swings = one array per press, one number per hit; or from/to for a range. */
export function blowsOf({style='longsword',attack=0}={}){
 const a=Math.max(0,Number(attack)||0);
 if(style==='light')return [{key:'bolt',swings:[[land(lightBolt(a))]]},{key:'lance',from:land(lightRain(a,0)),to:land(lightRain(a,1))}];
 const hits=windows=>windows.map(row=>land(row.damage+a)),quick={key:'quick',swings:[hits(PLAYER_STRIKES.slash),hits(PLAYER_STRIKES.attack)]};
 if(style==='plain')return [quick,{key:'heavy',swings:[PLAYER_STRIKES.judgment[0].burst.map(part=>land(part+a+HEAVY_BONUS))]}];
 return [quick,{key:'guard',from:land(LEAST+a),to:land(MOST+a)}];
}
export const blowText=row=>row.swings?row.swings.map(swing=>swing.join('+')).join(' → '):row.from+' – '+row.to;
