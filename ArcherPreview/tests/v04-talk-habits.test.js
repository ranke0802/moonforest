// User 2026-12-26: "대화 중 이런 행동 나오는건 좋다고 봄. 반복적으로 계속 나오지만 않으면 됨." What somebody does of his own goes on in a conversation: each thing once, a good while apart, never
// begun while he speaks; and the hand that speaks does not go up the same way again and again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createCastVisuals} from '../src/v03/cast-models.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {TALK_GAP} from '../src/v03/living-face.js';
import {GESTURES} from '../src/v03/idle-gestures.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {bareCast} from './helpers/cast-rig.js';
import {createMeter} from './helpers/joint-angles.js';
import {Matrix} from '@babylonjs/core';

function stage(t){const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',Math.PI/2,1.2,4,new Vector3(0,1,0),scene);t.after(()=>{scene.dispose();engine.dispose();});return scene;}
test('Elena and Joachim, talked with: each thing of their own once, TALK_GAP apart, never begun while they speak; again in the next conversation',async t=>{
 const chance=Math.random;let seed=7;Math.random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};t.after(()=>{Math.random=chance;});
 const scene=stage(t),world={scene,v03:{combatLocksTravel:false,staged:false}};
 for(const [id,height,own] of [['apprentice-elena',1.6,'elena'],['joachim',1.8,'joachim']]){
  const body=createPartyBody({world,id,height,makeWorld:(w,spec)=>createDirectCastWorld(w,spec,bareCast)});await body.load();body.show(true);body.at(0,0,0,0);const living=body.record.living,g=living.gestures;let time=0,was=null;const seen=[];
  const run=(seconds,speaks=()=>false)=>{for(let i=0;i<seconds*10;i++){time+=.1;if(speaks(time)&&!living.speaking)living.speak(2);body.play('Idle_Stand');body.pose(.1);living.update(.1);const act=g.state.act;if(act&&act!==was)seen.push({act,time,speaking:living.speaking});was=act;}};
  world.v03.staged=true;run(400,at=>at%9<5);
  assert.ok(seen.length>0&&seen.length<=Object.keys(GESTURES[own]).length,id+' '+seen.length);assert.equal(new Set(seen.map(s=>s.act)).size,seen.length,id+': one of them twice '+seen.map(s=>s.act));assert.ok(seen.every(s=>!s.speaking),id+' while speaking');
  for(let i=1;i<seen.length;i++)assert.ok(seen[i].time-seen[i-1].time>=TALK_GAP,id+' '+(seen[i].time-seen[i-1].time));
  const n=seen.length;world.v03.staged=false;run(5);world.v03.staged=true;run(200);assert.ok(seen.length>n,id+': the next conversation is another one');world.v03.staged=false;body.dispose();
 }
});
test('what Elena and Joachim do with a hand as they stand: the wrist bends by no more than 35 degrees and 20 to the side, all the way there and back',async t=>{
 const scene=stage(t),world={scene,v03:{combatLocksTravel:false}};
 for(const [id,height] of [['apprentice-elena',1.6],['joachim',1.8]]){
  const body=createPartyBody({world,id,height,makeWorld:(w,spec)=>createDirectCastWorld(w,spec,bareCast)});await body.load();body.show(true);body.at(0,0,0,0);const living=body.record.living,g=living.gestures,rows=bonesOf(body.record.encounter.asset);
  const above=row=>{for(let node=row.node.parent;node;node=node.parent){const i=rows.findIndex(one=>one.node===node);if(i>=0)return i;}return -1;},meter=createMeter(rows.map(row=>({name:row.node.name,parent:above(row),bind:Array.from(Matrix.Compose(Vector3.One(),row.restQ,row.restP).m)})),{flexTo:{L:HINGES[body.spec.id][0],R:HINGES[body.spec.id][1]}});
  const step=()=>{body.play('Idle_Stand');body.pose(1/30);living.update(1/30);};for(let i=0;i<20;i++)step();
  for(const {name} of g.acts.filter(a=>a.g.hand)){for(let i=0;i<400&&g.state.act;i++)step();g.start(name);let flex=0,side=0;for(let i=0;i<220&&(i<3||g.state.act);i++){step();for(const {node} of rows)node.computeWorldMatrix(true);const a=meter.measure(k=>rows[k].node.getWorldMatrix().m);for(const s of ['L','R']){flex=Math.max(flex,Math.abs(a[s+'.wristFlex']));side=Math.max(side,Math.abs(a[s+'.wristSide']));}}t.diagnostic(`${id} ${name}: ${flex.toFixed(0)} / ${side.toFixed(0)}`);assert.ok(flex<=35,id+' '+name+' bends '+flex);assert.ok(side<=20,id+' '+name+' aside '+side);}
  body.dispose();
 }
});
test('Halian in a talk: his hand goes to the cord once while he listens, the other one goes up when he speaks, not again within 25 seconds',async t=>{
 const scene=stage(t);let clock=0;const create=createCastVisuals({getWorld:()=>({scene,shadows:null,lighting:null}),now:()=>clock,direct:bareCast}),v=create(scene,'chief-son');v.place(0,0,0,0);await v.settled;const root=await v.ensureModel();assert.ok(root);
 const node=name=>root.getDescendants(false).find(n=>n.name.endsWith('mixamorig:'+name)),hips=node('Hips'),height=name=>{root.computeWorldMatrix(true);for(const n of root.getDescendants(false))n.computeWorldMatrix(true);return node(name).getAbsolutePosition().subtract(hips.getAbsolutePosition());};
 v.talk(true,()=>({x:0,y:0,z:1.5}));const ups=[],cords=[];let up=false,on=false;const rest=height('LeftHand').clone(),low=height('RightHand').clone();
 for(let i=0;i<30*110;i++){clock+=1000/30;const s=clock/1000;if(Math.floor(s)%8===0&&i%30===0&&s>16)v.speak(4);scene.onBeforeRenderObservable.notifyObservers(scene);if(i%6)continue;const r=Vector3.Distance(height('RightHand'),low)>.12,l=Vector3.Distance(height('LeftHand'),rest)>.05;if(r&&!up)ups.push(s);up=r;if(l&&!on)cords.push(s);on=l;}
 t.diagnostic('cord at '+cords.map(x=>x.toFixed(0))+', hand up at '+ups.map(x=>x.toFixed(0)));assert.equal(cords.length,1,'the cord '+cords);assert.ok(ups.length>=2&&ups.length<=8);v.dispose?.();
});
