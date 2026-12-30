// The herbs of chapter 2 are by the stream (E25, the author 2026-12-30: "언덕에서 꽃 세개 따오는거 이쪽으로 위치 바꾸면 어떨까? 컷씬에서 냇가가 자연스럽게 냇가쪽으로 유인하고 냇가를 첨벙첨벙 건너서"): the three plants are
// to be had on foot through the water in the new land and in the old one, everything stands where it can stand, the picture begins by itself, and their horse is there when they come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Matrix,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {PLAINS_STREAM,PLAINS_TREASURE_ANCHORS,plainsObstacles,plainsRoadDistance} from '../src/great-plains-layout-base.js';
import {plainsPlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {PLAINS_MONSTER_SPAWNS} from '../src/plains-monster-spawns.js';
import {calm,streamFinder,streamLine,wetRuns} from '../src/v03/look/water-shape.js';
import {STREAM_LEVEL} from '../src/v03/look/water-ground.js';
import {createShelter} from '../src/v03/look/wet-shelter.js';
import {STREAM} from '../src/v03/data/chapter2/stream.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {GATHER} from '../src/v03/party/party-gather.js';
import {createPartyMount} from '../src/v03/party/party-mount.js';
import {createRidingHorse} from '../src/v03/riding-horse.js';
import makeAlong from '../src/v03/party/plays/stream-along.js';
import {createChapter2,memory,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {SEEN_KEY} from '../src/v03/scene-skip.js';
import {setWorldCharacter} from '../src/world-limits.js';

// How far one can go on this map: the horse asks for it (riding-horse-path.js free).
setWorldCharacter('warrior-plains');

const T=createGreatPlainsV03Terrain(),ground=(x,z)=>T.heightAt(x,z),PLACES=settlementPlacements('great-plains',plainsPlacements()),RIM=106,BODY=.34,HORSE=.6;
const run=calm(wetRuns(streamLine(PLAINS_STREAM,{step:.5,level:STREAM_LEVEL}),ground).reduce((a,b)=>b.rows.length>a.rows.length?b:a)),find=streamFinder([run],ground);
const LANDS={'the new land':new VillageNavigation(plainsObstacles(PLACES,{fords:true,wade:true})),'the old land (?look=0)':new VillageNavigation(plainsObstacles(PLACES,{fords:true}))};
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),quiet=t=>{const real=console.warn;console.warn=()=>{};t.after(()=>{console.warn=real;});};
// Along the corners of a way, a step of 10 cm at a time, as the game moves her: where she gets to, and how deep it was.
function walk(nav,from,to,radius=BODY){
 const way=nav.path(from,to,radius,RIM);if(!way?.length)return {there:false,deep:0};let p={x:from.x,z:from.z},deep=0,wet=0;
 for(const at of [...way,to])for(let i=0;i<4000&&flat(p,at)>.12;i++){const d=flat(p,at),q={x:p.x+(at.x-p.x)/d*Math.min(d,.1),z:p.z+(at.z-p.z)/d*Math.min(d,.1)},was=p;p=nav.move(p,q,radius,RIM);const w=find(p.x,p.z);if(w){deep=Math.max(deep,w.deep);wet+=flat(p,was);}if(flat(p,was)<1e-4)break;}
 return {there:flat(p,to)<.3,deep,wet};
}
test('from the road on the horse to the bank, over the water on foot to each of the three, and back under the oak: in both lands',()=>{
 for(const [land,nav] of Object.entries(LANDS)){
  assert.ok(walk(nav,{x:-5,z:25},STREAM.bank,HORSE).there,land+': the two on their horse come to the bank');
  for(const [i,herb] of STREAM.herbs.entries()){
   const over=walk(nav,STREAM.bank,herb),back=walk(nav,herb,STREAM.seat);assert.ok(over.there&&back.there,`${land}: herb ${i+1} there ${over.there}, back ${back.there}`);
   assert.ok(over.wet>3&&back.wet>3,land+': through the water, not round it: '+over.wet.toFixed(1));assert.ok(over.deep>.2&&over.deep<.4,land+': to the knee at most: '+over.deep);
  }
  assert.ok(walk(nav,STREAM.herbs[0],STREAM.herbs[1]).there&&walk(nav,STREAM.herbs[1],STREAM.herbs[2]).there,land+': from one to the next');
 }
});
test('every plant stands on dry ground, in no stone and no tree, with room to kneel; off the roads, far from chests and dens; and the rest of the place is as it is drawn',()=>{
 const J=elenaJournal('ko'),NPCS=J.NPCS.filter(npc=>npc.id.startsWith('herb-'));assert.deepEqual(NPCS.map(npc=>[npc.map,npc.x,npc.z]),STREAM.herbs.map(p=>['great-plains',p.x,p.z]));
 const level=p=>run.rows.reduce((a,b)=>flat(b,p)<flat(a,p)?b:a).y;
 for(const [i,p] of STREAM.herbs.entries()){
  assert.ok(ground(p.x,p.z)-level(p)>.2,'herb '+(i+1)+' over the water: '+(ground(p.x,p.z)-level(p)).toFixed(2));assert.equal(find(p.x,p.z),null);assert.ok(p.x>run.rows.reduce((a,b)=>Math.abs(b.z-p.z)<Math.abs(a.z-p.z)?b:a).x,'on the far bank');
  for(const nav of Object.values(LANDS)){assert.ok(nav.free(p,.3,RIM));let room=0;for(let k=0;k<12;k++){const a=k*Math.PI/6,q={x:p.x+Math.sin(a)*GATHER.reach,z:p.z+Math.cos(a)*GATHER.reach};if(nav.free(q,.3,RIM)&&!find(q.x,q.z))room++;}assert.ok(room>=9,'room to kneel round herb '+(i+1)+': '+room);}
  assert.ok(plainsRoadDistance(p.x,p.z)>20);for(const chest of PLAINS_TREASURE_ANCHORS)assert.ok(flat(p,chest)>15,chest.id);
 }
 for(const den of PLAINS_MONSTER_SPAWNS.maps['great-plains'])for(const p of [...STREAM.herbs,STREAM.seat,STREAM.bank])assert.ok(Math.hypot((den.x??den.position?.x)-p.x,(den.z??den.position?.z)-p.z)>14,den.id);
 assert.ok(Math.max(...STREAM.herbs.flatMap(a=>STREAM.herbs.map(b=>flat(a,b))))<8.5,'near together');
 // Nothing of the plains comes near them on any of these steps.
 const hush=J.HUSH.find(row=>row.at.includes('E25/herbs'));for(const id of ['ride','stream','herbs','rain','back'])assert.ok(hush.at.includes('E25/'+id),id);assert.equal(hush.map,'great-plains');assert.ok(hush.radius>=200);
 // The oak: on land, big, and it keeps the rain off whoever sits under it.
 const oak=PLACES.find(p=>p.id==='v04-stream-oak'),dry=createShelter({map:{placements:PLACES}});assert.deepEqual([oak.x,oak.z],[STREAM.oak.x,STREAM.oak.z]);assert.equal(find(oak.x,oak.z),null);assert.ok(oak.scale>1.2);
 for(const [r,a] of [[.36,0],[-.36,0],[0,.6]]){const s=Math.sin(STREAM.seat.yaw),c=Math.cos(STREAM.seat.yaw),x=STREAM.seat.x+c*r+s*a,z=STREAM.seat.z-s*r+c*a;assert.ok(dry(x,z)>.9,'dry there: '+dry(x,z));}assert.equal(dry(STREAM.ford.x,STREAM.ford.z),0);
 for(const nav of Object.values(LANDS))for(const [name,p,r] of [['bank',STREAM.bank,BODY],['seat',STREAM.seat,BODY],['horse',STREAM.horse,.5]])assert.ok(nav.free(p,r,RIM),name);
 assert.ok(flat(STREAM.seat,oak)-oak.colliderRadius>.5&&flat(STREAM.seat,oak)<2.4,'the trunk is at their backs');
 // Nobody and nothing of the pictures stands in the water; the way from the ford to the oak passes the horse.
 for(const id of ['stream','tree']){const set=STAGE_SETS[id],s=Math.sin(set.yaw),c=Math.cos(set.yaw),at=([r,a])=>({x:set.at.x+c*r+s*a,z:set.at.z-s*r+c*a});for(const row of [...Object.values(set.people),set.horse]){const p=at(row);assert.equal(find(p.x,p.z),null,id+' '+row);assert.ok(LANDS['the new land'].free(p,.3,RIM),id+' '+row);}}
});
test('the lens goes down along the water without a jump, over the ground, and ends before the first plant; the last picture has all three of them in the frame of a phone',()=>{
 const along=makeAlong(),eye=new Vector3(),aim=new Vector3(),was=new Vector3(),seen=new Vector3();let wet=0,n=0;assert.equal(along.look('e',1,eye,aim),false);
 for(let t=0;t<14;t+=1/30){assert.equal(along.look('along',t,eye,aim),true);assert.ok(eye.y>ground(eye.x,eye.z)+.22,'over the ground at '+t.toFixed(1));if(t<4.3){n++;if(find(eye.x,eye.z))wet++;}
  if(t>0){assert.ok(Vector3.Distance(eye,was)<.14,'the eye at '+t.toFixed(2));const a=aim.subtract(eye).normalize(),b=seen;assert.ok(Math.acos(Math.min(1,Vector3.Dot(a,b)))<.035,'it turns slowly '+t.toFixed(2));}was.copyFrom(eye);seen.copyFrom(aim.subtract(eye).normalize());}
 assert.equal(wet,n,'over the water');const plant=STREAM.herbs[0];assert.ok(flat({x:eye.x,z:eye.z},plant)<2.1&&flat({x:aim.x,z:aim.z},plant)<.2);
 const set=STAGE_SETS.stream,s=Math.sin(set.yaw),c=Math.cos(set.yaw),y=ground(set.at.x,set.at.z),put=([r,a,u])=>[set.at.x+c*r+s*a,y+u,set.at.z-s*r+c*a],[E,A]=[put(set.cams.go.eye),put(set.cams.go.aim)],f=[A[0]-E[0],A[1]-E[1],A[2]-E[2]],l=Math.hypot(...f),h=Math.hypot(f[0],f[2]),half=Math.tan(.325);
 for(const [i,p] of STREAM.herbs.entries()){const d=[p.x-E[0],ground(p.x,p.z)+.25-E[1],p.z-E[2]],deep=(d[0]*f[0]+d[1]*f[1]+d[2]*f[2])/l,right=(d[2]*f[0]-d[0]*f[2])/h,up=(d[1]-f[1]/l*deep)/(h/l);assert.ok(deep>5&&Math.abs(right)<half*deep*800/360*.92&&Math.abs(up)<half*deep*.5,'herb '+(i+1)+' in the picture: '+[right/deep,up/deep].map(v=>v.toFixed(2)));}
});
test('they come near and the picture begins by itself; what they were saying is broken off; then they stand on the bank in the sun, and their horse with them',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E25/stream'});t.after(()=>{g.dispose();restore();});const still=[],asked=[];let kept=0;
 // They have ridden and run since E23 (party-lessons.js): no lesson stands before their talk.
 g.title();g.api.save.journey.setItem(g.story.storeKey+':lessons',JSON.stringify({known:g.content.LESSONS.map(row=>row.id)}));g.resume();
 Object.assign(g.sky,{holdHour(){},holdWeather(){},setAutoWeather:(weather,hours,how)=>asked.push([weather,how])});g.world.riding={active:true,phase:'mounted',stand:at=>still.push(at),unstand:()=>still.push(null),keep(at){kept++;assert.equal(at,undefined,'the one of the picture stays, no other is put there');this.phase='waiting';},leave(){this.active=false;this.phase='on-foot';}};
 await g.until(()=>g.party.ready);g.hero.position.x=20;g.hero.position.z=20;for(let i=0;i<120;i++){g.hero.position.x+=.15;await g.frames(1);}assert.equal(g.chat.id,'c2-herb-look');assert.equal(g.story.dialogueOpen,false);assert.equal(g.story.inspect().guide,'spot:stream');
 g.hero.position.x=STREAM.bank.x-10;g.hero.position.z=STREAM.bank.z;await g.frames(3);assert.equal(g.chat.active,false,'nobody talks on');assert.ok(await g.until(()=>g.story.dialogueOpen,600));
 assert.equal(g.director.set,'stream');assert.equal(g.world.riding.active,false);assert.ok(still.at(-1).drinks&&flat(still.at(-1),STREAM.horse)<.05);const sun=asked.find(([weather,how])=>weather==='clear'&&how.instant===false);assert.ok(sun&&sun[1].seconds>=3&&flat(sun[1].sun,STREAM.herbs[0])<1,'the clouds open over the plants');
 // The way over (`go`) is seen alone before the last line, and he says it to our faces: until 2026-12-30 he spoke with his back to us (the author, 17:14: whoever speaks is seen, face and breast; v04-speaker-seen).
 const cams=[];assert.ok(await play(g,g.step,{onLine:()=>cams.push(g.director.inspect().cam)}));assert.deepEqual(cams,['e','over','over','j','e','j']);{const last=g.content.DIALOGUES['c2-stream'].at(-1);assert.equal(last.who,'요아힘');assert.equal(last.cue.before.cam,'go');assert.ok(last.cue.before.seconds>=2);}await g.until(()=>!g.director.active,200);await g.frames(20);
 assert.equal(g.key(),'E25/herbs');assert.equal(kept,1);assert.ok(flat({x:g.hero.position.x,z:g.hero.position.z},STREAM.bank)<3,'on the near bank');assert.equal(g.api.input.suspended,false);assert.ok(g.ally().gap<3);assert.equal(asked.at(-1)[0],'clear');
});
test('a record from before there was the picture sees it once, if nothing is dug yet; one with a plant in the bag goes on with the other two',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);const local=memory();
 const first=createChapter2({at:'E25/herbs',local});assert.equal(first.key(),'E25/stream');first.dispose();
 for(const key of local.length?Array.from({length:local.length},(_,i)=>local.key(i)):[])if(key.includes(SEEN_KEY))local.removeItem(key);
 // Seen to its end on this browser: a record opened later begins on the bank.
 const g=createChapter2({at:'E25/stream',local});await g.until(()=>g.party.ready);assert.ok(await play(g));assert.equal(g.key(),'E25/herbs');g.dispose();
 const again=createChapter2({at:'E25/herbs',local});assert.equal(again.key(),'E25/herbs');
 // Half done: the rest is by the stream, and nobody is stuck.
 again.title();const raw=again.api.save.journey,key=again.story.storeKey,record=JSON.parse(raw.getItem(key));raw.setItem(key,JSON.stringify({...record,done:['herb-1']}));again.resume();assert.equal(again.key(),'E25/herbs');assert.deepEqual(again.story.log.snapshot().done,['herb-1']);
 await again.until(()=>again.party.ready&&again.story.castVisual('herb-2'));assert.equal(again.story.castVisual('herb-1'),null);assert.equal(again.story.inspect().guide.startsWith('npc:herb-'),true);assert.ok(await play(again));assert.equal(again.key(),'E25/rain');again.dispose();
 // Whoever had none of it kept (no storage): left where they are.
 const none=createChapter2({at:'E25/herbs'});assert.equal(none.key(),'E25/herbs');none.dispose();
});
// ----- the horse itself, without its model -----
function stable(){
 const {document:doc}=parseHTML('<html lang="ko"><body><main id="app"><div class="top-actions"></div><button id="attack-button"></button></main></body></html>'),root=doc.getElementById('app'),slot=new Map([['v03:stable:horse','1']]),engine=new NullEngine(),scene=new Scene(engine);
 const nav=LANDS['the new land'],world={mapId:'great-plains',terrain:{heightAt:ground},navigation:nav},saddle={position:new Vector3(),rotation:new Vector3(),parent:{computeWorldMatrix:()=>Matrix.IdentityReadOnly},isDisposed:()=>false};
 const actor={position:{x:STREAM.bank.x,y:0,z:STREAM.bank.z},rotation:{y:1.5},metadata:{saddleOffset:saddle},getChildMeshes:()=>[],getDescendants:()=>[]},made=[],mount=createPartyMount(),ally={x:STREAM.bank.x-1,z:STREAM.bank.z-1,yaw:1.5};
 const ride=createRidingHorse({root,world,player:()=>actor,partner:()=>mount.with({members:['elena','joachim'],active:'elena',ally}),storage:{getItem:k=>slot.get(k),setItem:(k,v)=>slot.set(k,v)},ridingAllowed:()=>true,forwardYaw:()=>0,tell(){},
  pose:()=>({ready:true,hips:{computeWorldMatrix(){},get absolutePosition(){return new Vector3(0,1+saddle.position.y,0);}},apply(){}}),
  makeHorse:({wagon})=>{const body=new TransformNode('horse',scene),chest=new TransformNode('chest',scene);chest.parent=body;chest.position.y=1.2;body.position.set(wagon.x,ground(wagon.x,wagon.z),wagon.z);body.rotation.y=wagon.yaw;const horse={root:body,at:{x:wagon.x,z:wagon.z,yaw:wagon.yaw},ready:Promise.resolve({}),play(){},grazes:false,graze(on){horse.grazes=on;},saddleContactToRef(v){v.set(0,1.48,0);return true;},speed(){},place(x,z,yaw){horse.at={x,z,yaw};},dispose(){horse.gone=true;body.dispose();}};made.push(horse);return horse;}});
 ride.updateAvailability();const step=(seconds,each)=>{for(let i=0;i<seconds*30;i++){ride.afterMove({state:'idle'},0,1/30);each?.(i);}};return {ride,actor,ally,made,step,mount};
}
test('their horse grazes on the near bank for as long as they are across, and they come back to it on their own feet',async()=>{
 const h=stable(),at={...STREAM.horse,drinks:true},settle=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
 h.ride.stand(at);await settle();assert.equal(h.ride.phase,'on-foot','in the picture');h.ride.keep();await settle();assert.equal(h.ride.phase,'waiting');assert.equal(h.made[0].grazes,true);assert.ok(flat(h.ride.waitingAt,STREAM.horse)<1e-6);
 h.actor.position.x=STREAM.herbs[2].x;h.actor.position.z=STREAM.herbs[2].z;h.ally.x=h.actor.position.x-1;h.ally.z=h.actor.position.z;h.step(180);assert.equal(h.ride.phase,'waiting','three minutes over there');assert.equal(h.made[0].gone,undefined);
 // The button from over there: they wade back to it by themselves and ride on from where it stood.
 h.ride.getOn();assert.equal(h.ride.phase,'approaching');assert.equal(h.made[0].grazes,false);let wet=0,seconds=0;while(!h.ride.active&&seconds<30){h.ride.afterMove({state:'idle'},0,1/30);seconds+=1/30;if(find(h.mount.front.x,h.mount.front.z))wet++;}assert.ok(h.ride.active,'on it');assert.ok(wet>20,'he went through the water');assert.ok(flat(h.actor.position,STREAM.horse)<.01);assert.equal(h.made.length,1);h.ride.dispose();
 // Left for good it goes its way; put there for a record that is opened in the middle.
 const k=stable();k.ride.keep(at);await settle();assert.equal(k.ride.phase,'waiting');k.actor.position.x-=70;k.step(.1);assert.equal(k.ride.phase,'departing');k.ride.dispose();
 const blow=stable();blow.ride.keep(at);await settle();blow.ride.playerDamaged({});assert.equal(blow.ride.phase,'departing');blow.ride.dispose();
});
