// The apprentice's upper arms (user 2026-12-25: "엘레나의 팔(상완)이 비정상적으로 얇음. 복장 고려하여 자연스럽게 개선"): in every frame of every clip an arm's breadth of sleeve, a cape that lies
// over it, and nothing else of her touched (src/v03/cape-drape.js, scripts/cast-rig/elena-arm/).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {MeshoptDecoder} from 'meshoptimizer';
import {readGlb} from '../scripts/cast-rig/hero-way.mjs';
import {DIRECT_CAST,createDirectCastWorld,newArms} from '../src/v03/cast-direct.js';
import {bareCast} from './helpers/cast-rig.js';
import {PARTS,createSleeveMeter,marked} from './helpers/elena-sleeves.js';

await MeshoptDecoder.ready;
const {url,sleeves}=DIRECT_CAST['apprentice-elena'].head2,FPS=30;
async function stand(t,on){
 globalThis.moonforestElenaArms=on;t.after(()=>{delete globalThis.moonforestElenaArms;});
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',-Math.PI/2,1.3,4,new Vector3(0,1,0),scene);
 const world=createDirectCastWorld({scene,lighting:null,shadows:null},DIRECT_CAST['apprentice-elena'],bareCast),record=await world.add('elena');record.living?.lead?.();record.cloth.lead();
 const root=record.encounter.actor,asset=record.encounter.asset,body=asset.meshes.find(m=>m.skeleton&&/primitive1/.test(m.name)),clips=record.entry.geometry.clipDurations;
 // The clip as it is played, a few frames before its beginning first, so that the cloth is on its way.
 const play=(clip,look)=>{const long=clips[clip],n=Math.round(long*FPS);for(let k=-6;k<=n;k++){record.sampler.sample([{clipId:clip,time:k===n?long-1e-4:((k/FPS)%long+long)%long,weight:1}],0);root.computeWorldMatrix(true);record.cloth.update(1/FPS);if(k>=0){root.computeWorldMatrix(true);for(const node of root.getDescendants(false))node.computeWorldMatrix?.(true);look(k);}}};
 return {record,asset,body,clips,play,size:root.absoluteScaling.y,meter:createSleeveMeter(body,asset.transformNodes)};
}

test('only the upper sleeves and the cape are another: face, hair, hands, body, skirt, bag and pictures are the approved ones to the last bit',()=>{
 const O=readGlb(readFileSync(url)),N=readGlb(readFileSync(sleeves)),part=(D,word)=>D.gltf.meshes.flatMap(m=>m.primitives).find(p=>D.gltf.materials[p.material].name.endsWith(word)),same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const head=[part(O,'-head'),part(N,'-head')];for(const key of Object.keys(head[0].attributes))assert.ok(same(O.accessor(head[0].attributes[key]),N.accessor(head[1].attributes[key])),'the head: '+key);assert.ok(same(O.accessor(head[0].indices),N.accessor(head[1].indices)));
 assert.equal(O.gltf.images.length,N.gltf.images.length);O.gltf.images.forEach((image,i)=>assert.ok(Buffer.from(O.packed(image.bufferView).data).equals(Buffer.from(N.packed(N.gltf.images[i].bufferView).data)),'a picture'));
 const names=D=>D.gltf.skins[0].joints.map(i=>D.gltf.nodes[i].name),was=names(O),now=names(N);assert.deepEqual(now.slice(0,was.length),was);assert.ok(now.slice(was.length).every(name=>/^(sleeve_u\d|drape_)/.test(name)));assert.deepEqual(N.gltf.animations.map(a=>a.name),O.gltf.animations.map(a=>a.name));
 const a=part(O,'-body'),b=part(N,'-body'),A={},B={};for(const key of Object.keys(a.attributes)){A[key]=O.accessor(a.attributes[key]);B[key]=N.accessor(b.attributes[key]);}
 const n=PARTS.corners;assert.equal(A.POSITION.length/3,n);assert.equal(B.POSITION.length/3,n);const free=marked([...PARTS.sleeveL,...PARTS.sleeveR],n),cape=marked(PARTS.cape,n),wide=A.NORMAL.length/n;let changed=0;
 // The shade that was painted on her side under the cape (44 corners, 42 triangles; user 2026-12-25/26, seen once the arm is up): those triangles hang on corners the cape
 // no longer uses, which stand to the last bit where the old ones do and look at plain cloth. The old corners are as they were.
 const I=O.accessor(a.indices),K=N.accessor(b.indices),key=(D,i)=>[D.POSITION[i*3],D.POSITION[i*3+1],D.POSITION[i*3+2]].join(),stood=new Map(),used=new Uint8Array(n),covers=new Uint8Array(n);for(const i of I)if(!free[i])stood.set(key(A,i),i);for(const i of K)used[i]=1;
 let shaded=0;for(let t=0;t<K.length;t+=3){const v=[K[t],K[t+1],K[t+2]];if(!v.every(i=>B.TEXCOORD_0[i*2]===B.TEXCOORD_0[v[0]*2]&&B.TEXCOORD_0[i*2+1]===B.TEXCOORD_0[v[0]*2+1]&&(A.TEXCOORD_0[i*2]!==B.TEXCOORD_0[i*2]||A.TEXCOORD_0[i*2+1]!==B.TEXCOORD_0[i*2+1])))continue;
  if(v.some(i=>!stood.has(key(B,i))))continue;shaded++;for(const i of v){const was=stood.get(key(B,i));covers[i]=1;for(let k=0;k<3;k++)assert.ok(Math.abs(B.NORMAL[i*wide+k]-A.NORMAL[was*wide+k])<=2,'its light');for(let k=0;k<4;k++){const w=B.WEIGHTS_0[i*4+k];if(w)assert.ok([0,1,2,3].some(q=>A.JOINTS_0[was*4+q]===B.JOINTS_0[i*4+k]&&Math.abs(A.WEIGHTS_0[was*4+q]-w)<=2),'its joints');}assert.ok(Math.abs(B.POSITION[i*3])<.125&&B.POSITION[i*3+1]>1.07&&B.POSITION[i*3+1]<1.21);}}
 assert.ok(shaded>30&&shaded<=42,'shaded: '+shaded);
 for(let i=0;i<n;i++){
  let other=false;for(const [key,w] of [['POSITION',3],['NORMAL',wide],['TEXCOORD_0',2],['WEIGHTS_0',4]])for(let k=0;k<w;k++)if(A[key][i*w+k]!==B[key][i*w+k])other=true;for(let k=0;k<4;k++)if(A.WEIGHTS_0[i*4+k]&&A.JOINTS_0[i*4+k]!==B.JOINTS_0[i*4+k])other=true;
  if(!other)continue;changed++;if(free[i]||covers[i]||!used[i])continue;
  assert.ok(cape[i],'corner '+i+' is neither sleeve nor cape');const y=A.POSITION[i*3+1];assert.ok(y>1.09&&y<1.34,'corner '+i+' is not of the cape');for(let k=0;k<4;k++)if(A.WEIGHTS_0[i*4+k])assert.match(was[A.JOINTS_0[i*4+k]],/Spine|Shoulder|Arm$|cloth_cape|cloth_hood|Neck/);
  for(let k=0;k<2;k++)assert.equal(A.TEXCOORD_0[i*2+k],B.TEXCOORD_0[i*2+k]);
 }
 assert.ok(changed>1000&&changed<1700,'changed: '+changed);assert.ok(N.gltf.accessors[b.indices].count<=O.gltf.accessors[a.indices].count,'no more triangles');assert.ok(statSync(sleeves).size-statSync(url).size<80e3);
});

test('an arm\'s breadth in every frame of every clip, and the cape over it',async t=>{
 const e=await stand(t,true);assert.equal(newArms(),true);assert.ok(e.record.cloth.drape);assert.equal(e.record.cloth.arms,null);const clips=Object.keys(e.clips);assert.ok(clips.length>=15);let sum=0,seen=0;
 for(const clip of clips)e.play(clip,k=>{
  e.meter.pose();for(const side of ['L','R']){const [wide,at]=e.meter.girth(side);assert.ok(wide>7.5,`${clip} ${(k/FPS).toFixed(2)} ${side}: ${wide.toFixed(2)} cm, ${at} cm down`);}
  if(k%10)return;const [mean]=e.meter.pokes();sum+=mean;seen++;
 });
 assert.ok(sum/seen<1.6,'sleeve and body before the cape: '+(sum/seen).toFixed(2)+' cm2');
});

test('?elenaarm=old: the body as it was, with the cape\'s own two joints a side',async t=>{
 const e=await stand(t,false);assert.equal(e.record.cloth.drape,null);assert.ok(e.record.cloth.arms);e.play('mage_soell_cast_3',k=>{if(k===74){e.meter.pose();assert.ok(e.meter.girth('R')[0]<4);}});
});

test('put back to rest the cape lies as it was made, and nothing is made while she moves',async t=>{
 const e=await stand(t,true),drape=e.record.cloth.drape,joints=drape.arms.flatMap(o=>[...o.sleeve,...o.cloth]);assert.equal(joints.length,50);
 e.play('mage_soell_cast_2',()=>{});for(const j of joints){assert.ok(Number.isFinite(j.node.position.x+j.node.rotationQuaternion.w));}
 const kept=joints.map(j=>[j.node.position,j.node.rotationQuaternion]);drape.update();joints.forEach((j,i)=>{assert.equal(j.node.position,kept[i][0]);assert.equal(j.node.rotationQuaternion,kept[i][1]);});
 drape.rest();for(const j of joints){assert.ok(j.node.rotationQuaternion.equals(j.turn));if(/^drape/.test(j.node.name))assert.ok(j.node.position.equals(j.place));}
});
