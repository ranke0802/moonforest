// The Chain of Light (빛의 사슬): equipment in the shield slot whose shield button throws a chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,TransformNode,Mesh,MeshBuilder,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {createLightChain,pickChainTarget,planPull,createChainVisual,LINK_PITCH} from '../src/v03/light-chain.js';
import {createChainHud} from '../src/v03/chain-hud.js';
import {CHAIN_RULES,CHAIN_WEIGHTS,chainKind,foeWeight,foeBind,playerWeight,pullMover} from '../src/v03/data/light-chain.js';
import {WarriorV2Controller,V2_STAMINA_COST} from '../src/warrior-v2.js';
import {BossEncounter} from '../src/boss-encounter.js';
import {BossBattle} from '../src/boss-battle.js';
import {BossBrain} from '../src/boss-spec.js';
import {WolfBrain} from '../src/wolf-spec.js';
import {GoblinBrain} from '../src/goblin-spec.js';
import {ChapterEnemyBrain,CHAPTER_COMBAT} from '../src/v03/chapter-enemy-brain.js';
import {ArenaNavigation} from '../src/navigation.js';
import {findSceneryHook} from '../src/scenery-strikes.js';
import {TOWN_ITEMS,STOCK,RECIPES,itemName,itemTier} from '../src/v03/town-items.js';
import {createTownEconomy,normalizeTown} from '../src/v03/town-economy.js';
import {setPack,t} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';

const DT=1/60;
// Any clip lasts 1.2 s (the brains and the controller only read durations by name).
const clips=new Proxy({},{get:(_,key)=>typeof key==='string'?1.2:undefined,has:()=>true});
const durations={idle:2,run:1,attack:2,slash:1.5,judgment:2.4,shieldPush:2.3667,dodge:1.2,knockdown:2,getUp:2};
const flat={place(p){p.y=0;},heightAt:()=>0};

function stage({obstacles=[]}={}){
 const engine=new NullEngine(),scene=new Scene(engine);
 const navigation=new ArenaNavigation(obstacles),world={scene,navigation,terrain:flat,mapId:'test'};
 const player=new TransformNode('player',scene);player.metadata={};
 const lift=new TransformNode('rider-saddle-offset',scene);lift.parent=player;player.metadata.saddleOffset=lift;
 const hand=new TransformNode('mixamorig:LeftHand',scene);hand.parent=lift;hand.position.set(.3,1.2,.25);
 const shield=new Mesh('Bunnyguard_Shield',scene);shield.parent=hand;
 const rivet=new Mesh('Shield_Rivet_0_0.007',scene);rivet.parent=hand;
 const controller=new WarriorV2Controller({durations});
 return {engine,scene,world,navigation,player,lift,hand,shield,rivet,controller};
}
function foeAt(s,{kind='gray-wolf',x=0,z=6,radius=.5,brain=new BossBrain(clips)}={}){
 const foe=new BossEncounter(s.world,()=>{});
 foe.kind=kind;foe.radius=radius;foe.active=true;foe.brain=brain;
 foe.actor=new TransformNode('foe-'+kind,s.scene);foe.actor.position.set(x,0,z);
 return foe;
}
function chainFor(s,extra={}){
 const prepared=[];
 const chain=createLightChain({scene:s.scene,battle:{encounters:extra.foes??[]},getWorld:()=>s.world,getPlayer:()=>s.player,getController:()=>s.controller,
  getHand:()=>s.hand,getLift:()=>s.lift,constrainPlayer:previous=>s.navigation.constrain(s.player.position,previous,.34),playerRadius:()=>.34,
  prepare:meshes=>{prepared.push(meshes.map(mesh=>mesh.name));return Promise.resolve();},...extra});
 return {chain,prepared};
}
// One game frame in the order main.js runs it: the warrior, the chain, then the battle's hold step.
function frame(s,chain,foes=[],dt=DT){
 s.controller.update(dt,{x:0,y:0});chain.update(dt);
 for(const foe of foes){const held=foe.externalHold>0;if(held)foe.stepExternalHold(dt);if(held)foe.pinExternalHold();}
}
function run(s,chain,foes=[],seconds=3){for(let i=0;i<seconds/DT;i++){frame(s,chain,foes);if(chain.phase==='idle'&&i>10)break;}}
const flatDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('equipping the chain swaps the shield button: a throw instead of the guard; unequipping restores the shield',async()=>{
 const s=stage();
 try{
  const {chain,prepared}=chainFor(s);
  assert.equal(chain.press(),false,'not worn: the button is the shield');
  assert.equal(s.controller.action,null);
  chain.equip(true);
  assert.equal(s.shield.isEnabled(false),false,'the shield is hidden');assert.equal(s.rivet.isEnabled(false),false,'with its rivets and straps');
  const coil=chain.visual.coil;assert.equal(coil.parent,s.hand,'a small coil on the left hand');assert.ok(coil.isEnabled(false));
  assert.equal(coil.geometry,chain.visual.chain.geometry,'the coil shares the link geometry');assert.equal(coil.material,chain.visual.chain.material,'and its material');
  await chain.visual.preparation;
  assert.deepEqual(prepared,[['v03-light-chain','v03-light-chain-coil']],'the shader is prepared on equip');
  assert.equal(chain.press(),true);assert.equal(s.controller.action.state,'chainThrow');
  assert.equal(s.controller.action.shieldMode,undefined,'no guard, no push');
  // Something shows the shield again (riding, a story pose): it is hidden again on the next frame.
  s.shield.setEnabled(true);frame(s,chain);assert.equal(s.shield.isEnabled(false),false);
  chain.equip(false);
  assert.ok(s.shield.isEnabled(false)&&s.rivet.isEnabled(false),'unequipped: the shield is back');
  assert.equal(chain.visual,null);assert.equal(coil.isDisposed(),true);
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('the shield button shows the chain while it is worn and gets its own labels back',()=>{
 setPack('ko',ko);
 const {document}=parseHTML('<html><body><main id="app"><nav class="action-controls"><button id="guard-button" title="방패 제목" aria-label="방패 밀치기, 길게 누르면 방어 태세"><svg></svg><span>방패 밀치기</span><kbd>F</kbd></button></nav></main></body></html>');
 const root=document.getElementById('app'),button=document.getElementById('guard-button'),hud=createChainHud(root);
 const badge=button.querySelector('.v03-chain-badge');assert.ok(badge?.hidden,'nothing shows while the shield is worn');
 hud.update(true,0,DT);
 assert.equal(button.querySelector('span').textContent,t('item.light-chain'));assert.equal(button.getAttribute('aria-label'),t('chain.buttonAria',{name:t('item.light-chain')}));
 assert.equal(root.dataset.v03Offhand,'chain');assert.equal(badge.hidden,false);assert.equal(hud.inspect().veil,false,'ready: no veil');
 hud.update(true,.5,DT);const veil=badge.querySelector('.v03-chain-cool');
 assert.equal(veil.hidden,false);assert.equal(veil.style.transform,'scaleY(0.5000)','the cooldown is a transform');
 const step=hud.inspect().step;hud.update(true,.499,DT);assert.equal(hud.inspect().step,step,'the same step writes nothing');
 hud.update(false,0,DT);
 assert.equal(button.querySelector('span').textContent,'방패 밀치기');assert.equal(button.title,'방패 제목');assert.equal(button.getAttribute('aria-label'),'방패 밀치기, 길게 누르면 방어 태세');
 assert.equal(root.dataset.v03Offhand,undefined);assert.equal(badge.hidden,true);
 hud.dispose();assert.equal(button.querySelector('.v03-chain-badge'),null);
});

test('targeting order: the locked foe, then the nearest foe in the forward cone, then a tree or rock, else a miss',()=>{
 const foe=(x,z,extra={})=>({kind:'gray-wolf',active:true,radius:.5,brain:{hp:10},actor:{position:{x,y:0,z}},...extra});
 const origin={x:0,y:0,z:0},ahead=foe(0,6),near=foe(.4,3),side=foe(7,1),far=foe(0,14),tree={point:{x:0,y:1.1,z:5},material:'tree'};
 const scenery=()=>tree;
 assert.equal(pickChainTarget({origin,yaw:0,lock:side,foes:[ahead,near],findScenery:scenery}).foe,side,'the foe being fought wins, wherever it stands within reach');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[ahead,near,side],findScenery:scenery}).foe,near,'otherwise the nearest foe in the cone');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[ahead,side],findScenery:scenery}).foe,ahead,'a foe off to the side is not in the cone');
 assert.equal(pickChainTarget({origin,yaw:Math.PI/2,foes:[ahead,side],findScenery:scenery}).foe,side,'turning toward it does');
 assert.equal(pickChainTarget({origin,yaw:0,lock:far,foes:[far],findScenery:scenery}).kind,'scenery','beyond 12 m nothing is taken, not even the lock: the tree');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[ahead],sight:()=>false,findScenery:scenery}).kind,'scenery','a foe behind a wall is not taken');
 assert.equal(pickChainTarget({origin,yaw:0,foes:[foe(0,4,{kind:'elena',engaged:false}),foe(0,5,{brain:{hp:0}})],findScenery:scenery}).kind,'scenery','dormant Elena and the dead are not taken');
 const miss=pickChainTarget({origin,yaw:0,foes:[]});
 assert.equal(miss.kind,'miss');assert.ok(Math.abs(miss.point.z-CHAIN_RULES.range)<1e-9&&Math.abs(miss.point.x)<1e-9,'a miss flies the full length ahead');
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

test('weights: a lighter foe comes to ~1.6 m, a heavier one pulls the warrior to ~1.4 m, close weights meet',()=>{
 const me=playerWeight('leather-coat');assert.equal(me,82);
 assert.equal(pullMover(me,CHAIN_WEIGHTS.fox.weight),'foe');assert.equal(pullMover(me,CHAIN_WEIGHTS['gray-wolf'].weight),'foe');
 assert.equal(pullMover(me,CHAIN_WEIGHTS.zombie.weight),'meet');assert.equal(pullMover(me,CHAIN_WEIGHTS.wolf.weight),'meet');
 assert.equal(pullMover(me,CHAIN_WEIGHTS.boar.weight),'player');assert.equal(pullMover(me,CHAIN_WEIGHTS.bear.weight),'player');
 assert.equal(pullMover(playerWeight('guard-armor'),CHAIN_WEIGHTS.zombie.weight),'foe','heavier armour pulls a zombie in');
 assert.equal(chainKind({kind:'wolf',summonKind:'gray-wolf'}),'gray-wolf');assert.equal(chainKind({kind:'wolf',actorDefinitionId:'fox.r1'}),'fox');
 assert.equal(chainKind({kind:'wolf',summonKind:'gray-wolf',chainKind:'corrupted-wolf'}),'corrupted-wolf');assert.equal(chainKind({kind:'elena',phase:2}),'mourning-elena');
 assert.equal(foeBind({kind:'elena'}),0,'Elena is not bound');assert.ok(foeBind({kind:'hobgoblin-boss'})<foeBind({kind:'zombie'}),'bosses are bound shorter');
 for(const [kind,mover,end] of [['fox','foe',1.6],['bear','player',1.4],['zombie','meet',1.5]]){
  const s=stage(),foe=foeAt(s,{kind,z:7}),{chain}=chainFor(s,{foes:[foe],armor:()=>'leather-coat'});
  try{
   chain.equip(true);assert.equal(chain.press(),true,kind);
   let seen=null;for(let i=0;i<240;i++){frame(s,chain,[foe]);seen??=chain.inspect().mover;if(chain.phase==='idle')break;}
   assert.equal(seen,mover,kind+' mover');
   const gap=flatDistance(s.player.position,foe.actor.position);
   assert.ok(Math.abs(gap-end)<.06,`${kind} ends ${end} m apart (${gap.toFixed(3)})`);
   if(mover==='foe')assert.ok(flatDistance(s.player.position,{x:0,z:0})<.01,'the player stays');
   if(mover==='player')assert.ok(flatDistance(foe.actor.position,{x:0,z:7})<.01,'the foe stays');
   if(mover==='meet')assert.ok(Math.abs((s.player.position.z+foe.actor.position.z)/2-3.5)<.05,'they meet in the middle');
   assert.equal(s.controller.action,null,'control returns after the pull');
   assert.ok(foe.externalHold>0,'the foe stays bound a short beat after the pull');
   chain.dispose();
  }finally{s.engine.dispose();}
 }
 const plan=planPull({player:{x:0,z:0},foe:{x:0,z:5},playerRadius:.34,foeRadius:1.4,playerWeight:82,foeWeight:320});
 assert.ok(Math.abs(plan.playerTo.z-(5-(.34+1.4+.15)))<1e-9,'never inside a big body');
});

test('a tree or rock: the warrior flies to the hooked point, stops 0.8 m before it on a short arc, then has control',()=>{
 const s=stage(),{chain}=chainFor(s,{findScenery:()=>({point:{x:0,y:1.1,z:8},material:'stone'})});
 try{
  chain.equip(true);chain.press();let lifted=0;
  for(let i=0;i<240&&chain.phase!=='idle';i++){frame(s,chain);lifted=Math.max(lifted,s.lift.position.y);}
  assert.ok(Math.abs(s.player.position.z-(8-CHAIN_RULES.hookStop))<.03,'lands before the rock: '+s.player.position.z.toFixed(3));
  assert.ok(lifted>.2&&lifted<=CHAIN_RULES.hookArc+1e-9,'a short arc');assert.equal(s.lift.position.y,0,'and back on the ground');
  assert.equal(s.controller.action,null);
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('navigation blocks the pull path: nobody ends inside a tree, rock or wall',()=>{
 // A low rock: the chain flies over it (sight ignores obstacles under 1 m), bodies cannot pass it.
 for(const [kind,mover] of [['fox','foe'],['bear','player'],['zombie','meet']]){
  const rock={id:'rock',x:0,z:4,radius:.9,height:.6};
  const s=stage({obstacles:[rock]}),foe=foeAt(s,{kind,z:8}),{chain}=chainFor(s,{foes:[foe]});
  try{
   chain.equip(true);assert.equal(chain.press(),true);run(s,chain,[foe],4);
   assert.ok(s.navigation.free(s.player.position,.34),kind+': the warrior is outside the rock '+JSON.stringify(s.player.position));
   assert.ok(s.navigation.free(foe.actor.position,foe.radius),kind+': the foe is outside the rock '+JSON.stringify(foe.actor.position));
   if(mover!=='player')assert.ok(foe.actor.position.z>4,'the foe is stopped on its side');
   if(mover!=='foe')assert.ok(s.player.position.z<4,'the warrior is stopped on his side');
   assert.equal(chain.phase,'idle');chain.dispose();
  }finally{s.engine.dispose();}
 }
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

test('cooldown and stamina: one throw per 3.5 s, 15 stamina each; too tired and nothing is thrown',()=>{
 const s=stage(),{chain}=chainFor(s);
 try{
  chain.equip(true);const before=s.controller.stamina;
  assert.equal(chain.press(),true);assert.equal(before-s.controller.stamina,V2_STAMINA_COST.chainThrow);assert.equal(V2_STAMINA_COST.chainThrow,CHAIN_RULES.stamina);
  run(s,chain,[],1.5);assert.equal(chain.phase,'idle','a miss comes back');
  assert.ok(chain.cooldown>0&&chain.cooldownRatio>0);assert.equal(chain.press(),false,'still cooling');
  for(let t=0;t<CHAIN_RULES.cooldown;t+=DT)frame(s,chain);
  assert.equal(chain.cooldown,0);
  s.controller.stamina=10;const rejected=s.controller.staminaRejectSerial;
  assert.equal(chain.press(),false,'not enough stamina');assert.equal(s.controller.staminaRejectSerial,rejected+1,'the stamina warning shows');assert.equal(chain.cooldown,0,'no cooldown for a throw that did not happen');
  s.controller.stamina=100;assert.equal(chain.press(),true);
  // Hit during the throw: the throw is gone, the chain comes back, nothing stays held.
  s.controller.hit(.3,{force:true});run(s,chain,[],1);assert.equal(chain.phase,'idle');
  chain.dispose();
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

test('the shader is prepared on equip, before the first throw; the drawing is one bounded batch',async()=>{
 const s=stage(),foe=foeAt(s,{kind:'fox',z:6});let prepares=0;
 const {chain}=chainFor(s,{foes:[foe],prepare:()=>{prepares++;return Promise.resolve();}});
 try{
  chain.equip(true);await chain.visual.preparation;
  assert.equal(prepares,1);assert.equal(chain.visual.ready,true,'ready before any throw');
  chain.press();let most=0;
  for(let i=0;i<240&&chain.phase!=='idle';i++){frame(s,chain,[foe]);most=Math.max(most,chain.visual.shownLinks);}
  assert.equal(prepares,1,'throwing compiles nothing');assert.ok(most>0&&most<=CHAIN_RULES.links,'bounded links: '+most);
  assert.equal(chain.visual.chain.isEnabled(false),false,'hidden at rest');
  const v=createChainVisual(s.scene,{prepare:()=>Promise.resolve(),links:8});
  assert.equal(v.draw({x:0,y:1,z:0},{x:0,y:1,z:100}),8,'a long chain is capped at the buffer');
  assert.equal(v.draw({x:0,y:1,z:0},{x:0,y:1,z:2.95*LINK_PITCH}),3);v.dispose();
  chain.dispose();
 }finally{s.engine.dispose();}
});

test('create and dispose four times: scene meshes, materials, textures, geometries, nodes and observers unchanged',()=>{
 const s=stage(),foe=foeAt(s,{kind:'fox',z:6});
 try{
  const count=()=>[s.scene.meshes.length,s.scene.materials.length,s.scene.textures.length,s.scene.geometries.length,s.scene.transformNodes.length,s.scene.onDisposeObservable.observers.length,s.scene.onBeforeRenderObservable.observers.length];
  const before=count();const refs=[];
  for(let round=0;round<4;round++){
   const {chain}=chainFor(s,{foes:[foe]});chain.equip(true);refs.push(new WeakRef(chain.visual.chain));
   chain.press();for(let i=0;i<40;i++)frame(s,chain,[foe]);
   assert.ok(foe.externalHold>0,'mid-throw the foe is held');
   if(round%2)chain.equip(false);chain.dispose();
   assert.equal(foe.externalHold,0,'disposing lets the foe go');assert.ok(s.shield.isEnabled(false),'and gives the shield back');
   assert.equal(s.lift.position.y,0);
   foe.actor.position.set(0,0,6);s.player.position.set(0,0,0);s.controller.cancelAttack();
  }
  assert.deepEqual(count(),before);
  for(const ref of refs)assert.ok(ref.deref()?.isDisposed?.()!==false);
 }finally{s.engine.dispose();}
});

test('the item: smith stock and recipe, one picture, no tempering, and old saves load unchanged',()=>{
 setPack('ko',ko);
 assert.equal(TOWN_ITEMS['light-chain'].slot,'shield');assert.equal(Object.keys(TOWN_ITEMS).at(-1),'light-chain','last: the pictures follow the catalog order');
 assert.equal(itemName('light-chain'),'빛의 사슬');assert.equal(itemTier('light-chain'),3);
 assert.equal(STOCK.smith['light-chain'],120);assert.deepEqual(RECIPES.smith['light-chain'],{gold:25,inputs:{'iron-scrap':3,'wolf-bone':2,'rune-shard':1}});
 const old={bag:{'field-sword':1,'field-shield':1,potion:2},equipped:{sword:'field-sword',shield:'field-shield',armor:null}};
 const town=normalizeTown(old);assert.equal(town.equipped.shield,'field-shield');assert.equal(town.bag['light-chain'],undefined);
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
