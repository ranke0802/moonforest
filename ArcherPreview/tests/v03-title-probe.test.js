import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTitleProbe,TITLE_PROBE_FIELDS} from '../src/v03/title-probe.js';

const observable=()=>{const list=new Set();return {add(fn){const o={fn};list.add(o);return o;},remove(o){list.delete(o);},fire(){for(const o of [...list])o.fn();},get size(){return list.size;}};};
function fixture(){
 let clock=1000;const names=['onBeforeRenderObservable','onAfterRenderObservable','onBeforeActiveMeshesEvaluationObservable','onAfterActiveMeshesEvaluationObservable','onBeforeRenderTargetsRenderObservable','onAfterRenderTargetsRenderObservable','onBeforeDrawPhaseObservable','onAfterDrawPhaseObservable'];
 const scene=Object.fromEntries(names.map(name=>[name,observable()]));
 const engine={_compiledEffects:{a:{_isReady:true},b:{_isReady:false},c:{_isReady:true}},_gl:{getError(){clock+=7;return 0;}}};
 // One drawn frame: 2 ms before the render, then choose 3, targets 4, draw 20, 1 ms after.
 const drawn=()=>{clock+=2;scene.onBeforeRenderObservable.fire();scene.onBeforeActiveMeshesEvaluationObservable.fire();clock+=3;scene.onAfterActiveMeshesEvaluationObservable.fire();
  scene.onBeforeRenderTargetsRenderObservable.fire();clock+=4;scene.onAfterRenderTargetsRenderObservable.fire();scene.onBeforeDrawPhaseObservable.fire();clock+=20;scene.onAfterDrawPhaseObservable.fire();scene.onAfterRenderObservable.fire();clock+=1;};
 return {scene,engine,names,drawn,now:()=>clock,advance:ms=>{clock+=ms;}};
}
test('one row a second: frame work, the render and its parts, the graphics round trip, shaders and what still streams',()=>{
 const f=fixture(),probe=createTitleProbe({scene:f.scene,engine:f.engine,now:f.now,pending:()=>[5,2],sync:true});
 for(let i=0;i<10;i++){probe.frame(i===3?90:30);f.drawn();f.advance(70);}
 probe.frame(30); // 1000 ms have passed: the row is taken here
 const report=probe.report();assert.deepEqual(report.fields,TITLE_PROBE_FIELDS);assert.equal(report.rows.length,1);
 const row=Object.fromEntries(TITLE_PROBE_FIELDS.map((name,i)=>[name,report.rows[0][i]]));
 assert.equal(row.frames,11);assert.equal(row.workMaxMs,90);assert.ok(Math.abs(row.workMs-(30*10+90)/11)<.06);
 assert.equal(row.renderMaxMs,27);assert.ok(Math.abs(row.renderMs-270/11)<.06);assert.ok(Math.abs(row.chooseMs-30/11)<.06);assert.ok(Math.abs(row.targetsMs-40/11)<.06);assert.ok(Math.abs(row.drawMs-200/11)<.06);
 assert.equal(row.gpuSyncMs,7);assert.equal(row.shaders,3);assert.equal(row.shadersPending,1);assert.equal(row.geometryPending,5);assert.equal(row.texturePending,2);
 assert.equal(report.reason,null);assert.equal(report.frames,11);
});
test('stop takes the last part-second, names why the title ended and lets go of every observer',()=>{
 const f=fixture(),probe=createTitleProbe({scene:f.scene,engine:f.engine,now:f.now});
 assert.ok(f.names.every(name=>f.scene[name].size===1));
 probe.frame(12);f.drawn();f.advance(100);probe.stop('limit');
 assert.equal(probe.active,false);assert.ok(f.names.every(name=>f.scene[name].size===0));
 const report=probe.report();assert.equal(report.reason,'limit');assert.equal(report.rows.length,1);assert.equal(report.rows[0][1],1);assert.equal(report.rows[0][12],null);
 probe.frame(50);probe.stop('quiet');assert.equal(probe.report().rows.length,1);assert.equal(probe.report().reason,'limit');
});
test('rows are bounded and a scene without the observables or an engine without a context still reports',()=>{
 let clock=0;const probe=createTitleProbe({scene:{},engine:{},now:()=>clock,maxRows:3});
 for(let i=0;i<10;i++){probe.frame(5);clock+=1000;}
 probe.stop();const report=probe.report();assert.equal(report.rows.length,3);assert.equal(report.rows[0][9],null);assert.equal(report.rows[0][10],null);
});
test('wired: started when the title world is ready, stopped with its reason before the menu, dropped after',()=>{
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.ok(boot.includes("loadTrace.mark('title:world-ready');api.titleProbe?.('start');"));
 assert.ok(boot.includes("api.titleProbe?.('stop',state.pairTitle?'curtain':state.quietTime>=REVEAL_QUIET?'quiet':'limit');state.revealed=true;title.setSceneReady(true);loadTrace.finish("));
 assert.ok(boot.includes("api.titleProbe?.('drop');"));
 assert.ok(main.includes("world.loadProbe?.frame(frameLoop.workMs??0);"));
 assert.ok(main.includes("titleProbe:world.loadProbe?.report()??null"));
});
test('the graphics round trip is asked for only on request: by default no synchronous call is made',()=>{
 const f=fixture();let calls=0;f.engine._gl.getError=()=>{calls++;return 0;};
 const probe=createTitleProbe({scene:f.scene,engine:f.engine,now:f.now});
 for(let i=0;i<3;i++){probe.frame(10);f.advance(600);}
 probe.stop('quiet');assert.equal(calls,0);assert.ok(probe.report().rows.length>=1);assert.ok(probe.report().rows.every(row=>row[9]===null));
 assert.ok(readFileSync(new URL('../src/main.js',import.meta.url),'utf8').includes("sync:new URLSearchParams(location.search).get('titleprobe')==='1'"));
});
test('the loading probe: the same rows with the drawn count and the caller\'s own columns',()=>{
 const f=fixture();let held=0;
 const probe=createTitleProbe({scene:f.scene,engine:f.engine,now:f.now,note:'load',extraFields:['screen','heldFrames'],extra:()=>['title',held]});
 // Ten frames, four of them drawn; six were held back.
 for(let i=0;i<10;i++){probe.frame(8);if(i%3===0)f.drawn();else held++;f.advance(100);}
 probe.frame(8);probe.stop('title');
 const report=probe.report();assert.equal(report.note,'load');assert.deepEqual(report.fields,[...TITLE_PROBE_FIELDS,'screen','heldFrames']);
 const row=Object.fromEntries(report.fields.map((name,i)=>[name,report.rows[0][i]]));
 assert.equal(row.frames,11);assert.equal(row.drawn,4);assert.equal(row.screen,'title');assert.equal(row.heldFrames,6);
 // A caller column that throws leaves nulls, never a lost row.
 const broken=createTitleProbe({scene:{},engine:{},now:f.now,extraFields:['screen'],extra:()=>{throw new Error('no document');}});
 broken.frame(1);f.advance(1200);broken.frame(1);assert.equal(broken.report().rows[0].at(-1),null);
});
test('wired: the loading probe runs from load:begin, hands over to the title probe and is in the trace; ?holdlogo=1 keeps the logo up',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),page=readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8');
 assert.ok(main.includes("loadMark('load:begin');startLoadPhaseProbe();"));
 assert.ok(main.includes("if(action==='start'){loadPhaseProbe?.stop('title');"));
 assert.ok(main.includes("loadPhaseProbe?.stop('left');loadPhaseProbe=null;"));
 assert.ok(main.includes("loadProbe:loadPhaseProbe?.report()??null"));
 assert.ok(main.includes("if(world.coveredDraw&&loadingAsset&&(!ready||world.coveredDraw.waits>0)){world.coveredDraw.held=(world.coveredDraw.held|0)+1;return;}"));
 assert.ok(page.includes("const holdLogo=/[?&]holdlogo=1(?:&|$)/.test(location.search);"));
 assert.ok(page.includes("if((intent||skipLogo)&&known&&!holdLogo){loadMark('splash:skipped');"));
 assert.ok(page.includes("mark[0]==='load:complete'"));
});
