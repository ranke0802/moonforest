// MoonForest 0.3 — Gate 0 Performance & Load Record Analyzer
// Usage: node Tools/analyze-perf-record.mjs <perf-or-load.json> [more.json...]
// Pure read-only analyzer: prints concise Korean/ASCII summary covering FPS,
// stutters, 150s split, map round-trip heap/retainedTextureSourceMB, cache.keys,
// animationBindings, recentShaderEffects (covered vs during play), meleeMisses.
import {readFileSync} from 'node:fs';
import {basename,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const med=arr=>{if(!arr.length)return null;const s=[...arr].sort((a,b)=>a-b);return s[s.length>>1];};
const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';

export function analyzeLoadRecord(data,label='load'){
  const summary=data.summary??{};
  const dl=(data.game?.downloads??[])[0]??null;
  const scenery=data.game?.scenery??{};
  const gpu=data.game?.graphics?.renderer??data.environment?.renderer??'unknown';
  const streamTop=Object.entries(scenery.streamSteps??{}).map(([k,v])=>({step:k,ms:Math.round(v.ms??0),maxMs:Math.round(v.maxMs??0),worst:v.worst??null})).sort((a,b)=>b.ms-a.ms).slice(0,4);
  const placedTop=Object.entries(scenery.placedSteps??{}).map(([k,v])=>({step:k,ms:Math.round(v.ms??0),maxMs:Math.round(v.maxMs??0)})).sort((a,b)=>b.ms-a.ms).slice(0,3);
  return {
    kind:'load',
    file:label,
    createdAt:data.createdAt??null,
    firstVisit:summary.firstVisit??null,
    gpu,
    gpuTier:data.game?.gpuTier??null,
    totalMs:Math.round(summary.totalMs??0),
    steps:summary.steps??{},
    cache:dl?{
      cacheHits:dl.cacheHits??0,
      downloadBytes:dl.downloadBytes??0,
      cacheKeyLists:dl.cacheKeyLists??0,
      cacheKeyListMs:dl.cacheKeyListMs??0,
      cacheEntries:dl.cacheEntries??null,
      cacheProbeUrls:dl.cacheProbeUrls??0,
      cacheProbeBatches:dl.cacheProbeBatches??0,
      cacheProbeMs:dl.cacheProbeMs??0,
      cacheAdaptiveSeeded:!!dl.cacheAdaptiveSeeded,
      concurrency:dl.concurrency??null,
    }:null,
    streamTop,
    placedTop,
  };
}

export function analyzePerfRecord(data,label='perf'){
  const secs=Array.isArray(data.seconds)?data.seconds:[];
  const end=data.endSnapshot??{};
  const meta=data.metadata??{};
  const visits=[];
  let curMap=null,visit=null;
  let secOver50=0,secOver100=0,worstInterval=0,totalShaderAttempts=0;
  const early={fps:[],work:[],cal:[]},late={fps:[],work:[],cal:[]};

  for(let i=0;i<secs.length;i++){
    const s=secs[i],p=s.probe??s;
    const map=p.map??s.map??'unknown';
    const frames=s.frames??p.frames;
    const frameWorkMs=(typeof s.workTotalMs==='number'&&frames>0)?s.workTotalMs/frames:null;
    const iv=s.maxIntervalMs??p.worstFrameMs??0;
    const cal=p.calibrationMs??s.calibrationMs;
    const heap=p.jsHeapMB??s.jsHeapMB;
    const retTex=p.retainedTextureSourceMB??s.retainedTextureSourceMB;
    if(iv>worstInterval)worstInterval=iv;
    if(iv>=50)secOver50++;
    if(iv>=100)secOver100++;
    totalShaderAttempts+=(s.sum?.shaderCompileAttemptsBetweenFrames??0);

    const bucket=i<150?early:late;
    if(typeof frames==='number')bucket.fps.push(frames);
    if(typeof frameWorkMs==='number')bucket.work.push(frameWorkMs);
    if(typeof cal==='number')bucket.cal.push(cal);

    if(map!==curMap){
      curMap=map;
      visit={map,startSec:i,endSec:i,fps:[],work:[],heap:[],retTex:[],over50:0};
      visits.push(visit);
    }
    visit.endSec=i;
    if(typeof frames==='number')visit.fps.push(frames);
    if(typeof frameWorkMs==='number')visit.work.push(frameWorkMs);
    if(typeof heap==='number')visit.heap.push(heap);
    if(typeof retTex==='number')visit.retTex.push(retTex);
    if(iv>=50)visit.over50++;
  }

  // Classify recentShaderEffects across endSnapshot / recentDelays against ktxUploads covered windows
  const coveredWindows=(data.ktxUploads??[]).filter(u=>u.covered===true&&Number.isFinite(u.startedAtMs)).map(u=>[u.startedAtMs-500,(u.completedAtMs??u.startedAtMs)+1500]);
  const isCovered=t=>coveredWindows.some(([a,b])=>t>=a&&t<=b);
  const shaderSeen=new Set();
  const shadersCovered=[],shadersDuringPlay=[];
  const collectShaders=list=>{
    if(!Array.isArray(list))return;
    for(const item of list){
      const key=`${item.observedAtMs}|${item.shader}|${(item.owners??[]).join(',')}`;
      if(shaderSeen.has(key))continue;
      shaderSeen.add(key);
      const rec={atMs:Math.round(item.observedAtMs??0),shader:item.shader,owners:item.owners??[]};
      if(isCovered(item.observedAtMs??-1))shadersCovered.push(rec);
      else shadersDuringPlay.push(rec);
    }
  };
  collectShaders(end.recentShaderEffects);
  collectShaders(meta.recentShaderEffects);
  for(const d of end.recentDelays??[])collectShaders(d.recentShaderEffects);

  // Collect overruns ("after start:<label>")
  const afterStarts=new Map();
  const walkOverruns=obj=>{
    if(!obj||typeof obj!=='object')return;
    if(Array.isArray(obj)){for(const x of obj)walkOverruns(x);return;}
    if(typeof obj.step==='string'&&obj.step.startsWith('after start')){
      const cur=afterStarts.get(obj.step)??{count:0,maxMs:0,sumMs:0};
      cur.count++;cur.maxMs=Math.max(cur.maxMs,Number(obj.ms)||0);cur.sumMs+=(Number(obj.ms)||0);
      afterStarts.set(obj.step,cur);
    }
    for(const v of Object.values(obj))if(v&&typeof v==='object')walkOverruns(v);
  };
  walkOverruns(end.recentDelays);
  walkOverruns(end.frameWork);
  walkOverruns(meta.frameWork);

  const downloads=end.resourceDownloadVisits??[];
  const enemies=end.animationBindings?.enemies??[];
  const bindingEligible=enemies.filter(e=>e.bindings?.eligible).length;
  const bindingReused=enemies.reduce((s,e)=>s+(e.bindings?.reused??0),0);

  return {
    kind:'perf',
    file:label,
    startedAt:data.startedAt??null,
    gpu:end.graphicsDevice?.renderer??meta.graphics?.renderer??'unknown',
    durationSec:secs.length,
    totalFrames:data.frames??0,
    lastFrameError:end.lastFrameError??null,
    disabledFeatures:end.disabledFeatures??[],
    stutters:{secOver50,secOver100,over50PerMin:secs.length?+(secOver50/(secs.length/60)).toFixed(2):0,worstIntervalMs:+worstInterval.toFixed(1),shaderCompileBetweenFrames:totalShaderAttempts},
    split150s:{
      early:{fpsMed:med(early.fps),workMedMs:med(early.work)?+med(early.work).toFixed(2):null,calMedMs:med(early.cal)?+med(early.cal).toFixed(2):null},
      late:secs.length>150?{fpsMed:med(late.fps),workMedMs:med(late.work)?+med(late.work).toFixed(2):null,calMedMs:med(late.cal)?+med(late.cal).toFixed(2):null}:null,
    },
    visits:visits.map(v=>({
      map:v.map,span:`${v.startSec}..${v.endSec}s`,sec:v.endSec-v.startSec+1,
      fpsMed:med(v.fps),workMedMs:med(v.work)?+med(v.work).toFixed(2):null,
      heapMin:v.heap.length?Math.round(Math.min(...v.heap)):null,heapMax:v.heap.length?Math.round(Math.max(...v.heap)):null,
      retTexStart:v.retTex[0]??null,retTexEnd:v.retTex.at(-1)??null,over50:v.over50,
    })),
    revisitCache:downloads.map(d=>({hits:d.cacheHits,keyLists:d.cacheKeyLists,keyListMs:d.cacheKeyListMs,probeUrls:d.cacheProbeUrls,probeBatches:d.cacheProbeBatches,probeMs:d.cacheProbeMs,seeded:!!d.cacheAdaptiveSeeded})),
    animationBindings:{
      playerReused:end.animationBindings?.player?.reused??null,
      enemyCount:enemies.length,enemyEligible:bindingEligible,enemyReused:bindingReused,
    },
    preparedShadersRejected:meta.preparedShaders?.rejected??end.preparedShaders?.rejected??0,
    meleeMissCount:(meta.meleeMisses??end.meleeMisses??[]).length,
    meleeMisses:(meta.meleeMisses??end.meleeMisses??[]).slice(0,10),
    shadersCoveredCount:shadersCovered.length,
    shadersDuringPlay,
    afterStarts:[...afterStarts.entries()].map(([step,v])=>({step,count:v.count,maxMs:+v.maxMs.toFixed(1),sumMs:+v.sumMs.toFixed(1)})).sort((a,b)=>b.maxMs-a.maxMs),
    largestRetained:(end.textureMemory?.largestRetained??meta.textureMemory?.largestRetained??[]).slice(0,5),
  };
}

export function formatReport(report){
  if(report.kind==='load'){
    const lines=[
      `=== [로딩 기록] ${report.file} ===`,
      `GPU: ${report.gpu} (tier=${report.gpuTier}) | 첫방문=${report.firstVisit} | 총 대기=${report.totalMs}ms`,
      `단계(ms): ${Object.entries(report.steps).map(([k,v])=>`${k}=${v}`).join(' · ')}`,
    ];
    if(report.cache){
      const c=report.cache;
      lines.push(`캐시: 적중=${c.cacheHits}, 전송=${fmt(c.downloadBytes/1048576,2)}MiB, cache.keys()=${c.cacheKeyLists}회(${c.cacheKeyListMs}ms), 8병렬프로브=${c.cacheProbeUrls}건(${c.cacheProbeMs}ms), seeded=${c.cacheAdaptiveSeeded}`);
    }
    if(report.streamTop.length)lines.push(`스트리밍 Top: ${report.streamTop.map(s=>`${s.step}=${s.ms}ms(max ${s.maxMs}${s.worst?' '+s.worst:''})`).join(' | ')}`);
    if(report.placedTop.length)lines.push(`배치물 Top: ${report.placedTop.map(s=>`${s.step}=${s.ms}ms(max ${s.maxMs})`).join(' | ')}`);
    return lines.join('\n');
  }
  const lines=[
    `=== [성능 기록] ${report.file} ===`,
    `GPU: ${report.gpu} | ${report.durationSec}s (${report.totalFrames}f) | 오류=${report.lastFrameError??'없음'} | 헛방(meleeMisses)=${report.meleeMissCount}건 | 셰이더거절=${report.preparedShadersRejected}`,
    `멈춤: >=50ms ${report.stutters.secOver50}초(${report.stutters.over50PerMin}/분) | >=100ms ${report.stutters.secOver100}초 | 최악=${report.stutters.worstIntervalMs}ms | 프레임간 셰이더시도=${report.stutters.shaderCompileBetweenFrames}`,
    `150초 전후: 전반(0~150s) fps=${report.split150s.early.fpsMed} work=${report.split150s.early.workMedMs}ms cal=${report.split150s.early.calMedMs}ms`
      +(report.split150s.late?` -> 후반(150s+) fps=${report.split150s.late.fpsMed} work=${report.split150s.late.workMedMs}ms cal=${report.split150s.late.calMedMs}ms`:' (150초 미만)'),
    `바인딩캐시: 플레이어 reused=${report.animationBindings.playerReused} | 적 ${report.animationBindings.enemyEligible}/${report.animationBindings.enemyCount}종 활성`,
    `맵 방문별(힙·텍스처원본):`,
    ...report.visits.map(v=>`  - ${v.map} (${v.span}): fps=${v.fpsMed}, work=${v.workMedMs}ms, heap=${v.heapMin}..${v.heapMax}MB, retTex=${v.retTexStart}->${v.retTexEnd}MB, >=50ms=${v.over50}`),
  ];
  if(report.revisitCache.length){
    lines.push(`재방문 캐시: ${report.revisitCache.map((d,i)=>`#${i+1}(hits=${d.hits}, keys=${d.keyLists}/${d.keyListMs}ms, probe=${d.probeUrls}/${d.probeMs}ms)`).join(' | ')}`);
  }
  lines.push(`셰이더 생성: 덮개뒤=${report.shadersCoveredCount}건, 플레이중=${report.shadersDuringPlay.length}건`);
  for(const s of report.shadersDuringPlay.slice(0,5))lines.push(`  ! [플레이중] @${s.atMs}ms ${s.shader} owners=[${s.owners.join(', ')}]`);
  if(report.afterStarts.length)lines.push(`after start 초과: ${report.afterStarts.slice(0,5).map(a=>`${a.step}(${a.count}회, max ${a.maxMs}ms)`).join(' | ')}`);
  if(report.largestRetained.length)lines.push(`잔존 텍스처 Top5: ${report.largestRetained.map(t=>`${t.name.slice(0,14)}(${t.retainedSourceMegabytes}MB)`).join(', ')}`);
  return lines.join('\n');
}

export function analyzeFile(filePath){
  const data=JSON.parse(readFileSync(filePath,'utf8'));
  const name=basename(filePath);
  if(data.format==='moonforest-frame-recording'||Array.isArray(data.seconds))return analyzePerfRecord(data,name);
  return analyzeLoadRecord(data,name);
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const files=process.argv.slice(2);
  if(!files.length){
    console.error('Usage: node Tools/analyze-perf-record.mjs <record.json> [...]');
    process.exit(1);
  }
  for(const file of files){
    console.log(formatReport(analyzeFile(file)));
    console.log('');
  }
}
