// The clips' joints, put right once (joint-care.js): no wrist wrung by itself, no elbow aside or backwards, the sword where it was, nothing left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {asItCame,careForClips,careForFrames} from '../src/v03/joint-care.js';
import {bonesOf} from '../src/v03/joint-settle.js';
import {CARE_FOR} from '../src/v03/data/joint-care.js';
import {CAST_RUN} from '../src/v03/data/cast-run.js';
import {installWarriorJumpClips} from '../src/v03/warrior-jump-clips.js';
import {bareModel} from '../scripts/pack-militia-rig.mjs';
import {loadWarriorContainer} from './helpers/warrior-rig.js';

const A=180/Math.PI,file=path=>readFileSync(new URL(path,import.meta.url)),json=path=>JSON.parse(file(path));
async function resident(scene,id){
 const g=json('../public/assets/'+json('../public/assets/npc-v03-resident-face-rig-r3.json').assets[id].model.replace('./',''));
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+file('../public/assets/content/'+b.uri).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const key of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[key];return readMapContainer(scene,g,'file:///',{skipMaterials:true});
}
const stage=t=>{const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});return scene;};
const still=asset=>{for(const group of asset.animationGroups)group.stop();return asset;};
/** How a pose has an arm, measured here on its own: the turn between two bones about the forearm, away from how it was made (degrees), and which way the elbow folds. */
function meter(asset){
 const rows=new Map(bonesOf(asset).map(row=>[row.name,row])),world=name=>{const {node}=rows.get(name);node.computeWorldMatrix(true);return node;};
 return side=>{
  const [arm,fore,hand]=['Arm','ForeArm','Hand'].map(n=>rows.get(side+n)),along=hand.restP.subtract(fore.restP).normalize(),out={};
  const [a,f,h]=[arm,fore,hand].map(row=>world(row.name).absoluteRotationQuaternion.multiply(Quaternion.Inverse(row.restQ)));
  const about=(p,q)=>{const d=Quaternion.Inverse(p).multiply(q);return (2*Math.atan2(Vector3.Dot(new Vector3(d.x,d.y,d.z),along),d.w)*A+540)%360-180;};
  out.wrist=Math.abs(about(f,h));out.at=world(side+'Hand').getAbsolutePosition().clone();out.turn=world(side+'Hand').absoluteRotationQuaternion.clone();
  const S=world(side+'Arm').getAbsolutePosition(),E=world(side+'ForeArm').getAbsolutePosition(),up=E.subtract(S).normalize(),low=out.at.subtract(E).normalize();out.bend=Math.acos(Math.min(1,Vector3.Dot(up,low)))*A;
  // where the forearm has gone, in the upper arm's own frame: ahead is how an elbow folds
  const g=low.applyRotationQuaternion(Quaternion.Inverse(a)),u=fore.restP.subtract(arm.restP).normalize(),front=new Vector3(0,0,1);front.subtractInPlace(u.scale(Vector3.Dot(front,u))).normalize();const beside=Vector3.Cross(u,front);
  out.ahead=Math.atan2(Vector3.Dot(g,front),Vector3.Dot(g,u))*A;out.aside=Math.asin(Vector3.Dot(g,beside))*A;return out;
 };
}
function walk(asset,clip,look,fps=30){const group=asset.animationGroups.find(g=>g.name===clip),sampler=createCinematicPoseSampler({asset,actor:asset.transformNodes[0],config:{animations:{idle:clip}}}),seconds=(group.to-group.from)/(group.targetedAnimations[0].animation.framePerSecond||60),out=[];
 for(let i=0;i<=seconds*fps;i++){sampler.sample([{clipId:clip,time:Math.min(seconds,i/fps),weight:1}],0,false);out.push(look(i/fps));}return out;}
const most=(rows,key)=>Math.max(...rows.map(row=>Math.abs(row[key])));

test('a villager talks: the hand is turned by the whole forearm, not wrung at the wrist; done once, nothing left behind',async t=>{
 const scene=stage(t),asset=still(await resident(scene,'moonforest-tripo-youth')),read=meter(asset),clip='Talk_with_Hands_Open',nodes=scene.transformNodes.length;
 const before=['Left','Right'].map(side=>walk(asset,clip,()=>read(side)));assert.ok(most(before[0],'wrist')>85,'the clip as it came: '+most(before[0],'wrist').toFixed(0));
 const did=careForClips(asset,{id:'moonforest-tripo-youth',scene,on:true});assert.ok(did.clips>=5);assert.equal(scene.transformNodes.length,nodes,'the bare joints are gone');
 const after=['Left','Right'].map(side=>walk(asset,clip,()=>read(side)));
 for(const [i,rows] of after.entries()){assert.ok(most(rows,'wrist')<42,'wrist '+most(rows,'wrist').toFixed(0));rows.forEach((row,k)=>assert.ok(Vector3.Distance(row.at,before[i][k].at)<.003,'the hand is where it was'));}
 for(const rows of after)for(let k=1;k<rows.length;k++)assert.ok(2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(rows[k].turn,rows[k-1].turn))))*A<30,'no jump at '+k);
 assert.equal(careForClips(asset,{id:'moonforest-tripo-youth',scene,on:true}),null,'a second body on the same clips pays nothing');
});

// Her sword hand stays as the clip has it. Her shield hand goes with the forearm the shield is strapped to, and gives way where the board stood in her: the wrist
// stays without that, and nothing at all moves while she holds the shield up. What a blow meets is in v04-shield-arm.test.js.
test('Rika: the shield arm folds as an elbow does, and neither hand moves (the tip of a blade a metre long under 5 mm)',async t=>{
 const scene=stage(t),clips=['Run_03','Shield_Push_Left','Right_Hand_Sword_Slash','Thrust_Slash','Sword_Judgment'],tip=(a,b)=>Math.max(...[Vector3.Right(),Vector3.Up(),Vector3.Forward()].map(k=>Vector3.Distance(a.at.add(k.applyRotationQuaternion(a.turn)),b.at.add(k.applyRotationQuaternion(b.turn)))));
 for(const aside of [true,false]){
  const asset=await loadWarriorContainer(scene);asset.addAllToScene();still(asset);const read=meter(asset),look=()=>({Left:read('Left'),Right:read('Right')}),before=clips.map(clip=>walk(asset,clip,look,60));
  assert.ok(before[1].some(row=>Math.abs(row.Left.aside)>45),'aside in the clip');assert.ok(before[2].some(row=>row.Left.ahead<-15&&row.Left.bend>20),'and backwards');
  careForClips(asset,{id:'warrior-v3',scene,on:true,aside});
  clips.forEach((clip,c)=>walk(asset,clip,look,60).forEach((row,i)=>{const was=before[c][i],off=(name,d)=>assert.ok(d<.005,`${clip} ${name} ${i}: ${(d*1000).toFixed(1)} mm`);
   off('Right',tip(row.Right,was.Right));if(clip==='Shield_Push_Left')off('Left',tip(row.Left,was.Left));if(!aside)off('left wrist',Vector3.Distance(row.Left.at,was.Left.at));
   const a=row.Left;assert.ok(a.bend<16||a.ahead>-8,`${clip} ${i} backwards ${a.ahead.toFixed(0)}`);assert.ok(Math.abs(a.aside)<26,`${clip} ${i} aside ${a.aside.toFixed(0)}`);}));
  asset.dispose();
 }
});

test('the jump clips are built on the idle as it came, and switched off nothing is touched',async t=>{
 const scene=stage(t),asset=await loadWarriorContainer(scene);asset.addAllToScene();still(asset);const mine=row=>/LeftForeArm$/.test(row.target.name)&&row.animation.targetProperty==='rotationQuaternion',idle=asset.animationGroups.find(g=>g.name==='Idle_02').targetedAnimations.find(mine).animation,first=idle.getKeys()[0].value.clone();
 assert.equal(careForClips(asset,{id:'warrior-v3',scene,on:false}),null);assert.ok(idle.getKeys()[0].value.equals(first));
 careForClips(asset,{id:'warrior-v3',scene,on:true});assert.ok(!idle.getKeys()[0].value.equalsWithEpsilon(first,1e-3));assert.ok(asItCame(idle).equalsWithEpsilon(first,1e-6));
 const {groups}=installWarriorJumpClips({animationGroups:asset.animationGroups,scene},json('../src/v03/data/warrior-jump-clips.json')),fore=Object.values(groups).flatMap(g=>g.targetedAnimations).filter(mine);
 assert.equal(fore.length,6);assert.ok(fore.some(row=>row.animation.getKeys()[0].value.equalsWithEpsilon(first,2e-3)),'on the idle as it was');
});

test('Elena picks a herb with her whole arm; her clips the game does not play and the Fallen Saint are left as they are',async t=>{
 const scene=stage(t),asset=still(await bareModel(scene,new URL('../src/v03/models/apprentice-elena-head2.glb',import.meta.url))),read=meter(asset),first=name=>asset.animationGroups.find(g=>g.name===name).targetedAnimations.find(row=>/RightForeArm$/.test(row.target.name)&&row.animation.targetProperty==='rotationQuaternion').animation.getKeys();
 assert.ok(most(walk(asset,'Pull_Radish',()=>read('Right')),'wrist')>95);const other=first('mage_soell_cast_5');
 const did=careForClips(asset,{id:'moonforest-apprentice-elena',scene,on:true});assert.ok(did.clips>0);assert.ok(most(walk(asset,'Pull_Radish',()=>read('Right')),'wrist')<46);assert.equal(first('mage_soell_cast_5'),other);
 assert.deepEqual([...CARE_FOR['moonforest-fallen-elena'].clips],[]);
});

test('the run laid over a villager\'s walk is made for his own arms, in numbers of its own',async t=>{
 const scene=stage(t),asset=still(await resident(scene,'moonforest-tripo-youth')),b=Buffer.from(CAST_RUN.q,'base64'),q=new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),copy=q.slice(),nodes=scene.transformNodes.length,own=careForFrames(asset,CAST_RUN,q,{id:'moonforest-tripo-youth',on:true});
 assert.notEqual(own,q);assert.deepEqual(q,copy);assert.equal(own.length,q.length);assert.equal(scene.transformNodes.length,nodes);assert.equal(careForFrames(asset,CAST_RUN,q,{on:false}),q);
});
