// The bear of the new cave wakes (src/monster-territory.js SLEEP): the real bear, let in through the game's own door, on the real floor between the real walls. He gets up the way he sat, turns to her with his first
// steps and comes; she goes, he walks home, turns and sits down with his back on his stone. Every picture is measured, at sixty and at twenty a second.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.MOONFOREST_CAVE='new';
const {FreeCamera,NullEngine,Scene,StandardMaterial,TransformNode,Vector3}=await import('@babylonjs/core');
const {GLTFFileLoader}=await import('@babylonjs/loaders/glTF/glTFFileLoader.js');await import('@babylonjs/loaders/glTF/2.0/glTFLoader.js');await import('@babylonjs/loaders/glTF/2.0/Extensions/index.js');
const {readRuntimeGltf}=await import('./helpers/read-runtime-gltf.js');
const {BossBattle}=await import('../src/boss-battle.js');
const {CaveNavigation}=await import('../src/witch-cave-navigation.js');
const {caveObstacles}=await import('../src/cave-layout.js');
const {createWitchCaveTerrain}=await import('../src/cave-terrain.js');
const {setWorldCharacter}=await import('../src/world-limits.js');
const {CHAPTER_CAMPS}=await import('../src/v03/chapter-wildlife.js');
const {createCorruptedBeastFactory}=await import('../src/v03/corrupted-beasts.js');

const past=a=>Math.atan2(Math.sin(a),Math.cos(a)),deg=a=>(a*180/Math.PI).toFixed(0)+' degrees',row=CHAPTER_CAMPS['witch-cave'].find(r=>r.id==='black-bear-0');
// One bear at home, she eleven metres before him.
async function den(t){
 setWorldCharacter('warrior-v5');const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});Object.assign(engine.getCaps(),{maxVertexUniformVectors:256,maxVertexTextureImageUnits:16,textureFloat:true});scene.useRightHandedSystem=true;new FreeCamera('camera',new Vector3(-30,8,10),scene);
 const player=new TransformNode('player',scene),terrain=createWitchCaveTerrain(),navigation=new CaveNavigation(caveObstacles());
 const world={scene,release:'moonforest-0.2',mapId:'witch-cave',gameplayV03:true,cave:{},terrain,navigation,shadows:{addShadowCaster(){},removeShadowCaster(){}}},battle=new BossBattle(world,()=>{},()=>{},()=>true);
 const libraryFactory=(_scene,asset)=>({owned:false,library:{loads:0,async load(){
  if(this.loads++)return;const base=new URL('../public/assets/',import.meta.url);this.config=JSON.parse(readFileSync(new URL(asset+'.json',base)));const {gltf,files}=await readRuntimeGltf(new URL(this.config.model,base));
  for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression'&&x!=='KHR_texture_basisu');for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+files.get(buffer.uri).data.toString('base64');
  const loader=new GLTFFileLoader();loader.skipMaterials=true;this.container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');for(const group of this.container.animationGroups)group.stop();const paint=new StandardMaterial(asset,scene);for(const mesh of this.container.meshes)if(mesh.getTotalVertices())mesh.material=paint;
 },dispose(){}}});
 const stand=(off,far)=>{const a=row.yaw+off*Math.PI/180,q=navigation.findFree({x:row.x+Math.sin(a)*far,z:row.z+Math.cos(a)*far},.34,74);player.position.set(q.x,0,q.z);terrain.place(player.position);};
 stand(0,11);const made=await createCorruptedBeastFactory({world,battle,onDefeat(){},libraryFactory}).create({...row,player,isCurrent:()=>true}),e=made.encounter,at=e.actor;t.after(()=>made.dispose?.());
 e.brain.random=()=>.5;let last={x:at.position.x,z:at.position.z,yaw:at.rotation.y};
 return {e,player,stand,home:()=>Math.hypot(at.position.x-row.x,at.position.z-row.z),off:()=>past(at.rotation.y-row.yaw),gap:()=>Math.hypot(player.position.x-at.position.x,player.position.z-at.position.z),
  face:()=>past(Math.atan2(player.position.x-at.position.x,player.position.z-at.position.z)-at.rotation.y),
  // One picture: how far it took him, by how much it turned him, and whether he stands free.
  step(dt){e.update(dt,player);const p=at.position,now={x:p.x,z:p.z,yaw:at.rotation.y},went=Math.hypot(now.x-last.x,now.z-last.z),turn=Math.abs(past(now.yaw-last.yaw));last=now;assert.ok(navigation.free(p,e.radius-.02,74),'he stands in the rock at '+p.x.toFixed(2)+' '+p.z.toFixed(2));return {went,turn};}};
}

for(const [side,off,fps] of [['straight before him',0,60],['to his left',70,60],['far to his right',-110,20]])test(`she comes ${side}, ${fps} pictures a second: he gets up the way he sat, turns to her walking and comes`,async t=>{
 const d=await den(t),{e}=d,dt=1/fps;for(let i=0;i<fps*2;i++)d.step(dt);assert.equal(e.territoryState.asleep(),true);assert.ok(d.home()<.01&&Math.abs(d.off())<.001,'he sleeps where he was put');
 d.stand(off,4.5);const far=d.gap();let time=0,up=null,seen=null,idle=0,most=0,worst=0;
 for(;time<9;time+=dt){
  const {went,turn}=d.step(dt),b=e.brain;
  if(up===null){if(b.mode==='rise'||b.mode==='idle'){assert.ok(went<1e-4&&turn<1e-4,`he is turned by ${deg(turn)} in his seat (${b.mode}, ${time.toFixed(2)} s)`);if(b.mode==='rise')worst=Math.max(worst,b.time);}else up=time;}
  if(up!==null&&seen===null){
   // turning: never faster than a heavy body turns, and never running where he stands
   assert.ok(turn<=2*dt+1e-6,`he is turned by ${deg(turn)} in one picture`);most=Math.max(most,Math.abs(d.face()));idle=(b.state==='Walking'||b.state==='Running')&&went<1e-5&&turn<1e-5?idle+dt:0;assert.ok(idle<.12,'he runs where he stands');
   if(Math.abs(d.face())<.1&&time>up+.05)seen=time;
  }
  if(d.gap()<2)break;
 }
 assert.ok(worst>3.5,'he has got up: '+worst.toFixed(2));assert.ok(up!==null&&up<4,'on his feet after '+up);assert.ok(seen!==null&&seen-up<2.2,'he looks at her '+(seen===null?'never':(seen-up).toFixed(2)+' s after he has got up'));
 assert.ok(d.gap()<2,`he comes: ${far.toFixed(1)} m, after ${time.toFixed(1)} s ${d.gap().toFixed(1)} m`);assert.equal(e.territoryState.engaged,true);assert.ok(most<=Math.abs(off)*Math.PI/180+.6,'he turned the short way');
});

test('she goes: he walks home, turns where he stands and sits down with his back on his stone; what bars his seat does not keep him on his feet for ever',async t=>{
 const d=await den(t),{e}=d,dt=1/30,run=(seconds,each)=>{for(let i=0;i<seconds*30;i++){const s=d.step(dt);each?.(s);if(e.territoryState.asleep()&&i>90)return i*dt;}return null;};
 d.stand(20,4.5);run(3.6);d.stand(0,5.5);for(let i=0;i<90;i++)d.step(dt);assert.ok(d.home()>1.2,'he has left his seat');
 const far=new Vector3(10,0,40);d.player.position.copyFrom(far);let quickest=0;const after=run(30,({turn})=>{if(e.territoryState.phase!=='combat')quickest=Math.max(quickest,turn);});
 assert.ok(after!==null,'he sleeps again');assert.ok(d.home()<.06,'his seat is '+(d.home()*100).toFixed(0)+' cm away');assert.ok(Math.abs(d.off())<.02,'he sits turned by '+deg(d.off()));assert.ok(quickest<=4.5*dt+1e-6,'no picture turns him by '+deg(quickest));
 // something stands in his seat: he sits down before it
 d.stand(0,4.5);for(let i=0;i<30*6;i++)d.step(dt);const constrain=e.world.navigation.constrain;e.world.navigation.constrain=function(p,from,...rest){const q=constrain.call(this,p,from,...rest);if(Math.hypot(p.x-row.x,p.z-row.z)<.34&&from&&Math.hypot(from.x-row.x,from.z-row.z)>=.34){p.x=from.x;p.z=from.z;}return q;};
 d.player.position.copyFrom(far);assert.ok(run(40)!==null,'he stands before his seat for ever');assert.ok(d.home()<.62);
});
