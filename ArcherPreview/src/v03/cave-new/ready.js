// The new cave grown and kept: fields, rock, light. Asked for while the forest is still played (next-map-prefetch.js) or behind the loading picture (startup-resources.js waits for it as it waited
// for the old cave's camera field); then it is worked out beside the game, in a worker, and where there is none in slices of a few milliseconds. Once for the page: a second visit finds it here.
import {fields,fieldsReady,adoptFields,growFields} from './fields.js';
import {growRock,growPlug,backDepths,adoptDepths} from './rock.js';
import {clearanceGrid,witchClearanceGrid,adoptClearance,adoptWitchClearance} from './walls.js';
import {addDrips,addColumns} from './drip.js';
import {addWood} from './wood.js';
import {addThings} from './things.js';
import {addStones,addFerns} from './litter.js';
import {growSkin} from './skin.js';
import {createNewCaveTerrain,floorMesh} from './terrain.js';
import {growPaintedMap,adoptPaintedMap} from './paint-map.js';
import {stonesGeometry,wallGrowths,adoptGrowths} from './gems.js';
let job=null,made=null,times=null;
/** Everything of the cave that is worked out, one step at a time. */
export function* growCave(){
 yield* growFields();
 const bare=yield* growRock(),rock=yield* addFerns(yield* addThings(yield* addStones(yield* addWood(yield* addColumns(yield* addDrips(bare)))))),coat=yield* growSkin({...rock,own:bare.positions.length/3});
 const floor=floorMesh(createNewCaveTerrain()),lie=yield* growSkin(floor,{floor:true});
 const map=yield* growPaintedMap(),plug=[];for(const stone of yield* growPlug())plug.push({...stone,...yield* growSkin(stone)});
 yield 1;const stones=stonesGeometry();
 return {map,plug,stones,buds:wallGrowths(),rock:{positions:rock.positions,normals:rock.normals,indices:rock.indices,tiles:rock.tiles,/* how many of its points are the rock itself: dripstone and roots come after them */own:bare.positions.length/3,...coat},floor:{...floor,...lie}};
}
const buffers=v=>{const list=new Set();const walk=o=>{if(ArrayBuffer.isView(o))list.add(o.buffer);else if(o&&typeof o==='object')for(const k in o)walk(o[k]);};walk(v);return [...list];};
/** What the worker posts: the cave and the fields it came from (the page needs them for feet, lens and doors). */
export function growForPage(){const run=growCave();let r=run.next();while(!r.done)r=run.next();const answer={cave:r.value,fields:fields(),back:backDepths(),clear:clearanceGrid(),witch:witchClearanceGrid()};return {answer,transfer:buffers(answer)};}
function beside(){
 return new Promise((done,fail)=>{
  const worker=new Worker(new URL('./grow-worker.js',import.meta.url),{type:'module'}),end=(call,value)=>{clearTimeout(late);worker.terminate();call(value);},late=setTimeout(()=>end(fail,new Error('cave worker: no answer')),30000);
  worker.onmessage=({data})=>data?.cave?end(done,data):end(fail,new Error('cave worker: '+data?.error));worker.onerror=error=>{error.preventDefault?.();end(fail,new Error('cave worker: '+error.message));};worker.postMessage({grow:true});
 });
}
const breath=()=>new Promise(done=>{if(typeof MessageChannel==='function'){const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();done();};c.port2.postMessage(0);}else setTimeout(done,0);});
async function inSlices(slice=7){const run=growCave();let from=performance.now(),r=run.next();while(!r.done){if(performance.now()-from>slice){await breath();from=performance.now();}r=run.next();}return r.value;}
export function prepareNewCave({worker=typeof Worker==='function'}={}){
 return job??=(async()=>{
  const from=performance.now();let how='worker';
  if(worker)try{const told=await beside();if(!fieldsReady())adoptFields(told.fields);if(told.back)adoptDepths(told.back);if(told.clear)adoptClearance(told.clear);if(told.witch)adoptWitchClearance(told.witch);adoptPaintedMap(told.cave.map);adoptGrowths(told.cave.buds);made=told.cave;}catch(error){console.warn('[MoonForest 0.4] cave worker, grown on the page instead',error);}
  if(!made){how='slices';made=await inSlices();}
  times={how,ms:Math.round(performance.now()-from)};return made;
 })().catch(error=>{job=null;throw error;});
}
export const newCave=()=>made;
export const inspectNewCave=()=>({ready:!!made,...times,triangles:made?made.rock.indices.length/3+made.floor.indices.length/3:0});
