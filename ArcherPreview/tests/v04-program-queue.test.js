// Shader programs without standing still (src/program-queue.js). The real engine on a stand-in context whose graphics process builds one
// program after another in 45 ms of a virtual clock, as the S23 does: a question asked too early stands still until everything handed over is built.
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createLedger,createStandIn} from './helpers/gl-ledger.js';

globalThis.document??={createElement:()=>({getContext:()=>null,style:{}}),addEventListener(){},removeEventListener(){}};
const {Engine}=await import('@babylonjs/core/Engines/engine.js');
const {Logger}=await import('@babylonjs/core/Misc/logger.js');
const {Observable}=await import('@babylonjs/core/Misc/observable.js');
Logger.LogLevels=Logger.NoneLogLevel;
const {installProgramQueue,laterProgram,programQueueFor,programText,withoutWaiting,BATCH,LATER_PAUSE,AHEAD_PLAY_PAUSE}=await import('../src/program-queue.js');

const BUILD=45,engines=[];
// An effect that never gets ready asks for two minutes: with the engine gone it stops.
after(()=>{for(const engine of engines)engine.dispose();});
const moment=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function phone({queue=true,extension=false,covered=()=>false,refuse=()=>false}={}){
 const clock={at:0,busy:0,stood:0,asks:0},timers=[],ledger=createLedger(),stand=createStandIn(ledger),ext={COMPLETION_STATUS_KHR:0x91B1};
 const known=new WeakSet(),built=new WeakMap(),finished=new WeakSet(),text=new WeakMap(),halves=new WeakMap(),dead=new WeakSet(),fences=new WeakMap(),log={links:0,compiles:0,deleted:0,deletedShaders:0,onDead:0,flushes:0};let lost=false;
 // Whoever asks before the graphics process is through stands still until it is.
 const ask=p=>{clock.asks++;const until=p&&finished.has(p)?clock.busy:clock.busy;if(until>clock.at){clock.stood+=until-clock.at;clock.at=until;}};
 const once=(p,f)=>{if(!known.has(p)){known.add(p);ask(p);}return f();};
 const over={
  getExtension:n=>n==='KHR_parallel_shader_compile'?(extension?ext:null):stand.getExtension(n),isContextLost:()=>lost,
  createShader:t=>stand.createShader(t),shaderSource:(s,t)=>{text.set(s,t);stand.shaderSource(s,t);},compileShader:s=>{log.compiles++;stand.compileShader(s);},deleteShader:s=>{if(s)log.deletedShaders++;},
  attachShader:(p,s)=>{if(dead.has(p))log.onDead++;(halves.get(p)??halves.set(p,[]).get(p)).push(text.get(s));stand.attachShader(p,s);},
  linkProgram:p=>{log.links++;clock.busy=Math.max(clock.busy,clock.at)+BUILD;built.set(p,clock.busy);stand.linkProgram(p);},
  // Without this the link is finished only by the first question.
  validateProgram:p=>{finished.add(p);stand.validateProgram(p);},
  getProgramParameter:(p,n)=>{
   if(n===ext.COMPLETION_STATUS_KHR)return clock.at>=built.get(p);
   if(n===0x8B82){if(!known.has(p)&&!finished.has(p)&&!extension){clock.busy=Math.max(clock.busy,clock.at)+30;finished.add(p);}return once(p,()=>!refuse(halves.get(p)??[]));}
   return true;},
  getShaderParameter:s=>{ask();return !refuse([text.get(s)]);},getShaderInfoLog:()=>'ERROR: 0:1: refused',getProgramInfoLog:()=>'refused',
  getUniformLocation:(p,n)=>once(p,()=>stand.getUniformLocation(p,n)),getUniformBlockIndex:(p,n)=>once(p,()=>stand.getUniformBlockIndex(p,n)),getAttribLocation:(p,n)=>once(p,()=>stand.getAttribLocation(p,n)),
  fenceSync:()=>{const f={kind:'sync'};fences.set(f,clock.busy);return f;},getSyncParameter:f=>clock.at>=fences.get(f)?0x9119:0x9118,deleteSync(){},SYNC_GPU_COMMANDS_COMPLETE:0x9117,SYNC_STATUS:0x9114,SIGNALED:0x9119,VERTEX_SHADER:0x8B31,FRAGMENT_SHADER:0x8B30,LINK_STATUS:0x8B82,COMPILE_STATUS:0x8B81,
  deleteProgram:p=>{log.deleted++;dead.add(p);},flush:()=>{log.flushes++;},
 };
 const gl=new Proxy(stand,{get:(t,n)=>n in over?over[n]:t[n]});
 const canvas={width:780,height:360,clientWidth:780,clientHeight:360,style:{},getContext:()=>gl,setAttribute(){},addEventListener(){},removeEventListener(){},getBoundingClientRect:()=>({width:780,height:360})};gl.canvas;stand.canvas;
 const engine=new Engine(canvas,true,{doNotHandleContextLost:false,audioEngine:false},false);
 engines.push(engine);
 const made=installProgramQueue(engine,{on:queue,covered,timer:(f,ms)=>timers.push({f,at:clock.at+ms}),now:()=>clock.at});
 // Time goes on; what is due runs. Effects ask by themselves every 16 ms, here by hand.
 const run=(ms,watch=[])=>{const end=clock.at+ms;while(clock.at<end){timers.sort((a,b)=>a.at-b.at);const next=timers[0];if(next&&next.at<=clock.at){timers.shift();next.f();}else clock.at=Math.min(end,Math.max(clock.at+1,Math.min(next?.at??end,end)));for(const e of watch)e.isReady();}};
 return {engine,queue:made,clock,log,ledger,run,lose:()=>{lost=true;},gl,over};
}
const V=n=>`precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 world;varying vec2 v;void main(){v=uv*${n}.;gl_Position=world*vec4(position,1.);}`;
const F=n=>`precision highp float;varying vec2 v;uniform vec4 tint;uniform sampler2D paint;void main(){gl_FragColor=texture2D(paint,v)*tint*${n}.;}`;
const effect=(p,n,extra={})=>p.engine.createEffect({vertexSource:V(n),fragmentSource:F(n)},{attributes:['position','uv'],uniformsNames:['world','tint','none'],uniformBuffersNames:[],samplers:['paint'],defines:'#define KIND '+n,fallbacks:null,onCompiled:null,onError:null,...extra},p.engine);
const places=e=>({ready:e.isReady(),world:!!e.getUniform('world'),tint:!!e.getUniform('tint'),none:e.getUniform('none'),position:e.getAttributeLocation(0),uv:e.getAttributeLocation(1),samplers:e.getSamplers().join()});

test('twelve programs: the script stands still for every one of them today, and for none with the queue',()=>{
 const old=phone({queue:false}),was=Array.from({length:12},(_,n)=>effect(old,n+1));
 assert.ok(was.every(e=>e.isReady()));assert.ok(old.clock.stood>=12*BUILD,'the model holds the old way back: '+old.clock.stood);
 const now=phone(),made=Array.from({length:12},(_,n)=>effect(now,n+1));
 assert.ok(made.every(e=>!e.isReady()),'nothing is ready before it is built');
 now.run(12*(BUILD+12),made);
 assert.ok(made.every(e=>e.isReady()));assert.equal(now.clock.stood,0);assert.equal(now.log.links,12);
 assert.deepEqual(made.map(places),was.map(places),'the engine knows the same of every program');
 assert.equal(now.queue.stats.built,12);assert.equal(now.queue.idle,true);
});

test('behind a cover several share a batch, in play one is built at a time',()=>{
 const play=phone(),hidden=phone({covered:()=>true}),n=6;
 for(const p of [play,hidden]){const list=Array.from({length:n},(_,i)=>effect(p,i+1));p.run(n*(BUILD+20),list);assert.ok(list.every(e=>e.isReady()));assert.equal(p.clock.stood,0);}
 assert.equal(play.queue.stats.batches,n/BATCH.play);assert.equal(hidden.queue.stats.batches,n/BATCH.covered);
});

test('behind a long cover the batches grow until one takes about a quarter of a second, and every program is handed over by itself',()=>{
 const p=phone({covered:()=>true}),n=40,list=Array.from({length:n},(_,i)=>effect(p,i+1)),sizes=[];let before=0;
 for(let i=0;i<400&&p.queue.waiting;i++){p.run(5,[]);const links=p.log.links;if(links!==before){sizes.push(links-before);before=links;}}
 assert.equal(sizes[0],BATCH.covered);assert.ok(Math.max(...sizes)<=BATCH.most&&sizes.includes(Math.round(BATCH.coveredMs/(BUILD+2))),sizes.join());assert.ok(list.every(e=>e.isReady()));assert.equal(p.clock.stood,0);
 assert.ok(p.log.flushes>=n,'the page can be drawn between two of them');
 // Nobody has been covered long: in play it is one at a time again.
 let hidden=true;const q=phone({covered:()=>hidden});const first=Array.from({length:12},(_,i)=>effect(q,i+1));q.run(12*(BUILD+15),first);hidden=false;const rest=[21,22,23].map(i=>effect(q,i)),at=q.log.links;q.run(10,[]);assert.equal(q.log.links-at,1);q.run(300,rest);assert.ok(rest.every(e=>e.isReady()));
});

test('what is only known beforehand comes in larger batches; what somebody waits for never shares one with it and is next',()=>{
 const p=phone({covered:()=>true}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);Array.from({length:40},(_,i)=>effect(p,i+1));
 const q=phone({covered:()=>true}),sizes=[];q.queue.offer(texts);let before=0;const step=()=>{q.run(5);if(q.log.links!==before){sizes.push(q.log.links-before);before=q.log.links;}};
 for(let i=0;i<60;i++)step();assert.equal(sizes[0],BATCH.covered);assert.ok(sizes.includes(Math.round(BATCH.aheadMs/(BUILD+2)))||sizes.includes(BATCH.aheadMost),sizes.join());
 const under=q.log.links,e=effect(q,90);for(let i=0;i<400&&q.log.links===under;i++)step();assert.equal(sizes.at(-1),1,'alone, right after what was under way');q.run(BUILD+10,[e]);assert.ok(e.isReady());
 for(let i=0;i<800&&!q.queue.idle;i++)step();assert.equal(q.log.links,41);assert.equal(q.clock.stood,0);
});

test('before the cover goes nothing more is built ahead and what is under way is waited for; the next cover goes on',async()=>{
 let hidden=true;const p=phone({covered:()=>hidden}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);Array.from({length:12},(_,i)=>effect(p,i+1));
 const q=phone({covered:()=>hidden});q.queue.offer(texts);q.run(5);assert.equal(q.log.links,3);let free=null;void q.queue.rest().then(value=>{free=value;});
 for(let i=0;i<60&&free===null;i++){q.run(5);await moment(0);}assert.equal(free,true);assert.equal(q.log.links,3,'the other nine stay');q.run(300);assert.equal(q.log.links,3);assert.equal(q.queue.idle,false);
 // What the engine asks for meanwhile is built all the same.
 const e=effect(q,20);q.run(100,[e]);assert.ok(e.isReady());assert.equal(q.log.links,4);
 q.queue.flush();q.run(900);assert.equal(q.log.links,13);assert.equal(q.queue.idle,true);assert.equal(q.clock.stood,0);
 // It is not waited for for ever: a driver that does not answer keeps nobody behind the cover.
 const r=phone({covered:()=>true});r.clock.busy=5000;effect(r,1);r.run(2);let late=null;void r.queue.rest(100).then(value=>{late=value;});for(let i=0;i<60&&late===null;i++){r.run(5);await moment(0);}assert.equal(late,false);
});

test('of what was offered and not asked for, some can be kept',()=>{
 const p=phone({covered:()=>true}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);[1,2,3].forEach(n=>effect(p,n));
 const q=phone({covered:()=>true});q.queue.offer(texts);q.run(BUILD*4);assert.equal(q.queue.stats.built,3);assert.equal(q.queue.drop((v,f)=>v===texts[1][0]&&f===texts[1][1]),2);assert.equal(q.log.deleted,2);
 const kept=effect(q,2);assert.ok(kept.isReady());assert.equal(q.log.links,3,'the kept one is not built again');const again=effect(q,1);q.run(BUILD*2,[again]);assert.ok(again.isReady());assert.equal(q.log.links,4);assert.equal(q.log.onDead,0);
 // Those still waiting for their turn go without having been built.
 const r=phone({covered:()=>false});r.queue.offer(texts);assert.equal(r.queue.drop(v=>v===texts[0][0]),2);assert.equal(r.queue.waiting,1);assert.equal(r.log.links,0);
});

test('before a long piece of the script\'s own work enough is handed over at once; a batch under way grows, and nothing of it is asked for before it is through',()=>{
 let hidden=true;const p=phone({covered:()=>hidden}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);Array.from({length:30},(_,i)=>effect(p,i+1));
 const q=phone({covered:()=>hidden});assert.equal(q.queue.prime(900),0,'nothing known, nothing done');q.queue.offer(texts);q.run(5);assert.equal(q.log.links,BATCH.covered);
 assert.equal(q.queue.prime(900),23,'about 900 ms at 40 ms each');assert.equal(q.log.links,BATCH.covered+23);const before=q.clock.at;
 // the script works for a second: no timer runs
 q.clock.at+=1000;assert.equal(q.clock.stood,0);q.run(200);assert.equal(q.clock.stood,0);assert.ok(q.queue.stats.built>=23,String(q.queue.stats.built));assert.ok(q.clock.at-before<1300);
 q.run(600);assert.equal(q.queue.stats.built,30);const list=Array.from({length:30},(_,i)=>effect(q,i+1));assert.ok(list.every(e=>e.isReady()));assert.equal(q.clock.stood,0);assert.equal(q.log.links,30);
 hidden=false;assert.equal(q.queue.prime(900),0,'never while somebody looks');
});

test('what was built ahead is there at the first question, and is not built again',()=>{
 let hidden=true;const p=phone({covered:()=>hidden}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);
 const first=[1,2,3].map(n=>effect(p,n));p.run(400,first);assert.equal(texts.length,3);
 const q=phone({covered:()=>hidden});assert.equal(q.queue.offer(texts),3);q.run(400);hidden=false;
 assert.equal(q.log.links,3);const again=[1,2,3].map(n=>effect(q,n));
 assert.ok(again.every(e=>e.isReady()),'ready in the same moment');assert.equal(q.clock.stood,0);assert.equal(q.log.links,3);assert.equal(q.queue.stats.hits,3);
 assert.deepEqual(again.map(places),first.map(places));
 // The same pair once more is a program of its own: a program holds its own uniforms.
 const other=effect(q,1,{defines:'#define KIND 1\n'});assert.notEqual(other,again[0]);q.run(200,[other]);assert.ok(other.isReady());assert.notEqual(other.getPipelineContext().program,again[0].getPipelineContext().program);
});

test('ahead is built only where nobody is looking; what is asked for goes first',()=>{
 let hidden=false;const p=phone({covered:()=>hidden}),text=n=>[programText('#define X\n'+n,''),programText('y'+n,'')];
 p.queue.offer([text(1),text(2),text(3),text(4)]);p.run(500);assert.equal(p.log.links,0,'nothing in play');
 hidden=true;p.queue.flush();p.run(1);const e=effect(p,9);p.run(3*BUILD+10,[e]);
 assert.equal(p.log.links>=4,true);p.run(BUILD*2+20,[e]);assert.ok(e.isReady());assert.equal(p.clock.stood,0);
});

test('after trickle() in play, remaining ahead programs warm one at a time with calm spacing and zero script stall',async()=>{
 let hidden=true;const src=phone({covered:()=>true}),texts=[];src.queue.onAsk=(v,f)=>texts.push([v,f]);
 const seen=[1,2,3,4,5,6].map(n=>effect(src,n));src.run(500,seen);
 const q=phone({covered:()=>hidden}),sc=place();q.queue.watch(sc);
 q.queue.offer(texts);q.run(5);assert.equal(q.log.links,3,'first covered batch');
 // Cover prepares to lift: rest() pauses ahead; reveal calls trickle().
 let rested=null;void q.queue.rest().then(v=>{rested=v;});for(let i=0;i<60&&rested===null;i++){q.run(5);await moment(0);}
 assert.equal(rested,true);hidden=false;q.queue.trickle();
 q.run(AHEAD_PLAY_PAUSE.initial-20);assert.equal(q.log.links,3,'initial play grace period');
 q.run(40);assert.equal(q.log.links,4,'first play trickle builds 1 shader');
 q.run(BUILD+AHEAD_PLAY_PAUSE.least-20);assert.equal(q.log.links,4,'calm pause between play trickle builds');
 q.run(800);assert.equal(q.log.links,6,'all remaining ahead shaders warmed cleanly in play');
 assert.equal(q.queue.stats.aheadPlayBuilt,3);assert.equal(q.clock.stood,0);
 // Now asking for the 6th shader during draw hits instantaneously with zero atOnce stall!
 const late=effect(q,6);assert.equal(drawn(sc,()=>late.isReady()),true);
 assert.equal(q.queue.stats.atOnce,0,'zero synchronous atOnce stall');assert.equal(q.clock.stood,0);
});

test('one that is asked for while it waits among those built ahead is built once',()=>{
 let hidden=false;const p=phone({covered:()=>true}),texts=[];p.queue.onAsk=(v,f)=>{texts.push([v,f]);};const seen=[1,2].map(n=>effect(p,n));p.run(300,seen);
 const q=phone({covered:()=>hidden}),gone=[];q.queue.onAsk=()=>'name';q.queue.onGone=n=>gone.push(n);q.queue.offer(texts);const e=effect(q,1);hidden=true;q.run(300,[e]);
 assert.ok(e.isReady());assert.equal(q.log.links,2);assert.equal(q.log.onDead,0);assert.equal(q.queue.stats.hits,1);assert.equal(q.queue.stats.waitedFor,1);
 e.dispose();assert.deepEqual(gone,['name']);
});

test('a text that differs in one letter is built, not taken from the list',()=>{
 const p=phone({covered:()=>true}),seen=[];p.queue.onAsk=(v,f)=>seen.push([v,f]);const a=effect(p,1);p.run(100,[a]);
 const q=phone({covered:()=>true});q.queue.offer([[seen[0][0],seen[0][1].replace('tint*1.','tint*2.')]]);q.run(100);
 const e=effect(q,1);assert.equal(e.isReady(),false);q.run(100,[e]);assert.ok(e.isReady());assert.equal(q.queue.stats.hits,0);assert.equal(q.log.links,2);
 assert.equal(q.queue.drop(),1);assert.equal(q.log.deleted,1,'the one nobody asked for is let go');
});

test('an effect let go before its turn is never touched again',()=>{
 const p=phone(),list=[1,2,3].map(n=>effect(p,n));list[1].dispose();list[2].dispose();p.run(400,[list[0]]);
 assert.ok(list[0].isReady());assert.equal(p.log.links,1);assert.equal(p.log.onDead,0);assert.equal(p.queue.idle,true);
});

test('a program the driver refuses goes the way it went before, with the message and the fallback',async()=>{
 const refuse=halves=>halves.some(t=>t?.includes('KIND 5')&&!t.includes('LESS'));
 const fallbacks=()=>({hasMoreFallbacks:true,reduce(d){this.hasMoreFallbacks=false;return d+'\n#define LESS';},unBindMesh(){}});
 const old=phone({queue:false,refuse}),was=effect(old,5,{fallbacks:fallbacks()}),p=phone({refuse}),e=effect(p,5,{fallbacks:fallbacks()});
 for(let i=0;i<40&&!e.isReady();i++){p.run(20);await moment(5);}
 assert.ok(was.isReady());assert.ok(e.isReady());assert.equal(e.defines,was.defines);assert.ok(e.defines.includes('LESS'));
 const a=phone({queue:false,refuse}),b=phone({refuse}),x=effect(a,5),y=effect(b,5);for(let i=0;i<20&&!y.allFallbacksProcessed();i++){b.run(20);assert.equal(y.isReady(),false);await moment(5);}
 assert.equal(x.isReady(),false);assert.equal(y.isReady(),false);assert.equal(!!y.getCompilationError(),!!x.getCompilationError());assert.equal(y.allFallbacksProcessed(),x.allFallbacksProcessed());
});

test('after a lost context the engine is as it was made',()=>{
 const p=phone(),e=effect(p,1);p.run(10);p.lose();p.run(100,[e]);
 for(const key of ['createPipelineContext','createShaderProgram','_createShaderProgram','_isRenderingStateCompiled','_deletePipelineContext'])assert.equal(Object.hasOwn(p.engine,key),false,key);
 assert.equal(p.queue.offer([['a','b']]),0);assert.equal(p.queue.stats.mode,'lost');
 const plain=effect(p,2);assert.ok(plain.isReady(),'built and asked at once, as before');
});

test('with the extension the engine keeps its own way, and still takes what was built ahead',()=>{
 const p=phone({extension:true,covered:()=>true}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);assert.equal(p.queue.stats.mode,'extension');
 const a=effect(p,1),b=effect(p,2);assert.equal(a.isReady(),false);p.run(200,[a,b]);assert.ok(a.isReady()&&b.isReady());
 const q=phone({extension:true,covered:()=>true});q.queue.offer(texts);q.run(200);const c=effect(q,1),d=effect(q,3);assert.ok(c.isReady());q.run(200,[d]);assert.ok(d.isReady());assert.equal(q.queue.stats.hits,1);assert.equal(q.log.links,3);
});

test('with the extension what is known beforehand is built side by side, and none waits for a long one before it',()=>{
 const p=phone({extension:true,covered:()=>true}),texts=[],n=BATCH.side+10;p.queue.onAsk=(v,f)=>texts.push([v,f]);for(let i=1;i<=n;i++)effect(p,i);
 const q=phone({extension:true,covered:()=>true});q.queue.offer(texts);q.run(2);assert.equal(q.log.links,BATCH.side,'as many as may be under way are handed over at once');
 // (the chip of this test builds one after the other: the first is there while all the others are not)
 q.run(BUILD+6);const first=effect(q,1),last=effect(q,n);assert.ok(first.isReady());assert.equal(last.isReady(),false);assert.ok(q.log.links>BATCH.side,'the next begins when one is through');
 q.run(n*BUILD+50,[last]);assert.ok(last.isReady());assert.equal(q.log.links,n);assert.equal(q.queue.stats.hits,2);assert.equal(q.queue.idle,true);
 // where the player looks nothing is built ahead, and what the engine asks for of it begins at once, whatever else is under way
 let hidden=true;const r=phone({extension:true,covered:()=>hidden});r.queue.offer(texts.slice(0,BATCH.side+2));r.run(2);hidden=false;const links=r.log.links,late=effect(r,BATCH.side+2);r.run(6);assert.equal(r.log.links,links+1);assert.equal(late.isReady(),false);
});

test('with the extension: a driver that takes every program in at once does not hold up the script; what is left follows, in order, and what somebody waits for first',()=>{
 const p=phone({extension:true,covered:()=>true}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);for(let i=1;i<=60;i++)effect(p,i);
 const q=phone({extension:true,covered:()=>true}),link=q.gl.linkProgram;q.over.linkProgram=program=>{q.clock.at+=3;link(program);};q.queue.offer(texts);const from=q.clock.at;assert.ok(q.queue.prime(900)>=10);assert.ok(q.clock.at-from<=BATCH.handMs+3,`${q.clock.at-from} ms at a time`);const first=q.log.links;assert.ok(first<20);
 const late=effect(q,60);q.run(4,[late]);assert.ok(q.log.links>first&&q.log.links<60);for(let i=0;i<400&&q.log.links<60;i++)q.run(5);assert.equal(q.log.links,60,'all of them, none twice');q.run(60*(BUILD+3),[late]);assert.ok(late.isReady());assert.equal(q.queue.stats.hits,1);
});

test('a start that knows what it needs keeps the graphics process at work, also when the script comes by seldom',()=>{
 const p=phone({covered:()=>true}),texts=[];p.queue.onAsk=(v,f)=>texts.push([v,f]);for(let i=1;i<=60;i++)effect(p,i);
 // The script has long pieces of work: it looks after the queue every 700 ms only.
 const idle=light=>{const q=phone({covered:()=>true});q.queue.light=light;q.queue.offer(texts);q.queue.prime(900);for(let i=0;i<200&&q.queue.stats.built<60;i++){q.clock.at+=700;q.run(12);}assert.equal(q.queue.stats.built,60);return q.clock.at-60*BUILD;};
 const before=idle(false),now=idle(true);assert.ok(now<before*.5,`idle for ${now} ms, was ${before}`);
 // and no batch is longer than about a second
 const r=phone({covered:()=>true});r.queue.light=true;r.queue.offer(texts);let last=0,most=0;for(let i=0;i<4000&&r.queue.stats.built<60;i++){r.run(1);most=Math.max(most,r.log.links-last);last=r.log.links;}assert.ok(most<=BATCH.startMost&&most*BUILD<=1000,most+' in one');
});

test('what nobody sees before the menu: built last, by itself, not waited for; when the menu stands with a pause after each, and all of it under the next cover',()=>{
 let hidden=true;const p=phone({covered:()=>hidden}),names=new Map();p.queue.onAsk=(v,f)=>{const n=/tint\)?\*(\d+)\./.exec(f)?.[1]??/KIND (\d+)/.exec(f)[1];names.set(n,1);return n;};p.queue.isLater=name=>+name>=20;p.queue.light=true;
 // Who can do without waiting says so; who does not is served like everybody.
 const later=withoutWaiting(p.engine,()=>[20,21,22].map(n=>effect(p,n))),strict=effect(p,30),seen=withoutWaiting(p.engine,()=>[1,2,3].map(n=>effect(p,n)));
 assert.deepEqual(later.map(laterProgram),[true,true,true]);assert.equal(laterProgram(strict),false,'he waits for it');assert.ok(!seen.some(laterProgram));assert.equal(p.queue.wanted,4);assert.equal(p.queue.stats.later,3);
 for(let i=0;i<400&&![strict,...seen].every(e=>e.isReady());i++)p.run(2,[strict,...seen]);assert.ok(p.clock.at<4*BUILD+60);assert.ok(later.every(e=>!e.isReady()),'the others first');assert.equal(p.queue.wanted,0,'no cover stays for them');
 // Nothing else to do: one after the other. Somebody comes who waits: he is next.
 p.run(BUILD+8,later);assert.equal(later.filter(e=>e.isReady()).length,1);const late=effect(p,4);p.run(2*BUILD+12,[late,...later]);assert.ok(late.isReady());
 // The menu stands: nobody is told any more that he need not wait. The rest comes with pauses, and at once when a cover is there.
 const q=phone({covered:()=>hidden});q.queue.onAsk=p.queue.onAsk;q.queue.isLater=p.queue.isLater;q.queue.light=true;const rest=withoutWaiting(q.engine,()=>[20,21,22,23,24].map(n=>effect(q,n)));hidden=false;q.queue.release();
 assert.equal(rest.some(laterProgram),false);assert.equal(q.queue.light,false);const done=()=>rest.filter(e=>e.isReady()).length,until=(n,ms)=>{const from=q.clock.at;while(done()<n&&q.clock.at-from<ms)q.run(1,rest);assert.equal(done(),n);};
 until(1,BUILD+20);assert.equal(q.log.links,1);q.run(LATER_PAUSE.least,rest);assert.equal(q.log.links,1,'a pause');until(2,LATER_PAUSE.most+BUILD+20);assert.equal(q.log.links,2);
 // in a pause somebody asks for something he waits for: at once
 const now=effect(q,5);q.run(5,[now]);assert.equal(q.log.links,3);q.run(BUILD+10,[now]);assert.ok(now.isReady());
 hidden=true;q.queue.flush();q.run(3*BUILD+40,rest);assert.ok(rest.every(e=>e.isReady()));assert.equal(q.clock.stood,0);
 // A picture that needs one gets it on the spot.
 hidden=false;const r=phone({covered:()=>hidden});r.queue.onAsk=p.queue.onAsk;r.queue.isLater=p.queue.isLater;r.queue.light=true;const scene=place();r.queue.watch(scene);const [blow]=withoutWaiting(r.engine,()=>[effect(r,20)]);scene.onBeforeDrawPhaseObservable.notifyObservers(scene);assert.ok(blow.isReady());assert.equal(r.queue.stats.atOnce,1);
 // no list, no difference
 const s=phone();s.queue.isLater=()=>true;assert.equal(laterProgram(withoutWaiting(s.engine,()=>effect(s,20))),false);assert.equal(s.queue.wanted,1);
});

test('switched off, nothing on the engine is touched',()=>{
 const p=phone({queue:false});assert.equal(p.queue.stats.mode,'off');assert.equal(programQueueFor(p.engine),null);assert.equal(Object.hasOwn(p.engine,'createShaderProgram'),false);
});

// What the player looks at (2026-12-30): a frame under way never leaves anything out for a program that is not built yet.
const place=()=>({onBeforeDrawPhaseObservable:new Observable(),onAfterCameraRenderObservable:new Observable(),onDisposeObservable:new Observable(),_intermediateRendering:false});
const drawn=(scene,ask)=>{scene.onBeforeDrawPhaseObservable.notifyObservers(scene);try{return ask();}finally{scene.onAfterCameraRenderObservable.notifyObservers(null);}};

test('in play, a program the frame under way asks for is finished on the spot; one asked for outside of it is not waited for',()=>{
 const p=phone(),scene=place();p.queue.watch(scene);
 const seen=effect(p,1),prepared=[effect(p,2),effect(p,3)];
 assert.equal(seen.isReady(),false,'nobody draws yet');assert.equal(p.queue.wanted,3);assert.equal(p.clock.stood,0);
 assert.equal(drawn(scene,()=>seen.isReady()),true,'in the picture in the same frame');
 assert.ok(p.clock.stood>=BUILD,'as long as the engine waits today');assert.equal(p.queue.stats.atOnce,1);assert.equal(p.queue.stats.atOnceMs,p.clock.stood);
 assert.deepEqual(places(seen),{ready:true,world:true,tint:true,none:null,position:0,uv:1,samplers:'paint'});
 const stood=p.clock.stood;assert.ok(prepared.every(e=>!e.isReady()),'the frame is over: the others are not waited for');
 p.run(3*(BUILD+12),prepared);assert.ok(prepared.every(e=>e.isReady()));assert.equal(p.clock.stood,stood);assert.equal(p.queue.wanted,0);assert.equal(p.log.links,3,'nothing is built twice');
});

test('a render target counts as the picture (shadows), a cover does not',()=>{
 const p=phone(),scene=place();p.queue.watch(scene);const shadow=effect(p,1);
 scene._intermediateRendering=true;assert.equal(shadow.isReady(),true);scene._intermediateRendering=false;assert.equal(p.queue.stats.atOnce,1);
 let covered=true;const q=phone({covered:()=>covered}),behind=place();q.queue.watch(behind);const hidden=effect(q,1);
 assert.equal(drawn(behind,()=>hidden.isReady()),false);assert.equal(q.clock.stood,0);assert.equal(q.queue.wanted,1);
 covered=false;assert.equal(drawn(behind,()=>hidden.isReady()),true,'the cover has lifted: now it is needed');
});

test('one of a batch is needed at once: the rest of the batch still comes in its own time',()=>{
 let covered=true;const p=phone({covered:()=>covered}),scene=place();p.queue.watch(scene);
 const all=Array.from({length:BATCH.covered},(_,n)=>effect(p,n+1));p.run(1,[]);assert.equal(p.log.links,BATCH.covered);
 covered=false;assert.equal(drawn(scene,()=>all[1].isReady()),true);p.run(BUILD,all);
 assert.ok(all.every(e=>e.isReady()));assert.equal(p.queue.stats.built,BATCH.covered);assert.equal(p.log.links,BATCH.covered);
});

test('a program built ahead costs the frame nothing, and one still in the queue is taken from there',()=>{
 let covered=true;const p=phone({covered:()=>covered}),scene=place();p.queue.watch(scene);
 const texts=n=>[programText(V(n),'#define KIND '+n),programText(F(n),'#define KIND '+n)];
 const probe=phone(),asked=[];probe.queue.onAsk=(v,f)=>asked.push([v,f]);for(const n of [1,2])effect(probe,n);
 p.queue.offer(asked);p.run(2*(BUILD+12));covered=false;
 const ready=effect(p,1);assert.equal(drawn(scene,()=>ready.isReady()),true);assert.equal(p.clock.stood,0);assert.equal(p.queue.stats.hits,1);assert.equal(p.queue.stats.atOnce,0);
 const late=phone(),there=place();late.queue.watch(there);late.queue.offer(asked);const wanted=effect(late,2);
 assert.equal(drawn(there,()=>wanted.isReady()),true);assert.equal(late.log.links,1,'the one of the list, not another');assert.equal(late.queue.stats.atOnce,1);assert.ok(texts(1).every(text=>typeof text==='string'));
});

test('a refused program asked for in the picture still ends in the engine\'s own way',()=>{
 const p=phone({refuse:texts=>texts.some(t=>t?.includes('*9.'))}),scene=place();p.queue.watch(scene);const bad=effect(p,9),good=effect(p,1);
 let said=null;try{drawn(scene,()=>bad.isReady());}catch(error){said=error;}
 assert.ok(said===null||/refused/i.test(String(said.message??said)));assert.equal(bad.isReady(),false);assert.equal(drawn(scene,()=>good.isReady()),true);
});

test('the scene is gone: nothing keeps watching it',()=>{
 const p=phone(),scene=place();p.queue.watch(scene);scene.onBeforeDrawPhaseObservable.notifyObservers(scene);scene.onDisposeObservable.notifyObservers(scene);
 assert.equal(scene.onBeforeDrawPhaseObservable.observers.filter(o=>!o._willBeUnregistered).length,0);const later=effect(p,1);assert.equal(later.isReady(),false);
});

test('main.js: the cover stays while something in the picture waits for a program, draws nothing in vain meanwhile, and does not stay for ever',async()=>{
 const {readFileSync}=await import('node:fs'),text=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),body=/async function settleWorldBehindCover\([\s\S]*?\n\}/.exec(text)[0],helpers=/\nconst drawable=[\s\S]*?\n(?=\/\/ What stands behind the title's camera)/.exec(text)[0],most=Number(/const PROGRAM_COVER_MS=(\d+);/.exec(text)[1]);
 async function cover({wanted,travel=false,ready=()=>true,more=[],late=()=>false}){
  const clock={at:0},seen={renders:0,asked:0,rests:0},after=[],scene={isDisposed:false,meshes:[{isVisible:true,getTotalVertices:()=>3,isEnabled:()=>true,isReady:()=>{seen.asked++;return ready(clock.at);}},...more],render(){seen.renders++;for(const f of after)f();},onAfterRenderObservable:{add:f=>{after.push(f);return f;},remove(f){after.splice(after.indexOf(f),1);}}};
  const queue={get wanted(){return wanted(clock.at,seen.renders);},rest:async()=>{seen.rests++;}};
  const run=new Function('world','engine','programQueueFor','PROGRAM_COVER_MS','performance','requestAnimationFrame','setTimeout','clearTimeout','location','warmAdaptiveShadowsBehindCover','pictureTest','withoutWaiting','laterProgram',helpers+'return '+body)(
   {scene,gameplayV03:true},{},()=>queue,most,{now:()=>clock.at},f=>{queueMicrotask(()=>{clock.at+=16;f();});},()=>0,()=>{},{search:''},async()=>{},()=>mesh=>mesh.behind!==true,(engine,ask)=>ask(),late);
  await run(2500,travel);assert.equal(after.length,0);return {...seen,at:clock.at};
 }
 const quiet=await cover({wanted:()=>0});assert.ok(quiet.at<100);assert.equal(quiet.rests,1);
 // The first picture asks for programs that take four seconds: longer than the world's own wait.
 const long=await cover({wanted:(at,renders)=>renders>0&&at<4000?5:0});assert.ok(long.at>=4000&&long.at<4200,String(long.at));assert.ok(long.renders<=4,String(long.renders));assert.ok(long.asked<=4);
 // The next picture asks for others: they are waited for, too.
 const twice=await cover({wanted:(at,renders)=>renders===1&&at<3000||renders===2&&at<5000?2:0});assert.ok(twice.at>=5000&&twice.at<5200,String(twice.at));
 const never=await cover({wanted:()=>1});assert.ok(never.at>=most&&never.at<most+3000,String(never.at));
 // Without programs the wait is the one it always was.
 const slow=await cover({wanted:()=>0,ready:()=>false});assert.ok(slow.at>=2500&&slow.at<2540,String(slow.at));
 // The first load stays only for what is in the title's picture, and not for what is held up by programs nobody sees before the menu, whichever pass they are for. A journey stays for all of the map.
 const thing=(extra,...effects)=>({isVisible:true,getTotalVertices:()=>3,isEnabled:()=>true,isReady:()=>false,subMeshes:[{_drawWrappers:[null,...effects.map(effect=>({effect}))]}],...extra}),there={isReady:()=>true},hit={isReady:()=>false},body2={isReady:()=>false},late=effect=>effect===hit;
 assert.ok((await cover({wanted:()=>0,more:[thing({behind:true},body2)]})).at<100,'behind the camera');assert.ok((await cover({wanted:()=>0,travel:true,more:[thing({behind:true},body2)]})).at>1000,'after a journey one may turn round at once');
 assert.ok((await cover({wanted:()=>0,late,more:[thing({},there,hit)]})).at<100,'only for later');assert.ok((await cover({wanted:()=>0,late,more:[thing({},body2,hit)]})).at>=2500,'and something that is seen');assert.ok((await cover({wanted:()=>0,late,more:[thing({},there)]})).at>=2500,'a picture or a shape is missing');
});
