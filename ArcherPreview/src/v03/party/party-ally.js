// The companion who is not being played (0.4, chapter 2): keeps near the one who is, and fights beside them.
// Pure decisions over an injected navigation: no scene, no DOM. The party moves the body and lands the blows.
//
// - blade: runs at the foe the leader strikes (or the nearest), then fences it (party-duelist.js).
// - light: keeps its distance, looses a bolt, heals the leader when hurt, blesses both as a fight begins (user 2026-12-23).
// Foes keep their attention on the player; a companion never draws or takes a blow in play (only the story does that).
export const ALLY=Object.freeze({
 follow:Object.freeze({start:3.1,stop:2.0,run:4.4,lost:20,walkSpeed:1.75,runSpeed:4.9}),
 blade:Object.freeze({seek:10.5,reach:1.25,wait:[.55,1.15],circle:1.05}),
 light:Object.freeze({seek:13,near:4.2,far:9.5,wait:[1.7,2.6],heal:.38,healWait:15,bless:1.4}),
 // Behind the title: near enough to him for one picture of both (boot-attract.js).
 beside:Object.freeze({seek:13,near:3.1,far:4.5,wait:[1.5,2.2],heal:0,healWait:15,bless:1.4}),
 assist:Object.freeze({seconds:8,reach:26,run:6.6}),
 // Standing, he turns to whom he looks at (party.js) once they have been further aside than a neck goes for a moment:
 // start, stop: radians aside; wait: seconds; rate: radians a second.
 regard:Object.freeze({start:.95,stop:.12,wait:.55,rate:2.3}),
 // Relieved (party.js swap): behind whoever stepped in, eyes on the foe, no blow and no light of theirs for `seconds`; back: metres behind;
 // out, in: from how far off the place they go to it and how near is there; pace, run: metres a second; health, breath: times as fast as else.
 rest:Object.freeze({seconds:3.8,back:2.3,out:.9,in:.3,far:3.2,pace:2.1,run:4.6,alarm:16,health:8,breath:2.5}),
 radius:.34,repath:.6,stuck:2.6,
});
import {DUEL,foeBody} from './party-duelist.js';
import {canStrike as alive} from '../../foe-seen.js';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// duelist (party-duelist.js): how a blade fights once near; without one he makes single cuts.
export function createAlly({style='blade',random=Math.random,duelist=null,close=()=>false}={}){
 const self={x:0,z:0,yaw:0},before={x:0,z:0},goal={x:0,z:0};
 const out={gait:'idle',act:null,target:null,speed:0,face:null,placed:false};
 let focus=null,focusFor=0,speed=0,wait=.6,healWait=4,path=null,pathAt=0,clock=0,stuck=0,moving=false,busy=0,side=1,sideFor=0,target=null,post=false,fought=0,aside=0,turning=false,resting=0,restGoes=false,awayX=0,awayZ=1;
 const hop={t:0,seconds:0,x0:0,z0:0,x1:0,z1:0};
 const between=([a,b])=>a+random()*(b-a);
 // Whom to go for: the one the leader has just struck (from anywhere in sight), then whoever is at the leader's throat,
 // then the nearest. alert: a fight is on; without one only the leader's own target counts.
 function choose(foes,leader,seek,alert){
  let best=null,score=Infinity;if(focusFor<=0||!alive(focus))focus=null;
  if(foes)for(const foe of foes){
   if(!alive(foe))continue;
   const p=foe.actor.position,toLeader=flat(p,leader),mine=foe===focus;if(!mine&&(!alert||toLeader>seek)||mine&&toLeader>ALLY.assist.reach)continue;
   const biting=foe.brain.mode==='attack'&&toLeader<2.9;
   const value=toLeader*.6+flat(p,self)*.5+(foe===target?-1.6:0)+(mine?-9:0)+(biting?-3.2:0);
   if(value<score){score=value;best=foe;}
  }
  return target=best;
 }
 // Where to walk now for `to`: straight when the way is clear, else the next corner of a path.
 function steer(to,navigation){
  if(!navigation?.segmentClear||navigation.segmentClear(self,to,ALLY.radius)){path=null;return to;}
  if(!path||clock>=pathAt){pathAt=clock+ALLY.repath;let found=null;try{found=navigation.path?.(self,to,ALLY.radius);}catch{found=null;}path=found?.length?found.map(p=>({x:p.x,z:p.z})):null;}
  if(!path)return to;
  while(path.length>1&&flat(path[0],self)<.45)path.shift();
  return path[0];
 }
 function walk(to,pace,dt,navigation,limit){
  const next=steer(to,navigation),dx=next.x-self.x,dz=next.z-self.z,d=Math.hypot(dx,dz);
  speed+=(pace-speed)*Math.min(1,dt*9);if(d<1e-3)return 0;
  const step=Math.min(d,speed*dt);before.x=self.x;before.z=self.z;self.x+=dx/d*step;self.z+=dz/d*step;
  navigation?.constrain?.(self,before,ALLY.radius,limit?.(before));
  const went=Math.hypot(self.x-before.x,self.z-before.z);stuck=went<step*.25?stuck+dt:Math.max(0,stuck-dt*2);
  out.face=Math.atan2(dx,dz);return went/Math.max(dt,1e-4);
 }
 // On the spot, step by step, to a place in the world; the body plays its steps while out.gait says 'turn'.
 function regard(dt,at){
  const R=ALLY.regard,off=at&&flat(self,at)>.3?wrap(Math.atan2(at.x-self.x,at.z-self.z)-self.yaw):0,far=Math.abs(off);
  if(turning?far<=R.stop:far<R.start){aside=0;turning=false;}else if(!turning&&(aside+=dt)>=R.wait)turning=true;
  if(!turning)return false;self.yaw=wrap(self.yaw+Math.max(-R.rate*dt,Math.min(R.rate*dt,off)));out.gait='turn';return true;
 }
 // Behind the leader, on the side away from the foe that is nearest to them.
 function recede(dt,leader,foes,navigation,limit){
  const R=ALLY.rest;resting-=dt;let foe=null,near=R.alarm;if(foes)for(const one of foes){if(!alive(one))continue;const d=flat(one.actor.position,leader);if(d<near){near=d;foe=one;}}
  if(!foe){resting=0;return false;}
  const p=foe.actor.position,k=Math.min(1,dt*4),d=Math.max(.2,near);awayX+=((leader.x-p.x)/d-awayX)*k;awayZ+=((leader.z-p.z)/d-awayZ)*k;const l=Math.hypot(awayX,awayZ)||1;
  goal.x=leader.x+awayX/l*R.back;goal.z=leader.z+awayZ/l*R.back;const gap=flat(self,goal),toward=Math.atan2(p.x-self.x,p.z-self.z);if(restGoes?gap<R.in:gap>R.out)restGoes=!restGoes;
  if(restGoes){
   out.speed=walk(goal,gap>R.far?R.run:R.pace,dt,navigation,limit);
   if(gap>R.far)out.gait='run';else if(Math.abs(wrap(out.face-toward))>1.9){out.gait='back';out.face=toward;}else out.gait=out.speed>.25?'walk':'idle';
  }else{speed=0;stuck=0;out.face=toward;}
  // Another of them stands there: beside it, not in it.
  for(const one of foes){
   if(!alive(one))continue;const q=one.actor.position,room=foeBody(one)+.42,dx=self.x-q.x,dz=self.z-q.z,off=Math.hypot(dx,dz);if(off>=room)continue;
   before.x=self.x;before.z=self.z;const by=Math.min(room-off,dt*5),x=off>1e-3?dx/off:awayX/l,z=off>1e-3?dz/off:awayZ/l;self.x+=x*by;self.z+=z*by;navigation?.constrain?.(self,before,ALLY.radius,limit?.(before));
  }
  return true;
 }
 const turned=rate=>{if(out.face!==null){const turn=wrap(out.face-self.yaw);self.yaw=wrap(self.yaw+Math.max(-rate,Math.min(rate,turn)));}return out;};
 return {
  // Nobody plays (somebody is talking in the plain window): he stands, and turns to `at`.
  stay(dt,at=null){out.act=null;out.face=null;out.placed=false;out.speed=0;out.gait='idle';moving=false;speed=0;stuck=0;if(at)regard(dt,at);return out;},
  self,get target(){return target;},get busy(){return busy>0;},get style(){return style;},get pace(){return out.gait==='turn'?0:out.speed;},
  // At a post of their own until the leader comes near (a companion met on the way).
  stand(){post=true;},get posted(){return post;},
  set(x,z,yaw){duelist?.reset();post=false;hop.t=resting=0;restGoes=false;self.x=x;self.z=z;self.yaw=yaw;speed=0;path=null;stuck=0;moving=false;busy=0;target=null;wait=.5;},
  // Relieved: x, z: the way from the foe, one metre long; to {x,z}: where the step back ends, in `quick` seconds.
  relieve(x,z,to=null,quick=0){resting=ALLY.rest.seconds;awayX=x;awayZ=z;restGoes=false;busy=0;target=focus=null;focusFor=0;duelist?.leave();if(to&&quick>0){hop.t=hop.seconds=quick;hop.x0=self.x;hop.z0=self.z;hop.x1=to.x;hop.z1=to.z;}},
  get resting(){return resting>0;},
  // The leader has struck this foe: go for it, wherever it is, and do not wait for a next breath.
  assist(foe){if(!alive(foe)||resting>0)return;if(focus!==foe)wait=Math.min(wait,.12);focus=foe;focusFor=ALLY.assist.seconds;post=false;},
  get focus(){return focus;},get duelist(){return duelist;},
  // The body is doing something for this long (a stroke, a cast, a fall).
  hold(seconds){busy=seconds;},
  rest(seconds){wait=Math.max(wait,seconds);},
  // Pushed along by a lunge (metres along its heading), kept out of walls.
  lunge(distance,navigation,limit){before.x=self.x;before.z=self.z;self.x+=Math.sin(self.yaw)*distance;self.z+=Math.cos(self.yaw)*distance;navigation?.constrain?.(self,before,ALLY.radius,limit?.(before));},
  // leader: {x,z,yaw,hurt 0..1}; foes: encounters or null outside a fight.
  // unblessed: her blessing is not on them and she could give it.
  // regards: a place in the world he looks at while there is nothing to do, or null.
  update(dt,{leader,foes=null,navigation=null,limit=null,calm=false,alert=true,unblessed=false,regards=null}){
   clock+=dt;focusFor=Math.max(0,focusFor-dt);busy=Math.max(0,busy-dt);wait=Math.max(0,wait-dt);healWait=Math.max(0,healWait-dt);sideFor-=dt;
   out.act=null;out.face=null;out.placed=false;out.speed=0;out.gait='idle';
   if(hop.t>0){
    hop.t=Math.max(0,hop.t-dt);const u=1-hop.t/hop.seconds,k=u*(2-u),x=hop.x0+(hop.x1-hop.x0)*k,z=hop.z0+(hop.z1-hop.z0)*k;out.speed=dt>0?Math.hypot(x-self.x,z-self.z)/dt:0;self.x=x;self.z=z;out.gait='back';out.placed=true;out.target=null;return out;
   }
   const F=ALLY.follow,gap=flat(self,leader);
   if(post){if(gap<9)post=false;else{out.target=null;return out;}}
   if(gap>(focus?ALLY.assist.reach+4:F.lost)||stuck>ALLY.stuck){
    // Lost behind a wall or far off: back beside the leader, on the side away from their view.
    const spot={x:leader.x-Math.sin(leader.yaw)*1.7+Math.cos(leader.yaw)*.8,z:leader.z-Math.cos(leader.yaw)*1.7-Math.sin(leader.yaw)*.8},free=navigation?.findFree?navigation.findFree(spot,ALLY.radius,limit?.(spot)):spot;
    self.x=free.x;self.z=free.z;self.yaw=leader.yaw;stuck=0;path=null;speed=0;out.placed=true;
   }
   if(busy>0){out.target=target;return out;}
   if(resting>0&&recede(dt,leader,foes,navigation,limit)){out.target=null;return turned(9*dt);}
   const rule=style==='light'&&close()?ALLY.beside:ALLY[style],foe=calm?(target=null):choose(foes,leader,rule.seek,alert);out.target=foe;
   // The last of them has fallen, or the next is far off: the cut he is in goes through to its end first.
   const cuts=!calm&&!!duelist?.cutting;if(!foe){if(cuts&&duelist.finish(dt)){out.gait='duel';return out;}duelist?.leave();}
   if(style==='light'&&!calm&&foes&&leader.hurt>=rule.heal&&healWait<=0&&gap<12){healWait=rule.healWait;wait=Math.max(wait,.8);out.act='heal';return out;}
   fought=foe&&alert?fought+dt:0;if(style==='light'&&!calm&&unblessed&&fought>rule.bless&&gap<12){fought=0;wait=Math.max(wait,.5);out.act='bless';return out;}
   if(foe){
    const p=foe.actor.position,d=flat(self,p),toward=Math.atan2(p.x-self.x,p.z-self.z),body=Math.max(.3,foe.bodyRadius??foe.radius??.45);out.face=toward;
    if(style==='blade'&&duelist){
     // Run in; from a few metres on the duelist has him.
     if(duelist.engaged?d>DUEL.lost:!duelist.near(foe,d)){if(cuts&&duelist.finish(dt)){out.gait='duel';out.face=null;}else{duelist.leave();out.speed=walk(p,d>6?ALLY.assist.run:F.runSpeed+.7,dt,navigation,limit);out.gait='run';}}
     else{
      let threat=null;for(const other of foes){if(!alive(other))continue;const q=other.actor.position,near=flat(self,q);
       if(!threat&&near<DUEL.void.reach&&other.brain.mode==='attack'&&Math.abs(wrap(Math.atan2(self.x-q.x,self.z-q.z)-(other.actor.rotation?.y??0)))<1)threat=other;}
      const step=duelist.update(dt,{self,foe,d,foes,threat,pace:speed});before.x=self.x;before.z=self.z;self.x+=step.dx;self.z+=step.dz;navigation?.constrain?.(self,before,ALLY.radius,limit?.(before));
      out.gait='duel';out.face=step.yaw;stuck=0;path=null;speed=0;
     }
    }else if(style==='blade'){
     const reach=rule.reach+body;
     if(d<=reach+.12&&wait<=0){self.yaw=toward;wait=between(rule.wait);out.act='strike';return out;}
     if(d>reach+(wait>0?1.1:0)){out.speed=walk(p,d>3.2?F.runSpeed:2.6,dt,navigation,limit);out.gait=out.speed>2.4?'run':out.speed>.2?'walk':'guard';if(d<3)out.face=toward;}
     else{
      // Between cuts: off the line, around the foe, eyes on it.
      if(sideFor<=0){sideFor=1.1+random()*.9;side=random()<.5?-1:1;}
      const a=toward+Math.PI/2*side,back=d<reach-.25?-.8:0;goal.x=self.x+Math.sin(a)*.9+Math.sin(toward)*back;goal.z=self.z+Math.cos(a)*.9+Math.cos(toward)*back;
      out.speed=walk(goal,rule.circle,dt,navigation,limit);out.face=toward;out.gait='guard';
     }
    }else{
     if(d<rule.near){goal.x=self.x-(p.x-self.x)/d*2+(leader.x-self.x)*.25;goal.z=self.z-(p.z-self.z)/d*2+(leader.z-self.z)*.25;out.speed=walk(goal,F.runSpeed*.8,dt,navigation,limit);out.gait=out.speed>2.2?'run':'walk';if(out.speed<.4)out.face=toward;}
     else if(d>rule.far){out.speed=walk(p,F.runSpeed*.85,dt,navigation,limit);out.gait='run';}
     if(wait<=0&&d<rule.seek&&(!navigation?.segmentClear||navigation.segmentClear(self,p,0,true))){self.yaw=toward;wait=between(rule.wait);out.act='cast';out.gait='idle';}
    }
   }else{
    if(moving?gap<F.stop:gap>F.start)moving=!moving;
    if(moving){out.speed=walk(leader,gap>F.run?F.runSpeed*(gap>8?1.25:1):F.walkSpeed,dt,navigation,limit);out.gait=out.speed>2.6?'run':out.speed>.25?'walk':'idle';}
    else{speed=0;stuck=0;if(regards)regard(dt,regards);}
    if(moving||!regards){aside=0;turning=false;}
   }
   if(out.face!==null){const turn=wrap(out.face-self.yaw),rate=(out.gait==='duel'?(duelist.cutting?6:13):foe?9:7)*dt;self.yaw=wrap(self.yaw+Math.max(-rate,Math.min(rate,turn)));}
   return out;
  },
 };
}
