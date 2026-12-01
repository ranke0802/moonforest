import {EDITOR_CAVE_COLLISION_DATA as data} from '../editor-cave-collision-data.js';
import {caveDistanceField,fillCaveRuns,fillCaveCamera} from '../editor-cave-grid.js';

export function remainingCaveField({removed,masks}){
 const hidden=new Set(removed),occupied=new Uint8Array(data.size**2),sight=new Uint8Array(occupied.length),camera=new Uint32Array(occupied.length*8);
 for(const [id,body] of Object.entries(data.owners)){
  if(hidden.has(id))continue;
  fillCaveRuns(occupied,body);fillCaveRuns(sight,data.sightOwners[id]);fillCaveCamera(camera,data.cameraOwners[id]);
 }
 for(const m of masks){fillCaveRuns(occupied,m.body);fillCaveRuns(sight,m.sight);fillCaveCamera(camera,m.camera);}
 return {field:caveDistanceField(occupied,data),camera,sight};
}
