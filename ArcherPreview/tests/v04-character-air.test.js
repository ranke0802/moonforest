import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHARACTER_AIR,airOf,characterAir} from '../src/character-air.js';
import {TIME_REMASTER_OVERRIDES,sampleDayPalette} from '../src/v03/remaster-theme.js';

const at=(hour,more={})=>{const p=sampleDayPalette(hour,'great-plains');return {active:true,mapId:'great-plains',sunTint:[...p.sunTint],airTint:[...p.sunTint],skyNight:p.skyNight,rainIntensity:0,fogIntensity:0,cloudIntensity:0,...more};};
const shown=a=>a.slice(0,3).map(v=>v**(1/2.2)),light=a=>shown(a).reduce((s,v)=>s+v,0)/3,scene=state=>({metadata:{v03Remaster:state}});
const person={metadata:{}},tree={metadata:{scenery:true}};
test('the morning is as it was painted',()=>{const a=characterAir(scene(at(10)),person);for(const v of shown(a))assert.ok(Math.abs(v-1)<.01);assert.ok(a[3]>.99);});
test('at half past ten at night people are clearly darker and bluer, and still to be told; trees darker still',()=>{
 const s=scene(at(22.5)),p=characterAir(s,person),t=characterAir(s,tree);assert.ok(light(p)>.45&&light(p)<.72,'figure '+light(p));assert.ok(light(t)<light(p)-.10,'tree '+light(t));assert.ok(light(t)>.28);
 for(const a of [p,t]){const [r,,b]=shown(a);assert.ok(b>r*1.3);}
});
test('the evening is warm, the twilight cool',()=>{const [r,,b]=shown(characterAir(scene(at(17.9)),person));assert.ok(r>b*1.15);const [r2,,b2]=shown(characterAir(scene(at(19.6)),person));assert.ok(b2>r2*1.1);});
test('rain, mist and cloud dim a little and take some colour',()=>{
 const clear=[...characterAir(scene(at(12)),person)],rain=[...characterAir(scene(at(12,{rainIntensity:1,cloudIntensity:1})),person)],cloud=[...characterAir(scene(at(12,{cloudIntensity:1})),person)];
 assert.ok(light(rain)<light(clear)-.07&&light(rain)>.7);assert.ok(light(cloud)<light(clear)-.02&&light(cloud)>light(rain));assert.ok(rain[3]<.9&&cloud[3]<1);
});
test('faces keep more of their light in a told scene; the change is noticed at once',()=>{const s=scene(at(23)),before=light(characterAir(s,person));s.metadata.toldScene=true;assert.ok(light(characterAir(s,person))>before+.05);s.metadata.toldScene=false;assert.ok(Math.abs(light(characterAir(s,person))-before)<1e-9);});
test('nothing in the cave, at the forge, with the theme off or without one',()=>{
 for(const [s,m] of [[scene(at(23,{mapId:'witch-cave'})),person],[scene(at(23)),{metadata:{forgeToon:true}}],[scene(at(23,{active:false})),person],[{metadata:{}},person],[{},person]])assert.deepEqual([...characterAir(s,m)],[1,1,1,1]);
});
test('nothing is made for a mesh while the hour stands still',()=>{const s=scene(at(21));assert.equal(characterAir(s,person),characterAir(s,{metadata:{}}));const out=[0,0,0,0];assert.equal(airOf(at(3),CHARACTER_AIR.figure,out),out);});
test('both paints lay it on, and what glows is left alone',()=>{
 const style=readFileSync(new URL('../src/character-style.js',import.meta.url),'utf8'),npc=readFileSync(new URL('../src/npc-look.js',import.meta.url),'utf8');assert.ok(style.includes('${AIR_CODE}')&&npc.includes('${AIR_CODE}'));assert.ok(!/finalEmissive[^;]*characterAir/.test(style+npc));
});
test('the hero’s sword and shield, whose picture is light, take the hour as well; whoever only has eyes that glow does not',async t=>{
 const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js'),{Scene}=await import('@babylonjs/core/scene.js'),{PBRMaterial}=await import('@babylonjs/core/Materials/PBR/pbrMaterial.js'),{RawTexture}=await import('@babylonjs/core/Materials/Textures/rawTexture.js'),{Color3}=await import('@babylonjs/core/Maths/math.color.js');
 const {CharacterSurfaceStyle,PAINT_IS_LIGHT}=await import('../src/character-style.js'),engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const picture=()=>RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene),make=(name,albedo,glow,own)=>{const m=new PBRMaterial(name,scene);m.albedoColor=albedo;m.emissiveColor=glow;if(own)m.albedoTexture=picture();m.emissiveTexture=picture();return new CharacterSurfaceStyle(m);};
 const sword=make('sword',Color3.Black(),Color3.White(),false),fox=make('fox',Color3.White(),Color3.White(),true),plain=new CharacterSurfaceStyle(new PBRMaterial('plain',scene));
 assert.deepEqual([sword,fox,plain].map(s=>s._pluginDefineNames[PAINT_IS_LIGHT]),[true,false,false]);
 const code=sword.getCustomCode('fragment').CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION,at=code.indexOf('#ifdef '+PAINT_IS_LIGHT),inside=code.slice(at,code.indexOf('#endif',at));assert.ok(at>0&&/finalEmissive = mix\(.*characterAir\.w\)\*characterAir\.rgb/.test(inside));
});
test('winter night moonlight never boosts figure blue past daylight or turns fair skin violet/lilac (FIX4 B3)',()=>{
 const m=TIME_REMASTER_OVERRIDES.moonlit;
 const moonState={active:true,mapId:'village',sunTint:[...m.sunTint],airTint:[...m.sunTint],skyNight:m.skyNight,rainIntensity:0,fogIntensity:0,cloudIntensity:0};
 const pMoon=characterAir(scene(moonState),person),pDeep=characterAir(scene(at(22.5)),person);
 // Blue channel must never amplify past 1.0 in night moonlight.
 assert.ok(pMoon[2]<=1.0,'moonlit linear blue <= 1.0: '+pMoon[2]);
 // Check on fair/peach skin sRGB [0.95, 0.80, 0.72]: green must not dip below min(R, B) - 0.01 (violet valley).
 const skin=[.95,.80,.72];
 for(const [label,air] of [['moonlit',pMoon],['deep-22:30',pDeep]]){
  const s=shown(air),r=skin[0]*s[0],g=skin[1]*s[1],b=skin[2]*s[2];
  assert.ok(g>=Math.min(r,b)-.01,`${label}: skin turned lilac/violet (R=${r.toFixed(3)}, G=${g.toFixed(3)}, B=${b.toFixed(3)})`);
 }
});
