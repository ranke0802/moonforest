// Elena becomes the witch while she is the one who is played (0.4, chapter 2, E33; user 2026-12-24). The cut is the turn of chapter 1 itself
// (elena-fight.js, elena-turn-cut.js), run with an Elena who is not fought but is the player; she who stands before her is Rika. Then the
// witch is the player's body: the boss model, held off its own mind (storyHold), stands where the player stands and does what she does.
//
// Lifetime: made when the step comes near (warm), all of it gone with clear(): the bout is over, the map is left, the title.
import {MOURNING_SIZE_SCALE} from '../../elena-spec.js';
const STEP=Object.freeze({id:'saint',kind:'elena'}),MAP='witch-cave';
// Metres a second of her own walk, seconds into her cast at which the light leaves the player's hand, how far back and how much higher the camera goes: her
// body is four metres high and stood before the one she fights.
const GAIT=1.35,OWN=.33679936916927244*MOURNING_SIZE_SCALE,CAST=Object.freeze({at:1.0,rate:1.7}),BACK=8,ABOVE=.42;
export function createElenaTurnPlay({api,doc=globalThis.document,t=key=>key,party,ground=()=>0,line=()=>'',tell=null,load=()=>import('../elena-fight.js')}){
 let fight=null,warming=null,serial=0,phase=null,left=0,witch=null,zoomed=null,clip=null,clock=0,action=0,at=null,yaw=0,rival=null,reach=0;
 const motion={clipTime:0,actionId:'played-idle',loop:true},battle=()=>api.battle,player=()=>api.getPlayer?.()??null;
 // Rika as the cut knows its hero: a place and a turn. The cut may set her aside, seven metres from the altar.
 const stand={position:{get x(){return rival?.self.x??0;},set x(v){if(rival)rival.self.x=v;},get z(){return rival?.self.z??0;},set z(v){if(rival)rival.self.z=v;},get y(){return ground(rival?.self.x??0,rival?.self.z??0);},set y(v){}},rotation:{get y(){return rival?.self.yaw??0;},set y(v){if(rival)rival.self.yaw=v;}}};
 const find=phase=>battle()?.encounters?.find?.(foe=>foe.kind==='elena'&&foe.phase===phase&&foe.active&&foe.brain)??null;
 function warm(){
  if(warming)return warming;const mine=++serial;
  return warming=Promise.resolve(load()).then(async({createElenaFight})=>{
   if(mine!==serial)return false;
   // Its words are chapter 1's, but for Rika's own thoughts, which Elena does not hear, and for what she herself has just said (c2-fear).
   fight=createElenaFight({api,doc,t,line:(id,i)=>id==='elena-turn'?'':line(id,i),heard:text=>!/^\s*[（(]/.test(text),say:()=>{},tell:tell?(who,text,seconds)=>tell(who==='hero'?'리카':who?'엘레나':null,text,seconds):null,ground,introduced:()=>true,makeVivian:()=>({root:null,place(){},dispose(){},settled:Promise.resolve(true)})});
   await Promise.all([fight.prepare(MAP),Promise.resolve(battle()?.preloadMourning?.()).catch(()=>false)]);return mine===serial;
  }).catch(error=>{if(mine===serial)warming=null;console.warn('[MoonForest 0.4] the turn is unavailable',error);return false;});
 }
 const within=(work,seconds)=>Promise.race([work,new Promise(resolve=>setTimeout(()=>resolve(false),seconds*1000))]);
 function camera(on){
  const view=api.world?.camera;if(!view)return;
  if(on&&!zoomed){zoomed={view,radius:view.radius,limit:view.upperRadiusLimit,beta:view.beta};if(Number.isFinite(view.beta))view.beta=Math.max(view.lowerBetaLimit??.5,view.beta-ABOVE);if(Number.isFinite(view.upperRadiusLimit))view.upperRadiusLimit+=BACK;if(Number.isFinite(view.radius))view.radius+=BACK;}
  else if(!on&&zoomed){const was=zoomed;zoomed=null;if(was.view===view){view.upperRadiusLimit=was.limit;if(Number.isFinite(was.radius))view.radius=Math.min(view.radius,was.radius);if(Number.isFinite(was.beta))view.beta=was.beta;}}
 }
 // ---- the witch as the player's body ----
 function play(name,time,loop){if(clip!==name||!loop&&time<motion.clipTime){clip=name;action++;}motion.clipTime=time;motion.loop=loop;motion.actionId='played-'+action;witch.animator?.transition?.(name,motion);}
 function walk(dt){
  const p=player()?.position,actor=witch?.actor;if(!p||!actor)return;
  const went=at?Math.hypot(p.x-at.x,p.z-at.z):0;at={x:p.x,z:p.z};const pace=dt>0&&went<2?went/dt:0,facing=party.body?.('elena')?.yaw??yaw,cast=party.cast??null;
  yaw=facing;actor.position.x=p.x;actor.position.z=p.z;actor.position.y=ground(p.x,p.z);if(actor.rotation)actor.rotation.y=yaw;
  // Turned as heavy a body turns, steps that keep to the ground, a hand that goes up and comes down (elena-motion.js).
  const acting=witch.acting;if(acting?.turn){acting.turn(dt);acting.tread(pace,OWN);
   const casts=!!(cast||party.gathering);if(casts){const spec=cast?.spec,to=cast?CAST.at+(cast.t-(spec?.at??cast.t))*CAST.rate/Math.max(.5,spec?.rate??1)+.18:CAST.at*.95;reach+=Math.max(-dt*2.6,Math.min(dt*6.4,to-reach));if(clip!=='cast'){clip='cast';action++;reach=Math.min(reach,.01);}
    motion.clipTime=Math.max(.001,Math.min(2.9,reach));motion.loop=false;motion.actionId='played-'+action;witch.animator.transition('cast',motion);}
   else{reach=0;const name=pace>.3?'walk':'idle';if(clip!==name){clip=name;action++;}motion.clipTime=0;motion.loop=true;motion.actionId='played-'+action;witch.animator.transition(name,motion);}
   witch.animator.update(dt);return;}
  clock+=dt;const length=name=>Math.max(.4,witch.brain?.durations?.[name]??witch.animator?.durations?.[name]??3);
  if(cast||party.gathering){const spec=cast?.spec,time=cast?Math.max(0,CAST.at+(cast.t-(spec?.at??cast.t))*CAST.rate/Math.max(.5,spec?.rate??1)):CAST.at*.72;play('cast',Math.min(length('cast')-.02,time),false);}
  else if(pace>.3)play('walk',(clock*Math.max(.7,Math.min(1.9,pace/GAIT)))%length('walk'),true);
  else play('idle',clock%length('idle'),true);
  witch.animator?.update?.(dt);
 }
 function wear(foe){
  if(!foe)return false;witch=foe;witch.played=true;foe.storyHold=walk;at=null;clip=null;clock=0;party.veiled=true;camera(true);phase='worn';return true;
 }
 function clear(){
  serial++;warming=null;phase=null;still(false);left=0;rival=null;party.veiled=false;camera(false);
  if(witch){witch.played=false;if(witch.storyHold===walk)witch.storyHold=null;}witch=null;
  const made=fight;fight=null;made?.dispose();
  for(const foe of [...(battle()?.elenaPool??[]),...(battle()?.mourningPool??[])])if(foe.active)foe.hide?.();
  const b=battle();if(b?.encounters?.some?.(foe=>foe.kind==='elena'))b.encounters=b.encounters.filter(foe=>foe.kind!=='elena');
 }
 // Until she kneels there she is nobody's foe: held where she is made (2026-12-24: she fought the player behind the dark, who died of it).
 const HELD=()=>{};
 function still(on){for(const foe of [...(battle()?.elenaPool??[]),...(battle()?.mourningPool??[]),...(battle()?.encounters??[])])if(foe?.kind==='elena'||foe?.phase)if(on){if(!foe.storyHold)foe.storyHold=HELD;}else if(foe.storyHold===HELD)foe.storyHold=null;}
 const spare=()=>{const combat=battle()?.combat;if(combat)combat.invulnerable=Math.max(combat.invulnerable??0,.5);};
 // Behind the dark: everything the cut needs, and the saint where the player stands. Resolves to whether it can be shown.
 async function begin(foe){
  try{return await bring(foe);}catch(error){console.warn('[MoonForest 0.4] the turn stopped',error);if(phase==='coming')phase=null;still(false);return false;}
 }
 async function bring(foe){
  if(phase)return false;phase='coming';rival=foe;spare();const ready=await within(warm(),25);const mine=serial;if(!ready||phase!=='coming'){if(phase==='coming')phase=null;return false;}
  const p=player()?.position,b=battle();if(!p||!b?.activateResident){phase=null;return false;}
  const came=await within(Promise.resolve(b.activateResident(player(),{reset:true,phase:1,home:{x:p.x,z:p.z}})).catch(()=>false),25);
  still(true);const saint=find(1);if(mine!==serial||phase!=='coming'||came===false||!saint){if(phase==='coming')phase=null;return false;}
  // Her last strength is gone: the cut begins with the next frame.
  still(false);saint.brain.hp=0;party.veiled=true;phase='cut';left=0;return true;
 }
 return {
  warm,begin,clear,
  get phase(){return phase;},get cutActive(){return phase==='cut';},get cameraFocus(){return phase==='cut'?fight?.cameraFocus??null:null;},get worn(){return phase==='worn';},get witch(){return witch;},
  // The witch without the cut (a record opened at the bout after it). Resolves to whether she came.
  async put(){
   if(phase==='worn')return true;if(phase)return false;phase='coming';const ready=await within(warm(),25),mine=serial,p=player()?.position,b=battle();
   const came=ready&&p&&b?.activateResident?await within(Promise.resolve(b.activateResident(player(),{reset:true,phase:2,home:{x:p.x,z:p.z}})).catch(()=>false),25):false;
   if(mine!==serial||phase!=='coming')return false;still(false);if(came!==false&&wear(find(2)))return true;phase=null;return false;
  },
  // Once per frame. Returns 'done' in the frame the cut is over (she is the witch now), 'lost' when it could not go on.
  update(dt,mapId){
   if(phase==='coming'||phase==='cut')spare();if(phase==='coming')still(true);
   if(!fight||phase!=='cut'&&phase!=='worn')return null;
   if(mapId!==MAP){clear();return null;}
   const was=fight.cutActive;fight.update(dt,{mapId,step:STEP,player:phase==='cut'?stand:player()});
   if(phase!=='cut')return null;
   if(fight.cutActive){left=0;return null;}
   const risen=find(2);if(risen&&(was||fight.stage===2)){wear(risen);return 'done';}
   // Not begun, or she never came: nobody waits in the dark for ever.
   if((left+=dt)>6){clear();return 'lost';}return null;
  },
  inspect:()=>({phase,witch:!!witch,cut:fight?.inspect?.().cut??null,stage:fight?.stage??0,clip}),
 };
}
