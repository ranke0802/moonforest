// Whom a raider goes for (0.4, user 2026-12-24: only the two of them had ever fought). The brains of the foes know one opponent,
// "the player": a raider that turns to a villager is simply handed a stand-in with the same fields (createPrey) by the battle
// (boss-battle.js `prey`), walks to it, strikes at it, and the blow comes back here instead of to the player (boss-encounter.js).
// What warns the player (foresight, the red line, the sound) skips such a foe (attack-tells.js unseen).
//
// shareFoes() deals them out a few times a second: at most two to a villager, always one for the player and more of them the more
// there are, big ones for the player alone, nobody changes in the middle of a blow. No allocation.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';

export const PREY=Object.freeze({most:2,forPlayer:.4,near:10,far:13,keep:3.2,far2:18});
const DIMENSIONS=Object.freeze({height:1.72,ratio:1,moveRadius:.32,spellRadius:.3,rollRadius:.25,standingClearance:.65,guardHeight:.95,bodyAimHeight:1.1,feedbackHeight:1.8,goldHeight:1.6,stableFocusHeight:1.5,sightFocusHeight:1.05,headHeight:1.5,chestHeight:.85,upperBodyHeight:1.2,chinHeight:1.46,eyeBelowChin:.35,markerLength:.7,bladeRadius:.055,shieldStrikeRadius:.06});

// blow(foe, damage, heavy, arrow): it reaches this one.
export function createPrey(id,blow){
 return {id,villager:true,position:new Vector3(),rotation:{y:0},metadata:{playerDimensions:DIMENSIONS},attackTurn:{holder:null},load:0,open:false,
  // The very moment of a foe's contact: near enough and before it, as the shown ground would have it for the player.
  struckBy(foe,events){
   for(let i=0;i<events.length;i++){
    const event=events[i];if(foe.brain.stagger||!(foe.brain.hp>0))continue;const at=foe.actor.position,dx=this.position.x-at.x,dz=this.position.z-at.z,d=Math.hypot(dx,dz),yaw=foe.actor.rotation.y;
    if(d>foe.attackRange(event)+.45||d>.05&&(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d<.25)continue;
    blow(foe,foe.attackDamage(event),foe.isHeavyAttack(event),false);
   }
  },
  shotBy(foe){blow(foe,foe.profile.damage,false,true);},
 };
}
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function setPrey(foe,prey,now=0){
 if((foe.prey??null)===prey)return;
 const world=foe.world,was=foe.prey?foe.prey.attackTurn:world?.attackTurn;if(was?.holder===foe)was.holder=null;
 foe.prey=prey;foe.preySince=now;foe.routeState={};
}
export const free=foe=>!!foe?.active&&!foe.corpseGone&&foe.brain?.hp>0;
const busy=foe=>foe.brain.mode==='attack'||foe.flying===true;
// foes: the raid's (any list; only its living raiders count). preys: createPrey rows, `open` while they stand and fight.
export function shareFoes(foes,preys,player,now=0){
 let living=0,mine=0;for(let i=0;i<preys.length;i++)preys[i].load=0;
 for(let i=0;i<foes.length;i++){
  const foe=foes[i];if(!foe.raider||!free(foe))continue;
  // Whoever has gone down or run off is left alone, also in the middle of a blow: it lands on nobody.
  if(foe.prey&&(!foe.prey.open||flat(foe.actor.position,foe.prey.position)>PREY.far))setPrey(foe,null,now);
  if(!foe.brain.engaged&&foe.prey)setPrey(foe,null,now);
  living++;if(foe.prey)foe.prey.load++;else mine++;
 }
 if(!living)return 0;
 const least=Math.max(1,Math.round(living*PREY.forPlayer));
 // Too many on the villagers (some have fallen): the nearest to the player come back to them.
 for(let guard=0;mine<least&&guard<8;guard++){
  let best=null,near=Infinity;for(let i=0;i<foes.length;i++){const foe=foes[i];if(!foe.raider||!foe.prey||!free(foe)||busy(foe))continue;const d=flat(foe.actor.position,player);if(d<near){near=d;best=foe;}}
  if(!best)break;best.prey.load--;setPrey(best,null,now);mine++;
 }
 for(let guard=0;mine>least&&guard<8;guard++){
  let best=null,to=null,value=0;
  for(let i=0;i<foes.length;i++){
   const foe=foes[i];if(!foe.raider||foe.prey||!free(foe)||busy(foe)||!foe.brain.engaged||foe.profile?.boss||now-(foe.preySince??-9)<PREY.keep)continue;
   const p=foe.actor.position,own=flat(p,player);
   for(let k=0;k<preys.length;k++){
    const prey=preys[k];if(!prey.open||prey.load>=PREY.most)continue;const d=flat(p,prey.position);if(d>PREY.near)continue;
    // How much nearer he is than the player, and nobody on him yet.
    const worth=own-d+(prey.load?0:2.5)+(own>PREY.far2?6:0);if(worth>value){value=worth;best=foe;to=prey;}
   }
  }
  if(!best)break;setPrey(best,to,now);to.load++;mine--;
 }
 return living;
}
export function dropPrey(foes,prey=null){if(foes)for(let i=0;i<foes.length;i++)if(foes[i].prey&&(!prey||foes[i].prey===prey))setPrey(foes[i],null);}
