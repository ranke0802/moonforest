// Sound may play only while the page is painting (2026-11-28, user on an iPhone: the music
// kept playing after the browser app was closed and the phone ran hot).
// The game asks iOS for a "playback" audio session (game-audio.js), which the system keeps
// alive in the background, and the visibility events that suspend the context do not reach a
// page whose main thread is stuck or whose app was put away without them. So liveness is
// measured instead of assumed:
//  - one requestAnimationFrame probe (a browser only runs it while the page is on screen)
//    notes the time and renews the audio's own fade-out deadline (onBeat); it asks for one frame
//    in PROBE_MS, and for none while the game itself draws and says so (pulse). Until 2026-12-30
//    it asked for every one: a phone with 120 refreshes a second was woken 120 times, in a menu
//    and in a talk too. ?fast-wake=0: as it was.
//  - a 1 s watchdog starves the audio (onStarve: suspend the contexts, give the session back)
//    when no frame came for STARVE_MS, or at once when the page reports hidden/pagehide/freeze;
//  - the next painted frame revives it (onRevive).
// A page whose main thread is dead cannot run any of this; for that case the deadline set by
// the last beat silences the output on the audio thread (GameAudio.beat).
// One probe and one timer for the whole page; neither touches the scene.
import {fastOn} from './fast-switch.js';
export const STARVE_MS=2500,WATCH_MS=1000,PROBE_MS=400;

export function createAudioLiveness({view=globalThis,doc=view?.document,now=()=>view.performance.now(),
 onStarve=()=>{},onRevive=()=>{},onBeat=()=>{},
 // PC: a page covered by another window plays on (2026-12-08, user). While it is hidden and
 // playsHidden() says so, the watchdog keeps the sound alive instead of starving it.
 playsHidden=()=>false,
 raf=fn=>view.requestAnimationFrame(fn),cancelRaf=id=>view.cancelAnimationFrame(id),
 every=(fn,ms)=>{const id=view.setInterval(fn,ms);return ()=>view.clearInterval(id);},
 later=fastOn('wake')&&typeof view?.setTimeout==='function'?(fn,ms)=>{const id=view.setTimeout(fn,ms);return ()=>view.clearTimeout(id);}:null}={}){
 let last=now(),starved=false,frame=0,disposed=false,starves=0,revivals=0,reason=null,waiting=null;
 // Silenced or put away: the very next painted frame has to find the probe, so a frame is asked for at once.
 const ask=()=>{if(waiting){waiting();waiting=null;}if(!frame&&!disposed)frame=raf(tick);};
 const look=()=>{waiting=null;if(disposed)return;if(!starved&&doc?.hidden!==true&&now()-last<PROBE_MS)rest();else ask();};
 const rest=()=>{if(!later||starved||doc?.hidden===true)ask();else if(!waiting)waiting=later(look,PROBE_MS);};
 const starve=why=>{if(starved||disposed)return;starved=true;starves++;reason=why;ask();try{onStarve(why);}catch{/* the probe goes on */}};
 const tick=()=>{
  frame=0;if(disposed)return;
  last=now();
  if(doc?.hidden!==true){
   if(starved){starved=false;revivals++;try{onRevive();}catch{/* the probe goes on */}}
   onBeat();
  }
  rest();
 };
 const awayPlay=()=>doc?.hidden===true&&playsHidden()===true;
 const watch=()=>{
  if(awayPlay()){if(starved){starved=false;revivals++;try{onRevive();}catch{/* the probe goes on */}}last=now();onBeat();return;}
  if(doc?.hidden===true)starve('hidden');
  else if(now()-last>STARVE_MS){
   if(playsHidden()===true){if(starved){starved=false;revivals++;try{onRevive();}catch{/* the probe goes on */}}last=now();onBeat();return;}
   starve('no-frames');
  }
 };
 const onVisibility=()=>{ask();if(doc?.hidden===true&&!awayPlay())starve('hidden');};
 const onPageHide=()=>starve('pagehide'),onFreeze=()=>starve('freeze');
 doc?.addEventListener?.('visibilitychange',onVisibility);doc?.addEventListener?.('freeze',onFreeze);
 view?.addEventListener?.('pagehide',onPageHide);
 frame=raf(tick);
 const stopWatch=every(watch,WATCH_MS);
 return {
  get starved(){return starved;},
  pulse(){
   if(disposed)return;
   if(doc?.hidden===true&&playsHidden()!==true)return;
   last=now();
   if(starved){starved=false;revivals++;try{onRevive();}catch{/* the probe goes on */}}
   onBeat();
  },
  inspect(){return {starved,starves,revivals,reason,sinceFrameMs:Math.round(now()-last)};},
  dispose(){
   if(disposed)return;disposed=true;if(waiting)waiting();waiting=null;if(frame)cancelRaf(frame);frame=0;stopWatch();
   doc?.removeEventListener?.('visibilitychange',onVisibility);doc?.removeEventListener?.('freeze',onFreeze);
   view?.removeEventListener?.('pagehide',onPageHide);
  },
 };
}
