import {createWaveRaid} from './defense-waves.js';
import {createVillageGate} from './village-gate.js';
import {createPetBonds} from './pet-bond.js';

// The plains have their beasts from elsewhere (authored-monster-runtime.js): of a visit there is only the raid the story may send.
const supported=new Set(['monster-forest','witch-cave','village','great-plains']);
const TOLD=Object.freeze({told:true}),PICTURE=Object.freeze({told:true,pictured:true}),SEEN=Object.freeze({told:true,pictured:false}),PAUSED=Object.freeze({paused:true}),GOES_ON=Object.freeze({paused:false});
// Where the animals that are fond of her go along (user 2026-12-29): out of the village onto the plains and into the forest. Not into the cave.
const ABROAD=new Set(['great-plains','monster-forest']);
const RETRIES=3,RETRY_SECONDS=5;

// Each import and its scene objects belong to exactly one visit. Starting a
// new game, returning to title or changing map invalidates outstanding work.
export function createChapterResidentVisits({world,battle,getPlayer,onDefeat,playSound,
  petsEnabled=new URLSearchParams(globalThis.location?.search).get('pets')!=='0',
  loadVillage=()=>import('./village-pets.js'),
  // storage: where the record keeps how fond they are; pets: what a hand on them needs of the game (pet-meeting.js). Without a storage they only live in the village, as they did.
  storage=null,petHands=null,loadMeeting=()=>Promise.all([import('./pet-meeting.js'),import('./pet-plates.js')]),
  campsEnabled=new URLSearchParams(globalThis.location?.search).get('chapterCamps')!=='0',
  loadCamp=()=>Promise.all([import('./chapter-wildlife.js'),import('./chapter-enemy-encounter.js')]),
  loadBeasts=()=>import('./corrupted-beasts.js'),loadWild=()=>import('./wild-beasts.js'),onError=console.warn}) {
  let map=null, generation=0, actors=null, preparing=null, disposed=false, raid=null, gate=null;
  // A visit whose residents failed to load (a module or model that did not arrive) tries
  // again a few times instead of staying empty for the rest of the visit (2026-11-27).
  const bonds=storage?createPetBonds({storage}):null;let meeting=null,abroad=null,meetingJob=null;
  // Those that go along on a map that is not theirs, and the hand on any of them.
  async function meetPets(host,current){
    if(!bonds||!petHands||!host)return;
    if(!meeting){
      meetingJob??=loadMeeting().then(([made,plates])=>{if(!disposed&&!world.scene.isDisposed)meeting=made.createPetMeeting({world,bonds,api:petHands,plates:globalThis.document?plates.createPetPlates({doc:globalThis.document}):null});}).catch(error=>{meetingJob=null;onError('[MoonForest 0.4] pets',error);});
      await meetingJob;
    }
    if(current())meeting?.attach(host);
  }
  async function takeAlong(current){
    bonds?.sync();if(!petsEnabled||!bonds?.anyone||!ABROAD.has(world.mapId))return;const {createVillagePets}=await loadVillage();if(!current())return;
    abroad=createVillagePets(world,{bonds,battle,outside:true});await abroad.prepare?.();if(current())await meetPets(abroad,current);
  }
  let loading=false, failedAt=-1, failures=0, clock=0, lastError=null;
  function leave(){
    meeting?.detach();abroad?.dispose();abroad=null;
    generation++;map=null;preparing=null;loading=false;failedAt=-1;actors?.dispose();actors=null;raid?.dispose();raid=null;gate?.dispose();gate=null;
  }
  function enter(next,again=false){
    if(!supported.has(next)||disposed){if(map)leave();return;}
    if(map===next)return preparing;
    leave();map=next;if(!again)failures=0;
    const token=generation;if(next==='great-plains'){if(!bonds)return null;bonds.sync();return bonds.anyone&&petsEnabled?takeAlong(()=>!disposed&&generation===token&&world.mapId===next&&!world.scene.isDisposed).catch(error=>onError('[MoonForest 0.4] pets',error)):null;}
    loading=true;
    if(next==='village')gate=createVillageGate(world,{getPlayer,battle,raid:()=>raid,sound:(cue,options)=>playSound?.(cue,options),told:()=>world.v03?.director?.active===true});
    const current=()=>!disposed&&generation===token&&world.mapId===next&&!world.scene.isDisposed;
    preparing=(async()=>{
      if(next==='village'){
        if(!petsEnabled)return;
        const {createVillagePets}=await loadVillage();
        if(current())actors=bonds?createVillagePets(world,{bonds,battle}):createVillagePets(world);
      }else{
        if(!campsEnabled)return;
        const [camp,enemies]=await loadCamp();
        if(!current())return;
        const beasts=next==='witch-cave'?await loadBeasts():null;
        if(current())actors=camp.createChapterWildlife({world,battle,getPlayer,onDefeat,makeEnemies:enemies.createChapterEnemyFactory,
          makeBeasts:beasts?.createCorruptedBeastFactory,onError});
      }
      if(current()&&actors?.prepare)await actors.prepare();
      if(current())await (next==='village'?meetPets(actors,current):takeAlong(current));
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
  return {enter,leave,inspect,get pets(){return meeting;},raid:raidFor,get gate(){return gate;},rest:on=>actors?.rest?.(on),quiet:ids=>actors?.quiet?.(ids)===true,/* a body for a told picture (chapter-wildlife.js figure); null where nobody of the kind lives */figure:async(kind,how)=>{if(preparing)await preparing;return actors?.figure?.(kind,how)??null;},summonWitchDead:(...args)=>actors?.summonWitchDead?.(...args),update(dt,playing,paused=false,told=false){
    if(!playing){if(map)leave();return;}
    // A told picture: what lives here is not begun anew and nobody comes, but the animals of the village are not to stand like stuffed ones.
    if(paused){
      const player=getPlayer(),host=map==='village'?actors:abroad;
      if(player&&host&&world.mapId===map&&bonds){const seen=told&&world.v03?.story?.pictured!==true;if(told)host.update(dt,player.position,seen?SEEN:PICTURE);else host.hideFollowers?.();meeting?.update(dt,PAUSED);}
      else if(told&&map==='village'&&world.mapId===map&&actors&&player)actors.update(dt,player.position,TOLD);
      // The gate stands whole in a told picture, open or shut: what a fight before it had thinned out for the player's eye stayed gone (user 2026-12-30: "컷씬에서 마을 목책 성문이 안보임").
      if(told&&world.mapId===map)gate?.update(dt);
      return;
    }
    clock+=dt;
    if(world.mapId!==map){if(map||supported.has(world.mapId))enter(world.mapId);return;}
    if(!actors&&!loading&&failedAt>=0&&failures<=RETRIES&&clock-failedAt>=RETRY_SECONDS){const next=map;leave();enter(next,true);return;}
    if(actors){const player=getPlayer();if(player){if(bonds&&map==='village')actors.update(dt,player.position,world.v03?.story?.pictured===true?PICTURE:undefined);else actors.update(dt,player.position);}}
    if(abroad){const player=getPlayer();if(player)abroad.update(dt,player.position,world.v03?.story?.pictured===true?PICTURE:undefined);}
    if(bonds)meeting?.update(dt,GOES_ON);
    raid?.update(dt);gate?.update(dt);
  },dispose(){disposed=true;leave();meeting?.dispose();meeting=null;}};
}
