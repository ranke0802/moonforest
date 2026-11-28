// Keep full-resolution frames, but do no scene work while the view is suspended.
export class FrameLoop {
  constructor(engine, draw, now = () => performance.now()) {
    this.engine=engine;this.draw=draw;this.now=now;this.running=false;this.last=null;this.frames=0;this.failed=false;this.loadingFailed=false;this.scheduledAt=now();
    this.intervalMs=0;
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
  recover(){if(this.running&&!this.failed&&this.now()-(this.last??this.scheduledAt)>1000)this.restart();}
}
