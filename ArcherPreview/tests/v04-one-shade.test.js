// The parts of a figure that hang on the same bones are one body in the shadow map (src/v03/one-shade.js): the same triangles over the same corners, number for number, one draw in
// place of several; and each part by itself again as soon as one of them would not be drawn as it was when it was joined.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ArcRotateCamera,DirectionalLight,HemisphericLight,MaterialPluginBase,Matrix,MeshBuilder,NullEngine,PBRMaterial,RawTexture3D,Scene,ShadowGenerator,TransformNode,Vector3,VertexBuffer} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {coverPreparation} from '../src/boss-preparation.js';
import {castSpec,createDirectCastWorld} from '../src/v03/cast-direct.js';
import {lightenCast} from '../src/v03/cast-lighter.js';
import {isRuntimeOutline} from '../src/character-outlines.js';
import {SHADOW_LOD_CAMERA,selectShadowLod} from '../src/shadow-lod.js';
import {joinCarried,joiningShades,joinShades,setCarried,setOneShade} from '../src/v03/one-shade.js';
import {prepareShadowFade,setShadowFade} from '../src/village-shadow-fade.js';
import {setShadowLane,setDrawLane,laneCounts} from '../src/draw-lane.js';
import {MOVERS} from '../src/shadow-sight.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {markStaticShadowCaster} from '../src/static-shadow-cache.js';
import {compareFrames} from './helpers/gl-ledger.js';
import {createYard} from './helpers/ledger-village.js';

await MeshoptDecoder.ready;
MeshoptCompression._Default={decodeGltfBufferAsync:async(input,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,input,mode,filter);return out;},dispose(){}};
async function load(scene,url){
 const container=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(url)),'',{skipMaterials:true,fileName:'cast.glb'}),extra=new Set();
 for(const mesh of container.meshes)if(mesh.getTotalVertices()>0){const paint=new PBRMaterial('paint-'+mesh.name,scene);extra.add(paint);mesh.material=paint;}
 container.addAllToScene();const nodes=new Set([...container.meshes,...container.transformNodes]),meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes:[...nodes].filter(node=>!nodes.has(node.parent)),own:m=>extra.add(m),
  dispose(){for(const g of container.animationGroups)g.dispose();for(const m of meshes)if(!m.isDisposed())m.dispose(false,false);container.dispose();for(const m of extra)m.dispose(false,false);extra.clear();}};
}
const KINDS=['position','normal','matricesIndices','matricesWeights'];
// A corner as the graphics chip reads it: four floats at most, from whatever they are kept in.
const F=new Float32Array(1),raw=(mesh,kind)=>{const v=mesh.geometry.getVertexBuffer(kind),d=v.getData(),b=d instanceof ArrayBuffer?new Uint8Array(d):ArrayBuffer.isView(d)?new Uint8Array(d.buffer,d.byteOffset,d.byteLength):new Uint8Array(Float32Array.from(d).buffer),view=new DataView(b.buffer,b.byteOffset,b.byteLength),wide={5120:1,5121:1,5123:2,5126:4}[v.type],read={5120:o=>view.getInt8(o),5121:o=>view.getUint8(o),5123:o=>view.getUint16(o,true),5126:o=>view.getFloat32(o,true)}[v.type],most=v.normalized?{5120:127,5121:255,5123:65535}[v.type]:1;
 return i=>Array.from({length:v.getSize()},(_,k)=>{F[0]=Math.max(v.normalized?-1:-Infinity,read(v.byteOffset+i*v.byteStride+k*wide)/most);return F[0];}).join(' ');};

for(const id of ['apprentice-elena','joachim'])test(id+': the same triangles over the same corners, number for number',async()=>{
 const engine=new NullEngine({renderWidth:844,renderHeight:390}),scene=new Scene(engine);scene.activeCamera=new ArcRotateCamera('c',0,1.2,8,new Vector3(0,1,0),scene);
 const shadows=new ShadowGenerator(256,new DirectionalLight('sun',new Vector3(-.4,-1,-.3),scene));shadows.usePercentageCloserFiltering=true;shadows.normalBias=.02;shadows.isReady=()=>true;
 const world={scene,shadows,gameplayV03:true,touchDevice:true},spec=castSpec(id),direct=createDirectCastWorld(world,spec,{load,initializeDecoders:async()=>{}}),uncover=coverPreparation(),record=await direct.add('one',{position:[0,0,0]});uncover();
 const bodies=record.encounter.asset.meshes.filter(mesh=>mesh.getTotalVertices()&&!isRuntimeOutline(mesh));for(const mesh of bodies){prepareShadowFade(mesh);shadows.addShadowCaster(mesh,false);}
 const before={meshes:scene.meshes.length,geometries:scene.geometries.length},lighter=lightenCast(world,record,spec.height);await lighter.settled;
 assert.equal(lighter.joined,1,bodies.map(m=>m.name+' '+m.skeleton?.uniqueId).join());const next=()=>{scene._renderId++;},shown=()=>{next();return bodies.map(selectShadowLod);};
 const first=shown(),one=first.find(mesh=>/one shade/.test(mesh?.name??'')),parts=bodies.filter((_,i)=>first[i]===one||first[i]===null);
 assert.ok(one&&parts.length>1);assert.equal(first.filter(mesh=>mesh===one).length,1,'one brings it');assert.ok(one.skeleton===parts[0].skeleton&&one.getWorldMatrix()===parts[0].getWorldMatrix());assert.ok(one.isBlocked,'never drawn on its own');
 // Every triangle, in the order of the parts.
 const mine=one.getIndices(),own=KINDS.map(kind=>raw(one,kind));let at=0;
 for(const mesh of parts){const list=(mesh.metadata.shadowStandIn??mesh).getIndices(),from=KINDS.map(kind=>raw(mesh,kind));for(let i=0;i<list.length;i++,at++)for(let k=0;k<KINDS.length;k++)if(own[k](mine[at])!==from[k](list[i]))assert.fail(`${mesh.name} ${KINDS[k]} corner ${i}`);}
 assert.equal(at,mine.length);const all=parts.reduce((n,m)=>n+m.getTotalVertices(),0);assert.ok(one.getTotalVertices()<all*.6,`${one.getTotalVertices()} corners of ${all}`);assert.equal(new Set(mine).size,one.getTotalVertices(),'no corner without a triangle');assert.equal(new Set(Array.from({length:one.getTotalVertices()},(_,i)=>own.map(read=>read(i)).join('/'))).size,one.getTotalVertices(),'none of them twice');
 const used=parts.reduce((n,m)=>n+new Set((m.metadata.shadowStandIn??m).getIndices()).size,0);
 console.log(`${id}: ${parts.length} parts, ${mine.length/3} triangles, ${one.getTotalVertices()} corners (${used} before, of ${all}), ${(one.geometry.getVertexBuffer('position').byteStride*one.getTotalVertices()/1024).toFixed(0)} KB`);
 // Who asks first brings it, the others nothing; each map anew.
 next();const turned=[...parts].reverse().map(selectShadowLod);assert.deepEqual(turned.map(m=>m===one),turned.map((_,i)=>i===0));assert.ok(turned.slice(1).every(m=>m===null));
 // One of them is not as it was: each by itself.
 const single=what=>{const now=shown();assert.ok(!now.includes(one)&&!now.includes(null),what);},whole=what=>assert.ok(shown().includes(one),what),[a,b]=parts,keep={};
 for(const [what,change,back] of [
  ['hidden',()=>{b.isVisible=false;},()=>{b.isVisible=true;}],['switched off',()=>b.setEnabled(false),()=>b.setEnabled(true)],['half seen',()=>{a.visibility=.5;},()=>{a.visibility=1;}],['another paint',()=>{keep.m=b.material;b.material=a.material;},()=>{b.material=keep.m;}],['a clear paint',()=>{b.material.alpha=.5;},()=>{b.material.alpha=1;}],
  ['seen from one side',()=>{a.material.backFaceCulling=!a.material.backFaceCulling;},()=>{a.material.backFaceCulling=!a.material.backFaceCulling;}],['moved',()=>{b.position.x+=.01;},()=>{b.position.x=keep.x;}],['a shadow that goes',()=>setShadowFade(b,.5),()=>setShadowFade(b,1)],['other triangles',()=>{keep.s=b.metadata.shadowStandIn;keep.i=(keep.s??b).geometry.getIndices();(keep.s??b).geometry._indices=Array.from(keep.i);},()=>{(keep.s??b).geometry._indices=keep.i;}],['off the list',()=>shadows.removeShadowCaster(b),()=>shadows.addShadowCaster(b,false)],['other corners',()=>{keep.p=b.geometry.getVertexBuffer('position');b.setVerticesData('position',b.getVerticesData('position'),false);},null],
 ]){keep.x??=b.position.x;change();single(what);if(back){back();whole('back from: '+what);}}
 lighter.entire(true);single('whole at every distance');lighter.dispose();
 // He goes while his parts are being joined: nothing is left of it.
 {for(const steps of [0,1,3]){const again=lightenCast(world,record,spec.height);await again.settled;const work=joiningShades(shadows,bodies),count=scene.meshes.length;for(let i=0;i<steps;i++)assert.ok(!work.next().done);const kept=b.geometry._vertexBuffers.position;b.geometry._vertexBuffers.position=Object.create(kept);let last;do last=work.next();while(!last.done);b.geometry._vertexBuffers.position=kept;assert.equal(last.value.made.length,steps===0?1:0,'after '+steps+' steps');last.value.dispose();assert.equal(scene.meshes.length,count);again.dispose();}}
assert.deepEqual({meshes:scene.meshes.length,geometries:scene.geometries.length},before);assert.ok(shown().every((mesh,i)=>mesh===bodies[i]));assert.ok(bodies.every(mesh=>!mesh.metadata.oneShade));scene.dispose();engine.dispose();
});

// A part of a paint as look/wet-shade.js is one: two kinds of numbers a corner that come long after the first draw, two pictures with depth, eight numbers of four for every figure.
const EIGHT=['wetA','wetB','wetC','wetD','wetE','wetF','wetG','wetH'];
class Late extends MaterialPluginBase{
 constructor(paint,pictures){super(paint,'Late',338,{LATE_NUMBERS:true},true,false);this.pictures=pictures;this.registerForExtraEvents=true;this._enable(true);}
 getClassName(){return 'Late';}getSamplers(list){list.push('wetGrain','wetFall');}getAttributes(list){list.push('wetMask','wetRun');}
 getUniforms(){return {ubo:EIGHT.map(name=>({name,size:4,type:'vec4'})),vertex:'uniform vec4 wetA;',fragment:EIGHT.map(name=>`uniform vec4 ${name};`).join('')};}
 bindForSubMesh(buffer){buffer.setTexture('wetGrain',this.pictures[0]);buffer.setTexture('wetFall',this.pictures[1]);}
 hardBindForSubMesh(buffer,scene,engine,part){const n=part.getRenderingMesh().uniqueId;for(let i=0;i<8;i++)buffer.updateFloat4(EIGHT[i],n,i,n*i,1);}
 getCustomCode(type){return type==='vertex'?{CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 wetMask;\nattribute vec4 wetRun;\nvarying vec4 vWet;',CUSTOM_VERTEX_MAIN_END:'vWet=wetMask+wetRun*wetA;'}:{CUSTOM_FRAGMENT_DEFINITIONS:'uniform mediump sampler3D wetGrain;uniform mediump sampler3D wetFall;varying vec4 vWet;',CUSTOM_FRAGMENT_BEFORE_LIGHTS:'surfaceAlbedo+=vWet.xyz*texture(wetGrain,vWet.xyz).x+texture(wetFall,vWet.xyz).x+wetB.x+wetC.x+wetD.x+wetE.x+wetF.x+wetG.x+wetH.x;'};}
}
test('the graphics chip gets one draw in place of two, with the same program, bones and numbers; everything else stays',async()=>{
 let pictures=null;const dress=(paint,tex)=>{const scene=paint.getScene();pictures??=[1,2].map(n=>new RawTexture3D(new Uint8Array(4*8).fill(n*40),2,2,2,5,scene,false,false));void tex;if(/^(body|head)-paint/.test(paint.name))new Late(paint,pictures);};
 const yard=await createYard({gloom:true,dress}),{scene,crowd,lighting:{shadows}}=yard,both=v=>{setDrawLane(v);setShadowLane(v);};
 // Two parts of one person on the same place, as a model comes out of its file.
 const people=crowd.slice(0,2);for(const {meshes:[body,head]} of people){head.bakeTransformIntoVertices(Matrix.Translation(0,.8,0));head.position.copyFrom(body.position);}
 yard.scene.customLODSelector=(mesh,camera)=>camera?.isShadowLodCamera?selectShadowLod(mesh):mesh.getLOD(camera);shadows.getShadowMap()._objectRenderer.cameraForLOD=SHADOW_LOD_CAMERA;
 for(let i=0;i<10;i++){yard.draw();await new Promise(go=>setTimeout(go,3));}
 const maps=frame=>frame.filter(e=>e.kind.startsWith('draw')&&!e.target.startsWith('0:')),rest=frame=>frame.filter(e=>e.target?.startsWith('0:'));
 for(const lane of [true,false]){
  both(lane);setOneShade(false);const joined=joinShades(shadows,people.flatMap(p=>p.meshes));assert.equal(joined.made.length,0,'off');setOneShade(true);const ones=joinShades(shadows,people.flatMap(p=>p.meshes));assert.equal(ones.made.length,2);
  for(let i=0;i<8;i++)yard.draw();const got=yard.frame();setOneShade(false);for(let i=0;i<8;i++)yard.draw();const single=yard.frame();setOneShade(true);
  const a=maps(got),b=maps(single);assert.equal(a.length,b.length-2,'two draws fewer');assert.deepEqual(compareFrames(rest(single),rest(got)),[],'the picture');
  // The joined one: like the first of the two in everything but its corners and their number.
  const triangles=e=>+e.args.split(',')[1]/3,bones=e=>e['texture boneSampler'];let found=0;
  for(const {mesh} of ones.made){
   const own=a.filter(e=>triangles(e)===mesh.getTotalIndices()/3&&e['uniform world']!==undefined&&e['texture boneSampler']===b.find(x=>x['uniform world']===e['uniform world'])?.['texture boneSampler']);
   for(const e of own){const pair=b.filter(x=>x['uniform world']===e['uniform world']&&bones(x)===bones(e));if(pair.length!==2)continue;found++;assert.equal(pair.reduce((n,x)=>n+triangles(x),0),triangles(e));for(const x of pair)for(const key of Object.keys(e))if(!/^(args|index|attribute)/.test(key))assert.equal(e[key],x[key],key);}
  }
  assert.ok(found>=2,'both people found: '+found);
  if(lane){const n=laneCounts.plainShade;yard.draw();assert.equal(laneCounts.plainShade,n,'by lane');}
  // One is half seen: his two parts by themselves, the other's still joined.
  people[0].meshes[1].visibility=.5;yard.draw();const now=maps(yard.frame());people[0].meshes[1].visibility=1;assert.equal(now.length,a.length,'his body alone (what is half seen throws no shadow here), and one for the other');
  // The body of one of them gets those further numbers now: another array of corners for him in the picture, the same body in the shadow map, and all of it as Babylon alone has it from empty caches.
  const {geometry}=people[lane?0:1].meshes[0],n=geometry.getTotalVertices(),truth=()=>{both(false);try{return yard.truth();}finally{both(lane);}},wet=frame=>rest(frame).filter(e=>e.kind.startsWith('draw')&&Object.keys(e).filter(key=>key.startsWith('attribute')).length===7).length,had=wet(yard.frame());
  assert.deepEqual(compareFrames(truth(),yard.frame()),[],'before the further numbers');
  for(const kind of ['wetMask','wetRun'])geometry.setVerticesBuffer(new VertexBuffer(yard.engine,Uint8Array.from({length:n*4},(_,i)=>(i*31+kind.length)%256),kind,false,false,4,false,0,4,VertexBuffer.UNSIGNED_BYTE,true,true));
  for(let i=0;i<3;i++){const after=yard.frame();assert.deepEqual(compareFrames(truth(),yard.frame()),[],'with them, picture '+i);assert.equal(wet(after),had+1,'he has two kinds more');assert.equal(maps(after).length,a.length,'one body in the map still');}
  if(lane){for(let i=0;i<40;i++)yard.draw();const n=laneCounts.native;yard.draw();assert.equal(laneCounts.native,n,'the whole picture by lane, his paint with its two pictures of depth too: '+JSON.stringify(laneCounts.why));}
  ones.dispose();yard.draw();assert.equal(maps(yard.frame()).length,b.length);
 }
 both(true);scene.dispose();yard.engine.dispose();
});

const names=one=>one?.parts.map(own=>own.mesh.name)??null;
test('what she carries is one body as well, wherever each thing hangs; what is put away, hidden or half seen is not in it',async()=>{
 const yard=await createYard({gloom:true}),{scene,crowd,lighting:{shadows}}=yard,both=v=>{setDrawLane(v);setShadowLane(v);},[she,he]=crowd,map=shadows.getShadowMap();
 const thing=(name,size,joint,x,turn)=>{const mesh=MeshBuilder.CreateCylinder(name,size,scene);mesh.material=new PBRMaterial(name+'-paint',scene);mesh.material.backFaceCulling=false;mesh.parent=joint;mesh.position.set(x,.6,.1);mesh.rotation.set(turn,x,.4);prepareShadowFade(mesh);shadows.addShadowCaster(mesh,false);return mesh;};
 const sword=thing('sword',{height:1,diameter:.05,tessellation:7},she.joints[12],.4,.3),shield=thing('shield',{height:.1,diameter:.6,tessellation:9},she.joints[20],-.4,1),belt=thing('belt',{height:.1,diameter:.4,tessellation:11},she.joints[3],0,0),lone=thing('lone',{height:.3,diameter:.3,tessellation:13},he.joints[5],.2,0),things=[sword,shield,belt],loose=MeshBuilder.CreateBox('loose',{size:.4},scene);
 loose.material=lone.material;shadows.addShadowCaster(loose,false);
 yard.scene.customLODSelector=(mesh,camera)=>camera?.isShadowLodCamera?selectShadowLod(mesh):mesh.getLOD(camera);map._objectRenderer.cameraForLOD=SHADOW_LOD_CAMERA;
 for(let i=0;i<10;i++){yard.draw();await new Promise(go=>setTimeout(go,3));}
 const maps=frame=>frame.filter(e=>e.kind.startsWith('draw')&&!e.target.startsWith('0:')),rest=frame=>frame.filter(e=>e.target?.startsWith('0:')),count={meshes:scene.meshes.length,geometries:scene.geometries.length,textures:scene.textures.length,skeletons:scene.skeletons.length,roots:scene.rootNodes.length};
 for(const lane of [true,false]){
  both(lane);setCarried(false);const carried=joinCarried(shadows,scene,()=>map.renderList);const settle=n=>{for(let i=0;i<n;i++){carried.look();yard.draw();}};settle(100);assert.equal(carried.made.length,0,'off');const alone=yard.frame();
  setCarried(true);settle(59);assert.equal(carried.made.length,0,'not before it has been quiet for a second');settle(60);assert.equal(carried.made.length,1,'hers; he has one thing, and the loose one is nobody\'s');
  const [one]=carried.made,{mesh}=one,places=()=>Array.from(mesh.skeleton._transformMatrices),world=m=>Array.from(m.getWorldMatrix().m,Math.fround);assert.deepEqual(names(one),things.map(m=>m.name));assert.ok(!scene.meshes.includes(mesh)&&!scene.skeletons.includes(mesh.skeleton));
  // Every corner of every triangle: where it was, and whose it is.
  {const mine=mesh.getIndices(),own=[...['position','normal'],'matricesIndices','matricesWeights'].map(kind=>raw(mesh,kind));let at=0;things.forEach((t,k)=>{const from=['position','normal'].map(kind=>raw(t,kind)),list=t.getIndices();for(let i=0;i<list.length;i++,at++){assert.equal(own[0](mine[at]),from[0](list[i]));assert.equal(own[1](mine[at]),from[1](list[i]));assert.equal(own[2](mine[at]),k+' 0 0 0');assert.equal(own[3](mine[at]),'1 0 0 0');}});assert.equal(at,mine.length);}
  const got=yard.frame(),a=maps(got),b=maps(alone);assert.equal(a.length,b.length-2,'one draw for three');assert.deepEqual(compareFrames(rest(alone),rest(got)),[],'the picture');assert.deepEqual(places(),[...things.flatMap(world),1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);assert.deepEqual(world(mesh),[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  // The draw itself: the program of a skin, over these places, and otherwise what the things had.
  const its=a.filter(e=>+e.args.split(',')[1]===mesh.getTotalIndices()),old=b.filter(e=>+e.args.split(',')[1]===sword.getTotalIndices());assert.equal(its.length,1);assert.equal(old.length,1);for(const key of Object.keys(old[0]))if(!/^(args|index|attribute|program|uniform world)/.test(key)&&key in its[0])assert.equal(its[0][key],old[0][key],key);assert.ok(its[0]['texture boneSampler']);
  if(lane){const n=laneCounts.plainShade;yard.draw();assert.equal(laneCounts.plainShade,n,'by lane');}
  // The sword goes to another joint, and she turns round: the places follow.
  sword.parent=she.joints[4];sword.position.y=-.2;she.root.rotation.y+=.7;she.joints[20].rotationQuaternion.y=.3;yard.draw();yard.draw();assert.deepEqual(places().slice(0,48),things.flatMap(world));assert.equal(maps(yard.frame()).length,a.length,'the sword elsewhere');
  // One of the three as it was not when they were joined. now: what is drawn of it; the others stay one.
  // (and the one body is drawn as ever: which sides, what depth, which program)
  const state=frame=>JSON.stringify(maps(frame).filter(e=>+e.args.split(',')[1]===mesh.getTotalIndices()).map(e=>Object.entries(e).filter(([key])=>key!=='texture boneSampler').sort())),usual=state(yard.frame());assert.ok(usual.length>40);
  const away=i=>{const m=places().slice(16*i,16*i+16);return m[0]<.01&&m[12]>1e6;};const keep={};
  for(const [what,change,back,now] of [
   ['hidden',()=>{sword.isVisible=false;},()=>{sword.isVisible=true;},0],['put away',()=>sword.setEnabled(false),()=>sword.setEnabled(true),0],['half seen',()=>{sword.visibility=.5;},()=>{sword.visibility=1;},0],['of clear paint',()=>{sword.material.alpha=.5;},()=>{sword.material.alpha=1;},0],// (back in the order they had)
   ['off the list',()=>shadows.removeShadowCaster(sword),()=>{for(const one of things){shadows.removeShadowCaster(one);shadows.addShadowCaster(one,false);}},0],
   ['a shadow that goes',()=>setShadowFade(sword,.5),()=>setShadowFade(sword,1),1],['out of shape',()=>{sword.scaling.y=1.15;},()=>{sword.scaling.y=1;},1],['seen from one side',()=>{sword.material.backFaceCulling=true;},()=>{sword.material.backFaceCulling=false;},1],
   // (Babylon draws a list of nothing)
   ['no triangles any more',()=>{keep.i=sword.getIndices();sword.setIndices([]);},()=>{sword.setIndices(keep.i);},1],
  ]){
   change();yard.draw();yard.draw();yard.draw();const seen=yard.frame(),n=maps(seen).length;assert.ok(away(0)&&!away(1)&&!away(2),what);assert.equal(n,a.length+now,what);assert.equal(state(seen),usual,'the other two, '+what);back();yard.draw();yard.draw();yard.draw();assert.ok(!away(0),'back from: '+what);assert.equal(maps(yard.frame()).length,a.length,'back from: '+what);
  }
  // Only one is left: by itself.
  sword.isVisible=belt.isVisible=false;yard.draw();yard.draw();const last=maps(yard.frame());assert.ok(last.every(e=>+e.args.split(',')[1]!==mesh.getTotalIndices()));assert.equal(last.length,a.length);sword.isVisible=belt.isVisible=true;
  // The graphics context is lost and comes back: the same again.
  if(lane){await yard.lose();for(let i=0;i<10;i++)yard.draw();const again=maps(yard.frame());assert.equal(again.length,a.length);assert.ok(again.some(e=>+e.args.split(',')[1]===mesh.getTotalIndices()));}
  // A new shield: a second later it is with the others, and the old body is gone.
  const other=thing('shield-2',{height:.1,diameter:.7,tessellation:15},she.joints[21],-.3,.6);settle(130);assert.deepEqual(names(carried.made[0]),[...things,other].map(m=>m.name));assert.ok(mesh.isDisposed());const four=maps(yard.frame()).length;assert.equal(four,a.length);
  other.dispose();yard.draw();assert.equal(maps(yard.frame()).length,a.length,'three of four');settle(130);assert.deepEqual(names(carried.made[0]),things.map(m=>m.name));
  carried.release();yard.draw();assert.equal(maps(yard.frame()).length,b.length);assert.ok(things.every(m=>!m.metadata.oneShade));sword.parent=she.joints[12];sword.position.y=.6;she.root.rotation.y-=.7;she.joints[20].rotationQuaternion.y=0;
  assert.deepEqual({meshes:scene.meshes.length,geometries:scene.geometries.length,textures:scene.textures.length,skeletons:scene.skeletons.length,roots:scene.rootNodes.length},count);
 }
 both(true);scene.dispose();yard.engine.dispose();
});

test('the lighting of the story joins them by itself, and holds nobody when the map is another one',()=>{
 const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);scene.activeCamera=new ArcRotateCamera('c',0,1.2,8,new Vector3(0,1,0),scene);
 const key=new DirectionalLight('key',new Vector3(.3,-1,.5),scene),shadows=new ShadowGenerator(64,key),lighting=new SceneLighting(scene,{key,ambient:new HemisphericLight('sky',Vector3.Up(),scene),rim:new HemisphericLight('rim',Vector3.Up(),scene),shadows,village:true,touchDevice:true,gameplayV03:true});
 shadows.isReady=()=>true;lighting.staticShadows={active:true,levels:0,waiting:null,readyFor:()=>true,releaseLists(){},invalidate(){},setShadowLodCamera(){}};
 const root=new TransformNode('she',scene),paint=new PBRMaterial('iron',scene);paint.backFaceCulling=false;const things=['sword','sheath','shield'].map((name,i)=>{const node=new TransformNode(name+'-joint',scene),mesh=MeshBuilder.CreateBox(name,{size:.2+i*.1},scene);node.parent=root;mesh.parent=node;mesh.material=paint;shadows.addShadowCaster(mesh,false);return mesh;});lighting.registerMeshes(things);
 // (a post under the same root that stands still for good has a map of its own)
 const post=MeshBuilder.CreateBox('post',{size:.4},scene);post.parent=root;post.material=paint;markStaticShadowCaster(post);shadows.addShadowCaster(post,false);
 const picture=n=>{for(let i=0;i<n;i++){scene._frameId++;scene._renderId++;shadows[MOVERS]();scene.onBeforeRenderObservable.notifyObservers(scene);}},bodies=()=>things.map(mesh=>selectShadowLod(mesh)),alone=()=>bodies().every((mesh,i)=>mesh===things[i]);
 picture(200);assert.deepEqual(names(lighting.carried.made[0]),['sword','sheath','shield']);assert.ok(selectShadowLod(post)===post);picture(1);{const [a,b,c]=bodies();assert.ok(/one shade/.test(a.name)&&b===null&&c===null);}
 // Not where every thing is drawn in its finest shape, not without shadows, not with the switch off; and back.
 setCarried(false);picture(1);assert.ok(alone());picture(20);assert.equal(lighting.carried.made.length,0);setCarried(true);picture(200);assert.equal(lighting.carried.made.length,1);
 lighting.releaseRenderLists();assert.equal(lighting.carried.made.length,0);picture(1);assert.ok(alone());assert.ok(things.every(mesh=>mesh.metadata.oneShade===undefined));
 lighting.setShadowLodEnabled(false);picture(200);assert.equal(lighting.carried.made.length,0);lighting.setShadowLodEnabled(true);picture(200);assert.equal(lighting.carried.made.length,1);
 // One of them goes for ever: the body made with it goes too, and the other two find together.
 things[1].dispose();picture(16);assert.equal(lighting.carried.made.length,0);picture(200);assert.deepEqual(names(lighting.carried.made[0]),['sword','shield']);
 scene.dispose();engine.dispose();
});
