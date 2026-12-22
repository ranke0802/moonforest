// The Chain of Light (빛의 사슬): equipment in the shield slot whose shield button throws a chain.
// 2026-11-30 user: the chain must be seen from the left hand to the foe, the foe wrapped in it;
// a held button aims at the screen centre (30 m), hooks walls, trees, rocks and the ground, pulls
// the warrior up, throws again in flight, hangs while held, and a high fall lands in a roll.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,TransformNode,Mesh,MeshBuilder,Vector3,ArcRotateCamera} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {createLightChain,pickChainTarget,planPull,createChainVisual,LINK_PITCH,LINK} from '../src/v03/light-chain.js';
import {castChainRay,cameraRay,chainSpan,terrainCrossing} from '../src/v03/chain-ray.js';
import {createChainHud} from '../src/v03/chain-hud.js';
import {CHAIN_RULES,CHAIN_PLAYER_KG,chainKind,foeWeight,foeBind,foeHoldHeight,knownChainKind} from '../src/v03/data/light-chain.js';
import {WarriorV2Controller,V2_STAMINA_COST} from '../src/warrior-v2.js';
import {JUMP} from '../src/v03/warrior-jump.js';
import {BossEncounter} from '../src/boss-encounter.js';
import {GoblinEncounter} from '../src/goblin-encounter.js';
import {BossBattle} from '../src/boss-battle.js';
import {BossBrain} from '../src/boss-spec.js';
import {WolfBrain} from '../src/wolf-spec.js';
import {GoblinBrain} from '../src/goblin-spec.js';
import {ChapterEnemyBrain,CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import {CHAPTER_MONSTER_MODELS} from '../src/v03/chapter-monster-models.js';
import {ACTOR_DEFINITIONS} from '../src/actor-definitions.js';
import {ArenaNavigation} from '../src/navigation.js';
import {findSceneryHook,castSceneryRay} from '../src/scenery-strikes.js';
import {TOWN_ITEMS,STOCK,RECIPES,itemName,itemTier} from '../src/v03/town-items.js';
import {createTownEconomy,normalizeTown} from '../src/v03/town-economy.js';
import {setPack,t} from '../src/v03/i18n.js';
import {bindShieldHoldButton} from '../src/shield-hold-input.js';
import ko from '../src/v03/locales/ko.js';

const DT=1/60;
// Any clip lasts 1.2 s (the brains and the controller only read durations by name).
const clips=new Proxy({},{get:(_,key)=>typeof key==='string'?1.2:undefined,has:()=>true});
const durations={idle:2,run:1,attack:2,slash:1.5,judgment:2.4,shieldPush:2.3667,dodge:1.2,knockdown:2,getUp:2};
const flat={place(p){p.y=0;},heightAt:()=>0};

function stage({obstacles=[],terrain=flat}={}){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const navigation=new ArenaNavigation(obstacles),world={scene,navigation,terrain,mapId:'test'};
 const player=new TransformNode('player',scene);player.metadata={};
 // The jump lift (main.js): the frame below sets it to the jump's height, as jump-pose.js does.
 const lift=new TransformNode('player-jump-lift',scene);lift.parent=player;player.metadata.jumpLift=lift;
 const hand=new TransformNode('mixamorig:LeftHand',scene);hand.parent=lift;hand.position.set(.3,1.2,.25);
 const shield=new Mesh('Bunnyguard_Shield',scene);shield.parent=hand;
 const rivet=new Mesh('Shield_Rivet_0_0.007',scene);rivet.parent=hand;
 const controller=new WarriorV2Controller({durations});controller.enableJump();
 // The game camera looks along +Z from behind the warrior (aimAt turns it).
 const camera=new ArcRotateCamera('camera',-Math.PI/2,Math.PI/2,5,new Vector3(0,1.6,0),scene);scene.activeCamera=camera;
 return {engine,scene,world,navigation,player,lift,hand,shield,rivet,controller,camera};
}
function foeAt(s,{kind='gray-wolf',x=0,z=6,radius=.5,brain=new BossBrain(clips),type=BossEncounter}={}){
 const foe=new type(s.world,()=>{});
 foe.kind=kind;foe.radius=radius;foe.active=true;foe.brain=brain;
 foe.actor=new TransformNode('foe-'+kind,s.scene);foe.actor.position.set(x,0,z);
 return foe;
}
function chainFor(s,extra={}){
 const prepared=[];
 const chain=createLightChain({scene:s.scene,battle:{encounters:extra.foes??[]},getWorld:()=>s.world,getPlayer:()=>s.player,getController:()=>s.controller,
  getHand:()=>s.hand,getCamera:()=>s.camera,constrainPlayer:previous=>{s.navigation.constrain(s.player.position,previous,.34);s.world.terrain.place(s.player.position);},playerRadius:()=>.34,
  prepare:meshes=>{prepared.push(meshes.map(mesh=>mesh.name));return Promise.resolve();},...extra});
 return {chain,prepared};
}
// The camera turns so its centre ray (from behind the head) passes through `point`.
function aimAt(s,point,from=s.camera.target){
 const d=new Vector3(point.x-from.x,point.y-from.y,point.z-from.z).normalize();
 s.camera.setTarget(from.clone?from.clone():new Vector3(from.x,from.y,from.z));
 s.camera.beta=Math.acos(Math.max(-1,Math.min(1,-d.y)));s.camera.alpha=Math.atan2(-d.z,-d.x);s.camera.radius=5;
 s.camera.getViewMatrix(true);
}
// Tilt the orbit camera until its raised crosshair (rather than its centre) lies on the point.
function aimMarkAt(s,point,from=s.camera.target){
 aimAt(s,point,from);
 const distance=Math.hypot(point.x-from.x,point.y-from.y,point.z-from.z);
 const angle=Math.atan((1-2*CHAIN_RULES.aimScreenY)/s.camera.getProjectionMatrix().m[5]);
 s.camera.beta-=angle+Math.asin(s.camera.radius*Math.sin(angle)/distance);
 s.camera.getViewMatrix(true);
}
// One game frame in the order main.js runs it: the chain, the warrior, the jump lift, the battle's
// hold step, then the render (the chain is drawn before render, from the hand's final pose).
function frame(s,chain,foes=[],dt=DT,input={x:0,y:0}){
 chain.update(dt);
 s.controller.update(dt,input);
 s.lift.position.y=s.controller.jump?.height??0;
 for(const foe of foes){const held=foe.externalHold>0;if(held)foe.stepExternalHold(dt);if(held)foe.pinExternalHold();}
 s.scene.render();
}
function run(s,chain,foes=[],seconds=3,until=()=>chain.phase==='idle'){for(let i=0;i<seconds/DT;i++){frame(s,chain,foes);if(i>10&&until())break;}}
const flatDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const handAt=s=>{s.hand.computeWorldMatrix(true);return s.hand.getAbsolutePosition().clone();};
const link=(m,i)=>({x:m[i*16+12],y:m[i*16+13],z:m[i*16+14]});
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function releaseFoe(s,chain,foe){
 hold(s,chain,[foe],CHAIN_RULES.holdSeconds+.05);assert.equal(chain.aiming,false);
 assert.ok(chain.release('test'));run(s,chain,[foe],1);
}
function hold(s,chain,foes,seconds){chain.press('test');for(let t=0;t<seconds;t+=DT)frame(s,chain,foes);}

test('equipping the chain swaps the shield button: a throw instead of the guard; unequipping restores the shield',async()=>{
 const s=stage();
 try{
  const {chain,prepared}=chainFor(s);
  assert.equal(chain.tap(),false,'not worn: the button is the shield');
  assert.equal(s.controller.action,null);
  const observers=s.scene.onBeforeRenderObservable.observers.length;
  chain.equip(true);
  assert.equal(s.scene.onBeforeRenderObservable.observers.length,observers+1,'one before-render observer draws the links');
  assert.equal(s.shield.isEnabled(false),false,'the shield is hidden');assert.equal(s.rivet.isEnabled(false),false,'with its rivets and straps');
  const coil=chain.visual.coil;assert.equal(coil.parent,s.hand,'a small coil on the left hand');assert.ok(coil.isEnabled(false));
  // A shared Geometry would bind the last mesh's 12 wrist matrices for all three draws.
  const {chain:line,wrap,matrices,ringMatrices}=chain.visual;
  assert.equal(coil.material,line.material);assert.equal(wrap.material,line.material);
  for(const attr of ['world0','world1','world2','world3']){
   assert.equal(line.getVertexBuffer(attr).getData(),matrices);
   assert.equal(wrap.getVertexBuffer(attr).getData(),ringMatrices);
   assert.equal(coil.getVertexBuffer(attr).getData().length,CHAIN_RULES.coilLinks*16);
  }
  await chain.visual.preparation;
  assert.deepEqual(prepared,[['v03-light-chain','v03-light-chain-coil','v03-light-chain-rings']],'the shader is prepared on equip');
  assert.equal(chain.tap(),true);assert.equal(s.controller.action.state,'chainThrow');
  assert.equal(s.controller.action.shieldMode,undefined,'no guard, no push');
  // Something shows the shield again (riding, a story pose): it is hidden again on the next frame.
  s.shield.setEnabled(true);frame(s,chain);assert.equal(s.shield.isEnabled(false),false);
  chain.equip(false);
  assert.ok(s.shield.isEnabled(false)&&s.rivet.isEnabled(false),'unequipped: the shield is back');
  assert.equal(chain.visual,null);assert.equal(coil.isDisposed(),true);
  await tick();assert.equal(s.scene.onBeforeRenderObservable.observers.length,observers,'and its observer is gone (Babylon removes it on the next task)');
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('the shield button shows the chain while it is worn; a held aim shows the crosshair; labels and key hint come back',()=>{
 setPack('ko',ko);
 const {document}=parseHTML('<html><body><main id="app"><aside class="keyboard-hint"><div><small>예전 안내</small></div></aside><nav class="action-controls"><button id="guard-button" title="방패 제목" aria-label="방패 밀치기, 길게 누르면 방어 태세"><svg></svg><span>방패 밀치기</span><kbd>F</kbd></button></nav></main></body></html>');
 const root=document.getElementById('app'),button=document.getElementById('guard-button'),hud=createChainHud(root);
 const badge=button.querySelector('.v03-chain-badge'),aim=root.querySelector('.v03-chain-aim');
 assert.ok(badge?.hidden,'nothing shows while the shield is worn');assert.ok(aim?.hidden,'no crosshair');
 hud.update(true,0,DT);
 assert.equal(button.querySelector('span').textContent,t('item.light-chain'));assert.equal(button.getAttribute('aria-label'),t('chain.buttonAria',{name:t('item.light-chain')}));
 assert.equal(root.querySelector('.keyboard-hint small').textContent,t('chain.keyHint'),'the PC key hint names the chain and its aim');
 assert.match(t('chain.keyHint'),/F/);
 assert.equal(root.dataset.v03Offhand,'chain');assert.equal(badge.hidden,false);assert.equal(hud.inspect().veil,false,'ready: no veil');
 assert.equal(aim.hidden,true,'a tap shows no crosshair');
 hud.update(true,0,DT,true,'miss');assert.equal(aim.hidden,false,'a held aim shows it');assert.equal(aim.dataset.hook,'miss');
 hud.update(true,0,DT,true,'hook');assert.equal(aim.dataset.hook,'hook','gold when the chain can take what it is on');
 hud.update(true,0,DT,true,'hook');assert.equal(hud.inspect().hook,'hook');
 hud.update(true,0,DT,false);assert.equal(aim.hidden,true,'let go: hidden, not merely transparent');assert.equal(aim.dataset.hook,undefined);
 hud.update(true,.5,DT);const veil=badge.querySelector('.v03-chain-cool');
 assert.equal(veil.hidden,false);assert.equal(veil.style.transform,'scaleY(0.5000)','the cooldown is a transform');
 const step=hud.inspect().step;hud.update(true,.499,DT);assert.equal(hud.inspect().step,step,'the same step writes nothing');
 hud.update(true,0,DT,true,'foe');hud.update(false,0,DT,true,'foe');
 assert.equal(aim.hidden,true,'taken off: no crosshair');
 assert.equal(button.querySelector('span').textContent,'방패 밀치기');assert.equal(button.title,'방패 제목');assert.equal(button.getAttribute('aria-label'),'방패 밀치기, 길게 누르면 방어 태세');
 assert.equal(root.querySelector('.keyboard-hint small').textContent,'예전 안내','the key hint is given back');
 assert.equal(root.dataset.v03Offhand,undefined);assert.equal(badge.hidden,true);
 hud.dispose();assert.equal(button.querySelector('.v03-chain-badge'),null);assert.equal(root.querySelector('.v03-chain-aim'),null);
});

test('targeting order of a tap: the locked foe, then the nearest foe in the forward cone, then a tree or rock, else a 30 m miss',()=>{
 const foe=(x,z,extra={})=>({kind:'gray-wolf',active:true,radius:.5,brain:{hp:10},actor:{position:{x,y:0,z}},...extra});
 const origin={x:0,y:0,z:0},ahead=foe(0,6),near=foe(.4,3),side=foe(7,1),far=foe(0,34),tree={point:{x:0,y:1.1,z:5},material:'tree'};
 const scenery=()=>tree;
 assert.equal(CHAIN_RULES.range,30,'30 m (user)');
 assert.equal(pickChainTarget({origin,yaw:0,lock:side,foes:[ahead,near],findScenery:scenery}).foe,side,'the foe being fought wins, wherever it stands within reach');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[ahead,near,side],findScenery:scenery}).foe,near,'otherwise the nearest foe in the cone');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[ahead,side],findScenery:scenery}).foe,ahead,'a foe off to the side is not in the cone');
 assert.equal(pickChainTarget({origin,yaw:Math.PI/2,foes:[ahead,side],findScenery:scenery}).foe,side,'turning toward it does');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[foe(0,25)],findScenery:scenery}).kind,'foe','25 m is within reach');
 assert.equal(pickChainTarget({origin,yaw:0,lock:far,foes:[far],findScenery:scenery}).kind,'scenery','beyond 30 m nothing is taken, not even the lock: the tree');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[ahead],sight:()=>false,findScenery:scenery}).kind,'scenery','a foe behind a wall is not taken');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[foe(0,4,{kind:'elena',engaged:false}),foe(0,5,{brain:{hp:0}})],findScenery:scenery}).kind,'scenery','dormant Elena and the dead are not taken');
 const miss=pickChainTarget({origin,yaw:0,foes:[]});
 assert.equal(miss.kind,'miss');assert.ok(Math.abs(miss.point.z-30)<1e-9&&Math.abs(miss.point.x)<1e-9,'a miss flies the full length ahead');
});

test('a thrown chain is drawn from the left hand to the foe the whole bind; the foe is wrapped in rings that tighten, hold and unwrap',async()=>{
 const s=stage(),foe=foeAt(s,{kind:'goblin-warrior',z:7,radius:.34,brain:new ChapterEnemyBrain(CHAPTER_COMBAT['goblin-warrior'],clips,'goblin-warrior'),type:GoblinEncounter});
 foe.kind='goblin-warrior';
 const {chain}=chainFor(s,{foes:[foe]});
 try{
  chain.equip(true);await chain.visual.preparation;
  assert.equal(chain.tap(),true);
  const seen=new Set(),v=chain.visual;let ringFrames=0,tightest=Infinity,widest=0,spanned=0,mostRingLinks=0;
  for(let i=0;i<300&&!(i>20&&chain.phase==='idle');i++){
   frame(s,chain,[foe]);
   if(i===90){assert.equal(chain.phase,'bound');assert.equal(foe.actor.position.z,7);assert.ok(chain.tap());}
   if(i===240){assert.equal(chain.phase,'bound');assert.ok(foe.externallyHeld);chain.press('test');}
   if(i===257)assert.ok(chain.release('test'));
   const phase=chain.phase;seen.add(phase);
   const active=s.scene.getActiveMeshes().data.slice(0,s.scene.getActiveMeshes().length);
   if(['bite','pull','bound'].includes(phase)){
    assert.ok(v.chain.isEnabled(false)&&v.shownLinks>0,'the chain is drawn: '+phase);
    assert.ok(active.includes(v.chain),'and selected for drawing: '+phase);
    const hand=handAt(s),first=link(v.matrices,0),last=link(v.matrices,v.shownLinks-1);
    const holdAt={x:foe.actor.position.x,y:foeHoldHeight(foe),z:foe.actor.position.z};
    assert.ok(Math.hypot(first.x-hand.x,first.y-hand.y,first.z-hand.z)<LINK_PITCH,'it starts at the left hand: '+JSON.stringify([first,hand]));
    assert.ok(Math.hypot(last.x-holdAt.x,last.y-holdAt.y,last.z-holdAt.z)<LINK_PITCH,'and ends on the foe: '+JSON.stringify([last,holdAt]));
    spanned++;
   }
   if(v.shownRingLinks>0){
    ringFrames++;mostRingLinks=Math.max(mostRingLinks,v.shownRingLinks);
    assert.ok(active.includes(v.wrap),'the rings are drawn');
    const p=foe.actor.position;
    for(let k=0;k<v.shownRingLinks;k++){const q=link(v.ringMatrices,k),r=Math.hypot(q.x-p.x,q.z-p.z);tightest=Math.min(tightest,r);widest=Math.max(widest,r);
     assert.ok(Math.abs(q.y-(p.y+foeHoldHeight(foe)))<.5,'around its body at the hold height');}
   }
  }
  for(const phase of ['throw','out','bite','pull','bound'])assert.ok(seen.has(phase),'went through '+phase+': '+[...seen]);
  assert.ok(spanned>=25,'drawn hand to foe for '+spanned+' frames (out excluded)');
  assert.ok(ringFrames>=25,'wrapped for '+ringFrames+' frames');
  assert.ok(Math.abs(tightest-(foe.radius+.08))<.08,'the rings close on its body: '+tightest.toFixed(3));
  assert.ok(widest>foe.radius+.25,'from wider, and they open again as they let go: '+widest.toFixed(3));
  assert.ok(mostRingLinks<=CHAIN_RULES.rings*CHAIN_RULES.ringLinks,'bounded rings');
  assert.equal(chain.phase,'idle');assert.equal(v.chain.isEnabled(false),false,'idle: no chain drawn');
  for(let i=0;i<30&&chain.inspect().rings!=='off';i++)frame(s,chain,[foe]);
  assert.equal(v.wrap.isEnabled(false),false,'the rings are gone once unwrapped');
  assert.equal(foe.externalHold,0,'and the foe is free');
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('a throw moves both bodies in inverse proportion to mass on every pulling frame',()=>{
 assert.equal(CHAIN_PLAYER_KG,47);
 assert.equal(foeWeight({kind:'gray-wolf'}),30);assert.equal(foeWeight({kind:'hobgoblin-boss'}),200);
 assert.equal(chainKind({kind:'wolf',summonKind:'gray-wolf'}),'gray-wolf');assert.equal(chainKind({kind:'wolf',actorDefinitionId:'fox.r1'}),'fox');
 assert.equal(chainKind({kind:'wolf',summonKind:'gray-wolf',chainKind:'corrupted-wolf'}),'corrupted-wolf');assert.equal(chainKind({kind:'elena',phase:2}),'mourning-elena');
 assert.equal(foeBind({kind:'elena'}),0);assert.ok(foeBind({kind:'hobgoblin-boss'})<foeBind({kind:'zombie'}));
 const trials=[['gray-wolf',30,.5],['hobgoblin-boss',200,.85],['equal-weight-fixture',47,.34*Math.cbrt(47/40)],['fox',12,.3],['bear',320,.7]];
 for(const [kind,mass,radius] of trials){
  const s=stage(),foe=foeAt(s,{kind,z:7,radius}),{chain}=chainFor(s,{foes:[foe]});
  try{
   chain.equip(true);assert.equal(chain.tap(),true);let moving=0,tugs=1;
   run(s,chain,[foe],1,()=>chain.phase==='bound');
   assert.equal(s.player.position.z,0);assert.equal(foe.actor.position.z,7);assert.ok(chain.tap());
   for(let i=0;i<150;i++){
    frame(s,chain,[foe]);const advance=s.player.position.z,retreat=7-foe.actor.position.z;
    assert.ok(Math.abs(47*advance-mass*retreat)<1e-5,kind+' centre of mass at frame '+i);
    if(advance>0&&retreat>0)moving++;
    assert.equal(s.controller.jump.carried,false,'ground pulls keep feet grounded');
    if(chain.phase==='bound'){
     if(flatDistance(s.player.position,foe.actor.position)<=CHAIN_RULES.meetGap+.0001)break;
     assert.ok(tugs<8);tugs++;assert.ok(chain.tap());
    }
   }
   const gap=flatDistance(s.player.position,foe.actor.position);
   assert.equal(tugs>1,mass>=200);assert.ok(moving>3);assert.ok(Math.abs(gap-CHAIN_RULES.meetGap)<1e-6,kind+' final clearance');
   assert.equal(chain.phase,'bound');assert.equal(chain.inspect().mover,'both');
   assert.ok(foe.externalHold>0);frame(s,chain,[foe]);frame(s,chain,[foe]);
   assert.notEqual(s.controller.action?.state,'chainThrow');assert.ok(chain.visual.shownLinks>0);
   run(s,chain,[foe],2);assert.equal(chain.phase,'bound');assert.equal(foe.externallyHeld,!['bear','hobgoblin-boss'].includes(kind));releaseFoe(s,chain,foe);assert.equal(chain.phase,'idle');assert.equal(foe.externalHold,0);
  }finally{chain.dispose();s.engine.dispose();}
 }
 const large=planPull({player:{x:0,z:0},foe:{x:3,z:4},playerRadius:.34,foeRadius:1.4,foeWeight:320});
 assert.ok(flatDistance(large.playerTo,large.foeTo)>=.34+1.4+.15-1e-9,'a single limited tug stays outside a big body');
});

test('air throws still pull both bodies; a paused pull stays still, and losing the foe releases the warrior',()=>{
 const s=stage(),foe=foeAt(s,{kind:'gray-wolf',z:12}),{chain}=chainFor(s,{foes:[foe]});
 try{
  chain.equip(true);s.controller.jump.carry(3);s.controller.jump.uncarry();s.lift.position.y=3;
  aimAt(s,{x:0,y:foeHoldHeight(foe),z:12},new Vector3(0,4.2,0));
  assert.ok(chain.tap());assert.equal(chain.target.foe,foe);
  run(s,chain,[foe],1,()=>chain.phase==='bite');assert.equal(s.player.position.z,0);assert.ok(chain.tap());
  for(let i=0;i<45&&s.player.position.z===0;i++)frame(s,chain,[foe]);
  assert.equal(chain.flying,true);assert.ok(foe.actor.position.z<12&&s.player.position.z>0);
  assert.ok(Math.abs(47*s.player.position.z-30*(12-foe.actor.position.z))<1e-5);
  const px=s.player.position.z,fz=foe.actor.position.z,charge=s.controller.stamina;
  for(let i=0;i<12;i++)frame(s,chain,[foe],0);
  assert.equal(s.player.position.z,px);assert.equal(foe.actor.position.z,fz);assert.equal(s.controller.stamina,charge);
  foe.active=false;frame(s,chain,[foe]);
  assert.equal(chain.flying,false);assert.equal(s.controller.jump.carried,false);
  assert.equal(s.player.position.z,px);assert.equal(foe.actor.position.z,fz);
  chain.reset();assert.equal(foe.externalHold,0);
 }finally{chain.dispose();s.engine.dispose();}
});

test('an ordinary hit interrupting the throw animation after contact keeps the same foe latched',()=>{
 const s=stage(),foe=foeAt(s,{kind:'gray-wolf',z:6,radius:.5}),{chain}=chainFor(s,{foes:[foe]});
 try{
  chain.equip(true);assert.ok(chain.tap());
  run(s,chain,[foe],2,()=>chain.phase==='bite');assert.equal(chain.phase,'bite');
  s.controller.knockdown();run(s,chain,[foe],12);assert.equal(chain.phase,'bound');assert.ok(foe.externallyHeld);
  releaseFoe(s,chain,foe);assert.equal(foe.externalHold,0);assert.equal(chain.phase,'idle');
 }finally{chain.dispose();s.engine.dispose();}
});

test('a heavy boss at long range needs repeated tugs and can act between them',()=>{
 const s=stage(),foe=foeAt(s,{kind:'hobgoblin-boss',z:14,radius:.9}),{chain}=chainFor(s,{foes:[foe]});s.player.position.z=-14;
 try{
  chain.equip(true);assert.ok(chain.tap());run(s,chain,[foe],4,()=>chain.phase==='bound');
  assert.equal(chain.phase,'bound');assert.equal(s.player.position.z,-14);assert.equal(foe.actor.position.z,14);
  for(let tug=0;tug<10;tug++){
   assert.ok(chain.tap());run(s,chain,[foe],1);assert.equal(chain.phase,'bound');
   if(tug===0){assert.ok(foe.actor.position.z-s.player.position.z>24);assert.equal(foe.externallyHeld,false);}
  }
  assert.ok(Math.abs(s.player.position.z+1.5-foe.actor.position.z)<1e-6);
  assert.ok(Math.abs(47*(s.player.position.z+14)-200*(14-foe.actor.position.z))<1e-5);
 }finally{chain.dispose();s.engine.dispose();}
});

test('an immovable Elena stays at her spell and only the warrior is pulled',()=>{
 const s=stage(),foe=foeAt(s,{kind:'elena',z:7}),{chain}=chainFor(s,{foes:[foe]});foe.engaged=true;
 try{
  chain.equip(true);assert.ok(chain.tap());run(s,chain,[foe],3);
  assert.equal(s.player.position.z,0);assert.equal(chain.phase,'bound');
  for(let i=0;i<3;i++){assert.ok(chain.tap());run(s,chain,[foe],1);}
  assert.equal(foe.actor.position.z,7);assert.equal(foe.externallyHeld,false);
  assert.ok(Math.abs(s.player.position.z-(7-CHAIN_RULES.zipTo))<1e-5);
 }finally{chain.dispose();s.engine.dispose();}
});

test('every foe the game spawns has a weight; an unknown kind weighs its body',()=>{
 const known=[];
 for(const kind of Object.keys(CHAPTER_COMBAT)){assert.ok(CHAPTER_MONSTER_MODELS[kind],kind);known.push({kind});}
 for(const id of Object.keys(ACTOR_DEFINITIONS))if(ACTOR_DEFINITIONS[id].category!=='npc')known.push({kind:'wolf',actorDefinitionId:id});
 known.push({kind:'bear'},{kind:'goblin'},{kind:'wolf'},{kind:'elena',phase:1},{kind:'elena',phase:2});
 // The cave's black beasts carry their own name (corrupted-beasts.js).
 known.push({kind:'wolf',actorDefinitionId:'gray-wolf.r1',chainKind:'corrupted-wolf'},{kind:'bear',actorDefinitionId:'guardian-bear.standard',chainKind:'corrupted-bear'});
 for(const foe of known)assert.ok(knownChainKind(foe),'a weight for '+JSON.stringify(foe)+' -> '+chainKind(foe));
 for(const foe of [{kind:'goblin'},{kind:'goblin-warrior'},{kind:'goblin-archer'},{kind:'goblin-shaman'},{kind:'wolf',actorDefinitionId:'hooded-goblin.standard'}])
  assert.ok(foeWeight(foe)<CHAIN_PLAYER_KG,chainKind(foe)+' moves farther than the warrior');
 for(const foe of [{kind:'bear'},{kind:'wolf',actorDefinitionId:'guardian-bear.standard'},{kind:'bear',chainKind:'corrupted-bear'},{kind:'hobgoblin-boss'}])
  assert.ok(foeWeight(foe)>CHAIN_PLAYER_KG,chainKind(foe)+' moves less than the warrior');
 const warn=console.warn;let warned=0;console.warn=()=>warned++;
 try{
  const small={kind:'imp',radius:.3},big={kind:'troll',radius:1.1};
  assert.equal(knownChainKind(small),false);
  assert.ok(foeWeight(small)<CHAIN_PLAYER_KG);assert.ok(foeWeight(big)>CHAIN_PLAYER_KG);
  assert.equal(foeWeight(small),foeWeight(small));assert.ok(warned>=1&&warned<=2,'reported once per kind');
 }finally{console.warn=warn;}
});

test('a tap at a tree or rock: the warrior flies to the hooked point along the ground on a short arc, through the jump',()=>{
 const s=stage(),{chain}=chainFor(s,{findScenery:()=>({point:{x:0,y:1.1,z:8},material:'stone'})});
 try{
  chain.equip(true);chain.tap();let lifted=0,carried=false;
  for(let i=0;i<240&&!(i>20&&chain.phase==='idle');i++){frame(s,chain);lifted=Math.max(lifted,s.controller.jump.height);carried||=s.controller.jump.carried;}
  assert.ok(carried,'the jump carries him (gravity and landing are the jump\'s own)');
  assert.ok(Math.abs(s.player.position.z-(8-CHAIN_RULES.hookStop))<.05,'lands before the rock: '+s.player.position.z.toFixed(3));
  assert.ok(lifted>.2&&lifted<=CHAIN_RULES.hookArc+.02,'a short arc: '+lifted.toFixed(3));
  for(let i=0;i<20;i++)frame(s,chain);
  assert.equal(s.controller.jump.height,0,'and back on the ground');assert.equal(s.controller.jump.carried,false);
  assert.notEqual(s.controller.action?.state,'chainThrow');
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('navigation blocks the pull path: nobody ends inside a tree, rock or wall',()=>{
 // A low rock: the chain flies over it (sight ignores obstacles under 1 m), bodies cannot pass it.
 for(const kind of ['fox','bear','zombie']){
  const rock={id:'rock',x:0,z:4,radius:.9,height:.6};
  const s=stage({obstacles:[rock]}),foe=foeAt(s,{kind,z:8}),{chain}=chainFor(s,{foes:[foe]});
  try{
   chain.equip(true);assert.equal(chain.tap(),true);run(s,chain,[foe],1);assert.ok(chain.tap());run(s,chain,[foe],1);
   assert.ok(s.navigation.free(s.player.position,.34),kind+': the warrior is outside the rock '+JSON.stringify(s.player.position));
   assert.ok(s.navigation.free(foe.actor.position,foe.radius),kind+': the foe is outside the rock '+JSON.stringify(foe.actor.position));
   assert.ok(foe.actor.position.z>4&&foe.actor.position.z<8,'the foe moved and stayed on its side');
   assert.ok(s.player.position.z<4&&s.player.position.z>0,'the warrior moved and stayed on her side');
   assert.equal(chain.phase,'bound');releaseFoe(s,chain,foe);assert.equal(chain.phase,'idle');chain.dispose();
  }finally{s.engine.dispose();}
 }
});

test('the aim ray: the camera centre, only the part within 30 m of the hand, the nearest of foe, scenery and terrain',()=>{
 const s=stage();
 try{
  const o=new Vector3(),d=new Vector3();
  assert.ok(cameraRay(s.camera,o,d));assert.ok(Math.abs(d.z-1)<1e-6&&Math.abs(o.z+5)<1e-6,'from behind the warrior, through the screen centre: '+d.toString());
  aimAt(s,{x:0,y:0,z:8});cameraRay(s.camera,o,d);
  const hand={x:0,y:1.6,z:0},span={tMin:0,tMax:0};
  assert.ok(chainSpan(o,d,hand,30,span));
  const end={x:o.x+d.x*span.tMax,y:o.y+d.y*span.tMax,z:o.z+d.z*span.tMax};
  assert.ok(Math.abs(Math.hypot(end.x-hand.x,end.y-hand.y,end.z-hand.z)-30)<1e-6,'the far end is 30 m from the hand');
  const t=terrainCrossing(flat,o,d,span.tMin,span.tMax);
  assert.ok(Math.abs(o.z+d.z*t-8)<.01&&Math.abs(o.y+d.y*t)<.01,'the ground where the crosshair is');
  const hit={},bear=foeAt(s,{kind:'bear',z:6,radius:.7});
  castChainRay({o,d,hand,range:30,foes:[bear],world:s.world},hit);
  assert.equal(hit.kind,'foe','a foe on the ray before the ground is taken first');assert.equal(hit.foe,bear);
  castChainRay({o,d,hand,range:5,foes:[],world:s.world},hit);assert.equal(hit.kind,'miss','8 m of ground is beyond a 5 m chain');
  // Scenery: a placement record (a building) in its visibility cell, by its box; exact picks its surface.
  const wall=MeshBuilder.CreateBox('wall',{width:4,height:4,depth:.5},s.scene);wall.position.set(0,2,5);wall.computeWorldMatrix(true);
  const record={meshes:[wall],min:{x:-2,y:0,z:4.75},max:{x:2,y:4,z:5.25},root:{isEnabled:()=>true},placement:{kind:'building',asset:'house-1'}};
  s.world.villageVisibility={cells:new Map([['a',{min:{x:-3,z:3},max:{x:3,z:7},records:[record]}]])};
  castChainRay({o,d,hand,range:30,foes:[],world:s.world},hit);assert.equal(hit.kind,'hook');assert.equal(hit.material,'stone');
  const exact=castSceneryRay(s.world,o.x,o.y,o.z,d.x,d.y,d.z,span.tMin,span.tMax,{exact:true});
  assert.ok(exact&&Math.abs(exact.z-4.75)<.01,'the wall face: '+JSON.stringify(exact&&{x:exact.x,y:exact.y,z:exact.z}));
  record.placement={kind:'shrub',asset:'bush'};assert.equal(castSceneryRay(s.world,o.x,o.y,o.z,d.x,d.y,d.z,span.tMin,span.tMax),null,'a shrub is no hook');
 }finally{s.engine.dispose();}
});

test('aimed throws select the nearest solid surface across overlapping placement bounds',()=>{
 const s=stage();
 try{
  const box=(name,z,minZ,maxZ)=>{
   const mesh=MeshBuilder.CreateBox(name,{size:1},s.scene);mesh.position.set(0,1,z);mesh.computeWorldMatrix(true);
   return {meshes:[mesh],min:{x:-1,y:0,z:minZ},max:{x:1,y:2,z:maxZ},placement:{kind:'rock',asset:name}};
  };
  const far=box('wide-bound',9,2,10),near=box('near',5,4.5,5.5);
  s.world.villageVisibility={cells:new Map([['a',{min:far.min,max:far.max,records:[far,near]}]])};
  const result=castSceneryRay(s.world,0,1,0,0,0,1,0,30,{exact:true});
  assert.equal(result?.record===near,true,'the farther surface behind the nearer rock cannot be hooked');
  assert.ok(Math.abs(result.z-4.5)<.001);
 }finally{s.engine.dispose();}
});

test('aim excludes a foe whose entire intersection with the ray is behind the hand',()=>{
 const s=stage();
 try{
  const foe=foeAt(s,{x:.49,z:4.7,radius:.5});
  const y=foeHoldHeight(foe),out={};
  castChainRay({o:{x:0,y,z:0},d:{x:0,y:0,z:1},hand:{x:0,y,z:5},range:30,assist:0,foes:[foe]},out);
  assert.equal(out.kind,'miss');
 }finally{s.engine.dispose();}
});

test('a held press aims (crosshair, the warrior turns with the view); a short one is a tap; a finger that moves aims at once',()=>{
 const s=stage(),foe=foeAt(s,{kind:'fox',x:1.5,z:5});
 const {chain}=chainFor(s,{foes:[foe]});
 try{
  chain.equip(true);
  assert.equal(chain.press('keyboard'),true);for(let i=0;i<5;i++)frame(s,chain,[foe]);
  assert.equal(chain.aiming,false,'0.08 s: still a tap');
  assert.equal(chain.release('keyboard'),true);assert.equal(chain.target.kind,'foe','a tap takes the foe by the cone, not the view');
  run(s,chain,[foe],4);for(let t=0;t<CHAIN_RULES.cooldown;t+=DT)frame(s,chain,[foe]);
  releaseFoe(s,chain,foe);s.player.rotation.y=0;aimMarkAt(s,{x:-5,y:1.6,z:5});
  chain.press('keyboard');for(let i=0;i<14;i++)frame(s,chain,[foe]);
  assert.equal(chain.aiming,true,'0.23 s: aiming');assert.equal(chain.aimHook,'miss','nothing on the crosshair');
  for(let i=0;i<40;i++)frame(s,chain,[foe]);
  assert.ok(Math.abs(s.player.rotation.y-Math.atan2(-1,1))<.05,'the warrior faces the view: '+s.player.rotation.y.toFixed(3));
  aimMarkAt(s,{x:0,y:0,z:8});for(let i=0;i<8;i++)frame(s,chain,[foe]);
  assert.equal(chain.aimHook,'hook','the ground under the crosshair is a hook');
  chain.cancel('keyboard');assert.equal(chain.aiming,false);assert.equal(s.controller.action,null,'a cancelled aim throws nothing');
  chain.press('button:3');assert.equal(chain.drag(4,3),false,'5 px: not yet');assert.equal(chain.drag(6,8),true,'past 10 px: aiming, the drag turns the camera');
  assert.equal(chain.aiming,true);chain.cancel();
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('aimed at the ground: the warrior is pulled to the point and stops before it; the chain is the aim ray\'s',()=>{
 const s=stage(),{chain}=chainFor(s);
 try{
  chain.equip(true);aimMarkAt(s,{x:0,y:0,z:9});
  hold(s,chain,[],.25);assert.equal(chain.aiming,true);chain.release('test');
  assert.ok(Math.abs(chain.target.point.z-9)<.05&&Math.abs(chain.target.point.y)<.05,'the hooked point: '+JSON.stringify(chain.target.point));
  run(s,chain,[],4);
  assert.ok(Math.abs(s.player.position.z-(9-CHAIN_RULES.hookStop))<.06,'stops hookStop before it: '+s.player.position.z.toFixed(3));
  assert.equal(s.controller.jump.carried,false);
  chain.dispose();
 }finally{s.engine.dispose();}
});

// A cliff: the ground rises 6 m at z = 10; its foot is a wall of colliders (as the plains cliff band).
const cliff={heightAt:(x,z)=>z>=10?6:0,place(p){p.y=this.heightAt(p.x,p.z);}};
const cliffWall=()=>Array.from({length:21},(_,i)=>({id:'cliff-'+i,x:-8+i*.8,z:10.5,radius:.5,height:6}));

test('aimed at a cliff face: the warrior is pulled up to the point, the chain lets go, he falls and lands in a roll',()=>{
 const s=stage({terrain:cliff,obstacles:cliffWall()}),{chain}=chainFor(s);
 try{
  chain.equip(true);aimMarkAt(s,{x:0,y:3.2,z:10});
  hold(s,chain,[],.25);chain.release('test');
  assert.ok(Math.abs(chain.target.point.z-10)<.3&&chain.target.point.y>2.8,'the face at the crosshair: '+JSON.stringify(chain.target.point));
  let top=0,rolled=null,landed=false;
  for(let i=0;i<300;i++){
   frame(s,chain);top=Math.max(top,s.controller.jump.height);
   if(chain.hanging)assert.ok(chain.tap(),'release to fall');
   if(s.controller.action?.breakfall)rolled??={state:s.controller.action.state,serial:s.controller.breakfallSerial,x:s.controller.breakfallX,z:s.controller.breakfallZ};
   if(rolled&&!s.controller.jump.airborne){landed=true;break;}
  }
  assert.ok(Math.abs(top-(3.2-CHAIN_RULES.hangDrop))<.25,'up to the point (feet hangDrop below it): '+top.toFixed(3));
  assert.ok(s.navigation.free(s.player.position,.34),'never inside the cliff');
  assert.ok(rolled,'a fall from '+top.toFixed(2)+' m lands in a roll');assert.equal(rolled.state,'dodge');assert.equal(rolled.serial,1);
  assert.ok(landed);assert.ok(s.controller.stamina>=100-V2_STAMINA_COST.chainThrow-1e-6,'the roll costs no stamina');
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('held through the arrival: the warrior hangs there without gravity; let go, the next chain leaves at once along the view',()=>{
 const s=stage({terrain:cliff,obstacles:cliffWall()}),{chain}=chainFor(s);
 try{
  chain.equip(true);aimMarkAt(s,{x:0,y:4,z:10});
  hold(s,chain,[],.25);chain.release('test');
  for(let i=0;i<60&&!chain.flying;i++)frame(s,chain);assert.ok(chain.flying);
  assert.equal(chain.press('test'),true,'pressed again in flight and kept');
  let i=0;for(;i<200&&!chain.hanging;i++)frame(s,chain);
  assert.ok(chain.hanging,'hanging on arrival');assert.equal(chain.phase,'hang');
  const height=s.controller.jump.height;assert.ok(height>2,'up the face: '+height.toFixed(2));
  for(let k=0;k<60;k++)frame(s,chain);
  assert.ok(Math.abs(s.controller.jump.height-height)<1e-6,'no gravity while hanging');
  assert.ok(chain.visual.shownLinks>0,'the chain holds');assert.equal(chain.aiming,true,'the crosshair is up');
  // Let go aimed at the sky: the new chain misses, the hang lets go, he falls.
  const cooldown=chain.cooldown;aimMarkAt(s,{x:0,y:30,z:15},new Vector3(0,height+1.6,9));
  assert.equal(chain.release('test'),true,'a throw from the air needs no cooldown');assert.equal(chain.cooldown,cooldown,'and starts none');
  for(let k=0;k<12;k++)frame(s,chain);
  assert.ok(s.controller.jump.height<height,'the miss lets him fall: '+s.controller.jump.height.toFixed(3));
  run(s,chain,[],4);assert.equal(s.controller.jump.airborne,false);
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('a hook stays on past the controller safety timer and a short press drops it for free',()=>{
 const s=stage({terrain:cliff,obstacles:cliffWall()}),{chain}=chainFor(s);
 try{
  chain.equip(true);aimMarkAt(s,{x:0,y:4,z:10});chain.press('test');for(let t=0;t<.25;t+=DT)frame(s,chain);
  chain.release('test');
  for(let i=0;i<200&&!chain.hanging;i++)frame(s,chain);assert.ok(chain.hanging);
  for(let t=0;t<15;t+=DT)frame(s,chain);
  assert.ok(chain.hanging);const stamina=s.controller.stamina;
  assert.ok(chain.tap());assert.equal(s.controller.stamina,stamina);
  assert.equal(chain.hanging,false,'a tap lets go');assert.equal(s.controller.jump.carried,false);
  chain.cancel('test');run(s,chain,[],4);chain.dispose();
 }finally{s.engine.dispose();}
});

test('in flight a press throws again at once along the view: the new chain takes hold, the old lets go; three per flight',()=>{
 const s=stage({terrain:cliff,obstacles:cliffWall()}),{chain}=chainFor(s);
 try{
  chain.equip(true);aimMarkAt(s,{x:0,y:4,z:10});hold(s,chain,[],.25);chain.release('test');
  for(let i=0;i<90&&!chain.flying;i++)frame(s,chain);assert.ok(chain.flying,'flying to the first point');
  const first=chain.lines.findIndex(line=>line.phase==='pull');
  // Tap in flight toward a point to the right on the same face.
  aimAt(s,{x:5,y:4.5,z:10},new Vector3(s.player.position.x,s.player.position.y+s.controller.jump.height+1.6,s.player.position.z));
  chain.press('test');chain.drag(12,0);assert.equal(chain.release('test'),true,'a deliberate aimed replacement');
  for(let i=0;i<6;i++)frame(s,chain);
  assert.ok(chain.lines.some(line=>line.phase!=='idle'),'the new throw is active');
  for(let i=0;i<20&&chain.lines[first].phase!=='back'&&chain.lines[first].phase!=='idle';i++)frame(s,chain);
  assert.ok(['back','idle'].includes(chain.lines[first].phase),'the first lets go when the second takes hold');
  for(let i=0;i<180&&(chain.flying||chain.lines.some(line=>line.phase==='bite'||line.phase==='out'||line.phase==='throw'));i++)frame(s,chain);
  assert.ok(s.player.position.x>3,'carried on to the second point: '+s.player.position.x.toFixed(2));
  assert.equal(chain.airChainsLeft,CHAIN_RULES.airChains-1);
  // Two more, then the air chains are spent until the feet touch the ground.
  for(let k=0;k<2;k++){aimAt(s,{x:-3+k*2,y:4.5,z:10},new Vector3(s.player.position.x,s.player.position.y+s.controller.jump.height+1.6,s.player.position.z));chain.press('test');chain.drag(12,0);assert.equal(chain.release('test'),true,'air throw '+(k+2));for(let i=0;i<10;i++)frame(s,chain);}
  assert.equal(chain.airChainsLeft,0);
  const before=s.controller.action?.id;chain.press('test');chain.drag(12,0);assert.equal(chain.release('test'),false,'a fourth throw is refused');assert.equal(s.controller.action?.id,before);
  run(s,chain,[],2,()=>chain.hanging||(!chain.engaged&&!s.controller.jump.airborne));
  if(chain.hanging)chain.tap();
  run(s,chain,[],6,()=>chain.phase==='idle'&&!s.controller.jump.airborne);
  for(let i=0;i<5;i++)frame(s,chain);
  assert.equal(chain.airChainsLeft,CHAIN_RULES.airChains,'landing gives them back');
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('a miss: the chain flies 30 m from the hand along the view, its head falls, then it comes back; the warrior stays',()=>{
 const s=stage(),{chain}=chainFor(s);
 try{
  chain.equip(true);aimMarkAt(s,{x:0,y:12,z:20});hold(s,chain,[],.25);chain.release('test');
  assert.equal(chain.target.kind,'miss');
  const hand=handAt(s);let far=0,dropped=null,headY=[];
  for(let i=0;i<240&&!(i>20&&chain.phase==='idle');i++){
   frame(s,chain);const line=chain.lines.find(l=>l.phase!=='idle');if(!line)continue;
   if(line.phase==='out'||line.phase==='drop'&&dropped===null)far=Math.max(far,Math.hypot(line.head.x-hand.x,line.head.y-hand.y,line.head.z-hand.z));
   if(line.phase==='drop'){dropped??=line.head.y;headY.push(line.head.y);}
  }
  assert.ok(Math.abs(far-30)<.6,'30 m out: '+far.toFixed(2));
  assert.ok(headY.length>10&&headY.at(-1)<dropped-.5,'then its head falls: '+[dropped,headY.at(-1)].map(v=>v?.toFixed(2)));
  assert.equal(chain.phase,'idle');assert.ok(flatDistance(s.player.position,{x:0,z:0})<1e-6,'no movement');
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('cooldown and stamina: one throw from the ground per 3.5 s, 15 stamina each; too tired and nothing is thrown',()=>{
 const s=stage(),{chain}=chainFor(s);
 try{
  chain.equip(true);const before=s.controller.stamina;
  assert.equal(chain.tap(),true);assert.equal(before-s.controller.stamina,V2_STAMINA_COST.chainThrow);assert.equal(V2_STAMINA_COST.chainThrow,CHAIN_RULES.stamina);
  run(s,chain,[],3);assert.equal(chain.phase,'idle','a miss comes back');
  assert.ok(chain.cooldown>0&&chain.cooldownRatio>0);assert.equal(chain.press(),false,'still cooling');
  for(let t=0;t<CHAIN_RULES.cooldown;t+=DT)frame(s,chain);
  assert.equal(chain.cooldown,0);
  s.controller.stamina=10;const rejected=s.controller.staminaRejectSerial;
  assert.equal(chain.tap(),false,'not enough stamina');assert.equal(s.controller.staminaRejectSerial,rejected+1,'the stamina warning shows');assert.equal(chain.cooldown,0,'no cooldown for a throw that did not happen');
  s.controller.stamina=100;assert.equal(chain.tap(),true);
  // Hit during the throw: the throw is gone, the chain comes back, nothing stays held.
  s.controller.hit(.3,{force:true});run(s,chain,[],2);assert.equal(chain.phase,'idle');
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('the shader is prepared on equip; throwing, wrapping and flying compile nothing new; two draws at most, none at rest',async()=>{
 const s=stage(),foe=foeAt(s,{kind:'fox',z:6});
 const {chain}=chainFor(s,{foes:[foe],prepare:meshes=>{for(const mesh of meshes)mesh.material.isReady(mesh,true);return Promise.resolve();}});
 try{
  chain.equip(true);await chain.visual.preparation;
  assert.equal(chain.visual.ready,true,'ready before any throw');
  frame(s,chain,[foe]);
  const effects=()=>Object.keys(s.engine._compiledEffects??{}).length,before=effects();
  chain.tap();let most=0,draws=0;
  const v=chain.visual;
  for(let i=0;i<300&&!(i>20&&chain.phase==='idle');i++){
   frame(s,chain,[foe]);most=Math.max(most,v.shownLinks);
   draws=Math.max(draws,Number(v.chain.isEnabled(false))+Number(v.wrap.isEnabled(false)));
  }
  releaseFoe(s,chain,foe);aimMarkAt(s,{x:6,y:0,z:9});hold(s,chain,[foe],.25);chain.release('test');run(s,chain,[foe],4);
  assert.equal(effects(),before,'no program built at first use');
  assert.ok(most>0&&most<=CHAIN_RULES.links*2,'bounded links: '+most);assert.equal(draws,2,'chain and rings: two draws');
  assert.ok(chain.tap());run(s,chain,[foe],1);
  assert.equal(v.chain.isEnabled(false),false,'hidden at rest');assert.equal(v.wrap.isEnabled(false),false);
  const visual=createChainVisual(s.scene,{prepare:()=>Promise.resolve(),links:8});
  assert.equal(visual.draw({x:0,y:1,z:0},{x:0,y:1,z:100}),8,'a long line is capped at its share of the buffer');
  assert.equal(visual.draw({x:0,y:1,z:0},{x:0,y:1,z:2.95*LINK_PITCH}),3);
  visual.begin();const count=visual.line({x:0,y:1,z:0},{x:0,y:1,z:10},2);const sagged=link(visual.matrices,Math.floor(count/2));visual.end(1);
  assert.ok(sagged.y<0,'the sag lowers the middle: '+sagged.y.toFixed(2));visual.dispose();
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('the links read on a phone: tube and width in pixels at the default camera distance',()=>{
 // Default play camera: vertical fov 0.65, radius 4.8 (landscape) / 6.5 (portrait); a chain 7 m out
 // is seen at about 10 m. 390 CSS px is a phone's short side.
 const ppm=(height,distance)=>height/(2*distance*Math.tan(.65/2));
 const tube=2*LINK.tube,width=2*(LINK.radius+LINK.tube);
 assert.ok(tube*ppm(390,8)>=3,'tube at 8 m on a 390 px tall view: '+(tube*ppm(390,8)).toFixed(2)+' px');
 assert.ok(width*ppm(390,10)>=8,'a link at 10 m: '+(width*ppm(390,10)).toFixed(2)+' px');
});

test('create and dispose four times: scene meshes, materials, textures, geometries, nodes and observers unchanged',async()=>{
 const s=stage(),foe=foeAt(s,{kind:'fox',z:6});
 try{
  const count=()=>[s.scene.meshes.length,s.scene.materials.length,s.scene.textures.length,s.scene.geometries.length,s.scene.transformNodes.length,s.scene.onDisposeObservable.observers.length,s.scene.onBeforeRenderObservable.observers.length,s.scene.onAfterAnimationsObservable.observers.length];
  const before=count();const refs=[];
  for(let round=0;round<4;round++){
   const {chain}=chainFor(s,{foes:[foe]});chain.equip(true);refs.push(new WeakRef(chain.visual.chain));
   chain.tap();for(let i=0;i<40;i++)frame(s,chain,[foe]);
   assert.ok(foe.externalHold>0,'mid-throw the foe is held');assert.ok(chain.visual.shownRingLinks>0,'and wrapped');
   if(round%2)chain.equip(false);chain.dispose();
   assert.equal(foe.externalHold,0,'disposing lets the foe go');assert.ok(s.shield.isEnabled(false),'and gives the shield back');
   assert.equal(s.controller.jump.carried,false,'nothing carries the warrior');
   foe.actor.position.set(0,0,6);s.player.position.set(0,0,0);s.controller.cancelAttack();s.controller.jump.reset();
  }
  await tick();assert.deepEqual(count(),before,'Babylon removes an observer on the next task');
  for(const ref of refs)assert.ok(ref.deref()?.isDisposed?.()!==false);
 }finally{s.engine.dispose();}
});

test('a tree or rock ahead is found from the sword-strike placement records',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const trunk=MeshBuilder.CreateBox('oak',{width:.8,depth:.8,height:4},scene);trunk.position.set(0,2,6);trunk.computeWorldMatrix(true);
  const bush=MeshBuilder.CreateBox('bush',{size:1},scene);bush.position.set(0,.5,3);bush.computeWorldMatrix(true);
  const record=(mesh,kind,asset,min,max)=>({meshes:[mesh],min,max,root:{isEnabled:()=>true},placement:{kind,asset}});
  const oak=record(trunk,'tree','oak',{x:-.4,y:0,z:5.6},{x:.4,y:4,z:6.4}),shrub=record(bush,'shrub','bush',{x:-.5,y:0,z:2.5},{x:.5,y:1,z:3.5});
  const world={villageVisibility:{cells:new Map([['a',{min:{x:-1,z:2},max:{x:1,z:7},records:[shrub,oak]}]])}};
  const hook=findSceneryHook(world,{x:0,y:0,z:0},0,1,{range:12});
  assert.equal(hook.material,'tree','a shrub is not a hook; the tree behind it is');assert.equal(hook.record,oak);
  assert.ok(Math.abs(hook.point.z-5.6)<.02&&Math.abs(hook.point.y-1.1)<.02,'the trunk surface at chest height '+JSON.stringify(hook.point));
  assert.equal(findSceneryHook(world,{x:0,y:0,z:0},1,0,{range:12}),null,'nothing to the right');
  assert.equal(findSceneryHook(world,{x:0,y:0,z:0},0,1,{range:4}),null,'out of reach');
 }finally{engine.dispose();}
});

test('a bound foe deals no damage, keeps still in the battle loop, and every brain resumes by itself',()=>{
 const s=stage();
 try{
  // Damage: blows and missiles land on nothing while held.
  const foe=foeAt(s,{z:1.5});foe.player=s.player;const hp=foe.playerHp;
  assert.equal(foe.holdExternally(1.2),true);
  assert.equal(foe.receiveBossHit({damage:60,bodyContact:true}),false);foe.hitPlayer(60,foe.actor.position);
  assert.equal(foe.playerHp,hp,'no damage while held');
  foe.releaseExternalHold();
  // The battle loop counts the hold down and keeps the foe where the holder put it.
  class Walker extends BossEncounter{update(){this.actor.position.x+=.5;}}
  const battle=new BossBattle({scene:s.scene,terrain:flat,navigation:null},()=>{});
  const walker=new Walker(battle.world,()=>{});walker.active=true;walker.brain=new BossBrain(clips);walker.actor=new TransformNode('walker',s.scene);
  walker.warningRing={update(){}};walker.motionSpec=()=>null;walker.attackRange=()=>1;
  battle.active=true;battle.encounters=[walker];
  walker.holdExternally(.3);
  for(let i=0;i<6;i++)battle.update(.04,s.player);
  assert.equal(walker.actor.position.x,0,'rooted while held');assert.ok(walker.externalHold>0);
  for(let i=0;i<4;i++)battle.update(.04,s.player);
  assert.equal(walker.externalHold,0,'the hold ran out by itself');assert.ok(walker.actor.position.x>0,'and it walks again');
  // Each kind of brain: no attack while held, its attack in progress is cancelled, it attacks again after.
  const brains={
   bear:()=>{const b=new BossBrain(clips);b.start('Right_Jab_from_Guard','attack');return b;},
   wolf:()=>{const b=new WolfBrain(clips);b.start('Wolf_Lunge','attack');b.mode='attack';return b;},
   goblin:()=>{const b=new GoblinBrain(clips,()=>.5);b.evadeCooldown=b.tauntCooldown=99;b.start('Right_Jab_from_Guard','attack');return b;},
   'goblin-warrior':()=>{const b=new ChapterEnemyBrain(CHAPTER_COMBAT['goblin-warrior'],clips,'goblin-warrior');b.engaged=b.hasSight=true;b.change('attack','attack');return b;},
  };
  for(const [kind,make] of Object.entries(brains)){
   const held=foeAt(s,{kind,z:1.2,brain:make()});
   assert.equal(held.holdExternally(1.2),true,kind);
   let events=0,moving=0;
   for(let t=0;t<1.2-1e-6;t+=DT){held.stepExternalHold(DT);const r=held.brain.update(DT,1.2,true);events+=r.events.length;moving+=r.speed>0?1:0;}
   assert.equal(events,0,kind+': no attack while held');assert.equal(moving,0,kind+': no step while held');
   held.stepExternalHold(DT);assert.equal(held.externalHold,0,kind+': released');
   let resumed=false;for(let t=0;t<6&&!resumed;t+=DT){const r=held.brain.update(DT,kind==='wolf'?2.2:1.2,true);if(r.events.length||r.speed>0)resumed=true;}
   assert.ok(resumed,kind+': its brain acts again on its own');
  }
 }finally{s.engine.dispose();}
});

test('the throw starts from any state the warrior controls, never knocked down, captured or dead',()=>{
 const c=new WarriorV2Controller({durations});
 c.attack();assert.equal(c.action.state,'slash');assert.ok(c.chainThrow(),'it interrupts a swing');assert.equal(c.action.state,'chainThrow');
 c.releaseChain();for(let i=0;i<60;i++)c.update(DT,{x:0,y:0});assert.equal(c.action,null,'let go: the throw ends');
 const down=new WarriorV2Controller({durations});down.knockdown();assert.equal(down.chainThrow(),false);
 const caught=new WarriorV2Controller({durations});caught.capture();assert.equal(caught.chainThrow(),false);
 const dead=new WarriorV2Controller({durations});dead.dead=true;assert.equal(dead.chainThrow(),false);
 const held=new WarriorV2Controller({durations});held.chainThrow();held.attack();held.releaseChain();
 let swung=false;for(let i=0;i<60&&!swung;i++)swung=held.update(DT,{x:0,y:0}).state==='slash';
 assert.ok(swung,'an attack pressed during the chain follows at once');
});

test('the item: smith stock and recipe, one picture, no tempering, and old saves load unchanged',()=>{
 setPack('ko',ko);
 assert.equal(TOWN_ITEMS['light-chain'].slot,'shield');assert.equal(Object.keys(TOWN_ITEMS).filter(id=>!TOWN_ITEMS[id].icon).at(-1),'light-chain','last with a picture of its own: the pictures follow the catalog order');
 assert.equal(itemName('light-chain'),'빛의 사슬');assert.equal(itemTier('light-chain'),3);
 assert.equal(STOCK.smith['light-chain'],120);assert.deepEqual(RECIPES.smith['light-chain'],{gold:25,inputs:{'iron-scrap':3,'wolf-bone':2,'rune-shard':1}});
 const old={bag:{'field-sword':1,'field-shield':1,potion:2},equipped:{sword:'field-sword',shield:'field-shield',armor:null}};
 const town=normalizeTown(old);assert.equal(town.equipped.shield,null,'0.4 puts an old shield into the bag');assert.equal(town.bag['field-shield'],1);assert.equal(town.bag['light-chain'],undefined);
 assert.equal(normalizeTown({bag:{...old.bag,'light-chain':1},equipped:{...old.equipped,shield:'light-chain'}}).equipped.shield,'light-chain');
 let saved=null;const wallet={balance:400,town:old,credits:{},tradeTown(delta,next){if(this.balance+delta<0)return false;this.balance+=delta;saved=next;this.town=next;return true;}};
 const economy=createTownEconomy(wallet,{},{random:()=>.9});
 assert.equal(economy.buy('smith','light-chain'),true);assert.equal(wallet.balance,280);
 assert.equal(economy.equip('light-chain'),true);assert.equal(saved.equipped.shield,'light-chain');
 assert.equal(economy.defense,0,'the chain guards nothing');assert.equal(economy.canForge('light-chain'),false,'nothing to temper');
 assert.equal(economy.equip('field-shield'),true);assert.equal(economy.defense,TOWN_ITEMS['field-shield'].defense);
 economy.grant('iron-scrap',3);economy.grant('wolf-bone',2);economy.grant('rune-shard',1);
 const gold=wallet.balance;assert.equal(economy.craft('smith','light-chain'),true);assert.equal(wallet.balance,gold-25);assert.equal(economy.state.bag['light-chain'],2);
});

test('the held shield button reports its finger\'s moves to the chain aim; a still press is a press and a release',()=>{
 class Surface{
  constructor(){this.l=new Map();this.captured=new Set();this.disabled=false;}
  addEventListener(type,fn,options={}){if(!this.l.has(type))this.l.set(type,[]);this.l.get(type).push(fn);options.signal?.addEventListener('abort',()=>this.l.set(type,this.l.get(type).filter(f=>f!==fn)),{once:true});}
  emit(type,props={}){const event={type,button:0,preventDefault(){},...props};for(const fn of this.l.get(type)??[])fn(event);}
  setPointerCapture(id){this.captured.add(id);}hasPointerCapture(id){return this.captured.has(id);}releasePointerCapture(id){this.captured.delete(id);}
 }
 const button=new Surface(),win=new Surface(),held=[],moves=[];
 const binding=bindShieldHoldButton(button,{setHeld:(on,source)=>{held.push([on,source]);return true;},cancel:()=>{},tap:()=>{},drag:(dx,dy,source)=>moves.push([dx,dy,source]),now:()=>0,windowTarget:win});
 button.emit('pointerdown',{pointerId:4,pointerType:'touch',clientX:100,clientY:200});
 win.emit('pointermove',{pointerId:4,clientX:100,clientY:200});
 assert.deepEqual(moves,[],'no move, no drag');
 win.emit('pointermove',{pointerId:4,clientX:112,clientY:195});win.emit('pointermove',{pointerId:9,clientX:0,clientY:0});
 assert.deepEqual(moves,[[12,-5,'button:4']],'only the finger that holds the button');
 button.emit('pointerup',{pointerId:4});win.emit('pointermove',{pointerId:4,clientX:150,clientY:150});
 assert.equal(moves.length,1,'released: no more');assert.deepEqual(held,[[true,'button:4'],[false,'button:4']]);
 binding.dispose();
 // Without a drag callback (0.2) nothing listens to moves.
 const plain=new Surface(),plainWin=new Surface();bindShieldHoldButton(plain,{setHeld:()=>true,cancel:()=>{},tap:()=>{},windowTarget:plainWin});
 assert.equal(plainWin.l.has('pointermove'),false);
});

test('a map released on the same task as the chain drops its last added mesh',{skip:typeof globalThis.gc!=='function'&&'run with node --expose-gc'},async()=>{
 const s=stage();
 try{
  const refs=(()=>{
   const observer=s.scene.onNewMeshAddedObservable.add(()=>{}),{chain}=chainFor(s);
   chain.equip(true);const refs=[new WeakRef(chain.visual.wrap),new WeakRef(chain.visual.material)];
   chain.dispose();s.scene.onNewMeshAddedObservable.remove(observer);
   return refs;
  })();
  for(let i=0;i<3;i++){await tick();globalThis.gc();}
  assert.equal(refs.some(ref=>!!ref.deref()),false,'ring and its shader material released with the map');
 }finally{s.engine.dispose();}
});

test('a throw interrupted in the wind-up releases a removed target',{skip:typeof globalThis.gc!=='function'&&'run with node --expose-gc'},async()=>{
 const s=stage(),foes=[],{chain}=chainFor(s,{foes});
 try{
  const ref=(()=>{
   const foe=foeAt(s,{z:6});foes.push(foe);chain.equip(true);chain.tap();
   s.controller.knockdown();frame(s,chain,foes);assert.equal(chain.phase,'idle');
   foes.length=0;foe.actor.dispose();return new WeakRef(foe);
  })();
  for(let i=0;i<3;i++){await tick();globalThis.gc();}
  assert.equal(ref.deref()===undefined,true);
 }finally{chain.dispose();s.engine.dispose();}
});

test('a cancelled aim releases a removed foe while the chain is still equipped',{skip:typeof globalThis.gc!=='function'&&'run with node --expose-gc'},async()=>{
 const s=stage(),foes=[],{chain}=chainFor(s,{foes});
 try{
  const ref=(()=>{
   const foe=foeAt(s,{z:5});foes.push(foe);chain.equip(true);
   aimMarkAt(s,{x:0,y:foeHoldHeight(foe),z:5});hold(s,chain,foes,.3);
   assert.equal(chain.aimHook,'foe');chain.cancel();foes.length=0;foe.actor.dispose();
   return new WeakRef(foe);
  })();
  for(let i=0;i<3;i++){await tick();globalThis.gc();}
  assert.equal(ref.deref()===undefined,true);
 }finally{chain.dispose();s.engine.dispose();}
});

test('the aim scratch outlives maps but keeps none of their objects: a struck placement record is collectable',{skip:typeof globalThis.gc!=='function'&&'run with node --expose-gc'},async()=>{
 const s=stage();let ref;
 try{
  (()=>{
   const wall=MeshBuilder.CreateBox('wall',{width:4,height:4,depth:.5},s.scene);wall.position.set(0,2,6);wall.computeWorldMatrix(true);
   const record={meshes:[wall],min:{x:-2,y:0,z:5.75},max:{x:2,y:4,z:6.25},root:{isEnabled:()=>true},placement:{kind:'building',asset:'house-1'}};
   s.world.villageVisibility={cells:new Map([['a',{min:{x:-3,z:3},max:{x:3,z:8},records:[record]}]])};
   const {chain}=chainFor(s);chain.equip(true);aimMarkAt(s,{x:0,y:2,z:6});
   chain.press('test');for(let t=0;t<.3;t+=DT)frame(s,chain);assert.equal(chain.aimHook,'hook','the crosshair sees the wall');
   chain.release('test');assert.equal(chain.target.kind,'hook');assert.ok(Math.abs(chain.target.point.z-5.75)<.02,'its face');
   run(s,chain,[],4);chain.dispose();
   ref=new WeakRef(record);s.world.villageVisibility=null;wall.dispose();
  })();
  for(let i=0;i<3;i++){await tick();globalThis.gc();}
  assert.equal(ref.deref(),undefined,'nothing keeps the record');
 }finally{s.engine.dispose();}
});

test('held F and a dragging touch can aim, then throw, without losing run speed or the sprint cost',()=>{
 for(const source of ['keyboard','button:7']){
  const s=stage(),{chain}=chainFor(s);
  try{
   chain.equip(true);s.controller.setSprintHeld(true);
   const step=()=>{
    chain.update(DT);const r=s.controller.update(DT,{x:1,y:0});
    const distance=r.speed*r.movementDt;
    s.player.position.x+=distance;s.controller.commitSprintMovement(distance,distance);return r;
   };
   const normal=step();assert.ok(normal.moving&&s.controller.sprinting);
   assert.ok(chain.press(source));if(source!=='keyboard')chain.drag(12,0);
   for(let i=0;i<16;i++)assert.equal(step().speed,normal.speed);
   assert.ok(chain.aiming);const at=s.player.position.x,stamina=s.controller.stamina;
   assert.ok(chain.release(source));let out=false;
   for(let i=0;i<22;i++){const r=step();assert.ok(r.moving&&r.runClipTime!=null);assert.equal(r.speed,normal.speed);out||=chain.lines.some(l=>l.phase==='out');}
   assert.ok(out);assert.ok(s.player.position.x-at>normal.speed*.3);assert.ok(stamina-s.controller.stamina>CHAIN_RULES.stamina);
  }finally{chain.dispose();s.engine.dispose();}
 }
});

test('the fired ray projects to the HUD crosshair above the head at both phone and desktop aspect ratios',()=>{
 for(const [width,height] of [[844,390],[1280,720]]){
  const s=stage();s.engine.setSize(width,height);
  const head=new TransformNode('head',s.scene);head.parent=s.player;head.position.y=1.75;
  const {chain}=chainFor(s,{getHead:()=>head});
  try{
   chain.equip(true);chain.press();chain.drag(20,0);
   const y=chain.aimScreenY,o=new Vector3(),d=new Vector3();
   assert.ok(y<.5);cameraRay(s.camera,o,d,y);
   const v=s.camera.getViewMatrix(),p=s.camera.getProjectionMatrix();
   const projectY=point=>{const view=Vector3.TransformCoordinates(point,v);return .5-.5*Vector3.TransformCoordinates(view,p).y;};
   assert.ok(projectY(head.getAbsolutePosition())>y+.045);
   assert.ok(chain.release());assert.ok(Math.abs(projectY(chain.target.point)-y)<.005);
  }finally{chain.dispose();s.engine.dispose();}
 }
});
