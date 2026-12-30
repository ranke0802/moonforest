// How often the browser actually hands the page a frame (requestAnimationFrame
// callbacks per second), independent of the game's own frame cap. Shown next
// to the FPS counter so a 60 FPS reading can be told apart: browser at 60 Hz
// vs. game work too slow (2026-11-19: a 240 Hz laptop whose Chrome ran at 60).
export function createRefreshMeter(view=globalThis){
 const raf=view?.requestAnimationFrame?.bind(view);
 const meter={hz:null,frames:0,started:null,stopped:false};
 if(!raf)return meter;
 const tick=time=>{
  if(meter.stopped)return;
  if(meter.started===null)meter.started=time;
  meter.frames++;
  if(time-meter.started>=1000){meter.hz=Math.round(meter.frames*1000/(time-meter.started));meter.frames=0;meter.started=time;}
  raf(tick);
 };
 raf(tick);
 meter.stop=()=>{meter.stopped=true;};
 return meter;
}
// A fixed amount of arithmetic, timed. On one device it costs the same every
// time unless the CPU itself slows down (heat, power saving), so a rising value
// over a session separates device slowdown from the game doing more work.
const calibration=new Float64Array(4096),ROUNDS=40,going=new Float64Array(1);
function rounds(count){let x=going[0];for(let round=0;round<count;round++)for(let i=0;i<4096;i++){x=(x*1.0000001+calibration[i]+i)%1000;calibration[i]=x;}going[0]=x;}
export function calibrationMs(now=()=>performance.now()){
 const start=now();going[0]=1;rounds(ROUNDS);
 return Math.round((now()-start)*1000)/1000;
}
// The same sum in parts, one in each of the next pictures: all at once it made one picture in ten seconds 4 to 9 ms longer while somebody played.
// ask(): the last sum that is whole (null before the first), and the next one begins; step(): once a picture.
export function createSpreadCalibration({now=()=>performance.now(),parts=8}={}){
 let part=parts,sum=0,whole=null;
 return {
  ask(){if(part>=parts){part=0;sum=0;going[0]=1;}return whole;},
  step(){if(part>=parts)return false;const start=now();rounds(ROUNDS/parts);sum+=now()-start;if(++part===parts)whole=Math.round(sum*1000)/1000;return true;},
 };
}
