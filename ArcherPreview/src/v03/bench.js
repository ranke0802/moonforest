import {SceneInstrumentation} from '@babylonjs/core';
import {t} from './i18n.js';
import {disabledComparisonFeatures} from '../performance-comparison.js';
import {oneInkCounts} from './one-ink.js';

// ?bench — one fixed, input-free measurement on the phone (structure plan,
// phase 0). The camera turns once around the player, then the render
// resolution is swept: if the frame time does not move with resolution the
// CPU is the limit, if it does the GPU (pixels) is. The result is JSON the
// user can copy or save; nothing is sent anywhere.
const ORBIT_SECONDS=20,SWEEP_SECONDS=6,TOGGLE_SECONDS=4,SETTLE_SECONDS=5,SWEEP=[1,1.4,2];
const median=list=>{if(!list?.length)return null;const s=[...list].sort((a,b)=>a-b);return +s[s.length>>1].toFixed(2);};
const pct=(list,p)=>{if(!list.length)return null;const s=[...list].sort((a,b)=>a-b);return +s[Math.min(s.length-1,Math.floor(s.length*p))].toFixed(2);};
export function summarize(intervals){
 if(!intervals.length)return {frames:0};
 const fps=intervals.map(ms=>1000/ms),sorted=[...fps].sort((a,b)=>a-b),low=sorted.slice(0,Math.max(1,Math.floor(sorted.length*.01)));
 return {frames:intervals.length,fpsAvg:+(intervals.length*1000/intervals.reduce((a,b)=>a+b,0)).toFixed(1),fps1Low:+(low.reduce((a,b)=>a+b,0)/low.length).toFixed(1),
  frameMsMedian:median(intervals),frameMsP95:pct(intervals,.95),stallsOver100ms:intervals.filter(ms=>ms>100).length};
}
// Reading the sweep: frame time that drops as pixels drop means the GPU is
// the limit; flat means the CPU (scene work, draw submission) is.
export function verdict(sweep){
 const base=sweep.find(s=>s.scale===1)?.frameMsMedian,low=sweep[sweep.length-1]?.frameMsMedian;
 if(!base||!low)return 'unknown';
 // Already at the display rate: nothing to tell apart.
 if(base<=17.5)return 'none';
 return low<base*.85?'gpu':'cpu';
}
export function summarizeToggles(toggles){
 const base=toggles?.find?.(row=>row.name==='baseline')?.frameMsMedian;
 if(!base)return {baselineMs:null,topBottleneck:null,topDeltaMs:null};
 let top=null;
 for(const row of toggles){
  if(row.name==='baseline'||row.skipped||!Number.isFinite(row.frameMsMedian))continue;
  const delta=+(row.frameMsMedian-base).toFixed(2);
  if(!top||delta<top.delta)top={name:row.name,delta};
 }
 return {baselineMs:base,topBottleneck:top&&top.delta<=-.5?top.name:'none',topDeltaMs:top?top.delta:0};
}
export function createBench({doc,getWorld,info=()=>({}),travel=null,isReady=()=>true,mode='orbit',wait=ms=>new Promise(r=>setTimeout(r,ms)),onStateChange=null}={}){
 let panel=null,disposed=false,running=false;
 function show(text,result){
  panel??=doc.body.appendChild(Object.assign(doc.createElement('div'),{className:'v03-bench'}));
  panel.style.cssText='position:fixed;left:8px;top:8px;z-index:99999;max-width:min(92vw,560px);max-height:80vh;overflow:auto;background:rgba(10,14,12,.92);color:#e8e2c8;font:12px/1.4 monospace;padding:10px;border:1px solid #c9a75a;border-radius:6px;user-select:text;-webkit-user-select:text;';
  panel.textContent='';const head=doc.createElement('div');head.textContent=text;panel.append(head);
  if(!result)return;
  const json=JSON.stringify(result,null,1),pre=doc.createElement('pre');pre.textContent=json;pre.style.whiteSpace='pre-wrap';
  const row=doc.createElement('div');
  const copy=doc.createElement('button');copy.type='button';copy.textContent=t('bench.copy');copy.onclick=()=>doc.defaultView?.navigator?.clipboard?.writeText(json);
  const save=doc.createElement('button');save.type='button';save.textContent=t('bench.save');save.onclick=()=>{const a=doc.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download=`moonforest-bench-${result.map}-${Date.now()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
  const close=doc.createElement('button');close.type='button';close.textContent=t('bench.close');close.onclick=()=>{panel?.remove();panel=null;};
  for(const b of [copy,save,close]){b.style.cssText='margin:6px 6px 0 0;padding:6px 10px;font:inherit;';row.append(b);}
  panel.append(row,pre);
 }
 async function phase(scene,seconds,each){
  const intervals=[],cpu={sceneMs:[],activeMeshesMs:[],drawSubmissionMs:[],renderTargetsMs:[],drawCalls:[],triangles:[],beforeObsMs:[],animMs:[],evalMs:[],drawAndPostMs:[],afterObsMs:[]};
  const inst=new SceneInstrumentation(scene);inst.captureFrameTime=inst.captureActiveMeshesEvaluationTime=inst.captureRenderTime=inst.captureRenderTargetsRenderTime=true;
  // Sub-bucket scene.render() CPU breakdown while ?bench is actively sampling (zero overhead in normal play).
  const cur={beforeObs:0,anim:0,eval:0,drawAndPost:0,afterObs:0},hooks=[];
  const wrap=(obj,key,bucket)=>{
   const fn=obj?.[key];if(typeof fn!=='function')return;
   const had=Object.hasOwn(obj,key);
   obj[key]=function(...a){const s=performance.now();const r=fn.apply(this,a);cur[bucket]+=performance.now()-s;return r;};
   hooks.push(()=>{if(had)obj[key]=fn;else delete obj[key];});
  };
  wrap(scene.onBeforeRenderObservable,'notifyObservers','beforeObs');
  wrap(scene,'_animate','anim');
  wrap(scene,'_evaluateActiveMeshes','eval');
  wrap(scene,'_renderForCamera','drawAndPost');
  wrap(scene.onAfterRenderObservable,'notifyObservers','afterObs');
  // Per-observer timing inside onBeforeRenderObservable (only active during ?bench phase, restored cleanly in finally).
  const obsList=[...(scene.onBeforeRenderObservable.observers??[])];
  const obsAcc=obsList.map((o,idx)=>({idx,tag:String(o.callback).replace(/\s+/g,' ').slice(0,72),ms:0,max:0,n:0}));
  for(let i=0;i<obsList.length;i++){
   const obs=obsList[i],orig=obs.callback,row=obsAcc[i];
   obs.callback=function(...a){const s=performance.now();const r=orig.apply(this,a);const d=performance.now()-s;row.ms+=d;row.n++;if(d>row.max)row.max=d;return r;};
   hooks.push(()=>{obs.callback=orig;});
  }
  let last=performance.now(),elapsed=0;
  const observer=scene.onAfterRenderObservable.add(()=>{
   const now=performance.now(),dt=now-last;last=now;elapsed+=dt;intervals.push(dt);each?.(dt,elapsed);
   cpu.sceneMs.push(inst.frameTimeCounter.current);cpu.activeMeshesMs.push(inst.activeMeshesEvaluationTimeCounter.current);cpu.drawSubmissionMs.push(inst.renderTimeCounter.current);
   cpu.renderTargetsMs.push(inst.renderTargetsRenderTimeCounter.current);cpu.drawCalls.push(inst.drawCallsCounter.current);cpu.triangles.push(Math.floor((scene.getActiveIndices?.()??0)/3));
   cpu.beforeObsMs.push(cur.beforeObs);cpu.animMs.push(cur.anim);cpu.evalMs.push(cur.eval);cpu.drawAndPostMs.push(cur.drawAndPost);cpu.afterObsMs.push(cur.afterObs);
   cur.beforeObs=cur.anim=cur.eval=cur.drawAndPost=cur.afterObs=0;
  });
  try{await wait(seconds*1000);}finally{
   scene.onAfterRenderObservable.remove(observer);
   for(const undo of hooks)undo();
   inst.dispose();
  }
  intervals.shift();
  const fc=Math.max(1,intervals.length);
  const beforeObsTop=obsAcc.filter(o=>o.ms>0).map(o=>({idx:o.idx,avgMs:+(o.ms/fc).toFixed(2),maxMs:+o.max.toFixed(1),tag:o.tag})).sort((a,b)=>b.avgMs-a.avgMs).slice(0,6);
  return {...summarize(intervals),cpuMedian:Object.fromEntries(Object.entries(cpu).map(([k,v])=>[k,median(v)])),cpuP95:{sceneMs:pct(cpu.sceneMs,.95)},beforeObsTop};
 }
 function sceneCounts(scene){
  let enabled=0;for(const mesh of scene.meshes)if(mesh.isEnabled()&&mesh.isVisible&&mesh.getTotalVertices())enabled++;
  return {meshes:scene.meshes.length,enabledMeshes:enabled,activeMeshes:scene.getActiveMeshes().length,materials:scene.materials.length,textures:scene.textures.length,animationGroups:scene.animationGroups.length,skeletons:scene.skeletons.length,transformNodes:scene.transformNodes.length};
 }
 const heap=()=>{const m=doc.defaultView?.performance?.memory;return m?Math.round(m.usedJSHeapSize/1048576):null;};
 async function waitReady(limitMs=90000){const until=performance.now()+limitMs;await wait(500);while(!isReady()&&performance.now()<until)await wait(250);return isReady();}
 // ?bench=roundtrip: plains → village → plains three times, measuring the
 // same arrival spot each visit. Growth across visits means something from a
 // previous visit is still alive (2026-11-19 phone record: 55 → 50 → 40 fps).
 async function roundtrip(){
  const visits=[];const measure=async(label,seconds,orbitSeconds,loadMs)=>{
   const world=getWorld(),scene=world.scene,camera=world.camera;await wait(8000);
   const alpha=camera.alpha;const r=await phase(scene,seconds,orbitSeconds?(dt,elapsed)=>{camera.alpha=alpha+Math.PI*2*Math.min(1,elapsed/(orbitSeconds*1000));}:null);camera.alpha=alpha;
   visits.push({label,map:world.mapId,loadMs,fpsAvg:r.fpsAvg,fps1Low:r.fps1Low,frameMsMedian:r.frameMsMedian,stalls:r.stallsOver100ms,cpu:r.cpuMedian,jsHeapMB:heap(),...sceneCounts(scene)});
   show(t('bench.trip',{step:visits.length}));
  };
  const go=async id=>{const start=performance.now();await travel(id);const ok=await waitReady();if(!ok)throw new Error('bench: map did not finish loading: '+id);return Math.round(performance.now()-start);};
  let load=getWorld().mapId==='great-plains'?null:await go('warrior-plains');
  await measure('plains-1',ORBIT_SECONDS,ORBIT_SECONDS,load);
  for(let i=2;i<=3;i++){
   if(disposed)return null;await measure('village-'+(i-1),8,0,await go('warrior-v3'));
   if(disposed)return null;await measure('plains-'+i,ORBIT_SECONDS,ORBIT_SECONDS,await go('warrior-plains'));
  }
  const first=visits[0],last=visits[visits.length-1];
  return {growth:{fps:+(last.fpsAvg-first.fpsAvg).toFixed(1),enabledMeshes:last.enabledMeshes-first.enabledMeshes,meshes:last.meshes-first.meshes,triangles:(last.cpu.triangles??0)-(first.cpu.triangles??0),jsHeapMB:(last.jsHeapMB??0)-(first.jsHeapMB??0)},visits};
 }
 async function toggleSweep(world,scene,camera){
  const rows=[],sharpen=world.phoneSharpen??camera._postProcesses?.find?.(p=>p?.name==='phone-sharpen')??null;
  const record=(name,r,baseMs,extra={})=>{
   const deltaMs=baseMs&&Number.isFinite(r.frameMsMedian)?+(r.frameMsMedian-baseMs).toFixed(2):null;
   rows.push({name,fpsAvg:r.fpsAvg,frameMsMedian:r.frameMsMedian,frameMsP95:r.frameMsP95,deltaMs,sceneMs:r.cpuMedian?.sceneMs??null,drawCalls:r.cpuMedian?.drawCalls??null,triangles:r.cpuMedian?.triangles??null,...extra});
  };
  await wait(600);if(disposed)return rows;
  const base=await phase(scene,TOGGLE_SECONDS);
  const baseMs=base.frameMsMedian;
  record('baseline',base,null,{samples:sharpen?.samples??null,shadows:!!scene.shadowsEnabled});
  if(disposed)return rows;
  const measureWith=async(name,apply,restore)=>{
   let ok=false;
   try{ok=apply()!==false;if(!ok)return;await wait(600);if(disposed)return;const r=await phase(scene,TOGGLE_SECONDS);record(name,r,baseMs);}
   finally{if(ok)try{restore();}catch{/* restore best effort */}}
  };
  if(sharpen){
   const prevSamples=sharpen.samples;
   if(prevSamples>2)await measureWith('msaa2',()=>{sharpen.samples=2;},()=>{sharpen.samples=prevSamples;});
   else rows.push({name:'msaa2',skipped:'samples<=2',samples:prevSamples});
   if(disposed)return rows;
   if(prevSamples>1)await measureWith('msaa1',()=>{sharpen.samples=1;},()=>{sharpen.samples=prevSamples;});
   else rows.push({name:'msaa1',skipped:'samples<=1',samples:prevSamples});
   if(disposed)return rows;
   await measureWith('sharpenOff',()=>{camera.detachPostProcess(sharpen);},()=>{camera.attachPostProcess(sharpen);});
  }else{
   for(const name of ['msaa2','msaa1','sharpenOff'])rows.push({name,skipped:'no-postprocess'});
  }
  if(disposed)return rows;
  if(scene.shadowsEnabled){
   const prevShadows=scene.shadowsEnabled;
   await measureWith('shadowsOff',()=>{if(world.lighting?.setSceneShadows)world.lighting.setSceneShadows(false);else scene.shadowsEnabled=false;},()=>{if(world.lighting?.setSceneShadows)world.lighting.setSceneShadows(prevShadows);else scene.shadowsEnabled=prevShadows;});
  }else rows.push({name:'shadowsOff',skipped:'already-off'});
  if(disposed)return rows;
  const vo=world.villageOutlines,hiddenShells=[];
  const prevSuspended=vo?.suspended??false;
  await measureWith('outlinesOff',()=>{
   if(vo)vo.suspended=true;
   for(const mesh of scene.meshes??[]){
    if(!mesh.isVisible)continue;
    if(/_outline/i.test(mesh.name??'')||/outline/i.test(mesh.material?.name??'')){mesh.isVisible=false;hiddenShells.push(mesh);}
   }
  },()=>{
   if(vo)vo.suspended=prevSuspended;
   for(const mesh of hiddenShells)if(!mesh.isDisposed?.())mesh.isVisible=true;
   hiddenShells.length=0;
  });
  return rows;
 }
 async function run(){
  if(running)return null;
  const world=getWorld(),scene=world?.scene,engine=scene?.getEngine(),camera=world?.camera;
  if(!scene||!camera)throw new Error('bench: no scene');
  running=true;onStateChange?.(true);
  try{
   show(t(mode==='roundtrip'&&travel?'bench.trip':'bench.running',{step:0}));await wait(SETTLE_SECONDS*1000);if(disposed)return null;
   if(mode==='roundtrip'&&travel){
    const engine0=scene.getEngine(),trip=await roundtrip();if(!trip)return null;
    const result={version:1,mode,at:new Date().toISOString(),...info(),disabledFeatures:disabledComparisonFeatures(doc.defaultView?.location?.search),device:{ua:doc.defaultView?.navigator?.userAgent,dpr:doc.defaultView?.devicePixelRatio,hardwareScaling:engine0.getHardwareScalingLevel(),render:[engine0.getRenderWidth(),engine0.getRenderHeight()]},...trip};
    show(t('bench.done'),result);return result;
   }
   const alpha=camera.alpha,mem=()=>doc.defaultView?.performance?.memory?Math.round(doc.defaultView.performance.memory.usedJSHeapSize/1048576):null;
   let orbit;
   try{orbit=await phase(scene,ORBIT_SECONDS,(dt,elapsed)=>{camera.alpha=alpha+Math.PI*2*Math.min(1,elapsed/(ORBIT_SECONDS*1000));});}
   finally{camera.alpha=alpha;}
   if(disposed)return null;
   const baseLevel=engine.getHardwareScalingLevel(),sweep=[];
   try{for(const scale of SWEEP){engine.setHardwareScalingLevel(baseLevel*scale);await wait(1000);const r=await phase(scene,SWEEP_SECONDS);sweep.push({scale,width:engine.getRenderWidth(),height:engine.getRenderHeight(),fpsAvg:r.fpsAvg,frameMsMedian:r.frameMsMedian,frameMsP95:r.frameMsP95,sceneMs:r.cpuMedian.sceneMs});if(disposed)return null;}}
   finally{engine.setHardwareScalingLevel(baseLevel);}
   const toggles=await toggleSweep(world,scene,camera);if(disposed)return null;
   const pace=engine.customAnimationFrameRequester?.pace??null,tp=world.thermalProfile??null;
   const result={version:2,at:new Date().toISOString(),map:world.mapId,...info(),disabledFeatures:disabledComparisonFeatures(doc.defaultView?.location?.search),
    device:{ua:doc.defaultView?.navigator?.userAgent,dpr:doc.defaultView?.devicePixelRatio,hardwareScaling:baseLevel,render:[engine.getRenderWidth(),engine.getRenderHeight()]},
    pacing:{maxFPS:engine.maxFPS??null,hz:pace?.hz??null,periodMs:pace?.period?+pace.period.toFixed(2):null,spread:pace?.spread??null,thermalStage:tp?.stage??null,thermalLabel:tp?.label??null,activeFpsCap:tp?.activeFpsCap??null,idleFpsCap:tp?.idleFpsCap??null},
    pipeline:{lookStraight:!!world.look?.final?.straight,oneInk:{...oneInkCounts}},
    scene:{meshes:scene.meshes.length,materials:scene.materials.length,textures:scene.textures.length,animationGroups:scene.animationGroups.length,skeletons:scene.skeletons.length},
    jsHeapMB:mem(),orbit,sweep,limit:verdict(sweep),toggles,toggleSummary:summarizeToggles(toggles)};
   show(t('bench.done'),result);return result;
  }finally{running=false;onStateChange?.(false);}
 }
 return {run,get running(){return running;},dispose(){disposed=true;panel?.remove();panel=null;}};
}
