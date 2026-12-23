// Item and prop models (2026-12-02, Meshy smart mesh and Tripo from the 2026-12-02 concept sheets).
// Painted look like the residents: no PBR, banded paint, an ink outline sized per model.
// Story items replace their block stand-ins through ACTOR_VISUALS `model` (placeholder-actor.js);
// the forge bench borrows anvil, hammer and armour templates while the smith's shop is open.
//
// Lifetime: a story item is owned by its visual (the story's cast for the map visit, or Elena's fall)
// and disposed with it. Forge templates are owned by the shop session (town-shop.js) and disposed
// when the shop closes. Nothing here is kept per scene.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {loadOwnedModel} from './owned-model.js';
import {applyMonsterToon} from '../monster-toon.js';
import {attachCharacterOutlines} from '../character-outlines.js';
import {applyNpcLook} from '../npc-look.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {createBossPreparation} from '../boss-preparation.js';

// outline: character-outlines.js hull profile (null: the forge bench draws its own ink).
// pixels: on-screen ink width, residents use .4. Triangles and colour map: Docs/0.3/ASSETS.md.
export const PROP_MODELS=Object.freeze({
 'halian-sword':Object.freeze({url:new URL('./models/props/halian-sword.glb',import.meta.url),outline:'sword',pixels:.35}),
 'halian-armor':Object.freeze({url:new URL('./models/props/halian-armor.glb',import.meta.url),outline:'scarecrow',pixels:.45}),
 'joachim-shroud':Object.freeze({url:new URL('./models/props/joachim-shroud.glb',import.meta.url),outline:'scarecrow',pixels:.55,brightness:.72}),
 // 0.4 (chapter 2 and the plains): the roadside goddess, her village statue with its name plate left empty, the stone that
 // drinks mana under the forest, and the saint's emblem.
 'goddess-fork':Object.freeze({url:new URL('./models/props/goddess-fork.glb',import.meta.url),outline:'scarecrow',pixels:.45}),
 'goddess-statue':Object.freeze({url:new URL('./models/props/goddess-statue.glb',import.meta.url),outline:'scarecrow',pixels:.45}),
 'mana-suppressor':Object.freeze({url:new URL('./models/props/mana-suppressor.glb',import.meta.url),outline:'scarecrow',pixels:.45}),
 'holy-emblem':Object.freeze({url:new URL('./models/props/holy-emblem.glb',import.meta.url),outline:'scarecrow',pixels:.4}),
 'inn-sign':Object.freeze({url:new URL('./models/props/inn-sign.glb',import.meta.url),outline:'scarecrow',pixels:.45}),
 // Drawn in code (scripts note in Docs/0.4/CHANGELOG.md): the watchtower's bell and blanket, a clump of moonwort.
 'watch-bell':Object.freeze({url:new URL('./models/props/watch-bell.glb',import.meta.url),outline:'scarecrow',pixels:.45}),
 'watch-blanket':Object.freeze({url:new URL('./models/props/watch-blanket.glb',import.meta.url),outline:null}),
 moonwort:Object.freeze({url:new URL('./models/props/moonwort.glb',import.meta.url),outline:null}),
 'forge-anvil':Object.freeze({url:new URL('./models/props/forge-anvil.glb',import.meta.url),outline:null}),
 'forge-hammer':Object.freeze({url:new URL('./models/props/forge-hammer.glb',import.meta.url),outline:null}),
 'forge-leather-coat':Object.freeze({url:new URL('./models/props/forge-leather-coat.glb',import.meta.url),outline:null}),
 'forge-hunter-coat':Object.freeze({url:new URL('./models/props/forge-hunter-coat.glb',import.meta.url),outline:null}),
 'forge-guard-armor':Object.freeze({url:new URL('./models/props/forge-guard-armor.glb',import.meta.url),outline:null}),
 // The village's own arms (militia/militia-arms.js, 2026-12-24): the two swords a warrior may carry, on somebody else's back.
 'arms-longsword':Object.freeze({url:new URL('./models/basic-longsword.glb',import.meta.url),outline:'sword',pixels:.4}),
 'arms-soldier-sword':Object.freeze({url:new URL('./models/soldier-sword.glb',import.meta.url),outline:'sword',pixels:.4}),
});

// Loads one model with its look applied and, unless prepare is false, its programs built
// (behind whatever cover the caller holds). The caller owns the returned asset.
export async function loadPropModel(scene,id,{signal,load=loadOwnedModel,prepare=true,preparation}={}){
 const spec=PROP_MODELS[id];if(!spec)throw new Error('Unknown prop model: '+id);
 const asset=await load(scene,spec.url,{signal});
 try{return await dressProp(scene,asset,spec,{signal,prepare,preparation});}catch(error){asset.dispose();throw error;}
}
// The look of every prop: painted bands, no PBR, an ink line. asset: {meshes, own(material)} (loadOwnedModel, or shapes made in code).
export async function dressProp(scene,asset,spec={},{signal,prepare=true,preparation}={}){
 for(const mesh of asset.meshes){mesh.isPickable=false;mesh.receiveShadows=false;}
 applyMonsterToon(asset);
 for(const mesh of asset.meshes)if(mesh.material)asset.own(mesh.material);
 if(spec.outline)attachCharacterOutlines(asset,spec.outline);
 applyNpcLook(asset,{outlinePixels:spec.pixels??0,interior:false,brightness:spec.brightness??1.2});
 if(prepare)await prepareModelShaders(asset,{preparation:preparation??createBossPreparation({label:'prop',scene,isCurrent:()=>!scene.isDisposed&&!signal?.aborted})});
 return asset;
}

// A story item drawn by its model (ACTOR_VISUALS entry with `model`). Same shape as a block
// item: root, meshes, height, place, dispose, plus `settled` (the model stands there and its
// programs are built; story.arrive keeps the arrival cover until then). A failed load shows
// the block (fallback()) instead.
export function createModelItemVisual(scene,key,id,spec,fallback,{load}={}){
 const root=new TransformNode('v03-actor-'+id,scene),meshes=[],controller=new AbortController();
 let asset=null,block=null,disposed=false;
 const settled=loadPropModel(scene,spec.model,{signal:controller.signal,load}).then(model=>{
  if(disposed){model.dispose();return;}
  asset=model;for(const node of model.rootNodes)node.parent=root;meshes.push(...model.meshes);
 },error=>{
  if(disposed)return;
  if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] item model unavailable',key,error);
  block=fallback();block.root.parent=root;meshes.push(...block.meshes);
 });
 return {
  id,key,label:spec.label,placeholder:false,root,meshes,height:spec.box?.[1]??.3,settled,
  place(x,y,z,yaw=0){root.position.set(x,y,z);root.rotation.y=yaw;root.computeWorldMatrix(true);},
  dispose(){if(disposed)return;disposed=true;controller.abort();asset?.dispose();asset=null;block?.dispose();block=null;meshes.length=0;root.dispose();},
 };
}

// Forge bench templates for one shop session: the anvil, the hammer and the three armour
// pieces, each one mesh (geometry and material shared with the bench's copies). The bench
// copies them; dispose() releases the session's models (the bench is dropped first).
const FORGE_ARMOUR=Object.freeze({'leather-coat':'forge-leather-coat','hunter-coat':'forge-hunter-coat','guard-armor':'forge-guard-armor'});
export function createForgeModels(scene,{load}={}){
 const controller=new AbortController(),assets=[],loading=new Map(),armor={};let disposed=false;
 const one=id=>loadPropModel(scene,id,{signal:controller.signal,load}).then(asset=>{
  if(disposed){asset.dispose();return null;}
  assets.push(asset);
  const mesh=asset.meshes.find(m=>m.getTotalVertices?.()>0)??null;
  if(mesh)mesh.setEnabled(false);// the template itself is never drawn
  return mesh;
 },error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] forge model unavailable',id,error);return null;});
 const get=id=>{let promise=loading.get(id);if(!promise){promise=one(id);loading.set(id,promise);}return promise;};
 // settled/models: read without waiting once the anvil and hammer are in (the bench is built at once then).
 // An armour piece's model loads only when that piece is tempered (2026-12-02: loading all three with the
 // anvil kept a sword's bench waiting past its window, and the 2D bench stayed).
 let settled=false,models=null;const loaded=new Set();
 const ready=Promise.all([get('forge-anvil'),get('forge-hammer')]).then(([anvil,hammer])=>{
  settled=true;models=disposed?null:{anvil,hammer,armor};return models;});
 return {ready,get settled(){return settled;},get models(){return disposed?null:models;},
  // Settled for this piece: the anvil and hammer, and its armour model when it has one.
  settledFor(itemId){return settled&&(!FORGE_ARMOUR[itemId]||loaded.has(itemId));},
  // The session's models once this piece's are in (its armour model is loaded on first ask).
  piece(itemId){
   const id=FORGE_ARMOUR[itemId];
   if(!id)return ready;
   return Promise.all([ready,get(id)]).then(([,mesh])=>{if(!disposed){armor[itemId]=mesh;loaded.add(itemId);}return disposed?null:models;});
  },
  dispose(){if(disposed)return;disposed=true;models=null;controller.abort();for(const asset of assets)asset.dispose();assets.length=0;loading.clear();loaded.clear();for(const key of Object.keys(armor))delete armor[key];}};
}
