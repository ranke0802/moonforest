// Whom she fights is to be seen as she is (first fight of chapter 1: the blossom between the lens and the road hid the grey wolf, one saw only his bar, 2026-12-30). This tells the eye's own rule (sky-veil.js) which foe that is: the one her
// blows go to, or the nearest that is within nine metres of her. It stays with him until another one is clearly nearer, so that no tree goes to and fro between two of them. Two dozen numbers a picture, nothing is made.
import {canStrike} from '../../foe-seen.js';
export const FOE=Object.freeze({near:9,keep:11,nearer:1.5});
const {sqrt,min,max}=Math;
export function createFoeSight({near,keep,nearer}=FOE){
 const out={x:0,y:0,z:0,tall:1};let held=null;const far=(foe,at)=>{const p=foe.actor.position,x=p.x-at.x,z=p.z-at.z;return x*x+z*z;};
 /** foes: all of this map; at: her feet; locked: the one her blows go to, if there is one. -> {x,y,z,tall} of the foe (the same object every time), or null. */
 return (foes,at,locked=null)=>{
  if(!at){held=null;return null;}
  if(held&&(!canStrike(held)||far(held,at)>keep*keep))held=null;
  if(locked&&canStrike(locked)&&far(locked,at)<keep*keep)held=locked;
  else if(foes){let best=null,d=near*near;for(let i=0;i<foes.length;i++){const foe=foes[i];if(!canStrike(foe)||!foe.actor.position)continue;const q=far(foe,at);if(q<d){d=q;best=foe;}}
   if(best&&best!==held&&(!held||sqrt(far(held,at))>sqrt(d)+nearer))held=best;}
  if(!held)return null;const p=held.actor.position;out.x=p.x;out.y=p.y;out.z=p.z;out.tall=max(.7,min(2.8,(held.sizeScale??1)*1.2));return out;
 };
}
