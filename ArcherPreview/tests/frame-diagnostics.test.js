import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameDiagnostics,createFrameDiagnostics,gpuDiagnosticLine} from '../src/frame-diagnostics.js';
import {FrameLoop} from '../src/frame-loop.js';
import {Observable} from '@babylonjs/core/Misc/observable.js';
import {GpuFrameSampler} from '../src/scene-diagnostics.js';

const draw=(monitor,time,limit=30,work=4,context)=>{monitor.begin(time,limit);monitor.end(time+work,context);};
test('normal mobile pacing is 30 FPS / 33ms and is never counted as a delayed frame',()=>{
 const m=new FrameDiagnostics();for(let i=0;i<=90;i++)draw(m,i*1000/30);
 const s=m.summary();assert.ok(Math.abs(s.fps-30)<1e-8);assert.ok(Math.abs(s.frameMs-1000/30)<1e-8);
 assert.equal(s.slowFrames,0);assert.equal(s.thresholdMs,50);assert.equal(s.samples,90);assert.equal(m.events.length,0);
});
test('sustained 40 FPS at a 60 FPS target is visible without fabricating 50 ms stalls',()=>{
 const m=new FrameDiagnostics();for(let i=0;i<=200;i++)draw(m,i*25,60,18);
 const s=m.summary();assert.equal(s.fps,40);assert.equal(s.slowFrames,0);assert.equal(s.missedTargetFrames,200);
 assert.equal(s.meanFrameMs,25);assert.equal(s.meanWorkMs,18);assert.equal(s.p95WorkMs,18);
 m.reset();assert.equal(m.summary().meanWorkMs,null);assert.equal(m.summary().missedTargetFrames,0);
 for(let i=0;i<=100;i++)draw(m,i*1000/60,60,8);
 assert.equal(m.summary().missedTargetFrames,0);
});
test('raw stalls are not capped at simulation delta; reports retain location and bounded event history',()=>{
 const m=new FrameDiagnostics();let contexts=0;
 const context=()=>{contexts++;return {position:[12.3,-8.2],camera:[1.2,.9,13],activity:'이동 · 모델 준비'};};
 draw(m,0);draw(m,33);draw(m,453,30,7,context);
 const s=m.summary();assert.equal(s.frameMs,420);assert.equal(s.maxMs,420);assert.equal(s.p95Ms,420);assert.equal(s.maxWorkMs,7);assert.equal(s.slowFrames,1);
 assert.equal(contexts,1);assert.equal(m.events[0].frameMs,420);assert.deepEqual(m.events[0].position,[12.3,-8.2]);
 for(let i=1;i<=60;i++)draw(m,453+i*100,30,2,context);
 assert.equal(m.events.length,32);assert.equal(contexts,61);
});
test('only recent ten seconds affect peaks and slow counts and storage remains bounded',()=>{
 const m=new FrameDiagnostics();draw(m,0);draw(m,250);
 for(let i=1;i<=4000;i++)draw(m,250+i*1000/30);
 const s=m.summary();assert.ok(s.samples<=301);assert.equal(s.slowFrames,0);assert.ok(s.maxMs<34);
 assert.equal(m.count,2048);assert.equal(m.times.length,2048);assert.equal(m.events.length,1);
});
test('paused/hidden time and FPS cap changes are not reported as gameplay stalls',()=>{
 const m=new FrameDiagnostics();draw(m,0);draw(m,34);m.suspend();
 draw(m,60000);draw(m,60034);assert.equal(m.summary().slowFrames,0);assert.equal(m.events.length,0);
 draw(m,61000,60);draw(m,61000+1000/60,60);const s=m.summary();
 assert.equal(s.samples,1);assert.equal(s.targetFps,60);assert.ok(Math.abs(s.fps-60)<1e-7);assert.equal(m.events.length,0);
 m.reset();assert.equal(m.summary().samples,0);assert.equal(m.summary().frameMs,null);assert.equal(m.events.length,0);
});

function ui({autoRecord=false,stored='0',clipboard={writeText:async()=>{}},metadata=()=>({character:'warrior-v3'}),loads,memory,contentRuntime,zoom,renderMetrics,onEnabled,onCollecting,onMapChanged,onReset}={}){
 let time=0,clockCalls=0,contextCalls=0,writes=0;
 const ids=['frame-diagnostics','frame-diagnostics-toggle','copy-frame-diagnostics','reset-frame-diagnostics','frame-diagnostics-status','frame-diagnostics-export','diagnostic-fps','diagnostic-frame','diagnostic-stalls','diagnostic-detail','diagnostic-load','diagnostic-load-phases','diagnostic-memory','diagnostic-textures','diagnostic-zoom','diagnostic-zoom-range'];
 ids.push('diagnostic-render','diagnostic-detail-frame','diagnostic-gpu','diagnostic-boss-gpu','diagnostic-boss-comparison','diagnostic-boss-title','diagnostic-boss-frame','diagnostic-boss-peak','diagnostic-boss-draw','diagnostic-boss-memory','diagnostic-boss-cpu','diagnostic-boss-live','diagnostic-boss-stages','diagnostic-boss-note');
 ids.push('long-frame-start','long-frame-stop','long-frame-download','long-frame-status');
 const nodes=Object.fromEntries(ids.map(id=>[id,{dataset:{},hidden:false,disabled:false,checked:false,value:'',listeners:{},_text:'',
  get textContent(){return this._text;},set textContent(v){writes++;this._text=v;},
  addEventListener(type,listener){this.listeners[type]=listener;},focus(){this.focused=true;},select(){this.selected=true;}}]));
 const storage={getItem:()=>stored,setItem:(_,v)=>stored=v};
 const diagnostic=createFrameDiagnostics({autoRecord,doc:{getElementById:id=>nodes[id]},storage,now:()=>{clockCalls++;return time;},clipboard,metadata,loads,memory,contentRuntime,zoom,renderMetrics,onEnabled,onCollecting,onMapChanged,onReset,
  context:()=>{contextCalls++;return {position:[3,-5],activity:'회전/시점 조작'};}});
 const frame=(at,active=true)=>{time=at;diagnostic.beginFrame(active,30);time=at+4;diagnostic.endFrame();};
 const toggle=on=>{nodes['frame-diagnostics-toggle'].checked=on;nodes['frame-diagnostics-toggle'].listeners.change();};
 return {diagnostic,nodes,frame,toggle,counts:()=>({clockCalls,contextCalls,writes,stored}),setTime:t=>time=t};
}
test('disabled diagnostics perform no timing, context collection or HUD updates; choice persists',()=>{
 const f=ui(),initial=f.counts().writes;
 for(let i=0;i<100;i++)f.frame(i*33);
 assert.equal(f.counts().clockCalls,0);assert.equal(f.counts().contextCalls,0);assert.equal(f.counts().writes,initial);
 assert.equal(f.nodes['frame-diagnostics'].hidden,true);assert.equal(f.nodes['copy-frame-diagnostics'].disabled,true);
 f.toggle(true);assert.equal(f.nodes['frame-diagnostics'].hidden,false);assert.equal(f.counts().stored,'1');
 f.frame(0);f.frame(100);assert.equal(f.counts().contextCalls,1);
 f.toggle(false);const calls=f.counts().clockCalls;f.frame(1000);assert.equal(f.counts().clockCalls,calls);
});

test('combined content owner counters run only for explicit snapshot/export, never frames or periodic paint',async()=>{
 let calls=0,exported;const f=ui({stored:'1',contentRuntime:()=>({sample:++calls}),clipboard:{writeText:async text=>exported=JSON.parse(text)}});
 for(let i=0;i<120;i++)f.frame(i*33);f.diagnostic.refresh();f.diagnostic.suspend();assert.equal(calls,0);
 assert.deepEqual(f.diagnostic.snapshot().contentRuntime,{sample:1});await f.nodes['copy-frame-diagnostics'].listeners.click();assert.deepEqual(exported.contentRuntime,{sample:2});
 f.toggle(false);for(let i=0;i<20;i++)f.frame(6000+i*33);assert.equal(calls,2);
});
test('CPU stage counters accumulate only during play and reset on the next frame',()=>{
 const f=ui({stored:'1'});f.setTime(0);f.diagnostic.beginFrame(true,60);f.setTime(4);f.diagnostic.endFrame();
 f.setTime(100);f.diagnostic.beginFrame(true,60);
 const world=f.diagnostic.mark();f.setTime(110);f.diagnostic.measure('worldUpdateMs',world);
 const hud=f.diagnostic.mark();f.setTime(112);f.diagnostic.measure('hudUpdateMs',hud);
 const projection=f.diagnostic.mark();f.setTime(115);f.diagnostic.measure('hudUpdateMs',projection);
 f.setTime(170);f.diagnostic.endFrame();
 let e=f.diagnostic.snapshot().recentDelays.at(-1);assert.equal(e.worldUpdateMs,10);assert.equal(e.hudUpdateMs,5);
 f.setTime(200);f.diagnostic.beginFrame(true,60);f.setTime(202);f.diagnostic.endFrame();
 e=f.diagnostic.snapshot().recentDelays.at(-1);assert.equal(e.worldUpdateMs,0);assert.equal(e.hudUpdateMs,0);
 f.toggle(false);const before=f.counts().clockCalls;assert.equal(f.diagnostic.mark(),null);f.diagnostic.measure('hudUpdateMs',null);assert.equal(f.counts().clockCalls,before);
});

test('manual player animation sections stay inside prelude and do not replace SDK animation time',()=>{
 const f=ui({stored:'1',renderMetrics:()=>({animationMs:.4})});
 f.setTime(0);f.diagnostic.beginFrame(true,60);f.setTime(4);f.diagnostic.endFrame();
 f.setTime(20);f.diagnostic.beginFrame(true,60);
 const prelude=f.diagnostic.mark(),controller=f.diagnostic.mark();
 f.setTime(22);f.diagnostic.measure('playerControllerMs',controller);
 const animation=f.diagnostic.mark();f.setTime(34);f.diagnostic.measure('playerAnimationMs',animation);
 const audio=f.diagnostic.mark();f.setTime(35);f.diagnostic.measure('actionAudioMs',audio);
 f.diagnostic.measure('framePreludeMs',prelude);f.setTime(80);f.diagnostic.endFrame();
 const report=f.diagnostic.snapshot(),event=report.recentDelays.at(-1);
 assert.equal(event.playerControllerMs,2);assert.equal(event.playerAnimationMs,12);assert.equal(event.actionAudioMs,1);assert.equal(event.framePreludeMs,15);
 assert.equal(event.render.animationMs,.4);assert.match(report.measurement,/sections nested within framePreludeMs/);
 f.setTime(100);f.diagnostic.beginFrame(true,60);f.setTime(160);f.diagnostic.endFrame();
 for(const key of ['playerControllerMs','playerAnimationMs','actionAudioMs'])assert.equal(f.diagnostic.snapshot().recentDelays.at(-1)[key],0);
 f.toggle(false);const calls=f.counts().clockCalls;
 for(const key of ['playerControllerMs','playerAnimationMs','actionAudioMs'])f.diagnostic.measure(key,f.diagnostic.mark());
 assert.equal(f.counts().clockCalls,calls);
});

test('GPU collecting hooks transition once and reset/map/pause stop pending measurement without enabling disabled work',()=>{
 const transitions=[],boundaries=[];let reads=0;
 const f=ui({onCollecting:v=>transitions.push(v),onMapChanged:()=>boundaries.push('map'),onReset:()=>boundaries.push('reset'),renderMetrics:()=>{reads++;return {};}});
 for(let i=0;i<20;i++)f.frame(i*33);assert.equal(reads,0);assert.deepEqual(transitions,[]);
 f.toggle(true);f.frame(1000);f.frame(1033);f.frame(1066);assert.deepEqual(transitions,[true]);
 f.frame(1100,false);f.frame(1133,false);f.diagnostic.suspend();assert.deepEqual(transitions,[true,false]);
 f.frame(1200);f.nodes['reset-frame-diagnostics'].listeners.click();assert.deepEqual(boundaries,['reset']);
 f.diagnostic.mapChanged();assert.deepEqual(transitions,[true,false,true,false]);assert.deepEqual(boundaries,['reset','map']);
 f.frame(1300);f.toggle(false);const count=reads;f.frame(1400);f.diagnostic.suspend();assert.equal(reads,count);assert.deepEqual(transitions,[true,false,true,false,true,false]);
});

test('settings pause preserves completed GPU timing as historical JSON with fresh age, map/reset/context loss erase it',async()=>{
 let time=0,resultReady=false,serial=0,deleted=0,copied;
 const engine={onBeginFrameObservable:new Observable(),onEndFrameObservable:new Observable(),onContextLostObservable:new Observable(),onContextRestoredObservable:new Observable()};
 const driver={lost:()=>false,disjoint:()=>false,busy:()=>false,begin:()=>({id:++serial}),end:()=>{},available:()=>resultReady,result:()=>12.5e6,remove:()=>deleted++};
 const sampler=new GpuFrameSampler(engine,{now:()=>time,driverFactory:()=>driver});
 const f=ui({stored:'1',onCollecting:v=>sampler.setActive(v),onMapChanged:()=>sampler.reset('paused'),onReset:()=>sampler.reset('paused'),renderMetrics:()=>({gpu:sampler.sample()}),clipboard:{writeText:async v=>copied=JSON.parse(v)}});
 f.frame(0);time=10;engine.onBeginFrameObservable.notifyObservers();time=20;engine.onEndFrameObservable.notifyObservers();
 resultReady=true;time=30;engine.onBeginFrameObservable.notifyObservers();f.frame(40);f.diagnostic.refresh();assert.match(f.nodes['diagnostic-gpu'].textContent,/GPU 평균 12.5 ms/);
 time=270;resultReady=false;engine.onBeginFrameObservable.notifyObservers();time=280;f.diagnostic.suspend();assert.equal(deleted,2);assert.match(f.nodes['diagnostic-gpu'].textContent,/GPU 최근 12.5 ms · 일시정지/);
 time=5000;f.setTime(time);await f.nodes['copy-frame-diagnostics'].listeners.click();const sample=copied.renderMetrics.gpu;
 assert.equal(sample.status,'paused');assert.equal(sample.meanMs,null);assert.equal(sample.retained.meanMs,12.5);assert.equal(sample.retained.samples,1);assert.equal(sample.retained.ageMs,4980);assert.match(copied.measurement,/historical completed samples/);assert.equal(serial,2,'copying does not create a GPU query');
 f.diagnostic.mapChanged();await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(copied.renderMetrics.gpu.retained,null);
 time=6000;f.frame(6000);engine.onBeginFrameObservable.notifyObservers();time=6010;engine.onEndFrameObservable.notifyObservers();resultReady=true;time=6020;engine.onBeginFrameObservable.notifyObservers();f.frame(6030);
 f.nodes['reset-frame-diagnostics'].listeners.click();await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(copied.renderMetrics.gpu.retained,null);assert.equal(copied.renderMetrics.gpu.latest,null);
 engine.onContextLostObservable.notifyObservers();await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(copied.renderMetrics.gpu.status,'context-lost');assert.equal(copied.renderMetrics.gpu.meanMs,null);sampler.dispose();
});

test('GPU HUD separates unsupported/pending/disjoint/stale states and displays true zero only when valid',()=>{
 for(const [status,label] of Object.entries({unsupported:'미지원',pending:'결과 대기',disjoint:'계측 무효',stale:'오래된 표본','context-lost':'화면 복구 대기'})){
  const line=gpuDiagnosticLine({status,meanMs:null});assert.match(line,/GPU —/);assert.ok(line.includes(label));assert.equal(line.includes('0.0 ms'),false);
 }
 assert.equal(gpuDiagnosticLine({status:'valid',meanMs:0,samples:1}),'GPU 평균 0.0 ms · 비동기 1표본');
});

test('paused preview CPU counter mutations cannot overwrite last play snapshot while GPU retained age refreshes',async()=>{
 let active=false,age=0,copied;const shared={drawCalls:80,sceneMs:3,animationMs:1};
 const renderMetrics=()=>{shared.gpu=active?{status:'valid',meanMs:11,samples:1,latest:{sampleId:'original',ms:11,startAtMs:10,endAtMs:20}}:{status:'paused',meanMs:null,latest:null,retained:{meanMs:11,samples:1,ageMs:age,historical:true}};return shared;};
 const f=ui({stored:'1',onCollecting:v=>active=v,renderMetrics,clipboard:{writeText:async v=>copied=JSON.parse(v)}});
 f.frame(100);shared.drawCalls=999;shared.sceneMs=91;shared.animationMs=42;age=500;f.diagnostic.suspend();
 assert.match(f.nodes['diagnostic-render'].textContent,/드로콜 80 · 화면 CPU 3.0 ms/);age=1500;
 await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(copied.renderMetrics.drawCalls,80);assert.equal(copied.renderMetrics.sceneMs,3);assert.equal(copied.renderMetrics.animationMs,1);assert.equal(copied.renderMetrics.gpu.status,'paused');assert.equal(copied.renderMetrics.gpu.retained.ageMs,1500);
});

test('existing HUD opens spawn comparison, records memory and draws, and exports independent completed comparisons',async()=>{
 let calls=0,heap=100,drawCalls=80,copied;const enabled=[];
 const f=ui({renderMetrics:()=>{calls++;return {drawCalls,sceneMs:3,animationMs:1};},onEnabled:v=>enabled.push(v),memory:()=>({jsUsedBytes:heap*1048576}),clipboard:{writeText:async value=>copied=JSON.parse(value)}});
 f.diagnostic.bossEvent({type:'begin'});f.frame(0);assert.equal(calls,0);assert.deepEqual(enabled,[false]);
 f.toggle(true);for(let i=0;i<=100;i++)f.frame(i*33);
 f.setTime(3310);f.diagnostic.bossEvent({type:'begin',label:'비탄의 마녀',mode:'cold'});assert.equal(f.nodes['diagnostic-boss-comparison'].open,true);
 f.setTime(3400);f.diagnostic.bossEvent({type:'stage',stage:'model'});f.frame(3450);
 heap=140;drawCalls=110;f.setTime(3500);f.diagnostic.bossEvent({type:'ready'});
 for(let i=1;i<=110;i++)f.frame(3500+i*50);
 await f.nodes['copy-frame-diagnostics'].listeners.click();const s=copied.bossComparison;
 assert.equal(copied.version,4);assert.equal(s.status,'complete');assert.equal(s.before.drawCalls.mean,80);assert.equal(s.after.drawCalls.mean,110);assert.equal(s.delta.jsUsedBytes,40*1048576);
 assert.match(f.nodes['diagnostic-boss-frame'].textContent,/33.0 → 50.0/);assert.match(f.nodes['diagnostic-render'].textContent,/드로콜 110/);
 f.diagnostic.bossEvent({type:'begin',label:'타락한 성녀',mode:'reuse'});await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(copied.bossComparisonHistory[0].status,'complete');
 f.diagnostic.mapChanged();await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(copied.bossComparison.reason,'맵 이동');
 f.toggle(false);const count=calls;f.frame(99999);assert.equal(calls,count);assert.deepEqual(enabled,[false,true,false]);
});
test('load timings survive late HUD enable, memory samples are bounded and exported with clear labels',async()=>{
 let calls=0,report;const loading={label:'마을',phase:'complete',totalMs:3500,downloadMs:2000,modelMs:1000,screenMs:400};
 const f=ui({loads:{snapshot:()=>loading,history:[loading]},memory:()=>{calls++;return {jsUsedBytes:64*1048576,jsLimitBytes:2048*1048576,backgroundHighTextureEstimateBytes:32*1048576,backgroundHighTextureBudgetBytes:96*1048576};},clipboard:{writeText:async value=>report=JSON.parse(value)}});
 f.frame(0);assert.equal(calls,0);f.toggle(true);assert.match(f.nodes['diagnostic-load-phases'].textContent,/다운로드 2.0초 · 모델 1.0초 · 화면 0.4초/);
 assert.match(f.nodes['diagnostic-memory'].textContent,/JS 메모리 64 \/ 2048 MiB/);
 assert.match(f.nodes['diagnostic-textures'].textContent,/추정 32 \/ 96 MiB/);
 for(let i=0;i<30;i++)f.frame(i*33);assert.equal(calls,1);
 f.frame(1100);assert.equal(calls,2);await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(calls,2);
 assert.deepEqual(report.loading,loading);assert.equal(report.loadHistory.length,1);assert.equal(report.memory.jsUsedBytes,64*1048576);assert.match(report.measurement,/not total device/);
 f.toggle(false);for(let i=0;i<40;i++)f.frame(2000+i*33);assert.equal(calls,2);
});
test('HUD throttles updates, explains mobile pacing, and exports measured delays without sending them',async()=>{
 let copied;const f=ui({stored:'1',clipboard:{writeText:async value=>{copied=JSON.parse(value);}}});
 const before=f.counts().writes;for(let i=0;i<=30;i++)f.frame(i*1000/30);
 assert.ok(f.counts().writes-before<20,'no per-frame DOM updates');assert.match(f.nodes['diagnostic-fps'].textContent,/30 FPS/);
 f.frame(1420);f.frame(1530);assert.equal(f.nodes['frame-diagnostics'].dataset.delayed,'true');
 assert.match(f.nodes['diagnostic-frame'].textContent,/p95 110 ms/);assert.match(f.nodes['diagnostic-detail-frame'].textContent,/최대 420 ms/);
 f.diagnostic.suspend();assert.match(f.nodes['diagnostic-detail'].textContent,/측정 대기/);
 await f.nodes['copy-frame-diagnostics'].listeners.click();
 assert.equal(copied.character,'warrior-v3');assert.equal(copied.summary.maxMs,420);assert.deepEqual(copied.recentDelays[0].position,[3,-5]);
 assert.match(f.nodes['frame-diagnostics-status'].textContent,/복사했습니다/);
 f.nodes['reset-frame-diagnostics'].listeners.click();await f.nodes['copy-frame-diagnostics'].listeners.click();assert.equal(copied.recentDelays.length,0);
});
test('zoom readout follows the camera, exports limits, and refreshes while settings pause the game',async()=>{
 let calls=0,report,view={factor:1,radius:17,referenceRadius:17,minZoom:.5,maxZoom:4,minEnabled:true,maxEnabled:true};
 const f=ui({zoom:()=>{calls++;return {...view};},clipboard:{writeText:async value=>report=JSON.parse(value)}});
 for(let i=0;i<100;i++)f.frame(i*33);assert.equal(calls,0);
 f.toggle(true);assert.equal(f.nodes['diagnostic-zoom'].textContent,'화면 배율 1.00×');
 view.factor=2;view.radius=8.5;f.frame(4000);assert.equal(f.nodes['diagnostic-zoom'].textContent,'화면 배율 2.00×');
 assert.equal(f.nodes['diagnostic-zoom-range'].textContent,'최소 0.50× · 최대 4.00×');
 f.diagnostic.suspend();view.minEnabled=false;view.maxEnabled=false;f.diagnostic.refresh();
 assert.equal(f.nodes['diagnostic-zoom-range'].textContent,'최소 해제 · 최대 해제');
 await f.nodes['copy-frame-diagnostics'].listeners.click();assert.deepEqual(report.cameraZoom,view);
});

test('clipboard refusal offers a selectable local report instead of losing the diagnostic',async()=>{
 const f=ui({stored:'1',clipboard:{writeText:async()=>{throw new Error('denied');}}});f.frame(0);f.frame(120);
 await f.nodes['copy-frame-diagnostics'].listeners.click();const box=f.nodes['frame-diagnostics-export'];
 assert.equal(box.hidden,false);assert.equal(box.selected,true);assert.equal(JSON.parse(box.value).summary.maxMs,120);
});
test('real FrameLoop keeps 100ms simulation cap while diagnostics see a 400ms stall, excluding suspension',async()=>{
 let report;const f=ui({stored:'1',clipboard:{writeText:async v=>report=JSON.parse(v)}}),callbacks=new Set(),simulation=[];let time=0;
 const engine={runRenderLoop:cb=>callbacks.add(cb),stopRenderLoop:cb=>callbacks.delete(cb)};
 const loop=new FrameLoop(engine,dt=>{simulation.push(dt);f.frame(time,loop.running);},()=>time);
 const tick=at=>{time=at;for(const cb of [...callbacks])cb();};
 loop.setPaused(false);tick(0);tick(33);tick(433);assert.equal(simulation.at(-1),.1);
 loop.setPaused(true);f.diagnostic.suspend();time=60000;loop.invalidate();tick(60000);
 loop.setPaused(false);tick(60033);tick(60066);
 await f.nodes['copy-frame-diagnostics'].listeners.click();assert.deepEqual(report.recentDelays.map(e=>e.frameMs),[400]);assert.equal(report.summary.slowFrames,0);
});

// 2026-11-25 S23: a 226 ms world update and 64-143 ms draw submissions had no named part.
test('the world update parts, defeat time and the new shader count are recorded per frame',()=>{
 const f=ui({stored:'1'});f.setTime(0);f.diagnostic.beginFrame(true,60);f.setTime(4);f.diagnostic.endFrame();
 f.setTime(100);f.diagnostic.beginFrame(true,60);
 const world=f.diagnostic.mark();f.setTime(101);f.diagnostic.measure('worldCameraMs',world);
 const range=f.diagnostic.mark();f.setTime(108);f.diagnostic.measure('worldRangeMs',range);
 const occlusion=f.diagnostic.mark();f.setTime(110);f.diagnostic.measure('worldOcclusionMs',occlusion);
 const visibility=f.diagnostic.mark();f.setTime(113);f.diagnostic.measure('worldVisibilityMs',visibility);
 f.diagnostic.measure('worldUpdateMs',world);
 const defeat=f.diagnostic.mark();f.setTime(119);f.diagnostic.measure('defeatMs',defeat);
 f.diagnostic.set('shaderCompileAttempts',3);
 f.diagnostic.set('shaderCompileAttemptsBetweenFrames',2);
 f.setTime(170);f.diagnostic.endFrame();
 let e=f.diagnostic.snapshot().recentDelays.at(-1);
 assert.deepEqual([e.worldCameraMs,e.worldRangeMs,e.worldOcclusionMs,e.worldVisibilityMs,e.worldUpdateMs,e.defeatMs,e.shaderCompileAttempts,e.shaderCompileAttemptsBetweenFrames],[1,7,2,3,13,6,3,2]);
 f.setTime(200);f.diagnostic.beginFrame(true,60);f.setTime(202);f.diagnostic.endFrame();
 e=f.diagnostic.snapshot().recentDelays.at(-1);assert.deepEqual([e.worldRangeMs,e.defeatMs,e.shaderCompileAttempts,e.shaderCompileAttemptsBetweenFrames],[0,0,0,0]);
});

test('review link starts once on an active frame and leaves the saved preference alone',async()=>{
 const f=ui({autoRecord:true});
 await new Promise(resolve=>setImmediate(resolve));
 f.frame(0,false);assert.equal(f.nodes['long-frame-stop'].disabled,true);
 f.frame(100);assert.equal(f.nodes['long-frame-stop'].disabled,false);
 f.nodes['long-frame-stop'].listeners.click();f.frame(120);
 assert.equal(f.nodes['long-frame-stop'].disabled,true);
 assert.equal(f.counts().stored,'0');
});
