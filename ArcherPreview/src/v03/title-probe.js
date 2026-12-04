// What the black title is doing while a first-time player waits (2026-12-04).
// On integrated graphics the stretch from "the map stands" to the menu took 30 s on a first visit and
// 2 s on the second, with every frame near 100 ms; the load trace's marks could not say where a frame
// went. This takes one row a second until the menu appears:
//   frames, the frame's own work (mean, worst), the scene's render (mean, worst) and its three parts
//   (choosing what to draw, render targets, drawing), one synchronous round trip to the graphics
//   process (how far behind it is), shader programs made and not yet ready, and what still streams in.
// Cost while active: six observers that read the clock and one row a second.
// sync (?titleprobe=1 only): one gl.getError per row, a round trip that returns when the graphics process has
// run everything sent so far. On integrated graphics that one call took 0.2-1.0 s every time (deployed
// 575d817c, 2026-12-04: 3.8 s of an 8.7 s first title, 2.3 s of 5.5 s on the next visit), so it is off by default.
// Lifetime: main.js creates it when the title's world is ready (first title of a page only) and drops
// it when the menu is shown or the title is left; stop() removes the observers.
export const TITLE_PROBE_FIELDS=Object.freeze(['atMs','frames','workMs','workMaxMs','renderMs','renderMaxMs','chooseMs','targetsMs','drawMs','gpuSyncMs','shaders','shadersPending','geometryPending','texturePending','drawn']);
const round=value=>Math.round(value*10)/10;
// drawn: scene renders in the row (a covered load holds some frames back, so it can be below frames).
// extra/extraFields (the loading probe): more columns a caller reads once a row; note replaces the report's note.
export function createTitleProbe({scene,engine,now=()=>performance.now(),pending=null,everyMs=1000,maxRows=90,sync=false,extra=null,extraFields=null,note=null}={}){
 const started=now(),rows=[],held=[];
 let last=started,frames=0,work=0,workMax=0,render=0,renderMax=0,choose=0,targets=0,draw=0,drawn=0,at=0,part=0,stopped=false,reason=null,total=0;
 const fields=extraFields?.length?Object.freeze([...TITLE_PROBE_FIELDS,...extraFields]):TITLE_PROBE_FIELDS;
 const watch=(observable,fn)=>{const observer=observable?.add?.(fn);if(observer)held.push([observable,observer]);};
 watch(scene?.onBeforeRenderObservable,()=>{at=now();});
 watch(scene?.onAfterRenderObservable,()=>{if(!at)return;const ms=now()-at;at=0;drawn++;render+=ms;if(ms>renderMax)renderMax=ms;});
 const span=(before,after,add)=>{watch(before,()=>{part=now();});watch(after,()=>{if(part){add(now()-part);part=0;}});};
 span(scene?.onBeforeActiveMeshesEvaluationObservable,scene?.onAfterActiveMeshesEvaluationObservable,ms=>{choose+=ms;});
 span(scene?.onBeforeRenderTargetsRenderObservable,scene?.onAfterRenderTargetsRenderObservable,ms=>{targets+=ms;});
 span(scene?.onBeforeDrawPhaseObservable,scene?.onAfterDrawPhaseObservable,ms=>{draw+=ms;});
 function row(time){
  if(rows.length>=maxRows||!frames)return;
  // One synchronous call: it returns when the graphics process has run everything sent so far.
  let waited=null;if(sync)try{const gl=engine?._gl;if(gl?.getError){const begin=now();gl.getError();waited=round(now()-begin);}}catch{waited=null;}
  let shaders=null,unready=null;
  try{const effects=engine?._compiledEffects;if(effects){shaders=0;unready=0;for(const key in effects){shaders++;if(!effects[key]?._isReady)unready++;}}}catch{shaders=unready=null;}
  let geometry=null,texture=null;try{const left=pending?.();if(left){geometry=left[0]??null;texture=left[1]??null;}}catch{geometry=texture=null;}
  const line=[Math.round(time),frames,round(work/frames),round(workMax),round(render/frames),round(renderMax),round(choose/frames),round(targets/frames),round(draw/frames),waited,shaders,unready,geometry,texture,drawn];
  if(extra&&extraFields?.length){let more=null;try{more=extra();}catch{more=null;}for(let i=0;i<extraFields.length;i++)line.push(more?.[i]??null);}
  rows.push(line);
  frames=0;work=workMax=render=renderMax=choose=targets=draw=drawn=0;last=time;
 }
 return {
  get active(){return !stopped;},
  // Once a frame, before it is drawn, with the work time of the frame before it.
  frame(workMs){
   if(stopped)return;frames++;total++;const ms=Number.isFinite(workMs)?workMs:0;work+=ms;if(ms>workMax)workMax=ms;
   const time=now();if(time-last>=everyMs)row(time);
  },
  // why: 'quiet' (nothing left to prepare for the quiet time) or 'limit' (the title's time limit).
  stop(why=null){
   if(stopped)return;row(now());stopped=true;reason=why;
   for(const [observable,observer]of held.splice(0))observable.remove(observer);
  },
  report(){return {note:note??'One row a second on the black title, from the world being ready to the menu. Times in ms; work and render are means per frame, gpuSyncMs is one synchronous round trip to the graphics process (only with ?titleprobe=1; the call itself waits that long).',fields,startedMs:Math.round(started),frames:total,reason,rows:rows.slice()};},
 };
}
