// The way a blow will go, shown in red before it comes (0.4, foresight-fx.js; the chapter foes' real blows against their strokes: v04-foe-strikes.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {FORESIGHT,RED,createForesight,foreseen,plainSight,FAN} from '../src/v03/foresight-fx.js';
import {attackPath,pathLine,strikingLimbs} from '../src/v03/foresight-path.js';
import {createAttackLines,LINES} from '../src/v03/attack-lines.js';
import {addChargeWindup,tellState} from '../src/v03/attack-tells.js';
import {ramChargeTravel} from '../src/wolf-v02-spec.js';
import {BOSS_ATTACKS} from '../src/boss-spec.js';
import {bearContactFixture} from './helpers/bear-contact-fixture.js';
import {beginWolfHunt,stepWolfHunt,wolfHuntFixture} from './helpers/wolf-hunt-fixture.js';

const DT=1/60,N=24;
// The strokes as drawn: middle line and half width of the k-th ribbon.
const ribbon=(fore,k=0)=>{const p=fore.mesh.getVerticesData('position'),cue=fore.mesh.getVerticesData('cue'),cut=cue[k*N*8+3]>0,rows=[];for(let i=0;i<N;i++){const a=(k*N+i)*6;rows.push([...[0,1,2].map(c=>cut?p[a+c]*.575+p[a+3+c]*.425:(p[a+c]+p[a+3+c])/2),Math.hypot(p[a]-p[a+3],p[a+1]-p[a+4],p[a+2]-p[a+5])/2]);}return rows;};
const beside=(rows,p)=>{let least=9;for(let k=0;k<rows.length-1;k++){const a=rows[k],b=rows[k+1],v=[0,1,2].map(c=>b[c]-a[c]),l=v[0]**2+v[1]**2+v[2]**2||1,t=Math.max(0,Math.min(1,v.reduce((sum,x,c)=>sum+x*(p[c]-a[c]),0)/l));least=Math.min(least,Math.hypot(...v.map((x,c)=>a[c]+x*t-p[c]))-(a[3]+b[3])/2);}return least;};
const shapeAt=scene=>[...scene.meshes.find(mesh=>mesh.name.startsWith('v03-foresight-shape-')&&mesh.isEnabled(false)&&!mesh.name.endsWith('-probe'))._thinInstanceDataStorage.matrixData.slice(12,15)];
function stage(t){const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;caveFogFallback(scene).getInternalTexture().isReady=true;new FreeCamera('camera',new Vector3(0,2,-6),scene);t?.after(()=>{scene.dispose();engine.dispose();});return {engine,scene};}
// Without a clip to read: the zone and the side say it.
const bare=(more={},brain={})=>({active:true,kind:'goblin-warrior',radius:.4,actor:{position:new Vector3(0,.4,3),rotation:{y:Math.PI}},attackRange:()=>1.8,brain:{hp:90,mode:'attack',state:'Attack',impacted:false,stagger:0,serial:3,elapsed:.1,profile:{windup:.5,reach:1.8},...brain},...more});

test('a wolf: its bites pass in their strokes, its charge and its leap end where the red body stands',async t=>{
 const f=await wolfHuntFixture(t);f.world.gameplayV03=true;f.world.edition='moonforest-0.4';caveFogFallback(f.scene).getInternalTexture().isReady=true;
 let clock=0;const fore=createForesight({scene:f.scene,encounters:()=>f.battle.encounters,ground:()=>0,now:()=>clock,plain:false});await fore.preparation;assert.equal(fore.ready,true);
 const lines=createAttackLines({encounters:()=>f.battle.encounters,player:()=>f.player.position});
 for(const id of ['quick-bite','chain-bite','paw-swipe']){
  const e=await beginWolfHunt(f,id);let told=null,frames=0,line=null,least=9;
  for(let i=0;i<120;i++){
   clock+=1000*DT;lines.update();fore.update();const slot=fore.inspect().slots[0];if(slot&&!slot.flashing){frames++;if(slot.drawn>=1&&!slot.wipe){told=ribbon(fore);line=e.attackLine?.line;}}
   stepWolfHunt(f,e,DT);f.scene.render();if(e.brain.mode!=='attack')break;
   if(told&&Math.abs(e.brain.time-e.brain.action.impact)<.03)for(const [node,offset] of strikingLimbs(e)){const p=Vector3.TransformCoordinates(offset??Vector3.Zero(),node.computeWorldMatrix(true));least=Math.min(least,beside(told,[p.x,p.y,p.z]));}
  }
  assert.ok(frames*DT>.5,id+' is told for '+(frames*DT).toFixed(2)+' s');assert.ok(least<.05,id+': the jaw passes '+least.toFixed(2)+' m beside the stroke');
  assert.equal(line,pathLine(attackPath(e,{action:e.brain.actions?.[id]??e.brain.action}),e.attackBodyHeight??1.1),id+': one side for the stroke and the guard');const over=told.at(-2)[0]-told[2][0];assert.ok(line.endsWith(over<0?'right':'left')&&Math.abs(over)>.4,`${id}: lit ${line}, drawn over ${over.toFixed(2)}`);
 }
 // The charge: the real body is where the red one stands when the blow lands, from near and from as far as it sets out.
 for(const far of [.8,.9,1]){
  const own=f.battle.encounters[0].brain,d=far*(own.ramReach+ramChargeTravel(own.actions.lunge.contactStart,own.gait.runSpeed)+.10);
  const e=await beginWolfHunt(f,'quick-bite',{z:d});addChargeWindup(e.brain);fore.reset();e.brain.startAction('lunge',{distance:d});let stand=null,least=9,struck=0;
  for(let i=0;i<120&&!(struck&&e.brain.ramContactTime>e.brain.action?.contactEnd);i++){clock+=1000*DT;fore.update();const slot=fore.inspect().slots[0];if(slot?.kind===2&&i>25){assert.equal(slot.shape,true);stand??=shapeAt(f.scene);}
   stepWolfHunt(f,e,DT);f.scene.render();if(e.brain.ramStage==='charge'&&e.brain.ramContactTime>=e.brain.action.contactStart){struck++;least=Math.min(least,Math.hypot(stand[0]-e.actor.position.x,stand[2]-e.actor.position.z));}}
  assert.ok(struck&&least<.2,`from ${d.toFixed(1)} m: the body comes ${least.toFixed(2)} m from the red one`);assert.ok(Math.hypot(stand[0]-f.player.position.x,stand[2]-f.player.position.z)>=e.radius+.3,'and it does not stand in her');
 }
 // As big as the beast and a little more, in metres.
 {const red=f.scene.meshes.find(mesh=>/^v03-foresight-shape-(?!probe)/.test(mesh.name)),span=(points,c)=>{let low=1e9,high=-1e9;for(const p of points){low=Math.min(low,p[c]);high=Math.max(high,p[c]);}return high-low;},drawn=red.getVerticesData('position'),rows=[];for(let i=0;i<drawn.length;i+=3)rows.push([drawn[i],drawn[i+1],drawn[i+2]]);
  const e=f.battle.encounters[0];assert.ok(e.actor.scaling.x!==1);assert.ok(Math.abs(span(rows,1)/e.config.height-1)<.3,`${span(rows,1).toFixed(2)} m high, the wolf ${e.config.height}`);}
 // The leap that pins: the red body stands where the real one comes down.
 {
  const e=await beginWolfHunt(f,'pin');let stand=null,at=null;
  for(let i=0;i<200&&!at;i++){clock+=1000*DT;fore.update();const slot=fore.inspect().slots[0];if(slot&&slot.kind===2&&!slot.flashing&&i>25){assert.equal(slot.shape,true);stand??=shapeAt(f.scene);}
   stepWolfHunt(f,e,DT);f.scene.render();if(e.brain.time>=e.brain.action?.impact)at=e.actor.position.asArray();}
  assert.ok(stand&&at&&Math.hypot(stand[0]-at[0],stand[2]-at[2])<.45,`stands at ${stand}, lands at ${at}`);
 }
 // Four visits of a map: nothing stays.
 const count=()=>[f.scene.meshes.length,f.scene.materials.length,f.scene.geometries.length,f.scene.textures.length].join('/');fore.reset();const kept=count();
 for(let i=0;i<4;i++){const e=await beginWolfHunt(f,'pin');for(let k=0;k<30;k++){clock+=1000*DT;fore.update();stepWolfHunt(f,e,DT);}assert.ok(fore.live>0);f.battle.hide();fore.reset();assert.equal(fore.live,0);assert.equal(count(),kept);}
 fore.dispose();fore.dispose();assert.equal(f.scene.meshes.some(mesh=>mesh.name.startsWith('v03-foresight')),false);
});

test('the bear: the way of each blow that has one is round its own body',async t=>{
 const {bear}=await bearContactFixture(t);let shown=0;
 for(const name of BOSS_ATTACKS.map(row=>row.name)){
  const path=attackPath(bear,{state:name,durations:bear.brain.durations});if(!path){assert.ok(['Skill_01','Right_Jab_from_Guard','Left_Uppercut_from_Guard','Shield_Push_Left'].includes(name),name+' has no way');continue;}shown++;
  assert.ok(path.points.every(Number.isFinite),name);assert.ok(path.hit>0&&path.hit<=1,name);assert.ok(path.length>.3,name+' goes '+path.length.toFixed(2)+' m');assert.ok(LINES.includes(pathLine(path,2.2)));
  // Round the body, not beside the world: within the reach of its limbs.
  for(let i=0;i<N;i++)assert.ok(Math.hypot(path.points[i*3],path.points[i*3+2])<4.5&&path.points[i*3+1]>=.119&&path.points[i*3+1]<5,name+' at '+path.points.slice(i*3,i*3+3));
 }
 assert.ok(shown>=7,shown+' blows');
});

test('one stroke for a cut, two edges and a mark where it lands for a heavy one, a line for an arrow; gone when it has struck or been broken off',async t=>{
 const {scene}=stage(t);let clock=1000,list=[];const before=[scene.meshes.length,scene.materials.length,scene.textures.length];
 const fore=createForesight({scene,encounters:()=>list,ground:()=>.4,now:()=>clock,plain:true});await fore.preparation;
 const step=(frames=1)=>{for(let i=0;i<frames;i++){clock+=1000*DT;fore.update();}return fore.inspect();};
 step();assert.equal(fore.mesh.isEnabled(false),false,'nothing is drawn while nobody strikes');
 const cut=bare();list=[cut];let seen=step(20);assert.equal(seen.live,1);assert.equal(seen.strips,4,'its way, and the place where it hurts');assert.equal(seen.slots[0].kind,1);assert.equal(fore.mesh.isEnabled(false),true);assert.equal(fore.mesh.subMeshes[0].indexCount,(N-1)*6*4);
 // From the side it is said to come from: who faces +z has her right at -x.
 for(const [line,sign] of [['high_right',1],['high_left',-1]]){fore.reset();cut.attackLine={line};step(20);const rows=ribbon(fore);assert.ok((rows.at(-2)[0]-rows[2][0])*sign>.5,line+' from '+rows[2][0].toFixed(2)+' to '+rows.at(-2)[0].toFixed(2));}
 // It has struck: the rest goes with the blow, quickly.
 cut.brain.elapsed=.49;step();cut.brain.impacted=true;assert.equal(step().slots[0]?.flashing,true);assert.equal(step(Math.ceil(FORESIGHT.wipe/DT)+1).live,0);assert.equal(fore.mesh.isEnabled(false),false);
 // Broken off by a stagger: it fades, it does not strike.
 const broken=bare();list=[broken];step(10);broken.brain.stagger=1;assert.equal(step().slots[0]?.flashing,false);assert.equal(step(Math.ceil(FORESIGHT.fade/DT)+1).live,0);
 const heavy=bare({kind:'hobgoblin-boss',attackBodyHeight:2.9},{move:null});heavy.isHeavyAttack=()=>true;heavy.brain.profile.heavy=true;list=[heavy];seen=step(20);
 if(seen.slots[0].heavy)assert.equal(seen.strips,4);
 const archer=bare({kind:'goblin-archer',aim:new Vector3(0,.4,-3),profile:{missile:'arrow'}},{});list=[archer];fore.reset();seen=step(20);assert.equal(seen.slots[0]?.kind,3);const rows=ribbon(fore);assert.ok(Math.abs(rows.at(-1)[2]+3)<.6&&Math.abs(rows[0][2]-3)<.6,'from the bow to whom it is meant for');
 // A foe the story hides says nothing.
 fore.reset();list=[bare({storyHold:true,actor:{position:new Vector3(),rotation:{y:0},isEnabled:()=>false}})];assert.equal(step(5).live,0);
 fore.dispose();assert.deepEqual([scene.meshes.length,scene.materials.length],before.slice(0,2));
});

test('anyone else shows the place itself on the ground, from under its own body, filled as the blow comes',async t=>{
 for(const kind of ['wolf','gray-wolf','stylized-wolf','wolf-3','goblin-warrior','goblin-archer','goblin-shaman','hobgoblin-boss'])assert.equal(foreseen({kind}),true,kind);
 for(const kind of ['bear','elena','ghoul-warrior','zombie'])assert.equal(foreseen({kind}),false,kind);for(const id of ['fox','boar'])assert.equal(foreseen({kind:'wolf',regularWolfId:id}),false,id);
 const {scene}=stage(t);let clock=1000;const ghoul=bare({kind:'ghoul-warrior'}),fore=createForesight({scene,encounters:()=>[ghoul],ground:()=>.4,now:()=>clock,plain:false});t.after(()=>fore.dispose());await fore.preparation;
 const step=n=>{for(let i=0;i<n;i++){clock+=1000*DT;fore.update();}return fore.inspect();};
 const told=Object.assign(tellState(ghoul),{brain:ghoul.brain,serial:3,windup:true,remaining:.6,total:.6});
 assert.equal(step(18).strips,3);const p=fore.mesh.getVerticesData('position'),cue=fore.mesh.getVerticesData('cue'),look=fore.mesh.getVerticesData('look'),at=ghoul.actor.position;let near=9,far=0,filled=cue[3];
 for(let v=0;v<3*N*2;v++){assert.ok(cue[v*4+3]>=FAN&&cue[v*4+3]<FAN+1);assert.ok(Math.abs(p[v*3+1]-.46)<1e-3,'on the ground');const d=Math.hypot(p[v*3]-at.x,p[v*3+2]-at.z);near=Math.min(near,d);far=Math.max(far,d);}
 assert.ok(near<1e-6,'from under its own body');assert.ok(Math.abs(far-look[2]*1.03)<1e-3,'as far as it reaches');told.remaining=.2;step(2);assert.ok(fore.mesh.getVerticesData('cue')[3]>filled+.3,'filled as the blow comes');
});

test('a lesson: the bite that is met in the middle is drawn straight on',async t=>{
 const {scene}=stage(t);let clock=1000;const wolf=bare({kind:'wolf',regularWolfId:'gray-wolf',storyHold:{},storyTell:{shape:1,x:0,y:.4,z:3,yaw:Math.PI,width:3,length:1.9,startOffset:0,radius:1.9,halfAngle:.6,progress:.4,danger:0,serial:7}},{action:null});
 Object.assign(tellState(wolf),{brain:wolf.brain,serial:7,windup:true,remaining:.5,total:.8});const lines=createAttackLines({encounters:()=>[wolf],player:()=>({x:0,y:0,z:0})}),fore=createForesight({scene,encounters:()=>[wolf],ground:()=>.4,now:()=>clock,plain:true});t.after(()=>fore.dispose());await fore.preparation;
 for(let i=0;i<20;i++){clock+=1000*DT;lines.update();fore.update();}assert.equal(lines.threat.line,'center');const rows=ribbon(fore);assert.ok(Math.abs(rows.at(-1)[0]-rows[0][0])<.1&&rows[0][2]-rows.at(-1)[2]>.6);
});

test('many foes at once stay within one mesh, and its frame makes nothing new',async t=>{
 const {scene}=stage(t);let clock=1000;const list=Array.from({length:14},(_,i)=>bare({actor:{position:new Vector3(i-6,.4,3),rotation:{y:Math.PI}}},{serial:i}));
 const fore=createForesight({scene,encounters:()=>list,ground:()=>0,now:()=>clock,plain:true});t.after(()=>fore.dispose());await fore.preparation;
 for(let i=0;i<30;i++){clock+=1000*DT;fore.update();}assert.equal(fore.live,FORESIGHT.slots);assert.ok(fore.inspect().strips<=FORESIGHT.strips);assert.ok(fore.mesh.getVerticesData('position').every(Number.isFinite));
 const buffers=()=>['position','cue','look'].map(kind=>fore.mesh.getVertexBuffer(kind));const kept=buffers();
 // The engine's own compiling and a collection that falls into the window move one reading by several MB (it failed once in
 // four on unchanged code): the frames are warmed first, and what every one of three windows makes is what the frame makes.
 const frames=count=>{for(let i=0;i<count;i++){clock+=1000*DT;fore.update();}},made=[];frames(400);
 for(let i=0;i<3;i++){globalThis.gc?.();const from=process.memoryUsage().heapUsed;frames(600);made.push(process.memoryUsage().heapUsed-from);}
 buffers().forEach((buffer,i)=>assert.equal(buffer,kept[i]));const least=Math.min(...made.map(Math.abs));assert.ok(least<12e6,'600 frames of eight blows: '+(least/1e6).toFixed(1)+' MB');
});

test('without a graphics chip there are only the strokes; the red is the one of the sword ring',()=>{
 assert.equal(plainSight({},true),true,'a phone');
 const engineOf=renderer=>({getGlInfo:()=>({renderer}),getCaps:()=>({maxTextureSize:8192})});
 assert.equal(plainSight(engineOf('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)')),true);assert.equal(plainSight(engineOf('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)')),true);
 assert.equal(plainSight(engineOf('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)')),false);assert.equal(plainSight(engineOf('ANGLE')),false,'a masked name keeps the red bodies');
 assert.deepEqual(RED.told.map(x=>Math.round(x*255)),[196,30,34]);assert.deepEqual(RED.near.map(x=>Math.round(x*255)),[255,58,48]);
});
