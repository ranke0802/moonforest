// A place one of the two can stand on, near the one asked for. Outside the village gate the road goes on beyond the
// map's circle (main.js movementLimit): asked without it, anybody out there is put back inside (0.4, 2026-12-22: changing
// hands in front of the palisade threw the player ten metres back).
export function openSpot(api,point,radius=.34){
 const nav=api.world?.navigation;if(!nav?.findFree)return point;
 const limit=api.movementLimit?.(point);
 try{return (limit===undefined?nav.findFree(point,radius):nav.findFree(point,radius,limit))??point;}catch{return point;}
}
