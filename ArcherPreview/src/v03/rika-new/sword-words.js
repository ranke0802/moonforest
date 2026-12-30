// What the new Rika's movements are told of a sword in both hands: the guard it is in or on its way to, since when, a thrust, a plain cut (longsword-review/tap-cuts.js) and how much of it is up.
// For her who is played (frame.js) and for each of her doubles (double.js). words: the object that is written; nothing is made here.
import {TAP_BEATS} from '../../longsword-review/tap-cuts.js';
export const NO_TAP=Object.freeze({active:false});
/** Fields of `words` that belong to the sword. */
export const swordAtRest=()=>({guard:null,wasGuard:null,guardT:9,strikeT:null,ring:false,tap:false,tapId:undefined,tapFrom:null,raised:0,id:undefined,cut:0,cutTime:0,thrust:false,swing:null});
// tap: the plain cuts' stance state, or NO_TAP; lever: the ring of guards' state (active, currentGuard, strikeId) or null; ring: both hands are on the hilt; raised: how much of the guard is up; cuts: a plain cut is on in this very picture
export function tellSword(N,dt,{tap=NO_TAP,lever=null,ring=false,raised=1,cuts=false}){
 const g=tap.active?tap.currentGuard:ring?lever?.currentGuard??null:null;N.ring=ring;N.tap=!!tap.active;N.raised=ring?raised:0;
 if(tap.active&&tap.strikeId!==N.tapId){N.tapId=tap.strikeId;N.wasGuard=tap.fromGuard;N.guard=g;N.guardT=0;N.tapFrom=tap.transition?.first?tap.fromGuard===tap.transition.home?'up':null:tap.fromGuard;}
 // (its time is the cut's own share: a cut that lands on armour stops, and her with it)
 else if(tap.active&&cuts&&tap.tapCut)N.guardT=tap.tapShare*TAP_BEATS[tap.tapCut.tap].seconds;
 else if(g!==N.guard){N.wasGuard=N.guard;N.guard=g;N.guardT=0;}else N.guardT+=dt;
 // for her face (page/src/rika-face.js): which of the four cuts and the seconds in it; a thrust; a cut from guard to guard
 const on=tap.active&&cuts&&tap.tapCut,way=lever?.transition??null;N.cut=on?tap.tapCut.index+1:0;N.cutTime=on?N.guardT:0;N.thrust=way?.kind==='thrust';N.swing=!tap.active&&lever?.mode==='lever_move'&&way?.isStrike&&!N.thrust?lever:null;
 // (a blow that leaves the guard what it was is a thrust)
 const id=lever?.strikeId;if(id!==N.id){if(N.id!==undefined&&id!==undefined&&g&&N.guardT>0)N.strikeT=0;N.id=id;}else if(N.strikeT!=null&&(N.strikeT+=dt)>1.2)N.strikeT=null;
}
