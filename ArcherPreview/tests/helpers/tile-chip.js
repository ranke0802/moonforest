// What a phone's graphics chip has to put into memory and to fetch out of it for one picture.
//
// Such a chip draws in small tiles in a memory of its own. Whenever it is sent from one picture (frame buffer) to another it puts away what it has drawn, colour, depth, every sample; and when it comes back to one that was not
// wiped as the first thing it fetches all of that again. That traffic is a good part of what a picture costs there, and no number of draw calls or triangles shows it. This file reads the calls of WebGL2 and writes the visits down:
//   attachTiles(gl or its prototype,{canvas:{width,height,samples}}) -> books     books.picture(work) -> visits of what `work` draws     books.name(frame buffer, name)
//   (with {ledger} it listens to the books of gl-ledger.js instead: put it there before the engine is made)
// A visit: {name, width, height, samples, draws, fetched, stored (bytes), parts:[{part, bytes, fetched, stored, why}]}; a copy from one picture into another (blitFramebuffer, the resolve of samples) is a visit of its own.
// The rules, all of them the plainest reading of the standard (a driver may do better, never worse):
//   - binding alone costs nothing; a visit begins with the first wipe or draw and ends when another picture is drawn on, copied or read, or the picture is over
//   - a part that is wiped as a whole before the first draw is not fetched; neither is one that holds nothing (new, or let go with invalidateFramebuffer)
//   - at the end every part is put away, unless it was let go while the visit was open
//   - the canvas begins every picture wiped: the browser does that itself when it has shown the last one (preserveDrawingBuffer: false)
//   - a canvas with samples that says {joined: true} has them joined inside the tiles (Chrome on Android): one dot leaves them, not four
const C={FRAMEBUFFER:0x8D40,READ:0x8CA8,DRAW:0x8CA9,RENDERBUFFER:0x8D41,TEXTURE_2D:0x0DE1,COLOR0:0x8CE0,DEPTH:0x8D00,STENCIL:0x8D20,DEPTH_STENCIL:0x821A,COLOR_BIT:0x4000,DEPTH_BIT:0x100,STENCIL_BIT:0x400,SCISSOR:0x0C11,NONE:0,CANVAS_COLOR:0x1800,CANVAS_DEPTH:0x1801,CANVAS_STENCIL:0x1802,TEXTURE0:0x84C0};
// bytes a dot (and a sample)
const BYTES={0x8058:4,0x8C43:4,0x8051:4,0x8D62:2,0x8229:1,0x822B:2,0x881A:8,0x881B:8,0x8814:16,0x822D:2,0x822F:4,0x822E:4,0x8230:8,0x8C3A:4,0x8059:4,0x81A5:2,0x81A6:4,0x8CAC:4,0x88F0:4,0x8CAD:8,0x8D48:1};
const byType=(format,type)=>type===0x140B||type===0x8D61?8:type===0x1406?format===0x1902?4:16:format===0x84F9?type===0x8DAD?8:4:format===0x1902?type===0x1403?2:4:format===0x1903?1:4;
const DEEP=new Set([0x81A5,0x81A6,0x8CAC,0x88F0,0x8CAD,0x1902,0x84F9]),BOTH=new Set([0x88F0,0x8CAD,0x84F9]);

export function attachTiles(gl,{canvas={},ledger=null}={}){
 const own={},stores=new WeakMap(),frames=new WeakMap(),names=new WeakMap();let count=0;
 const store=thing=>{let s=stores.get(thing);if(!s)stores.set(thing,s={width:0,height:0,bytes:4,samples:1,holds:false,deep:false,both:false});return s;};
 const frame=f=>{if(f===null)return stage;let r=frames.get(f);if(!r)frames.set(f,r={id:++count,parts:new Map(),off:false});return r;};
 const stage={id:0,parts:new Map(),off:false};
 const lay=()=>{const {width=0,height=0,samples:asked=1,joined=false}=typeof canvas==='function'?canvas():canvas,samples=joined?1:asked,sheet=(bytes,deep)=>({width,height,bytes,samples,holds:false,deep,both:deep});stage.parts=new Map([['colour',sheet(4,false)],['depth',sheet(4,true)]]);};lay();
 let draw=null,read=null,texture=[],unit=0,buffer=null,scissor=false,colour=true,deep=true,visit=null,visits=null;
 const title=f=>f===null?'canvas':names.get(f)??'picture '+frame(f).id,sized=f=>{for(const s of frame(f).parts.values())return s;return {width:0,height:0,samples:1};};
 const bytes=s=>s.width*s.height*s.bytes*s.samples;
 function end(){
  if(!visit)return;const v=visit;visit=null;
  for(const [part,s] of v.of.parts){const p=v.parts.get(part);if(p.let)s.holds=false;else{p.stored=bytes(s);s.holds=true;}}
  visits?.push(told(v));
 }
 const told=v=>{const parts=[...v.parts].map(([part,p])=>({part,...p})),sum=k=>parts.reduce((a,p)=>a+p[k],0);return {name:v.name,width:v.width,height:v.height,samples:v.samples,draws:v.draws,fetched:sum('fetched'),stored:sum('stored'),parts};};
 function begin(){
  if(visit&&visit.frame===draw)return visit;end();const of=frame(draw),s=sized(draw);visit={frame:draw,of,name:title(draw),width:s.width,height:s.height,samples:s.samples,draws:0,parts:new Map([...of.parts].map(([part,s])=>[part,{bytes:s.bytes*s.samples,fetched:0,stored:0,wiped:false,let:false,seen:false}]))};return visit;
 }
 // the first draw: what was not wiped before it has to be there
 function open(){const v=begin();for(const [part,p] of v.parts)if(!p.seen){p.seen=true;const s=v.of.parts.get(part);if(!p.wiped&&s.holds)p.fetched=bytes(s);}return v;}
 const drawn=()=>{open().draws++;};
 const attach=(target,place,thing)=>{const f=target===C.READ?read:draw;if(f===null)return;const r=frame(f),part=place===C.COLOR0?'colour':place===C.DEPTH||place===C.DEPTH_STENCIL||place===C.STENCIL?'depth':'colour '+(place-C.COLOR0);if(visit?.of===r)end();if(thing)r.parts.set(part,store(thing));else r.parts.delete(part);};
 const letGo=(target,list)=>{
  const f=target===C.READ?read:draw,r=frame(f);for(const what of list){const part=what===C.COLOR0||what===C.CANVAS_COLOR?'colour':'depth',s=r.parts.get(part);if(!s)continue;
   // depth and stencil lie in one: only both together are let go
   if(part==='depth'&&s.both&&what!==C.DEPTH_STENCIL&&!(list.some(w=>w===C.DEPTH||w===C.CANVAS_DEPTH)&&list.some(w=>w===C.STENCIL||w===C.CANVAS_STENCIL)))continue;
   s.holds=false;if(visit?.of===r){const p=visit.parts.get(part);if(p){p.let=true;p.wiped=true;}}}
 };
 const on={
  bindFramebuffer(target,f){f??=null;if(target!==C.READ)draw=f;if(target!==C.DRAW)read=f;},
  activeTexture(u){unit=u-C.TEXTURE0;},bindTexture(target,t){if(target===C.TEXTURE_2D)texture[unit]=t??null;},bindRenderbuffer(_,b){buffer=b??null;},
  texImage2D(target,level,inner,...rest){const t=texture[unit];if(!t||target!==C.TEXTURE_2D||level)return;const [width,height,,format,type]=rest.length>=5?rest:[rest[2]?.width??0,rest[2]?.height??0,0,rest[0],rest[1]];Object.assign(store(t),{width,height,bytes:BYTES[inner]??byType(format,type),samples:1,holds:false,deep:DEEP.has(inner),both:BOTH.has(inner)});},
  texStorage2D(target,levels,inner,width,height){const t=texture[unit];if(t&&target===C.TEXTURE_2D)Object.assign(store(t),{width,height,bytes:BYTES[inner]??4,samples:1,holds:false,deep:DEEP.has(inner),both:BOTH.has(inner)});},
  renderbufferStorage(_,inner,width,height){if(buffer)Object.assign(store(buffer),{width,height,bytes:BYTES[inner]??4,samples:1,holds:false,deep:DEEP.has(inner),both:BOTH.has(inner)});},
  renderbufferStorageMultisample(_,samples,inner,width,height){if(buffer)Object.assign(store(buffer),{width,height,bytes:BYTES[inner]??4,samples:Math.max(1,samples),holds:false,deep:DEEP.has(inner),both:BOTH.has(inner)});},
  framebufferTexture2D(target,place,kind,t){attach(target,place,t);},framebufferRenderbuffer(target,place,_,b){attach(target,place,b);},framebufferTextureLayer(target,place,t){attach(target,place,t);},
  enable(what){if(what===C.SCISSOR)scissor=true;},disable(what){if(what===C.SCISSOR)scissor=false;},colorMask(...m){colour=m.every(Boolean);},depthMask(m){deep=!!m;},
  clear(bits){
   const v=begin(),whole=!scissor;
   for(const [part,p] of v.parts){const s=v.of.parts.get(part),asked=part==='depth'?(bits&C.DEPTH_BIT)!==0&&deep&&(!s.both||(bits&C.STENCIL_BIT)!==0):(bits&C.COLOR_BIT)!==0&&colour;if(asked&&whole&&!p.seen)p.wiped=true;}
   v.wipes=(v.wipes??0)+1;
  },
  drawArrays:drawn,drawElements:drawn,drawArraysInstanced:drawn,drawElementsInstanced:drawn,drawRangeElements:drawn,
  invalidateFramebuffer(target,list){letGo(target,list);},
  blitFramebuffer(x0,y0,x1,y1,X0,Y0,X1,Y1,bits){
   end();const a=frame(read),b=frame(draw),parts=[];for(const [bit,part] of [[C.COLOR_BIT,'colour'],[C.DEPTH_BIT,'depth']])if(bits&bit){const from=a.parts.get(part),to=b.parts.get(part);if(from&&to){parts.push({part,bytes:to.bytes*to.samples,fetched:bytes(from),stored:bytes(to)});to.holds=true;}}
   const s=sized(draw),sum=k=>parts.reduce((n,p)=>n+p[k],0);visits?.push({name:title(read)+' -> '+title(draw),copy:true,width:s.width,height:s.height,samples:s.samples,draws:0,fetched:sum('fetched'),stored:sum('stored'),parts});
  },
  readPixels(){end();},copyTexSubImage2D(target,level,x,y,X,Y,width,height){end();const s=frame(read).parts.get('colour'),t=texture[unit];if(s){const n=width*height*4;visits?.push({name:title(read)+' -> a copy',copy:true,width,height,samples:1,draws:0,fetched:bytes(s),stored:n,parts:[]});if(t)store(t).holds=true;}},
 };
 if(ledger)for(const name in on){const was=ledger.on[name];ledger.on[name]=(args,result)=>{was?.(args,result);on[name](...args);};}
 const wrap=gl=>{for(const name in on){own[name]=Object.getOwnPropertyDescriptor(gl,name);const was=gl[name];gl[name]=function(...a){const r=was?.apply(this,a);on[name](...a);return r;};}};if(gl)wrap(gl);
 return {
  /** The same books for another context, or for one whose functions have been put there anew. */
  wrap,
  name(f,text){if(f)names.set(f,text);},
  /** The visits of one picture. The canvas begins it as the browser hands it over: wiped. */
  picture(work){end();lay();visits=[];try{work();end();return visits;}finally{visits=null;visit=null;}},
  detach(){if(gl)for(const name in own){if(own[name])Object.defineProperty(gl,name,own[name]);else delete gl[name];}},
 };
}
/** What a list of visits comes to: bytes fetched and stored, together and for the visits as large as the canvas alone. */
export function traffic(visits,{width=0,height=0}={}){
 const o={visits:visits.length,fetched:0,stored:0,whole:0,wholeVisits:0};for(const v of visits){o.fetched+=v.fetched;o.stored+=v.stored;if(v.width===width&&v.height===height){o.wholeVisits++;o.whole+=v.fetched+v.stored;}}return o;
}
/** The same for people: one line a visit. */
export const lines=visits=>visits.map(v=>`${v.name.padEnd(34)} ${String(v.width+'x'+v.height).padEnd(10)} ${v.samples} sample${v.samples>1?'s':' '} ${String(v.draws).padStart(4)} draws  fetched ${(v.fetched/1e6).toFixed(2).padStart(6)}  stored ${(v.stored/1e6).toFixed(2).padStart(6)} MB  ${v.parts.map(p=>p.part+' '+(p.fetched/1e6).toFixed(1)+'/'+(p.stored/1e6).toFixed(1)).join(', ')}`);
