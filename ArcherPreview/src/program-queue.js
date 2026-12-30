// Shader programs without standing still (2026-12-30).
//
// The S23's browser has no KHR_parallel_shader_compile (every record says so). There the engine asks each new program at once whether it
// is linked, and the answer comes only when the driver is through: the script thread stands still for the whole build, 40 to 60 ms a
// program, about a hundred programs before the menu.
//
// Here the build is handed to the graphics process and nobody asks before it is done:
//  - a program the engine wants goes into a queue and is reported "not ready yet", as on a computer that has the extension;
//  - the queue gives the graphics process a small batch, then a fence. validateProgram makes the driver finish the link in its own time
//    (a link is otherwise finished only by the first question, which waits: measured 20 to 50 ms after the fence, 2026-12-30);
//  - when the fence is through, the answers the engine will want (link status, places of uniforms, blocks and attributes) are read once.
//    The browser keeps them, so later questions do not wait for whatever is being built by then.
// A question asked while a batch is being built waits for that batch: that is why batches are small and why the next one is given only
// after the answers of the last were read.
//
// In play, while a frame is being drawn, nothing is left out: a program such a frame asks for (`watch`) is finished on the spot, as the
// engine does it, so a thing in view is there in the same frame as before. Only what is prepared outside of the drawing is not waited for:
// the game puts such things into the picture when they are ready. Behind a cover nobody sees a frame; there everything goes through the
// queue, and the cover waits for it (main.js settleWorldBehindCover).
//
// Ahead: texts known beforehand (program-lists.js) are built while there is nothing else to do for the graphics process. When the engine
// asks for the very same two texts, it is given that program. Texts are compared whole; one that is not in the list is built as usual.
//
// Falls back to the engine's own way, never to something wrong: a context loss, a program that does not link, transform feedback, raw
// programs, a browser without WebGL 2. Switch: ?fast-programs=0 (or ?fast=0).
import {getStateObject} from '@babylonjs/core/Engines/thinEngine.functions.js';
import {fastOn} from './fast-switch.js';

const QUEUED=0,BUILDING=1,DONE=2,FAILED=3;
// How many programs one batch holds: alone while the player is looking (one build is one late picture). Behind a cover as many as take about `coveredMs`
// there: the script thread has long tasks of its own, and between two batches the graphics process has nothing to do until the script looks again
// (whole start in Node, 2026-12-30: a third of its time was lost with three in a batch). Each is handed over by itself (flush), so the browser can draw the page in between.
// What is only known beforehand comes in larger ones (`aheadMs`): nobody waits for its first program, and nothing that is waited for shares a batch with it.
// With the extension (computers) the driver builds many side by side, each on a core of its own, and tells of each by itself: `side` of them are under way at a time (all that a start needs: whoever holds some back has to come again, and the start's own
// long tasks let nobody come for a second or two) and no one waits for another. In batches the ground's program, ten seconds on
// a chip that has never had it, would have kept eleven others waiting, and all that come after them (author's PC, 2026-12-30: 197 programs at once are through after 2.2 s but for that one; one after the other 28 s).
export const BATCH=Object.freeze({play:1,covered:3,most:8,coveredMs:240,aheadMost:12,aheadMs:420,side:256});
const POLL_MS=4,VERSION='#version 300 es\n#define WEBGL2 \n';
const queues=new WeakMap();
export const programQueueFor=engine=>queues.get(engine)??null;
/** The text the driver is given for one half of a program (Babylon 9.31 thinEngine.functions.js CompileShader). */
export const programText=(source,defines)=>VERSION+(defines?defines+'\n':'')+source;

export function installProgramQueue(engine,{on=fastOn('programs'),covered=()=>false,timer=(f,ms)=>setTimeout(f,ms),now=()=>performance.now()}={}){
 const gl=engine?._gl,stats={mode:'off',asked:0,ahead:0,hits:0,waitedFor:0,built:0,batches:0,failed:0,buildMs:0,answerMs:0,dropped:0,atOnce:0,atOnceMs:0,atOnceMaxMs:0};
 const off={stats,offer:()=>0,drop:()=>0,flush(){},prime:()=>0,rest:async()=>true,watch(){},onAsk:null,get idle(){return true;},get waiting(){return 0;},get wanted(){return 0;}};
 if(!on||!gl?.fenceSync||!gl.getSyncParameter||!(engine.webGLVersion>1))return off;
 // With the extension the engine never waits: its own way stays, and only programs built ahead are handed out.
 const native=!!engine._caps?.parallelShaderCompile;stats.mode=native?'extension':'fence';
 const plain={context:engine.createPipelineContext.bind(engine),program:engine.createShaderProgram.bind(engine),link:engine._createShaderProgram.bind(engine),compiled:engine._isRenderingStateCompiled.bind(engine),remove:engine._deletePipelineContext.bind(engine)};
 const owned=new WeakMap();          // pipeline context -> {row,args,done}
 const spare=new Map();              // vertex text -> fragment text -> rows nobody has asked for yet (the same pair may be wanted twice: a program holds its own uniforms)
 const shaders=new Map();            // text -> {shader,left}: one compiled half serves every program of the queue that has it
 let wanted=[],ahead=[],batch=null,fence=null,started=0,ticking=false,lost=false,held=false,scene=null,picture=false;
 const spares=(v,f)=>spare.get(v)?.get(f);

 const count=(kind,text)=>{const key=kind+text,known=shaders.get(key);if(known)known.left++;else shaders.set(key,{shader:null,left:1});};
 const uncount=(kind,text)=>{const key=kind+text,known=shaders.get(key);if(known&&--known.left<=0){if(known.shader)gl.deleteShader(known.shader);shaders.delete(key);}};
 const half=(kind,text)=>{
  const known=shaders.get(kind+text);if(known.shader)return known.shader;
  const shader=known.shader=gl.createShader(kind==='v'?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER);
  gl.shaderSource(shader,text);gl.compileShader(shader);return shader;
 };
 const row=(v,f)=>{count('v',v);count('f',f);return {v,f,sv:null,sf:null,program:gl.createProgram(),state:QUEUED,taken:false,gone:false};};
 // The texts are let go with the build: only the program stays.
 const spent=item=>{if(item.v===null)return;uncount('v',item.v);uncount('f',item.f);item.v=item.f=null;};
 const keepSpare=item=>{let by=spare.get(item.sv);if(!by){by=new Map();spare.set(item.sv,by);}const rows=by.get(item.sf);if(rows)rows.push(item);else by.set(item.sf,[item]);};
 const unspare=item=>{
  const by=item.sv===null?null:spare.get(item.sv),rows=by?.get(item.sf);if(rows){const at=rows.indexOf(item);if(at>=0)rows.splice(at,1);if(!rows.length)by.delete(item.sf);if(!by.size)spare.delete(item.sv);}
  item.sv=item.sf=null;
 };

 const link=item=>{const v=half('v',item.v),f=half('f',item.f);gl.attachShader(item.program,v);gl.attachShader(item.program,f);gl.linkProgram(item.program);item.state=BUILDING;};
 function give(room=0){
  if(batch&&!room&&!native||lost)return 0;
  const mean=stats.built>=6?stats.buildMs/stats.built:0,hidden=covered(),size=(ms,limit)=>mean>0?Math.max(BATCH.covered,Math.min(limit,Math.round(ms/mean))):BATCH.covered,next=[];
  let most=room||(native?Infinity:hidden?size(BATCH.coveredMs,BATCH.most):BATCH.play);
  while(next.length<most&&wanted.length){const item=wanted.shift();if(item.gone){spent(item);continue;}next.push(item);}
  // Nothing the engine waits for: one known beforehand, and only where nobody is looking.
  if(!room){if(native)most=hidden?BATCH.side-(batch?.length??0):0;else if(next.length)most=0;else if(hidden)most=size(BATCH.aheadMs,BATCH.aheadMost);}
  while(next.length<most&&ahead.length&&hidden&&!held){const item=ahead.shift();if(item.gone||item.taken||item.state!==QUEUED)continue;next.push(item);}
  if(!next.length)return 0;
  if(!batch)started=now();
  for(const item of next){link(item);if(!native){gl.validateProgram(item.program);if(item!==next.at(-1))gl.flush();}}
  if(!native){if(fence)gl.deleteSync(fence);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);}
  gl.flush();
  // The driver keeps what a program needs of a deleted half until the program is gone.
  for(const item of next)spent(item);
  if(batch)batch.push(...next);else{batch=next;stats.batches++;}
  tick();return next.length;
 }
 const through=item=>native?!!gl.getProgramParameter(item.program,engine._caps.parallelShaderCompile?.COMPLETION_STATUS_KHR):true;
 function look(){
  if(!batch)return;
  if(gl.isContextLost()){lose();return;}
  if(native){
   const there=batch.filter(item=>item.gone||through(item));if(!there.length)return;
   const at=now(),rest=batch.filter(item=>!there.includes(item));batch=rest.length?rest:null;stats.buildMs+=batch?0:at-started;for(const item of there)if(!item.gone&&item.state===BUILDING)answer(item);stats.answerMs+=now()-at;return;
  }
  {if(gl.getSyncParameter(fence,gl.SYNC_STATUS)!==gl.SIGNALED)return;gl.deleteSync(fence);fence=null;}
  const rows=batch,at=now();batch=null;stats.buildMs+=at-started;
  for(const item of rows)if(!item.gone&&item.state===BUILDING)answer(item);
  stats.answerMs+=now()-at;
 }
 function answer(item){
  if(gl.getProgramParameter(item.program,gl.LINK_STATUS)){
   gl.getUniformLocation(item.program,'world');gl.getUniformBlockIndex(item.program,'Scene');gl.getAttribLocation(item.program,'position');
   item.state=DONE;stats.built++;
  }else{item.state=FAILED;stats.failed++;if(!item.taken)discard(item);}
 }
 // The picture under way needs it and is looked at: the driver is asked at once and the script waits, as it always did.
 const needed=()=>!native&&(picture||scene?._intermediateRendering===true)&&!covered();
 function atOnce(item){
  const at=now();
  if(item.state===QUEUED){const place=wanted.indexOf(item);if(place>=0)wanted.splice(place,1);link(item);spent(item);}
  answer(item);
  const ms=now()-at;stats.atOnce++;stats.atOnceMs+=ms;if(ms>stats.atOnceMaxMs)stats.atOnceMaxMs=ms;
 }
 function discard(item){unspare(item);if(!item.gone){item.gone=true;gl.deleteProgram(item.program);}spent(item);}
 function tick(){
  if(ticking||lost)return;ticking=true;
  timer(()=>{ticking=false;if(lost||engine.isDisposed)return;look();if(!batch||native)give();if(batch||wanted.length||ahead.length&&covered()&&!held)tick();},batch?POLL_MS:0);
 }
 // The context is gone and everything in it: from here on the engine's own way, which also rebuilds what was drawn with.
 function lose(){
  if(lost)return;lost=true;stats.mode='lost';batch=fence=null;wanted=[];ahead=[];spare.clear();shaders.clear();
  for(const key of ['createPipelineContext','createShaderProgram','_createShaderProgram','_isRenderingStateCompiled','_deletePipelineContext'])delete engine[key];
 }

 engine.createPipelineContext=processing=>{
  const context=plain.context(processing);
  if(!native&&!getStateObject(gl).disableParallelShaderCompile)context.isParallelCompiled=true;
  return context;
 };
 engine.createShaderProgram=(context,vertex,fragment,defines,target,feedback=null)=>{
  if(lost||feedback||target&&target!==gl||!context.isParallelCompiled){if(!native)context.isParallelCompiled=false;return plain.program(context,vertex,fragment,defines,target,feedback);}
  const v=programText(vertex,defines),f=programText(fragment,defines),rows=spares(v,f);stats.asked++;const name=queue.onAsk?.(v,f);
  let item=rows?.[0];
  if(item){unspare(item);stats.hits++;if(item.state!==DONE)stats.waitedFor++;}
  else{
   if(native)return plain.program(context,vertex,fragment,defines,target,feedback);
   engine.onBeforeShaderCompilationObservable.notifyObservers(engine);
   item=row(v,f);
   engine.onAfterShaderCompilationObservable.notifyObservers(engine);
  }
  item.taken=true;if(item.state===QUEUED)wanted.push(item);
  context.program=item.program;context.context=gl;
  owned.set(context,{row:item,args:[vertex,fragment,defines],done:false,name});tick();
  return item.program;
 };
 // Every program that does not come through the queue is linked and asked at once, as before.
 engine._createShaderProgram=(context,...rest)=>{if(!native&&!owned.has(context))context.isParallelCompiled=false;return plain.link(context,...rest);};
 engine._isRenderingStateCompiled=context=>{
  const mine=owned.get(context);if(!mine)return plain.compiled(context);
  if(engine.isDisposed||context._isDisposed||lost)return false;
  if(mine.done)return true;
  const item=mine.row;
  if((item.state===QUEUED||item.state===BUILDING)&&needed()&&!gl.isContextLost())atOnce(item);
  else if(item.state===BUILDING)look();
  if(item.state===QUEUED||item.state===BUILDING){tick();return false;}
  if(item.state===FAILED){
   // The engine's own way from the beginning, with its messages. What it says is said again at every question, as it does itself:
   // materials swallow the first, and the effect's own watch has to hear it to take its fallback.
   if(!mine.error){
    const action=context.onCompiled;context.onCompiled=undefined;context.isParallelCompiled=false;gl.deleteProgram(item.program);
    try{plain.program(context,...mine.args,gl,null);mine.done=true;}catch(error){mine.error=error;}
    context.isParallelCompiled=true;
    if(mine.done){action?.();return true;}
    context.onCompiled=action;
   }
   throw mine.error;
  }
  mine.done=true;mine.args=null;engine._finalizePipelineContext(context);return true;
 };
 engine._deletePipelineContext=context=>{const mine=owned.get(context);if(mine){if(mine.row.state!==DONE)mine.row.gone=true;queue.onGone?.(mine.name);}plain.remove(context);};
 engine.onDisposeObservable?.addOnce(()=>{lost=true;spare.clear();shaders.clear();wanted=[];ahead=[];});

 const queue={
  stats,
  /** Called with both texts of every program the engine asks for (program-lists.js writes them down); what it returns is told to onGone when that program is let go. */
  onAsk:null,onGone:null,
  /** Programs to build while there is time, in the order they will be wanted. Returns how many were taken in. */
  offer(texts){
   if(lost)return 0;let taken=0;
   for(const [v,f] of texts){const item=row(v,f);item.sv=v;item.sf=f;keepSpare(item);ahead.push(item);taken++;}
   stats.ahead+=taken;if(taken)tick();return taken;
  },
  /** Lets go of what was offered and not asked for, but for those that `keep(vertex text, fragment text)` names. */
  drop(keep=null){let n=0;for(const by of [...spare.values()])for(const rows of [...by.values()])for(const item of [...rows]){if(keep?.(item.sv,item.sf))continue;if(item.state===BUILDING)item.gone=true,unspare(item),gl.deleteProgram(item.program);else discard(item);n++;}ahead=ahead.filter(item=>!item.gone);stats.dropped+=n;return n;},
  /** A cover has come: on with what is known. */
  flush(){held=false;tick();},
  /**
   * The cover is about to go: nothing more is built ahead until the next one comes, and what is under way is waited for (`room` ms at most). A program
   * that the first seen picture asks for would otherwise wait for a whole batch. Resolves whether the graphics process is free.
   */
  async rest(room=400){held=true;const end=now()+room;while(batch&&!lost&&now()<end)await new Promise(go=>timer(go,POLL_MS));return !batch;},
  /**
   * Before a long piece of the script's own work behind a cover, in which nobody can look after the queue: enough for about `ms` is handed over at once
   * (at most `most` programs). Whoever then asks the driver something waits for all of it, so only where nothing of the kind follows. With the extension nobody waits: all of it.
   */
  prime(ms,most=24){if(lost||!covered())return 0;if(native)return give(BATCH.side);const mean=stats.built>=6?stats.buildMs/stats.built:40;return give(Math.max(1,Math.min(most,Math.round(ms/Math.max(4,mean)))));},
  /** The scene whose pictures the player looks at: between these two moments (and while its render targets are drawn) nothing may be missing. */
  watch(value){
   const before=value.onBeforeDrawPhaseObservable.add(()=>{picture=true;}),after=value.onAfterCameraRenderObservable.add(()=>{picture=false;});scene=value;
   value.onDisposeObservable.addOnce(()=>{value.onBeforeDrawPhaseObservable.remove(before);value.onAfterCameraRenderObservable.remove(after);if(scene===value)scene=null;picture=false;});
  },
  /** Programs the engine waits for (not those built ahead): a cover stays up for them. */
  get wanted(){let n=wanted.length;if(batch)for(const item of batch)if(item.taken)n++;return lost?0:n;},
  get idle(){return !batch&&!wanted.length&&!ahead.length;},
  get waiting(){return wanted.length+ahead.length+(batch?.length??0);},
 };
 queues.set(engine,queue);return queue;
}
