// L1's part of the new look: ground, road, grass, rocks (2026-12-30). One entry for all of them, because they share one site map, one set of painted grounds and one tone.
import {siteMaps,siteRows,trodden} from './ground-site.js';
import {groundArt,releaseGroundArt} from './ground-art.js';
import {KNOWS,askGround,createGroundCover,createGroundTone,freeSite,knowsFirst,printsBuilt,siteTextures} from './ground-cover.js';
import {createMeadow,meadowTile,tileSteps} from './ground-grass.js';
import {createStones} from './ground-stones.js';
import {createBloom} from './ground-bloom.js';
import {createClearings} from './ground-clear.js';
import {bedSteps} from './ground-flowers.js';
import {NOISE_SIZE} from './ground-art.js';
import {formBoxes,outlines,stampSteps,stoneSteps} from './ground-stones-place.js';
import {stoneTable} from './ground-stones-grow.js';
import {greatSteps,halfSteps} from './ground-rocks.js';
import {waterGround} from './water-ground.js';
import {traceGround} from './trace-glsl.js';
import {standsOf} from './ground-places.js';
import {VISTA,vistaField,vistaStands,vistaTerrain} from './ground-vista.js';
import {vistaNetReady} from '../village-plains-vista.js';
import {pieceNow,turn as nextTurn} from './turns.js';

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
// From the village's gate one sees the plains: a piece of their ground (village-plains-vista.js). It wears the same new ground and the same meadow, from a map of its own (ground-vista.js). In the game that piece is an
// instance (static-map-instances.js): it bears no mark itself, and the mesh it is taken from, which bears it and is dressed, is not in the scene's list.
export function vistaMeshes(scene){const found=new Set();for(const mesh of scene.meshes){const from=mesh.sourceMesh??mesh;if(from.metadata?.villageOutskirtsGround===true&&from.getTotalVertices()>0)found.add(from);}return [...found];}
/** While the map's own files are still on their way (index.js ahead(), the first load): the painted grounds and the great rocks are asked for, and the ground's program, the dearest of the game (ground-cover.js askGround).
 *  Nothing is put on. Water and tracks are the same ones the part takes when it comes (they are shared by map, and worked out once): free() lets go of them, after it had its turn. */
// Whether snow lies, falls or is to come: then the ground's program has to know of it (ground-cover.js know()).
const snowy=ctx=>{const s=ctx.light?.snow;return ctx.season==='winter'||!!s&&(s.lie>0||s.fall>0||s.asked>0||s.winter>0);};
export function aheadGround(ctx){
 const {scene,map}=ctx;if(!siteMaps.includes(map.mapId)||!(scene.getEngine().webGLVersion>=2))return null;
 groundArt({scene,asset:ctx.asset});const tone=createGroundTone(ctx),water=waterGround(ctx),trace=traceGround(ctx);
 return {done:askGround({scene,map,tone,light:ctx.light,water,trace,knows:knowsFirst(snowy(ctx))}),free(){tone.table?.dispose();water.release();trace.release();}};
}
/** seconds the land has been shown before the program with the prints is asked for: a phone builds one program after the other, and until then all others are waited for (first-load, 2026-12-30) */
export const PRINTS_AFTER=5;
export function createGround(ctx){
 const {scene,map,options}=ctx;if(!siteMaps.includes(map.mapId)||!(scene.getEngine().webGLVersion>=2))return null;
 let gone=false,round=0,laid=null,laidSig='',rebuilding=false,cover=null,site=null,meadow=null,rocks=null,bloom=null,away=null,siteMs=0;const art=groundArt({scene,asset:ctx.asset}),tone=createGroundTone(ctx),water=waterGround(ctx),trace=traceGround(ctx),clear=createClearings(ctx);
 const overlaySig=o=>!o?'':JSON.stringify({r:o.removedBaseIds??[],i:(o.instances??[]).map(x=>[x.instanceId,x.assetId,x.sourceInstanceId??'',x.transform?.position,x.transform?.scale,x.attachment?.offset??0])});
 ctx.groundWearsWater=true;   // L4's stand-in for today's ground stays away (water-ground.js)
 // Everything at once: the new ground, meadow, flowers and rocks for the old ones, or the other way round. No frame shows half of it.
 let whole=false,worn=true;
 function wear(on){worn=on;if(!whole||gone)return;cover.show(on);if(on)away??=hideOld(scene,map);else{away?.back();away=null;}rocks.show(on);meadow.show(on);bloom?.show(on);if(vista?.shown){vista.cover.show(on);vista.meadow?.show(on);}}
 // The piece of the plains comes with the village's models, some time after the map: looked for every few frames.
 let vista=null,ask=0,seen=-1,hushed=false,printsIn=PRINTS_AFTER;   // ask, printsIn: seconds
 // Everything that has to be worked out once is worked out in pieces of a few milliseconds; until it is there the land stays as it was. Nothing of it is waited for by a frame.
 async function slowly(rows,mine){
  for(;;){const from=performance.now(),most=pieceNow();let row;do{row=rows.next();if(row.done){siteMs+=performance.now()-from;return left(mine)?null:row.value;}}while(performance.now()-from<most);siteMs+=performance.now()-from;await nextTurn();if(left(mine))return null;}
 }
 const left=mine=>gone||mine!==round,turn=async mine=>{await nextTurn();return left(mine);};
 async function openGate(){
  const meshes=vistaMeshes(scene),mine=round;if(vista||!meshes.length)return;const own=vista={site:null,cover:null,meadow:null,meshes},stale=()=>vista!==own||left(mine);
  const ground=await slowly(vistaTerrain(),mine);if(!ground||stale())return;const plan=await slowly(siteRows({id:'village-vista',terrain:ground,placements:vistaStands(standsOf(map)),field:vistaField()}),mine);if(!plan||stale())return;plan.from=[VISTA.x,VISTA.z,0,0];own.site=siteTextures(plan,scene);
  // the blades stand on the net that is drawn; without it (its file did not come) only the ground is painted
  const table=vistaNetReady()?await slowly(tileSteps(plan,ground),mine):null,tile=table&&await slowly(meadowTile(ctx.touch),mine);if(stale())return;
  if(tile)own.meadow=createMeadow({...ctx,art,site:plan,tone,clear,trace,table,tile});own.cover=createGroundCover({scene,map,art,site:own.site,tone,light:ctx.light,water,trace,meshes,name:'look-ground-vista',knows:knowsFirst(snowy(ctx))});
  await Promise.all([own.cover.ready,own.meadow?.waiting]);if(stale())return;await own.cover.build();if(!stale()){own.shown=true;own.cover.show(worn);if(!worn||hushed)own.meadow?.show(false);}
 }
 const shutGate=()=>{seen=-1;vista?.meadow?.dispose();vista?.cover?.dispose();freeSite(vista?.site);vista=null;};
 // Works out what stands where and makes the new land of it.
 // Keeps the previous ground visible until the replacement shaders/meshes are fully compiled, then swaps atomically (zero legacy-ground flash).
 async function make(mine){
  const targetOverlay=map.placementOverlay??null,targetSig=overlaySig(targetOverlay);
  laid=targetOverlay;laidSig=targetSig;
  const placements=standsOf(map),plan=await slowly(siteRows({id:map.mapId,terrain:map.terrain,placements}),mine);if(!plan)return;
  const file=await art.rocks;if(left(mine))return;let great=null;try{great=file&&await slowly(greatSteps(file),mine);}catch(error){console.warn('[MoonForest look] the great rocks',error);}if(left(mine))return;
  const stones=await slowly(stoneSteps({placements,terrain:map.terrain,site:plan,kin:map.mapId==='monster-forest'?.5:0,great:great?.length??0}),mine);if(!stones)return;
  // the forms are the same on every map: worked out once, kept with the painted grounds
  let forms=art.forms;if(!forms){forms=await slowly(stoneTable(2048,great),mine);if(!forms)return;forms.rims=outlines(forms);forms.boxes=formBoxes(forms);forms.half=await slowly(halfSteps(forms.data),mine);if(!forms.half)return;forms.data=null;art.forms=forms;}
  await slowly(stampSteps(plan,stones,forms),mine);if(left(mine))return;const table=await slowly(tileSteps(plan,map.terrain),mine);if(!table)return;const tile=await slowly(meadowTile(ctx.touch),mine);if(!tile)return;
  await art.promise;if(left(mine))return;if(!art.ready)throw new Error('its painted grounds did not come');
  const beds=await slowly(bedSteps({noise:art.noiseData,n:NOISE_SIZE,site:plan}),mine);if(!beds)return;
  // Build replacement assets into locals so any currently worn ground stays rendered until compilation finishes.
  let nSite=null,nMeadow=null,nBloom=null,nRocks=null,nCover=null;
  const dropNext=()=>{nRocks?.dispose();nBloom?.dispose();nMeadow?.dispose();nCover?.dispose();freeSite(nSite);};
  try{
   const with_={...ctx,art,site:plan,tone,clear,trace};nSite=siteTextures(plan,scene);if(await turn(mine)){dropNext();return;}
   nMeadow=createMeadow({...with_,table,tile});nMeadow.show(false);if(await turn(mine)){dropNext();return;}
   nBloom=createBloom({...with_,beds,hero:nMeadow.hero,law:nMeadow.law});nBloom?.show(false);if(await turn(mine)){dropNext();return;}
   nRocks=createStones({...with_,stones,table:forms});nRocks.show(false);if(await turn(mine)){dropNext();return;}
   nCover=createGroundCover({scene,map,art,site:nSite,tone,light:ctx.light,water,trace,knows:knowsFirst(snowy(ctx))});
   await Promise.all([nCover.ready,nMeadow.waiting,nBloom?.waiting,nRocks.waiting]);if(left(mine)){dropNext();return;}
   const painted=await nCover.build();if(left(mine)){dropNext();return;}
   if(!painted)throw new Error('its program could not be built');
  }catch(err){dropNext();throw err;}
  // Atomic swap: dispose previous bundle and immediately wear the newly compiled one in the same frame.
  const oldCover=cover,oldMeadow=meadow,oldBloom=bloom,oldRocks=rocks,oldSite=site;
  shutGate();
  site=nSite;meadow=nMeadow;bloom=nBloom;rocks=nRocks;cover=nCover;
  printsIn=printsBuilt(scene.getEngine())?0:PRINTS_AFTER;
  whole=true;wear(worn);
  if(oldCover&&oldCover!==cover)oldCover.dispose();
  oldRocks?.dispose();oldBloom?.dispose();oldMeadow?.dispose();freeSite(oldSite);
  ctx.trodden=(x,z)=>trodden(plan,x,z);   // whoever lets something fall asks where the ground is bare (wet dots of drops: figures-index.js)
 }
 // Takes down what make() has made, and what it is making just now.
 function strip(){
  round++;rebuilding=false;ctx.trodden=null;const on=worn;if(whole)wear(false);worn=on;whole=false;away?.back();away=null;shutGate();rocks?.dispose();bloom?.dispose();meadow?.dispose();cover?.dispose();freeSite(site);cover=site=meadow=bloom=rocks=null;
 }
 // Fulfilled when the new ground can be drawn. Should it not come about (a file, a program), then when the old one stands there after all: the game no longer fetches that by itself (village-ground.js, nature-meadow.js).
 // The land beyond the gate belongs to the arrival too, if it is there by then: one plain colour stands for it until its own ground can be drawn (village-plains-outskirts-ground.js).
 const beyond=()=>openGate().catch(error=>console.warn('[MoonForest look] the plains before the gate',error));
 const start=()=>{const mine=++round;rebuilding=true;return make(mine).then(()=>{if(!left(mine)){rebuilding=false;if(map.mapId==='village'&&whole)return beyond();}}).catch(async error=>{if(!left(mine))rebuilding=false;console.warn('[MoonForest look] ground',error);if(left(mine))return;strip();laid=map.placementOverlay??null;laidSig=overlaySig(laid);try{await map.oldGround?.();map.oldMeadow?.();}catch(again){console.warn('[MoonForest look] the old ground',again);}});};
 let ready=start();
 // What of it is in the picture is asked when the frame is drawn: the game tells the look the time before it moves the camera (main.js), and where a told scene cuts from one place to another the first picture of the new place would have
 // the squares of the old one, that is a bare field.
 const sight=scene.onBeforeRenderObservable.add(()=>{if(!whole||!worn||gone||hushed)return;cover.lay();meadow.lay();if(vista?.shown)vista.meadow?.lay();bloom?.lay();rocks.lay();});
 return {
  get ready(){return ready;},tone,art,get site(){return site;},get rocks(){return rocks;},get meadow(){return meadow;},get bloom(){return bloom;},get vista(){return vista?.cover??null;},clear,
  // the whole look off and on again while one stands there (index.js)
  show:wear,
  // Nothing of it is under way: while lens and people stand where they stood it need not be asked in every picture (index.js).
  get calm(){return whole&&worn&&!hushed&&map.elenaDomainActive!==true&&(map.placementOverlay??null)===laid&&tone.quiet&&!clear.busy&&meadow.calm&&rocks.calm&&bloom?.calm!==false&&(!vista||vista.shown===true&&vista.meadow?.calm!==false);},
  // the story turns the season (chapter 2, E28)
  season(name){tone.season(name);bloom?.season(name);},
  // dt: the time since it was asked last, now: that of this picture alone (index.js).
  update(dt,now=dt){
   if(gone||!worn)return;tone.update(dt);
   // The author has moved something in his editor (or his own places came after the map): only rebuild when layout actually changed, and keep the previous ground visible until the new one is ready.
   if(whole&&!rebuilding&&(map.placementOverlay??null)!==laid){const nextOverlay=map.placementOverlay??null,nextSig=overlaySig(nextOverlay);if(nextSig===laidSig){laid=nextOverlay;}else{ready=start();}}if(!whole)return;
   // Elena's domain puts the whole world away (elena-domain.js): grass and stones keep out of it, too.
   const domain=map.elenaDomainActive===true;if(domain!==hushed){hushed=domain;cover.lay(false);meadow.rest();bloom?.rest();rocks.rest();vista?.meadow?.rest();}if(domain)return;
   // The prints of feet come with a program of their own, built unseen when the first pictures have run for a while; snow as soon as there is any.
   printsIn-=dt;const knows=(snowy(ctx)?KNOWS.snow:0)|(printsIn<=0?KNOWS.prints:0);cover.know(knows,dt);if(vista?.shown)vista.cover.know(knows,dt);
   clear.update(dt,now);meadow.update(dt);if(vista?.shown)vista.meadow?.update(dt);bloom?.update(dt);rocks.update(dt);away?.look(dt);
   if(map.mapId==='village'&&(ask-=dt)<=0){ask=.17;if(vista?.meshes.some(mesh=>mesh.isDisposed()))shutGate();if(!vista&&scene.meshes.length!==seen){seen=scene.meshes.length;void beyond();}}
  },
  cost(){const m=meadow?.cost(),r=rocks?.cost(),b=bloom?.cost(),v=vista?.meadow?.cost();return {draws:(m?.draws??0)+(r?.draws??0)+(b?.draws??0)+(v?.draws??0),triangles:(m?.triangles??0)+(r?.triangles??0)+(b?.triangles??0)+(v?.triangles??0),grass:m,beyond:v,rocks:r,flowers:b,textureMB:+(((art.bytes??0)+(site?.bytes??0)+(vista?.site?.bytes??0)+(r?.bytes??0))/1048576).toFixed(1),siteMs:Math.round(siteMs),shown:!!cover?.shown};},
  dispose(){if(gone)return;strip();gone=true;scene.onBeforeRenderObservable.remove(sight);clear.dispose();tone.table?.dispose();water.release();trace.release();if(!options.lookOn())releaseGroundArt(scene);},
 };
}
