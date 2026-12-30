// The new Rika's files and her face (2026-12-30; src/v03/rika-new/flag.js): packed small, every corner and every picture as she was made, and a face that lives by the
// game's own living-face.js. Made by scripts/cast-rig/rika-new/make.sh.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {crc32,inflateSync} from 'node:zlib';
import {MeshoptDecoder} from 'meshoptimizer';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {readGlb} from '../scripts/cast-rig/hero-way.mjs';
import LIST from '../src/v03/rika-new/files-list.js';
import * as files from '../src/v03/rika-new/files.js';
import {EYES_FIRST,heroFace,wearFace} from '../src/v03/rika-new/face.js';
import {unpackFace} from '../src/v03/rika-new/page/src/rika-face.js';
import {createHeroBlink} from '../src/v03/hero-blink.js';
import {HERO_MOODS,giveMoods} from '../src/v03/rika-new/moods.js';
import {DIALOGUES} from '../src/v03/data/chapter1.js';
import {createLiving} from '../src/v03/living-face.js';
import {FACES,faceData} from '../src/v03/face-sheet.js';
import {createDirectCastWorld,PAINTED_LOOK} from '../src/v03/cast-direct.js';
import {bareCast,decoders} from './helpers/cast-rig.js';
import {EDITION_RIKA_FILES} from '../scripts/edition-deployment.mjs';

const folder=new URL('../public/'+LIST.folder,import.meta.url),at=name=>new URL(LIST.files[name].file,folder),here=existsSync(folder),only=here?{}:{skip:'public/assets/rika-r1 is not in this checkout'};
const disk=url=>new URL(String(url).split('/').at(-1),folder),fromDisk=async url=>({ok:true,text:async()=>readFileSync(disk(url),'utf8'),arrayBuffer:async()=>readFileSync(disk(url))});
const json=name=>JSON.parse(readFileSync(at(name),'utf8'));

test('every file is there under a name that carries its contents, and nothing else is',only,()=>{
 for(const [name,file] of Object.entries(LIST.files)){const data=readFileSync(at(name)),hash=createHash('sha256').update(data).digest('hex');assert.equal(data.length,file.bytes,name);assert.ok(file.file.includes('-'+hash.slice(0,8)+'.'),name+' is not what its name says');}
 assert.deepEqual(readdirSync(folder).sort(),Object.values(LIST.files).map(file=>file.file).sort());
 // Elena alone is 7.8 MB and her faces 1.7; the old Rika's own files 24.6 MB. (6.4 until 2026-12-30 afternoon, for 6.10; then the author wanted corset, slim scabbard and a face that fights, 0.94 MB together: 6.7 for 6.66.
 // What could be saved without a point that is ever drawn is saved: scripts/cast-rig/rika-new/harder.mjs, quiet.mjs, moves.mjs, facepack.py.)
 assert.ok(files.weight()<6.7e6,'together '+files.weight());for(const need of ['rika.glb','moves.json','face-line.json','faces.ktx2','faces.json','cape.webp','fur-cape.bin','sheath.glb'])assert.ok(LIST.files[need],need);
});

test('the build puts every file of hers on the site, under the address her code asks for',()=>{
 assert.deepEqual([...EDITION_RIKA_FILES].sort(),Object.values(LIST.files).map(file=>LIST.folder+file.file).sort());assert.match(readFileSync(new URL('../scripts/build-moonforest-edition.mjs',import.meta.url),'utf8'),/\.\.\.EDITION_RIKA_FILES/);
 for(const name of Object.keys(LIST.files))assert.ok(files.url(name).pathname.endsWith('/'+LIST.folder+LIST.files[name].file),name);
});

test('the model: meshopt and KTX2 as the others have them, three draws, weights that add up, the joints and the clip her code asks for',only,async()=>{
 await MeshoptDecoder.ready;const D=readGlb(readFileSync(at('rika.glb'))),g=D.gltf,parts=g.meshes.flatMap(mesh=>mesh.primitives);assert.equal(parts.length,3);
 // (page v23: the corset is a shell of its own over the shirt, with a long low picture)
 assert.deepEqual(g.materials.map(m=>m.name),['rika-head','rika-body','rika-corset']);assert.ok(g.extensionsRequired.includes('EXT_meshopt_compression')&&g.extensionsRequired.includes('KHR_texture_basisu'));
 for(const t of g.textures){const image=g.images[t.extensions.KHR_texture_basisu.source],k=D.packed(image.bufferView).data,view=new DataView(k.buffer,k.byteOffset,k.byteLength),[wide,high,sizes]=image.name==='rika-corset'?[1536,384,11]:image.name==='rika-head'?[2048,2560,12]/* her skin lies by skin, 56 points from any dark hair: beside it the smaller pictures drew a thread along every seam of her face (author 2026-12-30) */:[2048,2048,12];assert.equal(image.mimeType,'image/ktx2');assert.equal(view.getUint32(20,true),wide);assert.equal(view.getUint32(24,true),high);assert.equal(view.getUint32(40,true),sizes,'all smaller pictures');assert.equal(view.getUint32(44,true),2,'zstd');assert.equal(k[view.getUint32(48,true)+12],166,'UASTC');}
 let triangles=0,hi=0,lo=9;for(const p of parts){
  const P=D.accessor(p.attributes.POSITION),W=D.accessor(p.attributes.WEIGHTS_0),N=D.accessor(p.attributes.NORMAL),U=D.accessor(p.attributes.TEXCOORD_0),J=D.accessor(p.attributes.JOINTS_0),I=D.accessor(p.indices),n=P.length/3;triangles+=I.length/3;assert.ok(n<65536);
  let light=0;for(let i=0;i<n;i++){const w=[0,1,2,3].map(k=>W[i*4+k]);const sum=w.reduce((a,b)=>a+b);if(Math.abs(sum-(sum>2?255:1))>1e-3)light++;for(let k=0;k<4;k++)assert.ok(J[i*4+k]<g.skins[0].joints.length);}
  assert.equal(light,0,'corners whose weights do not add up');for(let i=1;i<P.length;i+=3){hi=Math.max(hi,P[i]);lo=Math.min(lo,P[i]);}for(const i of I)assert.ok(i<n);assert.equal(N.length>=n*3&&U.length===n*2,true);
 }
 assert.ok(Math.abs(hi-1.6285)<.002&&Math.abs(lo)<.002,'from '+lo+' to '+hi);/* page v23: head 29,989, body with the looser shirt and hands of eight rings 41,836 (v21: 39,623), the corset 8,376; the old Rika's body and hair are 58 thousand */assert.ok(triangles>79e3&&triangles<81e3,'triangles '+triangles);
 const names=new Set(g.skins[0].joints.map(i=>g.nodes[i].name.replace('mixamorig:','')));for(const need of ['Hips','Spine2','Neck','Head','LeftHandThumb3','RightHandPinky3','cloth_sk0A','cloth_sk7B','bust_L','bust_R','cloth_puffL','half_foreR','fold_L','scapulaL','trapR','deltL','sleeveR','pitL','axfrontR','axrearL','cloth_bl0','cloth_bl7','cloth_puffR7','cloth_colL','cloth_lace'])assert.ok(names.has(need),need);
 assert.deepEqual(g.animations.map(a=>a.name),['Idle_Stand']);
});

test('her sheath: one mesh in metres, its mouth at nothing and its point 73.8 cm down, a picture of its own',only,async()=>{
 await MeshoptDecoder.ready;const D=readGlb(readFileSync(at('sheath.glb'))),g=D.gltf,parts=g.meshes.flatMap(mesh=>mesh.primitives);assert.equal(parts.length,1);assert.equal(g.materials[0].name,'rika-scabbard');const P=D.accessor(parts[0].attributes.POSITION);let hi=-9,lo=9,wide=0;for(let i=0;i<P.length;i+=3){hi=Math.max(hi,P[i+1]);lo=Math.min(lo,P[i+1]);wide=Math.max(wide,Math.abs(P[i]));}
 assert.ok(Math.abs(hi)<.002&&Math.abs(lo+.738)<.002&&wide<.04,[hi,lo,wide].join());assert.ok(!g.skins?.length);assert.equal(g.images[g.textures[0].extensions.KHR_texture_basisu.source].mimeType,'image/ktx2');
});

test('the film over her face has every expression, look, lid and mouth the code asks for',only,()=>{
 const data=unpackFace(json('faces.json')),{eyes,mouth}=data.cells;
 for(const name of ['smile','warm','sad','worried','angry','pain','surprised']){assert.ok(eyes[FACES[name].eyes],name);assert.ok(mouth[FACES[name].mouth],name+' mouth');}
 for(const name of ['tired','closed','half','raise','left','right','lid-low','lid-half','lid-closed'])assert.ok(eyes[name],name);for(const name of ['A','E','O','e','o','S','s'])assert.ok(mouth[name],name);
 // no two drawings share a point of the picture (the half shut eyes are one drawing under two names)
 const seen=new Map();for(const [part,list] of Object.entries(data.cells))for(const [name,[x,y,w,h]] of Object.entries(list)){
  assert.ok(x>=0&&y>=0&&x+w<=1&&y+h<=1,name);const key=[x,y].join();if(seen.has(key))continue;
  for(const [other,[X,Y,W,H]] of seen.values())assert.ok(x>=X+W||x+w<=X||y>=Y+H||y+h<=Y,part+' '+name+' lies on '+other);seen.set(key,[part+' '+name,[x,y,w,h]]);
 }
 /* what createFaceSheet makes of it (her mouth changes at once: one layer; her lids have a net of their own) */assert.ok(!data.joints,'it hangs from her head alone');const triangles=faceData(data,null,true).data.indices.length/3;assert.ok(triangles>4000&&triangles<9000,'triangles '+triangles);
});

async function room(t){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',Math.PI/2,1.4,1.2,new Vector3(0,1.4,0),scene);t.after(()=>{scene.dispose();engine.dispose();});
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented|ERR_|XMLHttp/.test(String(a.at(-1)?.message??a.at(-1))))warn(...a);};t.after(()=>{console.warn=warn;});
 await decoders();await files.openRikaFiles({fetch:fromDisk,ahead:false});return {scene,engine};
}
async function body(scene){
 const model=await bareCast.load(scene,at('rika.glb'));let hi=0;for(const m of model.meshes)if(m.getTotalVertices()){const p=m.getVerticesData('position');for(let i=1;i<p.length;i+=3)hi=Math.max(hi,p[i]);}
 // (without paint the materials are not there: the head is told by its material's name, so give it one)
 const {PBRMaterial}=await import('@babylonjs/core/Materials/PBR/pbrMaterial.js');model.meshes.filter(m=>m.getTotalVertices()).forEach((m,i)=>{m.material=new PBRMaterial(['rika-head','rika-body','rika-corset'][i],scene);});
 const world=createDirectCastWorld({scene,lighting:null,shadows:null},{id:'moonforest-rika-new',url:'x',height:hi,size:1.64/hi,look:PAINTED_LOOK},{load:async()=>model,initializeDecoders:decoders}),record=await world.add('rika'),root=record.encounter.actor;
 record.living??=createLiving({scene,nodes:record.encounter.asset.transformNodes,root,lids:null});record.living.lead();return {world,record,root};
}

test('she blinks, speaks, feels and looks at somebody with eyes that are hers',only,async t=>{
 const {scene}=await room(t),{record,root}=await body(scene),plain=record.living,living=await wearFace({scene,record,root,wait:50});assert.ok(living&&record.living===living&&living!==plain);const sheet=living.lids;assert.ok(sheet?.phrased,'a mouth that goes word by word');
 assert.equal(sheet.mesh.isVisible,false,'at rest nothing lies on her face');assert.ok(living.eyes.known);
 // the middle between her eyes is where it is painted, and she looks straight ahead as she is bound
 const eye=new Vector3(),way=new Vector3();record.sampler.sample([{clipId:'Idle_Stand',time:0,weight:1}],0);root.computeWorldMatrix(true);living.eyes.at(eye,true);living.eyes.way(way,true);assert.ok(Math.abs(eye.x)<.02&&Math.abs(eye.y-1.48)<.02&&eye.z>.06&&eye.z<.13,'eyes '+eye);assert.ok(way.z>.93,'looks '+way);
 let stages=new Set();for(let i=0;i<60*14;i++){living.update(1/60);stages.add(sheet.stage);}assert.ok(stages.has(-1)&&stages.has(2),'she never shut her eyes: '+[...stages]);
 const said=new Set();living.speak(2.2,null,'아가 오래 우리 여기 있었어.');for(let i=0;i<150;i++){living.update(1/60);const cell=sheet.mesh.isVisible;said.add(cell);}assert.ok(said.has(true),'her mouth never opened');assert.equal(living.speaking,false);
 for(const name of ['worried','angry','pain','smile']){living.face(name,{blend:0});living.update(1/60);assert.equal(sheet.face,name);assert.equal(sheet.mesh.isVisible,true);}living.face('neutral',{blend:0});for(let i=0;i<4;i++)living.update(1/60);
 // Somebody to her left, a little lower: the face goes there and not past it.
 const to=new Vector3(1.2,1.25,1.1);let miss=9;for(let i=0;i<220;i++){record.sampler.sample([{clipId:'Idle_Stand',time:0,weight:1}],0);root.computeWorldMatrix(true);living.watch(to);living.update(1/60);}
 living.eyes.at(eye,true);living.eyes.way(way,true);const d=to.subtract(eye).normalize();miss=Math.acos(Math.min(1,Vector3.Dot(d,way)))*57.3;assert.ok(miss<4,'looks past by '+miss.toFixed(1)+' degrees');
});

test('story and rival ask for lids and mouth as they always did, and get those of the body she wears',only,async t=>{
 const {scene}=await room(t),{record,root}=await body(scene);await wearFace({scene,record,root,wait:50});const model={meshes:[],transformNodes:[],rikaNew:{face:()=>heroFace(()=>record.living)}},made=await createHeroBlink({scene,model});
 made.speak(1.2,'그래.');assert.equal(made.speaking,true);made.speak(0);assert.equal(made.speaking,false);made.update(1/60,true,true);for(let i=0;i<120;i++)record.living.update(1/60);assert.equal(made.stage,2,'asleep, her eyes are shut');
 made.update(1/60,true,false);for(let i=0;i<200;i++)record.living.update(1/60);assert.ok(made.stage<2);made.dispose();
 // Without the other body nothing is different: no face in this model, no lids.
 assert.equal(await createHeroBlink({scene,model:{meshes:[],transformNodes:[]}}),null);
});

test('four bodies made and let go leave nothing behind',only,async t=>{
 const {scene}=await room(t),count=()=>['meshes','materials','textures','skeletons','transformNodes','geometries'].map(k=>scene[k].length).concat(scene.onBeforeRenderObservable.observers.length,scene.onDisposeObservable.observers.length);
 const once=async()=>{const {world,record,root}=await body(scene);await wearFace({scene,record,root,wait:20});record.living.dispose();record.living=null;world.remove();for(const m of scene.materials.slice())if(/^rika-/.test(m.name))m.dispose();};
 // (the engine takes its own observers away a moment later, or with the next picture)
 const settled=async()=>{for(let i=0;i<2;i++){await new Promise(done=>setTimeout(done,20));scene.render();}await new Promise(done=>setTimeout(done,20));return count();};await once();const first=await settled();for(let i=0;i<3;i++)await once();assert.deepEqual(await settled(),first);
});

test('her feelings belong to lines of her own that are there, and to faces she has; the words stay as they are',()=>{
 let all=0;for(const [id,moods] of Object.entries(HERO_MOODS))for(const [index,mood] of Object.entries(moods)){const line=DIALOGUES[id]?.[index];assert.equal(line?.who,'나',id+' '+index);assert.ok(FACES[mood]&&mood!=='neutral',mood);all++;}
 const copy=structuredClone(DIALOGUES),before=JSON.stringify(copy).length;assert.equal(giveMoods(copy),all);for(const [id,lines] of Object.entries(copy))lines.forEach((line,i)=>assert.equal(line.text,DIALOGUES[id][i].text));assert.ok(JSON.stringify(copy).length>before);
 assert.ok(all>30&&all<Object.values(DIALOGUES).flat().filter(line=>line.who==='나').length*.7,'most of the time she keeps her face: '+all);
});

test('what she only thinks she thinks with her lips shut',()=>{
 const heard=[],living={speak:(...a)=>heard.push(a),shut(){},speaking:false,face(){}},made=heroFace(()=>living);made.speak(2,'(저 덩치… 고블린들을 부리던 놈이야.)','angry');made.speak(2,'그래, 이따 보자.','smile');assert.deepEqual(heard.map(a=>[a[0],a[1]]),[[0,'angry'],[2,'smile']]);
});

test('when her head is turned her eyes go ahead of it, once, and never in a blow',only,async t=>{
 const {scene}=await room(t),{record,root}=await body(scene),living=await wearFace({scene,record,root,wait:50}),head=record.encounter.asset.transformNodes.find(n=>/:Head$/.test(n.name)),{Quaternion}=await import('@babylonjs/core');
 const cells=JSON.parse(files.text('faces.json')).cells.eyes,rest=()=>{record.sampler.sample([{clipId:'Idle_Stand',time:0,weight:1}],0);root.computeWorldMatrix(true);};assert.ok(cells.left&&cells.right);
 living.set({look:false,breath:0});   // she has no wish of her own to look about here
 // the head turned about the world's up by so many radians, as a gaze layer does it
 const turn=yaw=>{rest();const p=head.parent;p.computeWorldMatrix(true);const q=Quaternion.Inverse(p.absoluteRotationQuaternion).multiply(Quaternion.RotationAxis(Vector3.Up(),yaw)).multiply(p.absoluteRotationQuaternion);head.rotationQuaternion=q.multiply(head.rotationQuaternion);head.markAsDirty();head.computeWorldMatrix();};
 const run=(speed,seconds)=>{let yaw=0,shown=0,frames=Math.round(seconds*60);for(let i=0;i<20;i++){turn(0);living.update(1/60);}for(let i=0;i<frames;i++){yaw=Math.min(.6,yaw+speed/60);turn(yaw);living.update(1/60);if(living.lids.mesh.isVisible&&living.lids.stage<0)shown++;}return shown/60;};
 const slow=run(1.6,1.2);assert.ok(slow>.12&&slow<=EYES_FIRST.hold+.06,'eyes ahead for '+slow);assert.equal(run(9,.3),0,'a blow');assert.equal(run(.1,1),0,'hardly a turn');
});

// One png as a browser reads it: every piece with the sum it was written with, or it shows nothing (the grey point had a wrong one until 12-30 13:55: four errors in the console, four textures without a picture).
function png(uri){const b=Buffer.from(uri.slice(uri.indexOf(',')+1),'base64'),parts={};for(let i=8;i<b.length;){const n=b.readUInt32BE(i),name=b.toString('latin1',i+4,i+8);assert.equal(crc32(b.subarray(i+4,i+8+n)),b.readUInt32BE(i+8+n),name+': its sum is wrong');parts[name]=b.subarray(i+8,i+8+n);i+=12+n;}return {wide:parts.IHDR.readUInt32BE(0),high:parts.IHDR.readUInt32BE(4),rows:[...inflateSync(parts.IDAT)]};}
test('the old skin’s four pictures, shield and standard sword stay away while nobody sees them, and her glTF comes packed; meshes, bones, clips and every name are what they were',{skip:!existsSync(new URL('../public/assets/warrior-v3-mobile2k.json',import.meta.url))&&!process.env.OLD_ASSETS?'public/assets is not in this checkout (OLD_ASSETS=…/public/assets/)':false},async()=>{
 const assets=process.env.OLD_ASSETS?new URL('file://'+process.env.OLD_ASSETS):new URL('../public/assets/',import.meta.url),{BONES_OF,GEAR,GEAR_FILES,UNSEEN,UNSEEN_FILES,bareGltf,bareModel,spare}=await import('../src/v03/rika-new/old-skin.js'),file=path=>path.split('/').at(-1);
 const packed=JSON.parse(readFileSync(new URL('../src/v03/rika-new/files/old-bones.json',import.meta.url),'utf8')),pictures=/basisu|webp/,plain=list=>list?.filter(name=>!pictures.test(name));
 for(const [name,least] of [['warrior-v3-mobile2k',7.8e6],['warrior-v3-mobile4k',19e6],['warrior-v3-mobile2k-rgba',9e6]]){
  const config=JSON.parse(readFileSync(new URL(name+'.json',assets))),less=spare(config),gone=config.resources.filter(path=>!less.resources.includes(path)),url=new URL(config.model,assets),was=JSON.parse(readFileSync(url)),now=structuredClone(was),{gear,...rest}=less;
  // four pictures of her skin, the paintings of shield and standard sword, the glTF itself; the list says where the two paintings lie, for the day one of the two is worn (equipment.js)
  assert.equal(gone.length,7,name);assert.deepEqual({...rest,resources:0},{...config,resources:0});const size=path=>readFileSync(new URL(path,assets)).length,weight=list=>list.reduce((sum,path)=>sum+size(path),0);
  const skin=was.images.filter(image=>UNSEEN.test(image.name)).map(image=>file(image.uri)),worn=was.images.filter(image=>GEAR[image.name]);assert.equal(skin.length,4);assert.equal(worn.length,2);
  // exactly the pictures that are taken out of the model are those that are not fetched, and with them the model's own file
  assert.deepEqual(gone.map(file).sort(),[...skin,...worn.map(image=>file(image.uri)),file(config.model)].sort(),name);assert.ok(BONES_OF.has(file(config.model)));for(const one of skin)assert.ok(UNSEEN_FILES.has(one));
  assert.deepEqual(gear.map(file).sort(),worn.map(image=>file(image.uri)).sort());for(const image of worn)assert.ok(GEAR_FILES[GEAR[image.name]].includes(file(image.uri)),image.name);
  assert.ok(weight(gone.filter(path=>skin.includes(file(path))))>least,name);assert.ok(weight(gear)>7.6e6,name+' shield and sword');
  assert.equal(bareGltf(now),6);for(const key of ['nodes','meshes','skins','animations','materials','accessors','bufferViews','buffers','samplers','scenes'])assert.deepEqual(now[key],was[key],key);assert.deepEqual(now.images.map(i=>i.name),was.images.map(i=>i.name));
  now.images.forEach((image,i)=>{if(!UNSEEN.test(image.name)&&!GEAR[image.name])assert.deepEqual(image,was.images[i]);else{assert.ok(image.uri.length<200);assert.deepEqual(png(image.uri),{wide:1,high:1,rows:[0,128,128,128,255]},'one grey point that can be read');}});assert.equal(now.textures.length,was.textures.length);for(const t of now.textures)assert.ok(t.source!==undefined||t.extensions);
  // the packed file (scripts/cast-rig/rika-new/bones.mjs) is what is left of each of the three, word for word; only that pictures of two packed kinds are in it is no longer said
  assert.deepEqual(packed,{...now,...(now.extensionsUsed?{extensionsUsed:plain(now.extensionsUsed)}:{}),...(now.extensionsRequired?{extensionsRequired:plain(now.extensionsRequired)}:{})},name);
  // where it does not come, she is read from her own file as before
  const asked=[],from=there=>async u=>{asked.push(file(String(u)));return there(String(u))?{ok:true,text:async()=>readFileSync(new URL(u),'utf8')}:{ok:false,status:404};};
  const own=await bareModel(url,{fetch:from(u=>!/old-bones/.test(u))});assert.deepEqual(asked,['old-bones.json',file(config.model)]);assert.deepEqual(JSON.parse(own.text.slice(5)),now);
 }
 for(const name of ['warrior-v3-mobile2k','warrior-v3-mobile4k']){const url=new URL(JSON.parse(readFileSync(new URL(name+'.json',assets))).model,assets),source=await bareModel(url,{fetch:async u=>({ok:true,text:async()=>readFileSync(new URL(u),'utf8')})});assert.match(source.text,/^data:\{/);assert.deepEqual(JSON.parse(source.text.slice(5)),packed,name);}
 // another model than was thought is loaded as ever
 assert.equal(await bareModel(new URL('http://x/y.gltf'),{fetch:async()=>({ok:true,text:async()=>'{"images":[{"name":"else","uri":"a.ktx2"}],"textures":[{"source":0}],"materials":[]}'})}),null);
});
