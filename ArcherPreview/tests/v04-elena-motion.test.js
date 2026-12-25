// How the three Elenas move while they fight (0.4, user 2026-12-26: "공격 모션이나 다른 모션 ... 일반적인 게이머가 위화감 없이 받아들일 수 있도록 자연스럽게 개선해줘"; src/v03/elena-motion.js,
// elena-stance.js): what is seen changes, what is played does not. The real bodies on the real encounters, old and new side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FreeCamera,NullEngine,PBRMaterial,Quaternion,Scene,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/index.js';
import {BossBattle} from '../src/boss-battle.js';
import {BossModelLibrary,instantiateBossModel} from '../src/boss-models.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {ElenaBrain,SAINT_CAST_RATE,spellImpact} from '../src/elena-spec.js';
import {fallenSource} from '../src/v03/fallen-boss.js';
import {FALLEN_ELENA} from '../src/v03/fallen-elena.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {CAST} from '../src/v03/party/party.js';
import {ELENA_PACE,HER_FALL,SAINT_ACTS,THROWS,WITCH_BEAT,along,beat,createTurning,elenaMotionOn,neckTo,saintBeat,throwOf} from '../src/v03/elena-motion.js';
import {closeStance} from '../src/v03/elena-stance.js';
import {bareCast,decoders} from './helpers/cast-rig.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';

const DT=1/60,D=180/Math.PI,turned=(a,b)=>2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(a,b))))*D;
const rolls=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;

test('a beat goes through its marks, never back between two that rise, and is the same however it is asked',()=>{
 const b=beat([[0,.1],[.8,.6],[1.2,.8],[1.4,1.0],[2,1.1]]);for(const [t,v] of [[0,.1],[.8,.6],[1.2,.8],[1.4,1.0],[2,1.1],[-1,.1],[9,1.1]])assert.ok(Math.abs(along(b,t)-v)<1e-9,t);
 let last=-1;for(let t=0;t<=2;t+=.01){const v=along(b,t);assert.ok(v>=last-1e-9);last=v;}
 const slow=createTurning(),quick=createTurning();slow.set(0);quick.set(0);for(let i=0;i<10;i++)slow.step(2,.05);for(let i=0;i<60;i++)quick.step(2,.5/60);assert.ok(Math.abs(slow.seen-quick.seen)<.06,'the same way at 20 and at 120 pictures a second');
});
test('each spell of the saint has a motion of its own, and its strike is where the light goes',()=>{
 const clips=Object.values(SAINT_ACTS).map(act=>act.clip);assert.equal(new Set(clips).size,clips.length,'one motion, one spell');assert.ok(!clips.includes('mage_soell_cast_5'),'the clip that stands still for seconds is not a spell');
 for(const [magic,act] of Object.entries(SAINT_ACTS))for(const [release,length] of magic==='ray'?[[1.28,2.2],[1.33,2.3],[1.55,2.67]]:magic==='shards'?[[1.55,2.67],[1.8,3]]:[[1.8,3],[1.97,3.4]]){
  const made=saintBeat(magic,release,length);assert.equal(made.clip,act.clip);assert.ok(Math.abs(along(made.at,release)-act.strike)<1e-6,magic);
  const speed=(from,to)=>(along(made.at,to)-along(made.at,from))/(to-from);
  const drawn=speed(0,release-.4),struck=speed(release-.17*SAINT_CAST_RATE,release);assert.ok(struck>1.15*drawn,`${magic}: drawn slowly, struck quickly (${drawn.toFixed(2)}, ${struck.toFixed(2)})`);
 }
});
test('an apprentice\'s throws begin, loose and end when CAST says; three in a row are three motions; the light is at her hand',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 assert.deepEqual({...CAST.quick},{clip:'mage_soell_cast_6',from:.60,at:.90,end:1.42,rate:1.75,stamina:6});assert.deepEqual({...CAST.lance},{clip:'mage_soell_cast_3',from:.72,at:1.03,end:1.62,rate:1.5,stamina:20});
 for(const kind of Object.keys(THROWS)){const spec=CAST[kind==='tend'?'heal':kind];for(const row of THROWS[kind]){assert.ok(Math.abs(row.at.t[0]-spec.from)<1e-9,kind);if(spec.at)assert.ok([...row.at.t].some(v=>Math.abs(v-spec.at)<1e-9),kind+' has a mark at the light');}}
 assert.equal(new Set([0,1,2].map(i=>throwOf('quick',i))).size,3);assert.equal(throwOf('quick',3),throwOf('quick',0));
 const world={scene,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null,v03:{combatLocksTravel:true}},body=createPartyBody({world,id:'apprentice-elena',height:1.6,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();t.after(()=>body.dispose());body.show(true);body.at(0,0,0,0);
 const hand=side=>{const node=body.rig.joint(side+'Hand').node;node.computeWorldMatrix(true);return node.absolutePosition;};
 const far={};for(const [kind,chain,ahead] of [['quick',0,.5],['quick',1,.5],['quick',2,.5],['lance',0,.62],['tend',0,.46]]){
  const spec=CAST[kind==='tend'?'heal':kind],show=throwOf(kind,chain);for(let i=0;i<30;i++){body.play('Idle_Stand');body.pose(DT);}
  if(kind==='lance'){const hold=throwOf('charge');body.play(hold.clip,{rate:1.5,loop:false,restart:true,time:.4,at:hold.at});for(let i=0;i<60;i++)body.pose(DT);const a=hand('Left').clone();for(let i=0;i<40;i++)body.pose(DT);assert.ok(Vector3.Distance(a,hand('Left'))>.004,'she breathes while she gathers it, and is no statue');}
  body.play(show.clip,{rate:spec.rate,loop:false,restart:true,time:spec.from,at:show.at});for(let i=0,n=Math.round((spec.at-spec.from)/spec.rate/DT);i<n;i++)body.pose(DT);
  far[kind+chain]=Math.min(...['Left','Right'].map(side=>Vector3.Distance(hand(side),new Vector3(0,1.18,ahead))));
 }
 assert.ok(far.quick0<.18&&far.quick1<.36&&far.quick2<.2&&far.lance0<.16&&far.tend0<.16,JSON.stringify(far));
 // A sudden turn is seen as a turn.
 for(let i=0;i<30;i++){body.play('Idle_Stand');body.pose(DT);}const q=body.root.rotationQuaternion.clone();body.at(0,0,0,1.6);body.swing(1.6);let most=0,was=q;for(let i=0;i<30;i++){body.pose(DT);const now=body.root.rotationQuaternion.clone();most=Math.max(most,turned(was,now));was=now;}
 assert.ok(most<13,'most in one picture '+most.toFixed(1));assert.ok(turned(was,Quaternion.RotationAxis(Vector3.Up(),1.6))<1,'and she stands where she was turned');
});
test('her steps cover the ground she goes',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 const world={scene,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},body=createPartyBody({world,id:'apprentice-elena',height:1.6,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();t.after(()=>body.dispose());body.show(true);
 const slip=by=>{let z=0,slid=0,held=0;const last=[null,null];for(let i=0;i<240;i++){z+=1.75*DT;body.at(0,0,z,0);body.play('Casual_Walk',{rate:1.75/by});body.pose(DT);['LeftToeBase','RightToeBase'].forEach((name,k)=>{const node=body.rig.joint(name).node;node.computeWorldMatrix(true);const p=node.absolutePosition.clone();if(last[k]&&i>30&&p.y<.05&&last[k].y<.05){slid+=Math.abs(p.z-last[k].z);held+=DT;}last[k]=p;});}return slid/held;};
 const now=slip(ELENA_PACE.walk),before=slip(1.25);assert.ok(now<before*.86,`${(now*100).toFixed(0)} against ${(before*100).toFixed(0)} cm a second`);
});
test('the casting clips: feet that stood still stand still, less wide, less deep, and she is never folded over',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});await decoders();
 const container=await readBinaryMapContainer(scene,readFileSync(FALLEN_ELENA.url),'',{skipMaterials:true,fileName:'fallen-elena.glb'});container.addAllToScene();
 const node=name=>container.transformNodes.find(n=>n.name==='mixamorig:'+name),read=()=>{const out={};for(const group of container.animationGroups){if(!/^mage_soell_cast/.test(group.name))continue;const rows=[];group.start(false);group.pause();for(let k=0;k<=60;k++){group.goToFrame(group.from+(group.to-group.from)*k/60);for(const n of container.transformNodes)n.computeWorldMatrix(true);const p=name=>node(name).absolutePosition.clone();rows.push({hips:p('Hips'),l:p('LeftFoot'),r:p('RightFoot'),kl:p('LeftLeg'),kr:p('RightLeg'),neck:p('Neck'),head:p('Head'),s1:p('LeftUpLeg')});}group.stop();out[group.name]=rows;}return out;};
 const before=read(),count=closeStance(container,{on:true}),after=read();assert.equal(count,7);assert.equal(closeStance(container,{on:true}),0,'once');
 for(const name of Object.keys(before)){
  const low=rows=>Math.min(...rows.map(o=>o.hips.y)),wide=rows=>Math.max(...rows.map(o=>Math.abs(o.l.x-o.r.x))),knees=rows=>Math.max(...rows.map(o=>Math.abs(o.kl.x-o.kr.x)));
  assert.ok(low(after[name])>=low(before[name])-.01,name+' goes no deeper');if(low(before[name])<.72)assert.ok(low(after[name])>low(before[name])+.08,name+` half as deep: ${low(before[name]).toFixed(2)} to ${low(after[name]).toFixed(2)}`);
  assert.ok(wide(after[name])<wide(before[name])*.62&&knees(after[name])<.42,name+` ${wide(before[name]).toFixed(2)} to ${wide(after[name]).toFixed(2)}, knees ${knees(before[name]).toFixed(2)} to ${knees(after[name]).toFixed(2)}`);
  after[name].forEach((o,i)=>{const was=before[name][i];for(const f of ['l','r'])assert.ok(Math.abs(o[f].y-was[f].y)<.035,name+' the soles stay as high as they were');const bow=Math.acos(Math.min(1,(o.neck.y-o.hips.y)/Vector3.Distance(o.neck,o.hips)))*D;assert.ok(bow<62,name+' bowed '+bow.toFixed(0));});
 }
});

// Both bosses on a level floor, on an engine without a GPU. on: with the new motion or as they were.
async function fight(t,kind,on){
 globalThis.moonforestElenaMotion=on;setWorldCharacter('warrior-v5');await decoders();const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;engine.getDeltaTime=()=>DT*1000;Object.assign(engine.getCaps(),{textureFloat:true,maxVertexTextureImageUnits:16,maxTextureSize:4096,maxVertexAttribs:64});caveFogFallback(scene).getInternalTexture().isReady=true;
 const camera=new FreeCamera('c',new Vector3(29,3,-18),scene);camera.setTarget(new Vector3(29,1,-25));camera.computeWorldMatrix(true);camera.getViewMatrix(true);
 const world={scene,camera,edition:'moonforest-0.4',mapId:'witch-cave',cave:true,gameplayV03:true,terrain:{heightAt:()=>0,place(p){p.y=0;return p;}},navigation:null,shadows:{addShadowCaster(){},removeShadowCaster(){}}},opts={};let container;
 if(kind===1){const {config}=await fallenSource();container=await readBinaryMapContainer(scene,readFileSync(FALLEN_ELENA.url),'',{skipMaterials:true,fileName:'fallen-elena.glb'});const paint=new PBRMaterial('p',scene);for(const m of container.meshes)if(m.getTotalVertices())m.material=paint;opts.elenaModels={config,container,async load(){},async instantiate(){return {config,asset:instantiateBossModel(container)};},release:()=>true};}
 else{const at=new URL('../public/assets/',import.meta.url),config=JSON.parse(readFileSync(new URL('mourning-elena.json',at))),source=await readRuntimeGltf(new URL(config.model,at)),gltf=structuredClone(source.gltf);for(const k of ['extensionsUsed','extensionsRequired'])gltf[k]=(gltf[k]??[]).filter(x=>x!=='EXT_meshopt_compression');for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+source.files.get(b.uri).data.toString('base64');const loader=new GLTFFileLoader();loader.skipMaterials=true;container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');for(const m of container.meshes)if(m.getTotalVertices())m.material=new StandardMaterial('x',scene);const models=new BossModelLibrary(scene,'mourning-elena');models.config=config;models.container=container;models.load=async()=>{};opts.mourningModels=models;}
 for(const g of container.animationGroups)g.stop();const hits=[];
 const battle=new BossBattle(world,()=>{},(...event)=>hits.push(event),()=>true,opts),player=new TransformNode('player',scene);player.position.set(29,0,-19.5);await battle.activateResident(player,{reset:true,phase:kind});
 const foe=(kind===1?battle.elenaPool:battle.mourningPool)[0];foe.renderVisible=foe.fogVisible=true;foe.brain.random=rolls(7);foe.brain.wait=.5;foe.home={x:29,z:-25.5};
 t.after(()=>{battle.hide();container.dispose();scene.dispose();engine.dispose();setWorldCharacter('warrior');delete globalThis.moonforestElenaMotion;});
 const names=kind===1?['RightHand','LeftHand'].map(n=>'mixamorig:'+n):['DEF_FrontHand.L_Palm'],hands=names.map(n=>foe.asset.transformNodes.find(o=>o.name===n)),quiet={state:'idle',moving:false};let clock=0;
 return {foe,battle,hits,player,frame(){clock+=DT;player.position.x=29+2.5*Math.sin(clock*.5);player.position.z=-19.5+1.5*Math.sin(clock*.31);
  // From the witch they keep away: pressed against her they stand where her visible limbs leave room, and those are elsewhere now.
  if(kind===2){const p=foe.actor.position,a=clock*.4;player.position.x=p.x+7*Math.sin(a);player.position.z=p.z+7*Math.cos(a);}
  battle.combat.invulnerable=1e9;battle.combat.hp=battle.playerMaxHp;foe.brain.hp=Math.max(foe.brain.hp,foe.brain.maxHp*.8);battle.update(DT,player);scene._animate?.(0);battle.poseAndContacts(player,quiet,null,null);scene.onBeforeRenderObservable.notifyObservers(scene);},
  hands(){for(const n of foe.asset.transformNodes)n.computeWorldMatrix(true);return hands.map(n=>n.absolutePosition.clone());}};
}
async function course(t,kind,on,seconds){
 const f=await fight(t,kind,on),log=[],{foe}=f;let last=null,jump=0,spin=0,yaw=null;assert.equal(!!foe.acting,on);
 for(let i=0;i<seconds*60;i++){
  f.frame();const b=foe.brain,p=foe.actor.position;log.push([b.serial,b.mode,b.state,b.moveKind,b.spell?.magic,+b.time.toFixed(6),b.raysFired??0,+p.x.toFixed(5),+p.z.toFixed(5),+foe.actor.rotation.y.toFixed(5),+(b.mode==='attack'?b.castWarningDuration:0).toFixed(6),foe.spell?.plan?.shapes?.[0]?.kind??null].join());
  const now=f.hands();if(last&&i>30)now.forEach((q,k)=>{jump=Math.max(jump,Vector3.Distance(q,last[k]));});last=now;
  const seen=foe.actor.rotation.y+(foe.carrier.rotation.y??0);if(yaw!==null&&i>30)spin=Math.max(spin,Math.abs(Math.atan2(Math.sin(seen-yaw),Math.cos(seen-yaw)))*D);yaw=seen;
 }
 return {log,jump,spin,f};
}
for(const [kind,name,seconds,most,turn] of [[1,'the fallen saint',34,.26,7],[2,'the witch of lament',40,.75,4]])test(name+': spell by spell and step by step the same fight, and no spring in what is seen',async t=>{
 const old=await course(t,kind,false,seconds),now=await course(t,kind,true,seconds);
 assert.equal(now.log.length,old.log.length);for(let i=0;i<old.log.length;i++)assert.equal(now.log[i],old.log[i],'picture '+i);
 assert.ok(new Set(now.log.map(row=>row.split(',')[4])).size>=4,'several spells were seen');
 assert.ok(old.spin>80&&now.spin<turn,`turned in one picture: ${old.spin.toFixed(0)} to ${now.spin.toFixed(1)} degrees`);assert.ok(now.jump<most&&now.jump<old.jump*.45,`a hand in one picture: ${(old.jump*100).toFixed(0)} to ${(now.jump*100).toFixed(0)} cm`);
});
test('the saint looks at whom she fights, goes backwards from them, gives way under a blow, and is pinned again for the story',async t=>{
 const {foe,frame,player}=await fight(t,1,true);foe.brain.wait=1e9;foe.actor.position.z=-22.6;for(let i=0;i<30;i++)frame();
 const seen=()=>{for(const n of foe.asset.transformNodes)n.computeWorldMatrix(true);const h=foe.nodes['mixamorig:Head'].absolutePosition,f=foe.nodes.headfront.absolutePosition,p=player.position;return Math.abs(Math.atan2(Math.sin(Math.atan2(f.x-h.x,f.z-h.z)-Math.atan2(p.x-h.x,p.z-h.z)),Math.cos(Math.atan2(f.x-h.x,f.z-h.z)-Math.atan2(p.x-h.x,p.z-h.z))))*D;};
 const spell=foe.brain.spells.find(s=>s.magic==='ray');foe.brain.nextRite=()=>spell;foe.brain.cast();while(foe.brain.raysFired<1)frame();assert.ok(seen()<15,'her eyes are on the player as the ray goes: '+seen().toFixed(0));
 let backed=0,against=0;for(let i=0;i<200&&foe.brain.mode!=='idle';i++){frame();if(foe.brain.repositioning&&foe.acting.backing){backed++;against=Math.max(against,Math.abs(foe.acting.offset));}}assert.ok(backed>30,'backed '+backed);assert.ok(against>2.5,'she faces against the way she goes '+against);
 foe.brain.cancelMovement();for(let i=0;i<60;i++)frame();foe.brain.hit({damage:5,stun:1});for(let i=0;i<24;i++)frame();assert.ok(foe.acting.bend>.25);for(let i=0;i<90;i++)frame();assert.ok(Math.abs(foe.acting.bend)<.05);
 foe.storyHold=()=>{};frame();assert.equal(foe.acting.free,0);assert.equal(foe.carrier.rotation.y,0);
});
test('the witch rears before she charges, and her hand is up while the warning runs',async t=>{
 const {foe,frame}=await fight(t,2,true);for(let i=0;i<30;i++)frame();foe.brain.movementTurn=3;foe.brain.reposition();let up=0,back=0;const palm=foe.nodes['DEF_FrontHand.L_Palm'];const rest=palm.absolutePosition.y;
 for(let i=0;i<52;i++){frame();for(const n of foe.asset.transformNodes)n.computeWorldMatrix(true);up=Math.max(up,palm.absolutePosition.y);back=Math.min(back,foe.acting.push);assert.equal(foe.brain.moveKind,'charge');}
 assert.ok(up>rest+2,`${rest.toFixed(2)} to ${up.toFixed(2)}`);assert.ok(back<-.5&&back>-1.1);
 for(const name of ['cast','cast_alternate','cast_slam'])assert.ok(along(WITCH_BEAT(name),3)===3&&along(WITCH_BEAT(name),0)===0);
 assert.ok(Math.abs(along(WITCH_BEAT('shot'),0)-along(WITCH_BEAT('shot'),1))<1e-9,'from ray to ray without a seam');
});
test('thrown down and getting up she stays over her knees, her skirt closed under her; and what leads her asks for it in the warrior\'s own time',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 const world={scene,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},body=createPartyBody({world,id:'apprentice-elena',height:1.6,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();t.after(()=>body.dispose());body.show(true);body.at(0,0,0,0);
 const y=name=>{const node=body.rig.joint(name).node;node.computeWorldMatrix(true);return node.absolutePosition.y;};for(let i=0;i<20;i++){body.play('Idle_Stand');body.pose(DT);}
 const watch=()=>{assert.ok(y('Hips')>Math.max(y('LeftFoot'),y('RightFoot'))+.05&&y('Head')>y('Hips')+.1,'never on her back, never over her head');};
 for(let i=0;i<137;i++){body.play(HER_FALL.clip,{loop:false,at:HER_FALL.knockdown});body.pose(DT);watch();}assert.ok(y('Hips')<.55);for(let t=0;t<HER_FALL.rise;t+=DT){body.play(HER_FALL.clip,{loop:false,time:0,at:HER_FALL.getUp});body.pose(DT);watch();}
 let worst=0;for(let i=0;i<Math.ceil(HER_FALL.rising/DT)+4;i++){body.play('Idle_Stand',{rise:HER_FALL.rising});body.pose(DT);watch();if(i>10)worst=Math.max(worst,Math.min(y('LeftToeBase'),y('RightToeBase'))-.033,.02-Math.min(y('LeftToeBase'),y('RightToeBase')));if(i===Math.round((.98-HER_FALL.rise)/DT))assert.ok(y('Hips')>.85,'on her feet when she may go again');}assert.ok(worst<.01,'a sole on the ground all the way up: '+worst.toFixed(3));assert.ok(y('Hips')>.8);
 body.stoop(HER_FALL.dart);for(let i=0;i<20;i++){body.play('Running',{rate:1});body.pose(DT);watch();}body.stoop(0);for(let i=0;i<60;i++){body.play('Idle_Stand');body.pose(DT);}assert.ok(turned(body.root.rotationQuaternion,Quaternion.Identity())<.3,'upright again');
});
test('?elenamotion=old',()=>{globalThis.moonforestElenaMotion=false;try{assert.equal(elenaMotionOn(),false);}finally{delete globalThis.moonforestElenaMotion;}assert.equal(elenaMotionOn(),true);assert.equal(neckTo({},{absolutePosition:new Vector3(0,1.5,0)},[],0,1.5,-5,0),null,'nobody looks through the back of the head');assert.ok(spellImpact(new ElenaBrain({mage_soell_cast_5:11.37},{chapterMagic:true}).spells[0],3.4)>1.9);});
