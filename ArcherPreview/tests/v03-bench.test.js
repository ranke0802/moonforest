import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,MeshBuilder,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {createBench,summarize,summarizeToggles,verdict} from '../src/v03/bench.js';
import {createLoadTrace} from '../src/v03/load-trace.js';
import {disabledComparisonFeatures} from '../src/performance-comparison.js';
test('recordings identify opted-out feature comparisons without saving unrelated URL fields',()=>{
 assert.deepEqual(disabledComparisonFeatures(),[]);
 assert.deepEqual(disabledComparisonFeatures('?game=moonforest-0.4.html&pets=0&chapterCamps=1&vista=0&unrelated=0'),['pets','vista']);
 assert.deepEqual(disabledComparisonFeatures('?itemIcons=0&leaves=0&chapterCamps=0&riding=0'),['riding','chapterCamps','leaves','itemIcons']);
});
test('bench summary reports fps, 1% low and stalls',()=>{
 const r=summarize([...Array(99).fill(16.7),200]);
 assert.equal(r.frames,100);assert.equal(r.stallsOver100ms,1);assert.equal(r.fps1Low,5);assert.ok(r.fpsAvg>40&&r.fpsAvg<60);assert.equal(r.frameMsMedian,16.7);
});
test('resolution sweep tells a GPU limit from a CPU limit',()=>{
 assert.equal(verdict([{scale:1,frameMsMedian:22},{scale:1.4,frameMsMedian:18},{scale:2,frameMsMedian:15}]),'gpu');
 assert.equal(verdict([{scale:1,frameMsMedian:21},{scale:1.4,frameMsMedian:20.5},{scale:2,frameMsMedian:20}]),'cpu');
 assert.equal(verdict([]),'unknown');
 assert.equal(verdict([{scale:1,frameMsMedian:16.7},{scale:2,frameMsMedian:16.6}]),'none');
});
test('toggle sweep isolates MSAA, sharpen, shadows and outlines and restores every setting',async t=>{
 assert.deepEqual(summarizeToggles([
  {name:'baseline',frameMsMedian:32},
  {name:'msaa2',frameMsMedian:29.5},
  {name:'shadowsOff',frameMsMedian:24.2},
  {name:'outlinesOff',frameMsMedian:31.8},
 ]),{baselineMs:32,topBottleneck:'shadowsOff',topDeltaMs:-7.8});

 const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);
 t.after(()=>engine.dispose());
 const camera=new FreeCamera('c',new Vector3(0,2,-6),scene);camera.alpha=1.25;
 const box=MeshBuilder.CreateBox('hero_Outline',{},scene);
 const mat=new StandardMaterial('heroOutlineMat',scene);box.material=mat;
 const sharpen={name:'phone-sharpen',samples:4};
 let attached=true;
 camera.detachPostProcess=pp=>{if(pp===sharpen)attached=false;};
 camera.attachPostProcess=pp=>{if(pp===sharpen)attached=true;};
 const villageOutlines={suspended:false};
 const world={mapId:'village',scene,camera,phoneSharpen:sharpen,villageOutlines};
 const {document}=parseHTML('<!doctype html><html><body><div id="host"></div></body></html>');
 const states=[];
 const bench=createBench({
  doc:document,getWorld:()=>world,onStateChange:s=>states.push(s),
  wait:async()=>{for(let i=0;i<3;i++)scene.render();},
 });
 const result=await bench.run();
 assert.equal(result.version,2);
 assert.ok('beforeObsMs' in result.orbit.cpuMedian&&'animMs' in result.orbit.cpuMedian&&'evalMs' in result.orbit.cpuMedian&&'drawAndPostMs' in result.orbit.cpuMedian,'bench records scene.render() CPU sub-buckets');
 assert.ok(result.pipeline&&'lookStraight' in result.pipeline&&'oneInk' in result.pipeline,'bench records straight pipeline and oneInk counters');
 assert.deepEqual(states,[true,false]);
 assert.deepEqual(result.toggles.map(row=>row.name),['baseline','msaa2','msaa1','sharpenOff','shadowsOff','outlinesOff']);
 assert.equal(sharpen.samples,4,'MSAA samples restored');
 assert.equal(attached,true,'sharpen post-process re-attached');
 assert.equal(scene.shadowsEnabled,true,'shadows restored');
 assert.equal(villageOutlines.suspended,false,'village outlines restored');
 assert.equal(box.isVisible,true,'outline shell mesh restored');
 assert.equal(camera.alpha,1.25,'camera alpha restored');

 // Settings mount adds the PWA performance sweep button and invokes onRunBench.
 let triggered=0;
 const trace=createLoadTrace({view:document.defaultView,doc:document});
 trace.mount({host:document.getElementById('host'),t:k=>k,onRunBench:()=>{triggered++;}});
 const btn=document.getElementById('v03-bench-run');
 assert.ok(btn);btn.click();assert.equal(triggered,1);
 trace.dispose();bench.dispose();
});
