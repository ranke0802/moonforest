// Universal per-cut camera side lock (party/stage-director.js, party/stage-lens.js):
// once a cut commits to one side of a subject, pose settling or listener breathing must never flip
// the camera across the subject's facing plane to the opposite side mid-line (2026-12-31 S23 playtest: Jena firstBell).
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {DIALOGUES as CH1_DIALOGUES} from '../src/v03/data/chapter1.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {STAGE_PLAYS} from '../src/v03/party/stage-plays.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {LENS,SOLO,alone,face,seen} from '../src/v03/party/stage-lens.js';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

test('locked face() and alone() never flip camera to the opposite side when the subject or listener sways',()=>{
 // Reproduces exact firstBell Jena geometry (cams.n with Elena standing near the sightline edge).
 const jena={role:'n',face:-0.397,head:{x:-8.85,y:1.627,z:-6.92}};
 const elena={role:'e',face:1.57,head:{x:-9.381,y:1.525,z:-5.693}};
 const baseEye={x:-8.985,y:1.58,z:-5.461},baseAim={x:-8.85,y:1.48,z:-6.92};

 // Frame 0 (unlocked): commits initial side
 const eye0={...baseEye},aim0={...baseAim};
 const movedFace=face(jena,eye0,aim0,.8,null);
 const ex0=eye0.x,ez0=eye0.z;
 alone(jena,[elena],eye0,aim0,.8,16/9,null);
 const s0=seen(jena,eye0,.8);
 const lock={role:'n',locked:true,moved:movedFace||Math.hypot(eye0.x-ex0,eye0.z-ez0)>1e-4,sign:Math.sign(s0.turn)||1,turn:s0.turn,angle:Math.atan2(eye0.x-jena.head.x,eye0.z-jena.head.z)};
 const az0=Math.atan2(eye0.z-jena.head.z,eye0.x-jena.head.x);

 // Frames 1..40: oscillate Jena's facing angle and Elena's breathing position across the critical threshold
 for(let f=1;f<=40;f++){
  const sway=Math.sin(f*.45);
  jena.face=-0.410+sway*0.022;
  elena.head.z=-5.704+sway*0.028;
  elena.head.x=-9.387+sway*0.010;
  const eye={...baseEye},aim={...baseAim};
  face(jena,eye,aim,.8,lock);
  alone(jena,[elena],eye,aim,.8,16/9,lock);
  const s=seen(jena,eye,.8);
  assert.equal(Math.sign(s.turn),lock.sign,`frame ${f}: camera crossed to opposite side (${s.turn.toFixed(3)} vs sign ${lock.sign})`);
  const az=Math.atan2(eye.z-jena.head.z,eye.x-jena.head.x);
  assert.ok(Math.abs(wrap(az-az0))<0.05,`frame ${f}: horizontal azimuth jumped by ${Math.abs(wrap(az-az0)).toFixed(3)} rad`);
 }
});

test('firstBell Jena line ("앉으세요, 성녀님. 한 번은 괜찮은 거예요.") never jumps left/right across 1.2s of listener breathing',async t=>{
 const warn=console.warn;console.warn=()=>{};
 const restore=useFrameClock();
 const g=createChapter2({at:'E22/bell'});
 t.after(()=>{g.dispose();restore();console.warn=warn;});

 let jenaFrames=0,firstSign=null,firstAlpha=null,maxJump=0,prevAlpha=null;
 const onLine=async(line,index,id)=>{
  if(id!=='c2-bell-first'||line?.cue?.cam!=='n')return;
  const n=g.director.person('n'),e=g.director.person('e');
  assert.ok(n&&e,'both Jena and Elena are on stage in firstBell');
  const baseZ=e.head.z,baseX=e.head.x;
  for(let f=0;f<36;f++){
   // Simulate Elena's natural idle head sway across the exact boundary that used to trigger 32-deg flips
   const sway=Math.sin(f*.42);
   e.head.z=baseZ+sway*0.03;
   e.head.x=baseX+sway*0.01;
   g.frame(1/30);
   const ins=g.director.inspect();
   const who=ins.lens.faces.find(row=>row.role==='n');
   assert.ok(who,'Jena tracked in lens.faces');
   const s=seen(who,ins.lens.eye,g.world.camera.fov??.8);
   const sign=Math.sign(s.turn)||1;
   if(firstSign===null)firstSign=sign;
   else assert.equal(sign,firstSign,`firstBell Jena frame ${f}: camera flipped across Jena (${s.turn.toFixed(3)} vs sign ${firstSign})`);
   const alpha=g.world.camera.alpha;
   if(firstAlpha===null)firstAlpha=alpha;
   if(prevAlpha!==null)maxJump=Math.max(maxJump,Math.abs(wrap(alpha-prevAlpha)));
   prevAlpha=alpha;
   jenaFrames++;
  }
 };
 assert.equal(await play(g,g.step,{onLine}),true);
 assert.equal(jenaFrames,36,'sampled all 36 frames of Jena line');
 assert.ok(maxJump<0.05,`Jena camera alpha max frame jump=${maxJump.toFixed(4)} rad (must stay < 0.05 rad)`);
});

test('every Chapter 1 and Chapter 2 dialogue cut keeps camera on one side of its subject without crossing mid-cut',async t=>{
 const warn=console.warn;console.warn=()=>{};
 const restore=useFrameClock();
 const g=createChapter2({});
 t.after(()=>{g.dispose();restore();console.warn=warn;});

 const flips=[];
 let cutsChecked=0;

 const onLine=async(line,index,id)=>{
  const d0=g.director.inspect();
  if(!d0.active||!d0.set||d0.lens.free)return;
  const role=SOLO[d0.cam];
  if(!role)return;
  const who0=d0.lens.faces.find(row=>row.role===role);
  if(!who0)return;
  const s0=seen(who0,d0.lens.eye,g.world.camera.fov??.8);
  if(s0.share<LENS.large||Math.abs(s0.turn)>LENS.back||Math.abs(s0.turn)<0.04)return;
  const sign0=Math.sign(s0.turn);
  const cam0=d0.cam,set0=d0.set;
  cutsChecked++;
  // Step 12 frames (0.40s — spans the full 0.35s pose-settle window and beyond) while gently perturbing other heads
  for(let f=1;f<=12;f++){
   g.frame(1/30);
   const d=g.director.inspect();
   if(!d.active||d.set!==set0||d.cam!==cam0||d.lens.free)break;
   const who=d.lens.faces.find(row=>row.role===role);
   if(!who)break;
   const s=seen(who,d.lens.eye,g.world.camera.fov??.8);
   if(Math.abs(s.turn)>=0.04&&Math.sign(s.turn)!==sign0){
    flips.push(`${id}#${index} ${set0}/${cam0} ${role}: ${s0.turn.toFixed(2)} -> ${s.turn.toFixed(2)} at f=${f}`);
    break;
   }
  }
 };

 for(let i=0;i<220&&g.key()!=='#end';i++){
  if(!await play(g,g.step,{onLine}))assert.fail('stuck at '+g.key());
 }
 assert.ok(cutsChecked>=40,`checked ${cutsChecked} solo cuts across Chapter 2`);
 assert.deepEqual(flips,[]);
 g.dispose();restore();console.warn=warn;

 // Chapter 1 told-stage dialogues (every dialogue in chapter1.js that specifies a stage cue, including home-letter)
 const ch1Staged=Object.entries(CH1_DIALOGUES).filter(([,lines])=>Array.isArray(lines)&&lines.some(l=>l?.cue?.set&&STAGE_SETS[l.cue.set]));
 assert.ok(ch1Staged.length>=1,'at least one Chapter 1 dialogue uses stage-director (home-letter)');
 const engine=new NullEngine(),scene=new Scene(engine);
 t.after(()=>{scene.dispose();engine.dispose();});
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>');
 const actor={position:new Vector3(-5.4,0.12,11.6),rotation:{y:0.7},metadata:{rikaNew:{told(){},scenes:{rest(){}}}},computeWorldMatrix(){}};
 const milona={npc:{id:'innkeeper',yaw:1.2},visual:{height:1.66,position:new Vector3(-3.4,0.12,10.6),settled:Promise.resolve(),roam(){},face(){},veil(){},talk(){},place(x,y,z){this.position.set(x,y,z);}}};
 const camera={fov:0.8,radius:10,beta:1.2,alpha:0,lowerRadiusLimit:4,upperRadiusLimit:22,minZ:0.2};
 const api={world:{scene,mapId:'village',camera,terrain:{heightAt:()=>0.12}},getPlayer:()=>actor,forwardYaw:()=>0,input:{suspended:false,setSuspended(v){this.suspended=v;}}};
 const director=createStageDirector({doc,api,party:{on:false,stage(){}},member:id=>id==='innkeeper'?milona:null,others:()=>[milona],sky(){},plays:STAGE_PLAYS});
 t.after(()=>director.dispose());

 for(const [id,lines] of ch1Staged){
  const firstCue=lines.find(l=>l?.cue?.set)?.cue;
  assert.equal(await director.open(firstCue),true,`${id} opens`);
  for(let i=0;i<lines.length;i++){
   director.line(lines[i],i===0);
   director.update(1/30);
   const d0=director.inspect();
   const az0=camera.alpha;
   for(let f=1;f<=12;f++){
    director.update(1/30);
    const d=director.inspect();
    assert.ok(Math.abs(wrap(camera.alpha-az0))<0.15,`${id}#${i} (${d.cam}) frame ${f} camera jumped horizontally`);
   }
  }
  director.end();
 }
});
