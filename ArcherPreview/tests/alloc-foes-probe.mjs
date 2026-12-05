// Diagnostic only (not a test): what chapter foes allocate per frame, by function, with their real rigs.
// The world probe (alloc-probe.mjs) covers scenery; this one covers monsters (2026-12-05, step 3 of the game-side load search).
//   node --preserve-symlinks --expose-gc tests/alloc-foes-probe.mjs            (both phases)
//   ALLOC_FRAMES=900 ALLOC_TOP=20 ALLOC_PHASE=fight|roam ...
// roam: the hero stands 30 m away (foes idle, patrol, return). fight: the hero circles among them and swings every 18 frames.
// Textures are stripped (NullEngine draws nothing); skeletons, clips, brains, contacts and weapons are the game's.
import fs from 'node:fs/promises';
import inspector from 'node:inspector';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {PlayerCombat} from '../src/player-combat.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {acquireFoeWeapon,mountEnemyWeapon} from '../src/v03/foe-weapons.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';

const FRAMES=Number(process.env.ALLOC_FRAMES??600),TOP=Number(process.env.ALLOC_TOP??16),ONLY=process.env.ALLOC_PHASE??'';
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
const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
caveFogFallback(scene).getInternalTexture().isReady=true;
scene.activeCamera=new FreeCamera('camera',new Vector3(0,2,3),scene);
const player=new TransformNode('player',scene);player.position.set(0,0,4);
const world={scene,mapId:'monster-forest',shadows:{addShadowCaster(){},removeShadowCaster(){}}};
const battle={combat:new PlayerCombat(),encounters:[],bossChanged(){},onDamage(){},playerHit(){}};
battle.combat.reset();
const factory=createChapterEnemyFactory({world,battle,incremental:false,onDefeat(){},loadModel:(...a)=>readRig(...a),
  mountWeapon:(s,o,k)=>mountEnemyWeapon(s,o,k,(sc,id)=>acquireFoeWeapon(sc,id,readRig))});
const SPOTS=[['goblin-warrior',-1.5,0],['goblin-warrior',1.5,.5],['goblin-archer',3,-3],['hobgoblin-boss',-3,-2],['zombie',0,-3],['goblin-shaman',4,2]];
const foes=[];
for(const [kind,x,z] of SPOTS){const made=await factory.create({kind,id:kind+'-'+x,x,z,player,home:{x:0,z:0,radius:13,combatRadius:7.2}});foes.push(made.encounter);}

// The hero's swing as the game hands it over; these objects are reused so the probe itself allocates nothing per frame.
const blade=[[0,0,0],[0,0,0]],previous=[[0,0,0],[0,0,0]],window_={id:'cut-0',damage:7,heavy:false};
const contact={window:window_,blade,previous},sample={actionId:0,elapsed:0,contacts:[contact]},action={state:'attack',actionId:0},idle={state:'idle',actionId:null};
function frame(i,fight){
  const t=i/60,dt=i%7===0?1/30:1/60;
  if(fight){player.position.set(Math.sin(t*.7)*2.2,0,Math.cos(t*.5)*2.6+.5);player.rotation.y=t*2.1;}
  else player.position.set(30,0,30);
  const yaw=t*9,cx=player.position.x,cz=player.position.z,swing=Math.floor(i/18),swinging=fight&&i%18<9;
  for(let k=0;k<3;k++){previous[0][k]=blade[0][k];previous[1][k]=blade[1][k];}
  blade[0][0]=cx+Math.sin(yaw)*.3;blade[0][1]=1;blade[0][2]=cz+Math.cos(yaw)*.3;blade[1][0]=cx+Math.sin(yaw)*1.6;blade[1][1]=.8;blade[1][2]=cz+Math.cos(yaw)*1.6;
  sample.actionId=action.actionId=swing;sample.elapsed=t;window_.damage=1; // light cuts: the foes stay alive for the whole window
  for(let f=0;f<foes.length;f++)foes[f].update(dt,player);
  for(let f=0;f<foes.length;f++){foes[f].poseAndContacts(player,swinging?action:idle,swinging?sample:null,null);foes[f].updateRenderRange?.(scene.activeCamera.globalPosition);}
  scene.render();
}
const session=new inspector.Session();session.connect();
const post=(method,params)=>new Promise((resolve,reject)=>session.post(method,params,(error,result)=>error?reject(error):resolve(result)));
await post('HeapProfiler.enable');
let at=0;
for(const phase of ['roam','fight']){
  if(ONLY&&ONLY!==phase)continue;
  const fight=phase==='fight';
  for(let i=0;i<240;i++)frame(at++,fight); // warm: the JIT settles and the foes take up the phase
  globalThis.gc();
  await post('HeapProfiler.startSampling',{samplingInterval:512,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
  const t0=performance.now();
  for(let i=0;i<FRAMES;i++)frame(at++,fight);
  const ms=performance.now()-t0,{profile}=await post('HeapProfiler.stopSampling');
  const rows=new Map();let total=0;
  const walk=(node,path)=>{const f=node.callFrame,key=`${f.functionName||'(anonymous)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber+1}`;
    if(node.selfSize){total+=node.selfSize;const row=rows.get(key)??{bytes:0,via:new Map()};row.bytes+=node.selfSize;const from=path.slice(-2).join(' < ');row.via.set(from,(row.via.get(from)??0)+node.selfSize);rows.set(key,row);}
    for(const child of node.children??[])walk(child,[...path,key]);};
  walk(profile.head,[]);
  const living=foes.filter(foe=>foe.brain?.hp>0).length;
  console.log(`\n${phase}: ${foes.length} foes (${living} alive at the end), ${FRAMES} frames, ${(ms/FRAMES).toFixed(2)} ms/frame`);
  console.log(`allocated ${(total/1024/FRAMES).toFixed(2)} KB/frame = ${(total/1024/FRAMES/foes.length).toFixed(2)} KB per foe per frame (at 60 fps ${(total/1048576/FRAMES*60).toFixed(2)} MB/s)`);
  for(const [key,row] of [...rows].sort((a,b)=>b[1].bytes-a[1].bytes).slice(0,TOP)){
    const via=[...row.via].sort((a,b)=>b[1]-a[1])[0];
    console.log(`${(row.bytes/1024/FRAMES).toFixed(2).padStart(7)} KB/frame  ${key}   <= ${via?.[0]??''}`);}
}
engine.dispose();
