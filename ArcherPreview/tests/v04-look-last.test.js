// No pass over the whole picture any more: every program finishes its own colour (look/sky-done.js), and only what belongs to the main picture is finished, once.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GROUNDS,doneFor,finished,installDone,straightWanted} from '../src/v03/look/sky-done.js';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import * as options from '../src/v03/look/options.js';
import {createSkyLight} from '../src/v03/look/sky-light.js';
import {createFinal} from '../src/v03/look/sky-final.js';
import {canvasSmooths} from '../src/v03/look/canvas.js';
import {AGE} from '../src/v03/look/sky-straight.js';
import {GRADE_SIZE} from '../src/v03/look/sky-grade.js';
import {setFast} from '../src/fast-switch.js';

const HEAD='#version 300 es\n#define WEBGL2 \n',OUT='layout(location = 0) out vec4 glFragColor;\n';
const paint=HEAD+'precision highp float;in vec2 v;\n'+OUT+'void main(void) {if(v.x<0.){glFragColor=vec4(0.);return;}glFragColor=vec4(v,0.,1.);}';
test('a program gets the finishing at its end, whatever its own main() does; everything else stays as it is',()=>{
 const done=finished(paint);assert.equal(done.match(/void main\s*\(/g).length,1);assert.equal(done.match(/void lookMain\(\)/g).length,1);assert.ok(done.startsWith(HEAD),'the first line stays the first');
 assert.ok(done.indexOf('void lookMain()')<done.indexOf('void main(){'));assert.ok(done.includes('return;}glFragColor=vec4(v,0.,1.);}'),'its own words are untouched');assert.equal(finished(done),done,'only once');
 // a paint that has two mains, one for each case
 const two=finished(HEAD+OUT+'#ifdef A\nvoid main(){glFragColor=vec4(1.);}\n#else\nvoid main(){glFragColor=vec4(0.);}\n#endif\n');assert.equal(two.match(/void lookMain\(\)/g).length,2);assert.equal(two.match(/void main\s*\(/g).length,1);
 // the table is read as the last pass read it: through the middles of its points
 const [,scale,shift]=/ldC\*([.\d]+)\+([.\d]+)/.exec(done);assert.equal(+scale,(GRADE_SIZE-1)/GRADE_SIZE);assert.equal(+shift,.5/GRADE_SIZE);
 for(const [why,text] of Object.entries({
  'corners':HEAD+'in vec3 position;void main(){gl_Position=vec4(position,1.);}',
  'a pass over a picture':HEAD+'uniform sampler2D textureSampler;'+OUT+'void main(){glFragColor=vec4(1.);}',
  'the shadow map':HEAD+'uniform vec2 depthValuesSM;'+OUT+'void main(){glFragColor=vec4(1.);}',
  'several targets':HEAD+OUT+'layout(location = 1) out vec4 more;void main(){glFragColor=more=vec4(1.);}',
  'who says so himself':HEAD+'#define LOOK_AS_IT_IS\n'+OUT+'void main(){glFragColor=vec4(1.);}',
  'WebGL 1':OUT+'void main(){glFragColor=vec4(1.);}'}))assert.equal(finished(text),text,why);
});
// A graphics chip that writes down which block of numbers is bound.
function chip(){
 const log=[],G={BLEND:'blend',CULL_FACE:'cull',ONE:1,ZERO:0,DST_COLOR:774,SRC_ALPHA:770,ONE_MINUS_SRC_ALPHA:771,ONE_MINUS_SRC_COLOR:769,UNIFORM_BUFFER:'ub',FRAMEBUFFER:'fb',READ_FRAMEBUFFER:'read',DRAW_FRAMEBUFFER:'draw',INVALID_INDEX:-1,DYNAMIC_DRAW:'dd',TEXTURE0:100,TEXTURE_3D:'3d',MAX_COMBINED_TEXTURE_IMAGE_UNITS:'units',MAX_UNIFORM_BUFFER_BINDINGS:'points'};
 const say=name=>(...a)=>{log.push([name,...a]);},proto={...G,getParameter:n=>n==='units'?32:24,createBuffer:()=>({}),getUniformBlockIndex:(p)=>p.done?2:-1,getUniformLocation:(p,n)=>p.name+'.'+n};
 for(const name of ['shaderSource','useProgram','enable','disable','blendFunc','blendFuncSeparate','bindFramebuffer','bindBuffer','bufferData','bufferSubData','bindBufferRange','uniformBlockBinding','uniform1i','activeTexture','bindTexture','deleteBuffer'])proto[name]=say(name);
 const gl=Object.create(proto),engine={_gl:gl,webGLVersion:2,_currentTextureChannel:3},table={getInternalTexture:()=>({_hardwareTexture:{underlyingResource:'table'}})};
 return {gl,log,engine,table,block:()=>{const last=log.filter(l=>l[0]==='bindBufferRange').at(-1);return last&&last[4]/256;}};
}
test('only the main picture is finished: not mirrors, not shadows, not what comes after it; and light that is added does not lift the dark',()=>{
 const {gl,log,engine,table,block}=chip(),done=installDone(engine);assert.equal(doneFor(engine),done);assert.equal(installDone(engine),done);assert.equal(block(),0);
 const grounds=Object.fromEntries(GROUNDS.map((name,i)=>[name,[i,i+.1,i+.2]]));done.set({grade:1,crisp:.1,grounds});done.table=table;
 gl.bindFramebuffer(gl.FRAMEBUFFER,'shadow');gl.enable(gl.BLEND);gl.disable(gl.BLEND);assert.equal(block(),0,'before the picture has begun');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);log.length=0;done.open();
 // the numbers go up once, the table lies on its own unit, and the engine's own unit is the active one again
 assert.deepEqual(log.filter(l=>l[0]==='bufferSubData').length,1);assert.deepEqual(log.filter(l=>/activeTexture|bindTexture/.test(l[0])),[['activeTexture',131],['bindTexture','3d','table'],['activeTexture',103]]);assert.equal(block(),1);
 gl.enable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,1,1);assert.equal(block(),2,'laid over');
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,0,1);assert.equal(block(),4,'light, by its opacity');gl.blendFunc(gl.ONE,gl.ONE);assert.equal(block(),5,'light');gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,1,1);assert.equal(block(),3,'already multiplied');gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR);assert.equal(block(),6,'light in screen mode');gl.blendFunc(gl.DST_COLOR,gl.ZERO);assert.equal(block(),7,'a shade that multiplies');
 gl.disable(gl.BLEND);assert.equal(block(),1);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,'other');assert.equal(block(),1,'only read from');gl.bindFramebuffer(gl.FRAMEBUFFER,'mirror');assert.equal(block(),0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);assert.equal(block(),1);
 // part of the picture drawn into another target first (kept-land.js): told so, it is finished there, and then the main one again
 gl.bindFramebuffer(gl.FRAMEBUFFER,'kept');assert.equal(block(),0);done.open();assert.equal(block(),1);gl.bindFramebuffer(gl.FRAMEBUFFER,null);assert.equal(block(),0);done.open();assert.equal(block(),1);
 done.close();assert.equal(block(),0);gl.enable(gl.BLEND);gl.disable(gl.BLEND);assert.equal(block(),0,'afterwards nothing');
 // nothing is sent again while the numbers are the same
 log.length=0;done.set({grade:1,crisp:.1,grounds});done.open();done.close();assert.equal(log.filter(l=>l[0]==='bufferSubData').length,0);
 // without a table nothing is finished
 done.table=null;done.open();assert.equal(done.drawing,false);
 done.dispose();assert.equal(doneFor(engine),null);for(const name of ['shaderSource','useProgram','enable','bindFramebuffer'])assert.equal(Object.hasOwn(gl,name),false,name);
});
test('a program is asked once where its block and its table are, and one without them is left alone',()=>{
 const {gl,log,engine}=chip();installDone(engine);const mine={name:'mine',done:true},other={name:'other'};
 for(let i=0;i<3;i++){gl.useProgram(mine);gl.useProgram(other);gl.useProgram(null);}
 assert.deepEqual(log.filter(l=>l[0]==='uniformBlockBinding'),[['uniformBlockBinding',mine,2,23]]);assert.deepEqual(log.filter(l=>l[0]==='uniform1i'),[['uniform1i','mine.lookTable',31]]);assert.equal(log.filter(l=>l[0]==='useProgram').length,9);
 gl.shaderSource('s',paint);assert.equal(log.at(-1)[2],finished(paint));
});
test('who smooths the edges: the canvas, but not on the iPhone and the iPad',()=>{
 const phone={userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S911N) Chrome/140',platform:'Linux armv81',maxTouchPoints:5},iphone={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)',platform:'iPhone',maxTouchPoints:5},ipad={userAgent:'Mozilla/5.0 (Macintosh)',platform:'MacIntel',maxTouchPoints:5},mac={...ipad,maxTouchPoints:0};
 for(const nav of [phone,iphone,ipad,mac])for(const straight of [false,true])assert.equal(canvasSmooths(false,{nav,straight}),true,'without the new look always');
 assert.deepEqual([phone,iphone,ipad,mac].map(nav=>canvasSmooths(true,{nav,straight:true})),[true,false,false,true]);assert.equal(canvasSmooths(true,{nav:phone,straight:false}),false,'the last pass smooths them');
 assert.deepEqual(['','?fast-last=1','?fast-last=0','?fast=0','?fast=0&fast-last=1','?fast-samples=1'].map(straightWanted),[true,true,false,false,false,false],'straight zero-pass finishing is default ON with explicit opt-outs');
 assert.ok(AGE.least>=2&&AGE.most<=15,'the small picture of the rays: not in every frame, and never older than a quarter of a second');
});
// The real scene, camera and passes of the engine, without a screen; the graphics chip is the one above.
function stage(straight,own=false){
 const engine=new NullEngine({renderWidth:320,renderHeight:200,textureSize:64,deterministicLockstep:false,lockstepMaxSteps:1});Object.defineProperty(engine,'webGLVersion',{value:2});const {gl,log}=chip();
 for(const name of ['copyTexSubImage2D','blitFramebuffer','invalidateFramebuffer'])Object.getPrototypeOf(gl)[name]=(...a)=>{log.push([name,...a]);};Object.assign(Object.getPrototypeOf(gl),{getExtension:()=>null,deleteProgram(){},deleteShader(){},getError:()=>0,NO_ERROR:0,TEXTURE_2D:'2d',COLOR_BUFFER_BIT:'colour',NEAREST:'near',COLOR_ATTACHMENT0:'c0',DEPTH_STENCIL_ATTACHMENT:'ds'});if(straight){engine._gl=gl;engine.getCreationOptions=()=>({antialias:!own});}engine._bindTextureDirectly=()=>{};
 engine.createRawTexture3D=function(data,w,h,d){const t=new InternalTexture(this,10);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;t._hardwareTexture={underlyingResource:'table',release(){}};this._internalTexturesCache.push(t);return t;};engine.updateRawTexture3D=()=>{};
 const scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=scene.activeCamera=new ArcRotateCamera('c',1,1.3,6,new Vector3(0,1.3,0),scene);
 scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0]}};
 const map={mapId:'great-plains',scene,camera,terrain:{heightAt:()=>0},lighting:{key:{direction:new Vector3(.65,-1,-.45)}}};if(straight)installDone(engine);
 options.setupLook({store:{getItem:()=>null,setItem(){}},search:''});const light=createSkyLight({scene,camera,map});light.update(0);const final=createFinal({scene,engine,camera,map,options,light,touch:true,focus:()=>({x:0,y:0,z:0})});
 return {engine,scene,camera,light,final,gl,log,end(){final.dispose();light.dispose();options.disposeLook();}};
}
const passes=camera=>camera._postProcesses.filter(Boolean).map(p=>p.name);
test('the last pass as it was: two passes on the camera, and none when the look goes',()=>{
 const {engine,camera,final,end}=stage(false);assert.deepEqual(passes(camera),['look-rays','look-final']);assert.equal(final.straight,null);assert.ok(final.rays&&final.pass);
 final.samples=2;assert.equal(final.samples,Math.min(2,engine.getCaps().maxMSAASamples||1));for(let i=0;i<90;i++)final.update(1/30);assert.equal(final.numbers.share[0],1);assert.equal(final.cost().draws,2);
 final.way('bare');assert.deepEqual(passes(camera),['look-rays','look-final'],'the other ways are only for the one without a pass');end();assert.deepEqual(passes(camera),[]);
});
test('without a pass: nothing hangs on the camera; the picture is read only when something of it is to be seen that needs it',()=>{
 const {engine,scene,camera,final,log,end}=stage(true);assert.deepEqual(passes(camera),[]);assert.ok(final.straight);assert.equal(final.rays,null);
 for(let i=0;i<90;i++)final.update(1/30);const {count}=final.straight,frame=()=>{const n={...count};scene.activeCamera=camera;scene.onBeforeDrawPhaseObservable.notifyObservers(scene);assert.equal(doneFor(engine).drawing,true,'the land is being finished');scene.onAfterDrawPhaseObservable.notifyObservers(scene);assert.equal(doneFor(engine).drawing,false);scene.onAfterCameraRenderObservable.notifyObservers(camera);return Object.fromEntries(Object.keys(count).map(k=>[k,count[k]-n[k]]));};
 // no rays, no blur: one picture in one breath
 final.numbers.share[1]=final.numbers.share[2]=0;log.length=0;for(let i=0;i<5;i++)assert.deepEqual(frame(),{frames:1,whole:1,copies:0,rays:0,beams:0,smears:0});assert.equal(log.filter(l=>l[0]==='copyTexSubImage2D').length,0);
 // rays with a lens at rest: read once, then only now and then
 final.numbers.share[1]=.38;final.numbers.sunAt.splice(0,3,.5,.8,.3);let copies=0;for(let i=0;i<48;i++)copies+=frame().copies;assert.ok(copies>=4&&copies<=6,'read '+copies+' times in 48 pictures');
 // a lens that turns: at most every other picture; a blur: every picture
 copies=0;for(let i=0;i<20;i++){final.numbers.sunAt[0]+=.03;copies+=frame().copies;}assert.ok(copies>=9&&copies<=11,String(copies));
 final.numbers.share[2]=.6;for(let i=0;i<4;i++){const n=frame();assert.equal(n.copies,1);assert.equal(n.smears,1);assert.equal(n.beams,0,'the rays go with the blur');}
 // for the measuring page: the old passes are put on the camera and taken off again, the same two every time, and the programs are left alone meanwhile
 const manager=scene.postProcessManager;let first=null;for(let i=0;i<4;i++){final.way('before',i%2===1);assert.deepEqual(passes(camera),['look-rays','look-final']);first??=final.rays;assert.equal(final.rays,first);assert.equal(Object.hasOwn(manager,'_finalizeFrame'),i%2===1);scene.onBeforeDrawPhaseObservable.notifyObservers(scene);assert.equal(doneFor(engine).drawing,false);final.way(null);assert.deepEqual(passes(camera),[]);assert.equal(Object.hasOwn(manager,'_finalizeFrame'),false);}
 final.way('single');assert.deepEqual(passes(camera),['look-aside']);scene.onBeforeDrawPhaseObservable.notifyObservers(scene);assert.equal(doneFor(engine).drawing,true);scene.onAfterDrawPhaseObservable.notifyObservers(scene);final.way('bare');assert.deepEqual(passes(camera),['look-aside']);scene.onBeforeDrawPhaseObservable.notifyObservers(scene);assert.equal(doneFor(engine).drawing,false);final.way('before');assert.deepEqual(passes(camera),['look-rays','look-final']);
 end();assert.deepEqual(passes(camera),[]);assert.equal(scene.onBeforeDrawPhaseObservable.observers.filter(o=>!o._willBeUnregistered).length,0);doneFor(engine).dispose();
});
test('the iPhone: a picture of its own with samples, resolved straight onto the canvas; through a texture only when it has to be read; a browser that will not is asked twice, with four colours and with three',()=>{
 const NO=1282,RESOLVED={onto:[null],copies:1,forgotten:['ds','c0'],drawn:false},THROUGH={onto:['one'],copies:1,forgotten:['ds','c0'],drawn:true},REFUSED={onto:[null,'one'],copies:2,forgotten:['ds','c0'],drawn:true};
 for(const [refusals,frames,onto] of [[0,[RESOLVED,RESOLVED,RESOLVED],'resolved'],[1,[REFUSED,RESOLVED,RESOLVED],'resolved'],[2,[REFUSED,REFUSED,THROUGH],'copied']]){
  const {engine,scene,camera,final,gl,log,end}=stage(true,true),{straight}=final;assert.equal(straight.own,true);assert.deepEqual(passes(camera),['look-rays']);for(let i=0;i<40;i++)final.update(1/30);
  // the engine without a screen has no picture with samples: this one stands for it
  let left=refusals;const target={_MSAAFramebuffer:'many',_framebuffer:'one',_generateDepthBuffer:true,_generateStencilBuffer:true,width:320,height:200,resolveMSAAColors:true,texture:{}},proto=Object.getPrototypeOf(gl);let wrong=0;proto.getError=()=>{const e=wrong;wrong=0;return e;};
  proto.blitFramebuffer=(...a)=>{log.push(['blitFramebuffer',...a]);if(log.filter(l=>l[0]==='bindFramebuffer'&&l[1]==='draw').at(-1)[2]===null&&left>0){left--;wrong=NO;}};
  const frame=()=>{const post=camera._postProcesses.filter(Boolean)[0];Object.defineProperty(post,'inputTexture',{get:()=>target,configurable:true});const smears=straight.count.smears;log.length=0;scene.activeCamera=camera;scene.onBeforeDrawPhaseObservable.notifyObservers(scene);scene.onAfterDrawPhaseObservable.notifyObservers(scene);engine.resolveFramebuffer(target);post.apply();delete post.inputTexture;scene.onAfterCameraRenderObservable.notifyObservers(camera);
   return {onto:log.filter(l=>l[0]==='bindFramebuffer'&&l[1]==='draw').map(l=>l[2]),copies:log.filter(l=>l[0]==='blitFramebuffer').length,forgotten:log.filter(l=>l[0]==='invalidateFramebuffer').map(l=>l[2].join()),drawn:straight.count.smears>smears};};
  final.numbers.share[1]=final.numbers.share[2]=0;frames.forEach((own,i)=>assert.deepEqual(frame(),own,refusals+' refusals, picture '+i));assert.equal(straight.onto,onto);assert.deepEqual(passes(camera),['look-rays'],'one, whatever was asked');
  // a blur has to read the picture
  final.numbers.share[2]=.6;assert.deepEqual(frame(),THROUGH);end();assert.deepEqual(passes(camera),[]);assert.equal(Object.hasOwn(engine,'resolveFramebuffer'),false);doneFor(engine).dispose();
 }
});
test('what is clear is worked out over the usual grounds of the hour: dark before middling before bright, night darker than day',()=>{
 const {engine,scene,light,final,end}=stage(true),sum=c=>c[0]+c[1]+c[2],tell=(hour,more={})=>{Object.assign(scene.metadata.v03Remaster,{hour,...more});for(let i=0;i<150;i++){light.update(1/30);final.update(1/30);}return Object.fromEntries(Object.entries(final.grounds).map(([k,v])=>[k,[...v]]));},say=o=>Object.entries(o).map(([k,v])=>k+' '+v.map(x=>x.toFixed(2)).join(' ')).join(', ');
 const day=tell(10);assert.ok(sum(day.dark)<sum(day.mid)&&sum(day.mid)<sum(day.bright),say(day));for(const [name,own] of [['dark',[.30,.40,.29]],['mid',[.55,.58,.40]],['bright',[.82,.76,.73]]])for(let i=0;i<3;i++)assert.ok(Math.abs(day[name][i]-own[i])<.14,say(day));
 assert.ok(day.darkDone.some((v,i)=>Math.abs(v-day.dark[i])>.004),'after the table they are other numbers');
 const night=tell(23,{skyNight:1,sunTint:[.40,.46,.66],shadowTint:[.40,.52,.80],groundShadowTint:[.34,.44,.70]});assert.ok(sum(night.mid)<sum(day.mid)*.75,say(night));end();doneFor(engine).dispose();
});
test('straightfix: tile depth/stencil invalidation wraps canvas copies, jittery slow orbits never false-blur, and real sprint/fast-turn blur stays intact',()=>{
 const {engine,scene,camera,final,log,end}=stage(true);
 // 1. Depth/stencil invalidation around copyTexSubImage2D & full-screen composite
 for(let i=0;i<20;i++)final.update(1/30);
 final.numbers.share[1]=.38;final.numbers.sunAt.splice(0,3,.5,.8,.3);
 log.length=0;scene.activeCamera=camera;
 scene.onBeforeDrawPhaseObservable.notifyObservers(scene);scene.onAfterDrawPhaseObservable.notifyObservers(scene);scene.onAfterCameraRenderObservable.notifyObservers(camera);
 const invOn=log.filter(l=>l[0]==='invalidateFramebuffer').length;
 const copyOn=log.filter(l=>l[0]==='copyTexSubImage2D').length;
 assert.equal(copyOn,1,'due ray frame copies once');
 assert.ok(invOn>=2,'invalidates depth/stencil before copy and after full-screen composite');
 // 2. Toggle off via fastSwitch('straightfix', false) restores legacy path
 setFast('straightfix',false);
 log.length=0;final.numbers.share[2]=.6;
 scene.onBeforeDrawPhaseObservable.notifyObservers(scene);scene.onAfterDrawPhaseObservable.notifyObservers(scene);scene.onAfterCameraRenderObservable.notifyObservers(camera);
 assert.equal(log.filter(l=>l[0]==='invalidateFramebuffer').length,0,'straightfix=false disables invalidation');
 setFast('straightfix',true);
 // 3. Motion velocity: alternating 34ms / 16ms frame jitter during a steady 4.1 m/s orbit must NOT falsely trigger blur
 camera.radius=13.08;camera.beta=1.25;camera.alpha=0;camera.getViewMatrix(true);
 final.mapChanged();
 const step=(dt,dAlpha)=>{camera.alpha+=dAlpha;camera.getViewMatrix(true);final.update(dt);final.see(false);};
 // Seed initial sample
 step(1/60,0);
 let peakSlowBlur=0;
 // Simulate bench.js phase shift: frame n-1 took 34ms so frame n sees 34ms of displacement divided by 16ms dt
 for(let i=0;i<24;i++){
  const prevDt=i%2===0?.034:.016,curDt=i%2===0?.016:.034;
  step(curDt,(Math.PI*2/20)*prevDt);
  peakSlowBlur=Math.max(peakSlowBlur,final.state.blur);
 }
 assert.equal(peakSlowBlur,0,'4.1 m/s orbit with 34ms/16ms phase jitter must not false-blur');
 // 4. Real fast turn (3.2 rad/s) MUST still trigger strong motion blur
 let peakFastTurnBlur=0;
 for(let i=0;i<20;i++){step(1/60,3.2/60);peakFastTurnBlur=Math.max(peakFastTurnBlur,final.state.blur);}
 assert.ok(peakFastTurnBlur>.5,'real fast turn (3.2 rad/s) keeps strong motion blur: '+peakFastTurnBlur.toFixed(3));
 end();doneFor(engine).dispose();
});
