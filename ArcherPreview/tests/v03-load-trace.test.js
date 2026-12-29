import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {createLoadTrace,summarizeMarks,summarizeResources,LOAD_TRACE_KEY,ENTRY_AT_KEY,SAMPLE_FIELDS} from '../src/v03/load-trace.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const page=read('../moonforest-0.4.html');
// Arrays made inside the page's own script context: compared by content.
const plain=value=>JSON.parse(JSON.stringify(value));
const inline=id=>{const m=new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>').exec(page);assert.ok(m,id);return m[1];};

// The first-visit marks in the order the game takes them (ms since the document started).
const FIRST_VISIT=[
 ['html:head',40],['splash:script',180],['lang:shown',200],
 ['lang:picked',4200],['lang:pack-ready',4500],['lang:closed',5530],['logo:start',5900],
 ['main:ready',6000,undefined],['engine:created',6100,[0,0,0,0,0]],['v03:boot',6150,[0,0,0,0,0]],
 ['load:begin',6200,[0,0,0,0,0]],['load:cache-ready',6260,[0,0,0,0,0]],['load:download',6300,[0,0,0,0,0]],
 ['load:model',21300,[2,0,0,0,0]],['load:map-ready',27300,[40,60,900,700,30]],['load:player-file',27400,[40,60,900,700,30]],
 ['load:player-ready',29400,[44,66,960,760,36]],['load:player-set-up',29900,[44,66,960,760,36]],['load:screen',30000,[44,66,960,760,36]],
 ['load:player-shaders',38000,[70,66,960,760,36]],['load:scene-ready',52000,[150,70,960,760,40]],['load:first-frames',52100,[150,70,960,760,40]],
 ['load:complete',53000,[152,70,960,760,40]],['title:screen',53050,[152,70,960,760,40]],['title:world-ready',53100,[152,70,960,760,40]],
 ['menu:shown',56000,[160,90,1100,900,52]],
].map(mark=>mark[2]===undefined?[mark[0],mark[1]]:mark);

test('a first visit: the language screen is the player’s time, the rest is the wait, step by step',()=>{
 const s=summarizeMarks(FIRST_VISIT);
 assert.equal(s.finished,true);assert.equal(s.firstVisit,true);
 assert.equal(s.totalMs,56000);assert.equal(s.toLanguageScreenMs,200);assert.equal(s.languageChoiceMs,4000);
 assert.equal(s.languageToMenuMs,51800,'from the pick to the menu');
 assert.equal(s.waitMs,52000,'the total without the time spent choosing');assert.equal(s.hiddenMs,0);
 assert.deepEqual(s.steps,{page:140,code:5820,engine:100,boot:100,setup:100,download:15000,model:8700,screen:23000,title:3000});
 assert.equal(Object.values(s.steps).reduce((a,b)=>a+b,0),56000-40,'the steps cover the whole run after the first mark');
 const span=(from,to)=>s.spans.find(row=>row.from===from&&row.to===to);
 assert.deepEqual(span('load:player-shaders','load:scene-ready'),{from:'load:player-shaders',to:'load:scene-ready',ms:14000,shaders:80,ktx:4,textures:4});
 assert.deepEqual(span('load:model','load:map-ready'),{from:'load:model',to:'load:map-ready',ms:6000,shaders:38,ktx:60,meshopt:900,meshes:700,textures:30});
 assert.deepEqual(span('lang:shown','lang:picked'),{from:'lang:shown',to:'lang:picked',ms:4000},'marks without counts make a plain span');
 assert.deepEqual(SAMPLE_FIELDS,['shaders','ktx','meshopt','meshes','textures']);
 // The game loads behind the language screen: a slow chooser finds more of it done, and the steps follow the clock.
 const slow=summarizeMarks([['html:head',40],['splash:script',180],['lang:shown',200],['main:ready',900],['engine:created',1000],['load:begin',1100],['load:download',1200],['load:model',9000],['lang:picked',20000],['load:screen',21000],['load:complete',30000],['menu:shown',33000]]);
 assert.deepEqual(slow.steps,{page:140,code:720,engine:100,boot:100,setup:100,download:7800,model:12000,screen:9000,title:3000});
 assert.equal(slow.languageChoiceMs,19800);assert.equal(slow.languageToMenuMs,13000);assert.equal(slow.waitMs,13200,'200 ms to the language screen and 13 s after the choice');
});

test('a returning player, a hidden tab and a run that never reached the menu',()=>{
 const back=summarizeMarks([['html:head',30],['splash:script',120],['lang:stored',121],['main:ready',900],['load:begin',1000],['load:complete',9000],['menu:shown',11000]]);
 assert.equal(back.firstVisit,false);assert.equal(back.languageChoiceMs,null);assert.equal(back.languageToMenuMs,null);assert.equal(back.waitMs,11000);
 const hidden=summarizeMarks([['html:head',10],['load:begin',1000],['page:hidden',2000],['page:visible',32000],['load:complete',40000],['menu:shown',41000]]);
 assert.equal(hidden.hiddenMs,30000);assert.equal(hidden.waitMs,11000,'time in a hidden tab is not counted as waiting');
 assert.ok(hidden.spans.every(row=>!row.from.startsWith('page:')&&!row.to.startsWith('page:')));
 // 2026-12-04: five minutes on "preparing" and then a reload left no trace at all.
 const stuck=summarizeMarks([['html:head',40],['lang:shown',200],['lang:picked',3000],['main:ready',5000],['load:begin',5200],['load:download',5300],['load:model',20000],['load:map-ready',26000,[40,60,900,700,30]],['load:screen',29000,[44,66,960,760,36]],['load:player-shaders',300000,[70,66,960,760,36]]]);
 assert.equal(stuck.finished,false);assert.equal(stuck.totalMs,null);assert.equal(stuck.waitMs,null);
 assert.equal(stuck.lastMark,'load:player-shaders');assert.equal(stuck.lastMarkMs,300000);
 assert.equal(stuck.steps.screen,271000,'the open step runs to the last mark');
 assert.equal(stuck.spans.at(-1).ms,271000);assert.equal(stuck.spans.at(-1).shaders,26);
 assert.deepEqual(summarizeMarks([]),{finished:false,firstVisit:false,totalMs:null,toLanguageScreenMs:null,languageChoiceMs:null,languageToMenuMs:null,waitMs:null,hiddenMs:0,lastMark:null,lastMarkMs:0,steps:{},spans:[]});
});

test('the network table: totals by kind, cache, how many at once, the slowest, nothing after the menu',()=>{
 const entry=(name,startTime,duration,transferSize,encodedBodySize)=>({name:'https://x.test/a/'+name,startTime,duration,responseEnd:startTime+duration,transferSize,encodedBodySize,decodedBodySize:encodedBodySize});
 const r=summarizeResources([
  entry('main-AB12.js',100,900,500300,500000),entry('v03-CD34.js?x=1',150,400,200300,200000),entry('v03.css',160,90,0,30000),
  entry('pack-01.bin',1200,5000,9000300,9000000),entry('tex-a.ktx2',1300,2000,2000300,2000000),entry('tex-b.ktx2',1400,700,0,1000000),
  entry('great-plains.json',1500,300,40300,40000),entry('hero.webp',60000,100,120300,120000),
 ],56000);
 assert.equal(r.count,7,'the portrait asked for after the menu is not part of the wait');
 assert.equal(r.transferBytes,500300+200300+9000300+2000300+40300);assert.equal(r.cached,2);
 assert.equal(r.firstStartMs,100);assert.equal(r.lastEndMs,6200);
 assert.equal(r.peakConcurrent,4,'pack, two textures and the map data at 1500-1800');
 assert.deepEqual(r.byKind.texture,{count:2,transferBytes:2000300,bodyBytes:3000000,cached:1,ms:2700});
 assert.deepEqual(Object.keys(r.byKind).sort(),['data','model','script','style','texture']);
 assert.deepEqual(r.slowest.slice(0,2).map(row=>[row.file,row.ms,row.kind]),[['pack-01.bin',5000,'model'],['tex-a.ktx2',2000,'texture']]);
 assert.equal(r.slowest.find(row=>row.file==='tex-b.ktx2').cached,true);
 assert.deepEqual(summarizeResources([]),{count:0,transferBytes:0,bodyBytes:0,cached:0,firstStartMs:null,lastEndMs:null,peakConcurrent:0,byKind:{},slowest:[]});
});

// A page as the 0.3 entry builds it: the real first script runs, then the module takes over.
function runtime({stored=null,entryAt=null,nowMs=1000,hidden=false}={}){
 const {document,window}=parseHTML('<html data-lang="ko"><body><div id="host"></div></body></html>');
 const disk=new Map(),session=new Map(),timers=[],listeners=new Map(),blobs=[];
 if(stored)disk.set(LOAD_TRACE_KEY,stored);if(entryAt)session.set(ENTRY_AT_KEY,String(entryAt));
 const clock={ms:nowMs};
 const storage=map=>({getItem:key=>map.has(key)?map.get(key):null,setItem:(key,value)=>{map.set(key,String(value));},removeItem:key=>map.delete(key)});
 const performance={timeOrigin:1796360000000,now:()=>clock.ms,bufferSize:null,setResourceTimingBufferSize(n){this.bufferSize=n;},
  getEntriesByType:type=>type==='navigation'?[{type:'navigate',redirectStart:0,redirectEnd:0,domainLookupStart:5,domainLookupEnd:25,connectStart:25,connectEnd:80,responseStart:120,responseEnd:150,domInteractive:400,domContentLoadedEventEnd:900,transferSize:12000}]
   :[{name:'https://x.test/main-AB.js',startTime:100,duration:800,responseEnd:900,transferSize:400300,encodedBodySize:400000,decodedBodySize:900000}]};
 const view={document,performance,localStorage:storage(disk),sessionStorage:storage(session),location:{pathname:'/moonforest/ArcherPreviewSite/moonforest-0.4.html',search:'?rev=abc1234'},
  navigator:{userAgent:'TestAgent',hardwareConcurrency:8,deviceMemory:8,connection:{effectiveType:'4g',downlink:10,rtt:50,saveData:false}},innerWidth:1280,innerHeight:720,devicePixelRatio:2,screen:{width:1920,height:1080},
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearTimeout:id=>{if(timers[id-1])timers[id-1].fn=null;},
  URL:{createObjectURL:blob=>{blobs.push(blob);return 'blob:test/'+blobs.length;},revokeObjectURL(){}},Blob:class{constructor(parts,options){this.text=parts.join('');this.type=options.type;}}};
 view.top=view.self=view;
 const doc={hidden,addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type);}};
 vm.runInNewContext(inline('moonforest-load-marks'),{window:view,document:doc,performance,localStorage:view.localStorage,location:view.location,JSON,Math});
 const flush=()=>{for(const timer of timers.splice(0))timer.fn?.();};
 return {view,document,disk,clock,timers,listeners,blobs,flush,doc,
  make:()=>createLoadTrace({view,doc:Object.assign(document,{hidden:false,addEventListener:doc.addEventListener,removeEventListener:doc.removeEventListener}),storage:view.localStorage,now:()=>1796360000000+clock.ms})};
}

test('the page’s first script marks from the start and keeps every mark, before the game module exists',()=>{
 const f=runtime({nowMs:38});
 assert.equal(f.view.performance.bufferSize,4000,'room for every file of a first load (the default keeps 250)');
 assert.deepEqual(plain(f.view.__moonforestLoadMarks),[['html:head',38]]);
 f.clock.ms=180;f.view.__moonforestLoadMark('splash:script');
 f.view.__moonforestLoadSample=()=>[3,1,2,4,5];f.clock.ms=250;f.view.__moonforestLoadMark('engine:created');
 const kept=JSON.parse(f.disk.get(LOAD_TRACE_KEY));
 assert.equal(kept.format,'moonforest-load-trace');assert.equal(kept.startedAt,1796360000000);assert.equal(kept.page,'moonforest-0.4.html');
 assert.deepEqual(kept.marks,[['html:head',38],['splash:script',180],['engine:created',250,[3,1,2,4,5]]]);
 assert.equal(typeof f.listeners.get('visibilitychange'),'function');
 f.doc.hidden=true;f.clock.ms=300;f.listeners.get('visibilitychange')();assert.deepEqual(plain(f.view.__moonforestLoadMarks.at(-1)),['page:hidden',300,[3,1,2,4,5]]);
 for(let i=0;i<400;i++)f.view.__moonforestLoadMark('flood');assert.equal(f.view.__moonforestLoadMarks.length,160,'a runaway caller cannot grow the list');
 assert.equal(runtime({hidden:true}).view.__moonforestLoadMarks[1][0],'page:hidden','a tab opened in the background says so');
});

test('the report: this run to the menu, the run before it, and a file from the settings',()=>{
 const before=JSON.stringify({format:'moonforest-load-trace',version:1,startedAt:1796350000000,page:'moonforest-0.4.html',marks:[['html:head',40],['load:begin',5000],['load:screen',29000],['load:player-shaders',300000]]});
 const f=runtime({stored:before,nowMs:40});
 assert.equal(f.view.__moonforestLoadPrevious,before,'read before this run wrote over it');
 const trace=f.make();
 assert.equal(trace.previous.startedAt,1796350000000);assert.equal(trace.previous.summary.finished,false);assert.equal(trace.previous.summary.lastMark,'load:player-shaders');assert.equal(trace.previous.summary.lastMarkMs,300000);
 assert.equal(f.view.__moonforestLoadPrevious,null);
 const steps=[['splash:script',180],['lang:shown',200],['lang:picked',4200],['main:ready',6000],['load:begin',6200],['load:download',6300],['load:model',21300],['load:screen',30000],['load:complete',53000],['title:screen',53050]];
 for(const [name,ms] of steps){f.clock.ms=ms;trace.mark(name);}
 assert.equal(f.timers.length,1,'a burst of marks is one write');f.flush();
 assert.equal(JSON.parse(f.disk.get(LOAD_TRACE_KEY)).summary.lastMark,'title:screen');
 assert.equal(trace.finished,false);assert.equal(trace.metadata().loadTrace.finished,false);
 f.clock.ms=56000;
 const context={load:{label:'대평원',downloadMs:15000,modelMs:8700,screenMs:23000},gpuTier:'integrated-low'};
 const done=trace.finish(context);
 assert.equal(done.summary.totalMs,56000);assert.equal(done.summary.waitMs,52000);assert.equal(done.summary.languageToMenuMs,51800);
 assert.equal(done.game,context);assert.equal(done.resources.count,1);assert.equal(done.navigation.firstByteMs,120);assert.equal(done.navigation.connectMs,55);
 assert.deepEqual(done.environment.connection,{effectiveType:'4g',downlinkMbps:10,rttMs:50,saveData:false});
 assert.equal(done.environment.revision,'abc1234');assert.equal(done.environment.framed,false);assert.equal(done.environment.entryLeadMs,0);assert.equal(done.environment.language,'ko');
 // Closed: later loads (a map change) add nothing, and the page keeps no listener or hook.
 assert.equal(f.view.__moonforestLoadMark,null);assert.equal(f.view.__moonforestLoadSample,null);assert.equal(f.view.__moonforestLoadSaved,null);assert.equal(f.listeners.size,0);
 trace.mark('load:begin');assert.equal(done.marks.at(-1)[0],'menu:shown');assert.equal(trace.finish(),done);
 const kept=JSON.parse(f.disk.get(LOAD_TRACE_KEY));assert.equal(kept.summary.finished,true);assert.equal(kept.startedAt,1796360000000);
 assert.deepEqual(trace.metadata().loadTrace.previous,{finished:false,totalMs:null,lastMark:'load:player-shaders',lastMarkMs:300000});
 assert.equal(trace.metadata().loadTrace.steps.screen,23000);
 // The settings button.
 const host=f.document.getElementById('host'),words={'settings.loadTrace':'내려받기','settings.loadTraceNote':'설명','settings.loadTraceSaved':'저장 {s}','settings.loadTracePartial':'일부'};
 const t=(key,params)=>words[key].replace('{s}',params?.s??'');
 const row=trace.mount({host,t,context:()=>context});
 assert.ok(row);assert.equal(trace.mount({host,t}),null,'mounted once');
 const button=host.querySelector('#v03-load-trace-download');assert.equal(button.textContent,'내려받기');assert.equal(host.querySelector('.v03-load-trace-help').textContent,'설명');
 button.dispatchEvent(new f.view.document.defaultView.Event('click'));
 assert.equal(f.blobs.length,1);const file=JSON.parse(f.blobs[0].text);
 assert.equal(file.format,'moonforest-load-trace');assert.equal(file.summary.waitMs,52000);assert.equal(file.previous.summary.lastMark,'load:player-shaders');
 assert.equal(host.querySelector('[role=status]').textContent,'저장 52.0');
 trace.dispose();
});

test('phones enter through the shell: the time before this document is carried; a continued record ends the trace',()=>{
 const f=runtime({entryAt:1796360000000-2400,nowMs:30});
 const trace=f.make();f.clock.ms=9000;
 assert.equal(trace.finish(null).environment.entryLeadMs,2400);
 const g=runtime({nowMs:30}),other=g.make();
 other.abandon();assert.equal(g.view.__moonforestLoadMark,null);assert.equal(other.finished,false);
 assert.equal(other.report(null).summary.finished,false,'the file still shows how far the run got');
 const host=g.document.getElementById('host');other.mount({host,t:key=>key});
 host.querySelector('button').dispatchEvent(new g.view.document.defaultView.Event('click'));
 assert.equal(host.querySelector('[role=status]').textContent,'settings.loadTracePartial');
});

test('the marks are wired where a first-time player waits',()=>{
 const scripts=[...page.matchAll(/<script id="([^"]+)"/g)].map(m=>m[1]);
 // 0.4 copies the records of 0.3 first (once): whatever reads the storage comes after it.
 assert.deepEqual(scripts.slice(0,4),['moonforest-address','moonforest-shell-redirect','moonforest-save-import','moonforest-load-marks'],'before every other script and stylesheet');
 assert.ok(page.indexOf('id="moonforest-load-marks"')<page.indexOf('<link rel="stylesheet"'));
 assert.match(inline('moonforest-shell-redirect'),/sessionStorage\.setItem\('moonforest:entry-at:v1',String\(Math\.round\(performance\.timeOrigin\)\)\);\}catch\(error\)\{\}\s*location\.replace\(/);
 const splash=inline('moonforest-v03-splash');
 for(const name of ['splash:script','lang:stored','lang:shown','lang:picked','lang:pack-ready','lang:closed','logo:start','splash:skipped'])assert.ok(splash.includes("loadMark('"+name+"')"),name);
 const main=read('../src/main.js'),order=['main:ready','load:begin','load:cache-ready','load:download','load:model','load:map-ready','load:player-file','load:player-ready','load:player-set-up','load:screen','load:player-shaders','load:scene-ready','load:first-frames','load:complete'];
 let at=-1;for(const name of order){const next=main.indexOf("loadMark('"+name+"')",at+1);assert.ok(next>at,name+' in load order');at=next;}
 assert.match(main,/const loadMark=name=>globalThis\.__moonforestLoadMark\?\.\(name\);/,'pages without the first script (0.1, 0.2) take no marks');
 assert.match(main,/if\(globalThis\.__moonforestLoadMark\)globalThis\.__moonforestLoadSample=\(\)=>\[/);
 const boot=read('../src/v03/boot.js');
 assert.match(boot,/state\.revealed=true;title\.setSceneReady\(true\);loadTrace\.finish\(api\.loadTraceContext\?\.\(\)\?\?null\);/,'the measurement ends when the menu appears');
 assert.match(boot,/if\(value==='title'\)\{?loadTrace\.mark\('title:screen'\);[^\n]*?else if\(value!=='boot'\)\{?loadTrace\.abandon\(\);/);
 assert.match(boot,/recordMetadata\(\)\{return \{\.\.\.hudBlur\.metadata\(\),\.\.\.loadTrace\.metadata\(\)[^{}]*\};\}/);
});
