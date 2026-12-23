import {guideRoadWeight} from '../guide-roads.js';
// A place one of the two can stand on, near the one asked for. Outside the village gate the road goes on beyond the
// map's circle (main.js movementLimit): asked without it, anybody out there is put back inside (0.4, 2026-12-22: changing
// hands in front of the palisade threw the player ten metres back).
export function openSpot(api,point,radius=.34){
 const nav=api.world?.navigation;if(!nav?.findFree)return point;
 const limit=api.movementLimit?.(point);
 try{return (limit===undefined?nav.findFree(point,radius):nav.findFree(point,radius,limit))??point;}catch{return point;}
}
// The corners of a walk from one place to another, by the roads and round houses, trees and rocks (story-gather.js, party-guide.js).
// The last one is the place itself and is left out. []: straight there; null: no way.
export function roadWay(api,from,to,room=.34){
 const nav=api.world?.navigation;if(!nav?.path)return [];
 try{
  const roads=nav.pathPreferring?guideRoadWeight(api.world.mapId):null,a={x:from.x,z:from.z},path=roads?nav.pathPreferring(a,to,room,roads):nav.path(a,to,room);
  return path?.length?path.slice(0,-1).map(p=>({x:p.x,z:p.z})):null;
 }catch{return [];}
}
// Whether the camera has this place in its picture, as far as `far` metres (behind a wall or not is not asked).
export function inSight(api,x,z,far=30){
 const camera=api.world?.camera,eye=camera?.globalPosition??camera?.position,aim=camera?.target;if(!eye||!aim)return false;
 const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz),fx=aim.x-eye.x,fz=aim.z-eye.z,f=Math.hypot(fx,fz)||1;return d<far&&(d<2||(dx*fx+dz*fz)/(d*f)>.55);
}
