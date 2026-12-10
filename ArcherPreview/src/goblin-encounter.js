import { BossEncounter } from './boss-encounter.js';
import { GoblinBrain, GOBLIN_BY_NAME } from './goblin-spec.js';
export class GoblinEncounter extends BossEncounter {
 constructor(world,onChange,onDamage,onPlayerHit,options){
  super(world,onChange,onDamage,onPlayerHit,options);this.kind='goblin';this.displayName='고블린';
  const chapter=world.edition==='moonforest-0.3'&&options?.category!=='npc';
  this.modelScale=chapter?1.15:1;this.hpBonus=chapter?300:0;this.attackBonus=chapter?50:0;
  this.radius=.34*this.modelScale;this.stopDistance=1.05*this.modelScale;this.separationRadius=.42*this.modelScale;}
 createBrain(durations){const brain=new GoblinBrain(durations);brain.hp=brain.maxHp=brain.maxHp+this.hpBonus;return brain;}
 motionSpec(name){return GOBLIN_BY_NAME[name];}
 attackRange(spec){return spec?.range??1.6;}
 attackDamage(event){return event.damage+this.attackBonus;}
 isHeavyAttack(){return false;}
 hurtCapsules(){
  const capsules=super.hurtCapsules();
  if(['down','recover','dead'].includes(this.brain.mode))return capsules;
  const point=name=>this.nodes[`mixamorig:${name}`].getAbsolutePosition();
  const hip=point('Hips'),head=point('Head');
  const floor=Math.max(this.actor.position.y,Math.min(point('LeftFoot').y,point('RightFoot').y)-.08);
  // Height assistance for the short, crouching enemy. Horizontal reach still
  // comes from the actual swept blade and its original active strike windows.
  const radius=.4*this.modelScale,top=Math.max(floor+1.8*this.modelScale,head.y+.26*this.modelScale);
  const assist=this.goblinAssist??={points:[[0,0,0],[0,0,0]],radius:0};
  assist.points[0][0]=assist.points[1][0]=hip.x;
  assist.points[0][1]=floor+radius;assist.points[1][1]=top-radius;
  assist.points[0][2]=assist.points[1][2]=hip.z;
  assist.radius=radius;
  capsules.push(assist);
  return capsules;
 }
}
