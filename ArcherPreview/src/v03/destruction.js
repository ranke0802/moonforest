import {isStructure,TREE_DOWN,TREE_CLEAR} from './structure-fragments.js';
import {caveRockFace,placementKind,placedDescriptor,placementIndex,obstacleOwner} from './placed-destruction.js';
import {createRubbleDust} from './jump-pose.js';
import {placedRubble} from './placed-rubble.js';
import {DESTRUCTIBLES} from './data/destructibles.js';
import {createDestructionProgress} from './destruction-progress.js';
import {createDestructionVisual} from './destruction-visual.js';
import {applyDestroyed,setDestructionHidden,cancelCaveDebris} from './destruction-world.js';
import {obstacleClearance,sweepObstacle} from '../village-collision.js';

const stormBreakable=kind=>kind==='tree'||kind==='stone'||kind==='boulder';
const health=Object.freeze({foliage:1,prop:2,house:8,fence:3,cart:5,tree:3,stone:2,boulder:5,'cave-wall':6});

// A shockwave reaches the near face of a solid. Its own blocker is the surface we want
// to hit, but a second wall between the strike and that face still stops the impact.
function inBlast(world,record,descriptor,center,radius){
  const cos=Math.cos(descriptor.yaw),sin=Math.sin(descriptor.yaw);
  const cx=center.x-descriptor.x,cz=center.z-descriptor.z;
  const [width,depth]=descriptor.footprint;
  const u=Math.max(-width/2,Math.min(width/2,cx*cos-cz*sin));
  const v=Math.max(-depth/2,Math.min(depth/2,cx*sin+cz*cos));
  const x=descriptor.x+u*cos+v*sin,z=descriptor.z-u*sin+v*cos;
  const y=Math.max(record.min.y,Math.min(center.y,record.max.y));
  const dx=x-center.x,dz=z-center.z;
  if(dx*dx+dz*dz>radius*radius||Math.abs(y-center.y)>1.5)return false;
  const end={x,z},delta={x:dx,z:dz};
  for(const obstacle of world.navigation?.segmentObstacles?.(center,end)??[]){
    if(obstacle.structureId===descriptor.id||obstacle.instanceId===descriptor.id||obstacle.id===descriptor.id||obstacle.id?.startsWith(descriptor.id+'-')||obstacle.height<1)continue;
    if(obstacleClearance(center,obstacle)<.002||obstacleClearance(end,obstacle)<.002||sweepObstacle(center,delta,obstacle,.002))return false;
  }
  return true;
}

// Distance along a horizontal unit ray to the standing collider. A ground wave also
// clips low stones which navigation deliberately lets ordinary attacks pass over.
function rayDistance(o,x,z,fx,fz){
  const dx=x-o.x,dz=z-o.z;
  if(o.shape!=='box'){
    const along=-(dx*fx+dz*fz),side=dx*fz-dz*fx,disc=o.radius*o.radius-side*side;
    if(disc<0)return Infinity;
    const halfChord=Math.sqrt(disc);
    return along+halfChord<0 ? Infinity : Math.max(0,along-halfChord);
  }
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw);
  const u=c*dx-s*dz,v=s*dx+c*dz,du=c*fx-s*fz,dv=s*fx+c*fz;
  let near=0,far=Infinity;
  if(Math.abs(du)<1e-8){if(Math.abs(u)>o.halfWidth)return Infinity;}
  else{const a=(-o.halfWidth-u)/du,b=(o.halfWidth-u)/du;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));}
  if(Math.abs(dv)<1e-8){if(Math.abs(v)>o.halfDepth)return Infinity;}
  else{const a=(-o.halfDepth-v)/dv,b=(o.halfDepth-v)/dv;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));}
  return near<=far?near:Infinity;
}

// enabledByDefault: what a device that never chose gets. The game passes false (2026-12-06, user: attacks broke the
// tutorial wagon; scenery damage is now opt-in from settings). The key changed with that default (v2), so a device
// that stored the old default starts from the new one, as the quality defaults did (moonforest-quality-restore-v2).
export function createDestruction(world,{storage,preferences,onNavigationChanged,progress=createDestructionProgress(storage),
  onFallingContact,visualFactory=createDestructionVisual,publish=applyDestroyed,enabledByDefault=true}={}){
  const preferenceKey='scenery-destruction-enabled-v2';
  let current=null,enabled=!!enabledByDefault;
  try{const stored=preferences?.getItem(preferenceKey);if(stored==='0'||stored==='1')enabled=stored==='1';}catch{/* The default holds when preferences cannot be read. */}

  function publishState(map){
    if(map.batching){map.dirty=true;return;}
    if(publish(world,map.open,map.blockers))onNavigationChanged?.();
  }

  function structural(map,entry){
    return !!world.scene&&isStructure(entry.record?.placement.kind==='tower'?'tower':entry.target.kind);
  }
  function syncStructure(map,record,mask,full,boxes,surface,changed){
    const id=record.placement.id,entry=map.entries.get(id);
    if(current!==map||entry?.record!==record)return;
    entry.mask=mask;map.index.remove(entry);entry.surface=surface;map.index.add(entry);
    if(!surface)return;
    const needsPublish=!map.open.has(id)||map.blockers.get(id)!==boxes;
    map.open.add(id);map.blockers.set(id,boxes);map.waveNav=null;
    if(full)map.destroyed.add(id);else map.destroyed.delete(id);
    if(changed){
      progress.setMask?.(map.id,id,mask);
      if(full||entry.target.kind==='tree'){
        if(entry.target.placed)progress.placed?.destroy(map.id,id);else progress.destroy(map.id,id);
      }
    }
    if(!map.initializing&&needsPublish)publishState(map);
  }
  function restoreStructure(map,e){
    const id=e.target.id,legacy=e.target.placed?progress.placed?.has(map.id,id):progress.has(map.id,id);
    const tree=e.target.kind==='tree',mask=progress.mask?.(map.id,id)||(tree&&legacy?TREE_DOWN:0);
    const full=tree?mask===TREE_CLEAR:!!legacy;
    if(!mask&&!full)return;
    e.mask=mask;
    if(full)map.open.add(id);
    if(full)map.destroyed.add(id);else map.destroyed.delete(id);
    if(!map.initializing&&map.open.has(id))setDestructionHidden(world,e.record,true);
    map.rubble.structure(e.record,e.target,mask,full);
  }
  function placeRubble(map,entry){
    if(!map.destroyed.has(entry.target.id))return;
    if(entry.ready&&!entry.shown){
      entry.shown=map.visual.collapse(entry.record,entry.target,entry.direction,!entry.direction);
      entry.direction=null;
    }
    // Keep the standing mesh and its collision together until the fragments are ready.
    // A failed preparation still opens the saved passage.
    if(!map.open.has(entry.target.id)&&(entry.shown||entry.failed)){
      map.open.add(entry.target.id);
      publishState(map);
    }
  }

  function recordInstalled(record){
    const map=current;
    if(!map||map.id!==world.mapId||!record.meshes?.length)return;
    const id=record.placement.id;
    let entry=map.entries.get(id);
    if(entry?.record===record&&entry.cells)return;
    if(entry?.record?.instance&&!record.instance&&!entry.record.root?.isDisposed?.())return;
    if(!entry||entry.target.placed){
      const kind=placementKind(record);if(!kind||!record.min||!record.max)return;
      if(entry)map.index.remove(entry);
      const target=placedDescriptor(map.id,record,kind);
      entry={target,hp:entry?.hp??health[kind],lastAction:entry?.lastAction??null,record,colliders:[],
        fallback:{...target,shape:'box',halfWidth:target.footprint[0]/2,halfDepth:target.footprint[1]/2}};
      if(map.id==='witch-cave'){
        const sourceId=record.instance?.sourceInstanceId;
        entry.chipOnly=caveRockFace(record.placement,record.instance?.assetId??record.placement.asset,sourceId??id)||
          map.rockFaces.has(sourceId??id);
      }
      map.entries.set(id,entry);
    }
    entry.record=record;map.index.add(entry);map.waveNav=null;
    if(entry.chipOnly){
      // Older saves can contain a broken wall. Restore its original visibility and camera field.
      map.destroyed.delete(id);
      if(map.open.delete(id)&&!map.initializing)publishState(map);
      return;
    }
    if(structural(map,entry)){restoreStructure(map,entry);return;}
    if(entry.target.placed){
      if(progress.placed?.has(map.id,id)){
        const wasOpen=map.open.has(id);
        if(map.destroyed.has(id)&&!wasOpen)return;
        map.destroyed.add(id);map.open.add(id);
        if(!map.initializing){setDestructionHidden(world,record,true);if(!wasOpen)publishState(map);map.rubble.show(record,entry.target,null,true);}
      }
      return;
    }
    if(entry.preparing||entry.ready)return;
    entry.preparing=true;
    // Deferring to the next task in the visual builder lets the original finish installing
    // its bounds, materials and render registrations before any fracture is prepared.
    Promise.resolve(map.open.has(id)?null:map.after).then(()=>current===map&&map.visual.prepare(record,entry.target)).then(ready=>{
      if(current!==map)return;
      entry.preparing=false;entry.ready=!!ready;entry.failed=!ready;
      const restored=map.open.has(entry.target.id);
      if(ready)map.blockers.set(entry.target.id,map.visual.getBlockers?.(record)??[]);
      placeRubble(map,entry);
      if(restored&&ready)publishState(map);
    }).catch(error=>{
      if(current!==map)return;
      entry.preparing=false;entry.failed=true;placeRubble(map,entry);console.warn('[MoonForest 0.4] destruction preparation',entry.target.id,error);
    });
  }

  function leave(){
    const map=current;current=null;
    if(map?.id==='witch-cave')cancelCaveDebris(map.worldVisit);
    map?.dust?.dispose();map?.rubble.dispose();map?.visual.dispose();
  }

  // after (a promise): what stands whole is cut for its fall only then. Before the title's menu nothing breaks, and the cuts of the plains take the script 0.4 s and more on the way to it (2026-12-30). What lies broken already is made at once.
  function enter({after=null}={}){
    leave();
    const entries=new Map(),destroyed=new Set();
    for(const target of DESTRUCTIBLES){
      if(target.mapId!==world.mapId)continue;
      if(progress.has(target.mapId,target.id))destroyed.add(target.id);
      const fallback={...target,shape:'box',halfWidth:target.footprint[0]/2,halfDepth:target.footprint[1]/2};
      entries.set(target.id,{target,colliders:[],fallback,hp:health[target.kind],lastAction:null,record:null,
        preparing:false,ready:false,shown:false,direction:null});
    }
    if(!entries.size)return;
    // Restore all known placement collisions together, including unstreamed meshes.
    // A late LOD then needs only to hide its own root, not rebuild the map per instance.
    const rockFaces=world.mapId==='witch-cave'?new Set():null;
    for(const p of world.placements??[]){
      if(rockFaces&&caveRockFace(p)){rockFaces.add(p.id);continue;}
      if(progress.placed?.has(world.mapId,p.id))destroyed.add(p.id);
    }
    const map=current={id:world.mapId,worldVisit:{ground:world.ground},entries,rockFaces,index:placementIndex(),waveNav:null,destroyed,open:new Set(destroyed),blockers:new Map(),
      visual:visualFactory(world),rubble:placedRubble(world,(...args)=>syncStructure(map,...args)),dust:world.scene?.getEngine?createRubbleDust(world.scene):null,initializing:true,after};
    for(const record of world.villagePrepared?.records??[])recordInstalled(record);
    for(const record of world.authoredPlacements?.records?.values()??[])recordInstalled(record);
    for(const record of world.questDestructionRecords??[])recordInstalled(record);
    map.initializing=false;publishState(map);
    for(const id of map.open){const e=entries.get(id);if(e?.record&&e.target.placed&&!structural(map,e))map.rubble.show(e.record,e.target,null,true);}
  }

  function cacheColliders(map,nav){
    if(map.waveNav===nav)return;
    map.waveNav=nav;
    for(const entry of map.entries.values())entry.colliders.length=0;
    for(const obstacle of nav?.obstacles??[])map.entries.get(obstacle.standing?obstacle.structureId:obstacleOwner(obstacle,map.entries))?.colliders.push(obstacle);
  }
  const nearby=[],waveNearby=[],blastNearby=[],bodyNearby=[];
  function available(entry){
    const r=entry?.surface??entry?.record;
    return r&&!r.authoredSuppressed&&!r.root?.isDisposed?.()&&r.root?.isEnabled?.()!==false;
  }
  const swingDelta={x:0,z:0},swingEnd={x:0,z:0},SMALL_PROP_FOOTPRINT=3.5;
  function forwardContact(records,player,heading,reach=1.5){
    const map=current;
    if(!map||map.id!==world.mapId||!records.some(r=>map.entries.has(r.placement.id)))return null;
    const fx=Math.sin(heading),fz=Math.cos(heading);
    swingDelta.x=reach*fx;swingDelta.z=reach*fz;
    swingEnd.x=player.x+swingDelta.x;swingEnd.z=player.z+swingDelta.z;
    let first=null,time=Infinity;
    for(const obstacle of world.navigation?.segmentObstacles?.(player,swingEnd)??[]){
      const contact=sweepObstacle(player,swingDelta,obstacle,.015);
      if(contact&&contact.time<time){first=obstacle;time=contact.time;}
    }
    // Some small props have no movement collider. Use their authored footprint only
    // up to the first solid along the swing, including cover that cannot break.
    if(world.navigation?.obstacles){
      cacheColliders(map,world.navigation);
      for(const record of records){
        const entry=map.entries.get(record.placement.id);if(!entry)continue;
        // A cave rock face (chipOnly) is permanent cavern geometry: its render box spans the floor the player
        // walks on, so it is never a footprint. Its walls are matched by their movement colliders above
        // (2026-12-02: every swing on the drowned road came back as stone from cave-s01-solid-cliff-base).
        // A footprint wider than a small prop is a render box, not a footprint (it may cover open floor).
        if(entry.chipOnly||entry.surface||entry.colliders.length||!entry.record||!available(entry)||map.destroyed.has(entry.target.id)||
          Math.max(entry.target.footprint[0],entry.target.footprint[1])>SMALL_PROP_FOOTPRINT)continue;
        const distance=rayDistance(entry.fallback,player.x,player.z,fx,fz);
        if(distance<=reach&&distance/reach<time){time=distance/reach;first=entry.target;}
      }
    }
    if(!first)return null;
    const entry=map.entries.get(first.standing?first.structureId:obstacleOwner(first,map.entries));
    if(entry){
      const target=entry.target,record=entry.surface??entry.record;
      if(!record||record.authoredSuppressed||record.root?.isEnabled?.()===false||!records.includes(record)||map.destroyed.has(target.id)||
        record.max.y<player.y-.2||record.min.y>player.y+1.6)return null;
      return {record,point:{x:player.x+swingDelta.x*time,y:Math.max(record.min.y,Math.min(record.max.y,player.y+.8)),z:player.z+swingDelta.z*time}};
    }
    return null;
  }

  function strike(map,entry,actionId,power,from,at=from,radius=0){
    if(map.destroyed.has(entry.target.id)||(actionId!=null&&entry.lastAction===actionId))return false;
    if(actionId!=null)entry.lastAction=actionId;
    if(entry.chipOnly){
      const {min,max}=entry.record;
      const x=Math.max(min.x,Math.min(at.x,max.x)),z=Math.max(min.z,Math.min(at.z,max.z));
      const y=Math.max(min.y,Math.min((at.y??min.y)+(radius>0?.65:0),max.y));
      world.v03?.surfaceImpact?.({x,y,z},power>1,true,'rockChip');
      return false;
    }
    if(structural(map,entry)){
      // Trees still need their normal damage threshold to fell; a new hit clears a settled trunk.
      if(entry.target.kind==='tree'&&!entry.mask){entry.hp-=power;if(entry.hp>0)return false;}
      return map.rubble.structure(entry.record,entry.target,entry.mask??0,false,{point:{x:at.x,y:at.y??entry.record.min.y+.7,z:at.z},radius});
    }
    entry.hp-=power;
    if(!entry.target.placed&&!entry.ready&&!entry.preparing)recordInstalled(entry.record);
    if(entry.hp>0)return false;
    const dx=entry.target.x-from.x,dz=entry.target.z-from.z,length=Math.hypot(dx,dz)||1;
    entry.direction={x:dx/length,z:dz/length};
    map.destroyed.add(entry.target.id);
    if(entry.target.placed){
      progress.placed?.destroy(map.id,entry.target.id);
      // Swap both the standing collision and surface only after the painted
      // fragment meshes exist. A second hit cannot erase pending or settled debris.
      map.rubble.show(entry.record,entry.target,entry.direction,false,()=>{
        if(current!==map||map.open.has(entry.target.id))return;
        map.open.add(entry.target.id);publishState(map);
      });
      return true;
    }
    progress.destroy(map.id,entry.target.id);
    placeRubble(map,entry);
    return true;
  }

  return {
    enter,leave,recordInstalled,forwardContact,
    get enabled(){return enabled;},
    setEnabled(value){
      enabled=!!value;
      try{preferences?.setItem(preferenceKey,enabled?'1':'0');}catch{/* Keep the choice for this session. */}
    },
    restoreAll(){
      // Re-entering cancels pending cuts and rebuilds standing meshes, HP and
      // routes from the active slot, including partially hit and streamed props.
      try{progress.restoreAll();}
      finally{enter();}
    },
    refreshPlacement(record){
      const e=current?.entries.get(record.placement.id);if(e?.record===record)current.index.remove(e);
      recordInstalled(record);
    },
    nearbyRecords(x,z,radius,out){
      if(!current)return;
      for(const entry of current.index.query(x-radius,z-radius,x+radius,z+radius,nearby)){
        if(available(entry)&&!current.destroyed.has(entry.target.id))out.push(entry.surface??entry.record);
      }
    },
    forgetRecord(record){
      const e=current?.entries.get(record.placement.id);
      if(e?.record!==record)return;
      current.rubble.forget(record);current.index.remove(e);e.record=null;
      if(e.target.placed)current.entries.delete(e.target.id);
    },
    waveContact(x,z,fx,fz,length,groundY,air,out){
      const map=current;if(!map||map.id!==world.mapId)return;
      const nav=world.navigation;
      cacheColliders(map,nav);
      let best=length;
      const ex=x+fx*length,ez=z+fz*length;
      // Movement colliders can extend beyond painted bounds (especially a sloped boulder).
      const hits=map.index.query(Math.min(x,ex)-2,Math.min(z,ez)-2,Math.max(x,ex)+2,Math.max(z,ez)+2,waveNearby);
      for(let i=0;i<hits.length;i++){
        const e=hits[i],r=e.surface??e.record;
        if(!available(e)||map.destroyed.has(e.target.id))continue;
        const count=e.colliders.length;
        // Permanent cave shells (chipOnly) have no movement collider of their own:
        // their fallback box spans open floor and must not stop sword waves at distance 0 (2026-12-04).
        if(!count&&(e.surface||e.chipOnly))continue;
        for(let j=0;j<(count||1);j++){
          const distance=rayDistance(count?e.colliders[j]:e.fallback,x,z,fx,fz);
          if(distance>best)continue;
          const floor=world.terrain?.heightAt?.(x+fx*distance,z+fz*distance)??groundY;
          if(floor+air>r.max.y+.45||floor+air+1.8<r.min.y)continue;
          best=distance;out.distance=distance;out.id=e.target.id;
        }
      }
    },
    waveHit(id,point,heavy){
      if(!enabled)return;
      const map=current,entry=map?.entries.get(id);
      if(!entry?.record||map.id!==world.mapId||map.destroyed.has(id))return;
      const broken=strike(map,entry,null,heavy?3:2,point);
      if(!entry.chipOnly)world.v03?.surfaceImpact?.(point,heavy,!broken);
    },
    reachableLowStone(record,player){
      const entry=current?.entries.get(record.placement.id);
      return (entry?.target.kind==='stone'||entry?.target.kind==='foliage'||entry?.target.kind==='prop') && current.id===world.mapId &&
        !current.destroyed.has(entry.target.id) && inBlast(world,record,entry.target,player,1.5);
    },
    melee(record,sample,player,radialCast=false,contactPoint){
      const map=current,entry=map?.entries.get(record.placement.id);
      if(!entry||sample.actionId==null||map.id!==world.mapId||map.destroyed.has(entry.target.id))return false;
      // A charged attack is adjudicated at its impact, once, including this surface.
      // It must not recoil and cancel the cast against its intended breakable surface.
      if(radialCast)return true;
      if(!enabled)return false;
      if(entry.lastAction===sample.actionId)return false;
      const heavy=sample.contacts.some(c=>c.window?.heavy);
      const broken=strike(map,entry,sample.actionId,heavy?3:1,player,contactPoint??player);
      if(contactPoint&&!entry.chipOnly)world.v03?.surfaceImpact?.(contactPoint,heavy,!broken);
      return heavy||broken;
    },
    waveBodyContact(from,delta,radius,y){
      const map=current;if(!enabled||!map||map.id!==world.mapId)return null;
      cacheColliders(map,world.navigation);
      const x=from.x+delta.x,z=from.z+delta.z;
      const list=map.index.query(Math.min(x,from.x)-radius,Math.min(z,from.z)-radius,Math.max(x,from.x)+radius,Math.max(z,from.z)+radius,bodyNearby);
      let first=null;
      for(const entry of list){
        // Ordinary movement already sweeps solids; include low painted stones with no navigation obstacle.
        if(entry.colliders.length||map.destroyed.has(entry.target.id)||!available(entry)||
          !stormBreakable(entry.target.kind)||entry.record.max.y<y-.05||entry.record.min.y>y+radius*2)continue;
        const hit=sweepObstacle(from,delta,entry.fallback,radius);
        if(hit&&(!first||hit.time<first.time))first={...hit,obstacle:entry.fallback};
      }
      return first;
    },
    bodyImpact({obstacle,position,strength,wave}){
      if(!enabled)return false;
      const map=current,id=obstacle?.id;
      if(!map||map.id!==world.mapId||!id||!position||!Number.isFinite(strength)||strength<2.5)return false;
      const entry=map.entries.get(obstacle.standing?obstacle.structureId:obstacleOwner(obstacle,map.entries));
      if(!entry?.record)return false;
      const breaks=wave==='storm'&&stormBreakable(entry.target.kind);
      return strike(map,entry,null,breaks?health[entry.target.kind]:strength>=8?4:strength>=5?3:1,position);
    },
    impact(sample){
      if(!enabled)return;
      const map=current,area=sample?.radialAttack;
      if(!map||map.id!==world.mapId||sample.actionId==null||!area?.center||!sample.contacts?.length)return;
      const {x,z}=area.center,r=area.radius;
      map.batching=true;
      try{for(const entry of map.index.query(x-r,z-r,x+r,z+r,blastNearby)){
        if(!available(entry)||map.destroyed.has(entry.target.id)||entry.lastAction===sample.actionId)continue;
        const trunk=entry.target.kind==='tree'&&entry.mask===TREE_DOWN?map.blockers.get(entry.target.id)?.[0]:null;
        const bounds=trunk?{...trunk,id:entry.target.id,footprint:[2*trunk.halfWidth,2*trunk.halfDepth]}:entry.target;
        if(inBlast(world,entry.surface??entry.record,bounds,area.center,area.radius)){
          const broken=strike(map,entry,sample.actionId,area.impacted?health[entry.target.kind]:3,area.center,area.center,area.radius);
          if(!broken&&!entry.chipOnly){
            const {min,max}=entry.record,c=area.center;
            world.v03?.surfaceImpact?.({x:Math.max(min.x,Math.min(c.x,max.x)),y:Math.max(min.y,Math.min(c.y+.7,max.y)),z:Math.max(min.z,Math.min(c.z,max.z))},true,true);
          }
        }
      }}finally{map.batching=false;if(map.dirty){map.dirty=false;publishState(map);}}
    },
    fallingContact(state,piece){onFallingContact?.(state,piece);},
    landDust(x,y,z,strength,width,height){current?.dust?.land(x,y,z,strength,width,height);},
    update(dt){current?.dust?.update(dt);current?.visual.update(dt);current?.rubble.update(dt);},
    dispose:leave,
  };
}
