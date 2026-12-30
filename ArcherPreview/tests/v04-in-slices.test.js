// What is worked out while one plays, between two pictures, is done a little at a time and comes to the very same as in one go (2026-12-30; Node: plains with their beasts, tasks of over 20 ms from 1.84 s to
// .79 s, over 40 ms from 16 to 5): the heads of the people (v03/face-care.js), the red shapes of the beasts (v03/foresight-shape.js), the clips of a model (animation-compaction.js) and the models that are
// only copied from (boss-gpu-preparation.js, boss-models.js, posed-bounds.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {AnimationGroup,Animation,AssetContainer,Bone,FreeCamera,Matrix,Mesh,MeshBuilder,MorphTarget,MorphTargetManager,NullEngine,Scene,Skeleton,TransformNode,Vector3,VertexBuffer,VertexData} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/2.0/Extensions/index.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {CHINS,refineHead,shapeFace,shapeFaceInTurn} from '../src/v03/face-care.js';
import {bakeForesightShape,bakingForesightShape} from '../src/v03/foresight-shape.js';
import {animationCompaction,compactionExtension,setAnimationCompaction} from '../src/animation-compaction.js';
import {loadBossModelContainer,sourceWaitsForBounds} from '../src/boss-gpu-preparation.js';
import {instantiateBossModel,instantiateBossModelAsync} from '../src/boss-models.js';
import {createBossPreparation} from '../src/boss-preparation.js';
import {posedClone} from '../src/posed-bounds.js';
import {MapLoadLifetime} from '../src/map-load-lifetime.js';
import {BearCombatContact} from '../src/bear-combat-contact.js';

const place=(t)=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;new FreeCamera('eye',new Vector3(0,1,-8),scene);t.after(()=>{scene.dispose();engine.dispose();});
 Object.assign(engine.getCaps(),{textureFloat:true,canUseGLVertexID:true,maxVertexTextureImageUnits:16,maxTextureSize:4096,texture2DArrayMaxLayerCount:256});
 const pictures=[];engine.createRawTexture2DArray=(data,w,h,depth,format,mips,invertY,sampling,compression,type)=>{pictures.push(data.byteLength);const texture=engine.createRawTexture(data,w,h,format,mips,invertY,sampling,compression,type);texture.depth=depth;texture.is2DArray=true;return texture;};engine.updateRawTexture2DArray=()=>{};
 return {engine,scene,pictures};
};
const numbers=geometry=>Object.fromEntries([...geometry.getVerticesDataKinds().sort().map(kind=>[kind,[...geometry.getVerticesData(kind)]]),['sides',[...geometry.getIndices()]]]);
// A clock that has always run out: whatever may be left for a while is left.
async function atEveryPlace(run){const now=performance.now;let t=0;performance.now=()=>t+=1000;try{return await run();}finally{performance.now=now;}}

// --- heads ---------------------------------------------------------------------------------------------------
function person(scene,net){
 const skeleton=new Skeleton('bones',net,scene),neck=new Bone('Neck',skeleton,null,Matrix.Translation(0,1.45,0));new Bone('Head',skeleton,neck,Matrix.Translation(0,.11,0));skeleton.returnToRest?.();
 const mesh=new Mesh('body',scene);mesh.skeleton=skeleton;return mesh;
}
function head(scene){
 const ball=VertexData.CreateSphere({diameterX:.17,diameterY:.25,diameterZ:.21,segments:16}),count=ball.positions.length/3,joints=new Float32Array(count*4),weights=new Float32Array(count*4);
 for(let i=0;i<count;i++){ball.positions[i*3+1]+=1.60;joints[i*4]=1;joints[i*4+1]=0;const h=Math.max(0,Math.min(1,(ball.positions[i*3+1]-1.47)/.05));weights[i*4]=h;weights[i*4+1]=1-h;}
 ball.matricesIndices=joints;ball.matricesWeights=weights;const mesh=person(scene,'one');ball.applyToMesh(mesh);return mesh;
}
test('a head worked out in turns is the head of one go, and two that wear one net do not get into each other',async t=>{
 const {scene}=place(t),key='youth';assert.ok(CHINS[key]);const one=head(scene),before=one.getTotalVertices();
 const made=await refineHead([one],[],()=>undefined),moved=shapeFace(key,[one]);assert.ok(made>200&&moved>50,made+' '+moved);assert.ok(one.getTotalVertices()>before*2);const whole=numbers(one.geometry);
 // two people of one model, both begun in the same turn; every place where the work may be left is used
 const first=head(scene),second=person(scene,'two');first.geometry.applyToMesh(second);assert.equal(first.geometry,second.geometry);const seen=new Set();let pauses=0;
 const pause=async()=>{pauses++;await nextTurn();
  // what is drawn in between is the old net or a new one, never half of one
  const g=first.geometry,count=g.getTotalVertices();seen.add(count);for(const kind of [VertexBuffer.PositionKind,VertexBuffer.NormalKind,VertexBuffer.UVKind])assert.equal(g.getVerticesData(kind).length/(kind===VertexBuffer.UVKind?2:3),count);assert.ok(Math.max(...g.getIndices())<count);};
 const told=await atEveryPlace(()=>Promise.all([first,second].map(async mesh=>[await refineHead([mesh],[],pause),await shapeFaceInTurn(key,[mesh],[],undefined,pause)])));
 assert.deepEqual(told,[[made,moved],[0,0]],'the net is worked on once');assert.ok(pauses>25,pauses+' places to leave it');assert.deepEqual([...seen],[before,one.getTotalVertices()]);assert.deepEqual(numbers(first.geometry),whole);
 // one of them has left in the middle of it: the other gets his face
 const third=head(scene),fourth=person(scene,'four');third.geometry.applyToMesh(fourth);let turns=0;
 await atEveryPlace(()=>refineHead([third],[],async()=>{await nextTurn();if(++turns===4)third.dispose();}));shapeFace(key,[fourth]);assert.deepEqual(numbers(fourth.geometry),whole);
});

// --- the red shape of a beast ---------------------------------------------------------------------------------
// As it was reckoned until 2026-12-30, with the engine's own matrices.
function shapeOfOld(foe){
 foe.actor.computeWorldMatrix(true);const own=foe.actor.scaling,inverse=Matrix.Invert(foe.actor.getWorldMatrix()).multiply(Matrix.Scaling(own.x,own.y,own.z)),positions=[],normals=[],indices=[],skin=new Matrix(),part=new Matrix(),at=new Vector3(),n=new Vector3();
 for(const mesh of foe.asset.meshes){
  const p=mesh.getVerticesData('position'),m=mesh.getVerticesData('normal'),index=mesh.getIndices(),bones=mesh.skeleton&&mesh.getVerticesData('matricesIndices'),weights=bones&&mesh.getVerticesData('matricesWeights');let palette=null;if(bones){mesh.skeleton.prepare(true);palette=mesh.skeleton.getTransformMatrices(mesh);}
  const world=mesh.computeWorldMatrix(true).multiply(inverse),base=positions.length/3;
  for(let i=0;i<p.length/3;i++){
   at.set(p[i*3],p[i*3+1],p[i*3+2]);n.set(m[i*3],m[i*3+1],m[i*3+2]);
   if(palette){skin.reset();for(let k=0;k<4;k++){const w=weights[i*4+k];if(w>0){Matrix.FromFloat32ArrayToRefScaled(palette,bones[i*4+k]*16,w,part);skin.addToSelf(part);}}Vector3.TransformCoordinatesToRef(at,skin,at);Vector3.TransformNormalToRef(n,skin,n);}
   Vector3.TransformCoordinatesToRef(at,world,at);Vector3.TransformNormalToRef(n,world,n);n.normalize();positions.push(at.x,at.y,at.z);normals.push(n.x,n.y,n.z);
  }
  for(let i=0;i<index.length;i++)indices.push(index[i]+base);
 }
 const far=i=>positions[indices[i]*3+2]+positions[indices[i+1]*3+2]+positions[indices[i+2]*3+2],sorted=Array.from({length:indices.length/3},(_,i)=>i*3).sort((a,b)=>far(b)-far(a)).flatMap(i=>[indices[i],indices[i+1],indices[i+2]]);
 let reach=0;for(let i=2;i<positions.length;i+=3)reach=Math.max(reach,positions[i]);return {positions:[...Float32Array.from(positions)],normals:[...Float32Array.from(normals)],indices:sorted,reach};
}
test('the red shape of a beast in turns is that of one go and of the old way, to the last bit',async t=>{
 const {scene}=place(t),actor=new TransformNode('actor',scene);actor.position.set(12.3,.4,-7.7);actor.rotation.y=.83;actor.scaling.setAll(1.97);
 const body=MeshBuilder.CreateTorusKnot('body',{radius:.5,tube:.16,radialSegments:180,tubularSegments:18},scene),count=body.getTotalVertices();body.parent=actor;body.position.y=.7;body.rotation.x=.21;
 const skeleton=new Skeleton('bones','bones',scene),root=new Bone('Root',skeleton,null,Matrix.Identity()),arm=new Bone('Arm',skeleton,root,Matrix.Translation(.1,.2,0));new Bone('Tip',skeleton,arm,Matrix.Translation(0,.3,.1));body.skeleton=skeleton;
 const joints=new Float32Array(count*4),weights=new Float32Array(count*4);for(let i=0;i<count;i++){const a=(i%97)/97,b=(1-a)*((i%13)/13);joints.set([0,1,2,0],i*4);weights.set([a,b,1-a-b,0],i*4);}body.setVerticesData('matricesIndices',joints);body.setVerticesData('matricesWeights',weights);
 arm.setRotation(new Vector3(.4,-.7,.2));root.setPosition(new Vector3(.05,.1,-.2));
 const horn=MeshBuilder.CreateBox('horn',{size:.3},scene);horn.parent=actor;horn.position.z=.9;const twin=horn.clone('twin');   // as near as the other, triangle for triangle
 const foe={kind:'test-beast',actor,asset:{meshes:[body,horn,twin]}},old=shapeOfOld(foe),plain=shape=>({positions:[...shape.positions],normals:[...shape.normals],indices:[...shape.indices],reach:shape.reach});
 assert.deepEqual(plain(bakeForesightShape(foe,'test-one-go')),old);let waits=0;
 const preparation=createBossPreparation({frame:async()=>{waits++;await nextTurn();actor.rotation.y+=.01;arm.setRotation(new Vector3(waits,0,0));}});   // it moves on meanwhile: the shape is that of its first step
 const work=bakingForesightShape(foe,'test-in-turns');work.next();assert.deepEqual(plain(await preparation.run(work)),old);assert.ok(waits>=4,'left '+waits+' times');
 assert.equal(bakeForesightShape(foe,'test-in-turns').reach,old.reach,'kept for all of its kind');
});

// --- clips ---------------------------------------------------------------------------------------------------
test('one clip, one task: they begin in their old order, each is packed, and none begins for a loader that was given up',async t=>{
 const was=animationCompaction.enabled;setAnimationCompaction(true);t.after(()=>setAnimationCompaction(was));let task=0,on=true;const count=()=>{task++;if(on)setImmediate(count);};count();t.after(()=>{on=false;});
 const steady=()=>{const keys=Array.from({length:9},(_,i)=>({frame:i,value:new Vector3(1,2,3)}));return {targetedAnimations:[{animation:{getKeys:()=>keys}}]};},begun=[];
 const loader={_disposed:false,loadAnimationAsync(context,animation){
  // as the engine's loader does: its extensions are asked first, and only when there is none does it begin
  const own=extension.loadAnimationAsync(context,animation);if(own)return own;begun.push([animation.index,task]);return Promise.resolve(steady());}},extension=compactionExtension(loader);
 const clips=[0,1,2,3].map(index=>({index})),load=()=>Promise.all(clips.map(one=>loader.loadAnimationAsync('/animations/'+one.index,one)));
 const groups=await load();assert.deepEqual(begun.map(([index])=>index),[0,1,2,3]);assert.equal(new Set(begun.map(([,at])=>at)).size>=3,true,'not in one task: '+begun);assert.equal(groups.length,4);
 // the same file once more, its text read only once: the clips are packed again
 const before=animationCompaction.keys;await load();assert.ok(animationCompaction.keys-before>=7*4);
 begun.length=0;const late=load();loader._disposed=true;await assert.rejects(late,{name:'AbortError'});await nextTurn();await nextTurn();assert.deepEqual(begun,[]);
});

// --- models that are only copied from -------------------------------------------------------------------------
const bounds=mesh=>{const box=mesh.getBoundingInfo().boundingBox,v=q=>[q.x,q.y,q.z];return {name:mesh.name,low:v(box.minimum),high:v(box.maximum),subs:mesh.subMeshes.map(sub=>[v(sub.getBoundingInfo().minimum),v(sub.getBoundingInfo().maximum)])};};
test('the witch as a source: no picture of her faces is made at loading, and her copies stand in the bounds they had',async t=>{
 const base=new URL('../public/assets/',import.meta.url),config=JSON.parse(readFileSync(new URL('mourning-elena.json',base))),decoded=await readRuntimeGltf(new URL(config.model,base)),gltf=decoded.gltf;
 for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression');for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+decoded.files.get(buffer.uri).data.toString('base64');
 delete gltf.images;delete gltf.textures;delete gltf.materials;for(const mesh of gltf.meshes)for(const primitive of mesh.primitives)delete primitive.material;const text=JSON.stringify(gltf),names=gltf.animations.map(animation=>animation.name);
 const load=async source=>{
  const f=place(t),lifetime=new MapLoadLifetime({stage:'actor-asset'}),fetched=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>JSON.parse(text)});
  try{const container=await loadBossModelContainer(f.scene,new URL('https://assets.example.test/preview/assets/content/witch.gltf'),{source,lifetime});for(const group of container.animationGroups)group.stop();return {...f,container};}finally{globalThis.fetch=fetched;lifetime.close();}
 };
 const drawn=await load(false),source=await load(true);assert.equal(drawn.pictures.length,2);assert.equal(source.pictures.length,0);assert.equal(sourceWaitsForBounds(drawn.container),false);assert.equal(sourceWaitsForBounds(source.container),true);
 assert.deepEqual(source.container.animationGroups.map(group=>group.name),names);assert.deepEqual(drawn.container.animationGroups.map(group=>group.name),names);
 const steps=[],preparation=createBossPreparation({frame:()=>nextTurn()}),step=preparation.step;preparation.step=function(name,fn){steps.push(name);return step.call(this,name,fn);};
 const old=instantiateBossModel(drawn.container),copy=await instantiateBossModelAsync(source.container,preparation),second=instantiateBossModel(source.container),shown=asset=>asset.meshes.filter(mesh=>mesh.getTotalVertices()>0).map(bounds);
 assert.ok(shown(old).length>=3);assert.deepEqual(shown(copy),shown(old));assert.deepEqual(shown(second),shown(old));assert.deepEqual(source.container.meshes.filter(mesh=>mesh.getTotalVertices()>0).map(bounds).map(({low,high})=>[low,high]),drawn.container.meshes.filter(mesh=>mesh.getTotalVertices()>0).map(bounds).map(({low,high})=>[low,high]));
 assert.equal(sourceWaitsForBounds(source.container),false);assert.ok(steps.filter(name=>name==='clone-source-bounds').length>1,'one mesh, one step');assert.ok(source.pictures.length>0,'a copy is drawn and has its picture');
 for(const asset of [copy,second])for(const mesh of asset.meshes){const manager=mesh.morphTargetManager,like=old.meshes.find(one=>one.name===mesh.name)?.morphTargetManager;if(!manager)continue;assert.equal(manager.areUpdatesFrozen,like.areUpdatesFrozen);assert.equal(manager.numTargets,like.numTargets);assert.equal(manager.numMaxInfluencers,like.numMaxInfluencers);assert.equal(manager.isUsingTextureForTargets,like.isUsingTextureForTargets);}
});
test('two of one kind that are copied in the same picture move their own joints, and the source is given back',async t=>{
 const {scene}=place(t),container=new AssetContainer(scene),root=new TransformNode('root',scene),joint=new TransformNode('joint',scene),box=MeshBuilder.CreateBox('box',{size:1},scene);joint.parent=root;box.parent=joint;
 const group=new AnimationGroup('walk',scene),turn=new Animation('turn','position.x',30,Animation.ANIMATIONTYPE_FLOAT);turn.setKeys([{frame:0,value:0},{frame:30,value:1}]);group.addTargetedAnimation(turn,joint);
 container.meshes.push(box);container.transformNodes.push(root,joint);container.animationGroups.push(group);container.rootNodes.push(root);container.removeAllFromScene();
 // all who wait for a picture go on in one go, as nothing else runs between them here
 const waiting=[],frame=()=>new Promise(resolve=>waiting.push(resolve));let on=true;const drive=async()=>{while(on){await nextTurn();for(const go of waiting.splice(0))go();}},driven=drive();
 const copies=await Promise.all([0,1,2].map(()=>instantiateBossModelAsync(container,createBossPreparation({frame}))));on=false;await driven;
 for(const copy of copies){const channels=copy.animationGroups[0].targetedAnimations;assert.equal(channels.length,1);assert.ok(copy.transformNodes.includes(channels[0].target),'its own joint');}
 assert.equal(new Set(copies.map(copy=>copy.animationGroups[0].targetedAnimations[0].target)).size,3);for(const node of [box,root,joint])assert.equal(Object.hasOwn(node,'clone'),false);
});
test('faces at rest are not asked for when bounds are reckoned; a face that is up is',t=>{
 const {scene}=place(t),read=MorphTargetManager.prototype.getTarget;let asked=0;MorphTargetManager.prototype.getTarget=function(i){asked++;return read.call(this,i);};t.after(()=>{MorphTargetManager.prototype.getTarget=read;});
 const make=()=>{const mesh=MeshBuilder.CreateBox('face',{size:1,updatable:true},scene),manager=new MorphTargetManager(scene),target=new MorphTarget('nose',0,scene),p=Float32Array.from(mesh.getVerticesData('position'));for(let i=2;i<p.length;i+=3)if(p[i]>0)p[i]+=2;target.setPositions(p);manager.addTarget(target);mesh.morphTargetManager=manager;return {mesh,target};},high=mesh=>mesh.getBoundingInfo().maximum.z;
 const rest=make(),up=make();up.target.influence=1;asked=0;assert.equal(high(posedClone(rest.mesh,'at rest',null,true)),.5);assert.ok(asked<12,'asked '+asked+' times');
 asked=0;assert.equal(high(posedClone(up.mesh,'nose up',null,true)),2.5);assert.ok(asked>=72,'every number asks');
});

// --- the bear's fists -----------------------------------------------------------------------------------------
test('whose limb a corner of the bear is: the strongest joint of four or of eight, as before',t=>{
 const {scene}=place(t),names=['Hips','RightHand','LeftForeArm','RightToeBase','LeftLeg','Head'],part=[null,'rightHand','leftHand','rightFoot','leftFoot',null];
 for(const wide of [false,true]){
  const mesh=MeshBuilder.CreateSphere('bear',{diameter:1,segments:16},scene),count=mesh.getTotalVertices(),skeleton=new Skeleton('bones','bones',scene);names.forEach(name=>new Bone('mixamorig:'+name,skeleton,null,Matrix.Identity()));mesh.skeleton=skeleton;mesh.numBoneInfluencers=wide?8:4;
  let seed=7;const die=()=>(seed=(seed*16807)%2147483647)/2147483647,j=new Float32Array(count*4),w=new Float32Array(count*4),j2=new Float32Array(count*4),w2=new Float32Array(count*4);
  for(let i=0;i<count;i++){const all=Array.from({length:8},()=>die()**4),sum=all.reduce((a,b)=>a+b);for(let k=0;k<4;k++){j[i*4+k]=Math.floor(die()*6);j2[i*4+k]=Math.floor(die()*6);w[i*4+k]=all[k]/sum;w2[i*4+k]=all[k+4]/sum;}}
  mesh.setVerticesData(VertexBuffer.MatricesIndicesKind,j);mesh.setVerticesData(VertexBuffer.MatricesWeightsKind,w);mesh.setVerticesData(VertexBuffer.MatricesIndicesExtraKind,j2);mesh.setVerticesData(VertexBuffer.MatricesWeightsExtraKind,w2);
  const contact=new BearCombatContact({nodes:{},asset:{meshes:[mesh]}});assert.ok(contact.points.length>60,contact.points.length+' points');
  let further=0;const strongest=v=>{let best=0,bone=-1,slot=-1;for(let k=0;k<(wide?8:4);k++){const weight=(k<4?w:w2)[v*4+k%4];if(weight>best){best=weight;slot=k;bone=(k<4?j:j2)[v*4+k%4];}}if(slot>3)further++;return best>=.45?part[bone]:null;};
  for(const point of contact.points)assert.equal(point.part,strongest(point.vertex));assert.equal(further>9,wide,'by one of the further four: '+further);assert.deepEqual([...new Set(contact.points.map(point=>point.part))].sort(),['leftFoot','leftHand','rightFoot','rightHand']);
 }
});
