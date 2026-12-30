import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {readMapManifest} from './map-manifests.js';
import {installMeshoptWorkerSupervisor,recoverMeshoptWorkerPool} from './meshopt-worker-supervisor.js';

let initialized;
/**
 * From now on no model is unpacked with a decoder that is not ours (main.js, at the very start). Babylon's own default fetches one from
 * cdn.babylonjs.com the first time anything compressed is read, and keeps it for the whole visit; a start that read ahead got it, and the game did
 * not start (2026-12-30). Whoever comes before ours is named waits for it here; once it is named, nothing of this is in the way.
 */
export function requireOwnMeshopt(){
  const plain=Object.getOwnPropertyDescriptor(MeshoptCompression,'Default');
  if(plain.get.waits)return;
  const early={decodeGltfBufferAsync:(...job)=>initializeVillageMeshopt().then(()=>MeshoptCompression.Default.decodeGltfBufferAsync(...job)),dispose(){}};
  const get=function(){return !MeshoptCompression._Default&&foreign(MeshoptCompression.Configuration?.decoder?.url)?early:plain.get.call(this);};
  get.waits=true;Object.defineProperty(MeshoptCompression,'Default',{...plain,get});
}
// An address of the engine's own house instead of the page's.
const foreign=url=>/^https?:\/\/[^/]*babylonjs\.com\//.test(String(url));
// The pinned local decoder is covered by the existing persistent resource cache.
// Own one bounded worker, preserving an already-shared external SDK decoder.
export function initializeVillageMeshopt(options){
  if(initialized){recoverMeshoptWorkerPool();return initialized;}
  const pending=(async()=>{
    const url=new URL(`${import.meta.env?.BASE_URL??'/'}assets/meshopt-decoder.json`,location.href);
    const config=await readMapManifest(url,options);
    const decoderUrl=new URL(config.url,url).href;MeshoptCompression.Configuration={decoder:{url:decoderUrl}};
    installMeshoptWorkerSupervisor(MeshoptCompression,{decoderUrl});
  })();initialized=pending;pending.catch(()=>{if(initialized===pending)initialized=undefined;});return pending;
}
