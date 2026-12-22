// The companion who is not being played (0.4, chapter 2): keeps near the one who is, and fights beside them.
// Pure decisions over an injected navigation: no scene, no DOM. The party moves the body and lands the blows.
//
// - blade: closes with the foe nearest the leader, strikes, steps off and circles before the next cut.
// - light: keeps its distance, looses a bolt, heals the leader when hurt.
// Foes keep their attention on the player; a companion never draws or takes a blow in play (only the story does that).
export const ALLY=Object.freeze({
 follow:Object.freeze({start:3.1,stop:2.0,run:4.4,lost:20,walkSpeed:1.75,runSpeed:4.9}),
 blade:Object.freeze({seek:10.5,reach:1.25,wait:[.55,1.15],circle:1.05}),
 light:Object.freeze({seek:13,near:4.2,far:9.5,wait:[1.7,2.6],heal:.5,healWait:18}),
 radius:.34,repath:.6,stuck:2.6,
});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createAlly({style='blade',random=Math.random}={}){
 const self={x:0,z:0,yaw:0},before={x:0,z:0},goal={x:0,z:0};
 const out={gait:'idle',act:null,target:null,speed:0,face:null,placed:false};
 let speed=0,wait=.6,healWait=4,path=null,pathAt=0,clock=0,stuck=0,moving=false,busy=0,side=1,sideFor=0,target=null,post=false;
 const between=([a,b])=>a+random()*(b-a);
 function choose(foes,leader,seek){
  let best=null,score=Infinity;
  if(foes)for(const foe of foes){
   if(!foe?.active||!(foe.brain?.hp>0)||foe.renderVisible===false)continue;
   const p=foe.actor.position,toLeader=flat(p,leader);if(toLeader>seek)continue;
   const value=toLeader*.6+flat(p,self)*.5+(foe===target?-1.6:0);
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
 return {
  self,get target(){return target;},get busy(){return busy>0;},get style(){return style;},
  // At a post of their own until the leader comes near (a companion met on the way).
  stand(){post=true;},get posted(){return post;},
  set(x,z,yaw){post=false;self.x=x;self.z=z;self.yaw=yaw;speed=0;path=null;stuck=0;moving=false;busy=0;target=null;wait=.5;},
  // The body is doing something for this long (a stroke, a cast, a fall).
  hold(seconds){busy=seconds;},
  rest(seconds){wait=Math.max(wait,seconds);},
  // Pushed along by a lunge (metres along its heading), kept out of walls.
  lunge(distance,navigation,limit){before.x=self.x;before.z=self.z;self.x+=Math.sin(self.yaw)*distance;self.z+=Math.cos(self.yaw)*distance;navigation?.constrain?.(self,before,ALLY.radius,limit?.(before));},
  // leader: {x,z,yaw,hurt 0..1}; foes: encounters or null outside a fight.
  update(dt,{leader,foes=null,navigation=null,limit=null,calm=false}){
   clock+=dt;busy=Math.max(0,busy-dt);wait=Math.max(0,wait-dt);healWait=Math.max(0,healWait-dt);sideFor-=dt;
   out.act=null;out.face=null;out.placed=false;out.speed=0;out.gait='idle';
   const F=ALLY.follow,gap=flat(self,leader);
   if(post){if(gap<9)post=false;else{out.target=null;return out;}}
   if(gap>F.lost||stuck>ALLY.stuck){
    // Lost behind a wall or far off: back beside the leader, on the side away from their view.
    const spot={x:leader.x-Math.sin(leader.yaw)*1.7+Math.cos(leader.yaw)*.8,z:leader.z-Math.cos(leader.yaw)*1.7-Math.sin(leader.yaw)*.8},free=navigation?.findFree?navigation.findFree(spot,ALLY.radius,limit?.(spot)):spot;
    self.x=free.x;self.z=free.z;self.yaw=leader.yaw;stuck=0;path=null;speed=0;out.placed=true;
   }
   if(busy>0){out.target=target;return out;}
   const rule=ALLY[style],foe=calm?(target=null):choose(foes,leader,rule.seek);out.target=foe;
   if(style==='light'&&!calm&&foes&&leader.hurt>=rule.heal&&healWait<=0&&gap<12){healWait=rule.healWait;wait=Math.max(wait,.8);out.act='heal';return out;}
   if(foe){
    const p=foe.actor.position,d=flat(self,p),toward=Math.atan2(p.x-self.x,p.z-self.z),body=Math.max(.3,foe.bodyRadius??foe.radius??.45);out.face=toward;
    if(style==='blade'){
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
    else{speed=0;stuck=0;}
   }
   if(out.face!==null){const turn=wrap(out.face-self.yaw),rate=(foe?9:7)*dt;self.yaw=wrap(self.yaw+Math.max(-rate,Math.min(rate,turn)));}
   return out;
  },
 };
}
