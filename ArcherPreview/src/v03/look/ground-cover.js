// The ground of a map in the new look (L1, 2026-12-30). It takes the place of the material on the map's own ground mesh and gives it back when it goes; heights, collision and
// the mesh stay as they are. The game's old material lives on beside it: other parts of the game read its textures.
// Lifetime: material, plugin and the two site textures belong to one visit of one map (dispose()); the painted grounds belong to the scene (ground-art.js).
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {GONE,GROUND_BODY,GROUND_DEFINITIONS} from './ground-glsl.js';
import {RAMP_COUNT,groundRamp} from './ground-colours.js';
import {PLACE_N,WAY_N} from './ground-site.js';
import {LEAN_BODY,LEAN_DEFINITIONS,LEAN_VERTEX,LEAN_VERTEX_DEFINITIONS,NO_PRINTS} from './ground-cache-glsl.js';
import {createGroundTable,leanGround} from './ground-cache.js';
import {WATER_GROUND_MATRIX,WATER_GROUND_SAMPLERS,WATER_GROUND_VALUES} from './water-ground.js';
import {hardwareInstancesForSubMesh} from '../../render-variant-state.js';
import {createTrodden,netOf} from './ground-trodden.js';
import {fastOn} from '../../fast-switch.js';
import {AWAY} from './away.js';

/** What the lean program of a ground knows of, as bits: snow that lies, prints of feet. */
export const KNOWS=Object.freeze({snow:1,prints:2,all:3});
/** what it is to know of at first: everything if the address says ?fast-firstground=0 */
export const knowsFirst=snow=>fastOn('firstground')?(snow?KNOWS.snow:0):KNOWS.all;
const printed=new WeakSet();
/** Whether this engine has built the program with the prints already (on the next map they are there at once). */
export const printsBuilt=engine=>printed.has(engine);

/** The numbers of L1's own surfaces, written once a frame: which of the four switches are on, the glow-worms about the hero at night, the colours of the season. Light and air come from ctx.light.
 *  ramp: the 21 colours (season(name) turns them within two seconds and a half), turned: goes up whenever they have changed. gone: trees and rocks that give way to the eye just now, four numbers each (lgGone in ground-glsl.js), goneTurned: goes up whenever they have changed. */
export function createGroundTone({scene,options,season,map,veil=null,rockVeil=null,focus=null}){
 const {amounts,INDEX}=options,tone={on:new Float32Array([1,1,1,1]),worm:new Float32Array(4),sun:new Float32Array([0,1,0,1]),gone:new Float32Array(GONE*4),goneTurned:0,quiet:false,ramp:groundRamp(season),glow:1,turned:0,frame:0};let from=null,to=null,time=0;
 // The dark earth at a foot reaches about a metre beyond the stem or the rock; from half as far again on nothing of it is changed. Should more of them be away at once than there is room for, then those nearest to her count.
 const veils=[veil,rockVeil,AWAY].filter(Boolean),far=new Float32Array(GONE);let word=-1;
 function given(){
  let now=0;for(let v=0;v<veils.length;v++)now+=veils[v].changed;if(now===word)return;word=now;const at=focus?.(),gone=tone.gone;let n=0;
  for(let v=0;v<veils.length;v++){const {list,count,share,spots}=veils[v];if(!spots)continue;
   for(let q=0;q<count;q++){const i=list[q],o=i*8,x=spots[o],z=spots[o+2],d=at?(x-at.x)*(x-at.x)+(z-at.z)*(z-at.z):0;if(!(share[i]<1))continue;let k=n;if(n===GONE){if(d>=far[GONE-1])continue;k=GONE-1;}else n++;
    while(k>0&&far[k-1]>d){far[k]=far[k-1];gone.copyWithin(k*4,(k-1)*4,k*4);k--;}far[k]=d;gone[k*4]=x;gone[k*4+1]=z;gone[k*4+2]=(spots[o+7]===5?spots[o+4]:spots[o+3])+2.4;gone[k*4+3]=1-share[i];}}
  if(n<GONE)gone[n*4+3]=0;tone.goneTurned++;
 }
 tone.season=name=>{from=tone.ramp.slice();to=groundRamp(name);time=0;tone.quiet=false;};
 tone.update=(dt=0)=>{
  tone.frame++;
  if(to){time=Math.min(1,time+dt/2.5);const k=time*time*(3-2*time);for(let i=0;i<to.length;i++)tone.ramp[i]=from[i]+(to[i]-from[i])*k;tone.turned++;tone.table?.update(tone.ramp);if(time>=1)from=to=null;}
  tone.on[0]=amounts[INDEX.noise];tone.on[1]=amounts[INDEX.normal];tone.on[2]=amounts[INDEX.rough];tone.on[3]=amounts[INDEX.ao];tone.glow=amounts[INDEX.scatter];
  const worm=scene.metadata?.v03Remaster?.fireflyLight;
  let wormMoved=false;
  if(worm){
   const dx=Math.abs(tone.worm[0]-worm[0])+Math.abs(tone.worm[1]-worm[1])+Math.abs(tone.worm[2]-worm[2]);
   const dw=Math.abs(tone.worm[3]-worm[3]);
   if(dx>1e-3||dw>0.05||(tone.worm[3]===0)!==(worm[3]===0))wormMoved=true;
   for(let i=0;i<4;i++)tone.worm[i]=worm[i];
  }else{if(tone.worm[3]!==0)wormMoved=true;tone.worm[3]=0;}
  tone.sun[3]=map?.lighting?.shadowsActive===false||scene.shadowsEnabled===false?0:1;given();
  // At night (22:30), fireflyLight[3] breathes slowly (0.22 Hz, <0.01 per 15 Hz calm tick): keep idle ground calm while stationary and wake immediately on movement or on/off transitions (?fast-winternight=0 keeps old always-busy night).
  tone.quiet=!to&&(fastOn('winternight')?!wormMoved:!(tone.worm[3]>0));
 };
 tone.update();
 // the lean program's table (ground-cache.js), shared by all grounds of this visit; whoever made the tone frees it
 if(leanGround()&&scene.getEngine?.().webGLVersion>=2)tone.table=createGroundTable(scene,tone.ramp);
 return tone;
}
/** the colours for a ShaderMaterial: a list of its own, written over in place and handed in again only when the season turns */
export function rampFor(material,tone){const list=Array.from(tone.ramp);let turned=tone.turned;material.setArray4('lgRamp',list);return ()=>{if(turned===tone.turned)return;turned=tone.turned;for(let i=0;i<list.length;i++)list[i]=tone.ramp[i];};}

// one set of writers for every frame (the water says its numbers one by one)
let into=null;const four=(name,x,y,z,w)=>{into.setFloat4(name,x,y,z,w);},picture=(name,texture)=>{into.setTexture(name,texture);},matrix=(name,m)=>{into.setMatrix(name,m);};
const HOME=Object.freeze([0,0,0,0]),HOME_LAY=Object.freeze([1,0,0,0]),OWN=Object.freeze(['lgSite','lgFrom','lgLay','lgOn','lgSun','lgWorm','lgGone','lgRamp']),put=(effect,name,a)=>effect.setFloat4(name,a[0],a[1],a[2],a[3]);
const bare=text=>text.replace(/\/\/[^\n]*/g,'');
// The painted grounds hold eight bits a number: the lean program asks for them in half precision. A phone's chip has twice the room for such numbers (S23: everything in full precision takes 1.0 ms more on a road, state 2026-12-30); a computer makes no difference.
// Same picture: half a float keeps 11 bits. ?fast-halfpaint=0: in full precision as before.
const HALF_PAINT=fastOn('halfpaint'),leanWords=text=>HALF_PAINT?text.replace('uniform highp sampler2DArray lgLayers;','uniform mediump sampler2DArray lgLayers;'):text;
class LookGroundPlugin extends MaterialPluginBase{
 // source: {art,site,tone,light,water}. Known before the manager asks for names and samplers, so the plugin puts itself into the list only then.
 constructor(material,source){
  // The lean program (ground-cache-glsl.js): the same picture for a third of the sums. A piece of land laid turned against its map keeps the full one: no map has such a piece today.
  // (its own word among the defines: the engine keeps programs by those alone and would hand the one to the other)
  const [c,s,x,z]=source.lay,lean=!!source.tone.table&&c===1&&s===0&&x===0&&z===0;super(material,'MoonforestLookGround',320,{MOONFOREST_LOOK_GROUND:true,...(lean?{MOONFOREST_LOOK_LEAN:true,MOONFOREST_LOOK_SNOW:false,MOONFOREST_LOOK_PRINTS:false,...(source.trace.print?{MOONFOREST_LOOK_SOLES:true}:{})}:{})},false,false);this.lean=lean;
  this.knows=lean?source.knows??KNOWS.all:KNOWS.all;this.fresh=1;   // what this program is to know of (KNOWS, know() below; the full one always knows both), and how much of the prints is to be seen: they come up within a second when their program is put on
  this.print=lean?source.trace.print??null:null;   // the lean one looks a sole up instead of working it out (trace-soles.js)
  this.doNotSerialize=true;this.registerForExtraEvents=true;   // without it hardBindForSubMesh is never called
  this.source=source;this._pluginManager._addPlugin(this);this._enable(true);}
 getClassName(){return 'MoonforestLookGround';}
 prepareDefines(defines){if(!this.lean)return;defines.MOONFOREST_LOOK_SNOW=(this.knows&KNOWS.snow)!==0;defines.MOONFOREST_LOOK_PRINTS=(this.knows&KNOWS.prints)!==0;}
 getSamplers(samplers){samplers.push('lgLayers','lgNoise','lgWay','lgPlace',...this.source.light.samplers,...WATER_GROUND_SAMPLERS,...(this.print??this.source.trace).samplers);if(this.lean)samplers.push('lgRows');}
 getActiveTextures(list){const {art,site}=this.source;list.push(art.layers,art.noise,site.wayTexture,site.placeTexture);}
 hasTexture(texture){const {art,site}=this.source;return texture===art.layers||texture===art.noise||texture===site.wayTexture||texture===site.placeTexture;}
 isReadyForSubMesh(){const {art,site}=this.source;return !!art.ready&&art.layers.isReady()&&art.noise.isReady()&&!!site.wayTexture;}
 // Plain uniforms, not in the material's block: they stay in the program from one drawing to the next and are written once a frame.
 getUniforms(){return {externalUniforms:[...this.source.light.names,...WATER_GROUND_VALUES,WATER_GROUND_MATRIX,...this.source.trace.uniforms,...OWN]};}
 hardBindForSubMesh(ubo,scene,engine,subMesh){
  const effect=subMesh.effect;if(!effect)return;const {art,site,tone,light,water,trace,lay}=this.source;light.bind(effect);into=effect;water.each(four,picture,matrix);if(this.knows&KNOWS.prints){trace.each(four,picture);this.print?.each(picture);}into=null;if(this.fresh<1&&trace.at&&this.knows&KNOWS.prints)effect.setFloat4('lkTraceAt',trace.at[0],trace.at[1],trace.at[2]*this.fresh,trace.at[3]);
  // (two grounds may share one program: the village's own and the plains before its gate. What belongs to a site is written again whenever the other one was drawn in between, else the second reads its road where the first one lies)
  if(effect._lookGround!==tone.frame||effect._lookSite!==site){effect._lookGround=tone.frame;effect._lookSite=site;effect.setFloat4('lgSite',site.half,.5/site.half,site.litter,tone.glow);put(effect,'lgFrom',site.from??HOME);put(effect,'lgLay',lay);put(effect,'lgOn',tone.on);put(effect,'lgSun',tone.sun);put(effect,'lgWorm',tone.worm);effect.setArray4('lgGone',tone.gone);effect.setArray4('lgRamp',tone.ramp);}
  effect.setTexture('lgLayers',art.layers);effect.setTexture('lgNoise',art.noise);effect.setTexture('lgWay',site.wayTexture);effect.setTexture('lgPlace',site.placeTexture);if(this.lean)effect.setTexture('lgRows',tone.table.texture);
  // Shadows have been switched off (picture quality, a hot phone): until the program without them is built, seconds on a chip that has never had it, this one goes on (scene-lighting.js setSceneShadows; lgSun.w says that nothing it reads there
  // counts any more). It must still find a picture of shadows in its place: a sampler that has none reads whatever lies there, and then the chip refuses the whole drawing.
  if(!scene.shadowsEnabled){const at=effect._lookShade??=/#define SHADOW(\d)\n/.exec(effect.defines)?.[1]??'',shadows=at&&this.source.shadows?.();if(shadows)effect.setDepthStencilTexture('shadowTexture'+at,shadows.getShadowMapForRendering());}
 }
 getCustomCode(type){
  const {light,water,trace}=this.source;
  if(type==='vertex')return this.lean?{CUSTOM_VERTEX_DEFINITIONS:light.glsl+bare(LEAN_VERTEX_DEFINITIONS),CUSTOM_VERTEX_MAIN_END:bare(LEAN_VERTEX)}:null;
  return type==='fragment'?{CUSTOM_FRAGMENT_DEFINITIONS:light.glsl+water.glsl+(this.lean?`\n#ifdef MOONFOREST_LOOK_PRINTS\n${(this.print??trace).glsl}\n#else\n${NO_PRINTS}\n#endif\n`:trace.glsl)+(this.lean?leanWords(bare(GROUND_DEFINITIONS))+bare(LEAN_DEFINITIONS):bare(GROUND_DEFINITIONS)),CUSTOM_FRAGMENT_BEFORE_FOG:bare(this.lean?LEAN_BODY:GROUND_BODY),CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'color=vec4(lgShown,1.);'}:null;
 }
}

const plain=(data,n,scene,name)=>{const t=RawTexture.CreateRGBATexture(data,n,n,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);t.name=name;t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;t.gammaSpace=false;return t;};
/** the site map and the heights of the terrain on the graphics card */
export function siteTextures(site,scene){
 const {hold}=site;site.wayTexture=plain(site.way,WAY_N,scene,'look-ground-way');site.litter??=site.id==='monster-forest'?1.05:.62;
 if(!site.place){site.placeTexture=plain(new Uint8Array([255,0,0,230]),1,scene,'look-ground-open');site.bytes=WAY_N*WAY_N*4+4;return site;}
 site.placeTexture=plain(site.place,site.fine??PLACE_N,scene,'look-ground-place');
 site.holdTexture=RawTexture.CreateRGBATexture(hold.data,hold.n,hold.n,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT);site.holdTexture.name='look-ground-heights';site.holdTexture.wrapU=site.holdTexture.wrapV=Texture.CLAMP_ADDRESSMODE;
 site.holdAt=new Vector4(hold.size/2,(hold.n-1)/hold.size,hold.n-1,0);site.bytes=WAY_N*WAY_N*4+site.place.byteLength+hold.data.byteLength;return site;
}
export function freeSite(site){for(const name of ['wayTexture','placeTexture','holdTexture']){site?.[name]?.dispose();if(site)site[name]=null;}}

const groundMaterial=(name,scene,old,source)=>{
 const material=new StandardMaterial(name,scene);
 material.specularColor=Color3.Black();material.diffuseColor=Color3.White();material.ambientColor=old.ambientColor?.clone?.()??Color3.Black();material.backFaceCulling=old.backFaceCulling;material.fogEnabled=false;material.maxSimultaneousLights=old.maxSimultaneousLights;
 new LookGroundPlugin(material,source);material.keepsShadowProgram=true;return material;
};
// What a paint has to know has changed: asked anew when it is drawn next. (The engine's own way, markAllDefinesAsDirty, goes through the scene's meshes; the plains before the village's gate are drawn as a copy, and what bears the paint is not among them.)
const again=(material,meshes)=>{for(const mesh of meshes)for(const part of mesh.subMeshes??[])for(const own of part._drawWrappers)if(own?.defines?.markAllAsDirty&&own.materialContext===material._materialContext&&part.getMaterial()===material)own.defines.markAllAsDirty();};
/** The program of a map's ground, asked for before there is anything to paint with it (ground-part.js ahead()): the very same material on the very same mesh, so that the engine finds it finished, or half way, when the ground is laid. It is the
 *  dearest program of the game: 8 s of the author's PC on a chip that has never had it (2026-12-30), and it was begun when all files were there and all places worked out. Neither files nor places are in its text; what is, lights and shadows, is
 *  asked again as long as it is being built. knows: what of snow and prints it is to know (KNOWS). Resolves when it is there: true, or false if it could not be built. Nothing is drawn with it: the material goes, the engine keeps the program. */
export async function askGround({scene,map,tone,light,water,trace,mesh=map.ground,knows=knowsFirst(true)}){
 if(!mesh?.material||mesh.isDisposed())return false;const there={isReady:()=>true},site={wayTexture:there},material=groundMaterial('look-ground-ahead',scene,mesh.material,{art:{ready:true,layers:there,noise:there},site,tone,light,water,trace,knows,lay:HOME_LAY});scene.removeMaterial(material);   // (nobody who goes through the scene's materials is to meet it)
 // The engine leaves the shadows out of a program as long as nobody casts one (materialHelper.functions.js PrepareDefinesForLight), and so early nobody does: until 2026-12-30, 20:00 this was another program than the one the ground wears, and
 // both were built. So somebody stands in the list who is never drawn.
 const casters=map.lighting?.shadows?.getShadowMap?.()?.renderList,nobody=casters&&!casters.length?new Mesh('look-ground-ahead-caster',scene):null;if(nobody){nobody.isPickable=false;nobody.setEnabled(false);casters.push(nobody);}
 try{await material.forceCompilationAsync(mesh,{useInstances:hardwareInstancesForSubMesh(mesh,mesh.subMeshes?.[0])});return true;}catch{return false;/* said by the ground itself, when it asks again */}
 finally{if(!scene.isDisposed){material.dispose(false,false);if(nobody){const at=casters.indexOf(nobody);if(at>=0)casters.splice(at,1);nobody.dispose();}}}
}

/** meshes: whose ground it is (the map's own if nothing is said) · lay: cos, sin, shift of the site's metres against the map's (a piece of another map) · knows: what of snow and prints it is to show at first (KNOWS)
 *  Prints: where the ground is an even net only the squares somebody has trodden wear the program that knows them (ground-trodden.js), and the ground itself never does. ?fast-trodden=0: all of it does. */
export function createGroundCover({scene,map,art,site,tone,light,water,trace,meshes=[map.ground],lay=HOME_LAY,name='look-ground',knows=KNOWS.all,wait=ms=>new Promise(r=>setTimeout(r,ms))}){
 const olds=meshes.map(mesh=>mesh.material),source={art,site,tone,light,water,trace,lay,shadows:()=>map.lighting?.shadows??null},plugOf=own=>own.pluginManager.getPlugin('MoonforestLookGround');
 // (the paint of the trodden squares is made first: so they are drawn first, and what lies behind them is not painted)
 const net=fastOn('trodden')&&trace.map?.bounds&&tone.table&&meshes.length===1&&meshes[0]===map.ground?netOf(meshes[0]):null,paint=net?groundMaterial(name+'-trodden',scene,olds[0],{...source,knows:knows|KNOWS.prints}):null,trodden=net?createTrodden({scene,ground:meshes[0],net,trace,material:paint}):null;
 const own=knows=>net?knows&~KNOWS.prints:knows,material=groundMaterial(name,scene,olds[0],{...source,knows:own(knows)}),plugin=plugOf(material),printed_=net?plugOf(paint):plugin;if(net)material.zOffsetUnits=4;   // by the last bits of its depth behind them
 let built=false,gone=false;
 // Put on only when it can be drawn at once: until then the old ground stays.
 // The engine has two programs for one material, one for a mesh by itself and one for a mesh that is drawn together with its copies, and leaves out what its program is not there for. Every ground of the game is drawn the second way, though
 // it has no copies: the fading of shadows hangs a number on it (village-shadow-fade.js prepareShadowFade). Until 2026-12-30, 18:20 the first one was built here and waited for, nine seconds on the author's PC, and the second begun in the
 // first picture with the new ground: on a graphics chip that had never seen it there was no ground at all for ten seconds and more, only the sky below the horizon (his picture: a pale blue land under right grass).
 // So the engine's own rule is asked (hardwareInstancesForSubMesh), for every mesh that wears it. build(): again, right before it is put on: picture quality and shadows may have changed what the program has to know.
 let has=knows;
 const build=async()=>{
  try{if(has&KNOWS.prints)await trace.print?.ready?.();await Promise.all([...meshes.filter(mesh=>!mesh.isDisposed()).map(mesh=>material.forceCompilationAsync(mesh,{useInstances:hardwareInstancesForSubMesh(mesh,mesh.subMeshes?.[0])})),...(net&&has&KNOWS.prints?[paint.forceCompilationAsync(trodden.mesh)]:[])]);built=!gone;return built;}
  catch(error){console.warn('[MoonForest look] ground: its program could not be built',error);return false;}
  finally{material.allowShaderHotSwapping=true;if(net)paint.allowShaderHotSwapping=true;}   // (two of these at a time each put back what they found, and the second finds what the first has set)
 },ready=build();
 // What the ground knows of snow and prints. The land begins with the least that shows what is there; what is missing is built on a material nobody sees (askGround) and put on when it is finished: the next picture is drawn with it, none is left
 // out and nothing is drawn twice. The prints left meanwhile are there then: they are kept as numbers (trace-map.js), whoever draws them.
 let aim=has,round=0;const wear=(one,knows,paint_,on)=>{if(one.knows!==knows){one.knows=knows;again(paint_,on);}};
 const put=knows=>{if(gone||has===knows)return;if(knows&~has&KNOWS.prints){printed_.fresh=0;printed.add(scene.getEngine());}has=knows;wear(plugin,own(knows),material,meshes);if(net)wear(printed_,knows|KNOWS.prints,paint,[trodden.mesh]);};
 const ask=(mesh,knows)=>askGround({scene,map,tone,light,water,trace,mesh,knows}),prepare=knows=>Promise.all([...meshes.filter(mesh=>!mesh.isDisposed()).map(mesh=>ask(mesh,own(knows))),...(net&&knows&KNOWS.prints?[ask(trodden.mesh,knows)]:[])]).then(all=>all.length>0&&all.every(Boolean));
 // Fulfilled when it has come so far: true; false when something else was asked for in between, or when it could not be built (then it is not asked for again: the ground stays as it is).
 async function reach(want){
  aim=want;const mine=++round,old=()=>gone||mine!==round;let there=null,white=false;const all=(want&KNOWS.prints&&trace.print?.ready?trace.print.ready():Promise.resolve()).then(()=>old()?false:prepare(want)).catch(()=>false).then(ok=>{there=ok;});
  while(there===null){
   await Promise.race([all,wait(100)]);if(old())return false;if(there!==null)break;
   // Snow that is seen cannot wait for the prints in it (7.7 s against .7 on the author's PC): the ground is white first. As long as hardly any lies, the prints stay and the snow waits.
   if(want===KNOWS.all&&!(has&KNOWS.snow)&&!white&&(light.uniforms?.lkSnow?.x??0)>.04){white=true;void prepare(KNOWS.snow).then(ok=>{if(ok&&!old()&&there===null)put(KNOWS.snow);});}
  }
  if(there)put(want);return there;
 }
 const cover={
  material,ready,build,meshes,trodden,get knows(){return has;},
  /** Asked in every picture: what the ground should know of by now (KNOWS; what it knows already stays) and the time gone by. The first time something new is asked for: a promise (reach). */
  know(knows,dt=0){if(printed_.fresh<1)printed_.fresh=Math.min(1,printed_.fresh+dt/1.2);knows|=has;return !plugin.lean||gone||knows===aim||knows===has?null:reach(knows);},
  /** Asked when the picture is drawn: which squares have been trodden. on: whether the ground is seen at all. */
  lay(on=true){trodden?.lay(on&&!gone&&(has&KNOWS.prints)!==0&&meshes[0].material===material);},get shown(){return !gone&&meshes[0].material===material;},
  show(on){if(gone)return;meshes.forEach((mesh,i)=>{if(mesh.isDisposed())return;if(on){if(built&&mesh.material!==material)mesh.material=material;return;}const back=mesh===map.ground?map.floorMaterial??olds[i]:olds[i];if(mesh.material===material)mesh.material=back;});if(!on)trodden?.rest();},
  dispose(){if(gone)return;cover.show(false);gone=true;trodden?.dispose();paint?.dispose(false,false);material.dispose(false,false);},
 };
 return cover;
}
