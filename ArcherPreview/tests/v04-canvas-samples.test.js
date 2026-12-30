// ?fast-samples=1 (src/v03/look/sky-joined.js): the land on the canvas's own samples, copied, and the last pass over the copy. The same last pass with the same numbers, and 16 bytes a dot of the whole size instead of 40.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createLedger,createStandIn} from './helpers/gl-ledger.js';
import {attachTiles,lines,traffic} from './helpers/tile-chip.js';

globalThis.document??={createElement:()=>({getContext:()=>null,style:{}}),addEventListener(){},removeEventListener(){}};globalThis.location??={search:''};
const {Engine}=await import('@babylonjs/core/Engines/engine.js');const {Logger}=await import('@babylonjs/core/Misc/logger.js');Logger.LogLevels=Logger.NoneLogLevel;
const {ArcRotateCamera,DirectionalLight,MeshBuilder,RenderTargetTexture,Scene,ShadowGenerator,StandardMaterial,Vector3}=await import('@babylonjs/core');
await import('../src/babylon-side-effects.js');
const options=await import('../src/v03/look/options.js'),{createSkyLight}=await import('../src/v03/look/sky-light.js'),{createFinal}=await import('../src/v03/look/sky-final.js'),{canvasSmooths,joinedWanted}=await import('../src/v03/look/canvas.js');
const {installLateClear}=await import('../src/late-clear.js'),{installDepthOnly}=await import('../src/shadow-depth-only.js');

const W=810,H=1464,DOTS=W*H,MAP=1024;
async function room(t,{word='?fast-samples=1',samples=true,low=false}={}){
 const was=location.search;location.search=word;t.after(()=>{location.search=was;});
 const ledger=createLedger(),gl=createStandIn(ledger,{width:W,height:H}),size={width:W,height:H},canvas=gl.canvas={width:W,height:H,get clientWidth(){return size.width;},get clientHeight(){return size.height;},style:{},getContext:()=>gl,setAttribute(){},addEventListener(){},removeEventListener(){},getBoundingClientRect:()=>size};
 const joined=canvasSmooths(true)&&samples,tiles=attachTiles(null,{ledger,canvas:()=>({width:canvas.width,height:canvas.height,samples:joined?4:1,joined})}),engine=new Engine(canvas,joined,{alpha:false,stencil:true,audioEngine:false},false),scene=new Scene(engine);engine.getCaps().parallelShaderCompile=undefined;engine.getCaps().maxMSAASamples=4;
 scene.useRightHandedSystem=true;const camera=scene.activeCamera=new ArcRotateCamera('lens',1,1.3,6,new Vector3(0,1.3,0),scene),sun=new DirectionalLight('sun',new Vector3(.65,-1,-.45),scene);sun.position.set(0,9,0);
 const box=MeshBuilder.CreateBox('box',{},scene),floor=MeshBuilder.CreateGround('floor',{width:9,height:9},scene);box.material=floor.material=new StandardMaterial('m',scene);floor.receiveShadows=true;
 const shadows=new ShadowGenerator(MAP,sun);shadows.usePercentageCloserFiltering=true;shadows.addShadowCaster(box);installDepthOnly(shadows);const late=installLateClear(scene);
 scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0]}};
 const map={mapId:'great-plains',scene,camera,terrain:{heightAt:()=>0},lighting:{key:sun}};options.setupLook({store:{getItem:()=>null,setItem(){}},search:''});const light=createSkyLight({scene,camera,map});light.update(0);
 const final=createFinal({scene,engine,camera,map,options,light,touch:true,focus:()=>({x:0,y:0,z:0})});final.update(1/60);
 let over=false;const end=()=>{if(over)return;over=true;final.dispose();light.dispose();options.disposeLook();scene.dispose();engine.dispose();};t.after(end);
 await scene.whenReadyAsync();for(let i=0;i<12;i++){scene.render();await new Promise(r=>setTimeout(r,2));}tiles.name(shadows.getShadowMap().renderTarget._framebuffer,'shadow map');
 // rays: as if the sun stood in the picture (its numbers are worked out once a frame; here nobody tells the time)
 const shine=on=>{final.numbers.share[1]=on?.38:0;final.numbers.sunAt[2]=on?1:0;};
 return {engine,gl,scene,camera,final,late,ledger,tiles,size,canvas,box,shine,end,visits:()=>tiles.picture(()=>scene.render()),record:()=>ledger.record(()=>scene.render())};
}
const draws=events=>events.filter(e=>/^draw/.test(e.kind)),names=v=>v.map(x=>x.name.replace(/^picture \d+$/,'rays'));

test('16 bytes a dot instead of 40: the land leaves the tiles joined, is copied, and the last pass goes over it; nothing is fetched but the copy',async t=>{
 const r=await room(t);assert.equal(r.final.joined,true);assert.equal(r.final.pass,null,'no pass on the camera');r.shine(false);const v=r.visits();
 assert.deepEqual(names(v),['shadow map','canvas','canvas -> a copy','canvas'],'\n'+lines(v).join('\n'));const [,land,copy,last]=v;
 assert.equal(land.draws,2);assert.equal(land.fetched,0);assert.equal(land.stored,4*DOTS,'joined, and no depth');assert.equal(copy.fetched,4*DOTS);assert.equal(copy.stored,4*DOTS);assert.equal(last.draws,1);assert.equal(last.fetched,0,'wiped before the last pass');assert.equal(last.stored,4*DOTS);
 assert.equal(traffic(v,{width:W,height:H}).whole,16*DOTS);
 r.shine(true);const w=r.visits();assert.deepEqual(names(w),['shadow map','canvas','canvas -> a copy','rays','canvas']);assert.equal(w[3].fetched,0);assert.ok(w[3].stored<.12*DOTS);
 const old=await room(t,{word:''});assert.equal(old.final.joined,false);assert.equal(old.final.joining,null,'without its word nothing of it is there');assert.equal(traffic(old.visits(),{width:W,height:H}).whole,40*DOTS);
});

test('the same last pass: the same programs, the same numbers, the same picture under it; one with rays and one without',async t=>{
 const r=await room(t),strip=({target,kind,args,...e})=>{const o={...e};for(const k in o)if(/^texture (scene|textureSampler)$/.test(k))delete o[k];return o;};
 for(const rays of [false,true]){
  r.final.joined=true;r.shine(rays);r.record();const now=draws(r.record());r.final.joined=false;r.shine(rays);for(let i=0;i<3;i++)r.record();const before=draws(r.record());r.final.joined=true;
  assert.deepEqual(strip(now.at(-1)),strip(before.at(-1)),'the last pass');if(rays)assert.deepEqual(strip(now.at(-2)),strip(before.at(-2)),'the rays');
  // the land itself: every draw with the state it had, only the place it is drawn on is another
  const land=e=>e.slice(0,-(e===now&&!rays?1:2)).map(({target,...x})=>x);assert.deepEqual(land(now),land(before));
  assert.match(now.at(-1).target,/^0:/);assert.equal(now.at(-1).blend,'off');assert.equal(now.at(-1).scissor,'off');assert.equal(now.at(-1).viewport,[0,0,W,H].join());
 }
});

test('turned off and on in one and the same instant; the picture grows; everything is given back',async t=>{
 const r=await room(t);r.shine(false);r.visits();const {copy}=r.final.joining;assert.deepEqual([copy.width,copy.height],[W,H]);
 r.final.joined=false;r.visits();assert.equal(r.final.joining.copy,null);assert.ok(r.final.pass);assert.equal(traffic(r.visits(),{width:W,height:H}).whole,36*DOTS+4*DOTS,'its own picture with samples, and the canvas');
 r.final.joined=true;assert.equal(traffic(r.visits(),{width:W,height:H}).whole,16*DOTS);
 r.gl.drawingBufferWidth=r.canvas.width=540;r.gl.drawingBufferHeight=r.canvas.height=976;r.engine.setSize(540,976,true);const v=r.visits();assert.deepEqual([r.final.joining.copy.width,r.final.joining.copy.height],[540,976]);assert.equal(traffic(v,{width:540,height:976}).whole,16*540*976);
 const pass=r.final.joining,seen=r.scene.onAfterCameraRenderObservable.observers.length;r.final.dispose();assert.equal(pass.copy,null);r.scene.render();await new Promise(done=>setTimeout(done,5));assert.equal(r.scene.onAfterCameraRenderObservable.observers.length,seen-1);
});

test('what is asked of the depth when the land is drawn still finds it; a program that is not there leaves the land as it is; another target is left alone',async t=>{
 const r=await room(t);r.shine(false);
 // the village asks what is hidden at the end of the land's drawing (village-occlusion.js): in the same visit, before the depth is let go
 const ask=r.scene.onAfterDrawPhaseObservable.add(()=>r.box.render(r.box.subMeshes[0],false)),seen=r.record(),kinds=seen.filter(e=>/^(draw|invalidate|copy|clear)/.test(e.kind)).map(e=>e.kind.replace(/^draw.*/,'draw'));r.scene.onAfterDrawPhaseObservable.remove(ask);
 const copy=kinds.indexOf('copyTexSubImage2D');assert.deepEqual(kinds.slice(copy-2),['draw','invalidateFramebuffer','copyTexSubImage2D','clear','draw','invalidateFramebuffer']);
 const last=r.final.joining;assert.ok(last.counts.pictures>0);r.final.joined=false;const pass=r.final.pass;r.final.joined=true;
 pass.isReady=()=>false;assert.deepEqual(names(r.visits()),['shadow map','canvas'],'its program is still being built: the land as it was drawn');assert.equal(last.counts.plain,1);delete pass.isReady;assert.equal(r.visits().length,4);
 const own=new RenderTargetTexture('own',64,r.scene);r.camera.outputRenderTarget=own;const n=last.counts.pictures;r.scene.render();assert.equal(last.counts.pictures,n,'a picture for somebody else');r.camera.outputRenderTarget=null;r.scene.render();assert.equal(last.counts.pictures,n+1);
});

test('who gets it: nobody without its word, no iPhone or iPad, no canvas that has no samples',async t=>{
 assert.deepEqual(['','?fast-samples=1','?fast-samples=0','?fast=0&fast-samples=1','?fast-samples=1&fast-last=1'].map(s=>joinedWanted(s)),[false,true,false,false,false]);
 const phone={userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S911N) Chrome/140',platform:'Linux armv81',maxTouchPoints:5},iphone={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)',platform:'iPhone',maxTouchPoints:5},ipad={userAgent:'Mozilla/5.0 (Macintosh)',platform:'MacIntel',maxTouchPoints:5};
 assert.deepEqual([phone,iphone,ipad].map(nav=>canvasSmooths(true,{nav,straight:false,joined:true})),[true,false,false]);assert.equal(canvasSmooths(true,{nav:phone,straight:false,joined:false}),false);
 const r=await room(t,{samples:false});assert.equal(r.final.joined,false);assert.ok(r.final.pass,'the last pass as it is');assert.equal(traffic(r.visits(),{width:W,height:H}).whole,40*DOTS);
});
