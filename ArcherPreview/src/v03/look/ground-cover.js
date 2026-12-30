// The ground of a map in the new look (L1, 2026-12-30). It takes the place of the material on the map's own ground mesh and gives it back when it goes; heights, collision and
// the mesh stay as they are. The game's old material lives on beside it: other parts of the game read its textures.
// Lifetime: material, plugin and the two site textures belong to one visit of one map (dispose()); the painted grounds belong to the scene (ground-art.js).
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {GROUND_BODY,GROUND_DEFINITIONS} from './ground-glsl.js';
import {RAMP_COUNT,groundRamp} from './ground-colours.js';
import {PLACE_N,WAY_N} from './ground-site.js';
import {WATER_GROUND_MATRIX,WATER_GROUND_SAMPLERS,WATER_GROUND_VALUES} from './water-ground.js';
import {hardwareInstancesForSubMesh} from '../../render-variant-state.js';

/** The numbers of L1's own surfaces, written once a frame: which of the four switches are on, the glow-worms about the hero at night, the colours of the season. Light and air come from ctx.light.
 *  ramp: the 21 colours (season(name) turns them within two seconds and a half), turned: goes up whenever they have changed. */
export function createGroundTone({scene,options,season,map}){
 const {amounts,INDEX}=options,tone={on:new Float32Array([1,1,1,1]),worm:new Float32Array(4),sun:new Float32Array([0,1,0,1]),ramp:groundRamp(season),glow:1,turned:0,frame:0};let from=null,to=null,time=0;
 tone.season=name=>{from=tone.ramp.slice();to=groundRamp(name);time=0;};
 tone.update=(dt=0)=>{
  tone.frame++;
  if(to){time=Math.min(1,time+dt/2.5);const k=time*time*(3-2*time);for(let i=0;i<to.length;i++)tone.ramp[i]=from[i]+(to[i]-from[i])*k;tone.turned++;if(time>=1)from=to=null;}
  tone.on[0]=amounts[INDEX.noise];tone.on[1]=amounts[INDEX.normal];tone.on[2]=amounts[INDEX.rough];tone.on[3]=amounts[INDEX.ao];tone.glow=amounts[INDEX.scatter];
  const worm=scene.metadata?.v03Remaster?.fireflyLight;if(worm)for(let i=0;i<4;i++)tone.worm[i]=worm[i];else tone.worm[3]=0;
  tone.sun[3]=map?.lighting?.shadowsActive===false?0:1;
 };
 tone.update();return tone;
}
/** the colours for a ShaderMaterial: a list of its own, written over in place and handed in again only when the season turns */
export function rampFor(material,tone){const list=Array.from(tone.ramp);let turned=tone.turned;material.setArray4('lgRamp',list);return ()=>{if(turned===tone.turned)return;turned=tone.turned;for(let i=0;i<list.length;i++)list[i]=tone.ramp[i];};}

// one set of writers for every frame (the water says its numbers one by one)
let into=null;const four=(name,x,y,z,w)=>{into.setFloat4(name,x,y,z,w);},picture=(name,texture)=>{into.setTexture(name,texture);},matrix=(name,m)=>{into.setMatrix(name,m);};
const HOME=Object.freeze([0,0,0,0]),OWN=Object.freeze(['lgSite','lgFrom','lgLay','lgOn','lgSun','lgWorm','lgRamp']),put=(effect,name,a)=>effect.setFloat4(name,a[0],a[1],a[2],a[3]);
class LookGroundPlugin extends MaterialPluginBase{
 // source: {art,site,tone,light,water}. Known before the manager asks for names and samplers, so the plugin puts itself into the list only then.
 constructor(material,source){super(material,'MoonforestLookGround',320,{MOONFOREST_LOOK_GROUND:true},false,false);this.doNotSerialize=true;this.registerForExtraEvents=true;   // without it hardBindForSubMesh is never called
  this.source=source;this._pluginManager._addPlugin(this);this._enable(true);}
 getClassName(){return 'MoonforestLookGround';}
 getSamplers(samplers){samplers.push('lgLayers','lgNoise','lgWay','lgPlace',...this.source.light.samplers,...WATER_GROUND_SAMPLERS,...this.source.trace.samplers);}
 getActiveTextures(list){const {art,site}=this.source;list.push(art.layers,art.noise,site.wayTexture,site.placeTexture);}
 hasTexture(texture){const {art,site}=this.source;return texture===art.layers||texture===art.noise||texture===site.wayTexture||texture===site.placeTexture;}
 isReadyForSubMesh(){const {art,site}=this.source;return !!art.ready&&art.layers.isReady()&&art.noise.isReady()&&!!site.wayTexture;}
 // Plain uniforms, not in the material's block: they stay in the program from one drawing to the next and are written once a frame.
 getUniforms(){return {externalUniforms:[...this.source.light.names,...WATER_GROUND_VALUES,WATER_GROUND_MATRIX,...this.source.trace.uniforms,...OWN]};}
 hardBindForSubMesh(ubo,scene,engine,subMesh){
  const effect=subMesh.effect;if(!effect)return;const {art,site,tone,light,water,trace,lay}=this.source;light.bind(effect);into=effect;water.each(four,picture,matrix);trace.each(four,picture);into=null;
  // (two grounds may share one program: the village's own and the plains before its gate. What belongs to a site is written again whenever the other one was drawn in between, else the second reads its road where the first one lies)
  if(effect._lookGround!==tone.frame||effect._lookSite!==site){effect._lookGround=tone.frame;effect._lookSite=site;effect.setFloat4('lgSite',site.half,.5/site.half,site.litter,tone.glow);put(effect,'lgFrom',site.from??HOME);put(effect,'lgLay',lay);put(effect,'lgOn',tone.on);put(effect,'lgSun',tone.sun);put(effect,'lgWorm',tone.worm);effect.setArray4('lgRamp',tone.ramp);}
  effect.setTexture('lgLayers',art.layers);effect.setTexture('lgNoise',art.noise);effect.setTexture('lgWay',site.wayTexture);effect.setTexture('lgPlace',site.placeTexture);
 }
 getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_DEFINITIONS:this.source.light.glsl+this.source.water.glsl+this.source.trace.glsl+GROUND_DEFINITIONS.replace(/\/\/[^\n]*/g,''),CUSTOM_FRAGMENT_BEFORE_FOG:GROUND_BODY.replace(/\/\/[^\n]*/g,''),CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'color=vec4(lgShown,1.);'}:null;}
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

/** meshes: whose ground it is (the map's own if nothing is said) · lay: cos, sin, shift of the site's metres against the map's (a piece of another map) */
export function createGroundCover({scene,map,art,site,tone,light,water,trace,meshes=[map.ground],lay=[1,0,0,0],name='look-ground'}){
 const olds=meshes.map(mesh=>mesh.material),old=olds[0],material=new StandardMaterial(name,scene);
 material.specularColor=Color3.Black();material.diffuseColor=Color3.White();material.ambientColor=old.ambientColor?.clone?.()??Color3.Black();material.backFaceCulling=old.backFaceCulling;material.fogEnabled=false;material.maxSimultaneousLights=old.maxSimultaneousLights;
 new LookGroundPlugin(material,{art,site,tone,light,water,trace,lay});
 let built=false,gone=false;
 // Put on only when it can be drawn at once: until then the old ground stays.
 // The engine has two programs for one material, one for a mesh by itself and one for a mesh that is drawn together with its copies, and leaves out what its program is not there for. Every ground of the game is drawn the second way, though
 // it has no copies: the fading of shadows hangs a number on it (village-shadow-fade.js prepareShadowFade). Until 2026-12-30, 18:20 the first one was built here and waited for, nine seconds on the author's PC, and the second begun in the
 // first picture with the new ground: on a graphics chip that had never seen it there was no ground at all for ten seconds and more, only the sky below the horizon (his picture: a pale blue land under right grass).
 // So the engine's own rule is asked (hardwareInstancesForSubMesh), for every mesh that wears it. build(): again, right before it is put on: picture quality and shadows may have changed what the program has to know.
 const build=async()=>{
  try{await Promise.all(meshes.filter(mesh=>!mesh.isDisposed()).map(mesh=>material.forceCompilationAsync(mesh,{useInstances:hardwareInstancesForSubMesh(mesh,mesh.subMeshes?.[0])})));built=!gone;return built;}
  catch(error){console.warn('[MoonForest look] ground: its program could not be built',error);return false;}
  finally{material.allowShaderHotSwapping=true;}   // (two of these at a time each put back what they found, and the second finds what the first has set)
 },ready=build();
 const cover={
  material,ready,build,meshes,get shown(){return !gone&&meshes[0].material===material;},
  show(on){if(gone)return;meshes.forEach((mesh,i)=>{if(mesh.isDisposed())return;if(on){if(built&&mesh.material!==material)mesh.material=material;return;}const back=mesh===map.ground?map.floorMaterial??olds[i]:olds[i];if(mesh.material===material)mesh.material=back;});},
  dispose(){if(gone)return;cover.show(false);gone=true;material.dispose(false,false);},
 };
 return cover;
}
