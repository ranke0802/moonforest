// Her own slim sheath (the comparison page's src/sheath.js; form and paint: sheath/make/sheath.py) in place of the game's thick one, for as long as this body is worn. It is as thin as the blade allows: 1.5 mm of
// room, a wall of 2.5; its slit is dark and closed. It hangs on the game's own node 'v03-scabbard-anchor' (mouth at 0, the way to the point -y, away from her -z), so whatever leads that node leads it: the
// blade's way in and out, her hand on its mouth, scenes. How it lies on her, moment by moment: page/src/sheath-rest.js; its two straps: page/src/sheath-straps.js.
// The thick one is only not drawn meanwhile: its nodes, its blade's socket and its measures go on doing the game's work, and it is seen again when she goes.
//  const sheath=await createSlimSheath({scene,lighting,shadows,camera}); or null: there is no such file, or it did not come: the thick one stays.
//  sheath.hang(anchor): once a frame, the node there is now (a double has another).  sheath.size(): when that node hangs where it will be drawn.  meshes: what is drawn of it.  letGo(): the thick one again.
// Lifetime: the body's (body.js): dispose() frees meshes, paint and picture.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {applyCharacterSurfaceStyle} from '../../character-style.js';
import {attachCharacterOutlines} from '../../character-outlines.js';
import {applyPlayerDetail} from '../../player-detail.js';
import {has,loadModel} from './files.js';

// Its place on her hip, its throat under the slanting belt (the joint space of the warrior's hips, as DEFAULT_SCABBARD_CONFIG has it).
export const SLIM_SEAT=Object.freeze({posX:.05634,posY:.00396,posZ:-.08243,rotX:.16616,rotY:-.30789,rotZ:-.79721});
const NONE=Object.freeze([]);

export async function createSlimSheath({scene,lighting=null,shadows=null,camera=null,signal=null}){
 if(!has('sheath.glb'))return null;
 const own=await loadModel(scene,'sheath.glb',{signal}),from=own.meshes.find(mesh=>mesh.getTotalVertices?.()>0);if(!from||scene.isDisposed||signal?.aborted){own.dispose();return null;}
 // (what was loaded is the pattern: a node that goes takes what hangs on it along, and a new one gets another of it)
 for(const mesh of own.meshes)mesh.setEnabled(false);
 const paint=from.material;if(paint){paint.unlit=true;paint.disableLighting=true;paint.backFaceCulling=false;}
 let mesh=null,made=NONE,at=null,fresh=false;const hidden=[];
 function letGo(){
  for(const old of hidden)if(!old.isDisposed())old.isVisible=true;hidden.length=0;at=null;if(!mesh)return;
  for(const one of made){try{shadows?.removeShadowCaster?.(one,false);}catch{/* it was none */}if(!one.isDisposed())one.dispose(true,false);}mesh=null;made=NONE;
 }
 function hang(anchor){
  if(anchor===at&&(!anchor||mesh&&!mesh.isDisposed()))return;letGo();at=anchor;if(!anchor)return;
  for(const node of anchor.getChildren())if(/v03-scabbard-fit$/.test(node.name))for(const old of node.getChildMeshes(false))if(old.isVisible){old.isVisible=false;hidden.push(old);}
  mesh=new Mesh('rika-sheath',scene);from.geometry.applyToMesh(mesh);mesh.material=paint;mesh.parent=anchor;mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={warriorScabbard:true,characterStyleGroup:'player'};
  const set={meshes:[mesh],own(){}};try{shadows?.addShadowCaster?.(mesh,false);}catch{/* no shadows here */}
  if(paint){lighting?.registerMeshes?.([mesh]);if(camera)applyPlayerDetail(set,camera,{v03Sharpen:true});applyCharacterSurfaceStyle(set,'player');attachCharacterOutlines(set,'warrior');}
  made=set.meshes;fresh=true;
 }
 return {
  hang,letGo,get meshes(){return made;},get mesh(){return mesh;},
  // metres on her, whatever the node over it is scaled by
  size(){if(!fresh||!at)return;fresh=false;at.computeWorldMatrix(true);const m=at.getWorldMatrix().m;mesh.scaling.setAll(1/Math.hypot(m[4],m[5],m[6]));},
  dispose(){letGo();own.dispose();},
 };
}
