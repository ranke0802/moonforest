import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Animation,AnimationGroup,CubicEase,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {CharacterAnimator} from '../src/animation.js';
import {GoblinBrain} from '../src/goblin-spec.js';
import {CHAPTER_MONSTER_MODELS} from '../src/v03/chapter-monster-models.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readAccessor} from '../scripts/web-geometry.js';

// Compares CharacterAnimator direct cross-fade blending against unmodified Babylon 9.31
// ProcessLateAnimationBindings on real shipped rigs (hero + monsters), across 2-clip,
// reverse, 3+/interrupted fades, dt=0 zero-weight starts, freezeOnExit, timeScale changes,
// sparse clips, STEP/eased/cubic/computed keys, and additive/enableBlending fallbacks.

const base=new URL('../public/assets/',import.meta.url),rigs={};
for(const id of ['warrior-v3-mobile2k','hooded-goblin','guardian-bear']){
 const config=JSON.parse(readFileSync(new URL(id+'.json',base))),{gltf,files}=await readRuntimeGltf(new URL(config.model,base));
 const read=index=>{const a=gltf.accessors[index],width={SCALAR:1,VEC3:3,VEC4:4}[a.type],values=readAccessor(gltf,files,index);return Array.from({length:a.count},(_,i)=>Array.from(values.subarray(i*width,(i+1)*width)));};
 rigs[id]={config,gltf,tracks:gltf.animations.map(clip=>({name:clip.name,channels:clip.channels.map(channel=>{const sampler=clip.samplers[channel.sampler];return {...channel.target,interpolation:sampler.interpolation??'LINEAR',times:read(sampler.input).flat(),values:read(sampler.output)};})}))};
}
const property={translation:'position',rotation:'rotationQuaternion',scale:'scaling'};
const TOLERANCE=1e-12;

function buildFixture({id='warrior-v3-mobile2k',native=false,cache=0,prewarm=false,configure,directBlend}={}){
 const {config,gltf,tracks}=rigs[id],engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const nodes=gltf.nodes.map(n=>{const node=new TransformNode(n.name,scene);node.position.copyFromFloats(...(n.translation??[0,0,0]));node.rotationQuaternion=Quaternion.FromArray(n.rotation??[0,0,0,1]);node.scaling.copyFromFloats(...(n.scale??[1,1,1]));return node;});
 gltf.nodes.forEach((n,i)=>(n.children??[]).forEach(child=>nodes[child].parent=nodes[i]));
 const groups=tracks.map(clip=>{const group=new AnimationGroup(clip.name,scene);for(const t of clip.channels){
  const a=new Animation(clip.name+'-'+t.node+'-'+t.path,property[t.path],60,t.path==='rotation'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3);
  a.setKeys(t.times.map((time,i)=>({frame:time*60,value:t.path==='rotation'?Quaternion.FromArray(t.values[i]):Vector3.FromArray(t.values[i]),...(t.interpolation==='STEP'?{interpolation:1}:{})})));
  group.addTargetedAnimation(a,nodes[t.node]);
 }return group;});
 const names={...config.animations};
 configure?.({scene,nodes,groups,names});
 // Wrapping goToFrame forces the unmodified Babylon 9.31 sampling + late-binding path.
 if(native)for(const group of groups){const seek=group.goToFrame;group.goToFrame=function(...args){return seek.apply(this,args);};}
 const opts={bindingCacheSize:cache,prewarmBindings:prewarm};
 if(directBlend!==undefined)opts.directBlend=directBlend;
 const animator=new CharacterAnimator(groups,names,opts);
 return {engine,scene,nodes,groups,animator,dispose(){animator.dispose();scene.dispose();engine.dispose();}};
}

async function buildChapterGlbFixture({kind='goblin-shaman',native=false,cache=0}={}){
 const spec=CHAPTER_MONSTER_MODELS[kind],bytes=readFileSync(spec.url),end=20+bytes.readUInt32LE(12);
 const gltf=JSON.parse(bytes.toString('utf8',20,end));
 gltf.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(end+8).toString('base64');
 delete gltf.textures;delete gltf.images;delete gltf.extensionsRequired;delete gltf.extensionsUsed;
 for(const mat of gltf.materials??[])if(mat.pbrMetallicRoughness)delete mat.pbrMetallicRoughness.baseColorTexture;
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const loader=new GLTFFileLoader();loader.skipMaterials=true;
 const asset=await loader.loadAssetContainerAsync(scene,{json:gltf},'');
 asset.addAllToScene();
 const groups=asset.animationGroups;
 for(const g of groups)g.stop();
 if(native)for(const group of groups){const seek=group.goToFrame;group.goToFrame=function(...args){return seek.apply(this,args);};}
 const animator=new CharacterAnimator(groups,spec.clips,{bindingCacheSize:cache});
 return {engine,scene,nodes:asset.transformNodes,groups,animator,dispose(){animator.dispose();asset.dispose();loader.dispose();scene.dispose();engine.dispose();}};
}

function assertPosesMatch(nativeF,directF,label){
 let maxErr=0;
 assert.equal(nativeF.nodes.length,directF.nodes.length,`${label}: node count`);
 for(let i=0;i<nativeF.nodes.length;i++){
  const x=nativeF.nodes[i],y=directF.nodes[i];
  for(const key of ['position','scaling','rotationQuaternion']){
   const px=x[key],py=y[key];
   if(!px&&!py)continue;
   assert.ok(px&&py,`${label}: ${x.name}.${key} presence`);
   for(const c of key==='rotationQuaternion'?['x','y','z','w']:['x','y','z']){
    const err=Math.abs(px[c]-py[c]);
    if(err>maxErr)maxErr=err;
    assert.ok(err<=TOLERANCE,`${label}: ${x.name}.${key}.${c} diff ${err} (${px[c]} vs ${py[c]})`);
   }
  }
 }
 // Runtime state left behind for any subsequent blend must match Babylon as well.
 for(const [state,entry]of nativeF.animator.active){
  const other=directF.animator.active.get(state);
  assert.ok(other,`${label}: active ${state}`);
  assert.ok(Math.abs(entry.weight-other.weight)<=TOLERANCE,`${label}: weight ${state}`);
  entry.group.animatables.forEach((na,i)=>{
   const da=other.group.animatables[i];
   na.getAnimations().forEach((nr,r)=>{
    const dr=da.getAnimations()[r];
    assert.ok(Object.is(nr.currentFrame,dr.currentFrame),`${label}: ${state} currentFrame`);
    assert.equal(nr._animationState.key,dr._animationState.key,`${label}: ${state} key`);
    assert.ok(Math.abs(nr._weight-dr._weight)<=TOLERANCE,`${label}: ${state} runtime weight`);
    assert.equal(nr._currentActiveTarget?.name,dr._currentActiveTarget?.name,`${label}: ${state} active target`);
    const p=nr.currentValue,q=dr.currentValue;
    for(const c of ['x','y','z','w'])if(p?.[c]!==undefined)assert.ok(Math.abs(p[c]-q[c])<=TOLERANCE,`${label}: ${state} currentValue.${c}`);
   });
  });
 }
 return maxErr;
}

test('hero (warrior-v3-mobile2k): 2-clip, reverse, 3-clip interrupted, dt=0, freezeOnExit and timeScale fades match Babylon',()=>{
 for(const [cache,prewarm]of [[0,false],[99,true]]){
  const a=buildFixture({id:'warrior-v3-mobile2k',native:true,cache,prewarm});
  const b=buildFixture({id:'warrior-v3-mobile2k',native:false,cache,prewarm});
  const states=Object.keys(rigs['warrior-v3-mobile2k'].config.animations);
  let blendedFrames=0,directZeroLateFrames=0,maxErr=0;
  try{
   const script=[
    // Forward + reverse transitions, dt=0 zero-weight start, rapid 3-clip & 4-clip overlaps, freezeOnExit, timeScale shifts
    {state:'idle',frames:6,dt:1/60,opts:{loop:true,blendDuration:.14}},
    {state:'run',frames:1,dt:0,opts:{loop:true,blendDuration:.14}},
    {state:'run',frames:8,dt:1/60,opts:{loop:true,blendDuration:.14,timeScale:1.25}},
    {state:'idle',frames:10,dt:1/60,opts:{loop:true,blendDuration:.14}}, // reverse transition
    {state:'attack',frames:3,dt:1/60,opts:{actionId:1,blendDuration:.14,timeScale:.85}},
    {state:'slash',frames:3,dt:1/60,opts:{actionId:2,blendDuration:.14,freezeOnExit:true}}, // 3-clip overlap
    {state:'dodge',frames:3,dt:1/60,opts:{actionId:3,blendDuration:.18,timeScale:1.5}}, // 4-clip overlap
    {state:'judgment',frames:4,dt:1/30,opts:{actionId:4,blendDuration:.14,freezeOnExit:true}},
    {state:'shieldPush',frames:5,dt:1/60,opts:{actionId:5,blendDuration:.12,timeScale:.6}},
    {state:'idle',frames:14,dt:1/60,opts:{loop:true,blendDuration:.14}},
   ];
   let step=0;
   for(const item of script){
    if(!states.includes(item.state))continue;
    for(let i=0;i<item.frames;i++){
     const opts={...item.opts};
     if(!opts.loop&&item.dt>0)opts.clipTime=(i+1)*item.dt;
     a.animator.transition(item.state,opts);a.animator.update(item.dt);
     b.animator.transition(item.state,opts);b.animator.update(item.dt);
     const activeCount=b.animator.active.size;
     const lateBeforeA=a.scene._registeredForLateAnimationBindings.length;
     const lateBeforeB=b.scene._registeredForLateAnimationBindings.length;
     if(activeCount>=2){blendedFrames++;if(lateBeforeB===0&&lateBeforeA>0)directZeroLateFrames++;}
     a.scene._animate(16);b.scene._animate(16);
     const err=assertPosesMatch(a,b,`hero(cache=${cache}) step ${step} ${item.state}#${i}`);
     if(err>maxErr)maxErr=err;
     step++;
    }
   }
   assert.ok(blendedFrames>=20,`exercised blended frames (${blendedFrames})`);
   assert.equal(directZeroLateFrames,blendedFrames,'every blended frame bypassed Babylon late binding');
   assert.ok(maxErr<=TOLERANCE,`max pose error ${maxErr}`);
  }finally{a.dispose();b.dispose();}
 }
});

test('monsters (hooded-goblin, guardian-bear, goblin-shaman GLB): real cross-fades match Babylon within 1e-12',async()=>{
 // 1) Hooded goblin driven by real GoblinBrain
 {
  const a=buildFixture({id:'hooded-goblin',native:true,cache:2}),b=buildFixture({id:'hooded-goblin',native:false,cache:2});
  const brain=new GoblinBrain(a.animator.durations,()=>.41);
  try{
   for(let frame=0;frame<360;frame++){
    if(frame===70)brain.hit({damage:1});if(frame===180)brain.hit({damage:1,heavy:true});if(frame===310)brain.hit({damage:1000});
    const dt=frame%5?1/60:1/30;
    brain.update(dt,frame<50?5:1,true);
    const spec={clipTime:brain.time,actionId:brain.serial,loop:['move','approach'].includes(brain.mode),blendDuration:['down','recover'].includes(brain.mode)?.10:.16};
    a.animator.transition(brain.state,spec);a.animator.update(dt);a.scene._animate(16);
    b.animator.transition(brain.state,spec);b.animator.update(dt);b.scene._animate(16);
    assertPosesMatch(a,b,`goblin frame ${frame}`);
   }
  }finally{a.dispose();b.dispose();}
 }
 // 2) Guardian bear with rapid multi-clip transitions, freezeOnExit and timeScale shifts
 {
  const a=buildFixture({id:'guardian-bear',native:true,cache:2}),b=buildFixture({id:'guardian-bear',native:false,cache:2});
  const states=Object.keys(rigs['guardian-bear'].config.animations);
  try{
   for(let frame=0;frame<240;frame++){
    const k=Math.floor(frame/11),state=states[(k*5)%states.length],dt=frame%7?1/60:1/24;
    const spec={...(k%3?{clipTime:(frame%11)/18}:{phase:(k%4)/4}),actionId:k,loop:k%2===0,blendDuration:k%3?.14:.26,timeScale:k%4?1:1.35,freezeOnExit:k%5===0};
    a.animator.transition(state,spec);a.animator.update(dt);a.scene._animate(16);
    b.animator.transition(state,spec);b.animator.update(dt);b.scene._animate(16);
    assertPosesMatch(a,b,`bear frame ${frame}`);
   }
  }finally{a.dispose();b.dispose();}
 }
 // 3) Chapter goblin-shaman GLB (real 0.3 enemy rig)
 {
  const a=await buildChapterGlbFixture({kind:'goblin-shaman',native:true,cache:0});
  const b=await buildChapterGlbFixture({kind:'goblin-shaman',native:false,cache:0});
  const states=['idle','walk','attack','idle','walk','death'];
  try{
   for(let frame=0;frame<180;frame++){
    const k=Math.floor(frame/12),state=states[k%states.length],dt=1/60;
    const spec={clipTime:(frame%12)*dt,actionId:k,loop:state==='idle'||state==='walk',blendDuration:.16,timeScale:state==='attack'?1.2:1};
    a.animator.transition(state,spec);a.animator.update(dt);a.scene._animate(16);
    b.animator.transition(state,spec);b.animator.update(dt);b.scene._animate(16);
    assertPosesMatch(a,b,`shaman frame ${frame}`);
   }
  }finally{a.dispose();b.dispose();}
 }
});

test('sparse clips, STEP/eased/cubic/computed keys, additive/blending and ?animblend=native fallback match Babylon',()=>{
 const [s0,s1]=Object.keys(rigs['hooded-goblin'].config.animations);
 // Sparse clip: remove half the channels of one clip so totalWeight < 1 on uncovered bones during fade.
 {
  const dropHalf=({groups,names})=>{const g=groups.find(row=>row.name===names[s1]);for(let i=g.targetedAnimations.length-1;i>=0;i-=2)g.removeTargetedAnimation(g.targetedAnimations[i].animation);};
  const a=buildFixture({id:'hooded-goblin',native:true,configure:dropHalf});
  const b=buildFixture({id:'hooded-goblin',native:false,configure:dropHalf});
  try{
   const seq=[s0,s1,s0,s1];
   for(let frame=0;frame<80;frame++){
    const state=seq[Math.floor(frame/10)%seq.length],spec={clipTime:(frame%10)/30,actionId:Math.floor(frame/10),blendDuration:.18};
    a.animator.transition(state,spec);a.animator.update(1/60);a.scene._animate(16);
    b.animator.transition(state,spec);b.animator.update(1/60);b.scene._animate(16);
    assertPosesMatch(a,b,`sparse frame ${frame}`);
   }
  }finally{a.dispose();b.dispose();}
 }
 // Exotic keys (STEP, CubicEase, cubic tangents, computed) blended with normal linear clip
 {
  const addExotic=({scene,nodes,groups,names})=>{
   const hip=nodes.find(n=>n.name.endsWith('Hips'))??nodes[1],spine=nodes.find(n=>n.name.endsWith('Spine'))??nodes[2],head=nodes.find(n=>n.name.endsWith('Head'))??nodes[3];
   const rot=(name,target,keys,setup)=>{const group=new AnimationGroup(name,scene),a=new Animation(name,'rotationQuaternion',60,Animation.ANIMATIONTYPE_QUATERNION);a.setKeys(keys);setup?.(a);group.addTargetedAnimation(a,target);return group;};
   const q=(y,p)=>Quaternion.RotationYawPitchRoll(y,p,0);
   for(const g of [
    rot('step',hip,[{frame:0,value:q(0,0),interpolation:1},{frame:20,value:q(1,.2),interpolation:1},{frame:60,value:q(-1,.1)}]),
    rot('eased',spine,[{frame:0,value:q(0,0)},{frame:60,value:q(1.2,-.3)}],a=>a.setEasingFunction(new CubicEase())),
    rot('cubic',head,[{frame:0,value:q(0,0),outTangent:new Quaternion(.01,.02,0,0)},{frame:60,value:q(.7,.2),inTangent:new Quaternion(0,.03,.01,0)}]),
    rot('computed',hip,[{frame:0,value:()=>q(.3,0)},{frame:60,value:()=>q(.6,.1)}]),
   ]){groups.push(g);names[g.name]=g.name;}
  };
  const a=buildFixture({id:'hooded-goblin',native:true,configure:addExotic});
  const b=buildFixture({id:'hooded-goblin',native:false,configure:addExotic});
  try{
   const states=['step','eased','cubic','computed',s0];
   for(let frame=0;frame<160;frame++){
    const state=states[Math.floor(frame/12)%states.length],spec={clipTime:(frame%12)/30,actionId:Math.floor(frame/12),blendDuration:.16};
    a.animator.transition(state,spec);a.animator.update(1/60);a.scene._animate(16);
    b.animator.transition(state,spec);b.animator.update(1/60);b.scene._animate(16);
    assertPosesMatch(a,b,`exotic frame ${frame}`);
   }
  }finally{a.dispose();b.dispose();}
 }
 // Additive / enableBlending / explicit directBlend:false (?animblend=native)
 for(const mode of ['additive','blending','native-flag']){
  const a=buildFixture({id:'hooded-goblin',native:true});
  const b=buildFixture({id:'hooded-goblin',native:false,directBlend:mode==='native-flag'?false:undefined});
  try{
   if(mode==='additive'){a.animator.clips[s1].isAdditive=true;b.animator.clips[s1].isAdditive=true;}
   if(mode==='blending'){a.animator.clips[s0].enableBlending=a.animator.clips[s1].enableBlending=true;b.animator.clips[s0].enableBlending=b.animator.clips[s1].enableBlending=true;}
   for(let frame=0;frame<40;frame++){
    const state=frame<10?s0:frame<25?s1:s0,spec={clipTime:(frame%15)/30,actionId:frame<10?1:frame<25?2:3,blendDuration:.16};
    a.animator.transition(state,spec);a.animator.update(1/60);
    b.animator.transition(state,spec);b.animator.update(1/60);
    if(b.animator.active.size>=2)assert.ok(b.scene._registeredForLateAnimationBindings.length>0,`${mode} falls back to Babylon late binding`);
    a.scene._animate(16);b.scene._animate(16);
    assertPosesMatch(a,b,`${mode} frame ${frame}`);
   }
  }finally{a.dispose();b.dispose();}
 }
 // URL switch ?animblend=native is wired in animation.js and 4 create/blend/dispose cycles leave zero retained targets.
 const src=readFileSync(new URL('../src/animation.js',import.meta.url),'utf8');
 assert.ok(src.includes("get('animblend')!=='native'"),'address switch ?animblend=native is wired');
 for(let cycle=0;cycle<4;cycle++){
  const f=buildFixture({id:'hooded-goblin',native:false,cache:2});
  f.animator.transition(s0,{clipTime:.1,actionId:1,blendDuration:.14});f.animator.update(1/60);
  f.animator.transition(s1,{clipTime:.1,actionId:2,blendDuration:.14});f.animator.update(1/60);
  assert.ok(f.animator._slotMap&&f.animator._slotMap.size>0);
  f.animator.dispose();
  assert.equal(f.animator._slotMap,null);
  assert.equal(f.animator._touchedSlots.length,0);
  assert.equal(f.animator._seekEntries.length,0);
  assert.equal(f.scene._activeAnimatables.length,0);
  f.scene.dispose();f.engine.dispose();
 }
});
