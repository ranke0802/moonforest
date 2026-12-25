// The two-handed sword is how everybody fights in 0.4 (Rika, Joachim beside the player, the double, the rival): its pose
// is solved every frame for each of them. The skeleton is brought up to date once per pose (pose-matrices.js
// createJointLine) and not once per question asked of a joint; the pose is the same to the last bit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Matrix,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {createJointLine} from '../src/pose-matrices.js';
import {createWarriorRig} from './helpers/warrior-rig.js';
import {runSwordStates} from './helpers/sword-pose-run.js';

// Both ways of holding it: the arms as they were before 2026-12-25 (?swordarms=old), and two human arms (sword-arms.js), whose full walk is shorter by itself
// (1,373 matrices a pose: the arms are laid once and not eight times).
for(const [arms,walk] of [['old',1500],['human',1200]])test(`one refresh of the skeleton gives the very pose the full walk gave, for a small share of the matrices (${arms} arms)`,async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const make=async(name,freshOnce)=>{const rig=await createWarriorRig(scene,name),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false,freshOnce,arms});bio.setSwordScale(1.15);return {rig,bio,built:0};};
 const full=await make('full',false),fresh=await make('fresh',true),compose=Matrix.ComposeToRef;let built=0;
 Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};t.after(()=>{Matrix.ComposeToRef=compose;});
 const nodes=full.rig.container.transformNodes.map((node,i)=>[node,fresh.rig.container.transformNodes[i]]).filter(([node])=>node.rotationQuaternion);assert.ok(nodes.length>50);let poses=0,most=0;
 runSwordStates((frame,context,label)=>{
  for(const one of [full,fresh]){
   one.bio.restore();one.rig.root.position.set(Math.sin(frame*.01)*3,0,Math.cos(frame*.013)*2);one.rig.root.rotation.y=frame*.007;one.rig.animator.update(1/60);one.rig.root.computeWorldMatrix(true);
   const before=built;one.bio.apply(context);const n=built-before;one.built+=n;if(one===fresh)most=Math.max(most,n);
  }
  poses++;
  for(const [a,b] of nodes){const p=a.rotationQuaternion,q=b.rotationQuaternion;assert.ok(p.x===q.x&&p.y===q.y&&p.z===q.z&&p.w===q.w&&a.position.equals(b.position),`${label}: ${a.name}`);}
  for(const key of ['guardWorld','tipWorld','bladeEdgeWorld','leftTargetWorld'])assert.ok(full.bio.metrics[key].equals(fresh.bio.metrics[key]),label+': '+key);
  assert.equal(full.bio.metrics.minBodyClearanceMm,fresh.bio.metrics.minBodyClearanceMm,label);
  // What is drawn afterwards is the pose too: a joint nobody asked for in between is not left behind.
  if(frame%40===0){scene.render();for(const [a,b] of nodes)assert.ok(a.getAbsolutePosition().equals(b.getAbsolutePosition()),label+' drawn: '+a.name);}
 },{every:2});
 assert.ok(poses>1000);assert.ok(full.built/poses>walk,'the walk it replaces: '+Math.round(full.built/poses));
 assert.ok(fresh.built/full.built<220/1500,`${(fresh.built/full.built*100).toFixed(1)}% of the walk`);assert.ok(fresh.built/poses<220,Math.round(fresh.built/poses)+' matrices a pose');assert.ok(most<400,'dearest pose '+most);
});

test('the joint line builds each joint once, whatever was marked before, and says when a joint hangs elsewhere',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);const {TransformNode,Quaternion}=await import('@babylonjs/core');
 scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const chain=Array.from({length:5},(_,i)=>{const node=new TransformNode('n'+i,scene);node.position.y=1;node.rotationQuaternion=new Quaternion();return node;});for(let i=1;i<5;i++)chain[i].parent=chain[i-1];
 const other=new TransformNode('other',scene),line=createJointLine(chain[1],[chain[4],chain[2],null]);assert.equal(line.whole,true);assert.deepEqual(line.joints.map(n=>n.name),['n2','n3','n4']);
 assert.equal(createJointLine(chain[1],[other]).whole,false);assert.equal(createJointLine(null,[chain[2]]).whole,false);
 scene.render();
 // Turned without a mark (an animation writes that way), with a stale mark in the middle.
 chain[0].position.x=3;chain[1].rotationQuaternion.copyFrom(Quaternion.RotationAxis(new Vector3(0,0,1),Math.PI/2));chain[3].rotationQuaternion=Quaternion.RotationAxis(new Vector3(0,0,1),Math.PI/2);
 let built=0;const compose=Matrix.ComposeToRef;Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};
 try{line.freshen();}finally{Matrix.ComposeToRef=compose;}
 assert.ok(built<=6,'the top with what it hangs from, then each joint once: '+built);
 // One up from the ground, one up to the turned joint, two to its left (the turn lies them down), the last one down again.
 const seen=chain[4].getAbsolutePosition().clone();assert.ok(Vector3.Distance(seen,new Vector3(1,1,0))<1e-9,seen.toString());
 chain[4].computeWorldMatrix(true);assert.ok(seen.equals(chain[4].getAbsolutePosition()),'as the forced walk has it');
 engine.dispose();
});
