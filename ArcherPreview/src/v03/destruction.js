import {DESTRUCTIBLES} from './data/destructibles.js';
import {createDestructionProgress} from './destruction-progress.js';
import {createDestructionVisual} from './destruction-visual.js';
import {applyDestroyed} from './destruction-world.js';
import {obstacleClearance,sweepObstacle} from '../village-collision.js';

const health=Object.freeze({house:8,fence:3,cart:5,tree:3,stone:2,boulder:5,'cave-wall':6});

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
    if(obstacle.id===descriptor.id||obstacle.id?.startsWith(descriptor.id+'-')||obstacle.height<1)continue;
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

export function createDestruction(world,{storage,onNavigationChanged,progress=createDestructionProgress(storage),
  visualFactory=createDestructionVisual,publish=applyDestroyed}={}){
  let current=null;

  function publishState(map){
    if(publish(world,map.open,map.blockers))onNavigationChanged?.();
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
    const map=current,entry=map?.entries.get(record.placement.id);
    if(!entry||map.id!==world.mapId||!record.meshes?.length)return;
    entry.record=record;
    if(entry.preparing||entry.ready)return;
    entry.preparing=true;
    // Deferring to the next task in the visual builder lets the original finish installing
    // its bounds, materials and render registrations before any fracture is prepared.
    Promise.resolve().then(()=>current===map&&map.visual.prepare(record,entry.target)).then(ready=>{
      if(current!==map)return;
      entry.preparing=false;entry.ready=!!ready;entry.failed=!ready;
      const restored=map.open.has(entry.target.id);
      if(ready)map.blockers.set(entry.target.id,map.visual.getBlockers?.(record)??[]);
      placeRubble(map,entry);
      if(restored&&ready)publishState(map);
    }).catch(error=>{
      if(current!==map)return;
      entry.preparing=false;entry.failed=true;placeRubble(map,entry);console.warn('[MoonForest 0.3] destruction preparation',entry.target.id,error);
    });
  }

  function leave(){
    const map=current;current=null;
    map?.visual.dispose();
  }

  function enter(){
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
    const map=current={id:world.mapId,entries,targets:Array.from(entries.values()),waveNav:null,destroyed,open:new Set(destroyed),blockers:new Map(),visual:visualFactory(world)};
    publishState(map);
    for(const record of world.villagePrepared?.records??[])recordInstalled(record);
  }

  function cacheColliders(map,nav){
    if(map.waveNav===nav)return;
    map.waveNav=nav;
    for(const entry of map.targets){
      const {target,colliders}=entry;
      colliders.length=0;
      for(const obstacle of nav?.obstacles??[]){
        if(obstacle.id===target.id||target.kind==='house'&&obstacle.id?.startsWith(target.id+'-')&&/^\d+$/.test(obstacle.id.slice(target.id.length+1)))colliders.push(obstacle);
      }
    }
  }

  const swingDelta={x:0,z:0},swingEnd={x:0,z:0};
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
      for(const entry of map.targets){
        if(entry.colliders.length||!entry.record||!records.includes(entry.record)||map.destroyed.has(entry.target.id))continue;
        const distance=rayDistance(entry.fallback,player.x,player.z,fx,fz);
        if(distance<=reach&&distance/reach<time){time=distance/reach;first=entry.target;}
      }
    }
    if(!first)return null;
    for(const entry of map.entries.values()){
      const {target,record}=entry;
      if(first.id!==target.id&&!(target.kind==='house'&&first.id?.startsWith(target.id+'-')))continue;
      if(!record||record.authoredSuppressed||record.root?.isEnabled?.()===false||!records.includes(record)||map.destroyed.has(target.id)||
        record.max.y<player.y-.2||record.min.y>player.y+1.6)return null;
      return {record,point:{x:player.x+swingDelta.x*time,y:Math.max(record.min.y,Math.min(record.max.y,player.y+.8)),z:player.z+swingDelta.z*time}};
    }
    return null;
  }

  function strike(map,entry,actionId,power,from){
    if(map.destroyed.has(entry.target.id)||(actionId!=null&&entry.lastAction===actionId))return false;
    if(actionId!=null)entry.lastAction=actionId;
    entry.hp-=power;
    if(!entry.ready&&!entry.preparing)recordInstalled(entry.record);
    if(entry.hp>0)return false;
    const dx=entry.target.x-from.x,dz=entry.target.z-from.z,length=Math.hypot(dx,dz)||1;
    entry.direction={x:dx/length,z:dz/length};
    map.destroyed.add(entry.target.id);
    progress.destroy(map.id,entry.target.id);
    placeRubble(map,entry);
    return true;
  }

  return {
    enter,leave,recordInstalled,forwardContact,
    waveContact(x,z,fx,fz,length,groundY,air,out){
      const map=current;if(!map||map.id!==world.mapId)return;
      const nav=world.navigation;
      cacheColliders(map,nav);
      let best=length;
      for(let i=0;i<map.targets.length;i++){
        const e=map.targets[i],r=e.record;
        if(!r||r.authoredSuppressed||map.destroyed.has(e.target.id))continue;
        const count=e.colliders.length;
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
      const map=current,entry=map?.entries.get(id);
      if(!entry?.record||map.id!==world.mapId||map.destroyed.has(id))return;
      const broken=strike(map,entry,null,heavy?3:2,point);
      world.v03?.surfaceImpact?.(point,heavy,!broken);
    },
    reachableLowStone(record,player){
      const entry=current?.entries.get(record.placement.id);
      return entry?.target.kind==='stone' && current.id===world.mapId &&
        !current.destroyed.has(entry.target.id) && inBlast(world,record,entry.target,player,1.5);
    },
    melee(record,sample,player,radialCast=false,contactPoint){
      const map=current,entry=map?.entries.get(record.placement.id);
      if(!entry||sample.actionId==null||map.id!==world.mapId||map.destroyed.has(entry.target.id))return false;
      // A charged attack is adjudicated at its impact, once, including this surface.
      // It must not recoil and cancel the cast against its intended breakable surface.
      if(radialCast)return true;
      entry.record=record;
      if(entry.lastAction===sample.actionId)return false;
      const heavy=sample.contacts.some(c=>c.window?.heavy);
      const broken=strike(map,entry,sample.actionId,heavy?3:1,player);
      if(contactPoint)world.v03?.surfaceImpact?.(contactPoint,heavy,!broken);
      return heavy||broken;
    },
    bodyImpact({obstacle,position,strength}){
      const map=current,id=obstacle?.id;
      if(!map||map.id!==world.mapId||!id||!position||!Number.isFinite(strength)||strength<2.5)return false;
      let entry=map.entries.get(id);
      if(!entry){
        // A house can have several collision boxes, named home-NN-0, home-NN-1, etc.
        for(const candidate of map.entries.values()){
          if(candidate.target.kind==='house'&&id.startsWith(candidate.target.id+'-')&&/^\d+$/.test(id.slice(candidate.target.id.length+1))){entry=candidate;break;}
        }
      }
      if(!entry?.record)return false;
      return strike(map,entry,null,strength>=8?4:strength>=5?3:1,position);
    },
    impact(sample){
      const map=current,area=sample?.radialAttack;
      if(!map||map.id!==world.mapId||sample.actionId==null||!area?.center||!sample.contacts?.length)return;
      for(const entry of map.entries.values()){
        if(!entry.record||map.destroyed.has(entry.target.id)||entry.lastAction===sample.actionId)continue;
        if(inBlast(world,entry.record,entry.target,area.center,area.radius)){
          const broken=strike(map,entry,sample.actionId,area.impacted?health[entry.target.kind]:3,area.center);
          if(!broken){
            const {min,max}=entry.record,c=area.center;
            world.v03?.surfaceImpact?.({x:Math.max(min.x,Math.min(c.x,max.x)),y:Math.max(min.y,Math.min(c.y+.7,max.y)),z:Math.max(min.z,Math.min(c.z,max.z))},true,true);
          }
        }
      }
    },
    update(dt){current?.visual.update(dt);},
    dispose:leave,
  };
}
