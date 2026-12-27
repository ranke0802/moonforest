// What a sword does to a foe besides its damage (0.4, user 2026-12-28: "지금 검술모드 장점을 살려서 플레이하는게 아무런 매리트가 없어. 그냥 위아래로 내려찍으면
// 되거든. 상대는 경직걸리고, 넘어짐."). The same for every foe:
//
//  · a cut that starts from Vom Tag: the foe staggers, no more. Not again within `again` seconds, or the old way comes back: up, down, up, down, and it
//    never moves;
//  · any other cut: the blow is seen and felt (foe-flinch.js, flash, stop, sound), nothing else;
//  · a foe that is striking goes on striking, whatever hits it. Two things break into its blow, both on the defending side:
//      a parry: its weapon is thrown aside and it stands open (open);
//      a guard: it checks for a moment and goes on with the same blow (check);
//  · while it stands open after a parry: a cut from Vom Tag throws it down, any other knocks it back and staggers it.
//
// `combat.blade` (player-combat.js) is this object in 0.4, whoever holds the sword: Rika, or Joachim in chapter 2. Asked by boss-encounter.js and
// sword-wave.js. Light has the hands of party-blow.js, which keep the same law for a foe that is striking. ?blade=old: as until then, to compare.
// No allocation in a fight: one payload, refilled.
export const BLADE=Object.freeze({
 stagger:Object.freeze({seconds:.45,again:1.7,push:.18}),
 // seconds: how long a parried foe stands open; it ends sooner when it is thrown down or strikes again.
 open:Object.freeze({seconds:2.4,stun:.60,push:.95,fall:.80,heavyStun:1.5}),
 check:Object.freeze({seconds:.20,rate:.05}),
});
const FALL=6; // boss-encounter.js: a push of v metres a second dies away by exp(-6 t), v/6 metres in all
export const bladeAsWas=()=>globalThis.moonforestBladeOld??/[?&]blade=old\b/.test(globalThis.location?.search??'');
// About to strike, or striking: a crouch before a charge counts (attack-tells.js), and the witch's rush.
export const isStriking=brain=>!(brain.stagger>0)&&(brain.mode==='attack'||!!brain.chargeWindup?.pending||!!brain.boarPreparation||!!(brain.repositioning&&brain.moveKind==='charge'));

export function createBladeRules({rule=BLADE,flinch=null}={}){
 const payload={id:'blade',damage:0,heavy:false,stun:0,brief:false,interruptsBoss:false,ignoreDefense:false,keepPattern:false,noKnockdown:true,forceDown:false};
 let clock=0,verdict='none';const known=new WeakMap();
 const of=foe=>{let k=known.get(foe);if(!k)known.set(foe,k={open:-1,staggered:-99});return k;};
 const isOpen=foe=>{const k=known.get(foe);return !!k&&clock<k.open&&foe.brain?.hp>0&&!isStriking(foe.brain)&&foe.brain.mode!=='down'&&foe.brain.mode!=='recover';};
 return {
  rule,isOpen,step(dt){clock+=dt;},
  // What the last blow that was taken came to: 'none' | 'stagger' | 'back' | 'fall'.
  get verdict(){return verdict;},
  // A parry: it stands open.
  open(foe){if(foe?.brain?.hp>0)of(foe).open=clock+rule.open.seconds;},
  // A guard met its blow: it checks (boss-battle.js runs it at `rate` for so long) and goes on.
  check(foe){if(foe?.brain?.hp>0)foe.checked=rule.check.seconds;},
  // hit: {damage, ignoreDefense?}; roof: from Vom Tag (or the held blow of one who fights without guards).
  take(foe,hit,{roof=false}={}){
   const brain=foe.brain,p=payload,grounded=brain.mode==='down'||brain.mode==='recover';
   p.damage=hit.damage;p.ignoreDefense=!!hit.ignoreDefense;p.heavy=p.brief=p.interruptsBoss=p.forceDown=false;p.keepPattern=p.noKnockdown=true;p.stun=0;verdict='none';
   if(grounded)return p;
   if(isOpen(foe)){
    p.heavy=p.interruptsBoss=true;p.keepPattern=false;
    if(roof){verdict='fall';p.noKnockdown=false;p.forceDown=true;p.stun=rule.open.heavyStun;of(foe).open=-1;}else{verdict='back';p.stun=rule.open.stun;}
    return p;
   }
   if(roof&&!isStriking(brain)&&!(brain.stagger>0)&&clock-of(foe).staggered>=rule.stagger.again){verdict='stagger';of(foe).staggered=clock;p.keepPattern=false;p.interruptsBoss=true;p.brief=true;p.stun=rule.stagger.seconds;}
   return p;
  },
  // After it was taken. x, z: the way of the blow, one metre long.
  shove(foe,x,z){
   const brain=foe.brain;flinch?.hit(foe,x,z,verdict);if(verdict==='none'||!foe.knockVelocity||!(brain?.hp>0)||brain.unflinching||foe.storyHold)return;
   const v=(verdict==='stagger'?rule.stagger.push:verdict==='back'?rule.open.push:rule.open.fall)*FALL,k=foe.knockVelocity;if(k.x*k.x+k.z*k.z<v*v)k.set(x*v,0,z*v);
  },
 };
}
