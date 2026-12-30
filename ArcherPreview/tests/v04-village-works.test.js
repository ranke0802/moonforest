// The works of Mondheim (0.4, user 2026-12-24): a closed ring of log wall, two gatehouses, the bell tower, the herbalist's yard, the
// smithy and the training ground (src/v03/village-works.js), and the doors of the north gate (village-gate.js).
import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync,statSync} from 'node:fs';
import {mapNavigation} from '../src/world.js';import {villagePlacements} from '../src/fixed-layouts.js';import {setWorldCharacter} from '../src/world-limits.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';import {villageHeight} from '../src/village-terrain.js';import {villageRoadDistance} from '../src/village-layout-base.js';
import {BELL_TOWER,GATE_DOOR_ID,GATE_HOUSE_ID,PALISADE_RING,TRAINING,VILLAGE_GATE,VILLAGE_WORKS,bellPlace,gateDoorObstacles,insidePalisade,keepsPlace,musterPlaces,palisadeDistance,restPlaces,traineePlaces} from '../src/v03/village-works.js';
import {GATE_OPEN,GATE_TIMES,HOUSE_VEIL,createGateWatch,createVillageGate} from '../src/v03/village-gate.js';import {createChapterResidentVisits} from '../src/v03/chapter-resident-visits.js';
import {ringBeside} from '../src/v03/sparring-ring.js';import {NPCS} from '../src/v03/data/chapter1.js';import {PLACES,elenaJournal} from '../src/v03/data/chapter2.js';import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {SCENERY_ITEMS} from '../src/v03/scenery-items.js';import {obstacleClearance,sweepObstacle} from '../src/village-collision.js';
const works=JSON.parse(readFileSync(new URL('../public/assets/village-works.json',import.meta.url),'utf8')),old=JSON.parse(readFileSync(new URL('../public/assets/village.json',import.meta.url),'utf8'));
setWorldCharacter('warrior-v3');
const base=villagePlacements(),town=settlementPlacements('village',base),make=()=>mapNavigation({village:true,gameplayV03:true,placements:town}),nav=make();
const door=n=>n.obstacles.find(o=>o.id===GATE_DOOR_ID),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('the ring is closed: nobody slips between two sections, and nothing of the old broken wall is left',()=>{
 assert.ok(PALISADE_RING.length>=60&&PALISADE_RING.length<=80,String(PALISADE_RING.length));
 // Every joint: the ends of neighbours lap over each other.
 for(const side of ['e','w']){const row=PALISADE_RING.filter(p=>p.id.includes(`-${side}-`));for(let i=1;i<row.length;i++){const d=flat(row[i-1],row[i]);assert.ok(d<4.0,row[i].id+' '+d);}}
 // From the well outwards in every direction a child is stopped, except through the north gate.
 let open=0;const steps=720;for(let i=0;i<steps;i++){
  const a=i/steps*Math.PI*2,from={x:0,z:3},to={x:Math.sin(a)*75,z:3+Math.cos(a)*75};let out=false;
  // Straight on from the inside of the wall to its outside, right through it.
  for(let r=4;r<75;r+=.5){const p={x:Math.sin(a)*r,z:3+Math.cos(a)*r};if(palisadeDistance(p.x,p.z)>1.6||!insidePalisade(p.x,p.z))continue;const q={x:Math.sin(a)*(r+3.4),z:3+Math.cos(a)*(r+3.4)};out=nav.segmentClear(p,q,.2);break;}
  if(out)open++;void from;void to;
 }
 assert.equal(open,0,'gaps '+open);
 const wall=new Set(PALISADE_RING.map(p=>p.id));assert.ok(!town.some(p=>/^wall-|^wood-/.test(p.asset)&&!p.villagePlainsOutskirts));
 assert.ok(PALISADE_RING.every(p=>nav.obstacles.some(o=>o.id===p.id+'-0')),'solid');assert.equal(wall.size,PALISADE_RING.length);
 // It follows the ground: no section hangs in the air at an end by more than its stone foot hides.
 for(const p of PALISADE_RING){const dx=Math.cos(p.yaw)*2.05,dz=-Math.sin(p.yaw)*2.05,h=[villageHeight(p.x,p.z),villageHeight(p.x+dx,p.z+dz),villageHeight(p.x-dx,p.z-dz)];assert.ok(Math.max(...h)-Math.min(...h)<1.1,p.id);}
});

test('the way out of the village leads through the north gate and nowhere else; the south gate is barred',()=>{
 const n=make(),d=door(n);assert.equal(d.passable,true);
 assert.ok(n.segmentClear({x:-.3,z:50},{x:-.3,z:60},.7),'a rider passes');assert.ok(n.free({x:-.3,z:55.2},1.7,90)||n.free({x:-.3,z:55.2},1.6,90),'3.6 m wide');
 const way=n.path({x:0,z:30},{x:.3,z:66},.34,79.5);assert.ok(way.length,'reaches the road');
 d.passable=false;assert.ok(!n.segmentClear({x:-.3,z:52},{x:-.3,z:58},.2));const held=n.move({x:-.3,z:58},{x:-.3,z:50},.34,79.5);assert.ok(held.z>55.4,'a foe is held outside '+held.z);
 d.passable=true;assert.ok(n.move({x:-.3,z:58},{x:-.3,z:50},.34,79.5).z<51);
 assert.ok(!n.segmentClear({x:0,z:-39},{x:0,z:-46},.2),'south');
 const [door0]=gateDoorObstacles();assert.equal(obstacleClearance({x:door0.x,z:door0.z},door0),Infinity);assert.equal(sweepObstacle({x:-.3,z:58},{x:0,z:-6},door0,.3),null);
});

test('the doors: open in peace, shut behind him in a raid, open again to whoever plays, and never on a body',()=>{
 const w=createGateWatch(),run=(s,o)=>{for(let t=0;t<s;t+=.05)w.step(.05,typeof o==='function'?o(t):o);return w.amount;};
 run(1,{x:0,z:40});assert.equal(w.amount,1);
 // A raid, he is still inside: the gate waits for him to go out.
 run(3,{fighting:true,x:0,z:44});assert.equal(w.amount,1);assert.ok(w.passable);
 run(1.5,t=>({fighting:true,x:-.3,z:50+t*5}));run(3.2,{fighting:true,x:0,z:62});assert.equal(w.amount,0);assert.equal(w.passable,false);
 // The fight before the gate, back and forth along the wall: they stay shut.
 run(6,t=>({fighting:true,x:Math.sin(t*2)*4,z:60.5+Math.sin(t)}));assert.equal(w.amount,0);
 // He runs at them from outside, and from inside.
 let z=61,opened=0;run(2,()=>{z=Math.max(z-(w.passable||z>56?.25:0),50);if(w.passable&&!opened)opened=z;return {fighting:true,x:-.2,z};});assert.ok(opened>55&&opened<60,'opens in time '+opened);assert.ok(z<52,'through '+z);
 run(4,{fighting:true,x:3,z:48});assert.equal(w.amount,0,'shut behind him');
 z=48;run(3,()=>{z+=.2;if(z>54.4&&!w.passable)z=54.4;return {fighting:true,x:-.3,z};});assert.ok(z>57,'never locked in '+z);
 // Somebody stands in the leaves' way.
 const c=createGateWatch();for(let i=0;i<80;i++)c.step(.05,{fighting:true,x:0,z:64,crowded:true});assert.equal(c.amount,1);
 for(let i=0;i<80;i++)c.step(.05,{fighting:true,x:0,z:64});assert.equal(c.amount,0);for(let i=0;i<20;i++)c.step(.05,{fighting:false,x:0,z:64});assert.equal(c.amount,0,'a moment of quiet');for(let i=0;i<80;i++)c.step(.05,{fighting:false,x:0,z:64});assert.equal(c.amount,1,'open after the raid');
 // Foes at the gate before he has gone out: they shut in time; those on their way out are waited for.
 const f=createGateWatch();for(let i=0;i<46;i++)f.step(.05,{fighting:true,x:0,z:30,pressed:true});assert.equal(f.amount,0);
 const h=createGateWatch();for(let i=0;i<100;i++)h.step(.05,{fighting:true,x:0,z:62,waiting:true,pressed:true});assert.equal(h.amount,1);for(let i=0;i<60;i++)h.step(.05,{fighting:true,x:0,z:62});assert.equal(h.amount,0);for(let i=0;i<40;i++)h.step(.05,{fighting:true,x:0,z:62,mate:true});assert.equal(h.amount,1,'the companion is let through');
 assert.ok(GATE_OPEN<=Math.PI/2&&Math.cos(GATE_OPEN)*VILLAGE_GATE.hinge<.45);
});

test('a fight begins: the bell first, then the leaves fall shut faster and faster, meet, spring back a little; after it they open slower',()=>{
 const w=createGateWatch(),o={fighting:true,x:0,z:62,rung:false};let t=0;while(w.target===1&&t<20){w.step(.05,o);t+=.05;}assert.ok(t>GATE_TIMES.bell-.2&&t<GATE_TIMES.bell+.2,'without a bell they do not wait for ever '+t);
 const v=createGateWatch();for(let i=0;i<20;i++)v.step(.05,o);assert.equal(v.amount,1,'they wait for it');o.rung=true;const seen=[],events=[];
 for(let i=0;i<70;i++){v.step(.05,o);seen.push(v.shown);if(v.event)events.push([v.event,i*.05]);}
 assert.deepEqual(events.map(e=>e[0]),['close','shut']);assert.ok(Math.abs(events[1][1]-events[0][1]-GATE_TIMES.close)<.11,'the blow comes with the end of the creak '+events);
 const met=Math.round(events[1][1]/.05);for(let i=2;i<met-1;i++)assert.ok(seen[i-1]-seen[i]>=seen[i-2]-seen[i-1]-1e-9,'gathers speed');
 const back=Math.max(...seen.slice(met+1));assert.ok(back>.008&&back<.04,'springs back '+back);assert.equal(seen.at(-1),0);
 // Not looking: they wait a little for his look, no longer.
 const q=createGateWatch();for(let i=0;i<40;i++)q.step(.05,{fighting:true,x:0,z:62,seen:false});assert.equal(q.amount,1);for(let i=0;i<60;i++)q.step(.05,{fighting:true,x:0,z:62,seen:false});assert.equal(q.amount,0);
 // Somebody steps between them on the way: they stand still, and go on when he is through.
 const h=createGateWatch();for(let i=0;i<30;i++)h.step(.05,{fighting:true,x:0,z:62});const mid=h.amount;assert.ok(mid<1&&mid>0);for(let i=0;i<30;i++)h.step(.05,{fighting:true,x:0,z:62,crowded:true});assert.equal(h.amount,mid);for(let i=0;i<30;i++)h.step(.05,{fighting:true,x:0,z:62});assert.equal(h.amount,0);
 // Opening after the fight takes longer than shutting; for him it is quick, also when he comes while they open slowly.
 let slow=0;while(h.amount<1&&slow<9){h.step(.05,{fighting:false,x:0,z:64});slow+=.05;}assert.ok(slow-GATE_TIMES.calm>GATE_TIMES.close+.5,'slow '+slow);
 const k=createGateWatch();for(let i=0;i<60;i++)k.step(.05,{fighting:true,x:0,z:62});for(let i=0;i<34;i++)k.step(.05,{fighting:false,x:0,z:62});assert.ok(k.amount<.2);let z=62,quick=0;while(k.amount<1&&quick<5){z-=.2;k.step(.05,{fighting:false,x:-.3,z:Math.max(z,57)});quick+=.05;}assert.ok(quick<1.7,'let through '+quick);
});

test('the gate of a visit turns its own two leaves, moves its body in the map, is heard, and leaves nothing behind',()=>{
 const node=()=>({unfreezeWorldMatrix(){},computeWorldMatrix(){},freezeWorldMatrix(){},isDisposed:()=>false}),record=id=>({placement:{id},meshes:[{}],root:{...node(),rotation:{y:9},getDescendants:()=>[node()]}});
 const a=record('v04-gate-leaf-west'),b=record('v04-gate-leaf-east'),n=make(),at={x:0,y:0,z:62},heard=[];let raid=null,shadows=0,told=false,made=0,gone=0;
 const world={mapId:'village',navigation:n,villagePrepared:{records:[a,b]},lighting:{staticShadows:{invalidate(){shadows++;}}},scene:{getUniqueId:()=>1}};
 const g=createVillageGate(world,{getPlayer:()=>({position:at}),battle:{encounters:[]},raid:()=>raid,sound:cue=>heard.push(cue),told:()=>told,makeDust:()=>{made++;let left=0;return {get flying(){return left>0;},raise(){left=1.5;},update(dt){left-=dt;},dispose(){gone++;}};}});
 for(let i=0;i<10;i++)g.update(.1);assert.equal(door(n).passable,true);const calm=shadows;for(let i=0;i<20;i++)g.update(.1);assert.equal(shadows,calm,'nothing is redrawn while they stand');
 raid={running:true,left:3};for(let i=0;i<60;i++)g.update(.1);assert.equal(door(n).passable,false);assert.ok(Math.abs(a.root.rotation.y)<1e-6&&Math.abs(b.root.rotation.y-Math.PI)<1e-6);
 assert.deepEqual(heard,['v03_alarm_bell','v04_gate_creak','v04_gate_slam']);const shut=shadows;for(let i=0;i<20;i++)g.update(.1);assert.equal(shadows,shut);
 raid=null;for(let i=0;i<60;i++)g.update(.1);assert.ok(Math.abs(a.root.rotation.y-GATE_OPEN)<1e-6&&Math.abs(b.root.rotation.y-(Math.PI-GATE_OPEN))<1e-6);assert.equal(heard.at(-1),'v04_gate_open');assert.deepEqual([made,gone],[1,1]);
 // A guard is at the rope: the gate rings nothing itself and waits for his first stroke.
 heard.length=0;g.ringer=()=>true;raid={running:true,left:3};for(let i=0;i<40;i++)g.update(.1);assert.deepEqual(heard,[]);g.rung();for(let i=0;i<40;i++)g.update(.1);assert.deepEqual(heard,['v04_gate_creak','v04_gate_slam']);
 // E22: he fights alone outside and she comes from inside: nothing shuts and nothing rings.
 raid=null;for(let i=0;i<60;i++)g.update(.1);heard.length=0;g.ringer=null;world.v03={story:{log:{quest:()=>({id:'E22'})}}};raid={running:true,left:3};for(let i=0;i<250;i++)g.update(.1);assert.equal(g.amount,1);assert.equal(door(n).passable,true);assert.deepEqual(heard,[]);world.v03=undefined;
 raid=null;g.update(1);raid={running:true,left:3};for(let i=0;i<60;i++)g.update(.1);assert.equal(g.amount,0);
 // A told picture: open at once and without a sound.
 heard.length=0;told=true;raid=null;for(let i=0;i<20;i++)g.update(.1);assert.equal(g.amount,1);assert.deepEqual(heard,[]);told=false;
 raid={running:true,left:3};for(let i=0;i<60;i++)g.update(.1);g.dispose();assert.equal(door(n).passable,true);assert.equal(made,gone);
 const visits=createChapterResidentVisits({world:{...world,scene:{isDisposed:false}},battle:{encounters:[]},getPlayer:()=>null,petsEnabled:false});visits.enter('village');assert.ok(visits.gate);
 {/* a told picture goes on with the gate (it is made whole again there), a pause does not */let went=0;const own=visits.gate.update;visits.gate.update=()=>{went++;};visits.update(.1,true,true,true);assert.equal(went,1);visits.update(.1,true,true,false);assert.equal(went,1);visits.gate.update=own;}
 visits.leave();assert.equal(visits.gate,null);
});

test('everybody of the village stands free, at his own place, and can be reached from the well',()=>{
 const people=[...NPCS.filter(n=>n.map==='village'),...elenaJournal('ko').NPCS.filter(n=>n.map==='village')];
 // Whom she finds in the ward lies on a cot (E22/rounds, and E22/thanks where they answer), not on the ground.
 const abed=p=>(p.during?.every(step=>['E22/rounds','E22/thanks'].includes(step))||/* the boy of her first day */p.id==='sick-boy')&&restPlaces.some(cot=>flat(cot,p)<1.2);
 for(const p of people){if(abed(p))continue;assert.ok(nav.free(p,.45,90),`${p.id} ${p.x},${p.z}`);assert.ok(nav.path({x:0,z:4},p,.34,79.5).length,'way to '+p.id);}
 const by=id=>NPCS.find(n=>n.id===id&&n.map==='village');
 for(const id of ['smith','herbalist','foster-father','youth']){const one=by(id),two=elenaJournal('ko').NPCS.find(n=>n.id===id&&n.map==='village'&&!n.during);assert.deepEqual([one.x,one.z],[two.x,two.z],id);}
 assert.ok(flat(by('smith'),{x:13.1,z:6.35})<3.6);assert.ok(flat(by('herbalist'),{x:-5.55,z:-3.75})<1.7);assert.ok(flat(by('foster-father'),TRAINING)<3.6);
 // Baltan looks on over the ring; the two who fence stand free before him.
 const seat=by('foster-father'),ring=ringBeside(seat,nav,{x:4,z:10});assert.ok(ring);assert.ok(ring.p.z<seat.z-2.4&&ring.r.z<seat.z-2.4);
});

test('the places for others: six cots, the bell, the muster inside the gate, the trainees',()=>{
 assert.equal(restPlaces.length,6);for(const [i,a] of restPlaces.entries())for(const b of restPlaces.slice(i+1))assert.ok(flat(a,b)>1.1);
 for(const p of [...musterPlaces,...traineePlaces,bellPlace,{x:6.7,z:13.6}])assert.ok(nav.free(p,.34,90),JSON.stringify(p));
 for(const p of musterPlaces)assert.ok(insidePalisade(p.x,p.z)&&nav.path(p,{x:0,z:62},.34,79.5).length);
 const bell=SCENERY_ITEMS.find(i=>i.id==='watch-bell');assert.ok(Math.abs(bell.x-BELL_TOWER.x)<1&&Math.abs(bell.z-BELL_TOWER.z)<1);
 assert.deepEqual([STAGE_SETS.tower.at.x,STAGE_SETS.tower.at.z],[BELL_TOWER.x,BELL_TOWER.z]);assert.ok(Math.abs(STAGE_SETS.tower.y-bellPlace.tower.floor)<.04);
});

test('the people of every told scene at the palisade stand on free ground, and their way in is open',()=>{
 for(const id of ['gate','gateHalian','gateNight','council','backs','road','dart','rage','ward','ward2']){
  const s=STAGE_SETS[id],c=Math.cos(s.yaw),n=Math.sin(s.yaw);
  for(const [who,[right,ahead]] of Object.entries(s.people)){const p={x:s.at.x-right*c+ahead*n,z:s.at.z+right*n+ahead*c},q={x:s.at.x+right*c+ahead*n,z:s.at.z-right*n+ahead*c};assert.ok(nav.free(p,.2,90)&&nav.free(q,.2,90),`${id}/${who} ${p.x.toFixed(1)},${p.z.toFixed(1)}`);}
 }
 for(const key of ['ward','gate','tower','fallen','inside'])assert.ok(nav.free(PLACES[key],.4,90),key);
 for(const row of NPCS.length?[{x:-.9,z:56.4},{x:.9,z:55.6},{x:.2,z:54.2},{x:-.9,z:52.9}]:[])assert.ok(nav.free(row,.3,90),JSON.stringify(row));
});

test('the new buildings go the way of the old ones: hashed files, three levels, small pictures for phones, one list',()=>{
 const files=new Set(works.resources);
 for(const [id,a] of Object.entries(works.assets)){
  assert.equal(a.geometryLod,true);assert.equal(a.lods.length,3);const [near,mid,far]=a.lods;assert.ok(near.triangles<=8000&&mid.triangles<=near.triangles&&far.triangles<=2400,id);
  assert.ok(near.textureSize<=2048&&a.mobileNear.textureSize<=1024&&a.mobileNear.triangles===near.triangles,id);assert.ok(Math.abs(a.height-a.bounds[1])<1e-6,id+' stands in metres');
  for(const level of [...a.lods,a.mobileNear])for(const r of level.resources){assert.match(r,/^\.\/content\/[a-f0-9]{64}\.(gltf|bin|ktx2)$/);assert.ok(files.has(r));assert.ok(existsSync(new URL('../public/assets/'+r.slice(2),import.meta.url)),r);}
 }
 for(const p of VILLAGE_WORKS)assert.ok(works.assets[p.asset]??old.assets[p.asset],p.asset);
 const bytes=works.resources.reduce((n,r)=>n+statSync(new URL('../public/assets/'+r.slice(2),import.meta.url)).size,0);assert.ok(bytes<13e6,'all levels together '+bytes);
});

test('what had to make room is only what stood in the way; the quests\' tree, houses and chests stay',()=>{
 const kept=new Set(town.map(p=>p.id)),gone=base.filter(p=>!kept.has(p.id));
 assert.ok(gone.every(p=>p.kind!=='building'&&p.kind!=='landmark'));assert.ok(gone.length<150,String(gone.length));
 assert.ok(base.filter(p=>keepsPlace(p)&&Math.hypot(p.x,p.z)<40).length>200);
 // The lanes stay open: the four roads from the well.
 for(const [a,b] of [[{x:0,z:4},{x:0,z:50}],[{x:4,z:0},{x:34,z:0}],[{x:-4,z:0},{x:-34,z:0}]])assert.ok(nav.path(a,b,.7).length);
 assert.ok(VILLAGE_WORKS.filter(p=>p.kind==='building'&&Math.abs(p.z)<30).every(p=>villageRoadDistance(p.x,p.z)>1.5));
});

test('shut behind the player with the camera still inside, the leaves are thinned out, and whole again from anywhere else',()=>{
 const mesh=()=>({instancedBuffers:{treeCoverage:1},unfreezeWorldMatrix(){},computeWorldMatrix(){},freezeWorldMatrix(){}}),kids=[mesh(),mesh()],record=(id,kid)=>({placement:{id},meshes:[{}],root:{...mesh(),instancedBuffers:null,isDisposed:()=>false,rotation:{y:9},getDescendants:()=>[kid]}});
 const at={x:-.4,y:0,z:60.2},eye={x:-.4,y:7,z:51},world={mapId:'village',navigation:make(),villagePrepared:{records:[record('v04-gate-leaf-west',kids[0]),record('v04-gate-leaf-east',kids[1])]},camera:{globalPosition:eye,target:at}};
 let raid=null,told=false;const g=createVillageGate(world,{getPlayer:()=>({position:at}),battle:{encounters:[]},raid:()=>raid,told:()=>told}),share=()=>kids.map(kid=>+kid.instancedBuffers.treeCoverage.toFixed(2));
 for(let i=0;i<20;i++)g.update(.1);assert.ok(share().every(v=>v<.2),'open too, while the camera is still in the gateway');at.z=66;for(let i=0;i<10;i++)g.update(.1);assert.deepEqual(share(),[1,1],'open and behind him: doors');at.z=60.2;
 raid={running:true,left:3};for(let i=0;i<60;i++)g.update(.1);assert.equal(g.amount,0);assert.ok(share().every(v=>v<.2),String(share()));
 eye.z=70;for(let i=0;i<10;i++)g.update(.1);assert.deepEqual(share(),[1,1],'seen from outside they are doors');
 eye.z=51;for(let i=0;i<10;i++)g.update(.1);assert.ok(share()[0]<.2);told=true;g.update(.1);assert.deepEqual(share(),[1,1],'whole in a picture');g.dispose();
});
test('in a fight the gatehouse between the camera and her is thinned out; in peace, in a picture and from afar it stands whole',()=>{
 const mesh=()=>({instancedBuffers:{treeCoverage:1},unfreezeWorldMatrix(){},computeWorldMatrix(){},freezeWorldMatrix(){}}),house=mesh(),record=(id,kid)=>({placement:{id},meshes:[{}],root:{...mesh(),instancedBuffers:null,isDisposed:()=>false,rotation:{y:9},getDescendants:()=>[kid]}});
 assert.ok(VILLAGE_WORKS.some?.(p=>p.id===GATE_HOUSE_ID)??JSON.stringify(VILLAGE_WORKS).includes(GATE_HOUSE_ID));
 const at={x:.6,y:0,z:56.4},eye={x:.6,y:10,z:46.8},world={mapId:'village',navigation:make(),villagePrepared:{records:[record('v04-gate-leaf-west',mesh()),record('v04-gate-leaf-east',mesh()),record(GATE_HOUSE_ID,house)]},camera:{globalPosition:eye,target:at},v03:{story:{log:{quest:()=>({id:'E22'})}}}};
 let raid=null,told=false;const g=createVillageGate(world,{getPlayer:()=>({position:at}),battle:{encounters:[]},raid:()=>raid,told:()=>told}),share=()=>house.instancedBuffers.treeCoverage,run=n=>{for(let i=0;i<n;i++)g.update(.1);};
 run(20);assert.equal(share(),1,'nobody attacks');raid={running:true,left:3};run(10);assert.equal(share(),HOUSE_VEIL);
 at.z=52;run(5);assert.equal(share(),HOUSE_VEIL,'just inside: they come through it');at.z=30;eye.z=20;run(10);assert.equal(share(),1);
 at.z=60;eye.z=70;run(10);assert.equal(share(),1,'behind her as the camera sees it');at.z=56.4;eye.z=46.8;run(10);assert.equal(share(),HOUSE_VEIL);
 at.z=60;run(10);assert.equal(share(),0,'out in front: the roof before the lens is gone');raid=null;run(10);assert.equal(share(),0,'in peace too');raid={running:true,left:3};at.z=56.4;run(10);assert.equal(share(),HOUSE_VEIL);
 told=true;world.treeOcclusion={byRoot:new Map([[world.villagePrepared.records[2].root,{coverage:.15}]])};run(1);assert.equal(share(),.15,'handed back to the rule of the trees');world.treeOcclusion=null;told=false;run(1);
 told=true;run(1);assert.equal(share(),1);told=false;run(10);assert.equal(share(),HOUSE_VEIL);raid=null;run(10);assert.equal(share(),1);g.dispose();
});
