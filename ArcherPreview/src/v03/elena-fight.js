// M08 · the fight with Elena in three beats (user-approved draft, 2026-11-29):
//  0 · facing her: a short talk before the fight (step intro 'elena-start', story.js stageFight);
//  1 · the fallen saint: the objective reads "stop her"; at half health one line over her head
//      (her moves between casts get shorter: ElenaBrain v03Phases);
//  · the turn, a ~4 s cut: the hero cannot be hurt or move, the camera pulls back to the altar,
//    a short dark veil hides the swap to the witch (BossBattle.transformResident), one line;
//  2 · the witch of sorrow: the objective reads "defeat her"; from 30 % a charge is followed by
//      the ring of loss (ElenaBrain); dying in this phase restarts it here (retryPhase, main.js);
//  · her fall: two last lines once she is down.
// Lifetime: one per story runtime. It keeps no foe or element past a frame it does not need
// them in; end() and reset() drop the veil, the camera's pulled radius and the held witch.
import {ELENA_HOME,ELENA_SIZE,MOURNING_SIZE} from '../elena-spec.js';

export const ELENA_FIGHT=Object.freeze({
 quest:'M08',step:'saint',map:'witch-cave',
 half:.5,veilAt:.9,reveal:1.7,veilCap:6,minCut:4,afterReveal:2,cutCap:8,pull:2.2,endDelay:1.2,
});

export function createElenaFight({api,doc=globalThis.document,line,say,onStage=()=>{},playLines=()=>{},introduced=()=>false}){
 const F=ELENA_FIGHT;
 const cut={active:false,done:false,time:0,revealAt:null,radius:null,veil:null,veilOn:false,held:null,lineSaid:false,focus:{x:0,y:0,z:0,snap:false,altar:false}};
 let stage=0,halfSaid=false,endSaid=false,fallenFor=0,fightStep=false;
 // Over a foe's head for story.js sayOver (it reads visual.position and visual.height).
 const anchor={foe:null,visual:{get position(){return anchor.foe?.actor?.position??null;},height:ELENA_SIZE.bodyHeight}};
 const over=(foe,height)=>{anchor.foe=foe;anchor.visual.height=height;return anchor;};
 const isFightStep=step=>step?.id===F.step&&step.kind==='elena';
 function setStage(next){if(next!==stage){stage=next;onStage(stage);}}
 function hold(foe){
  if(cut.held===foe)return;release();cut.held=foe;
  let clock=0;
  // Her prayer idle while the cut lasts: the boss loop skips her own AI (BossBattle storyHold).
  foe.storyHold=dt=>{clock+=dt;foe.animator?.transition?.(foe.brain.idle,{clipTime:clock,actionId:'story-turn',loop:true});foe.animator?.update?.(dt);};
 }
 function release(){const foe=cut.held;cut.held=null;if(foe?.storyHold)foe.storyHold=null;}
 // Written only when it changes; the element goes when the cut ends (its fade is over by then).
 function veil(on){
  if(on===cut.veilOn)return;cut.veilOn=on;
  if(on&&!cut.veil&&doc?.createElement){const v=doc.createElement('div');v.className='v03-turn-veil';v.setAttribute('aria-hidden','true');doc.body?.append(v);cut.veil=v;void v.offsetWidth;}
  cut.veil?.classList.toggle('is-on',on);
 }
 function start(first){
  const camera=api.world?.camera;
  cut.active=true;cut.time=0;cut.revealAt=null;cut.lineSaid=false;cut.radius=camera?.radius??null;
  const target=camera?.target;cut.focus.x=target?.x??first.actor.position.x;cut.focus.y=target?.y??first.actor.position.y+1;cut.focus.z=target?.z??first.actor.position.z;cut.focus.snap=false;cut.focus.altar=false;cut.veilOn=false;
  api.input?.setSuspended?.(true);
 }
 function end(){
  if(!cut.active)return;
  cut.active=false;cut.done=true;release();
  const camera=api.world?.camera;if(camera&&cut.radius!==null)camera.radius=cut.radius;cut.radius=null;
  cut.veil?.remove();cut.veil=null;cut.veilOn=false;anchor.foe=null;
  api.input?.setSuspended?.(false);
 }
 function updateCut(dt,first,second){
  cut.time+=dt;const now=cut.time;
  const combat=api.battle?.combat;if(combat)combat.invulnerable=Math.max(combat.invulnerable??0,.5);
  if(second?.brain?.hp>0)hold(second);
  // Veil over the swap; it lifts once the witch stands (or at the cap).
  const shown=!!cut.held;
  if(now>=F.veilAt&&cut.revealAt===null)veil(true);
  if(cut.revealAt===null&&((shown&&now>=F.reveal)||now>=F.veilCap)){cut.revealAt=now;veil(false);}
  // Where the camera looks: her falling body, then (under the veil) the altar where the witch rises.
  const toAltar=now>=F.veilAt+.25,f=cut.focus;
  let x,y,z;
  if(!toAltar&&first){const p=first.actor.position;x=p.x;y=p.y+1;z=p.z;}
  else{const p=cut.held?.actor?.position;x=p?.x??ELENA_HOME.x;z=p?.z??ELENA_HOME.z;y=(p?.y??f.y)+MOURNING_SIZE.bodyHeight*.55;}
  if(toAltar&&!f.altar){f.altar=true;f.x=x;f.y=y;f.z=z;f.snap=true;}
  else{const k=1-Math.exp(-4*dt);f.x+=(x-f.x)*k;f.y+=(y-f.y)*k;f.z+=(z-f.z)*k;f.snap=false;}
  const camera=api.world?.camera;if(camera&&cut.radius!==null)camera.radius+=(cut.radius+F.pull-camera.radius)*Math.min(1,dt*1.5);
  if(cut.revealAt!==null&&cut.held&&!cut.lineSaid){cut.lineSaid=true;say(over(cut.held,MOURNING_SIZE.bodyHeight),line('elena-turn',0),3);}
  if((cut.revealAt!==null&&now>=Math.max(F.minCut,cut.revealAt+F.afterReveal)&&cut.held)||now>=F.cutCap){end();setStage(2);}
 }
 return {
  get stage(){return stage;},
  get cutActive(){return cut.active;},
  get cameraFocus(){return cut.active?cut.focus:null;},
  // The objective for this step now: null keeps the step's own text.
  stepText(step){return isFightStep(step)&&stage>0&&Array.isArray(step.fight)?step.fight[stage-1]??null:null;},
  // main.js (death screen restart): the witch again, not the saint, once she has turned.
  retryPhase(){return fightStep&&api.battle?.residentPhase===2?2:1;},
  update(dt,{mapId,step}){
   fightStep=mapId===F.map&&isFightStep(step);
   if(mapId!==F.map){if(cut.active||stage||anchor.foe)this.reset();return;}
   if(!fightStep&&!cut.active&&(endSaid||stage===0))return;
   let first=null,second=null;
   const foes=api.battle?.encounters;
   if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind!=='elena'||!foe.active||!foe.brain)continue;foe.brain.v03Phases=true;if(foe.phase===2)second=foe;else first=foe;}
   if(cut.active){updateCut(dt,first,second);return;}
   if(!fightStep&&!second)return;
   if(second||cut.done||api.battle?.residentPhase===2)setStage(2);
   else if(first&&(introduced()||first.engaged||first.brain.hp<first.brain.maxHp))setStage(Math.max(stage,1));
   if(first&&stage===1){
    const hp=first.brain.hp;
    if(!halfSaid&&hp>0&&hp<=first.brain.maxHp*F.half){halfSaid=true;say(over(first,ELENA_SIZE.bodyHeight),line('elena-half',0),2.6);}
    if(hp<=0&&!cut.done&&first.risesAgain===true&&typeof first.onTransform==='function'){start(first);updateCut(0,first,second);return;}
   }
   if(second&&second.brain.hp<=0&&!endSaid){
    fallenFor+=dt;
    if(fallenFor>=F.endDelay){endSaid=true;playLines('elena-end',over(second,MOURNING_SIZE.bodyHeight*.4));}
   }else if(second)fallenFor=0;
  },
  // Map left or the run stopped: nothing held, the camera's radius back.
  reset(){end();cut.done=false;stage=0;halfSaid=false;endSaid=false;fallenFor=0;anchor.foe=null;},
  dispose(){this.reset();},
  inspect(){return {stage,cut:cut.active?{time:+cut.time.toFixed(2),reveal:cut.revealAt,held:!!cut.held}:null,cutDone:cut.done,halfSaid,endSaid};},
 };
}
