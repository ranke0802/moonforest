// The calm and the guarding stance with the scabbard (v03/scabbard-stance.js) is solved every frame for the warrior, also
// while Joachim borrows her pose and while Elena is played and nobody sees her. The skeleton is brought up to date once per
// pose (pose-matrices.js createJointLine), not once per question asked of a joint; the pose is the same to the last bit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Matrix,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createScabbardStance} from '../src/v03/scabbard-stance.js';
import {createWarriorRig} from './helpers/warrior-rig.js';

test('the steady stances build a small share of the matrices and give the very same pose',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const make=async(name,freshOnce)=>{const rig=await createWarriorRig(scene,name);return {rig,stance:createScabbardStance({scene,actor:rig.root,nodes:rig.nodes,freshOnce}),built:0};};
 const full=await make('full',false),fresh=await make('fresh',true),compose=Matrix.ComposeToRef;let built=0;
 Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};t.after(()=>{Matrix.ComposeToRef=compose;});
 const nodes=full.rig.container.transformNodes.map((node,i)=>[node,fresh.rig.container.transformNodes[i]]).filter(([node])=>node.rotationQuaternion);assert.ok(nodes.length>50);
 const calm={full:0,fresh:0,poses:0,most:0};
 const phases=[['noncombat',false,false],['noncombat',true,false],['noncombat',true,true],['combat',false,false],['combat',true,false],['combat',false,false],['noncombat',false,false]];
 for(const [mode,moving,sprinting] of phases){
  for(const one of [full,fresh]){one.stance.restore();one.stance.setMode(mode);one.rig.animator.transition(moving?'run':'idle',{clipTime:0,loop:true});}
  for(let frame=0;frame<150;frame++){
   let steady=true;
   for(const one of [full,fresh]){
    one.stance.restore();one.rig.root.position.set(Math.sin(frame*.01)*3,0,Math.cos(frame*.013)*2);one.rig.root.rotation.y=frame*.007;one.rig.animator.update(1/60);one.rig.root.computeWorldMatrix(true);
    const drawing=one.stance.transitioning,before=built;one.stance.apply({dt:1/60,state:moving?'run':'idle',moving,sprinting});const n=built-before;if(drawing||one.stance.transitioning)steady=false;else if(one===full)calm.full+=n;else{calm.fresh+=n;calm.most=Math.max(calm.most,n);}
   }
   if(steady)calm.poses++;
   const label=`${mode} ${moving?'running':'standing'} ${frame}`;
   for(const [a,b] of nodes){const p=a.rotationQuaternion,q=b.rotationQuaternion;assert.ok(p.x===q.x&&p.y===q.y&&p.z===q.z&&p.w===q.w&&a.position.equals(b.position),`${label}: ${a.name}`);}
   // What is drawn afterwards is the pose too: a joint nobody asked for in between is not left behind.
   if(frame%10===0){scene.render();for(const [a,b] of nodes)assert.ok(a.getAbsolutePosition().equals(b.getAbsolutePosition()),label+' drawn: '+a.name);}
  }
 }
 assert.ok(calm.poses>600);const share=calm.fresh/calm.full;t.diagnostic(`matrices a pose ${Math.round(calm.full/calm.poses)} -> ${Math.round(calm.fresh/calm.poses)}, dearest ${calm.most}`);
 assert.ok(share<.3,'share '+share.toFixed(2));assert.ok(calm.most<200,'dearest pose '+calm.most);
});
