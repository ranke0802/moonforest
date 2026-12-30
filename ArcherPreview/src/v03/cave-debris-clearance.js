import {caveClearance} from '../witch-cave-terrain.js';
import {CAVE_NEW} from './cave-new/switch.js';
import {caveLaboratoryClearance} from '../cave-laboratory-collision.js';
import {EDITOR_CAVE_GRID as grid,sampleCaveDistance,caveSightBlocked,caveCameraCellsBlocked} from '../editor-cave-grid.js';
export async function prepareCaveDebrisField(runtime,ids,setWorker){
 if(CAVE_NEW)return null;// what breaks in the new cave are obstacles of their own, never part of its rock
 const doc=runtime?.document??{instances:[]},removed=new Set([...(doc.removedBaseIds??[]),...ids]),masks=[],keep=[];
 for(const row of doc.instances){
  if(row.sourceInstanceId)removed.add(row.sourceInstanceId);
  if(ids.includes(row.instanceId)||runtime.lootedChests?.has(row.instanceId))continue;
  keep.push(row);
  if(row.collision==='solid')masks.push(runtime.caveEditorMasks?.get(JSON.stringify(row)));
 }
 if(masks.some(mask=>!mask)){
  const {prepareEditedCaveClearance}=await import('../editor-cave-collision.js');
  return prepareEditedCaveClearance(runtime,{...doc,instances:keep,removedBaseIds:[...removed]},runtime.records);
 }
 if(!removed.size&&!masks.length)return null;
 const input={removed:[...removed],masks};
 const {EDITOR_CAVE_COLLISION_DATA:collision}=await import('../editor-cave-collision-data.js');
 let result;
 try{
  const worker=new Worker(new URL('./cave-debris-worker.js',import.meta.url),{type:'module'});
  setWorker(worker);
  try{result=await new Promise((resolve,reject)=>{worker.onmessage=({data})=>resolve(data);worker.onerror=reject;worker.onmessageerror=reject;worker.postMessage({input,collision});});}
  finally{worker.terminate();}
 }catch{const {computeRemainingCaveField}=await import('./cave-debris-core.js');result=computeRemainingCaveField(input,collision);}
 const {field,camera,sight}=result;
 return {clearanceAt:(x,z)=>Math.min(caveClearance(x,z),sampleCaveDistance(field,x,z,grid),caveLaboratoryClearance(x,z)),
  cameraBlocked:(x,y,z,padding)=>caveCameraCellsBlocked(camera,x,y,z,padding,grid),sightBlocked:(x,z,r)=>caveSightBlocked(sight,x,z,r,grid)};
}
