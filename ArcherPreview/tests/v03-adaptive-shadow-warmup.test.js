
import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,FreeCamera,HemisphericLight,MeshBuilder,NullEngine,PBRMaterial,RawTexture,Scene,ShadowGenerator,StandardMaterial,Vector3} from '@babylonjs/core';
import {createAdaptiveShadowWarmup} from '../src/adaptive-shadow-warmup.js';
import {createPreparedEffectLease,inspectPreparedEffects,PREPARED_EFFECT_LIMITS} from '../src/prepared-effect-lifetime.js';
import {cameraRenderPass} from '../src/render-variant-state.js';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const effectKeys=engine=>Object.keys(engine._compiledEffects);
const newKeys=(before,after)=>after.filter(key=>!before.includes(key));

async function fixture(t){
  const engine=new NullEngine({renderWidth:640,renderHeight:480}),scene=new Scene(engine);
  t.after(()=>engine.dispose());
  engine.getCaps().instancedArrays=true;
  const camera=new FreeCamera('warmup-camera',new Vector3(0,3,-15),scene);
  camera.setTarget(Vector3.Zero());
  const shadow=new ShadowGenerator(64,new DirectionalLight('sun',new Vector3(.3,-1,.6),scene));
  shadow.usePercentageCloserFiltering=true;
  new HemisphericLight('fill',Vector3.Up(),scene);
  const meshes=[];
  for(let i=0;i<8;i++){
    const mesh=MeshBuilder.CreateBox('fixture-'+i,{},scene);
    mesh.position.set((i%4-1.5)*2,(i>>2)-.5,0);
    const pbr=i%2!==0,material=pbr?new PBRMaterial('pbr',scene):new StandardMaterial('standard',scene);
    if(i%4>1){
      const texture=RawTexture.CreateRGBATexture(new Uint8Array([240,230,200,255]),1,1,scene);
      texture.getInternalTexture().isReady=true;
      if(pbr){material.albedoTexture=texture;material.metallic=.1;material.roughness=.9;}
      else material.diffuseTexture=texture;
    }
    mesh.material=material;
    mesh.receiveShadows=true;
    shadow.addShadowCaster(mesh);
    meshes.push(mesh);
  }
  const instance=meshes[3].createInstance('instanced-fixture');
  instance.position.set(4,0,0);
  for(let i=0;i<8;i++){scene.render();await tick();}
  const pass=cameraRenderPass(scene);
  return {engine,scene,meshes,pass,world:{scene,toolGeneration:0}};
}

test('warming the first emergency level builds the exact no-shadow variants outside the normal draw',async t=>{
  const compare=[];
  for(const warm of [false,true]){
    const {engine,scene,meshes,pass,world}=await fixture(t);
    const before=effectKeys(engine);
    const visibleEffects=()=>meshes.map(mesh=>mesh.subMeshes[0]._getDrawWrapper(pass,false)?.effect?._key);
    const live=visibleEffects();
    assert.ok(live.every(key=>key?.includes('#define SHADOWS')));
    assert.ok(live[3].includes('#define INSTANCES'));
    if(warm){
      const update=createAdaptiveShadowWarmup({frame:tick});
      await update(world,true);
      assert.equal(scene.shadowsEnabled,true);
      assert.deepEqual(visibleEffects(),live);
      assert.equal(inspectPreparedEffects(engine).liveEffects,5);
      assert.equal(update(world,true),undefined,'a second frame must not start a second job');
    }
    const prepared=effectKeys(engine);
    scene.shadowsEnabled=false;
    scene.render();
    const after=effectKeys(engine);
    assert.ok(visibleEffects().every(key=>key&&!key.includes('#define SHADOWS')));
    compare.push({warmCreated:newKeys(before,prepared).length,switchCreated:newKeys(prepared,after).length});
  }
  assert.deepEqual(compare,[{warmCreated:0,switchCreated:5},{warmCreated:5,switchCreated:0}]);
});

test('map generation change cancels attached temporary preparation and allows the next map to warm',async t=>{
  const {engine,scene,world}=await fixture(t);
  const restore=engine.releaseRenderPassId.bind(engine);
  const released=[];
  t.mock.method(engine,'releaseRenderPassId',id=>{released.push(id);restore(id);});
  let frame=0,holding,block=true;
  const update=createAdaptiveShadowWarmup({frame:()=>!block||++frame===1?Promise.resolve():new Promise(resolve=>{holding=resolve;})});
  const pending=update(world,true);
  for(let i=0;i<20&&!holding;i++)await tick();
  assert.equal(typeof holding,'function');
  world.toolGeneration++;
  update(world,false);
  await pending;
  const effects=inspectPreparedEffects(engine);
  assert.equal(effects.liveEffects,0);
  assert.equal(released.length,1);
  assert.equal(scene.shadowsEnabled,true);
  block=false;holding();
  await update(world,true);
  assert.equal(inspectPreparedEffects(engine).liveEffects,5);
  scene.dispose();
  assert.equal(inspectPreparedEffects(engine).liveEffects,0);
});

test('a timed-out warmup releases detached draw wrappers, keeps the program still compiling, and the retry reuses it',async t=>{
  const {engine,scene,meshes,world,pass}=await fixture(t);
  const source=meshes[3],sub=source.subMeshes[0];
  scene.removeMesh(source);
  try{
    for(const mesh of meshes)if(mesh!==source)mesh.setEnabled(false);
    scene.render();
    const visible=sub._getDrawWrapper(pass,false).effect;
    assert.ok(visible.defines.includes('#define SHADOWS'));
    const released=[],release=engine.releaseRenderPassId.bind(engine);
    t.mock.method(engine,'releaseRenderPassId',id=>{released.push(id);release(id);});
    const prepared=[],create=engine.createEffect.bind(engine);
    let now=1,first=true,forcedTimeout=false;
    t.mock.method(engine,'createEffect',(...args)=>{
      const effect=create(...args);
      if(!scene.shadowsEnabled&&!prepared.includes(effect)){
        prepared.push(effect);
        if(first){
          const ready=effect.isReady.bind(effect);
          effect.isReady=()=>!first&&ready();
        }
      }
      return effect;
    });
    const update=createAdaptiveShadowWarmup({now:()=>now,frame:async()=>{
      await tick();
      if(first&&prepared.length&&!forcedTimeout){forcedTimeout=true;now+=1501;}
    }});
    const finishDeferredDisposals=async()=>{
      await new Promise(resolve=>setTimeout(resolve,0));
      engine.endFrame();
    };
    await update(world,true);
    assert.ok(forcedTimeout);
    assert.equal(released.length,1);
    assert.equal(sub._getDrawWrapper(released[0],false),undefined);
    await finishDeferredDisposals();
    assert.equal(prepared.length,1);
    // 0038: releasing it here made every retry build the same program again.
    assert.equal(engine._compiledEffects[prepared[0].key],prepared[0],'the program still compiling is kept');
    assert.equal(inspectPreparedEffects(engine).liveEffects,0);
    assert.equal(inspectPreparedEffects(engine).kept,1);

    first=false;
    now+=2001;
    await update(world,true);
    assert.equal(released.length,2);
    assert.equal(sub._getDrawWrapper(released[1],false),undefined);
    await finishDeferredDisposals();
    assert.equal(prepared.length,1,'the retry builds nothing new');
    assert.equal(engine._compiledEffects[prepared[0].key],prepared[0]);
    assert.equal(prepared[0]._refCount,2,'one kept reference and one pin');
    assert.equal(inspectPreparedEffects(engine).liveEffects,1);
    assert.equal(sub._getDrawWrapper(pass,false).effect,visible);
  }finally{source.dispose();}
});

// 0038 (Chrome 4x, 2026-12-02): at the first emergency level the warrior's eleven no-shadow programs were built
// on arriving in the village and again 3.5 s later, 50-75 ms each, with the same defines. When the prepared-program
// table refuses the pin, the built program must still be kept, or every retry builds it again and throws it away.
test('a refused pin keeps the built no-shadow program instead of rebuilding it on every retry',async t=>{
  const {engine,scene,world}=await fixture(t);
  const {owner:perOwner,engine:limit}=PREPARED_EFFECT_LIMITS;
  const holders=Array.from({length:Math.ceil(limit/perOwner)},(_,i)=>{const mesh=MeshBuilder.CreateBox('pin-holder-'+i,{size:.1},scene);mesh.setEnabled(false);return mesh;});
  const vertexSource='precision highp float;attribute vec3 position;void main(){gl_Position=vec4(position,1.);}',fragmentSource='precision highp float;void main(){gl_FragColor=vec4(1.);}';
  const fill=[];
  for(let i=0;i<limit;i++)fill.push(engine.createEffect({vertexSource,fragmentSource},{attributes:['position'],uniformsNames:[],samplers:[],defines:'#define FILL'+i},engine));
  await tick();
  const filler=createPreparedEffectLease();
  fill.forEach((effect,i)=>assert.ok(filler.retain(holders[Math.floor(i/perOwner)],effect)));
  filler.commit();
  assert.equal(inspectPreparedEffects(engine).liveEffects,limit,'the table is full, as on the phone');
  const built=[],create=engine.createEffect.bind(engine);
  t.mock.method(engine,'createEffect',(...args)=>{const count=Object.keys(engine._compiledEffects).length,effect=create(...args);if(Object.keys(engine._compiledEffects).length>count)built.push(effect);return effect;});
  let now=1;
  const update=createAdaptiveShadowWarmup({now:()=>now,frame:tick});
  const finishDeferredDisposals=async()=>{await new Promise(resolve=>setTimeout(resolve,0));engine.endFrame();};
  await update(world,true);await finishDeferredDisposals();
  const first=built.length;
  assert.equal(first,5,'the first run builds the five no-shadow variants');
  assert.ok(built.every(effect=>!effect.isDisposed&&engine._compiledEffects[effect.key]===effect),'kept after the temporary pass is released');
  for(const retry of [1,2]){
    now+=2001;
    await update(world,true);await finishDeferredDisposals();
    assert.equal(built.length,first,'retry '+retry+' must not build them again');
  }
});

test('a map arrival warms behind its cover at any guard level, and the guard\'s idle call does not cancel it',async t=>{
  const {engine,scene,world}=await fixture(t);
  const before=effectKeys(engine);
  let open,frames=0;const gate=new Promise(resolve=>{open=resolve;});
  const update=createAdaptiveShadowWarmup({frame:()=>++frames===1?gate:tick()});
  const run=update(world,true,{covered:true});
  assert.ok(run instanceof Promise);
  // main.js calls this every frame; below the emergency levels it is not eligible and used to cancel the job.
  assert.equal(update(world,false),undefined);
  open();await run;
  assert.equal(newKeys(before,effectKeys(engine)).length,5,'the five no-shadow variants were made');
  assert.equal(scene.shadowsEnabled,true);
  // Once the arrival's run has ended the guard owns the state again.
  assert.equal(update(world,false),undefined);
  scene.shadowsEnabled=false;scene.render();
  assert.equal(newKeys(before,effectKeys(engine)).length,5,'turning shadows off makes no new program');
});
