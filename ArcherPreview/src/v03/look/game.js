// The new look of the land in the running game (main.js): made with the world, put on behind the picture of an arrival, taken off before the next map replaces the ground, told every frame how the frames go.
// Everything it needs of the game comes in here; the parts themselves know nothing of main.js.
import {lookOn,landSeason,listen} from './options.js';
import {createLook} from './index.js';
import {finalPossible} from './sky-final.js';
import {begin,readAll,readBeside} from './wet-figures.js';
import {askCover} from './turns.js';
import {preparationCovered} from '../../boss-preparation.js';
import {createFoeSight} from './trees-foe.js';

// Behind the picture of a start or an arrival the land is worked out in longer pieces (turns.js).
askCover(preparationCovered);
// Where folds, hems and what lies under a cape are on a figure is read beside the game (wet-body-worker.js), for the wet cloth. (This file itself comes beside the start: canvas.js.)
if(typeof Worker==='function')readBeside(()=>new Worker(new URL('./wet-body-worker.js',import.meta.url),{type:'module'}));

export function installLook({world,engine,touch=false,edition=world.edition,focus=()=>null,tall=()=>1.7,foes=()=>null,onChange=null}){
 if(edition!=='moonforest-0.4'||!lookOn()||!finalPossible(engine))return null;
 let told=null,lay=0;   // what a told scene has said, and how deep snow lay before it
 const at={x:0,y:0,z:0},scene=world.scene,season=()=>{if(told?.season)return told.season;const storySeason=world.v03?.story?.scenarioSeason?.();if(storySeason)return storySeason;const own=landSeason();return own!=='auto'?own:world.v03?.story?.landSeason?.()??'spring';};
 // Whom she talks to: the game tells its own rule for crowns (tree-occlusion.js setPartner), the new one listens to the same word.
 const other={x:0,z:0},partner=()=>{const o=world.treeOcclusion;if(!o?.partner)return null;other.x=o.partnerX;other.z=o.partnerZ;return other;};
 // Whom she fights: no crown and no rock stands between him and the lens either.
 const sight=createFoeSight(),foe=()=>sight(foes(),focus(),world.v03?.chainFoe??null);
 const look=createLook({scene,engine,camera:world.camera,map:world,touch,season,tall,partner,foe,focus:()=>{const f=focus();if(f){at.x=f.x;at.y=f.y;at.z=f.z;}else{const t=world.camera.target;at.x=t.x;at.y=t.y-1.3;at.z=t.z;}return at;}});
 // The player turns the season or toggles a look option in settings: apply immediately (even while settings dialog pauses dt=0).
 const stop=listen(id=>{
  if(id==='season'&&here){
   look.turn(true);
   world.v03Remaster?.apply?.({instantWeather:true});
   look.ctx.light.snapFall?.();
   look.update(0);
  }else if(here){
   look.ctx.light.snapFall?.();
   look.update(0);
  }
  onChange?.();
 });
 let here=null,took=null;
 const api={
  look,get final(){return look.final;},
  // The first load of a page: long before the map stands, while its files are on the line and this thread mostly waits. arrive() takes over what is there (?fast-ahead=0 in main.js: everything only then, as before).
  ahead(){return look.ahead();},
  // The map stands (its models may still be coming in): parts are made, their files fetched, their programs built. Until a part can be drawn the land is as it was.
  arrive(){
   if(here===world.mapId)return;here=world.mapId;const from=performance.now();look.mapChanged();world.v03Remaster?.apply?.({instantWeather:true});look.ctx.light.snapFall?.();look.update(0);took={here,made:Math.round(performance.now()-from)};const mine=took;
   for(const row of look.parts)row.part.ready?.then?.(()=>{mine[row.name]=Math.round(performance.now()-from);});   // how long each part took to be there (inspect)
  },
  syncOptions(){
   if(!here)return;
   look.turn(true);
   world.v03Remaster?.apply?.({instantWeather:true});
   look.ctx.light.snapFall?.();
   look.update(0);
   onChange?.();
  },
  // The new land is ready to be seen, or so many milliseconds are over: the picture of a start or an arrival stays up that long at most. The old scenery is not there to stand in for it (sky-old.js).
  settled(most=2500){
   const waits=[];for(const row of look.parts)if(row.part.ready?.then)waits.push(row.part.ready);if(!waits.length)return Promise.resolve();
   return new Promise(done=>{const timer=setTimeout(done,most);void Promise.allSettled(waits).then(()=>{clearTimeout(timer);done();});});
  },
  // A told scene lays another season over the land while the picture is dark (stage-director.js): {season, lie, fall}: how deep snow lies and how thick it falls, 0..1. null takes it back, with its snow. All of it turns at once
  // (slow:true: in the open instead, days that pass: the crowns turn over in their own two and a half seconds, the snow comes and goes with them);
  // the promise is kept when the far trees of that season are in as well (fetched the first time it is winter, 1.1 MB), after `most` milliseconds in any case. With another scene's words in between only the last ones hold.
  async tell(words=null,most=6000){
   if(!lookOn())return false;const snow=look.ctx.light.snow;if(!told)lay=snow.lie;const at=words?.slow!==true;told=words;look.turn(at);snow.falls(words?.fall??0,at);if(!words)snow.lay(lay,true);else if(words.lie!==undefined)snow.lay(words.lie,at);
   // the crowns turn over in two and a half seconds of their own; here nobody sees it
   if(at)for(let i=0;i<30;i++)look.update(.1);
   const from=performance.now(),bare=look.ctx.season==='winter',far=()=>{for(const row of look.parts)if(row.name==='trees'){const stock=row.part.field?.stock;return !stock||stock.asked===undefined||stock.bare===bare;}return true;};
   while(!far()&&told===words&&performance.now()-from<most)await new Promise(r=>setTimeout(r,40));
   return far();
  },
  // A game is begun, loaded, or another chapter with another hero: nobody is wet from before (wet-figures.js).
  begin,
  // Finish pending wet-body vertex buffers behind a loading veil so figures never attach buffers mid-menu.
  readFigures:readAll,
  // Before the ground and the scenery of the map are taken away.
  leave(){here=null;told=null;look.clear();},
  update(dt){look.update(dt);},
  sample(gap,state){look.governor.sample(gap,state);},
  // The land in the picture is a kept one (kept-land.js): such pictures take less time and say nothing of what a walk will cost, so nobody who watches the pace learns from them (main.js).
  get resting(){return look.kept?.resting===true;},
  // quality: the player's picture quality ("battery" saves power). Automatic heat never degrades look quality.
  power(quality){look.governor.floor=quality==='battery'?6:0;},
  set samples(v){if(look.final)look.final.samples=v;},
  inspect:()=>({parts:look.cost(),took,step:look.governor.step,season:look.ctx.season,shade:!!look.ctx.shade?.ready,kept:look.kept?{on:look.kept.on,able:look.kept.able,way:look.kept.way,why:look.kept.why,...look.kept.counts}:null}),
  dispose(){stop();look.dispose();},
 };
 scene.onDisposeObservable.addOnce(()=>api.dispose());return api;
}
