// Whitelisted release placement IDs. Coordinates describe the standing object in map metres.
// The local +Z axis gives the direction through it and local X gives the rubble's two sides.
const target=(mapId,id,kind,x,z,yaw,width,depth)=>Object.freeze({
 mapId,id,kind,x,z,yaw,footprint:Object.freeze([width,depth]),
});
export const CAVE_BREACH=target('witch-cave','v03-fractured-crosscut-wall','cave-wall',-12,23.4,Math.atan2(13,3),7.8,1.8);
export const DESTRUCTIBLES=Object.freeze([
 target('village','home-03','house',4,-29,-.13706617431018764,6.21,7.14),
 target('village','tree-01-round-oak-132','tree',-15,26,2.7876999849595494,1,1),
 target('monster-forest','forest-rock-01-mossy-boulder-71','stone',10.848300743637129,28.515323264695645,4.9254972338388425,1.48,1.48),
 target('monster-forest','forest-rock-02-jagged-outcrop-19','boulder',-16.8928122860959,7.834175519484687,1.7847511826448659,5.23,3.81),
 CAVE_BREACH,
]);
const byId=new Map(DESTRUCTIBLES.map(t=>[t.id,t]));
export function getDestructible(mapId,id){const target=byId.get(id);return target?.mapId===mapId?target:null;}

// The original rock shoulders sit outside the walkable shelves. This thin rock face instead
// closes the optional east-west crosscut between the entry branches. Both main routes stay open.
export const CAVE_BREACH_PLACEMENT=Object.freeze({
 id:CAVE_BREACH.id,asset:'cave-01-eroded-wall',kind:'wall',x:CAVE_BREACH.x,z:CAVE_BREACH.z,yaw:CAVE_BREACH.yaw,
 scale:.66,length:CAVE_BREACH.footprint[0],depth:CAVE_BREACH.footprint[1],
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
