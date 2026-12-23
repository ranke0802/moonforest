// The poses of chapter 2's told scenes (party-poses.js), on Joachim's shipped skeleton: the rig is brought up to date once
// per frame instead of once per joint asked, and every joint stands where the full walk put it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Matrix,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {POSES,createActorPose,layBody} from '../src/v03/party/party-poses.js';
import {bareCast} from './helpers/cast-rig.js';

test('every pose, every change between two of them, with a look and with reaching hands: the same joints for far fewer matrices',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const make=async(id,kept)=>{const body=createPartyBody({world:{scene},id,height:1.7,makeWorld:(world,spec)=>createDirectCastWorld(world,spec,bareCast)});await body.load();body.show(true);return {body,rig:createActorPose(body.root,{nodes:body.rig.joints.map(joint=>joint.node),height:1.7,kept}),raise:0,built:0,frames:0};};
 // All loaded before the first frame: the preparation shares each frame's budget, and here nobody draws the next one.
 const sets=[];for(const id of ['joachim','apprentice-elena'])sets.push([id,await make(id,false),await make(id,true)]);
 for(const [id,full,kept] of sets){
  const pairs=full.body.rig.joints.map((joint,i)=>[joint,kept.body.rig.joints[i]]);
  const compose=Matrix.ComposeToRef;let built=0;Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};
  try{
   const names=Object.keys(POSES),look=new Vector3(1.2,1.1,.9),grip={left:new Vector3(.25,1.0,.35),right:new Vector3(-.1,1.05,.4)};let frame=0;
   for(const [i,name] of [...names,...names.slice().reverse()].entries()){
    const pose=POSES[name];for(const one of [full,kept])one.rig.set(pose,{cut:i%5===0});
    for(let step=0;step<16;step++){
     frame++;
     for(const one of [full,kept]){
      const at={x:Math.sin(frame*.02),y:.2,z:.4,yaw:frame*.01,height:1.7,raise:one.raise},{body,rig}=one;
      body.at(at.x,at.y+one.raise,at.z,at.yaw);body.play(pose.clip,{rate:pose.at!==undefined?0:1,loop:!pose.once,time:pose.at??0});body.pose(1/30);if(pose.lay)layBody(at,body.root);
      const before=built;one.raise=rig.apply(1/30,{look:i%3?look:null,down:i%4?0:.42,facing:at.yaw,reach:i%2?grip:null});one.built+=built-before;one.frames++;
      // As the director does: set down on what touches the ground, then the head is asked for.
      if(!pose.lay&&Math.abs(body.root.position.y-(at.y+one.raise))>1e-4){body.root.position.y=at.y+one.raise;body.root.computeWorldMatrix(true);}rig.head.computeWorldMatrix(true);
     }
     assert.equal(full.raise,kept.raise,name);assert.ok(full.rig.head.absolutePosition.equals(kept.rig.head.absolutePosition),name+': head');
     for(const [a,b] of pairs){const p=a.node.rotationQuaternion,q=b.node.rotationQuaternion;assert.ok(p.x===q.x&&p.y===q.y&&p.z===q.z&&p.w===q.w,`${id} ${name}: ${a.name}`);}
     if(step===15){scene.render();for(const [a,b] of pairs)assert.ok(a.node.getAbsolutePosition().equals(b.node.getAbsolutePosition()),`${id} ${name} drawn: ${a.name}`);}
    }
   }
  }finally{Matrix.ComposeToRef=compose;}
  assert.ok(full.built/full.frames>350,'the walk it replaces: '+Math.round(full.built/full.frames));assert.ok(kept.built/kept.frames<140,Math.round(kept.built/kept.frames)+' matrices a pose');
  full.body.dispose();kept.body.dispose();
 }
});

test('a joint is looked up by its name once, however often a scene asks',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const {TransformNode,Quaternion}=await import('@babylonjs/core');const root=new TransformNode('root',scene);let asked=0;
 const nodes=['mixamorig:Neck','mixamorig:Head','mixamorig:LeftHand'].map(name=>{const node=new TransformNode(name,scene);node.parent=root;node.rotationQuaternion=new Quaternion();Object.defineProperty(node,'name',{get(){asked++;return name;}});return node;});
 const rig=createActorPose(root,{nodes});assert.equal(rig.find('mixamorig:LeftHand'),nodes[2]);assert.equal(rig.find('mixamorig:Nobody'),null);const before=asked;
 for(let i=0;i<50;i++){rig.find('mixamorig:LeftHand');rig.find('mixamorig:Nobody');}assert.equal(asked,before);
});
// 2026-12-23: with her knees drawn up they came through her long skirt; and the leather behind a seated man stood out like a plate.
test('who sits: her knees stay under her skirt, the leather behind him hangs',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const {ACT1}=await import('../src/v03/data/chapter2/act1.js'),{ACT2}=await import('../src/v03/data/chapter2/act2.js'),{ACT3}=await import('../src/v03/data/chapter2/act3.js'),{ACT4}=await import('../src/v03/data/chapter2/act4.js'),{STAGE_SETS}=await import('../src/v03/data/chapter2/stage.js');
 const taken={e:new Set(),j:new Set()};for(const set of Object.values(STAGE_SETS))for(const role of ['e','j'])if(set.pose?.[role])taken[role].add(set.pose[role]);
 for(const act of [ACT1,ACT2,ACT3,ACT4])for(const rows of Object.values(act))for(const row of rows)if(!Array.isArray(row))for(const role of ['e','j'])if(row[role]?.pose)taken[role].add(row[role].pose);
 for(const [role,id,height] of [['e','apprentice-elena',1.6],['j','joachim',1.8]]){
  const body=createPartyBody({world:{scene},id,height,makeWorld:(world,spec)=>createDirectCastWorld(world,spec,bareCast)});await body.load();body.show(true);const rig=createActorPose(body.root,{nodes:body.rig.joints.map(joint=>joint.node),height}),at=name=>{const {node}=body.rig.joint(name);node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};let sat=0;
  for(const name of taken[role]){const pose=POSES[name];if(pose.rest!=='all'||pose.lay)continue;rig.set(pose,{cut:true});rig.reset();let raise=0;
   for(let i=0;i<60;i++){body.at(0,raise,0,0);body.play('Idle_Stand');body.pose(1/60);raise=rig.apply(1/60,{facing:0});body.root.position.y=raise;body.root.computeWorldMatrix(true);body.record.cloth.update(1/60);}
   const hips=at('Hips');if(role==='e'){assert.ok(Math.max(at('LeftLeg').y,at('RightLeg').y)<hips.y+.03,name+': a knee over the waist of her skirt');sat++;continue;}
   if(!pose.sits)continue;sat++;const lean=i=>{const a=at('cloth_ts'+i+'A'),b=at('cloth_ts'+i+'B');return Math.atan2(Math.hypot(b.x-a.x,b.z-a.z),a.y-b.y);};
   for(const i of [3,4,5])assert.ok(lean(i)<.75,`${name}: strip ${i} behind him leans ${lean(i).toFixed(2)}`);assert.ok(lean(0)>1.2,name+': in front it lies on his thighs');}
  assert.ok(sat>=3,role+' sits in '+sat+' poses');body.dispose();
 }
});
