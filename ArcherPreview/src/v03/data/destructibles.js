// Whitelisted release placement IDs. Coordinates describe the standing object in map metres.
// (Only where the breakable wall of the witch's cave stands differs in the new cave: v03/cave-new/places.js.)
import {CAVE_NEW} from '../cave-new/switch.js';
import {BREACH} from '../cave-new/places.js';
// The local +Z axis gives the direction through it and local X gives the rubble's two sides.
const target=(mapId,id,kind,x,z,yaw,width,depth)=>Object.freeze({
 mapId,id,kind,x,z,yaw,footprint:Object.freeze([width,depth]),
});
export const CAVE_BREACH=CAVE_NEW?target('witch-cave','v03-fractured-crosscut-wall','cave-wall',BREACH.x,BREACH.z,BREACH.yaw,BREACH.width,BREACH.depth):target('witch-cave','v03-fractured-crosscut-wall','cave-wall',-12,23.4,Math.atan2(13,3),7.8,1.8);
export const DESTRUCTIBLES=Object.freeze([
 target('village','home-03','house',4,-29,-.13706617431018764,6.21,7.14),
 target('village','tree-01-round-oak-132','tree',-15,26,2.7876999849595494,1,1),
 target('monster-forest','forest-rock-01-mossy-boulder-71','stone',10.848300743637129,28.515323264695645,4.9254972338388425,1.48,1.48),
 target('monster-forest','forest-rock-02-jagged-outcrop-19','boulder',-16.8928122860959,7.834175519484687,1.7847511826448659,5.23,3.81),
 CAVE_BREACH,
 target('great-plains','forest-east-99','tree',-17,-4,6.030158013682812,1.2,1.2),
 target('great-plains','rail-12','fence',-25,11,-.6,3.23,.35),
 target('great-plains','landscape-rock-9','boulder',-34,7,6.029030862523957,3.75,3.75),
 target('great-plains','river-stone-112','stone',-20,2,5.2727862762101,.52,.52),
 target('great-plains','grove-gate-cart','cart',-80,-22,-.7,2.6,2.3),
]);
const byId=new Map(DESTRUCTIBLES.map(t=>[t.id,t]));
export function getDestructible(mapId,id){const target=byId.get(id);return target?.mapId===mapId?target:null;}

// The original rock shoulders sit outside the walkable shelves. This thin rock face instead
// closes the optional east-west crosscut between the entry branches. Both main routes stay open.
export const CAVE_BREACH_PLACEMENT=Object.freeze({
 id:CAVE_BREACH.id,asset:'cave-01-eroded-wall',kind:'wall',x:CAVE_BREACH.x,z:CAVE_BREACH.z,yaw:CAVE_BREACH.yaw,
 scale:CAVE_NEW?BREACH.scale:.66,length:CAVE_BREACH.footprint[0],depth:CAVE_BREACH.footprint[1],
});
export function createCaveBreachOccluder(terrain){
 const {x,z,yaw,footprint:[width,depth]}=CAVE_BREACH,cos=Math.cos(yaw),sin=Math.sin(yaw);
 const dx=cos*width*.5,dz=-sin*width*.5;
 const minY=Math.min(terrain.heightAt(x,z),terrain.heightAt(x+dx,z+dz),terrain.heightAt(x-dx,z-dz))-.025;
 return {minY,maxY:minY+3.35,covers(px,pz,padding){
  const dx=px-x,dz=pz-z;
  return Math.abs(dx*cos-dz*sin)<=width*.5+padding&&Math.abs(dx*sin+dz*cos)<=depth*.5+padding;
 }};
}
export const CAVE_BREACH_OBSTACLE=Object.freeze({
 id:CAVE_BREACH.id,x:CAVE_BREACH.x,z:CAVE_BREACH.z,yaw:CAVE_BREACH.yaw,shape:'box',
 halfWidth:CAVE_BREACH.footprint[0]*.5,halfDepth:CAVE_BREACH.footprint[1]*.5,
 radius:Math.hypot(...CAVE_BREACH.footprint)*.5,height:3.35,
});
