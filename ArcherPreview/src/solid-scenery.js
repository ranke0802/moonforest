import {fastSwitch} from './fast-switch.js';

// Houses, trees, fences, rocks and props can be thinned out in dots: by distance (village-toon.js) and because they stand before the
// hero (tree-occlusion.js). Both end in `discard`, and a program that may throw a pixel away costs the graphics chip dearly even while
// it never does it: depth is settled only after the program has run, so what is covered gets painted all the same, and the chip of a
// phone cannot leave out anything behind such a thing. (2026-12-30, RTX 4060, the village from the training ground, the whole picture at
// 2960x1424 by the card's own clock: 3.5 ms with, 2.0 without. No phone yet.)
// So each of these materials has a second program without the two, and a batch is drawn with it for as long as none of its pieces is
// thinned and all of them stand nearer than where the distance begins to thin. The picture is the same: there the question would have been
// answered with "keep" for every pixel. As soon as one piece is thinned the batch has its old program in that very frame.
//
// The second program is made where the first is made, behind the loading picture (map-shader-cache.js), and marked here as standing; a
// part without that mark is left alone, so nothing is ever compiled for this while somebody plays. Which of the two is a switch among the
// defines of the part (Babylon 9.31: PBRBaseMaterial.isReadyForSubMesh looks the program up by them).
// Lifetime: the mark lies on the SubMesh and goes with it; the observer goes with the scene. Off: ?fast-solid=0 (or ?fast=0).
export const SOLID_SWITCH='MOONFOREST_SOLID';
const MARK=Symbol('both programs stand');
// Frames without anything thinned before the program without dots comes back: walking past a hedge must not switch it to and fro.
const HOLD=90;
// Metres to spare before the distance at which the dots begin.
const ROOM=.25;
let turned=0,on=fastSwitch('solid',value=>setSolidScenery(value));
export const solidSceneryOn=()=>on;
// For comparing in one and the same instant: works at the next picture, without the wait.
export function setSolidScenery(value){on=!!value;turned++;}

/** Where the far dots begin (the uniform villageFarClip.x of village-toon.js, which asks here too). */
export function farClipStart(scene){const rm=scene.metadata?.v03Remaster;return rm?.active&&Number.isFinite(rm.farClipStart)?rm.farClipStart:scene.fogStart;}
// The scenes that choose (installSolidScenery).
const scenes=new WeakSet();

/** For the preparation: the next question about this part is about its program with (false) or without (true) the dots. False: it has only one. */
export function askProgram(mesh,subMesh,solid,pass){
 const scene=mesh?.getScene?.();
 if(solid&&(!on||!scene||!scenes.has(scene)))return false;
 const wrapper=subMesh?._getDrawWrapper?.(pass,false),defines=wrapper?.defines;
 if(!defines||defines[SOLID_SWITCH]===undefined)return false;
 if(defines[SOLID_SWITCH]!==solid){defines[SOLID_SWITCH]=solid;defines.markAsUnprocessed();wrapper._wasPreviouslyReady=false;}
 return true;
}
export function solidStands(subMesh,dotted,solid){subMesh[MARK]={dotted,solid,hold:0,turned,rule:caveRule(subMesh.getMaterial?.()),list:null,version:-1,start:NaN,x:0,y:0,z:0,slack:-1,last:0};}
export const hasSolidProgram=subMesh=>subMesh[MARK]!==undefined;

// Below zero: a trunk that is to stay while its crown goes (tree-occlusion.js trunkCoverage). Always the program that can do it.
const thin=value=>value!==undefined&&value!==null&&!(value>=.999);
function beyond(mesh,eye,start){
 const sphere=mesh.getBoundingInfo().boundingSphere,centre=sphere.centerWorld,room=start-sphere.radiusWorld-ROOM;
 if(!(room>0))return true;
 const x=centre._x-eye._x,y=centre._y-eye._y,z=centre._z-eye._z;
 return x*x+y*y+z*z>room*room;
}
// The cave cuts pixels away by a rule of its own (witch-cave-surfaces.js), which its shade can tell for a piece.
const caveRule=material=>material?.pluginManager?.getPlugin?.('CaveRockMood')??null;
function cut(rule,mesh){const sphere=mesh.getBoundingInfo().boundingSphere;return typeof rule.cuts!=='function'||rule.cuts(sphere.centerWorld,sphere.radiusWorld);}
// Is one of these pieces beyond? Once none was, none can be before the eye has gone as far as the nearest of them had to spare, unless the list has others
// or one of them moved: active-mesh-board.js counts that (`version` of the list it keeps). Without that count, and in a list of Babylon's own, all are asked.
function someBeyond(mark,pieces,version,eye,start){
 if(version!==undefined&&mark.list===pieces&&mark.version===version&&mark.start===start){
  const x=eye._x-mark.x,y=eye._y-mark.y,z=eye._z-mark.z;if(x*x+y*y+z*z<=mark.slack*mark.slack)return false;
 }
 mark.list=null;const n=pieces.length;
 // Who was beyond last time is asked first.
 if(mark.last<n&&beyond(pieces[mark.last],eye,start))return true;
 let slack=Infinity;
 for(let i=0;i<n;i++){
  const sphere=pieces[i].getBoundingInfo().boundingSphere,centre=sphere.centerWorld,x=centre._x-eye._x,y=centre._y-eye._y,z=centre._z-eye._z;
  const spare=start-sphere.radiusWorld-ROOM-Math.sqrt(x*x+y*y+z*z);if(!(spare>=0)){mark.last=i;return true;}
  if(spare<slack)slack=spare;
 }
 // A thousandth of a metre for the rounding of the sums.
 if(version!==undefined&&slack>.001){mark.list=pieces;mark.version=version;mark.start=start;mark.x=eye._x;mark.y=eye._y;mark.z=eye._z;mark.slack=slack-.001;}
 return false;
}
/** Is anything of this part thinned now, or so far that it begins to be? */
export function needsDots(subMesh,eye,start){
 const mesh=subMesh.getRenderingMesh();
 if(mesh.hasThinInstances)return true;
 const mark=subMesh[MARK],rule=mark.rule,batch=mesh._getInstancesRenderList(subMesh._id),pieces=batch.visibleInstances[subMesh._id];
 if(batch.renderSelf[subMesh._id]&&(thin(mesh.instancedBuffers?.treeCoverage)||beyond(mesh,eye,start)||rule&&cut(rule,mesh)))return true;
 if(!pieces)return false;
 for(let i=0;i<pieces.length;i++){const piece=pieces[i];if(thin(piece.instancedBuffers?.treeCoverage)||rule&&cut(rule,piece))return true;}
 const shown=mesh._getInstanceDataStorage?.().visibleInstances;
 return pieces.length>0&&someBeyond(mark,pieces,shown?.seen===pieces?shown.version:undefined,eye,start);
}

export function installSolidScenery(scene){
 scenes.add(scene);
 const stats={parts:0,solid:0,turns:0};
 function turn(subMesh,wrapper,defines,solid){
  const mark=subMesh[MARK],before=wrapper.effect;
  defines[SOLID_SWITCH]=solid;defines.markAsUnprocessed();wrapper._wasPreviouslyReady=false;stats.turns++;
  subMesh.getMaterial().isReadyForSubMesh(subMesh.getRenderingMesh(),subMesh,wrapper._wasPreviouslyUsingInstances);
  // The engine counts one more user each time a program is looked up; this part has been counted with both when they were made.
  const now=wrapper.effect;
  if(now!==before&&(now===mark.dotted||now===mark.solid)&&now._refCount>1)now._refCount--;
 }
 function choose(list,eye,start){
  for(let i=0,data=list.data,n=list.length;i<n;i++){
   const subMesh=data[i],mark=subMesh[MARK];if(mark===undefined)continue;
   const wrapper=subMesh._drawWrapper,defines=wrapper?.defines;
   if(!defines||defines[SOLID_SWITCH]===undefined)continue;
   stats.parts++;
   if(mark.turned!==turned){mark.turned=turned;mark.hold=0;}
   if(!on||needsDots(subMesh,eye,start))mark.hold=HOLD;else if(mark.hold>0)mark.hold--;
   const solid=mark.hold===0;
   if(solid)stats.solid++;
   if(defines[SOLID_SWITCH]!==solid)turn(subMesh,wrapper,defines,solid);
  }
 }
 const observer=scene.onBeforeDrawPhaseObservable.add(()=>{
  const groups=scene._renderingManager?._renderingGroups,eye=scene.activeCamera?.globalPosition;
  if(!groups||!eye)return;
  stats.parts=0;stats.solid=0;
  const start=farClipStart(scene);
  for(let i=0;i<groups.length;i++){const group=groups[i];if(!group)continue;choose(group._opaqueSubMeshes,eye,start);choose(group._alphaTestSubMeshes,eye,start);choose(group._transparentSubMeshes,eye,start);}
 });
 const api={stats,dispose(){scenes.delete(scene);scene.onBeforeDrawPhaseObservable.remove(observer);}};
 scene.onDisposeObservable.addOnce(()=>api.dispose());
 scene.metadata={...scene.metadata,solidScenery:api};
 return api;
}
