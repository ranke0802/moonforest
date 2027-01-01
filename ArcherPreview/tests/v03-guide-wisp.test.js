import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,FreeCamera,Vector3} from '@babylonjs/core';
import {CaveFogRuntime} from '../src/cave-fog-runtime.js';
import {CAVE_ENTRY} from '../src/cave-layout.js';
import {Constants,ParticleSystem} from '@babylonjs/core';
import {createGuideWisp} from '../src/v03/guide-wisp.js';

test('guide wisp uses non-additive blending and proportional near-camera scaling so it never blows out into a white orb (FIX4 B1)',t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  engine.createCanvas=(width,height)=>({width,height,getContext:()=>({
    createRadialGradient:()=>({addColorStop(){}}),clearRect(){},fillRect(){},
  })});
  const camera=new FreeCamera('guide-cam',new Vector3(0,1.6,0),scene);
  scene.activeCamera=camera;
  const guide=createGuideWisp(scene),core=scene.getMeshByName('v03-guide-core'),dust=scene.getParticleSystemById('v03-guide-dust');
  t.after(()=>{guide.dispose();scene.dispose();engine.dispose();});
  assert.equal(core.material.alphaMode,Constants.ALPHA_COMBINE,'core must not use ALPHA_ADD which clips to white over bright snow/foliage');
  assert.equal(core.material.emissiveColor.r+core.material.emissiveColor.g+core.material.emissiveColor.b,0,'emissiveColor must stay Black so StandardMaterial does not add emissiveColor + emissiveTexture into a white ball at night');
  assert.equal(dust.blendMode,ParticleSystem.BLENDMODE_STANDARD,'dust must not stack additively into a white glare blob');
  // At keepOnScreen() near distance (~2.2 m), scale proportionally down so screen diameter stays small and crisp.
  guide.show(0,1.6,2.2,0,true,1);
  const nearScale=core.scaling.x,nearRate=dust.emitRate,nearMaxDust=dust.maxSize;
  guide.show(0,1.6,8.0,0,true,1);
  const farScale=core.scaling.x,farRate=dust.emitRate;
  assert.ok(nearScale<=0.18,`near core scale ${nearScale.toFixed(3)}m must stay compact at 2.2m`);
  assert.ok(farScale>=0.30&&farScale<=0.45,`far core scale ${farScale.toFixed(3)}m should remain visible down the road`);
  assert.ok(nearMaxDust<=0.04,`near dust maxSize ${nearMaxDust.toFixed(3)}m must scale down proportionally`);
  assert.ok(nearRate<=24&&farRate<=24,`dust emitRate (${nearRate}/${farRate}) must stay gentle without clumping`);
});

test('guide core follows its dust through cave visibility checks, including a return visit',t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  // The engine has no canvas in Node. Only the 64px radial-gradient drawing is stubbed.
  engine.createCanvas=(width,height)=>({width,height,getContext:()=>({
    createRadialGradient:()=>({addColorStop(){}}),clearRect(){},fillRect(){},
  })});
  const camera=new FreeCamera('guide-view',new Vector3(-42,4,50),scene);
  const world={scene,camera,cave:true,terrain:{heightAt:()=>0}};
  const guide=createGuideWisp(scene),core=scene.getMeshByName('v03-guide-core'),dust=scene.getParticleSystemById('v03-guide-dust');
  t.after(()=>{guide.dispose();scene.dispose();engine.dispose();});
  // The previous map's transparent pass reads the billboard's world bounds for sorting.
  guide.show(6,2,-3,0,true);
  core.computeWorldMatrix();
  core.getBoundingInfo();
  const {x,z}=CAVE_ENTRY,wall=x+3;
  for(let visit=0;visit<2;visit++){
    const fog=new CaveFogRuntime(world,{isOpaque:(cellX)=>cellX>=wall&&cellX<wall+1});
    try{
      fog.update({x,z},0,{force:true});
      for(const [offset,visible] of [[1,true],[6,false],[-2,true]]){
        scene.incrementRenderId();
        guide.show(x+offset,1.5,z,1,true);
        fog.beforeRender();
        assert.equal(dust.emitter.x,x+offset);
        assert.equal(fog.allowsPoint(dust.emitter),visible);
        assert.equal(core.isVisible,visible,'the fog gate must use the current position of the core');
        fog.restore();
      }
      guide.hide();
      assert.equal(core.isEnabled(),false);
      assert.equal(dust.emitRate,0);
      assert.equal(dust.isStarted(),true,'existing particles can finish fading');
    }finally{fog.dispose();}
  }
});
