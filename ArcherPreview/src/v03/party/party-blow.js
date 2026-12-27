// What a blow does to the foe besides its damage, in chapter 2 (user 2026-12-26: "엘레나 공격과 요아힘 공격이 적을 밀어내는게 과해서 게임
// 난이도가 매우 낮음"). Until then every bolt and every cut threw a foe 1.7 to 2.8 m back and broke off whatever it was doing, so
// nothing ever reached the two of them.
//
//  - an ordinary blow: the foe hardly gives (push, metres) and goes on with its attack. One that is not striking starts back for
//    `flinch` seconds, and not again within `again` seconds: it cannot be held where it stands by quick blows.
//  - a heavy one (a held light, a cut with the whole body): a short push, and what the foe was doing is broken off (stun, seconds).
//
// `combat.hands` (player-combat.js) is this object while the chapter's two fight, null for Rika: chapter 1 is as it was.
// Asked by boss-encounter.js (his sword), party-magic.js strikeFoe (light, the companion, the villagers) and sword-wave.js.
// ?hands=old: as until then, to compare. No allocation: one payload, refilled.
import {bladeAsWas,isStriking} from '../blade-rules.js';
export const HANDS=Object.freeze({push:.13,flinch:.14,again:1.1,heavy:Object.freeze({push:.75,stun:.45})});
// A push of v metres a second falls off by exp(-6 t) (boss-encounter.js): v/6 metres in all.
const FALL=6;
export const handsAsWere=()=>globalThis.moonforestHandsOld??/[?&]hands=old\b/.test(globalThis.location?.search??'');
export function createHands({rule=HANDS}={}){
 const payload={id:'hands',damage:0,heavy:false,stun:0,brief:false,interruptsBoss:false,ignoreDefense:false,keepPattern:false,noKnockdown:true},flinched=new WeakMap();let clock=0;
 // About to strike, or striking: a wolf's crouch before its charge counts (attack-tells.js).
 // Whoever is not moved by an ordinary blow at all: the big ones.
 const steady=foe=>!!(foe.unshaken||foe.brain.profile?.boss||foe.kind==='bear'||foe.kind==='elena'||foe.kind==='wolf'&&!foe.regularWolfId);
 const striking=brain=>brain.mode==='attack'||!!brain.chargeWindup?.pending||!!brain.boarPreparation;
 return {
  rule,step(dt){clock+=dt;},
  // hit: {damage, heavy?, noKnockdown?, ignoreDefense?}; keep: a boss that is not to be broken off. fall: whether a heavy one may throw it down.
  take(foe,hit,{heavy=!!hit.heavy,keep=false,fall=false}={}){
   const brain=foe.brain;payload.damage=hit.damage;payload.ignoreDefense=!!hit.ignoreDefense;payload.heavy=heavy;payload.noKnockdown=!fall;payload.brief=false;
   // Nothing breaks off a blow on its way but a parry or a guard (blade-rules.js, user 2026-12-28), a held light neither.
   if(heavy){const on=!bladeAsWas()&&isStriking(brain);payload.stun=on?0:rule.heavy.stun;payload.interruptsBoss=!on;payload.heavy=!on;payload.keepPattern=keep||on;return payload;}
   const still=brain.stagger>0||striking(brain)||steady(foe)||clock-(flinched.get(foe)??-99)<rule.again;if(!still)flinched.set(foe,clock);
   payload.keepPattern=still;payload.interruptsBoss=!still;payload.stun=still?0:rule.flinch;payload.brief=!still;return payload;
  },
  // x, z: the way of the blow, one metre long. share: of the push.
  shove(foe,x,z,heavy=false,share=1){
   const brain=foe.brain;if(!foe.knockVelocity||!(brain?.hp>0)||brain.mode==='down'||brain.unflinching||foe.storyHold)return;
   const v=(heavy?rule.heavy.push:rule.push)*FALL*share,k=foe.knockVelocity;
   // Quick blows do not add up: the stronger one counts.
   if(k.x*k.x+k.z*k.z<v*v)k.set(x*v,0,z*v);
  },
 };
}
