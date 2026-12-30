// Gunta, the coachman (user 2026-12-26: "마부 군타 눈도 너무 이상함 … 생활반응도 없음", "군타 3d모델 승인함", "입이 너무 옹졸함", "눈이나 입에 이상한 얼룩이 달려있음"): the approved head stays as it
// was made, his sheet takes the same light as the face under it, his mouth is as wide open as shut, he lives on his bench, and none of it trembles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {CAST_FACES,FIRM_FACES} from '../src/v03/cast-life.js';
import {CHINS,bareInk,firmWeights} from '../src/v03/face-care.js';
import {createFaceSheet} from '../src/v03/face-sheet.js';
import {lineStrength} from '../src/v03/face-line.js';
import {mouthPlan,mouthsIn} from '../src/v03/speech-line.js';
import {createReinsman} from '../src/v03/wagon-reins.js';

const lines=JSON.parse(readFileSync(new URL('../src/v03/data/face-line-gunta.json',import.meta.url)));
async function coachman(t){
 await MeshoptDecoder.ready;const engine=new NullEngine(),scene=new Scene(engine),saved=MeshoptCompression._Default;scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
 let asset;try{asset=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(DIRECT_CAST.driver.url)),'',{skipMaterials:true,fileName:'cast.glb'});}finally{MeshoptCompression._Default=saved;}
 const root=new TransformNode('driver',scene);root.rotationQuaternion=Quaternion.Identity();for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=root;for(const group of asset.animationGroups)group.stop();
 return {scene,asset,root,head:asset.meshes.reduce((a,b)=>(b.getTotalVertices()>a.getTotalVertices()?b:a)),node:name=>asset.transformNodes.find(node=>node.name.endsWith('mixamorig:'+name))};
}
test('the head is the approved one: every triangle of the face, no chin of another face on it, its own word among the materials that stay whole near by',async t=>{
 const bytes=readFileSync(fileURLToPath(DIRECT_CAST.driver.url)),json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 assert.deepEqual(json.materials.map(m=>m.name.replace(/^tripo.*/,'body')),['body','driver-head']);assert.equal(CHINS.driver,undefined);assert.equal(CAST_FACES.driver.painted,true);
 assert.match(readFileSync(new URL('../src/v03/cast-lighter.js',import.meta.url),'utf8'),/\(elena\|joachim\|youth\|driver(?:\|\w+)*\)-head/);
 const {head}=await coachman(t),p=head.getVerticesData('position'),index=head.getIndices();assert.ok(index.length/3>=27000,'triangles '+index.length/3);
 let top=-1,chin=9,wide=0;for(let i=0;i<p.length;i+=3){top=Math.max(top,p[i+1]);wide=Math.max(wide,Math.abs(p[i]));if(p[i+2]>.095&&p[i+1]>1.42)chin=Math.min(chin,p[i+1]);}
 assert.ok(Math.abs(top-1.7272)<.002&&Math.abs(chin-1.449)<.006,'hat '+top+' chin '+chin);assert.ok(wide<.17);
});
test('the sheet lies on the face, takes its light, and is drawn only where something changes',async t=>{
 const {asset,head}=await coachman(t),data=(await CAST_FACES.driver.data()).default,bone=head.skeleton.bones.find(b=>/Head$/.test(b.name)),bind=bone.getAbsoluteInverseBindMatrix(),p=head.getVerticesData('position'),n=head.getVerticesData('normal'),index=head.getIndices();
 assert.equal(data.rest,undefined);assert.equal(data.cells.base,undefined,'at rest the face is its own paint');for(const name of ['smile','worried','angry','surprised','raise','left','right'])assert.ok(data.cells.eyes[name],name);
 // the skin's corners as the head sees them, those of the front
 const at=new Vector3(),dir=new Vector3(),places=[],ways=[],used=new Uint8Array(p.length/3);for(const i of index)used[i]=1;
 for(let i=0;i<used.length;i++)if(used[i]&&p[i*3+2]>.05){Vector3.TransformCoordinatesFromFloatsToRef(p[i*3],p[i*3+1],p[i*3+2],bind,at);Vector3.TransformNormalFromFloatsToRef(n[i*3],n[i*3+1],n[i*3+2],bind,dir);dir.normalize();places.push(at.x,at.y,at.z);ways.push(dir.x,dir.y,dir.z);}
 // the three tones of the villagers' paint change with the turn to the light (npc-look.js): the same turn, the same tone
 const light=new Vector3(-.35,.65,.75).normalize(),off=[];
 for(const [part,sheet] of Object.entries(data.sheets))for(let i=0;i<sheet.p.length;i+=3){let best=1e9,k=0;for(let j=0;j<places.length;j+=3){const d=(places[j]-sheet.p[i])**2+(places[j+1]-sheet.p[i+1])**2+(places[j+2]-sheet.p[i+2])**2;if(d<best){best=d;k=j;}}assert.ok(Math.sqrt(best)<.016,part+' stands off by '+Math.sqrt(best));if(part==='mouth')off.push(Math.abs((sheet.n[i]-ways[k])*light.x+(sheet.n[i+1]-ways[k+1])*light.y+(sheet.n[i+2]-ways[k+2])*light.z));}
 off.sort((a,b)=>a-b);assert.ok(off[Math.floor(off.length/2)]<.08,'the mouth’s light is the skin’s: '+off[Math.floor(off.length/2)]);
 // no black strokes on the lids: the ink leaves these triangles out, the body keeps them
 const shell=head.clone('ink');assert.ok(bareInk([shell],CAST_FACES.driver.bare)>40);assert.ok(shell.getIndices().length<index.length);assert.equal(head.getIndices().length,index.length);assert.equal(shell.geometry.getVertexBuffer('position')._buffer,head.geometry.getVertexBuffer('position')._buffer);
});
test('his mouth opens from its own corners: as wide as it is shut, only an O is narrower',()=>{
 const looks=readFileSync(new URL('../scripts/cast-rig/castfaces/draw.py',import.meta.url),'utf8'),row=/BROAD=\{(.*)\}/.exec(looks)[1],size=Object.fromEntries([...row.matchAll(/'(\w+)':\(([\d.]+),([\d.]+)/g)].map(m=>[m[1],[+m[2],+m[3]]]));
 assert.equal(size.A[0],1);assert.equal(size.E[0],1);assert.ok(size.O[0]>=.6&&size.O[0]<.8);assert.ok(size.A[1]>.24&&size.A[1]<.32);assert.ok(size.E[1]<size.A[1]);
});
test('no mouth and no turned eye is ever half seen: each is wholly there or not at all, frame by frame',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 for(const who of ['driver','chief','chief-son','sword-instructor','valtan']){
  const data=(await CAST_FACES[who].data()).default,head=new TransformNode('mixamorig:Head',scene),sheet=createFaceSheet({scene,nodes:[head],id:who,url:'data:,',data:{...data,joints:null},cut:true}),color=()=>Array.from(sheet.mesh.getVerticesData('color')).filter((_,i)=>i%4===3);
  for(const next of ['A','E',null,'O','A',null]){sheet.say(next);for(let i=0;i<5;i++){sheet.step(1/60);assert.ok(color().every(a=>a===0||a===1),who+' '+next);assert.equal(sheet.mesh.isVisible,next!==null,who+' '+next);}}
  if(sheet.looks)for(const next of ['left','right',null]){sheet.glance(next);for(let i=0;i<5;i++){sheet.step(1/60);assert.ok(color().every(a=>a===0||a===1),who+' '+next);}}
  sheet.dispose();head.dispose();
 }
 engine.dispose();
});
test('a line is spoken in its own sounds, in every language of the game',()=>{
 const said=text=>mouthsIn(text).map(row=>row.mouth??'-').join('');
 assert.equal(said('아가씨, 다 왔소.'),'AAE-AAO');assert.match(said('밤'),/^A$/);assert.match(said('밤에'),/^A-E$/);assert.ok(/[AEO]/.test(said('We are almost there, miss.')));assert.ok(/[AEO]/.test(said('もうすぐだ')));assert.ok(/[AEO]/.test(said('快到了')));assert.ok(/[AEO]/.test(said('Sắp đến rồi')));
 assert.equal(mouthPlan('…',2),null);const plan=mouthPlan('저 언덕만 넘으면 몬트하임이라오?',3);assert.equal(plan.asks,true);assert.ok(Math.abs(plan.ends.at(-1)-3)<1e-4);for(let i=1;i<plan.ends.length;i++)assert.ok(plan.ends[i]>plan.ends[i-1]);
});
test('what lies under a sheet that hangs from the head is the head’s, and comes back to its old hold beside it',()=>{
 for(const key of ['driver','chief','chief-son','valtan'])assert.ok(FIRM_FACES.has(key),key);
 const next=firmWeights([0,0,0,.02,0,0,.05,0,0],[0,1,0,0,0,1,0,0,0,1,0,0],[.9,.1,0,0,.9,.1,0,0,.9,.1,0,0],new Set([0]),0,[0,0,0]);
 assert.ok(Math.abs(next[0]-1)<1e-6);assert.ok(next[4]>.9&&next[4]<1);assert.ok(Math.abs(next[8]-.9)<1e-6);for(let i=0;i<3;i++)assert.ok(Math.abs(next[i*4]+next[i*4+1]-1)<1e-6);
});
test('the lines of his age are faint and gone from afar',()=>{
 assert.equal(lines.rows.length,13);for(const row of lines.rows){assert.ok(Math.max(...row.a)<=.5);assert.ok(lineStrength(row,0,3,undefined,lines.near,lines.far)>.95);assert.equal(lineStrength(row,0,9,undefined,lines.near,lines.far),0);}
});
test('on the rolling wagon back and hands move and never tremble, whatever the frames are like',async t=>{
 const {asset,root,node}=await coachman(t),clip=asset.animationGroups.find(group=>group.name==='Sit_Ride');let pose=null;const man=createReinsman(()=>null);root.position.set(212,0,-118);
 const gunta={visual:{overlay(p){pose=p;}}};man.drive(gunta,.85);assert.equal(pose.rides,true,'he stays himself under it');
 const STEP=[16,16,33,16,50],names=['LeftHand','RightHand','Head'],seen=names.map(()=>[]),times=[],hips=node('Hips');let clock=0;
 for(let i=0;i<900;i++){
  const dt=STEP[i%5]/1000;clock+=dt;times.push(dt);root.position.z+=.85*dt;clip.start(false,1,clip.from,clip.to,false);clip.goToFrame(clip.from);clip.pause();for(const n of asset.transformNodes)n.computeWorldMatrix(true);man.drive(gunta,.85);pose(root,asset,dt);for(const n of asset.transformNodes)n.computeWorldMatrix(true);
  names.forEach((name,k)=>seen[k].push(node(name).getAbsolutePosition().subtract(hips.getAbsolutePosition()).scale(1000)));
 }
 names.forEach((name,k)=>{
  const rows=seen[k];let back=0,fast=0,low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9];
  for(let i=1;i<rows.length;i++){const a=rows[i-1].asArray(),b=rows[i].asArray(),c=rows[i+1]?.asArray();let way=0;for(let d=0;d<3;d++){low[d]=Math.min(low[d],b[d]);high[d]=Math.max(high[d],b[d]);way+=(b[d]-a[d])**2;const u=b[d]-a[d],v=c?c[d]-b[d]:0;if(u*v<0&&Math.min(Math.abs(u),Math.abs(v))>.15)back++;}fast=Math.max(fast,Math.sqrt(way)/times[i]);}
  const range=Math.max(...high.map((v,d)=>v-low[d]));assert.ok(range>(name==='Head'?.5:4),name+' lives: '+range);assert.ok(range<90,name+' '+range);assert.ok(back<=4,name+' goes to and fro '+back);assert.ok(fast<420,name+' '+fast+' mm/s');
 });
});
