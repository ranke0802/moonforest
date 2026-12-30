// The new look of the land in the running game (main.js): made with the world, put on behind the picture of an arrival, taken off before the next map replaces the ground, told every frame how the frames go.
// Everything it needs of the game comes in here; the parts themselves know nothing of main.js.
import {setupLook,lookOn} from './options.js';
import {createLook} from './index.js';
import {finalPossible} from './sky-final.js';
import {wearWet} from './wet-shade.js';
import {begin} from './wet-figures.js';

// Before the engine is made: reads the switches, and says whether the last pass will carry the smoothing of edges, so that the canvas is made without its own (one resolve a frame, as before).
export function lookCanvas({edition,storage=null}={}){
 if(edition!=='moonforest-0.4')return false;setupLook({store:storage});const wanted=lookOn()&&typeof globalThis.WebGL2RenderingContext==='function';
 // before the first figure is loaded: his paint can get wet (wet-shade.js)
 wearWet(wanted);return wanted;
}
export function installLook({world,engine,touch=false,edition=world.edition,focus=()=>null,tall=()=>1.7}){
 if(edition!=='moonforest-0.4'||!lookOn()||!finalPossible(engine))return null;
 const at={x:0,y:0,z:0},scene=world.scene,season=()=>world.v03?.story?.landSeason?.()??'spring';
 // Whom she talks to: the game tells its own rule for crowns (tree-occlusion.js setPartner), the new one listens to the same word.
 const other={x:0,z:0},partner=()=>{const o=world.treeOcclusion;if(!o?.partner)return null;other.x=o.partnerX;other.z=o.partnerZ;return other;};
 const look=createLook({scene,engine,camera:world.camera,map:world,touch,season,tall,partner,focus:()=>{const f=focus();if(f){at.x=f.x;at.y=f.y;at.z=f.z;}else{const t=world.camera.target;at.x=t.x;at.y=t.y-1.3;at.z=t.z;}return at;}});
 let here=null,took=null;
 const api={
  look,get final(){return look.final;},
  // The map stands (its models may still be coming in): parts are made, their files fetched, their programs built. Until a part can be drawn the land is as it was.
  arrive(){
   if(here===world.mapId)return;here=world.mapId;const from=performance.now();look.mapChanged();took={here,made:Math.round(performance.now()-from)};const mine=took;
   for(const row of look.parts)row.part.ready?.then?.(()=>{mine[row.name]=Math.round(performance.now()-from);});   // how long each part took to be there (inspect)
  },
  // The new land is ready to be seen, or so many milliseconds are over: the picture of a start or an arrival stays up that long at most. The old scenery is not there to stand in for it (sky-old.js).
  settled(most=2500){
   const waits=[];for(const row of look.parts)if(row.part.ready?.then)waits.push(row.part.ready);if(!waits.length)return Promise.resolve();
   return new Promise(done=>{const timer=setTimeout(done,most);void Promise.allSettled(waits).then(()=>{clearTimeout(timer);done();});});
  },
  // A game is begun, loaded, or another chapter with another hero: nobody is wet from before (wet-figures.js).
  begin,
  // Before the ground and the scenery of the map are taken away.
  leave(){here=null;look.clear();},
  update(dt){look.update(dt);},
  sample(gap,state){look.governor.sample(gap,state);},
  // quality: the player's picture quality ("battery" saves power). heat: 0 cool, 1 warm, 2 hot or held cool (thermal-guard.js).
  power(quality,heat=0){look.governor.floor=Math.max(quality==='battery'?6:0,heat>=2?6:heat===1?3:0);},
  set samples(v){if(look.final)look.final.samples=v;},
  inspect:()=>({parts:look.cost(),took,step:look.governor.step,season:look.ctx.season,shade:!!look.ctx.shade?.ready}),
  dispose(){look.dispose();},
 };
 scene.onDisposeObservable.addOnce(()=>api.dispose());return api;
}
