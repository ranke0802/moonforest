// The browser's own list of main-thread tasks of 50 ms or more (PerformanceObserver
// 'longtask'), kept for the frame recording. The recording shows long frame intervals with
// no work measured inside the frame (phone, 2026-11-20: while scenery is prepared); those
// are tasks outside the frame loop, and this says when they ran and how long. The last
// `limit` tasks only; nothing is measured by this code itself.
// Where the browser has 'long-animation-frame' it also names the scripts inside the slow
// frames (callback kind, function, bundle file and position): a long task alone says when,
// not what. Frames of `frameMs` or more, the last `frameLimit`, four largest scripts each.
// 2026-12-05: 40 records from phones and PCs carried 113 long tasks and not one such frame. The
// record now says how many frames the browser delivered at all and the longest (frameSeen,
// frameMaxMs), and whose task each long task was (byContext: 'self' is this document; anything
// else is another frame or the browser on the same thread), so an empty list can be read.
const short=text=>String(text??'').replace(/blob:[^"\]\s]+/g,'blob').replace(/https?:\/\/[^"\]\s]*\//g,'').slice(0,48);
export function createLongTaskLog({limit=60,frameLimit=40,frameMs=60,Observer=globalThis.PerformanceObserver}={}){
  const tasks=[],frames=[],contexts=new Map();let observer=null,frameObserver=null,total=0,totalMs=0,frameSeen=0,frameMaxMs=0;
  try{
    if(typeof Observer==='function'&&(Observer.supportedEntryTypes??[]).includes('longtask')){
      observer=new Observer(list=>{for(const entry of list.getEntries()){total++;totalMs+=entry.duration;const context=String(entry.name||'unknown').slice(0,32),row=contexts.get(context)??(contexts.size<8?contexts.set(context,{count:0,ms:0}).get(context):null);if(row){row.count++;row.ms+=entry.duration;}tasks.push(Math.round(entry.startTime),Math.round(entry.duration));if(tasks.length>limit*2)tasks.splice(0,2);}});
      observer.observe({entryTypes:['longtask']});
    }
  }catch{observer=null;}
  try{
    if(typeof Observer==='function'&&(Observer.supportedEntryTypes??[]).includes('long-animation-frame')){
      frameObserver=new Observer(list=>{for(const entry of list.getEntries()){
        frameSeen++;if(entry.duration>frameMaxMs)frameMaxMs=entry.duration;
        if(!(entry.duration>=frameMs))continue;
        const scripts=[];for(const script of entry.scripts??[])if(script.duration>=5)scripts.push({ms:Math.round(script.duration),by:short(script.invoker),fn:short(script.sourceFunctionName),file:short(script.sourceURL),at:script.sourceCharPosition??-1});
        scripts.sort((a,b)=>b.ms-a.ms);scripts.length=Math.min(scripts.length,4);
        frames.push({startMs:Math.round(entry.startTime),ms:Math.round(entry.duration),scripts});if(frames.length>frameLimit)frames.shift();
      }});
      frameObserver.observe({type:'long-animation-frame',buffered:true});
    }
  }catch{frameObserver=null;}
  return {
    supported:observer!==null,
    // startMs is on the page clock (performance.now), the same one the frame events use.
    snapshot(){const recent=[];for(let i=0;i<tasks.length;i+=2)recent.push({startMs:tasks[i],ms:tasks[i+1]});const result={supported:observer!==null,total,totalMs:Math.round(totalMs),recent};if(contexts.size){result.byContext={};for(const [name,row] of contexts)result.byContext[name]={count:row.count,ms:Math.round(row.ms)};}if(frameObserver){result.frameSeen=frameSeen;result.frameMaxMs=Math.round(frameMaxMs);}if(frameObserver)result.frames=frames.map(frame=>({...frame,scripts:frame.scripts.slice()}));return result;},
    dispose(){try{observer?.disconnect();frameObserver?.disconnect();}catch{/* already gone */}observer=null;frameObserver=null;tasks.length=0;frames.length=0;contexts.clear();},
  };
}
