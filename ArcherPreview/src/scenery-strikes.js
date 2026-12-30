import {Color3, Matrix, Mesh, Ray, StandardMaterial, Vector3, VertexData} from '@babylonjs/core';
import {createPlainsLeafDrift} from './plains-leaf-drift.js';
import {caveRockFace} from './v03/placed-destruction.js';
import {prepareModelShaders} from './boss-shader-warmup.js';

export function strikeMaterial(p, id=p.asset) {
  if (p.background || p.decorative) return null;
  if (p.kind==='tree') return 'tree';
  if (/^(palisade|gatehouse|gate-leaf|spikes|training|apothecary)/.test(id)) return 'wood';
  if (p.kind==='rock' || p.kind==='building' || id==='well' || id==='chapel' || id.startsWith('house-')) return 'stone';
  if (p.kind==='fence' || p.kind==='tower' || /^(wood-|rail-fence|waypost|firewood|forest-03-fallen-log|handcart|covered-wagon|crate-barrel|market-stall)/.test(id)) return 'wood';
  return p.kind==='wall'?'stone':null;
}

function inReach(box,p,r) {
  return box.min.x<=p.x+r && box.max.x>=p.x-r && box.min.z<=p.z+r && box.max.z>=p.z-r;
}

// Use the loaded far proxy of the same primitive for contact (no requests).
// Its vertices stay shared. The transform is always the struck instance's.
export function contactMesh(world,record,mesh) {
  const asset=record.entry??world.villagePrepared?.assets.get(record.placement.asset);
  const i=asset?.baseMeshes?.indexOf(mesh.sourceMesh??mesh)??-1;
  return asset?.tiers?.get(2)?.meshes[i]??mesh.sourceMesh??mesh;
}

function nearestSceneryFace(world,records,{ray,inverse,local}) {
  let hit=null;
  const cave=!!world.cave,clearanceAt=cave&&world.navigation?.clearanceAt?world.navigation.clearanceAt.bind(world.navigation):null;
  for (const record of records) {
    if(record.authoredSuppressed||!record.root.isEnabled()||!ray.intersectsBoxMinMax(record.min,record.max))continue;
    const isCaveShell=cave&&caveRockFace(record.placement,record.instance?.assetId??record.placement.asset,record.instance?.sourceInstanceId??record.placement.id);
    for(const mesh of record.meshes) {
      const matrix=mesh.getWorldMatrix(),proxy=contactMesh(world,record,mesh);
      matrix.invertToRef(inverse);Ray.TransformToRef(ray,inverse,local);
      const pick=proxy.intersects(local,false,undefined,false,matrix);
      if(pick.hit && pick.distance<=ray.length+.001 && (!hit||pick.distance<hit.distance)){
        // Coarse LOD2 cave shell proxies can protrude into walkable corridors/floor; ignore false stone
        // hits inside open cave floor so melee attacks are never deflected in mid-air (2026-12-04).
        if(isCaveShell&&clearanceAt&&clearanceAt(pick.pickedPoint.x,pick.pickedPoint.z,0)>.32)continue;
        hit={record,point:pick.pickedPoint,distance:pick.distance};
      }
    }
  }
  return hit;
}

// Short blade segments in their actual animation window. Sample the swept
// surface too, so a low frame rate need not land a frame exactly on a fence.
function bladeContact(world,records,sample,scratch) {
  const {ray,end}=scratch,origin=ray.origin;
  for (const {blade,previous=blade} of sample.contacts) {
    const travel=Math.max(endpointDistance(previous[0],blade[0]),endpointDistance(previous[1],blade[1]));
    const steps=Math.max(1,Math.min(6,Math.ceil(travel/.16)));
    for (let step=0;step<=steps;step++) {
      const t=step/steps;
      lerpPoint(previous[0],blade[0],t,origin);lerpPoint(previous[1],blade[1],t,end);
      end.subtractToRef(origin,ray.direction);
      ray.length=ray.direction.length();if(ray.length<1e-5)continue;
      ray.direction.scaleInPlace(1/ray.length);
      const hit=nearestSceneryFace(world,records,scratch);
      if(hit)return hit;
    }
  }
  return null;
}

// 0.3 Chain of Light (v03/light-chain.js): the nearest tree or stone ahead of `origin` (the feet),
// from the same placement records and contact meshes a sword swing uses. A record counts when its
// centre is inside the cone or the forward line crosses its box. The hooked point is where a ray at
// chest height meets its surface (the box's near side when nothing is picked). Called once per throw.
const HOOK_MATERIALS=Object.freeze(['tree','stone']);
const hookScratch={ray:Ray.Zero(),local:Ray.Zero(),inverse:Matrix.Identity(),point:new Vector3()};
function lineCrossesBox(o,dx,dz,range,min,max){
  let lo=0,hi=range;
  for(const [p,d,a,b] of [[o.x,dx,min.x,max.x],[o.z,dz,min.z,max.z]]){
    if(Math.abs(d)<1e-9){if(p<a||p>b)return false;continue;}
    let t0=(a-p)/d,t1=(b-p)/d;if(t0>t1){const t=t0;t0=t1;t1=t;}
    lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return false;
  }
  return true;
}
export function findSceneryHook(world,origin,dirX,dirZ,{range=12,cosHalf=Math.cos(Math.PI/9),height=1.1,materials=HOOK_MATERIALS}={}){
  let best=null,nearest=Infinity,aimX=0,aimZ=0;
  for(const visibility of [world?.villageVisibility,world?.authoredPlacements?.visibility]){
    if(!visibility?.cells)continue;
    for(const cell of visibility.cells.values()){
      if(!inReach(cell,origin,range))continue;
      for(const record of cell.records){
        if(!record.meshes?.length||record.authoredSuppressed||record.root?.isEnabled?.()===false)continue;
        const material=strikeMaterial(record.placement,record.instance?.assetId??record.placement.asset);
        if(!materials.includes(material))continue;
        const nx=Math.max(record.min.x,Math.min(origin.x,record.max.x)),nz=Math.max(record.min.z,Math.min(origin.z,record.max.z));
        const near=Math.hypot(nx-origin.x,nz-origin.z);if(near>range||near>=nearest)continue;
        const cx=(record.min.x+record.max.x)/2,cz=(record.min.z+record.max.z)/2,d=Math.hypot(cx-origin.x,cz-origin.z);
        const crosses=lineCrossesBox(origin,dirX,dirZ,range,record.min,record.max);
        if(!crosses&&(d<1e-6||((cx-origin.x)*dirX+(cz-origin.z)*dirZ)/d<cosHalf))continue;
        best={record,material};nearest=near;
        if(crosses){const along=Math.max(0,(cx-origin.x)*dirX+(cz-origin.z)*dirZ);aimX=origin.x+dirX*along;aimZ=origin.z+dirZ*along;}else{aimX=cx;aimZ=cz;}
      }
    }
  }
  // (the new cave is one rock, not many placed ones: world.caveRock, v03/cave-new/struck.js, says where it begins)
  const wall=materials.includes('stone')?world?.caveRock?.cast(origin.x,origin.y+height,origin.z,dirX,0,dirZ,.4,range)??Infinity:Infinity;
  if(wall<nearest)return {material:'stone',record:world.caveRock.record,point:{x:origin.x+dirX*wall,y:origin.y+height,z:origin.z+dirZ*wall},distance:wall};
  if(!best)return null;
  const {record}=best,{ray,local,inverse,point}=hookScratch,y=Math.max(record.min.y,Math.min(origin.y+height,record.max.y));
  ray.origin.set(origin.x,origin.y+height,origin.z);point.set(aimX-origin.x,y-ray.origin.y,aimZ-origin.z);
  const length=point.length();if(length<1e-5)return null;
  ray.direction.copyFrom(point).scaleInPlace(1/length);ray.length=length+Math.max(record.max.x-record.min.x,record.max.z-record.min.z)+.5;
  let hit=null;
  for(const mesh of record.meshes){
    const matrix=mesh.getWorldMatrix(),proxy=contactMesh(world,record,mesh);
    matrix.invertToRef(inverse);Ray.TransformToRef(ray,inverse,local);
    const pick=proxy.intersects(local,false,undefined,false,matrix);
    if(pick.hit&&(!hit||pick.distance<hit.distance))hit={x:pick.pickedPoint.x,y:pick.pickedPoint.y,z:pick.pickedPoint.z,distance:pick.distance};
  }
  // Nothing picked (a proxy without that face): the near side of the box, at chest height.
  const at=hit??{x:Math.max(record.min.x,Math.min(origin.x,record.max.x)),y,z:Math.max(record.min.z,Math.min(origin.z,record.max.z))};
  return {material:best.material,record,point:{x:at.x,y:at.y,z:at.z},distance:Math.hypot(at.x-origin.x,at.z-origin.z)};
}

// 0.3 Chain of Light aim (v03/chain-ray.js): the nearest tree, rock, building, wall or wooden
// structure along a 3D ray, from the same placement records a sword swing uses. The ray runs from
// (ox,oy,oz) along the unit (dx,dy,dz), between tMin and tMax. Cells and records are tested by
// their boxes (no allocation: the crosshair asks ten times a second); exact=true also picks the
// struck record's contact meshes for the surface point (once per throw). out: {t,x,y,z,material,
// record}; returns out, or null when nothing is struck.
const AIM_MATERIALS=Object.freeze(['tree','stone','wood']);
const aim={world:null,ox:0,oy:0,oz:0,dx:0,dy:0,dz:0,tMin:0,tMax:0,best:Infinity,record:null,material:null,materials:AIM_MATERIALS,lo:0,hi:0,list:null};
const aimPick={ray:Ray.Zero(),local:Ray.Zero(),inverse:Matrix.Identity()};
function aimSlab(o,d,a,b){
  if(Math.abs(d)<1e-9)return o>=a&&o<=b;
  let t0=(a-o)/d,t1=(b-o)/d;if(t0>t1){const t=t0;t0=t1;t1=t;}
  if(t0>aim.lo)aim.lo=t0;if(t1<aim.hi)aim.hi=t1;return aim.lo<=aim.hi;
}
// Entry distance into a box (Infinity when missed or not nearer than the best so far).
function aimBox(min,max,vertical){
  aim.lo=aim.tMin;aim.hi=aim.best;
  if(!aimSlab(aim.ox,aim.dx,min.x,max.x)||!aimSlab(aim.oz,aim.dz,min.z,max.z))return Infinity;
  if(vertical&&!aimSlab(aim.oy,aim.dy,min.y,max.y))return Infinity;
  return aim.lo;
}
function aimRecords(cell){
  if(aimBox(cell.min,cell.max,false)===Infinity)return;
  const records=cell.records;
  for(let i=0;i<records.length;i++){
    const record=records[i];
    if(!record.meshes?.length||record.authoredSuppressed||record.root?.isEnabled?.()===false||!record.min||!record.max)continue;
    const t=aimBox(record.min,record.max,true);if(t===Infinity)continue;
    const material=strikeMaterial(record.placement,record.instance?.assetId??record.placement.asset);
    if(!aim.materials.includes(material))continue;
    // Exact: every box the ray enters is a candidate (a canopy's box can hide the trunk behind it).
    if(aim.list)aim.list.push({t,record,material});
    else{aim.best=t;aim.record=record;aim.material=material;}
  }
}
function aimMeshes(world,record,tMax,out){
  const {ray,local,inverse}=aimPick;
  ray.origin.set(aim.ox+aim.dx*aim.tMin,aim.oy+aim.dy*aim.tMin,aim.oz+aim.dz*aim.tMin);ray.direction.set(aim.dx,aim.dy,aim.dz);ray.length=Math.max(1e-3,tMax-aim.tMin);
  let best=tMax-aim.tMin,found=false;
  for(const mesh of record.meshes){
    if(mesh.isDisposed?.())continue;
    const matrix=mesh.getWorldMatrix(),proxy=contactMesh(world,record,mesh);
    matrix.invertToRef(inverse);Ray.TransformToRef(ray,inverse,local);
    const pick=proxy.intersects(local,false,undefined,false,matrix);
    if(pick.hit&&pick.distance<best){found=true;best=pick.distance;out.x=pick.pickedPoint.x;out.y=pick.pickedPoint.y;out.z=pick.pickedPoint.z;}
  }
  if(!found)return false;
  out.t=aim.tMin+best;return true;
}
export function castSceneryRay(world,ox,oy,oz,dx,dy,dz,tMin,tMax,{exact=false,materials=AIM_MATERIALS}={},out={t:0,x:0,y:0,z:0,material:null,record:null}){
  aim.world=world;aim.ox=ox;aim.oy=oy;aim.oz=oz;aim.dx=dx;aim.dy=dy;aim.dz=dz;aim.tMin=tMin;aim.tMax=tMax;aim.best=tMax;aim.record=null;aim.material=null;aim.materials=materials;
  const list=aim.list=exact?[]:null;
  try{
    const village=world?.villageVisibility?.cells,authored=world?.authoredPlacements?.visibility?.cells;
    village?.forEach?.(aimRecords);authored?.forEach?.(aimRecords);
  }finally{aim.list=null;aim.world=null;}
  const wall=materials.includes('stone')?world?.caveRock?.cast(ox,oy,oz,dx,dy,dz,tMin,tMax)??Infinity:Infinity;
  if(exact){
    // A box is a lower bound: a broad canopy can enclose a nearer, separate rock.
    list.sort((a,b)=>a.t-b.t);
    let closest=tMax,found=false;
    for(const entry of list){
      if(entry.t>=closest)break;
      if(aimMeshes(world,entry.record,closest,out)){
        closest=out.t;out.record=entry.record;out.material=entry.material;found=true;
      }
    }
    if(wall<closest){found=true;out.record=world.caveRock.record;out.material='stone';out.t=wall;out.x=ox+dx*wall;out.y=oy+dy*wall;out.z=oz+dz*wall;}
    return found?out:null;
  }
  if(wall<aim.best){aim.best=wall;aim.record=world.caveRock.record;aim.material='stone';}
  const record=aim.record,material=aim.material,entry=aim.best;aim.record=null;
  if(!record)return null;
  out.record=record;out.material=material;out.t=entry;out.x=ox+dx*entry;out.y=oy+dy*entry;out.z=oz+dz*entry;
  return out;
}

function endpointDistance(a,b){return Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);}
function lerpPoint(a,b,t,out){out.set(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t);}

// A single unlit billboard, six tapered flecks, no textures or particles per hit.
function sparkFan(scene) {
  const mesh=new Mesh('scenery-sword-sparks',scene),data=new VertexData(),positions=[],indices=[],colors=[];
  for(let i=0;i<6;i++){
    const a=.23+i*.55,len=.14+.095*((i*7)%3),x=Math.cos(a),y=Math.sin(a),base=i*3;
    positions.push(x*.045-y*.014,y*.045+x*.014,0,x*.045+y*.014,y*.045-x*.014,0,x*len,y*len,0);
    indices.push(base,base+1,base+2);colors.push(1,.95,.65,1,1,.78,.3,1,1,.38,.06,1);
  }
  Object.assign(data,{positions,indices,colors});data.applyToMesh(mesh);
  const mat=new StandardMaterial('scenery-sword-sparks',scene);
  mat.disableLighting=true;mat.emissiveColor=Color3.White();mat.backFaceCulling=false;
  mesh.material=mat;mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;mesh.isPickable=false;mesh.setEnabled(false);
  return mesh;
}

function startSway(record,player){
  const pivot=record.facing,root=record.root;
  const local=Vector3.TransformCoordinates(player,root.getWorldMatrix().clone().invert());
  const length=Math.hypot(local.x,local.z)||1;
  const frozen=[pivot,...record.meshes].filter(node=>node.isWorldMatrixFrozen);
  for(const node of frozen)node.unfreezeWorldMatrix();
  return {record,pivot,frozen,x:pivot.rotation.x,z:pivot.rotation.z,dx:-local.z/length,dz:local.x/length,time:0};
}
function stopSway(s){
  if(!s||s.pivot.isDisposed())return;
  s.pivot.rotation.x=s.x;s.pivot.rotation.z=s.z;s.pivot.computeWorldMatrix(true);
  for(const node of s.frozen)if(!node.isDisposed()){node.computeWorldMatrix(true);node.freezeWorldMatrix();}
}

export function createSceneryStrikes(world,audio) {
  const scratch={ray:Ray.Zero(),local:Ray.Zero(),end:new Vector3(),inverse:Matrix.Identity()};
  let action=null,spent=false,revision=-1,near=[],fromX=Infinity,fromZ=Infinity;
  let sway=null,leaves=null,sparks=null,sparkTime=0;
  function clear(){
    stopSway(sway);sway=null;action=null;spent=false;near.length=0;
    sparkTime=0;if(sparks?.isEnabled())sparks.setEnabled(false);if(leaves?.active)leaves.update(0,null,false);
  }
  function leave(){
    clear();leaves?.dispose();leaves=null;sparks?.dispose(false,true);sparks=null;
  }
  const observer=world.scene.onDisposeObservable.addOnce(leave);
  return {
    hit(sample,state,player,leavesAllowed,radialCast=false,heading){
      if(!sample?.contacts?.length||state==='shieldPush')return null;
      if(action!==sample.actionId){
        action=sample.actionId;spent=false;fromX=Infinity;
      }
      if(spent)return null;
      if(revision!==world.placementRevision||Math.hypot(player.x-fromX,player.z-fromZ)>1){
        fromX=player.x;fromZ=player.z;revision=world.placementRevision;near.length=0;
        // Local records only, once per swing (or after a long moving lunge).
        if(world.destruction?.nearbyRecords)world.destruction.nearbyRecords(player.x,player.z,4,near);
        else for(const visibility of [world.villageVisibility,world.authoredPlacements?.visibility]){
          if(!visibility)continue;
          for(const cell of visibility.cells.values()){
            if(!inReach(cell,player,4))continue;
            for(const record of cell.records){
              if(record.meshes.length&&!record.authoredSuppressed&&inReach(record,player,4)&&
                strikeMaterial(record.placement,record.instance?.assetId??record.placement.asset))near.push(record);
            }
          }
        }
      }
      if(!near.length&&!world.caveRock)return null;
      let hit=near.length?bladeContact(world,near,sample,scratch):null;
      const lightSwing=state==='slash'||state==='attack';
      const finisher=state==='judgment'&&sample.contacts.some(contact=>contact.window?.heavy);
      const groundSwing=!radialCast&&Number.isFinite(heading)&&(lightSwing||finisher);
      if(!hit && groundSwing && world.destruction && near.some(record=>world.destruction.reachableLowStone(record,player))){
        // Standing swings pass above low stones. Check the downward segment against cover too.
        const {ray}=scratch;
        ray.origin.set(player.x,player.y+.9,player.z);
        ray.direction.set(Math.sin(heading),-.55,Math.cos(heading)).normalize();
        ray.length=lightSwing?1.35:1.65;
        const low=nearestSceneryFace(world,near,scratch);
        if(low && world.destruction.reachableLowStone(low.record,player))hit=low;
      }
      if(!hit && groundSwing){
        // Match the front solid that actually stopped the player's feet, including a sloped face
        // whose painted triangles lie behind its movement collider.
        hit=world.destruction?.forwardContact?.(near,player,heading,lightSwing?1.15:1.5);
      }
      const wall=!hit&&world.caveRock?.blade(sample.contacts,scratch.end);
      if(wall){const point={x:wall.x,y:wall.y,z:wall.z};hit={record:world.caveRock.record,point};world.v03?.surfaceImpact?.(point,sample.contacts.some(contact=>contact.window?.heavy),true,'rockChip');}
      if(!hit)return null;
      const {record,point}=hit,material=strikeMaterial(record.placement,record.instance?.assetId??record.placement.asset);
      spent=true;
      const absorbsHit=world.destruction?.melee(record,sample,player,radialCast,point);
      if(material==='stone'){
        sparks??=sparkFan(world.scene);sparks.position.set(point.x,point.y,point.z);sparks.scaling.setAll(.58);
        sparks.material.emissiveColor.set(1,1,1);sparks.setEnabled(true);sparkTime=.14;
        audio.play('parry',{position:point,volume:.55,rate:1.12,duck:false});
      }else{
        audio.play('land',{position:point,volume:material==='tree'?.67:.48,rate:material==='tree'?.83:1.04,duck:false});
        if(material==='tree'&&!absorbsHit){
          stopSway(sway);sway=startSway(record,player);
          if(leavesAllowed){
            if(world.plainsDecor)world.plainsDecor.strikeLeaves(record,point);
            else{leaves??=createPlainsLeafDrift(world);leaves.strike(record,point);}
          }
        }
      }
      return absorbsHit?'breakable':material;
    },
    update(dt,player,battle){
      if(sway){
        const s=sway;s.time+=dt;
        if(s.time>=.46||s.pivot.isDisposed()){stopSway(s);sway=null;}
        else{
          const t=s.time/.46,angle=.041*Math.sin(t*Math.PI*2.2)*(1-t)**2;
          s.pivot.rotation.x=s.x+angle*s.dx;s.pivot.rotation.z=s.z+angle*s.dz;
        }
      }
      if(sparkTime>0){
        sparkTime=Math.max(0,sparkTime-dt);const t=1-sparkTime/.14;
        sparks.scaling.setAll(.58+1.15*t);const light=1-t*t;sparks.material.emissiveColor.set(light,light,light);
        if(!sparkTime)sparks.setEnabled(false);
      }
      if(leaves?.active)leaves.update(dt,player,!battle?.combatCount,false);
    },
    // Pre-compile the tiny spark fan program once behind the loading screen so the first stone
    // clang in combat never stalls drawSubmissionMs (S23 12-12: 40-57 ms).
    warm(){
      const scene=world.scene;
      if(!scene||scene.isDisposed||!scene.getEngine?.())return;
      const probe=sparkFan(scene);
      void prepareModelShaders({meshes:[probe]},{includeInstanceVariants:false,keepPrograms:true})
        .catch(()=>{})
        .finally(()=>{if(!probe.isDisposed?.())probe.dispose(false,true);});
    },
    clear,leave,dispose(){world.scene.onDisposeObservable.remove(observer);leave();}
  };
}
