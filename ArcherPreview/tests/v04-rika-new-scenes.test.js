// The new Rika outside plain play (src/v03/rika-new/scenes.js, thrown.js, stage.js, double.js; behind ?rika=new): asleep in the wagon, pushing it up, on her knees over Elena, thrown down, held by a
// foot, and as the one whom Elena meets in chapter 2. Her skirt is short: she sits, kneels and lies with her knees together, on what bears her, and no lens stands under her hem.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Quaternion,TransformNode,Vector3} from '@babylonjs/core';
import {FAREWELL_SHOTS,OTHER,farewellView} from '../src/v03/elena-farewell.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {bonesOf} from '../src/v03/joint-settle.js';
import {readPose} from '../src/v03/party/party-rig.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';
import {jointsOf} from './helpers/pet-stage.js';
import {flips} from './helpers/joint-angles.js';

const HEM=.80,SRC=new URL('../src/v03/',import.meta.url);
const EASY={wristFlex:[-37,37],wristSide:[-23,23],foreTwist:[-85,85],elbow:[-2,145],elbowSide:[-6,6],knee:[-2,148],kneeSide:[-6,6],headYaw:[-60,60]};
const bad=(angles,easy=EASY)=>Object.entries(angles).filter(([key,v])=>{const e=easy[key.slice(key.indexOf('.')+1)];return e&&typeof v==='number'&&(v<e[0]||v>e[1])&&!(/foreTwist/.test(key)&&Math.abs(angles[key[0]+'.elbow'])<15/* a straight arm does not say how it is turned */);}).map(([key,v])=>key+' '+v.toFixed(0));
const FINE=/Toe|cloth|Thumb|Index|Middle|Ring|Pinky/;

test('scenes: she sits, pushes, kneels, falls and is held in her own way',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{attachScenes}=await import('../src/v03/rika-new/stage.js'),{FOLDS}=await import('../src/v03/rika-new/pose.js'),{WAGON,SEAT}=await import('../src/v03/rika-new/scenes.js');
 const world={scene:st.scene,newRika:p.played},scenes=attachScenes({world,actor:p.actor,container:p.container,played:p.played}),her=p.actor.metadata.rikaNew,rig=p.played.rika.rig,root=p.played.rika.root,joints=jointsOf(bonesOf(p.played.rika.rika.record.encounter.asset),FOLDS),{hull}=scenes,fit=p.played.rika.rika.fit;
 assert.ok(her,'whoever poses the old skeleton finds her at the player');const J=name=>rig.joint(name).p,low=(...names)=>{readPose(rig);return Math.min(...names.map(name=>hull.low(name)))*root.scaling.y+root.position.y;};
 // frames of the game, with a word of the story in each (word); what is measured is what is in the picture
 const play=(n,seen=null)=>{for(let i=0;i<n;i++)newRikaStep(st,[p],1/60,()=>seen?.(i));};
 const say=st.scene.onBeforeRenderObservable.add(()=>word?.(),-1,true);let word=null;t.after(()=>st.scene.onBeforeRenderObservable.remove(say));
 const knees=()=>{readPose(rig);return Vector3.Distance(J('LeftLeg'),J('RightLeg'))*root.scaling.y;};
 play(30);

 await t.test('asleep in the wagon: on the boards, knees together, hands on her thighs, the skirt on them',()=>{
  const hips=p.container.transformNodes.find(node=>node.name==='mixamorig:Hips'),boards=()=>hips.getAbsolutePosition().y-SEAT.old;
  word=()=>her.told('sit',1,0);play(50);let shown=null;play(1,()=>{const floor=boards();shown={seat:low('Seat')-floor,boots:low('LeftBoot','RightBoot')-floor,knees:knees(),bad:bad(joints().angles),hold:fit.hold,lap:fit.lap};});word=null;
  assert.ok(Math.abs(shown.seat)<.03,'seat '+shown.seat.toFixed(3));assert.ok(Math.abs(shown.boots)<.02,'boots '+shown.boots.toFixed(3));assert.ok(shown.knees<.19,'knees '+shown.knees.toFixed(2)+' m apart');assert.deepEqual(shown.bad,[]);assert.ok(shown.hold>.95&&shown.lap>.95);
  play(40);assert.equal(fit.lap,0,'and hangs again when she is up');
 });
 await t.test('pushing the wagon: both hands at its side at every angle, soles on the ground, no joint jumps',()=>{
  let worst=[0,''],feet=0;for(const [tip] of WAGON.filter(([tip])=>tip>.1/* (upright again: she has let go) */)){for(let i=0;i<16;i++){word=()=>her.told('push',1,p.actor.position.y,tip,her.stands(tip));newRikaStep(st,[p],1/60,()=>{if(i<15)return;const W=her.stands(tip),side=WAGON.find(row=>row[0]===tip)[3];readPose(rig);
     for(const name of ['LeftHandMiddle1','RightHandMiddle1']){const gap=W-J(name).z*root.scaling.y-side;if(Math.abs(gap)>Math.abs(worst[0]))worst=[gap,tip+' '+name];}feet=Math.max(feet,Math.abs(low('LeftBoot','RightBoot')-p.actor.position.y));});}}
  word=null;assert.ok(worst[0]>0&&worst[0]<.13,'a hand '+worst[0].toFixed(2)+' m from its side at '+worst[1]);assert.ok(feet<.02,'soles '+feet.toFixed(3));play(30);
 });
 await t.test('over Elena, and pressed down: on both knees, on the stone',()=>{
  for(const [down,pressed] of [[1,0],[1,1]]){word=()=>her.told('fall',down,pressed,0,p.actor.position.y);play(50);let shown=null;play(1,()=>{shown={ground:low('LeftKnee','RightKnee','LeftBoot','RightBoot')-p.actor.position.y,both:Math.abs(low('LeftKnee')-low('RightKnee')),knees:knees(),bad:bad(joints().angles)};});
   assert.ok(Math.abs(shown.ground)<.012,'ground '+shown.ground.toFixed(3));assert.ok(shown.both<.03);assert.ok(shown.knees<.22,'knees '+shown.knees.toFixed(2));assert.deepEqual(shown.bad,[],'pressed '+pressed);}
  word=null;play(40);
 });
 await t.test('thrown down and up again: on her hip, knees together, nothing over or in the ground, no joint whips round',()=>{
  p.controller.knockdown({});let was=null,most=[0,''],ground=0,apart=0,lay=0,wrong=new Set();const down=p.controller.durations.knockdown;
  for(let i=0;i<Math.round((down+p.controller.durations.getUp)*60)+20;i++){newRikaStep(st,[p],1/60,()=>{const {angles,turns}=joints(),R=p.result,on=R.state==='knockdown'&&R.clipTime>.95||R.state==='getUp'&&R.clipTime<.1;
    if(was&&i%2===0){const by=flips(was,turns);for(const key in by)if(by[key]>most[0]&&!FINE.test(key))most=[by[key],key+' '+R.state+' '+(R.clipTime??0).toFixed(2)];}if(i%2===0)was=turns;
    if(R.knockedDown)ground=Math.max(ground,Math.abs(low('LeftBoot','RightBoot','LeftKnee','RightKnee','Seat')-p.actor.position.y));if(on){lay++;apart=Math.max(apart,knees());for(const b of bad(angles,{...EASY,headYaw:[-65,65]}))wrong.add(b);}});}
  assert.ok(lay>60,'she lay there');assert.ok(ground<.03,'lowest of her '+ground.toFixed(3)+' m off the ground');assert.ok(apart<.20,'knees '+apart.toFixed(2)+' m apart');assert.deepEqual([...wrong],[]);assert.ok(most[0]<45,most.join(' '));
  play(30);assert.equal(scenes.thrown.own.side,0);assert.equal(fit.hold,0,'the skirt hangs from itself again');
 });
 await t.test('held by a foot: her ankle is where the old one is, her legs are together',()=>{
  p.controller.capture();p.actor.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),1.4);p.actor.position.y=1.2;play(40);const old=p.container.transformNodes.find(node=>node.name==='mixamorig:RightFoot'),mine=new Vector3();let far=9,apart=9;
  play(1,()=>{readPose(rig);J('RightFoot').scaleToRef(root.scaling.y,mine);mine.rotateByQuaternionToRef(root.rotationQuaternion,mine);mine.addInPlace(root.position);far=Vector3.Distance(mine,old.getAbsolutePosition());apart=knees();});
  assert.ok(far<.025,'ankle '+far.toFixed(3)+' m beside the palm');assert.ok(apart<.20,'knees '+apart.toFixed(2));p.actor.rotationQuaternion=null;p.actor.position.y=0;p.controller.releaseCapture();play(20);
 });
 await t.test('up on her horse and down again, far from the middle of the map: she stands where she is drawn all the way, and her cape does not tear away',()=>{
  // (until 2026-12-30 what was left of one picture was added to the next: her root went seventy metres off in the real game, and head and body, whose place in the picture is asked of it, were not drawn)
  const saddle=new TransformNode('saddle',st.scene),way=new Vector3(),most={},film=(x,z,yaw)=>{
   p.actor.position.copyFromFloats(x,0,z);p.actor.rotation.y=yaw;saddle.position.copyFromFloats(x-.43*Math.cos(yaw)+.84*Math.sin(yaw),1.48,z+.43*Math.sin(yaw)+.84*Math.cos(yaw));saddle.rotation.y=yaw;const horse=world.riding={phase:'on-foot',climbing:0,standing:new Vector3(x,0,z),whistling:0,saddle,reins(){}};play(30);const rows=[];let last=null;
   for(const [phase,from,to] of [['mounting',0,1],['mounted',1,1],['dismounting',1,0]]){horse.phase=phase;for(let i=0;i<=50;i++){horse.climbing=from+(to-from)*i/50;play(1,()=>{readPose(rig);J('Hips').scaleToRef(root.scaling.y,way);way.rotateByQuaternionToRef(root.rotationQuaternion,way);way.addInPlace(root.position);most.away=Math.max(most.away??0,Math.hypot(root.position.x-x,root.position.y,root.position.z-z));
      if(last)most.step=Math.max(most.step??0,Vector3.Distance(last,way));last=way.clone();rows.push(way.x-x,way.y,way.z-z);});}}
   horse.phase='on-foot';world.riding=null;play(30);return rows;};
  film(0,0,0);const far=film(-87,-32,1.1);for(let i=1;i<far.length;i+=3)assert.ok(far[i]>.55&&far[i]<2.4&&Math.hypot(far[i-1],far[i+1])<1.4,'her hips at '+far.slice(i-1,i+2).map(v=>v.toFixed(2)));
  assert.ok(most.away<.05,'her root is '+most.away.toFixed(2)+' m from where she has been put');assert.ok(most.step<.22,'she jumps '+most.step.toFixed(2)+' m from one picture to the next');saddle.dispose();p.actor.position.setAll(0);p.actor.rotation.y=0;play(20);
 });
 await t.test('in first person and at the bench of the smith they are her own two arms',async()=>{
  const {firstPersonArm,isWarriorBody}=await import('../src/v03/first-person-arms.js'),{createForgeArms}=await import('../src/v03/forge-arm.js'),drawn=p.played.drawn,bodies=drawn.filter(isWarriorBody);
  assert.ok(bodies.length&&bodies.every(mesh=>mesh.metadata.rikaNewBody),'none of the old plate');const display=new TransformNode('display',st.scene),faces=list=>list.reduce((n,mesh)=>n+mesh.getTotalIndices()/3,0);
  for(const side of ['Left','Right']){const arm=firstPersonArm(drawn,p.sword,display,side);assert.ok(faces(arm.parts.map(o=>o.mesh))>200,side+' forearm');arm.sync();for(const {mesh} of arm.parts)mesh.dispose();}
  const arms=createForgeArms(st.scene,drawn,{parent:display,reach:.48});assert.ok(arms&&faces(arms.meshes)>800);arms.hold('Right',.014);arms.hold('Left',.03,{open:true});
  for(const [side,x] of [['Right',-1],['Left',1]])arms.pose(side,new Vector3(x*.20,1.32,0),new Vector3(x*.10,1.02,.34),new Vector3(0,0,1),new Vector3(x,-.5,0));arms.skeleton.prepare(true);
  // laid out corner by corner: every one lies round the arm's own line, shoulder, elbow, wrist, fingers (sleeve and thumb are 9 cm from it at most), nothing torn off
  const M=arms.skeleton.getTransformMatrices(arms.meshes[0]),names=arms.skeleton.bones.map(bone=>bone.name),beside=(q,a,b)=>{const d=b.subtract(a),k=Math.max(0,Math.min(1,Vector3.Dot(q.subtract(a),d)/d.lengthSquared()));return Vector3.Distance(q,a.add(d.scale(k)));};
  for(const mesh of arms.meshes){const P=mesh.getVerticesData('position'),I=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights');for(let i=0;i<P.length/3;i+=7){const at=[0,0,0];let most=0;for(let k=0;k<4;k++){const w=W[i*4+k],o=I[i*4+k]*16;if(w>W[i*4+most])most=k;for(let c=0;c<3;c++)at[c]+=w*(P[i*3]*M[o+c]+P[i*3+1]*M[o+4+c]+P[i*3+2]*M[o+8+c]+M[o+12+c]);}
    const name=names[I[i*4+most]],arm=arms.parts[name.startsWith('Left')?'Left':'Right'],q=new Vector3(...at),far=Math.min(beside(q,arm.S,arm.E),beside(q,arm.E,arm.W),beside(q,arm.W,arm.W.add(arm.P.scale(.13*arm.scale))))/arm.scale;assert.ok(far<.10,name+': a corner '+far.toFixed(3)+' m off the arm, at '+at.map(v=>v.toFixed(2)));}}
  arms.dispose?.();display.dispose();
 });
 await t.test('she takes everything with her when she goes',()=>{p.played.dispose();assert.equal(p.actor.metadata.rikaNew,undefined);assert.ok(p.actor.metadata.saddleOffset,'and nothing else');});
});

test('no lens under her hem: the farewell and the altar with the new Rika, and as they were without her',()=>{
 // over Elena she kneels, the hem lies on her thighs: those two lenses only go up to where it hides what is behind it
 const eye=(name,at,other)=>{const v=farewellView({},name,at,0,false,other);return v.y+v.radius*Math.cos(v.beta);};
 for(const name of Object.keys(OTHER))for(const at of [0,.5,1,3]){assert.ok(eye(name,at,true)>=.45,name+' '+eye(name,at,true).toFixed(2));assert.ok(eye(name,at,true)>eye(name,at,false),name+' is higher than for the old one');}
 for(const name of Object.keys(FAREWELL_SHOTS))if(!OTHER[name])assert.equal(eye(name,1,true),eye(name,1,false),name+' is the same for both');
 const own=STAGE_SETS.altar.cams.stance;assert.ok(own.eye[2]<HEM&&own.hem>=1,'from over her hem when she is the new one');
 for(const [set,cams] of [['altar',['wide','r']],['altarFall',['low','rikaLow']]])for(const cam of cams)assert.ok(STAGE_SETS[set].cams[cam].eye[2]>HEM,set+' '+cam);
 assert.match(readFileSync(new URL('party/stage-director.js',SRC),'utf8'),/own\.hem&&wantsNewRika\(\)/);
});

test('another Rika in the new body (chapter 2, the shadow): made and let go four times nothing of it stays',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const {createDouble}=await import('../src/v03/rika-new/double.js'),p=await newRikaPlayer(st,{newRika:true});p.takeOff();const {scene}=st,count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.transformNodes.length,scene.skeletons.length,scene.geometries?.length??0,scene.onBeforeRenderObservable.observers.length,scene.onAfterRenderObservable.observers.length,scene.onDisposeObservable.observers.length].join(' ');
 const world={scene,shadows:{addShadowCaster(){},removeShadowCaster(){}},lighting:{registerMeshes(){}}};let first=null;
 for(let n=0;n<4;n++){const d=await createDouble({world,scene,container:p.container,root:p.actor,sword:p.sword,scabbard:p.scabbard,idle:p.animator.clips.idle});assert.ok(d);
  const how={y:0,state:{active:true,currentGuard:'vom_tag',strikeId:n},roll:null,down:false,clip:'knockdown',time:0,moving:false};for(let i=0;i<12;i++){how.roll=i>6?i/12:null;how.down=i>9;how.time=.5+i/10;d.draw(1/60,how);assert.ok(d.shown);scene.onAfterRenderObservable.notifyObservers(scene);}
  assert.equal(p.sword.parent?.name.includes('puppet')??false,false,'the sword is back on the old skeleton after the picture');p.actor.setEnabled(false);scene.onBeforeRenderObservable.notifyObservers(scene);assert.equal(d.shown,false,'gone with her');p.actor.setEnabled(true);d.dispose();await new Promise(done=>setTimeout(done,40));/* (an observer goes with the next tick) */const now=count();if(n===1)first=now;else if(n>1)assert.equal(now,first,'round '+n);}
});
