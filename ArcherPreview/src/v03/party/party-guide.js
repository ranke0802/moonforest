// The one who knows the way (0.4, chapter 2 E28, user 2026-12-23: "실제로 제프리가 안내하도록 해줘"). A villager who goes ahead of the
// player along a map's road: a few metres in front, at the player's own pace; too far behind him and he stops, turns round,
// waves and calls; near a beast he keeps back and ducks until it is over; at the end of his way he stands there and waits.
//
// Data (data/chapter2.js, a step's `lead`; the same object on each of its steps): {id, calls:[line], ride, ahead, ways:{map:{to,
// start, arrive, handover, home}}}.
//   to: the places his way goes through on this map ({x,z}); the last one is where he stands and waits.
//   start / arrive: lines (party-chat.js) as he sets out, and once they have come to him at the end.
//   handover: the lines at the end after which he goes home (home: where to). From then on he is not on the way any more: the
//   NPCS rows marked `guide` (who stand on a map for this way only) are gone.
//   ride: his word when they are on the horse (he takes a short cut: nobody runs before a horse). ahead: his word before a beast.
// Moves the member of the story's cast who is there anyway (cast-models.js walkTo); owns no scene object, only a crouch over
// his standing pose, given back in drop().
import {livingFoe} from '../chain-ray.js';
import {createBonePose} from '../bone-pose.js';
import {inSight,openSpot,roadWay} from './party-ground.js';

// ahead: the metres he keeps before them. wait: with more between them he stops (still: while they stand about); near: and goes
// on once they are this near. slow/top: his paces, metres a second; rush: when they have passed him; home: on his way back.
// danger: he goes no nearer to a beast; flee: and backs away from one inside this; calm: seconds after it is over. skip: how
// long one straight leg of his way may be. call: seconds between his calls. lost: metres behind them at which he is set down
// farther on, unseen. there: at the end of his way; hand: they are with him there. away: out of their company. room: his width.
// elbow: nearer than this to somebody he makes room: he talks with his hands. pass/horse: how wide he goes round somebody.
export const GUIDE=Object.freeze({ahead:6,wait:13,still:9,near:7,slow:1.7,top:6,rush:6.9,home:4.2,danger:8.8,flee:5.2,calm:1.1,skip:7,call:[5.5,8],lost:28,there:1.1,hand:7.5,away:15,room:.34,elbow:1.2,pass:.8,horse:1.5});

// Low on bent knees, his eyes on what is ahead: the direction of each bone [up, ahead, to his left] (bone-pose.js). No deeper:
// his trousers and boots are not made for a knee on the ground (looked at 2026-12-23). The soles stay flat.
export const LOW=Object.freeze([
 ['mixamorig:Spine','mixamorig:Spine1',[1,.36,0]],['mixamorig:Spine1','mixamorig:Spine2',[1,.42,0]],['mixamorig:Spine2','mixamorig:Neck',[1,.36,0]],['mixamorig:Neck','mixamorig:Head',[1,.16,0]],['mixamorig:Head','mixamorig:HeadTop_End',[1,-.10,0]],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',[-.92,.36,.16]],['mixamorig:LeftForeArm','mixamorig:LeftHand',[-.55,.86,-.14]],
 ['mixamorig:RightArm','mixamorig:RightForeArm',[-.96,.20,-.18]],['mixamorig:RightForeArm','mixamorig:RightHand',[-.70,.72,.06]],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',[-.80,.58,.12]],['mixamorig:LeftLeg','mixamorig:LeftFoot',[-.95,-.30,0]],['mixamorig:LeftFoot','mixamorig:LeftToeBase',[-.67,.74,.06]],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',[-.90,.38,-.12]],['mixamorig:RightLeg','mixamorig:RightFoot',[-.86,-.50,0]],['mixamorig:RightFoot','mixamorig:RightToeBase',[-.67,.74,-.12]],
].map(row=>Object.freeze(row)));
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// His pace: what the player makes, more when he has less than `ahead` before them. lead: metres he is ahead (below nothing: behind).
export function guidePace(lead,speed){return Math.max(GUIDE.slow,Math.min(lead<0?GUIDE.rush:GUIDE.top,speed+(GUIDE.ahead-lead)*.85));}
// How far along a way a place is, looked for between two marks of it (metres). way: {points:[{x,z}], at:[metres]}.
export function alongWay(way,x,z,from=0,to=Infinity){
 const {points,at}=way;let best=Infinity,where=Math.max(0,Math.min(from,at[at.length-1]));
 for(let i=1;i<points.length;i++){
  if(at[i]<from||at[i-1]>to)continue;const a=points[i-1],b=points[i],vx=b.x-a.x,vz=b.z-a.z,l=vx*vx+vz*vz||1,k=Math.max(0,Math.min(1,((x-a.x)*vx+(z-a.z)*vz)/l)),d=(a.x+vx*k-x)**2+(a.z+vz*k-z)**2;
  if(d<best){best=d;where=at[i-1]+(at[i]-at[i-1])*k;}
 }
 return Math.max(from,Math.min(to,where));
}
export function wayPoint(way,s,out={x:0,z:0}){
 const {points,at}=way;let i=1;while(i<points.length-1&&at[i]<s)i++;const a=points[i-1],b=points[Math.min(i,points.length-1)],k=Math.max(0,Math.min(1,(s-at[i-1])/((at[i]??0)-at[i-1]||1)));
 out.x=a.x+(b.x-a.x)*k;out.z=a.z+(b.z-a.z)*k;return out;
}

// other(): where the one beside the player stands ({x,z}), or null.
export function createPartyGuide({api,story,chat=null,lines=()=>null,other=()=>null,random=Math.random}){
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0,ahead={x:0,z:0},spare={x:0,z:0};
 let member=null,step=null,mapId=null,way=null,mode='idle',me=0,you=0,clock=0,retry=0,hidden=0,lastX=0,lastZ=0,speed=0;
 // told: what has been said here ('start', 'end', 'hand'). cut: he has taken the short cut. sent: he goes home; away: he has gone.
 let told='',callIn=0,called=0,turned=0,calm=0,riding=0,cut=false,sent=false,away=false,duck=null,low=0;
 const self=()=>member.visual.position??member,hero=()=>api.getPlayer?.()?.position??null;
 const speak=id=>{const rows=id&&lines(id);return !!rows&&!!chat&&!chat.active&&chat.play(id,rows);};
 const shout=id=>{const row=id&&lines(id)?.[0];if(row)story.say?.(member,row.text,2.6);};
 // ---- his way ----
 // From one named place to the next, by the roads round whatever stands between.
 function lay(from,to){
  const nav=api.world?.navigation,free=(a,b)=>{try{return nav?.segmentClear?.(a,b,GUIDE.room)!==false;}catch{return true;}},points=[{x:from.x,z:from.z}],at=[0],goals=[];
  for(const goal of to){
   // Searched for only where something stands in between: a search across the whole plain at once would be felt.
   const last=points.at(-1),raw=[last,...(free(last,goal)?[]:roadWay(api,last,goal,GUIDE.room)??[]),{x:goal.x,z:goal.z}];
   // The search goes from cell to cell; he goes straight wherever that is free, as people do.
   for(let i=0;i<raw.length-1;){let j=i+1;while(j+1<raw.length&&flat(raw[i],raw[j+1])<GUIDE.skip&&free(raw[i],raw[j+1]))j++;at.push(at.at(-1)+flat(raw[i],raw[j]));points.push(raw[j]);i=j;}
   goals.push({x:goal.x,z:goal.z,s:at.at(-1)});
  }
  return {points,at,goals,length:at.at(-1)};
 }
 // From where he is now: he has left the way he was on.
 function again(){const h=hero(),left=way.goals.filter(goal=>goal.s>me+1);way=lay(self(),left.length?left:[way.goals.at(-1)]);me=0;you=h?alongWay(way,h.x,h.z):0;}
 // Whoever stands in his way (cast-models.js walkTo): he runs round them, wider round a horse.
 function around(list){
  const h=hero(),o=other(),wide=api.world?.riding?.active===true?GUIDE.horse:GUIDE.pass;let n=0;
  if(h){list[0]=h.x;list[1]=h.z;list[2]=wide;n=1;}if(o&&wide===GUIDE.pass){list[n*3]=o.x;list[n*3+1]=o.z;list[n*3+2]=wide;n++;}return n;
 }
 function walk(x,z,pace,yaw,via=null){member.visual.walkTo?.(x,z,{yaw,heightAt:ground,speed:pace,via,around});}
 function go(){
  const at=self(),rest=[];let i=1;while(i<way.points.length-1&&way.at[i]<me+.3)i++;
  for(;i<way.points.length;i++)rest.push(way.points[i]);const goal=rest.pop();
  walk(goal.x,goal.z,guidePace(me-you,speed),Math.atan2(goal.x-at.x,goal.z-at.z),rest);mode='lead';retry=.6;
 }
 // He turns to somebody: a short step that way, so that the feet do it.
 function face(to){const at=self(),yaw=Math.atan2(to.x-at.x,to.z-at.z);walk(at.x+Math.sin(yaw)*.24,at.z+Math.cos(yaw)*.24,1,yaw);turned=clock;}
 // Set down farther on, where nobody sees it.
 function setDown(s){const free=openSpot(api,wayPoint(way,s),GUIDE.room);member.visual.place(free.x,ground(free.x,free.z),free.z,member.visual.yaw??0);member.x=free.x;member.z=free.z;me=s;}
 // ---- beasts ----
 function foeNear(p,reach){
  const foes=api.battle?.encounters;let best=null,least=reach*reach;if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(!livingFoe(foe))continue;const at=foe.actor.position,d=(at.x-p.x)**2+(at.z-p.z)**2;if(d<least){least=d;best=at;}}
  return best;
 }
 // Low, over his own standing pose; he gets up again when it is over.
 function crouch(on){
  if(on===!!duck)return;if(!on){duck.over=true;duck=null;return;}
  const mine=duck={pose:null,over:false},body=member.visual;
  body.overlay?.((root,asset,dt)=>{const pose=mine.pose??=createBonePose(root,LOW),rest=pose.feetAbove();low=Math.max(0,Math.min(1,low+(mine.over?-dt:dt)*2.6));pose.apply(low*low*(3-2*low));
   // The body comes down as far as the bent leg lets it: the foot stays on the ground.
   root.position.y-=pose.feetAbove()-rest;if(mine.over&&low<=0)body.overlay(null);});
 }
 function stand(){if(duck||low>0)member.visual.overlay?.(null);duck=null;low=0;}
 // How far the nearest beast is from a place, and how far a place lies off his way.
 const clearance=p=>{const near=foeNear(p,16);return near?flat(near,p):16;},offWay=p=>flat(wayPoint(way,alongWay(way,p.x,p.z),spare),p);
 const straight=(a,b)=>{const nav=api.world?.navigation;try{return nav?.free?.(b,GUIDE.room)!==false&&nav?.segmentClear?.(a,b,GUIDE.room)!==false;}catch{return false;}};
 // Out of a beast's reach: back the way they came if he can, else anywhere that is farther from every beast there is, not only
 // from this one (he ran off the road to the bear that sleeps beside it, 2026-12-23). null: he is as well off where he is.
 function flight(){
  const at=self();let best=null,most=clearance(at)+.8;const weigh=(p,off)=>{const worth=clearance(p)-off*.6;if(worth>most&&straight(at,p)){most=worth;best=p;}};
  for(const back of [5,8,11])if(me>1)weigh(wayPoint(way,Math.max(0,me-back)),0);
  for(let i=0;i<8;i++)for(const far of [6,3.5]){const p={x:at.x+Math.sin(i*Math.PI/4)*far,z:at.z+Math.cos(i*Math.PI/4)*far};weigh(p,offWay(p));}
  return best;
 }
 // The fight is over, or was never his, and he stands off the road: back to it, where no beast is near.
 function toRoad(){
  let best=wayPoint(way,me),most=clearance(best);for(let s=me-3;most<GUIDE.danger&&s>me-16&&s>0;s-=3){const p=wayPoint(way,s),room=clearance(p);if(room>most){most=room;best=p;}}
  const at=self();stand();walk(best.x,best.z,GUIDE.home,Math.atan2(best.x-at.x,best.z-at.z),roadWay(api,at,best,GUIDE.room)??null);
 }
 function hide(dt,threat,h,lead,busy){
  calm=0;if(mode!=='hide'){mode='hide';retry=0;if(!busy&&lead>0)shout(step.lead.ahead);face(threat??h);}
  if((retry-=dt)>0||clock-turned<.7)return;retry=.8;
  const at=self();if(!busy&&offWay(at)>2.5){if(!member.visual.walking)toRoad();return;}
  const near=foeNear(at,GUIDE.flee),out=near&&flight();
  if(out){stand();walk(out.x,out.z,GUIDE.home,Math.atan2(near.x-out.x,near.z-out.z));retry=1.6;}else if(!member.visual.walking)crouch(true);
 }
 // ---- them ----
 function begin(now,found){
  member=found;step=now;way=lay(self(),now.lead.ways[mapId].to);me=you=clock=hidden=speed=riding=retry=0;calm=9;callIn=GUIDE.call[0];cut=false;told='';mode='start';
  member.visual.roam?.(null);member.walkingIn=null;const h=hero();lastX=h.x;lastZ=h.z;you=alongWay(way,h.x,h.z);
 }
 function drop(){if(member)stand();member=null;way=null;mode='idle';}
 function wait(h){mode='wait';callIn=1.1;face(h);}
 function arrive(h){mode='there';hidden=0;callIn=GUIDE.call[0];face(h);}
 // Somebody has come to stand right by him: a step back, his face to them.
 function makeRoom(at,h){
  const o=other(),by=o&&flat(o,at)<flat(h,at)?o:h,d=flat(by,at);if(d>=GUIDE.elbow)return false;
  const turn=d>.01?Math.atan2(at.x-by.x,at.z-by.z):0,nav=api.world?.navigation;
  for(const to of [0,.7,-.7,1.4,-1.4]){const p={x:at.x+Math.sin(turn+to)*(GUIDE.elbow+.25-d),z:at.z+Math.cos(turn+to)*(GUIDE.elbow+.25-d)};
   try{if(nav?.segmentClear?.(at,p,GUIDE.room)===false)continue;}catch{/* open ground */}
   if(flat(p,h)<GUIDE.elbow-.05||o&&flat(p,o)<GUIDE.elbow-.05)continue;walk(p.x,p.z,1.5,Math.atan2(by.x-p.x,by.z-p.z));turned=clock;return true;}
  return false;
 }
 // He keeps his face to them, and calls now and then.
 function look(dt,h,gap){
  const at=self(),yaw=member.visual.yaw??0;if(member.visual.walking)return;
  if(clock-turned>.8&&makeRoom(at,h))return;
  if(clock-turned>2.4&&Math.abs(wrap(Math.atan2(h.x-at.x,h.z-at.z)-yaw))>.6){face(h);return;}
  if((callIn-=dt)>0)return;callIn=GUIDE.call[0]+random()*(GUIDE.call[1]-GUIDE.call[0]);if(gap>45)return;
  const calls=step.lead.calls;if(calls?.length&&!chat?.active)shout(calls[called++%calls.length]);member.visual.gesture?.('Big_Wave_Hello');
 }
 // Back by the way they came, and out of the story once nobody sees him.
 function home(){
  sent=true;mode='home';hidden=0;const at=self(),goal=step.lead.ways[mapId].home??way.points[0];
  walk(goal.x,goal.z,GUIDE.home,Math.atan2(goal.x-at.x,goal.z-at.z),roadWay(api,at,goal,GUIDE.room)??null);
 }
 function goHome(dt,gap){
  const at=self();hidden=inSight(api,at.x,at.z,38)?0:hidden+dt;if(!(hidden>.3&&gap>GUIDE.away||!member.visual.walking&&gap>4||gap>40))return;
  const mine=member;drop();away=true;story.dismiss?.(mine);
 }
 const guide={
  // Whether this person (an NPCS row) is on the way no more: he has gone home (story.js npcHere).
  gone:npc=>away&&npc.guide===true,
  // He goes before them and they can see it: the guide light is not needed beside him.
  get leading(){if(!member||sent||mode==='hide')return false;const h=hero();return !!h&&flat(h,self())<GUIDE.wait+5;},
  // The place on his way that the player should have before them (story.js turns the view there, once a step).
  get toward(){return member&&way?wayPoint(way,Math.min(way.length,Math.max(me,you)+7),ahead):null;},
  get mode(){return mode;},get member(){return member;},
  // now: the story's step; map: where they are; ready: the play runs (no talk, no scene).
  update(dt,now,map,ready){
   if(!now?.lead){if(member)drop();step=null;sent=away=false;return;}
   if(map!==mapId||step&&step.lead!==now.lead){if(member)drop();mapId=map;}
   step=now;const h=hero(),spec=now.lead.ways[map];if(!ready||!spec||!h||!(dt>0))return;
   const found=sent&&!member?null:story.member?.(now.lead.id)??null;if(found!==member){drop();if(found)begin(now,found);}
   if(!member)return;clock+=dt;
   const at=self(),gap=flat(at,h),went=Math.hypot(h.x-lastX,h.z-lastZ);lastX=h.x;lastZ=h.z;if(went<4)speed+=(went/dt-speed)*Math.min(1,dt*3);
   if(mode==='home'){goHome(dt,gap);return;}
   me=alongWay(way,at.x,at.z,me-6,me+14);you=alongWay(way,h.x,h.z,you-25,you+45);// They may still be short of where his way begins.
   const lead=you<.5?Math.max(me,me>0?gap:0):me-you,busy=(api.battle?.combatCount??0)>0;
   // He goes no nearer to a beast; one they have left lying he runs past.
   const passed=lead<-3&&!busy,threat=foeNear(at,passed?GUIDE.flee:GUIDE.danger)??(passed?null:foeNear(wayPoint(way,Math.min(way.length,me+3.5),ahead),GUIDE.danger-1.5));
   if(threat||busy&&gap<30){hide(dt,threat,h,lead,busy);return;}
   if(mode==='hide'){if((calm+=dt)<GUIDE.calm)return;crouch(false);if(low>0)return;again();go();return;}
   const end=way.points.at(-1),mounted=api.world?.riding?.active===true;riding=mounted?riding+dt:0;
   if(!cut&&riding>1.2&&now.lead.ride&&way.length-me>40){cut=true;hidden=0;shout(now.lead.ride);go();member.visual.pace?.(GUIDE.rush);}
   if(cut&&mode!=='there'){
    hidden=inSight(api,at.x,at.z,GUIDE.away+20)?0:hidden+dt;
    if((hidden>.4&&gap>GUIDE.away||gap>45)&&!inSight(api,end.x,end.z,60)){setDown(way.length);arrive(h);}
    else if(flat(at,end)>=GUIDE.there){if((retry-=dt)<=0){retry=.6;if(!member.visual.walking){go();member.visual.pace?.(GUIDE.rush);}}return;}
   }else if(cut&&!mounted&&gap>GUIDE.lost&&!inSight(api,at.x,at.z,60)){
    // They have got off on the way: he comes to meet them, and leads again.
    if((hidden+=dt)>2.5){cut=false;hidden=0;setDown(Math.min(way.length,you+GUIDE.lost));wait(h);}return;
   }
   if(mode!=='there'&&flat(at,end)<GUIDE.there)arrive(h);
   if(mode==='there'){
    const with_=gap<GUIDE.hand||you>way.length-1&&gap<GUIDE.away;
    if(!spec.handover){if(with_&&told!=='end'&&spec.arrive&&speak(spec.arrive))told='end';look(dt,h,gap);return;}
    if(told==='hand'){if(!chat?.active||chat.id!==spec.handover)home();return;}
    if(with_&&!chat?.active){if(speak(spec.handover)){told='hand';face(h);}else home();}else look(dt,h,gap);
    return;
   }
   if(mode==='start'){if(told===''&&spec.start&&(speak(spec.start)||clock>3))told='start';if(clock>.9&&(told||!spec.start))go();return;}
   if(mode==='wait'){if(gap<GUIDE.near||lead<GUIDE.near-1.5&&gap<GUIDE.still||lead<1)go();else look(dt,h,gap);return;}
   // Out of their sight and far behind them: farther on along their way, before they come there.
   if(gap>GUIDE.lost&&lead<0&&!inSight(api,at.x,at.z,60)){const to=Math.min(way.length,you+GUIDE.away+6);wayPoint(way,to,ahead);if(!inSight(api,ahead.x,ahead.z,26)){setDown(to);wait(h);return;}}
   if(lead>(speed<.5?GUIDE.still:GUIDE.wait)||gap>GUIDE.wait+3&&lead>0){wait(h);return;}
   member.visual.pace?.(guidePace(lead,speed));
   if((retry-=dt)<=0){retry=.6;if(!member.visual.walking)go();}
  },
  // Another map, the title: nobody is kept.
  leave(){drop();step=null;mapId=null;},
  reset(){guide.leave();sent=away=false;},
  inspect:()=>member?{mode,me:+me.toFixed(1),you:+you.toFixed(1),length:+way.length.toFixed(1),x:+self().x.toFixed(1),z:+self().z.toFixed(1),speed:+speed.toFixed(2),cut,sent,told}:{mode,sent,away},
 };
 return guide;
}
