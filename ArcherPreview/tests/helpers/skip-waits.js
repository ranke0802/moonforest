// A clock nobody has to sit through. What the game waits for in real time (a picture going dark, a poll every 30 ms, the 45 seconds a
// preparation may take) is most of what its longest tests did: 45 s for 2.7 s of work, 97 s for 13 (2026-12-28). Here the timers and
// performance.now() of this process are one clock that goes on by itself, in the same order as the real one, whenever the program has
// nothing else to do. It never goes on while something waits its turn (setImmediate) or a file is being read, nor faster than FASTEST
// times the real one, so that what a slow machine does off this thread still comes before the time limit set for it.
const FASTEST=100,IDLE_TURNS=2;
const READING=/^FSReq|^FileHandle|Worker|MessagePort|Zlib|GetAddrInfo|TCP|HTTP/i;
let installed=null;
export function skipWaits(){
 if(installed)return installed;
 const real={setTimeout,clearTimeout,setInterval,clearInterval,setImmediate,clearImmediate},realNow=performance.now.bind(performance);
 const timers=new Map(),immediates=new Set();let clock=realNow(),serial=0,pumping=false,idle=0,blocked=0,lastReal=realNow();
 // Between two timers the clock is the real one, plus what was skipped.
 const now=()=>{const at=realNow();clock+=at-lastReal;lastReal=at;return clock;};
 class Timer{
  constructor(run,every,args){this.id=++serial;this.run=run;this.args=args;this.every=every;this.held=true;}
  ref(){this.held=true;pump();return this;}unref(){this.held=false;return this;}hasRef(){return this.held;}
  refresh(){if(timers.has(this))timers.set(this,now()+this.every);return this;}close(){timers.delete(this);return this;}
  [Symbol.toPrimitive](){return this.id;}
 }
 const add=(run,ms,args,repeat)=>{const every=ms>=1&&ms<=2147483647?Math.trunc(ms):1,timer=new Timer(run,every,args);timer.repeat=repeat;timers.set(timer,now()+every);pump();return timer;};
 const drop=timer=>{if(timer===null||timer===undefined)return;if(timer instanceof Timer){timers.delete(timer);return;}if(typeof timer==='object'){real.clearTimeout(timer);return;}for(const one of timers.keys())if(one.id===Number(timer)){timers.delete(one);return;}};
 const wanted=()=>{for(const timer of timers.keys())if(timer.held)return true;return false;};
 function pump(){if(pumping||!wanted())return;pumping=true;again();}
 // What was spent on work is no licence to jump: only the time the program sat idle since the last look counts.
 let looked=0;const again=(late=false)=>{looked=realNow();if(late)real.setTimeout(turn,1);else real.setImmediate(turn);};
 function turn(){
  if(!wanted()){pumping=false;return;}
  if(immediates.size){idle=0;again();return;}
  if(process.getActiveResourcesInfo().some(name=>READING.test(name))){idle=0;again(++blocked>50);return;}
  blocked=0;if(++idle<IDLE_TURNS){again();return;}
  let next=null,at=Infinity;for(const [timer,due] of timers)if(due<at||due===at&&timer.id<next.id){next=timer;at=due;}
  const reach=now()+Math.min(5,realNow()-looked)*(FASTEST-1);
  if(at>reach){clock=reach;again();return;}
  clock=Math.max(clock,at);idle=0;if(next.repeat)timers.set(next,at+next.every);else timers.delete(next);
  // The next one is asked for first: a timer that throws ends the program as a real one does.
  again();next.run(...next.args);
 }
 globalThis.setTimeout=(run,ms,...args)=>add(run,ms,args,false);globalThis.setInterval=(run,ms,...args)=>add(run,ms,args,true);
 globalThis.clearTimeout=globalThis.clearInterval=drop;
 globalThis.setImmediate=(run,...args)=>{const mark=real.setImmediate(()=>{immediates.delete(mark);run(...args);});immediates.add(mark);return mark;};
 globalThis.clearImmediate=mark=>{immediates.delete(mark);real.clearImmediate(mark);};
 performance.now=now;
 return installed={now,get waiting(){return timers.size;},restore(){Object.assign(globalThis,real);delete performance.now;timers.clear();installed=null;}};
}
