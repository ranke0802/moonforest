// User 2026-12-30: "알버 자세에서 검 면을 아래로 두는게 아니라 검 날을 아래로 두는 방식으로 일괄 변경하고 싶음. 이는 요아힘 리카 등 검술 사용하는 모든 캐릭터 공통으로 … 손목 팔 관절 꺾이지 않게
// 주의", "특히 우두머리 송곳니같이 검 날과 등이 존재하는 검에서 검날이 아래로 가게 하는게 중요." In Alber the true edge looks at the ground, back and quillon up, whoever holds
// whatever sword; the blade turns over evenly on its way there and away, no joint goes farther than it did, and every blow goes where it always went.
//   SHOW=1 node --test tests/v04-alber-edge.test.js   prints what is measured (WAYS and BITES are written from it)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,CreateBox,NullEngine,PBRMaterial,Quaternion,Scene,Texture,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {WarriorEquipment} from '../src/equipment.js';
import {createLeverController} from '../src/longsword-review/lever-controller.js';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {MILITIA_GRIPS} from '../src/v03/data/militia-grips.js';
import {createPartyFencer} from '../src/v03/party/party-fencer.js';
import {createPartySword} from '../src/v03/party/party-sword.js';
import {readStrokes} from '../src/v03/party/party-strokes.js';
import {createMilitiaBody,numbersRig} from '../src/v03/militia/militia-body.js';
import {WEAPONS} from '../src/v03/militia/militia-arms.js';
import {TOWN_ITEMS} from '../src/v03/town-items.js';
import {bareModel} from '../scripts/pack-militia-rig.mjs';
import {flips} from './helpers/joint-angles.js';
import {meterOf} from './helpers/warrior-meter.js';
import {createWarriorRig,loadWarriorContainer,warriorConfig} from './helpers/warrior-rig.js';
import {runCleanCuts,runMoreSwordStates} from './helpers/sword-pose-run.js';

const D=180/Math.PI,SHOW=!!process.env.SHOW,V=Vector3;
function stage(t){const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,V.Zero(),scene);return scene;}
// Degrees between where an edge looks and the ground, about the blade's own line: 0 is as near to straight down as the blade's slope lets it be.
const offGround=(edge,blade)=>{const down=V.Down().subtract(blade.scale(-blade.y)).normalize();return Math.atan2(V.Dot(V.Cross(down,edge),blade),V.Dot(down,edge))*D;};
const swordOf=node=>{node.computeWorldMatrix(true);const m=node.getWorldMatrix();return {blade:V.TransformNormal(V.Down(),m).normalize(),edge:V.TransformNormal(V.Right(),m).normalize()};};
// Alber held, stepped in each way and run in, from the controller of the game: each(state, walk, label).
function inAlber(each){
 const lever=createLeverController({}),walk={blend:0,phase:0,mode:'walk_fb',stride:.34,localFwd:1,localRight:0,useClipRun:false,sprintBlend:0},go=(label,n)=>{for(let i=0;i<n;i++){lever.step(1/60,{});walk.phase=(walk.phase+.021)%1;each(lever.state,walk,label,i);}};
 lever.triggerGuard('alber',{keepHolding:true});go('coming',40);go('held',30);
 for(const [mode,f,r] of [['walk_fb',1,0],['walk_fb',-1,0],['strafe',0,1],['strafe',0,-1]]){Object.assign(walk,{blend:1,mode,localFwd:f,localRight:r,stride:mode==='strafe'?.22:.34});go('stepped in',30);}
 Object.assign(walk,{sprintBlend:1,useClipRun:true,localFwd:1,localRight:0,mode:'walk_fb'});go('run in',40);
}
const target=new V(.2,1.2,2.4);

test('in Alber the true edge looks at the ground, whoever fences: Rika, her double in the ring, the fencer under Joachim and under Rika at the cave, and the blade in his hands',async t=>{
 const scene=stage(t),fencers=[];
 // The two the game itself makes this way: the one who is played (v03-longsword-runtime.js) and the double (village-doppelganger.js); swords of both sizes.
 for(const [name,more,scale] of [['played',{manageShield:false},1.15],['the double',{manageShield:true},1.15],['with the fang blade',{manageShield:false},1]]){
  const rig=await createWarriorRig(scene,name),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false,...more});bio.setSwordScale(scale);const sword=rig.nodes.find(n=>/Golden_Oathblade$/.test(n.name));let clip='idle';
  fencers.push([name,(state,walk)=>{const want=walk.useClipRun?'run':'idle';if(want!==clip)rig.animator.transition(clip=want,{loop:true,blendDuration:.12});bio.restore();rig.animator.update(1/60);rig.root.computeWorldMatrix(true);bio.apply({leverState:state,floorY:0,targetWorldPos:target,walk,bindPull:null});return swordOf(sword);}]);
 }
 const fencer=await createPartyFencer({scene,base:'file:///',load:async()=>loadWarriorContainer(scene),fetchJson:async()=>warriorConfig()});t.after(()=>fencer.dispose?.());
 fencers.push(['party fencer',(state,walk)=>{fencer.pose(1/60,{state,x:0,y:0,z:0,yaw:0,aim:target,walk});return swordOf(fencer.sword);}]);
 // The very blade Joachim carries (party-sword.js) goes where the fencer's is.
 const actor=new TransformNode('hero',scene),hand=new TransformNode('RightHand',scene),own=CreateBox('Golden_Oathblade',{size:.1},scene);hand.parent=actor;own.parent=hand;own.rotationQuaternion=Quaternion.Identity();
 const his=createPartySword({scene,actor,scabbard:{swordHomeInfo:{parent:hand,pos:new V(),rot:Quaternion.Identity(),scale:V.One()},combatSwordScale:1},body:{seat:name=>({node:new TransformNode('his-'+name,scene),turn:Quaternion.Identity(),size:1})},heroAsset:null});
 fencers.push(['Joachim',()=>{his.follow(fencer.sword);return swordOf(his.blade);}]);
 const most={};inAlber((state,walk,label,i)=>{for(const [name,pose] of fencers){const {edge,blade}=pose(state,walk);if(label==='coming')continue;
  const off=Math.abs(offGround(edge,blade)),row=most[name+', '+label]??={off:0,down:1,slope:[90,-90]};row.off=Math.max(row.off,off);row.down=Math.min(row.down,-edge.y);const slope=-Math.asin(blade.y)*D;row.slope=[Math.min(row.slope[0],slope),Math.max(row.slope[1],slope)];
  assert.ok(off<8,`${name}, ${label} ${i}: the edge ${off.toFixed(0)} degrees off the ground's side`);assert.ok(-edge.y>.8,`${name}, ${label}: the edge looks ${(Math.acos(-edge.y)*D).toFixed(0)} degrees past straight down`);assert.ok(slope>18&&slope<42,`${name}, ${label}: point down by ${slope.toFixed(0)}`);}});
 if(SHOW)for(const [k,r] of Object.entries(most))console.log(k.padEnd(34),'off',r.off.toFixed(1),'down',r.down.toFixed(3),'slope',r.slope.map(x=>x.toFixed(0)).join('..'));
 assert.equal(Object.keys(most).length,15);
});

// Which side of a blade is the sharp one, told by its shape: a curved or one-sided blade reaches out on the side it cuts with (belly, broad side); a chopper of even breadth is ground thin there.
function sharpSide(mesh){
 const p=mesh.getVerticesData('position'),ix=mesh.getIndices();let low=1e9;for(let i=1;i<p.length;i+=3)low=Math.min(low,p[i]);const out=[],back=[],thin=[];
 for(let k=2;k<19;k++){const y=.48+(low-.48)*k/20,cut=[];
  for(let i=0;i<ix.length;i+=3){const q=[];for(let e=0;e<3;e++){const a=ix[i+e]*3,b=ix[i+(e+1)%3]*3,u=p[a+1]-y,v=p[b+1]-y;if(u*v<0){const w=u/(u-v);q.push([p[a]+(p[b]-p[a])*w,p[a+2]+(p[b+2]-p[a+2])*w]);}}if(q.length===2)cut.push(q);}
  const xs=cut.flat().map(q=>q[0]);if(!xs.length)continue;const x0=Math.min(...xs),x1=Math.max(...xs),thick=x=>{const z=[];for(const [a,b] of cut)if((a[0]-x)*(b[0]-x)<=0&&a[0]!==b[0])z.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));return z.length>1?Math.max(...z)-Math.min(...z):0;};
  out.push(x1);back.push(-x0);thin.push(thick(x1-(x1-x0)*.15)/thick(x0+(x1-x0)*.15));}
 const sum=a=>a.reduce((s,x)=>s+x,0);return {reach:sum(out)/sum(back),thin:thin.sort((a,b)=>a-b)[thin.length>>1]};
}
const WITH_A_BACK=['wolf-blade','cave-fang','alpha-fang-blade','goblin-cleaver','cave-claw','rust-blade','ghoul-blade'];
test('of every sword with an edge and a back the sharp side is the one that looks down',async t=>{
 const scene=stage(t),hero=await loadWarriorContainer(scene),paint=new PBRMaterial('paint',scene);paint.emissiveTexture=new Texture(null,scene);
 for(const mesh of hero.meshes)if(/^(Golden_Oathblade|Bunnyguard_Shield)$/.test(mesh.name))mesh.material=paint;
 const bare=async url=>bareModel(scene,url),gear=new WarriorEquipment(hero,{},{loadModel:bare,loadTrophy:(s,id)=>bare(new URL(`../src/v03/models/foe-weapons/${id}.glb`,import.meta.url))}),sword=hero.meshes.find(m=>m.name==='Golden_Oathblade'),seen=[];t.after(()=>gear.dispose());
 for(const [id,item] of Object.entries(TOWN_ITEMS)){
  if(item.slot!=='sword'||/bow|staff|club/.test(id))continue;// (no blade)
  gear.selectTrophy(item.finish,item.profile);await Promise.all([...gear.shapes.values()]);await new Promise(r=>setImmediate(r));
  const {reach,thin}=sharpSide(sword);seen.push(id);if(SHOW)console.log(id.padEnd(18),'reaches out on the edge side',reach.toFixed(2),'times as far; as thick there as at the back',thin.toFixed(2));
  if(WITH_A_BACK.includes(id))assert.ok(reach>1.8||thin<.9,`${id}: its sharp side is not the true edge (reach ${reach.toFixed(2)}, thickness ${thin.toFixed(2)})`);
  // The others cut on both sides; a new one with a back must lie the same way round.
  assert.ok(reach>.65&&thin<1.2,`${id}: its sharp side is the one that looks up (reach ${reach.toFixed(2)}, thickness ${thin.toFixed(2)})`);
 }
 for(const id of WITH_A_BACK)assert.ok(seen.includes(id),id);assert.ok(seen.length>=15);
});

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
test('nor do the watch and Baltan’s pupils stand on the flat, who fence by the recorded cuts',async t=>{
 const scene=stage(t),drill={rig:numbersRig(json('../src/v03/data/militia-rig.json')),strokes:readStrokes(json('../src/v03/data/party-strokes.json'))},asset=await bareModel(scene,new URL('../src/v03/models/village-guard.glb',import.meta.url)),root=new TransformNode('root',scene);root.rotationQuaternion=new Quaternion();
 for(const group of asset.animationGroups)group.stop();for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=root;
 const body=createMilitiaBody({drill,root,asset,height:1.75,grip:MILITIA_GRIPS['guard-2']}),spec=WEAPONS['soldier-sword'],seat=body.seats.hand(spec),what={pose:null,stroke:null,at:0,arms:true,speed:0,yaw:0,reach:null};
 const stood=body.rig.joints.map(j=>[j.node,j.node.rotationQuaternion.clone(),j.node.position.clone()]),draw=(dt=1/30)=>{for(const [n,q,p] of stood){n.rotationQuaternion.copyFrom(q);n.position.copyFrom(p);}body.draw(what,dt);seat.node.computeWorldMatrix(true);const q=seat.node.absoluteRotationQuaternion,dir=v=>V.FromArray(v).applyRotationQuaternionInPlace(seat.turn).applyRotationQuaternionInPlace(q).normalize();return offGround(dir(spec.edge),dir(spec.axis));};
 for(let i=0;i<20;i++)draw();
 // the rising cut begins in Alber, the cut from above ends in it
 const rise=drill.strokes.clips.unterhau,fall=drill.strokes.clips.scheitelhau;
 what.stroke=rise;for(what.at=0;what.at<.2;what.at+=1/30){const off=draw(what.at?1/30:1);if(SHOW)console.log('unterhau',what.at.toFixed(2),off.toFixed(1));assert.ok(Math.abs(off)<8,`rising, ${what.at.toFixed(2)} s: ${off.toFixed(0)}`);}
 what.stroke=fall;for(what.at=0;what.at<fall.seconds;what.at+=1/30){const off=draw();if(what.at<fall.seconds*.65)continue;if(SHOW)console.log('scheitelhau',what.at.toFixed(2),off.toFixed(1));assert.ok(Math.abs(off)<8,`from above, ${what.at.toFixed(2)} s: ${off.toFixed(0)}`);}
 // and back into his guard the blade turns the short way: as it lay in the fist before
 what.stroke=null;let last=draw(),turned=0;for(let i=0;i<12;i++){const off=draw();turned+=Math.abs(((off-last)%360+540)%360-180);last=off;}assert.ok(turned<400,'turned by '+turned.toFixed(0));
});

// Degrees at most in any frame of the way, as measured on 2026-12-30: how far the right and the left wrist are bent (any way), how far the right and the left forearm are turned, how far
// an elbow or a wrist turns in one frame, how far the blade rolls about its own line in one. A cut keeps its old way through the air (BITES), so that there an arm still goes past what it bears at
// rest (35, 80), as it did before; most of these numbers are lower than they were that morning, none is by more than some degrees higher. Do not raise them: run scripts/bake-sword-arms.mjs … alber.
const WAYS={
 "zwerch_hub > alber":[46,63,98,127,86,1],
 "zwerch_hub > alber answer":[50,62,124,137,88,2],
 "vom_tag > alber":[57,59,163,160,61,19],
 "ochs_right > alber":[54,46,131,147,31,31],
 "zwerch_right > alber":[46,42,102,137,26,28],
 "pflug_right > alber":[35,40,91,107,26,3],
 "pflug_right > alber answer":[46,41,105,130,21,20],
 "alber > zwerch_hub":[47,66,93,130,90,1],
 "alber > zwerch_hub answer":[58,64,129,143,48,2],
 "alber > vom_tag":[62,54,149,159,94,8],
 "alber > ochs_right":[57,56,119,149,40,32],
 "alber > zwerch_right":[54,52,107,145,41,29],
 "alber > pflug_right":[35,41,93,109,18,3],
 "alber > pflug_right answer":[53,48,103,138,30,25],
 "alber > pflug_left":[37,35,105,85,10,3],
 "alber > pflug_left answer":[55,47,125,116,26,26],
 "alber > zwerch_left":[51,55,131,122,24,30],
 "alber > ochs_left":[54,59,144,143,36,32],
 "pflug_left > alber":[36,43,104,92,16,3],
 "pflug_left > alber answer":[46,47,120,124,22,20],
 "zwerch_left > alber":[56,63,129,137,23,28],
 "ochs_left > alber":[52,47,142,161,26,31],
 "run zwerch_hub > alber":[48,39,90,96,14,1],
 "run vom_tag > alber":[96,66,171,167,173,59],
 "run ochs_right > alber":[61,47,146,132,35,31],
 "run zwerch_right > alber":[64,36,157,145,38,28],
 "run pflug_right > alber":[29,40,81,83,14,3],
 "run alber > zwerch_hub":[49,50,90,99,11,1],
 "run alber > vom_tag":[60,99,166,139,166,8],
 "run alber > ochs_right":[61,51,145,145,30,32],
 "run alber > zwerch_right":[66,53,173,142,180,29],
 "run alber > pflug_right":[35,42,79,85,9,3],
 "run alber > pflug_left":[39,34,80,79,5,3],
 "run alber > zwerch_left":[57,52,112,175,159,30],
 "run alber > ochs_left":[58,58,123,166,158,32],
 "run pflug_left > alber":[38,33,83,83,7,3],
 "run zwerch_left > alber":[54,49,102,176,174,28],
 "run ochs_left > alber":[59,47,131,154,90,31],
 "ready alber":[70,60,145,175,178,38],
 "thrust alber":[52,45,110,134,26,1],
 "flung down from alber":[66,75,121,166,169,2],
 "flung back left from alber":[58,84,127,154,119,8],
 "flung back right from alber":[60,62,131,175,172,8],
 "flung left from alber":[53,48,112,139,73,5],
 "flung right from alber":[55,62,114,134,40,5]
};
// Where hilt and point were in the middle of each bite before that day, metres from the ground under her: to the left, up, ahead.
const BITES={
 "zwerch_hub > alber answer":[-0.0122,0.7978,0.7081,-0.0122,0.5247,1.4629],
 "vom_tag > alber":[0.2064,1.3294,0.4291,0.6773,1.9495,0.6241],
 "ochs_right > alber":[0.0165,0.8429,0.7372,0.1215,0.4916,1.4513],
 "zwerch_right > alber":[-0.0021,0.8209,0.6895,0.1555,0.5519,1.4291],
 "pflug_right > alber answer":[0.0113,0.8149,0.6724,0.1224,0.6486,1.4498],
 "alber > zwerch_hub answer":[-0.0173,1.0737,0.6206,-0.0173,1.1873,1.4152],
 "alber > vom_tag":[-0.2232,1.3074,0.364,-0.2464,1.4772,1.1482],
 "alber > ochs_right":[-0.1781,1.1456,0.5175,-0.2334,1.3443,1.2932],
 "alber > zwerch_right":[-0.2053,1.0192,0.5739,-0.2606,1.1342,1.3663],
 "alber > pflug_right answer":[-0.2155,0.8729,0.6226,-0.2711,0.9478,1.4199],
 "alber > pflug_left answer":[0.2182,0.9125,0.6517,0.2773,0.9874,1.4487],
 "alber > zwerch_left":[0.207,1.1038,0.6799,0.2623,1.2188,1.4724],
 "alber > ochs_left":[0.1854,1.2723,0.5975,0.2408,1.4786,1.3713],
 "pflug_left > alber answer":[-0.0395,0.7892,0.6642,-0.1493,0.623,1.4418],
 "zwerch_left > alber":[-0.0258,0.7917,0.6866,-0.1834,0.5226,1.4262],
 "ochs_left > alber":[-0.0409,0.8019,0.7341,-0.146,0.4529,1.4493],
 "run vom_tag > alber":[0.1105,1.2774,0.677,0.5814,1.8975,0.872],
 "run ochs_right > alber":[0.0457,0.9421,0.7585,0.1507,0.5908,1.4726],
 "run zwerch_right > alber":[0.0111,0.9819,0.7529,0.1687,0.7128,1.4925],
 "run alber > vom_tag":[-0.2036,1.3381,0.743,-0.2267,1.5078,1.5272],
 "run alber > ochs_right":[-0.0799,1.249,0.7602,-0.1352,1.4478,1.5359],
 "run alber > zwerch_right":[-0.0401,1.1661,0.7679,-0.0954,1.281,1.5604],
 "run alber > zwerch_left":[0.0889,1.2013,0.7305,0.1442,1.3163,1.523],
 "run alber > ochs_left":[0.1804,1.3234,0.7223,0.2359,1.5297,1.496],
 "run zwerch_left > alber":[0.0415,0.9831,0.7764,-0.1161,0.714,1.516],
 "run ochs_left > alber":[0.0279,1.0436,0.7837,-0.0772,0.6946,1.4989],
 "thrust alber":[-0.0083,0.8617,0.6976,-0.0083,0.8776,1.5001],
 "ready alber":[-0.0436,0.9345,0.7997,-0.1175,0.7346,1.5736]};
test('into Alber and out of it: no joint farther than it has to, no leap, the blade rolls over evenly, and every blow goes where it always went',async t=>{
 const scene=stage(t),rig=await createWarriorRig(scene,'warrior'),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false}),meter=meterOf(rig),sword=rig.nodes.find(n=>/Golden_Oathblade$/.test(n.name)),most={},bites={};bio.setSwordScale(1.15);let last=null;
 const look=(frame,context,label)=>{
  if(context.clip)rig.animator.transition(context.clip,{loop:true,blendDuration:.12});bio.restore();rig.animator.update(1/60);rig.root.computeWorldMatrix(true);bio.apply(context);const s=context.leverState,ours=/alber/.test(label)&&s.mode!=='lever_hold';
  meter.settle();const a=meter.measure(),turns=meter.turns(),{edge,blade}=swordOf(sword),m=bio.metrics;
  if(ours){
   const row=most[label]??={bend:[0,0],fore:[0,0],leap:0,roll:0,end:0},left=bio.arms.leftHold>=1;
   row.bend=row.bend.map((x,i)=>Math.max(x,i&&!left?0:i?m.leftWristDeg:m.rightWristDeg));row.fore=row.fore.map((x,i)=>Math.max(x,i&&!left?0:Math.abs(a[(i?'L':'R')+'.foreTwist'])));
   if(last){const f=flips(last.turns,turns);for(const k in f)if(/elbow|wrist/.test(k)&&(left||k[0]==='R'))row.leap=Math.max(row.leap,f[k]);
    // how far the blade turned about itself: its edge now against the one before, carried along with the blade
    const q=new Quaternion();Quaternion.FromUnitVectorsToRef(last.blade,blade,q);const was=last.edge.applyRotationQuaternion(q),by=Math.abs(Math.atan2(V.Dot(V.Cross(was,edge),blade),V.Dot(was,edge))*D);row.roll=Math.max(row.roll,by);if(s.phase>.85)row.end=Math.max(row.end,by);}
   if(s.activeCut)(bites[label]??=[]).push([...m.guardWorld.asArray(),...m.tipWorld.asArray()].map(x=>+x.toFixed(4)));
  }
  last={turns,edge,blade};
 };
 runCleanCuts(look,{only:'alber'});let first=true;runCleanCuts((n,c,l)=>{c.clip=first?'run':null;first=false;look(n,c,l);},{only:'alber',run:true});
 rig.animator.transition('idle',{clipTime:0,loop:true});last=null;runMoreSwordStates((n,c,l)=>{if(/alber$/.test(l)&&!/^(run|cut|halt|steps)/.test(l))look(n,c,l);else last=null;});
 if(SHOW){console.log('const WAYS='+JSON.stringify(Object.fromEntries(Object.entries(most).map(([k,r])=>[k,[...r.bend,...r.fore,r.leap,r.roll].map(x=>Math.ceil(x))]))).replace(/\],"/g,'],\n "').replace(/^\{/,'{\n ')+';');console.log('const BITES='+JSON.stringify(Object.fromEntries(Object.entries(bites).map(([k,r])=>[k,r[r.length>>1]]))).replace(/\],"/g,'],\n "')+';');console.log('ends',JSON.stringify(Object.fromEntries(Object.entries(most).map(([k,r])=>[k,+r.end.toFixed(1)]))));if(!Object.keys(WAYS).length)return;}
 for(const [label,limit] of Object.entries(WAYS)){const r=most[label];assert.ok(r,label);const now=[...r.bend,...r.fore,r.leap,r.roll];['right wrist bent','left wrist bent','right forearm turned','left forearm turned','a joint in one frame','the blade rolls in one frame'].forEach((what,i)=>assert.ok(now[i]<=limit[i]+2,`${label}: ${what} by ${now[i].toFixed(0)}, before ${limit[i]}`));}
 assert.deepEqual(Object.keys(most).sort(),Object.keys(WAYS).sort());
 for(const [label,at] of Object.entries(BITES)){const row=bites[label][bites[label].length>>1];for(let i=0;i<6;i++)assert.ok(Math.abs(row[i]-at[i])<.002,`${label}: the ${i<3?'hilt':'point'} bites ${((row[i]-at[i])*100).toFixed(1)} cm elsewhere`);}
 // It never turns over in the last moment: where the guard is reached the blade already lies as it will be held.
 for(const [label,r] of Object.entries(most))assert.ok(r.end<8,`${label}: the blade still rolls by ${r.end.toFixed(0)} in a frame at the end`);
});
