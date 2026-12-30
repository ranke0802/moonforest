// What it sounds like to wade (0.4, 2026-12-30): one short sound for every foot that really falls into the water (water-wade.js listen()), never the same twice running, louder and brighter the harder it falls;
// and while somebody stands in it, the stream gurgles quietly at the legs.
// It plays nothing by itself: play(name,{x,y,z,volume,rate}) and hum(volume) belong to whoever has the loudspeaker. The lab page has one (look-lab/src/sound.js).
// THE GAME DOES NOT CALL THIS YET: generated sounds go in only after the author has heard them and said yes (CLAUDE.md). The files lie in look-lab/assets/sound, not in public/assets.
import {hash} from './water-shape.js';
import {KIND} from './water-wade.js';

const WALK=Object.freeze(['water-walk-1','water-walk-2','water-walk-3']),RUN=Object.freeze(['water-run-1','water-run-2']);
export const WATER_SOUNDS=Object.freeze([...WALK,...RUN,'water-burst','water-out','water-stand']);
// The standing sound is a loop inside its file: from here, so long (seconds).
export const STAND_LOOP=Object.freeze({from:.30,long:3.55});
/** at(): where the one stands whose ears these are. */
export function createWaterSound({wading,play,hum=null,at=null}){
 let count=0,last='',clock=0,heard=-1,stepped=-9,level=0,told=-1;
 const pick=list=>{let i=Math.floor(hash(++count*7.31)*list.length)%list.length;if(list[i]===last)i=(i+1)%list.length;return last=list[i];};
 const stop=wading.listen((kind,x,y,z,strong,body)=>{
  if(kind===KIND.rest)return;stepped=clock;
  // several feet in one instant (a pack, a horse): one of them is enough, but a fall is always heard
  if(kind!==KIND.burst&&clock-heard<.055)return;
  let name,volume;
  if(kind===KIND.burst){name=last='water-burst';volume=.55+.30*strong;}
  else if(kind===KIND.out){if(strong<.22)return;name='water-out';volume=.18+.40*strong;}
  else if(strong>.62){name=pick(RUN);volume=.30+.42*strong;}
  else{name=pick(WALK);volume=.22+.75*strong;}
  heard=clock;
  // no two steps sound alike; small feet higher, a horse lower
  const size=body?.four?Math.max(.8,Math.min(1.18,1.22-.22*(body.tall??1))):1;play(name,{x,y,z,volume:Math.min(1,volume),rate:size*(.94+.13*hash(count*3.7+kind))});
 });
 return {
  update(dt){
   clock+=dt;if(!hum||!at)return;const p=at(),w=p?wading.at(p.x,p.z):null,want=w&&w.deep>.05&&(p.y??-9)<w.y+.1?(clock-stepped>.9?.42:.14):0;level+=(want-level)*Math.min(1,dt*(want>level?1.6:3.2));if(level<.004&&!want)level=0;
   if(Math.abs(level-told)>.01||level===0&&told!==0){told=level;hum(level);}
  },
  dispose(){stop();if(told>0)hum?.(0);},
 };
}
