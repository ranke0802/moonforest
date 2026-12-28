// The villagers get out of the rain (0.4, user 2026-12-28: "비오는데 npc 들이 여전히 동일하게 일상생활 하고 있음. 비오면 지붕 처마나 가까운 나무 밑으로
// 이동해서 비를 피하는 행동 패턴 추가해줘"). When it begins each of them breaks off a little later than the last one, walks quickly to an eave or a tree
// near his place, and stands there looking out; when it is over they go home the same way and take up their day.
//
// It moves the story's own cast (story.js) by their own walk (cast-models.js walkTo) and owns nothing but where each of them is in this. Whoever is
// needed elsewhere (a told scene, a fight, a guide's way) is let go at once: the one who takes him also brings him home. What of the story follows him
// (the talk, the marks, the map, the guide light) reads where he stands, as it does for a stroll. One look round per frame; a way is
// looked for only as somebody sets out, one person a frame.
import {inSight,roadWay} from './party/party-ground.js';

// Where one stands dry, by map. Measured on the shipped models (tests/v04-rain-shelter.test.js holds them to it): a roof or a crown over the whole body,
// also for rain that slants as it is drawn (nature-weather.js), an arm's length to anything solid all round, so that he can turn there, and
// nobody shut in or out. yaw: he looks out, his back to the wall or the trunk. door: where the way in begins, round a corner or between
// things that stand closer than the cells a way is looked for in.
const spot=(id,under,x,z,yaw,door=null)=>Object.freeze({id,under,x,z,yaw,door});
export const SHELTERS=Object.freeze({village:Object.freeze([
 spot('inn-south','v03-moonlight-inn-guest-wing',-7.4,8.9,-2.9,Object.freeze({x:-5.6,z:8.7})),
 spot('home-west','home-19',9.9,16.8,-1.35),
 spot('smithy','v04-smithy',13.5,6.9,-1.75,Object.freeze({x:9.9,z:6.95})),
 spot('training-east','v04-training',8.9,17.8,-2.6),
 spot('training-mid','v04-training',7.7,17.9,3.1),
 spot('clinic','v04-clinic',-9,-5.4,1.4),
 spot('oak-west','tree-01-round-oak-131',3.5,-6.1,-1.64),
 spot('inn-south-2','v03-moonlight-inn-guest-wing',-9.3,8.9,3.1,Object.freeze({x:-5.6,z:8.4})),
 spot('oak-south','tree-01-round-oak-131',5.4,-6.9,2.9),
 spot('training-in','v04-training',9,20,-2.9),
])});
// Whose place is whose, nearest first; whoever is not named takes the nearest that is nobody's. Baltan's pupils carry wooden swords (0.72 m before them
// as they walk): theirs are the wide ones, one on either hand, beside him.
export const OWN_SHELTER=Object.freeze({
 innkeeper:Object.freeze(['inn-south','inn-south-2']),chief:Object.freeze(['home-west','training-in']),halian:Object.freeze(['smithy','training-in']),
 herbalist:Object.freeze(['clinic']),elder:Object.freeze(['oak-west','oak-south']),
 'trainee-boy':Object.freeze(['training-east']),'trainee-girl':Object.freeze(['training-mid']),
});
// They stay where they are: the watch of the gate and Jeffrey at their posts, the smith under his own roof, Baltan in his chair, and those the story alone moves.
export const KEEPS_POST=new Set(['guard-1','guard-2','youth','smith','foster-father','driver','joachim','vivian']);
// on, off: of the rain's strength (it comes and goes over ten seconds). wait: seconds until one of them has had enough of it, and until he believes it is
// over. pace: metres a second there; back: the share of it on the way home. reach: metres he would go at most. room: his width beside a wall, wide: where he
// walks straight on. pass: the room he leaves to whoever stands on the way. blade: both, with a sword in his hand. shy, asked: not from under the player's
// nose, and not while they are coming to him with something to say.
export const RAIN=Object.freeze({on:.3,off:.15,wait:Object.freeze([1,6]),pace:Object.freeze({elder:1.15,chief:1.5,'trainee-boy':1.9,'trainee-girl':1.9}),stride:1.7,back:.68,least:.95,reach:17,room:.34,wide:.5,pass:.8,
 blade:Object.freeze({wide:.75,pass:1.08}),shy:2.4,asked:5,there:.35,again:2.5,tries:4});
const BLADES=new Set(['trainee-boy','trainee-girl']);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// taken(member): somebody else has him now. paused(member): nobody is moved (a scene, a word with him). home(npc): the free ground at his own place.
// stroll(member): he goes about there again. others(member,list,n,radius): everybody else as circles (story.js othersOf). asked(id): the story waits on him.
export function createRainShelter({api,cast,taken=()=>false,paused=()=>false,home=npc=>npc,stroll=()=>{},others=null,asked=()=>false,random=Math.random,places=SHELTERS,own=OWN_SHELTER,keeps=KEEPS_POST}){
 let wet=false,out=0,sought=false;const at={x:0,z:0},point={x:0,z:0};
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0,rain=()=>api.world?.scene?.metadata?.v03Remaster?.rainIntensity??0;
 const free=(x,z)=>{const nav=api.world?.navigation;if(!nav?.free)return true;point.x=x;point.z=z;try{return nav.free(point,.26);}catch{return true;}};
 const clear=(a,b,room)=>{const nav=api.world?.navigation;try{return nav?.segmentClear?.(a,b,room)!==false;}catch{return true;}};
 const wait=()=>RAIN.wait[0]+random()*(RAIN.wait[1]-RAIN.wait[0]);
 const list=()=>places[api.world?.mapId]??null,goes=member=>member.npc.clue!==true&&member.npc.kind!=='animal'&&!keeps.has(member.npc.id)&&typeof member.visual.walkTo==='function';
 // phase: '' at home, 'wait' it has begun, 'go', 'there', 'linger' it is over, 'home', 'stay' no place for him. out: he is not at his own place on our
 // account. lost: he was taken from under his roof, and may have been left there.
 const stateOf=member=>member.shelter??=({phase:'',out:false,left:0,idle:0,tries:0,spot:-1,door:null,to:{x:0,z:0},lost:false,around:null});
 function here(member){const p=member.visual.position??member;at.x=p.x;at.z=p.z;return at;}
 function vacant(member,index){
  const place=list()[index];
  for(let i=0;i<cast.length;i++){const other=cast[i];if(other===member)continue;if(other.shelter?.spot===index)return false;const p=other.visual.position;if(p&&!other.visual.walking&&flat(p,place)<.9)return false;}
  return free(place.x,place.z);
 }
 const wanted=(member,id)=>{for(let i=0;i<cast.length;i++)if(cast[i]!==member&&own[cast[i].npc.id]?.[0]===id)return true;return false;};
 // The place he takes, or -1: his own, else the nearest nobody else will come for.
 function choose(member){
  const rows=list(),from=home(member.npc),mine=own[member.npc.id];if(!rows)return -1;
  if(mine)for(const id of mine){const i=rows.findIndex(row=>row.id===id);if(i>=0&&flat(rows[i],from)<=RAIN.reach&&vacant(member,i))return i;}
  let best=-1,least=RAIN.reach;
  for(let i=0;i<rows.length;i++){const d=flat(rows[i],from);if(d<least&&!wanted(member,rows[i].id)&&vacant(member,i)){least=d;best=i;}}
  return best;
 }
 // ----- the way: straight on where there is room, else by the roads, with the corners nobody needs left out, and round whoever stands on it -----
 const road=(a,b)=>clear(a,b,RAIN.wide)?[]:roadWay(api,a,b,RAIN.room);
 // door: of the place he goes to or comes from: on his way where he cannot walk straight on.
 function way(member,to,door){
  const blade=BLADES.has(member.npc.id),wide=blade?RAIN.blade.wide:RAIN.wide,from={...here(member)},goal={x:to.x,z:to.z};
  let line=clear(from,goal,wide)?[from,goal]:null;
  if(!line){
   const a=door&&road(from,door),b=door&&road(door,goal),via=a&&b?[...a,{x:door.x,z:door.z},...b]:roadWay(api,from,goal,RAIN.room);if(!via)return null;
   const all=[...via,goal];line=[from];
   for(let i=0;i<all.length;){let j=all.length-1;while(j>i&&!clear(line.at(-1),all[j],wide))j--;line.push(all[j]);i=j+1;}
  }
  return round(member,line,blade?RAIN.blade.pass:RAIN.pass,wide).slice(1,-1);
 }
 // How far (x,z) is from the line from a to b.
 const beside=(p,a,b)=>{const vx=b.x-a.x,vz=b.z-a.z,k=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.z-a.z)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(a.x+vx*k-p.x,a.z+vz*k-p.z);};
 // Whoever stands within three metres of the way is gone round, also two who stand together: the shortest way over its own corners and eight points about
 // each of them, rather a little longer than close by a wall. None: as it was, and he steps aside on the spot (cast-models.js people).
 function round(member,line,pass,wide){
  const people=[];
  for(const other of cast){if(other===member||other.npc.clue===true||other.visual.walking)continue;const p=other.visual.position;if(!p)continue;let near=Infinity;for(let i=1;i<line.length;i++)near=Math.min(near,beside(p,line[i-1],line[i]));if(near<3)people.push({x:p.x,z:p.z});}
  const open=(from,to)=>{for(const p of people)if(beside(p,from,to)<Math.min(pass,flat(p,from),flat(p,to))-.01)return false;return true;};
  const apart=node=>people.every(p=>flat(p,node)>=pass),nodes=[line[0],line.at(-1),...line.slice(1,-1).filter(apart)],last=1,cost=[0],before=[],done=[];
  let free=nodes.length===line.length;for(let i=1;i<line.length;i++)if(!open(line[i-1],line[i]))free=false;if(free)return line;
  for(const p of people)for(let k=0;k<8;k++){const node={x:p.x+Math.sin(k*Math.PI/4)*(pass*1.1),z:p.z+Math.cos(k*Math.PI/4)*(pass*1.1)};if(apart(node))nodes.push(node);}
  for(let k=1;k<nodes.length;k++)cost[k]=Infinity;
  for(;;){
   let n=-1;for(let k=0;k<nodes.length;k++)if(!done[k]&&cost[k]<Infinity&&(n<0||cost[k]<cost[n]))n=k;if(n<0)return line;if(n===last)break;done[n]=true;
   for(let k=1;k<nodes.length;k++){
    const next=cost[n]+flat(nodes[n],nodes[k]);if(done[k]||next>=cost[k]||!open(nodes[n],nodes[k]))continue;
    const by=clear(nodes[n],nodes[k],wide)?next:next+1.5;if(by<cost[k]&&(by===next||clear(nodes[n],nodes[k],RAIN.room))){cost[k]=by;before[k]=n;}
   }
  }
  const out=[];for(let k=last;k!==undefined;k=before[k])out.push(nodes[k]);return out.reverse();
 }
 function walk(member,s,to,yaw,pace){
  const via=way(member,to,s.door);if(!via)return false;
  member.visual.walkTo(to.x,to.z,{yaw,heightAt:ground,speed:pace,via,turn:true,free,around:BLADES.has(member.npc.id)&&others?s.around??=bodies=>others(member,bodies,0,RAIN.blade.pass):null});
  s.idle=0;return true;
 }
 const paceOf=member=>RAIN.pace[member.npc.id]??RAIN.stride;
 // How near the player is; whoever the story waits on stays while they come to him.
 function kept(member){
  const p=api.getPlayer?.()?.position;if(!p)return false;const d=flat(p,here(member));
  return d<(asked(member.npc.id)?RAIN.asked:RAIN.shy);
 }
 function depart(member,s){
  if(s.tries<3||asked(member.npc.id))if(kept(member)){s.tries++;s.left=1.2;return;}
  const index=s.spot>=0?s.spot:choose(member);if(index<0){s.phase='stay';return;}
  const place=list()[index];s.spot=index;s.door=place.door;s.tries=0;sought=true;
  if(flat(place,here(member))<=RAIN.there){s.phase='there';s.out=true;member.visual.stand?.(place.yaw);return;}
  if(!walk(member,s,place,place.yaw,paceOf(member))){s.spot=-1;s.phase='stay';return;}
  s.phase='go';s.out=true;
 }
 function homeward(member,s){
  const own=home(member.npc),to=s.to;to.x=own.x;to.z=own.z;sought=true;s.spot=-1;s.tries=0;
  if(flat(to,here(member))<=RAIN.there||!walk(member,s,to,member.npc.yaw??0,Math.max(RAIN.least,paceOf(member)*RAIN.back))){arrived(member,s,to);return;}
  s.phase='home';
 }
 // At his own place again. No way there on foot: he is there when nobody looks, not walking through a wall.
 function arrived(member,s,to){
  if(flat(to,here(member))>1){
   if(inSight(api,at.x,at.z)||inSight(api,to.x,to.z)){s.phase='home';s.idle=0;s.tries=RAIN.tries;return;}
   member.visual.place(to.x,ground(to.x,to.z),to.z,member.npc.yaw??0);member.x=to.x;member.z=to.z;
  }
  // Whoever strolls does so again from here; whoever has a post turns to it as he stood (cast-models.js stand).
  if(member.npc.roam!==false)member.visual.stand?.(null);
  drop(s);stroll(member);
 }
 function drop(s){s.phase='';s.out=s.lost=false;s.spot=-1;s.tries=0;s.left=s.idle=0;}
 // On his way: there, held up, or somebody stands on his place for the moment.
 function onWay(member,s,to,dt){
  if(member.visual.walking){s.idle=0;return false;}
  if(flat(to,here(member))<=RAIN.there)return true;
  if((s.idle+=dt)<RAIN.again||sought)return false;
  sought=true;s.idle=0;s.tries++;
  if(s.phase==='home'){if(s.tries>RAIN.tries||!walk(member,s,to,member.npc.yaw??0,RAIN.least))arrived(member,s,to);}
  else if(!walk(member,s,to,to.yaw,paceOf(member)))s.idle=-6;
  return false;
 }
 function step(member,s,dt){
  switch(s.phase){
   case '':
    if(wet){s.phase='wait';s.left=wait();s.tries=0;}
    // Whoever had him has let go of him where he stood: he goes home.
    else if(s.lost){s.lost=false;const own=home(member.npc);if(!member.visual.walking&&flat(own,here(member))>(member.npc.roam||0)+1.2){s.phase='linger';s.out=true;s.left=wait();}}
    return;
   case 'wait':if(!wet){if(s.out){s.phase='linger';s.left=wait();}else drop(s);}else if((s.left-=dt)<=0&&!sought)depart(member,s);return;
   case 'stay':if(!wet)drop(s);return;
   case 'go':if(!wet){s.phase='linger';s.left=wait();}else if(onWay(member,s,list()[s.spot],dt))s.phase='there';return;
   case 'there':if(!wet){s.phase='linger';s.left=wait();}else if(!member.visual.walking&&flat(list()[s.spot],here(member))>RAIN.there+.25){s.phase='go';s.idle=0;}return;
   case 'linger':if(wet){s.phase='wait';s.left=.4+random();}else if((s.left-=dt)<=0&&!sought&&!kept(member))homeward(member,s);return;
   case 'home':if(wet){s.phase='wait';s.left=wait();}else if(onWay(member,s,s.to,dt))arrived(member,s,s.to);
  }
 }
 // Set down under his roof: it rains as the place is come to, or a told scene has let go of him. Nobody sees it. Returns whether he stands there.
 function settle(member){
  if(rain()>=RAIN.on)wet=true;if(!wet||!list()||!goes(member)||taken(member))return false;
  const s=stateOf(member);drop(s);const index=choose(member);if(index<0)return false;const place=list()[index];
  member.visual.place(place.x,ground(place.x,place.z),place.z,place.yaw);member.x=place.x;member.z=place.z;member.visual.stand?.(place.yaw);
  s.phase='there';s.out=true;s.spot=index;s.door=place.door;out=1;return true;
 }
 return {
  get raining(){return wet;},
  settle,
  // Everybody of a place that is seen from now on (its first frame).
  arrive(){if(rain()>=RAIN.on&&list())for(let i=0;i<cast.length;i++)if(!cast[i].shelter?.out)settle(cast[i]);},
  // Somebody else has put him somewhere.
  release(member){if(member.shelter)drop(member.shelter);member.visual.stand?.(null);},
  update(dt){
   if(!(dt>0)||!list())return;const strength=rain();if(wet?strength<RAIN.off:strength>=RAIN.on)wet=!wet;
   if(!wet&&!out)return;out=0;sought=false;
   for(let i=0;i<cast.length;i++){
    const member=cast[i],s=member.shelter;if(!s&&!wet||!goes(member))continue;
    if(taken(member)){if(s?.phase){const away=s.out;drop(s);s.lost=away;}if(s?.lost)out++;continue;}
    if(!paused(member))step(member,s??stateOf(member),dt);
    if(member.shelter?.phase||member.shelter?.lost)out++;
   }
  },
  clear(){wet=false;out=0;},
  inspect:()=>({raining:wet,people:cast.filter(member=>member.shelter?.phase).map(member=>({id:member.npc.id,phase:member.shelter.phase,spot:list()?.[member.shelter.spot]?.id??null}))}),
 };
}
