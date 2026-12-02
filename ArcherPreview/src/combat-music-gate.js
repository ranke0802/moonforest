import {encounterInCombat} from './combat-readability.js';

// Audio owns this small latch. Territory admission/rising/idle observation are
// not proof that combat has actually started. Never change AI or hit timing.
const committedModes=new Set(['move','approach','attack','cast','guard','evade','hit','retreat']);
// Each memory carries the stamp of the last update that listed its actor, in place of a per-update
// Set of present actors (Set.clear() reallocates in V8); fighting is emptied with pop(), which keeps
// its capacity (length=0 drops it). The same actors are kept, forgotten and returned as before.
// forEach with a module callback: destructuring Map entries in for-of costs an array per entry in V8.
function forgetUnlisted(memory,enemy,actors){if(memory.seen!==this.stamp)actors.delete(enemy);}
export class CombatMusicGate{
 constructor(){this.reset();}
 reset(){this.actors=new Map();this.fighting=[];this.stamp=0;}
 update(encounters=[]){
  const stamp=++this.stamp,fighting=this.fighting;while(fighting.length)fighting.pop();
  for(const enemy of encounters){
   const brain=enemy?.brain;if(!brain)continue;
   let memory=this.actors.get(enemy);
   if(!memory||memory.brain!==brain){memory={brain,hp:brain.hp,started:false,seen:0};this.actors.set(enemy,memory);}
   memory.seen=stamp;
   const damaged=Number.isFinite(memory.hp)&&brain.hp<memory.hp;
   memory.hp=brain.hp;
   if(!enemy.active||!(brain.hp>0)||enemy.reviewMode||!encounterInCombat(enemy)){memory.started=false;continue;}
   if(committedModes.has(brain.mode)||damaged||brain.stagger>0)memory.started=true;
   if(memory.started)this.fighting.push(enemy);
  }
  this.actors.forEach(forgetUnlisted,this);
  return this.fighting;
 }
}
