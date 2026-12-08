// The guide light keeps to the roads (2026-12-08, user: it led along the shortest line across fields and
// through yards). A route step costs its length times this weight: 1 on a road (or a clearing), rising to
// offRoad `ramp` metres off it, so a road is taken unless it is more than that much longer.
// The roads are the maps' own samples (the minimap draws the same ones); the cave is all corridor (none).
// Cost: the first weight asked on a map builds a 1 m raster of the distance to its roads by stamping each
// road sample (plains: about 1,100 samples, 48,400 cells, a few ms); a weight is then one array read.
// Page lifetime: one raster per map (village 13,312 / plains 48,400 / forest 17,424 floats), constant data.
import {VILLAGE_GROUND_ROUTES,sampleGroundCurve} from '../village-ground-layout.js';
import {PLAINS_ROUTES,PLAINS_CLEARINGS} from '../great-plains-layout-base.js';
import {FOREST_ROUTES,FOREST_CLEARINGS} from '../monster-forest-layout.js';

export const GUIDE_ROAD=Object.freeze({offRoad:2.5,ramp:4,cell:1});
// [x, z, half width] for each road sample or clearing, and the map's rectangle (as the minimap's).
const MAPS=Object.freeze({
 village:{rect:[-52,-44,104,128],spots:()=>VILLAGE_GROUND_ROUTES.flatMap(r=>sampleGroundCurve(r.points,{closed:r.closed,step:.65}).map(([x,z])=>[x,z,r.width/2]))},
 'great-plains':{rect:[-110,-110,220,220],spots:()=>[...PLAINS_ROUTES.flatMap(r=>r.samples.map(([x,z])=>[x,z,r.width/2])),...PLAINS_CLEARINGS.map(c=>[c.x,c.z,c.r])]},
 'monster-forest':{rect:[-66,-66,132,132],spots:()=>[...FOREST_ROUTES.flatMap(r=>r.samples.map(([x,z])=>[x,z,r.width/2])),...FOREST_CLEARINGS.map(c=>[c.x,c.z,c.r])]},
});
function raster(spec){
 const {cell,ramp}=GUIDE_ROAD,[x0,z0,w,h]=spec.rect,cols=Math.ceil(w/cell),rows=Math.ceil(h/cell),far=new Float32Array(cols*rows).fill(ramp);
 for(const [x,z,half] of spec.spots()){
  const reach=half+ramp,c0=Math.max(0,Math.floor((x-reach-x0)/cell)),c1=Math.min(cols-1,Math.floor((x+reach-x0)/cell));
  const r0=Math.max(0,Math.floor((z-reach-z0)/cell)),r1=Math.min(rows-1,Math.floor((z+reach-z0)/cell));
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
   const d=Math.hypot(x0+(c+.5)*cell-x,z0+(r+.5)*cell-z)-half,i=r*cols+c;if(d<far[i])far[i]=d;
  }
 }
 return {x0,z0,cols,rows,far};
}
const built=new Map();
function weightFor(mapId){
 const spec=MAPS[mapId];if(!spec)return null;
 let grid=null;
 return (x,z)=>{
  grid??=raster(spec);
  const c=Math.floor((x-grid.x0)/GUIDE_ROAD.cell),r=Math.floor((z-grid.z0)/GUIDE_ROAD.cell);
  const d=c<0||r<0||c>=grid.cols||r>=grid.rows?GUIDE_ROAD.ramp:grid.far[r*grid.cols+c];
  return d<=0?1:1+(GUIDE_ROAD.offRoad-1)*Math.min(1,d/GUIDE_ROAD.ramp);
 };
}
export function guideRoadWeight(mapId){
 if(!built.has(mapId))built.set(mapId,weightFor(mapId));
 return built.get(mapId);
}
