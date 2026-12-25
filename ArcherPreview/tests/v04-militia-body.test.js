import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';
import {CAST_MODELS} from '../src/v03/cast-models.js';
import {FIGHTERS} from '../src/v03/data/militia.js';
import {bareModel} from '../scripts/pack-militia-rig.mjs';
import {createMilitiaBody,numbersRig} from '../src/v03/militia/militia-body.js';
import {WEAPONS,buildShape,createArms,wrapJoint} from '../src/v03/militia/militia-arms.js';
import {readStrokes} from '../src/v03/party/party-strokes.js';

const file=path=>readFileSync(new URL(path,import.meta.url)),json=path=>JSON.parse(file(path));
const drill=()=>({rig:numbersRig(json('../src/v03/data/militia-rig.json')),strokes:readStrokes(json('../src/v03/data/party-strokes.json'))});
const KEY={'guard-1':null,'guard-2':null,youth:'youth',chief:'chief',innkeeper:'innkeeper',smith:'smith',halian:null};
async function villager(scene,id){
 if(!KEY[id])return bareModel(scene,new URL(`../src/v03/models/${id==='halian'?'halian':'village-guard'}.glb`,import.meta.url));
 const entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId===CAST_MODELS[KEY[id]])??{assetId:CAST_MODELS[KEY[id]],runtime:{model:json(`../public/assets/npc-${CAST_MODELS[KEY[id]]}.json`).assets[CAST_MODELS[KEY[id]]].model.replace('./','assets/')}}),g=json('../public/'+entry.runtime.model);
 for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+file('../public/assets/content/'+b.uri).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const key of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[key];return readMapContainer(scene,g,'file:///',{skipMaterials:true});
}
async function stage(id){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const asset=await villager(scene,id),root=new TransformNode('root',scene);root.rotationQuaternion=new Quaternion();
 for(const group of asset.animationGroups)group.stop();for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=root;return {engine,scene,asset,root};
}
// How far a point is from the line of a weapon (its grip along its axis).
function line(root,body,spec){
 const seat=body.seats.hand(spec);seat.node.computeWorldMatrix(true);const m=seat.node.getWorldMatrix(),at=v=>Vector3.TransformCoordinates(v,m),grip=Vector3.FromArray(spec.grip).scale(seat.size).applyRotationQuaternion(seat.turn).add(seat.place),tip=Vector3.FromArray(spec.axis).applyRotationQuaternion(seat.turn);
 const a=at(grip),dir=at(grip.add(tip.scale(seat.size))).subtract(a).normalize();return {grip:a,dir,off:p=>{const v=p.subtract(a);return Math.sqrt(Math.max(0,v.lengthSquared()-Vector3.Dot(v,dir)**2));}};
}
const RESULT={};
for(const id of Object.keys(FIGHTERS))test(id+': both fists hold the shaft in the guard and in every cut, and it stays out of the body',async()=>{
 const {engine,scene,asset,root}=await stage(id),row=FIGHTERS[id],spec=WEAPONS[row.weapon],d=drill();let body;
 try{
  body=createMilitiaBody({drill:d,root,asset,height:1.75});const what={pose:null,stroke:null,at:0,arms:true,speed:0,yaw:0,reach:null},node=name=>body.rig.joint(name).node,world=name=>{const n=node(name);n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
  const fist=side=>{const p=new Vector3();let n=0;for(const f of ['Index','Middle','Ring'])for(const k of [1,2,3]){p.addInPlace(world(side+'Hand'+f+k));n++;}return p.scaleInPlace(1/n);};
  let right=0,left=[],near=9,part='',tipLow=9;
  // The clip under it, as the game samples it each frame: here he stands as he was made.
  const stood=body.rig.joints.map(j=>[j.node,j.node.rotationQuaternion.clone(),j.node.position.clone()]),clip=()=>{for(const [n,q,p] of stood){n.rotationQuaternion.copyFrom(q);n.position.copyFrom(p);}};
  const look=(stroke,at)=>{clip();what.stroke=stroke;what.at=at;body.draw(what,1);const w=line(root,body,spec);right=Math.max(right,w.off(fist('Right')));left.push(w.off(fist('Left')));
   // The shaft beyond the fists, from its foot to its point, against the bones of trunk, head and thighs.
   const foot=spec.shape?-.22:row.weapon==='hammer'?-.2:-.2;
   for(let k=foot;k<=spec.reach;k+=.05){if(Math.abs(k)<.12)continue;const p=w.grip.add(w.dir.scale(k));tipLow=Math.min(tipLow,p.y);for(const [a,b,r] of [['Hips','Spine2',.11],['Spine2','Neck',.09],['Neck','Head',.07],['LeftUpLeg','LeftLeg',.07],['RightUpLeg','RightLeg',.07]]){const A=world(a),B=world(b),v=B.subtract(A),t=Math.max(0,Math.min(1,Vector3.Dot(p.subtract(A),v)/v.lengthSquared())),gap=Vector3.Distance(p,A.add(v.scale(t)))-r;if(gap<near){near=gap;part=`${a} ${(stroke?.id??'guard')}@${at.toFixed(2)} k${k.toFixed(2)}`;}}}};
  for(let i=0;i<8;i++)look(null,0);for(const cut of new Set(row.cuts)){const s=d.strokes.clips[cut];for(let i=1;i<=14;i++)look(s,s.seconds*i/15);}
  left.sort((a,b)=>a-b);RESULT[id]={right:+right.toFixed(3),left:+left[left.length*.8|0].toFixed(3),near:+near.toFixed(3),part,tipLow:+tipLow.toFixed(2)};if(process.env.SHOW)console.log(id,JSON.stringify(RESULT[id]));
  assert.ok(right<.05,'right fist '+right);assert.ok(left[left.length*.8|0]<.11,'left fist '+left[left.length*.8|0]);assert.ok(near>-.02,'body '+near+' '+part);
  // Down on a knee: lower than he stands, and on the ground.
  what.pose='down';what.stroke=null;for(let i=0;i<10;i++){clip();root.position.y=0;body.draw(what,.2);}const knee=world('LeftLeg'),head=world('Head');assert.ok(body.raise<-.2&&body.raise>-.7,'raise '+body.raise);assert.ok(Math.abs(knee.y)<.16,'knee '+knee.y);assert.ok(head.y<1.35&&head.y>.8,'head '+head.y);
  // And given back: once nothing is asked for, the clip has the body again.
  what.pose=null;what.arms=false;for(let i=0;i<4;i++){clip();body.draw(what,.2);}assert.ok(body.done);
 }finally{asset.dispose?.();scene.dispose();engine.dispose();}
});
test('linen round a head and a forearm lies on what is there, and goes with its paint',async()=>{
 const {engine,scene,asset,root}=await stage('chief');try{
  const body=createMilitiaBody({drill:drill(),root,asset,height:1.75}),before=[scene.meshes.length,scene.materials.length,scene.geometries.length];
  for(const [joint,from,to,most] of [['Head',.15,.2,.2],['LeftForeArm',.15,.215,.12]]){const row=body.rig.joint(joint),band=wrapJoint(scene,asset,row.node,{from,to,unit:row.scale||1});assert.ok(band,joint);const p=band.mesh.getVerticesData('position');let r=0,least=9;for(let i=0;i<p.length;i+=3){const d=Math.hypot(p[i],p[i+2]);r=Math.max(r,d);least=Math.min(least,d);}if(process.env.SHOW)console.log(joint,r,least);assert.ok(r<most&&least>.02,joint+' '+least+'..'+r);band.dispose();}
  assert.deepEqual([scene.meshes.length,scene.materials.length,scene.geometries.length],before);
 }finally{scene.dispose();engine.dispose();}
});
test('arms made and let go four times leave nothing behind; the weapon outlives the body that held it',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onDisposeObservable.observers.length];
 // The models of the game are stood in for by a shape: no network here.
 const load=(s,url)=>Promise.resolve(buildShape(s,'stand-in-'+url.href.split('/').pop(),[]).meshes[0]?buildStand(s):null);const buildStand=s=>{const shape=buildShape(s,'stand-in',[]);return {...shape,transformNodes:[],rootNodes:[shape.mesh]};};
 try{
  const start=count();let after=null;
  for(let round=0;round<4;round++){
   const arms=createArms({scene,wanted:['spear','chief-spear','fork'],load,prepare:false,heightAt:()=>1});assert.ok(await arms.ready);const spear=arms.get('spear');assert.equal(spear.where,'rack');assert.ok(spear.node.position.y>1&&spear.node.position.y<2);
   // Whoever has it is put away under the ground for a told picture: it goes with him, and comes back with him (one of the rack stays).
   const owner=new TransformNode('owner',scene);spear.put('back',{node:owner,turn:new Quaternion(),place:new Vector3(0,1.4,0),size:1},{cut:true});spear.gone();assert.equal(spear.node.isEnabled(false),true);owner.position.y=-60;spear.gone();assert.equal(spear.node.isEnabled(false),false);arms.get('fork').gone();assert.equal(arms.get('fork').node.isEnabled(false),true);owner.position.y=0;spear.gone();assert.equal(spear.node.isEnabled(false),true);owner.dispose();
   const hand=new TransformNode('hand',scene);hand.position.set(3,2,1);spear.put('hand',{node:hand,turn:new Quaternion(),place:new Vector3(0,.1,0),size:1});assert.ok(spear.moving);for(let i=0;i<20;i++)spear.step(.03);assert.ok(Vector3.Distance(spear.node.position,new Vector3(3,2.1,1))<1e-6);
   hand.dispose();spear.step(.1);assert.ok(!spear.node.isDisposed(),'not on the joints of a body');arms.store('spear',{cut:true});assert.equal(spear.where,'rack');arms.dispose();arms.dispose();after??=count();assert.deepEqual(count(),after,'round '+round);
  }
  assert.deepEqual(after.slice(0,1),start.slice(0,1));assert.equal(after[4],start[4]);
 }finally{scene.dispose();engine.dispose();}
});
test('two guards, one picture: the later one refers to the first one’s upload, and the last one lets it go',async()=>{
 let refs=0,id=0;const texture=(internal={n:++id})=>({internal,live:true,getInternalTexture(){return this.live?this.internal:null;},clone(){refs++;return texture(this.internal);},dispose(){if(this.live){this.live=false;refs--;}}});
 const load=async()=>{const t=texture();refs++;const owned=[t],material={albedoTexture:t};return {meshes:[{material}],own(m){for(const x of m.getActiveTextures?.()??[])owned.push(x);},dispose(){for(const x of owned)x.dispose();}};},{loadSharedPaint}=await import('../src/v03/shared-paint.js'),scene={},url=new URL('file:///guard.glb');
 const a=await loadSharedPaint(scene,url,{},load),b=await loadSharedPaint(scene,url,{},load);assert.equal(a.meshes[0].material.albedoTexture.internal,b.meshes[0].material.albedoTexture.internal);assert.equal(refs,2);
 a.dispose();const c=await loadSharedPaint(scene,url,{},load);assert.equal(c.meshes[0].material.albedoTexture.internal,b.meshes[0].material.albedoTexture.internal);b.dispose();c.dispose();assert.equal(refs,0);
 const d=await loadSharedPaint(scene,url,{},load);assert.ok(d.meshes[0].material.albedoTexture.live);d.dispose();assert.equal(refs,0);
});

// 2026-12-25 (user: "병목부분 최적화해줘 … 품질도 중요해"): with the militia beside her a frame built three times the matrices of 0.3. The clip under a
// fighter's own pose is only marked now, not built and thrown away; what is drawn is the same to the last bit.
test('a fighter is drawn the same whether the clip under him was built or only marked, with fewer matrices',async t=>{
 const {createCinematicPoseSampler}=await import('../src/cinematic-pose-sampler.js'),{Matrix}=await import('@babylonjs/core');
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);let built=0;const compose=Matrix.ComposeToRef;Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};
 try{
  const make=async build=>{const asset=await villager(scene,'smith'),root=new TransformNode('root',scene),carrier=new TransformNode('carrier',scene);root.rotationQuaternion=new Quaternion();carrier.parent=root;for(const group of asset.animationGroups)group.stop();for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=carrier;
   const hips=asset.transformNodes.find(node=>node.name.endsWith('mixamorig:Hips'));for(const node of [root,carrier,...asset.meshes,...asset.transformNodes])node.computeWorldMatrix(true);const anchor=Vector3.TransformCoordinates(hips.getAbsolutePosition(),root.getWorldMatrix().clone().invert());
   const sampler=createCinematicPoseSampler({actor:root,asset,config:{npc:{rootMotion:'in-place'}},npcCarrier:carrier,npcCarrierOrigin:carrier.position.clone(),npcMotionRoot:hips,npcMotionAnchor:anchor}),body=createMilitiaBody({drill:drill(),root,asset,height:1.75});body.draw({pose:null,stroke:null,at:0,arms:false,speed:0,yaw:0,reach:null},0);
   return {asset,root,sampler,body,build,built:0};};
  const seed=Math.random;Math.random=()=>.5;let full,lazy;try{full=await make(true);lazy=await make(false);}finally{Math.random=seed;}
  const cut=drill().strokes.clips[FIGHTERS.smith.cuts[0]],nodes=[...full.asset.transformNodes,...full.asset.meshes].map((node,i)=>[node,[...lazy.asset.transformNodes,...lazy.asset.meshes][i]]),clips=full.asset.animationGroups.map(g=>g.name),walk=clips.includes('Casual_Walk')?'Casual_Walk':clips[0],stand=clips.includes('Idle_Stand')?'Idle_Stand':clips[0];
  for(let k=0;k<160;k++){
   const what={pose:k>=120&&k<145?'down':null,stroke:k>=60&&k<100?cut:null,at:(k-60)/40*cut.seconds,arms:k<150,speed:k<50?3:0,yaw:k*.02,reach:null};
   for(const one of [full,lazy]){one.root.position.set(k*.04,0,k*.02);Quaternion.RotationYawPitchRollToRef(k*.02,0,0,one.root.rotationQuaternion);const before=built;one.sampler.sample([{clipId:k<50?walk:stand,time:k/60,weight:1}],0,false,one.build);one.body.draw(what,1/60);one.built+=built-before;}
   scene.render();for(const one of [full,lazy]){const before=built;for(const node of [...one.asset.transformNodes,...one.asset.meshes])node.computeWorldMatrix();one.built+=built-before;}
   for(const [a,b] of nodes)assert.ok(a.getWorldMatrix().equals(b.getWorldMatrix()),k+' '+a.name);
   for(let s=0;s<full.asset.skeletons.length;s++){const a=full.asset.skeletons[s],b=lazy.asset.skeletons[s];a.prepare(true);b.prepare(true);assert.deepEqual(a.getTransformMatrices(null),b.getTransformMatrices(null));}
  }
  t.diagnostic(`matrices a frame ${Math.round(full.built/160)} -> ${Math.round(lazy.built/160)}`);assert.ok(lazy.built<full.built);
 }finally{Matrix.ComposeToRef=compose;scene.dispose();engine.dispose();}
});
