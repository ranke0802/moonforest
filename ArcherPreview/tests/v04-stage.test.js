// Who is on the stage of a told scene (party/stage-director.js), and whether their bodies are there (party/party.js).
// 2026-12-22: from E32 Elena is the Fallen Saint's body. It is a .gltf, the loader read every model as a .glb, so it never
// came: in E33 only Rika stood at the altar. A picture now waits for everybody it names, and never goes up without them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {coverPreparation} from '../src/boss-preparation.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {CAST,PARTY} from '../src/v03/party/party.js';
import {POSES} from '../src/v03/party/party-poses.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {rowAt} from '../src/v03/party/chapter-stage.js';
import {createChapter2,play,tick,useFrameClock} from './helpers/chapter2-fixture.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),roles=g=>g.director.inspect().people.map(one=>one.role).sort().join('');

test('the Fallen Saint’s body loads as the page loads it, with every clip and joint the story gives her',async t=>{
 const base=new URL('../public/assets/',import.meta.url),file=url=>new URL(new URL(url).pathname.replace(/^\/assets\//,''),base),real=globalThis.fetch,saved=MeshoptCompression._Default;
 await MeshoptDecoder.ready;MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
 // The files as they are; only the buffer beside the text comes inside it, and the paint (a GPU's work) stays out.
 globalThis.fetch=async url=>{const at=file(url);let bytes=readFileSync(at);
  if(at.pathname.endsWith('.gltf')){const model=JSON.parse(bytes);for(const buffer of model.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+readFileSync(new URL(buffer.uri,at)).toString('base64');delete model.images;delete model.textures;for(const material of model.materials)delete material.pbrMetallicRoughness?.baseColorTexture;model.extensionsUsed=model.extensionsRequired=['EXT_meshopt_compression'];bytes=Buffer.from(JSON.stringify(model));}
  return new Response(bytes);};
 const engine=new NullEngine(),scene=new Scene(engine),release=coverPreparation();scene.useRightHandedSystem=true;
 t.after(()=>{globalThis.fetch=real;MeshoptCompression._Default=saved;release();scene.dispose();engine.dispose();});
 const body=createPartyBody({world:{scene,shadows:null,lighting:null},id:PARTY.elena.dark,height:PARTY.elena.height,makeWorld:(world,spec)=>createDirectCastWorld(world,spec,{initializeDecoders:async()=>{}})});
 await body.load();assert.equal(body.ready,true);
 const {PARTY:rows,QUESTS,DIALOGUES}=elenaJournal('ko'),clips=new Set(['Idle_Stand','Casual_Walk','Running',...Object.values(CAST).map(row=>row?.clip).filter(Boolean)]),joints=new Set();
 for(const quest of QUESTS)for(const step of quest.steps)if(rowAt(rows,QUESTS,quest,step)?.dark){
  const cues=[step.beat?.cue,...(DIALOGUES[step.scene]??[]).map(line=>line.cue)].filter(Boolean),names=cues.flatMap(cue=>[cue.e?.pose,cue.set&&(STAGE_SETS[cue.set].pose?.e??'stand')]).filter(Boolean);
  for(const name of names){clips.add(POSES[name].clip);for(const row of POSES[name].chains??[])joints.add(row[0]).add(row[1]);}
 }
 for(const clip of clips)assert.ok(body.length(clip)>0,clip);
 for(const joint of joints)assert.ok(body.rig.joints.some(row=>row.node.name===joint),joint);
 body.dispose();assert.equal(scene.meshes.length,0);
});

test('E33: her dark body is long on its way; the altar stays dark until she is there',async t=>{
 quiet(t);const restore=useFrameClock();let came=false;
 const g=createChapter2({at:'E33/rika',load:async id=>{if(id==='fallen-elena'){await wait(5200);came=true;}}});t.after(()=>{g.dispose();restore();});
 let alone=0;await g.until(()=>{const now=g.director.inspect();if(now.active&&(!came||roles(g)!=='ejr'))alone++;return g.story.dialogueOpen;},600);
 // He lies on the altar behind her: it is him she stands before.
 assert.equal(came,true);assert.equal(alone,0);assert.equal(roles(g),'ejr');assert.equal(g.director.person('j').pose,'lying');assert.equal(g.director.person('e').body.id,'fallen-elena');await g.frames(1);assert.equal(g.director.person('e').body.shown,true);
 assert.ok(await play(g));
});
test('her fall before the altar: the picture waits for the stone he lies on, and whoever is played is taken near it',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E33/fall'});t.after(()=>{g.dispose();restore();});
 const slab={placement:{asset:STAGE_SETS.altarFall.needs},meshes:[]};g.api.world.villageRenderRecords=[slab];
 assert.ok(STAGE_SETS.room.needs);
 let early=0;for(let i=0;i<90;i++){await g.frames(1);if(g.director.active)early++;}
 assert.equal(early,0);const p=g.api.getPlayer().position,at=STAGE_SETS.altarFall.at;assert.ok(Math.hypot(p.x-at.x,p.z-at.z)<1);
 slab.meshes.push({});assert.ok(await g.until(()=>g.director.active,200));assert.equal(g.director.inspect().set,'altarFall');
});
test('a model that does not come at first is asked for again, by the scene and in play',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const at of ['E33/rika','E32/dark']){
  let failures=0;const g=createChapter2({at,load:async id=>{if(id==='fallen-elena'&&failures++<2)throw new Error('offline');}});
  try{assert.ok(await g.until(()=>g.party.ready,900),at);assert.equal(g.party.body('elena').id,'fallen-elena');assert.ok(await play(g),at);}finally{g.dispose();}
 }
});
test('without her body the scene is told in the plain window: never a picture with somebody missing, and the story goes on',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E33/rika',load:async id=>{if(id==='fallen-elena')throw new Error('gone for good');}});t.after(()=>{g.dispose();restore();});
 const step=g.step;let up=0;for(let i=0;i<6000&&g.step===step;i++){g.frame();await tick();if(g.director.active)up++;if(g.story.dialogueOpen&&i%60===0)g.click('.v03-dialogue-next');}
 assert.notEqual(g.step,step);assert.equal(up,0);await g.frames(60);assert.equal(g.director.covered,false,'the light comes back');
});
test('light to dark while the light body is still loading: the dark one is built once and is the one that stands',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E31/cave',load:()=>wait(1500)});t.after(()=>{g.dispose();restore();});
 g.party.update(0,{ready:true});await tick();assert.equal(g.bodies.made.some(body=>body.id==='apprentice-elena'),true);
 assert.ok(await play(g));assert.equal(g.key(),'E32/lab');await g.frames(80);
 assert.equal(g.party.ready,true);assert.equal(g.party.body('elena').id,'fallen-elena');assert.equal(g.bodies.made.filter(body=>body.id==='fallen-elena').length,1,'asked for once');
 assert.deepEqual(g.bodies.made.filter(body=>!body.disposed).map(body=>body.id).sort(),['fallen-elena','joachim']);
});
test('a party built anew while they stand in the picture: the same marks and poses in the new bodies',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E34/relief'});t.after(()=>{g.dispose();restore();});
 await g.until(()=>g.director.waiting);const before=g.director.inspect().people,old=g.director.person('e').body;
 g.party.release();await g.party.prepare();await g.frames(3);
 assert.equal(old.disposed,true);assert.notEqual(g.director.person('e').body,old);assert.equal(g.director.person('e').body.shown,true);assert.equal(g.director.person('j').body.shown,true);
 assert.deepEqual(g.director.inspect().people.map(({role,pose,x,z})=>({role,pose,x,z})),before.map(({role,pose,x,z})=>({role,pose,x,z})));
});
test('a quick reader: what a line asked while the picture was changing is not lost, and nothing goes up after the scene is over',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E23/well'});t.after(()=>{g.dispose();restore();});
 Object.assign(g.hero.position,{x:-4.4,z:-2.8});await g.until(()=>g.story.dialogueOpen);
 // Straight on, a line a frame.
 const at=5;for(let i=0;i<at;i++){g.click('.v03-dialogue-next');await g.frames(1);}
 await g.frames(30);assert.equal(g.director.inspect().cam,'palms');assert.equal(g.sky.hour,18.2);
 while(g.story.dialogueOpen){g.click('.v03-dialogue-next');g.frame();await tick();}
 await g.frames(90);assert.equal(g.director.active,false);assert.equal(g.director.covered,false);assert.equal(g.api.input.suspended,false);
});
test('a scene that ends while its next picture is still coming leaves the play alone',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E24/swap'});t.after(()=>{g.dispose();restore();});
 await g.until(()=>g.party.ready);
 const up=g.director.open({set:'gateNight',cam:'wide'});for(let i=0;i<20;i++)await g.frames(1);assert.equal(await up,true);
 g.director.line({cue:{set:'ward2',cam:'two'}});g.director.close(.1);await g.frames(60);
 assert.equal(g.director.active,false);assert.equal(g.director.covered,false);
});
test('whoever the next step has no place for leaves with the picture, not out of it',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const at of ['E22/cover','E28/vial','E30/dart','E30/rage']){
  const seen=[];let g=null;const member=id=>id==='halian'?{dispose(){seen.push(g.director.covered||g.director.night);}}:null;
  g=createChapter2({at,member});try{assert.ok(await play(g),at);await g.frames(60);assert.deepEqual(seen,[true],at+': he is gone, and nobody saw him go');}finally{g.dispose();}
 }
});
test('Rika’s model does not come: the story goes on without the bout',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E33/duel',fencer:async()=>{throw new Error('offline');}});t.after(()=>{g.dispose();restore();});
 assert.ok(await g.until(()=>g.key()==='E33/fear',2400));
 // Nor the turn and the second bout: what is said between them is still told.
 assert.ok(await play(g));assert.ok(await g.until(()=>g.key()==='E33/fall',900),g.key());
});
// A wolf stood in the rain behind the two of them, the red glint of its blow over the trees, and a chest shone beside them (seen in the game 2026-12-23).
test('no beast, no chest and no sign of a fight stands in a told picture; all are back when it is over',async t=>{
 quiet(t);const restore=useFrameClock(),g=createChapter2({at:'E25/rain'});t.after(()=>{g.dispose();restore();});
 const chests=[],wolf={active:true,kind:'wolf',brain:{hp:40},actor:{position:{x:900,y:0,z:900},/* beyond what HUSH keeps empty on that ride */shown:true,setEnabled(on){this.shown=on;}}};
 g.api.world.scene.metadata={};g.api.world.authoredPlacements={hideChests:on=>chests.push(on)};
 const at=g.story.log.step().at,p=g.api.getPlayer().position;p.x=at.x;p.z=at.z;
 assert.ok(await g.until(()=>g.director.active&&g.story.dialogueOpen,600));g.battle.encounters.push(wolf);await g.frames(2);
 assert.equal(wolf.actor.shown,false);assert.equal(typeof wolf.storyHold,'function');assert.equal(chests.at(-1),true);assert.equal(g.api.world.scene.metadata.toldScene,true);
 // Held once, not anew every frame (the lessons let go of what they hold every frame).
 const hold=wolf.storyHold;await g.frames(3);assert.equal(wolf.storyHold,hold);assert.equal(wolf.actor.shown,false);
 g.director.end();await g.frames(2);
 assert.equal(wolf.actor.shown,true);assert.equal(wolf.storyHold,null);assert.equal(chests.at(-1),false);
});
// Seen in the game on a slow machine (2026-12-23): her body was still on its way when the goblins came, and she lay dead before she stood there.
test('the goblins at the gate wait for the two of them; a model that never comes does not hold the story up',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);let free;const late=new Promise(done=>{free=done;});
 const at='E22/gate',stand=g=>{const s=g.story.log.step().at,p=g.api.getPlayer().position;p.x=s.x;p.z=s.z;};
 const g=createChapter2({at,load:()=>late});try{stand(g);await g.frames(300);assert.equal(g.party.ready,false);assert.equal(g.foes.made.length,0);free();assert.ok(await g.until(()=>g.party.ready,300));assert.ok(await g.until(()=>g.foes.made.length>0,300));}finally{g.dispose();}
 const never=createChapter2({at,load:()=>new Promise(()=>{})});try{stand(never);await never.frames(30*50);assert.ok(never.foes.made.length>0);}finally{never.dispose();}
});
// The public build stopped after Jena's line at the sickbed (2026-12-29): a villager's eyes stay where they were for a moment after a talk, and asked where "out" was when the set was gone.
test('a villager asked where he looks when the picture is down already looks nowhere, and the game goes on',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);
 for(const look of ['out','sky','e'])for(const [at,id,cue] of [['E22/ward','herbalist',{set:'cot',cam:'n',n:{look}}],['E28/vial','halian',{set:'backs',cam:'wide',h:{look}}]]){
  let eyes=null;const g=createChapter2({at,member:who=>who===id?{talk(on,to){if(on)eyes=to;}}:null});
  try{
   g.director.line({cue});assert.ok(await g.until(()=>g.director.active&&!g.director.covered&&eyes,900),at+' '+look);
   if(look!=='e')assert.ok(Number.isFinite(eyes()?.x),at+' '+look);
   g.director.end();await g.frames(2);assert.equal(g.director.active,false);assert.equal(eyes(),null,at+' '+look);
  }finally{g.dispose();}
 }
});
// 'lying/halian' is how Halian lies where the scene says `lying` (stage-villager.js poseOf). Who asks a pose by its name (who lies, who is asleep: the lens, the sword, the audit of who is seen) asks for the common one: in that the two may not differ.
test('a pose made for one body is a version of a common one, and lies, sleeps and stands as that does',()=>{
 const own=Object.keys(POSES).filter(name=>name.includes('/'));assert.ok(own.includes('lying/halian'));
 for(const name of own){const [common]=name.split('/');assert.ok(POSES[common],name);for(const key of ['lay','asleep','clip','rest'])assert.deepEqual(POSES[name][key],POSES[common][key],name+' '+key);}
});
