// Load trace (2026-12-04, user): how long a player waits from typing the address to seeing the menu.
//   address -> (language screen: the player's own time) -> ... -> menu
// The marks themselves are taken by a small classic script at the top of moonforest-0.4.html
// (window.__moonforestLoadMark), by main.js at the steps of the first load and by boot.js at the
// title. This module keeps them across a reload, turns them into a report when the menu appears
// and offers that report as a file from the settings (performance group).
//
// Why it is kept in this browser: a load that never finishes, or that the player gives up on,
// leaves nothing in the performance record (2026-12-04: a five-minute first load on an integrated
// GPU was gone after the reload). Every mark is written to localStorage, so the next run's report
// carries the run before it as `previous`, down to the step it was standing on.
//
// Cost: nothing per frame. A mark is one array push and one small localStorage write; the resource
// table is read once, when the menu is up. The visibility listener is removed when the trace closes.
export const LOAD_TRACE_KEY='moonforest:load-trace:v1';
export const ENTRY_AT_KEY='moonforest:entry-at:v1';
const FORMAT='moonforest-load-trace',VERSION=1,MAX_MARKS=160,SLOWEST=20;
// What a mark's counts mean (main.js __moonforestLoadSample): compiled shader programs, KTX2 textures
// decoded, Meshopt buffers decoded, meshes and textures in the scene.
export const SAMPLE_FIELDS=Object.freeze(['shaders','ktx','meshopt','meshes','textures']);
// The named steps of the report. Each runs from its mark to the next of these marks in time (the
// game's code loads while the language screen is up, so the order is read from the clock, not from
// this list). page: the document's head; code: the game's scripts arriving and starting; engine and
// boot: WebGL and the 0.3 shell; setup/download/model/screen: the first map, as in the loading
// diagnostics; title: from the map standing to the menu (attract scene, scenery still streaming in).
const STEPS=Object.freeze([
 ['html:head','page'],['splash:script','code'],['main:ready','engine'],['engine:created','boot'],
 ['load:begin','setup'],['load:download','download'],['load:model','model'],['load:screen','screen'],['load:complete','title'],
]);

const kind=name=>{
 const ext=/\.([a-z0-9]+)(?:$|\?)/i.exec(name)?.[1]?.toLowerCase()??'';
 if(ext==='js'||ext==='mjs')return 'script';if(ext==='css')return 'style';if(ext==='wasm')return 'wasm';if(ext==='ktx2')return 'texture';
 if(ext==='bin'||ext==='glb'||ext==='gltf')return 'model';if(ext==='json')return 'data';
 if(ext==='webp'||ext==='png'||ext==='jpg'||ext==='jpeg'||ext==='svg'||ext==='avif')return 'image';
 if(ext==='mp3'||ext==='ogg'||ext==='wav'||ext==='m4a'||ext==='opus')return 'audio';
 if(ext==='woff2'||ext==='woff'||ext==='ttf')return 'font';if(ext==='html')return 'page';
 return 'other';
};
const base=url=>{try{return new URL(url).pathname.split('/').pop()||url;}catch{return String(url).split('/').pop();}};

// The files the page asked the network for: totals by kind, how many at once, the slowest.
// entries: PerformanceResourceTiming-like objects ({name,startTime,duration,responseEnd,transferSize,encodedBodySize,decodedBodySize}).
export function summarizeResources(entries,untilMs=Infinity){
 const byKind={},slow=[],edges=[];let count=0,transfer=0,encoded=0,cached=0,first=Infinity,last=0;
 for(const entry of entries??[]){
  if(!(entry?.startTime<=untilMs))continue;
  const type=kind(entry.name),end=entry.responseEnd||entry.startTime+(entry.duration||0),bytes=entry.transferSize||0,body=entry.encodedBodySize||0;
  // transferSize 0 with a body: served from the browser's cache (or a worker), not the network.
  const fromCache=bytes===0&&(body>0||(entry.decodedBodySize||0)>0);
  const row=byKind[type]??={count:0,transferBytes:0,bodyBytes:0,cached:0,ms:0};
  row.count++;row.transferBytes+=bytes;row.bodyBytes+=body;row.ms+=Math.round(entry.duration||0);if(fromCache)row.cached++;
  count++;transfer+=bytes;encoded+=body;if(fromCache)cached++;first=Math.min(first,entry.startTime);last=Math.max(last,end);
  edges.push(entry.startTime,1,end,-1);
  slow.push({file:base(entry.name),kind:type,startMs:Math.round(entry.startTime),ms:Math.round(entry.duration||0),transferBytes:bytes,bodyBytes:body,cached:fromCache});
 }
 // Most requests in flight at one moment (sweep over starts and ends; an end at the same instant goes first).
 const order=[];for(let i=0;i<edges.length;i+=2)order.push(i);
 order.sort((a,b)=>edges[a]-edges[b]||edges[a+1]-edges[b+1]);
 let open=0,peak=0;for(const i of order){open+=edges[i+1];if(open>peak)peak=open;}
 slow.sort((a,b)=>b.ms-a.ms);
 return {count,transferBytes:transfer,bodyBytes:encoded,cached,firstStartMs:count?Math.round(first):null,lastEndMs:count?Math.round(last):null,peakConcurrent:peak,byKind,slowest:slow.slice(0,SLOWEST)};
}

// marks: [[name, ms, counts?]...] in the order taken.
export function summarizeMarks(marks){
 const at=name=>{for(const mark of marks)if(mark[0]===name)return mark[1];return null;};
 const end=at('menu:shown'),shown=at('lang:shown'),pickedAt=at('lang:picked');
 // Hidden time inside the measurement: timers are throttled there, so it is reported apart.
 let hidden=0,hiddenFrom=null;
 for(const [name,ms] of marks){
  if(name==='page:hidden'&&hiddenFrom===null)hiddenFrom=ms;
  else if(name==='page:visible'&&hiddenFrom!==null){hidden+=ms-hiddenFrom;hiddenFrom=null;}
  if(name==='menu:shown')break;
 }
 const last=marks.length?marks[marks.length-1][1]:0;
 if(hiddenFrom!==null)hidden+=(end??last)-hiddenFrom;
 const choice=shown!==null&&pickedAt!==null?pickedAt-shown:0;
 // Every consecutive pair of marks, with what was built in between.
 const spans=[];
 const work=marks.filter(mark=>mark[0]!=='page:hidden'&&mark[0]!=='page:visible');
 for(let i=1;i<work.length;i++){
  const a=work[i-1],b=work[i],row={from:a[0],to:b[0],ms:b[1]-a[1]};
  if(Array.isArray(a[2])&&Array.isArray(b[2]))for(let k=0;k<SAMPLE_FIELDS.length;k++){const delta=(b[2][k]??0)-(a[2][k]??0);if(delta)row[SAMPLE_FIELDS[k]]=delta;}
  spans.push(row);
 }
 // The named steps: from a step's mark to the next step mark on the clock.
 const steps={},reached=[];
 for(const [mark,name] of STEPS){const t=at(mark);if(t!==null)reached.push([t,name]);}
 reached.sort((a,b)=>a[0]-b[0]);
 for(let i=0;i<reached.length;i++)steps[reached[i][1]]=(i+1<reached.length?reached[i+1][0]:Math.max(reached[i][0],end??last))-reached[i][0];
 return {
  finished:end!==null,
  // The player's wait, three ways. firstVisit: the language had to be chosen.
  firstVisit:shown!==null,
  totalMs:end,
  toLanguageScreenMs:shown,
  languageChoiceMs:shown!==null?choice:null,
  languageToMenuMs:end!==null&&pickedAt!==null?end-pickedAt:null,
  waitMs:end!==null?end-choice-hidden:null,
  hiddenMs:hidden,
  // Where an unfinished run was standing.
  lastMark:marks.length?marks[marks.length-1][0]:null,lastMarkMs:last,
  steps,spans,
 };
}

export function createLoadTrace({view=globalThis,doc=view?.document,storage=null,now=()=>Date.now()}={}){
 const marks=Array.isArray(view?.__moonforestLoadMarks)?view.__moonforestLoadMarks:[];
 const origin=Math.round(view?.performance?.timeOrigin??now());
 let previous=null,closed=false,result=null,button=null,status=null,saveTimer=0;
 // The page's first script read the stored run before it began writing this one over it.
 try{
  const raw=typeof view?.__moonforestLoadPrevious==='string'?view.__moonforestLoadPrevious:storage?.getItem(LOAD_TRACE_KEY);
  if(raw){const value=JSON.parse(raw);if(value&&typeof value==='object'&&value.format===FORMAT&&value.startedAt!==origin){previous=value;previous.summary??=summarizeMarks(Array.isArray(value.marks)?value.marks:[]);}}
 }catch{/* unreadable: no previous run */}
 if(view)view.__moonforestLoadPrevious=null;
 const stored=()=>({format:FORMAT,version:VERSION,startedAt:origin,page:doc?.location?.pathname?.split('/').pop()??null,marks:marks.slice(0,MAX_MARKS),summary:result?.summary??summarizeMarks(marks)});
 const save=()=>{saveTimer=0;try{storage?.setItem(LOAD_TRACE_KEY,JSON.stringify(stored()));}catch{/* private mode or full: the report still works for this page */}};
 // The inline script calls this after every mark. Marks arrive in bursts: one write for a burst.
 const saved=()=>{if(closed||saveTimer)return;saveTimer=view?.setTimeout?.(save,120)??0;if(!saveTimer)save();};
 if(view&&typeof view.__moonforestLoadMark==='function')view.__moonforestLoadSaved=saved;
 save();

 const environment=()=>{
  const nav=view?.navigator??{},connection=nav.connection,screen=view?.screen;
  let framed=false,shellAt=null,entryAt=null;
  try{framed=view.top!==view.self;if(framed)shellAt=Math.round(view.parent.performance.timeOrigin);}catch{/* another origin: unknown */}
  try{const raw=view.sessionStorage?.getItem(ENTRY_AT_KEY);if(raw)entryAt=Number(raw)||null;}catch{/* no session storage */}
  return {
   userAgent:nav.userAgent??null,language:doc?.documentElement?.dataset?.lang??null,
   cores:nav.hardwareConcurrency??null,deviceMemoryGB:nav.deviceMemory??null,
   connection:connection?{effectiveType:connection.effectiveType??null,downlinkMbps:connection.downlink??null,rttMs:connection.rtt??null,saveData:connection.saveData??null}:null,
   viewport:[view?.innerWidth??null,view?.innerHeight??null],devicePixelRatio:view?.devicePixelRatio??null,screen:screen?[screen.width,screen.height]:null,
   serviceWorker:!!nav.serviceWorker?.controller,jsHeapMB:view?.performance?.memory?.usedJSHeapSize?Math.round(view.performance.memory.usedJSHeapSize/1048576):null,
   // Phones go address -> shell page -> this page in a frame: the time already spent before this document.
   framed,entryLeadMs:entryAt&&entryAt<origin?origin-entryAt:shellAt&&shellAt<origin?origin-shellAt:0,
   revision:(()=>{try{return new URLSearchParams(view.location.search).get('rev');}catch{return null;}})(),
  };
 };
 const navigation=()=>{
  const entry=view?.performance?.getEntriesByType?.('navigation')?.[0];if(!entry)return null;
  const r=value=>Number.isFinite(value)?Math.round(value):null;
  return {type:entry.type??null,redirectMs:r(entry.redirectEnd-entry.redirectStart),dnsMs:r(entry.domainLookupEnd-entry.domainLookupStart),connectMs:r(entry.connectEnd-entry.connectStart),
   firstByteMs:r(entry.responseStart),responseEndMs:r(entry.responseEnd),domInteractiveMs:r(entry.domInteractive),domContentLoadedMs:r(entry.domContentLoadedEventEnd),transferBytes:entry.transferSize??null};
 };
 const close=()=>{
  if(closed)return;closed=true;
  if(view){
   if(view.__moonforestLoadVisibility)doc?.removeEventListener?.('visibilitychange',view.__moonforestLoadVisibility);
   view.__moonforestLoadMark=null;view.__moonforestLoadSaved=null;view.__moonforestLoadSample=null;view.__moonforestLoadVisibility=null;
  }
  if(saveTimer){view?.clearTimeout?.(saveTimer);saveTimer=0;}
  save();
 };
 const build=context=>{
  const summary=summarizeMarks(marks),until=summary.totalMs??Infinity;
  let resources=null;try{resources=summarizeResources(view?.performance?.getEntriesByType?.('resource')??[],until);}catch{/* no resource timing */}
  return {format:FORMAT,version:VERSION,createdAt:new Date(now()).toISOString(),startedAt:origin,
   note:'Times are ms since this document started. waitMs = totalMs - languageChoiceMs - hiddenMs. A span is the time between two marks; its counts are what was built in it ('+SAMPLE_FIELDS.join(', ')+').',
   summary,marks:marks.slice(0,MAX_MARKS),sampleFields:SAMPLE_FIELDS,environment:environment(),navigation:navigation(),resources,game:context??null};
 };
 return {
  get previous(){return previous;},
  get finished(){return !!result;},
  mark(name,data){if(!closed&&typeof view?.__moonforestLoadMark==='function')view.__moonforestLoadMark(name,data);},
  // The menu is on screen: the measurement ends here. context: what the game knows about its first load.
  finish(context){
   if(result||closed)return result;
   this.mark('menu:shown');result=build(context);close();
   return result;
  },
  // What comes after the measurement (when the two stand on the title, boot.js): among the marks of this page, not in the file.
  after(name){try{if(marks.length<160)marks.push([name,Math.round(view?.performance?.now?.()??now())]);}catch{/* a page without marks */}},
  // The run left the title without showing the menu (a record was continued): nothing to report as a first wait.
  abandon(){if(!result)close();},
  // The file's content. Before the menu it is the run so far (and the run before it).
  report(context){return {...(result??build(context)),previous};},
  // For the performance record: the three waits and the steps, not the tables.
  metadata(){const summary=result?.summary??summarizeMarks(marks);return {loadTrace:{finished:summary.finished,firstVisit:summary.firstVisit,totalMs:summary.totalMs,waitMs:summary.waitMs,languageToMenuMs:summary.languageToMenuMs,hiddenMs:summary.hiddenMs,lastMark:summary.lastMark,steps:summary.steps,previous:previous?.summary?{finished:previous.summary.finished,totalMs:previous.summary.totalMs,lastMark:previous.summary.lastMark,lastMarkMs:previous.summary.lastMarkMs}:null}};},
  download(context){
   const text=JSON.stringify(this.report(context),null,1),stamp=new Date(now()).toISOString().replace(/[:.]/g,'-');
   const url=view.URL.createObjectURL(new view.Blob([text],{type:'application/json'})),link=doc.createElement('a');
   link.href=url;link.download='moonforest-load-'+stamp+'.json';link.hidden=true;doc.body.append(link);link.click();link.remove();
   view.setTimeout(()=>view.URL.revokeObjectURL(url),1000);
   return text.length;
  },
  // A button in the performance-check group of the settings.
  mount({host,t,context=()=>null,onRunBench=null}){
   if(!host||host.querySelector('#v03-load-trace-download'))return null;
   const row=doc.createElement('div'),help=doc.createElement('small');
   button=doc.createElement('button');status=doc.createElement('span');
   row.className='v03-load-trace-row';button.type='button';button.id='v03-load-trace-download';button.textContent=t('settings.loadTrace');
   status.setAttribute('role','status');help.className='v03-load-trace-help';help.textContent=t('settings.loadTraceNote');
   button.addEventListener('click',()=>{
    try{this.download(context());const summary=result?.summary??summarizeMarks(marks);status.textContent=summary.finished?t('settings.loadTraceSaved',{s:(summary.waitMs/1000).toFixed(1)}):t('settings.loadTracePartial');}
    catch(error){status.textContent=String(error?.message??error);}
   });
   row.append(button,status);host.append(row,help);
   if(typeof onRunBench==='function'&&!host.querySelector('#v03-bench-run')){
    const benchRow=doc.createElement('div'),benchBtn=doc.createElement('button'),benchStatus=doc.createElement('span'),benchHelp=doc.createElement('small');
    benchRow.className='v03-load-trace-row';benchBtn.type='button';benchBtn.id='v03-bench-run';benchBtn.textContent=t('settings.bench');
    benchStatus.setAttribute('role','status');benchHelp.className='v03-load-trace-help';benchHelp.textContent=t('settings.benchNote');
    benchBtn.addEventListener('click',()=>{
     benchStatus.textContent=t('settings.benchRunning');
     Promise.resolve(onRunBench()).catch(error=>{benchStatus.textContent=String(error?.message??error);});
    });
    benchRow.append(benchBtn,benchStatus);host.append(benchRow,benchHelp);
   }
   return row;
  },
  dispose(){close();button=null;status=null;},
 };
}
