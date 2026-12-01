import test from 'node:test';
import assert from 'node:assert/strict';
import {Observable,NullEngine,Scene,Mesh,ShaderMaterial} from '@babylonjs/core';
import {prepareModelShaders} from '../src/boss-shader-warmup.js';
import {createPreparedEffectLease,inspectPreparedEffects,PREPARED_EFFECT_LIMITS} from '../src/prepared-effect-lifetime.js';

function fixture(){
 const engine={onDisposeObservable:new Observable(),onReleaseEffectsObservable:new Observable()},scene={getEngine:()=>engine,onDisposeObservable:new Observable(),isDisposed:false};
 const mesh=()=>({getScene:()=>scene,onDisposeObservable:new Observable(),isDisposed:()=>false});
 const effect=()=>({getEngine:()=>engine,isReady:()=>true,_refCount:1,_isDisposed:false,calls:0,dispose(force=false){this.calls++;if(force)this._refCount=0;else this._refCount--;if(this._refCount===0)this._isDisposed=true;}});
 return {engine,scene,mesh,effect};
}

test('one pin per mesh/effect and committed references survive another lease rollback',()=>{
 const f=fixture(),mesh=f.mesh(),effect=f.effect(),a=createPreparedEffectLease();
 assert.equal(a.retain(mesh,effect),true);assert.equal(a.retain(mesh,effect),true);a.commit();assert.equal(effect._refCount,2);
 const b=createPreparedEffectLease();assert.equal(b.retain(mesh,effect),true);b.rollback();assert.equal(effect._refCount,2);
 assert.deepEqual([inspectPreparedEffects(f.engine).liveOwners,inspectPreparedEffects(f.engine).liveEffects,inspectPreparedEffects(f.engine).refs],[1,1,1]);
 mesh.onDisposeObservable.notifyObservers(mesh);f.scene.onDisposeObservable.notifyObservers(f.scene);assert.equal(effect._refCount,1);assert.equal(effect.calls,1);assert.equal(inspectPreparedEffects(f.engine).refs,0);
});

test('concurrent commit adopts a pending pin while failed-only work rolls back cleanly',()=>{
 const f=fixture(),mesh=f.mesh(),effect=f.effect(),a=createPreparedEffectLease(),b=createPreparedEffectLease();
 a.retain(mesh,effect);b.retain(mesh,effect);b.commit();a.rollback();assert.equal(effect._refCount,2);
 const failed=createPreparedEffectLease(),other=f.effect();failed.retain(mesh,other);failed.rollback();failed.rollback();assert.equal(other._refCount,1);assert.equal(inspectPreparedEffects(f.engine).refs,1);
 f.scene.onDisposeObservable.notifyObservers(f.scene);assert.equal(effect._refCount,1);assert.equal(inspectPreparedEffects(f.engine).liveOwners,0);
});

test('owner limit and engine unique limit reject excess without evicting live programs',()=>{
 const {owner:perOwner,engine:limit}=PREPARED_EFFECT_LIMITS;
 const f=fixture(),first=f.mesh(),lease=createPreparedEffectLease(),all=Array.from({length:limit+1},f.effect);
 for(let i=0;i<perOwner;i++)assert.equal(lease.retain(first,all[i]),true);
 assert.equal(lease.retain(first,all[perOwner]),false);assert.equal(all[perOwner]._refCount,1);
 for(let i=perOwner;i<limit;i++)assert.equal(lease.retain(f.mesh(),all[i]),true);
 assert.equal(lease.retain(f.mesh(),all[limit]),false);
 assert.equal(lease.retain(f.mesh(),all[0]),true,'same effect across meshes uses one unique effect slot');lease.commit();
 const stats=inspectPreparedEffects(f.engine);assert.deepEqual([stats.liveEffects,stats.refs,stats.rejectedOwnerLimit,stats.rejectedEngineLimit],[limit,limit+1,1,1]);
 f.engine.onDisposeObservable.notifyObservers(f.engine);assert.ok(all.every(effect=>effect._refCount===1));assert.equal(inspectPreparedEffects(f.engine).refs,0);
});

test('forced disposal and releaseEffects clear stale pins without decrementing disposed programs again',()=>{
 const f=fixture(),mesh=f.mesh(),effect=f.effect(),lease=createPreparedEffectLease();lease.retain(mesh,effect);lease.commit();effect.dispose(true);
 assert.equal(inspectPreparedEffects(f.engine).refs,0);assert.equal(effect.calls,1);assert.equal(effect._refCount,0);
 const replacement=f.effect(),next=createPreparedEffectLease();next.retain(mesh,replacement);next.commit();
 f.engine.onReleaseEffectsObservable.notifyObservers(f.engine);assert.equal(replacement._refCount,1);assert.equal(inspectPreparedEffects(f.engine).liveOwners,0);
 mesh.onDisposeObservable.notifyObservers(mesh);assert.equal(replacement.calls,1);
});

test('the forest visit keeps only the opaque instanced body and bow after the warm actor leaves',async()=>{
 const f=fixture(),source=f.mesh(),effects=new Map();
 f.engine.getCaps=()=>({instancedArrays:true});
 const meshes=['body','bow','outline'].map(name=>{
  const mesh=Object.assign(f.mesh(),{name,visibility:1,getTotalVertices:()=>3,
   metadata:name==='outline'?{moonforestOutline:true}:{moonforestEnemyFade:true}});
  let current;
  mesh.material={isReady(m,instances){const key=[name,m.visibility,instances].join('/');current=f.effect();effects.set(key,current);return true;},getEffect:()=>current};
  return mesh;
 });
 await prepareModelShaders({meshes},{frame:async()=>{},now:()=>0,keepPrograms:false,instanceProgramOwner:source});
 for(const mesh of meshes)mesh.onDisposeObservable.notifyObservers(mesh);
 assert.deepEqual([...effects].filter(([,effect])=>effect._refCount>1).map(([key])=>key).sort(),['body/1/true','bow/1/true']);
 assert.equal(inspectPreparedEffects(f.engine).kept,0);
 source.onDisposeObservable.notifyObservers(source);
 assert.equal(inspectPreparedEffects(f.engine).refs,0);
});

test('invalid and not-ready effects are never pinned',()=>{
 const f=fixture(),mesh=f.mesh(),effect=f.effect(),lease=createPreparedEffectLease();effect.isReady=()=>false;
 assert.equal(lease.retain(mesh,effect),false);effect.isReady=()=>true;effect._refCount=0;assert.equal(lease.retain(mesh,effect),false);lease.rollback();
 assert.equal(inspectPreparedEffects(f.engine).refs,0);assert.equal(effect.calls,0);
});

test('actual Babylon NullEngine effect survives draw-wrapper disposal until mesh owner releases its pin',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),mesh=Mesh.CreateBox('prepared',1,scene),material=new ShaderMaterial('paint',scene,{vertexSource:'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;void main(){gl_Position=worldViewProjection*vec4(position,1.0);}',fragmentSource:'precision highp float;void main(){gl_FragColor=vec4(1.0);}'},{attributes:['position'],uniforms:['worldViewProjection']});
 mesh.material=material;assert.equal(material.isReadyForSubMesh(mesh,mesh.subMeshes[0],false),true);const effect=mesh.subMeshes[0].effect,lease=createPreparedEffectLease(),before=effect._refCount;
 assert.ok(effect);assert.equal(lease.retain(mesh,effect),true);lease.commit();assert.equal(effect._refCount,before+1);
 mesh.subMeshes[0].resetDrawCache(undefined,true);assert.equal(effect.isDisposed,false);assert.equal(effect._refCount,before);
 mesh.dispose();assert.equal(inspectPreparedEffects(engine).refs,0);assert.equal(effect._refCount,before-1);scene.dispose();engine.dispose();
});

test('kept programs outlive their owners, the newest KEEP_LIMIT stay, and an engine-wide release forgets them untouched',()=>{
 const keepLimit=PREPARED_EFFECT_LIMITS.keep,f=fixture(),mesh=f.mesh(),effect=f.effect(),plain=f.effect(),a=createPreparedEffectLease();
 a.retain(mesh,effect);a.commit({keep:true});assert.equal(effect._refCount,3,'creation + owner + kept');
 const b=createPreparedEffectLease();b.retain(mesh,plain);b.commit();assert.equal(plain._refCount,2,'not kept unless asked');
 mesh.onDisposeObservable.notifyObservers(mesh);
 assert.deepEqual([effect._refCount,effect._isDisposed,plain._refCount],[2,false,1],'the map left: the kept program is still referenced');
 const again=f.mesh(),c=createPreparedEffectLease();c.retain(again,effect);c.commit({keep:true});assert.equal(effect._refCount,3,'preparing it again adds no second kept reference');
 assert.equal(inspectPreparedEffects(f.engine).kept,1);
 const many=Array.from({length:keepLimit},f.effect);for(const each of many){const lease=createPreparedEffectLease(),owner=f.mesh();lease.retain(owner,each);lease.commit({keep:true});owner.onDisposeObservable.notifyObservers(owner);}
 assert.equal(inspectPreparedEffects(f.engine).kept,keepLimit);
 again.onDisposeObservable.notifyObservers(again);assert.equal(effect._refCount,1,'the oldest kept program was let go');
 assert.deepEqual([many[0]._refCount,many[keepLimit-1]._refCount],[2,2]);
 f.engine.onReleaseEffectsObservable.notifyObservers(f.engine);
 assert.equal(inspectPreparedEffects(f.engine).kept,0);assert.equal(many[0]._refCount,2,'already released by the engine: not decremented again');
});

test('a phone session with more than 128 distinct prepared programs keeps pinning them (2026-12-01 record: 540 refusals)',()=>{
 const f=fixture(),lease=createPreparedEffectLease(),all=Array.from({length:150},f.effect);
 for(const effect of all)assert.equal(lease.retain(f.mesh(),effect),true);
 lease.commit({keep:true});
 const stats=inspectPreparedEffects(f.engine);
 assert.deepEqual([stats.liveEffects,stats.rejectedEngineLimit,stats.kept],[150,0,150]);
});
