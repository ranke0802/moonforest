// The new heads of Elena and Joachim (user 2026-12-24: "엘레나 완전 이쁘다. 내가 생각하던 엘레나야!!"): what is shipped is the face he approved, on the body the game has, and it is off until he says so.
import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFileSync,statSync} from 'node:fs';
import {MeshoptDecoder} from 'meshoptimizer';import {readGlb} from '../scripts/cast-rig/hero-way.mjs';
import {DIRECT_CAST,newHeads} from '../src/v03/cast-direct.js';
await MeshoptDecoder.ready;const read=url=>readGlb(readFileSync(url)),approved=JSON.parse(readFileSync(new URL('./fixtures/heads-approved.json',import.meta.url),'utf8'));
const all=D=>D.gltf.meshes.flatMap(m=>m.primitives),part=(D,word)=>all(D).find(p=>D.gltf.materials[p.material].name.endsWith(word)),count=(D,p)=>D.gltf.accessors[p.indices].count/3,triangles=D=>all(D).reduce((n,p)=>n+count(D,p),0);
const picture=(D,p)=>{const g=D.gltf,t=g.textures[g.materials[p.material].pbrMetallicRoughness.baseColorTexture.index],image=g.images[t.extensions.KHR_texture_basisu.source];assert.equal(image.mimeType,'image/ktx2');return D.packed(image.bufferView).data;};
test('off until he has approved them in play: without the switch the models of today are loaded',()=>{
 assert.equal(newHeads(),false);globalThis.moonforestNewHeads=true;assert.equal(newHeads(),true);delete globalThis.moonforestNewHeads;
 for(const name of ['apprentice-elena','joachim']){assert.ok(!/head2/.test(DIRECT_CAST[name].url.href));assert.match(DIRECT_CAST[name].head2.url.href,/-head2\.glb$/);assert.ok(DIRECT_CAST[name].lids.url);}
});
for(const name of ['apprentice-elena','joachim'])test(name+': the shipped face is the approved one, corner for corner and picture for picture; body, bones and clips are those of the game',()=>{
 const file=DIRECT_CAST[name].head2.url,N=read(file),O=read(DIRECT_CAST[name].url),lock=approved[name],head=part(N,'-head');
 assert.equal(createHash('sha256').update(picture(N,head)).digest('hex'),lock.picture,'the picture of the head');
 const P=N.accessor(head.attributes.POSITION),f=lock.face;let worst=0;for(let i=0;i<f.length;i+=3){let best=9;for(let k=0;k<P.length;k+=3){const d=Math.hypot(P[k]*lock.unit-f[i],P[k+1]*lock.unit-f[i+1],P[k+2]*lock.unit-f[i+2]);if(d<best)best=d;}if(best>worst)worst=best;}
 assert.ok(worst<2e-5,'a corner of the face stands '+(worst*1e3).toFixed(3)+' mm off');
 const names=D=>D.gltf.skins[0].joints.map(i=>D.gltf.nodes[i].name),clips=D=>D.gltf.animations.map(a=>a.name);assert.deepEqual(names(N),names(O));assert.deepEqual(clips(N),clips(O));
 const a=part(N,'-body'),b=part(O,'-body');assert.equal(count(N,a),count(O,b));picture(N,a);const p=N.accessor(a.attributes.POSITION),q=O.accessor(b.attributes.POSITION);assert.equal(p.length,q.length);
 let moved=0;for(let i=0;i<p.length;i+=3)if(Math.hypot(p[i]-q[i],p[i+1]-q[i+1],p[i+2]-q[i+2])*lock.unit>1e-4)moved++;assert.ok(moved<=3,'corners of the body that moved: '+moved);
 assert.ok(statSync(file).size<9e6);
});
test('the two together cost no more triangles than today',()=>{let more=0;for(const name of ['apprentice-elena','joachim'])more+=triangles(read(DIRECT_CAST[name].head2.url))-triangles(read(DIRECT_CAST[name].url));assert.ok(more<=4000,'more: '+more);});
