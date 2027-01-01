import {AbstractMesh,Engine,MaterialPluginBase,Mesh,PBRMaterial,ShaderMaterial,StandardMaterial,SubMesh} from '@babylonjs/core';
import {RenderingManager} from '@babylonjs/core/Rendering/renderingManager.js';
import {BindFogParameters,BindLights,BindMorphTargetParameters} from '@babylonjs/core/Materials/materialHelper.functions.js';
import {ObjectRenderer} from '@babylonjs/core/Rendering/objectRenderer.js';
import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Plane} from '@babylonjs/core/Maths/math.plane.js';
import {Frustum} from '@babylonjs/core/Maths/math.frustum.js';
import {MaterialHelperGeometryRendering} from '@babylonjs/core/Materials/materialHelper.geometryrendering.js';
import {MaterialDefines} from '@babylonjs/core/Materials/materialDefines.js';
import {DrawWrapper} from '@babylonjs/core/Materials/drawWrapper.js';
import {Effect} from '@babylonjs/core/Materials/effect.js';
import {UniformBuffer} from '@babylonjs/core/Materials/uniformBuffer.js';
import {Geometry} from '@babylonjs/core/Meshes/geometry.js';
import {RenderingGroup} from '@babylonjs/core/Rendering/renderingGroup.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetTexture.js';
import {fastSwitch} from './fast-switch.js';
import {staticBatchOn,staticBatchStats} from './v03/static-batch-fast.js';
import {drawMergeCounts,drawMergeOn} from './v03/draw-merge-fast.js';
import {QUIET} from './quiet.js';
import {MOVERS,SHADE_STEP,SIGHT,shadowSightOn} from './shadow-sight.js';
import {RUNS} from './ground-squares.js';
import {strip} from './v03/look/kept-strip.js';
import {later} from './same-shape.js';

let shadowSplitGate=fastSwitch('shadowsplit',value=>{shadowSplitGate=value;});

// A short way for a draw that is like the last one.
//
// Babylon binds every part of every mesh from nothing on every frame: it asks sixty values of a material by name, compares them with what
// the graphics chip has and finds nearly all of them the same. Village of chapter 1, 2026-12-28: 40 us of script a draw, of which the
// graphics calls themselves are 7. Here a part that was drawn once Babylon's way leaves a note (its "lane"): which program, which textures
// on which units, and the raw numbers that went into its buffer. While those are the same only what differs is sent.
//
// The picture is the same because the graphics chip is left in the same state for every draw; tests/v04-draw-lane.test.js compares that
// state, draw by draw, with Babylon's own answer from empty caches while everything a material, a mesh, a light or the scene has is changed.
//
// More than half of the time of a draw is waiting for memory: a mesh, its material, its geometry, its buffers are some fifty objects. So a question is
// asked where its answer lies near by, and no more often than the answer can change:
// - once for good, and again after something of its kind has happened anywhere (`epoch`): new vertices, another vertex array, lights that come and
//   go, frozen meshes, thrown away programs. Babylon does these through its own functions; they are listened to (listen()).
// - when the switches of the very part are marked (MaterialDefines): that part's note only.
// - once per picture and material (class Paint): colours, levels, offsets, opacity, which Babylon does not mark, compared number by number. And again
//   after a stranger's listener has run in between, who might have changed them (`stamp`); listeners known to be harmless say so (quiet.js).
// - for every draw: who is seen, how opaque, where it stands, its bones, and what the game's own parts of a material (MaterialPluginBase) write.
//
// What keeps it right
// - A lane is used only in the main drawing of a scene (openPass), never in shadow maps, mirrors or other targets, and only if that pass has
//   nothing special (clip planes, pre-pass, mirrored camera, order-independent transparency, wire frames).
// - Anything unexpected goes Babylon's way for that draw and gets a new note.
// - The numbers lie on the material's uniform buffer, not on the lane: parts that share a material share its buffer, and what counts is what is in it.
// - Lights, fog and exposure are bound by Babylon's own functions once per program and pass, not once per draw.
// - Babylon's records of what is bound stay true, so normal draws and draws through a lane can follow each other in any order.
// - Lifetime: a lane lies on its part (SubMesh) and goes with it, or when its program is changed. It holds the textures of its own
//   material, nothing of the scene: lights, shadow maps and buffers are held for one pass only (closePass lets go of them).
//
// Written against the inside of Babylon 9.31.0; with any other version nothing is replaced. Off: ?fast-lane=0, or ?fast=0 for all of them.
const LANE=Symbol('lane'),DEEP=Symbol('the lane for its depth alone'),LOST=Symbol('how often a note was lost or refused'),OWNER=Symbol('the lane these switches belong to'),PROGRAM=Symbol('bound in this pass'),PAINT=Symbol('what the buffer was filled from'),SENT=Symbol('instances in the buffers'),STILL=Symbol('found where it was, in this pass');
// There from the start on every part (same-shape.js), so that all parts are laid out alike.
later('part',LANE,LOST,DEEP);
// By lane, Babylon's way, notes made, notes looked through after something rare; lists of instances kept and packed anew; why no note was made.
export const laneCounts={lane:0,native:0,made:0,looked:0,kept:0,packed:0,why:Object.create(null),rose:Object.create(null),shade:0,plainShade:0,lookedShade:0,target:0,begun:0,around:0,unseen:0,litStill:0,litNew:0,listed:0,told:0,whyShade:Object.create(null)};
export function setDrawLane(value){on=!!value;}
let on=fastSwitch('lane',setDrawLane,laneCounts);
export const drawLaneOn=()=>on;

const ownerOf=(prototype,name)=>{while(prototype&&!Object.hasOwn(prototype,name))prototype=Object.getPrototypeOf(prototype);return prototype??null;};
const paintOwner=ownerOf(PBRMaterial?.prototype,'bindForSubMesh'),paintBind=paintOwner?.bindForSubMesh,classicOwner=ownerOf(StandardMaterial?.prototype,'bindForSubMesh'),classicBind=classicOwner?.bindForSubMesh;
const nativeRender=Mesh.prototype.render,nativeManager=RenderingManager.prototype.render;
const shaderReady=ShaderMaterial?.prototype?.isReady,shaderBind=ShaderMaterial?.prototype?.bind;
const PBR=1,CLASSIC=2,INK=3,NONE=Object.freeze([]),{fround,sqrt}=Math;
const no=why=>{laneCounts.why[why]=(laneCounts.why[why]??0)+1;return null;};
// `epoch` rises when something rare has happened to any mesh, geometry, light or program. `stamp` is new for every pass and after every stranger's listener.
let epoch=1,stamp=1;
/** For code that changes a mesh past Babylon's own functions: every note is looked through before it is used again. */
export function stirLanes(){epoch++;}
const heardBy=list=>list!==null&&list!==undefined&&list._observers.length!==0;
const harmless=list=>{const all=list._observers;for(let i=0;i<all.length;i++)if(all[i].callback[QUIET]!==true)return false;return true;};
function tell(list,mesh){const quiet=harmless(list);list.notifyObservers(mesh);if(!quiet)stamp++;}

// ---- One pass -------------------------------------------------------------------------------------------------------------------------
// Everything that is the same for all draws of the main drawing. `open` is false whenever a lane may not be used.
const pass={open:false,id:0,scene:null,engine:null,renderPass:0,view:-1,camera:null,eyeDone:false,environment:null,foggy:false,programs:[],used:0,before:[],after:[],restful:true};
const clipped=one=>!!(one.clipPlane||one.clipPlane2||one.clipPlane3||one.clipPlane4||one.clipPlane5||one.clipPlane6);
function plainPass(scene,engine){
 const f=engine._features,camera=scene.activeCamera;
 return engine.webGLVersion>1&&!engine.isWebGPU&&engine.supportsUniformBuffers&&f.useUBOBindingCache&&!f.trackUbosInFrame&&!f.needToAlwaysBindUniformBuffers&&!engine.snapshotRendering&&!engine._contextWasLost&&
  !!camera&&!(scene.activeCameras?.length>1)&&!camera._renderingMultiview&&!clipped(scene)&&!scene.prePassRenderer&&!scene._mirroredCameraPosition&&!scene.useOrderIndependentTransparency&&!scene.needsPreviousWorldMatrices&&
  !scene.floatingOriginMode&&!scene.forceWireframe&&!scene.forcePointsCloud&&scene.texturesEnabled&&scene.lightsEnabled&&scene.performancePriority===0&&
  MaterialHelperGeometryRendering.GetConfiguration(engine.currentRenderPassId)===undefined;
}
// The steps other parts of the engine take before and after each mesh. Babylon's outline renderer does nothing for a mesh that has no such outline (holds()
// asks); one that only looks at meshes whose own draw it has heard of says so (afterOwnDraw, village-outlines.js).
function stepsOf(stage,into){
 let n=0;for(let i=0;i<stage.length;i++){const step=stage[i];if(step.component?.name==='Outline')continue;into[n++]=step;}into.length=n;
}
// The engine is one object with some 145 fields. Past 128 V8 keeps an object as a hash table, and every one of the thousands of times a picture asks it for
// something is a search. An object that becomes somebody's prototype gets a fixed layout again, whatever its size; nothing else changes.
const shaped=new WeakSet();let shape=null;
function Shape(object){if(shape!==null&&typeof shape.property){const done=shape;shape=Shape.prototype=null;return done;}shape=Shape.prototype=object??Object.create(null);return new Shape();}
function fixedShape(object){if(shaped.has(object))return;shaped.add(object);for(let i=0;i<=10;i++)Shape();Shape(object);}
function openPass(scene){
 const engine=scene.getEngine();listen(engine.frameId);pass.open=plainPass(scene,engine);pass.id++;stamp++;if(!pass.open){epoch++;return;}
 const camera=scene.activeCamera;if(pass.view!==camera.mode){pass.view=camera.mode;epoch++;}
 fixedShape(engine);pass.scene=scene;pass.engine=engine;pass.renderPass=engine.currentRenderPassId;pass.camera=camera;pass.environment=scene.environmentTexture??null;pass.eyeDone=false;pass.foggy=scene.fogEnabled&&scene.fogMode!==0;
 stepsOf(scene._beforeRenderingMeshStage,pass.before);stepsOf(scene._afterRenderingMeshStage,pass.after);
 pass.restful=true;for(let i=0;i<pass.after.length;i++)if(pass.after[i].component?.afterOwnDraw!==true)pass.restful=false;
}
// Nothing of a map may be held once the pass is over.
function closePass(){
 pass.open=false;pass.scene=pass.engine=pass.camera=pass.environment=null;pass.before.fill(null);pass.after.fill(null);
 for(let i=0;i<pass.used;i++){pass.programs[i].release();pass.programs[i]=null;}pass.used=0;
}

// What one program has been given in this pass: lights, fog, exposure. Babylon's own functions do it, on the first draw with the program.
let nextProgSeq=1;
class ProgramNotes{
 constructor(effect,pipe){
  this.pass=0;this.lights=-1;this.count=0;this.slots=[];this.buffers=[];this.look=null;this.sceneSlot=undefined;this.shade=0;this.units=[];this.uniforms=[];this.maps=[];this.depth=[];this.held=0;
  this.seq=nextProgSeq++;this.anchorId=0;
  // Where each picture's name lies in the program, in Babylon's order; and whether anybody listens when the program is taken.
  this.places=effect.getSamplers().map(name=>effect.getUniform(name)??null);this.program=pipe.program;
 }
 // All places, not only those in use now: a program can be bound twice in a picture, first with three lights, then with one.
 release(){this.buffers.fill(null);this.maps.fill(null);this.look=null;this.pass=0;this.lights=-1;}
}
// Every row of lights that a mesh has had, by the numbers of the lights: the same row, the same number.
const rows=new Map();
function lightsOf(mesh,most){
 const list=mesh._lightSources,n=list.length<most?list.length:most;let words='';for(let i=0;i<n;i++)words+=list[i].uniqueId+' ';
 let row=rows.get(words);if(row===undefined){if(rows.size>4000){rows.clear();epoch++;stamp++;}row=nextRow++;rows.set(words,row);}return row;
}
let nextRow=1;
const LIGHT=Array.from({length:32},(_,i)=>'Light'+i);
// While `listening`, every texture Babylon sets is written down here. The entries are used again and again.
const heard=[];let listening=false,count=0;
function hear(unit,uniform,texture,name,depth){let e=heard[count];if(e===undefined)e=heard[count]={unit:0,uniform:null,texture:null,name:'',depth:false};count++;e.unit=unit;e.uniform=uniform;e.texture=texture;e.name=name;e.depth=depth;}
const deaf=()=>{for(let i=0;i<count;i++){heard[i].uniform=null;heard[i].texture=null;}count=0;listening=false;};
const LIGHT_MAP=/^(shadowTexture|depthTexture|projectionLightTexture|iesLightTexture|lightDataTexture|tileMaskTexture|areaLight)/,ofLight=new Map();
const lightMap=name=>{let is=ofLight.get(name);if(is===undefined)ofLight.set(name,is=LIGHT_MAP.test(name));return is;};
function bindProgram(notes,lane,mesh,material,effect,defines){
 const scene=pass.scene;
 if(notes.pass!==pass.id){notes.pass=pass.id;pass.programs[pass.used++]=notes;}
 count=0;listening=true;
 try{
  if(!material._disableLighting)BindLights(scene,mesh,effect,defines,lane.most);
  BindFogParameters(scene,mesh,effect,lane.kind===PBR);
  const look=material._imageProcessingConfiguration;
  if(lane.kind===PBR)look.bind(effect);else if(look&&!look.applyByPostProcess)look.bind(effect);
  notes.look=look;notes.held=0;
  for(let i=0;i<count;i++){const e=heard[i];if(lightMap(e.name)){const k=notes.held++;notes.units[k]=e.unit;notes.uniforms[k]=e.uniform;notes.maps[k]=e.texture;notes.depth[k]=e.depth;}}
 }finally{deaf();}
 const list=mesh._lightSources,names=effect._uniformBuffersNames;notes.lights=lane.lights;notes.count=material._disableLighting?0:Math.min(list.length,lane.most);
 for(let i=0;i<notes.count;i++){notes.slots[i]=names[LIGHT[i]];notes.buffers[i]=list[i]._uniformBuffer;}
 notes.sceneSlot=names.Scene;
}

// ---- The numbers of a material that Babylon reads without being told of a change ---------------------------------------------------------
class TextureNotes{
 constructor(texture){this.texture=texture;this.index=texture.coordinatesIndex;this.level=texture.level;this.matrix=texture.getTextureMatrix().updateFlag;}
 same(){const t=this.texture;return t.coordinatesIndex===this.index&&t.level===this.level&&t.getTextureMatrix().updateFlag===this.matrix;}
}
const textureNotes=list=>list.filter(Boolean).map(t=>new TextureNotes(t));
const sameTextures=list=>{for(let i=0;i<list.length;i++)if(!list[i].same())return false;return true;};
// Which picture lies in which slot belongs to the lane (it knows their units). Setting one marks the material, except while its dirty mechanism is blocked.
class PaintSlots{
 constructor(m){this.t0=m._albedoTexture;this.t1=m._baseWeightTexture;this.t2=m._baseDiffuseRoughnessTexture;this.t3=m._ambientTexture;this.t4=m._opacityTexture;this.t5=m._emissiveTexture;this.t6=m._lightmapTexture;this.t7=m._metallicTexture;this.t8=m._reflectivityTexture;this.t9=m._metallicReflectanceTexture;this.t10=m._reflectanceTexture;this.t11=m._microSurfaceTexture;this.t12=m._bumpTexture;this.t13=m._environmentBRDFTexture;}
 same(m){return m._albedoTexture===this.t0&&m._baseWeightTexture===this.t1&&m._baseDiffuseRoughnessTexture===this.t2&&m._ambientTexture===this.t3&&m._opacityTexture===this.t4&&m._emissiveTexture===this.t5&&m._lightmapTexture===this.t6&&m._metallicTexture===this.t7&&m._reflectivityTexture===this.t8&&m._metallicReflectanceTexture===this.t9&&m._reflectanceTexture===this.t10&&m._microSurfaceTexture===this.t11&&m._bumpTexture===this.t12&&m._environmentBRDFTexture===this.t13;}
 list(){return [this.t0,this.t1,this.t2,this.t3,this.t4,this.t5,this.t6,this.t7,this.t8,this.t9,this.t10,this.t11,this.t12].filter(Boolean);}
 all(){return [...new Set([...this.list(),this.t13])].filter(Boolean);}
}
class ClassicSlots{
 constructor(m){this.t0=m._diffuseTexture;this.t1=m._ambientTexture;this.t2=m._opacityTexture;this.t3=m._emissiveTexture;this.t4=m._lightmapTexture;this.t5=m._specularTexture;this.t6=m._bumpTexture;}
 same(m){return m._diffuseTexture===this.t0&&m._ambientTexture===this.t1&&m._opacityTexture===this.t2&&m._emissiveTexture===this.t3&&m._lightmapTexture===this.t4&&m._specularTexture===this.t5&&m._bumpTexture===this.t6;}
 list(){return [this.t0,this.t1,this.t2,this.t3,this.t4,this.t5,this.t6].filter(Boolean);}
 all(){return [...new Set(this.list())];}
}
// PBRBaseMaterial.bindForSubMesh, in its order.
class PaintNumbers{
 constructor(m,scene,list){
  this.list=textureNotes(list);
  this.n0=m._ambientTextureStrength;this.n1=m._ambientTextureImpactOnAnalyticalLights;this.n2=m._parallaxScaleBias;this.n3=m._disableBumpMap;this.n4=m._invertNormalMapX;this.n5=m._invertNormalMapY;
  this.n6=m._metallic;this.n7=m._roughness;this.n8=m.subSurface?._indexOfRefraction;this.n9=m.subSurface?._linkRefractionWithTransparency;this.n10=m._metallicF0Factor;this.n11=m._microSurface;this.n12=m._alpha;this.n13=m._baseWeight;this.n14=m._baseDiffuseRoughness;
  this.n15=m._directIntensity;this.n16=m._emissiveIntensity;this.n17=m._environmentIntensity;this.n18=m._specularIntensity;this.n19=scene.environmentIntensity;this.n20=m.debugLimit;this.n21=m.debugFactor;
  const a=m._metallicReflectanceColor,b=m._reflectivityColor,c=m._emissiveColor,d=m._albedoColor,e=m._ambientColor,f=scene.ambientColor,g=m._reflectionColor;
  this.a0=a.r;this.a1=a.g;this.a2=a.b;this.b0=b.r;this.b1=b.g;this.b2=b.b;this.c0=c.r;this.c1=c.g;this.c2=c.b;this.d0=d.r;this.d1=d.g;this.d2=d.b;this.e0=e.r;this.e1=e.g;this.e2=e.b;this.f0=f.r;this.f1=f.g;this.f2=f.b;this.g0=g.r;this.g1=g.g;this.g2=g.b;
 }
 same(m,scene){
  const a=m._metallicReflectanceColor,b=m._reflectivityColor,c=m._emissiveColor,d=m._albedoColor,e=m._ambientColor,f=scene.ambientColor,g=m._reflectionColor,s=m.subSurface;
  return this.n0===m._ambientTextureStrength&&this.n1===m._ambientTextureImpactOnAnalyticalLights&&this.n2===m._parallaxScaleBias&&this.n3===m._disableBumpMap&&this.n4===m._invertNormalMapX&&this.n5===m._invertNormalMapY&&
   this.n6===m._metallic&&this.n7===m._roughness&&this.n8===s?._indexOfRefraction&&this.n9===s?._linkRefractionWithTransparency&&this.n10===m._metallicF0Factor&&this.n11===m._microSurface&&this.n12===m._alpha&&this.n13===m._baseWeight&&this.n14===m._baseDiffuseRoughness&&
   this.n15===m._directIntensity&&this.n16===m._emissiveIntensity&&this.n17===m._environmentIntensity&&this.n18===m._specularIntensity&&this.n19===scene.environmentIntensity&&this.n20===m.debugLimit&&this.n21===m.debugFactor&&
   this.a0===a.r&&this.a1===a.g&&this.a2===a.b&&this.b0===b.r&&this.b1===b.g&&this.b2===b.b&&this.c0===c.r&&this.c1===c.g&&this.c2===c.b&&this.d0===d.r&&this.d1===d.g&&this.d2===d.b&&this.e0===e.r&&this.e1===e.g&&this.e2===e.b&&this.f0===f.r&&this.f1===f.g&&this.f2===f.b&&this.g0===g.r&&this.g1===g.g&&this.g2===g.b&&sameTextures(this.list);
 }
}
// StandardMaterial.bindForSubMesh.
class ClassicNumbers{
 constructor(m,scene,list){
  this.list=textureNotes(list);
  this.n0=m.alphaCutOff;this.n1=m.roughness;this.n2=m.parallaxScaleBias;this.n3=m._invertNormalMapX;this.n4=m._invertNormalMapY;this.n5=m.specularPower;this.n6=m._alpha;
  const a=m.specularColor,b=m.emissiveColor,c=m.diffuseColor,d=m.ambientColor,e=scene.ambientColor;
  this.a0=a.r;this.a1=a.g;this.a2=a.b;this.b0=b.r;this.b1=b.g;this.b2=b.b;this.c0=c.r;this.c1=c.g;this.c2=c.b;this.d0=d.r;this.d1=d.g;this.d2=d.b;this.e0=e.r;this.e1=e.g;this.e2=e.b;
 }
 same(m,scene){
  const a=m.specularColor,b=m.emissiveColor,c=m.diffuseColor,d=m.ambientColor,e=scene.ambientColor;
  return this.n0===m.alphaCutOff&&this.n1===m.roughness&&this.n2===m.parallaxScaleBias&&this.n3===m._invertNormalMapX&&this.n4===m._invertNormalMapY&&this.n5===m.specularPower&&this.n6===m._alpha&&
   this.a0===a.r&&this.a1===a.g&&this.a2===a.b&&this.b0===b.r&&this.b1===b.g&&this.b2===b.b&&this.c0===c.r&&this.c1===c.g&&this.c2===c.b&&this.d0===d.r&&this.d1===d.g&&this.d2===d.b&&this.e0===e.r&&this.e1===e.g&&this.e2===e.b&&sameTextures(this.list);
 }
}
const numbersOf=(kind,m,scene,slots)=>new (kind===PBR?PaintNumbers:ClassicNumbers)(m,scene,slots.list());

// A material as its parts need it, looked through once per picture (and again after a stranger's listener).
// It lies on the material's uniform buffer: what counts is what that buffer was filled from, whoever drew last.
class Paint{
 constructor(kind,material){
  this.kind=kind;this.material=material;this.stamp=0;this.good=false;this.same=false;this.numbers=null;this.active=null;
  this.block=kind===INK?null:material._uniformBuffer;this.slots=kind===PBR?new PaintSlots(material):kind===CLASSIC?new ClassicSlots(material):null;
  this.sets=new WeakMap();this.pictures=this.slots===null?NONE:this.slots.all();this.inner=this.pictures.map(()=>null);
  const manager=material.pluginManager;this.plugins=manager?manager._plugins.length:0;this.working=manager?manager._activePlugins.length:0;
  this.cameraAt=this.block===null?undefined:this.block._uniformLocations.cameraInfo;this.hexAt=this.block===null?undefined:this.block._uniformLocations.vTextureRepetitionHexTilingParams;
  // How it is drawn, as it stands now.
  this.cull=true;this.cullBack=true;this.sided=true;this.orientation=null;this.zOffset=0;this.zUnits=0;this.stencil=null;this.alphaMode=2;this.forceDepth=false;this.noDepth=false;this.noColour=false;this.depthFunction=0;
  this.frozen=false;this.look=null;this.unbound=false;this.loud=false;this.words=kind===INK?[...material._options.defines]:NONE;
 }
 /** Is it a material a lane can draw, and are its numbers those in the buffer? */
 check(scene){
  const m=this.material;this.stamp=stamp;this.good=false;
  if(m.checkReadyOnEveryCall&&!m._needDepthPrePass||m._fillMode!==0||m.separateCullingPass||m._alphaMode.length!==1||m.useLogarithmicDepth||m.useVertexPulling||clipped(m))return;
  this.cull=m._backFaceCulling;this.cullBack=m.cullBackFaces;this.orientation=m.sideOrientation;this.sided=m._backFaceCulling||m.sideOrientation!==null||!!m._twoSidedLighting;this.zOffset=m.zOffset;this.zUnits=m.zOffsetUnits;this.stencil=m.stencil;
  this.alphaMode=m._alphaMode[0];this.forceDepth=m.forceDepthWrite;this.noDepth=m.disableDepthWrite;this.noColour=m.disableColorWrite;this.depthFunction=m.depthFunction;this.unbound=!!m._onUnBindObservable;this.loud=heardBy(m._onBindObservable)&&!harmless(m._onBindObservable);this.active=null;
  if(this.kind===INK){this.good=this.inkCheck(m);return;}
  const manager=m.pluginManager,block=this.block;
  if(m._uniformBuffer!==block||(manager?manager._plugins.length!==this.plugins||manager._activePlugins.length!==this.working:this.plugins!==0)||!this.slots.same(m))return;
  if(this.kind===PBR?pass.environment!==null||m._reflectionTexture:m._reflectionTexture||m._refractionTexture)return;
  this.frozen=m.checkReadyOnlyOnce===true;this.look=m._imageProcessingConfiguration;this.same=this.numbers!==null&&this.numbers.same(m,scene);
  for(let i=0;i<this.pictures.length;i++)this.inner[i]=settled(this.pictures[i]);
  // The lens and the way a picture repeats: written for every draw by Babylon, the same for all of them.
  const camera=pass.camera,data=block._bufferData,c=this.cameraAt,h=this.hexAt,hex=m.textureRepetitionHexTilingParams;
  if(c!==undefined&&(data[c]!==fround(camera.minZ)||data[c+1]!==fround(camera.maxZ)||data[c+2]!==0||data[c+3]!==0))block.updateFloat4('cameraInfo',camera.minZ,camera.maxZ,0,0);
  if(h!==undefined&&(data[h]!==fround(hex[0])||data[h+1]!==fround(hex[1])||data[h+2]!==fround(hex[2])||data[h+3]!==fround(hex[3])))block.updateFloat4('vTextureRepetitionHexTilingParams',hex[0],hex[1],hex[2],hex[3]);
  this.good=true;
 }
 inkCheck(m){
  if(m.customShaderNameResolve||m._multiview||m._vertexPullingMetadata||!sameWords(this.words,m._options.defines))return false;
  for(const name in m._textures)if(!m._textures[name].isReady())return false;
  return true;
 }
}
const sameWords=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
// A flat picture that is there, with the wrapping and filtering it was given last: what the graphics chip knows it by. null: still loading, a film, a cube,
// changed settings: Babylon's affair.
function settled(texture){
 const inner=texture._texture;
 return inner&&inner.isReady&&texture.delayLoadState!==4&&!texture.video&&inner._cachedWrapU===texture.wrapU&&inner._cachedWrapV===texture.wrapV&&!inner.isCube&&!inner.is3D&&!inner.is2DArray&&!inner.isMultiview&&
  inner._cachedAnisotropicFilteringLevel===(inner.samplingMode===11||inner.samplingMode===3||inner.samplingMode===2?texture.anisotropicFilteringLevel:1)&&texture.isReady()?inner:null;
}
/** The note of a material, made anew if what it holds is no longer what the material wears. */
function paintOf(kind,material){
 const place=kind===INK?material:material._uniformBuffer;let paint=place[PAINT];
 if(paint===undefined||paint.kind!==kind||paint.material!==material||kind===INK&&!sameWords(paint.words,material._options.defines)||kind!==INK&&(paint.block!==place||!paint.slots.same(material)||(material.pluginManager?._plugins.length??0)!==paint.plugins||(material.pluginManager?._activePlugins.length??0)!==paint.working))paint=place[PAINT]=new Paint(kind,material);
 return paint;
}

// ---- The note itself --------------------------------------------------------------------------------------------------------------------
class Lane{
 constructor(){
  // Every field in the same order for every kind: one shape, so V8 reads all of them the same quick way.
  this.epoch=0;this.kind=0;this.renderPass=-1;this.view=0;this.used=0;this.last=0;this.instanced=false;this.thin=false;this.bones=false;this.boneTexture=false;this.morphs=false;
  this.part=null;this.mesh=null;this.info=null;this.data=null;this.node=null;this.store=null;
  this.material=null;this.paint=null;this.wrapper=null;this.effect=null;this.pipe=null;this.program=null;this.defines=null;this.block=null;this.slot=undefined;
  this.world=null;this.visibility=null;this.array=null;this.index=null;this.runs=null;this.units=NONE;this.uniforms=NONE;this.which=NONE;this.names=NONE;
  this.soft=NONE;this.extra=NONE;this.asks=NONE;this.skeleton=null;this.boneUnit=-1;this.bonePlace=null;this.most=0;this.lights=0;
  this.own=true;this.deep=false;this.skin=0;this.influencers=0;this.colour=false;this.tint=false;this.fog=false;this.tested=false;this.sizes=0;this.inkWorld=false;this.inkWorldView=false;this.inkWhole=false;this.inkEye=false;
 }
}
const OWN_SWITCHES=['isReadyForSubMesh','prepareDefines','prepareDefinesBeforeAttributes'];
const asking=plugin=>OWN_SWITCHES.some(name=>plugin[name]!==MaterialPluginBase.prototype[name]);
// Parts of Babylon's own that are switched off return at once; switching one on marks the material.
const idle=(plugin,m)=>plugin===m.brdf||plugin===m.subSurface&&!plugin.isRefractionEnabled&&!plugin.isTranslucencyEnabled&&!plugin.isScatteringEnabled||(plugin===m.clearCoat||plugin===m.iridescence||plugin===m.anisotropy||plugin===m.sheen||plugin===m.detailMap)&&!plugin.isEnabled;
const ofBabylon=(plugin,m)=>plugin===m.brdf||plugin===m.clearCoat||plugin===m.iridescence||plugin===m.anisotropy||plugin===m.sheen||plugin===m.subSurface||plugin===m.detailMap;
// 0: no bones; 1: in a texture; more: as so many matrices.
const skinOf=mesh=>{const skeleton=mesh.skeleton;return !skeleton||!mesh.computeBonesUsingShaders||!mesh.useBones?0:skeleton.isUsingTextureForMatrices?1:skeleton.bones.length+2;};
const sizesOf=o=>o.defines.length+1e3*o.attributes.length+1e6*o.uniforms.length+1e9*o.samplers.length;

/** After a draw Babylon's way: can the next one take the short way? Returns the note or null, and counts why not. */
function makeLane(mesh,part,wrapper,material,read){
 const ink=material.isReady===shaderReady&&material.bind===shaderBind,kind=ink?INK:material.bindForSubMesh===paintBind?PBR:material.bindForSubMesh===classicBind?CLASSIC:0;if(!kind)return no('another kind of material');
 const effect=wrapper.effect,defines=wrapper.defines;if(!effect?._isReady||!effect._pipelineContext?.program||!defines||(typeof defines==='string')!==ink||defines._isDirty||!wrapper._wasPreviouslyReady)return no('not ready');
 // A clear thing whose depth is drawn first (needDepthPrePass) is asked on every call only because it has two programs that take turns: here each has its own note.
 if(material.checkReadyOnEveryCall&&!material._needDepthPrePass)return no('asks on every call');
 if(material._alphaMode.length!==1||material.separateCullingPass||material._fillMode!==0||material.useLogarithmicDepth||material.useVertexPulling||material._vertexPullingMetadata||clipped(material))return no('special state');
 if(mesh.renderOutline||mesh.renderOverlay)return no('an outline of the engine');
 if(effect.onBind||effect._onBindObservable)return no('somebody listens to the program');
 const lane=new Lane(),pipe=effect._pipelineContext;
 lane.kind=kind;lane.renderPass=pass.renderPass;lane.view=pass.view;lane.part=part;lane.mesh=mesh;lane.info=mesh._internalAbstractMeshDataInfo;lane.data=mesh._internalMeshDataInfo;lane.node=mesh._nodeDataStorage;lane.store=mesh._instanceDataStorage;
 lane.material=material;lane.wrapper=wrapper;lane.effect=effect;lane.pipe=pipe;lane.defines=defines;lane.instanced=wrapper._wasPreviouslyUsingInstances===true;lane.thin=mesh.hasThinInstances;lane.deep=!pass.engine._colorWrite;lane.own=material._storeEffectOnSubMeshes;
 lane.last=mesh.metadata?.moonforestOutline===true?INK_LAST:0;
 let notes=pipe[PROGRAM];if(notes===undefined||notes.program!==pipe.program)notes=pipe[PROGRAM]=new ProgramNotes(effect,pipe);lane.program=notes;
 if(!(ink?inkLane:paintLane)(lane,mesh,part,wrapper,material,effect,defines,read))return null;
 laneCounts.made++;return lane;
}
function paintLane(lane,mesh,part,wrapper,material,effect,defines,read){
 const {kind,pipe}=lane;
 if(!material._storeEffectOnSubMeshes||!material._uniformBuffer?.useUbo||material._uniformBuffer._trackUBOsInFrame||!material._useUBO)return no('no uniform buffer');
 if(defines.OBJECTSPACE_NORMALMAP||defines.BAKED_VERTEX_ANIMATION_TEXTURE||defines.PREPASS||defines.DEPTHPREPASS!==lane.deep||defines.LOGARITHMICDEPTH||defines.CLUSTLIGHT_BATCH||defines.AREALIGHTUSED||defines.ORDER_INDEPENDENT_TRANSPARENCY)return no('special switches');
 if(effect._bonesComputationForcedToCPU)return no('bones on the processor');
 if(kind===PBR?(material._reflectionTexture||pass.environment||material.realTimeFiltering||material.subSurface?.refractionTexture):(material._reflectionTexture||material._refractionTexture||defines.FRESNEL))return no('reflection');
 const manager=material.pluginManager,paint=lane.paint=paintOf(kind,material),u=pipe._uniforms;
 lane.block=material._uniformBuffer;lane.slot=effect._uniformBuffersNames.Material;lane.most=material._maxSimultaneousLights;lane.world=u.world??null;lane.visibility=u.visibility??null;
 lane.bones=!!(mesh.useBones&&mesh.computeBonesUsingShaders&&mesh.skeleton);lane.skeleton=mesh.skeleton??null;lane.boneTexture=lane.bones&&mesh.skeleton.isUsingTextureForMatrices&&effect.getUniformIndex('boneTextureInfo')>-1;
 lane.soft=(manager?._activePlugins??NONE).filter(p=>p.bindForSubMesh!==MaterialPluginBase.prototype.bindForSubMesh&&!idle(p,material));
 lane.extra=(manager?._activePluginsForExtraEvents??NONE).filter(p=>p.hardBindForSubMesh!==MaterialPluginBase.prototype.hardBindForSubMesh);
 // Parts that have a word in whether the program is still the right one: they are asked for every draw, as Babylon does.
 lane.asks=(manager?._activePlugins??NONE).filter(p=>!ofBabylon(p,material)&&asking(p));
 lane.morphs=!!defines.NUM_MORPH_INFLUENCERS;if(lane.boneTexture){lane.boneUnit=effect._samplers.boneSampler??-1;lane.bonePlace=effect._uniforms.boneSampler??null;if(lane.boneUnit<0||!lane.bonePlace)return no('bones without a place');}
 // Which picture lies on which unit is the same for all who are drawn with this paint and this program.
 let set=read?undefined:paint.sets.get(effect);
 if(read){
  set={units:[],uniforms:[],which:[],names:[]};
  for(let i=0;i<count;i++){const {unit,uniform,texture,name,depth}=heard[i];if(depth||set.units.includes(unit))continue;const which=paint.pictures.indexOf(texture);if(which<0)continue;
   if(texture.isCube||texture.is3D||texture.is2DArray||texture.video)return no('a texture that is not flat');
   set.units.push(unit);set.uniforms.push(uniform);set.which.push(which);set.names.push(name);
  }
  paint.sets.set(effect,set);
 }else if(set===undefined)return no('drawn right after its like');
 lane.units=set.units;lane.uniforms=set.uniforms;lane.which=set.which;lane.names=set.names;
 if(!lane.deep)defines[OWNER]=lane;return true;
}
// A ShaderMaterial joins its switches into one text for every draw, to see whether the program is still the right one. The note keeps what of the mesh
// went into that text. Its program lies with the part, or (village-outlines.js asks for it) one for everybody who wears the material: then the program is
// put back as Babylon would when the wearers differ, from the note instead of from the text of the whole shader.
function inkLane(lane,mesh,part,wrapper,material){
 const o=material._options,info=lane.info;if(lane.deep)return no('ink without colour');
 if(material.customShaderNameResolve||material._multiview)return no('special state');
 if(o.uniformBuffers?.length||mesh.morphTargetManager||mesh.bakedVertexAnimationManager||Object.keys(material._internalTextures).length)return no('ink with morphs or buffers');
 lane.paint=paintOf(INK,material);lane.skeleton=mesh.skeleton??null;lane.skin=skinOf(mesh);lane.influencers=info._numBoneInfluencers;lane.colour=mesh.isVerticesDataPresent('color');lane.tint=mesh.isVerticesDataPresent('instanceColor');
 lane.fog=pass.foggy&&info._applyFog;lane.tested=material.needAlphaTestingForMesh(mesh);lane.sizes=sizesOf(o);
 const has=name=>o.uniforms.indexOf(name)!==-1;lane.inkWorld=has('world');lane.inkWorldView=has('worldView');lane.inkWhole=has('worldViewProjection');lane.inkEye=has('view');return true;
}

// ---- Listening for what happens rarely -------------------------------------------------------------------------------------------------------
// Everything a lane takes for granted between two of these. After one of them the notes concerned are looked through once (holds()): those of the mesh,
// the shape or the part it happened to; all of them only when it is about a program or a whole material.
const ears=[],note=name=>{laneCounts.rose[name]=(laneCounts.rose[name]??0)+1;};
const stirPart=part=>{
 const lane=part[LANE],deep=part[DEEP],all=part._drawWrappers;if(lane!==undefined)lane.epoch=0;if(deep!==undefined)deep.epoch=0;
 // Those for other cameras and for the shadow maps.
 if(all)for(let i=0;i<all.length;i++){const one=all[i];if(!one)continue;const other=one[LANE],dark=one[SHADE];if(other!==undefined)other.epoch=0;if(dark!==undefined)dark.epoch=0;}
};
const stirMesh=mesh=>{const parts=mesh.subMeshes;if(parts)for(let i=0;i<parts.length;i++)stirPart(parts[i]);const md=mesh.metadata;if(md){if(md.oneShade?.mesh&&md.oneShade.mesh!==mesh)stirMesh(md.oneShade.mesh);if(md.shadowStandIn&&md.shadowStandIn!==mesh)stirMesh(md.shadowStandIn);}};
const stirShape=(shape,first)=>{const all=shape._meshes;if(all)for(let i=0;i<all.length;i++)stirMesh(all[i]);if(first instanceof AbstractMesh)stirMesh(first);};
const stirAll=()=>{epoch++;},forget=defines=>{const lane=defines[OWNER];if(lane!==undefined){lane.epoch=0;const deep=lane.part[DEEP];if(deep!==undefined)deep.epoch=0;}};
const stirMaterial=mat=>{
 if(!staticBatchOn()){stirAll();return;}
 const sc=mat?._scene;if(!sc?.meshes){stirAll();return;}
 const all=sc.meshes;for(let i=0;i<all.length;i++){const m=all[i];if(m.material===mat||m._internalAbstractMeshDataInfo?._material===mat)stirMesh(m);}
 staticBatchStats.materialEpochSkips++;
};
// Somebody may put a function of his own over one of these later (a part of the engine that is loaded late, a part of the game). So the place itself is ours: what is laid
// there is heard at once and called through ours. (Asked in every picture, thirty-one times by name, that was a hundredth of the script on the plains.) What is put there
// past that (Object.defineProperty) is found within 64 pictures.
const wrapped=(name,native,what,quiet)=>typeof native==='function'?function(...args){if(!quiet)note(name);what(this,args[0]);return native.apply(this,args);}:native;
const heardAs=(prototype,name,setter)=>setter?prototype.__lookupSetter__(name):prototype[name];
let again=false;
function before(prototype,names,what,quiet=false){
 for(const name of names){
  const ear={prototype,name,mine:undefined,setter:false};ears.push(ear);const owner=ownerOf(prototype,name)??prototype,old=Object.getOwnPropertyDescriptor(owner,name);
  if(old?.get?.[EAR]!==undefined){ear.mine=owner[name];continue;}if(old&&(!old.configurable||old.get)){ear.mine=owner[name];continue;}
  let now=ear.mine=wrapped(name,owner[name],what,quiet);const get=()=>now;get[EAR]=true;
  Object.defineProperty(owner,name,{configurable:true,enumerable:old?.enumerable??true,get,set(value){
   if(this===owner){now=ear.mine=wrapped(name,value,what,quiet);epoch++;note('listen');return;}
   // On one mesh, or on a class below: there it lies like any other value, and a class is listened to anew.
   Object.defineProperty(this,name,{value,writable:true,configurable:true,enumerable:true});if(Object.hasOwn(this,'constructor'))again=true;
  }});
 }
}
function beforeSet(prototype,names){
 for(const name of names){const owner=ownerOf(prototype,name),d=owner&&Object.getOwnPropertyDescriptor(owner,name);let mine=d?.set;if(d?.set&&d.configurable&&d.set[EAR]!==true){mine=function(value){note(name);stirMesh(this);d.set.call(this,value);};mine[EAR]=true;Object.defineProperty(owner,name,{...d,set:mine});}ears.push({prototype,name,mine,setter:true});}
}
const EAR=Symbol('one of ours');let heardAt=-1,round=0;
function listen(frame=-1){
 if(frame!==-1&&frame===heardAt)return;heardAt=frame;if(ears.length!==0&&!again&&(++round&63)!==0)return;
 let all=ears.length!==0&&!again;for(let i=0;i<ears.length&&all;i++){const e=ears[i];all=heardAs(e.prototype,e.name,e.setter)===e.mine;}
 if(all)return;ears.length=0;again=false;epoch++;note('listen');
 before(Geometry.prototype,['_rebuild','removeVerticesData','setVerticesBuffer','setIndexBuffer','setIndices','_releaseVertexArrayObject','releaseForMesh','applyToMesh','_disposeVertexArrayObjects','dispose'],stirShape);
 before(AbstractMesh.prototype,['setMaterialForRenderPass'],stirMesh);
 before(Mesh.prototype,['_freeze','_unFreeze','_rebuild','_invalidateInstanceVertexArrayObject','convertToUnIndexedMesh','registerInstancedBuffer','thinInstanceSetBuffer','thinInstanceAdd','thinInstanceAddSelf'],stirMesh);
 before(SubMesh.prototype,['_removeDrawWrapper','_setMainDrawWrapperOverride','resetDrawCache','_rebuild'],stirPart);
 before(Effect.prototype,['_prepareEffect','_rebuildProgram','dispose'],stirAll);
 before(PBRMaterial.prototype,['markDirty'],stirMaterial);
 beforeSet(AbstractMesh.prototype,['occlusionType']);beforeSet(Mesh.prototype,['renderOutline','renderOverlay','overridenInstanceCount','isUnIndexed']);
 // The switches of one part: only that part's note. A light that comes or goes marks them, too (AbstractMesh._markSubMeshesAsLightDirty).
 before(MaterialDefines.prototype,['markAsUnprocessed','markAllAsDirty','markAsImageProcessingDirty','markAsLightDirty','markAsAttributesDirty','markAsTexturesDirty','markAsFresnelDirty','markAsMiscDirty','markAsPrePassDirty'],forget,true);
}
// Depth alone and in colour take turns on one part: two programs with the same switches but for one. Which of the two the part wears at the moment does not matter.
const BARE=Symbol('its switches without the one for depth alone'),bare=effect=>effect[BARE]??=String(effect.defines).replace('#define DEPTHPREPASS\n','');
const alike=(one,other)=>one===other||!!one&&bare(one)===bare(other);
/** Everything that was the same when the note was made and is only asked again after something rare. */
function holds(lane,part){
 const {mesh,info,material,wrapper,effect,store,kind}=lane,ink=kind===INK,geometry=mesh._geometry,hidden=mesh.__occlusionDataStorage;lane.epoch=0;laneCounts.looked++;
 if((lane.own?part._drawWrappers[pass.renderPass]:material._drawWrapper)!==wrapper||part._renderingMesh!==mesh||part._mainDrawWrapperOverride||hidden!==undefined&&hidden.occlusionType!==0||store.isFrozen||info._materialForRenderPass?.[pass.renderPass]||mesh.renderOutline||mesh.renderOverlay)return false;
 if(lane.view!==pass.view||!effect._isReady||effect._isDisposed||effect._pipelineContext!==lane.pipe||effect.onBind||effect._onBindObservable||lane.program!==lane.pipe[PROGRAM]||lane.program.program!==lane.pipe.program||wrapper._forceRebindOnNextCall)return false;
 if(!geometry||!geometry._vertexBuffers||geometry.delayLoadState===4||mesh._unIndexed||!geometry._indexBuffer||mesh.hasThinInstances!==lane.thin||store.overridenInstanceCount)return false;
 if(ink){if(lane.colour!==mesh.isVerticesDataPresent('color')||lane.tint!==mesh.isVerticesDataPresent('instanceColor'))return false;}
 else{
  const defines=lane.defines,owner=defines[OWNER];if(wrapper.defines!==defines||defines._isDirty||(lane.deep?owner===undefined||owner.part!==part||!alike(wrapper.effect,effect):owner!==lane||wrapper.effect!==effect)||!wrapper._wasPreviouslyReady||wrapper._wasPreviouslyUsingInstances!==lane.instanced)return false;
  lane.lights=material._disableLighting?0:lightsOf(mesh,lane.most);
 }
 if(!lane.instanced||lane.thin){const array=geometry._vertexArrayObjects?.[effect.key];if(array===undefined)return false;lane.array=array;lane.index=geometry._indexBuffer;lane.runs=mesh[RUNS]??null;}
 lane.epoch=epoch;return true;
}

// ---- Instances --------------------------------------------------------------------------------------------------------------------------
// Which instances lie in a source's buffers for this pass, as numbers: who (uniqueId), the mark of its matrix, its own values. Babylon packs and compares
// all of it for every draw; houses, fences and trees that stand where they stood need neither. The note lies with the buffers of the pass.
class Sent{
 constructor(){this.valid=false;this.count=0;this.list=null;this.version=undefined;this.self=false;this.selfMark=0;this.size=0;this.who=null;this.marks=null;this.values=null;this.names=[];this.widths=[];this.wide=0;this.matrices=null;this.stores=[];this.effect=null;}
 room(count,wide){if(this.size<count||this.wide<wide){this.size=Math.max(16,count*2);this.wide=wide;this.who=new Float64Array(this.size);this.marks=new Float64Array(this.size);this.values=new Float64Array(this.size*Math.max(1,wide));}}
}
// A value of one instance as up to four numbers; -1 for a kind of value that is not known here.
const four=[0,0,0,0];
function numbersIn(value){
 if(typeof value==='number'){four[0]=value;return 1;}
 if(value===null||value===undefined){four[0]=0;return 1;}
 if(value.x!==undefined){four[0]=value.x;four[1]=value.y;if(value.z===undefined)return 2;four[2]=value.z;if(value.w===undefined)return 3;four[3]=value.w;return 4;}
 if(value.r!==undefined){four[0]=value.r;four[1]=value.g;four[2]=value.b;if(value.a===undefined)return 3;four[3]=value.a;return 4;}
 return -1;
}
const marked=one=>(one._isWorldMatrixFrozen&&!one._isDirty?one._worldMatrix:one.getWorldMatrix()).updateFlag;
const nativeInstances=Mesh.prototype._renderWithInstances,nativeDraw=Mesh.prototype._draw,nativeBindDirect=Mesh.prototype._bindDirect;
function sameInstances(note,storage,mesh,list,self,effect,renderPass){
 const n=list?list.length:0;if(!note.valid||note.count!==n||note.self!==self||note.effect!==effect||n+(self?1:0)===0)return false;
 const store=mesh._userInstancedBuffersStorage,{who,marks,values,names,widths}=note;
 if(self&&note.selfMark!==mesh.getWorldMatrix().updateFlag)return false;
 // The very stores that were filled: a grown list has others. After a lost context Babylon drops its own (instancesBuffer) and leaves the old views.
 const buffers=store.renderPasses?.[renderPass]??store.vertexBuffers;if(note.matrices!==storage.instancesBuffer?.getBuffer()||note.matrices!==buffers.world0?.getBuffer())return false;
 for(let k=0;k<names.length;k++)if(note.stores[k]!==buffers[names[k]]?.getBuffer())return false;
 // active-mesh-board.js counts the changes of a list and of the places in it: the same count, nothing to look through.
 const version=storage.visibleInstances?.version;
 if(version===undefined||note.version!==version||note.list!==list){for(let i=0;i<n;i++){const one=list[i];if(who[i]!==one.uniqueId||marks[i]!==marked(one))return false;}note.version=version;note.list=version===undefined?null:list;}
 let at=0;
 for(let k=0;k<names.length;k++){
  const name=names[k],width=widths[k];
  if(width===1){for(let i=0;i<n;i++){const v=list[i].instancedBuffers[name];if(values[at++]!==(v??0))return false;}}
  else for(let i=0;i<n;i++){if(numbersIn(list[i].instancedBuffers[name])!==width)return false;for(let j=0;j<width;j++)if(values[at++]!==four[j])return false;}
 }
 return true;
}
function noteInstances(note,storage,mesh,list,self,effect,renderPass){
 note.valid=false;note.version=storage.visibleInstances?.version;note.list=note.version===undefined?null:list;const store=mesh._userInstancedBuffersStorage,kinds=mesh.instancedBuffers,n=list?list.length:0,used=effect._attributesNames;if(!store)return;
 // Values of the source itself are drawn with it; that is rare (its own mesh is hidden) and left to Babylon.
 if(self&&kinds)for(const name in kinds)if(used.includes(name))return;
 note.names.length=note.widths.length=note.stores.length=0;let wide=0;
 if(kinds&&n)for(const name in kinds)if(used.includes(name)){const width=numbersIn(list[0].instancedBuffers[name]);if(width<1)return;note.names.push(name);note.widths.push(width);wide+=width;}
 note.room(n,wide);const {who,marks,values,names,widths}=note;for(let i=0;i<n;i++){who[i]=list[i].uniqueId;marks[i]=marked(list[i]);}
 let at=0;for(let k=0;k<names.length;k++)for(let i=0;i<n;i++){if(numbersIn(list[i].instancedBuffers[names[k]])!==widths[k])return;for(let j=0;j<widths[k];j++)values[at++]=four[j];}
 const buffers=store.renderPasses?.[renderPass]??store.vertexBuffers;note.matrices=buffers.world0?.getBuffer();for(let k=0;k<names.length;k++)note.stores[k]=buffers[names[k]]?.getBuffer();
 note.count=n;note.self=self;note.selfMark=self?mesh.getWorldMatrix().updateFlag:0;note.effect=effect;note.valid=note.matrices!==undefined&&note.stores.every(Boolean);
}
// Instead of Mesh._renderWithInstances, in every pass (main drawing, shadow map, ink over a few of them). Passes that share their buffers find each
// other's instances in the note and pack anew, as Babylon always does.
function renderWithInstances(subMesh,fillMode,batch,effect,engine){
 // (list: undefined where a mesh with values for instances is drawn by itself: the ground, a house that stands once)
 const storage=batch.parent,holder=this._instanceDataStorage,scene=this._scene,list=batch.visibleInstances[subMesh._id],self=!!batch.renderSelf[subMesh._id];
 if(!on||!list&&!self||!effect||fillMode!==0||engine.isWebGPU||!(engine.webGLVersion>1)||holder.isFrozen||holder.manualUpdate||holder.forceMatrixUpdates||Mesh.INSTANCEDMESH_SORT_TRANSPARENT||this.billboardMode!==0||this.morphTargetManager||scene.needsPreviousWorldMatrices||scene.floatingOriginMode||this._draw!==nativeDraw&&this[RUNS]===undefined||this._bindDirect!==nativeBindDirect||this._unIndexed){
  const note=storage[SENT];if(note!==undefined)note.valid=false;return nativeInstances.call(this,subMesh,fillMode,batch,effect,engine);
 }
 // (one strip of the land that is kept while the lens rests: only those that reach into it, from its own buffers; what is drawn over a list, the ink of a few of them, has a list of its own)
 if(strip.crops!==null&&this[RUNS]===undefined){
  const shown=storage.visibleInstances,whole=shown?shown[scene.getRenderId()]??shown[shown.defaultRenderId]:null,ink=!!list&&list!==whole,n=strip.crops.bind(this,list??null,ink?undefined:shown?.version,self,effect,ink);
  if(n>=0){
   scene._activeIndices.addCount(subMesh.indexCount*n,false);laneCounts.kept++;
   if(n>0){const {_onBeforeDrawObservable:heard}=this._internalMeshDataInfo;if(heardBy(heard))tell(heard,this);engine.drawElementsType(0,subMesh.indexStart,subMesh.indexCount,n);engine.unbindInstanceAttributes();}return this;
  }
 }
 let note=storage[SENT];if(note===undefined)note=storage[SENT]=new Sent();
 const renderPass=engine.currentRenderPassId;
 if(!sameInstances(note,storage,this,list,self,effect,renderPass)){note.valid=false;nativeInstances.call(this,subMesh,fillMode,batch,effect,engine);noteInstances(note,storage,this,list,self,effect,renderPass);laneCounts.packed++;return this;}
 const count=note.count+(self?1:0),info=this._internalMeshDataInfo,made=this._userInstancedBuffersStorage.vertexArrayObjects,array=made?made[effect._key]:undefined;laneCounts.kept++;
 // (the ground, in a map of the outdoors drawn as one instance of itself: only what the lens sees of it, ground-squares.js)
 const runs=count===1?this[RUNS]:undefined;if(runs===undefined)scene._activeIndices.addCount(subMesh.indexCount*count,false);
 if(array!==undefined)engine.bindVertexArrayObject(array,this._geometry._indexBuffer);else this._bind(subMesh,effect,0);
 if(heardBy(info._onBeforeDrawObservable))tell(info._onBeforeDrawObservable,this);
 if(runs===undefined)engine.drawElementsType(0,subMesh.indexStart,subMesh.indexCount,count);else scene._activeIndices.addCount(runs.draw(subMesh,1),false);engine.unbindInstanceAttributes();return this;
}

// ---- One draw ---------------------------------------------------------------------------------------------------------------------------
function takeProgram(engine,effect,notes){
 engine._stencilStateComposer.stencilMaterial=undefined;if(engine._currentProgram!==notes.program){engine._currentProgram=notes.program;engine._gl.useProgram(notes.program);}
 const places=notes.places,bound=engine._boundUniforms;for(let i=0;i<places.length;i++)if(places[i]!==null)bound[i]=places[i];
 engine._currentEffect=effect;
}
function bindPicture(engine,unit,uniform,inner){
 const gl=engine._gl;engine._boundUniforms[unit]=uniform;engine._activeChannel=unit;
 if(engine._boundTexturesCache[unit]!==inner){
  if(engine._currentTextureChannel!==unit){gl.activeTexture(gl.TEXTURE0+unit);engine._currentTextureChannel=unit;}
  gl.bindTexture(gl.TEXTURE_2D,inner._hardwareTexture?.underlyingResource??null);engine._boundTexturesCache[unit]=inner;
 }
 inner._associatedChannel=unit;if(uniform._currentState!==unit){gl.uniform1i(uniform,unit);uniform._currentState=unit;}
}
// Where a mesh stands, as Mesh.getWorldMatrix answers it. The shadow maps have been drawn since the mesh was chosen, and for Babylon that is a new picture: it
// walks up to the root again for every part of a body. One part does so here; the others stand on the same joint (STILL).
function stand(mesh,id){
 if(mesh._currentRenderId===id)return;
 const parent=mesh._parentNode;
 if(parent===null||parent===undefined||mesh._isDirty||mesh._isWorldMatrixFrozen||parent[STILL]!==stamp||parent._isDirty||mesh._parentUpdateId!==parent._childUpdateId||!mesh._isSynchronized()){
  mesh.computeWorldMatrix();if(parent!==null&&parent!==undefined&&mesh._currentRenderId===id&&parent.isSynchronized())parent[STILL]=stamp;return;
 }
 mesh._currentRenderId=id;
}
function bindBlock(block,effect,name){block._currentEffect=effect;block._currentEffectName=name;block.update();}

/** What a painted part (PBR, Standard) sends that is not there already. */
function sendPaint(lane,part,effect,world,visibility){
 const {scene,engine}=pass,{material,paint,block,pipe,program:notes,extra}=lane,slots=Effect._BaseCache;
 if(paint.active!==effect)material._activeEffect=paint.active=effect;
 // The mesh's own two values are plain uniforms of the program on WebGL.
 const cache=pipe._valueCache,gl=engine._gl;
 if(lane.world!==null&&cache.world!==world.updateFlag)pipe.setMatrix('world',world);
 if(lane.visibility!==null&&cache.visibility!==visibility){cache.visibility=visibility;gl.uniform1f(lane.visibility,visibility);}
 block._currentEffect=effect;block._currentEffectName='Material';
 for(let i=0;i<extra.length;i++)extra[i].hardBindForSubMesh(block,scene,engine,part);
 const rebind=scene._cachedEffect!==effect||scene._cachedMaterial!==material||scene._cachedVisibility!==visibility;
 // A frozen material keeps the numbers it had until something else in its buffer changes; Babylon then reads them all again.
 if(rebind&&!paint.same&&(!paint.frozen||block._needSync)){
  (lane.kind===PBR?paintBind:classicBind).call(material,world,lane.mesh,part);if(paint.loud){paint.numbers=null;stamp++;}else{paint.numbers=numbersOf(lane.kind,material,scene,paint.slots);paint.same=true;}return false;
 }
 if(lane.bones)bindBones(lane,effect);
 if(rebind){
  const {units,which,soft}=lane,{inner}=paint,bound=engine._boundTexturesCache;
  for(let i=0;i<units.length;i++){const picture=inner[which[i]],unit=units[i];if(picture===null)engine.setTexture(unit,lane.uniforms[i],paint.pictures[which[i]],lane.names[i]);else if(bound[unit]!==picture||lane.uniforms[i]._currentState!==unit)bindPicture(engine,unit,lane.uniforms[i],picture);}
  for(let i=0;i<soft.length;i++)soft[i].bindForSubMesh(block,scene,engine,part);
 }
 // Lights, fog and exposure: given to this program in this pass already, and the buffers and maps still where it looks for them.
 if(notes.pass!==pass.id||notes.lights!==lane.lights||notes.look!==paint.look)bindProgram(notes,lane,lane.mesh,material,effect,lane.defines);
 else{
  for(let i=0;i<notes.count;i++){const own=notes.buffers[i],slot=notes.slots[i];if(slot!==undefined&&(slots[slot]!==own._buffer||own._needSync))bindBlock(own,effect,LIGHT[i]);}
  for(let i=0;i<notes.held;i++){const map=notes.maps[i],inner=notes.depth[i]?map.depthStencilTexture:map._texture;if(engine._boundTexturesCache[notes.units[i]]!==inner||notes.uniforms[i]._currentState!==notes.units[i]){if(notes.depth[i])engine.setDepthStencilTexture(notes.units[i],notes.uniforms[i],map,'');else engine.setTexture(notes.units[i],notes.uniforms[i],map,'');}}
 }
 if(lane.morphs)BindMorphTargetParameters(lane.mesh,effect);
 const eye=scene._sceneUbo;
 if(!pass.eyeDone||eye._needSync){eye.bindToEffect(effect,'Scene');scene.finalizeSceneUbo();pass.eyeDone=true;eye.unbindEffect();}
 else if(notes.sceneSlot!==undefined&&slots[notes.sceneSlot]!==eye._buffer){bindBlock(eye,effect,'Scene');eye.unbindEffect();}
 // Material._afterBind and PushMaterial._afterBind.
 scene._cachedMaterial=material;scene._cachedVisibility=visibility;scene._cachedEffect=effect;
 return true;
}
function bindBones(lane,effect){
 const {mesh,skeleton}=lane,{engine}=pass;
 if(lane.boneTexture){
  const texture=skeleton.getTransformMatrixTexture(mesh),unit=lane.boneUnit,inner=settled(texture);
  if(inner===null)engine.setTexture(unit,lane.bonePlace,texture,'boneSampler');else if(engine._boundTexturesCache[unit]!==inner||lane.bonePlace._currentState!==unit)bindPicture(engine,unit,lane.bonePlace,inner);
  const size=lane.pipe._valueCache.boneTextureInfo;if(!size||size[0]!==skeleton._textureWidth||size[1]!==skeleton._textureHeight)effect.setFloat2('boneTextureInfo',skeleton._textureWidth,skeleton._textureHeight);
 }
 else{const matrices=skeleton.getTransformMatrices(mesh);if(matrices)effect.setMatrices('mBones',matrices);}
}
function bindInk(lane,part,world,visibility){
 const {scene}=pass,{material,effect,pipe,own,mesh}=lane;
 if(scene._cachedMaterial!==material||own&&(scene._cachedEffect!==effect||scene._cachedVisibility!==visibility)){if(own)material.bindForSubMesh(world,mesh,part);else material.bind(world,mesh);return;}
 // The same material as the draw before: only what is the mesh's own.
 material._activeEffect=effect;const cache=pipe._valueCache;
 if(lane.inkWorld&&cache.world!==world.updateFlag)pipe.setMatrix('world',world);
 if(lane.inkWorldView){world.multiplyToRef(scene.getViewMatrix(),material._cachedWorldViewMatrix);effect.setMatrix('worldView',material._cachedWorldViewMatrix);}
 if(lane.inkWhole){world.multiplyToRef(scene.getTransformMatrix(),material._cachedWorldViewProjectionMatrix);effect.setMatrix('worldViewProjection',material._cachedWorldViewProjectionMatrix);}
 if(lane.inkEye)effect.setMatrix('view',scene.getViewMatrix());
 material._afterBind(mesh,effect,own?part:undefined);
}

/** Draws the part if its lane holds. False: nothing was changed, Babylon's own way must do it. `told`: its listeners know of this draw already. */
function quick(lane,part,alpha,told){
 if(!lane.deep||lane.wrapper.effect===lane.effect)return drawBy(lane,part,alpha,told);
 // Depth alone: for this draw the part wears the program for that, so that whoever asks it for its program (a part of the paint that sends numbers of its own) gets the right one.
 const {wrapper}=lane,worn=wrapper.effect;if(lane.epoch!==epoch&&!holds(lane,part))return false;
 wrapper.effect=lane.effect;try{return drawBy(lane,part,alpha,told);}finally{wrapper.effect=worn;}
}
function drawBy(lane,part,alpha,told){
 const {scene,engine}=pass,{mesh,info,data,paint,material,effect,kind}=lane,ink=kind===INK;
 if(lane.epoch!==epoch&&!holds(lane,part))return false;
 if(info._material!==material||mesh.ignoreCameraMaxZ||engine._colorWrite===lane.deep||scene._intermediateRendering||pass.before.length!==0||heardBy(data._onBeforeBindObservable))return false;
 if(!told&&heardBy(data._onBeforeRenderObservable))return aloud(lane,part,alpha);
 if(paint.stamp!==stamp)paint.check(scene);if(!paint.good)return false;
 // Who is drawn. No instance stands in for it in this picture (alone): itself, or nobody (switched off since it was chosen; Babylon's way then draws nothing).
 // Its own list of instances does not tell: a coarser shape (addLODLevel) is drawn for the instances of another.
 let batch=null;const pieces=data._forcedInstanceCount||mesh._thinInstanceDataStorage.instancesCount||0;if(pieces>0!==lane.thin)return false;
 const listened=heardBy(data._onBeforeDrawObservable);
 const {store}=lane,shown=store.useMonoDataStorageRenderPass?store.dataStorageRenderPass:store.renderPasses[pass.renderPass],alone=!shown||!shown.visibleInstances;if(alone&&(info._onlyForInstances||!mesh.isVisible||!lane.node._isEnabled||!lane.node._isParentEnabled))return false;
 if(!alone||listened||lane.instanced&&!lane.thin||!pass.restful){
  batch=mesh._getInstancesRenderList(part._id,false);if(batch.mustReturn)return false;
  if((batch.hardwareInstancedRendering[part._id]||lane.thin||!!mesh._userInstancedBuffersStorage&&!info._actAsRegularMesh)!==lane.instanced)return false;
 }else if((lane.thin||!!mesh._userInstancedBuffersStorage&&!info._actAsRegularMesh)!==lane.instanced)return false;
 // What its program was made for.
 const skeleton=info._skeleton??null;
 if(ink){
  if(lane.skin===0?skeleton!==null&&skinOf(mesh)!==0:skeleton!==lane.skeleton||skinOf(mesh)!==lane.skin||info._numBoneInfluencers!==lane.influencers)return false;
  if(lane.fog!==(pass.foggy&&info._applyFog)||info._morphTargetManager||lane.tested!==material.needAlphaTestingForMesh(mesh)||sizesOf(material._options)!==lane.sizes)return false;
  const {wrapper}=lane;if(wrapper.effect!==effect||wrapper.defines!==lane.defines){if(lane.own||material._onEffectCreatedObservable)return false;wrapper.setEffect(effect,lane.defines);scene.resetCachedMaterial();}
  if(!lane.own){wrapper._wasPreviouslyUsingInstances=lane.instanced;wrapper._wasPreviouslyReady=true;}
 }else{
  if(lane.bones&&(skeleton!==lane.skeleton||skeleton.isUsingTextureForMatrices!==lane.boneTexture))return false;
  const {asks,defines}=lane;for(let i=0;i<asks.length;i++)if(!asks[i].isReadyForSubMesh(defines,scene,engine,part))return false;
  if(asks.length!==0){for(let i=0;i<asks.length;i++)asks[i].prepareDefinesBeforeAttributes(defines,scene,mesh);for(let i=0;i<asks.length;i++)asks[i].prepareDefines(defines,scene,mesh);if(defines._isDirty)return false;}
 }
 // From here on it is drawn by lane.
 if(info._isActiveIntermediate)info._isActiveIntermediate=false;else info._isActive=false;
 if(data._effectiveMaterial!==material)data._effectiveMaterial=material;
 if(alpha)engine.setAlphaMode(paint.alphaMode);
 const owner=mesh._masterMesh?mesh._masterMesh:mesh;
 if(paint.sided){let side=paint.orientation!==null?paint.orientation:data._sideOrientation;if((owner._worldMatrixDeterminantIsDirty||owner._masterMesh?owner._getWorldMatrixDeterminant():owner._worldMatrixDeterminant)<0)side=side===0?1:0;if(data._effectiveSideOrientation!==side)data._effectiveSideOrientation=side;}
 if(engine._currentEffect!==effect)takeProgram(engine,effect,lane.program);
 engine.setState(paint.cull,paint.zOffset,false,data._effectiveSideOrientation===0,paint.cullBack,paint.stencil,paint.zUnits);
 if(paint.forceDepth)engine.setDepthWrite(true);
 let world;if(owner!==mesh&&mesh._billboardMode!==0||owner._masterMesh)world=mesh.getWorldMatrix();else{stand(owner,scene._renderId);world=owner._worldMatrix;}
 const visibility=info._visibility;let depth=true,colour=true,test=0,sent=false;
 if(ink){bindInk(lane,part,world,visibility);if(paint.loud)stamp++;}
 else if(sendPaint(lane,part,effect,world,visibility)){
  sent=true;
  if(heardBy(material._onBindObservable))tell(material._onBindObservable,mesh);
  if(paint.noDepth){depth=engine.getDepthWrite();engine.setDepthWrite(false);}if(paint.noColour){colour=engine.getColorWrite();engine.setColorWrite(false);}if(paint.depthFunction!==0){test=engine.getDepthFunction()||0;engine.setDepthFunction(paint.depthFunction);}
  const {block}=lane;if(block._needSync)block.update();else if(Effect._BaseCache[lane.slot]!==block._buffer)effect.bindUniformBuffer(block._buffer,'Material');
 }
 // Which forms of a face are at work, and the picture they lie in, Babylon sends when it binds the corners (Mesh._bind).
 if(lane.morphs){const forms=info._morphTargetManager;if(forms?.isUsingTextureForTargets)forms._bind(effect);}
 // The draw itself.
 if(!lane.instanced||lane.thin){
  engine.bindVertexArrayObject(lane.array,lane.index);if(listened&&(alone||lane.thin))tell(data._onBeforeDrawObservable,mesh);
  if(lane.thin){if(lane.runs===null){scene._activeIndices.addCount(part.indexCount*(mesh._thinInstanceDataStorage?.instancesCount??0),false);engine.drawElementsType(0,part.indexStart,part.indexCount,pieces);}else scene._activeIndices.addCount(lane.runs.draw(part,pieces),false);}
  else if(alone){if(lane.runs===null){engine.drawElementsType(0,part.indexStart,part.indexCount,0);scene._activeIndices.addCount(part.indexCount,false);}else scene._activeIndices.addCount(lane.runs.draw(part,0),false);}
  else mesh._processRendering(mesh,part,effect,0,batch,false,mesh._onBeforeDraw,material);
 }else mesh._renderWithInstances(part,0,batch,effect,engine);
 if(!sent)material.unbind();
 else{if(paint.unbound){material._onUnBindObservable.notifyObservers(material);stamp++;}if(test!==0||paint.depthFunction!==0)engine.setDepthFunction(test);if(paint.noDepth)engine.setDepthWrite(depth);if(paint.noColour)engine.setColorWrite(colour);}
 for(let i=0;i<pass.after.length;i++){const step=pass.after[i];if(step.component?.afterOwnDraw===true){if(listened)step.action(mesh,part,batch,effect);}else{step.action(mesh,part,batch,effect);stamp++;}}
 if(heardBy(data._onAfterRenderObservable))tell(data._onAfterRenderObservable,mesh);
 laneCounts.lane++;if(++lane.used===12)part[LOST]=0;
 return true;
}
// Babylon clears the mark of the pass, makes the list of instances and tells the listeners before it looks at the material; here too, and if they change
// something that needs Babylon's way, they are not told twice.
function aloud(lane,part,alpha){
 const {mesh,info,data}=lane,listeners=data._onBeforeRenderObservable,was=info._isActive,between=info._isActiveIntermediate;
 const batch=mesh._getInstancesRenderList(part._id,false);if(batch.mustReturn)return false;
 if(between)info._isActiveIntermediate=false;else info._isActive=false;
 tell(listeners,mesh);
 info._isActive=was;info._isActiveIntermediate=between;if(quick(lane,part,alpha,true))return true;
 data._onBeforeRenderObservable=null;try{remember(mesh,part,alpha);}finally{data._onBeforeRenderObservable=listeners;}
 return true;
}

// Babylon draws with it and may read its colours again: what the buffer is filled from is not known any more.
function forgetNumbers(material){const paint=material?(material._uniformBuffer??material)[PAINT]:undefined;if(paint!==undefined){paint.numbers=null;paint.same=false;paint.active=null;}}
// Has anybody a say in this draw who could have changed something else?
const loud=list=>heardBy(list)&&!harmless(list);
function stranger(mesh,material){const d=mesh._internalMeshDataInfo;return loud(d._onBeforeRenderObservable)||loud(d._onBeforeBindObservable)||loud(d._onBeforeDrawObservable)||loud(d._onAfterRenderObservable)||loud(material?._onBindObservable)||loud(material?._onUnBindObservable)||pass.before.length!==0||!pass.restful;}

function render(part,alpha,replacement){
 if(!pass.open||replacement||pass.renderPass!==pass.engine.currentRenderPassId||this._scene!==pass.scene||pass.scene._intermediateRendering){nativeRender.call(this,part,alpha,replacement);forgetNumbers(this._internalMeshDataInfo._effectiveMaterial);return this;}
 const lane=laneOf(part);if(lane===undefined||!quick(lane,part,alpha,false))remember(this,part,alpha);
 return this;
}
// The note of this part for this camera. Several cameras by turns: each has its own, kept with its program. Without colour (needDepthPrePass): the one for that; but a frozen paint
// keeps the program it wears, and Babylon draws its depth with that.
function laneOf(part){
 if(!pass.engine._colorWrite){const deep=part[DEEP];return deep!==undefined&&deep.renderPass===pass.renderPass&&!deep.material.checkReadyOnlyOnce?deep:undefined;}
 const lane=part[LANE];if(lane===undefined||lane.renderPass===pass.renderPass)return lane;
 const other=part._drawWrappers[pass.renderPass]?.[LANE];if(other!==undefined&&other.part===part&&other.renderPass===pass.renderPass){part[LANE]=other;return other;}return undefined;
}
// Babylon's own way, listening to which textures it sets; then the note for the next time.
// A part that keeps losing its note (a face whose vertices are marked on every frame) or never gets one is tried again only now and then: making a
// note costs a fifth of a draw. Two in a row are tried: depth alone and in colour are two draws of one part, and only both notes together last.
function remember(mesh,part,alpha){
 laneCounts.native++;const {scene,renderPass}=pass,info=mesh._internalAbstractMeshDataInfo,material=info._material,deep=!pass.engine._colorWrite,old=deep?undefined:part[LANE],lost=part[LOST]=(part[LOST]??0)+1;
 if(deep)part[DEEP]=undefined;
 if(old!==undefined&&old.renderPass===renderPass){if(old.own&&old.wrapper[LANE]===old)old.wrapper[LANE]=undefined;part[LANE]=undefined;}
 if(!material){nativeRender.call(mesh,part,alpha,undefined);return;}
 const own=material._storeEffectOnSubMeshes,strange=stranger(mesh,material),was=own?part._drawWrappers[renderPass]:undefined,effect=was?.effect,trying=lost<=6||lost%16<2;
 // The same paint, program and opacity as the draw before: Babylon then reads no colour and sets no picture again.
 const again=!strange&&was!==undefined&&!was._forceRebindOnNextCall&&scene._cachedMaterial===material&&scene._cachedEffect===effect&&scene._cachedVisibility===info._visibility;
 count=0;listening=trying;
 try{
  nativeRender.call(mesh,part,alpha,undefined);listening=false;if(strange)stamp++;
  const wrapper=own?part._drawWrappers[renderPass]:material._drawWrapper,drawn=mesh._internalMeshDataInfo._effectiveMaterial,read=!again||drawn!==material||wrapper?.effect!==effect;if(read)forgetNumbers(drawn);
  if(!trying||!wrapper||drawn!==material||part._mainDrawWrapperOverride||deep&&material.checkReadyOnlyOnce)return;
  const lane=makeLane(mesh,part,wrapper,material,read);if(lane===null)return;
  if(deep){part[DEEP]=lane;lane.epoch=0;}else{part[LANE]=lane;if(own)wrapper[LANE]=lane;}
  // The numbers it has read are those in the buffer (a frozen one reads when Babylon decides; a listener may have changed them since).
  if(lane.kind!==INK&&read&&!strange&&material.checkReadyOnlyOnce!==true){lane.paint.numbers=numbersOf(lane.kind,material,scene,lane.paint.slots);lane.paint.same=true;}
 }finally{deaf();}
}

// ---- Order --------------------------------------------------------------------------------------------------------------------------------
// The opaque parts are sorted by material, ink after surfaces (character-render-cost.js). The order depends on nothing but the row of these keys, and that row
// is the same as in the last picture most of the time: then the order is, too. The clear parts are sorted from far to near: here the last order is put
// right where something has overtaken something else, with the same outcome. Kept as numbers on the group; no part is held.
const ROW=Symbol('keys and order of the last picture'),INK_LAST=2**46,OUTLINE_CLEAR_BUCKET=1e100;
const inkRule=compare=>compare===RenderingGroup.PainterSortCompare?0:compare?.inkLast===RenderingGroup.PainterSortCompare?1:-1;
const nativeSorted=RenderingGroup._RenderSorted;
const rowOf=(list,n)=>{let row=list[ROW];if(row===undefined||row.keys.length<n){const size=Math.max(64,n*2);row=list[ROW]={n:-1,rule:-1,keys:new Float64Array(size),far:new Float64Array(size),order:new Int32Array(size)};}return row;};
// The game puts functions of its own over the drawing of single parts and meshes (the covered rooms of the cave, cave-fog-runtime.js): those are asked.
const nativePart=SubMesh.prototype.render,plain=part=>part.render===nativePart&&part._renderingMesh.render===render;
// Not by lane: one that stands for an instance of its own (SubMesh.render) as ever, any other with a new note.
const otherwise=(part,alpha)=>{const mesh=part._renderingMesh;if(part.render!==nativePart||part._mesh!==mesh||mesh._internalAbstractMeshDataInfo._actAsRegularMesh||mesh._scene!==pass.scene||pass.scene._intermediateRendering||mesh.render!==render)part.render(alpha);else remember(mesh,part,alpha);};
function renderSorted(list,compare,camera,transparent,noDepthPass){
 if(!on||!pass.open||list.length===0||pass.scene._activeMeshesFrozenButKeepClipping||pass.renderPass!==pass.engine.currentRenderPassId)return nativeSorted.call(RenderingGroup,list,compare,camera,transparent,noDepthPass);
 if(transparent)return renderClear(list,compare,camera,noDepthPass);
 const rule=inkRule(compare);if(rule<0)return nativeSorted.call(RenderingGroup,list,compare,camera,transparent,noDepthPass);
 const merge=drawMergeOn()&&pass.scene.metadata?.moonforestDrawMerge===true,effRule=rule+(merge?2:0);
 const n=list.length,data=list.data,row=rowOf(list,n),{keys,order}=row;let same=row.n===n&&row.rule===effRule;row.n=-1;
 for(let i=0;i<n;i++){
  const part=data[i],lane=part[LANE];let key;
  // (a paint's number is asked every time: the trees hand theirs round with the season, trees-draw.js arrange())
  if(lane!==undefined&&lane.info._material===lane.material){
   const matId=lane.material.uniqueId;
   if(merge){
    // ShaderMaterials (look-ground, look-trees arrange(), cape pull) keep exact uniqueId order;
    // PBR/Standard materials group contiguously by WebGLProgram at the program's anchor uniqueId.
    let anchor=matId;
    if(lane.kind!==INK){const p=lane.program;if(!p.anchorId||matId<p.anchorId)p.anchorId=matId;anchor=p.anchorId;}
    key=anchor*1048576+(matId&1048575)+(rule===1?lane.last:0);
   }else key=matId+(rule===1?lane.last:0);
  }else{
   const mesh=part._mesh,material=mesh.material;if(!material)return nativeSorted.call(RenderingGroup,list,compare,camera,transparent,noDepthPass);
   const matId=material.uniqueId;
   key=(merge?matId*1048576+(matId&1048575):matId)+(rule===1&&mesh.metadata?.moonforestOutline===true?INK_LAST:0);
  }
  if(keys[i]!==key){keys[i]=key;same=false;}
 }
 if(!same){const all=order.subarray(0,n);for(let i=0;i<n;i++)all[i]=i;all.sort((a,b)=>keys[a]-keys[b]||a-b);if(merge)drawMergeCounts.opaqueProgSorts++;}
 row.n=n;row.rule=effRule;for(let i=0;i<n;i++){const part=data[order[i]],lane=laneOf(part);if(lane===undefined||!plain(part)||!quick(lane,part,false,false))otherwise(part,false);}
}
function renderClear(list,compare,camera,noDepthPass){
 if(compare!==RenderingGroup.defaultTransparentSortCompare||!camera)return nativeSorted.call(RenderingGroup,list,compare,camera,true,noDepthPass);
 const merge=drawMergeOn()&&pass.scene.metadata?.moonforestDrawMerge===true;
 const n=list.length,data=list.data,row=rowOf(list,n),{keys,far,order}=row,eye=camera.globalPosition,x=eye._x,y=eye._y,z=eye._z;
 let inkBatched=false;
 for(let i=0;i<n;i++){
  const part=data[i],mesh=part._mesh;
  if(merge&&mesh.alphaIndex===Number.MAX_VALUE&&mesh.metadata?.moonforestOutline===true&&mesh._internalAbstractMeshDataInfo._visibility>=1&&!mesh.metadata.enemyFadeExterior){
   const lane=part[LANE],seq=lane!==undefined?lane.program.seq:0,matId=mesh.material?.uniqueId??0;
   keys[i]=OUTLINE_CLEAR_BUCKET;far[i]=-(seq*1048576+(matId&1048575));inkBatched=true;
  }else{
   const c=part.getBoundingInfo().boundingSphere.centerWorld,dx=c._x-x,dy=c._y-y,dz=c._z-z;
   keys[i]=mesh.alphaIndex;far[i]=sqrt(dx*dx+dy*dy+dz*dz);
  }
 }
 if(inkBatched)drawMergeCounts.clearInkSorts++;
 if(row.n!==n)for(let i=0;i<n;i++)order[i]=i;
 // Higher number first, then farther first, then as they came: what Babylon's comparison and a sort that keeps ties give.
 for(let i=1;i<n;i++){const a=order[i];let j=i-1;for(;j>=0;j--){const b=order[j];if(keys[b]<keys[a]||keys[b]===keys[a]&&(far[b]>far[a]||far[b]===far[a]&&b<a))break;order[j+1]=b;}order[j+1]=a;}
 row.n=n;
 for(let i=0;i<n;i++){
  const part=data[order[i]],lane=laneOf(part),first=lane===undefined||lane.info._material!==lane.material||lane.material._needDepthPrePass;
  if(first){const material=part.getMaterial();if(material&&material.needDepthPrePass&&!noDepthPass){const {engine}=pass;engine.setColorWrite(false);engine.setAlphaMode(0);part.render(false);engine.setColorWrite(true);}}
  // The pass before may have given this one another program.
  const own=first?laneOf(part):lane;if(own===undefined||!plain(part)||!quick(own,part,true,false))otherwise(part,true);
 }
}

// ---- Shadow maps -----------------------------------------------------------------------------------------------------------------------
// The same idea for what is drawn into a shadow map (ShadowGenerator._renderSubMeshForShadowMap). Its programs know a place, bones and a few numbers of
// the light, and those numbers are the same for all who are drawn with one program: once per map. Whether the program is still the right one, Babylon finds
// out by writing all of its switches down as text; here everything that goes into that text is compared (holdsShade, darkOf, quickShade).
// A note lies on the wrapper of its map's pass, so each map (the moving one, the still one of static-shadow-cache.js) has its own. Off: ?fast-shadowlane=0.
const SHADE=Symbol('the lane for one shadow map'),DARK=Symbol('a paint as the shadow maps see it');
let shading=fastSwitch('shadowlane',value=>{shading=value;});
export const shadowLaneOn=()=>shading;
export function setShadowLane(value){shading=!!value;}
const nativeShade=ShadowGenerator?.prototype?._renderSubMeshForShadowMap,nativeShades=ShadowGenerator?.prototype?._renderForShadowMap,nativeOwn=ShadowGenerator?.prototype?._isReadyCustomDefines,nativeSwitches=ShadowGenerator?.prototype?._prepareShadowDefines;
// The map that is being drawn. `turn` is new for every map: what a program has been given in it.
// `step`: what the only listener does before each draw (village-shadow-fade.js), for one who has the program's values at hand; or null.
const dusk={step:null,open:false,turn:0,generator:null,scene:null,engine:null,renderPass:-1,bias:0,normalBias:0,depth:0,straight:false,between:false,right:false,settings:0};
// What of the generator goes into the programs: as long as nothing of it changes, the number stays.
const SETTINGS=Symbol('what went into the programs of this generator');let kinds=0;
function settingsOf(g){
 const uneven=!!g._normalBias,soft=!!g.enableSoftTransparentShadow,clear=!!g.useOpacityTextureForTransparentShadow,custom=g.customShaderOptions??null,words=custom?.defines?.length??0;let s=g[SETTINGS];
 if(s===undefined)s=g[SETTINGS]={number:0,filter:-1,kind:-1,uneven:false,soft:false,clear:false,custom:null,words:0,light:null};
 if(s.filter!==g._filter||s.kind!==g._textureType||s.uneven!==uneven||s.soft!==soft||s.clear!==clear||s.custom!==custom||s.words!==words||s.light!==g._light){s.filter=g._filter;s.kind=g._textureType;s.uneven=uneven;s.soft=soft;s.clear=clear;s.custom=custom;s.words=words;s.light=g._light;s.number=++kinds;}
 return s.number;
}
function plainShade(g,scene,engine){
 return drawLaneFits&&engine.webGLVersion>1&&!engine.isWebGPU&&g._useUBO&&engine._features.useUBOBindingCache&&!engine._features.trackUbosInFrame&&!engine._contextWasLost&&!engine.snapshotRendering&&engine._caps.instancedArrays&&
  g._shadersLoaded&&g._filter===ShadowGenerator.FILTER_PCF&&!g.customAllowRendering&&!g.forceBackFacesOnly&&g._isReadyCustomDefines===nativeOwn&&g._prepareShadowDefines===nativeSwitches&&!g._light.needCube()&&
  !clipped(scene)&&!scene.floatingOriginMode&&!scene.forceWireframe&&!scene.forcePointsCloud&&scene.skeletonsEnabled;
}
// ---- The matrices of the light ----
// Babylon works them out anew for every map and once more for the main drawing, and because they count as new, every program there is given the light's matrix
// again. For a light that shines one way they are made of its place, its direction, the width of its box and two depths: while those stay, the matrices stay.
const LIT=Symbol('what the matrices of its light were made of'),nativeMatrices=ShadowGenerator?.prototype?.getTransformMatrix;
class Lit{
 constructor(){this.good=false;this.x=0;this.y=0;this.z=0;this.a=0;this.b=0;this.c=0;this.wide=0;this.near=0;this.far=0;this.half=false;this.view=-1;this.lens=-1;this.whole=-1;}
 // The usual light: from one side, hung from nothing, with a box of a fixed size.
 static plain(g,light){return light.getTypeID()===1&&!light._parentNode&&!light.transformedDirection&&!light.customProjectionMatrixBuilder&&light._shadowFrustumSize>0&&light._shadowMinZ!==undefined&&light._shadowMaxZ!==undefined&&!!g._shadowMap?._objectRenderer?.renderList;}
 write(g,light,engine){
  this.good=Lit.plain(g,light);if(!this.good)return;const p=light.position,d=light.direction;this.x=p._x;this.y=p._y;this.z=p._z;this.a=d._x;this.b=d._y;this.c=d._z;this.wide=light._shadowFrustumSize;this.near=light._shadowMinZ;this.far=light._shadowMaxZ;this.half=engine.isNDCHalfZRange;
  this.view=g._viewMatrix.updateFlag;this.lens=g._projectionMatrix.updateFlag;this.whole=g._transformMatrix.updateFlag;
 }
 same(g,light,engine){
  if(!this.good||this.whole!==g._transformMatrix.updateFlag||this.lens!==g._projectionMatrix.updateFlag||this.view!==g._viewMatrix.updateFlag||!Lit.plain(g,light))return false;const p=light.position,d=light.direction;
  return this.x===p._x&&this.y===p._y&&this.z===p._z&&this.a===d._x&&this.b===d._y&&this.c===d._z&&this.wide===light._shadowFrustumSize&&this.near===light._shadowMinZ&&this.far===light._shadowMaxZ&&this.half===engine.isNDCHalfZRange;
 }
}
/** Instead of ShadowGenerator.getTransformMatrix. */
function lightMatrices(){
 const scene=this._scene,id=scene._renderId;if(!shading||this._currentRenderId===id&&this._currentFaceIndexCache===this._currentFaceIndex)return nativeMatrices.call(this);
 let lit=this[LIT];if(lit===undefined)lit=this[LIT]=new Lit();const engine=scene.getEngine();
 if(lit.same(this,this._light,engine)){this._currentRenderId=id;this._currentFaceIndexCache=this._currentFaceIndex;laneCounts.litStill++;return this._transformMatrix;}
 const whole=nativeMatrices.call(this);lit.write(this,this._light,engine);laneCounts.litNew++;return whole;
}
function openShade(g){
 const scene=g._scene,engine=scene.getEngine();listen(engine.frameId);dusk.turn++;stamp++;
 if(!plainShade(g,scene,engine))return;
 dusk.open=true;dusk.generator=g;dusk.scene=scene;dusk.engine=engine;dusk.renderPass=engine.currentRenderPassId;dusk.settings=settingsOf(g);dusk.straight=g._light.getTypeID()===1;
 dusk.bias=g._bias;dusk.normalBias=g._normalBias;dusk.depth=g._depthScale;dusk.between=scene._intermediateRendering;dusk.right=scene.useRightHandedSystem===true;g.getTransformMatrix();
 const a=g.onBeforeShadowMapRenderMeshObservable._observers,b=g.onBeforeShadowMapRenderObservable._observers;dusk.step=a.length===1&&b.length===1&&a[0].callback[SHADE_STEP]!==undefined?b[0].callback[SHADE_STEP]??null:null;
}
function closeShade(){dusk.open=false;dusk.step=null;dusk.generator=dusk.scene=dusk.engine=null;}
class Shade{
 constructor(){
  this.epoch=0;this.renderPass=-1;this.settings=0;this.used=0;this.instanced=false;this.thin=false;this.uneven=false;this.alpha=false;this.tested=false;this.bones=false;this.boneTexture=false;this.gpuBones=true;this.influencers=0;this.normals=false;this.uv=false;this.uv2=false;
  this.part=null;this.mesh=null;this.info=null;this.data=null;this.node=null;this.store=null;this.material=null;this.wrapper=null;this.effect=null;this.defines=null;this.pipe=null;this.program=null;
  this.dark=null;this.forms=null;this.atWork=0;this.atMost=0;this.formCount=0;this.formPicture=null;this.world=null;this.array=null;this.index=null;this.values=null;this.skeleton=null;this.boneUnit=-1;this.bonePlace=null;this.eyeSlot=undefined;this.picture=null;this.channel=0;this.cut=null;this.pictureUnit=-1;this.picturePlace=null;
 }
}
// A paint for everybody who wears it whole (not half seen, no clear corners): asked once per map.
class Dark{
 constructor(){this.turn=0;this.good=false;this.alpha=false;this.tested=false;this.blend=false;this.first=false;this.picture=null;this.cut=null;this.channel=0;this.inner=null;}
 ask(material,mesh){
  const g=dusk.generator;this.turn=dusk.turn;this.first=!!material._needDepthPrePass;this.good=!material.shadowDepthWrapper&&material._fillMode===0&&!clipped(material);if(!this.good)return;
  this.tested=material.needAlphaTestingForMesh(mesh);this.blend=material.needAlphaBlendingForMesh(mesh);this.alpha=this.tested||this.blend;this.picture=this.alpha?(g.useOpacityTextureForTransparentShadow?material.opacityTexture:material.getAlphaTestTexture())??null:null;
  if(this.picture===null){this.cut=null;this.channel=0;this.inner=null;}else{this.good=this.picture.isReady();this.cut=material.alphaCutOff??null;this.channel=this.picture.coordinatesIndex;this.inner=settled(this.picture);}
 }
}
function darkOf(material,mesh){let dark=material[DARK];if(dark===undefined)dark=material[DARK]=new Dark();if(dark.turn!==dusk.turn)dark.ask(material,mesh);return dark;}
const whole=info=>info._visibility>=1&&!info._hasVertexAlpha,has=(mesh,kind)=>mesh.isVerticesDataPresent(kind);
function holdsShade(lane,part){
 const {mesh,info,wrapper,effect,store}=lane,geometry=mesh._geometry;lane.epoch=0;laneCounts.lookedShade++;
 if(part._drawWrappers[lane.renderPass]!==wrapper||part._renderingMesh!==mesh||part._mesh!==mesh||part._mainDrawWrapperOverride||store.isFrozen||store.overridenInstanceCount||info._materialForRenderPass?.[lane.renderPass])return false;
 if(!effect._isReady||effect._isDisposed||effect._pipelineContext!==lane.pipe||effect.onBind||effect._onBindObservable||effect._bonesComputationForcedToCPU||lane.program!==lane.pipe[PROGRAM]||lane.program.program!==lane.pipe.program)return false;
 if(!geometry||!geometry._vertexBuffers||geometry.delayLoadState===4||mesh._unIndexed||!geometry._indexBuffer||mesh.hasThinInstances!==lane.thin)return false;
 if(has(mesh,'normal')!==lane.normals||has(mesh,'uv')!==lane.uv||has(mesh,'uv2')!==lane.uv2||(!!mesh.useBones&&mesh.computeBonesUsingShaders)!==lane.bones)return false;
 lane.index=geometry._indexBuffer;if(lane.thin||!lane.instanced&&lane.values===null){const array=geometry._vertexArrayObjects?.[effect.key];if(array===undefined)return false;lane.array=array;}
 lane.epoch=epoch;return true;
}
/** Draws the part into the map if its note holds. False: nothing was changed, Babylon does it. */
function quickShade(lane,part){
 const {engine,scene,generator}=dusk,{mesh,info,data,material,wrapper,effect,store,pipe}=lane;
 if(lane.epoch!==epoch&&!holdsShade(lane,part))return false;
 if(info._material!==material||lane.settings!==dusk.settings||wrapper.effect!==effect||wrapper.defines!==lane.defines||!whole(info)||info._actAsRegularMesh||mesh._nonUniformScaling!==lane.uneven)return false;
 if((info._skeleton??null)!==lane.skeleton||info._numBoneInfluencers!==lane.influencers||info._computeBonesUsingShaders!==lane.gpuBones||lane.bones&&lane.skeleton.isUsingTextureForMatrices!==lane.boneTexture||info._bakedVertexAnimationManager)return false;
 const forms=info._morphTargetManager??null;if(forms!==lane.forms||forms!==null&&(forms.numInfluencers!==lane.atWork||forms.numMaxInfluencers!==lane.atMost||forms.numTargets!==lane.formCount||forms._targetStoreTexture!==lane.formPicture))return false;
 const dark=lane.dark;if(dark.turn!==dusk.turn)dark.ask(material,mesh);if(!dark.good||dark.alpha!==lane.alpha||dark.tested!==lane.tested||dark.picture!==lane.picture||dark.cut!==lane.cut||dark.channel!==lane.channel)return false;
 const pieces=data._forcedInstanceCount||mesh._thinInstanceDataStorage.instancesCount||0;if(pieces>0!==lane.thin)return false;
 const shown=store.useMonoDataStorageRenderPass?store.dataStorageRenderPass:store.renderPasses[dusk.renderPass];let batch=null;
 if(!lane.thin){
  const group=shown===undefined||shown===null?undefined:shown[GROUP];
  if(group!==undefined&&group.turn===dusk.turn){if(!lane.instanced)return false;batch=group.batch;if(group.list.length!==group.n)group.list.length=group.n;}
  else if(!shown||!shown.visibleInstances){if(lane.instanced||(dusk.between?info._onlyForInstancesIntermediate:info._onlyForInstances)||!mesh.isVisible||!lane.node._isEnabled||!lane.node._isParentEnabled)return false;}
  else{if(!lane.instanced)return false;batch=mesh._getInstancesRenderList(part._id,false);if(batch.mustReturn||!batch.visibleInstances[part._id])return false;}
 }
 // A mesh with values for instances that is drawn as itself keeps its arrays beside those values (Mesh._bind); the still map has a set of its own there.
 const values=mesh._userInstancedBuffersStorage??null;if(values!==lane.values)return false;let array=lane.array;if(values!==null&&!lane.instanced){array=values.vertexArrayObjects?.[effect._key];if(array===undefined)return false;}
 // From here on it is drawn by lane.
 info._isActiveIntermediate=false;const id=scene._renderId;if(part.verticesCount===0||part._renderId===id)return true;part._renderId=id;
 const owner=mesh._masterMesh?mesh._masterMesh:mesh;let side=material.sideOrientation!==null?material.sideOrientation:data._sideOrientation;
 // The light looks with the left hand, whatever the scene does.
 if((owner._worldMatrixDeterminantIsDirty||owner._masterMesh?owner._getWorldMatrixDeterminant():owner._worldMatrixDeterminant)<0!==dusk.right)side=side===0?1:0;
 engine.setState(material._backFaceCulling,undefined,undefined,side===0,material.cullBackFaces);
 if(engine._currentEffect!==effect)takeProgram(engine,effect,lane.program);
 // Told by nobody: the numbers of the generator may be changed by a listener between two draws.
 if(dusk.bias!==generator._bias||dusk.normalBias!==generator._normalBias||dusk.depth!==generator._depthScale){dusk.bias=generator._bias;dusk.normalBias=generator._normalBias;dusk.depth=generator._depthScale;dusk.turn++;}
 const notes=lane.program,cache=pipe._valueCache;if(notes.shade!==dusk.turn){notes.shade=dusk.turn;lightNumbers(effect,cache);}
 if(lane.picture!==null){
  if(dark.inner===null)effect.setTexture('diffuseSampler',lane.picture);else if(engine._boundTexturesCache[lane.pictureUnit]!==dark.inner||lane.picturePlace._currentState!==lane.pictureUnit)bindPicture(engine,lane.pictureUnit,lane.picturePlace,dark.inner);
  const turned=lane.picture.getTextureMatrix()||generator._defaultTextureMatrix;if(cache.diffuseMatrix!==turned.updateFlag)pipe.setMatrix('diffuseMatrix',turned);
 }
 if(lane.bones){
  const {skeleton}=lane;
  if(lane.boneTexture){
   const texture=skeleton.getTransformMatrixTexture(mesh),unit=lane.boneUnit,inner=settled(texture);
   if(inner===null)engine.setTexture(unit,lane.bonePlace,texture,'boneSampler');else if(engine._boundTexturesCache[unit]!==inner||lane.bonePlace._currentState!==unit)bindPicture(engine,unit,lane.bonePlace,inner);
   const size=cache.boneTextureInfo;if(!size||size[0]!==skeleton._textureWidth||size[1]!==skeleton._textureHeight)effect.setFloat2('boneTextureInfo',skeleton._textureWidth,skeleton._textureHeight);
  }else{const matrices=skeleton.getTransformMatrices(mesh);if(matrices)effect.setMatrices('mBones',matrices);}
 }
  // (The forms lie in a picture, or in corners of their own: then the array of vertices holds them.)
 if(lane.forms!==null){BindMorphTargetParameters(mesh,effect);if(lane.forms.isUsingTextureForTargets)lane.forms._bind(effect);}
 const eye=scene._sceneUbo;if(eye._currentEffect!==effect){eye._currentEffect=effect;eye._currentEffectName='Scene';}if(lane.eyeSlot!==undefined&&Effect._BaseCache[lane.eyeSlot]!==eye._buffer)effect.bindUniformBuffer(eye._buffer,'Scene');
 // Worked out here also for a shape whose program does not ask for it: whether its instances are the right way out is asked of it before the next picture.
 let world;if(owner!==mesh&&mesh._billboardMode!==0||owner._masterMesh)world=mesh.getWorldMatrix();else{stand(owner,id);world=owner._worldMatrix;}
 if(lane.world!==null&&cache.world!==world.updateFlag)pipe.setMatrix('world',world);
 if(dusk.step!==null&&generator.onBeforeShadowMapRenderMeshObservable._observers.length===1&&generator.onBeforeShadowMapRenderObservable._observers.length===1)dusk.step(mesh,effect,cache);
 else{generator.onBeforeShadowMapRenderMeshObservable.notifyObservers(mesh);generator.onBeforeShadowMapRenderObservable.notifyObservers(effect);}
 if(batch!==null)mesh._renderWithInstances(part,0,batch,effect,engine);
 else{
  engine.bindVertexArrayObject(array,lane.index);if(heardBy(data._onBeforeDrawObservable))tell(data._onBeforeDrawObservable,mesh);
  engine.drawElementsType(0,part.indexStart,part.indexCount,pieces);scene._activeIndices.addCount(part.indexCount*(lane.thin?mesh._thinInstanceDataStorage?.instancesCount??0:1),false);
 }
 if(generator.onAfterShadowMapRenderObservable._observers.length!==0)generator.onAfterShadowMapRenderObservable.notifyObservers(effect);if(generator.onAfterShadowMapRenderMeshObservable._observers.length!==0)generator.onAfterShadowMapRenderMeshObservable.notifyObservers(mesh);
 laneCounts.shade++;if(++lane.used===12)wrapper[LOST]=0;return true;
}
// Once for every program in a map (Babylon writes it for every draw), and only if the program has other ones.
const other3=(cache,name,x,y,z)=>{const was=cache[name];return !was||was[0]!==x||was[1]!==y||was[2]!==z;};
function lightNumbers(effect,cache){
 const {generator:g,scene}=dusk,light=g._light,camera=g._getCamera(),at=dusk.straight?g._cachedDirection:g._cachedPosition.subtractToRef(scene.floatingOriginOffset,PLACE),near=light.getDepthMinZ(camera),far=near+light.getDepthMaxZ(camera),depth=cache.depthValuesSM;
 if(other3(cache,'biasAndScaleSM',g._bias,g._normalBias,g.depthScale))effect.setFloat3('biasAndScaleSM',g._bias,g._normalBias,g.depthScale);
 if(other3(cache,'lightDataSM',at._x,at._y,at._z))effect.setVector3('lightDataSM',at);
 if(!depth||depth[0]!==near||depth[1]!==far)effect.setFloat2('depthValuesSM',near,far);
}
const PLACE=new Vector3();
// The instances of a shape as Babylon writes them down (target.part, Group): from here on it is drawn its way.
const GROUP=Symbol('the instances of one shape in this map');
function tellBabylon(mesh,group){
 const id=dusk.scene._renderId,info=mesh._internalAbstractMeshDataInfo;group.turn=0;for(let i=0;i<group.n;i++)mesh._registerInstanceForRenderId(group.list[i],id);mesh._preActivateForIntermediateRendering(id);info._onlyForInstancesIntermediate=true;info._isActiveIntermediate=true;laneCounts.told++;
}
function groupTold(part){const mesh=part._renderingMesh,group=mesh._instanceDataStorage?.renderPasses?.[dusk.renderPass]?.[GROUP];if(group!==undefined&&group.turn===dusk.turn)tellBabylon(mesh,group);}
/** Instead of ShadowGenerator._renderSubMeshForShadowMap. */
function shade(part,clear=false){
 if(!dusk.open||dusk.generator!==this||clear){if(dusk.open&&dusk.generator===this)groupTold(part);return nativeShade.call(this,part,clear);}
 const lane=given!==undefined&&given.part===part?given:part._drawWrappers[dusk.renderPass]?.[SHADE];if(lane!==undefined&&quickShade(lane,part))return;groupTold(part);
 laneCounts.plainShade++;if(lane!==undefined)lane.wrapper[SHADE]=undefined;if(part.getMaterial()?.shadowDepthWrapper)eyeToo(this,dusk.scene);nativeShade.call(this,part,clear);if(dusk.open)noteShade(this,part);
}
let given;
const noShade=why=>{laneCounts.whyShade[why]=(laneCounts.whyShade[why]??0)+1;};
// After a draw Babylon's way: the note for the next time.
function noteShade(g,part){
 const {scene,engine,renderPass}=dusk;if(part._renderId!==scene._renderId)return noShade('not drawn');

 const mesh=part._renderingMesh,info=mesh._internalAbstractMeshDataInfo,data=mesh._internalMeshDataInfo,material=info._material,wrapper=part._drawWrappers[renderPass],effect=wrapper?.effect,pipe=effect?._pipelineContext,store=mesh._instanceDataStorage,geometry=mesh._geometry;
 if(!material||part.getMaterial()!==material||part._mesh!==mesh||info._actAsRegularMesh||!whole(info)||info._bakedVertexAnimationManager)return noShade('a special mesh');
 const forms=info._morphTargetManager??null;
 if(!wrapper)return noShade('no plain program');
 // One that keeps losing its note is tried only now and then.
 const lost=wrapper[LOST]=(wrapper[LOST]??0)+1;if(lost>6&&lost%16!==0)return;
 if(typeof wrapper.defines!=='string'||!effect._isReady||!pipe?.program||effect.onBind||effect._onBindObservable||effect._bonesComputationForcedToCPU)return noShade('no plain program');
 const dark=darkOf(material,mesh);if(!dark.good)return noShade('a special paint');
 const lane=new Shade(),batch=mesh._getInstancesRenderList(part._id,false),places=pipe._uniforms;lane.thin=mesh.hasThinInstances;lane.instanced=lane.thin||!!batch.visibleInstances[part._id];
 lane.renderPass=renderPass;lane.settings=dusk.settings;lane.part=part;lane.mesh=mesh;lane.info=info;lane.data=data;lane.node=mesh._nodeDataStorage;lane.store=store;lane.values=mesh._userInstancedBuffersStorage??null;lane.material=material;lane.wrapper=wrapper;lane.effect=effect;lane.defines=wrapper.defines;lane.pipe=pipe;
 let notes=pipe[PROGRAM];if(notes===undefined||notes.program!==pipe.program)notes=pipe[PROGRAM]=new ProgramNotes(effect,pipe);lane.program=notes;
 lane.dark=dark;lane.forms=forms;if(forms!==null){lane.atWork=forms.numInfluencers;lane.atMost=forms.numMaxInfluencers;lane.formCount=forms.numTargets;lane.formPicture=forms._targetStoreTexture;}lane.uneven=mesh._nonUniformScaling;lane.alpha=dark.alpha;lane.tested=dark.tested;lane.picture=dark.picture;lane.cut=dark.cut;lane.channel=dark.channel;lane.normals=has(mesh,'normal');lane.uv=has(mesh,'uv');lane.uv2=has(mesh,'uv2');
 lane.skeleton=mesh.skeleton??null;lane.influencers=info._numBoneInfluencers;lane.gpuBones=info._computeBonesUsingShaders;lane.bones=!!mesh.useBones&&mesh.computeBonesUsingShaders;
 if(lane.bones){lane.boneTexture=lane.skeleton.isUsingTextureForMatrices&&effect.getUniformIndex('boneTextureInfo')>-1;if(lane.boneTexture!==lane.skeleton.isUsingTextureForMatrices)return noShade('bones without a place');lane.boneUnit=effect._samplers.boneSampler??-1;lane.bonePlace=effect._uniforms.boneSampler??null;if(lane.boneTexture&&(lane.boneUnit<0||!lane.bonePlace))return noShade('bones without a place');}
 if(lane.picture!==null){lane.pictureUnit=effect._samplers.diffuseSampler??-1;lane.picturePlace=effect._uniforms.diffuseSampler??null;if(lane.pictureUnit<0||!lane.picturePlace)return noShade('a picture without a place');}
 lane.world=places.world??null;lane.eyeSlot=effect._uniformBuffersNames.Scene;if(!holdsShade(lane,part))return noShade('does not hold');
 wrapper[SHADE]=lane;
}
function shades(...lists){
 if(!shading||dusk.open)return nativeShades.apply(this,lists);
 const renderer=this._shadowMap?._objectRenderer;if(renderer&&renderer[OF]!==this)renderer[OF]=this;
 openShade(this);try{return nativeShades.apply(this,lists);}finally{closeShade();}
}

// ---- Who stands in a shadow map -----------------------------------------------------------------------------------------------------------
// Around the drawing Babylon prepares a shadow map like a picture of its own (ObjectRenderer.render): for every caster its level of detail from a table by
// camera, a list of all, three lists by kind of paint in a sorting group, a scene buffer filled with the eye of the camera and thrown away at once. Here the
// casters are asked the same questions in the same order and go into three rows; the steps the rest of the engine hears of (clearing, the copy of the still
// map) stay. Anything out of the ordinary goes Babylon's way.
const OF=Symbol('the generator whose map this one draws'),BARE_LISTS=Symbol('its lists are empty'),ODD=Symbol('casters of another group'),LIGHT_ONLY=Symbol('the eye of the camera is not set for it');
const nativeTarget=ObjectRenderer?.prototype?.render;
const row=()=>({parts:[],lanes:[],n:0});
const stood={first:row(),solid:row(),cut:row(),clear:row()};
function putIn(row,part,lane){const k=row.n++;row.parts[k]=part;row.lanes[k]=lane;}
function straightTarget(renderer,scene,engine,list){
 const manager=renderer._renderingManager;
 if(renderer[ODD]===true||!renderer.customRenderFunction||!renderer.renderMeshes||renderer.renderParticles||renderer.renderSprites||renderer.enableBoundingBoxRendering||renderer.forceLayerMaskCheck||scene.frameGraph||scene._activeMeshesFrozen||engine.snapshotRendering||!manager||manager._maintainStateBetweenFrames)return false;
 if(list!==null)for(let i=0;i<list.length;i++){const mesh=list[i];if(mesh&&mesh.renderingGroupId!==0)return false;}
 return true;
}
// Babylon's own lists would hold on to those who stood in them last.
const dropList=list=>{if(list?.data){list.length=0;list.data.length=0;}};
function dropLists(renderer){
 renderer[BARE_LISTS]=true;dropList(renderer._activeMeshes);dropList(renderer._activeBoundingBoxes);
 for(const group of renderer._renderingManager._renderingGroups)if(group)for(const name of ['_opaqueSubMeshes','_transparentSubMeshes','_alphaTestSubMeshes','_depthOnlySubMeshes','_particleSystems','_spriteManagers','_edgesRenderers'])dropList(group[name]);
}
function sortIn(part,to,lane=dusk.open?part._drawWrappers[dusk.renderPass]?.[SHADE]:undefined){
 const info=to._internalAbstractMeshDataInfo;let material=info._material,dark=null;
 if(lane!==undefined&&lane.material===material&&lane.mesh===to&&!info._materialForRenderPass&&whole(info)){dark=lane.dark;if(dark.turn!==dusk.turn)dark.ask(material,to);}
 else{lane=undefined;if(!material||info._materialForRenderPass||part._renderingMesh!==to||material.getSubMaterial!==undefined)material=part.getMaterial();if(!material)return;if(dusk.open&&whole(info))dark=darkOf(material,to);}
 const known=dark!==null&&dark.good,clear=known?dark.blend:material.needAlphaBlendingForMesh(to);part._wasDispatched=true;if(clear){putIn(stood.clear,part,undefined);return;}
 if(!noFirst&&(known?dark.first:material._needDepthPrePass))putIn(stood.first,part,lane);
 putIn((known?dark.tested:material.needAlphaTestingForMesh(to))?stood.cut:stood.solid,part,lane);
}
// ---- Whose shadow cannot be seen (shadow-sight.js) ----
// The six sides of what the camera sees, as numbers: a place is beyond a side if the sum is below nought.
const sides=new Float64Array(24),six=Array.from({length:6},()=>new Plane(0,0,0,0));let looking=false,lightX=0,lightY=0,lightZ=0,lowest=0,room=0;
// Does another target than a shadow map show the world in this picture?
function othersLook(scene,camera){
 const shows=target=>target&&target._objectRenderer?.[OF]===undefined&&!(target.renderList&&target.renderList.length===0);
 for(let i=0;i<scene.customRenderTargets.length;i++)if(shows(scene.customRenderTargets[i]))return true;
 for(let i=0;i<camera.customRenderTargets.length;i++)if(shows(camera.customRenderTargets[i]))return true;
 const all=scene._renderTargets;for(let i=0;i<all.length;i++)if(shows(all.data[i]))return true;return false;
}
function lookAround(renderer,g,scene){
 const sight=g[SIGHT],camera=scene.activeCamera;looking=false;
 if(sight===undefined||!shadowSightOn()||!camera||!dusk.straight||renderer.refreshRate!==1||scene.activeCameras?.length>1||camera._rigCameras?.length>0||camera.isRigCamera||!dusk.between||othersLook(scene,camera))return;
 const way=g._cachedDirection,l=Math.sqrt(way._x*way._x+way._y*way._y+way._z*way._z);if(!(way._y/l<-.05))return;lightX=way._x/l;lightY=way._y/l;lightZ=way._z/l;
 // The scene has worked them out for this picture already, if its matrices are those of the camera.
 let planes=scene._frustumPlanes;if(!planes||scene._viewUpdateFlag!==camera.getViewMatrix().updateFlag||scene._projectionUpdateFlag!==camera.getProjectionMatrix().updateFlag){planes=six;Frustum.GetPlanesToRef(camera.getTransformationMatrix(),six);}
 for(let i=0;i<6;i++){const p=planes[i],n=p.normal;sides[i*4]=n._x;sides[i*4+1]=n._y;sides[i*4+2]=n._z;sides[i*4+3]=p.d;}
 // Around the shadow: four points of the map for its soft edge, and half a metre.
 const m=g._projectionMatrix.m;room=.5+8/(Math.abs(m[0])*g._shadowMap.getRenderWidth());lowest=sight.lowest();looking=Number.isFinite(room)&&Number.isFinite(lowest);
}
// Neither the round space nor anything of its shadow comes over the edge of the picture.
function beyond(x,y,z,r){
 const deep=y+r-lowest,far=deep>0?deep/-lightY:0;
 for(let i=0;i<24;i+=4){const a=sides[i],b=sides[i+1],e=sides[i+2],d=a*x+b*y+e*z+sides[i+3]+r;if(d<0&&d+(a*lightX+b*lightY+e*lightZ)*far<0)return true;}
 return false;
}
function unseen(mesh){
 if(mesh.alwaysSelectAsActiveMesh||mesh.hasThinInstances)return false;
 // A body moves its limbs out of the round space it was measured in.
 const ball=mesh.getBoundingInfo().boundingSphere,c=ball.centerWorld;return beyond(c._x,c._y,c._z,(mesh.skeleton?ball.radiusWorld*2+1:ball.radiusWorld)+room);
}

// The instances of one shape that stand in this map. Babylon writes them down in a table by the number of the picture, made anew for every map, and takes them out of it
// again for every part. Here they stand in one list, which lies with the shape's store for this map. Only for shapes whose parts all have their note; if one of
// them loses it before it is drawn, Babylon is told of all (tellBabylon). When the map is drawn the list lets go of them.
const groups=[];let grouped=0;
class Group{constructor(shown){this.turn=0;this.shut=0;this.n=0;this.list=[];this.batch={parent:shown,mustReturn:false,visibleInstances:[],renderSelf:[],hardwareInstancedRendering:[]};}}
function groupOf(to){
 const store=to._instanceDataStorage;if(store.useMonoDataStorageRenderPass!==false||store.isFrozen||!store.hardwareInstancedRendering)return null;const shown=store.renderPasses[dusk.renderPass];if(shown===undefined)return null;
 let group=shown[GROUP];if(group===undefined)group=shown[GROUP]=new Group(shown);if(group.turn===dusk.turn)return group;if(group.shut===dusk.turn)return null;
 // The first of them in this map.
 const info=to._internalAbstractMeshDataInfo,parts=to.subMeshes;if(info._isActiveIntermediate||to.skeleton||to.edgesShareWithInstances||!parts||parts.length===0)return null;
 for(let i=0;i<parts.length;i++){const lane=parts[i]._drawWrappers[dusk.renderPass]?.[SHADE];if(lane===undefined||!lane.instanced||lane.thin||lane.mesh!==to)return null;}
 // The shape itself is drawn with them where Babylon asks for what stands in the picture instead of the map (the still map is drawn before that is known).
 group.turn=dusk.turn;group.n=0;groups[grouped++]=group;info._wasActiveLastFrame=true;const {batch,list}=group,self=!dusk.between&&!info._onlyForInstances&&to.isEnabled()&&to.isVisible;
 for(let i=0;i<parts.length;i++){const part=parts[i],k=part._id;batch.renderSelf[k]=self;if(batch.visibleInstances[k]!==list){batch.visibleInstances[k]=list;batch.hardwareInstancedRendering[k]=true;}sortIn(part,to,part._drawWrappers[dusk.renderPass][SHADE]);}
 return group;
}
function shut(to){
 const shown=to._instanceDataStorage.renderPasses[dusk.renderPass];if(shown===undefined)return;let group=shown[GROUP];if(group===undefined)group=shown[GROUP]=new Group(shown);
 if(group.turn===dusk.turn)tellBabylon(to,group);group.shut=dusk.turn;
}
function letGo(){for(let i=0;i<grouped;i++){const {list}=groups[i];for(let k=0;k<list.length;k++)list[k]=null;groups[i].turn=0;groups[i]=null;}grouped=0;}

let noFirst=false;
function wipeRows(){for(const row of [stood.first,stood.solid,stood.cut,stood.clear])row.parts.length=row.lanes.length=row.n=0;}
// The casters in the order and by the rules of ObjectRenderer._prepareRenderingManager. movers: a list with what is known of them (shadow-sight.js, MOVERS), or null.
function gather(renderer,scene,list,movers){
 noFirst=renderer._renderingManager._disableDepthPrePass;const at=movers===null?null:movers.at,ball=movers===null?null:movers.ball;
 for(let i=0;i<list.length;i++){
  const mesh=list[i];
  if(at!==null&&ball[4*at[i]+3]>=0){const k=4*at[i];if(looking&&beyond(ball[k],ball[k+1],ball[k+2],ball[k+3]+room)){laneCounts.unseen++;continue;}}
  else{
   if(!mesh||mesh.isBlocked)continue;
   if(shadowSplitGate&&(!mesh.isEnabled()||!mesh.isVisible))continue;
   if(looking&&unseen(mesh)){laneCounts.unseen++;continue;}
   if(movers!==null&&!movers.asks(mesh))continue;
  }
  stands(renderer,scene,mesh);
 }
 if(movers!==null)for(let i=0,more=movers.more;i<more.length;i++){const mesh=more[i];if(looking&&unseen(mesh))laneCounts.unseen++;else stands(renderer,scene,mesh);}
}
function stands(renderer,scene,mesh){
 const camera=renderer.cameraForLOD??scene.activeCamera,id=scene._renderId,frame=scene._frameId,selector=scene.customLODSelector??null,ready=renderer.customIsReadyFunction;
 if(ready){if(!ready(mesh,renderer.refreshRate,false)){renderer.resetRefreshCounter();return;}}else if(!mesh.isReady(renderer.refreshRate===0)){renderer.resetRefreshCounter();return;}
 const info=mesh._internalAbstractMeshDataInfo,instance=mesh.isAnInstance;let to=mesh;
 if(camera){const kept=info._currentLOD.get(camera);if(kept!==undefined&&kept[1]===frame)to=kept[0];else{to=selector!==null?selector(mesh,camera):mesh.getLOD(camera);if(kept===undefined)info._currentLOD.set(camera,[to,frame]);else{kept[0]=to;kept[1]=frame;}}}
 if(!to)return;if(to!==mesh&&to.billboardMode!==0)to.computeWorldMatrix();
 if(instance&&dusk.open&&to!==mesh&&mesh._currentLOD===to){
  if(!mesh.isEnabled()||!mesh.isVisible||!mesh.subMeshes)return;
  const group=mesh.subMeshes.length!==0&&!mesh._edgesRenderer&&to._getWorldMatrixDeterminant()>=0===mesh._getWorldMatrixDeterminant()>=0?groupOf(to):null;
  if(group!==null){info._actAsRegularMesh=false;if(to.renderingGroupId!==0)renderer[ODD]=true;group.list[group.n++]=mesh;laneCounts.listed++;return;}
  // One that is turned inside out is drawn as itself, one that is thrown away counts only for the others; in both cases Babylon looks into its table of the instances of this shape.
  // So all of them have to stand there, those before and those after.
  shut(to);
 }
 to._preActivateForIntermediateRendering(id);
 if(!mesh.isEnabled()||!mesh.isVisible||!mesh.subMeshes)return;
 let own=to._internalAbstractMeshDataInfo;own._wasActiveLastFrame=true;if(to!==mesh)to._activate(id,true);
 // One that has instances in this map stands there itself, too: Babylon draws them together.
 else if(!instance&&grouped!==0&&dusk.open){const group=mesh._instanceDataStorage?.renderPasses?.[dusk.renderPass]?.[GROUP];if(group!==undefined&&group.turn===dusk.turn)tellBabylon(mesh,group);}
 if(mesh._activate(id,true)&&mesh.subMeshes.length!==0){
  if(!instance)own._onlyForInstancesIntermediate=false;else if(info._actAsRegularMesh){to=mesh;own=info;}
  // A coarser shape of another group: a row of its own, Babylon's way from the next map on.
  if(to.renderingGroupId!==0)renderer[ODD]=true;
  own._isActiveIntermediate=true;scene._prepareSkeleton(to);const parts=to.subMeshes;for(let k=0;k<parts.length;k++)sortIn(parts[k],to);
 }
 mesh._postActivate();
}
function drawRow(g,row){const {parts,lanes,n}=row;for(let i=0;i<n;i++){const part=parts[i];given=lanes[i];parts[i]=null;lanes[i]=undefined;g._renderSubMeshForShadowMap(part);}given=undefined;row.n=0;}
// Before the light's matrices come (ShadowGenerator, onBeforeRenderObservable) Babylon sets those of the camera and fills a scene buffer of the renderer's own with
// them; nobody sees either. From the second map on they are left out.
function withEye(renderer,value){
 // In the middle of a map: what Babylon puts back at its end is the buffer of the scene itself, as the generator has kept it.
 if(value){if(renderer[LIGHT_ONLY]===undefined)return;const was=renderer[LIGHT_ONLY];renderer[LIGHT_ONLY]=undefined;renderer._useUBO=was.buffer;renderer.dontSetTransformationMatrix=was.still;renderer._currentSceneUBO=renderer[OF]._currentSceneUBO;return;}
 if(renderer[LIGHT_ONLY]!==undefined)return;renderer[LIGHT_ONLY]={buffer:renderer._useUBO,still:renderer.dontSetTransformationMatrix};renderer._useUBO=false;renderer.dontSetTransformationMatrix=true;
}
// What the generator does before its map is drawn: it gives the scene the matrices of the light, and for that the scene multiplies them, turns the projection over,
// works out six sides and fills a buffer, and all of it once more for the camera afterwards. The programs of a shadow map read the buffer alone: that is filled
// here from the generator's own matrices, which change when the light moves; those of the camera stay where they are.
const BEGIN=Symbol("the generator's own step before its map"),END=Symbol("the generator's own step after its map"),TURNED=Symbol('its projection turned over');
const nativeSetUp=ShadowGenerator?.prototype?._initializeShadowMap;
function setUpShadowMap(...args){const answer=nativeSetUp.apply(this,args),map=this._shadowMap;if(map){const all=map.onBeforeRenderObservable._observers,last=map.onAfterUnbindObservable._observers;map[BEGIN]=all.length===1?all[0]:undefined;map[END]=last.length===1?last[0]:undefined;}return answer;}
// The eye that Babylon writes beside them is read by no program of a shadow map, except by one that a paint brings itself (shadowDepthWrapper): eyeToo.
const FILLED=Symbol('the matrices in its buffer');
function begin(g,scene,engine){
 laneCounts.begun++;const buffer=g._sceneUBOs[0];scene.setSceneUniformBuffer(buffer);g._currentFaceIndex=0;engine.setColorWrite(false);const whole=g.getTransformMatrix();buffer.unbindEffect();
 if(g[FILLED]===whole.updateFlag)return;g[FILLED]=whole.updateFlag;const lens=g._projectionMatrix;let turned=g[TURNED];if(turned===undefined)turned=g[TURNED]=new Matrix();lens.invertToRef(turned);
 buffer.updateMatrix('viewProjection',whole);buffer.updateMatrix('view',g._viewMatrix);buffer.updateMatrix('projection',lens);buffer.updateMatrix('inverseProjection',turned);scene.finalizeSceneUbo();
}
function eyeToo(g,scene){if(scene.getSceneUniformBuffer()===g._sceneUBOs?.[0])scene.finalizeSceneUbo();}
/** Instead of ObjectRenderer.render, for the renderer of a shadow map. */
function drawTarget(passIndex=0,skipOnAfterRenderObservable=false){
 const g=this[OF];if(g===undefined)return nativeTarget.call(this,passIndex,skipOnAfterRenderObservable);
 if(!shading||dusk.open||passIndex!==0||g._shadowMap?._objectRenderer!==this){withEye(this,true);return nativeTarget.call(this,passIndex,skipOnAfterRenderObservable);}
 const scene=this._scene,engine=this._engine,all=this.renderList,movers=g[MOVERS]?.()??null,list=movers!==null?movers.list:all?(this.getCustomRenderList?this.getCustomRenderList(0,all,all.length):null)??all:null;
 if(!list||!straightTarget(this,scene,engine,movers===null?list:null)){this[BARE_LISTS]=false;withEye(this,true);return nativeTarget.call(this,passIndex,skipOnAfterRenderObservable);}
 const before=engine.currentRenderPassId;engine.currentRenderPassId=this._renderPassIds[0];
 // The generator's own step before its map, or, if anybody else listens, everybody's.
 const first=this.onBeforeRenderObservable._observers;if(first.length===1&&first[0]===g._shadowMap[BEGIN]&&plainShade(g,scene,engine)){begin(g,scene,engine);kept=true;}else this.onBeforeRenderObservable.notifyObservers(0);
 openShade(g);if(this[BARE_LISTS]!==true)dropLists(this);let done=false;
 try{
  lookAround(this,g,scene);gather(this,scene,list,movers);this.onBeforeRenderingManagerRenderObservable.notifyObservers(0);
  const {first:deep,solid,cut,clear}=stood;
  if(deep.n+solid.n+cut.n+clear.n!==0){
   // The one group they all stand in, with the steps of others before and after it (RenderingManager.render).
   const info=this._renderingManager._renderingGroupInfo,first=scene._beforeRenderingGroupDrawStage,last=scene._afterRenderingGroupDrawStage;info.scene=scene;info.camera=scene.activeCamera;info.renderingManager=this._renderingManager;info.renderingGroupId=0;
   scene.onBeforeRenderingGroupObservable.notifyObservers(info,1);for(let i=0;i<first.length;i++)first[i].action(0);
   drawRow(g,deep);drawRow(g,solid);drawRow(g,cut);
   const n=clear.n;clear.n=0;for(let i=0;i<n;i++){const part=clear.parts[i];clear.parts[i]=null;if(g._transparencyShadow)g._renderSubMeshForShadowMap(part,true);else part.getEffectiveMesh()._internalAbstractMeshDataInfo._isActiveIntermediate=false;}
   for(let i=0;i<last.length;i++)last[i].action(0);scene.onAfterRenderingGroupObservable.notifyObservers(info,1);
  }
  done=true;
 }finally{letGo();closeShade();given=undefined;if(!done)wipeRows();}
 this.onAfterRenderingManagerRenderObservable.notifyObservers(0);if(!skipOnAfterRenderObservable)this.onAfterRenderObservable.notifyObservers(0);
 engine.currentRenderPassId=before;laneCounts.target++;withEye(this,false);
}

// ---- Around the map ----
// RenderTargetTexture._render for the picture of a shadow map: the frame is bound, the map drawn into it, the frame is let go of. Babylon hangs the depth picture on the
// frame anew every time (framebufferTexture2D), and the graphics driver has to look the whole frame over again; it hangs there already. The steps of others
// before and after stay. After a map that was begun the short way the scene has the matrices of the camera still.
const nativeTexture=RenderTargetTexture?.prototype?._render,HUNG=Symbol('the depth picture that hangs on this frame');let kept=false;
function plainTexture(texture,renderer,post){
 const target=texture._renderTarget;
 return !!target&&!post&&!texture.useCameraPostProcesses&&!texture._postProcessManager&&!texture._prePassEnabled&&!target.isMulti&&!target.isCube&&!target.is2DArray&&!target.is3D&&!target._MSAAFramebuffer&&!target.texture?.generateMipMaps&&
  !renderer._waitingRenderList&&!renderer.renderListPredicate&&!renderer._disableImageProcessing&&!renderer.activeCamera&&renderer[LIGHT_ONLY]!==undefined&&!!renderer._scene.activeCamera;
}
function bindFrame(engine,target){
 const frame=target._framebuffer,store=target._depthStencilTexture?._hardwareTexture?.underlyingResource??null,hung=target[HUNG];
 if(engine._currentRenderTarget||hung===undefined||hung.frame!==frame||hung.store!==store){engine.bindFramebuffer(target,undefined,undefined,undefined,true,0,0);target[HUNG]={frame,store};return;}
 engine._currentRenderTarget=target;engine._integerMRTAttachmentsMask=0;engine._bindUnboundFramebuffer(frame);engine._viewport(0,0,target.width,target.height);engine.wipeCaches();
}
function drawTexture(useCameraPostProcess=false,dumpForDebug=false){
 const renderer=this._objectRenderer,g=renderer?.[OF];
 if(g===undefined||!shading||dusk.open||g._shadowMap!==this||!plainTexture(this,renderer,useCameraPostProcess))return nativeTexture.call(this,useCameraPostProcess,dumpForDebug);
 const scene=renderer._scene,engine=renderer._engine;this.onBeforeBindObservable.notifyObservers(this);
 // (ObjectRenderer.initRender)
 renderer._currentSceneCamera=scene.activeCamera;if(renderer.onInitRenderingObservable._observers.length!==0)renderer.onInitRenderingObservable.notifyObservers(renderer);renderer._defaultRenderListPrepared=false;
 this._currentFaceIndex=this._currentLayer=0;this._currentUseCameraPostProcess=false;this._currentDumpForDebug=dumpForDebug;bindFrame(engine,this._renderTarget);
 kept=false;renderer.render(0,true);laneCounts.around++;
 engine._currentRenderTarget=null;if(this.onAfterRenderObservable._observers.length!==0)this.onAfterRenderObservable.notifyObservers(0);engine._bindUnboundFramebuffer(null);
 const last=this.onAfterUnbindObservable._observers;if(!kept||last.length!==1||last[0]!==this[END]){this.onAfterUnbindObservable.notifyObservers(this);renderer.finishRender();return;}
 scene.setSceneUniformBuffer(g._currentSceneUBO);engine.setColorWrite(true);engine.setViewport(scene.activeCamera.viewport);scene.resetCachedMaterial();
 if(renderer.onFinishRenderingObservable._observers.length!==0)renderer.onFinishRenderingObservable.notifyObservers(renderer);
}
// ---- The same number again ----------------------------------------------------------------------------------------------------------------
// What a material's parts write by name is mostly what stands there. Babylon asks that through three functions and a loop.
const plainWriter=(block,at)=>at!==undefined&&block._buffer&&!block._dynamic&&!block._trackUBOsInFrame&&on;
const native1=UniformBuffer.prototype._updateFloatForUniform,native2=UniformBuffer.prototype._updateFloat2ForUniform,native4=UniformBuffer.prototype._updateFloat4ForUniform;
function float1(name,x){const at=this._uniformLocations[name];if(plainWriter(this,at)&&this._bufferData[at]===Math.fround(x))return;native1.call(this,name,x);}
function float2(name,x,y){const at=this._uniformLocations[name],d=this._bufferData;if(plainWriter(this,at)&&d[at]===Math.fround(x)&&d[at+1]===Math.fround(y))return;native2.call(this,name,x,y);}
function float4(name,x,y,z,w){const at=this._uniformLocations[name],d=this._bufferData;if(plainWriter(this,at)&&d[at]===Math.fround(x)&&d[at+1]===Math.fround(y)&&d[at+2]===Math.fround(z)&&d[at+3]===Math.fround(w))return;native4.call(this,name,x,y,z,w);}

// ---- Putting it in ----------------------------------------------------------------------------------------------------------------------
const engineOwner=ownerOf(Engine?.prototype,'setTexture'),nativeSetTexture=engineOwner?.setTexture,depthOwner=ownerOf(Engine?.prototype,'setDepthStencilTexture'),nativeSetDepth=depthOwner?.setDepthStencilTexture,nativeSetEffect=DrawWrapper.prototype.setEffect;
export const drawLaneFits=Engine?.Version==='9.31.0'&&[paintBind,classicBind,nativeRender,nativeManager,nativeSetTexture,nativeSetDepth,nativeSetEffect,nativeInstances,nativeDraw,nativeBindDirect,nativeSorted,native1,native2,native4,shaderReady,shaderBind,Mesh.prototype._processRendering,Mesh.prototype._getInstancesRenderList].every(f=>typeof f==='function');
export function installDrawLane(){
 if(!drawLaneFits||Mesh.prototype.render!==nativeRender||RenderingManager.prototype.render!==nativeManager)return false;
 RenderingGroup._RenderSorted=renderSorted;UniformBuffer.prototype._updateFloatForUniform=float1;UniformBuffer.prototype._updateFloat2ForUniform=float2;UniformBuffer.prototype._updateFloat4ForUniform=float4;
 Mesh.prototype.render=render;Mesh.prototype._renderWithInstances=renderWithInstances;
 if([nativeShade,nativeShades,nativeOwn,nativeSwitches].every(f=>typeof f==='function')){ShadowGenerator.prototype._renderSubMeshForShadowMap=shade;ShadowGenerator.prototype._renderForShadowMap=shades;if(typeof nativeTarget==='function')ObjectRenderer.prototype.render=drawTarget;if(typeof nativeSetUp==='function')ShadowGenerator.prototype._initializeShadowMap=setUpShadowMap;if(typeof nativeMatrices==='function')ShadowGenerator.prototype.getTransformMatrix=lightMatrices;if(typeof nativeTexture==='function')RenderTargetTexture.prototype._render=drawTexture;}
 RenderingManager.prototype.render=function(...args){
  const scene=this._scene;if(!on||pass.open||scene._renderingManager!==this||scene._intermediateRendering)return nativeManager.apply(this,args);
  openPass(scene);try{return nativeManager.apply(this,args);}finally{closePass();}
 };
 engineOwner.setTexture=function(unit,uniform,texture,name){if(listening&&unit!==undefined&&texture)hear(unit,uniform??this._boundUniforms[unit],texture,name??'',false);return nativeSetTexture.call(this,unit,uniform,texture,name);};
 depthOwner.setDepthStencilTexture=function(unit,uniform,texture,name){if(listening&&unit!==undefined&&texture)hear(unit,uniform??this._boundUniforms[unit],texture,name??'',true);return nativeSetDepth.call(this,unit,uniform,texture,name);};
 // Another effect, or none: the note goes, and with it the hold on the old material.
 DrawWrapper.prototype.setEffect=function(effect,defines,reset){const lane=this[LANE];if(lane!==undefined&&this.effect!==effect){this[LANE]=undefined;lane.epoch=0;if(lane.part[LANE]===lane)lane.part[LANE]=undefined;}return nativeSetEffect.call(this,effect,defines,reset);};
 return true;
}
installDrawLane();
