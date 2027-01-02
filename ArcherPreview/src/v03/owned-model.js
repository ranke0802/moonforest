// A glb the story owns outright (0.3): loaded straight into the scene, no
// AssetContainer. Babylon 9.31's AssetContainer leaves its scene-disposal
// closure registered after dispose(), so every container ever loaded stays
// reachable for the scene's life (map-container.js releases that hook for
// maps; the story wagon and horse did not, and each plains visit kept a
// disposed wagon and horse alive: measured in the game, 2026-11-20).
// The returned asset has the fields the toon and outline helpers use
// (meshes, skeletons, animationGroups) and disposes everything it loaded.
import {SceneLoader} from '@babylonjs/core';
import {compactRetainedTextureBuffer} from '../texture-memory.js';
import {fetchCastBytes,takeCastBuffer} from './cast-buffers.js';

export async function loadOwnedModel(scene,url,{signal}={}){
 const href=url.href,base=href.slice(0,href.lastIndexOf('/')+1),file=href.slice(href.lastIndexOf('/')+1);
 let source=file,extension;
 const isGltf=/\.gltf$/i.test(url.pathname);
 let bytes=null;
 if(!isGltf){
  const pre=takeCastBuffer(url);
  if(pre){
   if(signal){
    bytes=await new Promise((resolve,reject)=>{
     const abort=()=>reject(new DOMException('Model load cancelled','AbortError'));
     if(signal.aborted){abort();return;}
     signal.addEventListener('abort',abort,{once:true});
     pre.then(value=>{signal.removeEventListener('abort',abort);resolve(value);},()=>{signal.removeEventListener('abort',abort);resolve(null);});
    });
   }else{
    bytes=await pre.catch(()=>null);
   }
  }
 }
 if(bytes){source=new Uint8Array(bytes);extension='.glb';}
 else if(!isGltf&&/\.glb$/i.test(url.pathname)&&typeof globalThis.fetch==='function'){
  const fetched=await fetchCastBytes(url,{signal});
  source=new Uint8Array(fetched);extension='.glb';
 }
 else if(signal){
  const response=await fetch(url,{signal});if(!response.ok)throw Error('Model fetch failed: '+response.status);
  // A .gltf is text with its buffers beside it (the Fallen Saint, public/assets/elena.json): read as the binary form
  // it only says "Unexpected magic", and whoever wears that body is never there (chapter 2 from E32, 2026-12-22).
  if(isGltf){source='data:'+await response.text();extension='.gltf';}
  else{source=new Uint8Array(await response.arrayBuffer());extension='.glb';}
 }
 if(signal?.aborted)throw new DOMException('Model load cancelled','AbortError');
 const result=await SceneLoader.ImportMeshAsync(null,base,source,scene,null,extension);
 const meshes=result.meshes.slice(),transformNodes=result.transformNodes.slice(),skeletons=result.skeletons.slice(),animationGroups=result.animationGroups.slice();
 const nodes=new Set([...meshes,...transformNodes]),rootNodes=[...nodes].filter(node=>!node.parent||!nodes.has(node.parent));
 const materials=new Set(),textures=new Set();
 // Registers a material (and its textures) as this model's own: disposed with it.
 const own=material=>{
  if(!material||materials.has(material))return;materials.add(material);
  for(const sub of material.subMaterials??[])own(sub);
  for(const texture of material.getActiveTextures?.()??[]){compactRetainedTextureBuffer(texture);textures.add(texture);}
 };
 for(const mesh of meshes)own(mesh.material);
 let disposed=false;
 return {
  meshes,transformNodes,skeletons,animationGroups,rootNodes,own,
  dispose(){
   if(disposed)return;disposed=true;
   const attempt=work=>{try{work();}catch(error){console.warn('[MoonForest 0.4] model release',error);}};
   for(const group of animationGroups)attempt(()=>{group.stop();group.dispose();});
   // Meshes added later (outline shells are pushed into `meshes`) go with the rest.
   for(const mesh of meshes.slice())attempt(()=>{if(!mesh.isDisposed())mesh.dispose(false,false);});
   for(const skeleton of skeletons)attempt(()=>skeleton.dispose());
   for(const node of transformNodes)attempt(()=>{if(!node.isDisposed())node.dispose();});
   for(const material of materials)attempt(()=>material.dispose(false,false));
   for(const texture of textures)attempt(()=>texture.dispose());
   meshes.length=transformNodes.length=skeletons.length=animationGroups.length=rootNodes.length=0;materials.clear();textures.clear();
  },
 };
}
