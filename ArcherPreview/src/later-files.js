// What the menu does not need comes after it (2026-12-30).
//
// The first visit moved 56 MB before the menu stood; about seven of them nobody sees or hears there: the loading pictures of the other maps, 56 sounds,
// the pictures of the buttons. Sounds and buttons follow the world's files at once (main.js noteFirstFiles). The rest waits here, for a moment in which
// nothing moves: one file at a time, only while the menu or a talk is on the screen. `hurry` is for somebody who needs one now.
const TRIES=3;
export function createLaterFiles({fetchFile,quiet=()=>true,timer=(f,ms)=>setTimeout(f,ms),clear=id=>clearTimeout(id),beatMs=700}){
  let jobs=[],opened=false,running=null,clock=null,disposed=false;
  const stats={waiting:0,done:0,failed:0,atOnce:0};
  const arm=ms=>{if(disposed||clock!==null||running)return;clock=timer(()=>{clock=null;void step();},ms);};
  async function step(){
    if(disposed||running)return;
    const job=jobs.find(item=>item.now)??(opened&&quiet()?jobs[0]:null);
    if(!job){if(opened&&jobs.length)arm(beatMs);return;}
    running=job;
    try{
      if(!job.stored){await fetchFile(job.path);job.stored=true;}
      if(!disposed)await job.then?.();
      jobs=jobs.filter(item=>item!==job);stats.done++;job.settle(true);
    }catch(error){
      // A line that breaks is tried again later; what cannot be had at all is given up, and whoever needs it then asks again (hurry).
      if(++job.tries>=TRIES){jobs=jobs.filter(item=>item!==job);stats.failed++;console.warn('[later files]',job.path,error);job.settle(false);}
      else{job.now=false;jobs=[...jobs.filter(item=>item!==job),job];}
    }finally{running=null;stats.waiting=jobs.length;if(jobs.length)arm(jobs.some(item=>item.now)?0:beatMs);}
  }
  return {
    stats,
    /** path: a file of the release; then(): what is done with it once it is in the store. Resolves true when both are through. */
    add(path,then=null){
      const known=jobs.find(item=>item.path===path&&item.then===then);if(known)return known.done;
      const job={path,then,stored:false,now:false,tries:0,settle:null};job.done=new Promise(resolve=>{job.settle=resolve;});jobs.push(job);stats.waiting=jobs.length;if(opened)arm(beatMs);return job.done;
    },
    addAll(paths){for(const path of paths)void this.add(path);},
    /** The menu stands: from now on, in quiet moments. */
    open(){opened=true;arm(beatMs);},
    /** Needed now: first in line, whatever is going on. */
    hurry(path){for(const job of jobs)if(job.path===path&&!job.now){job.now=true;stats.atOnce++;}if(clock!==null){clear(clock);clock=null;}arm(0);},
    get waiting(){return jobs.length;},
    dispose(){disposed=true;if(clock!==null){clear(clock);clock=null;}for(const job of jobs)job.settle(false);jobs=[];stats.waiting=0;},
  };
}
