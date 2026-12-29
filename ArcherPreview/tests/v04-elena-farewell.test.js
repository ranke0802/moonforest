// The end of Elena's fight (0.4, user 2026-12-28: "누워있는 엘레나인데 너무 붕떠있음 … 비비앙이 회수하는 연출까지도 재구성이 필요할 듯"): the real fight, the real bodies of
// Elena, Rika and Vivian, on an engine without a GPU. What was wrong is measured here: how far her skin is from the stone, what is inside what, how joints go.
// And what she and Rika say before her turn (user: "제작했던 엘레나 변신 사이에 대화가 적용 안됨"): whoever had once watched the turn never heard it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,PBRMaterial,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {elenaFixture} from './helpers/elena-fixture.js';
import {decoders} from './helpers/cast-rig.js';
import {createWarriorRig} from './helpers/warrior-rig.js';
import {createMeter,over} from './helpers/joint-angles.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {instantiateBossModel} from '../src/boss-models.js';
import {fallenSource} from '../src/v03/fallen-boss.js';
import {FALLEN_ELENA} from '../src/v03/fallen-elena.js';
import {createScabbardStance} from '../src/v03/scabbard-stance.js';
import {HINGES} from '../src/v03/joint-settle.js';
import {SAINT_HOOD} from '../src/v03/elena-fall-pose.js';
import {FAREWELL} from '../src/v03/elena-farewell.js';
import {createElenaFight,ELENA_FIGHT} from '../src/v03/elena-fight.js';
import {createElenaTurnPlay} from '../src/v03/party/elena-turn-play.js';
import {OMEN} from '../src/v03/elena-omen.js';
import {turnSeconds} from '../src/v03/elena-turn-cut.js';
import * as chapter1 from '../src/v03/data/chapter1.js';

const IDLE={state:'idle',actionId:null},F=ELENA_FIGHT,step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
async function stage(t){
 const f=await elenaFixture(t),{battle,world,scene}=f,{config}=await fallenSource();await decoders();world.edition='moonforest-0.4';world.gameplayV03=true;scene.useConstantAnimationDeltaTime=false;scene.getEngine().getDeltaTime=()=>1000/30;
 const container=await readBinaryMapContainer(scene,readFileSync(FALLEN_ELENA.url),'',{skipMaterials:true,fileName:'fallen-elena.glb'});for(const g of container.animationGroups)g.stop();
 const paint=new PBRMaterial('fallen-elena',scene);for(const m of container.meshes)if(m.getTotalVertices())m.material=paint;
 Object.assign(f.elenaModels,{config,container,async instantiate(){return {config,asset:instantiateBossModel(container)};}});
 const camera=world.camera=new ArcRotateCamera('told',1,1.2,6,new Vector3(29,7,-25),scene);scene.activeCamera=camera;
 const rika=await createWarriorRig(scene,'hero'),player=rika.root;
 // Her sheath as she wears it (warrior-scabbard.js), at ease; the story's own work on her comes after it, as in the game.
 const wood=await readBinaryMapContainer(scene,readFileSync(new URL('../src/v03/models/props/warrior-scabbard-v2.glb',import.meta.url)),'',{skipMaterials:true,fileName:'sheath.glb'});wood.addAllToScene();
 const stance=createScabbardStance({scene,actor:player,nodes:rika.nodes,sword:rika.nodes.find(n=>n.name==='Golden_Oathblade')});stance.attachScabbardMeshes([...wood.transformNodes,...wood.meshes].filter(n=>!n.parent));stance.setMode('noncombat',{instant:true});scene.onAfterAnimationsObservable.add(()=>{stance.restore();stance.apply({dt:1/30,state:'idle',moving:false});});
 player.position.set(29,6,-22);
 const model=await readBinaryMapContainer(scene,readFileSync(new URL('../src/v03/models/vivian.glb',import.meta.url)),'',{skipMaterials:true,fileName:'vivian.glb'});model.addAllToScene();for(const g of model.animationGroups)g.stop();
 const vivian=new TransformNode('vivian',scene);for(const n of new Set([...model.meshes,...model.transformNodes]))if(!n.parent)n.parent=vivian;vivian.setEnabled(false);
 const faded=[];let clip=null,open=null,line=0,close=null,ended=null,clock=0;
 const makeVivian=()=>({root:vivian,place(x,y,z,yaw){vivian.position.set(x,y,z);vivian.rotation.y=yaw;},show(on){vivian.setEnabled(on);if(on)this.play(clip?.name??'Idle_4');},setVisibility(v){faded.push(v);},
  play(name,speed=1){if(clip?.name!==name){clip?.stop();clip=model.animationGroups.find(g=>g.name===name);clip.start(name!=='Hand_on_Hip_Gesture');}clip.speedRatio=speed;},dispose(){for(const n of model.transformNodes)n.parent=null;vivian.setEnabled(false);},settled:Promise.resolve(true)});
 await battle.activateResident(player);await battle.preloadMourning();
 const ground=(x,z)=>world.terrain.heightAt(x,z),{document}=parseHTML('<html><body></body></html>');
 const fight=createElenaFight({api:{battle,world,input:{setSuspended(){}},playSound(){},takeMusic(){},enterMusic(){},giveMusicBack(){},hush(){}},doc:document,line:()=>'',say(){},ground,introduced:()=>true,reduced:()=>false,savedPhase:()=>2,makeVivian,onCutEnd:kind=>{ended=kind;},
  playScene:id=>new Promise(resolve=>{open=id;line=0;close=()=>{open=null;resolve(true);};fight.line(0,chapter1.DIALOGUES[id][0]);})});
 fight.prepare('witch-cave');t.after(()=>fight.dispose());await battle.activateResident(player,{reset:true,phase:2});
 const tick=async()=>{const dt=1/30;clock+=dt;rika.animator.transition('idle',{clipTime:clock%2,loop:true});rika.animator.update(dt);fight.update(dt,{mapId:'witch-cave',step,player});battle.update(dt,player);battle.poseAndContacts(player,IDLE,null,null);/* as main.js does, after it: it holds her hips over her root */for(const e of battle.encounters){e.renderVisible=e.fogVisible=true;e.residentPoseDeferred=false;}scene.render();for(let i=0;i<20;i++)await Promise.resolve();};
 for(let i=0;i<4;i++)await tick();
 return {...f,document,faded,wood,stance,fight,player,rika,vivian,model,tick,ground,camera,saint:()=>battle.encounters.find(e=>e.kind==='elena'&&e.phase===1),get open(){return open;},get line(){return line;},get ended(){return ended;},
  // The next line of the talk that is open, or its end.
  next(){const all=chapter1.DIALOGUES[open];if(++line<all.length)fight.line(line,all[line]);else close();}};
}
const skinned=meshes=>meshes.find(m=>m.skeleton&&m.getTotalVertices()>5000&&!m.metadata?.moonforestOutline);
// Every nth corner of a skin in the world, with the joint that has most of it.
function skin(mesh,every=3){
 mesh.skeleton.prepare(true);const P=mesh.getPositionData(true,true),W=mesh.computeWorldMatrix(true).m,J=mesh.getVerticesData('matricesIndices'),G=mesh.getVerticesData('matricesWeights'),B=mesh.skeleton.bones,out=[];
 for(let i=0;i<P.length/3;i+=every){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];let k=0;for(let q=1;q<4;q++)if(G[i*4+q]>G[i*4+k])k=q;out.push([x*W[0]+y*W[4]+z*W[8]+W[12],x*W[1]+y*W[5]+z*W[9]+W[13],x*W[2]+y*W[6]+z*W[10]+W[14],B[J[i*4+k]].name.replace('mixamorig:','')]);}
 return out;
}
function meterOf(mesh,hinge){
 const sk=mesh.skeleton,nodes=sk.bones.map(b=>b.getTransformNode()).filter(Boolean),index=new Map(nodes.map((n,i)=>[n,i])),rows=nodes.map(n=>({name:n.name,parent:index.get(n.parent)??-1,bind:Array.from(sk.bones.find(b=>b.getTransformNode()===n).getAbsoluteInverseBindMatrix().clone().invert().m)}));
 const meter=createMeter(rows,hinge?{flexTo:{L:hinge[0],R:hinge[1]}}:{});
 return ()=>{const a=meter.measure(i=>{nodes[i].computeWorldMatrix(true);return nodes[i].getWorldMatrix().m;}),bad=[];for(const key in a){const o=over(key,a[key],a);if(o>2)bad.push(`${key} ${a[key].toFixed(0)}`);}return bad;};
}
// The lowest corner of her sheath over the floor there.
function sheathLow(s){let low=9;for(const m of s.wood.meshes){if(!m.getTotalVertices())continue;m.computeWorldMatrix(true);const P=m.getVerticesData('position'),W=m.getWorldMatrix().m;for(let i=0;i<P.length;i+=3){const x=P[i]*W[0]+P[i+1]*W[4]+P[i+2]*W[8]+W[12],y=P[i]*W[1]+P[i+1]*W[5]+P[i+2]*W[9]+W[13],z=P[i]*W[2]+P[i+1]*W[6]+P[i+2]*W[10]+W[14];low=Math.min(low,y-s.ground(x,z));}}return low;}
const LYING={head:[/^Head$/,.03],back:[/^Spine/,.03],seat:[/^Hips$/,.03],calf:[/^(Left|Right)Leg$/,.05],heel:[/^(Left|Right)Foot$/,.03],arm:[/^LeftForeArm$/,.05]};

test('the taking, with the real bodies: she lies on the stone, comes into Vivian\'s arms without passing through her, and every joint goes as joints go',async t=>{
 const s=await stage(t);s.battle.encounters.find(e=>e.phase===2).brain.hit({damage:1e6});
 const wasHung=s.stance.scabbardAnchor.rotationQuaternion.asArray();let sheath=9,meters=null,saint=null,mesh=null,was=null,held=0,n=0,since=0;const worn=new Map(),faces=[],bad=new Set(),shots=[],y0=s.ground(FAREWELL.at.x,FAREWELL.at.z);
 while(!s.ended&&n++<3000){
  await s.tick();const {fall,cut}=s.fight.parts(),phase=fall.phase;if(!saint&&fall.staged){saint=fall.saint;mesh=skinned(saint.asset.meshes);was=null;}
  if(!phase||['collapse','dark','swap'].includes(phase))continue;
  if(fall.shot&&shots.at(-1)!==fall.shot)shots.push(fall.shot);
  meters??={elena:meterOf(mesh,HINGES['moonforest-fallen-elena']),rika:meterOf(skinned(s.rika.container.meshes),HINGES.warrior),vivian:meterOf(skinned(s.model.meshes),null)};
  if(n%5===0){for(const [who,meter] of Object.entries(meters)){if(who==='elena'&&!saint.actor.isEnabled()||who==='vivian'&&!s.vivian.isEnabled())continue;for(const one of meter()){if(who==='vivian'&&/knee|ankle/i.test(one))continue;/* her legs are her own walk */bad.add(`${who} in ${phase} at ${cut.time.toFixed(1)}: ${one}`);}}}
  if(phase==='hand'&&cut.time>1&&!worn.size){
   const rows=skin(mesh,1);for(const [part,[re,most]] of Object.entries(LYING)){const h=rows.filter(r=>re.test(r[3])).map(r=>r[1]-s.ground(r[0],r[2])).sort((a,b)=>a-b);worn.set(part,h[Math.floor(h.length*.02)]);}
   for(const [part,low] of worn)assert.ok(low>-.06&&low<LYING[part][1],`${part} on the stone: ${(low*100).toFixed(1)} cm`);
   // The hood has come off her head and lies above it.
   const hood=rows.filter(r=>r[3]===SAINT_HOOD.joint),head=saint.nodes['mixamorig:Head'].getAbsolutePosition();assert.ok(hood.length>1000,'corners: '+hood.length);assert.ok(Math.max(...hood.map(r=>r[1]-y0))<.17,'flat');assert.ok(hood.reduce((a,r)=>a+r[0],0)/hood.length<head.x-.05,'beyond her head, not over her face');
   assert.equal(saint.storyFace,'closed');
   // Drawn again without a frame of the fight between (a clip that is held does not write its joints again): her head stays as it lies.
   const skull=saint.nodes['mixamorig:Head'],looks=()=>{skull.computeWorldMatrix(true);const m=skull.getWorldMatrix().m,l=Math.hypot(m[8],m[9],m[10]);return m[9]/l;},first=looks();for(let i=0;i<12;i++)s.scene.render();assert.ok(Math.abs(looks()-first)<.03,`her face turns: ${first.toFixed(2)} to ${looks().toFixed(2)}`);assert.ok(first>.25&&first<.6,'toward the altar and a little up: '+first.toFixed(2));
  }
  if(fall.shot==='FACE')faces.push(saint.storyFace);
  if(n%5===0)sheath=Math.min(sheath,sheathLow(s));
  // The arm she held up has sunk to the stone again by the time she asks for him too, and is not before her face.
  if(phase==='elena-vivian'&&fall.line===1){const hand=saint.nodes['mixamorig:LeftHand'].getAbsolutePosition();assert.ok(hand.y-y0<.08,'her hand lies: '+(hand.y-y0).toFixed(2));}
  if(phase==='vanish'&&cut.time>.9&&cut.time<F.vanish.gone&&n%6===0){
   const v=s.vivian,sin=Math.sin(v.rotation.y),cos=Math.cos(v.rotation.y),rows=skin(mesh,7);let inside=0,low=9;
   for(const [x,y,z] of rows){const dx=x-v.position.x,dz=z-v.position.z,ahead=dx*sin+dz*cos,side=dx*cos-dz*sin;low=Math.min(low,y-y0);if(ahead<.05&&ahead>-.25&&Math.abs(side)<.16&&y-y0<1.45&&y-y0>.2)inside++;}
   assert.ok(inside/rows.length<.004,`nothing of her inside Vivian at ${cut.time.toFixed(1)}: ${inside}/${rows.length}`);
   if(cut.time>F.vanish.into[1]&&cut.time<F.vanish.turn[1]){
    held++;const at=name=>s.model.transformNodes.find(q=>q.name.endsWith(name)).getAbsolutePosition(),hips=saint.nodes['mixamorig:Hips'].getAbsolutePosition(),knee=saint.nodes['mixamorig:LeftLeg'].getAbsolutePosition(),neck=saint.nodes['mixamorig:Neck'].getAbsolutePosition();
    assert.ok(low>.25,'off the floor: '+low.toFixed(2));for(const hand of ['LeftHand','RightHand'])assert.ok(at(hand).y<Math.max(knee.y,neck.y)&&at(hand).y>hips.y-.25,`a hand under her: ${hand} ${(at(hand).y-y0).toFixed(2)}, hips ${(hips.y-y0).toFixed(2)}, knee ${(knee.y-y0).toFixed(2)}, neck ${(neck.y-y0).toFixed(2)} at ${cut.time.toFixed(1)}`);
    // In somebody's arms she is as she was on her feet (user 2026-12-29: "깨진 모델이 그대로 보임. 데려갈때는 원래상태로 보여줘야함"): the hood is on her head, not a flat
    // piece that hangs from it: its joint carries it exactly as her head would.
    const bones=mesh.skeleton.bones,cloth0=bones.find(b=>b.name===SAINT_HOOD.joint),skull=bones.find(b=>/Head$/.test(b.name)),carried=b=>b.getAbsoluteInverseBindMatrix().multiply(b.getTransformNode().computeWorldMatrix(true)).m,by=carried(cloth0),as=carried(skull);
    for(let i=0;i<16;i++)assert.ok(Math.abs(by[i]-as[i])<.004,`her hood is on her head: ${i} ${by[i].toFixed(3)} ${as[i].toFixed(3)} at ${cut.time.toFixed(2)}`);
    // Her back leans up, her head is not thrown back below it, and Vivian's hands are close under her, not beside.
    assert.ok(neck.y>hips.y+.02&&saint.nodes['mixamorig:Head'].getAbsolutePosition().y>neck.y,'she leans on that arm');
    for(const hand of ['LeftHand','RightHand']){const h=at(hand);let near=9;for(const r of rows)near=Math.min(near,Math.hypot(r[0]-h.x,r[1]-h.y,r[2]-h.z));assert.ok(near<.09,`${hand} holds her: ${(near*100).toFixed(1)} cm`);}
    // Her knees are under the robe: from the side nothing is seen of a thigh.
    const cloth=rows.filter(r=>/^cloth_sk/.test(r[3]));assert.ok(Math.max(...cloth.map(r=>r[1]))>knee.y,'the robe lies over her knees');
   }
  }
  if(s.open){since+=1/30;if(since>1){since=0;s.next();}}else since=0;
 }
 assert.equal(s.ended,'fall');assert.ok(held>5);assert.deepEqual([...bad].slice(0,12),[]);assert.ok(faces.length>30&&faces.every(one=>one==='closed'),'her eyes are shut in every picture of her face');
 assert.deepEqual(shots,['FACE','TWO','FACE','TWO','COME','FACE','VIVIAN','BAR','COME','VIVIAN','TAKE','LEFT']);
 assert.ok(sheath>.02,'her sheath stays off the stone while she kneels: '+sheath.toFixed(3));for(let i=0;i<4;i++)assert.ok(Math.abs(s.stance.scabbardAnchor.rotationQuaternion.asArray()[i]-wasHung[i])<1e-9,'and hangs as it did');
 // Nobody is seen through on the way out or in: the light of the tear is over the picture when they go.
 assert.ok(s.faded.every(v=>v===0||v===1),'no Vivian half there: '+s.faded.filter(v=>v&&v<1).slice(0,3));assert.equal(s.document.querySelector('.v03-cine-flash').style.getPropertyValue('--v03-flash-peak'),'1');
 t.diagnostic([...worn].map(([k,v])=>k+' '+(v*100).toFixed(1)+' cm').join(', '));
});

// What the lens has of a point, in percent of a phone's picture: the focus and the angles the cut gives the game's camera (main.js aims it so).
function shown(s,p){
 const f=s.fight.cameraFocus,c=s.camera,sb=Math.sin(c.beta),e=[Math.cos(c.alpha)*sb,Math.cos(c.beta),Math.sin(c.alpha)*sb],r=Math.hypot(e[0],e[2]),right=[e[2]/r,0,-e[0]/r],up=[e[1]*right[2],e[2]*right[0]-e[0]*right[2],-e[1]*right[0]];
 const d=[p.x-f.x-e[0]*c.radius,p.y-f.y-e[1]*c.radius,p.z-f.z-e[2]*c.radius],dot=v=>d[0]*v[0]+d[1]*v[1]+d[2]*v[2],deep=-dot(e),t=Math.tan(c.fov/2);
 return deep>0?[50+50*dot(right)/deep/t/(2340/1080),50-50*dot(up)/deep/t]:[NaN,NaN];
}
// User's fight as it was played on 2026-12-29: two deaths, "touch to start again", and the witch struck down far from her place, turned any way: Elena lay two metres
// beside every picture. Told with main.js's own order of a frame, wherever the witch falls.
test('wherever the witch falls and however she is turned, after a restart too: Elena is in every picture that is about her, and Rika beside her',async t=>{
 for(const [label,at,yaw,restarts] of [['at her place',[29,-25.5],0,0],['by the altar',[29,-36.2],Math.PI,1],['far left, turned aside',[21.5,-24],-1.9,2],['far right',[37,-20.5],2.4,2]])await t.test(label,async t=>{
  const s=await stage(t);for(let i=0;i<restarts;i++){s.fight.resetCombat();s.player.position.set(27+i,6,-20);await s.battle.activateResident(s.player,{reset:true,phase:2});for(let k=0;k<3;k++)await s.tick();}
  const witch=s.battle.encounters.find(e=>e.phase===2);witch.actor.position.set(at[0],s.ground(at[0],at[1]),at[1]);witch.actor.rotation.y=yaw;s.player.position.set(at[0]+1.6,s.ground(at[0]+1.6,at[1]+2),at[1]+2);witch.brain.hit({damage:1e6});
  const seen=new Map();let n=0,since=0,lately=0,shot=null;
  while(!s.ended&&n++<3000){
   await s.tick();const {fall,cut}=s.fight.parts(),phase=fall.phase;lately=fall.shot===shot?lately+1:0;shot=fall.shot;
   if(shot&&lately>1&&lately%7===2&&fall.saint){
    const joint=name=>fall.saint.nodes['mixamorig:'+name].getAbsolutePosition(),head=joint('Head'),hips=joint('Hips'),lying=phase!=='vanish'&&phase!=='elena-gone'&&phase!=='over',row=seen.get(shot)??[0];row[0]++;seen.set(shot,row);
    if(lying){assert.ok(Math.hypot(hips.x-FAREWELL.at.x,hips.z-FAREWELL.at.z)<.03,`${shot}: her hips are ${(hips.x-FAREWELL.at.x).toFixed(2)}, ${(hips.z-FAREWELL.at.z).toFixed(2)} from where she should lie`);assert.ok(Math.abs(hips.y-s.ground(hips.x,hips.z)-.10)<.02,'on the floor: '+(hips.y-s.ground(hips.x,hips.z)).toFixed(2));}
    const about=shot==='FACE'?[['head',head]]:shot==='TWO'||shot==='BAR'||shot==='TAKE'&&cut.time>1.4&&cut.time<F.vanish.walk[0]?[['head',head],['hips',hips]]:[];
    for(const [name,p] of about){const [x,y]=shown(s,p);assert.ok(x>3&&x<97&&y>11&&y<78,`${shot} in ${phase}: her ${name} at ${x.toFixed(0)}%, ${y.toFixed(0)}%`);row.push(name);}
    if(shot==='TWO'){const p=s.player.position,far=Math.hypot(p.x-hips.x,p.z-hips.z);assert.ok(Math.abs(far-Math.hypot(...FAREWELL.rika.knee))<.06,'Rika is '+far.toFixed(2)+' m from her');const crown=s.rika.container.transformNodes.find(q=>q.name.endsWith('HeadTop_End')).getAbsolutePosition(),[x,y]=shown(s,crown);if(fall.down>.98)assert.ok(x>3&&x<97&&y>9,`Rika's head at ${x.toFixed(0)}%, ${y.toFixed(0)}%`);}
   }
   if(s.open){since+=1/30;if(since>.7){since=0;s.next();}}else since=0;
  }
  assert.equal(s.ended,'fall');for(const name of ['FACE','TWO','BAR','TAKE'])assert.ok(seen.get(name)?.includes('head'),name+' was looked at');
 });
});

test('her hood: the corners named are one piece of the skin, it is given back, and stopped in the middle nothing stays on anybody',async t=>{
 const s=await stage(t);s.battle.encounters.find(e=>e.phase===2).brain.hit({damage:1e6});
 const watchers=()=>[s.scene.onAfterAnimationsObservable,s.scene.onBeforeRenderObservable].map(o=>o.observers.filter(one=>!one._willBeUnregistered).length).join();let before=null,own=null,mesh=null;
 for(let i=0;i<900&&s.open!=='elena-fall';i++){await s.tick();const saint=s.saint();if(saint&&!mesh){mesh=skinned(saint.asset.meshes);}}
 const {fall}=s.fight.parts();assert.ok(fall.hood);
 // By what holds together: corners in the same place or in one triangle.
 const P=mesh.getVerticesData('position'),I=mesh.getIndices(),up=Int32Array.from({length:P.length/3},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;},join=(a,b)=>{up[find(a)]=find(b);},spot=new Map();
 for(let i=0;i<up.length;i++){const key=P[i*3].toFixed(5)+','+P[i*3+1].toFixed(5)+','+P[i*3+2].toFixed(5);if(spot.has(key))join(i,spot.get(key));else spot.set(key,i);}
 for(let i=0;i<I.length;i+=3){join(I[i],I[i+1]);join(I[i],I[i+2]);}
 const [first,many]=SAINT_HOOD.skin,pieces=new Set();for(let i=first;i<first+many;i++)pieces.add(find(i));let outside=0;for(let i=0;i<up.length;i++)if((i<first||i>=first+many)&&pieces.has(find(i)))outside++;
 assert.ok(pieces.size<=4,'the layers of it: '+pieces.size);assert.equal(outside,0,'and nothing else of her');
 own=mesh.getVerticesData('matricesIndices');const joint=mesh.skeleton.bones.findIndex(b=>b.name===SAINT_HOOD.joint);assert.equal(own[first*4]===joint||own[first*4+1]===joint,true,'given to its joint while the scene lasts');before=watchers();
 s.fight.reset();const after=mesh.getVerticesData('matricesIndices');let left=0;for(let i=0;i<after.length;i++)if(after[i]===joint)left++;assert.equal(left,0,'her skin is as it was');assert.notEqual(watchers(),before,'the watchers are gone');
 assert.equal(s.saint()?.storyHold??null,null);
});

// ---- before her turn
function rig(options={}){
 const {document}=parseHTML('<html><body></body></html>'),scene=new Scene(new NullEngine()),told=[],saved=[];
 const saint={kind:'elena',phase:1,active:true,engaged:false,risesAgain:true,onTransform(){},brain:{hp:1200,maxHp:1200,idle:'idle'},actor:{position:{x:29,y:0,z:-25.5}},animator:{transition(){},update(){}}};
 const battle={encounters:[saint],combat:{invulnerable:0},residentPhase:1,combatCount:0},camera={fov:.8,radius:6,upperRadiusLimit:6,alpha:0,beta:1.2,target:{x:20,y:1,z:-20}};let clock=0;
 const fight=createElenaFight({api:{battle,world:{camera,scene},input:{setSuspended(){}}},doc:document,line:(id,i)=>chapter1.DIALOGUES[id][i].text,say(){},tell:(who,text,seconds)=>told.push([+clock.toFixed(1),who,text,seconds]),introduced:()=>true,savePhase:p=>saved.push(p),makeVivian:()=>({root:null,place(){},dispose(){},settled:Promise.resolve(true)}),...options});
 const player={position:{x:29,y:0,z:-20}},run=seconds=>{for(let i=0;i<seconds*10;i++){clock+=.1;fight.update(.1,{mapId:'witch-cave',step,player});}};
 return {fight,saint,told,saved,run,player,done(){fight.dispose();scene.dispose();}};
}
const OMEN_LINES=chapter1.DIALOGUES['elena-omen'].map(row=>row.text);
test('what is said before her turn is said every time, also to whoever has watched the turn before; only the turn itself is short then',()=>{
 for(const seen of [false,true]){
  const r=rig({turnSeen:()=>seen});try{
   r.run(.3);r.saint.brain.hp=0;r.run(OMEN.fall+OMEN.seconds+.4);const spoken=r.told.filter(row=>row[2]);
   assert.deepEqual(spoken.map(row=>row[2]),OMEN_LINES,'seen before: '+seen);assert.deepEqual(spoken.map(row=>row[1]),['hero','her','her','hero']);
   for(let i=1;i<spoken.length;i++)assert.ok(spoken[i][0]>=spoken[i-1][0]+spoken[i-1][3]-.15,'one after another');
   assert.equal(r.fight.parts().cut.short,seen);assert.equal(r.fight.parts().omen.on,false);
  }finally{r.done();}
 }
 assert.ok(turnSeconds(true)<turnSeconds(false));
});
test('a game closed in the middle of her turn goes on with her turn; that it was watched is kept with the game, not with the phone',()=>{
 let owed=true;const r=rig({turnOwed:()=>owed,savePhase:p=>{r.saved.push(p);if(p==='turn')owed=false;}});
 try{r.run(.3);assert.equal(r.fight.cutActive,true,'from her last blow on, without fighting her again');assert.equal(r.saved.at(-1),'turn');}finally{r.done();}
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.match(story,/turnSeen:elenaTurnSeen,onTurnSeen:markElenaTurn/);assert.match(story,/elenaPhaseKey\+':turn'/);assert.doesNotMatch(story,/turnSeen:\(\)=>\w+\.seen\(/);
});
test('chapter 2 tells her turn with the same words, without Rika\'s thoughts, which Elena does not hear',async()=>{
 let options=null;const fight={prepare:()=>true,dispose(){}},play=createElenaTurnPlay({api:{world:{mapId:'witch-cave'},battle:{preloadMourning:()=>true}},doc:null,party:null,line:(id,i)=>chapter1.DIALOGUES[id][i].text,tell:(...row)=>rows.push(row),load:async()=>({createElenaFight:o=>{options=o;return fight;}})}),rows=[];
 await play.warm();const said=OMEN_LINES.map((_,i)=>options.line('elena-omen',i)).filter(text=>text&&options.heard(text));
 assert.deepEqual(said,OMEN_LINES.slice(0,3));options.tell('hero',said[0],2);options.tell('her',said[1],2);assert.deepEqual(rows.map(row=>row[0]),['리카','엘레나']);
});

// main 2026-12-29: struck down by a real blow, M08 has to be over when her fall has played, and the way home open.
test('a real last blow tells of the witch\'s defeat, once',async t=>{
 const s=await stage(t),witch=s.battle.encounters.find(e=>e.phase===2);s.defeats.length=0;witch.brain.hp=1;witch.brain.hit({damage:14});
 await s.tick();await s.tick();assert.ok(witch.brain.hp<=0);assert.deepEqual(s.defeats.map(e=>[e.kind,e.phase]),[['elena',2]]);assert.equal(s.fight.holdsDefeat(step),true,'kept until her fall has played');
});
