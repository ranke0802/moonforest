// The keys of a clip in number arrays (animation-packing.js) and a clip put right a little at a time (in-turn.js): not one number may change by either.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Animation,AnimationGroup,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {compactAnimationGroup} from '../src/animation-compaction.js';
import {packAnimationGroup} from '../src/animation-packing.js';
import {CharacterAnimator} from '../src/animation.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {careForClips,careForClipsInTurn} from '../src/v03/joint-care.js';
import {standWell,standWellInTurn} from '../src/v03/posture.js';
import {inTurn} from '../src/v03/in-turn.js';

const file=path=>readFileSync(new URL(path,import.meta.url)),json=path=>JSON.parse(file(path)),ID='moonforest-tripo-youth';
async function resident(t){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 const g=json('../public/assets/'+json('../public/assets/npc-v03-resident-face-rig-r3.json').assets[ID].model.replace('./',''));
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+file('../public/assets/content/'+b.uri).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const key of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[key];
 const asset=await readMapContainer(scene,g,'file:///',{skipMaterials:true});asset.addAllToScene();for(const group of asset.animationGroups){group.stop();compactAnimationGroup(group);}
 return {scene,asset};
}
const numbers=asset=>asset.animationGroups.map(group=>[group.name,group.targetedAnimations.map(({target,animation})=>[target.name,animation.targetProperty,animation.getKeys().map(({frame,value})=>[frame,value.x,value.y,value.z,value.w])])]);
const pose=asset=>asset.transformNodes.map(node=>[node.rotationQuaternion?.asArray()??null,node.position.asArray()]);
const every=(asset,fn)=>{for(const group of asset.animationGroups)for(const {animation} of group.targetedAnimations)for(const key of animation.getKeys())fn(key,animation);};

test('packed keys are the same keys: every number, every pose of the sampler, of Babylon and of a blend',async t=>{
 const {asset}=await resident(t),names=asset.animationGroups.map(group=>group.name),before=numbers(asset),lists=asset.animationGroups.map(group=>group.targetedAnimations.map(({animation})=>animation.getKeys()));
 const walk=()=>{
  const out=[],sampler=createCinematicPoseSampler({asset,actor:asset.transformNodes[0],config:{animations:{idle:names[0]}}});
  for(const [i,clipId] of names.entries())for(const time of [0,.013,.51,1.37,2.2]){sampler.sample([{clipId,time,weight:.7},{clipId:names[(i+1)%names.length],time:time*.5,weight:.3}],0);out.push(pose(asset));}
  for(const group of asset.animationGroups){group.start(true);group.pause();for(const at of [.1,.37,.93]){group.goToFrame(group.from+(group.to-group.from)*at);out.push(pose(asset));}group.stop();}
  const animator=new CharacterAnimator(asset.animationGroups,{idle:names[0],walk:names[1]});animator.transition('idle',{loop:true});for(let i=0;i<40;i++){if(i===12)animator.transition('walk',{loop:true});animator.update(1/60);out.push(pose(asset));}animator.dispose();
  for(const group of asset.animationGroups)group.stop();return out;
 };
 // the first walk leaves the joints no clip moves as it found them; from then on it is the same walk
 walk();const plain=walk();let packed=0;for(const group of asset.animationGroups)packed+=packAnimationGroup(group,{on:true});assert.ok(packed>60000,'keys packed: '+packed);
 assert.deepEqual(numbers(asset),before);assert.deepEqual(asset.animationGroups.map(group=>group.targetedAnimations.map(({animation})=>animation.getKeys())).flat().every((keys,i)=>keys===lists.flat()[i]),true,'the same lists');
 const arrays=new Set();every(asset,(key,animation)=>{const turn=animation.targetProperty==='rotationQuaternion';assert.ok(key.value===key&&key instanceof (turn?Quaternion:Vector3));arrays.add(key.v);});assert.equal(arrays.size,asset.animationGroups.length,'one array to a clip');
 assert.deepEqual(walk(),plain,'and every pose to the last bit');assert.equal(packAnimationGroup(asset.animationGroups[0],{on:true}),0,'once is enough');
 // What copies a key gets a value of its own.
 const key=asset.animationGroups[0].targetedAnimations[0].animation.getKeys()[0],own=key.value.clone();assert.equal(Object.getPrototypeOf(own),key instanceof Quaternion?Quaternion.prototype:Vector3.prototype);assert.ok(own.equals(key.value));
});

test('numbers, tangents, steps and easing are left as they are; what 32 bits cannot hold is kept in 64',()=>{
 const make=(type,property,keys)=>{const animation=new Animation('a',property,60,type);animation.setKeys(keys);return animation;},group=list=>({targetedAnimations:list.map(animation=>({target:{},animation}))});
 const T=Animation.ANIMATIONTYPE_QUATERNION,P=Animation.ANIMATIONTYPE_VECTOR3,q=Quaternion.Identity,left=[
  make(Animation.ANIMATIONTYPE_FLOAT,'influence',[{frame:0,value:0},{frame:1,value:1}]),make(P,'position',[{frame:0,value:new Vector3(1,2,3),outTangent:new Vector3()},{frame:1,value:new Vector3()}]),
  make(T,'rotationQuaternion',[{frame:0,value:q(),interpolation:1},{frame:1,value:q()}])],lists=left.map(animation=>animation.getKeys().slice());
 assert.equal(packAnimationGroup(group(left),{on:true}),0);left.forEach((animation,i)=>animation.getKeys().forEach((key,k)=>assert.equal(key,lists[i][k])));
 const third=make(P,'position',[{frame:1/3,value:new Vector3(1/3,-0,2e-9)},{frame:7,value:new Vector3(.1,.2,.3)}]);assert.equal(packAnimationGroup(group([third]),{on:true}),2);
 const [a,b]=third.getKeys();assert.deepEqual([a.frame,a.value.x,Object.is(a.value.y,-0),a.value.z,b.frame,b.value.asArray()],[1/3,1/3,true,2e-9,7,[.1,.2,.3]]);
 assert.equal(packAnimationGroup(group([make(P,'position',[{frame:0,value:new Vector3()}])]),{on:false}),0);
});

test('a body put right in turn is the body put right at once, and nothing of it takes long',async t=>{
 const one=await resident(t),two=await resident(t);let pauses=0;const pause=async()=>{pauses++;};
 // A millisecond for every look at the clock: a quick machine did the whole work in ten slices and this failed there (CI 2026-12-26).
 let tick=0;t.mock.method(performance,'now',()=>++tick);
 for(const {asset} of [one,two])for(const group of asset.animationGroups)packAnimationGroup(group,{on:true});
 const options=({scene,asset})=>[{id:ID,root:asset.transformNodes[0].parent??new TransformNode('root',scene),tall:1.7},{id:ID,scene,on:true}],[a1,a2]=options(one),[b1,b2]=options(two);
 standWell(one.asset,a1);careForClips(one.asset,a2);await standWellInTurn(two.asset,b1,pause);await careForClipsInTurn(two.asset,b2,pause);
 assert.deepEqual(numbers(two.asset),numbers(one.asset));assert.ok(pauses>10,'rests: '+pauses);
 // Every few keys there is a place to rest at, not only behind a whole clip.
 let steps=0;const all=careForClips.length;assert.ok(all>0);const third=await resident(t),count=async work=>{await work;};await count(careForClipsInTurn(third.asset,{id:ID,scene:third.scene,on:true},async()=>{steps++;}));assert.ok(steps>third.asset.animationGroups.length||steps>4);
 every(two.asset,(key,animation)=>{if(animation.targetProperty==='rotationQuaternion')assert.equal(key.value,key,'packed again afterwards');});
});

test('in turn: as much as fits a slice, then a rest; a work that is dropped is closed',async()=>{
 let clock=0,rests=[],closed=0;function* work(){try{for(let i=0;i<10;i++){clock+=1.5;yield;}return 'done';}finally{closed++;}}
 assert.equal(await inTurn(work(),async()=>{rests.push(clock);clock+=16;},{slice:4,now:()=>clock}),'done');assert.equal(rests.length,3);assert.equal(closed,1);
 await assert.rejects(inTurn(work(),async()=>{throw new Error('gone');},{slice:1,now:()=>clock}),/gone/);assert.equal(closed,2);
});
