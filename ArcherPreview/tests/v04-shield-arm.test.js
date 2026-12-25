// The shield on her arm (user 2026-12-25: "리카의 방패가 팔을 뚫고 들어감"): the board stays out of her body in every clip, and what a blow meets is, to the
// last bit, what it met before anything was moved (v03/shield-seat.js, joint-care.js, shield-judge.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {CharacterAnimator} from '../src/animation.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {configurePlayerSize} from '../src/player-dimensions.js';
import {shieldIntercepts} from '../src/player-strikes.js';
import {WolfV02ShieldSweep} from '../src/wolf-v02-shield.js';
import {careForClips} from '../src/v03/joint-care.js';
import {createJudgedShield} from '../src/v03/shield-judge.js';
import {seatShield} from '../src/v03/shield-seat.js';
import {createScabbardStance} from '../src/v03/scabbard-stance.js';
import {installWarriorJumpClips} from '../src/v03/warrior-jump-clips.js';
import {loadWarriorContainer,warriorConfig} from './helpers/warrior-rig.js';
import {createShieldDepth} from './helpers/shield-depth.js';

const JUMPS=JSON.parse(readFileSync(new URL('../src/v03/data/warrior-jump-clips.json',import.meta.url))),LEFT=['LeftShoulder','LeftArm','LeftForeArm','LeftHand'];
async function rika(t,on){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const asset=await loadWarriorContainer(scene),config=warriorConfig(),root=new TransformNode('rika',scene);asset.addAllToScene();for(const g of asset.animationGroups)g.stop();for(const n of [...asset.meshes,...asset.transformNodes])if(!n.parent)n.parent=root;configurePlayerSize(root,config,{warrior:true});
 const care=()=>on&&careForClips(asset,{id:'warrior-v3',scene,on:true,keep:/^Left/});if(on)seatShield(asset);care();
 const animator=new CharacterAnimator(asset.animationGroups,config.animations,{bindingCacheSize:Object.keys(config.animations).length,prewarmBindings:true}),{groups}=installWarriorJumpClips(asset,JUMPS);care();for(const [name,group] of Object.entries(groups))animator.addClip(name,group);
 const nodes=[...asset.transformNodes,...asset.meshes],board=nodes.find(n=>n.name==='Bunnyguard_Shield');return {scene,asset,root,animator,nodes,board};
}
const LINES=[];for(let k=0;k<24;k++)for(const y of [.3,.7,1.1,1.5])for(const d of [.9,1.6])for(const to of [.8,1.1])LINES.push([new Vector3(Math.sin(k*Math.PI/12)*d,y,Math.cos(k*Math.PI/12)*d),new Vector3(0,to,0)]);
const bits=(a,b)=>{const p=a.computeWorldMatrix(true).m,q=b.computeWorldMatrix(true).m;for(let i=0;i<16;i++)if(p[i]!==q[i])return false;return true;};

test('no part of her stands in the board by half a centimetre, in any clip',async t=>{
 const {asset,root}=await rika(t,true),deep=createShieldDepth(asset),sampler=createCinematicPoseSampler({asset,actor:root,config:{animations:{idle:'Idle_02'}}}),was=await rika(t,false),before=createShieldDepth(was.asset),old=createCinematicPoseSampler({asset:was.asset,actor:was.root,config:{animations:{idle:'Idle_02'}}});
 old.sample([{clipId:'Run_03',time:.53,weight:1}],0,false);assert.ok(before()>3,'the run as it came: '+before().toFixed(1));
 for(const group of asset.animationGroups){const seconds=(group.to-group.from)/(group.targetedAnimations[0].animation.framePerSecond||60);
  for(let i=0;i<=seconds*12;i++){const time=Math.min(seconds,i/12);sampler.sample([{clipId:group.name,time,weight:1}],0,false);const d=deep();assert.ok(d<.5,`${group.name} ${time.toFixed(2)}: ${d.toFixed(2)} cm`);}}
});

test('a blow meets the shield where it always did: every clip and every change between them, to the last bit',async t=>{
 const a=await rika(t,false),b=await rika(t,true),judged=createJudgedShield(b);let lines=0,other=0,seen=0,far=0,frames=0;
 const play=(state,seconds)=>{const loop=state==='idle'||state==='run',actionId=loop?null:++frames;for(let f=0;f<seconds*30;f++){for(const x of [a,b]){x.animator.transition(state,{clipTime:loop&&f?undefined:f/30,loop,actionId});x.animator.update(1/30);x.scene._animate(0);}
  assert.ok(bits(a.board,judged),`${state} ${f}`);assert.ok(judged.judged,`${state} ${f}: by the arm from before`);b.board.computeWorldMatrix(true);
  for(const at of [[0,.95,0],[0,-.95,0],[.6,0,0]])far=Math.max(far,Vector3.Distance(Vector3.TransformCoordinates(Vector3.FromArray(at),a.board.getWorldMatrix()),Vector3.TransformCoordinates(Vector3.FromArray(at),b.board.getWorldMatrix())));
  for(const [from,to] of LINES){const was=shieldIntercepts(from,to,a.board);lines++;if(was!==shieldIntercepts(from,to,judged))other++;if(was!==shieldIntercepts(from,to,b.board))seen++;}}};
 for(const state of Object.keys(a.animator.clips)){if(state==='idle')continue;play('idle',.3);play(state,Math.min(a.animator.durations[state],2.5));if(state!=='run')play('run',.2);}
 play('slash',.06);play('dodge',.06);play('idle',.3);
 assert.ok(lines>200000);assert.equal(other,0);assert.ok(seen>500,'by the board as it is seen it would not have been: '+seen);assert.ok(far<.18,'seen and judged are apart by '+(far*100).toFixed(1)+' cm');
 const [p,q]=[a.board,judged].map(board=>{const sweep=new WolfV02ShieldSweep();assert.ok(sweep.warm(board));return sweep.profile;});assert.deepEqual(q,p,'the face a wolf is pushed with');
});

test('with the sword drawn, sheathed or at rest as well, and looking changes nothing that is seen',async t=>{
 const a=await rika(t,false),b=await rika(t,true),c=await rika(t,true),all=[a,b,c],read=[];for(const x of all){x.stance=createScabbardStance({scene:x.scene,actor:x.root,nodes:x.nodes,freshOnce:true});x.stance.setShieldNonCombat('arm-low');x.animator.transition('idle',{clipTime:0,loop:true});x.animator.update(0);x.stance.setMode('noncombat',{instant:true});}
 const judged=createJudgedShield({...b,stance:()=>b.stance}),left=LEFT.map(name=>a.nodes.find(n=>n.name==='mixamorig:'+name));
 for(const [mode,moving,sprinting,seconds] of [['noncombat',false,false,.5],['noncombat',true,false,.6],['noncombat',true,true,.4],['combat',false,false,1.6],['combat',true,false,.5],['noncombat',true,false,1.1],['combat',true,false,.4],['combat',false,false,.8],['noncombat',false,false,1.2]]){
  for(const x of all){x.stance.restore();x.stance.setMode(mode);x.animator.transition(moving?'run':'idle',{clipTime:0,loop:true});}
  for(let f=0;f<seconds*60;f++){for(const x of all){x.stance.restore();x.animator.update(1/60);x.scene._animate(0);x.root.computeWorldMatrix(true);if(x===a)a.arm=left.map(node=>({node,now:node.rotationQuaternion.clone(),came:node.rotationQuaternion.clone()}));x.stance.apply({dt:1/60,state:moving?'run':'idle',moving,sprinting});}
   // her own arm put through the stance once more, without what is done to a pose afterwards: the stance as it was
   read.length=0;if(!a.stance.judge(a.arm,(p,q)=>p.equals(q),()=>read.push(a.board.computeWorldMatrix(true).clone())))read.push(a.board.computeWorldMatrix(true).clone());
   const m=judged.computeWorldMatrix(true).m;for(let i=0;i<16;i++)if(m[i]!==read[0].m[i])assert.fail(`${mode} ${moving} ${f}`);assert.ok(judged.judged);
   const moved=b.nodes.find((node,i)=>{const p=node.rotationQuaternion,q=c.nodes[i].rotationQuaternion;return !node.position.equals(c.nodes[i].position)||p&&!p.equals(q);});assert.equal(moved?.name,undefined);}}
});
