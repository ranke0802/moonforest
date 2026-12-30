// Her shoulders in the guards (author, 2026-12-30, a guard seen from above: "사람 어깨가 이렇게 될 순 없지 않나?"): the chest turns to the side the hilt is on and the collar bone goes only as far as one goes;
// it is not the arm that reaches across the chest. Reckoned here from the joints as they are drawn, without a word of the code that puts them there (page/src/motions/stance.js, page/src/scapula.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '@babylonjs/core';
import {GUARD_SECTORS} from '../src/longsword-review/meisterhau-data.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

const D=Math.PI/180,GUARDS=[...GUARD_SECTORS.map(g=>g.id),'zwerch_hub'];
// degrees: the collar bone ahead, back, up, down; an upper arm past straight ahead to the other side; the chest against the pelvis about the upright. Half a degree for the reckoning
const LIMIT=Object.freeze({ahead:25,back:20,up:35,down:8,across:45,trunk:35,soft:.6});
// a joint as it is drawn: its place, and its turn out of the bind pose
const at=(rig,name)=>{const j=rig.joint(name),line=[];for(let n=j.node;n?.computeWorldMatrix;n=n.parent)line.unshift(n);for(const n of line)n.computeWorldMatrix(true);return {p:j.node.getAbsolutePosition().clone(),turn:j.node.absoluteRotationQuaternion.multiply(Quaternion.Inverse(j.restQ)).normalize()};};
const seen=(v,turn)=>v.rotateByQuaternionToRef(Quaternion.Inverse(turn),new Vector3()).normalize(),yaw=q=>{const f=new Vector3(0,0,1).rotateByQuaternionToRef(q,new Vector3());return Math.atan2(f.x,f.z)/D;},wrap=a=>((a+540)%360)-180;
function shoulders(rig){
 const chest=at(rig,'Spine2'),hips=at(rig,'Hips'),out={trunk:wrap(yaw(chest.turn)-yaw(hips.turn))};
 ['Left','Right'].forEach((s,i)=>{const side=i?-1:1,C=rig.joint(s+'Shoulder'),A=rig.joint(s+'Arm'),rest=A.restP.subtract(C.restP).normalize(),a=at(rig,s+'Arm'),bone=seen(a.p.subtract(at(rig,s+'Shoulder').p),chest.turn),arm=seen(at(rig,s+'ForeArm').p.subtract(a.p),chest.turn);
  out[s]={ahead:(Math.atan2(bone.z,bone.x*side)-Math.atan2(rest.z,rest.x*side))/D,up:(Math.asin(bone.y)-Math.asin(rest.y))/D,across:Math.asin(Math.max(-1,Math.min(1,-arm.x*side)))/D};});
 return out;
}
const beyond=(x,arms=true)=>{const L=LIMIT,e=L.soft,out=[];if(Math.abs(x.trunk)>L.trunk+e)out.push('chest against pelvis '+x.trunk.toFixed(1));
 for(const s of ['Left','Right']){const v=x[s];if(v.ahead>L.ahead+e||v.ahead<-L.back-e)out.push(`${s} collar bone ahead ${v.ahead.toFixed(1)}`);if(v.up>L.up+e||v.up<-L.down-e)out.push(`${s} collar bone up ${v.up.toFixed(1)}`);if(arms&&v.across>L.across+e)out.push(`${s} upper arm across the chest ${v.across.toFixed(1)}`);}return out;};

test('in the guards no collar bone and no upper arm goes farther than one goes, the chest never farther round than a back turns, and it looks to the side the hilt is on',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rig}=p.played.rika,bad=[],step=(n,each)=>{for(let i=0;i<n;i++){newRikaStep(st,[p],1/60);each?.(i);}};
 step(20);assert.equal(GUARDS.length,9);
 for(const g of GUARDS){p.guard(g);
  // on the way: collar bones and trunk at every picture (an arm may swing past for a moment in a cut)
  step(75,i=>{const b=beyond(shoulders(rig),false);if(b.length)bad.push(`to ${g}, picture ${i+1}: ${b.join(', ')}`);});
  // held: the upper arms too
  let x=null;step(15,()=>{x=shoulders(rig);const b=beyond(x);if(b.length)bad.push(`${g} held: ${b.join(', ')}`);});
  const side=/_(left|right)$/.exec(g)?.[1];if(side){const to=wrap(yaw(at(rig,'Spine2').turn)-p.actor.rotation.y/D)*(side==='left'?1:-1);if(!(to>25))bad.push(`${g}: the chest is turned only ${to.toFixed(0)} degrees to the hilt's side`);}}
 p.dispose();assert.deepEqual([...new Set(bad)].slice(0,12),[]);
});
