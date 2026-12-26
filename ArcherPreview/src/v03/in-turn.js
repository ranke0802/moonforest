// A long piece of work done a little at a time, for what comes while the game goes on (2026-12-26). work: a generator that yields wherever it may be left
// for a while; pause: resolves when there is time again; slice: milliseconds at a time (some 450 ms of work in all
// for a guard: at 4 a frame he is there in two or three seconds, behind a loading picture at once).
// S23 record 2026-12-26: a guard who came into the village cost six stops of 80 to 160 ms, one for each of his clips whose joints were put right in one go.
export async function inTurn(work,pause,{slice=4,now=()=>performance.now()}={}){
 try{
  for(;;){
   const start=now();let step;do step=work.next();while(!step.done&&now()-start<slice);
   if(step.done)return step.value;await pause();
  }
 }finally{work.return();}
}
/** All of it at once. */
export function atOnce(work){let step=work.next();while(!step.done)step=work.next();return step.value;}
