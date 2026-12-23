// Monsters of chapter 1 (0.4): the blow lands when the marks say, while the weapon is out, from the side that is lit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {parseHTML} from 'linkedom';
import {PlayerCombat} from '../src/player-combat.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {BossBrain,BOSS_BY_NAME} from '../src/boss-spec.js';
import {acquireFoeWeapon,mountEnemyWeapon} from '../src/v03/foe-weapons.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import {CHAPTER_BOSS_ATTACKS} from '../src/v03/chapter-boss-attacks.js';
import {createAttackLines,createLineBook,LINES} from '../src/v03/attack-lines.js';
import {TELL,tellBrainDt} from '../src/v03/attack-tells.js';
import {pointInTelegraph} from '../src/v03/attack-telegraph-fx.js';
import {createThreatEdge} from '../src/v03/threat-edge.js';
import {createForesight,foreseen} from '../src/v03/foresight-fx.js';

async function readRig(scene,url){
 // NullEngine has no image codec: the real rig, clips and weapon without their pictures.
 const raw=await fs.readFile(url),size=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+size));
 delete doc.textures;delete doc.images;delete doc.extensionsUsed;delete doc.extensionsRequired;
 for(const mat of doc.materials??[])if(mat.pbrMetallicRoughness)delete mat.pbrMetallicRoughness.baseColorTexture;
 const json=Buffer.from(JSON.stringify(doc)),padded=Math.ceil(json.length/4)*4,bytes=Buffer.alloc(20+padded+raw.length-20-size,32);
 raw.copy(bytes,0,0,20);bytes.writeUInt32LE(bytes.length,8);bytes.writeUInt32LE(padded,12);json.copy(bytes,20);raw.copy(bytes,20+padded,20+size);
 return readBinaryMapContainer(scene,new Uint8Array(bytes),new URL('.',url).href,{fileName:url.pathname.split('/').pop()});
}
const DT=1/60;
// Every attack of one foe against a warrior who stands still in front of it.
async function fight(kind){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;caveFogFallback(scene).getInternalTexture().isReady=true;
 scene.activeCamera=new FreeCamera('camera',new Vector3(0,2,3),scene);
 const player=new TransformNode('player',scene),world={scene,mapId:'monster-forest',edition:'moonforest-0.4',gameplayV03:true,shadows:{addShadowCaster(){},removeShadowCaster(){}}};
 const battle={combat:new PlayerCombat(),encounters:[],bossChanged(){}};battle.combat.reset();
 const factory=createChapterEnemyFactory({world,battle,incremental:false,onDefeat(){},loadModel:readRig,mountWeapon:(s,o,k)=>mountEnemyWeapon(s,o,k,(sc,id)=>acquireFoeWeapon(sc,id,readRig))});
 try{
  const reach=CHAPTER_COMBAT[kind].reach;player.position.set(0,0,reach*.8);
  const {encounter:foe}=await factory.create({kind,id:'strikes-'+kind,x:0,z:0,player,home:{x:0,z:0,radius:30,combatRadius:20}});
  const lines=createAttackLines({encounters:()=>[foe],player:()=>player.position}),track=[],blows=[],moves=CHAPTER_BOSS_ATTACKS[kind],want=moves?moves.reduce((n,move)=>n+move.hits.length,0):1;
  // side: to the right of the warrior, who looks back along -z.
  const spot=node=>{for(const n of [...chain(node)].reverse())n.computeWorldMatrix(true);const p=node.getAbsolutePosition(),c=foe.actor.position;return {side:p.x-c.x,up:p.y-c.y,out:p.z-c.z};};
  const chain=function*(node){for(let n=node;n;n=n.parent)yield n;};
  let serial=-1,began=0,lastAt=0,clock=0,stroke=null;
  // The red stroke that shows the way (foresight-fx.js), as the game draws it: before the foe moves.
  const fore=createForesight({scene,encounters:()=>[foe],ground:()=>0,camera:()=>scene.activeCamera,now:()=>clock,plain:true});await fore.preparation;
  // Its middle line and half its width, in the world.
  const shown=()=>{const slot=fore.inspect().slots.find(one=>one.kind===1&&!one.flashing);if(!slot)return null;const p=fore.mesh.getVerticesData('position'),rows=[];for(let k=0;k<24;k++){const a=k*6,mid=[0,1,2].map(c=>p[a+c]*.575+p[a+3+c]*.425);rows.push([...mid,Math.hypot(p[a]-p[a+3],p[a+1]-p[a+4],p[a+2]-p[a+5])/2]);}return {rows,drawn:slot.drawn,wipe:slot.wipe};};
  for(let i=0;i<60*30&&!(blows.length>=want&&i>blows[want-1].frame+12);i++){
   // The game's order: the marks are read first, then the foe moves, then its blow is weighed.
   lines.update();clock+=DT*1000;fore.update();const now=shown();if(now){stroke??={frames:0};stroke.frames++;if(now.drawn>=1&&!(now.wipe>0))stroke.waiting=now.rows;stroke.last=now;}
   const told={remaining:foe.tellState?.remaining,line:foe.attackLine?.line,fill:foe.v03TelegraphZone?.active?foe.v03TelegraphZone.progress:0};
   battle.combat.reset();battle.combat.update?.(DT,player,()=>{});foe.update(DT,player);scene.render();
   if(foe.brain.serial!==serial){serial=foe.brain.serial;if(foe.brain.mode==='attack'){began=i;lastAt=i;}}
   const hand=spot(foe.nodes['Hand.R']),tip=foe.weaponTipNode?spot(foe.weaponTipNode):hand;track.push({hand,out:Math.max(hand.out,tip.out)});const at=foe.actor.position,point=[tip.side+at.x,tip.up+at.y,tip.out+at.z];
   const [event]=foe.pendingEvents;let hurt=0;if(event){const hit=foe.receiveBossHit;foe.receiveBossHit=()=>{hurt++;return true;};const zone={...foe.v03TelegraphZone};foe.poseAndContacts(player,{state:'idle'},null,null);foe.receiveBossHit=hit;
    blows.push({frame:i,name:event.name??kind,pass:event.pass??1,after:(i-(event.pass>1?lastAt:began)+1)*DT,told,hurt,zone,stroke,point});stroke=null;lastAt=i;
   }else foe.poseAndContacts(player,{state:'idle'},null,null);
  }
  fore.reset();assert.equal(fore.live,0);assert.equal(fore.mesh.isEnabled(false),false);fore.dispose();
  return {blows:blows.slice(0,want),track,want,foeKind:kind};
 }finally{factory.dispose();scene.dispose();engine.dispose();}
}

for(const kind of ['goblin-warrior','hobgoblin-boss','ghoul-warrior','zombie'])test(kind+': every blow lands when it was told, with the weapon out, from the lit side',async()=>{
 const {blows,track,want}=await fight(kind);assert.equal(blows.length,want);
 const floor=CHAPTER_COMBAT[kind].boss?TELL.heavyMin:TELL.min;
 for(const blow of blows){
  const name=`${blow.name} ${blow.pass}`;
  assert.ok(blow.told.remaining<=.05,name+' lands with '+blow.told.remaining.toFixed(2)+' s still shown');
  assert.ok(blow.told.fill>=.9,name+': the zone is counted to '+blow.told.fill.toFixed(2));
  assert.ok(blow.after>=(blow.pass>1?TELL.followMin:floor)-.04,name+' comes after '+blow.after.toFixed(2)+' s');
  assert.equal(blow.hurt,1,name+' reaches who stands in its mark');
  // Out: near the farthest the hand or the blade gets around the blow, and well in front of the body.
  const now=track[blow.frame].out,most=Math.max(...track.slice(Math.max(0,blow.frame-15),blow.frame+13).map(row=>row.out));
  assert.ok(now>.4&&now>=most*.6,`${name}: the weapon is ${now.toFixed(2)} m out of ${most.toFixed(2)}`);
  // From the lit side: the hand crosses the body away from it.
  assert.ok(LINES.includes(blow.told.line)&&blow.told.line!=='center',name+' is told');
  const before=track[blow.frame-6].hand.side,after=track[Math.min(track.length-1,blow.frame+6)].hand.side,from=before>after?'right':'left';
  assert.ok(Math.abs(before-after)>.08,name+' crosses');assert.ok(blow.told.line.endsWith(from),`${name}: lit ${blow.told.line}, comes from the ${from}`);
  // Others than goblins and the hobgoblin: on the ground, from the lit side.
  if(!foreseen({kind})){const rows=blow.stroke?.waiting??blow.stroke?.last.rows;assert.ok(rows,name+' is shown');const over=rows.at(-2)[0]-rows[2][0];assert.ok(blow.told.line.endsWith(over<0?'right':'left'),`${name}: lit ${blow.told.line}, drawn over ${over.toFixed(2)}`);continue;}
  // The stroke itself, seen as she sees it, goes from the side that is lit.
  {const rows=blow.stroke.waiting,side=from==='right'?-1:1;assert.ok((rows.at(-1)[0]-rows[0][0])*side>-.35,`${name}: lit ${blow.told.line}, drawn from ${rows[0][0].toFixed(2)} to ${rows.at(-1)[0].toFixed(2)}`);}
  // The red stroke: there in time, whole before the blow, and the blow passes in it (user 2026-12-23: "공격하는 라인을 미리").
  const off=(rows,p)=>{let least=9;for(let k=0;k<rows.length-1;k++){const a=rows[k],b=rows[k+1],v=[0,1,2].map(c=>b[c]-a[c]),l=v[0]**2+v[1]**2+v[2]**2||1,t=Math.max(0,Math.min(1,v.reduce((sum,x,c)=>sum+x*(p[c]-a[c]),0)/l));least=Math.min(least,Math.hypot(...v.map((x,c)=>a[c]+x*t-p[c]))-(a[3]+b[3])/2);}return least;};
  assert.ok(blow.stroke?.waiting,name+': its way is shown whole before it sets out');assert.ok(blow.stroke.frames*DT>=(blow.pass>1?TELL.followMin:floor)-.1,`${name}: shown for ${(blow.stroke.frames*DT).toFixed(2)} s`);
  assert.ok(off(blow.stroke.last.rows,blow.point)<.12,`${name}: the weapon passes ${off(blow.stroke.last.rows,blow.point).toFixed(2)} m beside the stroke`);assert.ok(off(blow.stroke.waiting,blow.point)<.25,`${name}: ${off(blow.stroke.waiting,blow.point).toFixed(2)} m beside where it was told`);
  assert.ok(blow.stroke.last.wipe>.2&&blow.stroke.last.wipe<1,`${name}: wiped to ${blow.stroke.last.wipe.toFixed(2)} as it lands`);
  // The mark on the ground is where it hits: a step beyond it is safe.
  const z=blow.zone,far=(z.shape===2?z.length+z.startOffset:z.radius)+.3;assert.equal(pointInTelegraph({...z,active:true},z.cx+Math.sin(z.yaw)*far,z.cz+Math.cos(z.yaw)*far),false);
 }
});

test('the follow-up of a combination is read from its own wind-up, not from the blow before it',()=>{
 const node=(x,y,z)=>({getAbsolutePosition:()=>({x,y,z}),isDisposed:()=>false});
 const foe={active:true,kind:'ogre',actor:{position:{x:0,y:0,z:2}},nodes:{Head:node(0,1.4,2)},weaponTipNode:node(-.6,1.3,2),brain:{hp:10,mode:'attack',state:'attack',nextHit:0,move:{id:'pair',hits:[{},{}]},profile:{}},tellState:{serial:3,pass:0,windup:true,remaining:.6,held:false,charge:false}};
 const book=createLineBook(),lines=createAttackLines({encounters:()=>[foe],player:()=>({x:0,y:0,z:0}),book});
 lines.update();foe.tellState.remaining=.2;assert.equal(lines.update().line,'high_right');
 // The frame of the first contact: the brain already counts the second blow, the blade is across on the other side.
 foe.brain.nextHit=1;foe.tellState.remaining=.01;foe.weaponTipNode=node(.6,1.3,2);assert.equal(lines.update().line,'high_right','still the blow that is landing');
 foe.tellState.pass=1;foe.tellState.remaining=.7;lines.update();assert.equal(foe.attackLine.line,null,'nothing is claimed before its pose has formed');assert.ok(Math.abs(foe.attackLine.full-.7)<1e-9);
 foe.weaponTipNode=node(-.6,.3,2);foe.tellState.remaining=.3;assert.equal(lines.update().line,'low_right');assert.ok(lines.threat.progress>.5&&lines.threat.progress<.6);
 assert.deepEqual(book.dump(),{'ogre:pair#0':'high_right','ogre:pair#1':'low_right'});
});

test('a foe summoned again is read afresh, though its attacks are counted from the start',()=>{
 const node=(x,y,z)=>({getAbsolutePosition:()=>({x,y,z}),isDisposed:()=>false}),brain=id=>({hp:10,mode:'attack',state:id,nextHit:0,action:{id}});
 const foe={active:true,kind:'wolf',actor:{position:{x:0,y:0,z:2}},nodes:{Head:node(0,1.4,2)},weaponTipNode:node(-.6,1.3,2),brain:brain('snap'),tellState:{serial:3,pass:0,windup:true,remaining:.6,charge:false}};
 const lines=createAttackLines({encounters:()=>[foe],player:()=>({x:0,y:0,z:0})});
 lines.update();foe.tellState.remaining=.2;assert.equal(lines.update().line,'high_right');
 foe.brain=brain('swipe');foe.tellState.remaining=.6;foe.weaponTipNode=node(.6,1.3,2);lines.update();assert.equal(foe.attackLine.line,null);
 foe.tellState.remaining=.2;assert.equal(lines.update().line,'high_left');
});

test('the bear reaches for the legs no sooner than its marks say',()=>{
 const durations=Object.fromEntries(Object.keys(BOSS_BY_NAME).map(name=>[name,1.3])),brain=new BossBrain(durations,()=>.5);brain.start('Skill_02','attack');
 const foe={kind:'bear',brain,motionSpec:name=>BOSS_BY_NAME[name]};let seconds=0,told=0;
 for(let i=0;i<120;i++){const dt=tellBrainDt(foe,DT);told=foe.tellState.remaining;const {events}=brain.update(dt,1.5);seconds+=DT;if(events.length)break;}
 assert.ok(seconds>=TELL.heavyMin-2*DT,'the grab after '+seconds.toFixed(2)+' s');assert.ok(told<=.03,'with '+told.toFixed(2)+' s still shown');
});

test('a charge that starts out of the picture gets an arrow too',()=>{
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),edge=createThreatEdge({doc,host:doc.getElementById('app')});
 const box={clientWidth:800,clientHeight:400},m=[1,0,0,0, 0,1,0,0, 0,0,1,1, 0,0,0,0],foe=(line,charge)=>({active:true,brain:{hp:5},attackLine:{line},tellState:{windup:true,remaining:.5,charge},actor:{position:{x:0,y:0,z:-6}}});
 edge.update([foe(null,true)],m,box);assert.equal(edge.showing,true);edge.update([foe(null,false)],m,box);assert.equal(edge.showing,false);edge.dispose();
});
