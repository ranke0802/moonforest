// With the last pass of the new look (src/v03/look/sky-final.js) the canvas is opened once in a picture, for that pass alone: not wiped before the shadows, put away empty and fetched again (src/late-clear.js).
// The real engine, the look's own passes, a shadow map; the graphics chip draws nothing, writes every call down, and says what a chip that works in tiles puts into memory and fetches (helpers/tile-chip.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createLedger,createStandIn} from './helpers/gl-ledger.js';
import {attachTiles,lines,traffic} from './helpers/tile-chip.js';

globalThis.document??={createElement:()=>({getContext:()=>null,style:{}}),addEventListener(){},removeEventListener(){}};
const {Engine}=await import('@babylonjs/core/Engines/engine.js');const {Logger}=await import('@babylonjs/core/Misc/logger.js');Logger.LogLevels=Logger.NoneLogLevel;
const {ArcRotateCamera,DirectionalLight,MeshBuilder,PostProcess,Scene,ShadowGenerator,StandardMaterial,Vector3}=await import('@babylonjs/core');
await import('../src/babylon-side-effects.js');
const options=await import('../src/v03/look/options.js'),{createSkyLight}=await import('../src/v03/look/sky-light.js'),{createFinal}=await import('../src/v03/look/sky-final.js');
const {installLateClear}=await import('../src/late-clear.js'),{installDepthOnly}=await import('../src/shadow-depth-only.js'),{setFast}=await import('../src/fast-switch.js');

const W=810,H=1464,DOTS=W*H,MAP=1024;
/** passes: 'look' the look's own two, 'other' somebody else's one, 'none'. */
async function room(t,{passes='look',ready=()=>true}={}){
 const ledger=createLedger(),gl=createStandIn(ledger,{width:W,height:H}),canvas=gl.canvas={width:W,height:H,clientWidth:W,clientHeight:H,style:{},getContext:()=>gl,setAttribute(){},addEventListener(){},removeEventListener(){},getBoundingClientRect:()=>({width:W,height:H})};
 const tiles=attachTiles(null,{ledger,canvas:{width:W,height:H,samples:1}}),engine=new Engine(canvas,false,{alpha:false,stencil:true,audioEngine:false},false),scene=new Scene(engine);engine.getCaps().parallelShaderCompile=undefined;engine.getCaps().maxMSAASamples=4;
 scene.useRightHandedSystem=true;const camera=scene.activeCamera=new ArcRotateCamera('lens',1,1.3,6,new Vector3(0,1.3,0),scene),sun=new DirectionalLight('sun',new Vector3(.65,-1,-.45),scene);sun.position.set(0,9,0);
 const box=MeshBuilder.CreateBox('box',{},scene),floor=MeshBuilder.CreateGround('floor',{width:9,height:9},scene);box.material=floor.material=new StandardMaterial('m',scene);floor.receiveShadows=true;
 const shadows=new ShadowGenerator(MAP,sun);shadows.usePercentageCloserFiltering=true;shadows.addShadowCaster(box);installDepthOnly(shadows);const late=installLateClear(scene);
 let final=null,light=null,other=null;
 if(passes==='look'){
  scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0]}};
  const map={mapId:'great-plains',scene,camera,terrain:{heightAt:()=>0},lighting:{key:sun}};options.setupLook({store:{getItem:()=>null,setItem(){}},search:''});light=createSkyLight({scene,camera,map});light.update(0);
  final=createFinal({scene,engine,camera,map,options,light,touch:true,focus:()=>({x:0,y:0,z:0})});final.update(1/60);
  if(!ready()){const apply=final.pass.apply;final.pass.apply=function(){return ready()?apply.call(this):null;};}
 }else if(passes==='other')other=new PostProcess('other','pass',null,null,1,camera);
 t.after(()=>{for(const name of ['canvas','clear'])setFast(name,true);final?.dispose();light?.dispose();other?.dispose(camera);options.disposeLook();scene.dispose();engine.dispose();});
 await scene.whenReadyAsync();for(let i=0;i<12;i++){scene.render();await new Promise(r=>setTimeout(r,2));}
 const names=()=>{tiles.name(shadows.getShadowMap().renderTarget._framebuffer,'shadow map');for(const [p,name] of [[final?.rays,'the picture'],[final?.pass,'rays']]){const r=p?.inputTexture;if(!r)continue;tiles.name(r._MSAAFramebuffer??r._framebuffer,name);if(r._MSAAFramebuffer)tiles.name(r._framebuffer,name+' without samples');}};names();
 return {engine,scene,camera,final,late,shadows,ledger,tiles,visits:()=>tiles.picture(()=>scene.render()),record:()=>ledger.record(()=>scene.render())};
}
const canvasOf=visits=>visits.filter(v=>v.name==='canvas'),on=(visit,part)=>visit.parts.find(p=>p.part===part);
const draws=events=>events.filter(e=>/^draw/.test(e.kind));

test('the canvas is opened once: nothing of it is fetched, and of depth and stencil nothing is put away',async t=>{
 const r=await room(t);setFast('canvas',false);const before=r.visits();setFast('canvas',true);const after=r.visits();
 // As the engine does it: first of all an empty canvas, and at the end it is fetched for the last pass.
 assert.equal(before[0].name,'canvas');assert.equal(before[0].draws,0,'nothing is drawn on it');assert.equal(canvasOf(before).length,2,'\n'+lines(before).join('\n'));
 assert.deepEqual([canvasOf(before)[0].fetched,canvasOf(before)[0].stored,canvasOf(before)[1].fetched,canvasOf(before)[1].stored],[0,8*DOTS,8*DOTS,8*DOTS]);
 // Now: one visit, the last one, with one draw.
 assert.equal(canvasOf(after).length,1,'\n'+lines(after).join('\n'));const last=after.at(-1);assert.equal(last.name,'canvas');assert.equal(last.draws,1);assert.equal(last.fetched,0);assert.equal(last.stored,4*DOTS,'only the colour');assert.equal(on(last,'depth').stored,0);
 // Everything else is as it was, visit by visit.
 assert.deepEqual(after.slice(0,-1),before.slice(1,-1));
 const a=traffic(before,{width:W,height:H}),b=traffic(after,{width:W,height:H});assert.equal(a.whole-b.whole,20*DOTS,'20 bytes a dot less');assert.ok(b.whole/a.whole<.7,`${(b.whole/a.whole).toFixed(2)} of what it was`);
});

test('what every visit of a picture costs: nothing is fetched that was put away empty, no depth leaves the chip but that of the shadow map',async t=>{
 const {visits}=await room(t),v=visits(),names=v.map(x=>x.name);
 assert.deepEqual(names,['shadow map','the picture','the picture -> the picture without samples','rays','canvas'],'\n'+lines(v).join('\n'));const [shadow,picture,resolve,rays,canvas]=v;
 assert.deepEqual(shadow.parts.map(p=>p.part),['depth'],'no coloured picture (shadow-depth-only.js)');assert.equal(shadow.fetched,0);assert.equal(shadow.stored,4*MAP*MAP);
 assert.equal(picture.samples,4);assert.equal(picture.fetched,0);assert.equal(on(picture,'depth').stored,0,'let go before it leaves the tiles (sky-final.js forgetSamples)');assert.equal(picture.stored,16*DOTS,'the four samples of the colour');
 assert.equal(resolve.fetched,16*DOTS);assert.equal(resolve.stored,4*DOTS);assert.equal(rays.fetched,0);assert.ok(rays.stored<.12*DOTS,'the small picture');assert.equal(canvas.fetched+canvas.stored,4*DOTS);
 // The largest pictures together, a dot: 16 put away, 16 fetched, 4 put away, and 4 on the canvas. Whoever adds a visit, a depth or a second wipe has to change this number.
 assert.equal(traffic(v,{width:W,height:H}).whole,40*DOTS);
});

test('the same picture: every draw finds the state it found before, and the last pass writes every dot of the canvas',async t=>{
 const r=await room(t);setFast('canvas',false);r.record();const before=draws(r.record());setFast('canvas',true);r.record();const seen=r.record(),after=draws(seen);assert.ok(before.length>=5);assert.deepEqual(after,before);
 const last=after.at(-1);assert.match(last.target,/^0:/,'on the canvas');assert.equal(last.color,'true,true,true,true');assert.equal(last.blend,'off');assert.equal(last.scissor,'off');assert.equal(last.stencil,'off');assert.equal(last.depth,'off');assert.equal(last.viewport,[0,0,W,H].join());
 // The wipe stands right before it, whole, with writing on; and it is the only one on the canvas.
 const wipes=seen.filter(e=>e.kind==='clear'&&/^0:/.test(e.target));assert.equal(wipes.length,1);assert.equal(seen[seen.indexOf(wipes[0])+1].kind,last.kind);assert.equal(wipes[0].args,String(0x4000|0x100|0x400));assert.equal(wipes[0].color,'true,true,true,true');assert.equal(wipes[0].depth,true);assert.equal(wipes[0].scissor,'off');
});

test('a last pass whose program is not there yet: the canvas shows the colour it is wiped with, as before',async t=>{
 let ready=false;const r=await room(t,{ready:()=>ready}),seen=r.record(),wipes=seen.filter(e=>e.kind==='clear'&&/^0:/.test(e.target));
 assert.equal(draws(seen).filter(e=>/^0:/.test(e.target)).length,0);assert.equal(wipes.length,1);assert.equal(wipes[0].args,String(0x4000|0x100|0x400));assert.ok(r.late.stats.once===0);
 ready=true;assert.equal(draws(r.record()).filter(e=>/^0:/.test(e.target)).length,1);assert.equal(r.late.stats.once,1);
});

test('somebody else\'s pass, no pass, the passes switched off: the order is what it was',async t=>{
 const other=await room(t,{passes:'other'}),first=e=>e.find(x=>/^(clear|draw)/.test(x.kind));assert.match(first(other.record()).target,/^0:/,'the engine\'s own order: the canvas is wiped first');assert.equal(other.late.stats.once,0);
 const none=await room(t,{passes:'none'});const v=none.visits();assert.deepEqual(v.map(x=>x.name),['shadow map','canvas']);assert.equal(v[1].fetched,0);
 const off=await room(t);off.scene.postProcessesEnabled=false;assert.match(first(off.record()).target,/^0:/);assert.equal(draws(off.record()).filter(e=>/^0:/.test(e.target)).length>0,true);off.scene.postProcessesEnabled=true;assert.equal(canvasOf(off.visits()).length,1);
});

test('a picture into another target between two on the canvas, and passes taken off and put on again',async t=>{
 const r=await room(t),once=()=>canvasOf(r.visits()).length;assert.equal(once(),1);const n=r.late.stats.once;
 r.camera.detachPostProcess(r.final.rays);r.camera.detachPostProcess(r.final.pass);assert.deepEqual(r.visits().map(v=>v.name),['shadow map','canvas'],'straight onto the canvas: wiped after the shadows');assert.equal(r.late.stats.once,n);
 r.camera.attachPostProcess(r.final.rays);r.camera.attachPostProcess(r.final.pass);assert.equal(once(),1);assert.equal(r.late.stats.once,n+1);assert.equal(r.final.pass.onApplyObservable.observers.length,2,'it is met once');
});
