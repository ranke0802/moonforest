import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Quaternion,Scene,StandardMaterial,TransformNode,Vector3,VertexBuffer} from '@babylonjs/core';
import {readMapContainer} from '../src/map-container.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {ASSET_CATALOG} from '../src/asset-catalog.js';
import {NPCS,DIALOGUES} from '../src/v03/data/chapter1.js';
import {createSeatedInstructor} from '../src/v03/seated-instructor.js';
import {INSTRUCTOR_MODEL,INSTRUCTOR_OLD} from '../src/v03/seated-instructor-asset.js';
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

// One accessor as the numbers a loader sees: sparse rows laid over the stored ones.
function values(model,index){
 const a=model.accessors[index],width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],kind={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
 const part=(viewIndex,offset,count,size,Kind)=>{const v=model.bufferViews[viewIndex],b=read('content/'+model.buffers[v.buffer].uri),bytes=size*Kind.BYTES_PER_ELEMENT,stride=v.byteStride??bytes,out=Buffer.alloc(count*bytes);for(let i=0;i<count;i++)b.copy(out,i*bytes,(v.byteOffset??0)+offset+i*stride,(v.byteOffset??0)+offset+i*stride+bytes);return new Kind(out.buffer.slice(out.byteOffset,out.byteOffset+out.length));};
 const base=part(a.bufferView,a.byteOffset??0,a.count,width,kind[a.componentType]),s=a.sparse;
 if(s){const rows=part(s.indices.bufferView,s.indices.byteOffset??0,s.count,1,kind[s.indices.componentType]),v=part(s.values.bufferView,s.values.byteOffset??0,s.count,width,kind[a.componentType]);rows.forEach((row,i)=>{for(let k=0;k<width;k++)base[row*width+k]=v[i*width+k];});}
 return base;
}
const joined=model=>{// every corner of the first mesh, triangle by triangle: its place and what holds it
 const names=model.skins[0].joints.map(i=>model.nodes[i].name.replace('mixamorig:','')),out=[];
 for(const p of model.meshes[0].primitives){const at=p.attributes,P=values(model,at.POSITION),J=values(model,at.JOINTS_0),W=values(model,at.WEIGHTS_0);for(const i of values(model,p.indices))out.push({x:P[i*3],y:P[i*3+1],z:P[i*3+2],on:name=>{let w=0;for(let k=0;k<4;k++)if(name.test(names[J[i*4+k]]))w+=W[i*4+k];return w;}});}
 return out;
};
const clips=model=>model.animations.map(a=>[a.name,a.channels.map(c=>[c.target,a.samplers[c.sampler].interpolation??'LINEAR',Buffer.from(values(model,a.samplers[c.sampler].input).buffer).toString('base64'),Buffer.from(values(model,a.samplers[c.sampler].output).buffer).toString('base64')])]);
const R2=json('npc-v03-resident-face-rig-r2.json').assets,SMITH=ASSET_CATALOG.entries.find(entry=>entry.assetId==='moonforest-resident2-blacksmith');

// r3 (user 2026-12-24): the auto-rig had given the sheet villagers' shins to their thighs and hips; and four faces drawn anew.
test('r3 of the cast: legs on their own bones, heads as r2 left them, clips, bones and body pictures untouched',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  let seen=0;
  for(const source of [...CAST_ENTRIES,SMITH]){
   const variant=withResidentFaceRig(source);assert.notEqual(variant,source,source.assetId);assert.ok(variant.version.endsWith('-face-r3'));
   if(source.assetId==='moonforest-tripo-youth'){seen++;continue;} // his head is new: the test after this one
   const role=source.assetId.replace('moonforest-tripo-',''),before=modelFile(R2[source.assetId]?.model.replace('./','assets/')??source.runtime.model),out=modelFile(variant.runtime.model);
   const row=json(variant.runtime.manifest.replace('assets/','')).assets[variant.assetId];
   assert.equal(row.model.replace('./','assets/'),variant.runtime.model);
   assert.deepEqual([...row.resources].sort(),[...out.images,...out.buffers].map(r=>'./content/'+r.uri).sort(),'the manifest names what the model asks for');
   // The herbalist's neck is shorter (the test below): her Head joint and what it carries moved; all else is as it was.
   const neck=role==='herbalist',still=nodes=>nodes.map(n=>neck&&n.name==='mixamorig:Head'?{...n,translation:null}:n);
   assert.deepEqual(still(out.nodes),still(before.nodes));assert.deepEqual(out.skins[0].joints,before.skins[0].joints);if(!neck)assert.deepEqual(values(out,out.skins[0].inverseBindMatrices),values(before,before.skins[0].inverseBindMatrices));assert.deepEqual(clips(out),clips(before));
   const face=['merchant','farmer','moonforest-resident2-blacksmith'].includes(role);
   assert.equal(out.meshes[0].primitives.length,face?2:1,role+': a face of its own only where the user chose the new one');
   // The innkeeper's body picture lost the skin-coloured specks on her locks; everybody else keeps the file that was there.
   if(role!=='farmer')assert.deepEqual(out.images[0],before.images[0]);assert.equal(out.images.length,face?2:1);
   const sort=(p,q)=>p.x-q.x||p.y-q.y||p.z-q.z,A=joined(before),B=joined(out);assert.equal(A.length,B.length,'no triangle more or less');
   if(!face)A.forEach((p,i)=>assert.ok(neck&&p.y>1.40||p.x===B[i].x&&p.y===B[i].y&&p.z===B[i].z,role+' keeps its shape'));
   // Heads and arms: held as r2 held them.
   const upper=list=>list.filter(p=>p.y>1.1&&p.y<(neck?1.4:1.45)).sort(sort);const U=upper(A),V=upper(B);assert.equal(U.length,V.length);
   U.forEach((p,i)=>{if(i%7)return;for(const bone of [/^Head$/,/Arm$/,/^Spine/])assert.ok(Math.abs(p.on(bone)-V[i].on(bone))<1e-5,role+' '+bone);});
   const chin=list=>{const h=list.filter((p,i)=>neck?A[i].y>1.6:p.y>1.56);return h.reduce((s,p)=>s+p.on(/^Head$/),0)/h.length;};assert.ok(Math.abs(chin(A)-chin(B))<.002,'the head is held as before');
   // The shins: under the knee and over the boot (.52 and .16 m of 1.85).
   if(role!=='moonforest-resident2-blacksmith'){
    const skirt=['herbalist','elder-woman','farmer'].includes(role),shin=(list,bone)=>{const s=list.filter(p=>p.y>.2&&p.y<.3&&Math.abs(p.x)<.3&&(!skirt||Math.hypot(Math.abs(p.x)-.12,p.z-.03)<.085));return s.reduce((n,p)=>n+p.on(bone),0)/s.length;};
    if(skirt){assert.ok(shin(B,/(Left|Right)(Leg|Foot)$/)>shin(A,/(Left|Right)(Leg|Foot)$/),role);const cloth=list=>list.filter(p=>p.y>.71&&p.y<1.1).sort(sort),C=cloth(A),D=cloth(B);assert.equal(C.length,D.length);C.forEach((p,i)=>{if(i%5===0)assert.ok(Math.abs(p.on(/Hips|UpLeg/)-D[i].on(/Hips|UpLeg/))<1e-5,role+': skirt and apron hang as they did');});
     // Out from the legs a hem is cloth: no corner of it goes with a boot. (Before: up to a whole one, which tore scraps out of it at every step.)
     if(role!=='farmer')for(const p of B)if(p.y>.24&&p.y<.7&&Math.hypot(Math.abs(p.x)-.12,p.z-.03)>.2)assert.ok(p.on(/(Left|Right)(Leg|Foot|ToeBase|Toe_End)$/)<.05,role+' '+[p.x,p.y,p.z,p.on(/Leg$|Foot$/)]);
    }
    if(!skirt||role==='farmer')assert.ok(shin(B,/(Left|Right)(Leg|Foot)$/)>.8,role+' '+shin(B,/(Left|Right)(Leg|Foot)$/).toFixed(2)+' (was '+shin(A,/(Left|Right)(Leg|Foot)$/).toFixed(2)+')');
   }
   for(const p of out.meshes[0].primitives){const w=values(out,p.attributes.WEIGHTS_0);for(let i=0;i<w.length;i+=4)assert.ok(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-4);}
   // Babylon reads the same numbers.
   const container=await geometryOnly(scene,out),meshes=container.meshes.filter(m=>m.getTotalVertices()>0);assert.equal(meshes.length,face?2:1);
   meshes.forEach((mesh,i)=>{assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.MatricesWeightsKind)),Array.from(values(out,out.meshes[0].primitives[i].attributes.WEIGHTS_0)));assert.ok(mesh.skeleton);});
   container.dispose();seen++;
  }
  assert.equal(seen,6);
 }finally{scene.dispose();engine.dispose();}
});

// 2026-12-24, user: "제나 목 진짜 너무 길어 너무 무서워". The neck is shorter in the model, so that no pose can bring the long one back.
test('the herbalist: her head 6.3 cm lower on her neck, whole, and no clip that could move it back',()=>{
 const id='moonforest-tripo-herbalist',before=modelFile(R2[id].model.replace('./','assets/')),out=modelFile(withResidentFaceRig(CAST_ENTRIES.find(e=>e.assetId===id)).runtime.model),head=m=>m.nodes.find(n=>n.name==='mixamorig:Head').translation;
 assert.ok(Math.abs(Math.hypot(...head(before))-Math.hypot(...head(out))-.063)<1e-4);
 const A=joined(before),B=joined(out),way=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),on=A.map((p,i)=>i).filter(i=>A[i].on(/^Head|headfront/)>.9999&&A[i].y>1.62);assert.ok(on.length>2500);
 for(const i of on)assert.ok(Math.abs(way(A[i],B[i])-.063)<2e-4,'face and hair come down as one piece');
 // A joint that a clip moves would win over the model: these only turn it.
 for(const a of out.animations)for(const c of a.channels)if(/Neck$|Head$/.test(out.nodes[c.target.node].name))assert.equal(c.target.path,'rotation',a.name);
 // Standing as bound, every joint's bind matrix undoes its own place: nothing is pulled out of shape by the move.
 const joints=out.skins[0].joints,parent=new Map(out.nodes.flatMap((n,i)=>(n.children??[]).map(c=>[c,i]))),inv=values(out,out.skins[0].inverseBindMatrices),was=values(before,before.skins[0].inverseBindMatrices);
 joints.forEach((j,k)=>{let under=false;for(let n=j;n!==undefined;n=parent.get(n))if(out.nodes[n].name==='mixamorig:Head')under=true;const d=Math.hypot(inv[k*16+12]-was[k*16+12],inv[k*16+13]-was[k*16+13],inv[k*16+14]-was[k*16+14]);assert.ok(Math.abs(d*Math.hypot(...[0,1,2].map(q=>was[k*16+q]))**-1-(under?.063:0))<2e-3,out.nodes[j].name+' '+d);});
});

// User 2026-12-24: his face was past mending, a new head on the same body: the generated one he chose, whole. A first try with a third of its
// triangles had lost the round of the cheeks ("볼살을 왜캐 깎는거야"): the face is never thinned.
test('Jeffrey: a new head on his own bones; below the scarf the body, its legs and its clips as they were',async()=>{
 const entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId==='moonforest-tripo-youth')),out=modelFile(entry.runtime.model),before=modelFile(R2['moonforest-tripo-youth'].model.replace('./','assets/')),row=json(entry.runtime.manifest.replace('assets/','')).assets[entry.assetId];
 assert.ok(entry.version.endsWith('-head-face-r3'));assert.deepEqual([...row.resources].sort(),[...out.images,...out.buffers].map(r=>'./content/'+r.uri).sort());
 assert.deepEqual(out.nodes,before.nodes);assert.deepEqual(out.skins[0].joints,before.skins[0].joints);assert.deepEqual(clips(out),clips(before));assert.deepEqual(out.images[0],before.images[0]);assert.equal(out.images.length,2);assert.equal(out.meshes[0].primitives.length,2);
 const A=joined(before),B=joined(out);const own=out.accessors[out.meshes[0].primitives[1].indices].count/3;assert.ok(own>20000&&own<22000,'his head keeps its triangles: '+own);
 const front=B.slice(-own*3).filter(p=>p.z>.03&&p.y>1.575&&p.y<1.70);assert.ok(front.length/3>5000,'most of them where the face is: '+front.length/3);
 const sort=(p,q)=>p.x-q.x||p.y-q.y||p.z-q.z,low=list=>list.filter(p=>p.y<1.35).sort(sort),L=low(A),K=low(B);assert.equal(L.length,K.length);L.forEach((p,i)=>assert.ok(p.x===K[i].x&&p.y===K[i].y&&p.z===K[i].z));
 const shin=K.filter(p=>p.y>.2&&p.y<.3&&Math.abs(p.x)<.3);assert.ok(shin.reduce((n,p)=>n+p.on(/(Left|Right)(Leg|Foot)$/),0)/shin.length>.8);
 // The head is one piece with its bone, the neck gives way to the chest inside the scarf, and no cloth goes along with a nod.
 for(const p of B){if(p.y>1.645||p.y>1.58&&p.z>.075)assert.ok(p.on(/^Head$/)>.999,'face, ears and hair are one with the head '+[p.x,p.y,p.z]);if(p.y<1.48&&p.y>1.40)assert.ok(p.on(/^Head/)<.12,'chest '+[p.x,p.y,p.z,p.on(/^Head/)]);}
 const tall=Math.max(...B.map(p=>p.y));assert.ok(tall>1.82&&tall<1.86,'as tall as he was: '+tall);
 const engine=new NullEngine(),scene=new Scene(engine);try{const c=await geometryOnly(scene,out),meshes=c.meshes.filter(m=>m.getTotalVertices()>0);assert.equal(meshes.length,2);for(const mesh of meshes)assert.ok(mesh.skeleton);c.dispose();}finally{scene.dispose();engine.dispose();}
});

test('the seated instructor has two native clips, five joints, a face of his own, a shared body picture and a walkable conversation position',async()=>{
 const config=NPCS.find(n=>n.id==='foster-father');
 assert.equal(config.roam,false);assert.equal(DIALOGUES[config.idle][0].who,'양아버지');
 const nav=mapNavigation({village:true,gameplayV03:true,placements:settlementPlacements('village',villagePlacements())});
 assert.ok(nav.free(config,.6,90));assert.ok(nav.free({x:config.x-1,z:config.z+.7},.34,90));
 const model=modelFile(INSTRUCTOR_MODEL),chief=json('npc-moonforest-tripo-merchant.json').assets['moonforest-tripo-merchant'];
 // Since 2026-12-26 he has a picture of his own (the chief and he looked like one man); as he was, he shared the chief's.
 const before=modelFile(INSTRUCTOR_OLD);assert.ok(chief.resources.includes('./content/'+before.images[0].uri));assert.ok(!chief.resources.includes('./content/'+model.images[0].uri));
 const list=json('v03-seated-instructor-r4.json').assets['sword-instructor'];assert.equal(list.model.replace('./','assets/'),INSTRUCTOR_MODEL);for(const uri of [...model.images,...model.buffers].map(one=>one.uri))assert.ok(list.resources.includes('./content/'+uri));
 assert.deepEqual(model.accessors.map(a=>[a.count,a.type]),before.accessors.map(a=>[a.count,a.type]),'the same net');
 assert.equal(model.skins[0].joints.length,5);assert.equal(model.meshes.reduce((s,m)=>s+m.primitives.length,0),3);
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
  assert.equal(drawn.length,6);
  for(const mesh of drawn)for(const sub of mesh.subMeshes)assert.ok(sub._getDrawWrapper(pass,false)?.effect?.isReady(),mesh.name+' was not prepared before settled');
  const hulls=wrap.meshes.filter(m=>m.metadata?.moonforestOutline);
  assert.equal(hulls.length,3,'body, face and chair all get a silhouette');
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

// 2026-12-25 (user: "병목부분 최적화해줘 지금 전체 적으로 느림"): the pose is the same to the last bit, with a small share of the matrices.
test('the crossed arms are solved on the sampled body without building every ancestor again, bit for bit the same',async t=>{
 const {createStance,STANCES}=await import('../src/v03/villager-stance.js'),{createCinematicPoseSampler}=await import('../src/cinematic-pose-sampler.js'),{CAST_MODELS}=await import('../src/v03/cast-models.js'),{Matrix}=await import('@babylonjs/core');
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;let built=0;const compose=Matrix.ComposeToRef;Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};
 try{
  const entry=CAST_ENTRIES.find(row=>row.assetId===CAST_MODELS.chief),make=async kept=>{const c=await geometryOnly(scene,modelFile(entry.runtime.model));c.addAllToScene();const actor=new TransformNode('chief',scene);actor.rotationQuaternion=new Quaternion();for(const node of c.rootNodes)node.parent=actor;for(const group of c.animationGroups)group.stop();
   return {c,actor,sampler:createCinematicPoseSampler({actor,asset:c,config:{}}),stance:createStance(actor,c.transformNodes,STANCES.crossed,{kept}),built:0};};
  const full=await make(false),kept=await make(true),nodes=full.c.transformNodes.map((node,i)=>[node,kept.c.transformNodes[i]]),clip=full.c.animationGroups.find(group=>group.name==='Idle_Stand'),seconds=(clip.to-clip.from)/60;
  for(let k=0;k<40;k++){
   for(const one of [full,kept]){one.actor.position.set(k*.05,0,-k*.03);one.actor.computeWorldMatrix(true);one.sampler.sample([{clipId:'Idle_Stand',time:seconds*k/40,weight:1}],0,false);const before=built;one.stance.apply(k<30?1:.4,k>20?.1:0);one.built+=built-before;}
   for(const [a,b] of nodes)if(a.rotationQuaternion)assert.ok(a.rotationQuaternion.equals(b.rotationQuaternion),k+' '+a.name);
   // A forced walk over the kept one changes nothing: what it left is what is drawn.
   for(const [a,b] of nodes){const p=b.computeWorldMatrix().clone();assert.ok(p.equals(b.computeWorldMatrix(true)),'left behind: '+b.name);assert.ok(p.equals(a.computeWorldMatrix(true)),b.name);}
  }
  t.diagnostic(`matrices a pose ${Math.round(full.built/40)} -> ${Math.round(kept.built/40)}`);assert.ok(kept.built<full.built*.25);
 }finally{Matrix.ComposeToRef=compose;scene.dispose();engine.dispose();}
});

test('a resident who walks in place is put over his anchor from one branch, not from the whole body twice',async t=>{
 const {createCinematicPoseSampler}=await import('../src/cinematic-pose-sampler.js'),{CAST_MODELS}=await import('../src/v03/cast-models.js'),{Matrix}=await import('@babylonjs/core');
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;let built=0;const compose=Matrix.ComposeToRef;Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};
 try{
  const entry=CAST_ENTRIES.find(row=>row.assetId===CAST_MODELS.chief),c=await geometryOnly(scene,modelFile(entry.runtime.model));c.addAllToScene();const actor=new TransformNode('actor',scene),carrier=new TransformNode('carrier',scene);actor.rotationQuaternion=Quaternion.RotationYawPitchRoll(.7,0,0);actor.position.set(4,1,-3);carrier.parent=actor;for(const node of [...c.meshes,...c.transformNodes])if(!node.parent)node.parent=carrier;for(const group of c.animationGroups)group.stop();
  const hips=c.transformNodes.find(node=>node.name.endsWith('mixamorig:Hips')),here=()=>{for(const node of [actor,carrier,...c.meshes,...c.transformNodes]){node.markAsDirty();node.computeWorldMatrix(true);}return Vector3.TransformCoordinates(hips.getAbsolutePosition(),actor.getWorldMatrix().clone().invert());};
  const anchor=here(),encounter={actor,asset:c,config:{npc:{rootMotion:'in-place'}},npcCarrier:carrier,npcCarrierOrigin:carrier.position.clone(),npcMotionRoot:hips,npcMotionAnchor:anchor},sampler=createCinematicPoseSampler(encounter),count=c.transformNodes.length+c.meshes.length;
  const clip=c.animationGroups.find(group=>group.name==='Casual_Walk')??c.animationGroups[0];
  for(let k=0;k<20;k++){
   const before=built;sampler.sample([{clipId:clip.name,time:k*.07,weight:1}],0,false);const n=built-before;assert.ok(n<count*1.5,`${n} matrices for ${count} nodes`);
   const drawn=c.transformNodes.map(node=>node.computeWorldMatrix().clone()),at=here();assert.ok(Math.hypot(at.x-anchor.x,at.z-anchor.z)<1e-5,`${k}: ${Math.hypot(at.x-anchor.x,at.z-anchor.z)}`);c.transformNodes.forEach((node,i)=>assert.ok(drawn[i].equals(node.computeWorldMatrix(true)),node.name));
  }
 }finally{Matrix.ComposeToRef=compose;scene.dispose();engine.dispose();}
});

test('when his new model does not come the instructor sits there as he was; once he is gone nothing more is asked for',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),warn=console.warn;console.warn=()=>{};
 try{
  const asked=[];createSeatedInstructor(scene,async(_scene,url)=>{asked.push(url.pathname);throw new Error('offline');},'https://example.invalid/');await new Promise(resolve=>setTimeout(resolve,5));
  assert.deepEqual(asked,['/'+INSTRUCTOR_MODEL,'/'+INSTRUCTOR_OLD]);
  asked.length=0;let fail;const gone=createSeatedInstructor(scene,(_scene,url)=>{asked.push(url.pathname);return new Promise((_,reject)=>{fail=reject;});},'https://example.invalid/');gone.dispose();fail(new Error('gone'));await new Promise(resolve=>setTimeout(resolve,5));
  assert.deepEqual(asked,['/'+INSTRUCTOR_MODEL]);
 }finally{console.warn=warn;scene.dispose();engine.dispose();}
});
