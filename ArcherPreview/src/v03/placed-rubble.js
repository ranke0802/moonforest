import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {obstacleClearance} from '../village-collision.js';
import {hitSections,pieceBit,structureBlocks,TREE_DOWN,TREE_CLEAR} from './structure-fragments.js';
import {createDestructionVisual,advanceRubble,poseRubble,registerRubbleShadows,refreshRubbleShadows,rubbleVisibilityChanged} from './destruction-visual.js';

// Render near the camera with hysteresis. Clearing a ninth object never evicts a
// neighbour. Revisiting a cell recreates the same painted pieces from the slot IDs.
const cellSize=32,near=50,far=64;
const bucketKey=(x,z)=>(x+32768)*65536+z+32768;
export function placedRubble(world,onStructure){
 const cutter=createDestructionVisual(world),entries=new Map(),cells=new Map(),templates=new Map();
 // Limit material/mesh cloning bursts when a fully cleared saved village streams in.
 const cloneBudget=2;
 const live=new Set(),moving=new Set(),queue=new Set();
 let disposed=false,working=false,elapsed=0;
 function removeCopy(e){
  moving.delete(e);live.delete(e);
  if(e.copy){
   if(e.struct&&e.mask)onStructure?.(e.record,e.mask,e.full,e.boxes,null,false);
   e.copy.root.dispose();e.copy=null;e.template.users--;
  }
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
  return {...e.d,placed:true,kind,yaw:r.root.rotation?.y??p.yaw??0,x:r.root.position.x,z:r.root.position.z};
 }
 function install(e,t){
  if(disposed||entries.get(e.d.id)!==e||e.copy)return;
  const copy=cutter.copyPrepared(t.record,e.record,e.visual,e.direction,e.instant);
  if(!copy)return;
  e.copy=copy;e.template=t;t.users++;live.add(e);
  if(e.struct){
   applyStructure(e,e.mask,e.full,true);
   for(const hit of e.pending)damage(e,hit);
   e.pending.length=0;
  }else if(!e.instant)moving.add(e);
  copy.root.setEnabled((!e.struct||!!e.mask)&&e.record.fogVisible!==false);
  e.instant=true;e.direction=null;
  const notify=e.onReady;e.onReady=null;notify?.();
 }
 function damage(e,hit){
  const s=e.copy,tree=e.visual.kind==='tree';
  let result;
  if(tree){
   if(e.mask===TREE_CLEAR||e.mask===TREE_DOWN&&s.time<s.duration)return false;
   if(e.mask===TREE_DOWN&&(!e.trunk||obstacleClearance(hit.point,e.trunk)>Math.max(.55,hit.radius)))return false;
   result={mask:e.mask?TREE_CLEAR:TREE_DOWN,complete:e.mask===TREE_DOWN};
  }else result=hitSections(s,hit.point,hit.radius);
  if(result.mask===e.mask)return false;
  applyStructure(e,result.mask,result.complete,false);
  return true;
 }
 // Reuse the textured cut wood at the base. Chips lie to either side of the
 // broken trunk, below step height, including after a save or a streamed revisit.
 function splitTrunk(e){
  const s=e.copy,base=s.pieces.find(p=>p.path==='0'),top=s.pieces.find(p=>p.path==='1');
  if(!base||!top||s.chips)return;
  const chips=s.chips=new TransformNode(s.root.name+'-split-wood',world.scene);
  chips.parent=s.root;
  const matrix=s.root.getWorldMatrix(),point=Vector3.Zero();
  for(let i=0;i<4;i++){
   const log=new TransformNode(chips.name+'-'+i,world.scene);log.parent=chips;
   const side=i%2?1:-1;
   log.position.set(top.end.x+side*(.55+.12*i),0,top.end.z+top.max.y*(.16+i*.10));
   Vector3.TransformCoordinatesToRef(log.position,matrix,point);
   log.position.y=(world.terrain.heightAt(point.x,point.z)-point.y+.085)/(matrix.m[5]||1);
   log.rotationQuaternion=Quaternion.RotationYawPitchRoll(side*(.48+.17*i),1.3,side*.22);
   log.scaling.set(.30,.64+.07*i,.30);
   for(const m of base.node.getChildMeshes())m.clone(log.name+'-paint',log,true);
  }
  const meshes=chips.getChildMeshes();
  world.sceneryInk?.addRubble(chips,meshes,'tree');registerRubbleShadows(world,chips,meshes);
 }
 function applyStructure(e,mask,full,instant){
  const s=e.copy,tree=e.visual.kind==='tree',old=s.mask??0;
  if(full)mask=tree?TREE_CLEAR:s.pieces.reduce((m,p)=>m|pieceBit(p.path),0);
  s.mask=e.mask=mask;e.full=full;s.time=instant?s.duration:0;s.hazard=instant||tree&&full?null:new Set();
  const standing=[];
  for(const p of s.pieces){
   const bit=pieceBit(p.path),down=tree?mask!==0:!!(mask&bit);
   if(instant||p.fallTime===undefined||p.fallTime<0)p.fallTime=down?(instant?s.duration:0):-1;
   p.localDust=!tree&&!full&&down&&!(old&bit);
   p.node.setEnabled(!(tree&&full&&p.path==='1'));
   if((!down||tree&&mask===TREE_DOWN&&p.path==='1'))standing.push(...p.node.getChildMeshes());
  }
  poseRubble(s,instant?1:0);
  if(!instant&&!(tree&&full))moving.add(e);
  rubbleVisibilityChanged(world);
  if(!mask)return;
  const reused=e.boxes&&e.boxMask===mask;
  const boxes=reused?e.boxes:structureBlocks(s,world.terrain);
  // Give a fallen trunk a narrow cross-section along its actual fall axis.
  if(tree&&full)splitTrunk(e);
  if(tree&&!full&&!reused){
   const stem=s.pieces.find(p=>p.path==='1');
   if(stem){
    const m=s.root.getWorldMatrix(),base=Vector3.TransformCoordinates(stem.end,m);
    const tip=Vector3.TransformCoordinates(stem.end.add(new Vector3(0,0,stem.max.y*.72)),m);
    const halfDepth=Vector3.Distance(base,tip)*.5,halfWidth=Math.max(.13,Math.min(.58,halfDepth*.14));
    boxes.push(e.trunk={id:'trunk:'+e.d.id,structureId:e.d.id,standing:true,source:'destruction-rubble',shape:'box',
     x:(base.x+tip.x)/2,z:(base.z+tip.z)/2,yaw:Math.atan2(tip.x-base.x,tip.z-base.z),halfWidth,halfDepth,radius:Math.hypot(halfWidth,halfDepth),height:halfWidth*2});
   }
  }
  e.boxes=boxes;e.boxMask=mask;
  if(full)e.trunk=null;
  s.root.setEnabled(e.record.fogVisible!==false);
  const bounds=s.root.getHierarchyBoundingVectors(true);
  if(tree)for(const b of boxes){
   bounds.min.x=Math.min(bounds.min.x,b.x-b.radius);bounds.min.z=Math.min(bounds.min.z,b.z-b.radius);
   bounds.max.x=Math.max(bounds.max.x,b.x+b.radius);bounds.max.z=Math.max(bounds.max.z,b.z+b.radius);
  }
  const surface={placement:e.record.placement,instance:e.record.instance,root:s.root,meshes:standing,min:bounds.min,max:bounds.max};
  onStructure?.(e.record,mask,full,boxes,surface,!instant);
 }
 function structure(record,d,mask,full,hit){
  let e=entries.get(d.id);
  if(e?.record!==record)e=null;
  if(!e){
   const setup={struct:true,mask,full,pending:hit?[hit]:[]};
   show(record,d,null,!hit,null,setup);
   return true;
  }
  if(!hit)return true;
  if(e.copy)return damage(e,hit);
  if(e.pending.length<16)e.pending.push(hit);
  enqueue(e);pump();return true;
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
 function show(record,d,direction,instant=false,onReady,setup){
  if(disposed||!world.scene)return;
  const old=entries.get(d.id);
  if(old?.record===record){if(old.copy)onReady?.();else if(onReady)old.onReady=onReady;return;}
  if(old)forget(old.record);
  const cell=bucketKey(Math.floor(d.x/cellSize),Math.floor(d.z/cellSize));
  const e={record,d,cell,direction,instant,onReady,retry:0,copy:null,...setup};
  e.visual=descriptor(e);
  const source=record.meshes[0]?.sourceMesh??record.meshes[0];
  e.key=e.visual.kind+':'+(record.instance?.assetId??record.placement.asset??record.placement.model)+':'+source?.uniqueId;
  let list=cells.get(cell);if(!list)cells.set(cell,list=new Set());
  list.add(e);entries.set(d.id,e);
  if(!instant||distance(e,focus())<=near){enqueue(e);if(!instant)pump();}
 }
 function update(dt){
  for(const e of moving){const s=e.copy;advanceRubble(world,s,dt);if(s.time>=s.duration){s.hazard=null;moving.delete(e);}}
  if(queue.size&&!working)pump();
  elapsed+=dt;if(elapsed<.25)return;
  const step=elapsed;elapsed=0;const p=focus();
  for(const e of live){
   if(distance(e,p)>far)removeCopy(e);
   else{const visible=(!e.struct||!!e.mask)&&e.record.fogVisible!==false;if(visible!==e.copy.root.isEnabled(false)){e.copy.root.setEnabled(visible);rubbleVisibilityChanged(world);}}
  }
  const scan=list=>{if(!list)return;for(const e of list){e.retry=Math.max(0,e.retry-step);if(!e.copy&&distance(e,p)<=near&&e.record.fogVisible!==false)enqueue(e);}};
  if(p){for(let x=Math.floor((p.x-near)/cellSize);x<=Math.floor((p.x+near)/cellSize);x++)
   for(let z=Math.floor((p.z-near)/cellSize);z<=Math.floor((p.z+near)/cellSize);z++)scan(cells.get(bucketKey(x,z)));
  }else scan(entries.values());
  pump();trim();refreshRubbleShadows(world);
 }
 function dispose(){disposed=true;queue.clear();for(const e of live)removeCopy(e);cells.clear();entries.clear();templates.clear();cutter.dispose();}
 return {show,structure,forget,update,dispose};
}
