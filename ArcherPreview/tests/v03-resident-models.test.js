import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Quaternion,Scene,StandardMaterial,TransformNode,Vector3,VertexBuffer} from '@babylonjs/core';
import {readMapContainer} from '../src/map-container.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {NPCS,DIALOGUES} from '../src/v03/data/chapter1.js';
import {createSeatedInstructor} from '../src/v03/seated-instructor.js';
import {INSTRUCTOR_MODEL} from '../src/v03/seated-instructor-asset.js';
import {cameraRenderPass} from '../src/render-variant-state.js';
import {mapNavigation} from '../src/world.js';
import {villagePlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';

const assets=new URL('../public/assets/',import.meta.url);
const read=(path,base=assets)=>readFileSync(new URL(path,base));
const json=path=>JSON.parse(read(path));
function modelFile(path){return json(path.replace(/^assets\//,''));}
async function geometryOnly(scene,model){
 const g=structuredClone(model);
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+read('content/'+b.uri).toString('base64');
 for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 delete g.extensionsRequired;delete g.extensionsUsed;delete g.images;delete g.materials;delete g.textures;
 return readMapContainer(scene,g,'file:///',{skipMaterials:true});
}

test('five shipped cast rigs load sparse cheek weights in Babylon; non-face channels, textures and mesh streams stay identical',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try {
  let correctedRoles=0,total=0,bytes=0;
  for(const source of CAST_ENTRIES){
   const variant=withResidentFaceRig(source);
   if(source===variant)continue;
   const old=modelFile(source.runtime.model),out=modelFile(variant.runtime.model);
   const row=json(variant.runtime.manifest.replace('assets/','')).assets[variant.assetId];
   assert.equal(row.model.replace('./','assets/'),variant.runtime.model);
   assert.deepEqual(out.animations,old.animations);assert.deepEqual(out.nodes,old.nodes);
   assert.deepEqual(out.images,old.images);assert.deepEqual(out.meshes,old.meshes);
   assert.deepEqual(out.buffers.slice(0,-1),old.buffers);
   const attr=out.meshes[0].primitives[0].attributes,idx=attr.WEIGHTS_0;
   const sparse=out.accessors[idx].sparse,blob=read('content/'+out.buffers.at(-1).uri);
   assert.ok(sparse.count>100);
   bytes+=blob.length;total+=sparse.count;
   const container=await geometryOnly(scene,out),mesh=container.meshes.find(m=>m.getTotalVertices()>0);
   const wp=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind),original=old.accessors[idx];
   const oldView=old.bufferViews[original.bufferView],oldBytes=read('content/'+old.buffers[oldView.buffer].uri);
   const recomputed=new Set();
   for(let j=0;j<sparse.count;j++){
    const i=blob.readUInt16LE(j*2);
    recomputed.add(i);
    for(let k=0;k<4;k++)assert.equal(wp[i*4+k],blob.readFloatLE(out.bufferViews[sparse.values.bufferView].byteOffset+(4*j+k)*4));
    assert.ok(Math.abs(wp.slice(i*4,i*4+4).reduce((a,b)=>a+b,0)-1)<1e-5);
   }
   for(let i=0;i<original.count;i+=29)if(!recomputed.has(i)){
    const offset=(oldView.byteOffset??0)+(original.byteOffset??0)+i*16;
    for(let k=0;k<4;k++)assert.equal(wp[i*4+k],oldBytes.readFloatLE(offset+k*4));
   }
   // r2 (the three women): the chin and the hanging locks had no head slot, so the joints of the same
   // rows are overridden too. Babylon must read both overrides; every other row keeps its bones.
   const bound=out.accessors[attr.JOINTS_0].sparse,whole=['elder-woman','farmer','herbalist'].some(role=>variant.assetId.endsWith(role));
   assert.equal(!!bound,whole,variant.assetId);assert.equal(variant.version.endsWith(whole?'-face-r2':'-face-r1'),true);
   if(bound){
    assert.equal(bound.count,sparse.count);assert.equal(bound.indices.bufferView,sparse.indices.bufferView);
    const ip=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),view=out.bufferViews[bound.values.bufferView];
    const head=out.skins[0].joints.findIndex(node=>out.nodes[node].name==='mixamorig:Head');
    const oldJoints=old.accessors[attr.JOINTS_0],jointView=old.bufferViews[oldJoints.bufferView],jointBytes=read('content/'+old.buffers[jointView.buffer].uri);
    let gained=0;
    for(let j=0;j<bound.count;j++){
     const i=blob.readUInt16LE(j*2);let headWeight=0,before=0;
     for(let k=0;k<4;k++){
      assert.equal(ip[i*4+k],blob.readUInt16LE(view.byteOffset+(4*j+k)*2));
      if(ip[i*4+k]===head)headWeight+=wp[i*4+k];
      if(jointBytes.readUInt16LE((jointView.byteOffset??0)+(oldJoints.byteOffset??0)+i*8+k*2)===head)before+=oldBytes.readFloatLE((oldView.byteOffset??0)+(original.byteOffset??0)+i*16+k*4);
     }
     assert.ok(headWeight>before,'a corrected vertex only ever moves toward the head');gained+=headWeight-before;
    }
    assert.ok(gained/bound.count>.15,'the rebound rows gain real head weight');// measured: .26 (innkeeper) to .50 (grandmother)
    for(let i=0;i<oldJoints.count;i+=29)if(!recomputed.has(i))for(let k=0;k<4;k++)
     assert.equal(ip[i*4+k],jointBytes.readUInt16LE((jointView.byteOffset??0)+(oldJoints.byteOffset??0)+i*8+k*2));
   }
   container.dispose();correctedRoles++;
  }
  // Two of the first seven have models of their own by now.
  assert.equal(correctedRoles,5);assert.ok(total>2000&&bytes<80*1024,total+' '+bytes);
 }finally{scene.dispose();engine.dispose();}
});

test('the seated instructor has two native clips, five joints, two draws, a shared texture and a walkable conversation position',async()=>{
 const config=NPCS.find(n=>n.id==='foster-father');
 assert.equal(config.roam,false);assert.equal(DIALOGUES[config.idle][0].who,'양아버지');
 const nav=mapNavigation({village:true,gameplayV03:true,placements:settlementPlacements('village',villagePlacements())});
 assert.ok(nav.free(config,.6,90));assert.ok(nav.free({x:config.x-1,z:config.z+.7},.34,90));
 const model=modelFile(INSTRUCTOR_MODEL),chief=json('npc-moonforest-tripo-merchant.json').assets['moonforest-tripo-merchant'];
 assert.ok(chief.resources.includes('./content/'+model.images[0].uri));
 assert.equal(model.skins[0].joints.length,5);assert.equal(model.meshes.reduce((s,m)=>s+m.primitives.length,0),2);
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const asset=await geometryOnly(scene,model);
  asset.populateRootNodes();asset.addAllToScene();
  const groups=asset.animationGroups;
  assert.deepEqual(groups.map(g=>g.name),['Seated_Idle','Seated_Teach']);
  for(const group of groups){assert.equal(group.targetedAnimations.length,4);assert.ok(group.targetedAnimations.every(t=>t.target.name!=='Root'));}
  // Stand-in paint for the stripped textures, so the body and chair draw like the shipped model.
  for(const mesh of asset.meshes)if(mesh.getTotalVertices())mesh.material=new StandardMaterial(mesh.name+' paint',scene);
  const owned=new Set();
  const wrap={rootNodes:asset.rootNodes,animationGroups:groups,meshes:asset.meshes,own:material=>owned.add(material),dispose:()=>asset.dispose()};
  const visual=createSeatedInstructor(scene,async()=>wrap,'https://example.invalid/');
  visual.place(config.x,0,config.z,config.yaw);await visual.settled;
  // 2026-12-01 phone record: these four programs were built in play on the village arrival (368 ms).
  // `settled` holds the arrival cover, so the body, chair and both silhouettes are ready before it.
  const pass=cameraRenderPass(scene),drawn=wrap.meshes.filter(m=>m.getTotalVertices()&&m.material);
  assert.equal(drawn.length,4);
  for(const mesh of drawn)for(const sub of mesh.subMeshes)assert.ok(sub._getDrawWrapper(pass,false)?.effect?.isReady(),mesh.name+' was not prepared before settled');
  const hulls=wrap.meshes.filter(m=>m.metadata?.moonforestOutline);
  assert.equal(hulls.length,2,'body and chair both get a silhouette');
  for(const shell of hulls){
   assert.equal(shell.metadata.outlinePixels,chief.npc.look.outlinePixels);assert.ok(shell.isEnabled());
   assert.equal(shell.skeleton,shell.parent.skeleton);assert.equal(shell.metadata.characterStyleGroup,'npc');
   assert.ok(!owned.has(shell.material),'the shared resident ink survives map changes');
  }
  assert.ok(groups[0].isPlaying);const head=asset.transformNodes.find(n=>n.name==='Head');
  const chair=asset.meshes.find(n=>n.name.includes('Joachim sheathed sword'));
  assert.ok(chair);const fixed=Array.from(chair.computeWorldMatrix(true).m);
  let side=1;
  const ref=()=>({x:config.x+2*side*Math.cos(config.yaw),y:0,z:config.z-2*side*Math.sin(config.yaw)});
  const update=()=>{for(let i=0;i<60;i++){scene.incrementRenderId();scene.onBeforeRenderObservable.notifyObservers(scene);}};
  engine.getDeltaTime=()=>1000/60;
  visual.talk(true,ref);assert.ok(groups[1].isPlaying);update();
  const first=head.rotationQuaternion.toEulerAngles().y;side=-1;update();
  assert.ok(Math.abs(first)>.5&&Math.abs(first)<.92);
  assert.ok(first*head.rotationQuaternion.toEulerAngles().y<-.25,'head follows either shoulder: '+[first,head.rotationQuaternion.toEulerAngles().y,head.parent.absolutePosition,asset.rootNodes.length]);
  assert.deepEqual(Array.from(chair.computeWorldMatrix(true).m),fixed);
  visual.talk(false);update();assert.ok(groups[0].isPlaying);assert.ok(Math.abs(head.rotationQuaternion.toEulerAngles().y)<.03);
  // Baltan's sparring: his eyes follow the bout without the teaching gesture, also after a talk ends; then he lets go.
  visual.watch(ref);update();assert.ok(groups[0].isPlaying);assert.ok(Math.abs(head.rotationQuaternion.toEulerAngles().y)>.5);
  visual.talk(true,ref);visual.talk(false);update();assert.ok(Math.abs(head.rotationQuaternion.toEulerAngles().y)>.5);
  visual.watch(null);update();assert.ok(Math.abs(head.rotationQuaternion.toEulerAngles().y)<.03);
  visual.dispose();assert.equal(scene.animationGroups.length,0);
 }finally{scene.dispose();engine.dispose();}
});

// User 2026-12-23: "촌장 기본 자세가 너무 엉거주춤함. 팔짱 끼고 방어적인 자세였으면 좋겠음."
test('the chief stands with his arms crossed all through his standing clip, and a walk has his arms back',async()=>{
 const {createStance,STANCES}=await import('../src/v03/villager-stance.js'),{createCinematicPoseSampler}=await import('../src/cinematic-pose-sampler.js'),{CAST_MODELS,CAST_PROFILES}=await import('../src/v03/cast-models.js');
 const profile=CAST_PROFILES.chief;assert.equal(profile.stance,'crossed');assert.deepEqual([profile.fidgetChance,...profile.talk],[0,'Idle_Stand'],'nothing takes his arms apart while he stands or talks');
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 try{
  const entry=CAST_ENTRIES.find(row=>row.assetId===CAST_MODELS.chief),c=await geometryOnly(scene,modelFile(entry.runtime.model));c.addAllToScene();const actor=new TransformNode('chief',scene);actor.rotationQuaternion=new Quaternion();for(const node of c.rootNodes)node.parent=actor;for(const group of c.animationGroups)group.stop();
  const sampler=createCinematicPoseSampler({actor,asset:c,config:{}}),stance=createStance(actor,c.transformNodes,STANCES.crossed),node=name=>c.transformNodes.find(n=>n.name==='mixamorig:'+name),at=name=>{const n=node(name);n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
  const clip=c.animationGroups.find(group=>group.name==='Idle_Stand'),seconds=(clip.to-clip.from)/60,gap=(a,b,p,q)=>{let best=9;for(let i=0;i<=20;i++)for(let j=0;j<=20;j++)best=Math.min(best,Vector3.Distance(Vector3.Lerp(a,b,i/20),Vector3.Lerp(p,q,j/20)));return best;};
  for(let k=0;k<12;k++){
   sampler.sample([{clipId:'Idle_Stand',time:seconds*k/12,weight:1}],0,false);actor.computeWorldMatrix(true);const free=node('LeftArm').rotationQuaternion.clone();stance.apply(0);assert.ok(free.equals(node('LeftArm').rotationQuaternion));stance.apply(1);
   const [ls,le,lw,lf,rs,re,rw]=['LeftArm','LeftForeArm','LeftHand','LeftHandMiddle1','RightArm','RightForeArm','RightHand'].map(at),chest=at('Spine2');
   assert.ok(lf.x<rs.x+.14&&lw.x<chest.x,'his left hand on his right arm: '+lf.x.toFixed(2));assert.ok(rw.x>chest.x-.03,'his right hand under the left one: '+rw.x.toFixed(2));
   assert.ok(gap(le,lw,re,rw)>.045,'forearm in forearm: '+gap(le,lw,re,rw).toFixed(3));for(const w of [lw,rw])assert.ok(w.z-chest.z>.13&&w.y<chest.y&&w.y>chest.y-.22,'before the chest: '+(w.z-chest.z).toFixed(2)+' '+(w.y-chest.y).toFixed(2));
   for(const [s,e] of [[ls,le],[rs,re]])assert.ok(e.y<s.y-.08,'elbows down');
  }
 }finally{scene.dispose();engine.dispose();}
});
