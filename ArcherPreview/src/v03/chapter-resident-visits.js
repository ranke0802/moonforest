import {createWaveRaid} from './defense-waves.js';
import {createVillageGate} from './village-gate.js';

// The plains have their beasts from elsewhere (authored-monster-runtime.js): of a visit there is only the raid the story may send.
const supported=new Set(['monster-forest','witch-cave','village','great-plains']);
const TOLD=Object.freeze({told:true});
const RETRIES=3,RETRY_SECONDS=5;

// Each import and its scene objects belong to exactly one visit. Starting a
// new game, returning to title or changing map invalidates outstanding work.
export function createChapterResidentVisits({world,battle,getPlayer,onDefeat,playSound,
  petsEnabled=new URLSearchParams(globalThis.location?.search).get('pets')!=='0',
  loadVillage=()=>import('./village-pets.js'),
  campsEnabled=new URLSearchParams(globalThis.location?.search).get('chapterCamps')!=='0',
  loadCamp=()=>Promise.all([import('./chapter-wildlife.js'),import('./chapter-enemy-encounter.js')]),
  loadBeasts=()=>import('./corrupted-beasts.js'),loadWild=()=>import('./wild-beasts.js'),onError=console.warn}) {
  let map=null, generation=0, actors=null, preparing=null, disposed=false, raid=null, gate=null;
  // A visit whose residents failed to load (a module or model that did not arrive) tries
  // again a few times instead of staying empty for the rest of the visit (2026-11-27).
  let loading=false, failedAt=-1, failures=0, clock=0, lastError=null;
  function leave(){
    generation++;map=null;preparing=null;loading=false;failedAt=-1;actors?.dispose();actors=null;raid?.dispose();raid=null;gate?.dispose();gate=null;
  }
  function enter(next,again=false){
    if(!supported.has(next)||disposed){if(map)leave();return;}
    if(map===next)return preparing;
    leave();map=next;if(!again)failures=0;if(next==='great-plains')return null;
    const token=generation;loading=true;
    if(next==='village')gate=createVillageGate(world,{getPlayer,battle,raid:()=>raid,sound:(cue,options)=>playSound?.(cue,options),told:()=>world.v03?.director?.active===true});
    const current=()=>!disposed&&generation===token&&world.mapId===next&&!world.scene.isDisposed;
    preparing=(async()=>{
      if(next==='village'){
        if(!petsEnabled)return;
        const {createVillagePets}=await loadVillage();
        if(current())actors=createVillagePets(world);
      }else{
        if(!campsEnabled)return;
        const [camp,enemies]=await loadCamp();
        if(!current())return;
        const beasts=next==='witch-cave'?await loadBeasts():null;
        if(current())actors=camp.createChapterWildlife({world,battle,getPlayer,onDefeat,makeEnemies:enemies.createChapterEnemyFactory,
          makeBeasts:beasts?.createCorruptedBeastFactory,onError});
      }
      if(current()&&actors?.prepare)await actors.prepare();
      const player=current()&&actors&&getPlayer();
      if(player)await actors.update(0,player.position);
    })().catch(error=>{if(current()){failures++;failedAt=clock;lastError=String(error?.message??error).slice(0,160);onError('[MoonForest] residents of '+next,error);}})
      .finally(()=>{if(generation===token)loading=false;});
    return preparing;
  }
  // Jeffrey's defense errand (defense-waves.js) and chapter 2's fights (party/chapter-stage.js): this visit's raid, made on first use.
  function raidFor(){
    if(disposed||!map||world.mapId!==map)return null;
    return raid??=createWaveRaid({world,battle,getPlayer,onDefeat,onError,loadBeasts,loadWild,loadEnemies:()=>loadCamp().then(([,enemies])=>enemies)});
  }
  // Diagnostics for the frame recording (main.js probe): what this visit's residents are doing.
  function inspect(){return map?{map,loading,ready:!!actors,failures,lastError,...(actors?.inspect?.()??{})}:null;}
  return {enter,leave,inspect,raid:raidFor,get gate(){return gate;},rest:on=>actors?.rest?.(on),summonWitchDead:(...args)=>actors?.summonWitchDead?.(...args),update(dt,playing,paused=false,told=false){
    if(!playing){if(map)leave();return;}
    // A told picture: what lives here is not begun anew and nobody comes, but the animals of the village are not to stand like stuffed ones.
    if(paused){if(told&&map==='village'&&world.mapId===map&&actors){const player=getPlayer();if(player)actors.update(dt,player.position,TOLD);}return;}
    clock+=dt;
    if(world.mapId!==map){if(map||supported.has(world.mapId))enter(world.mapId);return;}
    if(!actors&&!loading&&failedAt>=0&&failures<=RETRIES&&clock-failedAt>=RETRY_SECONDS){const next=map;leave();enter(next,true);return;}
    if(actors){const player=getPlayer();if(player)actors.update(dt,player.position);}
    raid?.update(dt);gate?.update(dt);
  },dispose(){disposed=true;leave();}};
}
