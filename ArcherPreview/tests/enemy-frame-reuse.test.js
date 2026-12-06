import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Animation,AnimationGroup,CubicEase,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {CharacterAnimator} from '../src/animation.js';
import {GoblinBrain} from '../src/goblin-spec.js';
import {BossEncounter} from '../src/boss-encounter.js';
import {createBossPreparation} from '../src/boss-preparation.js';
import {instantiateBossModel} from '../src/boss-models.js';
import {createCinematicPoseSampler} from '../src/cinematic-scene-host.js';
import {refreshPoseBranch} from '../src/pose-matrices.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readAccessor} from '../scripts/web-geometry.js';

// Enemy frame paths reuse per-instance scratch (2026-12-02 allocation pass, enemy side). CharacterAnimator
// samples LINEAR quaternion/vector3 keys with the same *ToRef math into a scratch instead of Babylon's new
// Quaternion/Vector3 per channel; every other channel still takes Babylon's RuntimeAnimation.goToFrame. These pin bit-identical poses and
// Babylon animation state against the unmodified native path (a group whose goToFrame is wrapped keeps it).

const base=new URL('../public/assets/',import.meta.url),data={};
for(const id of ['hooded-goblin','warrior-v3','guardian-bear']){
 const config=JSON.parse(readFileSync(new URL(id+'.json',base))),{gltf,files}=await readRuntimeGltf(new URL(config.model,base));
 const read=index=>{const a=gltf.accessors[index],width={SCALAR:1,VEC3:3,VEC4:4}[a.type],values=readAccessor(gltf,files,index);return Array.from({length:a.count},(_,i)=>Array.from(values.subarray(i*width,(i+1)*width)));};
 data[id]={config,gltf,tracks:gltf.animations.map(clip=>({name:clip.name,channels:clip.channels.map(channel=>{const sampler=clip.samplers[channel.sampler];return {...channel.target,interpolation:sampler.interpolation??'LINEAR',times:read(sampler.input).flat(),values:read(sampler.output)};})}))};
}
const property={translation:'position',rotation:'rotationQuaternion',scale:'scaling'};
const bits=new Float64Array(1),words=new Uint32Array(bits.buffer);
const same=(a,b)=>{bits[0]=a;const x=words[0],y=words[1];bits[0]=b;return x===words[0]&&y===words[1];};

// extra(scene,nodes) may add hand-made clips (STEP, eased, cubic) to exercise Babylon's own fallback.
function fixture({id='hooded-goblin',native=false,extra,cache=0,prewarm=false}={}){
 const {config,gltf,tracks}=data[id],engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const nodes=gltf.nodes.map(n=>{const node=new TransformNode(n.name,scene);node.position.copyFromFloats(...(n.translation??[0,0,0]));node.rotationQuaternion=Quaternion.FromArray(n.rotation??[0,0,0,1]);node.scaling.copyFromFloats(...(n.scale??[1,1,1]));return node;});
 gltf.nodes.forEach((n,i)=>(n.children??[]).forEach(child=>nodes[child].parent=nodes[i]));
 const groups=tracks.map(clip=>{const group=new AnimationGroup(clip.name,scene);for(const t of clip.channels){
  const a=new Animation(clip.name+'-'+t.node+'-'+t.path,property[t.path],60,t.path==='rotation'?Animation.ANIMATIONTYPE_QUATERNION:Animation.ANIMATIONTYPE_VECTOR3);
  a.setKeys(t.times.map((time,i)=>({frame:time*60,value:t.path==='rotation'?Quaternion.FromArray(t.values[i]):Vector3.FromArray(t.values[i]),...(t.interpolation==='STEP'?{interpolation:1}:{})})));group.addTargetedAnimation(a,nodes[t.node]);
 }return group;});
 const names={...config.animations};
 if(extra)for(const group of extra(scene,nodes)){groups.push(group);names[group.name]=group.name;}
 // A wrapped goToFrame is the unmodified Babylon path (CharacterAnimator calls it as before).
 if(native)for(const group of groups){const seek=group.goToFrame;group.goToFrame=function(...args){return seek.apply(this,args);};}
 const animator=new CharacterAnimator(groups,names,{bindingCacheSize:cache,prewarmBindings:prewarm});
 return {engine,scene,nodes,groups,animator,dispose(){animator.dispose();scene.dispose();engine.dispose();}};
}
function compare(a,b,label){
 for(let i=0;i<a.nodes.length;i++){
  const x=a.nodes[i],y=b.nodes[i];
  for(const key of ['position','scaling','rotationQuaternion'])for(const c of key==='rotationQuaternion'?['x','y','z','w']:['x','y','z'])
   assert.ok(same(x[key][c],y[key][c]),`${label}: ${x.name}.${key}.${c} ${x[key][c]} != ${y[key][c]}`);
 }
 for(const [state,entry]of a.animator.active){
  const other=b.animator.active.get(state);assert.ok(other,`${label}: ${state} active in both`);
  entry.group.animatables.forEach((native,i)=>{
   const mine=other.group.animatables[i];
   assert.equal(mine.paused,true,`${label}: ${state} paused`);
   for(const key of ['_manualJumpDelay','_frameToSyncFromJump','_goToFrame'])assert.equal(mine[key],null,`${label}: ${state} paused animatable skips unused ${key}`);
   native.getAnimations().forEach((runtime,r)=>{const own=mine.getAnimations()[r];
    assert.ok(Object.is(runtime.currentFrame,own.currentFrame),`${label}: currentFrame`);assert.equal(runtime._animationState.key,own._animationState.key,`${label}: key`);
    const p=runtime.currentValue,q=own.currentValue;for(const c of ['x','y','z','w'])if(p?.[c]!==undefined)assert.ok(same(p[c],q[c]),`${label}: currentValue.${c}`);
   });
  });
 }
}

// Counts Babylon _interpolate calls made by CharacterAnimator.update (a speedRatio change in transition()
// resyncs through Babylon's own Animatable.goToFrame in both fixtures and is not counted).
function linearSpies(f,calls,index){
 for(const group of f.groups)for(const {animation}of group.targetedAnimations)if(!animation.getKeys().some(key=>key.interpolation===1)){const own=animation._interpolate;animation._interpolate=function(...args){if(f.updating)calls[index]++;return own.apply(this,args);};}
 const update=f.animator.update;f.animator.update=function(dt){f.updating=true;try{return update.call(this,dt);}finally{f.updating=false;}};
}

test('CharacterAnimator seek: real goblin clips, cross-fades and cached bindings match native sampling bit for bit',()=>{
 for(const cache of [0,2]){
  const a=fixture({native:true,cache}),b=fixture({cache}),brain=new GoblinBrain(a.animator.durations,()=>.37);
  try{
   // Babylon's _interpolate (the allocating Slerp/Lerp) runs only on the native fixture for linear channels.
   const calls=[0,0];linearSpies(a,calls,0);linearSpies(b,calls,1);
   for(let frame=0;frame<720;frame++){
    if(frame===150)brain.hit({damage:1});if(frame===380)brain.hit({damage:1,heavy:true});if(frame===650)brain.hit({damage:1000});
    brain.update(frame%5?1/60:1/30,frame<100?5:1,true);
    const spec={clipTime:brain.time,actionId:brain.serial,loop:['move','approach'].includes(brain.mode),blendDuration:['down','recover'].includes(brain.mode)?.10:.16};
    for(const f of [a,b]){f.animator.transition(brain.state,spec);f.animator.update(frame%5?1/60:1/30);f.scene._animate(16);}
    compare(a,b,`frame ${frame}`);
   }
   assert.ok(calls[0]>10000,`native path samples through _interpolate (${calls[0]})`);assert.equal(calls[1],0,'linear channels take the scratch path');
  }finally{a.dispose();b.dispose();}
 }
});

test('CharacterAnimator seek: warrior (prewarmed bindings, as the 0.3 player) and guardian bear match native sampling',()=>{
 for(const [id,options]of [['warrior-v3',{cache:99,prewarm:true}],['guardian-bear',{cache:2}]]){
  const a=fixture({id,native:true,...options}),b=fixture({id,...options}),states=Object.keys(data[id].config.animations);
  try{
   const calls=[0,0];linearSpies(a,calls,0);linearSpies(b,calls,1);
   for(let frame=0;frame<600;frame++){
    const k=Math.floor(frame/23),state=states[(k*7)%states.length],controlled=k%3!==0;
    const spec={...(controlled?{clipTime:(frame%23)/20}:{phase:(k%5)/5}),actionId:k%4?k:null,loop:k%2===0,blendDuration:k%3?.14:.3,timeScale:k%5?1:1.25,freezeOnExit:k%6===0};
    for(const f of [a,b]){f.animator.transition(state,spec);f.animator.update(frame%7?1/60:1/24);f.scene._animate(16);}
    compare(a,b,`${id} frame ${frame}`);
   }
   assert.ok(calls[0]>1000,`${id}: native samples (${calls[0]})`);assert.equal(calls[1],0,`${id}: linear channels take the scratch path`);
  }finally{a.dispose();b.dispose();}
 }
});

test('CharacterAnimator seek falls back to Babylon for STEP, eased and cubic keys and match it',()=>{
 const extra=(scene,nodes)=>{
  const hip=nodes.find(n=>n.name.endsWith('Hips'))??nodes[1],spine=nodes.find(n=>n.name.endsWith('Spine'))??nodes[2],head=nodes.find(n=>n.name.endsWith('Head'))??nodes[3];
  const rot=(name,target,keys,setup)=>{const group=new AnimationGroup(name,scene),a=new Animation(name,'rotationQuaternion',60,Animation.ANIMATIONTYPE_QUATERNION);a.setKeys(keys);setup?.(a);group.addTargetedAnimation(a,target);return group;};
  const q=(y,p)=>Quaternion.RotationYawPitchRoll(y,p,0);
  return [
   rot('step',hip,[{frame:0,value:q(0,0),interpolation:1},{frame:20,value:q(1,.2),interpolation:1},{frame:60,value:q(-1,.1)}]),
   rot('eased',spine,[{frame:0,value:q(0,0)},{frame:60,value:q(1.2,-.3)}],a=>a.setEasingFunction(new CubicEase())),
   rot('cubic',head,[{frame:0,value:q(0,0),outTangent:new Quaternion(.01,.02,0,0)},{frame:60,value:q(.7,.2),inTangent:new Quaternion(0,.03,.01,0)}]),
   rot('computed',hip,[{frame:0,value:()=>q(.3,0)},{frame:60,value:()=>q(.6,.1)}]),
  ];
 };
 const a=fixture({native:true,extra}),b=fixture({extra});
 try{
  const states=['step','eased','cubic','computed','Walking'];
  for(let frame=0;frame<400;frame++){
   const state=states[Math.floor(frame/40)%states.length],spec={clipTime:(frame%40)/36,actionId:Math.floor(frame/40),blendDuration:.12};
   for(const f of [a,b]){f.animator.transition(state,spec);f.animator.update(1/60);f.scene._animate(16);}
   compare(a,b,`${state} ${frame}`);
  }
 }finally{a.dispose();b.dispose();}
});

// The previous allocating alignPose root point, kept here as the reference.
function previousAlign(){
 this.carrier.position.setAll(0);this.actor.computeWorldMatrix(true);
 this.carrier.markAsDirty();this.carrier.computeWorldMatrix();
 const hip=this.nodes['mixamorig:Hips'];refreshPoseBranch(hip,this.carrier);
 const relative=Vector3.TransformCoordinates(hip.getAbsolutePosition(),this.actor.getWorldMatrix().clone().invert());
 return relative;
}

test('BossEncounter reused root inverse and movement plan, and the cinematic sampler clip list, keep the previous values',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const config=data['guardian-bear'].config,decoded=await readRuntimeGltf(new URL(config.model,base)),json=structuredClone(decoded.gltf);
 for(const key of ['extensionsUsed','extensionsRequired'])json[key]=(json[key]??[]).filter(x=>x!=='EXT_meshopt_compression');
 for(const buffer of json.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+decoded.files.get(buffer.uri).data.toString('base64');
 delete json.textures;delete json.images;for(const m of json.materials??[])if(m.pbrMetallicRoughness)delete m.pbrMetallicRoughness.baseColorTexture;
 const loader=new GLTFFileLoader();loader.skipMaterials=true;const container=await loader.loadAssetContainerAsync(scene,{json},'');for(const g of container.animationGroups)g.stop();
 t.after(()=>{container.dispose();loader.dispose();scene.dispose();engine.dispose();});
 const world={scene,shadows:{addShadowCaster(){},removeShadowCaster(){}},terrain:{place:p=>{p.y=0;},heightAt:()=>0}},player=new TransformNode('player',scene);
 const enemy=new BossEncounter(world,()=>{},()=>{},()=>{},{loadAsset:async()=>({config,asset:instantiateBossModel(container)})});
 await enemy.summon(player,{position:new Vector3(1,0,3),rotationY:2.5,preparation:createBossPreparation({frame:async()=>{}})});
 const clips=Object.keys(config.animations);let firstPlan;
 for(let i=0;i<60;i++){
  const state=clips[i%clips.length];enemy.brain.start(state,i%3?'attack':'move');enemy.brain.time=(i*.137)%1.3;enemy.dt=1/60;
  enemy.actor.position.set(Math.sin(i)*3,0,Math.cos(i*.7)*2);enemy.actor.rotation.y=i*.41;
  enemy.animator.transition(state,{clipTime:enemy.brain.time,actionId:i});enemy.animator.update(.2);scene._animate(0);
  const expected=previousAlign.call(enemy).asArray();enemy.alignPose();
  assert.deepEqual(enemy.alignRelative.asArray(),expected,'alignPose root point');
  player.position.set(i*.1,0,-i*.05);const plan=enemy.movementPlan(player);
  assert.equal(plan.target,player.position);assert.equal(plan.stopDistance,enemy.stopDistance);assert.equal(plan.direct,undefined);
  firstPlan??=plan;assert.strictEqual(plan,firstPlan);
 }
 // Cinematic sampler: zero-weight entries and an empty input (the default idle) through the reused clip list
 // give the pose of an explicitly filtered list, and a repeated sample repeats it exactly.
 const rig=()=>{const asset=instantiateBossModel(container),actor=new TransformNode('cinematic-bear',scene),carrier=new TransformNode('cinematic-carrier',scene);carrier.parent=actor;
  for(const node of new Set([...asset.meshes,...asset.transformNodes]))if(!node.parent)node.parent=carrier;actor.scaling.setAll(config.scale);
  const encounter={asset,actor,carrier,config,nodes:Object.fromEntries(asset.transformNodes.map(n=>[n.name,n])),animator:null};return {encounter,sampler:createCinematicPoseSampler(encounter)};};
 const a=rig(),b=rig(),pose=r=>[r.encounter.carrier,...r.encounter.asset.transformNodes].flatMap(n=>[...n.position.asArray(),...(n.rotationQuaternion?.asArray()??[]),...n.scaling.asArray()]);
 const input=[{clipId:clips[0],time:0,weight:0},{clipId:clips[1],time:0,weight:0}];
 for(let i=0;i<60;i++){
  input[0].clipId=clips[i%clips.length];input[1].clipId=clips[(i*5+2)%clips.length];input[0].time=(i*.09)%1.1;input[1].time=(i*.13)%1.4;
  input[0].weight=i%9===0?0:.3+(i%7)/10;input[1].weight=i%4===0?0:.25;
  for(const r of [a,b]){r.encounter.actor.position.set(i*.2,0,-i*.1);r.encounter.actor.rotation.y=i*.3;}
  const used=i%11===0?[]:input,filtered=used.filter(item=>item.weight>0).map(item=>({...item}));
  a.sampler.sample(filtered.length?filtered:[{clipId:a.sampler.defaultClip,time:0,weight:1}],filtered.length?i/30:0);b.sampler.sample(used,i/30);
  const expected=pose(a);assert.deepEqual(pose(b),expected,`sample ${i}`);
  b.sampler.sample(used,i/30);assert.deepEqual(pose(b),expected,`repeat ${i}`);
 }
});
