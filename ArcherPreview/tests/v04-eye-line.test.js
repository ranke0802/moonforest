// Eye to eye (user 2026-12-26: "엘레나가 마부의 눈을 보고 이야기하는게 아니라 머리 위를 보고 이야기하는 것도 어색함 고쳐줘"). Until that day she looked 22 degrees over the coachman's eyes, the
// villagers 5 to 9 under those of a grown man, the pupils 17 over them. Measured here on the real bodies: from the middle of the eyes, along the way the face looks, to theirs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshoptDecoder} from 'meshoptimizer';
import {ArcRotateCamera,NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import {readBinaryMapContainer} from '../src/map-container.js';
import {createDirectCastWorld,DIRECT_CAST} from '../src/v03/cast-direct.js';
import {createCastVisuals} from '../src/v03/cast-models.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {POSES,createActorPose} from '../src/v03/party/party-poses.js';
import {createPlayerGaze} from '../src/v03/player-gaze.js';
import {HINGES} from '../src/v03/joint-settle.js';
import {EYES} from '../src/v03/data/eye-line.js';
import {aimFace,createEyes,missed,readEyes} from '../src/v03/eye-line.js';
import {bareCast,decoders} from './helpers/cast-rig.js';

await MeshoptDecoder.ready;const D=180/Math.PI;
function stage(t){const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',.4,1.1,5,Vector3.Zero(),scene);const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a.at(-1))))warn(...a);};t.after(()=>{console.warn=warn;});return scene;}
// How many degrees past `to` the face looks.
const past=(eyes,to)=>{const a=new Vector3(),w=new Vector3();eyes.at(a,true);eyes.way(w,true);return missed(a,w,to)[0]*D;};

test('the table is what the face sheets and the bind poses say',async t=>{
 const scene=stage(t);await decoders();
 for(const [key,id] of [['driver','driver'],['chief-son','chief-son'],['vivian','vivian'],['guard','guard'],['trainee-boy','trainee-boy'],['trainee-girl','trainee-girl']]){
  const model=await readBinaryMapContainer(scene,readFileSync(DIRECT_CAST[id].url),'',{skipMaterials:true,fileName:key+'.glb'}),row=readEyes((await import(`../src/v03/data/cast-faces/${key}.js`)).default,model.meshes.find(mesh=>mesh.skeleton)),eye=new Vector3(...row.eye),ahead=new Vector3(...row.ahead);
  assert.ok(Vector3.Distance(eye,new Vector3(...EYES[key].eye))<.02,key+' eyes '+eye);assert.ok(Vector3.Dot(ahead,new Vector3(...EYES[key].ahead).normalize())>.995,key+' ahead '+ahead);model.dispose();
 }
});

test('the face is turned so that its eyes meet theirs, however near they are',()=>{
 const eye=new Vector3(.02,1.52,.13),head=new Vector3(0,1.42,0),neck=new Vector3(0,1.33,-.02),way=new Vector3(.1,-.1,1).normalize(),out={yaw:0,nod:0};
 for(const to of [new Vector3(.5,1.6,.45),new Vector3(-.6,1.1,.4),new Vector3(0,1.9,2),new Vector3(1.5,.6,.3)]){
  aimFace(out,{eye,way,head,neck,to,yawShare:.45,nodShare:.35});const h0=Math.atan2(way.x,way.z),p0=-Math.asin(way.y),spin=(share,nod)=>Quaternion.RotationAxis(new Vector3(Math.cos(h0+share*(out.yaw-h0)),0,-Math.sin(h0+share*(out.yaw-h0))),nod*(out.nod-p0)).multiply(Quaternion.RotationAxis(Vector3.Up(),share*(out.yaw-h0)));
  const at=neck.add(head.subtract(neck).applyRotationQuaternion(spin(.45,.35))).add(eye.subtract(head).applyRotationQuaternion(spin(1,1))),looks=way.clone().applyRotationQuaternion(spin(1,1));assert.ok(missed(at,looks,to)[0]*D<.6,to+': '+missed(at,looks,to)[0]*D);
 }
});

test('a villager who is spoken to looks into the eyes of whoever stands there, small or tall',async t=>{
 const scene=stage(t);let clock=0,eyes=null;const create=createCastVisuals({getWorld:()=>({scene}),direct:bareCast,now:()=>clock}),her=create(scene,'driver');her.place(0,0,0,.3);await her.settled;
 const model=await readBinaryMapContainer(scene,readFileSync(DIRECT_CAST.driver.url),'',{skipMaterials:true,fileName:'d.glb'}),row=readEyes((await import('../src/v03/data/cast-faces/driver.js')).default,model.meshes.find(mesh=>mesh.skeleton));model.dispose();eyes=createEyes(scene.transformNodes,'driver',row);
 const at=new Vector3(),frames=n=>{for(let i=0;i<n;i++){clock+=[17,17,33][i%3];scene.render();}};
 for(const y of [1.66,1.50,1.10]){const to={x:.8,y:0,z:1.3,eyes(out){out.x=this.x;out.y=y;out.z=this.z;return true;}};her.talk(true,()=>to);frames(260);assert.ok(past(eyes,{x:.8,y,z:1.3})<2,y+': '+past(eyes,{x:.8,y,z:1.3}));}
 // His own eyes, for whoever looks at him: where he has been put since he was last drawn too (the wagon rolls).
 assert.equal(her.eyes(at),true);const was=at.clone(),fresh=new Vector3();eyes.at(fresh,true);assert.ok(Vector3.Distance(at,fresh)<1e-4);her.place(.4,.2,0,.3);her.eyes(at);assert.ok(Math.abs(at.x-was.x-.4)<1e-3&&Math.abs(at.y-was.y-.2)<1e-3);
});

test('on the wagon’s bench, on her heels, on her feet: she looks him in the eyes, not over his hat',async t=>{
 const scene=stage(t),body=createPartyBody({world:{scene},id:'apprentice-elena',height:1.6,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();t.after(()=>body.dispose());body.show(true);
 const joints=body.rig.joints,eyes=body.record.living.eyes,rig=createActorPose(body.root,{nodes:joints.map(j=>j.node),height:1.6,bones:joints,hinge:HINGES['moonforest-apprentice-elena'],eyes});assert.ok(eyes?.known);
 // where his eyes are from hers: beside her on the bench; a sitting man before her; a tall one
 for(const [name,x,y,z] of [['bench',.55,1.13,.32],['kneel',.1,.95,.75],['stand',.3,1.68,1.0],['stand',-.2,1.05,1.3],['bench',-.55,1.2,.5]]){
  rig.set(POSES[name],{cut:true});rig.reset();body.play('Idle_Stand');const to=new Vector3(x,y,z);let raise=0;
  for(let i=0;i<110;i++){body.at(0,raise,0,0);body.pose(1/30);raise=rig.apply(1/30,{look:to,facing:0});}
  assert.ok(past(eyes,to)<5,`${name} ${to}: ${past(eyes,to).toFixed(1)}`);
 }
});

test('the hero of chapter 1 too: a child, somebody who sits, a tall man',async t=>{
 const {createWarriorRig}=await import('./helpers/warrior-rig.js'),scene=stage(t),rig=await createWarriorRig(scene),gaze=createPlayerGaze({actor:rig.root,nodes:rig.container.transformNodes}),eyes=createEyes(rig.container.transformNodes,'warrior'),at=new Vector3();assert.equal(gaze.eyes(at),true);assert.ok(at.y>1.3&&at.y<1.6,'her eyes '+at.y);
 for(const [x,y,z] of [[.1,1.07,1.4],[-.2,1.2,1.5],[.3,1.72,1.45],[.7,1.5,1.2]]){
  const to={x,y,z};gaze.setTarget({x,y:0,z},1.7,out=>{out.x=x;out.y=y;out.z=z;return true;});for(let i=0;i<150;i++){gaze.restore();rig.animator.update(1/60);gaze.apply(1/60,true);}
  assert.ok(past(eyes,to)<5,`${x} ${y} ${z}: ${past(eyes,to).toFixed(1)}`);
 }
});
