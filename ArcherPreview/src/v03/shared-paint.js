// Two people in the same coat (0.4, 2026-12-24: the village's two guards): a cast model is loaded for each of them, but its picture is
// kept once on the graphics card. The later one takes a reference to the first one's upload; whoever goes last lets it go.
import {loadOwnedModel} from './owned-model.js';

const kept=new WeakMap();// scene -> Map(url -> a living texture of that model)
export async function loadSharedPaint(scene,url,options={},load=loadOwnedModel){
 const asset=await load(scene,url,options);let table=kept.get(scene);if(!table)kept.set(scene,table=new Map());
 const mesh=asset.meshes.find(one=>one.material?.albedoTexture),paint=mesh?.material,own=paint?.albedoTexture;if(!own)return asset;
 const first=table.get(url.href);
 if(first?.getInternalTexture?.()&&first!==own&&typeof first.clone==='function'){
  const same=first.clone();for(const one of asset.meshes)if(one.material?.albedoTexture===own)one.material.albedoTexture=same;
  own.dispose();asset.own({getActiveTextures:()=>[same],dispose(){}});table.set(url.href,same);
 }else table.set(url.href,own);
 return asset;
}
