// What it sounds like to walk in winter (0.4, 2026-12-30): one short sound for every foot that really comes down on open ground (trace-part.js listen()): a light crunch in thin snow, a deep one that gives way where it lies high, a dull knock with
// a crackle on frozen earth; and while snow falls thickly a muffled wind. Never the same twice running; heavier and faster is louder, a big figure lower.
// It plays nothing by itself: play(name,{x,y,z,volume,rate}) and hum(volume) belong to whoever has the loudspeaker. The lab page has one (look-lab/src/sound.js).
// THE GAME DOES NOT CALL THIS YET: generated sounds go in only after the author has heard them and said yes (CLAUDE.md). The files lie in look-lab/assets/sound.
import {hash} from './water-shape.js';

const THIN=Object.freeze(['snow-thin-1','snow-thin-2']),DEEP=Object.freeze(['snow-deep-1','snow-deep-2','snow-deep-3']),FROST=Object.freeze(['frost-1','frost-2']);
export const SNOW_SOUNDS=Object.freeze([...THIN,...DEEP,...FROST,'snow-wind']);
/** the wind is a loop inside its file: from here, so long (seconds) */
export const WIND_LOOP=Object.freeze({from:.30,long:4.10});
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
/** traces: the part `traces` (listen, snowAt). winter(), falls(): 0..1, how much winter it is and how thickly snow falls (lkSnow.z, .w). */
export function createSnowSound({traces,play,hum=null,winter=()=>0,falls=()=>0}){
 let count=0,last='',clock=0,heard=-1,level=0,told=-1;
 const pick=list=>{let i=Math.floor(hash(++count*5.17)*list.length)%list.length;if(list[i]===last)i=(i+1)%list.length;return last=list[i];};
 const stop=traces.listen((x,y,z,body,foot)=>{
  // several feet in one instant (a pack, a horse): one of them is enough
  if(clock-heard<.055)return;const deep=traces.snowAt(x,z);if(deep<.004&&winter()<.5)return;heard=clock;
  const fast=clamp((foot.speed-1)/4),weight=clamp((body.tall??1.7)/1.75,.5,1.5)*(1+.35*foot.fall),name=pick(deep>=.032?DEEP:deep>=.004?THIN:FROST),size=body.four?1.22-.20*(body.tall??1):1.10-.10*(body.tall??1.7)/1.7;
  play(name,{x,y,z,volume:clamp((.42+.40*fast)*weight,0,1),rate:clamp(size,.78,1.2)*(.94+.12*hash(count*3.7))*(1+.06*fast)});
 });
 return {
  update(dt){clock+=dt;if(!hum)return;const f=falls(),want=f>.1?.25+.75*clamp((f-.1)/.7):0;level+=(want-level)*Math.min(1,dt*.7);if(level<.004&&!want)level=0;if(Math.abs(level-told)>.01||level===0&&told!==0){told=level;hum(level);}},
  dispose(){stop();if(told>0)hum?.(0);},
 };
}
