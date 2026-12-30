// User 2026-12-25: "각 장면에서 손이 정상적인 각도로 꺾여있지 않은지 검수해주고 동작의 관절, 뼈, 근육 움직임 자연스럽게 해줘". Every told picture of chapter 2 is put up with the real
// director and the real bodies, line by line, and measured frame by frame: no elbow aside or backwards, no wrist or forearm wrung, no knee turned out, no
// neck beyond what the chest gives, nothing that turns over from one frame to the next. Before that day 417 values in 36 pictures were beyond the limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {Matrix,Quaternion,TransformNode,Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {SCENERY_ITEMS} from '../src/v03/scenery-items.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {createStance} from '../src/v03/villager-stance.js';
import {createReinsGrip} from '../src/v03/wagon-reins.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {readMapContainer} from '../src/map-container.js';
import {bareModel} from '../scripts/pack-militia-rig.mjs';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';
import {createMeter,flips,over} from './helpers/joint-angles.js';

(0,eval)(readFileSync(new URL('../scripts/check-penetration.js',import.meta.url),'utf8'));
// What stays beyond a limit, and why. [who, pose, joint, how far at most in degrees].
const KNOWN=[
 ['joachim','stand','kneeSide',6],    // his walk (Casual_Walk) as it came, when he leaves at the end of c2-your-back: joint-care.js turns arms, not legs
];
const FLIP=30;   // degrees a frame at 30 a second: a hand that flies to the neck (the dart) turns by 26
function meterOf(asset,hinge){
 const made=new Map(bonesOf(asset).map(row=>[row.node,row])),all=[],index=new Map();
 const visit=node=>{if(index.has(node))return index.get(node);const up=node.parent&&node.parent.name!=='__root__'&&node.parent.rotationQuaternion?visit(node.parent):-1;index.set(node,all.length);all.push({node,parent:up});return all.length-1;};
 for(const node of made.keys())visit(node);for(const node of asset.transformNodes??[])if(/mixamorig/.test(node.name))visit(node);
 const nodes=[];for(const [i,{node,parent}] of all.entries()){const row=made.get(node);nodes[i]={name:node.name,parent,bind:Array.from((row?Matrix.Compose(Vector3.One(),row.restQ,row.restP):parent>=0?node.computeWorldMatrix(true).multiply(Matrix.Invert(node.parent.computeWorldMatrix(true))).multiply(Matrix.FromArray(nodes[parent].bind)):node.computeWorldMatrix(true)).m)};}
 const meter=createMeter(nodes,{flexTo:hinge&&{L:hinge[0],R:hinge[1]}}),world=()=>{for(const one of all)one.node.computeWorldMatrix(true);return i=>all[i].node.getWorldMatrix().m;};
 // A forearm with joints of its own spreads the hand's turn along itself (arm-anatomy.js): what the wrist has is not at the wrist.
 const spread=(asset.transformNodes??[]).some(node=>/arm_f1L$/.test(node.name));
 return {measure(){const out=meter.measure(world());if(spread)for(const key of ['L.twistAtWrist','R.twistAtWrist'])if(Math.abs(out[key])<=80)out[key]=0;return out;},/* of the pose measure() has just laid out */turns(){const kept=all.map(one=>Array.from(one.node.getWorldMatrix().m));return meter.turns(i=>kept[i]);}};
}
const wrong=angles=>Object.keys(angles).filter(key=>typeof angles[key]==='number').map(key=>[key,angles[key],over(key,angles[key],angles)]).filter(row=>row[2]>.6);
async function put(t,{fallen=false}={}){
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),camera=scene.activeCamera,world={scene,camera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena',fallen?'fallen-elena':'apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const bell=new TransformNode('v03-scenery-watch-bell',scene),hung=SCENERY_ITEMS.find(row=>row.id==='watch-bell');bell.position.set(hung.x,hung.lift,hung.z);
 const others=new Map(),member=id=>{if(!others.has(id)){const visual={height:1.75,position:null,settled:Promise.resolve(),place(x,y,z,yaw){visual.position={x,y,z,yaw};},roam(){},talk(){},gesture(){}};others.set(id,{npc:{id},visual});}return others.get(id);};
 const at={x:0,y:0,z:0,yaw:0,along:0},carriage={at,seat:{feet:[0,.94,1.34]},ready:true,settled:async()=>{},edge:()=>({x:-88,z:-12}),begin(from){this.roll(from);return true;},roll(a){at.along=a;at.z=-a;return at;},end(){},driver:null},restore=useFrameClock();
 // The boy on his cot (party/sickbed.js): his breast, for her hands, and his face.
 const C=STAGE_SETS.cot,[,ahead]=C.people.g,lies=(from,up)=>out=>{out.x=C.at.x+Math.sin(C.yaw)*(ahead+from);out.y=up;out.z=C.at.z+Math.cos(C.yaw)*(ahead+from);return true;},cot={pose(){},breast:lies(0,.62),face:lies(-.24,.66)};
 const director=createStageDirector({doc:document,cot,carriage:()=>carriage,member,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 const end=()=>{restore();director.dispose();for(const body of bodies.values())body.dispose();};t.after(end);
 const frame=async(dt=1/30)=>{passTime(dt*1000);director.update(dt);const f=director.cameraFocus;if(f){camera.target.set(f.x,f.y,f.z);camera.getViewMatrix(true);}act?.draw(dt,bodies);for(const body of bodies.values())body.live(dt);await new Promise(resolve=>setImmediate(resolve));};
 return {director,bodies,frame,async frames(n){for(let i=0;i<n;i++)await frame();},async open(cue){let up=false;void director.open(cue).then(()=>{up=true;});for(let i=0;i<900&&!up;i++)await frame();}};
}
const quiet=t=>{const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a[1]??a[0])))warn(...a);};t.after(()=>{console.warn=warn;});};
// Every picture with its lines, the beats and the leaving of the wagon among them.
function told(){
 const {QUESTS,DIALOGUES}=elenaJournal('ko'),out=[];
 for(const quest of QUESTS)for(const step of quest.steps){
  if(DIALOGUES[step.scene]?.some(line=>line.cue?.set))out.push({at:quest.id,id:step.scene,cues:DIALOGUES[step.scene].map(line=>line.cue?.before??line.cue)});
  if(step.beat?.cue)out.push({at:quest.id,id:step.id,cues:[step.beat.cue]});
  if(step.away)out.push({at:quest.id,id:'away',cues:[{set:step.away.set,cam:step.away.cam}]});
 }
 /* SCENE=c2-reach,c2-rage: those alone, while one works on them */const only=process.env.SCENE?.split(',');return only?out.filter(one=>only.includes(one.id)):out;
}
for(const fallen of [false,true])test('no joint beyond what a body can do, in every line of every told picture'+(fallen?' (the Fallen Saint)':''),async t=>{
 quiet(t);const s=await put(t,{fallen}),meters=new Map([...s.bodies].map(([name,body])=>[name,meterOf(body.record.encounter.asset,HINGES[body.spec.id])])),pictures=told().filter(one=>/^E3[234]/.test(one.at)===fallen),bad=new Map();let looked=0,turned=0,where='';
 for(const {id,cues} of pictures){
  await s.open(cues[0]);
  for(const [line,cue] of cues.entries()){
   if(!cue)continue;if(line)s.director.line({cue});let before=null;
   for(let f=0;f<48;f++){
    await s.frame();if(!s.director.active)break;if(f>32&&f%5)continue;const now={};
    for(const one of s.director.inspect().people){
     const name=one.role==='e'?'elena':one.role==='j'?'joachim':null;if(!name||!s.bodies.get(name).shown)continue;const angles=meters.get(name).measure();looked++;if(!s.director.covered&&Math.abs(angles.headYaw)>turned){turned=Math.abs(angles.headYaw);where=`${id}/${line} ${name} ${one.pose} (${s.director.set} ${s.director.inspect().cam}), frame ${f}`;}
     for(const [key,value,much] of wrong(angles)){if(KNOWN.some(row=>row[0]===name&&row[1]===one.pose&&key.endsWith(row[2])&&much<=row[3]))continue;const what=`${id}/${line} ${name} ${one.pose} ${key}`;if(!(Math.abs(bad.get(what)??0)>Math.abs(value)))bad.set(what,Math.round(value));}
     const turns=meters.get(name).turns();now[name]=turns;if(before?.[name]&&f>1&&f<33&&!s.director.covered){const by=flips(before[name],turns);for(const key in by)if(by[key]>FLIP)bad.set(`${id}/${line} ${name} ${one.pose} ${key} turns over`,Math.round(by[key]));}
    }before=now;
   }
  }
  s.director.end();await s.frames(3);
 }
 t.diagnostic(`${pictures.length} pictures, ${looked} poses looked at, ${bad.size} beyond the limits, the head turned by ${turned.toFixed(0)} at most: ${where}`);
 if(!process.env.SCENE)assert.ok(pictures.length>(fallen?8:20));assert.deepEqual(Object.fromEntries(bad),{});assert.ok(turned<50,`neck and head together: ${turned.toFixed(1)} in ${where}`);
});
test('the dart: his palm lies on the side of his neck, a finger’s breadth from where it went in',async t=>{
 quiet(t);const s=await put(t),{cues}=told().find(one=>one.id==='c2-dart'),body=s.bodies.get('joachim');await s.open(cues[0]);for(const cue of cues.slice(1)){if(cue)s.director.line({cue});await s.frames(40);}
 const at=name=>{const {node}=body.rig.joint(name);node.computeWorldMatrix(true);return node.absolutePosition;},yaw=s.director.person('j').yaw,left=s.director.person('j').rig.left,head=at('Head');
 // Seven centimetres under the ear, on the right.
 const dart=[head.x-Math.sin(yaw)*.015-Math.cos(yaw)*left*.06,head.y-.01,head.z-Math.cos(yaw)*.015+Math.sin(yaw)*left*.06];let near=9;
 for(const mesh of body.record.encounter.asset.meshes){if(!mesh.getTotalVertices?.()||!mesh.skeleton||/silhouette|face|lids/i.test(mesh.name))continue;mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,joints=mesh.getVerticesData('matricesIndices'),w=mesh.getVerticesData('matricesWeights');
  for(let i=0;i<p.length/3;i++){let most=0;for(let k=1;k<4;k++)if(w[i*4+k]>w[i*4+most])most=k;if(!/RightHand/.test(mesh.skeleton.bones[joints[i*4+most]].name))continue;const x=p[i*3],y=p[i*3+1],z=p[i*3+2];near=Math.min(near,Math.hypot(x*m[0]+y*m[4]+z*m[8]+m[12]-dart[0],x*m[1]+y*m[5]+z*m[9]+m[13]-dart[1],x*m[2]+y*m[6]+z*m[10]+m[14]-dart[2]));}}
 assert.ok(near<.02,(near*100).toFixed(1)+' cm');
});
test('his hands held out to be looked over: hers under them, midway between the two and not before her breast',async t=>{
 quiet(t);const s=await put(t),{cues}=told().find(one=>one.id==='c2-excuse-well');await s.open(cues[0]);for(const cue of cues.slice(1,6)){if(cue){s.director.line({cue});await s.frames(34);}}
 const e=s.bodies.get('elena'),j=s.bodies.get('joachim');assert.equal(s.director.person('j').pose,'palms');const at=(body,name)=>{const {node}=body.rig.joint(name);node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};
 for(const side of ['Left','Right']){const his=at(j,side+'HandMiddle1'),her=at(e,'Spine2');assert.ok(Math.hypot(his.x-her.x,his.z-her.z)>.30,side+' '+Math.hypot(his.x-her.x,his.z-her.z));assert.ok(his.y<her.y-.05,'at her waist, not her breast');}
 const deep=Math.max(0,...checkPenetration(e.root,j.root).parts.filter(row=>/hand|arm/.test(row.part)).map(row=>row.depth));assert.ok(deep<=.022,'in his hands by '+deep);
});
// Somebody of the village in the clip he is posed over.
async function villager(scene,asset,clip){
 const root=new TransformNode('villager',scene);root.rotationQuaternion=new Quaternion();for(const group of asset.animationGroups)group.stop();for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=root;
 root.computeWorldMatrix(true);const hips=asset.transformNodes.find(node=>/mixamorig:Hips$/.test(node.name));for(const node of asset.transformNodes)node.computeWorldMatrix(true);
 const sampler=createCinematicPoseSampler({actor:root,asset,config:{npc:{rootMotion:'in-place'}},npcCarrier:root,npcCarrierOrigin:new Vector3(),npcMotionRoot:hips,npcMotionAnchor:hips.getAbsolutePosition().clone()}),group=asset.animationGroups.find(one=>one.name===clip);
 return {root,seconds:(group.to-group.from)/60,at:time=>sampler.sample([{clipId:clip,time,weight:1}],0,false)};
}
const arms=(meter,seen)=>{for(const [key,value] of wrong(meter.measure()))if(/elbow|wrist|Twist|twist/.test(key))seen.add(key+' '+Math.round(value/5)*5);};
test('the coachman’s fists on the reins and the chief’s crossed arms: elbows, forearms and wrists as they go, his fingers closed and not through the palm',async t=>{
 quiet(t);const {scene}=bareStage(t),coachman=await bareModel(scene,new URL('../src/v03/models/coachman.glb',import.meta.url)),man=await villager(scene,coachman,'Sit_Ride'),meter=meterOf(coachman,HINGES['moonforest-coachman']),grip=createReinsGrip(man.root,coachman.transformNodes),seen=new Set();
 for(let time=0;time<man.seconds;time+=.1){man.at(time);grip.apply(1,.028*Math.sin(time*6.3));arms(meter,seen);const now=meter.measure();for(const side of ['L','R'])assert.ok(now[side+'.finger']>-25&&now[side+'.finger']<100,side+' '+now[side+'.finger']);}
 assert.deepEqual([...seen],[]);coachman.dispose?.();
 const read=path=>readFileSync(new URL(path,import.meta.url)),g=JSON.parse(read('../public/assets/'+JSON.parse(read('../public/assets/npc-v03-resident-face-rig-r3.json')).assets['moonforest-tripo-merchant'].model.replace('./','')));
 for(const buffer of g.buffers)buffer.uri='data:application/octet-stream;base64,'+read('../public/assets/content/'+buffer.uri).toString('base64');for(const mesh of g.meshes)for(const part of mesh.primitives)delete part.material;for(const key of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[key];
 const chief=await readMapContainer(scene,g,'file:///',{skipMaterials:true}),he=await villager(scene,chief,'Idle_Stand'),stance=createStance(he.root,chief.transformNodes),his=meterOf(chief,[[.191,.143,.971],[-.199,.164,.966]]);for(let time=0;time<he.seconds;time+=.25){he.at(time);stance.apply(1);arms(his,seen);}
 assert.deepEqual([...seen],[]);chief.dispose?.();
});
test('what they do while they wait: the arm that goes to the plait, the strap, the gloves or the pommel is an arm all the way',async t=>{
 quiet(t);const s=await put(t),seen=new Set();for(const [name,acts] of [['elena',['braid','strap']],['joachim',['shoulder','gloves','pommel']]]){
  const body=s.bodies.get(name),meter=meterOf(body.record.encounter.asset,HINGES[body.spec.id]),gestures=body.record.living.gestures;body.show(true);body.at(0,0,0,0);const step=()=>{body.play('Idle_Stand');body.pose(1/30);body.live(1/30);};for(let i=0;i<10;i++)step();
  for(const act of acts){for(let i=0;i<400&&gestures.state.act;i++)step();gestures.start(act);let gone=0;for(let i=0;i<200;i++){step();if(gestures.state.act!==act)break;gone++;arms(meter,seen);}assert.ok(gone>30,act);}
 }
 assert.deepEqual([...seen],[]);
});
