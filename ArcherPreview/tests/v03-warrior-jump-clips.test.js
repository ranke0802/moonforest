import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {Animation,AnimationGroup,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {CharacterAnimator} from '../src/animation.js';
import {adoptJumpClips,createJumpPose,JUMP_CLIP_NAMES} from '../src/v03/jump-pose.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readAccessor} from '../scripts/web-geometry.js';
import {WARRIOR_JUMP_ANIMATIONS,WARRIOR_JUMP_CLIP_NAMES,WARRIOR_JUMP_LOOPS,WARRIOR_JUMP_SOURCE,installWarriorJumpClips,loadWarriorJumpClipData} from '../src/v03/warrior-jump-clips.js';

const assets=new URL('../public/assets/',import.meta.url);
const dataUrl=new URL('../src/v03/data/warrior-jump-clips.json',import.meta.url);
const data=JSON.parse(readFileSync(dataUrl,'utf8'));
// The staggered takeoff and grounded landing need 24,047 additional raw bytes.
// Keep a tight cap on the six shared clips, including the three unchanged actions.
const MAX_RAW=222_000,MAX_GZIP=55_000;
const DURATIONS={Jump_Start:14/60,Jump_Air:30/60,Jump_Land:15/60,Jump_Flip:30/60,Jump_Plunge:21/60,Jump_Plunge_Land:18/60};

const config=JSON.parse(readFileSync(new URL('warrior-v2.json',assets)));
const {gltf,files}=await readRuntimeGltf(new URL(config.model,assets));
const property={translation:'position',rotation:'rotationQuaternion',scale:'scaling'};
const vector=(path,values)=>path==='rotation'?Quaternion.FromArray(values):Vector3.FromArray(values);
const accessor=index=>{const a=gltf.accessors[index],width={SCALAR:1,VEC3:3,VEC4:4}[a.type],values=readAccessor(gltf,files,index);return Array.from({length:a.count},(_,i)=>Array.from(values.subarray(i*width,(i+1)*width)));};

// The game's own clips on plain TransformNodes (what the glTF loader gives the animator).
function fixture(){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const nodes=gltf.nodes.map(n=>{const node=new TransformNode(n.name,scene);node.position.copyFromFloats(...(n.translation??[0,0,0]));node.rotationQuaternion=Quaternion.FromArray(n.rotation??[0,0,0,1]);node.scaling.copyFromFloats(...(n.scale??[1,1,1]));return node;});
 gltf.nodes.forEach((n,i)=>(n.children??[]).forEach(child=>nodes[child].parent=nodes[i]));
 const animationGroups=gltf.animations.map(clip=>{const group=new AnimationGroup(clip.name,scene);for(const channel of clip.channels){const sampler=clip.samplers[channel.sampler],times=accessor(sampler.input).flat(),values=accessor(sampler.output),path=channel.target.path;
  const animation=new Animation(clip.name+'-'+channel.target.node+'-'+path,property[path],60,path==='rotation'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3);
  animation.setKeys(times.map((time,i)=>({frame:time*60,value:vector(path,values[i])})));group.addTargetedAnimation(animation,nodes[channel.target.node]);}return group;});
 return {engine,scene,nodes,animationGroups,dispose(){scene.dispose();engine.dispose();}};
}
const value=(group,target,prop,frame)=>{const t=group.targetedAnimations.find(a=>a.target===target&&a.animation.targetProperty===prop);return t.animation.evaluate(frame);};
function maxDiff(a,b){
 let pos=0,rot=0;
 for(const [node,prop,x,y]of a)if(prop==='rotationQuaternion'){const d=Math.abs(Quaternion.Dot(x.normalizeToNew(),y.normalizeToNew()));rot=Math.max(rot,2*Math.acos(Math.min(1,d))*180/Math.PI);}else pos=Math.max(pos,x.subtract(y).length());
 return {pos,rot};
}
function channelPairs(group,frame,other,otherFrame){
 return group.targetedAnimations.map(({target,animation})=>[target.name,animation.targetProperty,animation.evaluate(frame),value(other,target,animation.targetProperty,otherFrame)]);
}

test('jump clip data is small, complete and authored on the shipped warrior-v2 rig',()=>{
 const raw=statSync(dataUrl).size,gz=gzipSync(readFileSync(dataUrl),{level:9}).length;
 assert.ok(raw<=MAX_RAW,`raw ${raw} B`);assert.ok(gz<=MAX_GZIP,`gzip ${gz} B`);
 assert.equal(data.sourceContentHash,WARRIOR_JUMP_SOURCE);
 assert.ok(config.model.includes(WARRIOR_JUMP_SOURCE),'catalog model must be the rig the clips were authored on');
 assert.deepEqual(data.clips.map(c=>c.name),[...WARRIOR_JUMP_CLIP_NAMES]);
 for(const clip of data.clips){
  assert.equal(clip.fps,60);
  assert.ok(Math.abs(clip.duration-DURATIONS[clip.name])<1e-6,clip.name+' duration');
  assert.equal(clip.frames,Math.round(DURATIONS[clip.name]*60));
 }
});

test('every channel binds to a bone of the real warrior rig animated by its own clips',()=>{
 const names=new Set(gltf.nodes.map(n=>n.name));
 const idle=gltf.animations.find(a=>a.name==='Idle_02');
 const animated=new Set(idle.channels.map(c=>gltf.nodes[c.target.node].name+'|'+c.target.path));
 const used=new Set();
 for(const clip of data.clips)for(const channel of clip.channels){
  assert.ok(names.has(channel.node),'unknown node '+channel.node);
  assert.ok(animated.has(channel.node+'|'+channel.path),'not an Idle_02 channel '+channel.node+'/'+channel.path);
  assert.notEqual(channel.path,'scale');
  assert.ok(channel.frames.every((f,i)=>Number.isInteger(f)&&f>=0&&f<=clip.frames&&(!i||f>channel.frames[i-1])));
  assert.ok(channel.values.every(Number.isFinite));
  used.add(channel.node);
 }
 for(const bone of ['mixamorig:Hips','mixamorig:LeftUpLeg','mixamorig:RightLeg','mixamorig:RightHand','mixamorig:LeftForeArm','mixamorig:Spine2','DEF-Cloth.08.02'])assert.ok(used.has(bone),bone+' moves');
 // The equipment hangs on the hands and is never animated by the clips (it rides along).
 for(const gear of ['Golden_Oathblade','Bunnyguard_Shield'])assert.ok(!used.has(gear));
});

test('installed groups mirror Idle_02 channel for channel and keep the animator binding cache valid',()=>{
 const f=fixture(),container={animationGroups:f.animationGroups,scene:f.scene};
 const before=f.animationGroups.length;
 const result=installWarriorJumpClips(container,data,{model:config.model});
 assert.equal(installWarriorJumpClips(container,data),result,'idempotent');
 assert.equal(f.animationGroups.length,before+6);
 const idle=f.animationGroups.find(g=>g.name==='Idle_02');
 for(const name of WARRIOR_JUMP_CLIP_NAMES){
  const group=result.groups[name];
  assert.equal(group.targetedAnimations.length,idle.targetedAnimations.length);
  const want=new Set(idle.targetedAnimations.map(t=>t.target.name+'|'+t.animation.targetProperty));
  assert.deepEqual(new Set(group.targetedAnimations.map(t=>t.target.name+'|'+t.animation.targetProperty)),want);
  assert.ok(Math.abs((group.to-group.from)/60-DURATIONS[name])<1e-6);
 }
 for(const group of Object.values(result.groups))for(const {animation}of group.targetedAnimations)if(animation.targetProperty==='rotationQuaternion')for(const key of animation.getKeys())assert.ok(Math.abs(key.value.length()-1)<1e-6,'unit rotation keys');
 const animator=new CharacterAnimator(f.animationGroups,{...config.animations,...WARRIOR_JUMP_ANIMATIONS},{bindingCacheSize:16,prewarmBindings:true});
 assert.equal(animator.bindingCacheCompatible,true,'complete TRS channels like the model clips');
 for(const [state,name]of Object.entries(WARRIOR_JUMP_ANIMATIONS))assert.ok(Math.abs(animator.durations[state]-DURATIONS[name])<1e-6);
 // The game's own path: an animator built for the model's clips adopts the jump clips later.
 const late=new CharacterAnimator(f.animationGroups,config.animations,{bindingCacheSize:Object.keys(config.animations).length,prewarmBindings:true});
 assert.deepEqual(JUMP_CLIP_NAMES,WARRIOR_JUMP_ANIMATIONS,'same names as the jump pose layer');
 assert.deepEqual(adoptJumpClips(late,Object.values(result.groups)).sort(),Object.keys(WARRIOR_JUMP_ANIMATIONS).sort());
 assert.equal(late.bindingCacheCompatible,true,'adopted clips keep the binding cache');
 assert.equal(late.bindingCache.size,Object.keys(late.clips).length,'every clip, the jump clips included, prewarmed');
 late.dispose();
 // Cross-fade idle -> jump start -> air -> land -> idle through the real animator.
 for(const [state,loop]of [['idle',true],['jumpStart',false],['jumpAir',true],['jumpLand',false],['idle',true]]){animator.transition(state,{loop});for(let i=0;i<20;i++){animator.update(1/60);f.scene._animate(0);}}
 animator.dispose();f.dispose();
});

test('loops close, the air pose is shared, and the landings end on the idle pose',()=>{
 const f=fixture(),container={animationGroups:f.animationGroups,scene:f.scene};
 const {groups}=installWarriorJumpClips(container,data);
 const idle=f.animationGroups.find(g=>g.name==='Idle_02');
 assert.deepEqual([...WARRIOR_JUMP_LOOPS],['Jump_Air']);
 const air=groups.Jump_Air,loop=maxDiff(channelPairs(air,0,air,30));
 assert.ok(loop.pos<1e-6&&loop.rot<1e-3,`Jump_Air first/last ${JSON.stringify(loop)}`);
 for(const name of ['Jump_Land','Jump_Plunge_Land']){
  const g=groups[name],d=maxDiff(channelPairs(g,g.to,idle,0));
  assert.ok(d.pos<5e-4&&d.rot<0.1,`${name} last frame vs idle ${JSON.stringify(d)}`);
 }
 const start=maxDiff(channelPairs(groups.Jump_Start,0,idle,0));
 assert.ok(start.pos<5e-4&&start.rot<0.1,`Jump_Start first frame vs idle ${JSON.stringify(start)}`);
 // The new one-knee takeoff meets Jump_Air. The independently authored roll and
 // plunge keep their original shared starting pose and blend from the jump pose.
 const body=pairs=>pairs.filter(([name])=>!name.startsWith('DEF-Cloth.'));
 const closed=maxDiff(channelPairs(groups.Jump_Flip,0,groups.Jump_Flip,30));
 assert.ok(closed.pos<1e-6&&closed.rot<0.01,`Jump_Flip ends where it starts ${JSON.stringify(closed)}`);
 const takeoff=maxDiff(body(channelPairs(groups.Jump_Start,groups.Jump_Start.to,air,0)));
 assert.ok(takeoff.pos<5e-4&&takeoff.rot<1,`takeoff meets the one-knee air pose ${JSON.stringify(takeoff)}`);
 const plunge=maxDiff(body(channelPairs(groups.Jump_Plunge,0,groups.Jump_Flip,0)));
 assert.ok(plunge.pos<5e-4&&plunge.rot<1,`plunge and roll entry ${JSON.stringify(plunge)}`);
 // In place: no root travel. The hips only sway for balance (the somersault turns about a point
 // near the centre of mass, so its hips circle it) and every clip ends where it began.
 const hips=f.nodes.find(n=>n.name==='mixamorig:Hips'),base=value(idle,hips,'position',0);
 for(const name of WARRIOR_JUMP_CLIP_NAMES){
  const g=groups[name],limit=name==='Jump_Flip'?0.17:0.03;
  for(let frame=0;frame<=g.to;frame++){const p=value(g,hips,'position',frame);assert.ok(Math.hypot(p.x-base.x,p.z-base.z)<limit,`${name} f${frame} hips travel`);}
  const a=value(g,hips,'position',0),z=value(g,hips,'position',g.to);assert.ok(Math.hypot(a.x-z.x,a.z-z.z)<0.03,name+' net travel');
 }
 f.dispose();
});

test('the hanging boot moves under the belt after toe-off in the shipped jump',t=>{
 const f=fixture();t.after(()=>f.dispose());
 const {groups,durations}=installWarriorJumpClips({animationGroups:f.animationGroups,scene:f.scene},data);
 const actor=new TransformNode('actor',f.scene),lift=new TransformNode('jump lift',f.scene);
 lift.parent=actor;actor.scaling.setAll(1.634);
 for(const n of f.nodes)if(!n.parent)n.parent=lift;
 const pose=createJumpPose({scene:null,actor,lift,nodes:f.nodes,animator:{clips:{...WARRIOR_JUMP_ANIMATIONS},durations:{jumpStart:durations.Jump_Start,jumpAir:durations.Jump_Air}}});
 const joint=n=>f.nodes.find(node=>node.name==='mixamorig:'+n).computeWorldMatrix(true).getTranslation();
 function sample(group,frame,height,time){
  pose.restore();
  for(const {target,animation} of group.targetedAnimations)target[animation.targetProperty].copyFrom(animation.evaluate(frame));
  const result={jump:{phase:'air',airTime:time,height,takeoffSerial:0,doubleSerial:0,landingSerial:0,tuck:1}};
  pose.animation(result);pose.update(result,1/60);
  const belt=joint('Hips'),hip=joint('RightUpLeg').subtract(belt),left=joint('LeftFoot');
  const before=joint('RightFoot').subtract(belt);
  const blade=f.nodes.find(n=>n.name==='Golden_Oathblade');
  const axis=()=>Vector3.TransformNormal(Vector3.Down(),blade.computeWorldMatrix(true)).normalize();
  const bladeBefore=axis(),lengths=()=>[Vector3.Distance(joint('RightArm'),joint('RightForeArm')),Vector3.Distance(joint('RightForeArm'),joint('RightHand'))];
  const originalLengths=lengths();
  pose.apply();
  const after=joint('RightFoot').subtract(belt);
  assert.ok(Vector3.Distance(left,joint('LeftFoot'))<1e-6,'raised leg is untouched');
  const bladeAfter=axis();
  assert.ok(lengths().every((length,i)=>Math.abs(length-originalLengths[i])<1e-5));
  return {hip,before,after,bladeBefore,bladeAfter,grip:joint('RightHand').subtract(belt),elbow:joint('RightForeArm').subtract(belt),shoulder:joint('RightArm').subtract(belt)};
 }
 const push=sample(groups.Jump_Start,7,.1,7/60-.06);
 assert.ok(Vector3.Distance(push.bladeBefore,push.bladeAfter)<1e-6);
 assert.ok(Vector3.Distance(push.before,push.after)<1e-6,'toe remains planted through the push');
 for(const frame of [0,7,15,23,30]){
  const {before,after,hip,bladeBefore,bladeAfter,grip,elbow,shoulder}=sample(groups.Jump_Air,frame,1.1,.35);
  assert.ok(after.x/hip.x>0&&after.x/hip.x<.60,'boot finishes beneath the pelvis on its own side');
  for(const angle of [0,-Math.PI/6,Math.PI/6]){
   const screenX=p=>p.x*Math.cos(angle)+p.z*Math.sin(angle);
   assert.ok(Math.sign(hip.x)*(screenX(before)-screenX(after))>.04,'visible inward movement from the front and three-quarter views');
  }
  assert.ok(bladeAfter.y<-.17&&bladeAfter.y<bladeBefore.y-.3,'sword slopes down from the grip: '+bladeBefore.y+' -> '+bladeAfter.y);
  assert.ok(grip.z<-.10 && grip.y<0 && grip.x<-.27,'grip behind and outside the sword-side hip');
  assert.ok(elbow.x<shoulder.x-.07 && elbow.z<shoulder.z-.06,'the shoulder is open');
  assert.ok(bladeAfter.x<-.15 && bladeAfter.z<-.2,'the blade continues away from the legs and cape');
  if(frame===15)t.diagnostic('blade elevation (degrees): '+[bladeBefore,bladeAfter].map(v=>(Math.asin(v.y)*180/Math.PI).toFixed(1)).join(' -> '));
  if(frame===15)t.diagnostic('apex boot offset from belt, cm: '+[before,after].map(p=>(100*Math.abs(p.x)).toFixed(1)).join(' -> '));
 }
 const contact=sample(groups.Jump_Air,30,.01,.69);
 assert.ok(Vector3.Distance(contact.bladeBefore,contact.bladeAfter)<1e-6);
 assert.ok(Vector3.Distance(contact.before,contact.after)<1e-6,'foot releases the correction before contact');
 pose.dispose();
});

test('the somersault turns the body a full forward circle about the side axis',()=>{
 const f=fixture(),{groups}=installWarriorJumpClips({animationGroups:f.animationGroups,scene:f.scene},data);
 const node=name=>f.nodes.find(n=>n.name===name),hips=node('mixamorig:Hips'),head=node('mixamorig:Head'),g=groups.Jump_Flip;
 const apply=frame=>{for(const {target,animation}of g.targetedAnimations){const v=animation.evaluate(frame);if(animation.targetProperty==='rotationQuaternion')target.rotationQuaternion.copyFrom(v);else target[animation.targetProperty].copyFrom(v);}};
 let lowest=Infinity,upright=0;
 for(let frame=0;frame<=30;frame++){apply(frame);const d=head.computeWorldMatrix(true).getTranslation().y-hips.computeWorldMatrix(true).getTranslation().y;lowest=Math.min(lowest,d);if(frame===0)upright=d;}
 assert.ok(upright>0.2,'starts upright '+upright);
 assert.ok(lowest<-0.15,'head passes below the hips (upside down) '+lowest);
 f.dispose();
});

test('the key data is a lazy 0.3 chunk, not part of the module graph that imports the installer',async()=>{
 const source=readFileSync(new URL('../src/v03/warrior-jump-clips.js',import.meta.url),'utf8');
 assert.ok(!/^import[^\n]*warrior-jump-clips\.json/m.test(source),'no static import of the data');
 assert.match(source,/import\('\.\/warrior-jump-clip-data\.js'\)/);
 const loaded=await loadWarriorJumpClipData();
 assert.equal(loaded.clips.length,6);assert.equal(await loadWarriorJumpClipData(),loaded,'cached');
 const f=fixture();
 assert.throws(()=>installWarriorJumpClips({animationGroups:f.animationGroups.filter(g=>g.name!=='Idle_02'),scene:f.scene},data),/Idle_02/);
 assert.throws(()=>installWarriorJumpClips({animationGroups:f.animationGroups,scene:f.scene},data,{model:'./content/other.gltf'}),/model revision/);
 f.dispose();
});

test('main.js builds the clips for the 0.3 warrior only, from the lazy chunk, and adopts them',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.ok(!/^import[^\n]*warrior-jump-clips/m.test(main),'never in the start bundle');
 const at=main.indexOf("import('./v03/warrior-jump-clips.js')"),branch=main.lastIndexOf('if(isV2()&&world.gameplayV03&&actor.metadata?.jumpLift){',at);
 assert.ok(at>0&&branch>0&&at-branch<1200,'inside the 0.3 jump branch');
 assert.match(main.slice(at,at+600),/prepareWarriorJumpClips\(jumpOwner[,)]/);
 assert.match(main.slice(at,at+600),/jumpPose\?\.adoptClips\(Object\.values\(groups\)\)/);
});
