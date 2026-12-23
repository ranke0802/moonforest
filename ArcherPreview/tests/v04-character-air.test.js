import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHARACTER_AIR,airOf,characterAir} from '../src/character-air.js';
import {sampleDayPalette} from '../src/v03/remaster-theme.js';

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
