import {Matrix,Ray,Vector3} from '@babylonjs/core';
import {contactMesh} from '../scenery-strikes.js';
import {obstacleClearance} from '../village-collision.js';
import {cellKey} from '../village-visibility.js';
import {CAVE_PLATFORM_CORRIDOR} from './cave-platforms.js';

const CONTACT=.025,MAX_STEP=.16;
const standable=new Set(['rock','prop','building','wall','fence','tower','landmark']);
function live(record){
 return record&&!record.disposed&&!record.authoredSuppressed&&!record.destructionHidden&&!record.root?.isDisposed?.()&&record.meshes?.length;
}

// Map-owned, numeric collision solids identify the placed model. Its visible shape supplies
// the floor; the navigation cylinder/box alone is often wider and taller than a small rock.
export class JumpSurfaces{
 constructor(){
  this.ray=Ray.Zero();this.ray.direction.set(0,-1,0);this.local=Ray.Zero();this.inverse=Matrix.Identity();
  this.normal=new Vector3();this.delta={x:0,z:0};this.over=new Set();this.reset();
 }
 reset(){
  this.navigation=null;this.recordBySolid=new WeakMap();this.over.clear();
  this.support=null;this.supportSolid=null;this.lastX=NaN;this.lastZ=NaN;this.lastY=0;
 }
 sync(world){
  if(this.navigation!==world.navigation){this.navigation=world.navigation;this.recordBySolid=new WeakMap();this.lastX=NaN;}
 }
 record(world,solid){
  const cached=this.recordBySolid.get(solid);
  if(cached&&!cached.disposed&&!cached.authoredSuppressed)return cached;
  const id=solid.instanceId??solid.id;
  let row=world.authoredPlacements?.records?.get(id);
  if(!row){
   // Village multi-part colliders append a part index to the placement ID.
   const cells=world.villageVisibility?.cells;if(!cells)return null;
   const part=id.replace(/-\d+$/,'');
   for(let i=-1;i<=1&&!row;i++)for(let k=-1;k<=1&&!row;k++){
    const cell=cells.get(cellKey(solid.x+16*i,solid.z+16*k));
    if(cell)for(const r of cell.records)if(r.placement.id===id||r.placement.id===part&&solid.shape==='box'){row=r;break;}
   }
  }
  if(!row||!standable.has(row.placement.kind)||row.placement.background||row.placement.decorative)return null;
  this.recordBySolid.set(solid,row);return row;
 }
 // A ray from above the complete model sees its roof rather than the underside of a ledge.
 // contactMesh reuses the resident collision proxy used by sword contacts (no asset loads).
 top(world,row,x,z){
  this.walkable=false;
  if(!live(row)||x<row.min.x||x>row.max.x||z<row.min.z||z>row.max.z)return -Infinity;
  const ray=this.ray;ray.origin.set(x,row.max.y+.05,z);ray.length=ray.origin.y-row.min.y+.1;
  let highest=-Infinity;
  for(const mesh of row.meshes){
   if(mesh.isDisposed())continue;
   const matrix=mesh.getWorldMatrix(),proxy=contactMesh(world,row,mesh);
   matrix.invertToRef(this.inverse);Ray.TransformToRef(ray,this.inverse,this.local);
   const hit=proxy.intersects(this.local,false,undefined,false,matrix);
   if(!hit.hit||!hit.pickedPoint||hit.pickedPoint.y<=highest)continue;
   highest=hit.pickedPoint.y;
   // getNormal(true) would use the proxy mesh's own transform, not the placement.
   const localNormal=hit.getNormal(false,false);
   if(localNormal){
    const m=this.inverse.m,n=this.normal;
    n.set(m[0]*localNormal.x+m[1]*localNormal.y+m[2]*localNormal.z,
     m[4]*localNormal.x+m[5]*localNormal.y+m[6]*localNormal.z,
     m[8]*localNormal.x+m[9]*localNormal.y+m[10]*localNormal.z).normalize();
    this.walkable=Math.abs(n.y)>=.64;
   }else this.walkable=false;
  }
  return highest;
 }
 constrain(world,position,from,jump,radius,limit){
  const navigation=world.navigation;
  const allowCorridor=world.cavePlatforms?.allowsCorridor?.(from,position,jump,this.supportSolid)===true;
  if(!navigation?.nearby||(!jump?.flying&&!this.supportSolid&&!allowCorridor)||jump.carried)return false;
  this.sync(world);
  const delta=this.delta;delta.x=position.x-from.x;delta.z=position.z-from.z;
  const distance=Math.hypot(delta.x,delta.z);if(!distance)return false;
  const feet=from.y+Math.max(0,jump.height);
  const step=this.supportSolid?Math.min(MAX_STEP,distance+.02):CONTACT;
  const over=this.over;let obstructed=false;
  try{
   if(allowCorridor)over.add(CAVE_PLATFORM_CORRIDOR);
   for(const solid of navigation.nearby(from,position,radius)){
    const before=obstacleClearance(from,solid),after=obstacleClearance(position,solid);
    if(Math.min(before,after)>radius+distance+.01)continue;
    if(solid.source==='cave-platform'){
     if(solid.topY<=feet+step)over.add(solid);
     continue;
    }
    if(solid.source==='destruction-rubble'){
     if(world.terrain.heightAt(solid.x,solid.z)+solid.height<=feet+step)over.add(solid);
     continue;
    }
    const row=this.record(world,solid);if(!live(row))continue;
    if(row.max.y<=feet+step){over.add(solid);continue;}
    const nx=delta.x/distance,nz=delta.z/distance;
    const y=this.top(world,row,position.x,position.z);
    let highest=y;
    // Long frames must not cross a narrow crest between the old and new positions.
    const samples=Math.max(1,Math.ceil(distance/Math.max(.12,radius*.75)));
    for(let i=1;i<=samples&&highest<=feet+step;i++){
     const ahead=distance*i/samples+radius;
     highest=Math.max(highest,this.top(world,row,from.x+nx*ahead,from.z+nz*ahead));
    }
    if(highest<=feet+step){
     // No contact under the leading edge means a rounded proxy margin. A rock has
     // no entrance; roofs, buildings and walls retain their full-height sides.
     if(highest!==-Infinity||row.placement.kind==='rock'||before<=radius&&after>before)over.add(solid);
    }else if(before<radius+.002){
     // Already over the broad-phase shape: an uphill face blocks forward travel
     // without the normal ground depenetration teleporting us off the boulder.
     if(after<=before||y>feet+step)obstructed=true;else over.add(solid);
    }
   }
   if(obstructed){position.x=from.x;position.z=from.z;return true;}
   if(!over.size)return false;
   const next=navigation.move(from,position,radius,limit,over);position.x=next.x;position.z=next.z;return true;
  }finally{over.clear();}
 }
 anchor(world,position){
  if(!this.supportSolid||world.navigation!==this.navigation||position.x!==this.lastX||position.z!==this.lastZ||this.support&&!live(this.support))return false;
  position.y=this.lastY;return true;
 }
 place(world,position,jump,dt){
  const terrain=world.terrain,navigation=world.navigation;
  if(!jump||!navigation?.nearby||jump.carried){if(this.supportSolid)this.reset();terrain.place(position);return;}
  if(!jump.flying&&!this.supportSolid){terrain.place(position);return false;}
  this.sync(world);
  if(this.anchor(world,position))return false;
  const base=position.y,ground=terrain.heightAt(position.x,position.z);
  const distance=Number.isFinite(this.lastX)?Math.hypot(position.x-this.lastX,position.z-this.lastZ):0;
  const ceiling=base+Math.max(0,jump.height)+(jump.flying?CONTACT+Math.max(0,-jump.vy)*dt:Math.min(MAX_STEP,.02+distance));
  let floor=ground,record=null,collider=null;
  for(const solid of navigation.nearby(position,position,.35)){
   if(obstacleClearance(position,solid)>1.5)continue;
   let row=null,height;
   if(solid.source==='cave-platform'){
    if(obstacleClearance(position,solid)>.06)continue;
    height=solid.topY;
   }else if(solid.source==='destruction-rubble'){
    if(obstacleClearance(position,solid)>0)continue;
    height=terrain.heightAt(solid.x,solid.z)+solid.height;
   }else{
    row=this.record(world,solid);if(!live(row))continue;
    height=this.top(world,row,position.x,position.z);if(!this.walkable)continue;
   }
   if(height>floor+CONTACT&&height<=ceiling){floor=height;record=row;collider=solid;}
  }
  const prior=this.supportSolid;
  this.support=record;this.supportSolid=collider;this.lastX=position.x;this.lastZ=position.z;this.lastY=floor;
  if(prior||collider){
   if(jump.flying){
    jump.shiftFloor(base-floor);
    if(jump.height<=0&&jump.vy<=0&&!jump.carried&&jump.plunge!=='hang')jump.land();
   }else if(base-floor>MAX_STEP)jump.fallFromLedge(base-floor);
  }
  position.y=floor;return !!(prior||collider);
 }
}
