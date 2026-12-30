// Puts the new look of the land on a running map and takes it off again (0.4, 2026-12-30). The game (v03/index.js) and the lab page use the same few lines:
//   const look=createLook({scene,engine,camera,map:world,touch,quality});   look.mapChanged();   look.update(dt);   look.dispose();
// A part is {name, maps?, create(ctx), ahead?(ctx), drop?()}; what create gives back is {update(dt), dispose(), cost()} and, if it can, ready (a promise), season(name), show(on). A part that fails is left out with a word in the console; the game goes on without it.
// drop: lets go what the part keeps from map to map (the stock of trees); asked for when a map comes that wears none of it, and when the look is taken off for good.
// Lifetime: parts belong to one visit of one map: mapChanged() disposes all of them and makes those of the new map. ctx.sun, time and weather belong to this look and are written in place.
import * as options from './options.js';
import {LOOK_FILES} from './files.js';
import {createSkyLight} from './sky-light.js';
import {createFinal,finalPossible} from './sky-final.js';
import {doneFor} from './sky-done.js';
import {createKept} from './kept-land.js';
import {createShade} from './sky-shade.js';
import {createGovernor} from './sky-governor.js';
import {LEAP,createVeil} from './sky-veil.js';
import {readLens} from '../../crown-share.js';
import {createFar} from './sky-far.js';
import ground from './ground-index.js';
import trees from './trees-index.js';
import water from './water-index.js';
import sky from './sky-index.js';
import figures from './figures-index.js';

export const PARTS=Object.freeze([...ground,...trees,...water,...sky,...figures]);
// The address of a file of the look (files.js). The lab page has them in itself.
export const lookAsset=name=>{const own=globalThis.__lookAsset?.(name)??LOOK_FILES[name];if(!own)throw new Error('no such file of the look: '+name);return own;};
// Whether what the last pass does has to be there, whatever is switched: with it the canvas is made as canvas.js canvasSmooths() says.
export const wantsFinal=()=>options.lookOn();
// focus: her feet, tall: her height, partner: the feet of whom she talks to (or null), foe: feet and height of whom she fights (trees-foe.js, or null): asked every frame, for the trees that give way (sky-veil.js) and for what is laid about her.
export function createLook({scene,engine,camera,map,touch=false,quality='high',parts=PARTS,season=()=>'summer',focus=null,tall=()=>1.7,partner=()=>null,foe=()=>null}){
 const light=createSkyLight({scene,camera,map}),ctx={scene,engine,camera,map,touch,quality,options,light,sun:light.sun,time:light.time,weather:light.weather,season:season(),asset:lookAsset,
  // Whom the camera follows, or the camera's target.
  focus:focus??(()=>camera.target),tall,partner,foe,
  // How deep snow lies, 0..1 (.15 a dusting, .5 six centimetres, 1 fourteen), and the same in metres; how thick it falls is weather.snow. 0 while the switch is off.
  get snow(){return light.uniforms.lkSnow.x;},get snowDepth(){return light.uniforms.lkSnow.y;},get winter(){return light.uniforms.lkSnow.z;}};
 ctx.veil=createVeil();ctx.rockVeil=createVeil();   // trees and rocks before the eye, each with its own list
 // What the picture shows, for the same two: whatever takes much of it before her gives way too. deep: how far before the lens that is which it looks at (in play she herself). It is the lens of the picture drawn last: the game tells the
 // look the time before it moves its camera, and holds that one off a hillside only while it draws (outdoor-camera-guard.js).
 const eye={x:NaN,y:0,z:0},now={},lens={m:new Float32Array(16),tan:0,aspect:1,side:1,deep:0};
 function keep(){const own=readLens(camera,engine.getAspectRatio?.(camera)??1,now),e=camera.globalPosition;if(!own||!e){eye.x=NaN;return false;}const cut=!(Math.abs(e.x-eye.x)+Math.abs(e.y-eye.y)+Math.abs(e.z-eye.z)<LEAP);
  lens.m.set(own.m);lens.tan=own.tan;lens.aspect=own.aspect;lens.side=own.side;lens.deep=camera.radius>0?camera.radius:0;eye.x=e.x;eye.y=e.y;eye.z=e.z;return cut;}
 function giveWay(dt){const at=ctx.focus(),high=tall(),who=partner(),fought=foe(),known=eye.x===eye.x,from=known?eye:camera.globalPosition,view=known?lens:null;ctx.veil.update(dt,from,at,high,who,fought,view);ctx.rockVeil.update(dt,from,at,high,who,fought,view);}
 // The last pass stays for as long as the look, also while the land is shown as it was: it holds the smoothing of edges.
 const final=finalPossible(engine)&&(!engine.getCreationOptions?.().antialias||doneFor(engine))?createFinal({...ctx,season,focus:ctx.focus}):null;
 // The land kept while the lens rests (kept-land.js): a trial, off without ?reuse=1.
 const kept=createKept({scene,engine,camera,stamp:options.stamp,opened:()=>doneFor(engine)?.open(),ground:(x,z)=>map.terrain?.heightAt?.(x,z)});
 // The two painted rings of the distance (sky-far.js): the same for every map, so they stay with the look.
 const far=map.mountains?createFar({scene,map,light,asset:lookAsset}):null;ctx.far=far;
 const governor=createGovernor({options});
 let live=[],disposed=false,early=null;   // early: what ahead() has asked for, until the first map is laid
 const freeEarly=()=>{for(const own of early??[])try{own.free?.();}catch{/* gone with the scene */}early=null;};
 const say=(name,what,error)=>console.warn('[MoonForest look]',name,what,error);
 // The game's own scenery shader (village-toon.js) and its sky (sky.js) take the light and the noise of the look while it is worn.
 const wear=on=>{if(map.lighting)map.lighting.look=on?light:disposed?null:light.resting;map.sky?.wear?.(on?light.tile:null);far?.wear(on);light.low(on);};
 function clear(){for(let i=live.length-1;i>=0;i--)try{live[i].part.dispose?.();}catch(error){say(live[i].name,'dispose',error);}live=[];ctx.shade?.dispose();ctx.shade=null;ctx.veil.trees(null);ctx.rockVeil.trees(null);}
 const letGo=all=>{for(const maker of parts)if(maker.drop&&(all||!fits(maker)))try{maker.drop();}catch(error){say(maker.name,'drop',error);}};
 function build(){
  clear();letGo(!options.lookOn());ctx.season=season();light.season(ctx.season,true);light.update(0);wear(options.lookOn());if(!options.lookOn())return;
  try{ctx.shade=createShade({scene,engine,map,light});}catch(error){say('shade','left out',error);}
  for(const maker of parts)if(fits(maker))make(maker);
  freeEarly();
 }
 const fits=maker=>!maker.maps||maker.maps.includes(map.mapId);
 function make(maker){try{const part=maker.create(ctx);if(part)live.push({name:maker.name,part,hidden:false});}catch(error){say(maker.name,'left out',error);}}
 // The whole look taken off and put on again while one stands there ("지금 게임 / 새 풍경"): a part that can hide itself (show(on)) stays as it is, so that this takes no longer than a frame; the others go and are made anew.
 function flip(on){
  wear(on);
  if(!on){for(let i=live.length-1;i>=0;i--){const row=live[i];try{if(row.part.show){row.part.show(false);row.hidden=true;}else{live.splice(i,1);row.part.dispose?.();}}catch(error){say(row.name,'hide',error);}}return;}
  turn();light.update(0);const kept=live;live=[];
  for(const maker of parts){if(!fits(maker))continue;const row=kept.find(r=>r.name===maker.name);if(!row){make(maker);continue;}live.push(row);try{row.hidden=false;row.part.show(true);}catch(error){say(row.name,'show',error);}}
 }
 // The story may turn the season while one stands on the map (chapter 2, E28): ctx.season is what holds now; a part that made something of it paints itself over in its season(name).
 // at: at once, while nobody sees it.
 let ask=0;function turn(at=false){const name=season();if(name===ctx.season)return;ctx.season=name;light.season(name,at===true);for(const row of live)try{row.part.season?.(name);}catch(error){say(row.name,'season',error);}}
 // The whole look on or off builds or clears; a single switch is the part's own matter (options.js).
 // The eye of light, air and blur is the one the picture is drawn with (see() in sky-light.js and sky-final.js).
 const drawing=scene.onBeforeRenderObservable.add(()=>{camera.getViewMatrix();light.see();final?.see();
  // Where a told scene cuts, trees and rocks are asked again before this very picture: else one of them would stand before the glass in it and go with the next.
  if(keep()&&was&&live.length){giveWay(0);for(const row of live)if(!row.hidden&&/^(trees|ground)$/.test(row.name))try{row.part.update?.(0);}catch(error){say(row.name,'at a cut',error);}}
 });
 let was=options.lookOn();const stop=options.listen(()=>{const now=options.lookOn();if(now===was)return;was=now;if(live.length||!now)flip(now);else build();});
 return {
  ctx,get parts(){return live;},
  clear(){clear();wear(false);},
  // Looks at once whether the story has turned the season (otherwise once a second).
  turn,
  // The map's own files are still on their way: what the land needs of pictures, and its dearest program, are asked for beside them. A maker's ahead(ctx) gives {done (a promise), free?()}; nothing is put on, and of the map only its bare ground is asked.
  // mapChanged() makes the parts, which find what is there, and lets go of the rest.
  ahead(){if(disposed||early||!options.lookOn())return early??[];early=[];for(const maker of parts)if(maker.ahead&&fits(maker))try{const own=maker.ahead(ctx);if(!own)continue;own.done?.catch?.(()=>{});early.push(own);}catch(error){say(maker.name,'ahead',error);}return early;},
  // Told by whoever runs the frames: how long the last one took (sky-governor.js).
  governor,final,kept,mapChanged(){kept?.mapChanged();final?.mapChanged(map);build();},
  update(dt){
   if(disposed)return;if((ask-=dt)<=0){ask=1;turn();}light.update(dt);far?.update();ctx.shade?.update(dt);if(was)giveWay(dt);final?.update(dt,was);kept?.update(dt);
   for(let i=0;i<live.length;i++){const row=live[i];if(row.hidden)continue;try{row.part.update?.(dt);}catch(error){say(row.name,'update',error);live.splice(i--,1);try{row.part.dispose?.();}catch{/* gone */}}}
  },
  cost(){return [...live,...(final?[{name:'final',part:final}]:[])].map(row=>({name:row.name,...(row.part.cost?.()??{})}));},
  dispose(){if(disposed)return;disposed=true;freeEarly();stop();scene.onBeforeRenderObservable.remove(drawing);clear();letGo(true);kept?.dispose();final?.dispose();governor.dispose();wear(false);far?.dispose();light.dispose();},
 };
}
