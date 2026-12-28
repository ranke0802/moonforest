// Who gets on the horse when, and who stands where meanwhile (0.4, chapter 2, user 2026-12-23):
//  - alone: the one who is played whistles, gets on and gets off;
//  - both there: the one who is played whistles; Joachim gets on first, Elena behind him; Elena gets off first, then he.
//    Once, the first time they ride (herald), he whistles for it though she is the one who is played.
//  - the horse has waited where they got off (board): nobody whistles, they walk to it.
//
// Decisions and walking only: no scene, no DOM. riding-horse.js asks it (its `partner`) and owns the horse, the phases and
// the warrior (who stays the object that is played, unseen); party.js draws the bodies from `front` and `rear`.
// Every wait has an end (MOUNT.patience): whoever has not arrived by then is where they were to go.
import {CALL_TURNS,along,findHorseDismount,free,planHorseApproach,planHorseCall,planHorseDeparture,walkable} from '../riding-horse-path.js';

export const MOUNT=Object.freeze({
 // Seconds of one climb, one descent (riding-horse.js: the warrior's own); the second rider's, who has a hand to hold on to.
 up:1.45,down:1.30,follows:1.35,leads:1.20,
 // The second rider's place on the ground is this far back along the horse from the first one's.
 back:.34,
 // Where the second one waits, from the first one's place: [ahead, away from the horse]. His leg comes round at 1.1 m from the
 // horse's middle; she stands clear of that. The first of them that is free.
 aside:Object.freeze([[-.62,.84],[-.95,.62],[-.30,1.10],[.62,.92],[.98,.66],[-1.35,.30],[0,1.45],[1.35,.30]]),
 // Shares of the first climb at which she walks up to the horse, and at which she may put her foot in the iron.
 near:.68,follow:.90,
 // Seconds with both feet on the ground between the last step and the iron: out of the middle of a step she would climb from the air.
 plant:.17,
 // On the way down: how far she has walked before he follows.
 clear:.14,
 walk:1.9,run:4.3,accel:7,turn:8,iron:5.5,radius:.32,
 patience:Object.freeze({hold:1.8,arrive:2.4,step:1.1}),
 // Seconds he stands and whistles before he walks to where he gets on.
 whistle:1.0,
 // Whoever is farther off than this comes from just behind the one who called.
 far:8,
});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),toward=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const makeRider=()=>({id:null,played:false,x:0,z:0,yaw:0,t:0,down:false,gait:'idle',speed:0,walking:false,path:[],face:0,went:0,still:0,ready:false});

// openSpot(point): somewhere near it they can stand. onStage(name): call, up, near, follow, seated; down, aside, last; off.
export function createPartyMount({openSpot=p=>p,onStage=()=>{}}={}){
 const front=makeRider(),rear=makeRider(),people=[front,rear],foot={x:0,y:0,z:0},horse={x:0,z:0};
 let who=null,on=false,duo=false,stage='',heading=0,world=null,held=0,late=0,iron=0,room=0,played=front,caller=front,sent=true,wait=0;
 const toward01=(value,to,step)=>value<to?Math.min(to,value+step):Math.max(to,value-step);
 const go=next=>{stage=next;onStage(next);};
 const floor=p=>world?.terrain?.heightAt?.(p.x,p.z)??0;
 // ---- walking ----
 function send(one,x,z,face){
  one.path.length=0;one.face=face;one.walking=true;one.went=0;const to={x,z},nav=world?.navigation;
  let corners=null;if(flat(one,to)>1.4&&nav?.segmentClear&&nav.path&&!nav.segmentClear(one,to,MOUNT.radius)){try{corners=nav.path(one,to,MOUNT.radius);}catch{/* straight, then */}}
  if(corners?.length)for(const p of corners)one.path.push({x:p.x,z:p.z});else{
   // Round the other one, not through them.
   const other=one===front?rear:front;
   if(duo){const dx=x-one.x,dz=z-one.z,l=Math.hypot(dx,dz)||1,s=((other.x-one.x)*dx+(other.z-one.z)*dz)/l,off=((other.x-one.x)*dz-(other.z-one.z)*dx)/l;
    if(s>.2&&s<l-.2&&Math.abs(off)<.62){const by=(.72-Math.abs(off))*(off>0?-1:1);one.path.push({x:one.x+dx/l*s+dz/l*by,z:one.z+dz/l*s-dx/l*by});}}
  }
  one.path.push(to);
 }
 function left(one){let d=0,x=one.x,z=one.z;for(const p of one.path){d+=Math.hypot(p.x-x,p.z-z);x=p.x;z=p.z;}return d;}
 function walk(one,dt){
  let want=one.face;
  if(one.walking){
   let at=one.path[0];while(one.path.length>1&&flat(one,at)<.18){one.path.shift();at=one.path[0];}
   const d=flat(one,at),rest=left(one),pace=rest>2.6?MOUNT.run:MOUNT.walk,dir=toward(one,at),turned=Math.abs(wrap(dir-one.yaw));
   if(d>.12)want=dir;
   // Not sideways: slower while the body still turns, and down to a stop at the end.
   const top=Math.min(pace*(rest>.35?Math.max(.25,1-turned/2.2):1),Math.sqrt(2*MOUNT.accel*Math.max(0,rest))+.12);
   one.speed=one.speed<top?Math.min(top,one.speed+MOUNT.accel*dt):top;
   const go=Math.min(d,one.speed*dt);if(d>1e-4){one.x+=(at.x-one.x)/d*go;one.z+=(at.z-one.z)/d*go;}one.went+=go;
   if(rest-go<.012){one.walking=false;one.x=one.path.at(-1).x;one.z=one.path.at(-1).z;one.path.length=0;}
  }
  if(!one.walking)one.speed=Math.max(0,one.speed-dt*9);
  one.gait=one.speed>2.7?'run':one.speed>.22?'walk':'idle';one.still=one.gait==='idle'?one.still+dt:0;
  const turn=wrap(want-one.yaw),most=MOUNT.turn*dt;one.yaw=wrap(one.yaw+Math.max(-most,Math.min(most,turn)));
 }
 // Not within the time given: there now.
 function put(one){if(!one.walking)return;const to=one.path.at(-1);one.x=to.x;one.z=to.z;one.yaw=one.face;one.path.length=0;one.walking=false;one.speed=0;one.gait='idle';}
 // ---- places ----
 const standable=(from,p,near)=>free(world,p,MOUNT.radius)&&walkable(world,from,p,MOUNT.radius)&&Math.abs(floor(p)-floor(from))<.5&&!(near&&flat(near,p)<.9);
 function aside(at,yaw,from=at){for(const [ahead,out] of MOUNT.aside){const p=along(at,yaw,ahead,out);if(standable(from,p))return p;}return null;}
 const behind=(at,yaw)=>{for(const back of [MOUNT.back,MOUNT.back*.5]){const p=along(at,yaw,-back,0);if(standable(at,p))return p;}return {x:at.x,z:at.z};};
 const beside=yaw=>{const saddle=along(foot,yaw,.0,-.94);horse.x=saddle.x;horse.z=saddle.z;};
 function begin(w){
  const {members,active,ally=null}=who;world=w;on=true;duo=members.length>1&&!!ally;iron=room=held=late=0;
  const first=duo?'joachim':active;front.id=first;rear.id=duo?members.find(id=>id!==first):null;
  for(const one of people){one.played=one.id===active;one.t=0;one.down=false;one.speed=0;one.walking=false;one.path.length=0;one.gait='idle';one.went=0;one.still=MOUNT.plant;one.ready=false;}
  played=front.played?front:rear;caller=duo&&who.herald===true?front:played;sent=caller===played;wait=MOUNT.patience.arrive;
 }
 return {
  front,rear,get on(){return on;},get duo(){return duo;},get stage(){return stage;},get heading(){return heading;},
  // 0..1: his foot is out of the iron for her; his sheath is swung out of her way.
  get iron(){return iron;},get room(){return room;},get played(){return played;},/** Who whistles. */get whistler(){return caller;},
  // Joachim has a sword to put away before he whistles; she has not.
  get armed(){return played.id==='joachim';},
  // How far up the one who is played sits (the camera goes with them).
  get raised(){return on?ease(played.t):0;},
  // {members, active, ally: {x,z,yaw} of the other one, or null when the one who is played is alone}: asked before each call and descent.
  with(people){who=people;return this;},
  // ---- the call ----
  // The route of the horse, the turn of the caller and where the first one gets on; null: no room.
  call(w,actor,yaw){
   begin(w);const here=actor.position;played.x=here.x;played.z=here.z;played.yaw=played.face=yaw;
   if(!duo){const plan=planHorseCall(w,actor,yaw);if(!plan){on=false;return null;}heading=yaw+plan.turn;foot.x=here.x;foot.z=here.z;foot.y=floor(foot);played.face=heading;beside(heading);go('call');return {...plan,foot};}
   const other=played===front?rear:front;other.x=who.ally.x;other.z=who.ally.z;other.yaw=other.face=who.ally.yaw;
   if(flat(other,here)>MOUNT.far){const spot=openSpot({x:here.x-Math.sin(yaw)*1.7+Math.cos(yaw)*.8,z:here.z-Math.cos(yaw)*1.7-Math.sin(yaw)*.8});other.x=spot.x;other.z=spot.z;other.yaw=yaw;}
   let found=null;
   // She whistles: the horse stops where he can get on beside her, and she need not move.
   if(played===rear)search:for(const turn of CALL_TURNS)for(const [ahead,out] of MOUNT.aside){
    const at=along(here,yaw+turn,-ahead,-out);if(!standable(here,at))continue;
    const route=planHorseApproach(w,{position:at},yaw+turn,{x:here.x,z:here.z});if(route){found={route,turn,at,wait:{x:here.x,z:here.z}};break search;}
   }
   if(!found){
    // The caller's own place is the one to get on from; whoever waits steps aside.
    let plan=null;for(const turn of CALL_TURNS){const wait=aside(here,yaw+turn);if(!wait)continue;const route=planHorseApproach(w,actor,yaw+turn,wait);if(route){plan={route,turn,wait};break;}}
    if(!plan){const lone=planHorseCall(w,actor,yaw);if(!lone){on=false;return null;}plan={...lone,wait:along(here,yaw+lone.turn,...MOUNT.aside[0])};}
    found={...plan,at:{x:here.x,z:here.z}};
   }
   heading=yaw+found.turn;foot.x=found.at.x;foot.z=found.at.z;foot.y=floor(foot);beside(heading);
   rear.wait=found.wait;played.face=heading;
   if(played===rear){if(sent)send(front,foot.x,foot.z,heading);}else send(rear,rear.wait.x,rear.wait.z,toward(rear.wait,horse));
   go('call');return {route:found.route,turn:found.turn,foot};
  },
  // The horse stands where they left it: {x, z}, turned to `yaw`. Everybody walks to their place; false: no room there any more.
  board(w,actor,yaw,at,turned){
   begin(w);heading=turned;const here=actor.position;played.x=here.x;played.z=here.z;played.yaw=yaw;caller=null;sent=true;
   const place=findHorseDismount(w,at,turned);if(!place){on=false;return false;}foot.x=place.x;foot.z=place.z;foot.y=floor(foot);horse.x=at.x;horse.z=at.z;
   if(duo){const other=played===front?rear:front;other.x=who.ally.x;other.z=who.ally.z;other.yaw=other.face=who.ally.yaw;rear.wait=aside(foot,heading)??along(foot,heading,...MOUNT.aside[0]);send(rear,rear.wait.x,rear.wait.z,toward(rear.wait,horse));rear.ready=true;}
   send(front,foot.x,foot.z,heading);wait=Math.max(MOUNT.patience.arrive,Math.max(left(front),duo?left(rear):0)/2.2+1.2);go('call');return true;
  },
  // Every frame until the horse stands there. whistled: seconds since the whistle began. turning: the caller is still turned to the horse by riding-horse.js.
  approach(dt,whistled,yaw){
   if(yaw!==undefined&&!played.walking&&caller)played.yaw=yaw;
   if(!duo){if(!caller)walk(played,dt);return;}
   if(!caller){walk(front,dt);walk(rear,dt);return;}
   if(!sent&&whistled>=MOUNT.whistle){sent=true;send(front,foot.x,foot.z,heading);}
   const other=played===front?rear:front;walk(other,dt);
   // Somebody stands on the place itself (she called where there was no room beside her): she makes room when she has whistled.
   if(played===rear&&!played.ready&&whistled>.7){played.ready=true;if(flat(played,rear.wait)>.05)send(played,rear.wait.x,rear.wait.z,toward(rear.wait,horse));else played.face=toward(played,horse);}
   if(played===rear&&played.ready)walk(played,dt);
  },
  // The horse waits out of sight while somebody still crosses its way. route: {points}.
  hold(dt,route){
   if(!duo||held>MOUNT.patience.hold)return false;held+=dt;if(!sent)return true;
   const other=played===front?rear:front;if(!other.walking)return false;
   const across=(other.x-foot.x)*Math.cos(heading)-(other.z-foot.z)*Math.sin(heading);if(across>-.25)return false;
   let length=0;for(let i=1;i<route.points.length;i++)length+=flat(route.points[i-1],route.points[i]);
   return length/5.8<left(other)/(left(other)>2.6?3.4:1.5)+.1;
  },
  // The horse stands: may the first one get on? True once, and the climb is on.
  arrived(dt){
   if(duo||!caller){late+=dt;const open=!front.walking&&front.still>=MOUNT.plant&&Math.abs(wrap(front.yaw-heading))<.7&&(!duo||!rear.walking||flat(rear,foot)>.95);if(!open&&late<wait)return false;put(front);if(late>=wait)put(rear);}
   late=0;front.face=heading;go('up');return true;
  },
  // ---- up: true when everybody sits ----
  up(dt){
   if(front.t<1)front.t=Math.min(1,front.t+dt/MOUNT.up);
   if(!duo)return front.t>=1;
   if(rear.t<=0){
    if(stage==='up'&&front.t>=MOUNT.near){const spot=behind(foot,heading);send(rear,spot.x,spot.z,heading+.35);go('near');}
    walk(rear,dt);
    if(stage==='near'&&front.t>=MOUNT.follow){late+=dt;if(!rear.walking&&rear.still>=MOUNT.plant||late>MOUNT.patience.step){put(rear);rear.t=Math.min(1,dt/MOUNT.follows);go('follow');}}
   }else rear.t=Math.min(1,rear.t+dt/MOUNT.follows);
   const there=front.t>=1&&(stage==='near'||rear.t>0);iron=toward01(iron,there&&rear.t<.72?1:0,dt*MOUNT.iron);room=toward01(room,there&&rear.t<.90?1:0,dt*MOUNT.iron);
   return rear.t>=1&&front.t>=1&&iron<=0&&room<=0;
  },
  // ---- the way down ----
  // {landing, route} or null when there is no room. The horse's own way off passes both.
  leaveSaddle(w,position,yaw){
   begin(w);heading=yaw;const landing=findHorseDismount(w,position,yaw);if(!landing){on=false;return null;}
   foot.x=landing.x;foot.y=landing.y;foot.z=landing.z;horse.x=position.x;horse.z=position.z;
   front.x=foot.x;front.z=foot.z;front.yaw=front.face=yaw;front.t=1;front.down=true;let also=null;
   if(duo){const spot=behind(foot,yaw);rear.x=spot.x;rear.z=spot.z;rear.yaw=rear.face=yaw;rear.t=1;rear.down=true;rear.wait=aside(foot,yaw,spot)??along(foot,yaw,...MOUNT.aside[0]);also=rear.wait;}
   const route=planHorseDeparture(w,position,yaw,also);if(!route){on=false;return null;}
   go(duo?'down':'last');return {landing,route};
  },
  // True when both stand.
  down(dt){
   iron=toward01(iron,duo&&rear.t>.52?1:0,dt*MOUNT.iron);room=toward01(room,duo&&rear.t>.22?1:0,dt*MOUNT.iron);
   // She stirs when his sheath is out of her way: it lies against her knee.
   if(duo&&rear.t>0){if(rear.t<1||room>=1)rear.t=Math.max(0,rear.t-dt/MOUNT.leads);if(rear.t<=0){late=0;send(rear,rear.wait.x,rear.wait.z,toward(rear.wait,foot));go('aside');}}
   else if(duo)walk(rear,dt);
   if(stage==='aside'){late+=dt;if(rear.went>=MOUNT.clear||!rear.walking||late>MOUNT.patience.step)go('last');}
   if(stage==='last'&&front.t>0)front.t=Math.max(0,front.t-dt/MOUNT.down);
   return front.t<=0&&(!duo||rear.t<=0);
  },
  // Moved away from the place they called from (they walk only where they are sent).
  strayed(actor){return !actor||Math.hypot(actor.position.x-played.x,actor.position.z-played.z)>.15;},
  // The horse is ridden, gone, or everybody stands: `seated` or on the ground. Broken off in the middle, nobody stays in the
  // air and nobody stands inside the other.
  end(seated=false){
   if(!on)return;
   if(!seated&&duo){const other=played===front?rear:front,d=flat(played,other);if(d<.75){const to=d>.05?toward(played,other):heading,spot=openSpot({x:played.x+Math.sin(to)*.9,z:played.z+Math.cos(to)*.9});other.x=spot.x;other.z=spot.z;}}
   on=false;for(const one of people){one.t=0;one.walking=false;one.path.length=0;}go(seated?'seated':'off');
  },
  foot,
 };
}
