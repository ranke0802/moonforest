// What Rika is worth when it is Elena who is played (0.4, chapter 2, E33; user 2026-12-24: "the player of chapter 1, and the doppelganger from
// advanced to master"). Her numbers are those of the record: the level, the blade, the forge and the armour this very slot finished
// chapter 1 with. Her way of fighting is how Elena is beaten there: roll through the great light, turn the small one aside with the
// blade, be at her before the next, breathe out of reach. How well she does it: the doppelganger's own levels (duel-rival.js).
import {GoldLoot} from '../../gold-loot.js';
import {createTownEconomy} from '../town-economy.js';
import {levelAttack,levelHp} from '../character-progression.js';
import {RIVAL_DIFFICULTIES,RIVAL_STAMINA} from '../../longsword-review/duel-rival.js';
import {V2_STAMINA_COST} from '../../warrior-v2.js';

// Somebody who came to chapter 2 by herself, or left chapter 1 early: about what one stands before Elena with.
const LEVEL=12;
export const CHAPTER_ONE=Object.freeze({level:LEVEL,hp:levelHp(LEVEL),attack:13+levelAttack(LEVEL),defense:5,own:false});
const GROWN=9;
// The record of chapter 1 in this slot, read only (save-slots.js: chapter 1's things carry no chapter in their names).
export function chapterOneSpec(save){
 try{
  const chapter=save?.journeyOf?.(1);if(!chapter)return CHAPTER_ONE;
  const wallet=new GoldLoot({storage:{getItem:key=>chapter.getItem(key),setItem(){}}});if(!wallet.town)return CHAPTER_ONE;
  const economy=createTownEconomy(wallet,{},{}),level=economy.progression.level;if(!(level>=GROWN))return CHAPTER_ONE;
  return Object.freeze({level,hp:levelHp(level),attack:economy.attack+levelAttack(level),defense:economy.defense,own:true});
 }catch{return CHAPTER_ONE;}
}
export const BREATH=Object.freeze({max:RIVAL_STAMINA.max,cut:V2_STAMINA_COST.slash,roll:V2_STAMINA_COST.dodge,block:RIVAL_STAMINA.blockCost,regen:RIVAL_STAMINA.regenPerSec,delay:RIVAL_STAMINA.regenDelaySec,low:RIVAL_STAMINA.recoverEnter,enough:RIVAL_STAMINA.recoverExit});
// k 0: advanced, 1: master. defend: small light turned aside; evade: great light rolled through; see: seconds until she has seen it coming;
// sweep, loose: how much of that is left while she cuts (the blade is on its way through the air, and takes the light with it), and while
// she goes at her without standing behind it. slip: how often she does something else than what she has learned (rival-mind.js);
// tempo: her pauses, beside the plain fencer's. catches: how often she is there with her blade as Elena comes out of a roll.
export function skillOf(k){
 const a=RIVAL_DIFFICULTIES.advanced,m=RIVAL_DIFFICULTIES.master,t=Math.max(0,Math.min(1,k)),mix=(x,y)=>x+(y-x)*t;
 return {defend:mix(a.defendRate,m.defendRate),see:mix(.15,.09),sweep:mix(.4,.62),loose:mix(.55,.72),slip:mix(.22,.03),tempo:mix(a.waitScale,m.waitScale),bottles:t>=.5?2:1,catches:mix(.12,.24)};
}
// The potion of chapter 1 (potions.js: a share of her life over a moment), when she is badly hurt and out of reach. A hit spills it.
export const DRINK=Object.freeze({under:.36,away:3.6,seconds:.95,share:.34});
// A roll is the player's own: its path sampled from the clip (dodge.js), at the pace she rolls at.
export const ROLL=Object.freeze({rate:1.7,length:3.5,safe:.72});
