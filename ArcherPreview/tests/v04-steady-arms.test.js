// User 2026-12-26, on his phone: "요아힘이 검술 사용할 때 팔이 부들부들 떨림". Joachim wears the warrior's pose (party-rig.js), and where his elbow stood, how his hand lay on the grip and how
// his arm was turned about itself were found anew each frame, 30 to 100 degrees apart. A shake is what is left of a movement when a parabola through five
// frames is taken from it: his is to be no more than hers, whose movement it is, at uneven frames too.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import {createLeverController} from '../src/longsword-review/lever-controller.js';
import {HILTS} from '../src/longsword-review/sword-arms.js';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createSwordPilot} from '../src/v03/attract-pilot.js';
import {createWarriorRig} from './helpers/warrior-rig.js';
import {bareCast} from './helpers/cast-rig.js';

const BONES=['RightArm','RightForeArm','RightHand','LeftArm','LeftForeArm','LeftHand'];
// What is left at the middle one of five frames.
function left(ts,ys){
 const T=ts.map(t=>(t-ts[2])*20),s=[0,0,0,0,0],b=[0,0,0];T.forEach((t,i)=>{let p=1;for(let k=0;k<5;k++){s[k]+=p;if(k<3)b[k]+=p*ys[i];p*=t;}});
 const det=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]),A=[[s[0],s[1],s[2]],[s[1],s[2],s[3]],[s[2],s[3],s[4]]];
 return ys[2]-det(A.map((r,i)=>[b[i],r[1],r[2]]))/det(A);
}
async function bout(t,steps,frames){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const rig=await createWarriorRig(scene,'warrior'),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false});bio.setSwordScale(1.15);
 const world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},body=createPartyBody({world,id:'joachim',height:1.8,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();body.show(true);body.follow(rig.container,{cut:true});
 rig.animator.transition('idle',{loop:true});let seed=7;const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
 const lever=createLeverController({}),pilot=createSwordPilot({random}),foe={x:0,y:0,z:2.6},aim=new Vector3(),actions={move(){},dodge(){},attack(){}},hers=name=>rig.nodes.find(node=>node.name.endsWith(':'+name));
 const both=[[body.rig.joint('Spine2').node,BONES.map(name=>body.rig.joint(name).node)],[hers('Spine2'),BONES.map(hers)]],rows=[];let time=0,off=0;
 for(let i=0;i<frames;i++){
  const dt=steps[i%steps.length]/1000;time+=dt;foe.x=Math.sin(time*.5)*2.4;foe.z=Math.cos(time*.5)*2.4;aim.set(foe.x,1,foe.z);
  pilot.update(dt,{player:rig.root.position,target:foe,foe:{radius:1},cameraAlpha:0,actions,lever});lever.step(dt,{});bio.restore();rig.animator.update(dt);rig.root.computeWorldMatrix(true);
  bio.apply({leverState:lever.state,floorY:0,targetWorldPos:aim,walk:null,bindPull:null});body.pose(dt,{carrier:rig.root});
  rows.push({time,of:both.map(([chest,bones])=>{chest.computeWorldMatrix(true);const back=Quaternion.Inverse(chest.absoluteRotationQuaternion);return bones.map(bone=>{bone.computeWorldMatrix(true);return [bone.absolutePosition.subtract(chest.absolutePosition).applyRotationQuaternion(back),Vector3.Right().applyRotationQuaternion(back.multiply(bone.absoluteRotationQuaternion)).scaleInPlace(.1)];});})});
  // His right palm is on the hilt all the same.
  const held=HILTS.get(hers('RightHand'));if(held?.right&&i>30){const hand=both[0][1][2],at=Vector3.TransformCoordinates(held.at[0],hers('RightHand').getWorldMatrix());off=Math.max(off,Vector3.Distance(hand.absolutePosition,at));}
 }
 const shake=(who,bone,k)=>{let sum=0;for(let i=2;i<rows.length-2;i++){const five=rows.slice(i-2,i+3),ts=five.map(row=>row.time);for(const axis of 'xyz')sum+=left(ts,five.map(row=>row.of[who][bone][k][axis]))**2;}return Math.sqrt(sum/(rows.length-4))*1000;};
 return {off,his:BONES.map((_,b)=>[shake(0,b,0),shake(0,b,1)]),hers:BONES.map((_,b)=>[shake(1,b,0),shake(1,b,1)])};
}
for(const [name,steps] of [['60 frames a second',[1000/60]],['uneven frames, as on a phone',[16,16,33,16,50]]])test('Joachim’s arms shake no more than the warrior’s, whose movement it is: '+name,async t=>{
 const {his,hers,off}=await bout(t,steps,1200),sum=(rows,k)=>rows.reduce((s,row)=>s+row[k],0),told=JSON.stringify({his,hers},(_,v)=>typeof v==='number'?+v.toFixed(1):v);
 // Until then: turns 1.7 times hers, his right upper arm alone 2.7 times; elbows 1.5 times.
 assert.ok(sum(his,1)<sum(hers,1)*1.12,'turns '+told);assert.ok(sum(his,0)<sum(hers,0)*1.15,'places '+told);
 for(let b=0;b<BONES.length;b++)assert.ok(his[b][1]<Math.max(...hers.map(row=>row[1]))*1.1,BONES[b]+' '+told);
 assert.ok(off<.21,'wrist to hilt (as before) '+(off*1000).toFixed(0)+' mm');
});
