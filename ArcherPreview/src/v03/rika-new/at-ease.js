// A double of the new Rika (double.js) who does nothing: she stands as she who is played stands, by her own clip, the sword in her right hand with its point down, or in its sheath, and goes from the one to the other
// (chapter 2: she comes in with it, says that she has not come to hurt anybody, and puts it away; party/party-rival.js `blade`). It is what frame.js tells her body at rest, for somebody who is not played. The old
// skeleton under her, sword and sheath are moved as in play, by warrior-scabbard.js (party/party-fencer.js).
//
//  const ease=createEase({body,told,carry,hilt,state,foot}); ease.lead(dt,on): right after her pose has been copied; ease.tell(dt,scabbard): the words, in place of those of a sword in both hands.
// Nothing is made per frame.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {STANCE_TIMING} from '../scabbard-stance.js';

export function createEase({body,told,carry,hilt,state,foot}){
 const {rika,puppet}=body,joint=name=>puppet.joint('mixamorig:'+name)??puppet.joint(name),hips=joint('Hips'),spine=joint('Spine'),HANDS=[false,true],ON=[false,true],h0=new Quaternion(),h1=new Quaternion(),p0=new Vector3(),a=new Vector3(),b=new Vector3();
 let drawn=0,was=null,after=9;
 return {
  // Her hips are led by her own standing clip, her trunk goes along with them (frame.js lead()); off: they are the guard's again, over a quarter of a second.
  lead(dt,on){
   if(!rika.moves?.has('ease')||!hips||!on&&!(rika.real>0))return;h0.copyFrom(hips.rotationQuaternion);p0.copyFrom(hips.position);rika.lead(dt,puppet.asset,on?'ease':null,0);if(!(rika.real>0)||!spine)return;
   spine.position.rotateByQuaternionToRef(h0,a);a.addInPlace(p0);hips.position.subtractToRef(p0,b);a.addInPlace(b).subtractInPlace(hips.position);Quaternion.InverseToRef(hips.rotationQuaternion,h1);a.rotateByQuaternionToRef(h1,spine.position);
   h1.multiplyInPlace(h0).multiplyToRef(spine.rotationQuaternion,spine.rotationQuaternion);spine.rotationQuaternion.normalize();
  },
  tell(dt,s){
   const drawing=!!s.transitioning,draws=s.transitionKind==='draw',inside=!!s.swordInScabbard;
   drawn=drawing?was===s.transitionKind?drawn+dt/(draws?STANCE_TIMING.drawSeconds:STANCE_TIMING.sheatheSeconds):0:0;was=drawing?s.transitionKind:null;
   carry.mode=drawing&&draws?null:rika.moves?.has('ease')?'clip':'ease';carry.sole=carry.mode==='clip';carry.still=true;carry.closes=.8;carry.full=inside&&!drawing;
   HANDS[1]=drawing?draws?drawn>=.15:drawn<=.80:!inside;const has=drawing||!inside;carry.hilt=has||carry.hilt&&(after+=dt)<.25?hilt:null;if(has)after=0;ON[1]=hilt.on=has&&(!drawing||draws||drawn<=.80);
   told.drawing=drawing?s.transitionKind:null;told.drawT=drawn;told.inSheath=inside;told.hilt=hilt.on?hilt:null;told.holds=state.holds=HANDS;told.fight=false;/* a calm face */state.on=ON;state.grip=false;foot.bears=0;foot.own=carry.sole&&rika.real>.999;
  },
  // Both hands are on it again.
  off(){if(!was&&carry.mode===null)return;was=null;drawn=0;carry.mode=null;carry.sole=false;carry.full=false;carry.closes=.45;hilt.on=true;foot.own=false;told.drawing=null;told.drawT=0;told.fight=true;},
 };
}
