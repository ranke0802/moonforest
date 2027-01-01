import {Animatable,Engine,Scene} from '@babylonjs/core';
import {fastSwitch} from '../fast-switch.js';

// Structural Reform 2 (2027-01-02): skip paused Animatables during Scene._animate
// without removing them from scene._activeAnimatables (preserving every SDK & test
// contract on _activeAnimatables.length while reducing 6,120+ paused prewarmed
// animatables to only the ~4-90 actually running ones per frame).
// Off: ?fast-floorchunks=0 (or ?fast=0).
let on=fastSwitch('floorchunks',value=>{on=value;});
export const liveAnimatablesOn=()=>on;
export function setLiveAnimatables(value){on=!!value;}

export const liveAnimatableStats={frames:0,skippedTotal:0,lastTotal:0,lastLive:0};

const STATE=Symbol('moonforestLiveAnimatables');
const NOOP={_paused:true,_weight:0,_previousWeight:0,disposeOnEnd:false,_animate(){return true;}};
const NOOP_LIST=[NOOP];

const nativeAnimate=Scene?.prototype?._animate;
const nativeRestart=Animatable?.prototype?.restart;
const nativeStop=Animatable?.prototype?.stop;
let installed=false;

function stateOf(scene){
  let st=scene[STATE];
  if(st)return st;
  st={arr:null,live:[],liveSet:new Set(),swapped:false,lastOrigLen:-1};
  scene[STATE]=st;
  return st;
}

function addLive(st,a){
  if(!a||st.liveSet.has(a))return;
  st.liveSet.add(a);
  st.live.push(a);
}

function removeLive(st,a){
  if(!a||!st.liveSet.has(a))return;
  st.liveSet.delete(a);
  const idx=st.live.indexOf(a);
  if(idx>=0)st.live.splice(idx,1);
}

function hookArray(st,arr){
  if(st.arr===arr)return;
  st.arr=arr;
  st.lastOrigLen=arr.length;
  st.live.length=0;
  st.liveSet.clear();
  for(let i=0;i<arr.length;i++){
    const a=arr[i];
    if(a&&(!a._paused||a._pausedDelay===null))addLive(st,a);
  }
  const origPush=arr.push;
  arr.push=function(...items){
    const res=origPush.apply(this,items);
    st.lastOrigLen=this.length;
    for(let i=0;i<items.length;i++)addLive(st,items[i]);
    return res;
  };
}

function fastAnimate(customDeltaTime){
  if(!on){
    const st=this[STATE];
    if(st)st.arr=null; // force resync if turned back on later
    return nativeAnimate.call(this,customDeltaTime);
  }
  const orig=this._activeAnimatables;
  if(!orig||orig.length===0){
    const st=this[STATE];
    if(st&&st.live.length){st.live.length=0;st.liveSet.clear();st.lastOrigLen=0;}
    return nativeAnimate.call(this,customDeltaTime);
  }
  const st=stateOf(this);
  if(st.swapped)return nativeAnimate.call(this,customDeltaTime);
  if(st.arr!==orig)hookArray(st,orig);

  const live=st.live;
  // Only reconcile against `orig` when its length changed outside our push/stop hooks (O(1) steady-state).
  if(orig.length!==st.lastOrigLen){
    st.lastOrigLen=orig.length;
    const present=new Set(orig);
    for(let i=live.length-1;i>=0;i--){
      const a=live[i];
      if(!a||!present.has(a)){
        st.liveSet.delete(a);
        live.splice(i,1);
      }
    }
  }

  liveAnimatableStats.frames++;
  liveAnimatableStats.lastTotal=orig.length;
  liveAnimatableStats.lastLive=live.length;
  liveAnimatableStats.skippedTotal+=Math.max(0,orig.length-live.length);

  // If every active animatable is already paused with its _pausedDelay recorded,
  // run nativeAnimate with a 1-element NOOP so deltaTime, _animationTime,
  // _animationStepEvaluated and ProcessLateAnimationBindings run identically.
  if(live.length===0){
    NOOP_LIST.length=1;NOOP_LIST[0]=NOOP;
    st.swapped=true;
    this._activeAnimatables=NOOP_LIST;
    try{
      return nativeAnimate.call(this,customDeltaTime);
    }finally{
      st.swapped=false;
      const after=this._activeAnimatables;
      if(after===NOOP_LIST){
        // Forward any animatables pushed during late-binding callbacks.
        if(NOOP_LIST.length>1){
          for(let i=1;i<NOOP_LIST.length;i++)orig.push(NOOP_LIST[i]);
          NOOP_LIST.length=1;
        }
        this._activeAnimatables=orig;
      }
    }
  }

  // Track which animatables entered the tick so we can mirror disposeOnEnd removals
  // and callback-spawned additions back to orig without extra per-frame allocations.
  const ran=st._ran??(st._ran=[]);
  ran.length=live.length;
  for(let i=0;i<live.length;i++)ran[i]=live[i];

  st.swapped=true;
  this._activeAnimatables=live;
  try{
    return nativeAnimate.call(this,customDeltaTime);
  }finally{
    st.swapped=false;
    const after=this._activeAnimatables;
    if(after===live){
      if(live.length<ran.length){
        const kept=new Set(live);
        for(let i=0;i<ran.length;i++){
          const a=ran[i];
          if(!kept.has(a)){
            st.liveSet.delete(a);
            const oi=orig.indexOf(a);
            if(oi>=0)orig.splice(oi,1);
          }
        }
        st.lastOrigLen=orig.length;
      }
      // 2) Anything newly pushed into `live` during onAnimationEnd/Loop callbacks: mirror to `orig` & `liveSet`.
      for(let i=0;i<live.length;i++){
        const a=live[i];
        if(!st.liveSet.has(a)){
          st.liveSet.add(a);
          if(orig.indexOf(a)<0)Array.prototype.push.call(orig,a);
          st.lastOrigLen=orig.length;
        }
      }
      // 3) Evict entries that are now paused (after nativeAnimate recorded _pausedDelay & animationStarted=false).
      for(let i=live.length-1;i>=0;i--){
        const a=live[i];
        if(a._paused&&a._pausedDelay!==null){
          st.liveSet.delete(a);
          live.splice(i,1);
        }
      }
      this._activeAnimatables=orig;
    }else{
      // External code replaced scene._activeAnimatables outright; resync on next frame.
      st.arr=null;
    }
    ran.length=0;
  }
}

export function installLiveAnimatables(){
  if(installed)return true;
  if(Engine?.Version!=='9.31.0'||typeof nativeAnimate!=='function'||typeof nativeRestart!=='function'||typeof nativeStop!=='function')return false;
  installed=true;
  Scene.prototype._animate=fastAnimate;
  Animatable.prototype.restart=function(){
    const r=nativeRestart.call(this);
    const st=this._scene?.[STATE];
    if(st&&st.arr&&st.arr.indexOf(this)>=0)addLive(st,this);
    return r;
  };
  Animatable.prototype.stop=function(...args){
    const st=this._scene?.[STATE];
    const r=nativeStop.apply(this,args);
    if(st&&this._runtimeAnimations?.length===0){removeLive(st,this);if(st.arr)st.lastOrigLen=st.arr.length;}
    return r;
  };
  return true;
}

installLiveAnimatables();
