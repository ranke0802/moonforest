// People who come together around the hero for a told scene (0.4, user 2026-12-22: the village meets Rika as she comes
// home). A 'scene' step may carry `gather`: [{id, x, z, near, pace}]. While that step waits, those residents stand at
// (x,z) instead of their own place, looking up the road; as the scene opens they come up to her (near: metres, pace:
// metres a second) and face her; when it closes they walk home by the roads and stroll there as before.
//
// Owns nothing: it moves members of the story's cast (story.js) and leans the camera in while the scene is told.
//
// A step may also carry `shots`, one per line of its talk (2026-12-23: the homecoming was told from wherever the player had
// left the camera, so neither the one who spoke nor Rika's face need have been in the picture). {on: a resident's id}: over
// Rika's shoulder at the one who speaks; {on:'hero'}: her face, from among them; {wide:true}: all of them coming up to her;
// {two: id}: she and that one from the side. Cuts, with a slow push inside a shot. The talk's own box and the portrait on the
// left are kept clear: heads high in the picture, right of its middle. Of a few places for the eye the one is taken from which
// nobody stands in the way and no wall lies between (posts of the gate, the palisade).
import {reducedMotion} from './accessibility.js';
import {guideRoadWeight} from './guide-roads.js';
// room: the width a walker keeps from walls (the guide light's own, so its grid is there already). seen: metres within which a
// resident is not simply set down at his post. brisk: his pace on the way there. close: nobody begins to speak from farther off.
const WAY=Object.freeze({room:.34,seen:30,brisk:2.6,close:6.5});
const LEAN=Object.freeze({radius:9.6,beta:1.12,rate:1.6,back:2.4});
const SHOT=Object.freeze({
 on:{beta:1.44,back:1.55,sides:[.34,-.34,.55,-.55,.18],y:.62,shift:.34},
 hero:{beta:1.47,radius:2.05,sides:[.30,-.30,.62,-.62,.95,-.95,0],y:.70,shift:.24},
 two:{beta:1.45,radius:3.5,sides:[1.5708,-1.5708,1.25,-1.25,1.9,-1.9],y:.58,shift:.36},
 wide:{beta:1.25,radius:5.4,sides:[.42,-.42,.75,-.75,0],y:.50,shift:.5},
});
const NEARER=[1,.8,1.25],CLEAR=.55,PASS=.40,PUSH=.055,PUSH_SECONDS=7;
// How near (x,z) comes to the line from a to b.
const beside=(x,z,ax,az,bx,bz)=>{const vx=bx-ax,vz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(ax+vx*k-x,az+vz*k-z);};
export function createGather({api,cast,log}){
 const view={on:false,shots:null,line:-1,time:0,alpha:0,beta:0,radius:0,turn:null,saved:null},focus={x:0,y:0,z:0,snap:false},spots=[];
 const lean={on:false,radius:null,beta:null,left:0};let rows=null,step=null,waiting=null;
 const post=(npc,now=log.step())=>now?.gather?.find(row=>row.id===npc.id)??null;
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 function send(member,x,z,{yaw,speed,via=null}){
  if(typeof member.visual.walkTo==='function')member.visual.walkTo(x,z,{yaw,heightAt:ground,speed,via});
  else member.visual.place(x,ground(x,z),z,yaw);
 }
 // The corners between two places, by the roads and round the houses; null: no way. Until 2026-12-23 the width was not given, the
 // straight line counted as free, and people went home through the houses (user).
 function way(from,to){
  const nav=api.world?.navigation;if(!nav)return [];
  try{
   const roads=nav.pathPreferring?guideRoadWeight(api.world.mapId):null,a={x:from.x,z:from.z},path=roads?nav.pathPreferring(a,to,WAY.room,roads):nav.path?.(a,to,WAY.room);
   if(!nav.path)return [];return path?.length?path.slice(0,-1).map(p=>({x:p.x,z:p.z})):null;
  }catch{return [];}
 }
 const seen=(x,z)=>{
  const camera=api.world?.camera,eye=camera?.globalPosition??camera?.position,aim=camera?.target;if(!eye||!aim)return false;
  const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz),fx=aim.x-eye.x,fz=aim.z-eye.z,f=Math.hypot(fx,fz)||1;return d<WAY.seen&&(d<2||(dx*fx+dz*fz)/(d*f)>.55);
 };
 // The step that waits for them has begun, in the middle of a visit or as she comes in (user 2026-12-23: she was greeted at the
 // gate by two who stood in front of their house): they are at their posts. In her sight they walk there.
 function toPosts(now){
  for(const row of now.gather){
   const member=cast.find(one=>one.npc.id===row.id);if(!member)continue;
   const from=member.visual.position??member,far=Math.hypot(row.x-from.x,row.z-from.z);if(far<.6)continue;
   member.visual.roam?.(null);member.walkingIn=null;
   const via=seen(from.x,from.z)||seen(row.x,row.z)?way(from,row):null;
   if(via&&far<WAY.seen)send(member,row.x,row.z,{yaw:row.yaw??0,speed:Math.max(WAY.brisk,row.pace??0),via});
   else{member.visual.place(row.x,ground(row.x,row.z),row.z,row.yaw??0);member.x=row.x;member.z=row.z;}
  }
 }
 function frame(camera){
  camera.alpha=view.alpha;camera.beta=view.beta;camera.radius=view.radius*(reducedMotion()?1:1-PUSH*Math.min(1,view.time/PUSH_SECONDS));
  camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0;
 }
 // Back to the play's own view, as a cut.
 function endView(){
  view.shots=null;view.turn=null;const was=view.saved,camera=api.world?.camera;view.saved=null;if(!view.on){view.on=false;return;}view.on=false;api.viewPartner?.(null);
  if(camera&&was){camera.lowerRadiusLimit=was.lower;camera.upperRadiusLimit=was.upper;camera.upperBetaLimit=was.betaUpper;camera.minZ=was.minZ;camera.radius=was.radius;camera.beta=was.beta;camera.alpha=was.alpha;}
 }
 return {
  // Where a resident stands while the step waits: his post (no strolling), or his own place.
  place(npc){const row=post(npc);return row?{...npc,x:row.x,z:row.z,yaw:row.yaw??0,roam:false}:npc;},
  begin(now){
   if(!now?.gather)return;const hero=api.getPlayer?.()?.position;if(!hero)return;step=now;rows=[];spots.length=0;
   for(const row of now.gather){
    const member=cast.find(one=>one.npc.id===row.id);if(!member)continue;
    member.visual.roam?.(null);
    let from=member.visual.position??member,dx=from.x-hero.x,dz=from.z-hero.z,d=Math.hypot(dx,dz)||1;const near=Math.min(d,row.near??1.6);
    // Still on his way: he is there for his first word, not a street away.
    if(d>WAY.close){
     const nav=api.world?.navigation,k=WAY.close/d,spot={x:hero.x+dx*k,z:hero.z+dz*k};let to=spot;
     if(nav?.segmentClear?.({x:hero.x,z:hero.z},spot,WAY.room)===false){const line=way(hero,from)??[];let left=WAY.close,at=hero;to={x:hero.x+dx/d*near,z:hero.z+dz/d*near};for(const p of line){const l=Math.hypot(p.x-at.x,p.z-at.z);if(l>=left){to={x:at.x+(p.x-at.x)*left/l,z:at.z+(p.z-at.z)*left/l};break;}left-=l;at=p;to={x:p.x,z:p.z};}}
     member.visual.place(to.x,ground(to.x,to.z),to.z,Math.atan2(hero.x-to.x,hero.z-to.z));member.x=to.x;member.z=to.z;from=to;dx=to.x-hero.x;dz=to.z-hero.z;d=Math.hypot(dx,dz)||1;
    }
    const x=hero.x+dx/d*near,z=hero.z+dz/d*near;rows.push(member);spots.push({id:row.id,x,z,height:member.visual.height??1.65});
    if(d-near>.25)send(member,x,z,{yaw:Math.atan2(hero.x-x,hero.z-z),speed:row.pace??1.6});
   }
   const camera=api.world?.camera;
   if(camera&&now.shots&&spots.length&&Number.isFinite(camera.radius)){
    view.shots=now.shots;view.line=-1;view.saved={radius:camera.radius,beta:camera.beta,alpha:camera.alpha,upper:camera.upperRadiusLimit,lower:camera.lowerRadiusLimit,betaUpper:camera.upperBetaLimit,minZ:camera.minZ};
    // She turns to those who come.
    let x=0,z=0;for(const spot of spots){x+=spot.x-hero.x;z+=spot.z-hero.z;}view.turn=Math.atan2(x,z);this.line(0);
   }else if(camera&&Number.isFinite(camera.radius)&&rows.length){lean.on=true;lean.radius=camera.radius;lean.beta=camera.beta;lean.left=0;}
  },
  // The talk's line `index` is up (dialogue.js onLine): its shot. A line without one keeps the picture.
  line(index){
   const shot=view.shots?.[index],hero=api.getPlayer?.()?.position,camera=api.world?.camera;if(!shot||!hero||!camera||index===view.line)return;
   const S=shot.wide?SHOT.wide:shot.two?SHOT.two:shot.on==='hero'?SHOT.hero:SHOT.on,who=spots.find(spot=>spot.id===(shot.two??(shot.on==='hero'?shot.from:shot.on)))??spots[0];
   let mx=0,mz=0;for(const spot of spots){mx+=spot.x/spots.length;mz+=spot.z/spots.length;}
   const face=S===SHOT.hero,two=S===SHOT.two,wide=S===SHOT.wide,d=Math.hypot(who.x-hero.x,who.z-hero.z)||1;
   // What is looked at, and the side the eye is on when nothing is in the way.
   const tx=face?hero.x:two?(hero.x+who.x)/2:wide?hero.x+(mx-hero.x)*.55:who.x,tz=face?hero.z:two?(hero.z+who.z)/2:wide?hero.z+(mz-hero.z)*.55:who.z;
   const from=face?Math.atan2(who.z-hero.z,who.x-hero.x):wide?Math.atan2(hero.z-mz,hero.x-mx):Math.atan2(hero.z-who.z,hero.x-who.x),wanted=(S.radius??d+S.back)*(shot.near??1);
   let best=null,radius=wanted,least=-Infinity;const nav=api.world?.navigation;
   for(let j=0;j<NEARER.length;j++)for(let i=0;i<S.sides.length;i++){
    const alpha=from+(shot.side??1)*S.sides[i],off=wanted*NEARER[j]*Math.sin(S.beta),ex=tx+Math.cos(alpha)*off-Math.sin(alpha)*S.shift,ez=tz+Math.sin(alpha)*off+Math.cos(alpha)*S.shift;let score=-i*.05-j*.12;
    for(const spot of spots){score+=Math.min(0,Math.hypot(ex-spot.x,ez-spot.z)-CLEAR)*4;if(!wide&&spot!==who||face)score+=Math.min(0,beside(spot.x,spot.z,ex,ez,tx,tz)-PASS)*4;}
    if(!face)score+=Math.min(0,Math.hypot(ex-hero.x,ez-hero.z)-CLEAR)*4;
    if(nav?.segmentClear?.({x:hero.x,y:0,z:hero.z},{x:ex,y:0,z:ez},.12,true)===false)score-=3;
    if(score>least){least=score;best=alpha;radius=wanted*NEARER[j];}
   }
   const height=face||wide?1.62:two?1.62:who.height;
   // Screen left is (-sin alpha, cos alpha): the point looked at moves there, the people to the right of the portrait.
   focus.x=tx-Math.sin(best)*S.shift;focus.z=tz+Math.cos(best)*S.shift;focus.y=ground(tx,tz)+height*S.y;focus.snap=true;
   view.line=index;view.time=0;view.on=true;view.alpha=best;view.beta=S.beta;view.radius=radius;
   camera.lowerRadiusLimit=Math.min(view.saved.lower??.3,.3);camera.upperBetaLimit=Math.max(camera.upperBetaLimit??0,1.6);camera.minZ=Math.min(camera.minZ??.1,.1);
   api.viewPartner?.(face?null:{x:who.x,y:ground(who.x,who.z),z:who.z},who.height);frame(camera);
  },
  end(){
   endView();if(!rows)return;const was=step;
   for(const member of rows){
    if(!cast.includes(member))continue;const {npc}=member,from=member.visual.position??member,home={x:npc.x,z:npc.z},far=Math.hypot(home.x-from.x,home.z-from.z);
    const row=was.gather.find(one=>one.id===npc.id),speed=Math.min(1.9,Math.max(1.2,row?.pace??1.4));
    const via=way(from,home);
    // No way there on foot: he is at home when she looks again, not walking through a wall.
    if(!via&&far>=.4){member.visual.place(home.x,ground(home.x,home.z),home.z,npc.yaw??0);member.x=home.x;member.z=home.z;continue;}
    let distance=0,at=from;for(const p of [...(via??[]),home]){distance+=Math.hypot(p.x-at.x,p.z-at.z);at=p;}
    if(far<.4)continue;
    send(member,home.x,home.z,{yaw:npc.yaw??0,speed,via});member.walkingIn={spot:home,left:distance/speed+8,ready:true,home:true};
   }
   rows=null;step=null;if(lean.on){lean.on=false;lean.left=1.2;}
  },
  update(dt){
   const now=log.step();if(now!==waiting&&cast.length){waiting=now;if(now?.gather&&!rows)toPosts(now);}
   if(view.shots&&dt>0){
    const player=api.getPlayer?.();if(view.turn!==null&&player?.rotation){const by=Math.atan2(Math.sin(view.turn-player.rotation.y),Math.cos(view.turn-player.rotation.y));player.rotation.y+=by*(1-Math.exp(-6*dt));if(Math.abs(by)<.01)view.turn=null;}
    if(view.on&&api.world?.camera){view.time+=dt;frame(api.world.camera);}
   }
   const camera=api.world?.camera;if(!camera||lean.radius===null||!(dt>0))return;
   if(lean.on){const k=1-Math.exp(-LEAN.rate*dt);camera.radius+=(Math.min(lean.radius,LEAN.radius)-camera.radius)*k;camera.beta+=(Math.max(lean.beta,LEAN.beta)-camera.beta)*k;}
   else if(lean.left>0){lean.left-=dt;const k=1-Math.exp(-LEAN.back*dt);camera.radius+=(lean.radius-camera.radius)*k;camera.beta+=(lean.beta-camera.beta)*k;if(lean.left<=0){lean.radius=lean.beta=null;}}
  },
  clear(){endView();spots.length=0;const camera=api.world?.camera;if(camera&&lean.radius!==null){camera.radius=lean.radius;camera.beta=lean.beta;}lean.on=false;lean.radius=lean.beta=null;lean.left=0;rows=null;step=null;waiting=null;},
  get active(){return !!rows;},
  // The point main.js follows exactly while a shot is up; null: the play's own view.
  get cameraFocus(){return view.on?focus:null;},get shotUp(){return view.on;},
 };
}
