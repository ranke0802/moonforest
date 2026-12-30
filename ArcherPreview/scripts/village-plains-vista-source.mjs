// What stands on the plains near their village road, as the game really places it, and how it is carried over into the village
// (scripts/build-village-plains-vista.mjs writes it down, tests/v04-village-plains-vista.test.js checks it).
import {readFileSync} from 'node:fs';
import {NullEngine,Scene} from '@babylonjs/core';
import {plainsPlacements,villagePlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {createVillageTransform} from '../src/village-transform.js';
import {plainsToVillage,VILLAGE_PLAINS_BOUNDARY as boundary} from '../src/village-plains-boundary.js';
import {STORY_WAGONS} from '../src/v03/wagon-model.js';
import {VISTA_GROUND,vistaGroundHeight} from '../src/v03/village-plains-vista.js';
import {cherryPlaces} from '../src/v03/cherry-layout.js';
export {VISTA_GROUND,vistaGroundHeight};
const read=name=>JSON.parse(readFileSync(new URL('../public/'+name,import.meta.url),'utf8'));
// The plains' things: the layout with the settlement layer, and over it the map as it was edited in the game.
export function realPlainsThings(){
 const map=read(JSON.parse(readFileSync(new URL('../src/authored-map-index.json',import.meta.url),'utf8')).maps['great-plains'].path),assets=read('assets/great-plains.json').assets;
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const world={scene,terrain:createGreatPlainsV03Terrain(),gameplayV03:true},out=new Map();
 let n=-1;for(const p of settlementPlacements('great-plains',plainsPlacements())){
  n++;if(!assets[p.asset])continue;const {root}=createVillageTransform(world,p,assets[p.asset]);out.set(p.id,{...p,bottom:root.position.y,n});root.dispose();
 }
 for(const id of map.removedBaseIds)out.delete(id);
 for(const [k,row] of map.instances.entries()){
  const base=out.get(row.instanceId),[x,y,z]=row.transform.position,[,qy,,qw]=row.transform.rotation;
  out.set(row.instanceId,{kind:row.assetId==='rail-fence'?'fence':'prop',...base,id:row.instanceId,asset:row.assetId,x,z,yaw:2*Math.atan2(qy,qw),scale:row.transform.scale,bottom:y,edited:true,n:BY_HAND+k});
 }
 scene.dispose();engine.dispose();return [...out.values()];
}
// In which order the look plants the plains (look/trees-part.js survey()): the map's list, the cherries, what the author has set by hand. A tree's shape hangs on who stood there before it.
const CHERRIES=500000,BY_HAND=1000000,GROWS=/^(tree-0|forest-0[1235]-|bush$)/;   // GROWS: what the look plants (look/trees-place.js OLD; not imported, it reads the very lists that are written here)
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
  // x and z as they come out of the transform, not rounded: the look works out from them, to the last digit, where the thing stands on its own map, and from that which tree or rock it is (look/trees-place.js homeOf, look/ground-stones-place.js)
  out.push({id:'village-plains-outskirts-'+p.id,sourcePlacementId:p.id,n:p.n,...(p.colliderRadius&&!p.edited?{foot:p.colliderRadius}:{}),asset:p.asset,kind:p.kind,x,z,yaw:round(yaw),scale:round(p.scale),...(p.length?{length:p.length}:{}),elevation:round(p.bottom+.025+lift)});
 }
 return out.sort((a,b)=>a.z-b.z);
}
/** The look's trees that stand on the plains but not in the vista, near enough to one that does to have had a say in its shape (the same shape does not stand twice within thirty metres), and the places where the author has taken a tree away. */
export function vistaNeighbours(real,rows){
 const list=settlementPlacements('great-plains',plainsPlacements()),seen=new Set(rows.filter(p=>p.n<CHERRIES).map(p=>p.n)),trees=rows.filter(p=>GROWS.test(p.asset)),out=[],add=(p,n)=>{const {x,z}=plainsToVillage(p);if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<42))out.push({id:p.id,asset:p.asset,x,z,scale:p.scale??1,n});};
 for(const [n,p] of list.entries())if(GROWS.test(p.asset)&&!p.villageBoundary&&!seen.has(n))add(p,n);
 for(const p of real)if(p.edited&&GROWS.test(p.asset)&&!rows.some(q=>q.n===p.n))add(p,p.n);
 return out.sort((a,b)=>a.n-b.n);
}
/** The other way round: the village's trees that the plains show by their road (id: their number in the village's list), and who stands near them in the village and is not shown there. x, z: metres of the village. */
export function boundaryNeighbours(){
 const list=settlementPlacements('village',villagePlacements()),shown=new Map(settlementPlacements('great-plains',plainsPlacements()).filter(p=>p.villageBoundary&&GROWS.test(p.asset)).map(p=>[p.id.replace(/^village-boundary-/,''),p])),order={},near=[];
 const trees=[...shown.values()].map(p=>plainsToVillage(p));for(const [n,p] of list.entries()){if(!GROWS.test(p.asset))continue;if(shown.has(p.id))order[p.id]=n;else if(trees.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<42))near.push({id:p.id,asset:p.asset,x:p.x,z:p.z,scale:p.scale??1,n});}
 return {order,near};
}
/** The cherries of the plains' road, where they stand there: x, z, number. */
export const vistaCherries=()=>cherryPlaces(settlementPlacements('great-plains',plainsPlacements())).map((p,i)=>[p.x,p.z,CHERRIES+i,p.scale]);
