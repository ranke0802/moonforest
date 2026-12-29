// Milona's new head (user 2026-12-28: "각 안나오면 원화 기준으로 새로 머리만 만들어. 엘리나나 마부처럼.", "얼굴 부분에만 폴리곤 집중할 수 있나?"): the generated head on the body, bones and clips she had.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,statSync} from 'node:fs';import {fileURLToPath} from 'node:url';
import {MeshoptDecoder} from 'meshoptimizer';import {readGlb} from '../scripts/cast-rig/hero-way.mjs';
import {DIRECT_CAST,castSpec,newResidents} from '../src/v03/cast-direct.js';
import {CAST_MODELS} from '../src/v03/cast-models.js';
import {CAST_FACES} from '../src/v03/cast-life.js';
import {npcLookProfile} from '../src/npc-look.js';
await MeshoptDecoder.ready;
const spec=DIRECT_CAST.innkeeper,D=readGlb(readFileSync(fileURLToPath(spec.url))),parts=D.gltf.meshes.flatMap(m=>m.primitives),name=p=>D.gltf.materials[p.material].name,head=parts.find(p=>name(p)==='innkeeper-head'),body=parts.find(p=>name(p)==='farmer'),count=p=>D.gltf.accessors[p.indices].count/3;
const manifest=JSON.parse(readFileSync(new URL('../public/assets/npc-v03-resident-face-rig-r3.json',import.meta.url),'utf8')).assets['moonforest-tripo-farmer'];
test('on: her own model under the resident’s name; with ?residents=old the shared sheet of before',()=>{
 assert.equal(newResidents(),true);assert.equal(castSpec('innkeeper'),spec);assert.equal(spec.id,CAST_MODELS.innkeeper,'elbows, posture and all else that is known of her body');
 try{globalThis.moonforestResidentHeads=false;assert.equal(castSpec('innkeeper'),undefined);assert.equal(castSpec('driver'),DIRECT_CAST.driver,'nobody else changes');}finally{delete globalThis.moonforestResidentHeads;}
});
// (12,000 until 2026-12-29: the edge of her hair was seen as corners near by, see v04-resident-heads.test.js)
test('the triangles are where one looks: at most 20,000 for the head, 31,000 in all; two draws; her clips and joints as they were',()=>{
 assert.equal(parts.length,2);assert.ok(head&&body);assert.ok(count(head)<=20000&&count(head)>17000,'head '+count(head));assert.ok(count(head)+count(body)<=31000);assert.ok(statSync(fileURLToPath(spec.url)).size<1.5e6);
 assert.deepEqual(D.gltf.animations.map(a=>a.name).sort(),manifest.npc.clips.map(c=>c.key).sort());assert.equal(D.gltf.skins[0].joints.length,66);assert.ok(!D.gltf.materials.some(m=>/-face$/.test(m.name)),'the old face is gone');
});
test('head and shoulders meet corner on corner, and are held alike there: no gap opens however she turns',()=>{
 const get=p=>({p:D.accessor(p.attributes.POSITION),j:D.accessor(p.attributes.JOINTS_0),w:D.accessor(p.attributes.WEIGHTS_0),i:D.accessor(p.indices)}),h=get(head),b=get(body),key=(p,i)=>[0,1,2].map(k=>Math.round(p[i*3+k]*2e4)).join();
 // open sides of the head: those that only one triangle has
 const seen=new Map();for(let t=0;t<h.i.length;t+=3)for(let k=0;k<3;k++){const a=key(h.p,h.i[t+k]),c=key(h.p,h.i[t+(k+1)%3]),side=a<c?a+'|'+c:c+'|'+a;seen.set(side,(seen.get(side)??0)+1);}
 const low=new Set([...seen].filter(([,c])=>c===1).flatMap(([s])=>s.split('|')).filter(k=>+k.split(',')[1]<1.476*2e4)),at=new Map();for(let i=0;i<b.p.length/3;i++)at.set(key(b.p,i),i);assert.ok(low.size>=20,'corners of the seam '+low.size);
 const hold=(n,i)=>{const m=new Map();let s=0;for(let k=0;k<4;k++)s+=n.w[i*4+k];for(let k=0;k<4;k++)if(n.w[i*4+k]>0)m.set(n.j[i*4+k],(m.get(n.j[i*4+k])??0)+n.w[i*4+k]/s);return m;};
 for(let i=0;i<h.p.length/3;i++){const k=key(h.p,i);if(!low.has(k))continue;const o=at.get(k);assert.ok(o!==undefined,'a corner of the seam without its fellow: '+k);const x=hold(h,i),y=hold(b,o);for(const j of new Set([...x.keys(),...y.keys()]))assert.ok(Math.abs((x.get(j)??0)-(y.get(j)??0))<.02,'joint '+j);}
});
test('her lines are Elena’s: ink two millimetres before whatever is behind; the others keep theirs; on phones she has lighter copies from seven metres on',()=>{
 assert.equal(npcLookProfile(spec.look).inkGap,.002);assert.ok(npcLookProfile(spec.look).plain);assert.equal(npcLookProfile(manifest.npc.look).inkGap,undefined);
 const source=readFileSync(new URL('../src/v03/cast-lighter.js',import.meta.url),'utf8');assert.ok(!/\(elena\|joachim\|youth\|driver\|innkeeper\)/.test(source),'she is not one of those that stay whole');assert.match('innkeeper-head',new RegExp(/const rim=bodies\.some\(mesh=>\/(.+?)\/\.test/.exec(source)[1]));
});
test('her sheet blinks, looks aside, frowns and speaks, and is drawn only where something changes',async()=>{
 const own=CAST_FACES.innkeeper.own,data=(await own.data()).default;for(const n of ['lid-low','lid-half','lid-closed'])assert.ok(data.cells.lid[n],n);for(const n of ['smile','worried','angry','surprised','raise','left','right'])assert.ok(data.cells.eyes[n],n);for(const n of ['A','E','O'])assert.ok(data.cells.mouth[n],n);
 assert.equal(data.cells.base,undefined,'at rest the face is its own paint');let triangles=0;for(const s of Object.values(data.sheets))triangles+=s.i.length/3;assert.ok(triangles<1400,'triangles '+triangles);assert.ok(statSync(fileURLToPath(own.url)).size<6e5);
});
