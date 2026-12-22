// Diagnostic only (not a test): what the two of chapter 2 (src/v03/party) cost per frame, by function, with the shipped
// models: the warrior's rig, Joachim, Elena, and the fencer's second warrior skeleton. Companion of alloc-hero-probe.mjs.
//   node --preserve-symlinks --expose-gc tests/alloc-party-probe.mjs      ALLOC_FRAMES=600 ALLOC_TOP=12 ALLOC_PHASE=fight
// walk: Elena is played, Joachim follows. fight: he fences two foes beside her while she throws light. blade: Joachim is
// played, Elena casts beside him. scene: a told scene holds both (a stand-in director with the shipped poses).
import {readFileSync} from 'node:fs';
import inspector from 'node:inspector';
import {parseHTML} from 'linkedom';
import {ArcRotateCamera,Matrix,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer,readMapContainer} from '../src/map-container.js';
import {CharacterAnimator} from '../src/animation.js';
import {setAnimationCompaction} from '../src/animation-compaction.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createParty} from '../src/v03/party/party.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createPartyFencer} from '../src/v03/party/party-fencer.js';
import {readStrokes} from '../src/v03/party/party-strokes.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';

const FRAMES=Number(process.env.ALLOC_FRAMES??600),TOP=Number(process.env.ALLOC_TOP??12),ONLY=process.env.ALLOC_PHASE??'';
const base=new URL('../public/assets/',import.meta.url);
await MeshoptDecoder.ready;MeshoptCompression._Default={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;},dispose(){}};
setAnimationCompaction(true); // as in the game (main.js)
const config=JSON.parse(readFileSync(new URL('warrior-v3-mobile2k.json',base),'utf8')),modelUrl=new URL(config.model,base);
function warriorDoc(){
 const doc=JSON.parse(readFileSync(modelUrl,'utf8'));
 for(const buffer of doc.buffers??[])if(buffer.uri&&!buffer.uri.startsWith('data:'))buffer.uri='data:application/octet-stream;base64,'+readFileSync(new URL(buffer.uri,modelUrl)).toString('base64');
 delete doc.textures;delete doc.images;for(const mat of doc.materials??[]){for(const key of Object.keys(mat))if(key.endsWith('Texture'))delete mat[key];if(mat.pbrMetallicRoughness){delete mat.pbrMetallicRoughness.baseColorTexture;delete mat.pbrMetallicRoughness.metallicRoughnessTexture;}delete mat.extensions;}
 return doc;
}
const engine=new NullEngine({renderWidth:1280,renderHeight:720}),scene=new Scene(engine);scene.useRightHandedSystem=true;
engine.getDeltaTime=()=>1000/60; // a NullEngine has no clock: the cloth (cloth-trail.js) reads it
const camera=new ArcRotateCamera('camera',-Math.PI/2,1.3,6,new Vector3(0,1.3,0),scene);scene.activeCamera=camera;
const loadWarrior=()=>readMapContainer(scene,warriorDoc(),new URL('.',modelUrl).href,{fileName:modelUrl.pathname.split('/').pop()});
const hero=await loadWarrior();hero.addAllToScene();for(const group of hero.animationGroups)group.stop();
const actor=new TransformNode('hero-root',scene);for(const node of new Set([...hero.meshes,...hero.transformNodes]))if(!node.parent)node.parent=actor;
const animator=new CharacterAnimator(hero.animationGroups,config.animations,{bindingCacheSize:4,prewarmBindings:true});animator.transition('idle',{clipTime:0,loop:true});animator.update(0);
// A body of the cast without its paint (a NullEngine draws nothing); skeleton, clips, outline and cloth are the game's.
const direct={initializeDecoders:async()=>{},async load(target,url){
 const container=await readBinaryMapContainer(target,readFileSync(url),'',{skipMaterials:true,fileName:'cast.glb'});container.addAllToScene();
 const nodes=new Set([...container.meshes,...container.transformNodes]),meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes:[...nodes].filter(node=>!nodes.has(node.parent)),own(){},dispose(){container.dispose();}};
}};
const {document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),root=document.getElementById('app');
const foe=(x,z)=>({active:true,id:'foe',radius:.45,world:{},brain:{hp:1e9,maxHp:1e9,mode:'idle',hit:()=>true},actor:{position:new Vector3(x,0,z),rotation:new Vector3()}});
const foes=[foe(0,3.2),foe(1.6,3.6)],battle={encounters:null,combatCount:0,combat:{hp:80,maxHp:100},playerMaxHp:100,playerAlive:true,get playerHp(){return this.combat.hp;}};
const controller={state:'idle',stamina:100,maxStamina:100,spendStamina:()=>true};
const world={scene,mapId:'village',camera,terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p}};
const api={world,battle,getPlayer:()=>actor,getController:()=>controller,playerModel:()=>hero,forwardYaw:()=>config.forwardYaw??0,movementLimit:()=>undefined,attackPower:()=>20,input:{suspended:false,setSuspended(on){this.suspended=on;}}};
const party=createParty({api,doc:document,root,
 bodies:options=>createPartyBody({...options,makeWorld:(target,spec)=>createDirectCastWorld(target,spec,direct)}),
 fencer:options=>createPartyFencer({...options,load:async()=>loadWarrior(),fetchJson:async()=>config}),
 strokes:async()=>readStrokes(JSON.parse(readFileSync(new URL('../src/v03/data/party-strokes.json',import.meta.url),'utf8'))),sword:()=>null});
const director=createStageDirector({doc:document,api,party});
party.set({members:['elena','joachim'],active:'elena'});if(!await party.prepare())throw new Error('the party did not arrive');
const state={playing:true,blocked:false,ready:true};let at=0;
function frame(phase){
 const dt=1/60,i=at++;
 if(phase==='walk'){actor.position.x=Math.sin(i*.004)*6;actor.position.z=Math.cos(i*.004)*6;actor.rotation.y=i*.004+Math.PI/2;}
 else if(phase!=='scene'){actor.position.set(0,0,0);if(i%60===0){party.attackHeld('probe',true);party.attackHeld('probe',false);}}
 animator.update(dt);if(phase==='scene')director.update(dt);party.update(dt,state);scene.render();
}
// World matrices built per frame, and who asked for them (ALLOC_WHO=1): a forced computeWorldMatrix rebuilds every ancestor.
let built=0,who=null;{const compose=Matrix.ComposeToRef;Matrix.ComposeToRef=(...args)=>{built++;if(who){const line=new Error().stack.split('\n').slice(2).find(row=>/\/src\//.test(row))?.trim().replace(/^at /,'').replace(/file:.*\/src\//,'')??'the scene itself';who.set(line,(who.get(line)??0)+1);}return compose.apply(Matrix,args);};}
const session=new inspector.Session();session.connect();
const post=(method,params)=>new Promise((resolve,reject)=>session.post(method,params,(error,result)=>error?reject(error):resolve(result)));
await post('HeapProfiler.enable');
for(const phase of ['walk','fight','blade','scene']){
 if(ONLY&&ONLY!==phase)continue;
 const fighting=phase==='fight'||phase==='blade';battle.encounters=fighting?foes:null;battle.combatCount=fighting?2:0;
 if(phase==='blade'&&party.active!=='joachim'){for(let i=0;i<60;i++)frame('walk');party.swap('joachim');}
 // Her hands on his arm, both heads turned: the dearest of the shipped poses.
 if(phase==='scene'&&!await director.open({set:'ward2',cam:'two',e:{pose:'kneel',look:'arm'},j:{pose:'sitOffer',look:'e'}}))throw new Error('no stage');
 for(let i=0;i<240;i++)frame(phase);
 built=0;for(let i=0;i<60;i++)frame(phase);const matrices=built/60;
 if(process.env.ALLOC_WHO){Error.stackTraceLimit=40;who=new Map();for(let i=0;i<20;i++)frame(phase);const rows=[...who].sort((a,b)=>b[1]-a[1]).slice(0,TOP);who=null;console.log(`\n${phase}: world matrices per frame by caller`);for(const [line,n] of rows)console.log(`${(n/20).toFixed(1).padStart(7)}  ${line}`);}
 globalThis.gc?.();
 await post('HeapProfiler.startSampling',{samplingInterval:512,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
 const t0=performance.now();for(let i=0;i<FRAMES;i++)frame(phase);
 const ms=performance.now()-t0,{profile}=await post('HeapProfiler.stopSampling');
 const rows=new Map();let total=0;
 const walk=(node,path)=>{const f=node.callFrame,key=`${f.functionName||'(anonymous)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber+1}`;
  if(node.selfSize){total+=node.selfSize;const row=rows.get(key)??{bytes:0,via:new Map()};row.bytes+=node.selfSize;const from=path.slice(-2).join(' < ');row.via.set(from,(row.via.get(from)??0)+node.selfSize);rows.set(key,row);}
  for(const child of node.children??[])walk(child,[...path,key]);};
 walk(profile.head,[]);
 console.log(`\n${phase}: ${FRAMES} frames, ${(ms/FRAMES).toFixed(2)} ms/frame, ${matrices.toFixed(0)} world matrices/frame, allocated ${(total/1024/FRAMES).toFixed(2)} KB/frame (at 60 fps ${(total/1048576/FRAMES*60).toFixed(2)} MB/s)`,JSON.stringify({active:party.active,fencing:party.inspect().fencing,staged:party.staged}));
 for(const [key,row] of [...rows].sort((a,b)=>b[1].bytes-a[1].bytes).slice(0,TOP)){const via=[...row.via].sort((a,b)=>b[1]-a[1])[0];console.log(`${(row.bytes/1024/FRAMES).toFixed(2).padStart(7)} KB/frame  ${key}   <= ${via?.[0]??''}`);}
}
party.dispose();director.dispose();scene.dispose();engine.dispose();
