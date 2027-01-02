// Speed 9B (?fast-rayway=0): relaxing the god-ray camera translation threshold from 0.25m to 1.8m
// eliminates ~70% of full-screen copyTexSubImage2D (S23) and plain=false lookSmear passes (iPhone)
// during straight sun-facing running, while preserving AGE.most=12 and sun-angle rotation responsiveness.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import * as options from '../src/v03/look/options.js';
import {createSkyLight} from '../src/v03/look/sky-light.js';
import {createFinal} from '../src/v03/look/sky-final.js';
import {installDone,doneFor} from '../src/v03/look/sky-done.js';
import {setFast} from '../src/fast-switch.js';

function chip(){
 const log=[],G={BLEND:'blend',CULL_FACE:'cull',ONE:1,ZERO:0,DST_COLOR:774,SRC_ALPHA:770,ONE_MINUS_SRC_ALPHA:771,ONE_MINUS_SRC_COLOR:769,UNIFORM_BUFFER:'ub',FRAMEBUFFER:'fb',READ_FRAMEBUFFER:'read',DRAW_FRAMEBUFFER:'draw',INVALID_INDEX:-1,DYNAMIC_DRAW:'dd',TEXTURE0:100,TEXTURE_3D:'3d',MAX_COMBINED_TEXTURE_IMAGE_UNITS:'units',MAX_UNIFORM_BUFFER_BINDINGS:'points',TEXTURE_2D:'2d',COLOR_BUFFER_BIT:'colour',NEAREST:'near',COLOR_ATTACHMENT0:'c0',DEPTH_STENCIL_ATTACHMENT:'ds',NO_ERROR:0};
 const say=name=>(...a)=>{log.push([name,...a]);},proto={...G,getParameter:n=>n==='units'?32:24,createBuffer:()=>({}),getUniformBlockIndex:p=>p.done?2:-1,getUniformLocation:(p,n)=>p.name+'.'+n,getExtension:()=>null,deleteProgram(){},deleteShader(){},getError:()=>0};
 for(const name of ['shaderSource','useProgram','enable','disable','blendFunc','blendFuncSeparate','bindFramebuffer','bindBuffer','bufferData','bufferSubData','bindBufferRange','uniformBlockBinding','uniform1i','activeTexture','bindTexture','deleteBuffer','copyTexSubImage2D','blitFramebuffer','invalidateFramebuffer'])proto[name]=say(name);
 return {gl:Object.create(proto),log};
}

function stage(own=false){
 const engine=new NullEngine({renderWidth:320,renderHeight:200,textureSize:64,deterministicLockstep:false,lockstepMaxSteps:1});
 Object.defineProperty(engine,'webGLVersion',{value:2});
 const {gl,log}=chip();engine._gl=gl;engine.getCreationOptions=()=>({antialias:!own});engine._bindTextureDirectly=()=>{};
 engine.createRawTexture3D=function(data,w,h,d){const t=new InternalTexture(this,10);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;t._hardwareTexture={underlyingResource:'table',release(){}};this._internalTexturesCache.push(t);return t;};
 engine.updateRawTexture3D=()=>{};
 const scene=new Scene(engine);scene.useRightHandedSystem=true;
 const camera=scene.activeCamera=new ArcRotateCamera('c',1,1.3,6,new Vector3(0,1.3,0),scene);
 scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0]}};
 const map={mapId:'great-plains',scene,camera,terrain:{heightAt:()=>0},lighting:{key:{direction:new Vector3(.65,-1,-.45)}}};
 installDone(engine);options.setupLook({store:{getItem:()=>null,setItem(){}},search:''});
 const light=createSkyLight({scene,camera,map});light.update(0);
 const final=createFinal({scene,engine,camera,map,options,light,touch:true,focus:()=>({x:0,y:0,z:0})});
 return {engine,scene,camera,final,log,end(){final.dispose();light.dispose();options.disposeLook();doneFor(engine)?.dispose();}};
}

test('Speed 9B: straight sun-facing running cuts full-screen ray copies/smears by >=60% on both canvas & iPhone own paths while keeping camera-turn response',()=>{
 for(const own of [false,true]){
  const {engine,scene,camera,final,end}=stage(own);
  for(let i=0;i<20;i++)final.update(1/30);
  const {straight}=final,target={_MSAAFramebuffer:'many',_framebuffer:'one',_generateDepthBuffer:true,_generateStencilBuffer:true,width:320,height:200,resolveMSAAColors:true,texture:{}};
  const stepFrame=(dx,dSunX)=>{
   camera.target.x+=dx;camera.getViewMatrix(true);
   final.numbers.share[1]=.38;final.numbers.share[2]=0;final.numbers.sunAt[0]+=dSunX;final.numbers.sunAt[1]=.75;final.numbers.sunAt[2]=.3;
   const c0=straight.count.copies,s0=straight.count.smears,w0=straight.count.whole;
   scene.activeCamera=camera;
   const post=own?camera._postProcesses.filter(Boolean)[0]:null;
   if(post)Object.defineProperty(post,'inputTexture',{get:()=>target,configurable:true});
   scene.onBeforeDrawPhaseObservable.notifyObservers(scene);
   scene.onAfterDrawPhaseObservable.notifyObservers(scene);
   if(own){engine.resolveFramebuffer(target);post.apply();delete post.inputTexture;}
   scene.onAfterCameraRenderObservable.notifyObservers(camera);
   return {copies:straight.count.copies-c0,smears:straight.count.smears-s0,whole:straight.count.whole-w0};
  };
  const runStraight=enabled=>{
   setFast('rayway',enabled);
   final.numbers.share[1]=0;stepFrame(0,0); // reset was.good
   final.numbers.sunAt[0]=.5;
   let triggers=0,wholes=0;
   for(let i=0;i<60;i++){
    const r=stepFrame(5.6/60,0); // 5.6 m/s ordinary 1.4x running
    triggers+=own?r.smears:r.copies;wholes+=r.whole;
   }
   return {triggers,wholes};
  };
  const legacy=runStraight(false),fast=runStraight(true);
  assert.ok(legacy.triggers>=18,`own=${own} legacy 0.25m should trigger >=18/60, got ${legacy.triggers}`);
  assert.ok(fast.triggers<=7,`own=${own} Speed 9B 1.8m should trigger <=7/60, got ${fast.triggers}`);
  assert.ok(fast.wholes>=legacy.wholes+12,`own=${own} zero-pass whole frames must rise sharply: ${legacy.wholes} -> ${fast.wholes}`);
  // Turning the camera (sun moves across screen) still refreshes at AGE.least=2 cadence
  setFast('rayway',true);final.numbers.share[1]=0;stepFrame(0,0);final.numbers.sunAt[0]=.2;
  let turnTriggers=0;
  for(let i=0;i<20;i++){const r=stepFrame(0,.03);turnTriggers+=own?r.smears:r.copies;}
  assert.ok(turnTriggers>=9&&turnTriggers<=11,`own=${own} fast camera turn keeps AGE.least=2 cadence: ${turnTriggers}`);
  end();
 }
 setFast('rayway',true);
});
