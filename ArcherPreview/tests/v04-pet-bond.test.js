// How fond the animals are (src/v03/pet-bond.js), and the hand on one of them from the button to the last step (pet-meeting.js) on Rika's shipped body.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {BOND,PET_FOOD,PET_IDS,PET_KEY,createPetBonds,foodFor,normalizeBonds} from '../src/v03/pet-bond.js';
import {createPetMeeting} from '../src/v03/pet-meeting.js';
import {createPetPlates} from '../src/v03/pet-plates.js';
import {createChapterResidentVisits} from '../src/v03/chapter-resident-visits.js';
import {createVillagePets,VILLAGE_PETS} from '../src/v03/village-pets.js';
import {TOWN_ITEMS,STOCK} from '../src/v03/town-items.js';
import {chapterOwns} from '../src/v03/save-slots.js';
import {HUD_GROUPS} from '../src/hud-layout.js';
import {petModel,rikaStanding} from './helpers/pet-stage.js';

const store=(raw=null)=>{const rows=new Map(raw===null?[]:[[PET_KEY,raw]]);return {rows,writes:0,bindingRevision:0,getItem:k=>rows.get(k)??null,setItem(k,v){this.writes++;rows.set(k,v);}};};
const DOG='adventurer-dog';

test('a hand counts once a minute for each animal, food more: three minutes of both and it follows; mashing the button is worth nothing',()=>{
 const s=store(),b=createPetBonds({storage:s});assert.equal(s.writes,0,'looking writes nothing');
 assert.deepEqual(b.petted(DOG),{counted:true,points:BOND.pet,won:false});for(let i=0;i<200;i++){b.tick(.2);assert.equal(b.petted(DOG).counted,false);}assert.equal(b.points(DOG),BOND.pet);assert.equal(s.writes,1);
 assert.equal(b.petted('scarf-cat').counted,true,'each has its own minute');
 const minutes=(...how)=>{const one=createPetBonds({storage:store()});let t=0;while(!one.fond(DOG)&&t<3600){for(const act of how)one[act](DOG);one.tick(1);t++;}return t/60;};
 assert.ok(minutes('petted','fed')>=2.9&&minutes('petted','fed')<=5,''+minutes('petted','fed'));assert.ok(minutes('fed')>=3&&minutes('fed')<=5.1,''+minutes('fed'));assert.ok(minutes('petted')>5&&minutes('petted')<10);
 let won=0;const c=createPetBonds({storage:store()});for(let i=0;i<20;i++){if(c.fed(DOG).won)won++;c.tick(60);}assert.equal(won,1,'told once');assert.equal(c.hearts(DOG),3);assert.equal(c.follows(DOG),true);assert.equal(c.sated('map-mouse'),false);
});
test('kept with the record in a key of its own: an old record reads as it did, a bent one does no harm, each chapter has its own',()=>{
 for(const raw of [null,'','{','[]','{"pets":7}','{"pets":{"adventurer-dog":3,"wolf":{"points":9},"scarf-cat":{"points":"x","pet":null}}}']){const b=createPetBonds({storage:store(raw)});for(const id of PET_IDS){assert.equal(b.points(id),0,String(raw));assert.equal(b.follows(id),false);}assert.equal(b.anyone,false);}
 const s=store(),b=createPetBonds({storage:s});b.tick(100);for(let i=0;i<6;i++){b.fed(DOG);b.tick(61);}assert.equal(b.stay(DOG,true),true);const again=createPetBonds({storage:s});assert.equal(again.fond(DOG),true);assert.equal(again.follows(DOG),false);assert.equal(again.stay(DOG,false),true);assert.equal(createPetBonds({storage:s}).follows(DOG),true);assert.equal(again.stay('scarf-cat',true),false,'a stranger is not sent anywhere');
 assert.ok(chapterOwns(PET_KEY));s.rows.delete(PET_KEY);s.bindingRevision++;assert.equal(again.sync(),true);assert.equal(again.follows(DOG),false,'another record is another heart');
 assert.equal(createPetBonds({storage:{getItem(){throw new Error('shut');},setItem(){throw new Error('full');}}}).petted(DOG).counted,true);assert.deepEqual(normalizeBonds({clock:-4,pets:{}}),{clock:0,pets:{}});
});
test('what they eat is in the game, and one plain thing of it is in the shop',()=>{
 for(const id of PET_IDS){assert.ok(PET_FOOD[id].every(item=>TOWN_ITEMS[item]&&!TOWN_ITEMS[item].quest&&!TOWN_ITEMS[item].slot));assert.equal(PET_FOOD[id][0],'pet-treat');}
 assert.ok(STOCK.herbalist['pet-treat']<=5);assert.equal(foodFor(DOG,{'boar-meat':1}),'boar-meat');assert.equal(foodFor(DOG,{'boar-meat':1,'pet-treat':2}),'pet-treat','what may be wanted elsewhere last');assert.equal(foodFor('courier-bird',{'boar-meat':3}),null);assert.equal(foodFor(DOG,null),null);
 for(const id of ['petFeed','petHome'])assert.ok(HUD_GROUPS.some(row=>row.id===id),id);
});

// ----- the hand -----
async function yard(t,{pets=['adventurer-dog'],raw=null,bag={'pet-treat':2}}={}){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,4,Vector3.Zero(),scene);t.after(()=>{scene.dispose();engine.dispose();});
 const {document:doc}=parseHTML('<html><body><main id="app"></main><div class="v03-hud"><button class="v03-prompt"></button></div></body></html>'),her=await rikaStanding(scene),actor=her.rig.root,models=new Map();for(const id of pets)models.set(id,await petModel(scene,id));
 const story={dialogueOpen:false,chatting:false,pictured:false,sceneActive:false,touch:false,people:[],puffs:[],guides:[],keepsOut:()=>false,puff(text){story.puffs.push(text);},guide(text){story.guides.push(text);}},battle={combatCount:0,encounters:[]},stick={x:0,y:0},controller={state:'idle'},spent=[];
 const world={scene,terrain:{heightAt:()=>0},navigation:{free:()=>true,segmentClear:()=>true,constrain(){},steer:(a,b)=>b},camera:{globalPosition:{x:0,y:2,z:-5}},riding:{active:false,phase:'on-foot'},v03:{story},warriorScabbard:{swordInScabbard:true,scabbardAnchor:her.stance.scabbardAnchor}};
 const bonds=createPetBonds({storage:store(raw)}),host=createVillagePets(world,{bonds,battle,models:Object.fromEntries(pets.map(id=>[id,id])),view:{prepare(){},hidden:()=>false},load:async(_s,_u,id)=>models.get(id)});
 const plates=createPetPlates({doc}),meeting=createPetMeeting({world,bonds,doc,plates,api:{getPlayer:()=>actor,battle,playerModel:()=>her.rig.container,getController:()=>controller,forwardYaw:()=>0,move:()=>stick,bag:()=>bag,spend(id){if(!(bag[id]>0))return false;bag[id]--;spent.push(id);return true;},weapon:()=>null}});meeting.attach(host);
 const home=VILLAGE_PETS.find(p=>p.id===pets[0]).origin;actor.position.set(home[0],0,home[1]-1.2);
 const frame=async(asks=true)=>{if(asks)void meeting.prompt;host.update(1/30,actor.position);meeting.update(1/30);meeting.restore();her.pose(1/30);meeting.pose(1/30);await null;};for(let i=0;i<40;i++){await frame();await new Promise(r=>setImmediate(r));}
 return {scene,her,actor,story,battle,stick,controller,world,bonds,host,meeting,doc,bag,spent,frame,plates,pet:host.residents.find(p=>p.config.id===pets[0]),key:code=>{const e=new doc.defaultView.Event('keydown',{bubbles:true,cancelable:true});Object.assign(e,{code});doc.dispatchEvent(e);return e.defaultPrevented;}};
}
test('before one of them the button is for petting; from there to the end she keeps her feet, it answers, and one heart goes up',async t=>{
 const y=await yard(t);assert.equal(y.meeting.near,true);assert.equal(y.meeting.prompt.name,'강아지');assert.equal(y.meeting.prompt.action,'쓰다듬기');assert.equal(y.meeting.prompt.key,'E');
 const feed=y.doc.querySelector('.v03-prompt-feed'),home=y.doc.querySelector('.v03-prompt-home');assert.equal(feed.hidden,false);assert.match(feed.textContent,/G먹이 주기동물 간식/);assert.equal(home.hidden,true,'only one that is fond of her is sent home');
 const at={...y.actor.position},nodes=y.her.rig.container.transformNodes;assert.equal(y.meeting.act(),true);assert.equal(y.meeting.act(),false,'one at a time');assert.equal(y.meeting.prompt,null);
 let low=9,seconds=0,press=0;const hips=nodes.find(n=>/:Hips$/.test(n.name));while(y.meeting.busy&&seconds<9){await y.frame();seconds+=1/30;hips.computeWorldMatrix(true);low=Math.min(low,hips.absolutePosition.y);press=Math.max(press,y.pet.state.press);}
 assert.ok(seconds>3&&seconds<5.5,'seconds '+seconds);assert.ok(low<.6,'she goes down: '+low);assert.ok(press>.9);assert.deepEqual(y.story.puffs,['♥']);assert.equal(y.bonds.points(DOG),BOND.pet);assert.ok(Math.hypot(y.actor.position.x-at._x,y.actor.position.z-at._z)<1e-6,'she stays where she stood');
 for(let i=0;i<30;i++)await y.frame();hips.computeWorldMatrix(true);assert.ok(hips.absolutePosition.y>.8,'she stands');assert.equal(y.pet.mode,'home');
 y.meeting.act();for(let i=0;i<200;i++)await y.frame();assert.deepEqual(y.story.puffs,['♥','♡'],'again at once it is only pleasant');assert.equal(y.bonds.points(DOG),BOND.pet);
});
test('a step, a foe, a told picture, the saddle: over at once, with no leap; and with any of them, or a talk, nothing is offered',async t=>{
 const y=await yard(t),knee=y.her.rig.container.transformNodes.find(n=>/:LeftLeg$/.test(n.name)),hips=y.her.rig.container.transformNodes.find(n=>/:Hips$/.test(n.name)),ways=[[()=>{y.stick.y=1;},()=>{y.stick.y=0;}],[()=>{y.battle.combatCount=1;},()=>{y.battle.combatCount=0;}],[()=>{y.story.pictured=true;},()=>{y.story.pictured=false;}],[()=>{y.world.riding.active=true;},()=>{y.world.riding.active=false;}],[()=>{y.controller.state='slash';},()=>{y.controller.state='idle';}]];
 for(const [on,off] of ways){
  for(let i=0;i<30;i++)await y.frame();assert.equal(y.meeting.begin('pet',y.pet),true);for(let i=0;i<60;i++)await y.frame();assert.ok(y.meeting.running?.t>.5);let last=null,most=0;on();
  for(let i=0;i<14;i++){hips.computeWorldMatrix(true);const h=hips.absolutePosition.y;if(last!==null)most=Math.max(most,Math.abs(h-last));last=h;await y.frame();}assert.equal(y.meeting.busy,false);hips.computeWorldMatrix(true);assert.ok(hips.absolutePosition.y>.8);assert.ok(most<.14,'she rises, she does not leap: '+most);assert.notEqual(y.pet.mode,'met');off();void knee;
 }
 for(const [key,value] of [['dialogueOpen',true],['chatting',true],['sceneActive',true]]){for(let i=0;i<12;i++)await y.frame();assert.equal(y.meeting.near,true);y.story[key]=value;await y.frame();assert.equal(y.meeting.prompt,null,key);y.story[key]=false;}
 // Somebody else has the button (story.js does not ask): the two plates go as well.
 for(let i=0;i<12;i++)await y.frame();assert.equal(y.plates.up,true);await y.frame(false);await y.frame(false);assert.equal(y.plates.up,false);assert.equal(y.key('KeyG'),false,'and their keys');
});
test('food is used up when it is eaten; with none the choice is there, greyed, with what it eats; and it is full for a while',async t=>{
 const y=await yard(t,{bag:{'pet-treat':1}});assert.equal(y.key('KeyG'),true);assert.equal(y.meeting.running.mode,'feed');assert.deepEqual(y.spent,[]);
 let held=false;for(let i=0;i<220&&y.meeting.busy;i++){await y.frame();held||=y.scene.getMeshByName('pet-treat').isEnabled();}assert.ok(held,'something in her hand');assert.equal(y.scene.getMeshByName('pet-treat').isEnabled(),false);assert.deepEqual(y.spent,['pet-treat']);assert.equal(y.bonds.points(DOG),BOND.feed);
 for(let i=0;i<20;i++)await y.frame();const plate=y.doc.querySelector('.v03-prompt-feed');assert.match(plate.textContent,/배가 부릅니다/);assert.ok(plate.classList.contains('is-off'));assert.equal(y.meeting.begin('feed'),false);
 y.bonds.tick(70);await y.frame();await y.frame();for(let i=0;i<8;i++)await y.frame();assert.match(plate.textContent,/좋아하는 먹이: 동물 간식, 늑대 뼈/);y.key('KeyG');assert.equal(y.meeting.running,null);assert.equal(y.spent.length,1);
});
test('fond of her it says so once, follows, and can be sent home and called again',async t=>{
 const y=await yard(t,{raw:JSON.stringify({v:1,clock:500,pets:{[DOG]:{points:BOND.full-1,pet:0,fed:0,home:false}}})});y.meeting.act();for(let i=0;i<200&&y.meeting.busy;i++)await y.frame();
 assert.equal(y.bonds.follows(DOG),true);assert.deepEqual(y.story.guides,['강아지가 이제 따라다닙니다']);assert.deepEqual(y.story.puffs,['♥♥♥']);for(let i=0;i<40;i++)await y.frame();assert.equal(y.pet.mode,'with');
 y.actor.rotation.y=Math.atan2(y.pet.x-y.actor.position.x,y.pet.z-y.actor.position.z);for(let i=0;i<20;i++)await y.frame();const home=y.doc.querySelector('.v03-prompt-home');assert.equal(home.hidden,false);assert.match(home.textContent,/B집에 가 있어/);assert.equal(y.key('KeyB'),true);await y.frame();assert.equal(y.bonds.follows(DOG),false);assert.equal(y.pet.mode,'leaving');
});
test('made and let go four times over nothing of it stays: meshes, materials, skeletons, observers',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});const world={scene,mapId:'village',terrain:{heightAt:()=>0},navigation:{free:()=>true,segmentClear:()=>true,constrain(){}},v03:{story:null},riding:{active:false}},player={position:{x:-4,z:13}};let live=0;const counts=[];
 for(let round=0;round<4;round++){
  const s=store(JSON.stringify({v:1,clock:0,pets:{[DOG]:{points:BOND.full,pet:0,fed:0,home:false}}})),visits=createChapterResidentVisits({world,battle:{combatCount:0,encounters:[]},getPlayer:()=>player,storage:s,petHands:{getPlayer:()=>null,forwardYaw:()=>0},loadVillage:async()=>({createVillagePets:(w,o)=>createVillagePets(w,{...o,view:{prepare(){},hidden:()=>false},models:{[DOG]:DOG},load:async()=>{live++;return {act(){},pose(){},dispose(){live--;}};}})}),loadMeeting:async()=>[{createPetMeeting},{createPetPlates:()=>null}],onError:(...a)=>assert.fail(a.join(' '))});
  world.mapId='village';await visits.enter('village');for(let i=0;i<5;i++){visits.update(1/30,true);await new Promise(r=>setImmediate(r));}assert.ok(visits.pets);assert.equal(live,1);
  world.mapId='great-plains';await visits.enter('great-plains');for(let i=0;i<5;i++){visits.update(1/30,true);await new Promise(r=>setImmediate(r));}assert.equal(live,1,'it comes along onto the plains');
  world.mapId='witch-cave';s.rows.delete(PET_KEY);visits.leave();assert.equal(live,0);visits.dispose();/* an observer is taken off its list a moment after it is removed */await new Promise(r=>setTimeout(r,10));counts.push([scene.meshes.length,scene.materials.length,scene.skeletons.length,scene.onBeforeRenderObservable.observers.length,scene.onDisposeObservable.observers.length].join());
 }
 assert.equal(new Set(counts).size,1,counts.join(' | '));
});
test('the game asks for the animals last of all, lays the hand last over her pose and takes it off first',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.match(main,/chapterResidents\?\.pets\?\.restore\(\);heroLife\?\.restore\(\)/);assert.ok(main.indexOf('chapterResidents.pets.pose(')>main.indexOf('heroLife?.update('));
 assert.match(story,/\?\?mountPrompt\(\)\?\?api\.world\?\.chapterResidents\?\.pets\?\.prompt/);assert.match(story,/treasureInteract\?\.open\?\.\(\)===true\|\|api\.world\?\.chapterResidents\?\.pets\?\.act\(\)===true/);
});
