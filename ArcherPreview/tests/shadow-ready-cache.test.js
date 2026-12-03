import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,HemisphericLight,MeshBuilder,NullEngine,PBRMaterial,RawTexture,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {installShadowReadyCache,SHADOW_READY_REVALIDATE,shadowReadyCacheAllowed} from '../src/shadow-ready-cache.js';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
function alphaTexture(scene){
 const texture=RawTexture.CreateRGBATexture(new Uint8Array([240,230,200,120]),1,1,scene);
 texture.hasAlpha=true;texture.getInternalTexture().isReady=true;return texture;
}
async function fixture(t,{cached}){
 const engine=new NullEngine({renderWidth:320,renderHeight:240}),scene=new Scene(engine);
 t.after(()=>engine.dispose());
 engine.getCaps().instancedArrays=true;
 const camera=new FreeCamera('camera',new Vector3(0,3,-15),scene);camera.setTarget(Vector3.Zero());
 const shadow=new ShadowGenerator(64,new DirectionalLight('sun',new Vector3(.3,-1,.6),scene));
 shadow.usePercentageCloserFiltering=true;shadow.normalBias=.02;
 new HemisphericLight('fill',Vector3.Up(),scene);
 const meshes=[];
 for(let i=0;i<6;i++){
  const mesh=MeshBuilder.CreateBox('caster-'+i,{},scene);mesh.position.set((i%3-1)*2,i>>1,0);
  const material=i%2?new PBRMaterial('pbr-'+i,scene):new StandardMaterial('standard-'+i,scene);
  if(i===2){material.diffuseTexture=alphaTexture(scene);material.alphaCutOff=.4;}
  mesh.material=material;mesh.receiveShadows=true;shadow.addShadowCaster(mesh);meshes.push(mesh);
 }
 const instance=meshes[1].createInstance('caster-instance');instance.position.set(4,0,0);shadow.addShadowCaster(instance);
 const control=cached?installShadowReadyCache(shadow,{scene}):null;
 const pass=shadow.getShadowMap().renderPassId;
 const keys=()=>meshes.map(mesh=>mesh.subMeshes[0]._getDrawWrapper(pass,false)?.effect?._key??null);
 const frame=async(count=1)=>{for(let i=0;i<count;i++){scene.render();await tick();}};
 await frame(4);
 return {engine,scene,shadow,meshes,control,pass,keys,frame};
}

test('the remembered answer picks the programs Babylon picks, and skips its check between revalidations',async t=>{
 const plain=await fixture(t,{cached:false}),kept=await fixture(t,{cached:true});
 assert.ok(plain.keys().every(Boolean));
 assert.deepEqual(kept.keys(),plain.keys());
 assert.ok(plain.keys()[2].includes('ALPHATEXTURE')&&plain.keys()[1].includes('INSTANCES'));
 const stats=kept.control.stats,casters=kept.meshes.length;
 stats.reused=0;stats.checked=0;
 await kept.frame(SHADOW_READY_REVALIDATE-6);
 assert.equal(stats.checked,0,'no full check inside the window');
 assert.equal(stats.reused,casters*(SHADOW_READY_REVALIDATE-6));
 await kept.frame(8);
 assert.equal(stats.checked,casters,'one full check per caster when the window ends');
 assert.deepEqual(kept.keys(),plain.keys());
});

test('a change in what the defines are built from is checked in full at once',async t=>{
 const plain=await fixture(t,{cached:false}),kept=await fixture(t,{cached:true});
 const change=async(name,apply)=>{
  for(const f of [plain,kept])apply(f);
  kept.control.stats.checked=0;
  await plain.frame(2);await kept.frame(2);
  assert.ok(kept.control.stats.checked>=1,name+': checked');
  assert.deepEqual(kept.keys(),plain.keys(),name+': same programs');
 };
 // A new material with an alpha-tested texture on a caster that had none.
 await change('material',f=>{const m=new StandardMaterial('swap',f.scene);m.diffuseTexture=alphaTexture(f.scene);f.meshes[0].material=m;});
 assert.ok(kept.keys()[0].includes('ALPHATEXTURE'));
 // The alpha texture goes: the same material no longer needs one.
 await change('alpha off',f=>{f.meshes[2].material.diffuseTexture=null;});
 assert.ok(!kept.keys()[2].includes('ALPHATEXTURE'));
 // The cut-off is part of the define.
 await change('cut-off',f=>{f.meshes[0].material.alphaCutOff=.7;});
 // Generator settings.
 await change('normal bias',f=>{f.shadow.normalBias=0;});
 assert.ok(kept.keys().every(key=>key.includes('SM_NORMALBIAS 0')));
});

test('the alpha texture the draw binds is set on a reused answer; another pass is not answered from this one',async t=>{
 const {engine,shadow,meshes,control,pass}=await fixture(t,{cached:true});
 const sub=meshes[2].subMeshes[0],texture=meshes[2].material.diffuseTexture,before=engine.currentRenderPassId;
 try{
  engine.currentRenderPassId=pass;
  control.stats.reused=0;control.stats.checked=0;
  shadow._opacityTexture=null;
  assert.equal(shadow.isReady(sub,false,false),true);
  assert.equal(control.stats.reused,1);assert.equal(shadow._opacityTexture,texture);
  assert.equal(shadow.isReady(meshes[0].subMeshes[0],false,false),true);
  assert.equal(shadow._opacityTexture,null,'a caster without one clears it, as Babylon does');
  control.invalidate();
  assert.equal(shadow.isReady(sub,false,false),true);assert.equal(control.stats.checked,1,'invalidate: full check');
 }finally{engine.currentRenderPassId=before;}
 control.stats.reused=0;control.stats.checked=0;
 shadow.isReady(sub,false,false);
 assert.deepEqual({...control.stats},{reused:0,checked:1},'the main pass has its own draw wrapper');
});

test('a reused answer allocates nothing; remove() puts Babylon\'s method back',async t=>{
 const {engine,shadow,meshes,control,pass}=await fixture(t,{cached:true});
 const subs=meshes.map(mesh=>mesh.subMeshes[0]),before=engine.currentRenderPassId;
 const run=count=>{let ok=0;for(let i=0;i<count;i++)for(const sub of subs)if(shadow.isReady(sub,false,false))ok++;return ok;};
 try{
  engine.currentRenderPassId=pass;
  run(2000);
  if(typeof globalThis.gc==='function'){
   // The smallest of several rounds: the first ones still carry the loop's own unoptimised allocations.
   const least=work=>{let best=Infinity;for(let round=0;round<6;round++){globalThis.gc();const start=process.memoryUsage().heapUsed;work();best=Math.min(best,(process.memoryUsage().heapUsed-start)/(4000*subs.length));}return best;};
   const reused=least(()=>run(4000));
   assert.ok(reused<8,`reused answer allocated ${reused.toFixed(1)} B a call`);
   const plain=Object.getPrototypeOf(shadow).isReady;
   const full=least(()=>{for(let i=0;i<4000;i++)for(const sub of subs)plain.call(shadow,sub,false,false);});
   assert.ok(full>200,`Babylon's own check allocated ${full.toFixed(0)} B a call`);
   t.diagnostic(`per call: reused ${reused.toFixed(1)} B, Babylon ${full.toFixed(0)} B`);
  }
 }finally{engine.currentRenderPassId=before;}
 assert.equal(installShadowReadyCache(shadow),control,'installed once');
 control.remove();
 assert.equal(Object.prototype.hasOwnProperty.call(shadow,'isReady'),false);
 assert.equal(shadow.moonforestShadowReady,undefined);
 assert.equal(shadowReadyCacheAllowed(),true);
});
