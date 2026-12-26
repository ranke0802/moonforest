// People who come together around the hero for a told scene (0.4, user 2026-12-22: the village meets Rika as she comes
// home). A 'scene' step may carry `gather`: [{id, x, z, near, pace}]. While that step waits, those residents stand at
// (x,z) instead of their own place, looking up the road (`beside`: he comes with that one, abreast); as the scene opens they come up to her (near: metres, pace:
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
import {inSight,roadWay} from './party/party-ground.js';
import {guideRoadWeight} from './guide-roads.js';
// room: the width a walker keeps from walls (the guide light's own, so its grid is there already). seen: metres within which a
// resident is not simply set down at his post. brisk: his pace on the way there. close: nobody begins to speak from farther off.
const WAY=Object.freeze({room:.34,seen:30,brisk:2.6,close:6.5});
// Two who come together (`beside`: the other's id; user 2026-12-23: their sleeves touched): this one keeps a lane `side` metres
// beside the other's line and half a step back, there and home again. Both aimed at her, so they closed in on each other.
const LANE=Object.freeze({side:1.05,back:.4,least:-.3,most:.55});
const LEAN=Object.freeze({radius:9.6,beta:1.12,rate:1.6,back:2.4});
const SHOT=Object.freeze({
 on:{beta:1.44,back:1.55,sides:[.34,-.34,.55,-.55,.18],y:.62,shift:.34},
 /* Her face is near here: from before it, never at a slant (user 2026-12-24). */
 hero:{beta:1.47,radius:2.05,sides:[.30,-.30,.16,-.16,.35,-.35,0],y:.70,shift:.24},
 two:{beta:1.45,radius:3.5,sides:[1.5708,-1.5708,1.25,-1.25,1.9,-1.9],y:.58,shift:.36},
 wide:{beta:1.25,radius:5.4,sides:[.42,-.42,.75,-.75,0],y:.50,shift:.5},
});
// Since the painting of the speaker is gone from beside the words (2026-12-24) the people stand near the middle again.
const LOOSE=.4;
const AGAIN=7.5;   // seconds; shorter than any clip that is asked for
const NEARER=[1,.8,1.25],CLEAR=.55,PASS=.40,ASIDE=.6,PUSH=.055,PUSH_SECONDS=7;
// Somebody of the village behind her, who is not of the scene (filmed 2026-12-26: the herbalist's head and shoulders on Elena's outline). half: metres from the middle of a body to its side;
// near: from her; steps: how far he goes aside, slowly, while the picture is on the one who speaks first. apart: the angle between two outlines from (ex,ez), below 0 where they meet.
const BEHIND=Object.freeze({half:.36,near:4.5,steps:[.5,.75,1,1.3,1.6],pace:1.2});
const apart=(ex,ez,tx,tz,x,z)=>{const ax=tx-ex,az=tz-ez,bx=x-ex,bz=z-ez,a=Math.hypot(ax,az)||1e-6,b=Math.hypot(bx,bz)||1e-6;return b<a?9:Math.abs(Math.atan2(ax*bz-az*bx,ax*bx+az*bz))-BEHIND.half/a-BEHIND.half/b;};
// How near (x,z) comes to the line from a to b.
const beside=(x,z,ax,az,bx,bz)=>{const vx=bx-ax,vz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(ax+vx*k-x,az+vz*k-z);};
// stroll(member): he goes about his place again.
export function createGather({api,cast,log,stroll=null}){
 const view={on:false,shots:null,line:-1,time:0,acts:0,alpha:0,beta:0,radius:0,turn:null,saved:null},focus={x:0,y:0,z:0,snap:false},spots=[],others=[],asided=[];
 const lean={on:false,radius:null,beta:null,left:0};let rows=null,step=null,waiting=null,pair=null;
 const post=(npc,now=log.step())=>now?.gather?.find(row=>row.id===npc.id)??null;
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 function send(member,x,z,{yaw,speed,via=null}){
  if(typeof member.visual.walkTo==='function')member.visual.walkTo(x,z,{yaw,heightAt:ground,speed,via});
  else member.visual.place(x,ground(x,z),z,yaw);
 }
 // By the roads and round the houses (party-ground.js); null: no way. Until 2026-12-23 the width was not given, the straight line
 // counted as free, and people went home through the houses (user).
 const way=(from,to)=>roadWay(api,from,to,WAY.room),seen=(x,z)=>inSight(api,x,z,WAY.seen);
 // The lane beside a walk (`line`: its corners with both ends) as far as no wall is in it; sign: which side.
 function laneOf(line,sign){
  const nav=api.world?.navigation,out=[];
  for(let i=0;i<line.length;i++){
   const p=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;
   out.push({x:p.x-dz/l*sign*LANE.side,z:p.z+dx/l*sign*LANE.side});if(i&&nav?.segmentClear?.(out[i-1],out[i],WAY.room)===false){out.pop();break;}
  }
  return out;
 }
 const sideOf=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)<0?-1:1;
 // Up to her: his own side, unless the road is on the other one. {from, to}, half a step back; null: no room for two abreast.
 function laneUp(line,at){
  const [a,b]=line,d=Math.hypot(b.x-a.x,b.z-a.z);if(d<.25)return null;
  const own=sideOf(a,b,at),road=guideRoadWeight(api.world?.mapId),bx=(b.x-a.x)/d*LANE.back,bz=(b.z-a.z)/d*LANE.back;let best=null,least=Infinity;
  for(const sign of [own,-own]){const lane=laneOf(line,sign);if(lane.length<2)continue;const cost=(road?road(lane[0].x,lane[0].z)+road(lane[1].x,lane[1].z):0)+(sign===own?0:.3);if(cost<least){least=cost;best=lane;}}
  return best&&{from:{x:best[0].x-bx,z:best[0].z-bz},to:{x:best[1].x-bx,z:best[1].z-bz}};
 }
 // His pace follows the other's, bends included.
 function abreast(){
  const {one,lead,speed}=pair;if(!one.visual.walking){pair=null;return;}
  if(!lead.visual.walking){one.visual.pace?.(speed);return;}
  const a=lead.visual.position,b=one.visual.position;if(!a||!b){pair=null;return;}
  const yaw=lead.visual.yaw,ahead=(b.x-a.x)*Math.sin(yaw)+(b.z-a.z)*Math.cos(yaw)+LANE.back;
  one.visual.pace?.(speed*(1-Math.max(LANE.least,Math.min(LANE.most,ahead))));
 }
 // Whoever stands behind her where her face is to be seen goes a step aside, or is out of the way from one of the places for the eye already.
 const faceShot=(hero,who,swing)=>{const from=Math.atan2(who.z-hero.z,who.x-hero.x)+swing,off=SHOT.hero.radius*Math.sin(SHOT.hero.beta);return [hero.x+Math.cos(from)*off,hero.z+Math.sin(from)*off];};
 function stepAside(now,hero){
  const nav=api.world?.navigation,from=now.shots.filter(shot=>shot.on==='hero').map(shot=>spots.find(spot=>spot.id===shot.from)??spots[0]);
  const free=(x,z)=>from.every(who=>SHOT.hero.sides.some(swing=>apart(...faceShot(hero,who,swing),hero.x,hero.z,x,z)>0));
  for(const member of cast){
   if(rows.includes(member))continue;const at=member.visual.position;if(!at||Math.hypot(at.x-hero.x,at.z-hero.z)>BEHIND.near)continue;
   let x=at.x,z=at.z;
   if(from.length&&!free(x,z)){
    const who=from[0],d=Math.hypot(who.x-hero.x,who.z-hero.z)||1,ax=-(who.z-hero.z)/d,az=(who.x-hero.x)/d,own=(at.x-hero.x)*ax+(at.z-hero.z)*az<0?-1:1;let to=null;
    for(const by of BEHIND.steps){for(const sign of [own,-own]){const tx=at.x+ax*by*sign,tz=at.z+az*by*sign;if(nav?.segmentClear?.({x:at.x,z:at.z},{x:tx,z:tz},WAY.room)!==false&&spots.every(spot=>Math.hypot(spot.x-tx,spot.z-tz)>.9)&&Math.hypot(hero.x-tx,hero.z-tz)>.9&&free(tx,tz)){to={x:tx,z:tz};break;}}if(to)break;}
    if(to){member.visual.roam?.(null);member.walkingIn=null;send(member,to.x,to.z,{yaw:Math.atan2(who.x-to.x,who.z-to.z),speed:BEHIND.pace});rows.push(member);asided.push(member);({x,z}=to);}
   }
   others.push({x,z});
  }
 }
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
   if(!now?.gather)return;const hero=api.getPlayer?.()?.position;if(!hero)return;step=now;rows=[];spots.length=0;others.length=0;pair=null;const lines=new Map();
   for(const row of now.gather){
    const member=cast.find(one=>one.npc.id===row.id);if(!member)continue;
    member.visual.roam?.(null);
    let from=member.visual.position??member,dx=from.x-hero.x,dz=from.z-hero.z,d=Math.hypot(dx,dz)||1;const near=Math.min(d,row.near??1.6),set=d>WAY.close;
    // Still on his way: he is there for his first word, not a street away.
    if(set){
     const nav=api.world?.navigation,k=WAY.close/d,spot={x:hero.x+dx*k,z:hero.z+dz*k};let to=spot;
     if(nav?.segmentClear?.({x:hero.x,z:hero.z},spot,WAY.room)===false){const line=way(hero,from)??[];let left=WAY.close,at=hero;to={x:hero.x+dx/d*near,z:hero.z+dz/d*near};for(const p of line){const l=Math.hypot(p.x-at.x,p.z-at.z);if(l>=left){to={x:at.x+(p.x-at.x)*left/l,z:at.z+(p.z-at.z)*left/l};break;}left-=l;at=p;to={x:p.x,z:p.z};}}
     member.visual.place(to.x,ground(to.x,to.z),to.z,Math.atan2(hero.x-to.x,hero.z-to.z));member.x=to.x;member.z=to.z;from=to;dx=to.x-hero.x;dz=to.z-hero.z;d=Math.hypot(dx,dz)||1;
    }
    let x=hero.x+dx/d*near,z=hero.z+dz/d*near,speed=row.pace??1.6;const lead=lines.get(row.beside),lane=lead?laneUp(lead.line,from):null;
    if(lane){
     x=lane.to.x;z=lane.to.z;speed=lead.speed;
     // Set down anyway, or the first shot is a cut: he is in his lane from the start.
     if(set||now.shots){const s=lane.from;member.visual.place(s.x,ground(s.x,s.z),s.z,Math.atan2(hero.x-s.x,hero.z-s.z));member.x=s.x;member.z=s.z;}
     pair={one:member,lead:lead.member,speed};
    }
    lines.set(row.id,{member,speed,line:[{x:from.x,z:from.z},{x,z}]});rows.push(member);spots.push({id:row.id,x,z,height:member.visual.height??1.65,beside:!!lane});
    if(lane||d-near>.25)send(member,x,z,{yaw:Math.atan2(hero.x-x,hero.z-z),speed});
   }
   const camera=api.world?.camera;
   if(camera&&now.shots&&spots.length&&Number.isFinite(camera.radius)){
    view.shots=now.shots;view.line=-1;view.saved={radius:camera.radius,beta:camera.beta,alpha:camera.alpha,upper:camera.upperRadiusLimit,lower:camera.lowerRadiusLimit,betaUpper:camera.upperBetaLimit,minZ:camera.minZ};
    // She turns to those who come.
    let x=0,z=0;for(const spot of spots){x+=spot.x-hero.x;z+=spot.z-hero.z;}view.turn=Math.atan2(x,z);stepAside(now,hero);this.line(0);
   }else if(camera&&Number.isFinite(camera.radius)&&rows.length){lean.on=true;lean.radius=camera.radius;lean.beta=camera.beta;lean.left=0;}
  },
  // The talk's line `index` is up (dialogue.js onLine): its shot. A line without one keeps the picture.
  line(index){
   const shot=view.shots?.[index],hero=api.getPlayer?.()?.position,camera=api.world?.camera;if(!shot||!hero||!camera||index===view.line)return;
   // act: {a resident's id: the clip} what somebody does with his hands as this is said (cast-models.js gesture).
   if(shot.act)for(const id in shot.act)cast.find(one=>one.npc.id===id)?.visual.gesture?.(shot.act[id]);
   const S=shot.wide?SHOT.wide:shot.two?SHOT.two:shot.on==='hero'?SHOT.hero:SHOT.on,SHIFT=S.shift*LOOSE,who=spots.find(spot=>spot.id===(shot.two??(shot.on==='hero'?shot.from:shot.on)))??spots[0];
   let mx=0,mz=0;for(const spot of spots){mx+=spot.x/spots.length;mz+=spot.z/spots.length;}
   const face=S===SHOT.hero,two=S===SHOT.two,wide=S===SHOT.wide,d=Math.hypot(who.x-hero.x,who.z-hero.z)||1;
   // What is looked at, and the side the eye is on when nothing is in the way.
   const tx=face?hero.x:two?(hero.x+who.x)/2:wide?hero.x+(mx-hero.x)*.55:who.x,tz=face?hero.z:two?(hero.z+who.z)/2:wide?hero.z+(mz-hero.z)*.55:who.z;
   const from=face?Math.atan2(who.z-hero.z,who.x-hero.x):wide?Math.atan2(hero.z-mz,hero.x-mx):Math.atan2(hero.z-who.z,hero.x-who.x),wanted=(S.radius??d+S.back)*(shot.near??1);
   let best=null,radius=wanted,least=-Infinity;const nav=api.world?.navigation;
   for(let j=0;j<NEARER.length;j++)for(let i=0;i<S.sides.length;i++){
    const alpha=from+(shot.side??1)*S.sides[i],off=wanted*NEARER[j]*Math.sin(S.beta),ex=tx+Math.cos(alpha)*off-Math.sin(alpha)*SHIFT,ez=tz+Math.sin(alpha)*off+Math.cos(alpha)*SHIFT;let score=-i*.05-j*.12;
    for(const spot of spots){score+=Math.min(0,Math.hypot(ex-spot.x,ez-spot.z)-CLEAR)*4;if(!wide&&spot!==who||face)score+=Math.min(0,beside(spot.x,spot.z,ex,ez,tx,tz)-PASS)*4;}
    // From the side he who came along is not straight behind the one she talks with (filmed 2026-12-23: one outline with two heads).
    if(two){const f=1.6/(Math.hypot(who.x-ex,who.z-ez)||1);for(const spot of spots)if(spot!==who&&spot.beside)score+=Math.min(0,beside(spot.x,spot.z,who.x,who.z,who.x+(who.x-ex)*f,who.z+(who.z-ez)*f)-ASIDE)*3;}
    if(face)for(const one of others)score+=Math.max(-.3,Math.min(0,apart(ex,ez,tx,tz,one.x,one.z)))*3;
    if(!face)score+=Math.min(0,Math.hypot(ex-hero.x,ez-hero.z)-CLEAR)*4;
    if(nav?.segmentClear?.({x:hero.x,y:0,z:hero.z},{x:ex,y:0,z:ez},.12,true)===false)score-=3;
    if(score>least){least=score;best=alpha;radius=wanted*NEARER[j];}
   }
   const height=face||wide?1.62:two?1.62:who.height;
   // Screen left is (-sin alpha, cos alpha): the point looked at moves there, the people to the right of the portrait.
   focus.x=tx-Math.sin(best)*SHIFT;focus.z=tz+Math.cos(best)*SHIFT;focus.y=ground(tx,tz)+height*S.y;focus.snap=true;
   view.line=index;view.time=view.acts=0;view.on=true;view.alpha=best;view.beta=S.beta;view.radius=radius;
   camera.lowerRadiusLimit=Math.min(view.saved.lower??.3,.3);camera.upperBetaLimit=Math.max(camera.upperBetaLimit??0,1.6);camera.minZ=Math.min(camera.minZ??.1,.1);
   api.viewPartner?.(face?null:{x:who.x,y:ground(who.x,who.z),z:who.z},who.height,face?null:cast.find(one=>one.npc.id===who.id)?.visual.eyes??null);frame(camera);
  },
  // Whoever is still on his way to her is there (a talk begins: talk-shots.js looks at where he stands).
  settle(){
   const hero=api.getPlayer?.()?.position;if(!rows||!hero)return;pair=null;
   for(const spot of spots){const member=rows.find(one=>one.npc.id===spot.id),at=member?.visual.position;if(!at||Math.hypot(at.x-spot.x,at.z-spot.z)<.12&&!member.visual.walking)continue;member.visual.place(spot.x,ground(spot.x,spot.z),spot.z,Math.atan2(hero.x-spot.x,hero.z-spot.z));member.x=spot.x;member.z=spot.z;}
  },
  end(){
   endView();if(!rows)return;const was=step,lines=new Map();pair=null;
   for(const member of rows){
    if(!cast.includes(member))continue;const {npc}=member,from=member.visual.position??member,home={x:npc.x,z:npc.z},far=Math.hypot(home.x-from.x,home.z-from.z);
    const row=was.gather.find(one=>one.id===npc.id);let speed=Math.min(1.9,Math.max(1.2,row?.pace??1.4));
    let via=way(from,home);const lead=lines.get(row?.beside);
    // Home as they came: abreast, on the side he is on, until the other turns in at his door or a wall comes between.
    if(via&&lead&&far>=.4){
     const line=lead.line,lane=laneOf(line,sideOf(line[0],line[1],from)).slice(1,line.length-1),rest=lane.length?way(lane.at(-1),home):null;
     if(rest){via=[...lane,...rest];speed=lead.speed;pair={one:member,lead:lead.member,speed};}
    }
    // No way there on foot: he is at home when she looks again, not walking through a wall.
    if(!via&&far>=.4){member.visual.place(home.x,ground(home.x,home.z),home.z,npc.yaw??0);member.x=home.x;member.z=home.z;continue;}
    let distance=0,at=from;for(const p of [...(via??[]),home]){distance+=Math.hypot(p.x-at.x,p.z-at.z);at=p;}
    if(far<.4)continue;lines.set(npc.id,{member,speed,line:[{x:from.x,z:from.z},...via,home]});
    send(member,home.x,home.z,{yaw:npc.yaw??0,speed,via});member.walkingIn={spot:home,left:distance/speed+8,ready:true,home:true};
   }
   rows=null;step=null;if(lean.on){lean.on=false;lean.left=1.2;}
  },
  update(dt){
   if(!rows)for(let i=asided.length;i--;){const member=asided[i],here=cast.includes(member);if(here&&(member.walkingIn||member.visual.walking))continue;asided.splice(i,1);if(here)stroll?.(member);}
   if(pair&&dt>0)abreast();const now=log.step();if(now!==waiting&&cast.length){waiting=now;if(now?.gather&&!rows)toPosts(now);}
   if(view.shots&&dt>0){
    const player=api.getPlayer?.();if(view.turn!==null&&player?.rotation){const by=Math.atan2(Math.sin(view.turn-player.rotation.y),Math.cos(view.turn-player.rotation.y));player.rotation.y+=by*(1-Math.exp(-6*dt));if(Math.abs(by)<.01)view.turn=null;}
    if(view.on&&api.world?.camera){view.time+=dt;frame(api.world.camera);}
    // What somebody does with his hands goes on for as long as the line is up.
    const act=view.shots[view.line]?.act;if(act&&(view.acts+=dt)>AGAIN){view.acts=0;for(const id in act)cast.find(one=>one.npc.id===id)?.visual.gesture?.(act[id]);}
   }
   const camera=api.world?.camera;if(!camera||lean.radius===null||!(dt>0))return;
   if(lean.on){const k=1-Math.exp(-LEAN.rate*dt);camera.radius+=(Math.min(lean.radius,LEAN.radius)-camera.radius)*k;camera.beta+=(Math.max(lean.beta,LEAN.beta)-camera.beta)*k;}
   else if(lean.left>0){lean.left-=dt;const k=1-Math.exp(-LEAN.back*dt);camera.radius+=(lean.radius-camera.radius)*k;camera.beta+=(lean.beta-camera.beta)*k;if(lean.left<=0){lean.radius=lean.beta=null;}}
  },
  clear(){endView();spots.length=0;others.length=0;asided.length=0;const camera=api.world?.camera;if(camera&&lean.radius!==null){camera.radius=lean.radius;camera.beta=lean.beta;}lean.on=false;lean.radius=lean.beta=null;lean.left=0;rows=null;step=null;waiting=null;pair=null;},
  get active(){return !!rows;},
  // The point main.js follows exactly while a shot is up; null: the play's own view.
  get cameraFocus(){return view.on?focus:null;},get shotUp(){return view.on;},
 };
}
