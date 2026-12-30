// The bell tower at night (stage.js `tower`, stage-act12.js `moonlit`; act2.js c2-moon and c2-ring): the moon is hung where each of the pictures looks (sky-hung.js), and in the last one it goes down while one
// looks, slowly, toward the roofs of the gate. In `moonlit` he fights his sleep a moment longer; then his head comes down on her shoulder. She keeps still, and after a while her eyes go up to the moon.
// Nothing is made here, no draw.
import {POSES} from '../party-poses.js';
import {skyHung} from './sky-hung.js';

const D=Math.PI/180;
// Where she looks (degrees from the set's heading, and up): at first at his hair, then at the moon. It stands farther round than that; her neck goes no further, and near by her face is to be seen from before it (stage-lens.js).
export const GAZE=Object.freeze({his:Object.freeze([-46,-22]),up:Object.freeze([-42,10]),moon:Object.freeze([-48,13])});
// Seconds of the near picture: his head goes, she feels it, she looks up.
export const LEAN=Object.freeze({from:1.2,felt:2.7,up:5.0});
export default function make(stage){
 const sky=skyHung(stage);let gone=false,felt=false,up=false;
 const her=()=>stage.people.get('e')??null,his=()=>stage.people.get('j')??null;
 function lean(cut){const one=his();if(!one||one.pose!=='nodSit')return;one.pose='sleepLean';if(one.body){one.rig.set(POSES.sleepLean,{cut});one.clip=null;}}
 return {
  open(){sky.open();},
  shot(name){gone=felt=up=false;if(name==='moon'){lean(true);const one=her();if(one)one.look='play';}},
  update(){
   if(stage.cam!=='lean')return;const t=stage.age,one=her();
   if(one&&one.look!=='play')one.look='play';
   if(!gone&&t>=LEAN.from){gone=true;lean(false);}
   if(!felt&&t>=LEAN.felt){felt=true;stage.cue({e:{face:'shy'}});}
   if(!up&&t>=LEAN.up){up=true;stage.cue({e:{face:'warm'}});}
  },
  sees(one,out){
   if(one.role!=='e')return false;const [side,high]=stage.cam==='lean'?up?GAZE.up:GAZE.his:GAZE.moon,yaw=stage.set.yaw+side*D,flat=Math.cos(high*D)*6;
   out.set(one.head.x+Math.sin(yaw)*flat,one.head.y+Math.sin(high*D)*6,one.head.z+Math.cos(yaw)*flat);return true;
  },
  close(){sky.close();},
 };
}
