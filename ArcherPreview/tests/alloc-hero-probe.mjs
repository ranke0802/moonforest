// Diagnostic only (not a test): what the hero's animation allocates per frame, by function, with the real warrior rig.
// Companion of alloc-probe.mjs (scenery) and alloc-foes-probe.mjs (monsters); 2026-12-05.
//   node --preserve-symlinks --expose-gc tests/alloc-hero-probe.mjs      ALLOC_FRAMES=600 ALLOC_TOP=12
// idle / run: one looping clip. mixed: a new clip every 36 frames (run, attack, idle, slash) with the game's 0.14 s
// cross-fade, so about a quarter of the frames blend two clips, as in a fight.
import {readFileSync} from 'node:fs';
import inspector from 'node:inspector';
import {FreeCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {CharacterAnimator} from '../src/animation.js';

const FRAMES=Number(process.env.ALLOC_FRAMES??600),TOP=Number(process.env.ALLOC_TOP??12),MANIFEST=process.env.ALLOC_HERO??'warrior-v3-mobile2k';
const base=new URL('../public/assets/',import.meta.url);
globalThis.fetch=async url=>new Response(readFileSync(String(url).startsWith('file:')?new URL(String(url)):new URL(new URL(url).pathname.split('/').at(-1),new URL('content/',base))));
await MeshoptDecoder.ready;MeshoptCompression._Default={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;},dispose(){}};
const config=JSON.parse(readFileSync(new URL(MANIFEST+'.json',base),'utf8')),modelUrl=new URL(config.model,base);
const doc=JSON.parse(readFileSync(modelUrl,'utf8'));
// NullEngine draws nothing: textures are dropped, the skeleton and the clips are the game's.
for(const buffer of doc.buffers??[])if(buffer.uri&&!buffer.uri.startsWith('data:'))buffer.uri='data:application/octet-stream;base64,'+readFileSync(new URL(buffer.uri,modelUrl)).toString('base64'); // Node has no XMLHttpRequest
delete doc.textures;delete doc.images;for(const mat of doc.materials??[]){for(const key of Object.keys(mat))if(key.endsWith('Texture'))delete mat[key];if(mat.pbrMetallicRoughness){delete mat.pbrMetallicRoughness.baseColorTexture;delete mat.pbrMetallicRoughness.metallicRoughnessTexture;}delete mat.extensions;}
const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
scene.activeCamera=new FreeCamera('camera',new Vector3(0,2,3),scene);
const container=await readMapContainer(scene,doc,new URL('.',modelUrl).href,{fileName:modelUrl.pathname.split('/').pop()});
container.addAllToScene?.();
const states=Object.keys(config.animations);
const animator=new CharacterAnimator(container.animationGroups,config.animations,{bindingCacheSize:states.length,prewarmBindings:true});
const channels=state=>animator.clips[state]?.targetedAnimations?.length??0;
console.log(`hero ${MANIFEST}: ${states.length} clips, idle ${channels('idle')} channels, run ${channels('run')}, attack ${channels('attack')}`);
const MIX=['run','attack','idle','slash'].filter(state=>animator.clips[state]);
let action=0;
function frame(i,phase){
  const dt=i%7===0?1/30:1/60;
  if(phase==='mixed'&&i%36===0){const state=MIX[(i/36)%MIX.length|0];animator.transition(state,{loop:state==='run'||state==='idle',actionId:state==='run'||state==='idle'?null:++action});}
  animator.update(dt);scene.render();
}
const session=new inspector.Session();session.connect();
const post=(method,params)=>new Promise((resolve,reject)=>session.post(method,params,(error,result)=>error?reject(error):resolve(result)));
await post('HeapProfiler.enable');
let at=0;
for(const phase of ['idle','run','mixed']){
  if(phase!=='mixed')animator.transition(phase,{loop:true});
  for(let i=0;i<240;i++)frame(at++,phase);
  globalThis.gc();
  await post('HeapProfiler.startSampling',{samplingInterval:512,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
  const t0=performance.now();
  for(let i=0;i<FRAMES;i++)frame(at++,phase);
  const ms=performance.now()-t0,{profile}=await post('HeapProfiler.stopSampling');
  const rows=new Map();let total=0;
  const walk=(node,path)=>{const f=node.callFrame,key=`${f.functionName||'(anonymous)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber+1}`;
    if(node.selfSize){total+=node.selfSize;const row=rows.get(key)??{bytes:0,via:new Map()};row.bytes+=node.selfSize;const from=path.slice(-2).join(' < ');row.via.set(from,(row.via.get(from)??0)+node.selfSize);rows.set(key,row);}
    for(const child of node.children??[])walk(child,[...path,key]);};
  walk(profile.head,[]);
  console.log(`\n${phase}: ${FRAMES} frames, ${(ms/FRAMES).toFixed(2)} ms/frame, allocated ${(total/1024/FRAMES).toFixed(2)} KB/frame (at 60 fps ${(total/1048576/FRAMES*60).toFixed(2)} MB/s)`);
  for(const [key,row] of [...rows].sort((a,b)=>b[1].bytes-a[1].bytes).slice(0,TOP)){
    const via=[...row.via].sort((a,b)=>b[1]-a[1])[0];
    console.log(`${(row.bytes/1024/FRAMES).toFixed(2).padStart(7)} KB/frame  ${key}   <= ${via?.[0]??''}`);}
}
engine.dispose();
