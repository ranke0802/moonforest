import {fastOn,fastSwitch} from './fast-switch.js';

// When the next picture is due.
//
// Babylon adds up the time between two refreshes of the screen and draws when the sum reaches the length of one picture. It has no tolerance: a refresh
// that is reported a tenth of a millisecond early does not count, the picture comes one refresh late, and the time left over brings the one after it too
// early. On a screen of 120 refreshes a second (the author's S23; every interval in his records of 2026-12-28 is a multiple of 8.33 ms) 30 pictures a
// second came after 25, 33 and 42 ms by turns, and 60 after 17, 25 and 8. Here the length of a refresh is learned from the screen itself, a picture lasts a
// whole number of refreshes, and one that comes late is not made up for: no two pictures for the work of one.
// A rate the screen does not divide is spread as evenly as whole refreshes allow, and its average is true: 45 a second, the least the heat guard may go to
// (the author, 2026-12-30), is 3, 3 and 2 refreshes on a screen of 120, 1, 1 and 2 on one of 60, and every second one on one of 90.
//
// It also ends the endless loops that asked for every refresh only to count them (display-refresh.js): the number of refreshes is known here.
// hurry(): somebody touched the screen or a key: the very next refresh is drawn, even if it is not due yet (from the touch to the picture; 2026-12-30).
// Whoever has to do less when time is short reads it here, from engine.customAnimationFrameRequester.pace, and measures nothing himself: `load` = the part
// of a picture's time that its work took over the last second (more than 1: too slow, also when the script is quick and the graphics chip is late),
// `stage` = the heat guard's 0 cool, 1 warm, 2 hot, `lean` = how many steps of the lighting's ladder (look/sky-governor.js) it wants taken at the least.
// `look`: asked at every refresh, drawn or not (touch-lag.js, while a performance record runs).
// Lifetime: one for the engine; it holds nothing but the engine's own callback. Off: ?fast-pace=0 (or ?fast=0), then the engine's own way.
const RATES=[240,165,144,120,100,90,75,72,60,50,48,40,30,24];
// Refreshes looked at; how many of the shortest gaps are not trusted; the part of a refresh by which one may be early.
const SEEN=64,ODD=3,EARLY=.35,LEARN=12;
const SEEN_FAST=24,ODD_FAST=2,LEARN_FAST=8;
// A picture's length fits the screen when it is within this share of a whole number of refreshes.
const FITS=.04;
// A refresh whose work was shorter than this (ms) hides none after it.
const LIGHT=4;
// Phase B pacing smoothing (accurate rate snap, fast LTPO 120<->60Hz tracking, no 1-refresh setTimeout overshoot, active ?bench cap). Off: ?fast-pacesmooth=0.
let paceSmooth=fastSwitch('pacesmooth',value=>{paceSmooth=value;});
export const paceSmoothOn=()=>paceSmooth;
export function setPaceSmooth(value){paceSmooth=!!value;}

export class FramePace{
 constructor(){
  this.period=0;this.last=null;this.before=null;this.light=true;this.hasty=false;this.credit=0;this.count=0;this.owed=0;this.cap=0;this.exact=1;this.spread=false;this.slowLight=0;this.slowGap=0;
  this.gaps=new Float64Array(SEEN);this.order=new Float64Array(SEEN);
  this.drawn=0;this.passed=0;
  this.load=0;this.stage=0;this.lean=0;this.look=null;this.since=null;this.spent=0;this.pictures=0;
 }
 // Every refresh the browser tells us of, drawn or not.
 saw(time){
  if(this.before!==null){
   const gap=time-this.before;
   if(paceSmooth&&this.light&&this.period>0){
    if(gap>this.period*1.55&&gap<70&&(this.slowLight===0||Math.abs(gap-this.slowGap)<2.0)){
     this.slowGap=this.slowLight===0?gap:this.slowGap*.5+gap*.5;
     if(++this.slowLight>=8){
      for(let i=0;i<8;i++)this.gaps[i]=this.slowGap;
      this.count=8;this.slowLight=0;this.learn();this.before=time;return;
     }
    }else this.slowLight=0;
   }else if(!this.light)this.slowLight=0;
   // After a picture that took long the page is told late: that gap counts only when nothing better is known.
   if(gap>2&&gap<70&&(this.light||!(this.period>0)||gap<.8*this.period)){
    const capLen=paceSmooth?SEEN_FAST:SEEN,every=paceSmooth?LEARN_FAST:LEARN;
    this.gaps[this.count%capLen]=gap;this.count++;
    if(this.count%every===0)this.learn();
   }
  }
  this.before=time;
 }
 // The shortest gap that comes again and again is one refresh (the mean of all that are about as long: each is reported a little early or late).
 // A frame that takes long hides some refreshes: then what is found is the shortest there was, and that is all that is needed to draw at every one.
 learn(){
  const capLen=paceSmooth?SEEN_FAST:SEEN,odd=paceSmooth?ODD_FAST:ODD;
  const n=Math.min(this.count,capLen),order=this.order;order.fill(Infinity);for(let i=0;i<n;i++)order[i]=this.gaps[i];order.sort();
  const least=order[Math.min(n-1,odd)];
  if(paceSmooth){
   const start=Math.min(n-1,odd);let alike=start;while(alike<n&&order[alike]<=1.35*least)alike++;
   const gap=order[start+((alike-start)>>1)],rate=1000/gap;let best=0,off=.06;
   for(let i=0;i<RATES.length;i++){const d=Math.abs(rate/RATES[i]-1);if(d<off){off=d;best=RATES[i];}}
   this.period=best>0?1000/best:gap;return;
  }
  let sum=0,alike=0;while(alike<n&&order[alike]<=1.4*least)sum+=order[alike++];
  const gap=sum/alike,rate=1000/gap;let best=0,off=.06;
  for(let i=0;i<RATES.length;i++){const d=Math.abs(rate/RATES[i]-1);if(d<off){off=d;best=RATES[i];}}
  this.period=best>0?1000/best:gap;
 }
 // Refreshes from one picture to the next. `owed` is what the pictures before have left over of a refresh (less than one half).
 step(cap){
  const exact=1000/(cap*this.period);if(cap!==this.cap){this.cap=cap;this.owed=0;}
  this.exact=exact;const whole=Math.max(1,Math.round(exact));this.spread=exact>1&&Math.abs(exact/whole-1)>FITS;
  return this.spread?Math.max(1,Math.round(exact+this.owed)):whole;
 }
 due(time,cap){
  if(cap<=0)return false; // as the engine: nothing at all
  if(this.last===null||!(cap>0))return true;
  const since=time-this.last,p=this.period;
  if(since>250||since<0)return true;
  if(p>0)return since>=((this.hasty?1:this.step(cap))-EARLY)*p;
  // A screen not known yet: added up, as the engine does.
  const length=1000/cap,have=this.credit+since;
  if(have+.5<length)return false;
  this.credit=Math.min(have-length,length);if(this.credit<.5)this.credit=0;return true;
 }
 // What is left over goes on to the next picture; a picture that came late or was hurried begins anew.
 drew(time,cap){
  if(this.last!==null&&this.period>0&&cap>0){
   const planned=this.step(cap),took=Math.round((time-this.last)/this.period);
   this.owed=this.spread&&took===planned?this.exact+this.owed-planned:0;
  }
  this.last=time;this.hasty=false;this.drawn++;
 }
 // Milliseconds from `now` in which no refresh can be due. A talk at 30 pictures a second on a screen of 120 was woken for three refreshes it only waved
 // through. Browsers let timers come up to 8 ms late, so one whole refresh and a half is kept back.
 sleep(now,cap){
  if(this.last===null||this.hasty||!(cap>0)||!(this.period>0))return 0;
  const steps=this.step(cap);
  // Never use setTimeout for short 1-2 refresh skips (<=25ms): OS/Android timer wake jitter (+8-16ms) overshoots the target vsync while blinding saw() to 120Hz ticks.
  if(paceSmooth&&(steps<=2||steps===3&&this.period<12))return 0;
  const wait=this.last+(steps-1)*this.period-8-now;return wait>=4?wait:0;
 }
 // The work of one picture. Once a second the sum becomes `load`.
 worked(time,ms,cap){
  if(this.since===null){this.since=time;return;}
  this.spent+=ms;this.pictures++;const span=time-this.since;if(span<1000)return;
  // A page that was late from the first picture on takes that for a slow screen: no refresh counts for longer than 21 ms, there is no screen under 47 a second.
  const mean=span/this.pictures,length=Math.max(cap>0?1000/cap:0,Math.min(this.period,21)),late=length>0?mean/length:0,work=length>0?this.spent/this.pictures/length:0;
  this.load=span>1500?work:late>1.08?Math.max(late,work):work;
  this.since=time;this.spent=0;this.pictures=0;
 }
 hurry(){this.hasty=true;}
 rest(){this.last=null;this.before=null;this.credit=0;this.owed=0;this.slowLight=0;this.since=null;this.spent=0;this.pictures=0;}
 get hz(){return this.period>0?Math.round(1000/this.period):null;}
}

export function installFramePace(engine,{view=globalThis,now=()=>view.performance?.now?.()??Date.now()}={}){
 if(!fastOn('pace')||!engine||typeof view?.requestAnimationFrame!=='function'||typeof engine._isOverFrameTime!=='function'||engine.customAnimationFrameRequester)return null;
 const pace=new FramePace();let wanted=null,asked=0,number=0,timer=null;
 const ask=()=>{asked=view.requestAnimationFrame(refresh);};
 // How long it slept says nothing about the screen.
 const wake=()=>{timer=null;pace.before=null;if(wanted!==null&&asked===0)ask();};
 const stay=()=>{if(timer!==null){view.clearTimeout(timer);timer=null;}};
 function refresh(time){
  asked=0;if(wanted===null)return;
  if(!(time>0))time=now();
  pace.saw(time);if(pace.look!==null)pace.look();
  if(!pace.due(time,engine.maxFPS)){pace.passed++;pace.light=true;ask();return;}
  const cap=engine.maxFPS,draw=wanted;pace.drew(time,cap);wanted=null;const from=now();draw(time);const spent=now()-from;pace.light=spent<LIGHT;pace.worked(time,spent,cap);
 }
 engine.customAnimationFrameRequester={
  requestAnimationFrame(draw){
   wanted=draw;
   if(asked===0&&timer===null){const wait=typeof view.setTimeout==='function'?pace.sleep(now(),engine.maxFPS):0;if(wait>0)timer=view.setTimeout(wake,wait);else ask();}
   return ++number;
  },
  // The loop stands still (a menu, another tab): the next picture is due at once, and the pause teaches nothing about the screen.
  cancelAnimationFrame(){wanted=null;stay();if(asked!==0){view.cancelAnimationFrame(asked);asked=0;}pace.rest();},
  pace,
 };
 engine._isOverFrameTime=()=>false;
 pace.hurry=()=>{pace.hasty=true;if(timer!==null){stay();wake();}};
 pace.dispose=()=>{stay();if(asked!==0)view.cancelAnimationFrame(asked);asked=0;wanted=null;delete engine._isOverFrameTime;engine.customAnimationFrameRequester=null;};
 return pace;
}
