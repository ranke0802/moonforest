// The one who sees to it that no frame is lost to the new look. It watches how long frames take and, before the game's own guards (adaptive-performance.js, thermal-guard.js) or a player notice anything, makes the
// dearest effects lighter one step at a time: the meadow a seventh thinner far out (it is the largest part of the land; the ground wears its colour, so nothing is missed), a smaller or slower water mirror, fewer reads in the
// shafts and the blur, a coarser contact shade (options.js pace(), 0 full .. 3 leanest). Nothing is ever switched off here.
// When frames have been in time for a while it gives a step back; a step that had to be taken again is waited for twice as long.
export const LADDER=Object.freeze([['ao',1],['mirror',1],['shafts',1],['blur',1],['mirror',2],['shafts',2],['ao',2],['blur',2],['mirror',3],['shafts',3],['ao',3],['blur',3]]);
export const GOVERNOR=Object.freeze({window:700,late:1.22,share:.12,average:1.07,severe:1.35,calm:9000,calmMost:120000,room:.80});
export function createGovernor({options,start=0}){
 const G=GOVERNOR;let floor=0,step=0,sum=0,frames=0,late=0,work=0,worked=0,calm=0,wait=G.calm,takenAt=-1e9,clock=0,changes=0;
 function apply(next){
  next=Math.max(floor,Math.min(LADDER.length,next));if(next===step)return;const best={};for(let i=0;i<LADDER.length;i++)best[LADDER[i][0]]=0;for(let i=0;i<next;i++)best[LADDER[i][0]]=LADDER[i][1];for(const id in best)options.setPace(id,best[id]);step=next;changes++;
 }
 apply(start);const clear=()=>{sum=frames=late=work=worked=0;};
 return {
  get step(){return step;},get changes(){return changes;},
  // gap: ms since the frame before; target: ms a frame may take (16.7, 33.3 when the game rests); spent: ms of the frame's own work, if known. Loading, a hidden page and single hitches say nothing.
  sample(gap,{target=1000/60,spent=-1,active=true}={}){
   if(!active||!(gap>0)||gap>250){clear();return step;}
   clock+=gap;sum+=gap;frames++;if(gap>target*G.late)late++;if(spent>=0){work+=spent;worked++;}
   if(sum<G.window)return step;
   const average=sum/frames,share=late/frames,busy=worked?work/worked/target:0;clear();
   if(average>target*G.average||share>G.share){
    // the same step needed again soon after it was given back: trust the calm less
    if(clock-takenAt<wait*1.5)wait=Math.min(G.calmMost,wait*2);calm=0;apply(step+(average>target*G.severe?2:1));
   }else if(step>floor&&busy<G.room&&(calm+=G.window)>=wait){calm=0;takenAt=clock;apply(step-1);}
   return step;
  },
  // Never fuller than this step: a phone set to save power, or one that is hot (game.js).
  set floor(v){v=Math.max(0,Math.min(LADDER.length,v|0));if(v===floor)return;const lower=v<floor;floor=v;if(step<floor)apply(floor);else if(lower)calm=0;},get floor(){return floor;},
  reset(){clear();calm=0;wait=G.calm;apply(0);},
  dispose(){for(const [id] of LADDER)options.setPace(id,0);},
 };
}
