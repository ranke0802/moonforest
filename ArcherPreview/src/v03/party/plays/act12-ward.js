// The rest of her first day in the ward (stage-act12.js `evening`; act1.js c2-eased, until 2026-12-30 a painting after a black screen): she is with the next of them while the sun goes over the village, a whole afternoon in
// a breath; then she stands at the open front, and it is low over the palisade.
//
// Made here, gone with the picture: the quilts of three who sleep (act12-things.js), the light that falls in. Four draws.
import {coverlet} from './act12-things.js';
import {ease,frameOf,shapedLight} from './act4a-parts.js';
import {skyHung} from './sky-hung.js';

// The afternoon: seconds in which it goes by, from which hour to which, a step. Whoever goes on before it is over sees the rest of it in the next picture, a little quicker (haste): the light never jumps.
// to: warm light, the sun low, as the words of the next picture have it (until 2026-12-30, 19:32, it was 16.4: bright day), and just before the hour of E22/alarm.
export const AFTERNOON=Object.freeze({seconds:3,from:12.2,to:17.1,step:.1,haste:1.8});
const WOOL=Object.freeze([Object.freeze({wool:'#857658',hem:'#b0a184'}),Object.freeze({wool:'#4d5a55',hem:'#7d8a82'}),Object.freeze({wool:'#6b5046',hem:'#a38a78'})]),LOW=Object.freeze([1,.66,.34]);
export default function make(stage,row){
 const scene=stage.scene,sky=skyHung(stage),own=[];let quilts=null,sun=null,gone=0,ran=-1;
 return {
  async prepare(){
   const at=frameOf(row,stage.height);quilts=row.quilts.map((_,i)=>coverlet(scene,'v04-evening-quilt-'+(i+1),WOOL[i%WOOL.length]));own.push(...quilts);
   // Under the roof's edge, over the boards and the feet of the beds, aslant.
   sun=shapedLight(scene,'v04-evening-sun',row.sunlit.map(pane=>pane.map(([r,a,u])=>at(r,a,u))),LOW,{soft:.34});await Promise.all([...own.map(one=>one.settled),sun.settled]);
  },
  open(){sky.open();quilts.forEach((one,i)=>{const at=stage.spot(row.quilts[i]);one.mesh.position.set(at.x,at.y,at.z);one.mesh.rotation.y=at.yaw;one.mesh.setEnabled(true);});sun.level(.02);sun.show(true);},
  shot(name){if(name==='row'){gone=0;ran=-1;}},
  update(dt){
   gone=Math.min(AFTERNOON.seconds,gone+dt*(stage.cam==='row'?1:AFTERNOON.haste));const k=gone/AFTERNOON.seconds,step=Math.floor(gone/AFTERNOON.step);sun.level(.03+.33*ease((k-.35)/.65));
   if(step!==ran){ran=step;stage.api.world?.v03Remaster?.setHour?.(AFTERNOON.from+(AFTERNOON.to-AFTERNOON.from)*k);}
  },
  close(){sky.close();for(const one of own)one.dispose();own.length=0;sun?.dispose();quilts=sun=null;},
 };
}
