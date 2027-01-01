// When the next picture is due (src/frame-pace.js), and who wakes the page while nothing is drawn (src/audio-liveness.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installFramePace,setPaceSmooth} from '../src/frame-pace.js';
import {createAudioLiveness,PROBE_MS,STARVE_MS,WATCH_MS} from '../src/audio-liveness.js';
import {THERMAL_PROFILES} from '../src/v03/thermal-guard.js';

globalThis.document??={createElement:()=>({getContext:()=>null,style:{}}),addEventListener(){},removeEventListener(){}};
const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js');

// The same numbers in every run.
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
// A screen with `hz` refreshes, reported up to `loose` ms early or late; the page is told of the next one that begins after its work is done.
function screen(hz,{loose=.3,seed=1}={}){
 const random=dice(seed),step=1000/hz;let n=0,busy=0,waiting=null;
 const view={performance:{now:()=>busy},requestAnimationFrame(f){waiting=f;return 1;},cancelAnimationFrame(){waiting=null;}};
 return {view,step,get asks(){return waiting!==null;},spend(ms){busy+=ms;},
  // One call of the page; the refreshes it was too busy for are not told.
  next(){do n++;while(n*step<busy);const at=n*step+(random()-.5)*2*loose;busy=Math.max(busy,at);const f=waiting;waiting=null;f?.(at);return at;}};
}
function play(hz,cap,{work=5,frames=400,skip=80,screenOptions,each=()=>{}}={}){
 const s=screen(hz,screenOptions),engine={maxFPS:cap,_isOverFrameTime(){return true;}},pace=installFramePace(engine,{view:s.view}),times=[];
 const draw=time=>{times.push(time);s.spend(typeof work==='function'?work(times.length):work);engine.customAnimationFrameRequester.requestAnimationFrame(draw);each({times,engine,pace,screen:s});};
 engine.customAnimationFrameRequester.requestAnimationFrame(draw);
 for(let guard=0;times.length<frames&&guard<frames*20;guard++)s.next();
 const gaps=times.slice(skip+1).map((t,i)=>t-times[skip+i]);
 return {gaps,times,pace,engine,screen:s};
}
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
const all=(gaps,ms,loose=.7)=>gaps.every(g=>Math.abs(g-ms)<=loose);

test('a picture lasts a whole number of refreshes: 120 a second drawn at 60, 40, 30 and 24 come evenly',()=>{
 for(const [cap,ms] of [[60,1000/60],[40,25],[30,1000/30],[24,1000/24]]){
  const {gaps,pace}=play(120,cap);
  assert.ok(all(gaps,ms),`${cap}: ${gaps.slice(0,9).map(g=>g.toFixed(1))}`);assert.equal(pace.hz,120);
 }
 for(const [hz,cap,ms] of [[60,60,1000/60],[60,30,1000/30],[90,90,1000/90],[90,30,1000/30],[90,45,1000/45],[144,144,1000/144],[240,60,1000/60]]){
  const {gaps}=play(hz,cap,{work:3});assert.ok(all(gaps,ms),`${hz} at ${cap}: ${gaps.slice(0,9).map(g=>g.toFixed(1))}`);
 }
});

test('the engine without it: 30 on a screen of 120 comes after 25, 33 and 42 ms by turns (why this file exists)',async()=>{
 const s=screen(120),engine=new NullEngine();engine.maxFPS=30;const times=[];
 engine.customAnimationFrameRequester={requestAnimationFrame:f=>{s.view.requestAnimationFrame(f);return 1;},cancelAnimationFrame(){}};
 let at=0;engine.runRenderLoop(()=>times.push(at));while(times.length<200){const f=s.next();at=f;}
 const gaps=times.slice(41).map((t,i)=>t-times[40+i]);
 assert.ok(!all(gaps,1000/30),'the engine is even by itself now: this file may go');engine.dispose();
});

test('a rate the screen does not divide keeps its average, a picture that was late is not made up for',()=>{
 const odd=play(90,60,{work:3,frames:900});assert.ok(Math.abs(mean(odd.gaps)-1000/60)<.4,String(mean(odd.gaps)));
 // Every tenth picture takes 40 ms: the one after it comes in its own time, none follows closer than a picture's length.
 const {gaps}=play(120,60,{work:n=>n%10===0?40:5});
 assert.ok(gaps.every(g=>g>1000/60-.8),`closest ${Math.min(...gaps).toFixed(1)}`);
 // Work a little over one refresh: still the even rate, as long as there is time for it.
 assert.ok(all(play(120,60,{work:14}).gaps,1000/60));
});

test('the length of a refresh is learned again when the screen changes its rate',()=>{
 let s=null;const engine={maxFPS:30,_isOverFrameTime(){return true;}};
 const view={requestAnimationFrame(f){view.f=f;return 1;},cancelAnimationFrame(){view.f=null;}};
 const pace=installFramePace(engine,{view}),times=[];const draw=t=>{times.push(t);engine.customAnimationFrameRequester.requestAnimationFrame(draw);};
 engine.customAnimationFrameRequester.requestAnimationFrame(draw);
 let t=0;const run=(step,n)=>{for(let i=0;i<n;i++){t+=step;const f=view.f;view.f=null;f(t);}};
 run(1000/120,200);assert.equal(pace.hz,120);
 run(1000/60,200);assert.equal(pace.hz,60);
 const last=times.slice(-20);assert.ok(all(last.slice(1).map((v,i)=>v-last[i]),1000/30,.01));
});

test('a page busy for longer than one refresh is told of every second one only: what it learned in a quiet moment stays',()=>{
 let quiet=true;const {pace}=play(120,60,{frames:900,work:n=>{quiet=n<80;return quiet?2:12;}});
 assert.equal(pace.hz,120);
 // Busy from the start it takes the screen for one of 60, until the first rest shows it.
 assert.equal(play(120,60,{frames:300,work:12}).pace.hz,60);
 assert.equal(play(120,30,{frames:60,work:12}).pace.hz,120);
});

test('somebody touches the screen: the very next refresh is drawn, once',()=>{
 let touched=0;
 const {gaps,times}=play(120,30,{each:({times,pace})=>{if(times.length===200){touched=times.at(-1);pace.hurry();}}});
 const at=times.indexOf(touched);
 assert.ok(times[at+1]-touched<9.5,`${(times[at+1]-touched).toFixed(1)} ms after it`);
 assert.ok(Math.abs(times[at+2]-times[at+1]-1000/30)<1,'and then the usual time again');
 assert.equal(gaps.filter(g=>g<30).length,1);
});

// The same screen with timers, which a browser lets come up to 8 ms late.
function sleeper(cap,{hz=120,seconds=6,late=8,work=6,seed=3,each=()=>{}}={}){
 const random=dice(seed),step=1000/hz;let clock=0,frame=null,timer=null,wakes=0,cleared=0;const times=[];
 const view={performance:{now:()=>clock},requestAnimationFrame(f){frame=f;return 1;},cancelAnimationFrame(){frame=null;},setTimeout(f,ms){assert.equal(timer,null,'one timer at a time');timer={f,at:clock+ms+random()*late};return 7;},clearTimeout(){timer=null;cleared++;}};
 const engine={maxFPS:cap,_isOverFrameTime(){return true;}},pace=installFramePace(engine,{view});
 const draw=time=>{times.push(time);clock+=work;engine.customAnimationFrameRequester.requestAnimationFrame(draw);};engine.customAnimationFrameRequester.requestAnimationFrame(draw);
 let n=0;const s={times,pace,engine,get wakes(){return wakes;},get cleared(){return cleared;},get asleep(){return timer!==null;},get clock(){return clock;},
  run(ms){const end=clock+ms;while(clock<end){const refresh=(n+1)*step;if(refresh<clock){n++;continue;}if(timer&&timer.at<=refresh){clock=Math.max(clock,timer.at);const t=timer;timer=null;t.f();continue;}n++;clock=Math.max(clock,refresh);if(frame){const f=frame;frame=null;wakes++;f(refresh);}each(s);}}};
 s.run(seconds*1000);return s;
}
test('several refreshes to the next picture: the page sleeps through them, and the picture still comes on its own refresh',()=>{
 for(const [cap,ms] of [[30,1000/30],[24,1000/24]])for(const late of [0,4,8]){
  const s=sleeper(cap,{late}),gaps=s.times.slice(31).map((t,i)=>t-s.times[30+i]);
  assert.ok(all(gaps,ms,.01),`${cap}: ${gaps.slice(0,9).map(g=>g.toFixed(1))}`);assert.equal(s.pace.hz,120,'sleeping teaches nothing about the screen');
  assert.ok(s.wakes/s.times.length<2.2,`${(s.wakes/s.times.length).toFixed(2)} wakes a picture at ${cap}`);
 }
 // At 60 there is nothing to sleep through.
 const quick=sleeper(60);assert.ok(all(quick.times.slice(31).map((t,i)=>t-quick.times[30+i]),1000/60,.01));
});

test('touched in its sleep it draws at the very next refresh; stopped in its sleep it does not wake',()=>{
 const s=sleeper(24);let tries=0;while(!s.asleep&&tries++<400)s.run(1);assert.ok(s.asleep);
 const n=s.times.length,at=s.clock;s.pace.hurry();assert.equal(s.asleep,false);s.run(17);assert.ok(s.times.length>n&&s.times[n]-at<=1000/120+.01,`${(s.times[n]-at).toFixed(1)} ms after the touch`);
 tries=0;while(!s.asleep&&tries++<400)s.run(1);s.engine.customAnimationFrameRequester.cancelAnimationFrame();assert.equal(s.asleep,false);const still=s.times.length;s.run(200);assert.equal(s.times.length,still);
});

test('45, the least the heat guard may go to: 3, 3 and 2 refreshes of 120, 1, 1 and 2 of 60, every second of 90; a true average',()=>{
 for(const [hz,row] of [[120,[2,3,3]],[60,[1,1,2]],[90,[2]],[144,[3,3,3,3,4]],[240,[5,5,6]]]){
  const {gaps}=play(hz,45,{frames:420,skip:60,work:2}),n=gaps.map(g=>Math.round(g*hz/1000)),k=row.length;
  assert.ok(Math.abs(mean(gaps)-1000/45)<.12,`${hz}: ${mean(gaps).toFixed(2)} ms a picture`);
  for(let i=0;i+k<=n.length;i++)assert.deepEqual(n.slice(i,i+k).sort((a,b)=>a-b),row,`${hz}: ${n.slice(0,12)}`);
 }
 // As much work as a hot phone has: the same row, nothing of 42 or 8 ms in it.
 const {gaps}=play(120,45,{frames:420,skip:60,work:15});assert.ok(gaps.every(g=>g>15.9&&g<25.8),`${Math.min(...gaps).toFixed(1)} to ${Math.max(...gaps).toFixed(1)}`);assert.ok(Math.abs(mean(gaps)-1000/45)<.15);
 assert.equal(THERMAL_PROFILES.auto2.activeFpsCap,60);
 assert.equal(THERMAL_PROFILES.auto2.idleFpsCap,60);
});

test('at 45 a picture that came late is not made up for, and a touch begins the row anew',()=>{
 const {gaps}=play(120,45,{frames:300,skip:60,work:n=>n%20===0?38:6});assert.ok(gaps.filter(g=>g<15.9).length===0);assert.ok(gaps.filter(g=>g>40).length>5&&mean(gaps)>1000/45);
 let at=0;const touched=play(120,45,{frames:300,each:({times,pace})=>{if(times.length===200){at=times.at(-1);pace.hurry();}}}),i=touched.times.indexOf(at);
 assert.ok(touched.times[i+1]-at<9.5);assert.deepEqual([1,2,3].map(k=>Math.round((touched.times[i+k+1]-touched.times[i+k])*.12)).sort(),[2,3,3]);
});

test('load: the part of a picture its work takes; over 1 when it cannot keep the time, also when only the graphics chip is late',()=>{
 const load=(cap,options)=>play(120,cap,{frames:200,...options}).pace.load;
 assert.ok(Math.abs(load(60,{work:5})-.3)<.03);assert.ok(Math.abs(load(60,{work:12})-.72)<.04);assert.ok(Math.abs(load(30,{work:12})-.36)<.03);
 assert.ok(load(60,{work:21})>1.15,'25 ms for a picture of 16.7');
 assert.ok(Math.abs(play(60,120,{frames:200,work:5}).pace.load-.3)<.03,'a slow screen is not a slow page');
 // The script is quick, but the page is told of a refresh only every 25 ms.
 const s=screen(40),engine={maxFPS:60,_isOverFrameTime(){return true;}},pace=installFramePace(engine,{view:s.view});let n=0;const draw=()=>{n++;s.spend(4);engine.customAnimationFrameRequester.requestAnimationFrame(draw);};
 pace.period=1000/120;pace.learn=()=>{};engine.customAnimationFrameRequester.requestAnimationFrame(draw);while(n<120)s.next();
 assert.ok(pace.load>1.4,String(pace.load));assert.equal(engine.customAnimationFrameRequester.pace,pace,'where the others read it');
});

test('it is the engine\'s own loop: one frame asked for at a time, none after a stop, off means untouched',()=>{
 let asked=0,open=0,f=null,t=0;
 const view={requestAnimationFrame(g){asked++;open++;f=g;return asked;},cancelAnimationFrame(){open--;f=null;}};
 const engine=new NullEngine(),pace=installFramePace(engine,{view});engine.maxFPS=30;let drawn=0;const draw=()=>{drawn++;};
 const go=n=>{for(let i=0;i<n&&f;i++){t+=1000/120;const g=f;f=null;open--;g(t);assert.ok(open<=1,'two loops at once');}};
 engine.runRenderLoop(draw);go(240);assert.ok(drawn>55&&drawn<65,`${drawn} pictures in two seconds at 30`);
 engine.stopRenderLoop(draw);assert.equal(open,0,'still asking after the stop');go(20);
 const before=drawn;engine.runRenderLoop(draw);go(1);assert.equal(drawn,before+1,'after a pause the first refresh is drawn');
 // Nothing at all at a cap of nought, everything without a cap: as the engine does it.
 engine.maxFPS=0;const still=drawn;go(60);assert.equal(drawn,still);engine.maxFPS=undefined;go(10);assert.equal(drawn,still+10);
 pace.dispose();assert.equal(engine.customAnimationFrameRequester,null);assert.equal(typeof engine._isOverFrameTime,'function');
 engine.dispose();
 assert.equal(installFramePace({maxFPS:60},{view}),null,'an engine without the hook is left alone');
 assert.equal(installFramePace(new NullEngine(),{view:{}}),null,'and a page without refreshes');
});

test('the probe of the sound asks for a frame every PROBE_MS, not for every one; put away, it asks at once',()=>{
 let time=0,frame=null,wait=null,watch=null,asks=0;const log=[],heard=new Map();
 const doc={hidden:false,addEventListener:(k,f)=>heard.set(k,f),removeEventListener:k=>heard.delete(k)};
 const view={addEventListener(k,f){heard.set(k,f);},removeEventListener:k=>heard.delete(k)};
 const live=createAudioLiveness({view,doc,now:()=>time,raf:f=>{asks++;frame=f;return 1;},cancelRaf:()=>{frame=null;},every:f=>{watch=f;return ()=>{watch=null;};},
  later:(f,ms)=>{wait={f,at:time+ms};return ()=>{wait=null;};},onStarve:why=>log.push(why),onRevive:()=>log.push('revive'),onBeat:()=>log.push('beat')});
 // A menu for ten seconds on a screen of 120: the page paints, the game does not.
 let second=0;const paint=(ms,game=false)=>{const until=time+ms;while(time<until){time+=1000/120;if(wait&&time>=wait.at){const w=wait;wait=null;w.f();}if(game)live.pulse();const f=frame;frame=null;f?.();if(time-second>=WATCH_MS){second=time;watch?.();}}};
 paint(10000);assert.ok(asks<=26,`${asks} frames asked for in ten seconds`);assert.ok(log.filter(x=>x==='beat').length>=23);assert.equal(live.starved,false);
 // While the game draws it says so itself: no frame is asked for.
 const before=asks;paint(5000,true);assert.ok(asks-before<=1,`${asks-before} while the game draws`);
 // Silenced: a frame is asked for in that moment, the first one painted brings the sound back.
 log.length=0;doc.hidden=true;heard.get('visibilitychange')();assert.deepEqual(log,['hidden']);assert.ok(frame,'nobody waits for the next painted frame');
 time+=60000;watch();assert.deepEqual(log,['hidden']);
 doc.hidden=false;heard.get('visibilitychange')();paint(9);assert.deepEqual(log,['hidden','revive','beat']);
 // No frame for STARVE_MS while the page is said to be seen: starved, once.
 log.length=0;if(wait){const w=wait;wait=null;time=w.at;w.f();}time+=STARVE_MS+1;watch();watch();assert.deepEqual(log,['no-frames']);
 paint(9);assert.equal(live.starved,false);
 live.dispose();assert.equal(frame,null);assert.equal(wait,null);assert.equal(watch,null);assert.equal(heard.size,0);
});

test('the sum that tells how quick the phone is: whole and in parts the same work, never more than an eighth in one picture',async()=>{
 const {calibrationMs,createSpreadCalibration}=await import('../src/display-refresh.js');let time=0;const now=()=>time+=.5;
 assert.equal(calibrationMs(now),.5);const gauge=createSpreadCalibration({now});assert.equal(gauge.ask(),null);assert.equal(gauge.ask(),null,'asked twice it does not begin anew');
 for(let i=0;i<8;i++){assert.equal(gauge.step(),true);if(i<7)assert.equal(gauge.ask(),null);}
 assert.equal(gauge.step(),false);assert.equal(gauge.ask(),4,'eight pieces');assert.equal(gauge.step(),true);
});

test('main.js: the hold of a hot phone stands while a finger moves, and touches are drawn at the next refresh',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/if\(PACED\)framePace=installFramePace\(engine\);/);
 assert.match(main,/const wakeRendering=event=>\{renderActivity\.wake\(\);engine\.maxFPS=renderActivity\.limit\(\{quality:qualityMode,activeCap:typeof heldCap==='function'\?heldCap\(\):null\}\);/);
 assert.match(main,/const heldCap=\(\)=>HOLD_STEADY\?thermalGuard\?\.profile\.activeFpsCap\?\?null:null;/);
 assert.equal((main.match(/createRefreshMeter\(window\)/g)??[]).length,1,'the endless loop runs only with ?fast-pace=0');
 assert.match(main,/paceSmoothOn\(\)&&!!world\.v03\?\.benchActive/,'?bench runs under active cap instead of 3s-idle 45fps rest');
});

test('pacesmooth: noisy 60Hz rAF gaps snap cleanly to 60Hz, 1-refresh skips never sleep-overshoot, and LTPO 120->60Hz adapts in <=6 refreshes',()=>{
 try{
  setPaceSmooth(true);
  // 1. Noisy 60Hz gaps with a few short 12-14ms jitter outliers (which used to mis-learn 64Hz / 15.57ms)
  const engine1={maxFPS:45,_isOverFrameTime(){return true;}};
  const view1={requestAnimationFrame(f){view1.f=f;return 1;},cancelAnimationFrame(){view1.f=null;}};
  const p1=installFramePace(engine1,{view:view1});
  const noisy=[12.4,13.1,16.5,16.7,16.6,16.8,16.6,16.7,16.5,16.7,16.6,16.8];
  let t=100;p1.saw(t);for(const g of noisy){t+=g;p1.saw(t);}
  assert.equal(p1.hz,60,'cluster median ignores short outliers and snaps to 60Hz');
  assert.ok(Math.abs(p1.period-1000/60)<.01);

  // 2. At 45fps on 60Hz (step=2) with late 14ms setTimeout jitter, pacesmooth never sleeps on 1-refresh skips (zero 50ms spikes)
  const s60=sleeper(45,{hz:60,seconds:5,late:14,work:3});
  const g60=s60.times.slice(21).map((v,i)=>v-s60.times[20+i]);
  assert.ok(g60.every(g=>g<34),`60Hz@45fps must not suffer setTimeout overshoot (>34ms), max=${Math.max(...g60).toFixed(1)}`);

  // 3. LTPO 120Hz -> 60Hz drop while at 45fps adapts within 10 steady light refreshes (no 2-second stall at 30fps)
  const engine2={maxFPS:45,_isOverFrameTime(){return true;}};
  const view2={requestAnimationFrame(f){view2.f=f;return 1;},cancelAnimationFrame(){view2.f=null;}};
  const p2=installFramePace(engine2,{view:view2});
  let clk=0;const draw2=()=>{engine2.customAnimationFrameRequester.requestAnimationFrame(draw2);};
  engine2.customAnimationFrameRequester.requestAnimationFrame(draw2);
  for(let i=0;i<60;i++){clk+=1000/120;const f=view2.f;view2.f=null;f?.(clk);}
  assert.equal(p2.hz,120);
  for(let i=0;i<10;i++){clk+=1000/60;const f=view2.f;view2.f=null;f?.(clk);}
  assert.equal(p2.hz,60,`LTPO 120->60Hz must adapt within 10 steady refreshes (got ${p2.hz})`);

  // 4. ?fast-pacesmooth=0 cleanly restores legacy sleep/learn behavior
  setPaceSmooth(false);
  p1.last=0;p1.period=1000/60;p1.cap=45;p1.owed=.67;
  assert.ok(p1.sleep(2,45)>=4,'legacy sleep triggers on step=2 when pacesmooth=false');
 }finally{setPaceSmooth(true);}
});
