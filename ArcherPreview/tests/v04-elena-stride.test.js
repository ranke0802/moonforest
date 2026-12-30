// How feet stand in a walk and a run (0.4, user 2026-12-30: "엘레나 걸을 때 발목이 좀 꺾이는거 같은데 … 신규 리카 발목쪽 문제랑 같은 문제 같음", "달릴때"; src/v03/stride-care.js): the shipped bodies,
// every picture of a round, as they were and as they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {ELENA_PACE} from '../src/v03/elena-motion.js';
import {STRIDES,careForStride,strideOn} from '../src/v03/stride-care.js';
import {bareCast} from './helpers/cast-rig.js';

const D=180/Math.PI,UP=new Vector3(0,1,0),AHEAD=new Vector3(0,0,1),SIDES=['Left','Right'];
function stage(t){const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();delete globalThis.moonforestStride;delete globalThis.moonforestElenaMotion;});return {scene,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null};}
async function bodyOf(world,id,height,on){globalThis.moonforestStride=on;const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();body.show(true);body.at(0,0,0,0);return body;}
// The skin of a boot, low: the lowest point of it, wherever it is.
function boots(body){
 const rows=[];for(const mesh of body.record.encounter.asset.meshes){if(!mesh.skeleton||!mesh.getTotalVertices()||mesh.metadata?.moonforestOutline)continue;const J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),names=mesh.skeleton.bones.map(b=>/(Left|Right)(Foot|ToeBase)$/.exec(b.name)?.[1]);const own={Left:[],Right:[]};for(let i=0;i<J.length/4;i++){let k=0;for(let j=1;j<4;j++)if(W[i*4+j]>W[i*4+k])k=j;const s=names[J[i*4+k]];if(s)own[s].push(i);}rows.push([mesh,own]);}
 return ()=>{const low={Left:9,Right:9};for(const [mesh,own] of rows){mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m;for(const s of SIDES)for(const i of own[s])low[s]=Math.min(low[s],p[i*3]*m[1]+p[i*3+1]*m[5]+p[i*3+2]*m[9]+m[13]);}return low;};
}
// Feet as they stand, against the way they were made; the body goes along +z with its left at +x.
function feet(body){
 const J=name=>body.rig.joint(name),at=name=>{const node=J(name).node;node.computeWorldMatrix(true);return node.absolutePosition.clone();},turn=name=>J(name).node.absoluteRotationQuaternion.multiply(Quaternion.Inverse(J(name).restQ));
 return ()=>Object.fromEntries(SIDES.map(s=>{const sg=s==='Left'?1:-1,hip=at(s+'UpLeg'),knee=at(s+'Leg'),ankle=at(s+'Foot'),ball=at(s+'ToeBase'),foot=turn(s+'Foot'),shin=turn(s+'Leg'),f=AHEAD.applyRotationQuaternion(foot),u=UP.applyRotationQuaternion(foot),h=new Vector3(f.x,0,f.z).normalize();
  const r=Quaternion.Inverse(shin).multiply(foot),rf=AHEAD.applyRotationQuaternion(r),ru=UP.applyRotationQuaternion(r),g=new Vector3(rf.x,0,rf.z).normalize(),k=(knee.y-ankle.y)/(hip.y-ankle.y);
  return [s,{ball,ankle,pitch:Math.asin(f.y)*D,yaw:Math.atan2(f.x,f.z)*D*sg,roll:Math.atan2(u.x*h.z-u.z*h.x,u.y)*D*sg,flex:Math.asin(rf.y)*D,turned:Math.atan2(rf.x,rf.z)*D*sg,askew:Math.atan2(ru.x*g.z-ru.z*g.x,ru.y)*D*sg,beside:(knee.x-ankle.x-(hip.x-ankle.x)*k)*sg,knee:Math.acos(Math.min(1,Vector3.Dot(knee.subtract(hip).normalize(),ankle.subtract(knee).normalize())))*D}];}));
}
// A whole round, picture by picture: what stands, what swings, and the worst of it.
function round(body,clip,speed){
 const seconds=body.length(clip),n=Math.round(seconds*60),dt=seconds/n,look=feet(body),low=boots(body),rows=[];for(let i=0;i<n;i++){body.play(clip,{cut:true,restart:true,time:seconds*i/n});body.pose(0);const one=look(),skin=low();for(const s of SIDES)one[s].low=skin[s];rows.push(one);}
 const out={roll:0,down:0,yaw:[99,-99],askew:0,turned:0,beside:0,sinks:0,floats:0,slides:0,flex:[99,-99],knee:[99,0],jump:0,hips:0};
 for(const s of SIDES){
  const base=Math.min(...rows.map(o=>o[s].ball.y)),stands=i=>{const o=rows[i][s],a=rows[(i+n-1)%n][s].ball,b=rows[(i+1)%n][s].ball;return o.ball.y<base+.007&&a.z>b.z;};
  for(let i=0;i<n;i++){const o=rows[i][s],next=rows[(i+1)%n][s];out.sinks=Math.max(out.sinks,-o.low);out.jump=Math.max(out.jump,Math.abs(next.knee-o.knee)*dt**-1/30);
   for(const [k,v] of [['flex',o.flex],['knee',o.knee]]){out[k][0]=Math.min(out[k][0],v);out[k][1]=Math.max(out[k][1],v);}
   out.askew=Math.max(out.askew,Math.abs(o.askew));out.turned=Math.max(out.turned,Math.abs(o.turned));out.beside=Math.max(out.beside,Math.abs(o.beside));
   if(!stands(i))continue;out.floats=Math.max(out.floats,o.low);out.roll=Math.max(out.roll,Math.abs(o.roll));out.yaw[0]=Math.min(out.yaw[0],o.yaw);out.yaw[1]=Math.max(out.yaw[1],o.yaw);if(o.ball.z>-.02)out.down=Math.max(out.down,-o.pitch);
   if([n-1,1,2].every(k=>stands((i+k)%n)))out.slides=Math.max(out.slides,Math.abs((next.ball.z-o.ball.z)/dt+speed));}
 }
 return out;
}
for(const [clip,speed,was,now] of [
 ['Running',ELENA_PACE.run,{askew:28,down:14,sinks:.02},{askew:6,slides:.62}],
 ['Casual_Walk',ELENA_PACE.walk,{askew:20,down:14,sinks:-1},{askew:10,slides:.08}],
])test('Elena, '+clip+': she stands on flat feet, straight on her ankles, and no sole slides or sinks',async t=>{
 const world=stage(t),old=await bodyOf(world,'apprentice-elena',1.6,false),before=round(old,clip,speed);old.dispose();assert.ok(before.askew>was.askew&&before.down>=was.down-.5&&before.sinks>was.sinks,'as she was: '+JSON.stringify(before));
 const body=await bodyOf(world,'apprentice-elena',1.6,true),o=round(body,clip,speed);t.after(()=>body.dispose());const told=JSON.stringify(o);
 assert.ok(o.roll<3,'level from side to side '+told);assert.ok(o.down<6,'the heel is down until she is past it '+told);assert.ok(o.yaw[0]>0&&o.yaw[1]<10,'toes a little outward '+told);
 assert.ok(o.askew<now.askew&&o.turned<8,'the foot straight on its shin '+told);assert.ok(o.beside<.023,'the knee between hip and ankle '+told);
 assert.ok(o.sinks<.004&&o.floats<.014,'on the ground, not in it '+told);assert.ok(o.slides<now.slides,'it stays where it stands '+told);
 assert.ok(o.flex[0]>-45&&o.flex[1]<30,'an ankle bends so far '+told);assert.ok(o.knee[0]>4&&o.knee[1]<72,'and a knee '+told);assert.ok(o.jump<34,'without a jerk '+told);
 // the round closes, and it is the same body above the hips
 const pose=at=>{body.play(clip,{cut:true,restart:true,time:at});body.pose(0);return body.rig.joints.map(j=>j.node.rotationQuaternion.clone());},first=pose(0),last=pose(body.length(clip));for(let i=0;i<first.length;i++)assert.ok(Math.abs(Quaternion.Dot(first[i],last[i]))>.9995,body.rig.joints[i].name);
});
test('Joachim and the others who walk that way stand on flat feet too',async t=>{
 const world=stage(t);for(const [id,height] of [['joachim',1.8],['guard',1.78],['fallen-elena',1.6]]){
  const old=await bodyOf(world,id,height,false),before=round(old,'Casual_Walk',0);old.dispose();const body=await bodyOf(world,id,height,true),o=round(body,'Casual_Walk',0),told=id+' '+JSON.stringify(o);body.dispose();
  assert.ok(o.roll<4&&o.down<6&&o.askew<14&&o.beside<.03,told);assert.ok(o.sinks<.006&&o.floats<.016&&o.floats<=before.floats+.003,told+' before '+JSON.stringify(before));}
});
test('?stride=old, and ?elenamotion=old for the Elenas, leave the clips as they came; once is enough',async t=>{
 const world=stage(t),keys=body=>body.record.encounter.asset.animationGroups.find(g=>g.name==='Running').targetedAnimations.find(a=>/LeftFoot$/.test(a.target.name)).animation.getKeys();
 globalThis.moonforestStride=false;assert.equal(strideOn(),false);delete globalThis.moonforestStride;assert.equal(strideOn(),true);
 globalThis.moonforestElenaMotion=false;const old=await bodyOf(world,'apprentice-elena',1.6,true),k=keys(old).length;old.dispose();delete globalThis.moonforestElenaMotion;
 const body=await bodyOf(world,'apprentice-elena',1.6,true);t.after(()=>body.dispose());assert.ok(keys(body).length>k,'laid anew');assert.equal(careForStride(body.record.encounter.asset,{id:'moonforest-apprentice-elena',root:body.root}),null);assert.ok(STRIDES['moonforest-joachim']);assert.equal(careForStride({animationGroups:[]},{id:'nobody'}),null);
});
