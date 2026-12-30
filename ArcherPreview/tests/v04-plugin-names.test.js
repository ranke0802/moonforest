import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {MaterialPluginManager} from '@babylonjs/core/Materials/materialPluginManager.js';
import {PLUGIN_NAMES,namePlugins} from '../src/plugin-names.js';

// The engine numbers a material's changes in the order in which they are first made, and that number stands in every program's text: the same program had another text on every visit (2026-12-30).
const known=MaterialPluginManager._MaterialPluginClassToMainDefine;

test('every kind has its number before anything is made, each its own, and asking again changes nothing',()=>{
 assert.deepEqual(PLUGIN_NAMES.map(name=>known[name]),PLUGIN_NAMES.map((name,i)=>'MATERIALPLUGIN_'+(i+1)));assert.equal(MaterialPluginManager._MaterialPluginCounter,PLUGIN_NAMES.length);
 assert.equal(namePlugins(),0);assert.equal(MaterialPluginManager._MaterialPluginCounter,PLUGIN_NAMES.length);assert.equal(new Set(PLUGIN_NAMES).size,PLUGIN_NAMES.length);
});

test('what was made before keeps its number and nobody gets it a second time',()=>{
 const early={_MaterialPluginClassToMainDefine:{LookWaterPaint:'MATERIALPLUGIN_1',Other:'MATERIALPLUGIN_2'},_MaterialPluginCounter:2};namePlugins(early);
 const all=Object.values(early._MaterialPluginClassToMainDefine);assert.equal(early._MaterialPluginClassToMainDefine.LookWaterPaint,'MATERIALPLUGIN_1');assert.equal(new Set(all).size,all.length);assert.equal(all.length,PLUGIN_NAMES.length+1);
});

test('the text no longer depends on who comes first',async()=>{
 const {NullEngine,Scene,PBRMaterial,MaterialPluginBase}=await import('@babylonjs/core');
 class Tree extends MaterialPluginBase{constructor(m){super(m,'a',300,{MOONFOREST_TREE_COVERAGE:true},true,true);}getClassName(){return 'MoonforestTreeCoverage';}}
 class Toon extends MaterialPluginBase{constructor(m){super(m,'b',310,{MOONFOREST_VILLAGE_TOON:true},true,true);}getClassName(){return 'MoonforestVillageToonShade';}}
 const words=order=>{const engine=new NullEngine(),scene=new Scene(engine),out={};for(const Kind of order){const material=new PBRMaterial('m',scene);new Kind(material);out[Kind.name]=Object.keys(material.pluginManager._defineNamesFromPlugins).filter(name=>name.startsWith('MATERIALPLUGIN'));}scene.dispose();engine.dispose();return out;};
 const one=words([Tree,Toon]),two=words([Toon,Tree]);assert.deepEqual(one,two);assert.deepEqual(one.Tree,[known.MoonforestTreeCoverage]);assert.notDeepEqual(one.Tree,one.Toon);
});

test('all of the game\'s own kinds are on the list, and the main script names them before it makes anything',()=>{
 const own=new Set(),read=url=>{for(const entry of readdirSync(url,{withFileTypes:true})){const at=new URL(entry.name+(entry.isDirectory()?'/':''),url);if(entry.isDirectory()){if(entry.name!=='generated')read(at);continue;}if(!entry.name.endsWith('.js'))continue;
  const text=readFileSync(at,'utf8');if(!/extends (MaterialPluginBase|VillageToonShade)\b/.test(text))continue;const names=[...text.matchAll(/getClassName\s*\(\)\s*\{\s*return '(\w+)'/g)].map(m=>m[1]);assert.ok(names.length,entry.name+' has a kind without a name: the engine would take it for another');for(const name of names)own.add(name);}};
 read(new URL('../src/',import.meta.url));assert.ok(own.size>=20);assert.deepEqual([...own].filter(name=>!PLUGIN_NAMES.includes(name)),[]);
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.ok(main.includes("import './plugin-names.js';"));
});
