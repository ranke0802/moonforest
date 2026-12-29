// The animals of the village that go with whoever has their heart (src/v03/village-pets.js, pet-place.js): up to four at once, each at its own place, through nobody and no wall, on any map; and where they are not to be seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as loaded} from 'node:timers/promises';
import {villageObstacles} from '../src/village-layout.js';
import {setEnemyTravelRule} from '../src/world-limits.js';
import {clampVillageExit} from '../src/map-travel.js';
import {VILLAGE_EXIT_LIMIT,villageTravelLimit} from '../src/village-ground-layout.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {createVillagePets,VILLAGE_PETS} from '../src/v03/village-pets.js';
import {FOLLOW,placeAside,placeBehind,placeUnseen} from '../src/v03/pet-place.js';
import {BOND,createPetBonds,PET_IDS,PET_KEY} from '../src/v03/pet-bond.js';

const nav=new VillageNavigation(villageObstacles()),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),radius=Object.fromEntries(VILLAGE_PETS.map(p=>[p.id,p.radius]));
export const slot=(pets={},clock=1000)=>{const rows=new Map([[PET_KEY,JSON.stringify({v:1,clock,pets})]]);return {rows,bindingRevision:0,getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};};
export const friends=(ids=PET_IDS)=>Object.fromEntries(ids.map(id=>[id,{points:BOND.full,pet:0,fed:0,home:false}]));
// view: what is in the picture: nothing behind the lens, which looks from `eye` to her.
export function stage({ids=PET_IDS,outside=false,navigation=nav,people=[],at={x:0,z:5},storage=slot(friends(ids))}={}){
 const eye={x:at.x,y:3,z:at.z-5},player={x:at.x,z:at.z},drawn=new Map(),freed=[],story={people,pictured:false,keepsOut:()=>false,chatting:false},battle={combatCount:0,encounters:[]},riding={active:false,phase:'on-foot'};
 const world={scene:{},navigation,terrain:{heightAt:()=>0},camera:{globalPosition:eye},riding,v03:{story,party:null}},bonds=createPetBonds({storage});
 const view={prepare(){},hidden(x,_y,z,r=0){const dx=player.x-eye.x,dz=player.z-eye.z,l=Math.hypot(dx,dz)||1,ahead=((x-eye.x)*dx+(z-eye.z)*dz)/l,aside=Math.abs((x-eye.x)*dz-(z-eye.z)*dx)/l;return ahead<-r||aside>Math.max(0,ahead)*1.1+r;}};
 const pets=createVillagePets(world,{bonds,outside,battle,view,models:Object.fromEntries(VILLAGE_PETS.map(p=>[p.id,p.id])),load:async(_s,_u,id)=>({act(o){drawn.set(id,{...o});},pose(x,y,z,yaw,walking,rate,visible){drawn.set(id,{x,y,z,yaw,visible,clip:walking?'Walk':'Idle',home:true});},dispose(){freed.push(id);drawn.delete(id);}})});
 const step=async(seconds=1/30,options)=>{pets.update(seconds,player,options);await loaded();};
 const go=async(x,z,speed=4.4,each=null)=>{while(Math.hypot(x-player.x,z-player.z)>.05){const d=Math.hypot(x-player.x,z-player.z),s=Math.min(d,speed/30);player.x+=(x-player.x)/d*s;player.z+=(z-player.z)/d*s;const back={x:player.x-(x-player.x)/Math.max(d,.2)*5,z:player.z-(z-player.z)/Math.max(d,.2)*5};eye.x+=(back.x-eye.x)*.06;eye.z+=(back.z-eye.z)*.06;await step();each?.();}};
 return {world,story,battle,riding,player,eye,pets,bonds,drawn,freed,step,go,storage,by:id=>pets.residents.find(p=>p.config.id===id),wait:async(seconds,each=null)=>{for(let i=0;i<seconds*30;i++){await step();each?.();}}};
}
const seen=s=>[...s.drawn.values()].filter(o=>o.visible).length;

test('four places behind her, none on another; in a fight away from it and never between the lens and her',()=>{
 for(const way of [0,1,2.5,-2]){
  const at=FOLLOW.fan.map((_,i)=>placeBehind({},i,3,-2,way));
  for(const [i,p] of at.entries()){const dx=p.x-3,dz=p.z+2;assert.ok(dx*Math.sin(way)+dz*Math.cos(way)<-1.2,'behind her');for(const q of at.slice(i+1))assert.ok(flat(p,q)>.95,'their own places');}
 }
 for(let i=0;i<4;i++){const p=placeAside({},i,{x:0,z:0},{x:0,z:4},{x:0,z:-6},()=>true);assert.ok(flat(p,{x:0,z:4})>FOLLOW.clear+2);const off=Math.abs(Math.atan2(p.x,p.z)-Math.PI);assert.ok(Math.min(off,2*Math.PI-off)>.3,'not before the lens');}
 const p=placeUnseen({},1,{x:0,z:0},{x:0,z:-5},()=>true,(x,z)=>z>-5);assert.ok(p.z<-5);assert.equal(placeUnseen({},1,{x:0,z:0},{x:0,z:-5},()=>false,()=>false),null);
});

test('they come from where nobody looks, all four, and go with her through the village: through no wall, no villager, not her and not one another',async()=>{
 const people=[{npc:{id:'a'},visual:{position:{x:1.2,z:9.5}}},{npc:{id:'b'},visual:{position:{x:-1.4,z:12}}}],s=stage({people});let appeared=0,worst=9,late=0,frames=0,fast=0;const was=new Map();
 const look=()=>{
  frames++;for(const p of s.pets.residents){
   const o=s.drawn.get(p.config.id);if(!o)continue;const before=was.get(p.config.id);
   if(o.visible&&!before?.visible&&p.mode==='with'){appeared++;assert.ok(s.world&&Math.hypot(o.x-s.eye.x,o.z-s.eye.z)<30);}
   if(before&&o.visible&&before.visible)fast=Math.max(fast,flat(o,before)*30);was.set(p.config.id,{x:o.x,z:o.z,visible:o.visible});if(!o.visible)continue;
   assert.ok(nav.free(o,p.config.radius*.85),`${p.config.id} in a wall at ${o.x.toFixed(2)},${o.z.toFixed(2)}`);
   assert.ok(flat(o,s.player)>.34+p.config.radius-.12,`${p.config.id} in her: ${flat(o,s.player).toFixed(2)}`);
   for(const one of people)assert.ok(flat(o,one.visual.position)>.34+p.config.radius-.03,`${p.config.id} in a villager`);
   for(const q of s.pets.residents)if(q!==p&&s.drawn.get(q.config.id)?.visible){const d=flat(o,s.drawn.get(q.config.id));worst=Math.min(worst,d-p.config.radius-q.config.radius);}
   if(flat(o,s.player)>8)late++;
  }};
 await s.wait(3,look);assert.equal(s.pets.following,4);
 // Round the well and between the houses, along ways the village has.
 const stops=[[0,14],[4,8],[1,-3],[-3,2],[0,16],[2,24]].map(([x,z])=>nav.findFree({x,z},.4));
 for(const to of stops){for(const at of nav.path(s.player,to,.34))await s.go(at.x,at.z,4.4,look);await s.wait(1,look);}
 assert.ok(worst>-.02,'they do not stand in one another: '+worst);assert.equal(seen(s),4,'all of them are there');assert.ok(late/frames<.25,'they keep up: '+(late/frames).toFixed(2));assert.ok(fast<FOLLOW.most+1.5,'nobody leaps: '+fast.toFixed(1));
 // She stands: they sit down, each by itself, looking at her.
 await s.wait(4,look);for(const p of s.pets.residents){const o=s.drawn.get(p.config.id);assert.ok(o.sit>.95,p.config.id+' sits '+o.sit);assert.equal(o.clip,'Idle');const off=Math.atan2(s.player.x-o.x,s.player.z-o.z)-o.yaw;assert.ok(Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))<.6);}
 s.pets.dispose();assert.equal(s.freed.length,4);
});

test('far behind they are set down behind the lens, unseen; on the horse and in a told picture none is there, and they come up afterwards',async()=>{
 const open={free:()=>true,segmentClear:()=>true,constrain(){},steer:(a,b)=>b},s=stage({navigation:open});await s.wait(3);
 s.player.x+=40;s.eye.x+=40;await s.wait(.2);for(const p of s.pets.residents)assert.ok(flat(p,s.player)<16,p.config.id+' '+flat(p,s.player));await s.wait(3);assert.equal(seen(s),4);
 s.riding.active=true;s.riding.phase='mounted';await s.step();assert.equal(seen(s),0,'nobody runs beside the horse');s.player.x+=60;s.eye.x+=60;await s.wait(1);assert.equal(seen(s),0);
 s.riding.active=false;s.riding.phase='on-foot';await s.step();for(const o of s.drawn.values())assert.ok(!o.visible||o.x<1e9);await s.wait(4);assert.equal(seen(s),4);
 // A told picture: gone at the cut, whether the day goes on (paused) or not; a talk of two people is none.
 await s.step(1/30,{told:true,pictured:true});assert.equal(seen(s),0);await s.wait(4);assert.equal(seen(s),4);await s.step(1/30,{told:true,pictured:false});assert.equal(seen(s),4);
 s.pets.hideFollowers();assert.equal(seen(s),0);await s.wait(4);assert.equal(seen(s),4);s.pets.dispose();
});

test('in a fight they keep back and are nobody\'s aim; then they come again',async()=>{
 const s=stage({navigation:{free:()=>true,segmentClear:()=>true,constrain(){},steer:(a,b)=>b}});await s.wait(3);
 const foe={active:true,radius:.45,actor:{position:{x:s.player.x,z:s.player.z+3}}};s.battle.encounters=[foe];s.battle.combatCount=1;await s.wait(5);
 for(const p of s.pets.residents){assert.ok(flat(p,foe.actor.position)>FOLLOW.clear,p.config.id+' '+flat(p,foe.actor.position));assert.ok(flat(p,s.player)>3.5);}
 assert.deepEqual(s.battle.encounters,[foe]);s.battle.combatCount=0;s.battle.encounters=[];await s.wait(6);for(const p of s.pets.residents)assert.ok(flat(p,s.player)<4.2,p.config.id+' '+flat(p,s.player));s.pets.dispose();
});

test('sent home it walks home and lives there as before; called, it comes along; abroad only those that follow are loaded at all',async()=>{
 const s=stage({ids:['adventurer-dog'],at:{x:-3,z:9}});await s.wait(3);const dog=s.by('adventurer-dog');assert.equal(dog.mode,'with');assert.equal(s.pets.following,1);assert.equal(s.by('scarf-cat').mode,'home','the others are as ever');
 assert.equal(s.bonds.stay('adventurer-dog',true),true);await s.step();assert.equal(dog.mode,'leaving');await s.wait(25);assert.equal(dog.mode,'home');assert.ok(Math.hypot(dog.x-dog.home.x,dog.z-dog.home.z)<5);assert.equal(JSON.parse(s.storage.rows.get(PET_KEY)).pets['adventurer-dog'].home,true);
 s.bonds.stay('adventurer-dog',false);await s.wait(4);assert.equal(dog.mode,'with');assert.ok(flat(dog,s.player)<4);s.pets.dispose();
 const out=stage({ids:['scarf-cat','map-mouse'],outside:true});await out.wait(3);assert.deepEqual([...out.drawn.keys()].sort(),['map-mouse','scarf-cat']);assert.equal(seen(out),2);
 out.bonds.stay('scarf-cat',true);await out.wait(20);assert.deepEqual(out.freed,['scarf-cat'],'out of sight it is let go');assert.equal(out.by('scarf-cat').mode,'gone');out.pets.dispose();
});

// Found on 2026-12-29 while filming: at the gate all four stood still on the village's own circle, 48 m, and she went down the road without them.
test('out of the gate and down the road they stay with her, to where the plains begin',async t=>{
 // As main.js has it for everybody who walks there.
 setEnemyTravelRule({limit:(position,normal)=>villageTravelLimit(position,normal+.5)-.5,clamp:clampVillageExit,outside:(point,limit)=>limit>48&&Math.hypot(point.x,point.z)>48&&villageTravelLimit(point,0)===0,warmLimits:()=>[VILLAGE_EXIT_LIMIT-.5]});t.after(()=>setEnemyTravelRule(null));
 const s=stage({at:{x:.3,z:24}});s.world.mapId='village';await s.wait(3);assert.equal(seen(s),4);let far=0;
 await s.go(.3,66,4.9,()=>{if(s.player.z>53)for(const p of s.pets.residents)if(s.drawn.get(p.config.id)?.visible)far=Math.max(far,flat(p,s.player));});await s.wait(2);
 for(const p of s.pets.residents)assert.ok(p.z>58&&flat(p,s.player)<6&&s.drawn.get(p.config.id).visible,`${p.config.id} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);assert.ok(far<7,'beyond the gate, the farthest '+far.toFixed(1));
});

// The cat stood in Elena's skirt while she stroked the dog (seen while filming, 2026-12-29).
test('while she is down beside one of them the others stay out of her skirt',async()=>{
 const s=stage({at:{x:0,z:12}});await s.wait(4);assert.equal(seen(s),4);const dog=s.by('adventurer-dog'),others=s.pets.residents.filter(p=>p!==dog);
 for(const near of others){
  // It sits half-way to its place, so near that it would not get up by itself; she goes down beside it.
  const x0=near.x-s.player.x,z0=near.z-s.player.z,l=Math.hypot(x0,z0),way=Math.atan2(x0,z0)-.9;near.x=s.player.x+x0/l*Math.max(.5,l-1);near.z=s.player.z+z0/l*Math.max(.5,l-1);near.going=false;
  s.pets.meet(dog,s.player.x+Math.sin(way)*.92,s.player.z+Math.cos(way)*.92,way+Math.PI);await s.wait(1.4);
  for(let i=0;i<60;i++){await s.step();const x=s.player.x+Math.sin(way)*.25,z=s.player.z+Math.cos(way)*.25;for(const p of others)assert.ok(Math.hypot(p.x-x,p.z-z)>.72+p.config.radius-.06,`${p.config.id} in her skirt, ${Math.hypot(p.x-x,p.z-z).toFixed(2)}`);}
  await s.wait(3);
 }
});
