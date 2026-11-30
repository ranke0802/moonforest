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
      entries.set(target.id,{target,hp:health[target.kind],lastAction:null,record:null,
        preparing:false,ready:false,shown:false,direction:null});
    }
    if(!entries.size)return;
    const map=current={id:world.mapId,entries,destroyed,open:new Set(destroyed),blockers:new Map(),visual:visualFactory(world)};
    publishState(map);
    for(const record of world.villagePrepared?.records??[])recordInstalled(record);
  }

  function forwardContact(records,player,heading){
    const map=current;
    if(!map||map.id!==world.mapId||!records.some(r=>map.entries.has(r.placement.id)))return null;
    const delta={x:1.5*Math.sin(heading),z:1.5*Math.cos(heading)};
    const end={x:player.x+delta.x,z:player.z+delta.z};
    let first=null,time=Infinity;
    for(const obstacle of world.navigation?.segmentObstacles?.(player,end)??[]){
      const contact=sweepObstacle(player,delta,obstacle,.015);
      if(contact&&contact.time<time){first=obstacle;time=contact.time;}
    }
    if(!first)return null;
    for(const entry of map.entries.values()){
      const {target,record}=entry;
      if(first.id!==target.id&&!(target.kind==='house'&&first.id?.startsWith(target.id+'-')))continue;
      if(!record||record.authoredSuppressed||!records.includes(record)||map.destroyed.has(target.id)||
        record.max.y<player.y-.2||record.min.y>player.y+1.6)return null;
      return {record,point:{x:player.x+delta.x*time,y:Math.max(record.min.y,Math.min(record.max.y,player.y+.8)),z:player.z+delta.z*time}};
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
          const broken=strike(map,entry,sample.actionId,area.impacted?4:3,area.center);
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
