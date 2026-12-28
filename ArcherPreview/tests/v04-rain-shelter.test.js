// User 2026-12-28: "비오는데 npc 들이 여전히 동일하게 일상생활 하고 있음. 비오면 지붕 처마나 가까운 나무 밑으로 이동해서 비를 피하는 행동 패턴 추가해줘." (src/v03/rain-shelter.js)
// The places are measured on the models as they are drawn, the ways on the map as it is walked; then the village lives through a shower.
import test from 'node:test';import assert from 'node:assert/strict';import {parseHTML} from 'linkedom';
import {KEEPS_POST,OWN_SHELTER,RAIN,SHELTERS,createRainShelter} from '../src/v03/rain-shelter.js';
import {QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES} from '../src/v03/data/chapter1.js';import {elenaJournal} from '../src/v03/data/chapter2.js';
import {restPlaces} from '../src/v03/village-works.js';import {createStory,findFreeSpot} from '../src/v03/story.js';import {createCastVisuals} from '../src/v03/cast-models.js';
import {mapNavigation} from '../src/world.js';import {villagePlacements} from '../src/fixed-layouts.js';import {setWorldCharacter} from '../src/world-limits.js';import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {createTrainees} from '../src/v03/village-trainees.js';import {villageRoadDistance} from '../src/village-layout-base.js';import {villageGeometry} from './helpers/village-geometry.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';import {setPack} from '../src/v03/i18n.js';import ko from '../src/v03/locales/ko.js';
setWorldCharacter('warrior-v3');setTypewriterEnabled(false);setPack('ko',ko);
const town=settlementPlacements('village',villagePlacements()),nav=mapNavigation({village:true,gameplayV03:true,placements:town}),spots=SHELTERS.village,flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Everybody of a day in chapter 2: the people of chapter 1 are among them, at the same places.
const people=elenaJournal('ko').NPCS.filter(n=>n.map==='village'&&!n.during),wide=id=>id.startsWith('trainee'),byId=id=>spots.find(s=>s.id===id);
const geometry=villageGeometry(town,[...spots,...people]);
// Measured on the shipped bodies (metres from their middle, standing or turning on the spot): the villagers' arms and feet, and the pupils' wooden swords.
const BODY=.58,SWORD=.76,SIDE=.38;

test('every place is dry: a roof or a crown over the whole body, also for the rain that slants; a head has room under it',async()=>{
 const g=await geometry;
 for(const s of spots){
  let low=9;for(const up of [.3,1.1,1.75])for(let i=0;i<9;i++){
   const r=i?.28:0,a=i*Math.PI/4,over=g.hit(s.x+Math.sin(a)*r,up,s.z+Math.cos(a)*r,.13,1,.04);assert.ok(over,`${s.id} is rained on at ${up} m`);if(up===1.75)low=Math.min(low,1.75+over.d);
  }
  assert.ok(low>2.2&&low<4.2,s.id+' roof at '+low.toFixed(2));assert.equal(g.hit(s.x,1.75,s.z,0,1,0).id,s.under,s.id);
 }
 // Baltan sits in the open and stays there: known, and told to the user.
 const baltan=people.find(n=>n.id==='foster-father');assert.equal(g.hit(baltan.x,1.75,baltan.z,0,1,0),null);assert.ok(KEEPS_POST.has('foster-father'));
});

test('nobody stands in a wall, a post, a thing or somebody else, turning round included; and he looks out into the open',async()=>{
 const g=await geometry,resting=restPlaces;
 for(const s of spots){
  const owner=Object.keys(OWN_SHELTER).find(id=>OWN_SHELTER[id][0]===s.id),need=owner&&wide(owner)?SWORD+.04:BODY,near=g.clearance(s.x,s.z);
  assert.ok(near.d>=need,`${s.id}: ${near.id} at ${near.d.toFixed(2)}`);assert.ok(nav.free(s,.36),s.id);
  for(const up of [.6,1.3])for(const a of [-.35,0,.35]){const wall=g.hit(s.x,up,s.z,Math.sin(s.yaw+a),0,Math.cos(s.yaw+a),1.8);assert.ok(!wall,`${s.id} faces ${wall?.id}`);}
  for(const other of spots)if(other!==s)assert.ok(flat(s,other)>=SWORD+.42,s.id+' '+other.id);
  // The wounded on their cots, and those who stay at their posts.
  for(const p of resting)assert.ok(flat(s,p)>1.3,s.id+' cot');for(const n of people)if(KEEPS_POST.has(n.id))assert.ok(flat(s,n)>SWORD+.5,s.id+' '+n.id);
 }
 // His back to something: a wall, or the trunk.
 for(const id of ['inn-south','home-west','smithy','oak-west','oak-south'])assert.ok(g.hit(byId(id).x,1.1,byId(id).z,-Math.sin(byId(id).yaw),0,-Math.cos(byId(id).yaw),2),id);
});

test('with everybody under a roof no road is blocked and nobody is shut in: what could be walked can be walked',()=>{
 for(const s of spots)assert.ok(villageRoadDistance(s.x,s.z)>2.4,s.id+' on the road');
 const step=.25,x0=-16,z0=-13,w=Math.round(34/step),h=Math.round(38/step),open=new Uint8Array(w*h),held=new Uint8Array(w*h);
 for(let i=0;i<w*h;i++){const p={x:x0+(i%w)*step,z:z0+(i/w|0)*step};open[i]=nav.free(p,.3)?1:0;held[i]=open[i]&&spots.every(s=>flat(s,p)>.6)?1:0;}
 const flood=map=>{const seen=new Uint8Array(w*h),from=Math.round((2-z0)/step)*w+Math.round((3-x0)/step),list=[from];assert.ok(map[from]);seen[from]=1;while(list.length){const i=list.pop(),x=i%w;for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*h&&map[j]&&!seen[j]){seen[j]=1;list.push(j);}}return seen;};
 const before=flood(open),after=flood(held);let lost=0;for(let i=0;i<w*h;i++)if(before[i]&&held[i]&&!after[i])lost++;assert.ok(lost*step*step<.5,'shut off: '+(lost*step*step).toFixed(2)+' m2');
});

// The cast on bodies that go where they are sent, corner by corner.
function cast({rain=1,only=null,random=()=>0}={}){
 const state={rainIntensity:rain},api={world:{mapId:'village',navigation:nav,scene:{metadata:{v03Remaster:state}},terrain:{heightAt:()=>0}},getPlayer:()=>null},rows=people.map(npc=>{const at={...findFreeSpot(nav,npc)};return {npc,x:at.x,z:at.z,visual:{position:at,walking:false,line:null,placed:0,stands:null,
  walkTo(x,z,o){this.line=[{...this.position},...o.via,{x,z}];this.to=o;this.walking=true;},place(x,_y,z){this.position.x=x;this.position.z=z;this.walking=false;this.placed++;},stand(yaw){this.stands=yaw;}}};});
 const strolling=[],free={taken:new Set(),paused:new Set()},shelter=createRainShelter({api,cast:rows,home:n=>findFreeSpot(nav,n),random,taken:m=>free.taken.has(m.npc.id),paused:m=>free.paused.has(m.npc.id),stroll:m=>strolling.push(m.npc.id)});
 const finish=m=>{const v=m.visual;if(!v.walking)return;v.position.x=v.line.at(-1).x;v.position.z=v.line.at(-1).z;v.walking=false;};
 return {state,api,rows,shelter,strolling,free,finish,member:id=>rows.find(m=>m.npc.id===id),run(s){for(let t=0;t<s;t+=.1)shelter.update(.1);},goers:rows.filter(m=>!KEEPS_POST.has(m.npc.id))};
}
test('the ways there and home pass every wall with an elbow to spare, and everybody who stands about',async()=>{
 const g=await geometry;let ways=0;
 for(const home of [false,true])for(const id of Object.keys(OWN_SHELTER))for(let k=0;k<5;k++){
  const c=cast(),me=c.member(id),npc=me.npc;if(home&&k)break;
  // From anywhere of his stroll.
  if(k){if(npc.roam===false)break;const a=k*Math.PI/2+.4,r=(npc.roam??3.2)*.9,p={x:me.visual.position.x+Math.sin(a)*r,z:me.visual.position.z+Math.cos(a)*r};if(!nav.free(p,.4)||g.clearance(p.x,p.z,.2,1.8).d<.45||c.rows.some(m=>m!==me&&flat(m.visual.position,p)<1.5))continue;Object.assign(me.visual.position,p);}
  if(home){c.shelter.arrive();for(const m of c.rows)if(m!==me)m.shelter=undefined;c.state.rainIntensity=0;}
  for(let i=0;i<80&&!me.visual.line;i++)c.shelter.update(.1);assert.ok(me.visual.line,id+' has a way');ways++;
  const line=me.visual.line,need=wide(id)?SWORD:SIDE;let length=0;
  for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],d=flat(a,b);length+=d;assert.ok(d<30);
   for(let s=0;s<=d;s+=.15){const x=a.x+(b.x-a.x)*s/d,z=a.z+(b.z-a.z)*s/d,near=g.clearance(x,z,.2,1.8);assert.ok(near.d>=need,`${id} ${near.id} at ${near.d.toFixed(2)} (${x.toFixed(1)},${z.toFixed(1)})`);
    for(const m of c.rows)if(m!==me&&!m.visual.walking)assert.ok(flat(m.visual.position,{x,z})>(wide(id)?1:.7),`${id} through ${m.npc.id}`);}}
  assert.ok(length<14,id+' '+length.toFixed(1)+' m');
  if(!home)assert.ok(flat(line.at(-1),byId(OWN_SHELTER[id][0]))<1e-9,id+' to his own');
 }
 assert.ok(ways>=18,String(ways));
});

test('it rains: one after the other they go, each to a place of his own; it stops: they go home and take up their day',()=>{
 let n=0;const c=cast({rain:0,random:()=>(n=(n+.381966)%1)});c.run(3);assert.ok(c.rows.every(m=>!m.visual.line),'dry');
 const left=new Map();c.state.rainIntensity=.2;c.run(2);assert.ok(!c.shelter.raining,'the first drops');c.state.rainIntensity=1;
 for(let t=0;t<9;t+=.1){c.shelter.update(.1);for(const m of c.rows)if(m.visual.line&&!left.has(m.npc.id))left.set(m.npc.id,t);}
 assert.deepEqual([...left.keys()].sort(),c.goers.map(m=>m.npc.id).sort());for(const id of KEEPS_POST)assert.ok(!left.has(id),id);
 const times=[...left.values()].sort((a,b)=>a-b);assert.ok(times[0]>=.9&&times.at(-1)<=6.6&&times.at(-1)-times[0]>2,'not all at once '+times.map(t=>t.toFixed(1)));assert.equal(new Set(times.map(t=>t.toFixed(1))).size,times.length);
 for(const m of c.goers)c.finish(m);c.run(.3);assert.ok(c.goers.every(m=>m.shelter.phase==='there'));assert.equal(new Set(c.goers.map(m=>m.shelter.spot)).size,c.goers.length);
 for(const m of c.goers){m.visual.line=null;assert.ok(m.visual.to.turn===true&&m.visual.to.speed>=1.1&&m.visual.to.speed<2.1);}
 c.run(30);assert.ok(c.goers.every(m=>!m.visual.line),'they wait it out');
 c.state.rainIntensity=0;c.run(9);assert.ok(c.goers.every(m=>m.visual.line&&flat(m.visual.line.at(-1),findFreeSpot(nav,m.npc))<1e-9));for(const m of c.goers)c.finish(m);c.run(.3);
 assert.deepEqual([...c.strolling].sort(),c.goers.map(m=>m.npc.id).sort());assert.ok(c.goers.every(m=>m.shelter.phase===''&&m.shelter.spot===-1&&m.visual.placed===0),'nobody is set down in sight');
});

test('a shower that is over at once, one that begins again, and somebody who is held up on the way',()=>{
 const c=cast();c.run(.5);c.state.rainIntensity=0;c.run(8);assert.ok(c.rows.every(m=>!m.visual.line),'nobody has gone');
 c.state.rainIntensity=1;c.run(8);const me=c.member('elder');assert.ok(me.visual.walking);c.state.rainIntensity=0;c.run(.5);assert.equal(me.shelter.phase,'linger');c.state.rainIntensity=1;c.run(3);assert.equal(me.shelter.phase,'go');
 // Pushed off his way: he looks for another.
 me.visual.walking=false;me.visual.position.x+=.9;me.visual.line=null;c.run(1);assert.equal(me.visual.line,null);c.run(3);assert.ok(me.visual.line);
});

test('whoever has a scene, a fight or a word to go to is let alone, and goes when he is free; one the story waits on stays while the player comes',()=>{
 const c=cast();c.free.taken.add('chief');c.free.paused.add('elder');c.run(8);assert.ok(!c.member('chief').visual.line&&!c.member('elder').visual.line);c.free.paused.clear();c.run(8);assert.ok(c.member('elder').visual.line);
 // Taken from under his roof: he is not moved by us any more, and his place is free.
 const inn=c.member('innkeeper');c.finish(inn);c.run(.2);assert.equal(inn.shelter.phase,'there');c.free.taken.add('innkeeper');inn.visual.line=null;c.run(.2);assert.deepEqual([inn.shelter.phase,inn.shelter.out,inn.shelter.spot],['',false,-1]);assert.equal(inn.visual.line,null);
 // Let go of where he stood, after the rain: he goes home by himself. Brought home by whoever had him: nothing more is done.
 const d=cast();d.shelter.arrive();const one=d.member('innkeeper'),two=d.member('herbalist');d.free.taken.add('innkeeper').add('herbalist');d.run(.2);d.state.rainIntensity=0;d.run(9);assert.equal(one.visual.line,null);
 const place=findFreeSpot(nav,two.npc);two.visual.position.x=place.x;two.visual.position.z=place.z;d.free.taken.clear();d.run(9);assert.ok(flat(one.visual.line.at(-1),findFreeSpot(nav,one.npc))<1e-9);assert.equal(two.visual.line,null);
 // Set down at home by a scene that is over: straight under his roof.
 c.free.taken.clear();c.shelter.release(inn);assert.equal(c.shelter.settle(inn),true);assert.ok(flat(inn.visual.position,byId('inn-south'))<1e-9);assert.equal(inn.visual.stands,byId('inn-south').yaw);
});

test('coming to the village in the rain, they stand under their roofs from the first picture',()=>{
 const c=cast();c.shelter.arrive();for(const m of c.goers){assert.equal(m.shelter.phase,'there');assert.ok(flat(m.visual.position,byId(OWN_SHELTER[m.npc.id][0]))<1e-9,m.npc.id);assert.ok(flat(m,m.visual.position)<1e-9);}
 for(const m of c.rows)if(KEEPS_POST.has(m.npc.id))assert.equal(m.visual.placed,0);const dry=cast({rain:0});dry.shelter.arrive();assert.ok(dry.rows.every(m=>!m.visual.placed));
});

// Their own walk (cast-models.js), on a body without a picture.
test('their walk: no jump, no turn in one frame, round to look out, and no stroll before it is over',async t=>{
 // On the shared bodies: a resident with a model of her own walks by the same code, but her file is not read here.
 globalThis.moonforestResidentHeads=false;t.after(()=>{delete globalThis.moonforestResidentHeads;});
 const observers=[],scene={isDisposed:false,metadata:{v03Remaster:{rainIntensity:0}},onBeforeRenderObservable:{add(fn){observers.push(fn);return fn;},remove(){}}},records=new Map();let clock=0;
 const root=()=>({position:{copyFromFloats(){}},rotationQuaternion:{copyFromFloats(){}},computeWorldMatrix(){}}),npcs={async add(_id,{instanceId}){records.set(instanceId,{ready:true,entry:{geometry:{clipDurations:{Idle_Stand:9,Casual_Walk:4.2,Listening_Gesture:9,Talk_with_Hands_Open:4}}},sampler:{sample(){}},encounter:{actor:root(),asset:{transformNodes:[]}}});},get:id=>records.get(id),remove(){},setTransform(){}};
 const make=createCastVisuals({getWorld:()=>({scene}),loadRuntime:()=>npcs,now:()=>clock}),rows=[],player={x:0,y:0,z:40},api={world:{mapId:'village',navigation:nav,scene},getPlayer:()=>({position:player})};
 const around=(me,list,n)=>{for(const m of rows)if(m!==me){const p=m.visual.position;list[n*3]=p.x;list[n*3+1]=p.z;list[n*3+2]=.72;n++;}return n;},stroll=m=>{if(m.npc.roam!==false)m.visual.roam({radius:m.npc.roam??3.2,free:(x,z)=>nav.free({x,z},.4),heightAt:()=>0,player:()=>player});};
 for(const id of ['innkeeper','chief','herbalist','elder']){const npc=people.find(n=>n.id===id),visual=make(scene,npc.visual,{id}),at=findFreeSpot(nav,npc);visual.place(at.x,0,at.z,npc.yaw);await visual.settled;const m={npc,visual,x:at.x,z:at.z};rows.push(m);visual.people((list,n)=>around(m,list,n));stroll(m);}
 const shelter=createRainShelter({api,cast:rows,home:n=>findFreeSpot(nav,n),stroll}),was=rows.map(m=>({...m.visual.position,yaw:m.visual.yaw}));
 const live=(seconds,check=()=>{})=>{for(let t=0;t<seconds;t+=1/30){clock+=1000/30;shelter.update(1/30);for(const fn of observers)fn();rows.forEach((m,i)=>{const p=m.visual.position,w=was[i],turn=Math.abs(Math.atan2(Math.sin(m.visual.yaw-w.yaw),Math.cos(m.visual.yaw-w.yaw)));
  assert.ok(flat(p,w)<.075,`${m.npc.id} jumps ${flat(p,w).toFixed(2)}`);assert.ok(turn<.15,`${m.npc.id} turns ${turn.toFixed(2)}`);assert.ok(nav.free(p,.25),m.npc.id+' in a wall');for(const other of rows)if(other!==m)assert.ok(flat(other.visual.position,p)>.6);w.x=p.x;w.z=p.z;w.yaw=m.visual.yaw;});check();}};
 live(20);scene.metadata.v03Remaster.rainIntensity=1;live(28);
 const under=()=>rows.forEach(m=>{const s=byId(OWN_SHELTER[m.npc.id][0]);assert.ok(flat(m.visual.position,s)<=.3,`${m.npc.id} ${flat(m.visual.position,s).toFixed(2)}`);assert.ok(Math.abs(Math.atan2(Math.sin(m.visual.yaw-s.yaw),Math.cos(m.visual.yaw-s.yaw)))<.5,m.npc.id+' looks '+m.visual.yaw.toFixed(2));});under();live(40,under);
 // She comes up to the grandmother, is looked at, and goes: the old woman looks out again.
 // A gesture begun before she came is made to its end first (cast-models.js behave: 9 s at the elder's .84), only then does she step round.
 Object.assign(player,{x:2.4,z:-4.6});live(9/.84+5);const elder=rows[3],toHer=Math.atan2(player.x-elder.visual.position.x,player.z-elder.visual.position.z);assert.ok(Math.abs(Math.atan2(Math.sin(elder.visual.yaw-toHer),Math.cos(elder.visual.yaw-toHer)))<.5);
 // Spoken to as the rain ends she stays; then she goes home.
 elder.visual.talk(true,()=>player);live(1);elder.visual.talk(false);player.z=40;live(6);under();
 scene.metadata.v03Remaster.rainIntensity=0;live(34);for(const m of rows){assert.ok(flat(m.visual.position,m.npc)<=(m.npc.roam??3.2)*1.1,m.npc.id+' is home');assert.equal(m.shelter.phase,'');}
 const strolled=new Set();live(90,()=>rows.forEach(m=>{if(flat(m.visual.position,m.npc)>.6)strolled.add(m.npc.id);}));assert.ok(strolled.size>=2,'their day goes on');
});

// ---- in the story ----
const settle=async(n=3)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setTimeout(resolve,0));},memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
function village({quest='M02',step=0,rain=0,x=0,z=30}={}){
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),journey=memory(),player={position:{x,y:0,z}},weather={rainIntensity:rain},marks=new Map(),dots=[];Object.defineProperty(window,'performance',{value:{now:()=>0},configurable:true});
 const at=QUESTS.findIndex(q=>q.id===quest);journey.setItem('v03-story-v1',JSON.stringify({v:2,id:quest,quest:at,step,count:0,done:[]}));journey.setItem('v03-greeted-v1',JSON.stringify(NPCS.map(n=>n.id)));
 const world={scene:{isDisposed:false,metadata:{v03Remaster:weather}},mapId:'village',terrain:{heightAt:()=>0},navigation:nav,camera:null},visuals=new Map();
 const api={world,battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,creditGold:(_s,n)=>n,addPotions:n=>n,grantArmor:()=>true,toast(){},rest(){},setMapMarkers:list=>{dots.length=0;dots.push(...list);}};
 const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES},createGuide:()=>({show(){},hide(){},dispose(){}}),createMarkers:()=>({set(id,glyph,mx,_y,mz){if(glyph)marks.set(id,{x:mx,z:mz});else marks.delete(id);},clear(){marks.clear();},update(){},dispose(){}}),
  createVisual:(_scene,key,{id})=>{const v={id,key,position:null,walking:false,line:null,placed:0,yaw:0,place(px,_y,pz,yaw){this.position={x:px,z:pz};this.yaw=yaw;this.walking=false;this.placed++;},walkTo(px,pz,o){this.line=[...(o.via??[]),{x:px,z:pz}];this.speed=o.speed;this.walking=true;},stand(yaw){this.stands=yaw;},talk(on){this.talks=on;},people(){},roam(o){this.strolls=!!o;},dispose(){}};visuals.set(id,v);return v;}});
 story.start();const state={ready:true,mapId:'village',character:'warrior-v3'};
 const run=(seconds,dt=1/20)=>{for(let t=0;t<seconds;t+=dt){story.update(dt,state);for(const v of visuals.values())if(v.walking){const to=v.line[0],d=flat(to,v.position),go=v.speed*dt;if(d<=go){v.position=to;v.line.shift();if(!v.line.length)v.walking=false;}else v.position={x:v.position.x+(to.x-v.position.x)/d*go,z:v.position.z+(to.z-v.position.z)/d*go};}}};
 return {story,document,player,weather,marks,dots,visuals,world,run,state};
}
const talkStep=id=>{for(const q of QUESTS){const i=q.steps.findIndex(s=>s.type==='talk'&&s.targets.length===1&&s.targets[0]===id&&(!s.map||s.map==='village')&&!s.gather);if(i>=0)return {quest:q.id,step:i};}return null;};
test('in the story: the mark over his head, the map and the talk go with whoever the quest waits on; while they talk he stays',async()=>{
 const from=talkStep('chief');assert.ok(from);const v=village(from);v.run(.5);const chief=v.visuals.get('chief'),place=byId('home-west'),home={...chief.position};assert.ok(v.marks.get('chief')&&flat(v.marks.get('chief'),home)<1e-6);
 // She is on her way to him: he waits for her, wet as he is.
 Object.assign(v.player.position,{x:home.x-3.6,z:home.z});v.weather.rainIntensity=1;v.run(14);assert.ok(flat(chief.position,home)<1e-6,'he stays');assert.ok(flat(v.visuals.get('innkeeper').position,byId('inn-south'))<.1,'the others do not');
 Object.assign(v.player.position,{x:0,z:30});v.run(14);assert.ok(flat(chief.position,place)<.1);assert.ok(flat(v.marks.get('chief'),chief.position)<1e-6,'the mark');assert.ok(v.dots.some(d=>flat(d,chief.position)<.1),'the map');
 // Beside him there: he can be spoken to, and does not walk off as the rain ends.
 Object.assign(v.player.position,{x:place.x+.2,z:place.z-1.5});v.run(.2);assert.equal(v.story.inspect().near,'chief');v.document.querySelector('.v03-prompt').click();await settle();assert.ok(v.story.dialogueOpen);
 v.weather.rainIntensity=0;v.run(12);assert.ok(flat(chief.position,place)<.1,'in the middle of a word');assert.ok(flat(v.visuals.get('innkeeper').position,byId('inn-south'))>3,'the innkeeper goes home');
 for(let i=0;i<60&&v.story.dialogueOpen;i++){v.document.querySelector('.v03-dialogue-next').click();await settle(1);}Object.assign(v.player.position,{x:0,z:30});await settle();v.run(20);assert.ok(flat(chief.position,home)<.4,'home again');assert.ok(chief.strolls);v.story.dispose();
});
test('in the story: continued or come to in the rain, nobody is seen to jump; whoever is wanted for a scene leaves his roof',()=>{
 const v=village({...talkStep('chief'),rain:1});v.run(.05);for(const id of ['innkeeper','chief','herbalist','elder'])assert.ok(flat(v.visuals.get(id).position,byId(OWN_SHELTER[id][0]))<1e-6,id);
 for(const id of ['youth','smith','foster-father','guard-1','guard-2'])assert.ok(flat(v.visuals.get(id).position,findFreeSpot(nav,NPCS.find(n=>n.id===id&&n.map==='village')))<1e-6,id);const placed=[...v.visuals.values()].map(one=>one.placed);
 v.run(8);assert.deepEqual([...v.visuals.values()].map(one=>one.placed),placed);
 // A step that gathers people (the homecoming at the gate): the herbalist and the grandmother go to their posts of it, from under their roofs.
 const q=QUESTS.findIndex(row=>row.steps.some(s=>s.gather?.some(g=>g.id==='elder'))),step=QUESTS[q].steps.findIndex(s=>s.gather),rows=QUESTS[q].steps[step].gather;v.story.dispose();
 const w=village({quest:QUESTS[q].id,step,rain:1,x:20,z:-20});w.run(1);for(const row of rows)if(w.visuals.has(row.id))assert.ok(flat(w.visuals.get(row.id).position,row)<1.2,row.id+' at the gate');w.run(8);for(const row of rows)if(w.visuals.has(row.id))assert.ok(flat(w.visuals.get(row.id).position,row)<1.2,row.id+' stays there');assert.ok(flat(w.visuals.get('chief').position,byId('home-west'))<.1);w.story.dispose();
});
test('Baltan\'s pupils do not practise under the eave: the wooden swords hang down, until they are home again',async()=>{
 const rows=people.filter(n=>wide(n.id)).map(npc=>({npc,x:npc.x,z:npc.z,shelter:{out:true},visual:{yaw:0,height:1.3,walking:false,layer(){}}})),strokes={clips:{}};
 const t=createTrainees({api:{world:{mapId:'village',scene:{}}},story:{people:rows},drill:async()=>({strokes}),makeBody:()=>null,random:()=>.5}),live=()=>{for(let i=0;i<40;i++)t.update(.05,{ready:true,mapId:'village'});};
 live();await settle();live();for(const f of t.rows.values())assert.equal(f.what.arms,false);for(const m of rows)m.shelter.out=false;live();for(const f of t.rows.values())assert.equal(f.what.arms,true);t.dispose();
});
test('nothing is made anew each frame while they stand there, and nothing is asked of the map',()=>{
 const c=cast();c.shelter.arrive();c.run(1);let asked=0;c.api.world.navigation={free(){asked++;return true;},segmentClear(){asked++;return true;},path(){asked++;return [];}};c.run(20);assert.equal(asked,0);
 const states=c.goers.map(m=>m.shelter);c.run(1);c.goers.forEach((m,i)=>assert.equal(m.shelter,states[i]));assert.ok(RAIN.on>RAIN.off);
});
