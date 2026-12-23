// scripts/cast-rig/hero-way.mjs: the finished models of Elena and Joachim, treated as the hero's was. Nothing here knows how many
// triangles or clips the models have: they are still being worked on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {CLIPS,heroWay,readGlb} from '../scripts/cast-rig/hero-way.mjs';

const root=fileURLToPath(new URL('..',import.meta.url)),model=id=>join(root,'src/v03/models',id+'.glb');
const texts=dir=>readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?texts(path):/\.js$/.test(name)?[readFileSync(path,'utf8')]:[];});
for(const [id,height] of [['apprentice-elena',1.65],['joachim',1.8]])test(id+': fewer triangles outside the face and the hands, the same skeleton, pictures and poses',async()=>{
 const bytes=readFileSync(model(id)),made=await heroWay(bytes,{clips:CLIPS[id],phone:1024,height}),a=readGlb(bytes),b=readGlb(made.glb),p=readGlb(made.phone),r=made.report;
 assert.deepEqual(r.clips.missing,[],'the game asks for them');assert.deepEqual(b.gltf.animations.map(x=>x.name),r.clips.kept);
 assert.ok(r.triangles[1]<=r.triangles[0]&&made.glb.length<=bytes.length);
 assert.ok(r.parts.some(x=>x.faceVertices>0&&x.keptTriangles>0),'a face was found and kept');assert.ok(r.parts.some(x=>x.handVertices>0),'and the hands');
 assert.deepEqual(b.gltf.nodes,a.gltf.nodes);assert.deepEqual(b.gltf.materials,a.gltf.materials);
 a.gltf.images.forEach((image,i)=>assert.ok(Buffer.from(a.packed(image.bufferView).data).equals(Buffer.from(b.packed(b.gltf.images[i].bufferView).data)),'the pictures as they were'));
 p.gltf.images.forEach(image=>assert.ok(p.packed(image.bufferView).data.readUInt32LE(20)<=1024));
 assert.deepEqual(b.accessor(b.gltf.skins[0].inverseBindMatrices),a.accessor(a.gltf.skins[0].inverseBindMatrices));
 for(const clip of b.gltf.animations){const from=a.gltf.animations.find(x=>x.name===clip.name);clip.samplers.forEach((s,i)=>{assert.deepEqual(b.accessor(s.input),a.accessor(from.samplers[i].input));assert.deepEqual(b.accessor(s.output),a.accessor(from.samplers[i].output));});}
 // Whatever vertex is left is one of the model's own.
 a.gltf.meshes.forEach((mesh,m)=>mesh.primitives.forEach((one,k)=>{const other=b.gltf.meshes[m].primitives[k],own=new Set(),old=a.accessor(one.attributes.POSITION),now=b.accessor(other.attributes.POSITION);for(let i=0;i<old.length;i+=3)own.add(old[i]+','+old[i+1]+','+old[i+2]);for(let i=0;i<now.length;i+=3)assert.ok(own.has(now[i]+','+now[i+1]+','+now[i+2]));}));
 // A scene that has begun to use a clip would lose it.
 const code=[...texts(join(root,'src/v03/party')),...texts(join(root,'src/v03/data/chapter2')),readFileSync(join(root,'src/v03/data/chapter2.js'),'utf8')].join('\n');
 for(const name of r.clips.dropped)assert.equal(new RegExp(`['"\`]${name}['"\`]`).test(code),false,name+' is used: add it to CLIPS');
});
test('the originals, src/ and public/ are never written to',()=>{
 for(const out of [join(root,'src/v03/models'),join(root,'src/anywhere'),join(root,'public/assets/x')]){
  const run=spawnSync(process.execPath,[join(root,'scripts/cast-rig/hero-way.mjs'),model('apprentice-elena'),model('joachim'),out,'--no-compare'],{encoding:'utf8'});assert.notEqual(run.status,0,out);assert.match(run.stderr,/쓰지 않는다|덮어쓰지 않는다/);
 }
});
