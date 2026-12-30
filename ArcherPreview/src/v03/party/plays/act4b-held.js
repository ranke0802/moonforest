// What was one line in the dark with a painting under it until 2026-12-30 (c2-fall; stage-act4b.js laidBeside). Out of the dark that Vivian has opened: he lies beside Elena on the stone floor, his left hand open where it
// fell. Hers goes over to it (picture `brought`), and lies in it, palm in palm (picture `held`); it stays there for the rest of the scene.
// Where the hands are was worked out on both skins (/home/claude/story/s4/h, tests/v04-stage-act4b.test.js): palm on palm, nothing deeper in the other than two millimetres.
// The dark behind Vivian is chapter 1's own (elena-cinema.js createRift). Nothing is made per frame; it is there only in the first picture and gone with the play.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {m} from '../pose-parts.js';
import {ease,lyingHead} from './act4a-parts.js';
import {wristThere} from './wrist-there.js';

// His wrist, from the mark he lies on [to his left, up, toward his feet]; hers from his wrist [to her left, up, toward her feet]; from: where hers comes from.
export const HANDS=Object.freeze({his:Object.freeze([.413,.0493,.240]),hers:Object.freeze([.0913,.0458,.0016]),from:Object.freeze([.226,.016,.120]),over:.055});
// Seconds of the first picture: her hand sets out, and is there. rift: how long the dark behind Vivian stays open, how long it takes to close; heads: how far each is turned to the other (radians).
export const TAKES=Object.freeze({sets:1.05,there:2.35});
export const DARKNESS=Object.freeze({place:Object.freeze([2.25,1.15]),height:2.55,stays:1.5,shuts:1.9});
// The lens of the second picture: first both faces and the hands between them, then the hands.
export const NEARS=Object.freeze({from:.5,over:6,eye:[[.42,-.42,1.36],[.43,.16,.80]],aim:[[.46,1.10,.08],[.49,.93,.06]],fov:[.50,.44]});
export const HEADS=Object.freeze({hers:.50,his:.16});
const mix=(a,b,k)=>a+(b-a)*k;
export default function make(stage){
 const at=role=>stage.people.get(role),to={left:null,right:null},his=new Vector3(),hers=new Vector3(),P=new Vector3(),her=lyingHead(),him=lyingHead();
 let rift=null,time=0,held=false;
 // From somebody's mark, in the way he lies: to his left, up, toward his feet.
 const from=(one,[l,u,f],base,out)=>{const s=Math.sin(one.yaw),c=Math.cos(one.yaw),q=one.rig?.left??1;return out.set(base.x+c*q*l+s*f,base.y+u,base.z-s*q*l+c*f);};
 const way=()=>held?1:ease((time-TAKES.sets)/(TAKES.there-TAKES.sets));
 return {
  async prepare(){
   const scene=stage.scene;if(!scene?.getEngine)return;try{const {createRift}=await import('../../elena-cinema.js');rift=createRift(scene);await rift.prepare?.();}catch(error){console.warn('[MoonForest 0.4] the dark behind her',error);rift?.dispose?.();rift=null;}
  },
  open(){time=0;held=false;},
  shot(name){if(name==='brought'){time=0;held=false;}else held=true;if(name!=='brought')rift?.hide?.();},
  update(dt){
   her.undo();him.undo();time+=dt;if(stage.cam!=='brought'||!rift)return;
   const p=stage.spot(DARKNESS.place),k=1-ease((time-DARKNESS.stays)/DARKNESS.shuts);rift.set(p.x,p.y,p.z,k,{height:DARKNESS.height,glow:1.05,time:time+3});
  },
  // `held`: from over the two of them, slowly down to the hands. In the set's frame [right, ahead, up].
  look(name,age,eye,aim){
   if(name!=='held')return false;const k=ease((age-NEARS.from)/NEARS.over);for(const [out,row] of [[eye,NEARS.eye],[aim,NEARS.aim]]){const p=stage.spot([mix(row[0][0],row[1][0],k),mix(row[0][1],row[1][1],k)]);out.set(p.x,p.y+mix(row[0][2],row[1][2],k),p.z);}
   stage.lens?.(mix(NEARS.fov[0],NEARS.fov[1],k));return true;
  },
  reach(one){
   const j=at('j');if(!j)return null;to.left=to.right=null;if(one.role==='j'){to.left=from(j,HANDS.his,j,his);return to;}
   if(one.role!=='e')return null;const joint=j.rig?.find(m('LeftHand'));if(joint){joint.computeWorldMatrix(true);P.copyFrom(joint.absolutePosition);}else from(j,HANDS.his,j,P);
   const k=way();from(one,HANDS.hers,P,hers);if(k<1){from(one,HANDS.from,hers,P);Vector3.LerpToRef(P,hers,k,hers);hers.y+=HANDS.over*Math.sin(Math.PI*k);}to.right=hers;return to;
  },
  draw(){
   const e=at('e'),j=at('j'),k=held?1:ease((time-.5)/1.4);
   if(e?.rig)her.turn(e.rig.find(m('Neck')),e.rig.find(m('Head')),-HEADS.hers*(.35+.65*k)*(e.rig.left??1));if(j?.rig)him.turn(j.rig.find(m('Neck')),j.rig.find(m('Head')),-HEADS.his*(j.rig.left??1));
   if(e?.rig&&way()>=1&&to)wristThere(e.rig,'Right',hers,.08);
  },
  close(){her.undo();him.undo();rift?.hide?.();rift?.dispose?.();rift=null;},
  inspect:()=>({taken:way(),dark:!!rift}),
 };
}
