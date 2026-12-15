import test from 'node:test';
import assert from 'node:assert/strict';
import {AdaptivePerformance,ADAPTIVE_LEVELS,ADAPTIVE_NORMAL_LAST,resumeAdaptiveLevel} from '../src/adaptive-performance.js';

const run=(guard,ms,seconds,options)=>{let changed=null;for(let t=0;t<seconds*1000;t+=ms){const r=guard.sample(ms,options);if(r)changed=r;}return changed;};

test('slow frames step the quality down one level per window, never past the last normal level',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock});
 assert.equal(run(guard,16.7,6),null,'a steady 60 fps changes nothing');
 assert.equal(run(guard,22,2.1)?.actorShadowRange,ADAPTIVE_LEVELS[1].actorShadowRange);
 assert.equal(ADAPTIVE_LEVELS[0].shadowRefresh,1,'steady 60 fps keeps every-frame shadows');
 assert.equal(ADAPTIVE_LEVELS[1].shadowRefresh,2,'first step halves shadow map work before prolonged low-fps stall');
 run(guard,22,30);assert.equal(guard.level,ADAPTIVE_NORMAL_LAST,'ordinary misses (45 fps) stop at the last normal level');
 assert.equal(guard.settings.shadows,true,'ordinary misses never switch shadows off');assert.equal(guard.settings.rangeScale,1);
 // The plains view is the very last thing given up, and only partly.
 assert.ok(ADAPTIVE_LEVELS.slice(0,3).every(level=>level.viewCap===null));assert.equal(guard.settings.viewCap,1.6);assert.ok(ADAPTIVE_LEVELS.slice(0,ADAPTIVE_NORMAL_LAST+1).every(level=>level.shadows&&!level.emergency));
 assert.ok(ADAPTIVE_LEVELS.every(level=>level.scale===1),'the render resolution is never traded (outlines must stay crisp)');
});

test('a long calm stretch steps back up; a quick relapse pins the floor',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock});
 run(guard,22,4.2);assert.equal(guard.level,2);guard.floor=0;
 for(let i=0;i<12;i++){run(guard,16.7,2);clock+=2000;}
 assert.equal(guard.level,1,'stepped up after 20 s calm');
 run(guard,22,2.1);assert.equal(guard.level,2,'relapsed');assert.equal(guard.floor,2);
 for(let i=0;i<30;i++){run(guard,16.7,2);clock+=2000;}
 assert.equal(guard.level,2,'the floor holds');
});

test('pauses, loading and disabled guards are ignored',()=>{
 assert.equal(new AdaptivePerformance({level:2}).settings,ADAPTIVE_LEVELS[2]);assert.equal(new AdaptivePerformance({level:99}).level,ADAPTIVE_LEVELS.length-1);
 const off=new AdaptivePerformance({enabled:false});assert.equal(run(off,40,5),null);
 const guard=new AdaptivePerformance();assert.equal(run(guard,40,5,{active:false}),null);assert.equal(run(guard,400,5),null);
 assert.equal(run(guard,34,2.1,{targetMs:1000/30}),null,'a 30 fps cap is met at 34 ms');
});

test('a session resumes one level lighter than where the last one ended, never on a slowdown level',()=>{
 assert.equal(resumeAdaptiveLevel(null),0);assert.equal(resumeAdaptiveLevel('x'),0);assert.equal(resumeAdaptiveLevel(0),0);assert.equal(resumeAdaptiveLevel(1),0);
 assert.equal(resumeAdaptiveLevel(4),3,'the S23 record started (and stayed) on 4');
 assert.equal(resumeAdaptiveLevel(ADAPTIVE_LEVELS.length-1),ADAPTIVE_NORMAL_LAST-1);assert.equal(resumeAdaptiveLevel(99),ADAPTIVE_NORMAL_LAST-1);
});

test('late frames that the next frame makes up for are jitter, not misses',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock,level:2});
 // 60 fps with a 21+12 ms pair every ten frames: 10 % of frames over 20 ms.
 const pattern=[16.7,16.7,16.7,16.7,16.7,16.7,16.7,16.7,21,12.4];
 for(let i=0;i<1300;i++){clock+=pattern[i%10];guard.sample(pattern[i%10]);}
 assert.equal(guard.level,1,'stepped up after 20 s');assert.ok(guard.inspect().windows.forgiven>100);
 // A real miss (33 ms, the next frame on time) still counts.
 const misses=new AdaptivePerformance({now:()=>clock,level:2});const real=[16.7,16.7,16.7,16.7,16.7,16.7,16.7,16.7,16.7,28];
 for(let i=0;i<1300;i++){clock+=real[i%10];misses.sample(real[i%10]);}
 assert.equal(misses.level,2,'a 28 ms frame in ten (56 fps) still holds the level');
});

test('a sustained slowdown reaches the extra levels; ordinary misses do not; recovery climbs back',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock,level:ADAPTIVE_NORMAL_LAST});
 for(let i=0;i<30;i++){run(guard,22,2);clock+=2000;}
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST,'45 fps stays on the last normal level');
 for(let i=0;i<4;i++){run(guard,30,2);clock+=2000;}
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST,'8 s at 33 fps is not yet sustained');
 run(guard,30,2.2);clock+=2200;assert.equal(guard.level,ADAPTIVE_NORMAL_LAST+1);
 assert.equal(guard.settings.forceActorShadowRange,true);assert.equal(guard.settings.viewCap,1.4);assert.equal(guard.settings.shadows,true);assert.equal(guard.settings.msaaSamples,2,'sustained thermal emergency halves MSAA');
 for(let i=0;i<6;i++){run(guard,30,2);clock+=2000;}
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST+2);assert.equal(guard.settings.shadows,false,'the deepest thermal level drops 9-tap PCF + shadow FBO passes');
 assert.equal(guard.settings.contactShadows,true,'the deepest thermal level switches to 1-draw-call ThinInstance contact shadows');
 assert.equal(guard.settings.msaaSamples,2);
 assert.ok(ADAPTIVE_LEVELS.slice(0,ADAPTIVE_NORMAL_LAST+1).every(level=>level.shadows===true&&level.msaaSamples===4),'normal levels keep full real-time shadows and 4x MSAA');
 for(let i=0;i<12;i++){run(guard,18,2);clock+=2000;}
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST+1,'55 fps for 20 s leaves the last level');
 const history=guard.inspect().history;assert.ok(history.length>=3&&history.length<=20);
 assert.deepEqual(Object.keys(history[0]).sort(),['atMs','averageMs','floor','forgiven','from','reason','slowShare','targetMs','to']);
 assert.equal(history.at(-1).reason,'recovered');assert.equal(history.find(h=>h.to===ADAPTIVE_NORMAL_LAST+1).reason,'severe');
 for(let i=0;i<40;i++){run(guard,30,2);clock+=2000;run(guard,16.7,22);clock+=22000;}
 assert.equal(guard.inspect().history.length,20,'the history keeps the last 20 changes');
});

// ---- a display that gives a frame every second refresh (iPhone record 2026-11-29) ----
test('a 30 Hz cadence that no quality level moves, with work that fits a 60 Hz slot, is a display cap: the picture comes back and 30 becomes the target',async()=>{
 const {DISPLAY_CAP_SLOTS}=await import('../src/adaptive-performance.js');
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock});
 // The record's cadence: mostly 33-34 ms, now and then 30, 42 or 50; frame work about 10 ms.
 const cadence=[33,34,33,33,34,33,42,33,34,33,33,30,33,34,33,33,34,33,33,34,33,50,33,34,33];let at=0;
 const play=(seconds,work=10)=>{let changed=0;for(let t=0;t<seconds*1000;){const ms=cadence[at++%cadence.length];t+=ms;clock+=ms;if(guard.sample(ms,{workMs:work}))changed++;}return changed;};
 play(8.6);assert.equal(guard.level,ADAPTIVE_NORMAL_LAST,'it first tries the normal levels, as for any miss');assert.equal(guard.inspect().displayCapSlots,1);
 play(2.2);assert.equal(guard.level,0,'pinned all the way down: the level it started from is back');
 const report=guard.inspect();assert.equal(report.displayCapSlots,DISPLAY_CAP_SLOTS);assert.equal(report.history.at(-1).reason,'display-cap');assert.equal(report.history.at(-1).to,0);assert.equal(report.history.at(-1).targetMs,33.33);assert.equal(report.windows.displayCap,1);
 assert.equal(report.shadows,true);assert.equal(report.emergency,undefined);
 assert.equal(play(120),0,'two minutes at 30 Hz: nothing is given up again');assert.equal(guard.level,0);assert.ok(guard.history.every(entry=>entry.to<=ADAPTIVE_NORMAL_LAST),'the sustained-slowdown levels were never entered');
 // Under the cap a scene that really is too heavy (the village: work 34 ms, frames 50-66 ms) still steps down.
 const heavy=()=>{for(let t=0;t<2100;t+=55){clock+=55;guard.sample(55,{workMs:34});}};heavy();heavy();assert.ok(guard.level>=1,'(the first window still held frames from before)');assert.equal(guard.history.at(-1).reason,'average');assert.equal(guard.history.at(-1).targetMs,33.33);
 for(let i=0;i<12;i++)heavy();assert.ok(guard.level>ADAPTIVE_NORMAL_LAST,'and a sustained one reaches the slowdown levels, measured against 30');
 // Frames arrive at 60 Hz again: the cap is gone and 60 is the target once more.
 for(let t=0;t<4500;t+=16.7){clock+=16.7;guard.sample(16.7,{workMs:6});}
 assert.equal(guard.inspect().displayCapSlots,1);
 for(let t=0;t<4500;t+=22){clock+=22;guard.sample(22,{workMs:6});}assert.equal(guard.lastWindow.verdict,'down','45 fps is a miss again');
});

test('a 30 fps cadence held by the game\'s own work is not a display cap; without work times nothing changes',()=>{
 // S23, 2026-11-27: frame work 19 ms while the device slowed. The slowdown levels cut that work and must still be reached.
 let clock=0;const busy=new AdaptivePerformance({now:()=>clock});
 for(let t=0;t<40000;t+=33.3){clock+=33.3;busy.sample(33.3,{workMs:19});}
 assert.equal(busy.inspect().displayCapSlots,1);assert.ok(busy.level>ADAPTIVE_NORMAL_LAST);assert.equal(busy.inspect().windows.displayCap,0);
 const blind=new AdaptivePerformance({now:()=>clock});
 for(let t=0;t<40000;t+=33.3){clock+=33.3;blind.sample(33.3);}
 assert.equal(blind.inspect().displayCapSlots,1);assert.ok(blind.level>ADAPTIVE_NORMAL_LAST,'as before this change');
 // A device that alternates one and two slots (really missing frames) is not pinned.
 const mixed=new AdaptivePerformance({now:()=>clock});
 for(let t=0,i=0;t<40000;i++){const ms=i%2?33.3:16.7;t+=ms;clock+=ms;mixed.sample(ms,{workMs:9});}
 assert.equal(mixed.inspect().displayCapSlots,1);assert.equal(mixed.level,ADAPTIVE_NORMAL_LAST);
 // Pinned, but quality did move it (60 Hz from level 2 on): no cap, it stays where it helped.
 const helped=new AdaptivePerformance({now:()=>clock});
 for(let t=0;t<30000;){const ms=helped.level>=2?16.7:33.3;t+=ms;clock+=ms;helped.sample(ms,{workMs:9});}
 assert.equal(helped.inspect().displayCapSlots,1);assert.equal(helped.level,2);
});

test('the frame loop reports how long a frame\'s own work took and the game hands it to the guard',async()=>{
 const {FrameLoop}=await import('../src/frame-loop.js'),{readFileSync}=await import('node:fs');
 let time=0;const loops=[],loop=new FrameLoop({runRenderLoop:fn=>loops.push(fn),stopRenderLoop(){}},()=>{time+=7;},()=>time);
 assert.equal(loop.workMs,null);loop.setPaused(false);loops[0]();assert.equal(loop.workMs,7);time+=26;loops[0]();assert.equal(loop.workMs,7);assert.equal(loop.intervalMs,33);
 assert.match(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/targetMs:1000\/Math\.min\(engine\.maxFPS\|\|60,60\),workMs:frameLoop\.workMs\?\?undefined\}/);
});

// ---- Astra's review of 47b4cd1f (2026-11-29) ----
test('heavy work on the way down does not change which level comes back; under the cap a steady 28 fps is a miss',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock}),play=(ms,seconds,work)=>{for(let t=0;t<seconds*1000;t+=ms){clock+=ms;guard.sample(ms,{workMs:work});}};
 // 30 Hz: light work for 8 s, a model being prepared for 2 s (work 20 ms), light again.
 play(33.33,8.3,8);assert.equal(guard.level,ADAPTIVE_NORMAL_LAST);play(33.33,2.1,20);play(33.33,14,8);
 const report=guard.inspect();assert.equal(report.displayCapSlots,2);assert.equal(report.level,0,'back on the level held before the cadence fell to two slots, not the one the heavy window interrupted');
 assert.equal(report.history.at(-1).reason,'display-cap');assert.equal(report.shadows,true);
 // Restored, a GPU that only manages 28 fps (35.7 ms, every frame) steps down again; 30 Hz with the record's jitter does not.
 play(35.714,10,8);assert.ok(guard.level>=1,'28 fps under a 30 Hz target is a miss');assert.equal(guard.history.at(-1).targetMs,33.33);
 const steady=new AdaptivePerformance({now:()=>clock});for(let t=0;t<12000;t+=33.33){clock+=33.33;steady.sample(33.33,{workMs:8});}
 assert.equal(steady.level,0);const cadence=[33,34,33,33,34,33,42,33,34,33,33,30,33,34,33,33,34,33,33,34,33,50,33,34,33];
 for(let t=0,i=0;t<60000;i++){const ms=cadence[i%cadence.length];t+=ms;clock+=ms;steady.sample(ms,{workMs:8});}
 assert.equal(steady.level,0);assert.equal(steady.inspect().displayCapSlots,2);
 // A session that ran at 60 on level 2 and then met the cap comes back to level 2, not to 0.
 const later=new AdaptivePerformance({now:()=>clock,level:2});for(let t=0;t<4200;t+=16.7){clock+=16.7;later.sample(16.7,{workMs:6});}
 for(let t=0;t<12000;t+=33.33){clock+=33.33;later.sample(33.33,{workMs:8});}
 assert.equal(later.inspect().displayCapSlots,2);assert.equal(later.level,2);
});

// ---- 2026-12-09 R6 frame guard fixes (permanent Lv 6 pin on iPhone 20-min record) ----
test('emergency levels recover at 50-54 fps (18.5-19.5 ms), skipSample drops periodic drawCpu spikes without resetting the window',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock,level:ADAPTIVE_LEVELS.length-1});
 // 19 ms (~52.6 fps) is >1.1x target (18.33 ms) but <1.2x target (20 ms): must recover from Lv 6 -> Lv 5 -> Lv 4.
 for(let i=0;i<12;i++){run(guard,19,2);clock+=2000;}
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST+1,'52.6 fps leaves Lv 6 instead of getting trapped by 1.1x down branch');
 assert.equal(guard.inspect().history.at(-1).reason,'recovered');
 for(let i=0;i<12;i++){run(guard,19,2);clock+=2000;}
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST,'and leaves Lv 5 back to real-time shadows + 4x MSAA');

 // Periodic 1-per-second 32 ms drawCpu hook frames skipped via skipSample keep a healthy 60 fps session at Lv 0 and allow step-ups.
 const clean=new AdaptivePerformance({now:()=>clock,level:2});
 for(let i=0;i<1500;i++){
  const hooked=i%60===30;
  clock+=hooked?32:16.7;
  clean.sample(hooked?32:16.7,{skipSample:hooked,workMs:hooked?28:6});
 }
 assert.equal(clean.level,1,'skipSample prevents 1 Hz drawCpu spikes from resetting the 2 s window or blocking calm recovery');
});

test('no-gain emergency reduction restores Lv 4 when shadows-off fails to cut frame time by 8% while work fits a slot',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock,level:ADAPTIVE_NORMAL_LAST});
 // Varied 24-42 ms frames (outside the 28-38 ms 30 Hz pin band) with light frame work (12 ms < 16.67 ms) drive Lv 4 -> 5 -> 6.
 const pattern=[24,42,26,40,27,39];let idx=0;
 const step=(seconds,scale=1)=>{for(let t=0;t<seconds*1000;){const ms=pattern[idx++%pattern.length]*scale;t+=ms;clock+=ms;guard.sample(ms,{workMs:12});}};
 step(11);assert.equal(guard.level,ADAPTIVE_NORMAL_LAST+1);
 step(11);assert.equal(guard.level,ADAPTIVE_LEVELS.length-1);
 // Lv 6 barely improves frame time (3% faster -> <8% gain): 3 windows (6 s) later, restore Lv 4 with shadows on.
 step(7,.97);
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST,'restores real-time shadows when Lv 6 gave <8% gain');
 assert.equal(guard.inspect().history.at(-1).reason,'no-gain');
 assert.equal(guard.settings.shadows,true);
 // Cooldown prevents immediate thrashing back to Lv 5/6.
 step(15,.97);
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST,'holds Lv 4 during no-gain cooldown');
});

test('per-map adaptive memory isolates emergency levels across travel and honors perMap=false (?guardmap=0)',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock,level:0});
 guard.enter('great-plains');
 assert.equal(guard.level,0,'initial enter binds current map without altering startup level');
 // Drive great-plains all the way to Lv 6.
 guard.level=ADAPTIVE_LEVELS.length-1;guard.floor=5;
 // Entering village for the first time starts clean at Lv 0 with shadows on.
 const entered=guard.enter('village');
 assert.ok(entered);assert.equal(guard.level,0);assert.equal(guard.floor,0);assert.equal(guard.settings.shadows,true);
 assert.equal(guard.inspect().history.at(-1).reason,'map-change');
 // Village settles at Lv 3.
 guard.level=3;guard.floor=2;
 // Returning to great-plains restores capped normal level (Lv 4, never emergency Lv 6).
 guard.enter('great-plains');
 assert.equal(guard.level,ADAPTIVE_NORMAL_LAST);assert.equal(guard.settings.shadows,true);
 // Returning to village recalls its saved Lv 3.
 guard.enter('village');
 assert.equal(guard.level,3);assert.equal(guard.floor,2);
 assert.deepEqual(guard.inspect().mapLevels,{'great-plains':ADAPTIVE_NORMAL_LAST,village:3});
 // ?guardmap=0 disables per-map switching.
 const shared=new AdaptivePerformance({now:()=>clock,level:ADAPTIVE_LEVELS.length-1,perMap:false});
 shared.enter('great-plains');assert.equal(shared.enter('village'),null);assert.equal(shared.level,ADAPTIVE_LEVELS.length-1);
});

test('thermal 30 fps target change does not trigger false no-gain Lv 6 -> Lv 4 shadow thrashing',()=>{
 let clock=0;const guard=new AdaptivePerformance({now:()=>clock,level:ADAPTIVE_NORMAL_LAST});
 const pattern=[24,42,26,40,27,39];let idx=0;
 const step=(seconds,targetMs=1000/60,msFixed=null)=>{for(let t=0;t<seconds*1000;){const ms=msFixed??pattern[idx++%pattern.length];t+=ms;clock+=ms;guard.sample(ms,{targetMs,workMs:10});}};
 step(11);assert.equal(guard.level,ADAPTIVE_NORMAL_LAST+1);
 step(11);assert.equal(guard.level,ADAPTIVE_LEVELS.length-1);
 // Thermal guard now shifts engine.maxFPS to 30 (targetMs=33.33): 32 ms VSync frames meet the new cap and must NOT fire no-gain!
 step(8,1000/30,32);
 assert.notEqual(guard.inspect().history.at(-1).reason,'no-gain','30 fps thermal cap must not falsely revert Lv 6 via no-gain');
});
