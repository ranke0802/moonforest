// A small village on the stand-in graphics context (gl-ledger.js), made with the game's own modules: instanced scenery, painted ground, people of
// two skinned parts with their ink, three lights and a shadow map. `frame()` draws and returns the complete state of every draw; `truth()` is
// Babylon's own answer with every cache emptied first, so nothing wrong in a cache can hide.
import {ArcRotateCamera,Bone,Color3,DirectionalLight,Effect,Engine,HemisphericLight,Matrix,MeshBuilder,PBRMaterial,Quaternion,RawTexture,Scene,ShadowGenerator,Skeleton,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {createLedger,createStandIn} from './gl-ledger.js';
import '../../src/ready-check-skip.js';
import '../../src/still-pose-skip.js';
import {VillageGroundShade,applyVillageToon} from '../../src/village-toon.js';
import {prepareVillageInstancing} from '../../src/village-instancing.js';
import {prepareTreeOcclusion} from '../../src/tree-occlusion.js';
import {installVillageShadowFade,prepareShadowFade} from '../../src/village-shadow-fade.js';
import {installShadowReadyCache} from '../../src/shadow-ready-cache.js';
import {isolateCachedVertexArrays} from '../../src/static-shadow-cache.js';
import {attachCharacterOutlines} from '../../src/character-outlines.js';
import {applyNpcLook} from '../../src/npc-look.js';

export async function createYard({scenery=9,people=4,each=5,frames=45,recoverContext=true,dress=null,gloom=false,listen=null}={}){
 // listen: whoever keeps books of his own over the same calls (tile-chip.js) has to be there before the engine is made
 const ledger=createLedger();listen?.(ledger);const gl=createStandIn(ledger);
 const heard={},canvas=gl.canvas={width:780,height:360,clientWidth:780,clientHeight:360,getContext:()=>gl,addEventListener(name,f){(heard[name]??=[]).push(f);},removeEventListener(){},getBoundingClientRect:()=>({left:0,top:0,width:780,height:360})};
 const engine=new Engine(canvas,true,{stencil:true,loseContextOnDispose:false}),scene=new Scene(engine);engine.getCaps().parallelShaderCompile=undefined;
 const camera=new ArcRotateCamera('eye',-1.2,1.15,16,new Vector3(0,1,0),scene);camera.minZ=.1;camera.maxZ=160;
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const tex=(n,size=2)=>{const t=RawTexture.CreateRGBATexture(new Uint8Array(size*size*4).fill(n%255),size,size,scene,false,false);t.anisotropicFilteringLevel=4;return t;};
 scene.environmentBRDFTexture=tex(77);scene.fogMode=Scene.FOGMODE_LINEAR;scene.fogStart=40;scene.fogEnd=80;scene.fogColor=new Color3(.5,.6,.7);
 const ambient=new HemisphericLight('ambient',new Vector3(0,1,.3),scene),key=new DirectionalLight('key',new Vector3(-.4,-1,-.6),scene),rim=new DirectionalLight('rim',new Vector3(.5,-.4,.8),scene);key.position=new Vector3(8,20,12);key.autoUpdateExtends=false;key.shadowMinZ=1;key.shadowMaxZ=60;key.orthoLeft=key.orthoBottom=-20;key.orthoRight=key.orthoTop=20;
 const shadows=new ShadowGenerator(512,key);shadows.usePercentageCloserFiltering=true;installVillageShadowFade(shadows);
 const lighting={ambient,key,rim,shadows,direction:new Vector3(.4,.8,.45).normalize(),shadowsActive:true};
 scene.metadata={v03Remaster:{active:true,mapId:'village',groundTint:[1,.98,.94],sunTint:[1.02,1,.95],groundShadowTint:[.6,.66,.8],shadowTint:[.58,.64,.8],satBoost:1.05,topLift:.1,fogIntensity:.2,skyNight:0,rainIntensity:0,caveApproach:0,farClipStart:60,farClipEnd:78,fireflyLight:null}};
 const floorPaint=new StandardMaterial('floor-paint',scene);floorPaint.diffuseTexture=tex(130);floorPaint.specularColor=new Color3(0,0,0);new VillageGroundShade(floorPaint,lighting);
 const floor=MeshBuilder.CreateGround('floor',{width:120,height:120},scene);floor.material=floorPaint;floor.receiveShadows=true;floor.freezeWorldMatrix();
 const sources=[],instances=[],farther=[];
 for(let i=0;i<scenery;i++){
  const source=MeshBuilder.CreateBox('scenery'+i,{size:.6+rnd()},scene),paint=new PBRMaterial('scenery-paint'+i,scene);paint.albedoTexture=tex(20+i*5);paint.metallic=0;paint.roughness=1;source.material=paint;source.isVisible=false;source.receiveShadows=true;
  prepareVillageInstancing([source],{recoverContext});prepareTreeOcclusion([source]);applyVillageToon([source],lighting);
  for(let k=0;k<1+Math.floor(rnd()*each*2);k++){const one=source.createInstance('i'+i+'-'+k);one.position.set(rnd()*24-12,.4,rnd()*24-12);one.rotation.y=rnd()*6;one.instancedBuffers.villageShadowFade=1;one.instancedBuffers.treeCoverage=1;one.freezeWorldMatrix();instances.push(one);if(k%3===0)shadows.addShadowCaster(one,false);}
  sources.push(source);
  // Coarser shapes for whoever stands farther off (addLODLevel), as every house and tree of the game has them: drawn for the instances of another mesh, with none of their own.
  if(i<4)for(const [k,far] of [[1,13],[2,17]]){
   const coarse=MeshBuilder.CreateBox('scenery'+i+'-far'+k,{size:.7},scene),wear=k===1?new PBRMaterial('scenery-far-paint'+i,scene):paint;if(k===1){wear.albedoTexture=tex(60+i*7);wear.metallic=0;wear.roughness=1;}
   coarse.material=wear;coarse.receiveShadows=true;prepareVillageInstancing([coarse],{recoverContext});prepareTreeOcclusion([coarse]);applyVillageToon([coarse],lighting);source.addLODLevel(far,coarse);farther.push(coarse);
  }
 }
 sources.push(...farther);
 // Two trees between the eye and the heroine, thinned to a veil (src/v03/cherry-trees.js): their depth is drawn first, without colour, by a program of its own.
 const veil=MeshBuilder.CreateSphere('veil',{diameter:1.6,segments:4},scene),gauze=new PBRMaterial('veil-paint',scene);gauze.albedoTexture=tex(150);gauze.metallic=0;gauze.roughness=1;gauze.transparencyMode=2;gauze.alpha=.22;gauze.needDepthPrePass=true;veil.material=gauze;veil.receiveShadows=true;applyVillageToon([veil],lighting);
 veil.thinInstanceAdd([Matrix.Translation(1,1.2,-2),Matrix.Translation(-2,1.1,1)]);
 const crowd=[];
 for(let i=0;i<people;i++){
  const root=new TransformNode('person'+i,scene);root.position.set(rnd()*10-5,0,rnd()*10-5);
  const skeleton=new Skeleton('bones'+i,'bones'+i,scene),joints=[];
  // One of them keeps his bones as plain matrices, as a chip without float textures does.
  if(i===people-1)skeleton.useTextureToStoreBoneMatrices=false;
  for(let b=0;b<40;b++){const joint=new TransformNode('joint'+i+'-'+b,scene);joint.parent=b?joints[Math.max(0,b-1-(b%3))]:root;joint.position.y=.04;joint.rotationQuaternion=Quaternion.Identity();joints.push(joint);const bone=new Bone('bone'+b,skeleton,b?skeleton.bones[Math.max(0,b-1-(b%3))]:null,Matrix.Identity());bone.linkTransformNode(joint);}
  const meshes=[];
  for(const part of ['body','head']){
   const mesh=MeshBuilder.CreateSphere(part+i,{diameter:part==='body'?1:.4,segments:3},scene),n=mesh.getTotalVertices();mesh.parent=root;mesh.position.y=part==='body'?.9:1.7;
   mesh.setVerticesData('matricesIndices',Float32Array.from({length:n*4},(_,k)=>(k*7)%40));mesh.setVerticesData('matricesWeights',Float32Array.from({length:n*4},(_,k)=>[.5,.3,.15,.05][k%4]));mesh.numBoneInfluencers=4;mesh.skeleton=skeleton;
   const paint=new PBRMaterial(part+'-paint'+i,scene);paint.albedoTexture=tex(90+i*3);paint.metallic=0;paint.roughness=1;paint.unlit=false;mesh.material=paint;mesh.receiveShadows=true;shadows.addShadowCaster(mesh,false);meshes.push(mesh);
  }
  const asset={meshes:[...meshes]};attachCharacterOutlines(asset,'goblin',{skipBoneProof:true});applyNpcLook(asset,{toon:true,outline:true,outlinePixels:.6,interior:false,brightness:1.1},{root});
  crowd.push({root,skeleton,joints,meshes,asset});
 }
 // Whatever else throws a shadow in the game: leaves cut out of a picture, seen from both sides, one by one and as instances; a row of thin instances; a thing turned
 // inside out, one drawn out of shape; and the second map, that of the still things, drawn only now and then (static-shadow-cache.js).
 const dim=gloom?{leaves:[],odd:[],still:null}:null;
 if(gloom){
  // The box of the light has a fixed width, as in the game.
  key.shadowFrustumSize=40;
  const leaf=new PBRMaterial('leaf-paint',scene);leaf.albedoTexture=tex(44);leaf.albedoTexture.hasAlpha=true;leaf.transparencyMode=1;leaf.alphaCutOff=.4;leaf.metallic=0;leaf.roughness=1;leaf.backFaceCulling=false;
  const twig=MeshBuilder.CreatePlane('twig',{size:1},scene);twig.material=leaf;twig.position.set(2,2,2);applyVillageToon([twig],lighting);shadows.addShadowCaster(twig,false);dim.leaves.push(twig);
  const bough=MeshBuilder.CreatePlane('bough',{size:1.4},scene);bough.material=leaf;bough.isVisible=false;prepareVillageInstancing([bough],{recoverContext});applyVillageToon([bough],lighting);sources.push(bough);
  for(let k=0;k<5;k++){const one=bough.createInstance('bough-'+k);one.position.set(k*2-4,2.5,3);one.instancedBuffers.villageShadowFade=1;instances.push(one);shadows.addShadowCaster(one,false);dim.leaves.push(one);}
  const plain=new PBRMaterial('odd-paint',scene);plain.metallic=0;plain.roughness=1;
  const row=MeshBuilder.CreateBox('row',{size:.3},scene);row.material=plain;row.thinInstanceAdd([0,1,2].map(k=>Matrix.Translation(k-1,.2,-3)));const turned=MeshBuilder.CreateBox('turned',{size:.8},scene);turned.material=plain;turned.position.set(-3,.5,-3);turned.scaling.x=-1;
  const drawn=MeshBuilder.CreateBox('drawn',{size:.6},scene);drawn.material=plain;drawn.position.set(3,.5,-3);drawn.scaling.set(1,2,.5);
  // (a horse that fades has the value of its instances although it has none)
  const horse=MeshBuilder.CreateBox('horse',{size:.9},scene);horse.material=plain;horse.position.set(0,.5,-4);prepareShadowFade(horse);
  for(const m of [row,turned,drawn,horse]){shadows.addShadowCaster(m,false);dim.odd.push(m);}
  installShadowReadyCache(shadows,{scene});
  const key2={},second=new ShadowGenerator(512,key,undefined,key2);key._shadowGenerators?.delete(key2);second._camera=null;second.usePercentageCloserFiltering=true;installVillageShadowFade(second);isolateCachedVertexArrays(second);
  const map=second.getShadowMap(),list=[...instances.filter((_,i)=>i%2===0),dim.leaves[0],drawn,horse];map.getCustomRenderList=()=>list;dim.still={generator:second,map,list,due:true};scene.onBeforeRenderTargetsRenderObservable.add(()=>{if(dim.still.due){dim.still.due=false;map.render(false);}});
 }
 // Further parts for the paints (MaterialPluginBase), before the first program is made.
 if(dress)for(const paint of [...scene.materials])dress(paint,tex);
 const draw=()=>{engine.beginFrame();scene.render();engine.endFrame();};
 for(let i=0;i<frames;i++){draw();if(i<frames-10)await new Promise(r=>setTimeout(r,4));}
 return {engine,scene,
  /** The graphics context is lost and comes back empty, as on a phone that was put away. */
  async lose(){ledger.lose();for(const f of heard.webglcontextlost)f({preventDefault(){}});draw();for(const f of heard.webglcontextrestored)f({});for(let i=0;i<30;i++){await new Promise(go=>setTimeout(go,4));draw();}},
  camera,ledger,lighting,floor,veil,gloom:dim,sources,instances,crowd,draw,tex,frame:()=>ledger.record(draw),
  // Babylon's own answer with nothing remembered: every cache emptied, so whatever is wrong in a cache cannot hide.
  truth(){const e=engine;e.wipeCaches(true);Effect.ResetCache();for(const k in e._compiledEffects){const p=e._compiledEffects[k]._pipelineContext;if(p){p._valueCache={};for(const n in p._uniforms)if(p._uniforms[n])p._uniforms[n]._currentState=undefined;}}
   for(const u of e._uniformBuffers){u._valueCache={};if(u._buffer&&u._bufferData&&!u._needSync)e.updateUniformBuffer(u._buffer,u._bufferData);}scene._viewUpdateFlag=scene._projectionUpdateFlag=-1;return ledger.record(draw);}};
}
