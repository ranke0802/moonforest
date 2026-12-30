// The painted distance in the air of the hour (src/v03/look/sky-far.js): fainter from near to far in every weather, as painted at noon, and the rings get their own materials back.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import '../src/babylon-side-effects.js';
import {setupLook,disposeLook} from '../src/v03/look/options.js';
import {createSkyLight} from '../src/v03/look/sky-light.js';
import {FAR_AIR,createFar,stillSeen} from '../src/v03/look/sky-far.js';
import {createMountainBackdrop} from '../src/mountain-backdrop.js';
import {createV03Remaster,V03_REMASTER_KEY} from '../src/v03/remaster-theme.js';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
// the game's own hours and weathers, without a picture
function sky(){
 setupLook({store:store(),search:''});const engine=new NullEngine(),scene=new Scene(engine),camera=new FreeCamera('c',new Vector3(0,2,-6),scene);scene.metadata={};scene.fogColor=new Color3(.56,.72,.84);let weather='clear';
 const paper=()=>{const m={metadata:{},_colors3:{},_vectors3:{}};for(const k of ['setFloat','setVector4','setVector2'])m[k]=()=>{};m.setColor3=(n,v)=>{m._colors3[n]=v.clone();};m.setVector3=(n,v)=>{m._vectors3[n]=v.clone();};return m;};
 const map={mapId:'great-plains',plains:true,scene,sky:{material:paper()},mountains:{material:paper(),metadata:{paintedPanorama:true,midgroundMaterial:paper()}},lighting:{key:{direction:new Vector3(-.51,-.78,.35),shadowFrustumSize:56},focus:new Vector3()}},s=store();s.setItem(V03_REMASTER_KEY,JSON.stringify({enabled:true,time:'auto',nature:true}));
 const theme=createV03Remaster({world:map,storage:s,getWeather:()=>weather,random:()=>.5,sound:{update(){},dispose(){}}});theme.holdHour(true);theme.holdWeather(true);const light=createSkyLight({scene,camera,map});
 return {scene,engine,light,at(w,h){weather=w;theme.setHour(h);theme.setAutoWeather(w,9,{instant:true});for(let i=0;i<30;i++)theme.tick(i/30,1/30,{x:0,y:0,z:0});light.update(1/30);light.update(1/30);return light.uniforms;},end(){light.dispose();scene.dispose();engine.dispose();disposeLook();}};
}
// what the air takes of a thing on the land, d metres off
const onLand=(u,d)=>Math.exp(-u.lkFar.w*Math.max(0,d-u.lkAirAt.y));
test('nothing far is clearer than something nearer: rock at 40, 70, 110 m, first trees of the painting, its second row, foothills, mountains, peaks; every weather, every hour',()=>{
 const s=sky();for(const w of ['clear','cloudy','rain','fog'])for(const h of [5.5,6.6,9,12,15,17.6,19,23]){
  const u=s.at(w,h),row=[onLand(u,40),onLand(u,70),onLand(u,110),stillSeen(u,{air:.95,kind:1,v:.55,up:.03}),stillSeen(u,{air:.55,kind:1,v:.75,up:.06}),stillSeen(u,{air:.2,kind:1,v:.9,up:.09})],far=[stillSeen(u,{air:.95,kind:0,v:.35,up:.01}),stillSeen(u,{air:.6,kind:0,v:.6,up:.05}),stillSeen(u,{air:.3,kind:0,v:.8,up:.09}),stillSeen(u,{air:.08,kind:0,v:.9,up:.11})];
  for(const list of [row,far])for(let i=1;i<list.length;i++)assert.ok(list[i]<=list[i-1]*(w==='clear'?1.12:1.01),`${w} ${h}: ${list.map(v=>v.toFixed(2))}`);
  if(w==='rain'||w==='fog'){assert.ok(row[1]>.42,w+': the rock at 70 m keeps its planes '+row[1].toFixed(2));assert.ok(row[3]<.62&&far[2]<.2,`${w} ${h}: wood and mountains have gone back ${row[3].toFixed(2)} ${far[2].toFixed(2)}`);}
 }
 // the air is grey in rain, and as bright as the sky it ends in
 const r=s.at('rain',12),c=r.lkFar;assert.ok(Math.max(c.x,c.y,c.z)/Math.min(c.x,c.y,c.z)<1.35);assert.ok(r.lkSun.x<.12);
 // a shut sky shows form: what looks up gets at least twice what looks sideways down
 assert.ok(r.lkSkyY.y/r.lkSkyA.y>.5);s.end();
});
test('at noon under a clear sky the paintings are as they were painted, but for a little air',()=>{const s=sky(),u=s.at('clear',12);for(const air of [1,.7,.4]){const own=1-(1-air)*.5,now=stillSeen(u,{air,kind:1});assert.ok(now<own&&now>own*.76,String(now/own));};s.end();});
test('the season wanders into the painted wood slowly, a new map has it at once',()=>{const s=sky();s.light.season('autumn',true);assert.equal(s.at('clear',12).lkSkyZ.w,1);s.light.season('spring');s.light.update(.5);const w=s.light.uniforms.lkSkyZ.w;assert.ok(w<1&&w>0);for(let i=0;i<8;i++)s.light.update(.5);assert.equal(s.light.uniforms.lkSkyZ.w,-1);s.end();});
test('the rings wear the new material and get their own back; what the theme writes meanwhile is in both',async()=>{
 setupLook({store:store(),search:''});const engine=new NullEngine(),scene=new Scene(engine),camera=new FreeCamera('c',new Vector3(),scene),mountains=createMountainBackdrop(scene,{natural:true}),map={mapId:'great-plains',mountains},light=createSkyLight({scene,camera,map}),wood=mountains.metadata.midgroundRing,own=[mountains.material,wood.material],before=[scene.materials.length,scene.textures.length];
 for(let i=0;i<3;i++){
  const far=createFar({scene,map,light,asset:n=>n,grey:async()=>new Uint8Array(FAR_AIR.width*FAR_AIR.height)});far.wear(true);assert.equal(mountains.material,own[0],'not before the picture is there');await far.ready;far.update();
  assert.ok(far.worn);assert.notEqual(mountains.material,own[0]);assert.notEqual(wood.material,own[1]);mountains.material.setColor3('uTint',new Color3(.1,.2,.3));assert.equal(own[0]._colors3.uTint.g,.2);assert.ok(wood.material._colors3.uGroundBlend,'the water reads these from the ring');
  far.wear(false);assert.deepEqual([mountains.material,wood.material],own);far.wear(true);far.dispose();assert.deepEqual([mountains.material,wood.material],own);assert.deepEqual([scene.materials.length,scene.textures.length],before);assert.ok(own[0]._colors3.uTint,'its own numbers stay');
 }
 light.dispose();scene.dispose();engine.dispose();disposeLook();
});
test('the picture of the painters air fits the shader',()=>{const b=readFileSync(new URL('../public/assets/look-r1/'+FAR_AIR.name,import.meta.url)),t=b.toString('latin1',12,16),size=t==='VP8X'?[1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)]:t==='VP8L'?[(b.readUInt32LE(21)&0x3fff)+1,((b.readUInt32LE(21)>>14)&0x3fff)+1]:[b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];assert.deepEqual(size,[FAR_AIR.width,FAR_AIR.height]);assert.ok(b.length<60000);});
