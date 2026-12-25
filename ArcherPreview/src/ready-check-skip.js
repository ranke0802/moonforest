import {MaterialPluginBase,PBRMaterial} from '@babylonjs/core';

// Before every draw Babylon asks a PBR material whether it is ready: it goes through some
// two hundred shader switches and compares them, though nothing has marked any of them.
// Here a part that was ready, and whose switches carry no mark since, is not asked again.
// Colours, opacity, light and textures are written for every draw as ever (this is not
// material.freeze(), which leaves them out): only the question is skipped.
// Measured 2026-12-25, village of chapter 1, 113 draws: the question took 0.6-0.8 ms of
// 11-13 ms of scripts a frame on a two-core machine without a graphics chip; no phone yet.
// Off: ?readyskip=0.
//
// Leans on the inside of Babylon 9.31 (PBRBaseMaterial.isReadyForSubMesh, _prepareDefines,
// DrawWrapper). What the full check reads without a mark is compared here: instancing, the
// camera's kind, clip planes, colour writes, the pre-pass, blending order. A material with a
// plugin of ours that sets switches of its own, or checkReadyOnEveryCall, is always asked.
// If the parts leaned on are not there, nothing is replaced. Nothing here holds a mesh, a
// material or a scene: three numbers lie on the draw wrapper and go with it.
const KEPT=Symbol('ready check'),PLAIN=Symbol('no switches of its own');
export const readyChecks={asked:0,skipped:0};
let on=true;
if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('readyskip')==='0')on=false;
export function setReadyCheckSkip(value){on=!!value;}

const OWN_SWITCHES=['isReadyForSubMesh','prepareDefines','prepareDefinesBeforeAttributes'];
function plain(material){
 const plugins=material.pluginManager?._plugins;if(!plugins)return !material.pluginManager;
 const known=material[PLAIN];if(known&&known.count===plugins.length)return known.ok;
 let ok=true;
 for(const plugin of plugins){
  // Babylon's own seven mark what they change.
  if(plugin===material.brdf||plugin===material.clearCoat||plugin===material.iridescence||plugin===material.anisotropy||plugin===material.sheen||plugin===material.subSurface||plugin===material.detailMap)continue;
  if(OWN_SWITCHES.some(name=>plugin[name]!==MaterialPluginBase.prototype[name]))ok=false;
 }
 material[PLAIN]={count:plugins.length,ok};return ok;
}
const clipped=one=>!!(one.clipPlane||one.clipPlane2||one.clipPlane3||one.clipPlane4||one.clipPlane5||one.clipPlane6);
// Clip planes: which of the six there are is the full check's affair.
const view=(material,scene)=>(clipped(scene)||clipped(material)?-1:(scene.activeCamera?.mode??0)*8+(scene.getEngine().getColorWrite()?1:0)+(scene.prePassRenderer?.enabled?2:0)+(scene.useOrderIndependentTransparency?4:0));

const owner=(()=>{let one=PBRMaterial?.prototype;while(one&&!Object.hasOwn(one,'isReadyForSubMesh'))one=Object.getPrototypeOf(one);return one??null;})();
const native=owner?.isReadyForSubMesh;
const fits=typeof native==='function'&&typeof MaterialPluginBase?.prototype?.prepareDefines==='function'&&Object.hasOwn(owner,'_prepareDefines');

export function installReadyCheckSkip(){
 if(!fits||owner.isReadyForSubMesh!==native)return false;
 const isReadyForSubMesh=function(mesh,subMesh,useInstances){
  if(on){
   const wrapper=subMesh._drawWrapper,kept=wrapper?.[KEPT];
   if(kept&&wrapper._wasPreviouslyReady&&wrapper._wasPreviouslyUsingInstances===!!useInstances&&wrapper.defines?.isDirty===false&&kept.material===this.uniqueId&&
     kept.thin===!!subMesh.getRenderingMesh().hasThinInstances&&!this.checkReadyOnEveryCall&&kept.view>=0&&kept.view===view(this,this.getScene())&&plain(this)&&wrapper.effect?.isReady()){readyChecks.skipped++;return true;}
  }
  readyChecks.asked++;
  const ready=native.call(this,mesh,subMesh,useInstances);
  if(ready&&on){
   const wrapper=subMesh._drawWrapper;
   if(wrapper){const kept=wrapper[KEPT]??={material:0,thin:false,view:-1};kept.material=this.uniqueId;kept.thin=!!subMesh.getRenderingMesh().hasThinInstances;kept.view=view(this,this.getScene());}
  }
  return ready;
 };
 isReadyForSubMesh.native=native;owner.isReadyForSubMesh=isReadyForSubMesh;return true;
}
export function removeReadyCheckSkip(){if(owner?.isReadyForSubMesh?.native===native)owner.isReadyForSubMesh=native;}
if(on)installReadyCheckSkip();
