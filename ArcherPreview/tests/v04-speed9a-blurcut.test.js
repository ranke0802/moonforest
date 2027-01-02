import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import * as options from '../src/v03/look/options.js';
import {installDone,doneFor} from '../src/v03/look/sky-done.js';
import {createSkyLight} from '../src/v03/look/sky-light.js';
import {createFinal} from '../src/v03/look/sky-final.js';
import {setFast} from '../src/fast-switch.js';

function makeStage(){
 const engine=new NullEngine({renderWidth:320,renderHeight:200,textureSize:64});
 Object.defineProperty(engine,'webGLVersion',{value:2});
 const G={BLEND:'b',CULL_FACE:'c',ONE:1,ZERO:0,DST_COLOR:774,SRC_ALPHA:770,ONE_MINUS_SRC_ALPHA:771,ONE_MINUS_SRC_COLOR:769,UNIFORM_BUFFER:'ub',FRAMEBUFFER:'fb',READ_FRAMEBUFFER:'r',DRAW_FRAMEBUFFER:'d',INVALID_INDEX:-1,DYNAMIC_DRAW:'dd',TEXTURE0:100,TEXTURE_3D:'3d',TEXTURE_2D:'2d',COLOR_BUFFER_BIT:'col',NEAREST:'near',COLOR_ATTACHMENT0:'c0',DEPTH_STENCIL_ATTACHMENT:'ds',MAX_COMBINED_TEXTURE_IMAGE_UNITS:'u',MAX_UNIFORM_BUFFER_BINDINGS:'p',NO_ERROR:0};
 const proto={...G,getParameter:n=>n==='u'?32:24,createBuffer:()=>({}),getUniformBlockIndex:()=>-1,getUniformLocation:()=>'u',getExtension:()=>null,getError:()=>0};
 for(const fn of ['shaderSource','useProgram','enable','disable','blendFunc','blendFuncSeparate','bindFramebuffer','bindBuffer','bufferData','bufferSubData','bindBufferRange','uniformBlockBinding','uniform1i','activeTexture','bindTexture','deleteBuffer','deleteProgram','deleteShader','copyTexSubImage2D','blitFramebuffer','invalidateFramebuffer'])proto[fn]=()=>{};
 const gl=Object.create(proto);
 engine._gl=gl;engine.getCreationOptions=()=>({antialias:true});engine._bindTextureDirectly=()=>{};
 engine.createRawTexture3D=function(data,w,h,d){const t=new InternalTexture(this,10);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;t._hardwareTexture={underlyingResource:'table',release(){}};this._internalTexturesCache.push(t);return t;};
 engine.updateRawTexture3D=()=>{};
 const scene=new Scene(engine);scene.useRightHandedSystem=true;
 const camera=scene.activeCamera=new ArcRotateCamera('c',0,1.3,6,new Vector3(0,1.3,0),scene);
 scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1,1,1],shadowTint:[.6,.8,.9],groundShadowTint:[.5,.6,.7],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0]}};
 const map={mapId:'great-plains',scene,camera,terrain:{heightAt:()=>0},lighting:{key:{direction:new Vector3(.65,-1,-.45)}}};
 installDone(engine);
 options.setupLook({store:{getItem:()=>null,setItem(){}},search:''});
 const light=createSkyLight({scene,camera,map});light.update(0);
 const final=createFinal({scene,engine,camera,map,options,light,touch:true,focus:()=>camera.target});
 return {engine,scene,camera,light,final,end(){final.dispose();light.dispose();options.disposeLook();doneFor(engine)?.dispose();scene.dispose();engine.dispose();}};
}

test('Speed 9A: normal 5.6 m/s running triggers zero motion-blur copy pass (?fast-blurcut=0), while 7.4 m/s sprint and fast turns keep full blur', t => {
 const s=makeStage();
 t.after(()=>{setFast('blurcut',true);s.end();});
 const runAt=(mps,frames=30)=>{
  s.camera.target.set(0,1.3,0);s.camera.alpha=0;s.camera.getViewMatrix(true);
  s.final.mapChanged();
  let peak=0;
  for(let i=0;i<frames;i++){
   s.camera.target.z+=mps*(1/60);s.camera.getViewMatrix(true);
   s.final.update(1/60);s.final.see(false);
   peak=Math.max(peak,s.final.state.blur);
  }
  return peak;
 };
 // Normal running (5.6 m/s): zero blur, zero full-screen copyTexSubImage2D!
 assert.equal(runAt(5.6),0,'5.6 m/s normal run must not trigger lookSmear copy pass');
 // Sprint (7.4 m/s): real motion blur stays strong!
 const sprintPeak=runAt(7.4);
 assert.ok(sprintPeak>0.4,`7.4 m/s sprint keeps real motion blur (${sprintPeak.toFixed(3)})`);
 // Fast turn (3.0 rad/s): stays strong!
 s.camera.target.set(0,1.3,0);s.camera.alpha=0;s.camera.getViewMatrix(true);s.final.mapChanged();
 let turnPeak=0;
 for(let i=0;i<24;i++){s.camera.alpha+=3.0/60;s.camera.getViewMatrix(true);s.final.update(1/60);s.final.see(false);turnPeak=Math.max(turnPeak,s.final.state.blur);}
 assert.ok(turnPeak>0.5,`3.0 rad/s fast turn keeps strong blur (${turnPeak.toFixed(3)})`);
 // Toggle ?fast-blurcut=0 restores legacy 5.0 m/s threshold!
 setFast('blurcut',false);
 assert.ok(runAt(5.6)>0.05,'?fast-blurcut=0 restores legacy 5.0 m/s trigger');
});
