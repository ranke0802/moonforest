import {Animatable} from '@babylonjs/core/Animations/animatable.js';
import {Scene} from '@babylonjs/core/scene.js';
import {fastSwitch} from './fast-switch.js';

// The clips at rest are not visited on every frame. 2026-12-30.
//
// Every joint of every clip a figure holds ready is an "animatable" of the scene: 6,000 in a village. The figures of this game set their clips by hand
// (animation.js), so nearly all of them are paused for ever, and Babylon 9.31 goes to each of them on every frame to find just that. Here the ones that are
// paused, and have been told so once, are left out until somebody wakes one (restart, reset), takes one away, adds one or changes the order; then the next step goes
// to all of them again. The others are done in the engine's own order, by its own code; if one of them changes the list while it is done, the rest of that step is
// the engine's loop word for word (tests/v04-resting-clips.test.js). Off: ?fast-rest=0 (or ?fast=0).
export const restingClips={steps:0,walks:0,awake:0,all:0};
let on=fastSwitch('rest',value=>{on=value;},restingClips),word=0;
export function setRestingClips(value){on=!!value;}

const STATE=Symbol('clips that are awake'),P=Animatable.prototype;
class Awake{
 constructor(){this.list=null;this.length=-1;this.last=null;this.word=-1;this.who=[];this.at=[];}
 // Is the list the one that was gone through the last time, and has nobody been woken since?
 holds(list){return this.list===list&&this.length===list.length&&this.last===list[list.length-1]&&this.word===word;}
 learn(list){
  const {who,at}=this;let n=0;
  for(let i=0;i<list.length;i++){const one=list[i];if(!(one._paused&&one._pausedDelay!==null&&!one.animationStarted&&one._animate===P._animate)){who[n]=one;at[n++]=i;}}
  who.length=n;at.length=n;this.list=list;this.length=list.length;this.last=list[list.length-1];this.word=word;restingClips.walks++;
 }
}
// The engine's loop from a place on.
function loop(scene,list,from,time){for(let i=from;i<list.length;i++){const one=list[i];if(!one._animate(time)&&one.disposeOnEnd)i--;}}
// One that stands in the list for all of them while the engine makes its step: what comes before and after the loop stays its own.
const all=[{scene:null,list:null,disposeOnEnd:false,_animate(time){
 const {scene,list}=this,state=scene[STATE]??=new Awake();this.scene=this.list=null;scene._activeAnimatables=list;restingClips.steps++;restingClips.all=list.length;
 if(!state.holds(list)){loop(scene,list,0,time);if(scene._activeAnimatables===list)state.learn(list);else state.list=null;return true;}
 const {who,at}=state,n=who.length;restingClips.awake=n;
 for(let k=0;k<n;k++){
  const one=who[k],ended=!one._animate(time)&&one.disposeOnEnd;
  if(!state.holds(list)){loop(scene,list,at[k]+(ended?0:1),time);state.list=null;return true;}
 }
 return true;
}}];
const step=Scene.prototype._animate;
if(typeof step==='function'){
 Scene.prototype._animate=function(delta){
  const list=this._activeAnimatables;if(!on||list.length===0)return step.call(this,delta);
  const one=all[0];one.scene=this;one.list=list;this._activeAnimatables=all;
  try{return step.call(this,delta);}finally{if(this._activeAnimatables===all)this._activeAnimatables=list;one.scene=one.list=null;}
 };
 for(const name of ['restart','reset','stop','syncWith']){const native=P[name];P[name]=function(...said){word++;return native.apply(this,said);};}
 const sort=Scene.prototype.sortActiveAnimatables;Scene.prototype.sortActiveAnimatables=function(){word++;return sort.call(this);};
}
