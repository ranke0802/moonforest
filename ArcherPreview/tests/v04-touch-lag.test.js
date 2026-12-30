// From the finger to the picture: what is written down of it in a performance record (src/touch-lag.js), and that nothing of a game depends on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {TouchLag,createTouchLag} from '../src/touch-lag.js';
import {installFramePace} from '../src/frame-pace.js';

function desk(){let t=1000;const marks=[],gl={SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:2,CONDITION_SATISFIED:3,TIMEOUT_EXPIRED:4,lost:false,flushed:0,isContextLost(){return this.lost;},fenceSync(){const m={ready:false,gone:false};marks.push(m);return m;},flush(){this.flushed++;},clientWaitSync:m=>m.ready?2:4,deleteSync(m){m.gone=true;}};
 return {gl,marks,go:ms=>{t+=ms;},now:()=>t,lag:new TouchLag({gl:()=>gl,now:()=>t})};}
test('one touch: wait, work and chip are told apart, and the browser\'s own answer is put beside them',()=>{
 const d=desk(),{lag}=d;lag.follow(true);const at=d.now();d.go(3);lag.heard({type:'pointerdown',timeStamp:at});d.go(2);lag.heard({type:'pointerdown',timeStamp:at+4});d.go(4);
 lag.begins();d.go(6.5);lag.sent();assert.equal(d.gl.flushed,1);lag.refreshed();assert.equal(lag.take(),null,'the chip is not done');d.go(8.3);lag.refreshed();d.marks[0].ready=true;d.go(4);lag.refreshed();
 lag.told({name:'pointerdown',startTime:at,duration:40});lag.told({name:'pointermove',startTime:at,duration:400});
 assert.deepEqual(lag.take(),{n:1,down:1,wait:9,work:6.5,chip:12.3,shown:40});assert.equal(lag.take(),null,'told once');assert.equal(d.marks[0].gone,true);
});
test('while no record runs nothing is heard, marked or kept; a lost picture lets its marks go',()=>{
 const d=desk(),{lag}=d;lag.heard({type:'pointerdown',timeStamp:d.now()});lag.begins();lag.sent();assert.equal(d.marks.length,0);assert.equal(lag.rows.length,0);
 lag.follow(true);for(let i=0;i<3;i++){lag.heard({type:'pointerup',timeStamp:d.now()});d.go(5);lag.begins();lag.sent();}assert.equal(d.marks.length,3);d.gl.lost=true;lag.refreshed();assert.equal(lag.open.length,0);assert.deepEqual(lag.take(),{n:3,down:0,wait:5,work:0,chip:null,shown:null});
 d.gl.lost=false;for(let i=0;i<500;i++){lag.heard({type:'keydown',timeStamp:d.now()});lag.heard({type:'keydown',repeat:true,timeStamp:d.now()});d.go(1);lag.begins();lag.sent();}assert.ok(lag.rows.length<=60&&lag.open.length<=6);lag.follow(false);assert.equal(lag.open.length,0);
});
test('the pacer asks at every refresh, drawn or not; without it, or without Event Timing, nothing breaks',()=>{
 const heard={},doc={addEventListener:(kind,fn,how)=>{assert.equal(how.passive,true);heard[kind]=fn;}},queue=[],view={requestAnimationFrame:fn=>queue.push(fn),cancelAnimationFrame(){},performance:{now:()=>0},setTimeout:null},engine={_isOverFrameTime:()=>false,maxFPS:60},pace=installFramePace(engine,{view});
 const d=desk(),lag=createTouchLag({doc,view:{},gl:()=>d.gl,pace,now:d.now});lag.follow(true);heard.pointerdown({type:'pointerdown',timeStamp:d.now()});d.go(2);lag.begins();lag.sent();d.marks[0].ready=true;
 let drawn=0;const draw=()=>{drawn++;engine.customAnimationFrameRequester.requestAnimationFrame(draw);};engine.customAnimationFrameRequester.requestAnimationFrame(draw);let t=100;for(let i=0;i<40;i++){const run=queue.splice(0);for(const fn of run)fn(t+=8.333);}
 assert.ok(drawn<40);assert.equal(lag.open.length,0,'asked');assert.equal(lag.take().n,1);createTouchLag({doc,view:{},gl:()=>null});
});
