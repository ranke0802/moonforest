import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {NullEngine,Scene} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {CharacterAnimator} from '../src/animation.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {CHAPTER_MONSTER_MODELS} from '../src/v03/chapter-monster-models.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {PlayerCombat} from '../src/player-combat.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';

async function readRig(scene,url){
  const raw=await fs.readFile(url),jsonLength=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+jsonLength));
  delete doc.textures;delete doc.images;delete doc.extensionsUsed;delete doc.extensionsRequired;
  for(const mat of doc.materials??[])if(mat.pbrMetallicRoughness)delete mat.pbrMetallicRoughness.baseColorTexture;
  const json=Buffer.from(JSON.stringify(doc)),padded=Math.ceil(json.length/4)*4;
  const bytes=Buffer.alloc(20+padded+raw.length-20-jsonLength,32);
  raw.copy(bytes,0,0,20);bytes.writeUInt32LE(bytes.length,8);bytes.writeUInt32LE(padded,12);
  json.copy(bytes,20);raw.copy(bytes,20+padded,20+jsonLength);
  return readBinaryMapContainer(scene,new Uint8Array(bytes),new URL('.',url).href,{fileName:url.pathname.split('/').pop()});
}

function worldPose(nodes){return nodes.flatMap(node=>Array.from(node.computeWorldMatrix(true).m));}
function maxPoseDiff(a,b){let err=0;for(let i=0;i<a.length;i++)err=Math.max(err,Math.abs(a[i]-b[i]));return err;}

test('all 6 shipped chapter enemy rigs pass bindingCacheCompatible and match uncached world poses across combat loops',async t=>{
  const sequence=['idle','walk','attack','hit','walk','idle','attack','walk','hit','idle','attack','death'];
  const summary=[];
  for(const [kind,model] of Object.entries(CHAPTER_MONSTER_MODELS)){
    const engine=new NullEngine(),scene=new Scene(engine);
    scene.useRightHandedSystem=true;
    const container=await readRig(scene,model.url);
    for(const group of container.animationGroups)group.stop();
    const refInst=container.instantiateModelsToScene(n=>n,false);
    const cachedInst=container.instantiateModelsToScene(n=>n,false);
    const refNodes=[...refInst.rootNodes,...refInst.rootNodes.flatMap(r=>r.getDescendants(false))];
    const cachedNodes=[...cachedInst.rootNodes,...cachedInst.rootNodes.flatMap(r=>r.getDescendants(false))];
    const clipCount=Object.keys(model.clips).length;
    const refAnim=new CharacterAnimator(refInst.animationGroups,model.clips,{bindingCacheSize:0});
    const cachedAnim=new CharacterAnimator(cachedInst.animationGroups,model.clips,{bindingCacheSize:clipCount});
    try{
      assert.equal(cachedAnim.bindingCacheSize,clipCount,`${kind} cache size`);
      assert.equal(cachedAnim.bindingCacheCompatible,true,`${kind} eligible`);
      let maxErr=0,actionId=0;
      for(let cycle=0;cycle<3;cycle++){
        for(const state of sequence){
          actionId++;
          const dur=refAnim.durations[state];
          for(let frame=0;frame<8;frame++){
            const opts={clipTime:(frame+1)/8*Math.min(1.2,dur),actionId,loop:state==='idle'||state==='walk',blendDuration:.12};
            refAnim.transition(state,opts);refAnim.update(1/60);
            cachedAnim.transition(state,opts);cachedAnim.update(1/60);
            scene._animate(0);
            maxErr=Math.max(maxErr,maxPoseDiff(worldPose(refNodes),worldPose(cachedNodes)));
          }
        }
      }
      assert.ok(maxErr<2e-5,`${kind} world pose diff ${maxErr}`);
      const refStats=refAnim.inspectBindingCache(),cachedStats=cachedAnim.inspectBindingCache();
      assert.ok(cachedStats.reused>0,`${kind} reused bindings`);
      assert.equal(cachedStats.evicted,0,`${kind} zero evictions`);
      assert.ok(cachedStats.created<refStats.created,`${kind} created fewer bindings (${cachedStats.created} vs ${refStats.created})`);
      summary.push({kind,clips:clipCount,refCreated:refStats.created,cachedCreated:cachedStats.created,reused:cachedStats.reused,maxErr});
    }finally{
      refAnim.dispose();
      cachedAnim.dispose();
      assert.equal(scene._activeAnimatables.length,0,`${kind} no active animatables after dispose`);
      for(const group of [...refInst.animationGroups,...cachedInst.animationGroups]){
        for(const {animation} of group.targetedAnimations)assert.equal(animation.runtimeAnimations.length,0,`${kind} runtimeAnimations drained`);
      }
      container.dispose();
      scene.dispose();
      engine.dispose();
    }
  }
  t.diagnostic(JSON.stringify(summary));
});

test('ChapterEncounter enables full clip binding cache and releases all animatables on dispose',async()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  caveFogFallback(scene).getInternalTexture().isReady=true;
  const world={scene,mapId:'monster-forest',shadows:{addShadowCaster(){},removeShadowCaster(){}}};
  const battle={combat:new PlayerCombat(),encounters:[],bossChanged(){},onDamage(){},playerHit(){}};
  battle.combat.reset();
  const factory=createChapterEnemyFactory({world,battle,incremental:false,onDefeat(){},loadModel:(...a)=>readRig(...a),mountWeapon:()=>({ready:Promise.resolve(true),dispose(){}})});
  const player={position:{x:0,y:0,z:2},rotation:{y:0}};
  try{
    const handle=await factory.create({kind:'goblin-warrior',id:'gw-cache-test',x:0,z:0,player,home:{x:0,z:0,radius:12,combatRadius:7}});
    const anim=handle.encounter.animator;
    assert.equal(anim.bindingCacheSize,5);
    assert.equal(anim.bindingCacheCompatible,true);
    anim.transition('walk',{clipTime:.1,actionId:1,loop:true});anim.update(.2);
    anim.transition('attack',{clipTime:.1,actionId:2,loop:false});anim.update(.2);
    anim.transition('idle',{clipTime:.1,actionId:3,loop:true});anim.update(.2);
    const snap=anim.inspectBindingCache();
    assert.ok(snap.cached>=2);
    assert.ok(snap.reused>0);
    handle.dispose();
    assert.equal(scene._activeAnimatables.length,0,'all cached bindings released on handle.dispose()');
  }finally{
    factory.dispose();
    scene.dispose();
    engine.dispose();
  }
});
