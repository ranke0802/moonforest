// Keep full-resolution frames, but do no scene work while the view is suspended.
export const BACKGROUND_MS=33;
const WORKER_HEARTBEAT='let t=null;self.onmessage=e=>{if(t!==null){clearInterval(t);t=null;}const ms=e.data;if(ms>0)t=setInterval(()=>self.postMessage(0),ms);};';
export class FrameLoop {
  constructor(engine, draw, now = () => performance.now()) {
    this.engine=engine;this.draw=draw;this.now=now;this.running=false;this.last=null;this.frames=0;this.failed=false;this.loadingFailed=false;this.scheduledAt=now();
    this.intervalMs=0;this.background=false;this.unfocused=false;this.backgroundTimer=null;this.backgroundWorker=null;this.backgroundWorkerUrl=null;this.pumpEvery=BACKGROUND_MS;this.pumpStallMs=120;this.pumpTimers=globalThis;
    // workMs: how long the last frame's own work (draw) took; the frame-rate guard reads it.
    this.workMs=null;
    // intervalMs: the uncapped interval (dt is capped at 0.1 s for the simulation).
    this.frame=()=>{const time=this.now(),dt=this.last===null?0:Math.min(.1,Math.max(0,(time-this.last)/1000));this.intervalMs=this.last===null?0:Math.max(0,time-this.last);this.last=time;this.frames++;this.draw(dt);this.workMs=Math.max(0,this.now()-time);};
    this.once=()=>{this.engine.stopRenderLoop(this.once);this.frames++;this.draw(0);};
  }
  setPaused(paused) {
    if(paused){this.engine.stopRenderLoop(this.frame);this.engine.stopRenderLoop(this.once);this.running=false;this.last=null;this.stopPump();}
    else if(!this.running){this.engine.stopRenderLoop(this.once);this.last=null;this.scheduledAt=this.now();this.running=true;this.engine.runRenderLoop(this.frame);if(this.background||this.unfocused)this.startPump(this.pumpEvery,this.pumpTimers);}
  }
  invalidate(){if(!this.running)this.engine.runRenderLoop(this.once);}
  restart(){
    // WebKit may suspend the engine's RAF independently of our running flag
    // during an app switch or context restore. Re-register exactly one loop.
    if(!this.running)return;
    this.engine.stopRenderLoop(this.frame);this.engine.stopRenderLoop(this.once);
    this.last=null;this.scheduledAt=this.now();this.engine.runRenderLoop(this.frame);
  }
  stopPump(){
    if(this.backgroundTimer!=null){this.pumpTimers.clearTimeout(this.backgroundTimer);this.backgroundTimer=null;}
    if(this.backgroundWorker){try{this.backgroundWorker.postMessage(0);this.backgroundWorker.terminate();}catch{/* already closed */}this.backgroundWorker=null;}
    if(this.backgroundWorkerUrl){try{URL.revokeObjectURL(this.backgroundWorkerUrl);}catch{/* optional */}this.backgroundWorkerUrl=null;}
  }
  pumpTick(){
    if(!this.background&&!this.unfocused)return;
    if(!this.running||this.failed)return;
    if(!this.background){
      // Visible unfocused window: let native RAF run at full rate; step only if RAF stalled.
      const elapsed=this.last===null?this.now()-this.scheduledAt:this.now()-this.last;
      if(elapsed<this.pumpStallMs)return;
    }else if(this.last!==null&&this.now()-this.last<this.pumpEvery*.5){
      return;
    }
    if(typeof this.engine.beginFrame==='function'&&typeof this.engine.endFrame==='function'){
      this.engine.beginFrame();
      try{this.frame();}finally{this.engine.endFrame();}
    }else this.frame();
  }
  startPump(every,timers){
    this.stopPump();
    this.pumpEvery=every;this.pumpTimers=timers;
    // Prefer a dedicated Web Worker heartbeat in real browsers so Chromium's hidden-page
    // 1 Hz main-thread timer throttling does not stall the game when another window covers it.
    if(timers===globalThis&&typeof Worker==='function'&&typeof Blob==='function'&&typeof URL?.createObjectURL==='function'){
      let url=null;
      try{
        url=URL.createObjectURL(new Blob([WORKER_HEARTBEAT],{type:'text/javascript'}));
        const worker=new Worker(url);
        worker.onmessage=()=>this.pumpTick();
        worker.onerror=()=>{if(this.backgroundWorker===worker)this.startFallbackTimer(every,timers);};
        this.backgroundWorker=worker;this.backgroundWorkerUrl=url;
        worker.postMessage(every);
        return;
      }catch{if(url){try{URL.revokeObjectURL(url);}catch{/* optional */}}}
    }
    this.startFallbackTimer(every,timers);
  }
  startFallbackTimer(every,timers){
    this.stopPump();
    this.pumpEvery=every;this.pumpTimers=timers;
    const step=()=>{this.backgroundTimer=null;if(!this.background&&!this.unfocused)return;this.pumpTick();if(this.background||this.unfocused)this.backgroundTimer=timers.setTimeout(step,every);};
    this.backgroundTimer=timers.setTimeout(step,every);
  }
  // PC (2026-12-08, user: selecting another window stopped the whole game and its music;
  // 2026-12-11: Worker heartbeat + unfocused RAF-stall fallback so clicking another app never freezes play).
  // A page that another window covers gets no animation frames, so while the game may play on,
  // the same frame runs on a worker/timer (dt stays capped at 0.1 s). Visible and focused again,
  // the engine's own loop takes over and the timer stops; never both at once.
  setBackground(on,{every=BACKGROUND_MS,timers=globalThis}={}){
    on=!!on;if(on===this.background)return;this.background=on;
    this.last=null;
    if(this.background||this.unfocused)this.startPump(every,timers);
    else this.stopPump();
  }
  setUnfocused(on,{every=BACKGROUND_MS,stallMs=120,timers=globalThis}={}){
    on=!!on;if(on===this.unfocused)return;this.unfocused=on;this.pumpStallMs=stallMs;
    if(this.background)return;
    if(this.unfocused)this.startPump(every,timers);
    else this.stopPump();
  }
  recover(){if(this.running&&!this.failed&&this.now()-(this.last??this.scheduledAt)>1000)this.restart();}
}
