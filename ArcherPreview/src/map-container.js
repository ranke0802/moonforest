import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {cacheMapBufferViews} from './map-decode-cache.js';
import {MapLoadLifetime,mapLoadAbortError} from './map-load-lifetime.js';
import {releaseMapTexture} from './map-texture-lifetime.js';
import {compactRetainedTextureBuffer,releaseRetainedUrlTextureBuffer} from './texture-memory.js';

// Babylon 9.31's AssetContainer.dispose leaves its scene-disposal closure
// registered. Its constructor runs synchronously between _getLoader and the
// importMeshAsync call; capture precisely that hook and release it with the map.
// Built at module scope so neither texture observers nor container.dispose capture
// readMapContainer's json/bin/loader/implementation FunctionContext on the JS heap.
const countTexture=wait=>{const ready=()=>{wait.texturesReady++;};return texture=>{wait.textures++;if(texture?.isReady?.())ready();else texture?.onLoadObservable?.addOnce(ready);};};
function attachContainerDispose(container,scene,state){
  const dispose=container.dispose.bind(container);
  container.dispose=()=>{
    if(state.disposed)return;
    state.disposed=true;
    if(state.observer){scene.onDisposeObservable.remove(state.observer);state.observer=null;}
    for(const texture of container.textures.splice(0)){try{releaseMapTexture(texture,scene);}catch{}}
    dispose();
  };
}
// wait (optional, diagnostics): a per-load record of primitives. subStep and
// counters say how far the loader got if its owner's deadline fires.
export async function readMapContainer(scene,json,rootUrl,{bin,skipMaterials=false,fileName='',signal,lifetime,timeoutMs,timers,onMeshLoaded,wait}={}){
  const minimum=json?.asset?.minVersion;
  if(json?.asset?.version!=='2.0'||(minimum!==undefined&&(!/^\d+\.\d+$/.test(minimum)||Number(minimum)>2)))throw new Error('지원하지 않는 맵 모델 버전입니다.');
  const ownLifetime=!lifetime; lifetime??=new MapLoadLifetime({signal,timeoutMs,timers});
  if(scene.isDisposed)lifetime.abort(mapLoadAbortError());
  try{lifetime.check();}catch(error){if(ownLifetime)lifetime.close();throw error;}
  let loader=new GLTFFileLoader();loader.skipMaterials=skipMaterials;
  cacheMapBufferViews(loader,scene,fileName);
  let partial,implementation,abandoned=false;
  const disposeState={disposed:false,observer:null};
  const attempt=fn=>{try{return fn();}catch(error){lifetime?.noteCleanupError(error);}};
  const loaded={meshes:new Set(),materials:new Set(),textures:new Set(),cameras:new Set()};
  for(const [key,observable]of [['meshes','onMeshLoadedObservable'],['materials','onMaterialLoadedObservable'],['textures','onTextureLoadedObservable'],['cameras','onCameraLoadedObservable']])loader[observable].add(value=>loaded[key].add(value));
  if(typeof onMeshLoaded==='function')loader.onMeshLoadedObservable.add(onMeshLoaded);
  if(wait){Object.assign(wait,{subStep:'loader',views:0,viewsDone:0,images:0,imagesDone:0,textures:0,texturesReady:0});loader.onTextureLoadedObservable.add(countTexture(wait));}
  const detach=()=>{if(disposeState.observer){scene.onDisposeObservable.remove(disposeState.observer);disposeState.observer=null;}};
  const bindContainer=container=>{partial=container;attachContainerDispose(container,scene,disposeState);};
  // This is deliberately scoped to the pinned 9.31 loader, never the scene or
  // engine. Its AssetContainer is not populated until importMeshAsync finishes.
  const getLoader=loader._getLoader.bind(loader);
  loader._getLoader=data=>{
    // Weak on purpose. This snapshot lives as long as the container (its dispose
    // closure shares this scope), and a strong Set kept every scene-disposal
    // observer of that moment alive: the current map's release closure and the
    // previous containers' own observers, which chained back through every
    // earlier load. A model that outlives a map (the 0.3 story cast) therefore
    // pinned each map it had seen (heap snapshot 2026-11-19, ~280 MB per plains visit).
    lifetime.check();const before=new WeakSet(scene.onDisposeObservable.observers);implementation=getLoader(data);
    const importMesh=implementation.importMeshAsync.bind(implementation),bufferView=implementation.loadBufferViewAsync.bind(implementation),image=implementation.loadImageAsync.bind(implementation);
    implementation.importMeshAsync=(names,target,container,...args)=>{disposeState.observer=target.onDisposeObservable.observers.find(o=>!before.has(o))??null;bindContainer(container);lifetime.check();return importMesh(names,target,container,...args);};
    // A completed old worker may fill the bounded CPU decode cache, but cannot
    // continue from its buffer-view into new Babylon vertex/GPU construction.
    implementation.loadBufferViewAsync=(...args)=>{if(wait)wait.views++;return Promise.resolve(bufferView(...args)).then(data=>{if(wait)wait.viewsDone++;lifetime.check();return data;});};
    implementation.loadImageAsync=(...args)=>{if(wait)wait.images++;return Promise.resolve(image(...args)).then(data=>{if(wait)wait.imagesDone++;lifetime.check();return data;});};
    return implementation;
  };
  const disposePartial=()=>{
    if(abandoned)return;abandoned=true;
    try{if(partial&&!disposeState.disposed){
      const append=(key,items)=>{for(const item of items??[])if(item&&!partial[key].includes(item))partial[key].push(item);};
      for(const [key,items]of Object.entries(loaded))append(key,items);
      if(implementation?._gltf){
        for(const [key,method]of [['meshes','_getMeshes'],['geometries','_getGeometries'],['transformNodes','_getTransformNodes'],['skeletons','_getSkeletons'],['animationGroups','_getAnimationGroups']])append(key,implementation[method]());
        append('lights',implementation._babylonLights);
      }
      for(const mesh of partial.meshes)if(mesh.morphTargetManager)append('morphTargetManagers',[mesh.morphTargetManager]);
      // Texture(null) is registered as its owned InternalTexture pending token
      // in this Babylon version. Preserve shared tokens belonging to others.
      for(const texture of partial.textures.splice(0))attempt(()=>releaseMapTexture(texture,scene));
      attempt(()=>partial.dispose());
    }}catch(error){lifetime?.noteCleanupError(error);}
    // Buffer objects can exist before their Geometry is attached to a mesh.
    // Release only accessor/view objects created by this import. No global
    // pending list, shared decode cache entry or unrelated scene asset changes.
    const disposeLater=promise=>promise?.then(value=>{if(value&&!value.isDisposed)attempt(()=>value.dispose());},()=>{});
    for(const accessor of json?.accessors??[])for(const promise of Object.values(accessor._babylonVertexBuffer??{}))disposeLater(promise);
    for(const view of json?.bufferViews??[])disposeLater(view._babylonBuffer);
    if(loader)attempt(()=>loader.dispose());attempt(detach);for(const values of Object.values(loaded))values.clear();
  };
  const abort=()=>disposePartial();lifetime.signal.addEventListener('abort',abort,{once:true});
  const sceneObserver=scene.onDisposeObservable.addOnce(()=>lifetime.abort(mapLoadAbortError()));
  try{
    const container=await lifetime.run(()=>loader.loadAssetContainerAsync(scene,{json,bin},rootUrl,undefined,fileName),{onLate:container=>container.dispose()});
    for(const texture of container.textures??[]){if(!releaseRetainedUrlTextureBuffer(texture))compactRetainedTextureBuffer(texture);}
    if(wait)wait.subStep='ready';
    return container;
  }catch(error){
    lifetime.abort(error);disposePartial();throw error;
  }finally{
    lifetime.signal.removeEventListener('abort',abort);scene.onDisposeObservable.remove(sceneObserver);
    for(const values of Object.values(loaded))values.clear();
    if(ownLifetime)lifetime.close();
    json=null;bin=null;loader=null;implementation=null;partial=null;lifetime=null;
  }
}
// Packaged GLBs use the same cancellation and disposal ownership as external
// glTF maps. Babylon unpacks views of the supplied bytes without a base64 copy.
export async function readBinaryMapContainer(scene,bytes,rootUrl,options={}){
  if(options.signal?.aborted)throw mapLoadAbortError();
  const reader=new GLTFFileLoader(),fileName=options.fileName??'';
  try{
    const {json,bin}=await new Promise((resolve,reject)=>{
      const onAbort=()=>reject(mapLoadAbortError());
      const finish=(fn,value)=>{options.signal?.removeEventListener?.('abort',onAbort);fn(value);};
      options.signal?.addEventListener?.('abort',onAbort,{once:true});
      reader.loadFile(scene,bytes,rootUrl,data=>finish(resolve,data),undefined,true,(message,error)=>finish(reject,error instanceof Error?error:new Error(message||'GLB 모델을 불러오지 못했습니다.')),fileName);
    });
    return await readMapContainer(scene,json,rootUrl,{...options,bin});
  }finally{reader.dispose();}
}
export async function loadMapContainer(model,scene,{signal,lifetime,timeoutMs,timers,wait}={}){
  const ownLifetime=!lifetime;lifetime??=new MapLoadLifetime({signal,timeoutMs,timers});
  if(scene.isDisposed)lifetime.abort(mapLoadAbortError());
  const observer=scene.onDisposeObservable.addOnce(()=>lifetime.abort(mapLoadAbortError()));
  try{
    if(wait)wait.subStep='json';
    const response=await lifetime.run(()=>fetch(model,{cache:'force-cache',signal:lifetime.signal}));
    if(!response.ok)throw new Error(`맵 모델을 불러오지 못했습니다 (${response.status}).`);
    const json=await lifetime.run(()=>response.json());
    return await readMapContainer(scene,json,new URL('.',model).href,{fileName:model.pathname.split('/').pop(),lifetime,wait});
  }finally{scene.onDisposeObservable.remove(observer);if(ownLifetime)lifetime.close();}
}
// Wraps direct SceneLoader.LoadAssetContainerAsync callers so Babylon 9.31's leaked
// scene.onDisposeObservable hook and retained CPU texture buffers are cleaned up on dispose().
export async function loadTrackedContainer(scene,loadFn){
  const before=new WeakSet(scene?.onDisposeObservable?.observers??[]);
  const container=await loadFn();
  if(!container||!scene||scene.isDisposed)return container;
  for(const texture of container.textures??[]){if(!releaseRetainedUrlTextureBuffer(texture))compactRetainedTextureBuffer(texture);}
  const added=scene.onDisposeObservable?.observers?.filter(o=>!before.has(o)&&!o.unregisterOnNextCall)??[];
  if(added.length===1&&typeof container.dispose==='function'){
    const obs=added[0],origDispose=container.dispose.bind(container);
    let detached=false;
    container.dispose=()=>{if(!detached){detached=true;scene.onDisposeObservable?.remove(obs);}origDispose();};
  }
  return container;
}
