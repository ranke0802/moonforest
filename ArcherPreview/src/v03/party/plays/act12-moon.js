// The bell tower at night (stage.js `tower`, stage-act12.js `moonlit`; act2.js c2-moon and c2-ring): the moon is hung where each of the pictures looks (sky-hung.js), and in the last one it goes down while one
// looks, slowly, toward the roofs of the gate. In `moonlit` he fights his sleep a moment longer; then his head comes down on her shoulder. She keeps still, and after a while her eyes go up to the moon.
// Made here, gone with the picture: the two bowls of soup she has brought up (stage.js tower `bowls`: where they stand on the boards; one is in her hands as long as she stands before him, party/poses/act12.js carriesBowl).
import {POSES} from '../party-poses.js';
import {bowl} from './act12-things.js';
import {skyHung} from './sky-hung.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';

const D=Math.PI/180;
// Where she looks (degrees from the set's heading, and up): at first at his hair, then at the moon. It stands farther round than that; her neck goes no further, and near by her face is to be seen from before it (stage-lens.js).
export const GAZE=Object.freeze({his:Object.freeze([-44,-8]),up:Object.freeze([-42,10]),moon:Object.freeze([-48,13])});
// Seconds of the near picture: his head goes, she feels it, she looks up.
export const LEAN=Object.freeze({from:1.2,felt:2.7,up:5.0});
// The bowl in her hands, from her own place: how high, how far ahead; her wrists beside it: to each side, and behind its middle.
export const CARRIED=Object.freeze({up:.965,ahead:.285,side:.095,back:.066});
export default function make(stage){
 const sky=skyHung(stage);let gone=false,felt=false,up=false,bowls=null;const hands={left:new Vector3(),right:new Vector3()};
 const her=()=>stage.people.get('e')??null,his=()=>stage.people.get('j')??null;
 function lean(cut){const one=his();if(!one||one.pose!=='nodSit')return;one.pose='sleepLean';if(one.body){one.rig.set(POSES.sleepLean,{cut});one.clip=null;}}
 const carries=one=>one?.role==='e'&&one.pose==='carriesBowl';
 return {
  async prepare(){if(!stage.scene)return;bowls=[bowl(stage.scene,'v04-tower-bowl'),bowl(stage.scene,'v04-tower-bowl-2')];await Promise.all(bowls.map(one=>one.settled));},
  open(){sky.open();const rows=stage.set?.bowls;bowls?.forEach((one,i)=>{if(!rows)return;const at=stage.spot(rows[i]);one.mesh.position.set(at.x,at.y,at.z);one.mesh.rotation.y=at.yaw;one.mesh.setEnabled(true);});},
  // Both hands round the bowl.
  reach(one){
   if(!carries(one))return null;const s=Math.sin(one.yaw),c=Math.cos(one.yaw),l=one.rig.left,{up:high,ahead,side,back}=CARRIED;
   for(const [to,k] of [[hands.left,l],[hands.right,-l]])to.set(one.x+s*(ahead-back)+c*side*k,one.y+high+.030,one.z+c*(ahead-back)-s*side*k);return hands;
  },
  draw(){
   const one=her(),rows=stage.set?.bowls,first=bowls?.[0]?.mesh;if(!first||!rows)return;
   if(carries(one)){const s=Math.sin(one.yaw),c=Math.cos(one.yaw);first.position.set(one.x+s*CARRIED.ahead,one.y+CARRIED.up,one.z+c*CARRIED.ahead);first.rotation.y=one.yaw+.9;}
   else{const at=stage.spot(rows[0]);first.position.set(at.x,at.y,at.z);first.rotation.y=at.yaw;}
  },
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
  close(){sky.close();for(const one of bowls??[])one.dispose();bowls=null;},
 };
}
