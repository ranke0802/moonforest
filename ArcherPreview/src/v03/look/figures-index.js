// The look of whoever lives in the land: rain and water on him (wet-shade.js), what drips from him (wet-drops.js). On every map: also under the cave's roof somebody may have come in from the rain.
// Lifetime: this part with one visit of a map; how wet somebody is lies with himself (wet-figures.js) and goes with him.
import * as wet from './wet-figures.js';
import {createFires,createShelter} from './wet-shelter.js';
import {createDrops} from './wet-drops.js';
import {createFigureShade} from './figure-shade.js';

const clamp=v=>v<0?0:v>1?1:v;
export function createWetPart(ctx){
 const {map,scene,weather,time,sun,options,light}=ctx,cave=map.cave===true||map.mapId==='witch-cave',shelter=ctx.shelter??=createShelter({map,trees:()=>ctx.lookTrees?.spots??null,winter:()=>ctx.winter??0}),fire=createFires({map,scene,named:()=>ctx.fires??null});
 const shut=light?.uniforms?.lkSun;   // w: how shut the sky is
 const day=()=>clamp(1-(sun.night??0)),dry=()=>clamp((1-(shut?.w??(weather.kind==='clear'?0:1)))*day())*clamp(Math.min((time.hour-6)/2.5,(19-time.hour)/2.5));
 let shown=true;
 wet.enter({map,shelter:cave?()=>1:shelter,fire,rain:()=>cave?0:clamp(weather.rain??0),sun:()=>cave?0:dry(),night:()=>cave?.6:clamp(sun.night??0),share:()=>shown?options.amount('wet'):0,
  snow:()=>cave?0:clamp(light?.snow?.fall??0),white:()=>shown?options.amount('snow'):0});
 // cape, skirt and hair ask here how heavy they are (cloth-trail.js)
 if(scene.metadata)scene.metadata.wetSwing=wet.swingOf;
 const drops=createDrops({scene,light,map,ground:(x,z)=>ctx.trodden?.(x,z)??0,cold:()=>cave?0:clamp(Math.max(((ctx.winter??0)-.4)/.4,((light?.snow?.fall??0)-.1)/.3)),talks:()=>ctx.partner?.()??null});   // ctx.trodden: 1 on a way or on stone, 0 on grass (the ground's part)
 return {
  ready:drops.ready,
  update(dt){wet.update(dt);drops.update(dt,shown?options.amount('wet'):0,shown?options.amount('snow'):0);},
  // Off: everybody dry to look at, at once; what he is goes on.
  show(on){shown=on;if(!on){wet.update(1e-4);drops.show(false);}else drops.show(true);},
  season(){},
  cost:()=>({draws:drops.visible?1:0,figures:wet.figures(),triangles:drops.visible?drops.triangles:0}),
  dispose(){drops.dispose();wet.enter(null);if(ctx.shelter===shelter)ctx.shelter=null;},
 };
}
export default [{name:'wet',create:createWetPart},{name:'shaded',create:createFigureShade}];
