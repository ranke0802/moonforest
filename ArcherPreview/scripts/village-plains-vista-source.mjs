// What stands on the plains near their village road, as the game really places it, and how it is carried over into the village
// (scripts/build-village-plains-vista.mjs writes it down, tests/v04-village-plains-vista.test.js checks it).
import {readFileSync} from 'node:fs';
import {NullEngine,Scene} from '@babylonjs/core';
import {plainsPlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {createVillageTransform} from '../src/village-transform.js';
import {plainsToVillage,VILLAGE_PLAINS_BOUNDARY as boundary} from '../src/village-plains-boundary.js';
import {STORY_WAGONS} from '../src/v03/wagon-model.js';
import {VISTA_GROUND,vistaGroundHeight} from '../src/v03/village-plains-vista.js';
export {VISTA_GROUND,vistaGroundHeight};
const read=name=>JSON.parse(readFileSync(new URL('../public/'+name,import.meta.url),'utf8'));
// The plains' things: the layout with the settlement layer, and over it the map as it was edited in the game.
export function realPlainsThings(){
 const map=read(JSON.parse(readFileSync(new URL('../src/authored-map-index.json',import.meta.url),'utf8')).maps['great-plains'].path),assets=read('assets/great-plains.json').assets;
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const world={scene,terrain:createGreatPlainsV03Terrain(),gameplayV03:true},out=new Map();
 for(const p of settlementPlacements('great-plains',plainsPlacements())){
  if(!assets[p.asset])continue;const {root}=createVillageTransform(world,p,assets[p.asset]);out.set(p.id,{...p,bottom:root.position.y});root.dispose();
 }
 for(const id of map.removedBaseIds)out.delete(id);
 for(const row of map.instances){
  const base=out.get(row.instanceId),[x,y,z]=row.transform.position,[,qy,,qw]=row.transform.rotation;
  out.set(row.instanceId,{kind:row.assetId==='rail-fence'?'fence':'prop',...base,id:row.instanceId,asset:row.assetId,x,z,yaw:2*Math.atan2(qy,qw),scale:row.transform.scale,bottom:y,edited:true});
 }
 scene.dispose();engine.dispose();return [...out.values()];
}
const KINDS=new Set(['tree','rock','fence','shrub','prop']);
// Not carried over: the village's own things, the wagons of the story (they stand there in their own quest only and are gone when
// the player looks back from the village: user 2026-12-29), chests (they are opened), and what is too small or too far to be seen.
const REACH={tree:150,rock:150,fence:95,shrub:80,prop:95},SEEN=.011;
export function vistaThings(real){
 const here=read('assets/village.json').assets,sidecar=read('assets/village-plains-outskirts-r2.json').assets,out=[];
 for(const p of real){
  if(p.villageBoundary||p.background||p.lootTier||STORY_WAGONS.includes(p.id)||p.asset==='covered-wagon'||!KINDS.has(p.kind)||!(here[p.asset]??sidecar[p.asset]))continue;
  const {x,z}=plainsToVillage(p),config=here[p.asset]??sidecar[p.asset],away=Math.hypot(x-boundary.villagePortal.x,z-boundary.villagePortal.z);
  if(z<79||away>REACH[p.kind]||config.height*p.scale/away<SEEN)continue;
  const round=(n,k=1e4)=>Math.round(n*k)/k,lift=vistaGroundHeight(x,z)-vistaGroundHeight(x,z,true);
  let yaw=p.yaw-boundary.yaw;yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  out.push({id:'village-plains-outskirts-'+p.id,sourcePlacementId:p.id,asset:p.asset,kind:p.kind,x:round(x),z:round(z),yaw:round(yaw),scale:round(p.scale),...(p.length?{length:p.length}:{}),elevation:round(p.bottom+.025+lift)});
 }
 return out.sort((a,b)=>a.z-b.z);
}
