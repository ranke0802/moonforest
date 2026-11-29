import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,MaterialPluginBase,MeshBuilder,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {installEffectSourceRelease} from '../src/effect-source-release.js';

// 0006 (2026-11-29): Babylon keeps processCodeAfterIncludes on the Effect. With a
// material plugin it closes over the material's event info, whose mesh is the
// last one prepared, so a kept or shared program kept that map's ground alive.
class Detail extends MaterialPluginBase{
 constructor(material){super(material,'ProbeDetail',300,{PROBE_DETAIL:false});this._enable(true);}
 prepareDefines(defines){defines.PROBE_DETAIL=true;}
 getClassName(){return 'ProbeDetail';}
 getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_MAIN_END:'gl_FragColor.rgb*=0.99;'}:null;}
}
const tick=()=>new Promise(r=>setTimeout(r,0));
function setup(t){
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('eye',new Vector3(0,2,-6),scene);
 t.after(()=>{scene.dispose();engine.dispose();});
 return scene;
}
// Made in a helper so no local of the test keeps the mesh.
async function build(scene,name){
 let ground=MeshBuilder.CreateGround(name,{width:4,height:4},scene),material=new StandardMaterial(name+'-floor',scene);
 new Detail(material);ground.material=material;
 for(let i=0;i<50&&!material.isReady(ground);i++)await tick();
 const effect=ground.subMeshes[0].effect;assert.ok(effect,'fixture: the floor program exists');
 effect._refCount++;   // kept across maps, as map-shader-cache.js does
 // WeakRef.deref() keeps its target to the end of the job: leave() disposes
 // without it and drops this helper's own references.
 const ref=new WeakRef(ground);
 return {effect,ref,leave(){material.dispose();ground.dispose();ground=material=null;}};
}

test('native Babylon keeps the hook (what made 0006)',async t=>{
 const scene=setup(t),{effect}=await build(scene,'native');
 assert.equal(typeof effect._processCodeAfterIncludes,'function');
});

test('after the code is processed the kept program holds neither hook nor the map\'s ground',async t=>{
 assert.equal(installEffectSourceRelease(),true);assert.equal(installEffectSourceRelease(),false,'installs once');
 const scene=setup(t);
 const first=await build(scene,'first-map');
 // The hook goes when processing ends, which can be just after the program reports ready.
 await tick();
 assert.equal(first.effect._processCodeAfterIncludes,undefined);assert.equal(first.effect._processFinalCode,null);
 // Leaving the map: its ground and floor go, the program stays.
 first.leave();
 // The next map's floor reuses the same program.
 const second=await build(scene,'second-map');
 assert.equal(second.effect,first.effect,'fixture: the program is shared by key');
 if(typeof globalThis.gc!=='function')return;
 for(let i=0;i<4;i++){await tick();globalThis.gc();}
 assert.ok(first.ref.deref()===undefined,'the first map\'s ground is still reachable');
});
