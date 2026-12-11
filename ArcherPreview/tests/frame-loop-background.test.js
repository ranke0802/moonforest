// 2026-12-08 user (PC): selecting another window stopped the whole game. A covered page gets no
// animation frames, so the frame loop runs the same frame on a timer while it may play on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameLoop,BACKGROUND_MS} from '../src/frame-loop.js';

function rig(){
 let time=0;const loops=new Set(),timers=new Map(),frames=[];let id=0;
 const engine={runRenderLoop:fn=>loops.add(fn),stopRenderLoop:fn=>loops.delete(fn)};
 const loop=new FrameLoop(engine,dt=>frames.push(dt),()=>time);
 const clock={setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},clearTimeout:key=>timers.delete(key)};
 const tick=ms=>{time+=ms;const due=[...timers.values()];timers.clear();for(const t of due)t.fn();};
 return {loop,loops,timers,frames,clock,tick};
}

test('while hidden on PC the frame runs on a timer with capped dt, and stops when visible again',()=>{
 const r=rig();r.loop.setPaused(false);assert.equal(r.loops.size,1);
 r.loop.setBackground(true,{timers:r.clock});assert.equal(r.timers.size,1);
 r.tick(BACKGROUND_MS);r.tick(BACKGROUND_MS);r.tick(1000);
 assert.deepEqual(r.frames,[0,BACKGROUND_MS/1000,.1],'first frame starts fresh; a throttled timer is capped at 0.1 s');
 r.loop.setBackground(false,{timers:r.clock});assert.equal(r.timers.size,0);r.tick(BACKGROUND_MS);assert.equal(r.frames.length,3);
});

test('a paused or failed loop draws nothing in the background',()=>{
 const r=rig();r.loop.setBackground(true,{timers:r.clock});r.tick(BACKGROUND_MS);assert.equal(r.frames.length,0,'not running');
 r.loop.setPaused(false);r.loop.failed=true;r.tick(BACKGROUND_MS);assert.equal(r.frames.length,0,'failed');
 r.loop.setBackground(true,{timers:r.clock});assert.equal(r.timers.size,1,'a second call does not start a second timer');
});

test('unfocused visible PC window lets native RAF run without double draws and takes over only if RAF stalls',()=>{
 const r=rig();r.loop.setPaused(false);
 r.loop.setUnfocused(true,{timers:r.clock,stallMs:120});assert.equal(r.timers.size,1);
 // Native RAF runs at 16ms: unfocused watchdog does not add extra draws.
 for(const fn of [...r.loops])fn();
 r.tick(16);assert.equal(r.frames.length,1,'active RAF frame is not doubled');
 // RAF stalls past stallMs (e.g. another window took focus and browser paused RAF): watchdog drives the loop.
 r.tick(130);assert.equal(r.frames.length,2,'watchdog resumes simulation once RAF stalls');
 assert.equal(r.frames.at(-1),.1,'dt remains capped at 0.1 s');
 r.loop.setUnfocused(false,{timers:r.clock});assert.equal(r.timers.size,0);
});
