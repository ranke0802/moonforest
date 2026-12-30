// The coloured picture of a shadow map (src/shadow-depth-only.js). The real engine on a context that draws nothing and writes everything down.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createLedger,createStandIn} from './helpers/gl-ledger.js';

globalThis.document??={createElement:()=>({getContext:()=>null,style:{}}),addEventListener(){},removeEventListener(){}};
const {Engine}=await import('@babylonjs/core/Engines/engine.js');
const {Logger}=await import('@babylonjs/core/Misc/logger.js');Logger.LogLevels=Logger.NoneLogLevel;
const {DirectionalLight,FreeCamera,MeshBuilder,Scene,ShadowGenerator,StandardMaterial,Vector3}=await import('@babylonjs/core');
const {installDepthOnly}=await import('../src/shadow-depth-only.js');const {setFast}=await import('../src/fast-switch.js');

async function room(t,{complete=()=>true,filter='pcf'}={}){
 const ledger=createLedger(),stand=createStandIn(ledger),colours=new Map(),sizes=new Map();let frame=null,texture=null,bound=0;
 ledger.on.bindFramebuffer=(f=>(args,r)=>{f(args,r);frame=args[1]??null;})(ledger.on.bindFramebuffer);
 ledger.on.framebufferTexture2D=(args=>{if(args[1]===0x8CE0)colours.set(frame,args[3]??null);});
 ledger.on.bindTexture=(f=>(args,r)=>{f?.(args,r);if(args[0]===0x0DE1)texture=args[1]??null;})(ledger.on.bindTexture);
 ledger.on.texImage2D=(f=>(args,r)=>{f?.(args,r);if(texture&&args.length===9)sizes.set(texture,[args[3],args[4],args[2]]);})(ledger.on.texImage2D);
 const gl=new Proxy(stand,{get:(target,name)=>name==='checkFramebufferStatus'?()=>complete()?0x8CD5:0x8CD6:target[name]});
 const canvas={width:780,height:360,clientWidth:780,clientHeight:360,style:{},getContext:()=>gl,setAttribute(){},addEventListener(){},removeEventListener(){},getBoundingClientRect:()=>({width:780,height:360})};
 const engine=new Engine(canvas,true,{audioEngine:false},false),scene=new Scene(engine);t.after(()=>{setFast('depth',true);scene.dispose();engine.dispose();});
 new FreeCamera('eye',new Vector3(0,4,-9),scene).setTarget(Vector3.Zero());const light=new DirectionalLight('sun',new Vector3(0,-1,.3),scene);light.position.set(0,9,0);
 const box=MeshBuilder.CreateBox('box',{},scene),floor=MeshBuilder.CreateGround('floor',{width:9,height:9},scene);box.material=floor.material=new StandardMaterial('m',scene);floor.receiveShadows=true;
 const shadows=new ShadowGenerator(64,light);if(filter==='pcf')shadows.usePercentageCloserFiltering=true;shadows.addShadowCaster(box);
 await scene.whenReadyAsync();
 const map=shadows.getShadowMap(),of=()=>({attached:colours.get(map.renderTarget._framebuffer),size:sizes.get(map.getInternalTexture()._hardwareTexture.underlyingResource)});
 return {engine,scene,shadows,map,ledger,of,draw:()=>ledger.record(()=>scene.render())};
}
const draws=events=>events.filter(e=>/^draw/.test(e.kind)),canvasDraws=events=>JSON.stringify(draws(events).map(({target,...e})=>({...e,target:target.split(':')[0]}))); // the same picture on the same frame buffer

test('the coloured picture goes: nothing hangs on the frame buffer but the depth, one point of memory stays',async t=>{
 const r=await room(t);r.draw();assert.ok(r.of().attached,'the engine makes one');assert.deepEqual(r.of().size.slice(0,2),[64,64]);const before=r.draw();
 const made=installDepthOnly(r.shadows);const after=r.draw();
 assert.equal(r.of().attached,null);assert.deepEqual(r.of().size.slice(0,2),[1,1]);assert.equal(made.stats.bare,1);
 assert.equal(draws(after).length,draws(before).length);assert.equal(canvasDraws(after),canvasDraws(before),'every draw finds what it found before');
 r.draw();r.draw();assert.equal(made.stats.bare,1,'once');
});

test('switched off, or filtered in another way, it comes back as it was; a frame buffer made anew is treated again',async t=>{
 const r=await room(t);const made=installDepthOnly(r.shadows);r.draw();assert.equal(r.of().attached,null);
 setFast('depth',false);r.draw();assert.ok(r.of().attached);assert.deepEqual(r.of().size.slice(0,2),[64,64]);setFast('depth',true);r.draw();assert.equal(r.of().attached,null);
 r.shadows.filter=ShadowGenerator.FILTER_NONE;r.draw();assert.ok(r.of().attached,'this filter reads the coloured picture');assert.deepEqual(r.of().size.slice(0,2),[64,64]);r.shadows.usePercentageCloserFiltering=true;r.draw();assert.equal(r.of().attached,null);
 // As after a lost context: the same map on another frame buffer.
 const target=r.map.renderTarget,frame=r.engine._gl.createFramebuffer();target._framebuffer=frame;r.engine._gl.bindFramebuffer(0x8D40,frame);r.engine._gl.framebufferTexture2D(0x8D40,0x8CE0,0x0DE1,r.map.getInternalTexture()._hardwareTexture.underlyingResource,0);r.engine._gl.bindFramebuffer(0x8D40,null);
 const n=made.stats.bare;assert.ok(r.of().attached);r.draw();assert.equal(r.of().attached,null);assert.equal(made.stats.bare,n+1);
});

test('a map that is read as a coloured picture is left alone, and so is one whose driver refuses',async t=>{
 const plain=await room(t,{filter:'none'});installDepthOnly(plain.shadows);plain.draw();assert.ok(plain.of().attached);
 let fine=true;const r=await room(t,{complete:()=>fine});r.draw();const was=r.of().attached;fine=false;const made=installDepthOnly(r.shadows);r.draw();
 assert.equal(made.stats.refused,1);assert.equal(r.of().attached,was,'put back');assert.deepEqual(r.of().size.slice(0,2),[64,64]);fine=true;r.draw();assert.equal(r.of().attached,was,'and not tried again');
});
