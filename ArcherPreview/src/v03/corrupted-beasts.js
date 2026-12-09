import {Color3,PBRMaterial,Vector3} from '@babylonjs/core';
import {createActorEncounterFactory} from '../actor-encounter-adapter.js';
import {applyCharacterSurfaceStyle} from '../character-style.js';
import {isRuntimeOutline} from '../character-outlines.js';

const beasts={
  'corrupted-wolf':{id:'gray-wolf.r1',label:'검은 · 늑대',tint:new Color3(.27,.24,.34),style:'wolf'},
  'corrupted-bear':{id:'guardian-bear.standard',label:'마물화 · 그리즐리 베어',tint:new Color3(.28,.21,.25),style:'boss'},
};

// Give the cave creature a painted coat without modifying the plains library
// or making a second copy of its texture. Meshes/range/animation remain native.
function tintCoat(asset,profile){
  const coats=new Map(),assignments=[];
  for(const mesh of asset.meshes){
    const original=mesh.material;
    if(!original?.albedoColor||!mesh.getTotalVertices()||isRuntimeOutline(mesh))continue;
    let coat=coats.get(original);
    if(!coat){
      coat=new PBRMaterial(profile.id+'-cave-coat',mesh.getScene());
      coat.unlit=true;coat.disableLighting=true;coat.metallic=0;coat.roughness=1;
      coat.albedoTexture=original.albedoTexture;coat.albedoColor=original.albedoColor.multiply(profile.tint);
      for(const field of ['alpha','useAlphaFromAlbedoTexture','transparencyMode','alphaCutOff','backFaceCulling','sideOrientation','twoSidedLighting','imageProcessingConfiguration'])coat[field]=original[field];
      coat.metadata={...original.metadata};coats.set(original,coat);
    }
    assignments.push([mesh,original]);mesh.material=coat;
  }
  applyCharacterSurfaceStyle(asset,profile.style);
  return ()=>{
    for(const [mesh,original] of assignments)if(!mesh.isDisposed())mesh.material=original;
    for(const coat of coats.values())coat.dispose(false,false);
  };
}

export function createCorruptedBeastFactory({world,battle,onDefeat,libraryFactory}){
  const lives=new Map(),holds=new Map();
  const factory=createActorEncounterFactory({world,battle,rewardsEnabled:true,...(libraryFactory?{libraryFactory}:{}),onDefeat:event=>{
    const row=lives.get(event.actorId);if(row)onDefeat({...event,id:row.id,kind:row.kind});
  }});
  // warmOnly: the whole spawn preparation (clone, paint, outline, fade, instance
  // and shadow variants, then the cave coat) on a hidden beast that never joins the battle.
  async function create(row,{warmOnly=false}={}){
    const profile=beasts[row.kind];
    const adapter=factory(profile.id,{mapId:world.mapId,isCurrent:row.isCurrent});
    let restore,retired=false;
    const dispose=()=>{if(retired)return;retired=true;lives.delete(adapter.id);restore?.();if(adapter.encounter)adapter.encounter.chainKind=undefined;return adapter.dispose();};
    try{
      await adapter.warm({isCurrent:row.isCurrent});
      restore=tintCoat(adapter.encounter.asset,profile);
      await adapter.prepareVisible({isCurrent:row.isCurrent});
      if(warmOnly)return {encounter:adapter.encounter,dispose};
      await adapter.activate({player:row.player,position:new Vector3(row.x,world.terrain.heightAt(row.x,row.z),row.z),
        rotationY:row.yaw,row:{territory:row.home}},{isCurrent:row.isCurrent});
      adapter.encounter.displayName=profile.label;adapter.encounter.chainKind=row.kind;   // its weight for the Chain of Light
      lives.set(adapter.id,row);
      return {encounter:adapter.encounter,dispose};
    }catch(error){await dispose();throw error;}
  }
  return {
    create,
    // Behind the loading cover (chapter-wildlife.js prepare): the visit holds each
    // kind's model and one hidden beast builds every program a camp beast draws
    // with, so the beast that appears at 25 m in play is a clone with no program
    // build (record 2026-11-30, PC cave: the black wolf's 4 body programs, 8-9 ms each, in play).
    // The programs stay in the prepared-program keep (prepareModelShaders keepPrograms).
    async warm(kinds,{isCurrent=()=>true}={}){
      const done=[];
      for(const kind of new Set(kinds)){
        const profile=beasts[kind];
        if(!profile)continue;if(!isCurrent()||world.scene.isDisposed)break;
        try{
          // Released in dispose(), i.e. when the visit ends (chapter-wildlife.js dispose).
          if(!holds.has(kind)){const hold=factory.retain(profile.id,{warm:false});hold.ready.catch(()=>{});holds.set(kind,hold);}
          const handle=await create({kind,isCurrent},{warmOnly:true});await handle.dispose();done.push(kind);
        }
        catch(error){if(error?.name!=='AbortError')console.warn('[MoonForest] cave beast warm '+kind,error);}
      }
      return done;
    },
    dispose(){
      lives.clear();
      // Holds first: a library still referenced is skipped by the factory's release.
      for(const hold of holds.values())hold.release();holds.clear();
      return factory.dispose();
    }
  };
}
