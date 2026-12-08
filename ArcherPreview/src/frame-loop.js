// Keep full-resolution frames, but do no scene work while the view is suspended.
export const BACKGROUND_MS=50;
export class FrameLoop {
  constructor(engine, draw, now = () => performance.now()) {
    this.engine=engine;this.draw=draw;this.now=now;this.running=false;this.last=null;this.frames=0;this.failed=false;this.loadingFailed=false;this.scheduledAt=now();
    this.intervalMs=0;this.background=false;this.backgroundTimer=null;
    // workMs: how long the last frame's own work (draw) took; the frame-rate guard reads it.
    this.workMs=null;
    // intervalMs: the uncapped interval (dt is capped at 0.1 s for the simulation).
    this.frame=()=>{const time=this.now(),dt=this.last===null?0:Math.min(.1,Math.max(0,(time-this.last)/1000));this.intervalMs=this.last===null?0:Math.max(0,time-this.last);this.last=time;this.frames++;this.draw(dt);this.workMs=Math.max(0,this.now()-time);};
    this.once=()=>{this.engine.stopRenderLoop(this.once);this.frames++;this.draw(0);};
  }
  setPaused(paused) {
    if(paused){this.engine.stopRenderLoop(this.frame);this.engine.stopRenderLoop(this.once);this.running=false;this.last=null;}
    else if(!this.running){this.engine.stopRenderLoop(this.once);this.last=null;this.scheduledAt=this.now();this.running=true;this.engine.runRenderLoop(this.frame);}
  }
  invalidate(){if(!this.running)this.engine.runRenderLoop(this.once);}
  restart(){
    // WebKit may suspend the engine's RAF independently of our running flag
    // during an app switch or context restore. Re-register exactly one loop.
    if(!this.running)return;
    this.engine.stopRenderLoop(this.frame);this.engine.stopRenderLoop(this.once);
    this.last=null;this.scheduledAt=this.now();this.engine.runRenderLoop(this.frame);
  }
  // PC (2026-12-08, user: selecting another window stopped the whole game and its music).
  // A page that another window covers is hidden and gets no animation frames, so while the
  // game may play on, the same frame runs on a timer (dt stays capped at 0.1 s). Visible
  // again, the engine's own loop takes over and the timer stops; never both at once.
  setBackground(on,{every=BACKGROUND_MS,timers=globalThis}={}){
    on=!!on;if(on===this.background)return;this.background=on;
    if(this.backgroundTimer!=null){timers.clearTimeout(this.backgroundTimer);this.backgroundTimer=null;}
    this.last=null;if(!on)return;
    const step=()=>{this.backgroundTimer=null;if(!this.background)return;if(this.running&&!this.failed)this.frame();this.backgroundTimer=timers.setTimeout(step,every);};
    this.backgroundTimer=timers.setTimeout(step,every);
  }
  recover(){if(this.running&&!this.failed&&this.now()-(this.last??this.scheduledAt)>1000)this.restart();}
}
