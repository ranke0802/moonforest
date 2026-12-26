// The beasts of the plains that the story itself sends (chapter 2, the summer: two boars in the grass, four wolves on the road; user
// 2026-12-26). defense-waves.js asks for them under these names; they are the plains' own kinds, unpainted, and give what those give.
// They come out of the factory of the map's placed beasts (authored-monster-runtime.js guest): its model is held for the map anyway, so
// nothing is loaded or kept a second time. Without it (a map with none of its own) a factory of this visit makes them.
import {Vector3} from '@babylonjs/core';
import {createActorEncounterFactory} from '../actor-encounter-adapter.js';

const WILD=Object.freeze({'wild-boar':'boar.r1','wild-wolf':'gray-wolf.r1'});

export function createWildBeastFactory({world,battle,onDefeat,makeFactory=createActorEncounterFactory}){
 const lives=new Map();let own=null;
 const fell=event=>{const row=lives.get(event.actorId);if(row)onDefeat({...event,id:row.id});};
 return {
  async create(row){
   const id=WILD[row.kind],context={mapId:world.mapId,isCurrent:row.isCurrent};
   const adapter=world.authoredMonsters?.guest?.(id,context,fell)??(own??=makeFactory({world,battle,rewardsEnabled:true,onDefeat:fell}))(id,context);let retired=false;
   const dispose=()=>{if(retired)return;retired=true;lives.delete(adapter.id);return adapter.dispose();};
   // Whom the story sends (story.js, chapter-stage.js): everything else that lives there is told apart from it.
   if(adapter.encounter)adapter.encounter.raider=true;
   try{
    await adapter.prepareVisible({isCurrent:row.isCurrent});
    await adapter.activate({player:row.player,position:new Vector3(row.x,world.terrain.heightAt(row.x,row.z),row.z),rotationY:row.yaw,row:{territory:row.home}},{isCurrent:row.isCurrent});
    lives.set(adapter.id,row);return {encounter:adapter.encounter,dispose};
   }catch(error){await dispose();throw error;}
  },
  dispose(){lives.clear();return own?.dispose();},
 };
}
