// The chief and Baltan with heads of their own, the smith with the one he had (user 2026-12-28: "각 안나오면 원화 기준으로 새로 머리만 만들어", "Npc(밀로나) 기준으로 가자", "얼굴 부분에만 폴리곤 집중할 수 있나?",
// "최적화 고려해서 지금 우리 만들고 있는거야?"): the generated heads on the bodies, bones and clips they had. Milona's: v04-innkeeper-head.test.js.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,statSync} from 'node:fs';import {fileURLToPath} from 'node:url';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';import {MeshoptDecoder} from 'meshoptimizer';import {readGlb} from '../scripts/cast-rig/hero-way.mjs';
import {DIRECT_CAST,MEN_LOOK,castSpec,createDirectCastWorld} from '../src/v03/cast-direct.js';
import {CAST_MODELS,CAST_PROFILES} from '../src/v03/cast-models.js';
import {CAST_FACES} from '../src/v03/cast-life.js';
import {CAST_LIGHTER} from '../src/v03/cast-lighter.js';
import {createSeatedInstructor} from '../src/v03/seated-instructor.js';
import {INSTRUCTOR_MODEL,VALTAN_HEAD} from '../src/v03/seated-instructor-asset.js';
import {npcLookProfile} from '../src/npc-look.js';
import {bareCast} from './helpers/cast-rig.js';
await MeshoptDecoder.ready;
const MEN={chief:DIRECT_CAST.chief.url,valtan:VALTAN_HEAD},read=key=>readGlb(readFileSync(fileURLToPath(MEN[key]))),name=(D,p)=>D.gltf.materials[p.material].name,count=(D,p)=>D.gltf.accessors[p.indices].count/3;
test('on: their own models under the residents’ names; ?residents=old gives what was there before',async()=>{
 assert.equal(castSpec('chief'),DIRECT_CAST.chief);assert.equal(DIRECT_CAST.chief.id,CAST_MODELS.chief,'elbows, posture and all else that is known of the body');assert.equal(castSpec('smith'),undefined,'the smith is who he was');
 const engine=new NullEngine(),scene=new Scene(engine),warn=console.warn;console.warn=()=>{};
 try{
  globalThis.moonforestResidentHeads=false;assert.equal(castSpec('chief'),undefined);
  const asked=[];createSeatedInstructor(scene,async(_scene,url)=>{asked.push(url.pathname);throw new Error('offline');},'https://example.invalid/');await new Promise(resolve=>setTimeout(resolve,5));assert.equal(asked[0],'/'+INSTRUCTOR_MODEL,'nothing of the new one is asked for');
 }finally{delete globalThis.moonforestResidentHeads;console.warn=warn;scene.dispose();engine.dispose();}
});
// 2026-12-29 (user, of Jena: "제나 모델 새로 만들었는데 왜이럼. 폴리곤 줄이면서 얼굴이랑 앞머리도 같이 줄인거 아니야?"): with 12,000 triangles the outer edge of the hair stood up to 3 mm off the generated head and was seen as corners near by.
// With 18,000 to 20,000 it is half a millimetre. That is what they have now, and not more: each is drawn twice (body and ink).
const NEAR=[17000,20000];
test('light: 17,000 to 20,000 triangles for a head, 34,000 in all; 1.5 MB; one picture of 1024 for the head, 2048 for the body',()=>{
 for(const key in MEN){
  const D=read(key),parts=D.gltf.meshes.flatMap(m=>m.primitives),head=parts.find(p=>name(D,p)===key+'-head'),size=statSync(fileURLToPath(MEN[key])).size;assert.ok(head,key);assert.ok(count(D,head)<=NEAR[1]&&count(D,head)>NEAR[0],key+' '+count(D,head));
  assert.ok(parts.reduce((s,p)=>s+count(D,p),0)<=34000,key);assert.ok(size<1.5e6,key+' '+size);assert.ok(!D.gltf.materials.some(m=>/-face$/.test(m.name)),'the old face is gone');
  const bytes=readFileSync(fileURLToPath(MEN[key])),n=bytes.readUInt32LE(12),px=D.gltf.images.map(image=>{const v=D.gltf.bufferViews[image.bufferView];return bytes.readUInt32LE(28+n+(v.byteOffset??0)+20);}).sort((a,b)=>a-b);assert.deepEqual(px,[1024,2048],key);
 }
 assert.deepEqual(read('valtan').gltf.animations.map(a=>a.name),['Seated_Idle','Seated_Teach']);
});
test('Jena, the grandmother and Halian: the same net, the same sheets; Jena’s plait is three strands on her shoulder, held by shoulder and arm, not by the head alone',()=>{
 for(const [key,material,most] of [['herbalist','herbalist-head',1.6e6],['elder','elder-head',1.6e6],['chief-son','chief-son-head',1.5e6]]){
  const file=fileURLToPath(DIRECT_CAST[key].url),D=readGlb(readFileSync(file)),parts=D.gltf.meshes.flatMap(m=>m.primitives),head=parts.find(p=>name(D,p)===material),size=statSync(file).size,plait=key==='herbalist'?2500:0,most3=key==='herbalist'?45000:38000;   // hers: the plait, and the loose hair under its ribbon (2026-12-29)
  assert.equal(parts.length,2,key+': two draws');assert.ok(count(D,head)<=NEAR[1]+plait&&count(D,head)>NEAR[0],key+' '+count(D,head));assert.ok(parts.reduce((s,p)=>s+count(D,p),0)<=most3,key);assert.ok(size<most,key+' '+size);
 }
 const D=readGlb(readFileSync(fileURLToPath(DIRECT_CAST.herbalist.url))),head=D.gltf.meshes.flatMap(m=>m.primitives).find(p=>name(D,p)==='herbalist-head'),J=D.accessor(head.attributes.JOINTS_0),W=D.accessor(head.attributes.WEIGHTS_0),names=D.gltf.skins[0].joints.map(i=>D.gltf.nodes[i].name.replace('mixamorig:',''));let low=0;
 for(let i=0;i<W.length;i+=4){let best=0;for(let k=1;k<4;k++)if(W[i+k]>W[i+best])best=k;if(['LeftShoulder','LeftArm'].includes(names[J[i+best]]))low++;}assert.ok(low>400,'corners of the plait on her shoulder '+low);
});
// (user, of Jena, 2026-12-29: "제나 왜이래 진짜.. 그냥 원래 모델에 머리만 바꾼거 아니야?"): her clothes drawn as in her portrait on a rounder body; the end of the plait is a bow and loose hair, no longer a lump melted into her sleeve.
test('Jena’s new body stands on the joints and clips she had; nobody asks her for the nod she lost; every corner is held, bow and loose hair by her left side',()=>{
 const before=JSON.parse(readFileSync(new URL('../public/assets/content/670617e944b46a2e6c7b1d511fe280526e2ccdfe8fca56738d1d315b9630a145.gltf',import.meta.url),'utf8')),D=readGlb(readFileSync(fileURLToPath(DIRECT_CAST.herbalist.url))),names=g=>g.skins[0].joints.map(i=>g.nodes[i].name);
 assert.deepEqual(names(D.gltf),names(before));const place=g=>new Map(g.nodes.map(n=>[n.name,[...(n.translation??[0,0,0]),...(n.rotation??[0,0,0,1]),...(n.scale??[1,1,1])]]));const a=place(D.gltf),b=place(before);for(const n of names(before))assert.ok(a.get(n).every((v,i)=>Math.abs(v-b.get(n)[i])<1e-4),n);
 const clips=D.gltf.animations.map(c=>c.name);assert.deepEqual(clips.slice().sort(),before.animations.map(c=>c.name).filter(n=>n!=='Agree_Gesture').sort());const mine=CAST_PROFILES.herbalist;for(const n of [...mine.fidgets,...mine.talk])assert.ok(clips.includes(n),n);
 const parts=D.gltf.meshes.flatMap(m=>m.primitives),body=parts.find(p=>name(D,p)==='herbalist');assert.ok(count(D,body)<=22000,'body '+count(D,body));
 for(const p of parts){const W=D.accessor(p.attributes.WEIGHTS_0),J=D.accessor(p.attributes.JOINTS_0),one=D.gltf.accessors[p.attributes.WEIGHTS_0].componentType===5121?255:D.gltf.accessors[p.attributes.WEIGHTS_0].componentType===5123?65535:1;for(let i=0;i<W.length;i+=4){const s=(W[i]+W[i+1]+W[i+2]+W[i+3])/one;assert.ok(Math.abs(s-1)<.02,'held by '+s);}assert.ok(Math.max(...J)<names(before).length);}
 // both sleeves are whole: her left arm has as many triangles as the right one
 const P=D.accessor(body.attributes.POSITION),I=D.accessor(body.indices);let l=0,r=0;for(let t=0;t<I.length;t+=3){const x=(P[I[t]*3]+P[I[t+1]*3]+P[I[t+2]*3])/3,y=(P[I[t]*3+1]+P[I[t+1]*3+1]+P[I[t+2]*3+1])/3;if(y>1.02&&y<1.3){if(x>.24)l++;if(x<-.24)r++;}}assert.ok(r>400&&Math.abs(l-r)<1100&&l>=r,'left '+l+' right '+r);
});
test('head and shoulders meet corner on corner and are held alike there: no gap opens however they turn',()=>{
 for(const key in MEN){
  const D=read(key),parts=D.gltf.meshes.flatMap(m=>m.primitives),get=p=>({p:D.accessor(p.attributes.POSITION),j:D.accessor(p.attributes.JOINTS_0),w:D.accessor(p.attributes.WEIGHTS_0),i:D.accessor(p.indices)}),h=get(parts.find(p=>name(D,p)===key+'-head')),b=get(parts[0]),at3=(p,i)=>[0,1,2].map(k=>Math.round(p[i*3+k]*2e4)).join();
  const seen=new Map();for(let t=0;t<h.i.length;t+=3)for(let k=0;k<3;k++){const a=at3(h.p,h.i[t+k]),c=at3(h.p,h.i[t+(k+1)%3]),side=a<c?a+'|'+c:c+'|'+a;seen.set(side,(seen.get(side)??0)+1);}
  const at=new Map();for(let i=0;i<b.p.length/3;i++)at.set(at3(b.p,i),i);
  // the seam: open sides of the head whose corners the body has too
  const seam=new Set([...seen].filter(([side,c])=>c===1&&side.split('|').every(k=>at.has(k))).flatMap(([side])=>side.split('|')));assert.ok(seam.size>=14,key+': corners of the seam '+seam.size);
  const degree=new Map();for(const [side,c] of seen)if(c===1){const [x,y]=side.split('|');if(seam.has(x)&&seam.has(y))for(const k of [x,y])degree.set(k,(degree.get(k)??0)+1);}assert.ok([...degree.values()].every(n=>n===2),key+': closed all round');
  const hold=(n,i)=>{const m=new Map();let s=0;for(let k=0;k<4;k++)s+=n.w[i*4+k];for(let k=0;k<4;k++)if(n.w[i*4+k]>0)m.set(n.j[i*4+k],(m.get(n.j[i*4+k])??0)+n.w[i*4+k]/s);return m;};
  for(let i=0;i<h.p.length/3;i++){const o=seam.has(at3(h.p,i))?at.get(at3(h.p,i)):undefined;if(o===undefined)continue;const x=hold(h,i),y=hold(b,o);for(const j of new Set([...x.keys(),...y.keys()]))assert.ok(Math.abs((x.get(j)??0)-(y.get(j)??0))<.02,key+' joint '+j);}
 }
});
test('a clip that wanders does not carry them off: the hips stay over their place, as the shared sheets held them',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 try{for(const key of ['innkeeper','chief']){
  const before=[scene.meshes.length,scene.transformNodes.length,scene.skeletons.length].join();const world=createDirectCastWorld({scene},DIRECT_CAST[key],bareCast),record=await world.add(key),root=record.encounter.actor,hips=record.encounter.asset.transformNodes.find(node=>/Hips$/.test(node.name)),at=new Vector3();let most=0;
  root.position.set(3,0,-2);root.computeWorldMatrix(true);const place=clipId=>{for(let t=0;t<4;t+=.5){record.sampler.sample([{clipId,time:t,weight:1}],0);hips.computeWorldMatrix(true);at.copyFrom(hips.getAbsolutePosition());most=Math.max(most,Math.hypot(at.x-3,at.z+2));}};
  for(const clip of ['Stand_and_Chat','Listening_Gesture','Casual_Walk'])place(clip);assert.ok(most<.12,`${key}: ${most.toFixed(3)} m from where they stand`);world.remove();assert.equal([scene.meshes.length,scene.transformNodes.length,scene.skeletons.length].join(),before,key+' leaves nothing behind');
 }}finally{scene.dispose();engine.dispose();}
});
test('their lines are Milona’s; their clothes keep their brightness; on phones they have lighter copies whose seam stays shut',()=>{
 assert.equal(npcLookProfile(MEN_LOOK).inkGap,.002);assert.equal(DIRECT_CAST.chief.look,MEN_LOOK);assert.ok(CAST_LIGHTER);
 const source=readFileSync(new URL('../src/v03/cast-lighter.js',import.meta.url),'utf8'),rim=new RegExp(/const rim=bodies\.some\(mesh=>\/(.+?)\/\.test/.exec(source)[1]);for(const key in MEN)assert.match(key+'-head',rim);
});
test('their sheets blink, look aside, frown and speak, word by word, and are drawn only where something changes',async()=>{
 for(const key in MEN){
  const own=CAST_FACES[key].own,data=(await own.data()).default;for(const n of ['lid-low','lid-half','lid-closed'])assert.ok(data.cells.lid[n],key+' '+n);for(const n of ['smile','worried','angry','surprised','raise','left','right'])assert.ok(data.cells.eyes[n],key+' '+n);for(const n of ['A','E','O','e','o'])assert.ok(data.cells.mouth[n],key+' '+n);
  assert.equal(data.cells.base,undefined,'at rest the face is its own paint');let triangles=0;for(const s of Object.values(data.sheets))triangles+=s.i.length/3;assert.ok(triangles<1600,key+' triangles '+triangles);assert.ok(statSync(fileURLToPath(own.url)).size<6e5,key);
 }
});
test('every sheet lies on the face it is for: eyes, lids and mouth on its skin (Jena spoke through the bridge of her nose, 2026-12-28)',async()=>{
 for(const [key,url] of Object.entries({innkeeper:DIRECT_CAST.innkeeper.url,chief:DIRECT_CAST.chief.url,valtan:VALTAN_HEAD,herbalist:DIRECT_CAST.herbalist.url,elder:DIRECT_CAST.elder.url,'chief-son':DIRECT_CAST['chief-son'].url})){
  const D=readGlb(readFileSync(fileURLToPath(url))),head=D.gltf.meshes.flatMap(m=>m.primitives).find(p=>/-head$/.test(name(D,p))),P=D.accessor(head.attributes.POSITION),skin=D.gltf.skins[0],j=skin.joints.findIndex(n=>/(^|:)Head$/.test(D.gltf.nodes[n].name)),m=D.accessor(skin.inverseBindMatrices).slice(j*16,j*16+16),Q=[];
  for(let i=0;i<P.length;i+=3)Q.push([0,1,2].map(k=>P[i]*m[k]+P[i+1]*m[4+k]+P[i+2]*m[8+k]+m[12+k]));
  const {sheets,joints}=(await CAST_FACES[key].own.data()).default;assert.equal(joints,undefined,key+': it hangs from the head');
  for(const [part,s] of Object.entries(sheets)){let sum=0,n=0;for(let i=0;i<s.p.length;i+=9,n++){let best=1;for(const q of Q)best=Math.min(best,Math.hypot(q[0]-s.p[i],q[1]-s.p[i+1],q[2]-s.p[i+2]));sum+=best;assert.ok(best<.012,`${key} ${part}: ${(best*1000).toFixed(1)} mm off the face`);}assert.ok(sum/n<.0036,`${key} ${part} ${(sum/n*1000).toFixed(1)} mm`);}
 }
});
