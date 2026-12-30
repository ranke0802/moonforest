// Winter and snow (src/v03/look/sky-light.js, sky-snow.js): how it comes to lie, stays and goes, the low sun of winter, and the flakes in the air.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import {change,setupLook,disposeLook} from '../src/v03/look/options.js';
import {SNOW,createSkyLight,snowDepth} from '../src/v03/look/sky-light.js';
import {FLAKES,createFlakes} from '../src/v03/look/sky-snow.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {createV03Remaster,V03_REMASTER_KEY} from '../src/v03/remaster-theme.js';
import {normalizeWeather} from '../src/weather-settings.js';
import {LANGUAGES} from '../src/v03/i18n.js';
import {installLook} from '../src/v03/look/game.js';

const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
function world(state={}){
 setupLook({store:store(),search:''});const engine=new NullEngine({renderWidth:640,renderHeight:360,textureSize:256}),scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new ArcRotateCamera('c',1,1.3,6,new Vector3(0,1.3,0),scene),weather={active:true,hour:12,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[0,.5,0],moonDir:[0,-1,0],...state};
 scene.metadata={v03Remaster:weather};const heights=[],map={mapId:'great-plains',scene,terrain:{size:160,heightAt:()=>0},lighting:{key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:new Vector3(),setSunHeight:k=>heights.push(k)}},light=createSkyLight({scene,camera,map});
 return {engine,scene,camera,map,weather,heights,light,u:light.uniforms,run(seconds){for(let t=0;t<seconds-1e-6;t+=.25)light.update(.25);},end(){light.dispose();scene.dispose();engine.dispose();disposeLook();}};
}
test('two minutes of thick snowfall and all of it lies; in winter it stays, otherwise the sun has it in under two minutes and the land is wet meanwhile',()=>{
 const w=world();w.light.snow.falls(1);w.run(60);assert.ok(w.u.lkSnow.x>.4&&w.u.lkSnow.x<.6,String(w.u.lkSnow.x));w.run(68);assert.equal(w.u.lkSnow.x,1);assert.ok(Math.abs(w.u.lkSnow.y-.14)<1e-9);assert.equal(w.light.weather.kind,'snow');
 w.light.season('winter');w.light.snow.falls(0);w.run(200);assert.equal(w.u.lkSnow.x,1,'winter keeps it');assert.equal(w.u.lkSnow.w,0);assert.equal(w.light.weather.kind,'clear');
 w.light.season('spring');w.run(1.5);assert.equal(w.u.lkSnow.x,0,'winter takes its snow along');w.light.snow.lay(1,true);w.run(SNOW.melt*.5);assert.ok(w.u.lkSnow.x>.4&&w.u.lkSnow.x<.6);assert.ok(w.light.weather.wet>=.55);w.run(SNOW.melt*.6);assert.equal(w.u.lkSnow.x,0);w.run(1);assert.equal(w.light.weather.wet,0);w.end();
});
test('under clouds it goes slower, and rain takes it away in winter too',()=>{
 const w=world({cloudIntensity:.74});w.light.snow.lay(1,true);w.run(100);assert.ok(w.u.lkSnow.x>.4,'clouds '+w.u.lkSnow.x);w.light.season('winter',true);w.weather.rainIntensity=1;w.run(60);assert.ok(w.u.lkSnow.x<.25,'rain '+w.u.lkSnow.x);w.end();
});
test('laid by hand it is there within a second and a half, and it can be taken away as quickly',()=>{const w=world();w.light.season('winter',true);assert.equal(w.light.snow.lie,.6,'winter brings it');w.light.snow.lay(0,true);w.light.snow.lay(.6);w.run(.75);assert.ok(w.u.lkSnow.x>.3&&w.u.lkSnow.x<.6);w.run(.75);assert.equal(w.u.lkSnow.x,.6);w.light.snow.lay(0);w.run(1.5);assert.equal(w.u.lkSnow.x,0);w.end();});
test('with the switch off nothing falls and nothing lies, winter stays; switched on again it is as deep as before',()=>{
 const w=world();w.light.season('winter',true);w.light.snow.lay(.6,true);w.light.snow.falls(.8);w.run(8);const deep=w.u.lkSnow.x;assert.ok(deep>.6&&w.u.lkSnow.w>.7);change('snow',false);w.run(.25);assert.deepEqual([w.u.lkSnow.x,w.u.lkSnow.y,w.u.lkSnow.z,w.u.lkSnow.w],[0,0,1,0]);assert.equal(w.light.weather.snow,0);
 change('snow',true);w.run(.25);assert.ok(w.u.lkSnow.x>=deep);w.end();
});
test('a dusting is two centimetres at most, half of it five to seven',()=>{assert.ok(snowDepth(.15)<.02);assert.ok(snowDepth(.5)>.05&&snowDepth(.5)<.07);assert.equal(snowDepth(0),0);});
test('snow throws light back into the shade, and the shade is bluer in winter',()=>{
 const w=world(),shade=()=>[w.u.lkSkyA.x+w.u.lkSkyY.x,w.u.lkSkyA.y+w.u.lkSkyY.y,w.u.lkSkyA.z+w.u.lkSkyY.z],below=()=>w.light.sun.ground.b;w.run(1);const summer=shade(),low=below();w.light.season('winter',true);w.light.snow.lay(1,true);w.run(1);const winter=shade();
 assert.ok(winter[2]/winter[0]>summer[2]/summer[0]*1.05,`${winter} ${summer}`);assert.ok(below()>low*1.5,'from below '+below()+' '+low);w.end();
});
test('the winter sun stands lower, and goes back with the season and with the look',()=>{
 const w=world();w.light.season('winter',true);assert.ok(w.heights.at(-1)<.7);w.light.season('spring');assert.equal(w.heights.at(-1),1);w.light.season('winter');w.light.low(false);assert.equal(w.heights.at(-1),1);w.light.low(true);w.end();assert.equal(w.heights.at(-1),1);
 // the game's own light: only its height changes, the shadow map is drawn anew, and a turned map keeps it
 const v=(x,y,z)=>new Vector3(x,y,z),log=[],l=Object.assign(Object.create(SceneLighting.prototype),{canonicalDirections:{base:v(-.4,-1,.3),high:v(.65,-1,-.45),ambient:v(0,1,0),rim:v(0,-1,0)},baseDirection:v(-.4,-1,.3),highDirection:v(.65,-1,-.45),key:{direction:v(.65,-1,-.45)},ambient:{direction:v(0,1,0)},rim:{direction:v(0,-1,0)},direction:v(0,1,0),quality:'high',requestedFocus:v(0,0,0),worldYaw:0,follow:()=>log.push('follow'),invalidateStaticShadows:()=>log.push('anew')});
 l.setSunHeight(.6);assert.deepEqual(l.key.direction.asArray(),[.65,-.6,-.45]);assert.deepEqual(log,['follow','anew']);l.setSunHeight(.6);assert.equal(log.length,2);l.setWorldYaw(Math.PI);assert.ok(Math.abs(l.key.direction.y+.6)<1e-9&&Math.abs(l.key.direction.x+.65)<1e-9);l.setSunHeight(1);assert.equal(l.key.direction.y,-1);
});
test('all flakes are one drawing, made once; they are only drawn while snow falls, and leave nothing behind',()=>{
 for(const touch of [true,false]){
  const w=world(),before=[w.scene.meshes.length,w.scene.materials.length,w.scene.onBeforeDrawPhaseObservable.observers.length],ctx={scene:w.scene,engine:w.engine,camera:w.camera,light:w.light,touch,map:w.map,focus:()=>new Vector3(0,0,0),tall:()=>1.6,partner:()=>null},part=createFlakes(ctx),many=FLAKES.reduce((n,f)=>n+f.many[touch?0:1],0);
  assert.equal(ctx.flakes,true);assert.equal(w.scene.meshes.length,before[0]+1);assert.equal(part.cost().draws,0);assert.ok(many*4<65536);part.update(.02);assert.equal(part.mesh.isEnabled(),false);
  w.light.snow.falls(1);w.run(6);part.update(.02);assert.deepEqual(part.cost(),{draws:1,triangles:many*2,textureMB:0});assert.ok(part.cost().triangles<(touch?9400:12000));change('snow',false);w.run(.25);part.update(.02);assert.equal(part.mesh.isEnabled(),false);change('snow',true);w.run(.25);part.update(.02);assert.equal(part.mesh.isEnabled(),true);part.show(false);assert.equal(part.mesh.isEnabled(),false);
  part.dispose();assert.equal(ctx.flakes,false);assert.deepEqual([w.scene.meshes.length,w.scene.materials.length],before.slice(0,2));assert.equal(w.scene.onBeforeDrawPhaseObservable.observers.filter(o=>!o._willBeUnregistered).length,before[2]);w.end();
 }
});

test("the game's own weather: rain is snow in winter, the player may ask for snow in any season, nothing is rolled that was not rolled before",async()=>{
 const scene={metadata:{},fogColor:{r:.5,g:.6,b:.7,set(){},copyFrom(){}},fogStart:60,fogEnd:100},paper={metadata:{},setFloat(){},setVector3(){},setVector4(){},setVector2(){},setColor3(){}},map={mapId:'great-plains',plains:true,scene,sky:{material:paper}},kept=store();kept.setItem(V03_REMASTER_KEY,JSON.stringify({enabled:true,time:'auto',nature:true}));let asked='auto';
 const theme=createV03Remaster({world:map,storage:kept,getWeather:()=>asked,random:()=>.5,sound:{update(){},dispose(){}}}),state=()=>scene.metadata.v03Remaster,run=s=>{for(let i=0;i<s*4;i++)theme.tick(i/4,.25,{x:0,y:0,z:0});};theme.holdHour(true);
 theme.setAutoWeather('rain',9,{instant:true});run(1);assert.ok(state().rainIntensity>.95);assert.equal(state().snowIntensity,0);
 map.winter=true;run(40);assert.equal(state().rainIntensity,0);assert.ok(state().snowIntensity>.8);assert.equal(theme.inspectClock().weather,'snow');map.winter=false;run(40);assert.ok(state().rainIntensity>.95);assert.equal(state().snowIntensity,0);
 for(const [clock,lit] of [[7,6.55],[12,12],[17.8,18.32],[23.5,23.99],[0,0]]){theme.setHour(clock);assert.ok(Math.abs(state().hour-clock)<.01);map.winter=true;theme.apply();assert.ok(Math.abs(state().hour-lit)<.01,`${clock} ${state().hour}`);assert.ok(Math.abs(theme.hour-clock)<.01,'the clock stays');map.winter=false;theme.apply();}
 asked='snow';theme.onWeatherChanged();run(1);assert.ok(state().snowIntensity>.8);assert.equal(state().rainIntensity,0);asked='clear';theme.onWeatherChanged();run(1);assert.equal(state().snowIntensity,0);theme.dispose?.();
 assert.equal(normalizeWeather('snow',true,true),'snow');assert.equal(normalizeWeather('snow',true),'auto');
 for(const {id} of LANGUAGES){const words=await import('../src/v03/locales/'+id+'.js'),flat=JSON.stringify(words);assert.match(flat,/"sky\.snow":"[^"]+"/,id);if(id!=='ko')assert.match(flat,/"눈 \(고정\)":"[^"]+"/,id);}
});
test('in winter the shade under the trees is that of twigs, the same picture in every program; leaves come back with the spring',async()=>{
 const {tilePixels,turnTile,createTile}=await import('../src/v03/look/sky-tile.js');const w=world(),sent=[],own=w.engine.updateRawTexture;w.engine.updateRawTexture=(t,data)=>{sent.push(data);};const leaves=tilePixels(),wait=ms=>new Promise(r=>setTimeout(r,ms));
 w.light.season('winter',true);assert.equal(sent.length,1,'at once behind a cover');const share=(px,x)=>{let n=0;for(let i=1;i<px.length;i+=4)if(px[i]/255>1-x)n++;return n/65536;};for(const x of [.2,.5,.8])assert.ok(Math.abs(share(sent[0],x)-x)<.012,`${x} ${share(sent[0],x)}`);
 for(let i=0;i<leaves.length;i+=4)if(leaves[i]!==sent[0][i]||leaves[i+2]!==sent[0][i+2]||leaves[i+3]!==sent[0][i+3])assert.fail('only one channel changes');
 w.run(1);w.light.season('winter',true);w.light.season('winter');await wait(160);assert.equal(sent.length,1,'the same way of the light: nothing is made again');
 w.light.season('spring');assert.equal(sent.length,1,'the button answers first');await wait(160);assert.equal(sent.length,2);assert.deepEqual(sent[1],leaves);w.light.season('summer',true);assert.equal(sent.length,2);w.engine.updateRawTexture=own;w.end();
});

test('a told scene lays winter over the land at once and takes it back as it was; only the last word holds, and leaving the map ends it',async()=>{
 const w=world();w.light.dispose();Object.defineProperty(w.engine,'webGLVersion',{value:2});Object.assign(w.map,{edition:'moonforest-0.4',mapId:'nowhere',camera:w.camera,treeOcclusion:null,v03:{story:{landSeason:()=>'autumn'}}});
 // the engine without a screen has no pictures with depth
 w.engine.createRawTexture3D=function(data,a,b,c){const t=new InternalTexture(this,10);t.width=t.baseWidth=a;t.height=t.baseHeight=b;t.depth=c;t.isReady=true;this._internalTexturesCache.push(t);return t;};w.engine.updateRawTexture3D=()=>{};const api=installLook({world:w.map,engine:w.engine,focus:()=>({x:0,y:0,z:0})});assert.ok(api);api.arrive();const u=api.look.ctx.light.uniforms,snow=api.look.ctx.light.snow;api.update(.02);assert.equal(api.look.ctx.season,'autumn');
 snow.lay(.1,true);assert.equal(await api.tell({season:'winter',lie:.8,fall:.2}),true);assert.equal(api.look.ctx.season,'winter');assert.equal(u.lkSnow.z,1);assert.ok(Math.abs(u.lkSnow.x-.8)<.02,String(u.lkSnow.x));assert.ok(Math.abs(u.lkSnow.w-.2)<1e-6);assert.ok(w.heights.at(-1)<1);
 await api.tell({season:'spring'});assert.equal(api.look.ctx.season,'spring');assert.equal(u.lkSnow.x,0);assert.equal(u.lkSnow.w,0);assert.equal(w.heights.at(-1),1);
 await api.tell(null);assert.equal(api.look.ctx.season,'autumn');assert.ok(Math.abs(u.lkSnow.x-.1)<.04,'as deep as before the scene: '+u.lkSnow.x);
 // in the open: nothing is hurried, the snow comes within its second and a half
 await api.tell({season:'winter',lie:.8,fall:.5,slow:true});assert.equal(api.look.ctx.season,'winter');assert.ok(u.lkSnow.x<.2&&u.lkSnow.z<1);for(let i=0;i<20;i++)api.update(.1);assert.ok(Math.abs(u.lkSnow.x-.8)<.03);assert.equal(u.lkSnow.z,1);assert.ok(u.lkSnow.w>.2&&u.lkSnow.w<=.5);
 await api.tell({season:'winter'});assert.ok(u.lkSnow.x>=.6);api.leave();api.arrive();assert.equal(api.look.ctx.season,'autumn');api.dispose();w.scene.dispose();w.engine.dispose();disposeLook();
});
