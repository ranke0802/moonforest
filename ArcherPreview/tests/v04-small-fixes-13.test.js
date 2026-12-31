// Three small visual fixes (item 13, 2026-12-31):
// 1. Steep hill beside cherry road: lkThrough projects along lkToward (not p.xz alone) so leaf flecks do not stretch vertically, and lean ground evaluates lkSky(N) in fragment for relief in shade.
// 2. E31/door (night in the rain): village pets (especially adventurer-dog near the inn door) are hidden via set.hide / stageHidden and restored cleanly after.
// 3. c2-farewell (cheek & lets): Joachim's dark gloved hand turns broadside toward the camera and gets moonlight rim separation via forgeToon, cleaned up on other shots and close().
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {TransformNode,Vector3} from '@babylonjs/core';
import {LOOK_LIGHT_GLSL} from '../src/v03/look/sky-glsl.js';
import {LEAN_BODY} from '../src/v03/look/ground-cache-glsl.js';
import {ACT4A_SETS} from '../src/v03/data/chapter2/stage-act4a.js';
import {ACT3} from '../src/v03/data/chapter2/act3.js';
import {createVillagePets,VILLAGE_PETS} from '../src/v03/village-pets.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {SEEN} from '../src/v03/party/plays/act3-farewell.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';

const cuesOf=id=>{const out=[];let cue=null;for(const row of ACT3[id])if(Array.isArray(row)){out.push(cue);cue=null;}else cue={...cue,...row};return out;};

test('hillside: lkThrough projects along lkToward and lean ground shades sky light with fragment normal N',()=>{
 const fn=LOOK_LIGHT_GLSL.slice(LOOK_LIGHT_GLSL.indexOf('float lkThrough('),LOOK_LIGHT_GLSL.indexOf('vec2 lkShadeOn('));
 assert.match(fn,/vec2 lp=p\.xz-p\.y\*\(lkToward\.xz\/max\(lkToward\.y,\.42\)\);/,'sun-ray projection breaks vertical stripe stretching on steep slopes');
 assert.doesNotMatch(fn,/texture2D\(lkTile,p\.xz/,'lkThrough never reads lkTile by raw p.xz alone');
 assert.match(LEAN_BODY,/lkSky\(N\)\*\(1\.-shut_\)/,'lean ground computes sky light from bumped fragment normal N');
 assert.doesNotMatch(LEAN_BODY,/vLgSky\.rgb/,'lean ground no longer drops relief in shade by using flat vertex vLgSky.rgb');
});

test('E31/door hides village pets (no dog clipped in lower-left corner) and restores them on close',async t=>{
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented|moonwort|holy-emblem/.test(String(a[1]??a[0])))warn(...a);};t.after(()=>{console.warn=warn;});
 for(const p of VILLAGE_PETS)assert.ok(ACT4A_SETS.door.hide.includes('v03-pet-'+p.id),'door hides '+p.id);
 const {scene}=bareStage(t),{document}=parseHTML('<html><body><main id="app"></main></body></html>');
 const world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},navigation:{free:()=>true,segmentClear:()=>true,constrain(){}}};
 const dogRoot=new TransformNode('v03-pet-adventurer-dog',scene);dogRoot.setEnabled(false);
 const posed=[];
 const pets=createVillagePets(world,{models:{'adventurer-dog':'adventurer-dog'},view:{prepare(){},hidden:()=>false},load:async()=>({root:dogRoot,pose(_x,_y,_z,_yaw,_w,_r,vis){posed.push(vis);dogRoot.setEnabled(vis);},dispose(){dogRoot.dispose();}})});
 t.after(()=>pets.dispose());
 const player={x:-4.1,y:0,z:13.9};
 for(let i=0;i<5;i++){pets.update(1/30,player);await new Promise(r=>setImmediate(r));}
 assert.equal(dogRoot.isEnabled(false),true,'dog visible in normal village play');
 // Open door set: stage-director marks stageHidden and disables dogRoot; pets.update must not wake it.
 const actor={position:new Vector3(0,0,10),rotation:{y:0}};
 const director=createStageDirector({doc:document,api:{world,input:{setSuspended(){}},getPlayer:()=>actor,forwardYaw:()=>0},party:{on:true,active:'elena',body:()=>null,stage(){}}});
 t.after(()=>director.dispose());
 const restore=useFrameClock();t.after(restore);
 let opened=false;void director.open({set:'door',cam:'front'}).then(()=>{opened=true;});
 for(let i=0;i<900&&!opened;i++){passTime(1000/30);director.update(1/30);pets.update(1/30,player,{told:true,pictured:true});await new Promise(r=>setImmediate(r));}
 assert.equal(opened,true,'door set opened');
 assert.equal(dogRoot.metadata?.stageHidden,true,'door marks pet node stageHidden');
 assert.equal(dogRoot.isEnabled(false),false,'dog stays hidden during E31/door');
 // Close door set: stageHidden cleared and pet becomes visible again.
 director.end();
 assert.equal(dogRoot.metadata?.stageHidden,undefined,'stageHidden cleared on close');
 pets.update(1/30,player);
 assert.equal(dogRoot.isEnabled(false),true,'dog restored after E31/door');
});

test('c2-farewell: Joachim gloved hand turns broadside to camera with moonlight rim in cheek/lets and cleans up afterward',async t=>{
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a[1]??a[0])))warn(...a);};t.after(()=>{console.warn=warn;});
 const {scene}=bareStage(t),{document}=parseHTML('<html><body><main id="app"></main></body></html>');
 const world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0}},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena','apprentice-elena',1.6],['joachim','joachim',1.8]]){
  const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);
 }
 const restore=useFrameClock(),actor={position:new Vector3(0,0,46),rotation:{y:0}};
 const director=createStageDirector({doc:document,api:{world,input:{setSuspended(){}},getPlayer:()=>actor,forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:v=>{act=v;}}});
 t.after(()=>{restore();director.dispose();for(const b of bodies.values())b.dispose();});
 const frame=async()=>{passTime(1000/30);director.update(1/30);act?.draw(1/30,bodies);for(const b of bodies.values())b.live(1/30);await new Promise(r=>setImmediate(r));};
 const cues=cuesOf('c2-farewell');
 let up=false;void director.open(cues[0]).then(()=>{up=true;});for(let i=0;i<900&&!up;i++)await frame();for(let i=0;i<30&&director.covered;i++)await frame();
 const j=bodies.get('joachim'),jMeshes=()=>j.root.getChildMeshes(false).filter(m=>m.metadata?.npcLook);
 assert.ok(jMeshes().every(m=>!m.metadata.forgeToon),'no moonlight override on his shot');
 // Cheek shot: broadside hand + moonlight rim active
 director.line({cue:cues[3]});for(let i=0;i<36;i++)await frame();
 assert.ok(jMeshes().some(m=>m.metadata.forgeToon===true&&m.metadata.forgeHearthGlow<0),'moonlight rim active on Joachim in cheek');
 const jHand=j.rig.joint('LeftHand').node,jMid=j.rig.joint('LeftHandMiddle1').node,jTh=j.rig.joint('LeftHandThumb1').node;
 for(const n of [jHand,jMid,jTh])n.computeWorldMatrix(true);
 const f=jMid.absolutePosition.subtract(jHand.absolutePosition).normalize(),th=jTh.absolutePosition.subtract(jHand.absolutePosition);
 th.subtractInPlace(f.scale(Vector3.Dot(th,f))).normalize();
 const palm=Vector3.Cross(f,th).normalize();
 // Cheek camera world eye from SEEN.cheek (set at 0.6, 59.2, yaw 0)
 const eye=new Vector3(.6+SEEN.cheek.eye[0],SEEN.cheek.eye[2],59.2+SEEN.cheek.eye[1]);
 const toCam=eye.subtract(jHand.absolutePosition).normalize();
 assert.ok(Math.abs(Vector3.Dot(f,toCam))<.55,'fingers are not foreshortened straight into the camera: '+Vector3.Dot(f,toCam).toFixed(2));
 assert.ok(Math.abs(Vector3.Dot(palm,toCam))>.65,'broad back/palm plane faces camera cleanly: '+Vector3.Dot(palm,toCam).toFixed(2));
 // Lets shot: rim stays active
 director.line({cue:cues[4]});for(let i=0;i<15;i++)await frame();
 assert.ok(jMeshes().some(m=>m.metadata.forgeToon===true&&m.metadata.forgeHearthGlow<0),'moonlight rim active on Joachim in lets');
 // Above shot & close: rim cleaned up completely
 director.line({cue:cues[5]});for(let i=0;i<10;i++)await frame();
 assert.ok(jMeshes().every(m=>!m.metadata.forgeToon&&m.metadata.forgeHearthGlow===undefined),'moonlight rim cleared on above shot');
 director.end();
 assert.ok(jMeshes().every(m=>!m.metadata.forgeToon),'moonlight rim stays clear after close');
});
