import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Color3,DirectionalLight,MaterialPluginBase,MeshBuilder,NullEngine,PBRMaterial,Plane,PointLight,Scene,ShadowGenerator,Vector3} from '@babylonjs/core';
import {installReadyCheckSkip,readyChecks,removeReadyCheckSkip,setReadyCheckSkip} from '../src/ready-check-skip.js';

async function yard(t){
 const engine=new NullEngine();engine.getCaps().instancedArrays=true;const scene=new Scene(engine),camera=new ArcRotateCamera('camera',0,1.1,14,Vector3.Zero(),scene),sun=new DirectionalLight('sun',new Vector3(-.4,-1,-.6),scene);
 const wood=new PBRMaterial('wood',scene);wood.metallic=0;
 const box=(name,x,material=wood)=>{const mesh=MeshBuilder.CreateBox(name,{size:1},scene);mesh.position.x=x;mesh.material=material;return mesh;};
 const post=box('post',-2),beam=box('beam',2);
 setReadyCheckSkip(true);installReadyCheckSkip();
 await wood.forceCompilationAsync(post);await scene.whenReadyAsync();
 t.after(()=>{setReadyCheckSkip(true);installReadyCheckSkip();scene.dispose();engine.dispose();});
 return {engine,scene,camera,sun,wood,post,beam,box,
  frame(){const asked=readyChecks.asked,skipped=readyChecks.skipped;scene.render();return {asked:readyChecks.asked-asked,skipped:readyChecks.skipped-skipped};},
  quiet(){for(let i=0;i<4;i++)scene.render();assert.equal(this.frame().asked,0,'at rest nobody is asked');}};
}
const shader=mesh=>mesh.subMeshes[0].effect.defines;
// The same picture without the skip: every part is asked, and holds the same program as with it.
function sameAsAlways(y,meshes){
 const with_=meshes.map(shader);setReadyCheckSkip(false);y.scene.render();y.scene.render();
 assert.deepEqual(with_,meshes.map(shader));setReadyCheckSkip(true);
}

test('what carries no mark is asked once and then drawn without asking',async t=>{
 const y=await yard(t);y.quiet();const rest=y.frame();
 assert.deepEqual(rest,{asked:0,skipped:2});
 setReadyCheckSkip(false);assert.deepEqual(y.frame(),{asked:2,skipped:0});setReadyCheckSkip(true);
 sameAsAlways(y,[y.post,y.beam]);
});

test('colours and opacity are still written for every draw',async t=>{
 const y=await yard(t);y.quiet();const seen=[],ubo=y.wood._uniformBuffer,write=ubo.updateColor4;
 ubo.updateColor4=function(name,color,alpha,...rest){if(name==='vAlbedoColor')seen.push([color.r,alpha]);return write.call(this,name,color,alpha,...rest);};
 y.wood.albedoColor.set(.25,.5,.75);const drawn=y.frame();
 assert.equal(drawn.asked,0);assert.ok(seen.length>=1);assert.equal(seen[0][0],.25);
 // From full to less than full marks the material (it joins the see-through ones); from there on it is only a number.
 y.wood.alpha=.5;y.frame();y.quiet();seen.length=0;y.wood.alpha=.4;y.frame();assert.equal(seen.at(-1)[1],.4);
});

test('a mark on the material, the mesh or the scene is answered in that very frame',async t=>{
 const y=await yard(t),asks=(what,change,meshes=[y.post,y.beam])=>{y.quiet();change();assert.ok(y.frame().asked>0,what);sameAsAlways(y,meshes);};
 asks('unlit',()=>{y.wood.unlit=true;});assert.match(shader(y.post),/#define UNLIT/);
 asks('lit again',()=>{y.wood.unlit=false;});assert.doesNotMatch(shader(y.post),/#define UNLIT/);
 asks('fog',()=>{y.scene.fogMode=Scene.FOGMODE_LINEAR;});assert.match(shader(y.post),/#define FOG\b/);
 asks('fading out',()=>{y.post.visibility=.5;});
 asks('new material',()=>{const stone=new PBRMaterial('stone',y.scene);stone.unlit=true;y.beam.material=stone;});assert.match(shader(y.beam),/#define UNLIT/);
 asks('new mesh',()=>{y.late=y.box('late',0);});assert.ok(y.late.subMeshes[0].effect);
});

test('a light that is added or put out, and shadows on and off, reach the shader at once',async t=>{
 const y=await yard(t);y.quiet();
 const lamp=new PointLight('lamp',new Vector3(0,3,0),y.scene);assert.equal(y.frame().asked,2);assert.match(shader(y.post),/#define LIGHT1\b/);sameAsAlways(y,[y.post,y.beam]);
 y.quiet();lamp.dispose();assert.equal(y.frame().asked,2);assert.doesNotMatch(shader(y.post),/#define LIGHT1\b/);
 const shadows=new ShadowGenerator(64,y.sun);shadows.addShadowCaster(y.beam,false);y.quiet();
 y.post.receiveShadows=true;assert.ok(y.frame().asked>0);assert.match(shader(y.post),/#define SHADOW0\b/);
 y.quiet();y.scene.shadowsEnabled=false;assert.ok(y.frame().asked>0);assert.doesNotMatch(shader(y.post),/#define SHADOW0\b/);
 y.quiet();y.scene.shadowsEnabled=true;assert.ok(y.frame().asked>0);assert.match(shader(y.post),/#define SHADOW0\b/);sameAsAlways(y,[y.post,y.beam]);
});

test('what the full check reads without a mark is noticed: instances, clip planes, colour writes',async t=>{
 const y=await yard(t);y.quiet();
 const twin=y.post.createInstance('twin');twin.position.x=-3;twin.alwaysSelectAsActiveMesh=true;assert.ok(y.frame().asked>0);assert.match(shader(y.post),/#define INSTANCES\b/);
 y.quiet();y.scene.clipPlane=new Plane(0,1,0,-.2);assert.ok(y.frame().asked>0);assert.match(shader(y.beam),/#define CLIPPLANE\b/);
 assert.equal(y.frame().skipped,0,'with a clip plane everybody is asked');
 y.scene.clipPlane=null;y.frame();assert.doesNotMatch(shader(y.beam),/#define CLIPPLANE\b/);
 y.quiet();y.engine.setColorWrite(false);const sub=y.beam.subMeshes[0],asked=readyChecks.asked;y.wood.isReadyForSubMesh(y.beam,sub,false);y.engine.setColorWrite(true);assert.equal(readyChecks.asked,asked+1);
});

test('a plugin with switches of its own, and a material that wants to be asked, always are',async t=>{
 const y=await yard(t);let wide=false;
 class Wide extends MaterialPluginBase{constructor(material){super(material,'Wide',200,{WIDE:false},true,true);}prepareDefines(defines){defines.WIDE=wide;}}
 class Quiet extends MaterialPluginBase{constructor(material){super(material,'Quiet',201,{QUIET:true},true,true);}}
 const own=new PBRMaterial('own',y.scene),still=new PBRMaterial('still',y.scene);new Wide(own);new Quiet(still);y.post.material=own;y.beam.material=still;
 for(let i=0;i<4;i++)y.frame();assert.deepEqual(y.frame(),{asked:1,skipped:1});
 still.checkReadyOnEveryCall=true;assert.deepEqual(y.frame(),{asked:2,skipped:0});
});

test('after the context is lost and restored everybody is asked again',async t=>{
 const y=await yard(t);y.quiet();const effect=y.post.subMeshes[0].effect,ready=effect.isReady;
 effect.isReady=()=>false;const lost=readyChecks.asked;y.scene.render();assert.ok(readyChecks.asked>lost,'a program that is gone is not taken for ready');effect.isReady=ready;
 y.quiet();y.engine._rebuildEffects?.();y.scene.resetCachedMaterial();for(const mesh of y.scene.meshes)mesh._rebuild?.();y.scene.markAllMaterialsAsDirty(63);assert.equal(y.frame().asked,2);sameAsAlways(y,[y.post,y.beam]);
});

test('a mesh that is gone is not held',{skip:typeof globalThis.gc!=='function'&&'needs --expose-gc'},async t=>{
 const y=await yard(t);// It wears the post's program: a program made for it alone keeps its first mesh inside Babylon.
 const gone=(()=>{const paint=new PBRMaterial('gone',y.scene);paint.metallic=0;const mesh=y.box('gone',0,paint);for(let i=0;i<4;i++)y.frame();const refs=[new WeakRef(mesh),new WeakRef(mesh.material)];mesh.dispose(false,true);return refs;})();
 for(let i=0;i<4;i++)y.frame();for(let i=0;i<20&&gone.some(one=>one.deref());i++){await new Promise(done=>setTimeout(done,5));globalThis.gc();}
 assert.deepEqual(gone.map(one=>one.deref()?.name),[undefined,undefined]);
});

test('nothing but numbers is kept, and it can be taken out again',async t=>{
 const y=await yard(t);y.quiet();
 const wrapper=y.post.subMeshes[0]._drawWrapper,kept=Object.getOwnPropertySymbols(wrapper).map(key=>wrapper[key]).find(one=>one&&'thin' in one);
 assert.ok(Object.values(kept).every(value=>typeof value==='number'||typeof value==='boolean'));
 assert.equal(installReadyCheckSkip(),false,'only once');removeReadyCheckSkip();const asked=readyChecks.asked;y.scene.render();assert.equal(readyChecks.asked,asked);assert.equal(installReadyCheckSkip(),true);
});
