import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createHitMarks,contactPoint,FLASH_CAPACITY,FLASH_KINDS,MARK_AT,MARK_CAPACITY,MARK_FROM,MARK_HALF_WIDTH,MARK_LENGTH,
 MARK_LIFT,MARK_SECONDS,MARK_STATIONS} from '../src/v03/hit-marks.js';
import {createCombatFeel,KICK} from '../src/v03/combat-feel.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';

const slope=(x,z)=>1+(x-4)*.2+(z-3)*.1;
function fixture({ground=slope,clear=()=>true,instanced=true}={}){
 const engine=new NullEngine();
 if(instanced)Object.assign(engine.getCaps(),{instancedArrays:true});
 const scene=new Scene(engine);
 const camera=new FreeCamera('camera',new Vector3(4,4,-4),scene);camera.setTarget(new Vector3(4,1,3));
 // NullEngine never uploads the shared one-texel cave sampler; the game marks it ready on first use.
 caveFogFallback(scene).getInternalTexture().isReady=true;
 let time=1000,queries=0;
 const fx=createHitMarks({scene,now:()=>time,clear,ground:(x,z)=>{queries++;return ground(x,z);}});
 const marks=scene.getMeshByName('v03-sword-marks'),flash=scene.getMeshByName('v03-contact-flash');
 // Count draw submissions (and their instances) of one rendered frame.
 const drawn={calls:0,instances:0},submit=engine.drawElementsType.bind(engine);
 engine.drawElementsType=(fill,start,count,instances)=>{drawn.calls++;drawn.instances+=instances||0;return submit(fill,start,count,instances);};
 return {engine,scene,camera,fx,marks,flash,
  get queries(){return queries;},
  advance(seconds){time+=seconds*1000;fx.tick();},
  frame(){drawn.calls=0;drawn.instances=0;scene.render();return {...drawn};},
  dispose(){fx.dispose();scene.dispose();engine.dispose();}};
}
const judgment=(clipTime,actionId=1)=>({state:'judgment',actionId,clipTime,greatAttack:null});
const swing=(fx,feet,heading,actionId=1,times=[.9,1.0,1.06,1.12,1.3])=>{for(const t of times)fx.strike(judgment(t,actionId),null,feet,heading);};
const vertex=(mesh,slot,index)=>{
 const p=mesh.getVerticesData('position'),v=(slot*mesh.getTotalVertices()/MARK_CAPACITY+index)*3;
 return {x:p[v],y:p[v+1],z:p[v+2]};
};

test('a plain heavy that lands leaves one groove along the strike line, on the terrain',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.fx.preparation;
 const feet={x:4,y:slope(4,3),z:3},heading=.4,fx=Math.sin(heading),fz=Math.cos(heading);
 f.fx.strike(judgment(.9),[[0,0,0],[0,1,0]],feet,heading);f.fx.strike(judgment(1.05),null,feet,heading);
 assert.equal(f.fx.inspect().live,0,'nothing before the strike lands');
 f.fx.strike(judgment(MARK_AT+.02),null,feet,heading);
 assert.equal(f.fx.inspect().live,1,'one groove when the strike lands');
 f.fx.strike(judgment(1.3),null,feet,heading);f.fx.strike(judgment(1.5),null,feet,heading);
 assert.equal(f.fx.inspect().live,1,'one per swing');
 for(let i=0;i<MARK_STATIONS;i++){
  const c=vertex(f.marks,0,i*3+1),dx=c.x-feet.x,dz=c.z-feet.z;
  assert.ok(Math.abs(dx*fz-dz*fx)<1e-4,'on the strike centerline');
  assert.ok(Math.abs(dx*fx+dz*fz-(MARK_FROM+MARK_LENGTH*i/(MARK_STATIONS-1)))<1e-4,'from just ahead of the feet forward');
  assert.ok(Math.abs(c.y-(slope(c.x,c.z)+MARK_LIFT))<1e-4,'at terrain height');
  for(const side of [0,2]){
   const e=vertex(f.marks,0,i*3+side);
   assert.ok(Math.abs(Math.hypot(e.x-c.x,e.z-c.z)-MARK_HALF_WIDTH)<1e-4,'its width across the line');
   assert.ok(Math.abs(e.y-(slope(e.x,e.z)+MARK_LIFT))<1e-4);
  }
 }
 // Heights are read once, when the mark is made: never per frame.
 const queries=f.queries;
 for(let i=0;i<20;i++){f.advance(1/60);f.frame();}
 assert.equal(f.queries,queries);
 // Starfall keeps its own cracks; a heavy swung in the air, or one cut short, leaves nothing.
 swing(f.fx,feet,heading,2,[.9,1.0,1.05]);f.fx.strike({state:'hit',actionId:null,clipTime:0},null,feet,heading);
 f.fx.strike({...judgment(1.0,3),greatAttack:{}},null,feet,heading);
 f.fx.strike({...judgment(1.2,3),greatAttack:{}},null,feet,heading);
 swing(f.fx,{...feet,y:feet.y+1},heading,4);
 assert.equal(f.fx.inspect().marks,1);
});

test('a wall or a ledge on the line shortens the groove; one at the feet cancels it',async t=>{
 const feet={x:0,y:0,z:0};
 const wall=fixture({ground:()=>0,clear:(_from,to)=>to.z<1.6});t.after(()=>wall.dispose());
 swing(wall.fx,feet,0);
 const end=vertex(wall.marks,0,(MARK_STATIONS-1)*3+1);
 assert.ok(end.z<1.6&&end.z>1.4,'stops at the wall: '+end.z);
 const ledge=fixture({ground:(_x,z)=>z>2?-1:0});t.after(()=>ledge.dispose());
 swing(ledge.fx,feet,0);
 assert.ok(vertex(ledge.marks,0,(MARK_STATIONS-1)*3+1).z<=2,'stops before the drop');
 const blocked=fixture({ground:()=>0,clear:()=>false});t.after(()=>blocked.dispose());
 swing(blocked.fx,feet,0);
 assert.equal(blocked.fx.inspect().live,0);assert.equal(blocked.fx.inspect().skipped,1);
});

test('a groove cools and goes: one draw while it lives, none after',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.fx.preparation;
 assert.deepEqual(f.frame(),{calls:0,instances:0},'idle: no draws');
 swing(f.fx,{x:4,y:slope(4,3),z:3},0);
 assert.equal(f.frame().calls,1);
 f.advance(MARK_SECONDS*.6);
 assert.ok(f.marks.material._floats.elapsed>=MARK_SECONDS*.6-1e-6,'the shader clock runs');
 assert.equal(f.frame().calls,1);
 f.advance(MARK_SECONDS*.41);
 assert.equal(f.marks.isEnabled(false),false);assert.equal(f.fx.active,false);
 assert.deepEqual(f.frame(),{calls:0,instances:0});
});

test('the ring keeps at most MARK_CAPACITY grooves in a single draw',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.fx.preparation;
 const meshes=f.scene.meshes.length;
 for(let id=1;id<=MARK_CAPACITY+3;id++){swing(f.fx,{x:4+id*.1,y:slope(4+id*.1,3),z:3},id*.3,id);f.advance(.05);}
 const state=f.fx.inspect();
 assert.equal(state.marks,MARK_CAPACITY+3);assert.equal(state.live,MARK_CAPACITY);
 assert.equal(state.indexCount,MARK_CAPACITY*state.markIndices);
 assert.equal(state.indexStart,3*state.markIndices,'the three oldest gave way');
 assert.equal(f.frame().calls,1,'every live groove in one draw');
 assert.equal(f.scene.meshes.length,meshes);
 assert.equal(f.marks.getIndices().length,state.markIndices*(2*MARK_CAPACITY-1),'a wrapped run is one index range');
});

test('contact flashes take their size from the hit kind and share one pooled mesh',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.fx.preparation;
 const meshes=f.scene.meshes.length,matrices=()=>f.flash._thinInstanceDataStorage.matrixData;
 for(const [kind,spec] of Object.entries(FLASH_KINDS)){
  f.fx.reset();
  f.fx.flash(kind,1,2,3);
  const m=matrices();
  assert.equal(Math.fround(spec.size),m[0],kind);assert.deepEqual([m[12],m[13],m[14]],[1,2,3]);
  if(kind==='rockChip')assert.equal(spec.seconds,.44);
  else if(kind==='fracture')assert.equal(spec.seconds,.42);
  else if(kind==='glint'||kind==='glintDanger'||kind==='parry'||kind==='signatureKill')assert.ok(spec.seconds>=.24&&spec.seconds<=.50,kind+' has a bounded signature cue lifetime');
  else assert.ok(spec.seconds>=.08&&spec.seconds<=.30,kind+' has a brief bounded lifetime');
 }
 assert.ok(FLASH_KINDS.light.size<FLASH_KINDS.heavy.size&&FLASH_KINDS.heavy.size<FLASH_KINDS.kill.size&&FLASH_KINDS.kill.size<FLASH_KINDS.starfall.size);
 assert.ok(FLASH_KINDS.echo.size<FLASH_KINDS.light.size&&FLASH_KINDS.counter.size>FLASH_KINDS.light.size);
 f.fx.reset();
 for(let i=0;i<FLASH_CAPACITY+4;i++)f.fx.flash(i%2?'heavy':'light',i,1,0);
 assert.equal(f.fx.inspect().flashes,FLASH_CAPACITY);assert.equal(f.flash.thinInstanceCount,FLASH_CAPACITY);
 assert.equal(f.scene.meshes.length,meshes,'no mesh per flash');
 assert.deepEqual(f.frame(),{calls:1,instances:FLASH_CAPACITY},'one draw for all of them');
 f.advance(FLASH_KINDS.light.seconds+.01);
 const left=f.fx.inspect().flashes;assert.ok(left>0&&left<FLASH_CAPACITY,'light ones end first');
 assert.equal(f.frame().instances,left);
 f.advance(FLASH_KINDS.heavy.seconds);
 assert.equal(f.flash.isEnabled(false),false);
 assert.deepEqual(f.frame(),{calls:0,instances:0},'idle: no draws');
});

test('the contact point is where the blade meets the body, else the body facing the warrior',()=>{
 const capsule={points:[[0,.5,2],[0,1.5,2]],radius:.3};
 const foe={actor:{position:{x:0,y:0,z:2}},radius:.5,hurtCapsules:()=>[capsule]};
 const out={x:0,y:0,z:0};
 contactPoint(foe,[-1,1,2,1,1,2],null,out);
 assert.ok(Math.abs(out.x)<1e-9&&Math.abs(out.y-1)<1e-9&&Math.abs(out.z-2)<1e-9,'the blade point nearest the capsule axis');
 contactPoint(foe,null,{x:0,y:0,z:0},out);
 assert.ok(Math.abs(out.y-1)<1e-9&&out.z<2&&out.z>=1.69,'body centre, toward the warrior');
 assert.equal(contactPoint({},null,null,out),null);
});

// A real camera: the roll lives in its view matrix only while the kick lasts.
function feelRig(reduced,hitMarks){
 const engine=new NullEngine(),scene=new Scene(engine);
 const camera=new ArcRotateCamera('cam',1,1.2,6,new Vector3(0,1,0),scene);
 const ctrl={state:'judgment',action:{id:1}},impacts=[];
 const feel=createCombatFeel({camera:()=>camera,controller:()=>ctrl,battle:()=>({combatCount:1,encounters:[]}),player:()=>({position:{x:0,y:0,z:0}}),
  onImpact:(kind,foe)=>{impacts.push(kind);hitMarks?.flashFoe(kind,foe,{x:0,y:0,z:0});},reduced:()=>reduced,vibrate:()=>false,lessonsOpen:()=>false});
 return {engine,scene,camera,ctrl,feel,impacts};
}
const bear=(hp=100)=>({kind:'bear',brain:{hp,mode:'idle'},active:true,actor:{position:{x:0,y:0,z:2}},radius:.6});
const rollOf=view=>{const m=view.m;return Math.atan2(m[1],m[0]);};

test('combat-feel names every hit for the flash and rolls the view on heavy and finishing blows',async()=>{
 const r=feelRig(false);
 const plain=r.camera.getViewMatrix(true).clone(),observers=r.camera.onViewMatrixChangedObservable.observers.length;
 r.feel.note('enemy',bear(),20,false);r.feel.note('enemy',bear(),20,false);
 assert.deepEqual(r.impacts,['heavy','echo'],'first contact of a heavy, then its later pulses');
 let peak=0;
 for(let i=0;i<4;i++){
  r.feel.update(1/240);
  const roll=r.feel.inspect().roll;peak=Math.max(peak,Math.abs(roll));
  assert.ok(roll!==0&&Math.abs(roll)<=KICK.rollHeavy,'a small roll: '+roll);
  assert.ok(Math.abs(rollOf(r.camera.getViewMatrix())-rollOf(plain)-roll)<1e-6,'the view turns by exactly that roll');
 }
 assert.ok(peak>KICK.rollHeavy*.85,'close to the full lean at the start: '+peak);
 for(let i=0;i<30;i++)r.feel.update(1/60);
 assert.equal(r.feel.inspect().roll,0);
 await new Promise(resolve=>setTimeout(resolve,5)); // Babylon removes observers on the next task
 assert.equal(r.camera.onViewMatrixChangedObservable.observers.length,observers,'no observer stays after the kick');
 const settled=r.camera.getViewMatrix();
 for(let i=0;i<16;i++)assert.ok(Math.abs(settled.m[i]-plain.m[i])<1e-9,'the view is exactly as before');
 // Light, counter, finishing and Starfall hits.
 r.ctrl.state='attack';r.ctrl.action={id:2};r.feel.note('enemy',bear(),10,false);
 r.feel.note('evade');r.ctrl.action={id:3};r.feel.note('enemy',bear(),10,false);
 r.ctrl.action={id:4};r.feel.note('enemy',bear(0),10,false);
 r.ctrl.state='judgment';r.ctrl.action={id:5,greatAttack:{}};r.feel.note('enemy',bear(),30,true);r.feel.note('enemy',bear(0),30,true);
 assert.deepEqual(r.impacts.slice(2),['light','counter','kill','starfall','starfall']);
 r.feel.dispose();r.scene.dispose();r.engine.dispose();
});

test('reduced motion takes the roll away and keeps the flash and the groove',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.fx.preparation;
 const r=feelRig(true,f.fx);t.after(()=>{r.feel.dispose();r.scene.dispose();r.engine.dispose();});
 const plain=r.camera.getViewMatrix(true).clone();
 r.feel.note('enemy',bear(0),40,true);r.feel.update(1/60);
 assert.equal(r.feel.inspect().roll,0);assert.equal(r.feel.inspect().kick,false);
 const view=r.camera.getViewMatrix();for(let i=0;i<16;i++)assert.equal(view.m[i],plain.m[i]);
 assert.deepEqual(r.impacts,['kill']);
 assert.equal(f.fx.inspect().flashes,1,'the flash still shows');
 swing(f.fx,{x:4,y:slope(4,3),z:3},0);
 assert.equal(f.fx.inspect().live,1,'the groove still shows');
});

test('both programs exist before the first blow, and the first blow makes none',async t=>{
 const f=fixture();t.after(()=>f.dispose());
 await f.fx.preparation;
 assert.equal(f.fx.ready,true);
 const programs=Object.keys(f.engine._compiledEffects).length;
 assert.ok(programs>=2);
 assert.ok(f.marks.material.isReady(f.marks,false)&&f.flash.material.isReady(f.flash,true),'each material is ready in the mode it is drawn');
 assert.equal(f.flash.hasThinInstances,true,'the instanced flash program is the prepared one');
 assert.equal(Object.keys(f.engine._compiledEffects).length,programs);
 swing(f.fx,{x:4,y:slope(4,3),z:3},0);f.fx.flash('heavy',4,2,4);f.fx.flash('kill',4.5,2,4);
 f.frame();f.advance(.05);f.frame();
 assert.equal(Object.keys(f.engine._compiledEffects).length,programs,'no program is made in the fight');
});

test('making and releasing hit marks four times leaves the scene as it was',async()=>{
 const engine=new NullEngine();Object.assign(engine.getCaps(),{instancedArrays:true});
 const scene=new Scene(engine);new FreeCamera('camera',new Vector3(0,3,-6),scene);
 caveFogFallback(scene).getInternalTexture().isReady=true; // scene-lifetime sampler, made once
 const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onDisposeObservable.observers.length];
 const before=count();let time=0;const refs=[];
 async function markAndRelease(){
  const fx=createHitMarks({scene,ground:()=>0,now:()=>time});
  await fx.preparation;
  fx.mark({x:0,y:0,z:0},0);fx.flash('heavy',0,1,1);scene.render();time+=100;fx.tick();
  refs.push(new WeakRef(fx.meshes[0]),new WeakRef(fx.meshes[1]));
  fx.dispose();
  assert.ok(fx.meshes.every(mesh=>mesh.isDisposed()));
 }
 for(let round=0;round<4;round++){
  await markAndRelease();
  // Babylon removes observers on the next task.
  await new Promise(resolve=>setTimeout(resolve,5));
  assert.deepEqual(count(),before,'round '+round);
 }
 // With --expose-gc the released meshes are really gone (nothing in the scene keeps them).
 if(globalThis.gc){await new Promise(resolve=>setTimeout(resolve,0));globalThis.gc();assert.equal(refs.filter(ref=>ref.deref()).length,0);}
 // A scene disposal releases a live one too.
 const fx=createHitMarks({scene,ground:()=>0,now:()=>time});
 const mesh=fx.meshes[0];scene.dispose();assert.equal(mesh.isDisposed(),true);
 engine.dispose();
});

test('main.js reports every warrior frame after the strike sample, and boot wires and releases the effect',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const hook=main.indexOf('world.v03?.strikeFrame?.(combatResult,sample?.blade??null,actor.position,strikeHeading(combatResult.state),attackBonus,strikeLift,waveFacing())');
 assert.ok(hook>0);
 assert.ok(hook>main.indexOf('const cast=combatResult.greatAttack;')&&hook<main.indexOf('const bossStop=isV2()?boss.poseAndContacts'),'after Starfall takes the sample, before contacts');
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');
 assert.match(boot,/onImpact:\(kind,foe\)=>impactFlash\(kind,foe\)/);
 assert.match(boot,/function resetGreatAttackFx\(\)\{[^}]*hitMarks\?\.reset\(\)/,'map leave empties both pools');
 assert.ok(main.includes('world.v03?.prepareGreatAttack?.(controller.greatAttackLevel);world.v03?.prepareHitMarks?.();'),'made behind each map-loading cover');
 assert.match(boot,/if\(s\.ready&&\(hitMarks\?hitMarks\.scene!==api\.world\?\.scene:!hitScenes\.has\(api\.world\?\.scene\)\)\)prepareHitMarks\(\);/,'and when a scene first becomes ready');
 assert.match(boot,/hitMarks\?\.dispose\(\);hitMarks=null;/);
});

// The eyes of a foe about to strike burn in its head, not where the head was (2026-12-23).
test('burning eyes go with the head bone they are in and stop with it',async t=>{
 const f=fixture();t.after(()=>f.dispose());await f.fx.preparation;
 const head=new TransformNode('head',f.scene);head.position.set(4,2,3);head.computeWorldMatrix(true);
 assert.equal(f.fx.flash('glintDanger',9,9,9,1,{x:0,y:0,z:0,node:head,eyes:[.05,.1,.2]}),true);
 const at=()=>{const m=f.flash._thinInstanceDataStorage.matrixData;return [m[12],m[13],m[14],m[4]].map(v=>+v.toFixed(3));};
 assert.deepEqual(at(),[4,2.1,3.2,.05],'between the eyes, and half the way from one to the other');
 head.position.set(5,1.5,3);head.computeWorldMatrix(true);f.advance(.05);
 assert.deepEqual(at(),[5,1.6,3.2,.05]);
 f.advance(1);assert.equal(f.flash.isEnabled(false),false);
});
