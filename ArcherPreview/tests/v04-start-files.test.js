import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {START_MODULES,startChunks,startFilesScript,preloadStartChunks} from '../scripts/preload-start-chunks.mjs';

// What every start asks for one after the other is named in the page (2026-12-30).
const project=new URL('../',import.meta.url),chunk=(fileName,{facade=null,modules=[],imports=[],css=[]}={})=>({type:'chunk',fileName,facadeModuleId:facade&&'C:\\game\\'+facade.replaceAll('/','\\'),moduleIds:modules.map(m=>'/game/'+m),imports,viteMetadata:{importedCss:new Set(css)}});
const bundle=()=>Object.fromEntries([
 chunk('assets/main.js',{facade:'moonforest-0.4.html',modules:['src/main.js'],imports:['assets/engine.js','assets/core.js'],css:['assets/main.css']}),chunk('assets/engine.js',{modules:['node_modules/@babylonjs/core/Engines/engine.js']}),chunk('assets/core.js',{modules:['src/a.js','src/shared.js'],imports:['assets/engine.js'],css:['assets/core.css']}),
 chunk('assets/part.js',{facade:'src/v03/index.js',imports:['assets/part-core.js']}),chunk('assets/part-core.js',{modules:['src/v03/index.js','src/v03/boot.js'],imports:['assets/engine.js','assets/core.js','assets/lazy.js'],css:['assets/part.css','assets/main.css']}),chunk('assets/lazy.js',{modules:['node_modules/@babylonjs/core/Shaders/pbr.vertex.js']}),
 chunk('assets/pbr.js',{facade:'node_modules/@babylonjs/core/Shaders/pbr.vertex.js',imports:['assets/lazy.js']}),chunk('assets/later.js',{facade:'src/editor.js'}),
].map(item=>[item.fileName,item]).concat([['assets/x.png',{type:'asset',fileName:'assets/x.png'}]]));

test('everything a part needs is named once, in order, without what the page names already',()=>{
 const all=bundle(),r=startChunks(all,all['assets/main.js'],['src/v03/index.js','node_modules/@babylonjs/core/Shaders/pbr.vertex.js','src/shared.js','src/gone.js']);
 assert.deepEqual(r,{scripts:['assets/part.js','assets/part-core.js','assets/lazy.js','assets/pbr.js'],styles:['assets/part.css'],missing:['src/gone.js']});
});

test('the page asks for them with low priority, and in the old way when told so in its address',()=>{
 const run=search=>{const links=[];Function('location','document',startFilesScript(['a.js','b.js'],['c.css']))({search},{createElement:()=>({}),head:{appendChild:link=>links.push(link)}});return links;};
 assert.deepEqual(run('?noshell=1').map(l=>[l.rel,l.as??null,l.href,l.fetchPriority,l.crossOrigin]),[['modulepreload',null,'./a.js','low',''],['modulepreload',null,'./b.js','low',''],['preload','style','./c.css','low','']]);
 for(const search of ['?fast=0','?a=1&fast-start=0','?fast-start=0&b=2'])assert.equal(run(search).length,0,search);assert.equal(run('?fast=01').length,3);
});

test('only the game\'s own page gets the list, and only in a build',()=>{
 const seen=[],handler=preloadStartChunks({page:'moonforest-0.4.html',modules:['src/v03/index.js'],report:r=>seen.push(r)}).transformIndexHtml.handler,all=bundle();
 assert.equal(handler('',{filename:'/game/moonforest-shell.html',bundle:all,chunk:all['assets/main.js']}),undefined);assert.equal(handler('',{filename:'/game/moonforest-0.4.html'}),undefined);
 const [tag]=handler('',{filename:'C:\\game\\moonforest-0.4.html',bundle:all,chunk:all['assets/main.js']});assert.equal(tag.tag,'script');assert.match(tag.children,/part-core\.js/);assert.doesNotMatch(tag.children,/<\/script/);assert.equal(seen.length,1);
});

test('every file of the list exists, and what the 0.4 part waits for in main.js is on it',()=>{
 for(const file of START_MODULES)assert.ok(existsSync(new URL(file,project)),file);assert.equal(new Set(START_MODULES).size,START_MODULES.length);
 const main=readFileSync(new URL('src/main.js',project),'utf8'),block=main.slice(main.indexOf("import('./v03/index.js')"),main.indexOf('const {createDestruction}=destructionMod'));
 const waited=[...block.matchAll(/import\('\.\/(v03\/[^']+)'\)/g)].map(m=>'src/'+m[1]);assert.ok(waited.length>=7);for(const file of waited)assert.ok(START_MODULES.includes(file),file);
 // … and the new look of the land, which every start asks for beside it
 const beside=[...main.matchAll(/=newLook\?import\('\.\/(v03\/[^']+)'\)/g)].map(m=>'src/'+m[1]);assert.deepEqual(beside,['src/v03/look/game.js']);assert.ok(START_MODULES.includes(beside[0]));
});
