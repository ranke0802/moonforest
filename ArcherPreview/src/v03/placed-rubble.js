import {createDestructionVisual,poseRubble} from './destruction-visual.js';

// Render near the camera with hysteresis. Clearing a ninth object never evicts a
// neighbour. Revisiting a cell recreates the same painted pieces from the slot IDs.
const cellSize=32,near=50,far=64;
const bucketKey=(x,z)=>(x+32768)*65536+z+32768;
export function placedRubble(world){
 const cutter=createDestructionVisual(world),entries=new Map(),cells=new Map(),templates=new Map();
 // Limit material/mesh cloning bursts when a fully cleared saved village streams in.
 const cloneBudget=2;
 const live=new Set(),moving=new Set(),queue=new Set();
 let disposed=false,working=false,elapsed=0;
 function removeCopy(e){
  moving.delete(e);live.delete(e);
  if(e.copy){e.copy.root.dispose();e.copy=null;e.template.users--;}
 }
 function forget(record){
  const e=entries.get(record.placement.id);if(e?.record!==record)return;
  removeCopy(e);queue.delete(e);entries.delete(e.d.id);
  const cell=cells.get(e.cell);cell.delete(e);if(!cell.size)cells.delete(e.cell);
 }
 function descriptor(e){
  const r=e.record,p=r.placement;
  const kind=p.kind==='tower'?'tower':e.d.kind;
  // The model axes matter for a diagonal palisade or a roof. Collision uses
  // its own axis-aligned descriptor and is independent of these visual axes.
  return {...e.d,kind,yaw:r.root.rotation?.y??p.yaw??0,x:r.root.position.x,z:r.root.position.z};
 }
 function install(e,t){
  if(disposed||entries.get(e.d.id)!==e||e.copy)return;
  const copy=cutter.copyPrepared(t.record,e.record,e.visual,e.direction,e.instant);
  if(!copy)return;
  e.copy=copy;e.template=t;t.users++;live.add(e);
  if(!e.instant)moving.add(e);
  copy.root.setEnabled(e.record.fogVisible!==false);
  e.instant=true;e.direction=null;
  const notify=e.onReady;e.onReady=null;notify?.();
 }
 function trim(){
  if(templates.size<=8)return;
  for(const [key,t] of templates){
   if(!t.users&&t.ready){cutter.release(t.record);templates.delete(key);if(templates.size<=8)break;}
  }
 }
 function pump(){
  if(working||disposed)return;
  let installed=0;
  for(const e of queue){
   queue.delete(e);
   if(e.copy||entries.get(e.d.id)!==e||(e.instant&&distance(e,focus())>far))continue;
   let t=templates.get(e.key);
   if(t?.ready){install(e,t);if(++installed>=cloneBudget)return;continue;}
   t={record:e.record,users:0,ready:false};templates.set(e.key,t);working=true;
   cutter.prepare(t.record,e.visual).then(ok=>{
    if(disposed)return;
    if(ok){t.ready=true;install(e,t);}
    else {templates.delete(e.key);e.retry=2;}
   }).catch(error=>{
    if(!disposed){templates.delete(e.key);e.retry=5;console.warn('[MoonForest] scenery fracture',e.d.id,error);}
   }).finally(()=>{working=false;if(!disposed){trim();pump();}});
   return;
  }
 }
 function enqueue(e){
  if(e.copy||e.retry>0)return;
  queue.add(e);
 }
 function focus(){return world.camera?.target??world.camera?.position;}
 function distance(e,p){return p?Math.hypot(e.d.x-p.x,e.d.z-p.z):0;}
 function show(record,d,direction,instant=false,onReady){
  if(disposed||!world.scene)return;
  const old=entries.get(d.id);
  if(old?.record===record){if(old.copy)onReady?.();else if(onReady)old.onReady=onReady;return;}
  if(old)forget(old.record);
  const cell=bucketKey(Math.floor(d.x/cellSize),Math.floor(d.z/cellSize));
  const e={record,d,cell,direction,instant,onReady,retry:0,copy:null};
  e.visual=descriptor(e);
  const source=record.meshes[0]?.sourceMesh??record.meshes[0];
  e.key=e.visual.kind+':'+(record.instance?.assetId??record.placement.asset??record.placement.model)+':'+source?.uniqueId;
  let list=cells.get(cell);if(!list)cells.set(cell,list=new Set());
  list.add(e);entries.set(d.id,e);
  if(!instant||distance(e,focus())<=near){enqueue(e);if(!instant)pump();}
 }
 function update(dt){
  for(const e of moving){const s=e.copy;s.time=Math.min(s.duration,s.time+dt);poseRubble(s,s.time/s.duration);if(s.time>=s.duration)moving.delete(e);}
  if(queue.size&&!working)pump();
  elapsed+=dt;if(elapsed<.25)return;
  const step=elapsed;elapsed=0;const p=focus();
  for(const e of live){
   if(distance(e,p)>far)removeCopy(e);
   else{const visible=e.record.fogVisible!==false;if(visible!==e.copy.root.isEnabled(false))e.copy.root.setEnabled(visible);}
  }
  const scan=list=>{if(!list)return;for(const e of list){e.retry=Math.max(0,e.retry-step);if(!e.copy&&distance(e,p)<=near&&e.record.fogVisible!==false)enqueue(e);}};
  if(p){for(let x=Math.floor((p.x-near)/cellSize);x<=Math.floor((p.x+near)/cellSize);x++)
   for(let z=Math.floor((p.z-near)/cellSize);z<=Math.floor((p.z+near)/cellSize);z++)scan(cells.get(bucketKey(x,z)));
  }else scan(entries.values());
  pump();trim();
 }
 function dispose(){disposed=true;queue.clear();for(const e of live)removeCopy(e);cells.clear();entries.clear();templates.clear();cutter.dispose();}
 return {show,forget,update,dispose};
}
