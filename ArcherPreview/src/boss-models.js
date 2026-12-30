import { AbstractMesh, Mesh, TransformNode } from '@babylonjs/core';
import {boundNextSourceMesh,loadBossModelContainer,prepareBossCloneSource,cloneBossMorphManager,sourceWaitsForBounds} from './boss-gpu-preparation.js';
import {readMapManifest} from './map-manifests.js';
import {MapLoadLifetime,mapLoadAbortError} from './map-load-lifetime.js';
import {recoverMeshoptWorkerPool} from './meshopt-worker-supervisor.js';
import {canPosedClone,posedClone} from './posed-bounds.js';
import {releaseMonsterToon} from './monster-toon.js';

export function instantiateBossModel(container, timings) {
  // Independent skeletons and animation targets; geometry/materials/textures stay shared.
  let started=timings?performance.now():0;
  prepareBossCloneSource(container);
  // Babylon clones morph managers while cloning each mesh. Preserve the boss
  // source's final slot policy before the clone's first thaw/upload, scoped to
  // these source objects and this synchronous call; no global prototype hook.
  const managers=[...new Set(container.meshes.map(mesh=>mesh.morphTargetManager).filter(Boolean))],originals=new Map();let instance;
  // Same scoping for the meshes: a clone takes its posed bounds from the first
  // clone of that geometry (posed-bounds.js) and skips the CPU skinning pass.
  const sources=container.meshes.filter(mesh=>mesh.getTotalVertices?.()>0&&!Object.hasOwn(mesh,'clone')&&canPosedClone(mesh));
  try{
    for(const mesh of sources)mesh.clone=(name='',parent=null,doNotCloneChildren)=>parent&&parent._addToSceneRootNodes===undefined?Mesh.prototype.clone.call(mesh,name,parent,doNotCloneChildren):posedClone(mesh,name,parent,doNotCloneChildren);
    for(const manager of managers){originals.set(manager,Object.getOwnPropertyDescriptor(manager,'clone'));manager.clone=()=>cloneBossMorphManager(manager,container.scene);}
    instance = container.instantiateModelsToScene(name => name, false, { doNotInstantiate: true });
  }finally{for(const mesh of sources)delete mesh.clone;for(const [manager,descriptor]of originals){if(descriptor)Object.defineProperty(manager,'clone',descriptor);else delete manager.clone;}}
  if(timings){timings.push({name:'model-clone',ms:Math.max(0,performance.now()-started)});started=performance.now();}
  const nodes = [...new Set(instance.rootNodes.flatMap(root => [root, ...root.getDescendants(false)]))];
  const asset={
    meshes: nodes.filter(node => node instanceof AbstractMesh),
    transformNodes: nodes.filter(node => node instanceof TransformNode && !(node instanceof AbstractMesh)),
    animationGroups: instance.animationGroups,
    skeletons: instance.skeletons,
  };
  if(timings)timings.push({name:'node-collection',ms:Math.max(0,performance.now()-started)});
  return asset;
}

// Sliced clone variant for background monster preparation: yields between source prep,
// scene instantiation, morph texture upload, animation group cloning (2 clips/slice) and
// node collection so 128 ms boss clones stay within cooperative frame budgets.
const ANIM_CLONE_BATCH=2;
export async function instantiateBossModelAsync(container, preparation, timings) {
  if (!preparation?.incremental) return instantiateBossModel(container, timings);
  while(sourceWaitsForBounds(container))await preparation.step('clone-source-bounds',()=>boundNextSourceMesh(container));
  await preparation.step('clone-source-prep', () => prepareBossCloneSource(container));
  const containerMeshes=container.meshes??[],containerTransforms=container.transformNodes??[],sourceGroups=container.animationGroups??[];
  const managers=[...new Set(containerMeshes.map(mesh=>mesh.morphTargetManager).filter(Boolean))];
  const deferAnims=sourceGroups.length>0;
  const deferMorphs=managers.length>0;
  const originals=new Map(),targetMap=new Map(),pendingMorphs=[];
  const posedSources=new Set(containerMeshes.filter(mesh=>mesh.getTotalVertices?.()>0&&!Object.hasOwn(mesh,'clone')&&canPosedClone(mesh)));
  let instance;
  let started=timings?performance.now():0;
  const hiddenRoots=[];
  const saveAndWrap=(obj,fn)=>{originals.set(obj,Object.getOwnPropertyDescriptor(obj,'clone'));obj.clone=fn;};
  const restoreWrapped=()=>{for(const [obj,descriptor]of originals){if(descriptor)Object.defineProperty(obj,'clone',descriptor);else delete obj.clone;}originals.clear();};
  // The source is wrapped and given back within this one step. It used to be given back after the step had been waited for: two actors of one kind that were copied in the same frame
  // took each other's wrapping, and the clips of the first moved nobody (2026-12-30, seen in Node; a browser runs one after the other).
  await preparation.step('independent-actor-clone',()=>{
    try{
      started=timings?performance.now():0;
      for(const mesh of containerMeshes){
        const usePosed=posedSources.has(mesh);
        if(!usePosed&&!deferAnims)continue;
        const origClone=mesh.clone;
        saveAndWrap(mesh,function(name='',parent=null,doNotCloneChildren){
          const cloned=usePosed
            ?(parent&&parent._addToSceneRootNodes===undefined?Mesh.prototype.clone.call(this,name,parent,doNotCloneChildren):posedClone(this,name,parent,doNotCloneChildren))
            :origClone.call(this,name,parent,doNotCloneChildren);
          if(deferAnims&&cloned)targetMap.set(this,cloned);
          return cloned;
        });
      }
      if(deferAnims){
        for(const node of containerTransforms){
          if(originals.has(node)||typeof node.clone!=='function')continue;
          const origClone=node.clone;
          saveAndWrap(node,function(name,parent,doNotCloneChildren){
            const cloned=origClone.call(this,name,parent,doNotCloneChildren);
            if(cloned)targetMap.set(this,cloned);
            return cloned;
          });
        }
      }
      for(const manager of managers){
        saveAndWrap(manager,()=>{
          const copy=cloneBossMorphManager(manager,container.scene,{deferThaw:deferMorphs});
          if(deferAnims)for(let i=0;i<manager.numTargets;i++)targetMap.set(manager.getTarget(i),copy.getTarget(i));
          if(deferMorphs)pendingMorphs.push(copy);
          return copy;
        });
      }
      const options=deferAnims?{doNotInstantiate:true,predicate:entity=>entity?.getClassName?.()!=='AnimationGroup'}:{doNotInstantiate:true};
      instance = container.instantiateModelsToScene(name => name, false, options);
      // Keep raw un-tooned lit-PBR clones disabled across frame yields before node collection
      // so the main render loop never draws them at (0,0,0) or triggers 60-188 ms throwaway PBR compiles.
      for(const root of instance.rootNodes)if(root.isEnabled(false)){root.setEnabled(false);hiddenRoots.push(root);}
    }finally{restoreWrapped();}
  });
  if(timings){timings.push({name:'model-clone',ms:Math.max(0,performance.now()-started)});}
  let asset;
  try{
    for(const morph of pendingMorphs){
      await preparation.step('clone-morph-upload',()=>{if(!container.scene?.isDisposed)morph.areUpdatesFrozen=false;});
    }
    if(deferAnims){
      const remap=oldTarget=>targetMap.get(oldTarget)??oldTarget;
      for(let i=0;i<sourceGroups.length;i+=ANIM_CLONE_BATCH){
        const end=Math.min(sourceGroups.length,i+ANIM_CLONE_BATCH);
        await preparation.step('clone-anim-groups',()=>{
          for(let k=i;k<end;k++){
            const group=sourceGroups[k];
            const cloned=group.clone(group.name,remap);
            cloned.stop();
            instance.animationGroups.push(cloned);
          }
        });
      }
    }
    await preparation.step('clone-node-collection',()=>{
      const t0=timings?performance.now():0;
      const nodes = [...new Set(instance.rootNodes.flatMap(root => [root, ...root.getDescendants(false)]))];
      for(const root of hiddenRoots)if(!root.isDisposed?.())root.setEnabled(true);
      asset={
        meshes: nodes.filter(node => node instanceof AbstractMesh),
        transformNodes: nodes.filter(node => node instanceof TransformNode && !(node instanceof AbstractMesh)),
        animationGroups: instance.animationGroups,
        skeletons: instance.skeletons,
      };
      if(timings)timings.push({name:'node-collection',ms:Math.max(0,performance.now()-t0)});
    });
  }catch(error){
    // Release hidden clone if preparation was cancelled between clone and node collection.
    for(const morph of pendingMorphs)try{morph.dispose();}catch{}
    for(const group of instance?.animationGroups??[])try{group.stop();group.dispose();}catch{}
    for(const sk of instance?.skeletons??[])try{sk.dispose();}catch{}
    for(const root of instance?.rootNodes??[])try{if(!root.isDisposed?.())root.dispose(false,false);}catch{}
    throw error;
  }
  return asset;
}

export class BossModelLibrary {
  constructor(scene,manifest='guardian-bear',options={}) { this.scene = scene; this.loads = 0; this.manifest=manifest;this.options=options;this.generation=0;this.borrowedCount=0; }
  borrow(){this.borrowedCount=(this.borrowedCount??0)+1;}
  unborrow(){if((this.borrowedCount??0)>0)this.borrowedCount--;}
  async load({preloadSignal}={}) {
    if(this.disposed||this.scene.isDisposed||preloadSignal?.aborted)throw mapLoadAbortError();
    if(!this.pending){
      this.preloadOwners=preloadSignal?new Set():null;
      const {timeoutMs,timers}=this.options,lifetime=new MapLoadLifetime({timeoutMs,timers,stage:'actor-asset'});
      const generation=++this.generation;this.lifetime=lifetime;
      // The library, rather than one waiting actor, owns the shared request.
      // A caller cancelling its preparation cannot cancel another consumer.
      const check=()=>{if(this.disposed||this.scene.isDisposed||generation!==this.generation)lifetime.abort(mapLoadAbortError());lifetime.check();};
      const observer=this.scene.onDisposeObservable.addOnce(()=>lifetime.abort(mapLoadAbortError()));
      const pending=(async()=>{
        check();
        const url=new URL(`${import.meta.env?.BASE_URL??'/'}assets/${this.manifest}.json`,location.href);
        // source: a body of the edition's own instead of the manifest's ({url,config}; 0.4's Fallen Saint, v03/fallen-boss.js); null: the manifest's.
        const own=this.options.source?await lifetime.run(()=>this.options.source()):null;check();
        const config=own?.config??await lifetime.wait(readMapManifest(url,{timeoutMs,timers,signal:lifetime.signal}));check();
        // This loader owns partial/late containers through the same lifetime.
        // A decoder latched failed by an earlier scenery timeout must not make
        // every later monster model fail; start this load on a clean worker.
        recoverMeshoptWorkerPool();
        const container=await loadBossModelContainer(this.scene,own?.url??new URL(config.model,url),{lifetime,source:true});
        try{check();for(const group of container.animationGroups)group.stop();check();}
        catch(error){container.dispose();throw error;}
        this.config=config;this.container=container;this.loads++;
      })().catch(error=>{lifetime.abort(error);if(this.pending===pending)this.pending=null;throw error;}).finally(()=>{
        lifetime.close();this.scene.onDisposeObservable.remove(observer);if(this.lifetime===lifetime)this.lifetime=null;
      });
      this.pending=pending;
    }
    // Once a summon (or any normal caller) joins, the source belongs to the
    // library. Optional warning loads may cancel only their own unfinished work.
    if(!preloadSignal)this.preloadOwners=null;
    const owners=this.preloadOwners,pending=this.pending;
    if(!owners||this.container)return pending;
    const cancel=()=>{
      owners.delete(cancel);
      if(!owners.size&&this.preloadOwners===owners&&this.pending===pending&&!this.container){
        this.pending=null;this.preloadOwners=null;this.lifetime?.abort(mapLoadAbortError());
      }
    };
    owners.add(cancel);preloadSignal.addEventListener('abort',cancel,{once:true});
    try{await pending;}finally{
      preloadSignal.removeEventListener('abort',cancel);owners.delete(cancel);
      if(!owners.size&&this.preloadOwners===owners)this.preloadOwners=null;
    }
  }
  // Kept for existing explicit scoped consumers; all source loads now use it.
  loadScoped(){return this.load();}
  dispose(){
    if(this.disposed)return;this.disposed=true;this.generation++;this.lifetime?.abort(mapLoadAbortError());
    releaseMonsterToon(this.container?.materials);this.container?.dispose();this.container=null;
  }
  // Frees the loaded source while keeping the library usable: the next load()
  // reads it again (from the resource cache). 0.3 calls this for Elena when the
  // hero leaves the witch's cave (boss-battle.js releaseCaveBossModels). The
  // caller first releases every clone: clones share the source's materials,
  // textures and morph stores. A load still in flight is left alone.
  release(){
    if(this.disposed||!this.container||(this.borrowedCount??0)>0)return false;
    this.generation++;this.lifetime?.abort(mapLoadAbortError());
    releaseMonsterToon(this.container.materials);this.container.dispose();this.container=null;this.pending=null;this.preloadOwners=null;
    this.releases=(this.releases??0)+1;return true;
  }
  async instantiate({preparation}={}) {
    await this.load();
    const live=()=>{if(this.disposed||this.scene.isDisposed||!this.container)throw mapLoadAbortError();};
    live();
    // Keep the cached container as a clean template, including Elena. Adopting
    // a first live rig would let later clones inherit its actor transforms,
    // generated silhouettes, pose and mutable animation/morph ownership.
    const steps=[];
    if(!preparation?.incremental)return { config: this.config, asset: instantiateBossModel(this.container,steps),modelTimings:{mode:'clone',steps} };
    // A load settles inside the KTX worker's completion task: the last texture's
    // upload and onLoad run as its microtasks, and so did every await chained to
    // the load, up to this clone (record 2026-11-30 +224.5 s: one 80 ms
    // Worker.onmessage = a 12.1 ms 4096 BC7 upload + the 47.5 ms berserk
    // model-clone). An incremental caller always clones in a task of its own,
    // charged to the shared frame budget under the name 'model-clone'.
    await preparation.nextFrame();
    live();
    let asset;
    try{asset=await instantiateBossModelAsync(this.container,preparation,steps);}
    // Cancelled after the clone: hand it over like a finished load; the
    // encounter adopts it and its own release path disposes it.
    catch(error){if(!asset)throw error;}
    return { config: this.config, asset, modelTimings:{mode:'clone',steps:steps.filter(step=>step.name!=='model-clone')} };
  }
}
