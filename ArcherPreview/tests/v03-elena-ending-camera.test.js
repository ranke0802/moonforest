// 2026-11-30 (user): after the clear, a wide turn about Mourning Elena that ends low on her left with all
// of her in view while she collapses, and a longer linger before control comes back (ELENA_FIGHT.ending).
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,ArcRotateCamera,Vector3} from '@babylonjs/core';
import {createElenaFight,ELENA_FIGHT} from '../src/v03/elena-fight.js';
import {CaveCameraGuard,caveCameraBlocked,prepareCaveCameraField} from '../src/witch-cave-camera.js';
import {createWitchCaveTerrain} from '../src/witch-cave-terrain.js';
import * as chapter1 from '../src/v03/data/chapter1.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';

const E=ELENA_FIGHT.ending,DT=1/30,CLIP=5.2;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// A stand-in witch: 4.5 m tall with her arms out; over her 5.2 s collapse she sinks to 1.7 m and slumps
// forward. Her death clock runs as BossBattle runs it (not while a story hold owns her); the corpse fade
// would begin 0.65 s after the clip.
function makeWitch(x,z,yaw,floor){
 const f={x:Math.sin(yaw),z:Math.cos(yaw)},l={x:Math.cos(yaw),z:-Math.sin(yaw)};
 const at=(side,up,ahead)=>[x+l.x*side+f.x*ahead,floor+up,z+l.z*side+f.z*ahead];
 return {kind:'elena',phase:2,active:true,engaged:false,brain:{hp:1800,maxHp:1800,idle:'idle'},
  actor:{position:{x,y:floor,z},rotation:{y:yaw}},forward:f,left:l,
  death:{elapsed:0,fadeStart:CLIP+.65},
  animator:{deathDuration:CLIP,time:0,get deathFinished(){return this.time>=CLIP;},transition(){},update(dt){this.time=Math.min(CLIP,this.time+dt);}},
  step(dt){if(this.brain.hp>0)return;this.animator.update(dt);this.death.elapsed+=dt;},
  hurtCapsules(){
   const k=Math.min(1,this.animator.time/CLIP),top=4.5-2.8*k,lean=1.8*k,hand=Math.max(.35,top*.5);
   return [
    {radius:.45,points:[at(0,.5,0),at(0,top-.35,lean)]},
    {radius:.3,points:[at(0,top-.35,lean),at(0,top-.1,lean+.1)]},
    {radius:.25,points:[at(.4,top*.75,lean*.8),at(2.1,hand,.6+1.2*k)]},
    {radius:.25,points:[at(-.4,top*.75,lean*.8),at(-2.1,hand,.6+1.2*k)]},
   ];
  }};
}
// Her real body (no framing pad), from her floor up.
function bodyBox(witch){
 const b={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,y0:witch.actor.position.y,y1:-Infinity};
 for(const c of witch.hurtCapsules())for(const [x,y,z] of c.points){b.x0=Math.min(b.x0,x-c.radius);b.x1=Math.max(b.x1,x+c.radius);b.z0=Math.min(b.z0,z-c.radius);b.z1=Math.max(b.z1,z+c.radius);b.y1=Math.max(b.y1,y+c.radius);}
 return b;
}
// The largest of |x| and |y|/bars over her box corners in the letterboxed view: at most 1 is all of her.
function framing(camera,box){
 const view=camera.getViewMatrix(true),m=view.multiply(camera.getProjectionMatrix(true));let worst=0;
 for(let i=0;i<8;i++){
  const c=new Vector3(i&1?box.x1:box.x0,i&2?box.y1:box.y0,i&4?box.z1:box.z0);
  if(Vector3.TransformCoordinates(c,view).z>=0)return Infinity; // behind the eye (right-handed view looks down -z)
  const p=Vector3.TransformCoordinates(c,m);worst=Math.max(worst,Math.abs(p.x),Math.abs(p.y)/E.bars);
 }
 return worst;
}
const eyeOf=camera=>{const t=camera.target,s=Math.sin(camera.beta);return {x:t.x+camera.radius*Math.cos(camera.alpha)*s,y:t.y+camera.radius*Math.cos(camera.beta),z:t.z+camera.radius*Math.sin(camera.alpha)*s};};
const cameraState=c=>({alpha:c.alpha,beta:c.beta,radius:c.radius,fov:c.fov,target:[c.target.x,c.target.y,c.target.z],upperRadius:c.upperRadiusLimit,lowerRadius:c.lowerRadiusLimit,upperBeta:c.upperBetaLimit,lowerBeta:c.lowerBetaLimit});

function rig({reduced=false,terrain=null,at={x:29,z:-27.5},hero={x:29,z:-22.5}}={}){
 const {document}=parseHTML('<html><body></body></html>');
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const floor=terrain?terrain.heightAt(at.x,at.z):0,heroFloor=terrain?terrain.heightAt(hero.x,hero.z):0;
 // She faces the hero; the game camera is behind him at its default zoom (radius at its upper limit).
 const witch=makeWitch(at.x,at.z,Math.atan2(hero.x-at.x,hero.z-at.z),floor);
 const camera=new ArcRotateCamera('game',Math.atan2(hero.z-at.z,hero.x-at.x),1.18,7,new Vector3(hero.x,heroFloor+1.4,hero.z),scene);
 camera.fov=.65;camera.lowerRadiusLimit=.8;camera.upperRadiusLimit=7;camera.lowerBetaLimit=.25;camera.upperBetaLimit=1.78;
 const before=cameraState(camera),suspended=[],ended=[],played=[];let clock=0;
 const battle={encounters:[witch],combat:{invulnerable:0},residentPhase:2,combatCount:0,
  activateResident(player,options){const saint={kind:'elena',phase:1,active:true,brain:{hp:1200,maxHp:1200,idle:'idle',durations:{Knock_Down:2}},actor:{position:{x:options.home.x,y:floor,z:options.home.z}},animator:{transition(){},update(){}}};
   for(const f of this.encounters)f.active=false;this.encounters.splice(0,this.encounters.length,saint);this.residentPhase=1;return Promise.resolve(true);},
  hide(){for(const f of this.encounters)f.active=false;this.encounters.length=0;}};
 const api={battle,world:{camera,scene,...(terrain?{terrain,cave:true}:{})},input:{setSuspended:on=>suspended.push(on)}};
 const fight=createElenaFight({api,doc:document,line:(id,i)=>id+':'+i,say:()=>{},onCutEnd:kind=>ended.push(kind),
  playScene:id=>{played.push([id,clock]);return Promise.resolve(true);},introduced:()=>true,ground:terrain?(x,z)=>terrain.heightAt(x,z):()=>0,reduced:()=>reduced});
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0],player={position:{x:hero.x,y:heroFloor,z:hero.z}};
 // One game frame: the story, then the boss loop (a story hold owns a held foe), then main.js aims the
 // camera at the scripted focus (exact).
 const frame=(dt=DT)=>{
  clock+=dt;fight.update(dt,{mapId:'witch-cave',step,player});
  for(const foe of [...battle.encounters]){if(foe.storyHold&&foe.active)foe.storyHold(dt);else foe.step?.(dt);}
  const f=fight.cameraFocus;if(f)camera.target.copyFromFloats(f.x,f.y,f.z);
 };
 const tick=async(n=1,dt=DT)=>{for(let i=0;i<n;i++){frame(dt);for(let k=0;k<4;k++)await Promise.resolve();}};
 return {document,engine,scene,camera,before,witch,battle,fight,step,player,suspended,ended,played,frame,tick,floor,get clock(){return clock;},
  dispose(){fight.dispose();scene.dispose();engine.dispose();}};
}
// Her last blow, then the collapse frame by frame until the veil: what the camera did.
async function playCollapse(r){
 await r.tick(1);assert.equal(r.fight.stage,2);
 r.witch.brain.hp=0;await r.tick(1);assert.equal(r.fight.cutActive,true);assert.equal(r.fight.inspect().fall,'collapse');
 const plan=r.fight.inspect().ending,frames=[];let last=r.camera.alpha,turned=0,time=0,shake=0;
 while(r.fight.inspect().fall==='collapse'&&time<30){
  const before=r.camera.alpha;await r.tick(1);time+=DT;
  if(r.fight.inspect().fall!=='collapse')break;
  turned+=wrap(r.camera.alpha-last);last=r.camera.alpha;shake=Math.max(shake,r.fight.inspect().cut.shake);
  frames.push({time,alpha:r.camera.alpha,beta:r.camera.beta,radius:r.camera.radius,fov:r.camera.fov,eye:eyeOf(r.camera),view:framing(r.camera,bodyBox(r.witch)),turnStep:Math.abs(wrap(r.camera.alpha-before))});
 }
 return {plan,frames,turned,veil:time,shake};
}

// 2026-12-02 (user: it went round her back and ended on her side, the view least worth showing): the camera
// crosses her front and ends low at the viewer's left of it (her right), looking up.
test('her fall: the camera crosses her front and ends low at the viewer\'s left of it, all of her in view; longer than before',async t=>{
 const r=rig();
 try{
  const {plan,frames,turned,veil,shake}=await playCollapse(r),end=frames.at(-1),w=r.witch,p=w.actor.position;
  assert.equal(plan.gentle,false);assert.equal(plan.clip,CLIP,'her own clip length');
  assert.ok(Math.abs(turned)>=E.near-1e-6&&Math.abs(turned)<=Math.PI,'a move, never round her back: '+turned.toFixed(2)+' rad');
  for(const f of frames)assert.ok((f.eye.x-p.x)*w.forward.x+(f.eye.z-p.z)*w.forward.z>0,'before her all the way (at '+f.time.toFixed(2)+' s)');
  assert.ok(Math.abs(turned-plan.sweep)<2e-3,'as planned: '+turned.toFixed(4)+' / '+plan.sweep);
  assert.ok(Math.max(...frames.map(f=>f.turnStep))<.06,'smooth: no jump between frames');
  // The veil only after the whole collapse and the hold (before: 2.2 s, mid-collapse).
  assert.ok(veil>=E.clip+E.hold-DT,'veil at '+veil.toFixed(2)+' s');assert.ok(veil>2.2+4);
  // The end: before her, toward her right (the viewer's left of her front), low and looking up at her.
  const rx=end.eye.x-p.x,rz=end.eye.z-p.z,left=rx*w.left.x+rz*w.left.z,ahead=rx*w.forward.x+rz*w.forward.z,side=Math.atan2(left,ahead);
  assert.ok(ahead>2,'the camera ends before her ('+ahead.toFixed(2)+' m)');assert.ok(Math.abs(side+E.side)<.12,'the viewer\'s left of her front: '+side.toFixed(2));
  assert.ok(end.beta>Math.PI/2+.03,'looks up at her (beta '+end.beta.toFixed(3)+')');assert.ok(end.eye.y-r.floor<1.4&&end.eye.y-r.floor>.3,'a low eye: '+(end.eye.y-r.floor).toFixed(2)+' m');
  // All of her inside the letterboxed view once the camera has pulled back (2.5 s), through the collapse and the hold.
  const shown=frames.filter(f=>f.time>=2.5),worst=Math.max(...shown.map(f=>f.view));
  t.diagnostic(`turn ${turned.toFixed(2)} rad, veil ${veil.toFixed(2)} s, end: side ${side.toFixed(2)} rad, eye ${(end.eye.y-r.floor).toFixed(2)} m, beta ${end.beta.toFixed(3)}, radius ${end.radius.toFixed(2)}, fov ${end.fov.toFixed(3)}, view ${end.view.toFixed(2)} (worst ${worst.toFixed(2)}), radius ${Math.min(...shown.map(f=>f.radius)).toFixed(1)}-${Math.max(...shown.map(f=>f.radius)).toFixed(1)}`);
  assert.ok(worst<=1,'her whole body in view (worst '+worst.toFixed(3)+')');assert.ok(end.view<=1&&end.view>.45,'filling the frame, not lost in it: '+end.view.toFixed(2));
  assert.ok(frames.every(f=>f.fov<=E.fovMax+1e-9),'the lens stays within its range');assert.ok(shake>0,'full motion: the landing jolt');
  // She stays as she fell: kept still after her clip, before her corpse fade begins.
  assert.equal(w.animator.time,CLIP,'her whole collapse played');assert.equal(typeof w.storyHold,'function','held still on the ground');
  assert.ok(w.death.elapsed<w.death.fadeStart,'no corpse fade while the camera is on her');
  assert.equal(r.fight.holdsDefeat(r.step),true,'M08 waits for the whole fall');
  // The rest of her fall plays out; after her last line a quiet beat, then the camera exactly as it was.
  const before=r.before;let guard=0;while(r.fight.cutActive&&guard++<4000)await r.tick(1);
  assert.equal(r.fight.cutActive,false);assert.deepEqual(r.ended,['fall']);assert.deepEqual(r.suspended,[true,false]);
  assert.deepEqual(r.played.map(([id])=>id),['elena-fall','elena-vivian','elena-shroud','elena-seal','elena-gone']);
  const gone=r.played.at(-1)[1];assert.ok(r.clock-gone>=E.after-DT,'a beat of '+(r.clock-gone).toFixed(2)+' s after her last line');
  assert.deepEqual(cameraState(r.camera),before,'alpha, beta, radius, fov, target and limits are back exactly');
  assert.equal(r.fight.holdsDefeat(r.step),false);assert.equal(w.storyHold,null,'nothing of hers held');
 }finally{r.dispose();}
});

test('cut short (a map change mid-turn, a stop while she lies still, dispose): the camera exactly as it was, nothing held, nothing left',async()=>{
 const stops=[['map left mid-turn',3,r=>r.fight.update(DT,{mapId:'monster-forest',step:r.step,player:r.player})],['run stopped while she lies still',6.5,r=>r.fight.reset()],['disposed in the hold',7,r=>r.fight.dispose()]];
 for(const [label,seconds,stop] of stops){
  const r=rig();
  try{
   const counts=()=>[r.scene.meshes.length,r.scene.materials.length,r.scene.geometries.length,r.scene.textures.length,r.scene.transformNodes.length].join('/');
   // The cave's 1x1 fog fallback is one per scene (cave-fog-binding.js, freed with the scene); the limbs share it.
   caveFogFallback(r.scene);
   const shapes=counts();await r.tick(1);r.witch.brain.hp=0;await r.tick(Math.round(seconds/DT));
   assert.equal(r.fight.inspect().fall,'collapse',label);assert.notEqual(r.camera.fov,r.before.fov,label+': the cut had moved the lens');
   if(seconds>CLIP)assert.equal(typeof r.witch.storyHold,'function',label+': she was held still');
   stop(r);
   assert.equal(r.fight.cutActive,false,label);assert.deepEqual(cameraState(r.camera),r.before,label+': camera back exactly');
   assert.equal(r.witch.storyHold??null,null,label+': her own update again');assert.deepEqual(r.suspended,[true,false],label);assert.deepEqual(r.ended,[],label+': nothing counted');
   assert.equal(counts(),shapes,label+': the cut pieces are gone');assert.equal(r.document.querySelector('.v03-turn-veil'),null,label);
  }finally{r.dispose();}
 }
});

test('reduced motion: no wide turn and no shake, still all of her from low, the same long hold',async t=>{
 const r=rig({reduced:true});
 try{
  const {plan,frames,turned,veil,shake}=await playCollapse(r),end=frames.at(-1);
  assert.equal(plan.gentle,true);assert.ok(Math.abs(turned)<=E.gentle.sweep+1e-6,'a short slow move: '+turned.toFixed(3)+' rad');
  assert.ok(Math.max(...frames.map(f=>f.turnStep))<.004,'slow');assert.equal(shake,0,'no shake');
  assert.ok(veil>=E.clip+E.hold-DT,'the same hold');
  assert.ok(end.beta>Math.PI/2,'still looks up at her');assert.ok(end.eye.y-r.floor<1.6,'from low');
  const worst=Math.max(...frames.filter(f=>f.time>=E.clip).map(f=>f.view));
  t.diagnostic(`gentle: turn ${turned.toFixed(3)} rad, end eye ${(end.eye.y-r.floor).toFixed(2)} m, beta ${end.beta.toFixed(3)}, view ${end.view.toFixed(2)} (worst after landing ${worst.toFixed(2)})`);assert.ok(worst<=1,'all of her in view from her landing on: '+worst.toFixed(3));
  let guard=0;while(r.fight.cutActive&&guard++<4000)await r.tick(1);
  assert.deepEqual(cameraState(r.camera),r.before,'camera back exactly');assert.deepEqual(r.ended,['fall']);
 }finally{r.dispose();}
});

test('near the arena wall the turn keeps the eye out of rock',async t=>{
 await prepareCaveCameraField();const terrain=createWitchCaveTerrain();
 // East in the arena: rock about 5 m behind her; the hero west of her.
 const r=rig({terrain,at:{x:39,z:-30},hero:{x:34.5,z:-30}});
 try{
  const {frames,plan}=await playCollapse(r);let naive=0;
  for(const f of frames){
   assert.equal(caveCameraBlocked(terrain,f.eye.x,f.eye.y,f.eye.z,.1),false,'eye in rock at '+f.time.toFixed(2)+' s: '+JSON.stringify(f.eye));
   // The same turn at a fixed 11 m would run into the wall somewhere: the test spot is near rock.
   const t=r.fight.cameraFocus??r.camera.target,s=Math.sin(f.beta);
   if(caveCameraBlocked(terrain,t.x+11*Math.cos(f.alpha)*s,t.y+11*Math.cos(f.beta),t.z+11*Math.sin(f.alpha)*s,.1))naive++;
  }
  const end=frames.at(-1);t.diagnostic(`wall: plan ${JSON.stringify(plan)}; ${naive}/${frames.length} frames would be in rock at 11 m; radius ${Math.min(...frames.map(f=>f.radius)).toFixed(1)}-${Math.max(...frames.map(f=>f.radius)).toFixed(1)}, fov up to ${Math.max(...frames.map(f=>f.fov)).toFixed(3)}, end view ${end.view.toFixed(2)}`);
  assert.ok(naive>0,'a fixed radius would have gone into the wall');
  assert.ok(frames.every(f=>f.fov<=E.fovMax+1e-9));
  let guard=0;while(r.fight.cutActive&&guard++<4000)await r.tick(1);
  assert.deepEqual(cameraState(r.camera),r.before);
 }finally{r.dispose();}
});

test('the cave render guard: a scripted (exact) shot keeps its eye below the pivot; play keeps the upward lift',async()=>{
 await prepareCaveCameraField();
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const terrain=createWitchCaveTerrain(),floor=terrain.heightAt(29,-30),base=new Vector3(29,floor+1.8,-30);
 const camera=new ArcRotateCamera('guard',0,1.75,6,base.clone(),scene),guard=new CaveCameraGuard({scene,camera,terrain,cave:true});
 try{
  for(const exact of [true,false]){
   camera.setTarget(base.clone(),false,false,true);camera.beta=1.75;camera.radius=6;
   guard.follow(base,1/60,{exact});assert.ok(guard.beginFrame());
   const eye=camera.globalPosition.clone();guard.endFrame();
   assert.equal(caveCameraBlocked(terrain,eye.x,eye.y,eye.z,.1),false);
   if(exact)assert.ok(eye.y<base.y-.9,'exact: the eye stays low ('+(eye.y-floor).toFixed(2)+' m over the floor)');
   else assert.ok(eye.y>=base.y-.35-1e-6,'play: lifted to the chin line');
   assert.equal(camera.beta,1.75);assert.equal(camera.radius,6);assert.ok(camera.target.equals(base),'requested values back after the frame');
  }
 }finally{guard.dispose();scene.dispose();engine.dispose();}
});

// 2026-12-16 (iPhone 852x393 review): fallen Elena, Vivian and the shroud must stay strictly above the bottom
// dialogue box (~58%+) and clear of the left 2D portrait (~0-38%) through the real CaveCameraGuard, without
// altering any dialogue UI or CSS.
test('post-defeat dialogue shots frame fallen Elena, Vivian and shroud above the phone dialogue box and right of the 2D portrait',async t=>{
 await prepareCaveCameraField();const terrain=createWitchCaveTerrain();
 for(const [label,width,height] of [['iPhone 852x393',852,393],['Desktop 1280x720',1280,720]]){
  const {document}=parseHTML('<html><body></body></html>');
  const engine=new NullEngine({renderWidth:width,renderHeight:height}),scene=new Scene(engine);scene.useRightHandedSystem=true;
  const at={x:29,z:-27.5},hero={x:29,z:-22.5},floor=terrain.heightAt(at.x,at.z),heroFloor=terrain.heightAt(hero.x,hero.z);
  const witch=makeWitch(at.x,at.z,Math.atan2(hero.x-at.x,hero.z-at.z),floor);
  const camera=new ArcRotateCamera('game',Math.atan2(hero.z-at.z,hero.x-at.x),1.18,7,new Vector3(hero.x,heroFloor+1.4,hero.z),scene);
  camera.minZ=.05;camera.maxZ=350;camera.fov=.65;camera.lowerRadiusLimit=.8;camera.upperRadiusLimit=7;camera.lowerBetaLimit=.25;camera.upperBetaLimit=1.78;
  const world={camera,scene,terrain,cave:true,v03:{}};
  const guard=new CaveCameraGuard(world);
  let closeTalk=null;
  const battle={encounters:[witch],combat:{invulnerable:0},residentPhase:2,combatCount:0,
   activateResident(player,options){const saint={kind:'elena',phase:1,active:true,brain:{hp:1200,maxHp:1200,idle:'idle',durations:{Knock_Down:2}},actor:{position:{x:options.home.x,y:floor,z:options.home.z},rotation:{y:0}},animator:{transition(){},update(){}}};
    for(const f of this.encounters)f.active=false;this.encounters.splice(0,this.encounters.length,saint);this.residentPhase=1;return Promise.resolve(true);},
   hide(){for(const f of this.encounters)f.active=false;this.encounters.length=0;}};
  const fight=createElenaFight({api:{battle,world,input:{setSuspended(){}}},doc:document,line:(id,i)=>id+':'+i,say(){},
   playScene:()=>new Promise(resolve=>{closeTalk=resolve;}),introduced:()=>true,ground:(x,z)=>terrain.heightAt(x,z),reduced:()=>false,
   makeVivian:({scene:s})=>{const root=new Vector3();return {root:{position:root,scaling:{setAll(){}},setEnabled(){},dispose(){}},place(x,y,z){root.set(x,y,z);},dispose(){},settled:Promise.resolve()};}});
  world.v03={get cameraFocus(){return fight.cameraFocus;}};
  const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0],player={position:{x:hero.x,y:heroFloor,z:hero.z},rotation:{y:0}};
  const tick=async(n=1)=>{
   for(let i=0;i<n;i++){
    fight.update(DT,{mapId:'witch-cave',step,player});
    for(const foe of [...battle.encounters]){if(foe.storyHold&&foe.active)foe.storyHold(DT);else foe.step?.(DT);}
    const f=fight.cameraFocus;if(f)camera.target.copyFromFloats(f.x,f.y,f.z);
    for(let k=0;k<4;k++)await Promise.resolve();
   }
  };
  const a={x:0,z:-1};
  const stagePt=(along,side,y)=>new Vector3(at.x+a.x*along-a.z*side,floor+y,at.z+a.z*along+a.x*side);
  const subjects={
   elenaHead:stagePt(0,-.55,.25),elenaMid:stagePt(0,0,.24),elenaHand:stagePt(.35,-.15,.82),
   vivHead:stagePt(2.2,0,1.55),vivMid:stagePt(2.2,0,.95),shroud:stagePt(1.7,1.55,.26),
  };
  const project=(pt)=>{
   const f=fight.cameraFocus;
   guard.follow(new Vector3(f.x,f.y,f.z),DT,{exact:true});guard.beginFrame();
   const view=camera.getViewMatrix(true),proj=camera.getProjectionMatrix(true),p=Vector3.TransformCoordinates(pt,view.multiply(proj));
   const eye=camera.globalPosition.clone();
   guard.endFrame();
   assert.equal(caveCameraBlocked(terrain,eye.x,eye.y,eye.z,.1),false,`${label} eye in rock`);
   return {x:(p.x*.5+.5)*100,y:(.5-p.y*.5)*100};
  };
  try{
   await tick(1);witch.brain.hp=0;
   for(let i=0;i<400&&fight.inspect().fall!=='elena-fall';i++)await tick(1);
   assert.equal(fight.inspect().fall,'elena-fall');
   const checks=[
    ['elena-fall',0,'SWORD',['elenaHead','elenaMid']],
    ['elena-fall',1,'SAINT',['elenaHead','elenaMid']],
    ['elena-fall',2,'HAND',['elenaHead','elenaMid','elenaHand']],
    ['elena-fall',3,'PLEA',['elenaHead','elenaMid','elenaHand']],
   ];
   const runPhase=async(phase,rows)=>{
    for(const [,idx,shotName,keys] of rows){
     fight.line(idx,{});await tick(2);
     assert.equal(fight.inspect().endingShot,shotName);
     for(const key of keys){
      const s=project(subjects[key]);
      t.diagnostic(`${label} ${shotName}.${key}: (${s.x.toFixed(1)}%, ${s.y.toFixed(1)}%)`);
      assert.ok(s.x>=40&&s.x<=94,`${label} ${shotName}.${key} x=${s.x.toFixed(1)}% must stay right of 2D portrait and inside frame`);
      assert.ok(s.y>=11&&s.y<=55,`${label} ${shotName}.${key} y=${s.y.toFixed(1)}% must stay below letterbox and above 58% dialogue box`);
     }
    }
   };
   await runPhase('elena-fall',checks);
   closeTalk?.();closeTalk=null;
   for(let i=0;i<200&&fight.inspect().fall!=='elena-vivian';i++)await tick(1);
   assert.equal(fight.inspect().fall,'elena-vivian');
   await runPhase('elena-vivian',[
    ['elena-vivian',0,'REVEAL',['vivHead','vivMid']],
    ['elena-vivian',1,'PAIR',['elenaHead','elenaMid','vivHead']],
    ['elena-vivian',2,'VIVIAN',['vivHead','vivMid']],
   ]);
   closeTalk?.();closeTalk=null;
   for(let i=0;i<200&&fight.inspect().fall!=='elena-shroud';i++)await tick(1);
   assert.equal(fight.inspect().fall,'elena-shroud');
   await runPhase('elena-shroud',[
    ['elena-shroud',0,'CLOTH',['shroud']],
    ['elena-shroud',1,'HESITATE',['elenaMid','vivHead','shroud']],
   ]);
   closeTalk?.();closeTalk=null;
   for(let i=0;i<200&&fight.inspect().fall!=='elena-seal';i++)await tick(1);
   assert.equal(fight.inspect().fall,'elena-seal');
   await runPhase('elena-seal',[['elena-seal',0,'LOOK_BACK',['vivHead','vivMid']],['elena-seal',3,'LOOK_BACK',['vivHead','vivMid']]]);
  }finally{fight.dispose();guard.dispose();scene.dispose();engine.dispose();}
 }
});
