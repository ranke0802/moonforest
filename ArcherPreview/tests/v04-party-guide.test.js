// Chapter 2, E28: Jeffrey leads the way (party/party-guide.js) over the game's own maps and route grids.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mapNavigation} from '../src/world.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {plainsPlacements,villagePlacements} from '../src/fixed-layouts.js';
import {FOREST_PLACEMENTS} from '../src/monster-forest-layout.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {guideRoadWeight} from '../src/v03/guide-roads.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {GUIDE,alongWay,createPartyGuide,guidePace,wayPoint} from '../src/v03/party/party-guide.js';

import {readFileSync} from 'node:fs';
import {NullEngine,Scene} from '@babylonjs/core';
import {readMapContainer} from '../src/map-container.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {CAST_RUN} from '../src/v03/data/cast-run.js';
import {RUN_PACE,createRunStep} from '../src/v03/cast-run.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';

const J=elenaJournal('ko'),E28=J.QUESTS.find(quest=>quest.id==='E28'),step=id=>E28.steps.find(row=>row.id===id),LEAD=step('forest').lead;
const MAPS={village:['warrior-v3',()=>({village:true,placements:settlementPlacements('village',villagePlacements())})],'great-plains':['warrior-plains',()=>({village:true,plains:true,placements:settlementPlacements('great-plains',plainsPlacements())})],'monster-forest':['warrior-v4',()=>({village:true,forest:true,placements:FOREST_PLACEMENTS})]};
const navs=new Map(),navigation=map=>{setWorldCharacter(MAPS[map][0]);if(!navs.has(map))navs.set(map,mapNavigation({...MAPS[map][1](),gameplayV03:true}));return navs.get(map);};
const row=map=>J.NPCS.find(npc=>npc.id==='youth'&&npc.map===map&&(map==='village'?!npc.during:npc.guide));
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// A villager's body as cast-models.js moves it, and somebody who follows him.
function stage(map,{hero,nav=navigation(map)}={}){
 const npc=row(map),at={x:npc.x,z:npc.z},calls=[],chat={active:false,id:null,left:0,said:[],play(id,rows){this.active=true;this.id=id;this.left=rows.length*2;this.said.push(id);return true;}};
 const visual={yaw:npc.yaw,position:at,path:[],speed:0,overlaid:null,get walking(){return this.path.length>0;},roam(){},place(x,y,z){at.x=x;at.z=z;this.path=[];calls.push('place');},pace(v){this.speed=v;},gesture(clip){calls.push(clip);},overlay(fn){this.overlaid=fn;},
  walkTo(x,z,{yaw,speed,via}){this.path=[...(via??[]),{x,z}];this.end=yaw;this.speed=speed;},
  step(dt){let left=this.speed*dt;while(left>0&&this.path.length){const p=this.path[0],d=flat(p,at);if(d<=left){at.x=p.x;at.z=p.z;left-=d;this.path.shift();if(!this.path.length)this.yaw=this.end;}else{at.x+=(p.x-at.x)/d*left;at.z+=(p.z-at.z)/d*left;left=0;}}}};
 const member={npc,visual,x:at.x,z:at.z},player={position:{x:hero.x,y:0,z:hero.z}},battle={combatCount:0,encounters:[]};
 const camera={position:{x:0,y:3,z:0},target:{x:0,y:1,z:0}},api={world:{mapId:map,navigation:nav,terrain:{heightAt:()=>0},camera,riding:{active:false}},battle,getPlayer:()=>player},said=[];let there=member;
 const story={member:id=>id==='youth'?there:null,say:(_,text)=>said.push(text),dismiss(){there=null;}};
 const guide=createPartyGuide({api,story,chat,lines:id=>J.DIALOGUES[id]??null,random:()=>.5});
 const s={at,visual,member,player,battle,api,chat,said,calls,guide,npc,time:0,get gone(){return there===null;},
  // toward(p): one stride of whoever follows, looking where they go.
  tick(dt=.05,now=step('forest'),ready=true){setWorldCharacter(MAPS[map][0]);s.time+=dt;if(chat.active&&(chat.left-=dt)<=0)chat.active=false;guide.update(dt,now,map,ready);visual.step(dt);member.x=at.x;member.z=at.z;},
  toward(p,speed,dt=.05){const h=player.position,d=flat(h,p)||1,go=Math.min(d,speed*dt);const dx=(p.x-h.x)/d,dz=(p.z-h.z)/d;h.x+=dx*go;h.z+=dz*go;camera.target={x:h.x,y:1,z:h.z};camera.position={x:h.x-dx*5,y:3,z:h.z-dz*5};}};
 return s;
}

test('his way on every map is walkable from end to end, round what stands there, and keeps to the road',()=>{
 for(const map of Object.keys(MAPS)){
  const nav=navigation(map),spec=LEAD.ways[map],s=stage(map,{hero:row(map)});s.tick();const points=[];
  // The way he has laid himself: read off the body he walks with.
  for(let i=0;i<40;i++)s.tick();points.push({x:s.npc.x,z:s.npc.z},...s.visual.path);
  assert.ok(nav.free({x:s.npc.x,z:s.npc.z},GUIDE.room,map==='village'?110:undefined),map+': he stands free');
  const weight=guideRoadWeight(map);let off=0,all=0;
  for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(flat(a,b)/.5));
   assert.ok(nav.segmentClear(a,b,GUIDE.room-.02),`${map}: blocked ${JSON.stringify(a)} ${JSON.stringify(b)}`);
   for(let k=1;k<=n;k++){all++;if(weight(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n)>1.6)off++;}}
  assert.ok(off/all<.12,`${map}: ${off} of ${all} off the road`);assert.ok(flat(points.at(-1),spec.to.at(-1))<.01,map);
 }
});

test('he goes ahead of whoever follows, at their pace, and is there first',()=>{
 for(const [map,from,pace] of [['village',{x:3.4,z:52},4.4],['great-plains',{x:-87,z:-32},4.4],['great-plains',{x:-87,z:-32},2],['monster-forest',{x:0,z:46},4.4]]){
  const s=stage(map,{hero:from});let least=Infinity,most=0,n=0,behind=0;
  for(let i=0;i<4000&&s.guide.mode!=='there';i++){s.tick();if(s.time>1.5&&flat(s.player.position,s.at)>2.5)s.toward(s.at,pace);if(s.time>6&&s.guide.mode==='lead'){const g=flat(s.player.position,s.at);least=Math.min(least,g);most=Math.max(most,g);n++;if(g<2.6)behind++;}}
  assert.equal(s.guide.mode,'there',`${map} at ${pace}: ${JSON.stringify(s.guide.inspect())}`);assert.ok(most<GUIDE.wait+2.5,`${map}: ${most} metres ahead`);assert.ok(n===0||behind/n<.05,`${map}: they trod on his heels ${behind}/${n}`);
  assert.ok(!s.calls.includes('place'),map+': he went every step himself');
 }
});

test('they fall behind: he stops, turns round, waves and calls, and goes on once they are near again',()=>{
 const s=stage('great-plains',{hero:{x:-87,z:-32}});for(let i=0;i<240;i++)s.tick();
 assert.equal(s.guide.mode,'wait');const here={...s.at},d=flat(here,s.player.position);assert.ok(d<GUIDE.wait+1,d);
 for(let i=0;i<200;i++)s.tick();assert.ok(flat(here,s.at)<.6,'he waits where he is');assert.ok(s.calls.includes('Big_Wave_Hello'));assert.ok(s.said.length>=1&&J.DIALOGUES['c2-lead-call-1'][0].text===s.said[0]);
 const h=s.player.position,want=Math.atan2(h.x-s.at.x,h.z-s.at.z);assert.ok(Math.abs(Math.atan2(Math.sin(want-s.visual.yaw),Math.cos(want-s.visual.yaw)))<.3,'his face to them');
 for(let i=0;i<120;i++){s.tick();if(flat(s.player.position,s.at)>4)s.toward(s.at,4.4);}assert.ok(flat(here,s.at)>3,'and on');
});

test('a beast on the way: he stops short of it, ducks, keeps out of the fight, and goes on when it is over',()=>{
 const s=stage('monster-forest',{hero:{x:0,z:46}}),foe={active:true,brain:{hp:50},actor:{position:{x:3,z:27}},kind:'goblin'};s.battle.encounters=[foe];
 for(let i=0;i<300;i++){s.tick(.05,step('camp'));if(flat(s.player.position,s.at)>5)s.toward(s.at,4);assert.ok(flat(s.at,foe.actor.position)>GUIDE.danger-2.2,'too near '+flat(s.at,foe.actor.position));}
 assert.equal(s.guide.mode,'hide');assert.ok(s.said.includes(J.DIALOGUES['c2-lead-beast'][0].text));assert.ok(s.visual.overlaid,'low');
 // It comes at him while they fight: he backs away.
 s.battle.combatCount=1;foe.actor.position={x:s.at.x,z:s.at.z-3};const was=flat(s.at,foe.actor.position);for(let i=0;i<60;i++)s.tick(.05,step('camp'));assert.ok(flat(s.at,foe.actor.position)>was+2);
 foe.brain.hp=0;s.battle.combatCount=0;for(let i=0;i<700&&s.guide.mode!=='there'&&!s.gone;i++){s.tick(.05,step('camp'));if(flat(s.player.position,s.at)>4)s.toward(s.at,4.4);}
 assert.equal(s.guide.mode,'there');
});

test('at the edge of the camp he shows it, is sent home, goes and is gone; the fight begins farther in',()=>{
 const s=stage('monster-forest',{hero:{x:0,z:46}}),camp=step('camp').at;
 for(let i=0;i<1500&&!s.gone;i++){s.tick(.05,step('camp'));if(s.guide.inspect().sent)s.toward({x:0,z:0},4);else if(flat(s.player.position,s.at)>4)s.toward(s.at,4);assert.ok(flat(s.at,camp)>camp.radius+4,'he never comes near the fight');}
 assert.ok(s.gone);assert.ok(s.chat.said.includes('c2-lead-camp'));assert.equal(s.guide.gone({guide:true}),true);assert.equal(s.guide.gone({}),false,'at his palisade he stands as ever');
 // He knows nothing of the poison (chapter 1): the next scene is without him, and the row for it has not got him.
 assert.ok(!J.NPCS.some(npc=>npc.id==='youth'&&npc.map==='monster-forest'&&(npc.during??[]).includes('E28/vial')));
 s.guide.update(.05,E28.steps.at(-1),'monster-forest',true);assert.equal(s.guide.gone({guide:true}),false,'forgotten with the step');
});

test('on the horse nobody runs before them: he says so and is at the forest first',()=>{
 const s=stage('great-plains',{hero:{x:-87,z:-32}}),way=LEAD.ways['great-plains'].to;s.api.world.riding.active=true;let i=0;
 for(let k=0;k<1500&&i<way.length;k++){s.tick();s.toward(way[i],9);if(flat(s.player.position,way[i])<1)i++;}
 assert.ok(s.said.includes(J.DIALOGUES['c2-lead-ride'][0].text));assert.equal(s.guide.mode,'there');assert.ok(flat(s.at,way.at(-1))<1.5);
});

test('chased about in the fight he runs back along the road, not off to another beast, and finds his way again',()=>{
 const s=stage('monster-forest',{hero:{x:0,z:46}}),foe={active:true,brain:{hp:50},actor:{position:{x:3,z:27}},kind:'goblin'},bear={active:true,brain:{hp:90},actor:{position:{x:17,z:26}},kind:'corrupted-bear'};s.battle.encounters=[foe,bear];
 for(let i=0;i<120;i++){s.tick(.05,step('camp'));if(flat(s.player.position,s.at)>3)s.toward(s.at,4.4);}
 // The goblin goes for him, from this side and that, for half a minute.
 s.battle.combatCount=1;let least=Infinity;for(let i=0;i<600;i++){const a=Math.floor(i/150)*1.9,g=foe.actor.position;if(i%150===0){g.x=s.at.x+Math.sin(a)*3.2;g.z=s.at.z+Math.cos(a)*3.2;}s.tick(.05,step('camp'));least=Math.min(least,flat(s.at,bear.actor.position));}
 assert.ok(least>8.5,'he ran to the bear: '+least);foe.brain.hp=0;s.battle.combatCount=0;
 for(let i=0;i<1200&&s.guide.mode!=='there';i++){s.tick(.05,step('camp'));if(flat(s.player.position,s.at)>4)s.toward(s.at,4.4);}
 assert.equal(s.guide.mode,'there',JSON.stringify(s.guide.inspect()));
 // Even when a fight has left him at the bear's side (it sleeps on): he comes back to the road and goes on.
 const t=stage('monster-forest',{hero:{x:0,z:46}});t.battle.encounters=[bear];for(let i=0;i<60;i++)t.tick(.05,step('camp'));t.visual.path=[];t.at.x=12.8;t.at.z=24.4;t.player.position.x=10.4;t.player.position.z=26;
 for(let i=0;i<1200&&t.guide.mode!=='there'&&!t.guide.inspect().sent;i++){t.tick(.05,step('camp'));if(flat(t.player.position,t.at)>4)t.toward(t.at,4.4);}
 assert.ok(t.guide.mode==='there'||t.guide.inspect().sent,JSON.stringify(t.guide.inspect()));
});

test('they come to stand right by him: he makes room, for his hands',()=>{
 const s=stage('village',{hero:{x:3.4,z:52}});for(let i=0;i<900&&s.guide.mode!=='there';i++){s.tick();if(flat(s.player.position,s.at)>3)s.toward(s.at,4.4);}
 for(let i=0;i<60;i++){s.tick();if(flat(s.player.position,s.at)>.7&&i<20)s.toward(s.at,4.4);}
 assert.ok(flat(s.player.position,s.at)>=GUIDE.elbow-.06,'still at his elbow '+flat(s.player.position,s.at));assert.equal(s.guide.mode,'there');
});

test('small sums: his pace, and a place along a way',()=>{
 assert.ok(guidePace(6,4.4)>4.3&&guidePace(6,4.4)<4.5);assert.ok(guidePace(2,4.4)>guidePace(6,4.4));assert.equal(guidePace(12,0),GUIDE.slow);assert.equal(guidePace(-4,6),GUIDE.rush);
 const way={points:[{x:0,z:0},{x:10,z:0},{x:10,z:10}],at:[0,10,20]};assert.equal(alongWay(way,4,1),4);assert.equal(alongWay(way,11,5),15);assert.deepEqual(wayPoint(way,15),{x:10,z:5});assert.equal(alongWay(way,4,1,12,20),12);
});

test('he runs with feet on the ground: over his own walk, at a running pace only, and back into it',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),entry=CAST_ENTRIES.find(row=>row.assetId.endsWith('youth')),read=path=>readFileSync(new URL('../public/assets/content/'+path,import.meta.url)),g=JSON.parse(readFileSync(new URL('../public/'+entry.runtime.model,import.meta.url)));
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+read(b.uri).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;for(const key of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[key];
 const asset=await readMapContainer(scene,g,'file:///',{skipMaterials:true}),node=name=>asset.transformNodes.find(row=>row.name==='mixamorig:'+name),sampler=createCinematicPoseSampler({asset,config:{animations:{idle:'Idle_Stand'}}}),run=createRunStep(asset);assert.ok(run);
 const place=name=>{const line=[];for(let n=node(name);n;n=n.parent)line.unshift(n);for(const n of line)n.computeWorldMatrix(true);return node(name).getAbsolutePosition();},hips=[],toes=[];
 const frame=(speed,t)=>{sampler.sample([{clipId:'Casual_Walk',time:t%1,weight:1}],0,false);run.update(speed,1/30,.946);};
 for(let i=0;i<40;i++)frame(.95,i/30);assert.equal(run.weight,0,'a walk is his walk');assert.ok(RUN_PACE.from>1.9,'and so is a brisk one');
 for(let i=0;i<20;i++)frame(4.4,i/30);assert.equal(run.weight,1);
 // Over two whole cycles: one foot after the other comes down to the same floor, and goes back under him as fast as he goes ahead.
 let last=null,back=[];for(let i=0;i<Math.ceil(2*CAST_RUN.stride*.946/4.4*30);i++){frame(4.4,i/30);hips.push(place('Hips').y);const now=['Left','Right'].map(s=>place(s+'ToeBase').clone());toes.push(Math.min(now[0].y,now[1].y));if(last)for(let f=0;f<2;f++)if(now[f].y<.09&&last[f].y<.09)back.push((last[f].z-now[f].z)*30*.946);last=now;}
 assert.ok(Math.min(...toes)>-.03&&Math.min(...toes)<.08,'floor '+Math.min(...toes));assert.ok(Math.max(...hips)-Math.min(...hips)<.12&&Math.min(...hips)>.8,'hips '+Math.min(...hips));
 const slide=Math.abs(back.reduce((a,b)=>a+b,0)/back.length)-4.4;assert.ok(Math.abs(slide)<.9,'slides '+slide);
 for(let i=0;i<30;i++)frame(0,0);assert.equal(run.weight,0);engine.dispose();
});
