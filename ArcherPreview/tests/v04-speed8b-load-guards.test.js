import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLedger,createStandIn} from './helpers/gl-ledger.js';

globalThis.document??={createElement:()=>({getContext:()=>null,style:{}}),addEventListener(){},removeEventListener(){}};
const {Engine}=await import('@babylonjs/core/Engines/engine.js');
const {Logger}=await import('@babylonjs/core/Misc/logger.js');
Logger.LogLevels=Logger.NoneLogLevel;
const {installProgramQueue,BATCH}=await import('../src/program-queue.js');

const engines=[];
after(()=>{for(const e of engines)e.dispose();});

test('Speed 8B: fence mode (?fast-fencehand=0) honors BATCH.handMs when validateProgram blocks the main thread (S23 Adreno)',()=>{
 const clock={at:0,busy:0},timers=[],ledger=createLedger(),stand=createStandIn(ledger),fences=new WeakMap(),log={links:0,validates:0};
 const over={
  getExtension:()=>null,isContextLost:()=>false,
  createShader:t=>stand.createShader(t),shaderSource:(s,t)=>stand.shaderSource(s,t),compileShader:s=>stand.compileShader(s),deleteShader(){},
  attachShader:(p,s)=>stand.attachShader(p,s),
  linkProgram:p=>{log.links++;clock.busy=Math.max(clock.busy,clock.at)+45;stand.linkProgram(p);},
  // Simulate S23 Adreno where gl.validateProgram synchronously stalls the script thread for 90ms per program!
  validateProgram:p=>{log.validates++;clock.at+=90;stand.validateProgram(p);},
  getProgramParameter:()=>true,getShaderParameter:()=>true,getShaderInfoLog:()=>'',getProgramInfoLog:()=>'',
  getUniformLocation:(p,n)=>stand.getUniformLocation(p,n),getUniformBlockIndex:(p,n)=>stand.getUniformBlockIndex(p,n),getAttribLocation:(p,n)=>stand.getAttribLocation(p,n),
  fenceSync:()=>{const f={};fences.set(f,clock.busy);return f;},getSyncParameter:f=>clock.at>=fences.get(f)?0x9119:0x9118,deleteSync(){},
  SYNC_GPU_COMMANDS_COMPLETE:0x9117,SYNC_STATUS:0x9114,SIGNALED:0x9119,VERTEX_SHADER:0x8B31,FRAGMENT_SHADER:0x8B30,LINK_STATUS:0x8B82,COMPILE_STATUS:0x8B81,
  deleteProgram(){},flush(){},
 };
 const gl=new Proxy(stand,{get:(t,n)=>n in over?over[n]:t[n]});
 const canvas={width:780,height:360,clientWidth:780,clientHeight:360,style:{},getContext:()=>gl,setAttribute(){},addEventListener(){},removeEventListener(){},getBoundingClientRect:()=>({width:780,height:360})};
 const engine=new Engine(canvas,true,{doNotHandleContextLost:false,audioEngine:false},false);
 engines.push(engine);
 const queue=installProgramQueue(engine,{on:true,covered:()=>true,timer:(f,ms)=>timers.push({f,at:clock.at+ms}),now:()=>clock.at});
 const texts=Array.from({length:5},(_,i)=>[`#version 300 es\nvoid main(){gl_Position=vec4(${i}.);}`,`#version 300 es\nvoid main(){}`]);
 queue.offer(texts);
 const t0=clock.at;
 const handed=queue.prime(200,5);
 const dt=clock.at-t0;
 assert.equal(handed,1,'stops after 1 blocking validateProgram (> BATCH.handMs='+BATCH.handMs+'ms) instead of stalling 5x90=450ms');
 assert.equal(dt,90,'single-program stall bounded instead of full 5-program stall');
 // Remaining 4 programs still build asynchronously via ticks with zero duplicates!
 for(let step=0;step<200&&!queue.idle;step++){
  timers.sort((a,b)=>a.at-b.at);
  if(timers.length){const next=timers.shift();clock.at=Math.max(clock.at,next.at);next.f();}else clock.at+=5;
 }
 assert.equal(log.links,5,'all 5 programs built exactly once');
 assert.equal(queue.stats.built,5,'all 5 programs completed');
});

test('Speed 8B: settleWorldBehindCover ignores _masterMesh shadow/outline stand-ins (?fast-coverready=0)',async()=>{
 const text=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const body=/async function settleWorldBehindCover\([\s\S]*?\n\}/.exec(text)[0];
 const helpers=/\nconst drawable=[\s\S]*?\n(?=\/\/ What stands behind the title's camera)/.exec(text)[0];
 const runCase=async search=>{
  const clock={at:0},after=[];
  const realMesh={isVisible:true,getTotalVertices:()=>12,isEnabled:()=>true,isReady:()=>true};
  const shadowStandIn={isVisible:true,getTotalVertices:()=>12,isEnabled:()=>true,_masterMesh:realMesh,isReady:()=>false};
  const scene={isDisposed:false,meshes:[realMesh,shadowStandIn],render(){for(const f of after)f();},onAfterRenderObservable:{add:f=>{after.push(f);return f;},remove(f){after.splice(after.indexOf(f),1);}}};
  const fn=new Function('world','engine','programQueueFor','PROGRAM_COVER_MS','performance','requestAnimationFrame','setTimeout','clearTimeout','location','warmAdaptiveShadowsBehindCover','pictureTest','withoutWaiting','laterProgram',helpers+'return '+body)(
   {scene,gameplayV03:true},{},()=>({wanted:0,rest:async()=>{}}),9000,{now:()=>clock.at},f=>{queueMicrotask(()=>{clock.at+=16;f();});},()=>0,()=>{},{search},async()=>{},()=>()=>true,(e,ask)=>ask(),()=>false);
  await fn(2500,false);
  return clock.at;
 };
 const fastMs=await runCase('');
 const offMs=await runCase('?fast-coverready=0');
 assert.ok(fastMs<100,`with fix ON, _masterMesh shadow stand-in does not block cover (${fastMs}ms)`);
 assert.ok(offMs>=2500,`with ?fast-coverready=0, legacy behavior restores (${offMs}ms)`);
});
