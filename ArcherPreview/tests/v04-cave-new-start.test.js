// The new cave's start, with the engine the game has (not the one that paints nothing) on a graphics chip that takes every call: its programs and its pictures come when this test says so. On 2026-12-30 the cave
// never came in on the author's PC, because a texture was taken away that a material still held. Here: pictures that are there before the cave, that come while one walks in it, that never come; the second
// visit; the look switched off while one stands in it; what is left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.MOONFOREST_CAVE='new';
const {Engine,Scene,ArcRotateCamera,Vector3,StandardMaterial,Effect}=await import('@babylonjs/core');
const {installNewCave,createCaveGround,paintCaveFloor}=await import('../src/v03/cave-new/view.js');
const {prepareNewCave}=await import('../src/v03/cave-new/ready.js');
const {createWitchCaveTerrain}=await import('../src/cave-terrain.js');
const {releaseGroundArt}=await import('../src/v03/look/ground-art.js');
const made=await prepareNewCave({worker:false}),terrain=createWitchCaveTerrain();

// ----- a chip that takes every call. chip.built: are programs through; pictures: what has been asked for and how it ends
const chip={built:true};globalThis.WebGL2RenderingContext??=class{};
function graphics(){
 const words=new Map(),name=k=>{if(!words.has(k))words.set(k,0x9000+words.size);return words.get(k);},LIMITS={MAX_TEXTURE_SIZE:4096,MAX_TEXTURE_IMAGE_UNITS:16,MAX_COMBINED_TEXTURE_IMAGE_UNITS:32,MAX_VERTEX_ATTRIBS:16,MAX_VERTEX_UNIFORM_VECTORS:1024,MAX_FRAGMENT_UNIFORM_VECTORS:1024,MAX_VARYING_VECTORS:30,MAX_SAMPLES:4,MAX_CUBE_MAP_TEXTURE_SIZE:4096,MAX_RENDERBUFFER_SIZE:4096};
 const own=Object.assign(Object.create(globalThis.WebGL2RenderingContext.prototype),{getContextAttributes:()=>({}),isContextLost:()=>false,getSupportedExtensions:()=>[],getExtension:k=>k==='KHR_parallel_shader_compile'?{COMPLETION_STATUS_KHR:name('COMPLETION')}:null,
  getParameter:q=>{for(const k in LIMITS)if(q===name(k))return LIMITS[k];return q===name('VERSION')?'WebGL 2.0':q===name('VIEWPORT')?[0,0,64,64]:'';},getShaderParameter:()=>true,getProgramParameter:(p,q)=>q===name('COMPLETION')?chip.built:true,getShaderInfoLog:()=>'',getProgramInfoLog:()=>'',getShaderPrecisionFormat:()=>({precision:23,rangeMin:127,rangeMax:127}),
  getUniformLocation:(p,n)=>({n}),getUniformBlockIndex:()=>0,getAttribLocation:()=>0,checkFramebufferStatus:()=>name('FRAMEBUFFER_COMPLETE'),getError:()=>0,canvas:null,drawingBufferWidth:64,drawingBufferHeight:64});
 return new Proxy(own,{get:(t,k)=>typeof k!=='string'?t[k]:k in t?t[k]:/^[A-Z][A-Z0-9_]*$/.test(k)?name(k):/^create|^fenceSync/.test(k)?()=>({}):()=>{},set:(t,k,v)=>{t[k]=v;return true;}});
}
const canvas=()=>({width:64,height:64,clientWidth:64,clientHeight:64,style:{},addEventListener(){},removeEventListener(){},getContext:()=>graphics(),getBoundingClientRect:()=>({left:0,top:0,width:64,height:64}),setAttribute(){}});
// ----- a page whose pictures end as the test says: 'now', 'later' (page.come()) or 'never'
function pageWith(how){
 const page={how,asked:[],waiting:[],come(){page.how='now';for(const go of page.waiting.splice(0))go();}};
 class Image{set src(v){page.asked.push(String(v));}decode(){return page.how==='now'?Promise.resolve():page.how==='never'?Promise.reject(new Error('no picture')):new Promise(done=>page.waiting.push(done));}}
 globalThis.document={addEventListener(){},removeEventListener(){},createElement:()=>({width:0,height:0,style:{},getContext:()=>({drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})}),defaultView:{Image}};return page;
}
const breath=async(n=6)=>{for(let i=0;i<n;i++)await new Promise(done=>setTimeout(done,2));};
const count=scene=>({meshes:scene.meshes.length,materials:scene.materials.length,geometries:scene.geometries.length,seen:scene.onBeforeRenderObservable.observers.length});
const none=()=>({inspect:()=>({}),attach(){},dispose(){},tick(){},setEnabled(){}});
function start(t){
 const engine=new Engine(canvas(),false,{doNotHandleContextLost:true}),scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=scene.activeCamera=new ArcRotateCamera('lens',1,1.2,9,new Vector3(36,15,44),scene);
 // every texture a program is given: is it still there?
 const dead=[],real=Effect.prototype.setTexture;Effect.prototype.setTexture=function(name,t){if(/^cave/.test(name)&&!t?.getInternalTexture())dead.push(name);return real.call(this,name,t);};
 let over=false;const here={engine,scene,camera,dead,end(){if(over)return;over=true;Effect.prototype.setTexture=real;scene.dispose();engine.dispose();}};t.after(()=>here.end());return here;
}
function visit({scene,camera}){
 const ground=createCaveGround(scene,terrain),floorMaterial=ground.material=new StandardMaterial('forest-floor-material',scene),world={scene,camera,ground,terrain,floorMaterial,caveFog:null,groundProfile:null};paintCaveFloor(world);
 const cave=world.caveAtmosphere=installNewCave(world,{style:none(),water:none(),paint:none()});return {world,cave,ground,leave(){cave.dispose();ground.dispose();floorMaterial.dispose();}};
}
const waiting=scene=>scene.meshes.filter(m=>m.isEnabled()&&m.material&&!(m.material.isReadyForSubMesh&&m.material.getClassName()==='StandardMaterial'?m.subMeshes.every(s=>m.material.isReadyForSubMesh(m,s,false)):m.material.isReady(m))).map(m=>m.name);
async function ready(scene,rounds=30){for(let i=0;i<rounds;i++){if(!waiting(scene).length)return i;await breath(1);}return -1;}

for(const how of ['now','later','never'])test(`the cave comes in whether its pictures come ${how==='now'?'before it':how==='later'?'while one walks in it':'never'}; the second visit is the same, nothing dead is ever painted with, nothing stays behind`,async t=>{
 const page=pageWith(how),quiet=t.mock.method(console,'warn',()=>{}),here=start(t),{scene,dead}=here,bare=count(scene);let kept=null;
 for(let i=1;i<=3;i++){
  chip.built=false;const asked=page.asked.length,v=visit(here);await v.cave.ready;assert.ok(v.cave.places().rock,'the rock stands');
  if(i===1)assert.ok(waiting(scene).length>0,'(this chip says when a program is built)');chip.built=true;assert.notEqual(await ready(scene),-1,`visit ${i}: never ready: ${waiting(scene)}`);
  for(let k=0;k<12;k++){v.cave.tick(k*.016);scene.render();await breath(1);}assert.deepEqual(waiting(scene),[],'ready stays ready');
  if(how==='later'&&i===1){page.come();await breath(30);for(let k=0;k<4;k++){v.cave.tick(k);scene.render();}assert.deepEqual(waiting(scene),[],'still ready when they have come');}
  // the cave's own stone and the land's six: once, and again only for what did not come
  assert.ok(page.asked.length-asked<=(how==='never'||i===1?7:0),`visit ${i}: ${page.asked.length-asked} pictures asked for in 12 frames`);
  v.leave();assert.deepEqual(count(scene),bare,'visit '+i);const now=scene.textures.length;if(i>1)assert.equal(now,kept,'textures after visit '+i);kept=now;
 }
 assert.deepEqual(dead,[],'a program was given a texture that is gone');assert.ok(how==='never'?quiet.mock.callCount()>0:true);here.end();
});
test('the look is switched off while one stands in the cave: its grounds go, are asked for once more, and the stone never reads what is gone',async t=>{
 const page=pageWith('now'),here=start(t),{scene,dead}=here,v=visit(here);await v.cave.ready;assert.notEqual(await ready(scene),-1);await breath(40);for(let k=0;k<3;k++)scene.render();
 const asked=page.asked.length;releaseGroundArt(scene);scene.render();assert.deepEqual(waiting(scene),[]);for(let k=0;k<10;k++){scene.render();await breath(3);}assert.equal(page.asked.length-asked,6);assert.deepEqual(dead,[]);assert.deepEqual(waiting(scene),[]);v.leave();here.end();
});
test('the scene goes while pictures are still on their way',async t=>{const page=pageWith('later'),here=start(t),v=visit(here);await v.cave.ready;here.scene.render();v.leave();here.end();page.come();await breath(20);assert.deepEqual(here.dead,[]);assert.ok(made.rock);});
test.after(()=>{delete globalThis.document;});
