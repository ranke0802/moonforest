// The last evening before the road (chapter 2, act 3 c2-promise): the backs of their hands touch for a moment, and neither of them looks. His left hand comes nearer by itself, rests against hers, and is a
// finger's breadth away again. Where the two wrists are was worked out on both skins (tests/v04-stage-act3.test.js): they touch, and no finger is in a finger.
// One path, three numbers a hand; nothing is made.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {wristThere} from './wrist-there.js';

// Metres: how far beside her place her right wrist hangs (nearer to her, and the arm is turned away from her skirt again: arm-room.js), how high each wrist is, how far ahead; between: from her wrist to his where
// the two backs touch.
export const WRIST=Object.freeze({e:Object.freeze([.262,.888,.012]),j:Object.freeze([0,.930,.020]),between:.1035});
// Seconds of the picture: when his hand sets out, when it is there, how long it stays, how long it takes back; apart, back: metres between touching and where it begins and ends.
export const TOUCH=Object.freeze({from:1.1,there:2.5,stays:1.9,gone:1.5,apart:.030,back:.009});
const PAIR=Object.freeze(['e','j']),HELD=Object.freeze({look:false,breath:.06}),ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
/** Metres his hand is from hers, at `t` seconds. */
export const apartAt=t=>{const {from,there,stays,gone,apart,back}=TOUCH,leave=there+stays;return t<leave?apart*(1-ease((t-from)/(there-from))):back*ease((t-leave)/gone);};
export default function hands(stage){
 const to={left:null,right:null},wrist=new Vector3(),kept={e:new Vector3(),j:new Vector3()};let time=0;
 return {
  open(){time=0;},close(){},shot(){time=0;},update(dt){time+=dt;},
  // Their breath moves their shoulders, and the hands with them by a finger's breadth: for this picture they hold it, nearly.
  draw(){
   if(stage.cam!=='hands')return;for(const role of PAIR){const one=stage.people.get(role);if(!one?.rig)continue;one.body?.record?.living?.set(HELD);wristThere(one.rig,role==='e'?'Right':'Left',kept[role]);}
  },
  // Her right hand and his left one: the ones between them.
  reach(one){
   const row=WRIST[one.role],other=stage.people.get(one.role==='e'?'j':'e');if(!row||!other)return null;
   const dx=other.x-one.x,dz=other.z-one.z,l=Math.sqrt(dx*dx+dz*dz)||1,ax=dx/l,az=dz/l,fx=Math.sin(one.yaw),fz=Math.cos(one.yaw),his=one.role==='j',side=his?l-WRIST.e[0]-WRIST.between-(stage.cam==='hands'?apartAt(time):TOUCH.apart)+.0004*Math.sin(time*1.7):row[0];
   wrist.set(one.x+ax*side+fx*row[2],one.y+row[1],one.z+az*side+fz*row[2]);kept[one.role].copyFrom(wrist);to.left=one.role==='j'?wrist:null;to.right=one.role==='e'?wrist:null;return to;
  },
 };
}
