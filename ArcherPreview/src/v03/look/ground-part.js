// L1's part of the new look: ground, road, grass, rocks (2026-12-30). One entry for all of them, because they share one site map, one set of painted grounds and one tone.
import {siteMaps,siteRows} from './ground-site.js';
import {groundArt,releaseGroundArt} from './ground-art.js';
import {createGroundCover,createGroundTone,freeSite,siteTextures} from './ground-cover.js';
import {createMeadow,meadowTile,tileSteps} from './ground-grass.js';
import {createStones} from './ground-stones.js';
import {createBloom} from './ground-bloom.js';
import {createClearings} from './ground-clear.js';
import {bedSteps} from './ground-flowers.js';
import {NOISE_SIZE} from './ground-art.js';
import {stampSteps,stoneSteps} from './ground-stones-place.js';
import {stoneTable} from './ground-stones-grow.js';
import {waterGround} from './water-ground.js';
import {VILLAGE_PLAINS_BOUNDARY as GATE} from '../../village-plains-boundary.js';
import {standsOf} from './ground-places.js';

// What the new ground takes the place of: the old meadow (nature-meadow.js, which rests by itself while map.lookMeadow is set) and the single modelled tufts. Hidden, not removed: back() shows them again.
function hideOld(scene,map){
 const hidden=new Set();let wait=0,known=-1;map.lookMeadow=true;
 const hide=mesh=>{if(mesh.isVisible&&!hidden.has(mesh)){hidden.add(mesh);mesh.isVisible=false;}};
 // The models come in over some seconds: looked for twice a second. New meshes of the scene are gone through only when there are some.
 const look=dt=>{
  if((wait-=dt)>0)return;wait=.5;
  if(scene.meshes.length!==known){known=scene.meshes.length;for(const mesh of scene.meshes)if(mesh.name.startsWith('v03-meadow-'))hide(mesh);}
  const list=map.villageRenderRecords;if(list)for(let i=0;i<list.length;i++){const r=list[i];if(r.placement?.asset==='grass-tuft')for(let k=0;k<r.meshes.length;k++)hide(r.meshes[k]);}
 };
 look(1);return {look,back(){map.lookMeadow=false;for(const mesh of hidden)if(!mesh.isDisposed())mesh.isVisible=true;hidden.clear();}};
}
// From the village's gate one sees the plains: a piece of their ground, turned and shifted against the village (village-plains-boundary.js). It wears the same new ground, with the roads of the plains on it. In the
// game that piece is an instance: what is dressed is the mesh it is taken from.
export const gateLay=()=>{const c=Math.cos(GATE.yaw),s=Math.sin(GATE.yaw),{villagePortal:v,plainsPortal:p}=GATE;return [c,s,p.x-c*v.x-s*v.z,p.z+s*v.x-c*v.z];};
export const vistaMeshes=scene=>[...new Set(scene.meshes.filter(mesh=>mesh.metadata?.villageOutskirtsGround===true&&mesh.getTotalVertices()>0).map(mesh=>mesh.sourceMesh??mesh))];
export function createGround(ctx){
 const {scene,map,options}=ctx;if(!siteMaps.includes(map.mapId)||!(scene.getEngine().webGLVersion>=2))return null;
 let gone=false,round=0,laid=null,cover=null,site=null,meadow=null,rocks=null,bloom=null,away=null,siteMs=0;const art=groundArt({scene,asset:ctx.asset}),tone=createGroundTone(ctx),water=waterGround(ctx),clear=createClearings(ctx);
 ctx.groundWearsWater=true;   // L4's stand-in for today's ground stays away (water-ground.js)
 // Everything at once: the new ground, meadow, flowers and rocks for the old ones, or the other way round. No frame shows half of it.
 let whole=false,worn=true;
 function wear(on){worn=on;if(!whole||gone)return;cover.show(on);if(on)away??=hideOld(scene,map);else{away?.back();away=null;}rocks.show(on);meadow.show(on);bloom?.show(on);vista?.cover?.show(on);}
 // The piece of the plains comes with the village's models, some time after the map: looked for now and then.
 let vista=null,ask=0,hushed=false;
 // Everything that has to be worked out once is worked out in pieces of a few milliseconds; until it is there the land stays as it was. Nothing of it is waited for by a frame.
 async function slowly(rows,mine){
  for(;;){const from=performance.now();let row;do{row=rows.next();if(row.done){siteMs+=performance.now()-from;return left(mine)?null:row.value;}}while(performance.now()-from<4);siteMs+=performance.now()-from;await new Promise(r=>setTimeout(r,0));if(left(mine))return null;}
 }
 const left=mine=>gone||mine!==round,turn=async mine=>{await new Promise(r=>setTimeout(r,0));return left(mine);};
 async function openGate(){
  const meshes=vistaMeshes(scene),mine=round;if(!meshes.length)return;const own=vista={site:null,cover:null,meshes};
  const plan=await slowly(siteRows({id:'great-plains',only:'way'}),mine);if(!plan||vista!==own)return;own.site=siteTextures(plan,scene);
  own.cover=createGroundCover({scene,map,art,site:own.site,tone,light:ctx.light,water,meshes,lay:gateLay(),name:'look-ground-vista'});await own.cover.ready;if(vista===own&&!gone)own.cover.show(worn);
 }
 const shutGate=()=>{vista?.cover?.dispose();freeSite(vista?.site);vista=null;};
 // Works out what stands where and makes the new land of it.
 async function make(mine){
  laid=map.placementOverlay??null;const placements=standsOf(map),plan=await slowly(siteRows({id:map.mapId,terrain:map.terrain,placements}),mine);if(!plan)return;
  const stones=await slowly(stoneSteps({placements,terrain:map.terrain,site:plan,kin:map.mapId==='monster-forest'?.5:0}),mine);if(!stones)return;
  const forms=await slowly(stoneTable(),mine);if(!forms)return;await slowly(stampSteps(plan,stones,forms),mine);if(left(mine))return;const table=await slowly(tileSteps(plan,map.terrain),mine);if(!table)return;const tile=await slowly(meadowTile(ctx.touch),mine);if(!tile)return;
  await art.promise;if(left(mine))return;if(!art.ready)throw new Error('its painted grounds did not come');
  const beds=await slowly(bedSteps({noise:art.noiseData,n:NOISE_SIZE,site:plan}),mine);if(!beds)return;
  // One thing after the other on its way to the graphics card, a frame between them.
  const with_={...ctx,art,site:plan,tone,clear};site=siteTextures(plan,scene);if(await turn(mine))return;
  meadow=createMeadow({...with_,table,tile});if(await turn(mine))return;bloom=createBloom({...with_,beds,hero:meadow.hero,law:meadow.law});if(await turn(mine))return;rocks=createStones({...with_,stones,table:forms});if(await turn(mine))return;
  // The ground's material last: the engine draws solid things in the order in which their materials were made. The ground is the dearest to paint, grass the cheapest: what blades and stones hide is never painted.
  cover=createGroundCover({scene,map,art,site,tone,light:ctx.light,water});
  const [painted]=await Promise.all([cover.ready,meadow.waiting,bloom?.waiting,rocks.waiting]);if(left(mine))return;if(!painted)throw new Error('its program could not be built');whole=true;wear(worn);
 }
 // Takes down what make() has made, and what it is making just now.
 function strip(){
  round++;const on=worn;if(whole)wear(false);worn=on;whole=false;away?.back();away=null;shutGate();rocks?.dispose();bloom?.dispose();meadow?.dispose();cover?.dispose();freeSite(site);cover=site=meadow=bloom=rocks=null;
 }
 // Fulfilled when the new ground can be drawn. Should it not come about (a file, a program), then when the old one stands there after all: the game no longer fetches that by itself (village-ground.js, nature-meadow.js).
 const start=()=>{const mine=++round;return make(mine).catch(async error=>{console.warn('[MoonForest look] ground',error);if(left(mine))return;strip();laid=map.placementOverlay??null;try{await map.oldGround?.();map.oldMeadow?.();}catch(again){console.warn('[MoonForest look] the old ground',again);}});};
 let ready=start();
 return {
  get ready(){return ready;},tone,art,get site(){return site;},get rocks(){return rocks;},get meadow(){return meadow;},get bloom(){return bloom;},get vista(){return vista?.cover??null;},clear,
  // the whole look off and on again while one stands there (index.js)
  show:wear,
  // the story turns the season (chapter 2, E28)
  season(name){tone.season(name);bloom?.season(name);},
  update(dt){
   if(gone||!worn)return;tone.update(dt);
   // The author has moved something in his editor (or his own places came after the map): the land is laid once more round it.
   if(whole&&(map.placementOverlay??null)!==laid){strip();ready=start();}if(!whole)return;
   // Elena's domain puts the whole world away (elena-domain.js): grass and stones keep out of it, too.
   const domain=map.elenaDomainActive===true;if(domain!==hushed){hushed=domain;meadow.rest();bloom?.rest();rocks.rest();}if(domain)return;
   clear.update(dt);meadow.update(dt);bloom?.update(dt);rocks.update(dt);away?.look(dt);
   if(map.mapId==='village'&&(ask-=dt)<=0){ask=1;if(vista?.meshes.some(mesh=>mesh.isDisposed()))shutGate();if(!vista)openGate().catch(error=>console.warn('[MoonForest look] the plains before the gate',error));}
  },
  cost(){const m=meadow?.cost(),r=rocks?.cost(),b=bloom?.cost();return {draws:(m?.draws??0)+(r?.draws??0)+(b?.draws??0),triangles:(m?.triangles??0)+(r?.triangles??0)+(b?.triangles??0),grass:m,rocks:r,flowers:b,textureMB:+(((art.bytes??0)+(site?.bytes??0)+(r?.bytes??0))/1048576).toFixed(1),siteMs:Math.round(siteMs),shown:!!cover?.shown};},
  dispose(){if(gone)return;strip();gone=true;clear.dispose();water.release();if(!options.lookOn())releaseGroundArt(scene);},
 };
}
