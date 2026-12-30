// The new look put on a running map and taken off again, many times: nothing stays behind (meshes, materials, textures, passes, observers), and a frame of it makes no new things worth naming.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import {setupLook,setLook,change,disposeLook} from '../src/v03/look/options.js';
import {createLook} from '../src/v03/look/index.js';
import {createBeams} from '../src/v03/look/sky-beams.js';
import {SHAFTS,createCaveBeams,sheetsBetween,sheetsOf} from '../src/v03/look/sky-cave-beams.js';
import {CAVE_NEW} from '../src/v03/cave-new/switch.js';
import {SHAFT_ENDS} from '../src/v03/cave-new/places.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';

const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
function world(){
 const engine=new NullEngine({renderWidth:640,renderHeight:360,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.useRightHandedSystem=true;Object.defineProperty(engine,'webGLVersion',{value:2});
 // the engine without a screen has no pictures with depth
 engine.createRawTexture3D=function(data,w,h,d){const t=new InternalTexture(this,10);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine.updateRawTexture3D=()=>{};
 const camera=new ArcRotateCamera('c',1,1.3,6,new Vector3(0,1.3,0),scene);scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0]}};
 const placements=[];for(let i=0;i<60;i++)placements.push({id:'t'+i,asset:i%3?'tree-01-round-oak':'rock-01-mossy-boulder',x:(i%8)*9-32,z:Math.floor(i/8)*9-32,scale:1,yaw:i,kind:i%3?'tree':'rock'});
 const map={mapId:'great-plains',scene,camera,placements,terrain:{size:160,subdivisions:80,heightAt:(x,z)=>Math.sin(x*.1)*Math.cos(z*.1)},lighting:{key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:new Vector3()}};return {engine,scene,camera,map};
}
const left=o=>o.observers.filter(x=>!x._willBeUnregistered).length;   // Babylon takes them out at the end of the turn
const count=s=>({meshes:s.meshes.length,materials:s.materials.length,textures:s.textures.length,passes:s.cameras[0]._postProcesses.filter(Boolean).length,nodes:s.transformNodes.length,gone:left(s.onDisposeObservable),before:left(s.onBeforeRenderObservable)});
const PARTS=[{name:'sky-beams',create:createBeams}];

test('four times on and off, and through four maps: the scene is as it was',async()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world(),bare=count(scene),listeners=engine.onContextRestoredObservable.observers.length;
 for(let i=0;i<4;i++){const look=createLook({scene,engine,camera,map,parts:PARTS});look.mapChanged();for(let k=0;k<5;k++)look.update(.016);assert.ok(scene.meshes.length>bare.meshes);assert.ok(look.ctx.shade.count===60+Math.floor(60*2/3),String(look.ctx.shade.count));look.dispose();assert.deepEqual(count(scene),bare,'round '+i);}
 const look=createLook({scene,engine,camera,map,parts:PARTS});look.mapChanged();const worn=count(scene);for(let i=0;i<4;i++){look.clear();look.mapChanged();look.update(.016);}assert.deepEqual(count(scene),worn);
 // the whole look off and on again, as the page's "지금 게임 / 새 모습"
 setLook(false);look.update(.016);assert.equal(map.lighting.look,look.ctx.light.resting);assert.ok(look.parts.every(r=>r.hidden&&!r.part.mesh.isEnabled(false)));assert.deepEqual(count(scene),worn);setLook(true);assert.deepEqual(count(scene),worn);assert.ok(map.lighting.look);
 change('shafts',false);look.update(.016);assert.equal(look.final.numbers.sunAt[2]<.7,true);look.dispose();assert.deepEqual(count(scene),bare);
 await new Promise(r=>setTimeout(r,10));   // observers go at the end of the turn
 assert.equal(engine.onContextRestoredObservable.observers.length,listeners);disposeLook();scene.dispose();engine.dispose();
});
test('a frame of light, air, shade, colour and blur is cheap',()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world(),look=createLook({scene,engine,camera,map,parts:PARTS});look.mapChanged();for(let i=0;i<200;i++)look.update(.016);
 let best=1e9;for(let r=0;r<12;r++){const t=performance.now();for(let i=0;i<400;i++){camera.alpha+=.002;camera.getViewMatrix(true);look.update(.016);}best=Math.min(best,(performance.now()-t)/400);}
 console.log('look.update without the others\' parts: '+best.toFixed(4)+' ms');assert.ok(best<.12,best+' ms');look.dispose();disposeLook();engine.dispose();
});
test('the season turns while one stands on the map: every part is told once and nothing is built anew',()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world();let season='summer';const told=[],made=[];
 const parts=[{name:'grass',create(ctx){made.push(ctx.season);return {season:name=>told.push(name),dispose(){}};}},{name:'stones',create:()=>({dispose(){}})}],look=createLook({scene,engine,camera,map,parts,season:()=>season});
 look.mapChanged();look.update(1.1);assert.deepEqual(told,[]);season='autumn';for(let i=0;i<4;i++)look.update(.6);assert.deepEqual(told,['autumn']);assert.equal(look.ctx.season,'autumn');assert.deepEqual(made,['summer']);look.dispose();disposeLook();engine.dispose();
});
test('light, air and blur have the eye the picture is drawn with: after a cut nothing is smeared and the air is that of the new place',()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world(),look=createLook({scene,engine,camera,map,parts:[]}),draw=()=>scene.onBeforeRenderObservable.notifyObservers(scene),{numbers,state}=look.final,eye=look.ctx.light.uniforms.lkEye;look.mapChanged();
 // running: 7 m a second and turning
 for(let i=0;i<40;i++){look.update(1/60);camera.target.x+=7/60;camera.alpha+=.05;draw();}assert.ok(state.blur>.5,'blur '+state.blur);assert.ok(Math.abs(numbers.turn[0])>0);
 // the frame is told, then the story cuts to another place
 look.update(1/60);camera.target.set(60,1.3,-20);camera.alpha+=2;draw();assert.equal(state.blur,0);assert.deepEqual([...numbers.turn.slice(0,2),...numbers.going.slice(0,3),numbers.share[2]],[0,0,0,0,0,0]);
 camera.getViewMatrix();assert.ok(Math.abs(eye.x-camera.globalPosition.x)<1e-6&&Math.abs(eye.z-camera.globalPosition.z)<1e-6&&eye.x>40,'the air of the new place');
 // a small cut at ten pictures a second is a cut too
 for(let i=0;i<8;i++){look.update(.1);camera.target.x+=.6;draw();}look.update(.1);camera.target.x+=3;draw();assert.equal(numbers.share[2],0);
 // pictures without a told frame (a menu lies over the game): the blur goes, nothing breaks
 for(let i=0;i<40;i++){look.update(1/60);camera.target.x+=9/60;draw();}assert.ok(numbers.share[2]>.3);for(let i=0;i<12;i++)draw();assert.ok(numbers.share[2]<.01);look.dispose();disposeLook();engine.dispose();
});
test('what is kept from map to map goes when a map comes that wears none of it, and with the look',()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world();let gone=0;
 const parts=[{name:'trees',maps:['great-plains','village'],create:()=>({show(){},dispose(){}}),drop:()=>gone++}],look=createLook({scene,engine,camera,map,parts});
 look.mapChanged();map.mapId='village';look.mapChanged();setLook(false);setLook(true);assert.equal(gone,0,'still worn');
 map.mapId='witch-cave';look.mapChanged();assert.equal(gone,1);map.mapId='village';look.mapChanged();assert.equal(gone,1);
 setLook(false);map.mapId='great-plains';look.mapChanged();assert.equal(gone,2,'the look is off and a new map stands: nobody wears it');look.dispose();assert.equal(gone,3);disposeLook();engine.dispose();
});
test('the moon comes down in the cave where its three cones stood, and gives them back',()=>{
 // Both caves: every sheet stands in its own shaft of light, below and above.
 const bundles=[...SHAFTS.map((shaft,k)=>[shaft[3],shaft[4],sheetsOf(shaft,k)]),...SHAFT_ENDS.map((s,k)=>[s.above,s.below,sheetsBetween(s.low,s.high,s.below,s.above,k,s.warm??0)])];
 for(const [above,below,rows] of bundles){const [lx,,lz,lw]=rows[0],[hx,,hz,hw]=rows[0].slice(4);assert.equal(rows.length,5);assert.ok(Math.abs(lw-below/2)<1e-9&&Math.abs(hw-above/2)<1e-9);
  for(const r of rows.slice(1)){assert.ok(Math.hypot(r[0]-lx,r[2]-lz)+r[3]<=below/2*1.15,'a sheet stands outside its shaft below');assert.ok(Math.hypot(r[4]-hx,r[6]-hz)+r[7]<=above/2*1.15,'and above');}}
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world();map.mapId='witch-cave';const cones=[0,1,2].map(i=>MeshBuilder.CreateCylinder('v03-cave-ray-'+i,{height:4,tessellation:4},scene)),bare=count(scene);
 for(let i=0;i<3;i++){
  const look=createLook({scene,engine,camera,map,parts:[{name:'sky-cave-beams',maps:['witch-cave'],create:createCaveBeams}]});look.mapChanged();look.update(.016);const beams=look.parts[0].part;
  assert.ok(cones.every(c=>!c.isVisible));assert.equal(beams.mesh.isEnabled(false),true);assert.deepEqual(beams.cost(),{draws:1,triangles:CAVE_NEW?60:30,textureMB:0});
  change('shafts',false);look.update(.016);assert.equal(beams.mesh.isEnabled(false),false);assert.ok(cones.every(c=>!c.isVisible),'the switch is for the beams, not for old or new');change('shafts',true);
  cones[0].setEnabled(false);look.update(.016);assert.equal(beams.mesh.isEnabled(false),false,'a domain hides the cave: its beams too');cones[0].setEnabled(true);look.dispose();assert.ok(cones.every(c=>c.isVisible));assert.deepEqual(count(scene),bare);
 }
 disposeLook();engine.dispose();
});
test('the light that turns with the picture quality lays the shade anew, and nothing else does',()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world(),look=createLook({scene,engine,camera,map,parts:[]});look.mapChanged();let laid=0;const spots=look.ctx.shade;look.update(.016);
 const mesh=scene.getMeshByName('look-shade-crowns'),put=mesh.thinInstanceSetBuffer;mesh.thinInstanceSetBuffer=function(kind,...rest){if(kind==='field')laid++;return put.call(this,kind,...rest);};const renew=mesh.thinInstanceBufferUpdated;mesh.thinInstanceBufferUpdated=function(kind){if(kind==='field')laid++;return renew.call(this,kind);};
 for(let i=0;i<20;i++)look.update(.016);assert.equal(laid,0);map.lighting.key.direction=new Vector3(.4,-1,.3);for(let i=0;i<5;i++)look.update(.016);assert.equal(laid,1);
 assert.ok(Math.abs(look.ctx.sun.toward.length()-1)<1e-6&&look.ctx.sun.toward.x<0);assert.ok(spots.count>0);look.dispose();disposeLook();engine.dispose();
});
test('the whole look off and on while one stands there: what can hide stays, the rest is made anew',()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world(),log=[];
 const parts=[{name:'grass',create(){log.push('grass made');return {show:on=>log.push('grass '+on),update:()=>log.push('grass runs'),dispose:()=>log.push('grass gone')};}},{name:'stream',create(){log.push('stream made');return {dispose:()=>log.push('stream gone')};}}];
 const look=createLook({scene,engine,camera,map,parts});look.mapChanged();look.update(.016);assert.deepEqual(log.splice(0),['grass made','stream made','grass runs']);
 setLook(false);assert.deepEqual(log.splice(0),['stream gone','grass false']);assert.equal(map.lighting.look,look.ctx.light.resting);look.update(.016);assert.deepEqual(log,[],'hidden: nothing runs');
 setLook(true);assert.deepEqual(log.splice(0),['grass true','stream made']);assert.deepEqual(look.parts.map(r=>r.name),['grass','stream']);assert.ok(map.lighting.look);look.update(.016);assert.deepEqual(log.splice(0),['grass runs']);
 look.dispose();assert.deepEqual(log,['stream gone','grass gone']);disposeLook();engine.dispose();
});
test('while the look is off its programs still get their pictures, and their light counts for nothing',()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world(),look=createLook({scene,engine,camera,map,parts:[]});look.mapChanged();const light=look.ctx.light,said=[],effect={setVector4:n=>said.push(n),setFloat4:(n,...v)=>said.push(n+' '+v.join()),setTexture:(n,t)=>said.push(n+' '+(t?t.name||'white':'none'))};
 map.lighting.look.bind(effect);assert.ok(said.includes('lkOut')&&said.includes('lkTile look-tile'));said.length=0;setLook(false);map.lighting.look.bind(effect);assert.deepEqual(said,['lkOut 0,0,0,0','lkTile look-tile','lkShade white']);said.length=0;
 map.lighting.look.bind(effect);assert.deepEqual(said,['lkTile look-tile','lkShade white']);setLook(true);look.update(.016);said.length=0;map.lighting.look.bind(effect);assert.ok(said.includes('lkOut'),'all numbers again after it comes back');
 look.dispose();assert.equal(map.lighting.look,null);disposeLook();engine.dispose();
});
