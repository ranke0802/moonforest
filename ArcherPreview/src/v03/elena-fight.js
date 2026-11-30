// M08 · the fight with Elena (user's brief Docs/0.3/CAVE-DUNGEON-BRIEF.md, approved draft 2026-11-29):
//  0 · facing her: she raves at the altar (step intro 'elena-start', story.js stageFight);
//  1 · the fallen saint: the objective reads "stop her"; at half health one line over her head
//      (her moves between casts get shorter: ElenaBrain v03Phases);
//  · the turn, a ~4 s cut: the hero cannot be hurt or move, the camera pulls back to the altar,
//    a short dark veil hides the swap to the witch (BossBattle.transformResident), one line;
//  2 · the witch of sorrow: the objective reads "defeat her"; after a charge from 30 % comes the
//      ring of loss (ElenaBrain); dying in this phase restarts it here (retryPhase, main.js);
//  · her fall (the brief's "Vivian's intervention"): the witch falls, under a veil the saint lies
//    there again, they talk; a rift opens and Vivian steps out; the shrouded Joachim is brought
//    from the inner room; the three vanish. Elena does not die: she is taken. After M08 her
//    resident no longer comes back to the cave (residentWanted).
// Vivian, the rift and the shroud are placeholder blocks (placeholder-actor.js) until models exist.
// Lifetime: one per story runtime. The held foe, the veil, the blocks and the pulled camera live
// only while a cut plays; end() and reset() (map left, run stopped) drop them all.
import {ELENA_HOME,ELENA_SIZE,MOURNING_SIZE} from '../elena-spec.js';
import {createActorVisual} from './placeholder-actor.js';

export const ELENA_FIGHT=Object.freeze({
 quest:'M08',step:'saint',map:'witch-cave',
 half:.5,veilAt:.9,reveal:1.7,veilCap:6,minCut:4,afterReveal:2,cutCap:8,pull:2.2,
 // Her fall: seconds of the witch's collapse before the veil, the longest wait for the saint,
 // the pauses before the rift and the shroud, the vanishing.
 // The swap is asked for only once the veil is dark (its fade is .35 s: Astra 0024 saw opacity 0).
 // swapWait: the longest the veil stays waiting for her (Astra 0026: at 4 s a slow load began the talk
 // over the witch). fallBeta/fallLead: during the talk the camera looks down from higher and its centre
 // sits a little toward the camera, so the bodies on the ground show above a phone's talk box (0026:
 // the cave camera lifts a low view, and 98-100 % of them were behind the box).
 collapse:2.2,dark:.45,swapWait:10,revealAfter:.5,riftPause:.7,shroudPause:.5,vanish:[.5,.9,1.4],fallPull:2,fallBeta:.78,fallLead:1.3,
});

export function createElenaFight({api,doc=globalThis.document,line,say,onStage=()=>{},onCutEnd=()=>{},playScene=()=>Promise.resolve(),introduced=()=>false,ground=()=>0}){
 const F=ELENA_FIGHT;
 const cut={active:false,done:false,kind:null,time:0,revealAt:null,radius:null,limit:null,beta:null,veil:null,veilOn:false,held:null,lineSaid:false,focus:{x:0,y:0,z:0,snap:false,altar:false}};
 const fall={phase:null,done:false,at:{x:0,z:0},away:{x:0,z:1},summoned:null,talking:false,blocks:[]};
 let stage=0,halfSaid=false,fightStep=false,player=null;
 // Over a foe's head for story.js sayOver (it reads visual.position and visual.height).
 const anchor={foe:null,visual:{get position(){return anchor.foe?.actor?.position??null;},height:ELENA_SIZE.bodyHeight}};
 const over=(foe,height)=>{anchor.foe=foe;anchor.visual.height=height;return anchor;};
 const isFightStep=step=>step?.id===F.step&&step.kind==='elena';
 function setStage(next){if(next!==stage){stage=next;onStage(stage);}}
 function hold(foe,pose){
  if(cut.held===foe)return;release();cut.held=foe;
  let clock=0;
  // The boss loop skips a held foe's own AI (BossBattle storyHold): the witch prays; the fallen
  // saint stays down at the end of her knock-down.
  const lying=pose==='down',end=Math.max(0,(foe.brain?.durations?.Knock_Down??1.6)-.05);
  foe.storyHold=dt=>{clock+=dt;foe.animator?.transition?.(lying?'Knock_Down':foe.brain.idle,{clipTime:lying?end:clock,actionId:lying?'story-fall':'story-turn',loop:!lying});foe.animator?.update?.(dt);};
 }
 function release(){const foe=cut.held;cut.held=null;if(foe?.storyHold)foe.storyHold=null;}
 // Written only when it changes; the element goes when the cut ends (its fade is over by then).
 function veil(on){
  if(on===cut.veilOn)return;cut.veilOn=on;
  if(on&&!cut.veil&&doc?.createElement){const v=doc.createElement('div');v.className='v03-turn-veil';v.setAttribute('aria-hidden','true');doc.body?.append(v);cut.veil=v;void v.offsetWidth;}
  cut.veil?.classList.toggle('is-on',on);
 }
 function start(kind,x,y,z){
  const camera=api.world?.camera;
  cut.active=true;cut.kind=kind;cut.time=0;cut.revealAt=null;cut.lineSaid=false;
  cut.radius=camera?.radius??null;cut.limit=camera?.upperRadiusLimit??null;cut.beta=camera?.beta??null;
  // At the default zoom the radius already sits at its upper limit (Astra 0023): lift the limit for the cut.
  if(camera&&cut.radius!==null)camera.upperRadiusLimit=Math.max(cut.limit??0,cut.radius+F.pull+.5);
  const target=camera?.target;cut.focus.x=target?.x??x;cut.focus.y=target?.y??y;cut.focus.z=target?.z??z;cut.focus.snap=false;cut.focus.altar=false;cut.veilOn=false;
  api.input?.setSuspended?.(true);
 }
 // complete: the cut played to its end (a reset or a stop is not: nothing is counted then, Astra 0026).
 function end(complete=false){
  if(!cut.active)return;
  const kind=cut.kind;cut.active=false;cut.kind=null;release();
  const camera=api.world?.camera;
  if(camera){if(cut.radius!==null)camera.radius=cut.radius;if(cut.limit!==null||cut.radius!==null)camera.upperRadiusLimit=cut.limit;if(cut.beta!==null)camera.beta=cut.beta;}
  cut.radius=null;cut.limit=null;cut.beta=null;
  cut.veil?.remove();cut.veil=null;cut.veilOn=false;anchor.foe=null;
  for(const block of fall.blocks)block.dispose();fall.blocks.length=0;
  if(kind==='turn')cut.done=true;else if(kind==='fall'){fall.done=true;fall.phase=null;}
  api.input?.setSuspended?.(false);
  if(complete)onCutEnd(kind);
 }
 function common(dt,pull){
  cut.time+=dt;
  const combat=api.battle?.combat;if(combat)combat.invulnerable=Math.max(combat.invulnerable??0,.5);
  const camera=api.world?.camera;if(camera&&cut.radius!==null)camera.radius+=(cut.radius+pull-camera.radius)*Math.min(1,dt*1.5);
 }
 // A point on the ground seen from above, its view centre moved toward the camera (fallLead).
 function framed(dt,x,y,z,snap=false){
  const a=api.world?.camera?.alpha??0,lx=x+Math.cos(a)*F.fallLead,lz=z+Math.sin(a)*F.fallLead;
  if(snap)jump(lx,y,lz);else look(dt,lx,y,lz);
 }
 function look(dt,x,y,z){const f=cut.focus,k=1-Math.exp(-4*dt);f.x+=(x-f.x)*k;f.y+=(y-f.y)*k;f.z+=(z-f.z)*k;f.snap=false;}
 function jump(x,y,z){const f=cut.focus;f.x=x;f.y=y;f.z=z;f.snap=true;}
 function updateTurn(dt,first,second){
  common(dt,F.pull);const now=cut.time;
  if(second?.brain?.hp>0)hold(second,'pray');
  // Veil over the swap; it lifts once the witch stands (or at the cap).
  const shown=!!cut.held;
  if(now>=F.veilAt&&cut.revealAt===null)veil(true);
  if(cut.revealAt===null&&((shown&&now>=F.reveal)||now>=F.veilCap)){cut.revealAt=now;veil(false);}
  // Where the camera looks: her falling body, then (under the veil) the altar where the witch rises.
  const toAltar=now>=F.veilAt+.25;
  if(!toAltar&&first){const p=first.actor.position;look(dt,p.x,p.y+1,p.z);}
  else{
   const p=cut.held?.actor?.position,x=p?.x??ELENA_HOME.x,z=p?.z??ELENA_HOME.z,y=(p?.y??cut.focus.y)+MOURNING_SIZE.bodyHeight*.55;
   if(toAltar&&!cut.focus.altar){cut.focus.altar=true;jump(x,y,z);}else look(dt,x,y,z);
  }
  if(cut.revealAt!==null&&cut.held&&!cut.lineSaid){cut.lineSaid=true;say(over(cut.held,MOURNING_SIZE.bodyHeight),line('elena-turn',0),3);}
  if((cut.revealAt!==null&&now>=Math.max(F.minCut,cut.revealAt+F.afterReveal)&&cut.held)||now>=F.cutCap){end(true);setStage(2);}
 }
 // Her fall, one step after another; talks are story dialogues (playScene resolves when closed).
 function talk(id,next){fall.talking=true;Promise.resolve(playScene(id)).catch(()=>{}).then(()=>{fall.talking=false;if(cut.kind==='fall'&&fall.phase===id){fall.phase=next;cut.time=0;}});fall.phase=id;}
 function block(key,x,z,yaw){
  const scene=api.world?.scene;if(!scene)return null;
  const visual=createActorVisual(scene,key,{id:'elena-fall-'+key});visual.place(x,ground(x,z),z,yaw);fall.blocks.push(visual);return visual;
 }
 function findSaint(){const foes=api.battle?.encounters;if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase!==2&&foe.active&&foe.brain)return foe;}return null;}
 function updateFall(dt,second){
  common(dt,fall.phase==='collapse'?F.pull:F.fallPull);const now=cut.time,at=fall.at;
  const gy=ground(at.x,at.z),talking=fall.phase!=='collapse'&&fall.phase!=='dark'&&fall.phase!=='swap';
  const camera=api.world?.camera;if(talking&&Number.isFinite(camera?.beta))camera.beta+=(F.fallBeta-camera.beta)*Math.min(1,dt*1.5);
  // Her late arrival (a slow load past the wait) still lies down.
  if(talking&&!cut.held&&fall.phase!=='vanish'&&fall.phase!=='elena-gone'&&fall.phase!=='over'){const saint=findSaint();if(saint)hold(saint,'down');}
  switch(fall.phase){
   case 'collapse':{
    const p=second?.actor?.position;look(dt,p?.x??at.x,(p?.y??gy)+MOURNING_SIZE.bodyHeight*.4,p?.z??at.z);
    if(now>=F.collapse){veil(true);fall.phase='dark';cut.time=0;}
    break;
   }
   case 'dark':{
    if(now>=F.dark){
     fall.phase='swap';cut.time=0;fall.summoned=null;
     // The saint again, where the witch fell (BossBattle hides the witch as she comes).
     Promise.resolve(api.battle?.activateResident?.(player,{reset:true,phase:1,home:{x:at.x,z:at.z}})).then(ok=>{fall.summoned=ok!==false;},()=>{fall.summoned=false;});
    }
    break;
   }
   case 'swap':{
    const saint=fall.summoned?findSaint():null;
    if(saint)hold(saint,'down');
    // The veil lifts on her already down (held a few frames), or at the cap.
    if((fall.summoned!==null&&(cut.held||fall.summoned===false)&&now>=F.revealAfter)||now>=F.swapWait){
     framed(dt,at.x,gy,at.z,true);veil(false);talk('elena-fall','rift');
    }
    break;
   }
   case 'rift':{
    if(!fall.blocks.length){
     // Beyond her, away from the hero: the rift, Vivian before it, facing her.
     const a=fall.away,qx=at.x+a.x*2.2,qz=at.z+a.z*2.2;
     block('rift',qx+a.x*.7,qz+a.z*.7,Math.atan2(a.x,a.z)+Math.PI/2);block('vivian',qx,qz,Math.atan2(-a.x,-a.z));
    }
    // The view stays on her: she is the nearest to the camera, so the lowest on screen (Astra 0026:
    // turning toward Vivian put 59 % of her behind a phone's talk box). Vivian and the rift stand
    // farther off, higher up.
    framed(dt,at.x,gy,at.z);
    if(now>=F.riftPause)talk('elena-vivian','shroud');
    break;
   }
   case 'shroud':{
    // Brought out beside Vivian, beyond her (0026: laid beside her, nearer the camera, 97.7 % of it was
    // behind the talk box).
    if(fall.blocks.length<3){const a=fall.away;block('joachim-shroud',at.x+a.x*1.4-a.z*.9,at.z+a.z*1.4+a.x*.9,Math.atan2(a.x,a.z));}
    if(now>=F.shroudPause)talk('elena-shroud','vanish');
    break;
   }
   case 'vanish':{
    if(now<F.vanish[0])veil(true);
    else if(now<F.vanish[1]){
     if(fall.blocks.length||cut.held){release();api.battle?.hide?.();for(const b of fall.blocks)b.dispose();fall.blocks.length=0;}
    }else veil(false);
    if(now>=F.vanish[2])talk('elena-gone','over');
    break;
   }
   case 'over':end(true);break;
   default:break; // a talk is open
  }
 }
 return {
  get stage(){return stage;},
  get cutActive(){return cut.active;},
  get cameraFocus(){return cut.active?cut.focus:null;},
  // The objective for this step now: null keeps the step's own text.
  stepText(step){return isFightStep(step)&&stage>0&&Array.isArray(step.fight)?step.fight[stage-1]??null:null;},
  // main.js (death screen restart): the witch again, not the saint, once she has turned.
  retryPhase(){return fightStep&&api.battle?.residentPhase===2?2:1;},
  update(dt,{mapId,step,player:who=null,done=false}){
   player=who;fightStep=mapId===F.map&&isFightStep(step);
   if(mapId!==F.map){if(cut.active||stage||anchor.foe||fall.phase)this.reset();return;}
   if(!fightStep&&!cut.active&&stage===0)return;
   let first=null,second=null;
   const foes=api.battle?.encounters;
   if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind!=='elena'||!foe.active||!foe.brain)continue;if(fightStep)foe.brain.v03Phases=true;if(foe.phase===2)second=foe;else first=foe;}
   if(cut.active){if(cut.kind==='turn')updateTurn(dt,first,second);else updateFall(dt,second);return;}
   if(fall.done||done)return;
   if(second||cut.done||api.battle?.residentPhase===2)setStage(2);
   else if(fightStep&&first&&(introduced()||first.engaged||first.brain.hp<first.brain.maxHp))setStage(Math.max(stage,1));
   if(first&&stage===1){
    const hp=first.brain.hp;
    if(!halfSaid&&hp>0&&hp<=first.brain.maxHp*F.half){halfSaid=true;say(over(first,ELENA_SIZE.bodyHeight),line('elena-half',0),2.6);}
    if(hp<=0&&!cut.done&&first.risesAgain===true&&typeof first.onTransform==='function'){const p=first.actor.position;start('turn',p.x,p.y+1,p.z);updateTurn(0,first,second);return;}
   }
   if(stage===2&&second&&second.brain.hp<=0&&!fall.phase){
    const p=second.actor.position,from=player?.position;
    fall.at.x=p.x;fall.at.z=p.z;
    // "Away" is away from the camera (it looks along -cos/-sin of alpha), so all that comes after her
    // stands beyond her on screen; without a camera, away from the hero.
    const alpha=api.world?.camera?.alpha;
    let ax=Number.isFinite(alpha)?-Math.cos(alpha):from?p.x-from.x:0,az=Number.isFinite(alpha)?-Math.sin(alpha):from?p.z-from.z:1;
    const n=Math.hypot(ax,az)||1;fall.away.x=ax/n;fall.away.z=az/n;
    fall.phase='collapse';start('fall',p.x,p.y+2,p.z);updateFall(0,second);
   }
  },
  // story.js: the witch's defeat counts for M08 only when her fall has played (Astra 0024: the quest
  // was done 33 ms after the blow, so a save then skipped the ending).
  // Only when her fall plays or is about to (the witch is down); otherwise the defeat counts at once.
  holdsDefeat(step){
   if(!isFightStep(step)||stage!==2||fall.done)return false;
   if(fall.phase!==null)return true;
   const foes=api.battle?.encounters;
   if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase===2&&foe.active&&foe.brain&&foe.brain.hp<=0)return true;}
   return false;
  },
  // story.js and main.js: once she is taken (M08 done), her resident does not come back.
  residentWanted(done){return !done&&!fall.done;},
  // Map left or the run stopped: nothing held, the camera back, blocks gone.
  reset(){end(false);cut.done=false;fall.phase=null;fall.done=false;fall.talking=false;stage=0;halfSaid=false;anchor.foe=null;},
  dispose(){this.reset();},
  inspect(){return {stage,cut:cut.active?{kind:cut.kind,time:+cut.time.toFixed(2),reveal:cut.revealAt,held:!!cut.held}:null,cutDone:cut.done,fall:fall.phase,fallDone:fall.done,halfSaid};},
 };
}
