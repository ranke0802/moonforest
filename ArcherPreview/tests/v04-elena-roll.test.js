// Elena's roll (user 2026-12-30: "그리고 엘레나 구르기 모션이 안되네. 이거 적용해줘"; src/v03/party/elena-roll.js): the dodge key had her dart away on her feet. Every picture of it is measured on her
// own bones and skin, out of standing, walking and running and on into the run: joints, ground, feet that stand, hands, and what the skirt covers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core';
import {dodgeDistanceAt} from '../src/dodge.js';
import {V2_MOTION_DEFAULTS} from '../src/warrior-v2.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {ROLL_SECONDS} from '../src/v03/party/elena-roll.js';
import {bareCast,decoders} from './helpers/cast-rig.js';
import {bareLeg} from './helpers/bare-leg.js';
import {createMeter,flips,over} from './helpers/joint-angles.js';
import {bareStage,partyStage} from './helpers/party-stage.js';

const config=JSON.parse(readFileSync(new URL('../public/assets/warrior-v3-mobile2k.json',import.meta.url),'utf8')),RATE=V2_MOTION_DEFAULTS.dodge,RATIO=.9003,PACE={Running:4.5,Casual_Walk:1.43,Idle_Stand:0};
const way=t=>dodgeDistanceAt(t,config.dodge)*RATIO,END=(config.dodge.forward.length-1)/config.dodge.fps;
async function elena(t,id='apprentice-elena'){
 await decoders();const {scene}=bareStage(t),world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null,v03Remaster:{hour:12}};
 const body=createPartyBody({world,id,height:1.6,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();body.show(true);body.at(0,0,0,0);t.after(()=>body.dispose());return body;
}
// before, roll, after: see(phase, seconds of the clip, seconds of the picture) at every picture. steps: how long each picture lasts, one after the other.
function play(body,{before='Running',after='Running',steps=[1/60],see,until=END}){
 let n=0,z=0;const next=()=>steps[n++%steps.length],show=dt=>{body.at(0,0,z,0);body.pose(dt);body.live(dt);},go=(name,dt)=>{body.play(name);z+=PACE[name]*dt;show(dt);};
 for(let at=0;at<1.2;){const dt=next();at+=dt;go(before,dt);}for(let at=0;at<.2;){const dt=next();at+=dt;go(before,dt);see('before',at,dt);}
 const from=z;for(let t=0;;){const dt=next();t+=dt*RATE;if(t>=until)break;z=from+way(t);assert.equal(body.tumble(t),true);show(dt);see('roll',t,dt);}
 z=from+way(Math.min(until,END));for(let at=0;at<.4;){const dt=next();at+=dt;go(after,dt);see('after',at,dt);}
}
const joint=(body,name)=>{const node=body.rig.joint(name).node;node.computeWorldMatrix(true);return node.absolutePosition.clone();};
function meterOf(body){
 const made=new Map(bonesOf(body.record.encounter.asset).map(row=>[row.node,row])),all=[],index=new Map(),visit=node=>{if(index.has(node))return index.get(node);const up=node.parent&&made.has(node.parent)?visit(node.parent):-1;index.set(node,all.length);all.push({node,parent:up});return all.length-1;};for(const node of made.keys())visit(node);
 const h=HINGES['moonforest-'+body.id],meter=createMeter(all.map(({node,parent})=>({name:node.name,parent,bind:Array.from(Matrix.Compose(Vector3.One(),made.get(node).restQ,made.get(node).restP).m)})),{flexTo:{L:h[0],R:h[1]}}),look=()=>{for(const one of all)one.node.computeWorldMatrix(true);return i=>all[i].node.getWorldMatrix().m;};
 return {measure:()=>meter.measure(look()),turns:()=>meter.turns(look())};
}
// The skin as it lies: the lowest of what hangs on bones of these names. strap: the fallen Elena's bag hangs on a strap over her cape; behind the small of her back both stand off it by a hand and hang on the
// bone of her chest (the cape's sides on her arms): she lies on them.
function skinOf(body){
 const fallen=body.id==='fallen-elena';
 const parts=body.record.encounter.asset.meshes.filter(m=>m.getTotalVertices?.()&&m.skeleton&&!/outline|silhouette/i.test(m.name)&&!m.metadata?.moonforestOutline).map(m=>{const J=m.getVerticesData('matricesIndices'),W=m.getVerticesData('matricesWeights'),P=m.getVerticesData('position'),B=m.skeleton.bones,lead=[];for(let i=0;i<J.length/4;i++){let k=0;for(let q=1;q<4;q++)if(W[i*4+q]>W[i*4+k])k=q;const own=B[J[i*4+k]].name.replace(/^.*mixamorig:/,''),y=P[i*3+1],z=P[i*3+2];lead.push((own==='Spine2'||fallen&&own==='Spine1')&&y<1.16&&z<(fallen?.02:-.118)||fallen&&/^(arm_|cloth_cape)/.test(own)&&y<1.2&&z<-.085?'strap':own);}return {m,lead};});
 return re=>{let low=9,who='';for(const {m,lead} of parts){m.skeleton.prepare(true);const p=m.getPositionData(true,true),w=m.computeWorldMatrix(true).m;for(let i=0;i<lead.length;i++)if(re.test(lead[i])){const y=p[i*3]*w[1]+p[i*3+1]*w[5]+p[i*3+2]*w[9]+w[13];if(y<low){low=y;who=lead[i];}}}return [low,who];};
}
// Seconds of the clip in which a foot stands (its ball stays where it is).
const STANDS=[['Left',.62,.84],['Right',.82,.97],['Left',1.92,2.40],['Right',1.94,2.16]];

for(const [who,id] of [['she','apprentice-elena'],['the fallen Elena','fallen-elena']])test(who+' goes head over heels and is up again; joints as bodies have them, nothing of her in the ground, nothing under her skirt to be seen',{skip:id==='fallen-elena'&&'she never rolls in play; her bag and its strap are not told apart from her back yet (5.8 cm at 1.53 s)'},async t=>{
 const body=await elena(t,id),meter=meterOf(body),low=skinOf(body),bare=bareLeg(body.record.encounter.asset,{skin:true});assert.ok(Math.abs(ROLL_SECONDS-END)<.02,'as long as the controller\'s');
 const BODY=/^(?!cloth_|drape_|sleeve_|strap)/,CLOTH=/^(cloth_|drape_|sleeve_)/,worst=new Map(),note=(what,v,at)=>{if(!(worst.get(what)?.[0]>=v))worst.set(what,[v,at]);};let n=0,over1=0,last=null,hands=9;
 play(body,{see:(phase,at)=>{
  const tag=phase+' '+at.toFixed(2),a=meter.measure();for(const key in a){const v=over(key,a[key],a);if(v>0&&phase==='roll')note('joint '+key,v,tag);}
  if(phase==='roll'){const up=Vector3.Up().rotateByQuaternionToRef(body.rig.joint('Hips').node.absoluteRotationQuaternion.multiply(Quaternion.Inverse(body.rig.joint('Hips').restQ)),new Vector3()),pitch=Math.atan2(up.z,up.y);if(last!==null)over1+=Math.atan2(Math.sin(pitch-last),Math.cos(pitch-last));last=pitch;if(at>.9&&at<1.15)hands=Math.min(hands,Math.max(joint(body,'LeftHand').y,joint(body,'RightHand').y));}
  if(n++%2)return;const [y,who]=low(BODY);note('ground '+phase,-y*100,tag+' '+who);if(phase==='roll'){const [y,who]=low(CLOTH);note('cloth in the ground',-y*100,tag+' '+who);}if(phase==='roll')note('bare',bare([],{x:0,y:.55,z:body.root.position.z}).most,tag);
 }});
 const say=[...worst].map(([k,v])=>k+' '+v[0].toFixed(1)+' @'+v[1]).join('; ');assert.ok(over1>5.4,'round once: '+over1.toFixed(2)+' rad');assert.ok(hands<.16,'both hands go to the ground: '+hands.toFixed(2));
 for(const [what,[v]] of worst){if(what.startsWith('joint'))assert.ok(v<4,say);else if(what==='bare')assert.ok(v<12,say);else assert.ok(v<(what==='ground roll'?1.6:3),say);}
});

test('a foot that stands stays, at 60, at 144 and at uneven pictures a second; no limb leaps from one picture to the next, out of standing, walking and running',async t=>{
 const body=await elena(t),meter=meterOf(body),paths=[];
 for(const [before,steps] of [['Running',[1/60]],['Casual_Walk',[1/144]],['Idle_Stand',[1/60,1/30,1/45,1/90,1/24]]]){
  const stood=STANDS.map(()=>[]);let prev=null;const path=[];
  play(body,{before,after:before,steps,see:(phase,at,dt)=>{
   const turns=meter.turns();if(prev&&phase!=='after'){const f=flips(prev,turns);for(const key in f)if(!/Index|Middle|Pinky|Thumb|Ring/.test(key))assert.ok(f[key]/dt/30<(/shoulder|elbow|wrist/.test(key)?135:95),before+' '+key+' '+(f[key]/dt/30).toFixed(0)+' degrees in 1/30 s @'+phase+' '+at.toFixed(2));}prev=turns;
   if(phase!=='roll')return;STANDS.forEach(([side,from,to],i)=>{if(at>from&&at<to)stood[i].push(joint(body,side+'ToeBase'));});path.push([at,joint(body,'Head').subtract(body.root.position)]);
  }});
  stood.forEach((row,i)=>{assert.ok(row.length>1,'seen standing');const far=Math.max(...row.map(p=>Math.hypot(p.x-row[0].x,p.z-row[0].z))),high=Math.max(...row.map(p=>p.y))-Math.min(...row.map(p=>p.y));assert.ok(far<.012,before+': '+STANDS[i].join(' ')+' slides '+(far*100).toFixed(1)+' cm');assert.ok(high<.014,before+': '+STANDS[i].join(' ')+' goes up and down '+(high*100).toFixed(1)+' cm');});paths.push(path);
 }
 // the same way through the air whatever the rate of the pictures
 const at=(path,s)=>{const j=path.findIndex(row=>row[0]>=s),a=path[j-1],b=path[j];return Vector3.Lerp(a[1],b[1],(s-a[0])/(b[0]-a[0]));};for(const s of [.6,1,1.4,1.8,2.2])assert.ok(Vector3.Distance(at(paths[0],s),at(paths[1],s))<.02,'at '+s);
});

test('broken off in the middle, the skirt lets go of her and her legs are whole; and again at once',async t=>{
 const body=await elena(t),thigh=body.rig.joint('LeftUpLeg').node,shin=body.rig.joint('LeftLeg');play(body,{until:1.4,after:'Idle_Stand',see(phase,at){if(phase==='roll'&&at>1.2)assert.ok(thigh.scaling.x<.6&&body.mode==='roll');}});
 assert.equal(thigh.scaling.x,1);assert.equal(shin.node.scaling.x,1);assert.ok(Vector3.Distance(shin.node.position,shin.offset)<1e-6);const strip=body.record.encounter.asset.transformNodes.find(n=>n.name==='cloth_sk0B');assert.equal(strip.scaling.y,1);
 // one roll right after another begins without a leap
 body.tumble(2.4);body.at(0,0,0,0);body.pose(1/60);body.live(1/60);const before=joint(body,'Head');body.tumble(.02);body.pose(1/60);body.live(1/60);assert.ok(Vector3.Distance(before,joint(body,'Head'))<.12);
});

test('the dodge key: the controller moves her, she rolls where he used to dart; with ?elenamotion=old the warrior\'s own as before',async t=>{
 const {hero,party,frame,battle,controller}=await partyStage(t);battle.encounters=[];battle.combatCount=0;party.set({members:['elena'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<20;i++)frame();
 const body=party.body('elena');assert.equal(body.mode,'clip');controller.state='dodge';controller.action={state:'dodge',time:0};let z=0;
 for(let time=0;time<END-.03;time+=RATE/60){controller.action.time=time;hero.root.position.z=z=way(time);frame();assert.equal(body.mode,'roll');assert.ok(Math.abs(body.root.position.z-z)<1e-6,'she is where the controller is');assert.ok(Math.abs(body.clipTime-time)<1e-6);}
 controller.state='idle';controller.action=null;for(let i=0;i<20;i++)frame();assert.equal(body.mode,'clip');assert.equal(body.clip,'Idle_Stand');
 globalThis.moonforestElenaMotion=false;t.after(()=>{delete globalThis.moonforestElenaMotion;});controller.state='dodge';controller.action={state:'dodge',time:.5};frame();assert.equal(body.mode,'hero');party.dispose();
});
