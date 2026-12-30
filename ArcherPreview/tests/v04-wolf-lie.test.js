// Wolves and the fox lie on the ground (src/wolf-lie.js): the real models, through the game's own encounter, on level ground and on slopes; how they get up; and that nothing else of theirs has changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FreeCamera,NullEngine,Scene,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/index.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {createActorEncounterFactory} from '../src/actor-encounter-adapter.js';
import {BossBattle} from '../src/boss-battle.js';
import {createBossPreparation} from '../src/boss-preparation.js';
import {isRegularWolf,regularWolfManifest} from '../src/regular-wolf-spec.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {layWolfDown} from '../src/wolf-lie.js';
import {WOLF_CLIPS} from '../src/wolf-spec.js';

const LYING=[WOLF_CLIPS.rest,WOLF_CLIPS.alert,WOLF_CLIPS.rise],REST=WOLF_CLIPS.rest,ALERT=WOLF_CLIPS.alert,RISE=WOLF_CLIPS.rise,PAWS=['fore.L.paw','fore.R.paw','hind.L.paw','hind.R.paw'];
const keysOf=animation=>animation.getKeys().map(key=>[key.frame,...(typeof key.value==='number'?[key.value]:key.value.asArray())]);
const partOf=name=>/tail/i.test(name)?'tail':/fore.*paw/i.test(name)?'forepaws':/hind/i.test(name)?'hind legs':/fore/i.test(name)?'forelegs':/head|jaw|ear|neck/i.test(name)?'head':'body';

async function wolf(t,id){
 setWorldCharacter('warrior');const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});Object.assign(engine.getCaps(),{maxVertexUniformVectors:256,maxVertexTextureImageUnits:16,textureFloat:true});
 scene.useRightHandedSystem=true;new FreeCamera('camera',new Vector3(0,6,-16),scene);const player=new TransformNode('player',scene);player.position.set(0,0,60);
 const ground={ahead:0,side:0,heightAt(x,z){return this.side*x+this.ahead*z;},place(p){p.y=this.heightAt(p.x,p.z);}};
 const world={scene,release:'moonforest-0.2',mapId:'great-plains',terrain:ground,navigation:new VillageNavigation([]),shadows:{addShadowCaster(){},removeShadowCaster(){}}},battle=new BossBattle(world,()=>{},()=>{},()=>true),source={};
 const factory=createActorEncounterFactory({world,battle,getPlayer:()=>player,libraryFactory(_scene,asset){return {owned:false,library:{loads:0,async load(){
  if(this.loads++)return;const base=new URL('../public/assets/',import.meta.url),name=isRegularWolf(asset)?regularWolfManifest(asset):asset;this.config=JSON.parse(readFileSync(new URL(name+'.json',base)));
  const {gltf,files}=await readRuntimeGltf(new URL(this.config.model,base));for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression'&&x!=='KHR_texture_basisu');
  for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+files.get(buffer.uri).data.toString('base64');
  const loader=new GLTFFileLoader();loader.skipMaterials=true;this.container=await loader.loadAssetContainerAsync(scene,{json:gltf},'');const paint=new StandardMaterial(asset,scene);
  for(const group of this.container.animationGroups){group.stop();if(LYING.includes(group.name))source[group.name]=group.targetedAnimations.map(({target,animation})=>({animation,joint:target.name,keys:keysOf(animation)}));}
  for(const mesh of this.container.meshes)if(mesh.getTotalVertices())mesh.material=paint;
 }}};}});
 const adapter=factory(id);await adapter.activate({position:new Vector3(0,0,0),row:{territory:{x:0,z:0,radius:12,combatRadius:4,wanderRadius:0}}},{preparation:createBossPreparation({incremental:false})});t.after(()=>adapter.dispose());
 const e=adapter.encounter,b=e.brain;
 // The body at a moment of a clip, as it stands in the picture.
 const show=(clip,time)=>{b.start(clip,'idle');b.time=time;e.playPose(clip,{clipTime:time,actionId:b.serial,blendDuration:0},.5);e.dt=.1;e.alignPose();for(const node of Object.values(e.nodes))node.computeWorldMatrix?.(true);};
 // The lowest place of every part over the ground right under it, in centimetres.
 const lowest=()=>{
  const low={},at=new Vector3();for(const mesh of e.asset.meshes){
   if(!mesh.getTotalVertices()||!mesh.skeleton||/outline|silhouette/i.test(mesh.name))continue;const to=mesh.computeWorldMatrix(true).m;mesh.skeleton.prepare(true);
   const m=mesh.skeleton.getTransformMatrices(mesh),p=mesh.getVerticesData('position'),joints=mesh.getVerticesData('matricesIndices'),weights=mesh.getVerticesData('matricesWeights'),part=mesh.skeleton.bones.map(bone=>partOf(bone.name));
   for(let v=0;v<p.length/3;v++){let x=0,y=0,z=0,most=0,main=0;for(let k=0;k<4;k++){const w=weights[v*4+k];if(!w)continue;if(w>most){most=w;main=joints[v*4+k];}const o=joints[v*4+k]*16,a=p[v*3],b2=p[v*3+1],c=p[v*3+2];x+=w*(m[o]*a+m[o+4]*b2+m[o+8]*c+m[o+12]);y+=w*(m[o+1]*a+m[o+5]*b2+m[o+9]*c+m[o+13]);z+=w*(m[o+2]*a+m[o+6]*b2+m[o+10]*c+m[o+14]);}
    at.set(x*to[0]+y*to[4]+z*to[8]+to[12],x*to[1]+y*to[5]+z*to[9]+to[13],x*to[2]+y*to[6]+z*to[10]+to[14]);const height=(at.y-ground.heightAt(at.x,at.z))*100,name=part[main];if(!(low[name]<=height))low[name]=height;}
  }return low;
 };
 return {e,b,ground,source,show,lowest,slope(ahead,side){ground.ahead=ahead;ground.side=side;ground.place(e.actor.position);e.actor.computeWorldMatrix(true);e.lieGround=undefined;}};
}

for(const [id,forearm] of [['gray-wolf.r1',1],['stylized-wolf.r1',1],['wolf-3.r1',1],['fox.r1',1],['alpha-wolf.r8',9/* three times as tall */]])test(id+' lies on the ground, whichever way it slopes, and gets up without a paw sliding',async t=>{
 const w=await wolf(t,id),{e,b}=w;
 for(const [ahead,side] of [[0,0],[.2,0],[0,.2],[-.15,.1]]){
  w.slope(ahead,side);for(const [clip,time] of [[REST,.1],[REST,3.2],[ALERT,b.durations[ALERT]-.1]]){
   w.show(clip,time);const low=w.lowest(),where=`${clip} ${time.toFixed(1)}, slope ${ahead}/${side}: ${JSON.stringify(low,(k,v)=>typeof v==='number'?+v.toFixed(1):v)}`;
   for(const [part,most] of [['body',2],['forelegs',forearm],['forepaws',1],['hind legs',1],['tail',1]]){assert.ok(low[part]>-1,part+' under the ground: '+where);assert.ok(low[part]<most,part+' over the ground: '+where);}
   assert.ok(low.head>-.5&&low.head<60,'the head: '+where);
  }
 }
 // Getting up, on level ground: nothing dips under it, and a paw is where it lay or where it will stand, but for its one step.
 w.slope(0,0);const T=b.durations[RISE],steps={'fore.R.paw':[.30,.42],'hind.R.paw':[.34,.50],'fore.L.paw':[.40,.52],'hind.L.paw':[.42,.56]},at=n=>{const p=e.nodes[n].getAbsolutePosition();return [p.x,p.z];},lay={},stand={};
 w.show(REST,0);for(const n of PAWS)lay[n]=at(n);w.show(RISE,T);for(const n of PAWS)stand[n]=at(n);
 for(let i=0;i<=22;i++){
  const time=Math.min(T,i*.1);w.show(RISE,time);for(const [part,height] of Object.entries(w.lowest()))assert.ok(height>-2.6,`${part} ${height.toFixed(1)} cm under the ground ${time.toFixed(1)} s after it began to get up`);
  for(const n of PAWS){const [from,to]=steps[n],goal=time/T<=from?lay[n]:time/T>=to?stand[n]:null;if(goal){const p=at(n);assert.ok(Math.hypot(p[0]-goal[0],p[1]-goal[1])<.006,`${n} slides ${(Math.hypot(p[0]-goal[0],p[1]-goal[1])*100).toFixed(1)} cm at ${time.toFixed(1)} s`);}}
 }
 for(const n of PAWS)assert.ok(Math.hypot(lay[n][0]-stand[n][0],lay[n][1]-stand[n][1])<.3*e.config.height,n+' takes a long step');
 // One that stands stands upright on a slope, as it did.
 w.slope(.2,.1);w.show(WOLF_CLIPS.watch,0);const up=new Vector3(0,1,0).applyRotationQuaternionInPlace(e.carrier.rotationQuaternion);assert.ok(up.y>.999999);
 // The files' own keys are as they were read, the pose at the end of the getting up is theirs, and every other clip plays from its own keys.
 for(const rows of Object.values(w.source))for(const row of rows)assert.deepEqual(keysOf(row.animation),row.keys,row.joint);
 w.slope(0,0);w.show(RISE,T);for(const {joint,animation,keys} of w.source[RISE]){const node=e.nodes[joint];if(!node||animation.targetProperty!=='rotationQuaternion')continue;const q=node.rotationQuaternion,last=keys.at(-1).slice(1),same=Math.abs(q.x*last[0]+q.y*last[1]+q.z*last[2]+q.w*last[3]);assert.ok(same>.9999,joint+' stands otherwise at the end: '+same);}
 for(const group of e.asset.animationGroups){const own=new Set(group.targetedAnimations.map(row=>row.animation)),rows=e.animator.clips.get(group.name);if(LYING.includes(group.name))assert.ok(rows.some(row=>!own.has(row.animation)));else assert.ok(rows.every(row=>own.has(row.animation)),group.name+' has changed');}
 // A second body of the kind takes the same keys.
 const first=layWolfDown(e.asset,e.config);assert.ok(first.size>60);assert.equal(layWolfDown(e.asset,e.config),first);
});

test('the lean goes as the pose does: whole at rest, gone when it stands, no jump when one clip gives way to another',async t=>{
 const w=await wolf(t,'fox.r1'),a=w.e.animator;a.transition(REST,{clipTime:1,blendDuration:0});a.update(0);assert.equal(a.lieShare(),1);
 a.transition(WOLF_CLIPS.watch,{clipTime:0,actionId:7,blendDuration:.16});let last=1;for(let i=0;i<12;i++){a.update(1/60);const share=a.lieShare();assert.ok(share<=last&&last-share<.2,'jumps from '+last+' to '+share);last=share;}assert.equal(last,0);
 a.transition(RISE,{clipTime:0,actionId:8,blendDuration:0});last=1;for(let time=0;time<=w.b.durations[RISE];time+=1/60){a.time=time;a.update(1/60);const share=a.lieShare();assert.ok(share<=last+1e-9&&last-share<.04);last=share;}assert.ok(last<1e-6);
});

test('the boar, who never lies in the game, and whoever is not known here keep their clips',()=>{
 assert.equal(layWolfDown({animationGroups:[]},{sourceVariant:'boar'}),null);assert.equal(layWolfDown({animationGroups:[]},{}),null);assert.equal(layWolfDown({animationGroups:[]},{sourceVariant:'fox'}),null,'nor without its three clips');
});
