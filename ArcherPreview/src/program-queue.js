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
// Later: of the 166 programs a start asked for before the menu only 73 were ever drawn with until the menu stood (2026-12-30); the others are for a blow, a coin, a thing behind the camera. On the S23 each takes about 60 ms, and every build of the game
// brings new texts. The list of a start says which those are (program-lists.js isLater), and whoever prepares something says whether he can do without waiting for it (withoutWaiting()). If both is so, the program waits in a lane of its own: it is built
// when there is nothing else to do, by itself, and nobody stays for it (laterProgram()). When the menu stands (release()) that is over: what is left comes one at a time, with a pause after each, or with everything else under the next cover. A picture that
// needs one all the same gets it on the spot, as ever.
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
// While the game starts with a list that says what is needed (`light`), all of it is needed, in this order, and nobody asks the driver anything meanwhile: `startMs`. How long a program takes is told by the quickest batch there was: the script sees that one is
// through only when it comes by, and in a start it comes late (modelled phone, 2026-12-30: three in a batch, and the graphics process stood still for half of the start).
// With the extension (computers) the driver builds many side by side, each on a core of its own, and tells of each by itself: `side` of them are under way at a time (all that a start needs: whoever holds some back has to come again, and the start's own
// long tasks let nobody come for a second or two) and no one waits for another. Handing over may take the script `handMs` at a time: a driver that has had the programs before takes each one in at once instead of putting it aside, and whoever gives him
// two hundred stands still for 0.4 s (author's PC, second visit); what is left follows in the next turns. In batches the ground's program, ten seconds on
// a chip that has never had it, would have kept eleven others waiting, and all that come after them (author's PC, 2026-12-30: 197 programs at once are through after 2.2 s but for that one; one after the other 28 s).
export const BATCH=Object.freeze({play:1,covered:3,most:8,coveredMs:240,aheadMost:12,aheadMs:420,startMost:16,startMs:900,side:256,handMs:30});
const POLL_MS=4,VERSION='#version 300 es\n#define WEBGL2 \n';
const queues=new WeakMap();
export const programQueueFor=engine=>queues.get(engine)??null;
/** What `ask` asks for is not waited for if nobody sees it before the menu. */
export function withoutWaiting(engine,ask){const queue=queues.get(engine);if(!queue?.light)return ask();queue.free++;try{return ask();}finally{queue.free--;}}
/** Is this program one of those nobody stays for? */
export const laterProgram=effect=>!!effect&&queues.get(effect.getEngine?.()??effect._engine)?.isLate(effect)===true;
/** Where the player looks, one that nobody waits for comes after this many ms, and after one and a half times what the last one took. */
export const LATER_PAUSE=Object.freeze({least:24,most:150});
/** In play, remaining known-ahead programs (monsters, cutscenes) trickle one at a time on this calm cadence so they never trigger synchronous atOnce stalls. */
export const AHEAD_PLAY_PAUSE=Object.freeze({initial:300,least:180,most:400});
/** The text the driver is given for one half of a program (Babylon 9.31 thinEngine.functions.js CompileShader). */
export const programText=(source,defines)=>VERSION+(defines?defines+'\n':'')+source;

export function installProgramQueue(engine,{on=fastOn('programs'),covered=()=>false,timer=(f,ms)=>setTimeout(f,ms),now=()=>performance.now()}={}){
 const gl=engine?._gl,stats={mode:'off',asked:0,ahead:0,hits:0,waitedFor:0,built:0,batches:0,failed:0,buildMs:0,answerMs:0,dropped:0,atOnce:0,atOnceMs:0,atOnceMaxMs:0,later:0,laterBuilt:0,aheadPlayBuilt:0};
 const off={stats,offer:()=>0,drop:()=>0,flush(){},trickle(){},prime:()=>0,rest:async()=>true,watch(){},release(){},isLate:()=>false,light:false,free:0,onAsk:null,isLater:null,get idle(){return true;},get waiting(){return 0;},get wanted(){return 0;}};
 // That a depth only ever lies deeper than the surface (the wood of a crown near the lens, v03/look/trees-glsl.js woodFragment) can be told to the chip where the browser knows the word. It has to be turned on before the first program is built,
 // those that are built ahead too.
 gl?.getExtension?.('EXT_conservative_depth');
 if(!on||!gl?.fenceSync||!gl.getSyncParameter||!(engine.webGLVersion>1))return off;
 // With the extension the engine never waits: its own way stays, and only programs built ahead are handed out.
 const native=!!engine._caps?.parallelShaderCompile;stats.mode=native?'extension':'fence';
 const plain={context:engine.createPipelineContext.bind(engine),program:engine.createShaderProgram.bind(engine),link:engine._createShaderProgram.bind(engine),compiled:engine._isRenderingStateCompiled.bind(engine),remove:engine._deletePipelineContext.bind(engine)};
 const owned=new WeakMap();          // pipeline context -> {row,args,done}
 const spare=new Map();              // vertex text -> fragment text -> rows nobody has asked for yet (the same pair may be wanted twice: a program holds its own uniforms)
 const shaders=new Map();            // text -> {shader,left}: one compiled half serves every program of the queue that has it
 const late=new WeakSet();          // pipeline contexts of the programs nobody stays for
 let slow=[],slowAt=0,released=false,trickling=false; // those of them that are still to be built (without the extension), and when the next may come
 let wanted=[],ahead=[],batch=null,fence=null,started=0,ticking=null,turn=0,quickest=Infinity,lost=false,held=false,scene=null,picture=false;
 const spares=(v,f)=>spare.get(v)?.get(f);

 const count=(kind,text)=>{const key=kind+text,known=shaders.get(key);if(known)known.left++;else shaders.set(key,{shader:null,left:1});};
 const uncount=(kind,text)=>{const key=kind+text,known=shaders.get(key);if(known&&--known.left<=0){if(known.shader)gl.deleteShader(known.shader);shaders.delete(key);}};
 const half=(kind,text)=>{
  const known=shaders.get(kind+text);if(known.shader)return known.shader;
  const shader=known.shader=gl.createShader(kind==='v'?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER);
  gl.shaderSource(shader,text);gl.compileShader(shader);return shader;
 };
 const row=(v,f)=>{count('v',v);count('f',f);return {v,f,sv:null,sf:null,program:gl.createProgram(),state:QUEUED,taken:false,later:false,gone:false};};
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
  // Nothing the engine waits for: one known beforehand behind a cover, or one calm trickle item in play after trickle() is enabled.
  const canAheadPlay=trickling&&!hidden&&!held&&!picture&&!batch&&!next.length&&!slow.length&&ahead.length>0&&now()>=slowAt;
  if(!room){if(native)most=hidden?BATCH.side-(batch?.length??0):canAheadPlay?1:0;else if(next.length)most=0;else if(hidden)most=queue.light?Math.max(BATCH.covered,Math.min(BATCH.startMost,Math.round(BATCH.startMs/Math.max(4,quickest<Infinity?quickest:60)))):size(BATCH.aheadMs,BATCH.aheadMost);else if(canAheadPlay)most=1;}
  while(next.length<most&&ahead.length&&(hidden||canAheadPlay)&&!held){const item=ahead.shift();if(item.gone||item.taken||item.state!==QUEUED)continue;if(canAheadPlay)item.aheadPlay=true;next.push(item);}
  // One that nobody waits for, when there is nothing else.
  if(!room&&!batch&&!next.length&&mayLate(hidden))while(slow.length&&!next.length){const item=slow.shift();if(item.gone)spent(item);else if(item.state===QUEUED)next.push(item);}
  if(!next.length)return 0;
  if(!batch)started=now();
  const fenceHand=!native&&fastOn('fencehand');
  for(let k=0,from=now();k<next.length;k++){
   const item=next[k];link(item);if(!native){gl.validateProgram(item.program);if(item!==next.at(-1))gl.flush();}
   if((native||fenceHand)&&k+1<next.length&&now()-from>BATCH.handMs){const rest=next.splice(k+1);wanted.unshift(...rest.filter(one=>one.taken));ahead.unshift(...rest.filter(one=>!one.taken));break;}
  }
  if(!native){if(fence)gl.deleteSync(fence);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);}
  gl.flush();
  // The driver keeps what a program needs of a deleted half until the program is gone.
  for(const item of next)spent(item);
  if(batch)batch.push(...next);else{batch=next;stats.batches++;}
  tick();return next.length;
 }
 const mayLate=hidden=>slow.length>0&&(hidden?!held:now()>=slowAt);
 const through=item=>native?!!gl.getProgramParameter(item.program,engine._caps.parallelShaderCompile?.COMPLETION_STATUS_KHR):true;
 function look(){
  if(!batch)return;
  if(gl.isContextLost()){lose();return;}
  if(native){
   const there=batch.filter(item=>item.gone||through(item));if(!there.length)return;
   const at=now(),rest=batch.filter(item=>!there.includes(item));batch=rest.length?rest:null;stats.buildMs+=batch?0:at-started;for(const item of there)if(!item.gone&&item.state===BUILDING){if(item.aheadPlay){stats.aheadPlayBuilt++;slowAt=Math.max(slowAt,at+AHEAD_PLAY_PAUSE.least);}answer(item);}stats.answerMs+=now()-at;return;
  }
  {if(gl.getSyncParameter(fence,gl.SYNC_STATUS)!==gl.SIGNALED)return;gl.deleteSync(fence);fence=null;}
  const rows=batch,at=now();batch=null;stats.buildMs+=at-started;if(rows.length>=BATCH.covered)quickest=Math.min(quickest,(at-started)/rows.length);
  if(rows[0]?.later){stats.laterBuilt++;slowAt=at+Math.max(LATER_PAUSE.least,Math.min(LATER_PAUSE.most,1.5*(at-started)));}
  else if(rows[0]?.aheadPlay){stats.aheadPlayBuilt++;slowAt=at+Math.max(AHEAD_PLAY_PAUSE.least,Math.min(AHEAD_PLAY_PAUSE.most,2*(at-started)));}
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
  if(item.state===QUEUED){for(const lane of [wanted,slow]){const place=lane.indexOf(item);if(place>=0){lane.splice(place,1);break;}}link(item);spent(item);}
  answer(item);
  const ms=now()-at;stats.atOnce++;stats.atOnceMs+=ms;if(ms>stats.atOnceMaxMs)stats.atOnceMaxMs=ms;
 }
 function discard(item){unspare(item);if(!item.gone){item.gone=true;gl.deleteProgram(item.program);}spent(item);}
 // When the next look is due. Whoever needs it sooner (somebody waits, and the last one was a pause between two that nobody waits for) gets it sooner.
 function tick(){
  if(lost)return;
  const hidden=covered(),busy=wanted.length>0||ahead.length>0&&hidden&&!held,aheadPlay=trickling&&!hidden&&!held&&ahead.length>0;
  const wait=batch?POLL_MS:busy?0:slow.length?(hidden?POLL_MS:Math.max(POLL_MS,Math.min(LATER_PAUSE.most,slowAt-now()))):aheadPlay?Math.max(POLL_MS,Math.min(AHEAD_PLAY_PAUSE.most,slowAt-now())):0,due=now()+wait;
  if(ticking!==null&&ticking<=due)return;ticking=due;const mine=++turn;
  timer(()=>{if(mine!==turn)return;ticking=null;if(lost||engine.isDisposed)return;look();if(!batch||native)give();const h=covered();if(batch||wanted.length||ahead.length&&!held&&(h||trickling)||slow.length)tick();},wait);
 }
 // The context is gone and everything in it: from here on the engine's own way, which also rebuilds what was drawn with.
 function lose(){
  if(lost)return;lost=true;trickling=false;stats.mode='lost';batch=fence=null;wanted=[];ahead=[];slow=[];spare.clear();shaders.clear();
  for(const key of ['createPipelineContext','createShaderProgram','_createShaderProgram','_isRenderingStateCompiled','_deletePipelineContext'])delete engine[key];
 }

 engine.createPipelineContext=processing=>{
  const context=plain.context(processing);
  if(!native&&!getStateObject(gl).disableParallelShaderCompile)context.isParallelCompiled=true;
  return context;
 };
 engine.createShaderProgram=(context,vertex,fragment,defines,target,feedback=null)=>{
  if(lost||feedback||target&&target!==gl||!context.isParallelCompiled){if(!native)context.isParallelCompiled=false;return plain.program(context,vertex,fragment,defines,target,feedback);}
  const v=programText(vertex,defines),f=programText(fragment,defines),rows=spares(v,f);stats.asked++;const name=queue.onAsk?.(v,f),later=queue.free>0&&!released&&queue.isLater?.(name)===true;
  if(later){late.add(context);stats.later++;}
  let item=rows?.[0];
  if(item){unspare(item);stats.hits++;if(item.state!==DONE)stats.waitedFor++;}
  else{
   if(native)return plain.program(context,vertex,fragment,defines,target,feedback);
   engine.onBeforeShaderCompilationObservable.notifyObservers(engine);
   item=row(v,f);
   engine.onAfterShaderCompilationObservable.notifyObservers(engine);
  }
  item.taken=true;item.later=later;if(item.state===QUEUED)(later?slow:wanted).push(item);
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
 engine.onDisposeObservable?.addOnce(()=>{lost=true;spare.clear();shaders.clear();wanted=[];ahead=[];slow=[];});

 const queue={
  stats,
  /** Called with both texts of every program the engine asks for (program-lists.js writes them down); what it returns is told to onGone when that program is let go. */
  onAsk:null,onGone:null,
  /** isLater(what onAsk returned): nobody sees this program before the menu (program-lists.js). light: there is such a list and the menu does not stand yet. free: somebody asks who need not wait (withoutWaiting). */
  isLater:null,light:false,free:0,
  isLate:effect=>!released&&late.has(effect?._pipelineContext),
  /** The menu stands: from here on everything that is asked for is waited for by whoever wants it. What was left for later comes one by one. */
  release(){released=true;queue.light=false;if(slow.length)tick();},
  /** Programs to build while there is time, in the order they will be wanted. Returns how many were taken in. */
  offer(texts){
   if(lost)return 0;let taken=0;
   for(const [v,f] of texts){const item=row(v,f);item.sv=v;item.sf=f;keepSpare(item);ahead.push(item);taken++;}
   stats.ahead+=taken;if(taken)tick();return taken;
  },
  /** Lets go of what was offered and not asked for, but for those that `keep(vertex text, fragment text)` names. */
  drop(keep=null){let n=0;for(const by of [...spare.values()])for(const rows of [...by.values()])for(const item of [...rows]){if(keep?.(item.sv,item.sf))continue;if(item.state===BUILDING)item.gone=true,unspare(item),gl.deleteProgram(item.program);else discard(item);n++;}ahead=ahead.filter(item=>!item.gone);stats.dropped+=n;return n;},
  /** A cover has come: on with what is known, and with what was left for later. */
  flush(){held=false;if(released&&slow.length){for(const item of slow)item.later=false;wanted.push(...slow);slow=[];}tick();},
  /** The cover has lifted into live play: calmly trickle remaining known-ahead programs one at a time on idle GPU slots. */
  trickle(){if(lost||!fastOn('trickle'))return;held=false;trickling=true;slowAt=Math.max(slowAt,now()+AHEAD_PLAY_PAUSE.initial);if(ahead.length)tick();},
  /**
   * The cover is about to go: nothing more is built ahead until the next one comes, and what is under way is waited for (`room` ms at most). A program
   * that the first seen picture asks for would otherwise wait for a whole batch. Resolves whether the graphics process is free.
   */
  async rest(room=400){held=true;trickling=false;const end=now()+room;while(batch&&!lost&&now()<end)await new Promise(go=>timer(go,POLL_MS));return !batch;},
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
  get wanted(){let n=wanted.length;if(batch)for(const item of batch)if(item.taken&&!item.later)n++;return lost?0:n;},
  get idle(){return !batch&&!wanted.length&&!ahead.length&&!slow.length;},
  get waiting(){return wanted.length+ahead.length+slow.length+(batch?.length??0);},
 };
 queues.set(engine,queue);return queue;
}
