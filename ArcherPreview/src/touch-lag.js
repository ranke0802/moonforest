// From the finger to the picture, part by part (the author: under 50 ms; 2026-12-30). Written down only while a performance record runs; nothing is drawn
// sooner or later because of it.
//  wait   from the hand's own time stamp until the next picture began: the page hears of it (a running picture ends first), then the screen's next refresh
//  work   the script of that picture, the first that can show it
//  chip   until the graphics chip had finished it (asked at every refresh of the screen, so up to one refresh too much)
//  shown  the browser's own answer: until the picture was handed to the screen (Event Timing, in steps of 8 ms; from Safari there is none)
// What no page can know is the way through the panel after that. An action that starts when the finger LEAVES (dodge, light cut) has its row with 'pointerup'.
// Lifetime: one for the page; a few numbers a touch, at most KEPT rows; it holds the marks of the graphics chip for some refreshes only.
const KEPT=60,OPEN=6,KINDS=['pointerdown','pointerup','keydown'];
const middle=list=>{if(!list.length)return null;list.sort((a,b)=>a-b);return Math.round(list[list.length>>1]*10)/10;};
export class TouchLag{
 constructor({gl=()=>null,now=()=>performance.now()}={}){this.gl=gl;this.now=now;this.on=false;this.first=null;this.row=null;this.open=[];this.rows=[];this.taken=0;}
 follow(on){if(on===this.on)return;this.on=on;if(!on){this.first=null;this.row=null;this.drop();}}
 drop(){const gl=this.gl();for(const row of this.open){try{gl?.deleteSync?.(row.mark);}catch{/* gone with its context */}row.mark=null;}this.open.length=0;}
 // Of several before one picture the earliest counts.
 heard(event){
  if(!this.on||event.repeat||this.first!==null)return;const now=this.now(),at=event.timeStamp>0&&event.timeStamp<=now&&now-event.timeStamp<2000?event.timeStamp:now;
  this.first={kind:event.type,at,wait:null,work:null,chip:null,shown:null,mark:null,from:0};
 }
 begins(){if(this.first===null)return;const row=this.row=this.first;this.first=null;row.from=this.now();row.wait=row.from-row.at;}
 sent(){
  const row=this.row;if(row===null)return;this.row=null;const now=this.now(),gl=this.gl();row.work=now-row.from;row.from=now;
  if(this.rows.length>=KEPT)this.rows.shift();else this.taken=Math.min(this.taken,this.rows.length);this.rows.push(row);
  if(this.open.length<OPEN&&typeof gl?.fenceSync==='function'&&!gl.isContextLost?.()){row.mark=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(row.mark){gl.flush();this.open.push(row);}}
 }
 refreshed(){
  if(this.open.length===0)return;const gl=this.gl();if(!gl||gl.isContextLost?.()){this.drop();return;}
  while(this.open.length>0){const row=this.open[0],said=gl.clientWaitSync(row.mark,0,0);if(said!==gl.ALREADY_SIGNALED&&said!==gl.CONDITION_SATISFIED)return;row.chip=this.now()-row.from;gl.deleteSync(row.mark);row.mark=null;this.open.shift();}
 }
 // One entry of the browser's Event Timing.
 told(entry){if(!KINDS.includes(entry.name))return;for(let i=this.rows.length-1;i>=0;i--){const row=this.rows[i];if(row.kind===entry.name&&Math.abs(row.at-entry.startTime)<1.5){row.shown=entry.duration;return;}}}
 // What has come since the last question: the middle of each part, or null.
 take(){
  const rows=this.rows.filter(row=>row.told!==true&&row.mark===null&&row.work!==null);if(!rows.length)return null;for(const row of rows)row.told=true;
  const part=name=>middle(rows.map(row=>row[name]).filter(Number.isFinite));return {n:rows.length,down:rows.filter(row=>row.kind!=='pointerup').length,wait:part('wait'),work:part('work'),chip:part('chip'),shown:part('shown')};
 }
}
export function createTouchLag({doc=document,view=globalThis,gl,pace=null,now}={}){
 const lag=new TouchLag({gl,...(now?{now}:{})});
 for(const kind of KINDS)doc.addEventListener(kind,event=>lag.heard(event),{capture:true,passive:true});
 try{new view.PerformanceObserver(list=>{if(lag.on)for(const entry of list.getEntries())lag.told(entry);}).observe({type:'event',durationThreshold:16});}catch{/* not told here */}
 if(pace)pace.look=()=>lag.refreshed();
 return lag;
}
