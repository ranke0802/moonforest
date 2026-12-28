import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as untilLoaded} from 'node:timers/promises';
import {villageObstacles} from '../src/village-layout.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {createVillagePets,pickPetStep,VILLAGE_PETS} from '../src/v03/village-pets.js';
import {createChapterResidentVisits} from '../src/v03/chapter-resident-visits.js';

const nav=new VillageNavigation(villageObstacles());
const dog=VILLAGE_PETS[0],here={x:dog.origin[0],z:dog.origin[1]};
const world={scene:{},navigation:nav,terrain:{heightAt:()=>0}};

test('each town animal starts on open ground and has short swept routes between scenery',()=>{
  for(const pet of VILLAGE_PETS){
    const home=nav.findFree({x:pet.origin[0],z:pet.origin[1]},pet.radius);
    assert.ok(nav.free(home,pet.radius),pet.id);
    let at=home;
    for(let i=0;i<12;i++){
      const next=pickPetStep(nav,home,at,pet,i*.618034%1);
      assert.ok(next,pet.id+' step '+i);assert.ok(nav.segmentClear(at,next,pet.radius));
      at=next;
    }
  }
});

test('browsing other areas does not import models and returning from a late load releases it',async()=>{
  let imports=0,releases=0,finish;
  const pets=createVillagePets(world,{
    models:{[dog.id]:'dog'},view:{prepare(){},hidden:()=>false},
    load:()=>{imports++;return new Promise(r=>{finish=r;});}
  });
  pets.update(.016,{x:90,z:90});await untilLoaded();assert.equal(imports,0);
  pets.update(.016,here);pets.update(.016,here);await untilLoaded();assert.equal(imports,1);
  pets.dispose();finish({dispose(){releases++;}});await untilLoaded();
  assert.equal(releases,1);pets.update(.016,here);assert.equal(imports,1);
});

test('a yard filled by new scenery postpones its pet without blocking other residents',async()=>{
  let checked=0,loads=0;
  const w={...world,navigation:{free(){checked++;return false;}}};
  const pets=createVillagePets(w,{models:{[dog.id]:'model'},view:{prepare(){}},load:()=>{loads++;}});
  pets.update(.016,here);await untilLoaded();
  assert.ok(checked>0&&checked<=25);assert.equal(loads,0);
  const previous=checked;
  for(let f=0;f<120;f++)pets.update(1/60,here);
  assert.equal(checked,previous);pets.dispose();
});

test('an unseen pet across the village consumes no upload until the camera turns toward it',async()=>{
  let hidden=true,loads=0;
  const pets=createVillagePets(world,{models:{[dog.id]:'dog'},view:{prepare(){},hidden:()=>hidden},
    load:async()=>{loads++;return {pose(){},dispose(){}};}});
  const player={x:here.x+9,z:here.z};
  pets.update(.016,player);await untilLoaded();assert.equal(loads,0);
  hidden=false;pets.update(.016,player);await untilLoaded();assert.equal(loads,1);pets.dispose();
});

test('offscreen animals suspend their pose then restore their current location on camera turn',async()=>{
  let hide=false;const poses=[];
  const pets=createVillagePets(world,{
    models:{[dog.id]:'dog'},view:{prepare(){},hidden:()=>hide},
    load:async()=>({pose(...args){poses.push(args);},dispose(){}})
  });
  pets.update(1/60,here);await untilLoaded();
  for(let i=0;i<200;i++)pets.update(1/60,here);
  assert.ok(poses.some(p=>p[4]&&p[6]));
  hide=true;pets.update(1/60,here);const start=poses.length;
  for(let i=0;i<120;i++)pets.update(1/60,here);
  assert.equal(poses.length,start);
  const [x,,z]=poses.at(-1);
  hide=false;pets.update(1/60,here);
  const travelled=Math.hypot(poses.at(-1)[0]-x,poses.at(-1)[2]-z);
  assert.ok(poses.at(-1)[6]);assert.ok(travelled>0&&travelled<=dog.speed*(121/60)+1e-6);
  pets.dispose();
});

test('the pets URL switch skips the village module and a distant visitor needs no camera work',async t=>{
  t.mock.method(URLSearchParams.prototype,'get',key=>key==='pets'?'0':null);
  const visits=createChapterResidentVisits({world:{mapId:'village',scene:{}},getPlayer:()=>({position:here}),
    loadVillage:()=>assert.fail('disabled village pets still imported')});
  await visits.enter('village');visits.update(1/60,true);visits.dispose();
  const distant=createVillagePets(world,{view:{prepare(){assert.fail('no nearby resident');}},
    load:()=>assert.fail('no nearby resident')});
  for(let i=0;i<600;i++)distant.update(1/60,{x:90,z:90});
  distant.dispose();
});

test('behind the arrival cover every pet is loaded one after another; without a cover none is',async()=>{
  const {coverPreparation}=await import('../src/boss-preparation.js');
  const order=[];let active=0,most=0,released=0;
  const make=()=>createVillagePets(world,{
    models:Object.fromEntries(VILLAGE_PETS.map(pet=>[pet.id,pet.id])),view:{prepare(){},hidden:()=>false},
    load:async(scene,url,id)=>{order.push(id);active++;most=Math.max(most,active);await new Promise(r=>setTimeout(r,1));active--;return {pose(){},dispose(){released++;}};}
  });
  const open=make();await open.prepare();assert.deepEqual(order,[],'a visit entered from the frame loop keeps loading by distance');open.dispose();
  const release=coverPreparation();
  try{
    const pets=make();await pets.prepare();
    assert.deepEqual(order,VILLAGE_PETS.map(pet=>pet.id));assert.equal(most,1,'one at a time');
    pets.update(.016,{x:VILLAGE_PETS[0].origin[0],z:VILLAGE_PETS[0].origin[1]});await untilLoaded();
    assert.equal(order.length,VILLAGE_PETS.length,'nothing is loaded again in play');
    pets.dispose();assert.equal(released,VILLAGE_PETS.length);
    // Leaving while the pets are still being prepared: the rest are not started, the one under way is released.
    order.length=0;released=0;const leaving=make(),job=leaving.prepare();await new Promise(r=>setTimeout(r,0));leaving.dispose();await job;
    assert.equal(order.length,1);assert.equal(released,1);
  }finally{release();}
});

// User 2026-12-28: "고양이도 멈춤." A way that ended less than a millimetre before its place was never over: the cat stood still from then on (45 s after it had come, measured).
test('they go about all day long, at any frame rate, and walk into nobody',async()=>{
  for(const fps of [60,30,24]){
    const at=new Map(),people=[{npc:{id:'a'},visual:{position:{x:5.2,z:6.9}}},{npc:{id:'b'},visual:{position:{x:-3.4,z:12.4}}}],player={x:3.1,z:7.4};
    const pets=createVillagePets({...world,v03:{story:{people}}},{models:Object.fromEntries(VILLAGE_PETS.map(p=>[p.id,p.id])),view:{prepare(){},hidden:()=>false},
      load:async(_s,_u,id)=>({pose(x,_y,z,_yaw,walking){const was=at.get(id)??{x,z,way:0,late:0};was.way+=Math.hypot(x-was.x,z-was.z);if(late)was.late+=Math.hypot(x-was.x,z-was.z);was.x=x;was.z=z;was.walking=walking;at.set(id,was);},dispose(){}})});
    let late=false;for(let i=0;i<fps*2;i++){pets.update(1/fps,{x:0,z:5});if(i%8===0)await untilLoaded();}
    for(let i=0;i<fps*600;i++){late=i>fps*480;pets.update(1/fps,player);const cat=at.get('scarf-cat'),dog=at.get('adventurer-dog');
      for(const one of [cat,dog])for(const p of [player,...people.map(m=>m.visual.position)])if(one.walking)assert.ok(Math.hypot(one.x-p.x,one.z-p.z)>.42,'through somebody');}
    for(const pet of VILLAGE_PETS){const row=at.get(pet.id);assert.ok(row.way>40,`${fps} fps, ${pet.id}: ${row.way.toFixed(1)} m in ten minutes`);assert.ok(row.late>4,`${fps} fps, ${pet.id}: ${row.late.toFixed(1)} m in the last two`);}
    pets.dispose();
  }
});
