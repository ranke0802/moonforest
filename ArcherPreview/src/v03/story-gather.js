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
// nobody stands in the way and no wall lies between (posts of the gate, the palisade), nor the horse in its shafts (`solid`).
// Whoever is in the way from every one of them is left out of the picture from that cut on (clear-view.js, user 2026-12-29: Jena's head
// hid Jeffrey as he called out the goblins): one of the village until the scene is over, one of the scene for that shot.
// What stands there is no better before a face than somebody is (`things`, lens-things.js; user 2026-12-30, the open leaf of the gate over half of a picture): the place with the least of it is taken,
// and a thing that is still in the way is not in that one picture.
// {on:'elena'}, {on:'joachim'}: the two of chapter 2, whoever of them is played; the other one stands beside the played one (`mate`).
import {reducedMotion} from './accessibility.js';
import {inSight,roadWay} from './party/party-ground.js';
import {guideRoadWeight} from './guide-roads.js';
import {aspectOf,bodyOf,inFrame,judge} from './clear-view.js';
import {crosses,walls} from './talk-shots.js';
import {between,look as through} from './lens-things.js';
import {askew} from './party/stage-lens.js';
// room: the width a walker keeps from walls (the guide light's own, so its grid is there already). seen: metres within which a
// resident is not simply set down at his post. brisk: his pace on the way there. close: nobody begins to speak from farther off.
const WAY=Object.freeze({room:.34,seen:30,brisk:2.6,close:6.5,least:1.15});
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
// .5: from between the two, past her shoulder.
const NEARER=[1,.8,1.25,.64,.5],CLEAR=.55,PASS=.40,ASIDE=.6,PUSH=.055,PUSH_SECONDS=7,FOV=.65;
const ROUND=[.5,.85,1.2,1.6,2,2.5,3];
// What a spoilt picture weighs against the order of the places (a step in it is .05 or .12).
const COST=Object.freeze({hidden:1.6,frame:4,wall:3,solid:4,post:.15,askew:.5,thing:1.4});
// He who is beside the played one: across and back from her, metres.
const MATE=Object.freeze([[.95,.1],[-.95,.1],[.8,.45],[-.8,.45],[1.2,-.1],[-1.2,-.1]].map(Object.freeze));
// Somebody of the village behind her, who is not of the scene (filmed 2026-12-26: the herbalist's head and shoulders on Elena's outline). half: metres from the middle of a body to its side;
// near: from her; steps: how far he goes aside, slowly, while the picture is on the one who speaks first. apart: the angle between two outlines from (ex,ez), below 0 where they meet.
const BEHIND=Object.freeze({half:.36,near:4.5,steps:[.5,.75,1,1.3,1.6],pace:1.2});
const apart=(ex,ez,tx,tz,x,z)=>{const ax=tx-ex,az=tz-ez,bx=x-ex,bz=z-ez,a=Math.hypot(ax,az)||1e-6,b=Math.hypot(bx,bz)||1e-6;return b<a?9:Math.abs(Math.atan2(ax*bz-az*bx,ax*bx+az*bz))-BEHIND.half/a-BEHIND.half/b;};
// How near (x,z) comes to the line from a to b.
const beside=(x,z,ax,az,bx,bz)=>{const vx=bx-ax,vz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(ax+vx*k-x,az+vz*k-z);};
// stroll(member): he goes about his place again.
// mate(): who is with her, {id,x,z,height}, or null; stand({x,z,yaw,at}): he goes there, null: he is free again. played(): 'elena', 'joachim'.
// solid(): what else stands there ([{x,z,yaw,wide,back,ahead}]) or null. things(x,z): what stands round there by its own triangles (lens-things.js), or null. veil(member, on): left out of the picture. heroHeight(): of the one who is played.
export function createGather({api,cast,log,stroll=null,mate=()=>null,stand=()=>false,played=()=>null,solid=()=>null,things=()=>null,veil=(member,on)=>member.visual?.veil?.(on),heroHeight=()=>1.7}){
 const view={on:false,shots:null,line:-1,time:0,acts:0,alpha:0,beta:0,radius:0,turn:null,saved:null},focus={x:0,y:0,z:0,snap:false},spots=[],others=[],asided=[];
 const veiled=new Set(),gone=new Set(),film={them:{x:0,z:0},partner:{x:0,z:0}};let fellow=null;
 const lean={on:false,radius:null,beta:null,left:0};let rows=null,step=null,waiting=null,pair=null;
 // A clear way between two who talk, wide enough for a body beside a wall, the horse and the wagon.
 let about=null;/* the things round her, from the moment a scene opens */
 const open=(a,b)=>{const boxes=solid();if(boxes)for(const box of boxes)if(crosses(box,a,b,WAY.room))return false;if(about&&between(about,a,b,ground(a.x,a.z)+1.3))return false;return api.world?.navigation?.segmentClear?.({x:a.x,z:a.z},{x:b.x,z:b.z},.2)!==false;};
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
   others.push({x,z,member});
  }
 }
 // Out of the picture and in it again, both only at a cut. kept: it stays so until the scene is over.
 function show(member){if(veiled.delete(member))veil(member,false);}
 const showAll=()=>{for(const member of [...veiled])show(member);putBack();};
 const putBack=()=>{for(const thing of gone)thing.hide(false);gone.clear();};
 // He who is with her stands beside her, off the line to those who come, while the scene has its shots.
 function besideHer(hero){
  fellow=null;const one=mate();if(!one||!view.shots?.some(shot=>shot.on===one.id||shot.two===one.id))return;let mx=0,mz=0;for(const spot of spots){mx+=spot.x/spots.length;mz+=spot.z/spots.length;}
  const d=Math.hypot(mx-hero.x,mz-hero.z)||1,ux=(mx-hero.x)/d,uz=(mz-hero.z)/d,nav=api.world?.navigation;
  for(const [across,back] of MATE){
   const x=hero.x-uz*across-ux*back,z=hero.z+ux*across-uz*back;if(nav?.segmentClear?.({x:hero.x,z:hero.z},{x,z},WAY.room)===false||spots.some(spot=>Math.hypot(spot.x-x,spot.z-z)<.8))continue;
   if(stand({x,z,yaw:Math.atan2(mx-x,mz-z),at:{x:mx,z:mz}})===false)return;fellow={id:one.id,x,z,height:one.height??1.7};return;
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
  showAll();
  view.shots=null;view.turn=null;const was=view.saved,camera=api.world?.camera;view.saved=null;if(!view.on){view.on=false;return;}view.on=false;api.viewPartner?.(null);
  if(camera&&was){camera.lowerRadiusLimit=was.lower;camera.upperRadiusLimit=was.upper;camera.upperBetaLimit=was.betaUpper;camera.minZ=was.minZ;camera.radius=was.radius;camera.beta=was.beta;camera.alpha=was.alpha;}
 }
 return {
  // Where a resident stands while the step waits: his post (no strolling), or his own place.
  place(npc){const row=post(npc);return row?{...npc,x:row.x,z:row.z,yaw:row.yaw??0,roam:false}:npc;},
  // said: who has the first word.
  begin(now,said=null){
   if(!now?.gather)return;const hero=api.getPlayer?.()?.position;if(!hero)return;step=now;rows=[];spots.length=0;others.length=0;pair=null;about=now.shots?things(hero.x,hero.z):null;if(!about?.length)about=null;const lines=new Map();
   for(const row of now.gather){
    const member=cast.find(one=>one.npc.id===row.id);if(!member)continue;
    member.visual.roam?.(null);
    let from=member.visual.position??member,dx=from.x-hero.x,dz=from.z-hero.z,d=Math.hypot(dx,dz)||1;const close=!!now.shots&&d<WAY.least,near=close?WAY.least:Math.min(d,row.near??1.6),set=d>WAY.close;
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
    // Not on the other side of the horse, nor of a wall, from her: round her until there is a clear way between the two. The first shot is a cut: he comes up from there.
    // She stood nearly in him: he is a step back from her as the picture opens.
    if(close&&open(hero,{x,z})){member.visual.place(x,ground(x,z),z,Math.atan2(hero.x-x,hero.z-z));member.x=x;member.z=z;from={x,z};}
    if(!lane&&now.shots&&!open(hero,{x,z})){
     const own=Math.atan2(x-hero.x,z-hero.z);
     find:for(const by of ROUND)for(const sign of [1,-1]){
      const a=own+by*sign,to={x:hero.x+Math.sin(a)*near,z:hero.z+Math.cos(a)*near};if(!open(hero,to)||spots.some(spot=>Math.hypot(spot.x-to.x,spot.z-to.z)<.9))continue;
      const out={x:hero.x+Math.sin(a)*(near+.7),z:hero.z+Math.cos(a)*(near+.7)},start=open(hero,out)?out:to;x=to.x;z=to.z;
      member.visual.place(start.x,ground(start.x,start.z),start.z,Math.atan2(hero.x-start.x,hero.z-start.z));member.x=start.x;member.z=start.z;from=start;break find;
     }
    }
    lines.set(row.id,{member,speed,line:[{x:from.x,z:from.z},{x,z}]});rows.push(member);spots.push({id:row.id,x,z,height:member.visual.height??1.65,beside:!!lane});
    if(lane||Math.hypot(from.x-x,from.z-z)>.25)send(member,x,z,{yaw:Math.atan2(hero.x-x,hero.z-z),speed});
   }
   const camera=api.world?.camera;
   if(camera&&now.shots&&spots.length&&Number.isFinite(camera.radius)){
    view.shots=now.shots;view.line=-1;view.saved={radius:camera.radius,beta:camera.beta,alpha:camera.alpha,upper:camera.upperRadiusLimit,lower:camera.lowerRadiusLimit,betaUpper:camera.upperBetaLimit,minZ:camera.minZ};
    // She turns to those who come.
    let x=0,z=0;for(const spot of spots){x+=spot.x-hero.x;z+=spot.z-hero.z;}view.turn=Math.atan2(x,z);stepAside(now,hero);besideHer(hero);this.line(0,said);
   }else if(camera&&Number.isFinite(camera.radius)&&rows.length){lean.on=true;lean.radius=camera.radius;lean.beta=camera.beta;lean.left=0;}
  },
  // The talk's line `index` is up (dialogue.js onLine): its shot. A line without one keeps the picture. said: who says it.
  line(index,said=null){
   const shot=view.shots?.[index],hero=api.getPlayer?.()?.position,camera=api.world?.camera;if(!shot||!hero||!camera||index===view.line)return;
   // act: {a resident's id: the clip} what somebody does with his hands as this is said (cast-models.js gesture).
   if(shot.act)for(const id in shot.act)cast.find(one=>one.npc.id===id)?.visual.gesture?.(shot.act[id]);
   const self=shot.on==='hero'||shot.on!==undefined&&shot.on===played(),other=!self&&fellow&&shot.on===fellow.id?fellow:null,face=self||!!other,two=!face&&!!shot.two,wide=!face&&!!shot.wide;
   const S=wide?SHOT.wide:two?SHOT.two:face?SHOT.hero:SHOT.on,SHIFT=S.shift*LOOSE,who=spots.find(spot=>spot.id===(shot.two??(face?shot.from:shot.on)))??spots[0];
   let mx=0,mz=0;for(const spot of spots){mx+=spot.x/spots.length;mz+=spot.z/spots.length;}
   const me=other??hero,d=Math.hypot(who.x-hero.x,who.z-hero.z)||1,nav=api.world?.navigation,aspect=aspectOf(camera),fov=camera.fov??FOV,boxes=solid(),tall=heroHeight()??1.7;
   // What is looked at, and the side the eye is on when nothing is in the way.
   const tx=face?me.x:two?(hero.x+who.x)/2:wide?hero.x+(mx-hero.x)*.55:who.x,tz=face?me.z:two?(hero.z+who.z)/2:wide?hero.z+(mz-hero.z)*.55:who.z;
   // Two beside each other are as wide as before in a picture that is less wide.
   const from=face?Math.atan2(who.z-me.z,who.x-me.x):wide?Math.atan2(hero.z-mz,hero.x-mx):Math.atan2(hero.z-who.z,hero.x-who.x),wanted=(S.radius??d+S.back)*(shot.near??1)*(two||wide?Math.max(1,16/9/aspect):1);
   const height=other?other.height:face&&tall>1.75?tall-.04:face||wide||two?1.62:who.height,ty=ground(tx,tz)+height*S.y;
   // Everybody who is there, as bodies. The one it is about, or, where all are seen, the one who speaks.
   const her={...bodyOf(hero,tall,ground(hero.x,hero.z)),listens:!face},all=[her],row=new Map();
   for(const spot of spots){const body={...bodyOf(spot,spot.height,ground(spot.x,spot.z)),listens:face&&spot===who};all.push(body);row.set(spot,body);}
   if(fellow){const body=bodyOf(fellow,fellow.height,ground(fellow.x,fellow.z));all.push(body);row.set(fellow,body);}
   for(const one of others)all.push(row.set(one,bodyOf(one,one.member?.visual.height??1.7,ground(one.x,one.z))).get(one));
   const talks=wide&&said?spots.find(spot=>cast.find(one=>one.npc.id===spot.id)?.npc.name===said)??who:who,subject=face?other?row.get(other):her:row.get(talks),second=two?her:null,seen={fov,aspect,bad:null},eye={x:0,y:0,z:0},aim={x:0,y:ty,z:0};
   const place=(alpha,radius)=>{const off=radius*Math.sin(S.beta);aim.x=tx-Math.sin(alpha)*SHIFT;aim.z=tz+Math.cos(alpha)*SHIFT;eye.x=aim.x+Math.cos(alpha)*off;eye.z=aim.z+Math.sin(alpha)*off;eye.y=ty+radius*Math.cos(S.beta);};
   const wrong=()=>judge(subject,all,eye,aim,seen)+(second?judge(second,all,eye,aim,seen):0);
   let best=null,radius=wanted,least=-Infinity;
   for(let j=0;j<NEARER.length;j++){
    if((two||wide)&&NEARER[j]<.8)continue;
    for(let i=0;i<S.sides.length;i++){
     const alpha=from+(shot.side??1)*S.sides[i];place(alpha,wanted*NEARER[j]);const ex=eye.x,ez=eye.z;let score=-i*.05-j*.12;
     for(const spot of spots){score+=Math.min(0,Math.hypot(ex-spot.x,ez-spot.z)-CLEAR)*4;if(!wide&&spot!==who||face)score+=Math.min(0,beside(spot.x,spot.z,ex,ez,tx,tz)-PASS)*4;}
     // From the side he who came along is not straight behind the one she talks with (filmed 2026-12-23: one outline with two heads).
     if(two){const f=1.6/(Math.hypot(who.x-ex,who.z-ez)||1);for(const spot of spots)if(spot!==who&&spot.beside)score+=Math.min(0,beside(spot.x,spot.z,who.x,who.z,who.x+(who.x-ex)*f,who.z+(who.z-ez)*f)-ASIDE)*3;}
     if(face)for(const one of others)score+=Math.max(-.3,Math.min(0,apart(ex,ez,tx,tz,one.x,one.z)))*3;
     if(!face||other)score+=Math.min(0,Math.hypot(ex-hero.x,ez-hero.z)-CLEAR)*4;
     if(nav?.segmentClear?.({x:hero.x,y:0,z:hero.z},{x:ex,y:0,z:ez},.12,true)===false)score-=COST.wall;
     // The rule: nobody before the one who speaks, nothing between him and the lens, he in the picture.
     score-=wrong()*COST.hidden;if(!inFrame(subject,eye,aim,fov,aspect)||second&&!inFrame(second,eye,aim,fov,aspect))score-=COST.frame;
     if(nav?.segmentClear&&!nav.segmentClear({x:ex,y:0,z:ez},{x:subject.x,y:0,z:subject.z},.06,true))score-=COST.wall;
     if(boxes)for(const box of boxes)if(crosses(box,subject,eye,.12))score-=COST.solid;
     if(nav?.segmentClear&&!wide)score-=COST.post*walls(eye,subject,(a,b,room)=>nav.segmentClear({x:a.x,y:0,z:a.z},{x:b.x,y:0,z:b.z},room,true)!==false);
     if(!wide&&!two){const to=face?who:hero;if(askew({role:null,head:{x:subject.x,y:eye.y,z:subject.z},face:Math.atan2(to.x-subject.x,to.z-subject.z)},eye,fov))score-=COST.askew;}
     // Asked last, of a place that is better than those before it: what stands between it and them.
     if(about&&score>least)score-=(through(about,eye,aim,subject,seen).cost+(second?through(about,eye,aim,second,seen).cost:0))*COST.thing;
     if(score>least){least=score;best=alpha;radius=wanted*NEARER[j];}
    }
   }
   // Screen left is (-sin alpha, cos alpha): the point looked at moves there, the people to the right of the portrait.
   place(best,radius);focus.x=aim.x;focus.z=aim.z;focus.y=ty;focus.snap=true;film.them.x=eye.x;film.them.z=eye.z;film.partner.x=tx;film.partner.z=tz;
   // Who is still in the way of it: he is not in this picture. He who is on his way somewhere is asked for where he is now, too.
   const spoils=new Set();seen.bad=one=>spoils.add(one);wrong();
   for(const spot of spots){const member=cast.find(one=>one.npc.id===spot.id);if(!member)continue;if(spoils.has(row.get(spot))&&spot!==who&&spot!==talks){if(!veiled.has(member)){veiled.add(member);veil(member,true);}}else show(member);}
   for(const one of others){if(!one.member||veiled.has(one.member))continue;const at=one.member.visual.position,now=at&&Math.hypot(at.x-one.x,at.z-one.z)>.1?bodyOf(at,one.member.visual.height??1.7,ground(at.x,at.z)):null;
    if(now){all.length=0;all.push(now);wrong();}if(spoils.has(row.get(one))||now&&spoils.has(now)){veiled.add(one.member);veil(one.member,true);}}
   putBack();if(about)for(const one of [subject,second])if(one)for(const thing of through(about,eye,aim,one,seen).bad)if(thing.hide&&!gone.has(thing)){gone.add(thing);thing.hide(true);}
   view.line=index;view.time=view.acts=0;view.on=true;view.alpha=best;view.beta=S.beta;view.radius=radius;
   camera.lowerRadiusLimit=Math.min(view.saved.lower??.3,.3);camera.upperBetaLimit=Math.max(camera.upperBetaLimit??0,1.6);camera.minZ=Math.min(camera.minZ??.1,.1);
   api.viewPartner?.(face?null:{x:who.x,y:ground(who.x,who.z),z:who.z},who.height,face?null:cast.find(one=>one.npc.id===who.id)?.visual.eyes??null);frame(camera);
  },
  // Whoever is still on his way to her is there (a talk begins: talk-shots.js looks at where he stands).
  settle(){
   const hero=api.getPlayer?.()?.position;if(!rows||!hero)return;pair=null;
   // Its own shots are told: from here on the picture is the talk's.
   if(view.shots&&view.line>=view.shots.length-1)endView();
   for(const spot of spots){const member=rows.find(one=>one.npc.id===spot.id),at=member?.visual.position;if(!at||Math.hypot(at.x-spot.x,at.z-spot.z)<.12&&!member.visual.walking)continue;member.visual.place(spot.x,ground(spot.x,spot.z),spot.z,Math.atan2(hero.x-spot.x,hero.z-spot.z));member.x=spot.x;member.z=spot.z;}
  },
  end(){
   endView();if(fellow){fellow=null;stand(null);}if(!rows)return;const was=step,lines=new Map();pair=null;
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
   rows=null;step=null;about=null;if(lean.on){lean.on=false;lean.left=1.2;}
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
  clear(){endView();about=null;fellow=null;spots.length=0;others.length=0;asided.length=0;const camera=api.world?.camera;if(camera&&lean.radius!==null){camera.radius=lean.radius;camera.beta=lean.beta;}lean.on=false;lean.radius=lean.beta=null;lean.left=0;rows=null;step=null;waiting=null;pair=null;},
  get active(){return !!rows;},
  // The way from the lens to whoever is seen: whoever walks about keeps out of it (talk-room.js). null: no shot.
  get film(){return view.on?film:null;},
  // The point main.js follows exactly while a shot is up; null: the play's own view.
  get cameraFocus(){return view.on?focus:null;},get shotUp(){return view.on;},
 };
}
