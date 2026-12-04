// Break runtime placement/BVH setup into short chunks. Startup stays synchronous
// behind the loading curtain. A frame boundary (not just a microtask) lets input
// and rendering continue between chunks; no geometry or texture is downgraded.
import {createFrameWorkLease} from './frame-work-coordinator.js';
import {preparationCovered,COVERED_BUDGET_MS} from './boss-preparation.js';
const animationFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve)),task=()=>new Promise(resolve=>setTimeout(resolve,0));
export class VillageWorkBudget {
  constructor(active,cancelled,{now=()=>performance.now(),frame=animationFrame,milliseconds=3,scene,coordinator}={}){
    Object.assign(this,{active,cancelled,now,frame,milliseconds});this.started=now();
    this.shared=createFrameWorkLease({scene,coordinator,now});this.sharedStarted=false;
  }
  // label: what the stretch since the last call was (kept by the coordinator for stretches over the budget).
  due(label=null){if(!this.active()||this.cancelled()){this.shared?.reset();this.sharedStarted=false;return false;}if(this.sharedStarted)this.shared?.checkpoint(label);else{this.shared?.reset();this.sharedStarted=true;}const covered=this.covered();return this.now()-this.started>=(covered?Math.max(this.milliseconds,COVERED_BUDGET_MS):this.milliseconds)||!covered&&this.shared?.due()===true;}
  // Behind a loading cover (boss-preparation.js coverPreparation: the first load and the black title in 0.3)
  // no frame reaches the player: chunks are COVERED_BUDGET_MS long and give way to a task, not a frame.
  // A caller that brings its own `frame` keeps it.
  covered(){return this.frame===animationFrame&&preparationCovered();}
  async yield(){if(this.covered()){this.shared?.checkpoint();await task();this.shared?.reset();this.started=this.now();return;}this.shared?.checkpoint();do{const token=this.shared?.beforeWait();await this.frame();this.shared?.afterWait(token);}while(!this.cancelled()&&this.active()&&this.shared?.due());this.started=this.now();}
}
