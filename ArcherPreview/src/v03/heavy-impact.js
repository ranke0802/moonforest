import {TransformNode} from '@babylonjs/core';
import {isEnemySolid} from '../enemy-collision.js';
import {obstacleClearance,sweepObstacle} from '../village-collision.js';
import {clampEnemyTravel} from '../world-limits.js';
import {CHAIN_PLAYER_KG,foeWeight,foeHoldHeight} from './data/light-chain.js';

const FLIGHT_SECONDS=.45;
const empty=[];
// Numeric scratch for the sweeps below; no callee keeps them. clearsLowSolid runs while sweep's sweepTo and sweepDelta
// are still in use, so it has its own. Only numbers are stored: nothing map-scoped is held.
const sweepTo={x:0,z:0},sweepDelta={x:0,z:0},opponent={x:0,z:0,radius:0},probeEnd={x:0,z:0},probeBack={x:0,z:0},probeEscape={x:0,z:0};

function protectedBody(e,forceHeavyPush=false){
  if(!e.active||!(e.brain?.hp>0)||e.death?.started||e.storyHold||e.externalHold>0||e.grab?.active)return true;
  if(forceHeavyPush)return false;
  return !!(e.brain.unflinching||e.kind==='elena');
}

function cancel(e){
  e.impactFlight=null;
  if(e.impactLift?.position.y){e.impactLift.position.y=0;e.impactLift.computeWorldMatrix(true);}
}

function begin(e,away,actionId,shieldPush=false,wave=null,opts=null){
  const forceHeavyPush=!!opts?.forceHeavyPush;
  if(protectedBody(e,forceHeavyPush))return false;
  if(e.impactFlight&&(!wave||!e.impactFlight.wave||e.impactFlight.native))return false;
  if(!wave&&actionId!=null&&actionId===e.lastLaunchAction)return false;
  const massScale=Math.sqrt(CHAIN_PLAYER_KG/foeWeight(e));
  const multiplier=wave==='storm'?1.85:wave==='cut'?0.78:shieldPush?0.8:1;
  let speed=Math.max(3,Math.min(15,10*massScale))*multiplier;
  if(forceHeavyPush&&!wave&&!shieldPush){
    // Guarantee strong 2.2-3.2m tactile knockback (speed 10.6..14.0 m/s -> travel = speed * 0.225 = 2.38..3.15m)
    // across EVERY boss weight class (bear, alpha wolf, hobgoblin, ghoul, Elena phase 1 & 2)!
    speed=Math.max(10.6,Math.min(14.0,Math.max(speed,10.6+Math.min(2.6,2.0*massScale))));
  }
  const noLift=!!opts?.noLift||(forceHeavyPush&&e.kind==='elena');
  const arc=noLift?0:(wave?.12:Math.max(.14,Math.min(.9,.52*massScale)));
  e.impactFlight={brain:e.brain,ground:e.world.ground,map:e.world.mapId,dx:away.x,dz:away.z,
    elapsed:0,progress:0,speed,wave,arc,collided:false,native:false,forceHeavyPush};
  if(!wave)e.lastLaunchAction=actionId;
  e.knockVelocity?.setAll(0);
  return true;
}

function flash(brain){
  brain.flash=Math.max(brain.flash||0,.12);
  brain.flashDuration=Math.max(brain.flashDuration||0,brain.flash);
}

function feetAt(e,flight,travel,dx,dz){
  const p=e.actor.position,total=flight.speed*FLIGHT_SECONDS*.5;
  const t=1-Math.sqrt(Math.max(0,1-flight.progress-travel/total));
  const ground=e.world.terrain?.heightAt?.(p.x+dx*travel,p.z+dz*travel)??p.y;
  return ground+4*flight.arc*t*(1-t);
}

// A short solid may be cleared only when the whole body crosses its far edge before
// descending. The reverse sweep measures its exact far edge, including the body's radius.
function clearsLowSolid(e,flight,contact,entry,dx,dz,nav){
  const o=contact.obstacle;
  if(!o||flight.over?.has(o)||!Number.isFinite(o.height)||!nav?.nearby)return false;
  const p=e.actor.position,top=(e.world.terrain?.heightAt?.(o.x,o.z)??p.y)+o.height+.035;
  if(feetAt(e,flight,entry,dx,dz)<=top)return false;
  const remaining=(1-flight.progress)*flight.speed*FLIGHT_SECONDS*.5;
  const end=probeEnd;end.x=p.x+dx*remaining;end.z=p.z+dz*remaining;
  if(obstacleClearance(end,o)<=e.radius+.04)return false;
  probeBack.x=-dx*remaining;probeBack.z=-dz*remaining;
  const back=sweepObstacle(end,probeBack,o,e.radius+.025);
  if(!back)return false;
  const exit=remaining*(1-back.time);
  if(feetAt(e,flight,exit,dx,dz)<=top)return false;
  const over=flight.over??=new Set();over.add(o);
  // Keep an escape on the far side: never fly into the gap between coincident solids.
  probeEscape.x=dx*exit;probeEscape.z=dz*exit;
  if(nav.obstacleContact(p,probeEscape,e.radius,over)){over.delete(o);return false;}
  return true;
}

function sweep(e,flight,dx,dz,distance,startSpeed){
  if(distance<=0||flight.collided)return;
  const from=e.actor.position,to=sweepTo;to.x=from.x+dx*distance;to.z=from.z+dz*distance;
  clampEnemyTravel(to,from);
  const delta=sweepDelta,nav=e.movementNavigation??e.world.navigation;delta.x=to.x-from.x;delta.z=to.z-from.z;
  let contact=nav?.obstacleContact?.(from,delta,e.radius,flight.over);
  while(contact&&clearsLowSolid(e,flight,contact,distance*contact.time,dx,dz,nav)){
    contact=nav.obstacleContact(from,delta,e.radius,flight.over);
  }
  if(nav&&!nav.obstacleContact){
    for(const obstacle of nav.obstacles??empty){
      const hit=sweepObstacle(from,delta,obstacle,e.radius);
      // sweepObstacle returns a new object (or null) on every call.
      if(hit&&(!contact||hit.time<contact.time)){hit.obstacle=obstacle;contact=hit;}
    }
  }
  if(flight.wave){
    const prop=e.world.destruction?.waveBodyContact?.(from,delta,e.radius,from.y);
    if(prop&&(!contact||prop.time<contact.time))contact=prop;
  }
  let struck=null;
  for(const other of e.combat?.impactOpponents?.()??empty){
    if(other===e||!other.brain||!other.actor||!isEnemySolid(other)||other.storyHold||other.death?.started)continue;
    const p=other.actor.position;
    opponent.x=p.x;opponent.z=p.z;opponent.radius=other.radius;
    const hit=sweepObstacle(from,delta,opponent,e.radius);
    if(hit&&(!contact||hit.time<contact.time)){
      const feet=feetAt(e,flight,distance*hit.time,dx,dz);
      if(feet>p.y+2*foeHoldHeight(other)||feet+2*foeHoldHeight(e)<p.y)continue;
      contact=hit;struck=other;
    }
  }
  const fraction=contact?Math.max(0,contact.time-.002/Math.max(.002,distance)):1;
  from.x+=delta.x*fraction;from.z+=delta.z*fraction;
  if(!contact)return;
  flight.collided=true;flash(e.brain);
  const strength=Math.sqrt(Math.max(0,startSpeed**2-2*flight.speed/FLIGHT_SECONDS*distance*contact.time));
  const position={x:from.x-contact.nx*e.radius,y:from.y+e.radius,z:from.z-contact.nz*e.radius};
  e.world.onHeavyBodyContact?.(position,strength);
  if(struck){
    flash(struck.brain);
    // This secondary bump neither deals another hit nor interrupts an authored attack.
    if(!protectedBody(struck)&&struck.knockVelocity&&!struck.impactFlight){
      const recoil=Math.min(2.5,strength*foeWeight(e)/(foeWeight(e)+foeWeight(struck)));
      struck.knockVelocity.set(dx*recoil,0,dz*recoil);
    }
  }else if(contact.obstacle){
    e.world.destruction?.bodyImpact?.({obstacle:contact.obstacle,source:e,strength,wave:flight.wave,
      direction:{x:dx,z:dz},position});
  }
}

function current(e){
  const f=e.impactFlight;
  if(f&&(protectedBody(e,!!f.forceHeavyPush)||e.brain!==f.brain||e.world.ground!==f.ground||e.world.mapId!==f.map)){cancel(e);return null;}
  return f;
}

// Use the wolf's existing fall clock and heading. The native clip supplies all of its lift.
function nativeStep(e,t,dx,dz){
  const f=current(e);
  if(!f)return;
  advance(e,f,t,dx,dz);
  if(t>=1)cancel(e);
}

function advance(e,f,t,dx,dz){
  const curve=t*(2-t),previous=f.progress;
  if(curve>previous){
    // The sweep recovers the speed at the first contact from the distance travelled.
    const t0=1-Math.sqrt(Math.max(0,1-previous));
    const distance=(curve-previous)*f.speed*FLIGHT_SECONDS*.5;
    sweep(e,f,dx,dz,distance,f.speed*(1-t0));
    f.progress=curve;
  }
}

function update(e,dt){
  const f=current(e);
  if(!f||f.native)return;
  f.elapsed+=Math.max(0,dt);
  const t=Math.min(1,f.elapsed/FLIGHT_SECONDS);
  advance(e,f,t,f.dx,f.dz);
  if(e.carrier&&t<1){
    if(!e.impactLift){
      e.impactLift=new TransformNode('heavy-hit-lift',e.world.scene);
      e.impactLift.parent=e.actor;e.carrier.parent=e.impactLift;
    }
    e.impactLift.position.y=4*f.arc*t*(1-t)/Math.max(.001,Math.abs(e.actor.scaling.y));
    e.impactLift.computeWorldMatrix(true);
  }
  if(t>=1)cancel(e);
}

export const heavyImpacts=Object.freeze({begin,update,nativeStep,cancel,
  wave(e,heading,heavy){return begin(e,heading,null,false,heavy?'storm':'cut');}
});
