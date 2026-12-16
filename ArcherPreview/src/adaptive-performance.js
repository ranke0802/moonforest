// Frame-rate guard for touch devices. Watches the real frame interval and,
// when the device cannot hold its target, steps down (in order) the 3D render
// plains view distance, the shadow map and the 3D render resolution. It steps
// back up after a long calm stretch; a level that drops again soon after a
// step up becomes the floor for the session. Pure logic: main.js applies it.
export const ADAPTIVE_LEVELS=Object.freeze([
 // Ordered by how little a player can see the change. Resolution is never
 // traded (outlines stay crisp). Levels 0-5 keep real-time sun shadows alive
 // with progressive frustum/refresh/caster tightening; levels 5-6 also halve
 // touch MSAA (4x -> 2x) under sustained thermal throttling; level 6 disables
 // real-time 9-tap PCF + shadow FBO work and hands grounding to the single
 // ThinInstance draw call in actor-contact-shadows.js (contactShadows: true).
 Object.freeze({scale:1,viewCap:null,rangeScale:1,detailRange:0,shadows:true,contactShadows:false,actorShadowRange:32,shadowRefresh:1,shadowFrustum:null,shadowLimit:null,shadowMajorOnly:false,msaaSamples:4}),
 Object.freeze({scale:1,viewCap:null,rangeScale:1,detailRange:0,shadows:true,contactShadows:false,actorShadowRange:24,shadowRefresh:2,shadowFrustum:54,shadowLimit:34,shadowMajorOnly:false,msaaSamples:4}),
 Object.freeze({scale:1,viewCap:null,rangeScale:1,detailRange:0,shadows:true,contactShadows:false,actorShadowRange:20,shadowRefresh:2,shadowFrustum:52,shadowLimit:32,shadowMajorOnly:false,msaaSamples:4}),
 Object.freeze({scale:1,viewCap:1.8,rangeScale:1,detailRange:0,shadows:true,contactShadows:false,actorShadowRange:18,shadowRefresh:2,shadowFrustum:50,shadowLimit:28,shadowMajorOnly:false,msaaSamples:4}),
 Object.freeze({scale:1,viewCap:1.6,rangeScale:1,detailRange:45,shadows:true,contactShadows:false,actorShadowRange:16,shadowRefresh:3,shadowFrustum:48,shadowLimit:24,shadowMajorOnly:false,msaaSamples:4}),
 // Sustained-slowdown levels (entered only from the last normal level after
 // SEVERE_MS of frames averaging over 1.5x the target). Level 5 halves MSAA
 // while keeping real-time shadows; Level 6 drops real-time shadow passes so
 // the GPU stops evaluating 9-tap PCF across ~900k triangles and relies on the
 // 1-draw-call ThinInstance contact shadows under actors and nearby landmarks.
 Object.freeze({scale:1,viewCap:1.4,rangeScale:.85,detailRange:40,shadows:true,contactShadows:false,actorShadowRange:12,forceActorShadowRange:true,shadowRefresh:3,shadowFrustum:46,shadowLimit:16,shadowMajorOnly:true,msaaSamples:2,emergency:true}),
 Object.freeze({scale:1,viewCap:1.4,rangeScale:.85,detailRange:35,shadows:false,contactShadows:true,actorShadowRange:12,forceActorShadowRange:true,shadowRefresh:3,shadowFrustum:46,shadowLimit:14,shadowMajorOnly:true,msaaSamples:2,emergency:true}),
]);
// Last level reached by ordinary misses; deeper levels need a sustained slowdown.
export const ADAPTIVE_NORMAL_LAST=ADAPTIVE_LEVELS.findIndex(level=>level.emergency)-1;
const WINDOW_MS=2000,CALM_MS=20000,PROBE_MS=8000,SEVERE_MS=10000,HISTORY=20;
// A late frame followed by a short one that makes up the time (the pair fits
// two frame slots) is scheduling jitter around the frame cap, not a missed
// frame: Babylon's maxFPS accumulator renders the next frame early. The S23
// record of 2026-11-27 showed pairs such as 20+13 ms and 22+13 ms at 60 fps;
// counted as slow they kept the share at ~5 % and the guard never stepped up.
const CATCH_UP_PAIR=2.2;
// A display that hands the page a frame only every second refresh. iPhone record of
// 2026-11-29: 293 s never above 30.9 fps, 30.0 fps in the 85 s whose frame work was under
// 12 ms; the same phone ran the plains at 60 Hz in two earlier records. The guard read the
// 33 ms cadence as a miss and walked from level 0 to 6 in 18 s (shadows off) while every
// window averaged the same 33.2-33.9 ms: giving quality up bought nothing.
// A window is pinned when nearly every frame lasts two frame slots. If the cadence stays
// pinned all the way down the normal levels while the frame's own work would fit one slot,
// quality is not what holds the rate: the level it started from comes back and two slots
// become the target, until frames arrive faster again. Work that does not fit a slot is the
// game's own cost (S23, 2026-11-27) and keeps the sustained-slowdown levels as before.
const PIN_LOW=1.7,PIN_HIGH=2.3,PIN_SHARE=.85,PIN_AVERAGE_LOW=1.85,PIN_AVERAGE_HIGH=2.2,CAP_RELEASE=.8;
// The level that comes back is the one held while frames last arrived a slot apart (or the
// session's first): a window of heavy work on the way down - a model being prepared - must
// not make the level it interrupted look like where the descent began (Astra 2026-11-29:
// 0 -> 4 -> 5, cap concluded, stayed on 5).
const AT_SPEED=1.3;
// Under the cap one late frame is a third slot, half as much again, not double: a steady
// 28 fps (35.7 ms) passed the usual 10 % / 20 % tolerances unnoticed (same review).
const DOWN_AVERAGE=1.1,DOWN_SLOW=.2,CAPPED_DOWN_AVERAGE=1.06,CAPPED_DOWN_SLOW=.15;
export const DISPLAY_CAP_SLOTS=2;

// The level to start a session at. The stored level is where the last session
// ended, often after a slow spell (heat, a busy device); trusting it pinned a
// healthy phone on the last level for a whole session. Start one level
// lighter, and never on a sustained-slowdown level.
export function resumeAdaptiveLevel(stored){
 const level=Number(stored);if(!Number.isInteger(level)||level<=0)return 0;
 return Math.min(ADAPTIVE_NORMAL_LAST,level)-1;
}

export class AdaptivePerformance {
 constructor({enabled=true,now=()=>performance.now(),level=0,perMap=true,minLevel=0}={}){
  // level: the level to start at (see resumeAdaptiveLevel).
  this.enabled=enabled;this.now=now;this.perMap=perMap!==false;this.mapId=null;this.mapLevels=new Map();
  this.minLevel=enabled&&Number.isInteger(minLevel)?Math.min(ADAPTIVE_NORMAL_LAST,Math.max(0,minLevel)):0;
  const initialLevel=enabled&&Number.isInteger(level)?Math.min(ADAPTIVE_LEVELS.length-1,Math.max(this.minLevel,level)):this.minLevel;
  this.level=initialLevel;this.floor=this.minLevel;this.calm=0;this.severe=0;this.probeAt=null;this.changes=0;this.history=[];this.windows={down:0,calm:0,neutral:0,calmBlockedBySlow:0,forgiven:0,displayCap:0};this.lastWindow=null;this.previous=0;this.cap=1;this.pinRun=0;this.origin=this.level;this.emergencyBaselineMs=null;this.emergencyTargetMs=null;this.noGainWindows=0;this.emergencyBlockedUntil=-Infinity;this.reset();
 }
 setMinLevel(value){
  if(!this.enabled)return;
  const nextMin=Number.isInteger(value)?Math.min(ADAPTIVE_NORMAL_LAST,Math.max(0,value)):0;
  this.minLevel=nextMin;
  if(this.floor<nextMin)this.floor=nextMin;
  if(this.origin<nextMin)this.origin=nextMin;
  if(this.level<nextMin)this.level=nextMin;
 }
 get settings(){return ADAPTIVE_LEVELS[this.level];}
 reset(){this.sum=0;this.count=0;this.slow=0;this.forgiven=0;this.elapsed=0;this.previous=0;this.pin=0;this.work=0;this.worked=0;}
 // Remember each map's own steady level so a heavy area (e.g. village or combat
 // spike) does not pin lighter maps at emergency levels after travel.
 enter(mapId){
  if(!this.enabled||!this.perMap||!mapId)return null;
  if(this.mapId===null){this.mapId=mapId;return null;}
  if(this.mapId===mapId)return null;
  this.mapLevels.set(this.mapId,{level:this.level,floor:this.floor});
  this.mapId=mapId;
  const saved=this.mapLevels.get(mapId);
  const next=Math.max(this.minLevel,saved?Math.min(ADAPTIVE_NORMAL_LAST,saved.level):0);
  this.floor=Math.max(this.minLevel,saved?Math.min(ADAPTIVE_NORMAL_LAST,saved.floor):0);
  this.reset();this.calm=0;this.severe=0;this.probeAt=null;this.pinRun=0;this.origin=next;
  this.emergencyBaselineMs=null;this.emergencyTargetMs=null;this.noGainWindows=0;this.emergencyBlockedUntil=-Infinity;
  if(next===this.level)return null;
  const from=this.level;this.level=next;this.changes++;
  this.history.push({atMs:Math.round(this.now()),from,to:next,reason:'map-change',averageMs:0,slowShare:0,forgiven:0,targetMs:0,floor:this.floor});
  if(this.history.length>HISTORY)this.history.shift();
  return this.settings;
 }
 // intervalMs: real time since the previous frame. targetMs: the frame cap.
 // workMs (optional): how long the last frame's own work took; without it a display cap is never concluded.
 // skipSample: drop a single perturbed frame (e.g. periodic drawCpu hook) without resetting the 2 s window.
 // Returns the new settings when the level changes, otherwise null.
 sample(intervalMs,{active=true,skipSample=false,targetMs=1000/60,workMs}={}){
  if(!this.enabled)return null;
  if(skipSample){this.previous=0;return null;}
  // Loading, pauses and hitches longer than 1/4 s say nothing about steady cost.
  if(!active||!(intervalMs>0)||intervalMs>250){this.reset();return null;}
  const slotMs=targetMs;targetMs=slotMs*this.cap;
  this.sum+=intervalMs;this.count++;this.elapsed+=intervalMs;
  if(intervalMs>=slotMs*PIN_LOW&&intervalMs<=slotMs*PIN_HIGH)this.pin++;
  if(workMs>=0){this.work+=workMs;this.worked++;}
  if(intervalMs>targetMs*1.2)this.slow++;
  else if(this.previous>targetMs*1.2&&this.previous+intervalMs<=targetMs*CATCH_UP_PAIR&&this.slow>0){this.slow--;this.forgiven++;}
  this.previous=intervalMs;
  if(this.elapsed<WINDOW_MS)return null;
  const average=this.sum/this.count,slowShare=this.slow/this.count,window=this.elapsed,forgiven=this.forgiven;
  const pinned=this.pin/this.count>=PIN_SHARE&&average>=slotMs*PIN_AVERAGE_LOW&&average<=slotMs*PIN_AVERAGE_HIGH,workFits=this.worked>0&&this.work/this.worked<slotMs;this.reset();
  let next=this.level,reason=null;
  if(this.cap>1){
   // Frames arrive faster than the cap again: the real target is back.
   if(average<targetMs*CAP_RELEASE){this.cap=1;this.pinRun=0;this.origin=this.level;this.calm=0;this.severe=0;targetMs=slotMs;}
  }else if(average<slotMs*AT_SPEED){this.pinRun=0;this.origin=this.level;}
  else if(pinned&&workFits){
   this.pinRun++;
   if(this.level>=ADAPTIVE_NORMAL_LAST&&this.pinRun>1){
    // Pinned on every normal level: quality does not move it. Give the picture back.
    this.cap=DISPLAY_CAP_SLOTS;this.pinRun=0;this.calm=0;this.severe=0;this.probeAt=null;this.windows.displayCap++;
    this.lastWindow={averageMs:Math.round(average*100)/100,slowShare:Math.round(slowShare*1000)/1000,forgiven,verdict:'display-cap'};
    next=Math.max(this.floor,Math.min(this.level,this.origin));
    if(next===this.level)return null;
    this.history.push({atMs:Math.round(this.now()),from:this.level,to:next,reason:'display-cap',averageMs:Math.round(average*100)/100,slowShare:Math.round(slowShare*1000)/1000,forgiven,targetMs:Math.round(slotMs*this.cap*100)/100,floor:this.floor});
    if(this.history.length>HISTORY)this.history.shift();
    this.level=next;this.changes++;return this.settings;
   }
  }else this.pinRun=0;
  const downAverage=this.cap>1?CAPPED_DOWN_AVERAGE:DOWN_AVERAGE,downSlow=this.cap>1?CAPPED_DOWN_SLOW:DOWN_SLOW;
  const emergency=!!this.settings.emergency;
  // Emergency levels recover below 1.2x target (~50 fps on 60 Hz). Keeping the
  // ordinary 1.1x down-branch in front previously trapped 18.4-19.9 ms windows
  // and prevented ever reaching recovery (2026-12-08 iPhone 20-min record).
  const effectiveDownAverage=emergency?Math.max(downAverage,1.2):downAverage;
  const effectiveDownSlow=emergency?Math.max(downSlow,.35):downSlow;
  // Window verdicts for the diagnostics (2026-11-27: the S23 record could not tell which condition held the level).
  const verdict=average>targetMs*effectiveDownAverage||slowShare>effectiveDownSlow?'down':average<targetMs*1.04&&slowShare<.05?'calm':'neutral';this.windows[verdict]++;this.windows.forgiven+=forgiven;if(verdict==='neutral'&&average<targetMs*1.04)this.windows.calmBlockedBySlow++;
  this.lastWindow={averageMs:Math.round(average*100)/100,slowShare:Math.round(slowShare*1000)/1000,forgiven,verdict};
  if(average>targetMs*1.5)this.severe+=window;else this.severe=0;
  const emergencyBlocked=this.now()<this.emergencyBlockedUntil;
  // If thermal guard or the user changed targetMs (e.g. 60 -> 30 fps cap), a 33 ms
  // VSync-paced frame is not a failed shadow reduction against the old 60 fps baseline.
  if(this.emergencyTargetMs>0&&Math.abs(targetMs-this.emergencyTargetMs)>this.emergencyTargetMs*.25){
   this.emergencyBaselineMs=null;this.emergencyTargetMs=null;this.noGainWindows=0;
  }
  if(this.level===ADAPTIVE_LEVELS.length-1&&workFits&&this.emergencyBaselineMs>0&&average>this.emergencyBaselineMs*.92){
   this.noGainWindows++;
   if(this.noGainWindows>=3){
    // Deepest emergency reduction (shadows off / 2x MSAA) cut frame time by <8% while
    // frame work still fits a slot: restore real-time shadows instead of trading them for nothing.
    this.floor=Math.max(this.minLevel,Math.min(this.floor,ADAPTIVE_NORMAL_LAST));
    next=ADAPTIVE_NORMAL_LAST;this.calm=0;this.severe=0;this.probeAt=null;this.noGainWindows=0;this.emergencyBaselineMs=null;this.emergencyTargetMs=null;
    this.emergencyBlockedUntil=this.now()+60000;
    reason='no-gain';
   }
  }else if(this.level===ADAPTIVE_LEVELS.length-1)this.noGainWindows=0;
  if(reason===null){
   if(average>targetMs*effectiveDownAverage||slowShare>effectiveDownSlow){
    this.calm=0;
    const canEmergency=!emergencyBlocked&&this.level<ADAPTIVE_LEVELS.length-1&&this.severe>=SEVERE_MS;
    if(this.level<ADAPTIVE_NORMAL_LAST||canEmergency){
     // Dropping right after a step up: that lighter level is the real limit.
     if(this.probeAt!==null&&this.now()-this.probeAt<PROBE_MS)this.floor=this.level+1;
     if(this.level===ADAPTIVE_NORMAL_LAST){this.emergencyBaselineMs=average;this.emergencyTargetMs=targetMs;}
     next=this.level+1;reason=this.level>=ADAPTIVE_NORMAL_LAST?'severe':average>targetMs*effectiveDownAverage?'average':'slow';
     if(this.level>=ADAPTIVE_NORMAL_LAST){this.severe=0;this.noGainWindows=0;}
    }
    this.probeAt=null;
   }else if(average<targetMs*1.04&&slowShare<.05){
    this.calm+=window;
    if(this.calm>=CALM_MS&&this.level>this.floor){next=this.level-1;this.calm=0;this.probeAt=this.now();reason='calm';}
   }else if(emergency&&average<targetMs*1.2){
    // Leaving a sustained-slowdown level only needs the device back near target.
    this.calm+=window;
    if(this.calm>=CALM_MS&&this.level>this.floor){next=this.level-1;this.calm=0;this.probeAt=this.now();reason='recovered';}
   }else this.calm=0;
  }
  if(next===this.level)return null;
  if(next<=ADAPTIVE_NORMAL_LAST){this.emergencyBaselineMs=null;this.emergencyTargetMs=null;this.noGainWindows=0;}
  this.history.push({atMs:Math.round(this.now()),from:this.level,to:next,reason,averageMs:Math.round(average*100)/100,slowShare:Math.round(slowShare*1000)/1000,forgiven,targetMs:Math.round(targetMs*100)/100,floor:this.floor});
  if(this.history.length>HISTORY)this.history.shift();
  this.level=next;this.changes++;return this.settings;
 }
 inspect(){return {enabled:this.enabled,perMap:this.perMap,mapId:this.mapId,mapLevels:Object.fromEntries([...this.mapLevels].map(([id,s])=>[id,s.level])),level:this.level,floor:this.floor,changes:this.changes,displayCapSlots:this.cap,history:this.history.map(entry=>({...entry})),windows:{...this.windows},lastWindow:this.lastWindow&&{...this.lastWindow},...this.settings};}
}
