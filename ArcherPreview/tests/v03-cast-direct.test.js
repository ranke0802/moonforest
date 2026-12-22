import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {NullEngine,PBRMaterial,Quaternion,Scene} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {coverPreparation} from '../src/boss-preparation.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {createCastVisuals} from '../src/v03/cast-models.js';
import {WAGON_SEAT} from '../src/v03/wagon-model.js';
import {createLiePose,createCrouchPose,createPushPose,createFlailPose,createSitUpPose,createSquatPose,createRisePoses,createBodyContact,LIE_CHAINS,PUSH_CHAINS,STEP_CHAINS,CROUCH_CHAINS,FLAIL_CHAINS,SIT_UP_CHAINS,SQUAT_CHAINS,RISE_SIT_CHAINS,RISE_HAND_CHAINS,RISE_FEET_CHAINS,BODY_CONTACT} from '../src/v03/story-poses.js';
import {createSitPose,SIT_CHAINS} from '../src/v03/sit-pose.js';

// 2026-12-02 (user): the coachman, Halian and young Elena come with rigs and clips of their own.
// They load per actor (cast-direct.js) and go through the cast's behaviour, poses and cleanup.
const json=url=>{const b=readFileSync(url);return JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));};
const BASE=['Idle_Stand','Casual_Walk','Stand_and_Chat'];

test('shipped direct cast models: KTX2 colour, Meshopt, one skin, the cast clip names',()=>{
 for(const [key,spec] of Object.entries(DIRECT_CAST)){
  if(spec.file){assert.equal(key,'fallen-elena','the boss\'s own model, checked with public/assets');continue;}
  if(!existsSync(spec.url)){assert.equal(key,'driver','only the coachman may wait for its texture');continue;}
  const doc=json(spec.url);
  assert.deepEqual(new Set(doc.extensionsRequired),new Set(['KHR_texture_basisu','EXT_meshopt_compression']),key);
  assert.equal(doc.skins.length,1,key);
  // Chapter 2's two wear their own paintings (0.4): a sheet of their own for the face, 2048 at most.
  assert.equal(doc.images.length,spec.look.painted?2:1,key);
  const clips=new Set(doc.animations.map(a=>a.name));
  for(const clip of BASE)assert.ok(clips.has(clip),`${key}: ${clip}`);
  // Push_Wagon (2026-12-02, user): both hands on the wagon when it is righted.
  if(key==='driver'){assert.ok(clips.has('Sit_Ride'));assert.ok(clips.has('Talk_with_Hands_Open'));assert.ok(clips.has('Push_Wagon'));assert.ok(clips.has('Cheer'));assert.equal(clips.size,7,'only the clips the story plays');}
  const parts=doc.meshes.flatMap(mesh=>mesh.primitives).map(part=>doc.accessors[part.attributes.POSITION]),tall=Math.max(...parts.map(p=>p.max[1]))-Math.min(...parts.map(p=>p.min[1]));
  // Joachim's rig is bound in centimetres under an armature a hundred times its size.
  const unit=Math.max(...doc.nodes.map(node=>node.scale?.[1]??1));
  assert.ok(Math.abs(tall*(key==='joachim'?unit:1)-spec.height)<.02,`${key} height ${tall} x ${unit}`);
 }
});

async function decoders(){
 await MeshoptDecoder.ready;const saved=MeshoptCompression._Default;
 MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
 return ()=>{MeshoptCompression._Default=saved;};
}
// The shipped binary through the real Meshopt extension; only the KTX2 upload needs a GPU.
async function load(scene,url){
 const container=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(url)),'',{skipMaterials:true,fileName:'cast.glb'});
 const extra=new Set();
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0){const paint=new PBRMaterial('headless paint',scene);mesh.material=paint;extra.add(paint);}
 container.addAllToScene();
 const nodes=new Set([...container.meshes,...container.transformNodes]),rootNodes=[...nodes].filter(node=>!nodes.has(node.parent));
 const meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes,own:m=>extra.add(m),
  dispose(){for(const g of container.animationGroups)g.dispose();for(const m of meshes)if(!m.isDisposed())m.dispose(false,false);container.dispose();for(const m of extra)m.dispose(false,false);extra.clear();}};
}
const counts=scene=>({meshes:scene.meshes.length,materials:scene.materials.length,geometries:scene.geometries.length,transformNodes:scene.transformNodes.length,
 skeletons:scene.skeletons.length,animationGroups:scene.animationGroups.length,textures:scene.textures.filter(x=>x!==scene.environmentBRDFTexture).length,disposeObservers:scene.onDisposeObservable.observers.length});
const frames=(scene,n)=>{for(let i=0;i<n;i++)scene.onBeforeRenderObservable.notifyObservers(scene);};

test('a direct cast actor loads its own model, holds a pose under a story overlay and leaves nothing over four visits',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const restore=await decoders(),release=coverPreparation();t.after(()=>{release();restore();scene.dispose();engine.dispose();});
 let clock=0;const world={scene,shadows:null,lighting:null};
 const create=createCastVisuals({getWorld:()=>world,now:()=>clock,direct:{load,initializeDecoders:async()=>{}},
  loadRuntime:()=>{throw new Error('the shared runtime is not needed');}});
 const rounds=[];
 for(let visit=0;visit<4;visit++){
  const halian=create(scene,'chief-son',{id:'halian'});halian.place(1,0,2,.3);await halian.settled;
  const root=await halian.ensureModel();assert.ok(root,'model stands there');
  assert.ok(scene.animationGroups.every(g=>!g.isPlaying),'the cast samples clips itself');
  clock+=16;frames(scene,1);
  // Held: the same bones every frame; the story moves only the root.
  halian.hold('Stand_and_Chat',1.5);clock+=16;frames(scene,1);
  const hips=scene.transformNodes.find(n=>n.name==='mixamorig:Hips'),q=hips.rotationQuaternion.clone(),p=hips.position.clone();
  halian.place(3,0,4,.3);for(let i=0;i<5;i++){clock+=16;frames(scene,1);}
  assert.ok(hips.rotationQuaternion.equalsWithEpsilon(q,1e-6)&&hips.position.equalsWithEpsilon(p,1e-6),'held pose stays');
  assert.equal(root.position.x,3);
  // An overlay runs over the held clip every frame (the driver thrown from the bench).
  let calls=0;halian.overlay(()=>{calls++;return 0;});for(let i=0;i<3;i++){clock+=16;frames(scene,1);}
  assert.equal(calls,3);halian.overlay(null);halian.hold(null);
  assert.equal(halian.holding,null);
  clock+=16;frames(scene,1);
  halian.dispose();
  rounds.push(counts(scene));
 }
 for(const after of rounds.slice(1))assert.deepEqual(after,rounds[0]);
 assert.equal(scene.meshes.length,0);assert.equal(scene.skeletons.length,0);assert.equal(scene.animationGroups.length,0);
});

test('the coachman sits on the wagon bench: soles on the footboard, seat under him, back clear of the front wall',async t=>{
 const spec=DIRECT_CAST.driver;
 if(!existsSync(spec.url)){t.skip('coachman.glb waits for its KTX2 colour map');return;}
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const restore=await decoders(),release=coverPreparation();t.after(()=>{release();restore();scene.dispose();engine.dispose();});
 let clock=0;const world={scene,shadows:null,lighting:null};
 const create=createCastVisuals({getWorld:()=>world,now:()=>clock,direct:{load,initializeDecoders:async()=>{}},loadRuntime:()=>{throw new Error('unused');}});
 const driver=create(scene,'driver',{id:'driver'}),F=WAGON_SEAT.feet;
 // The wagon's root frame: heading +Z, so the seat spot is used as it is.
 driver.hold('Sit_Ride',0);driver.place(F[0],F[1],F[2],0);await driver.settled;clock+=16;frames(scene,2);
 const body=scene.meshes.find(m=>m.skeleton&&!m.metadata?.moonforestOutline&&m.getTotalVertices()>0);
 body.computeWorldMatrix(true);body.skeleton.prepare(true);
 const pos=body.getPositionData(true,false),world0=body.getWorldMatrix(),v={x:0,y:0,z:0};
 let soles=Infinity,back=Infinity;const m=world0.m;
 for(let i=0;i<pos.length;i+=3){
  v.x=pos[i]*m[0]+pos[i+1]*m[4]+pos[i+2]*m[8]+m[12];v.y=pos[i]*m[1]+pos[i+1]*m[5]+pos[i+2]*m[9]+m[13];v.z=pos[i]*m[2]+pos[i+1]*m[6]+pos[i+2]*m[10]+m[14];
  if(v.y<soles)soles=v.y;if(v.y>1.5&&v.z<back)back=v.z;
 }
 assert.ok(Math.abs(soles-.92)<.05,`soles at ${soles.toFixed(3)} (footboard top .92)`);
 assert.ok(back>1.12,`back at ${back.toFixed(3)} (front wall face 1.13)`);
 const hips=scene.transformNodes.find(n=>n.name==='mixamorig:Hips');hips.computeWorldMatrix(true);
 const h=hips.getAbsolutePosition();
 assert.ok(h.y>1.36&&h.y<1.36+.3,`hips over the bench top (${h.y.toFixed(3)})`);assert.ok(h.z>1.14&&h.z<1.6,'over the bench');
 // The story's bone poses (thrown and lying, sitting up, crouching, pushing the wagon) find every bone
 // they turn on the coachman's rig and pose it without errors (the look on screen is Fable's to tune).
 const actor=await driver.ensureModel(),nodes=scene.transformNodes;
 const names=new Set(nodes.map(n=>n.name));
 for(const row of BODY_CONTACT)assert.ok(names.has(row[0]),row[0]);
 for(const chains of [LIE_CHAINS,SIT_CHAINS,CROUCH_CHAINS,PUSH_CHAINS,STEP_CHAINS,FLAIL_CHAINS,SIT_UP_CHAINS,SQUAT_CHAINS,RISE_SIT_CHAINS,RISE_HAND_CHAINS,RISE_FEET_CHAINS])for(const row of chains)for(const name of Array.isArray(row)?row.slice(0,2):[row.twist,row.a,row.b].filter(Boolean))assert.ok(names.has(name),name);
 for(const make of [createLiePose,createSitPose,createCrouchPose,createPushPose,createFlailPose,createSitUpPose,createSquatPose]){
  const pose=make(actor,{nodes});assert.ok(pose.ready);
  pose.apply(1,.5);assert.ok(Number.isFinite(pose.feetAbove())&&pose.feetAbove()<2);
 }
 actor.computeWorldMatrix(true);hips.computeWorldMatrix(true);assert.ok(Number.isFinite(hips.getAbsolutePosition().y));
 // The rise: its poses lead into one another (each starts where the one before ends), and the fade
 // returns the posed joints to the clip exactly.
 for(let i=0;i<RISE_HAND_CHAINS.length;i++)assert.deepEqual(RISE_HAND_CHAINS[i][2],RISE_SIT_CHAINS.find(row=>row[0]===RISE_HAND_CHAINS[i][0])[3],'hand starts where sitting up ends');
 for(const row of RISE_FEET_CHAINS){const before=RISE_HAND_CHAINS.find(other=>other[0]===row[0]);if(before)assert.deepEqual(row[2],before[3],'feet start where the hand ends');}
 {
  const rise=createRisePoses(actor,{nodes}),arm=nodes.find(n=>n.name==='mixamorig:LeftArm'),before=arm.rotationQuaternion.clone();
  // (the squat pose above left the arm where the rise ends: the lying end of the first pose differs)
  rise.fade.keep();rise.sitUp.apply(1,0);
  assert.ok(Math.abs(Quaternion.Dot(arm.rotationQuaternion,before))<.9999,'the poses turned the arm');
  rise.fade.release(1);assert.ok(Math.abs(Quaternion.Dot(arm.rotationQuaternion,before))>.999999,'the fade put it back');
 }
 // The ground contact: a finite lift, and with the root raised by it no contact joint is under the ground.
 const contact=createBodyContact(actor,{nodes});assert.ok(contact.ready);
 const lift=contact.lift(.12);assert.ok(Number.isFinite(lift)&&Math.abs(lift)<2,`lift ${lift}`);
 actor.position.y+=lift-(actor.position.y-0);assert.ok(Math.abs(contact.lift(.12)-actor.position.y)<1e-6,'the lift is the root height over the ground');
 driver.dispose();assert.equal(scene.meshes.length,0);
});

test('the opening wagon ships with its bench and footboard; the driver data points at them',()=>{
 const doc=json(new URL('../src/v03/models/covered-wagon-seat-v2.glb',import.meta.url)),body=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
 const old=json(new URL('../src/v03/models/covered-wagon-shafts.glb',import.meta.url)),before=old.accessors[old.meshes[0].primitives[0].attributes.POSITION];
 // -v2 (2026-12-08): plus 3 own vertices for each of the 269 hem triangles remapped onto clean wood.
 assert.equal(body.count-before.count,168+269*3,'7 boards, 24 corners each, and the hem triangles');
 // The model's front is its -x (wagon-model.js turns it to the root's +Z): the footboard reaches 1.98 ahead.
 assert.ok(Math.abs(body.min[0]-(-1.98))<1e-4);assert.deepEqual(doc.materials.length,old.materials.length);
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.match(story,/hold\?\.\('Sit_Ride',0\)/);assert.match(story,/bench:WAGON_SEAT\.feet/);
 assert.match(readFileSync(new URL('../src/v03/wagon-model.js',import.meta.url),'utf8'),/models\/covered-wagon-seat-v2\.glb/);
});
