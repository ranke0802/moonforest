// What comes with the very start of the game (everything src/main.js imports outright): the release build refuses editing tools and the villagers' ink there
// (scripts/runtime-module-graph.mjs), and it says so only on the build machine. The same rule asked of the sources, so that it is seen before a push (2026-12-30:
// the new look of the land had pulled cherry-trees.js and npc-look.js into the start).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),guard=readFileSync(root+'/scripts/runtime-module-graph.mjs','utf8'),forbidden=new RegExp(/developmentOnly=\/(.+)\/;/.exec(guard)[1]);
const outright=file=>[...readFileSync(file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'').matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"]([^'"]+)['"]/g)].map(m=>m[1]);
const start=()=>{const first=root+'/src/main.js',from=new Map([[first,null]]),queue=[first];while(queue.length){const file=queue.shift();for(const name of outright(file)){if(!name.startsWith('.'))continue;const next=path.resolve(path.dirname(file),name.split('?')[0]);if(!/\.m?js$/.test(next)||from.has(next)||!existsSync(next))continue;from.set(next,file);queue.push(next);}}return from;};
test('no editing tool and no villagers\' ink comes with the start of the game',()=>{
 const from=start();assert.ok(from.size>300,'the walk through the imports found '+from.size+' modules');
 for(const file of from.keys()){if(!forbidden.test(file.replaceAll('\\','/')))continue;const way=[];for(let f=file;f;f=from.get(f))way.unshift(path.relative(root,f));assert.fail(way.join(' -> '));}
});
test('the new look of the land is fetched beside the start, not in it',()=>{
 const from=start(),named=name=>[...from.keys()].some(f=>f.replaceAll('\\','/').endsWith(name));
 assert.ok(named('/src/v03/look/canvas.js'));assert.ok(!named('/src/v03/look/game.js'));assert.ok(!named('/src/v03/look/index.js'));assert.ok(!named('/src/v03/look/trees-library.js'));
});
