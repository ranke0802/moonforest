// (copied from the comparison page by sync.sh: do not change here)
// A drawn sword in her right hand alone goes where that hand goes: her arm swings its own way when she runs, lands or recovers from a cut, and the game's place for the blade was up to 7 cm beside it.
// Where the grip lies in her palm says grasp.js. While she draws or rolls the hand goes to the sword instead; there the sword only gives what her arm is too short for.
// Only moved, never turned; shown for one frame, leave() puts it back, so hits and trail keep the game's place.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createGrasp} from './grasp.js';
// metres on her: the most it is moved; how fast it is taken along (1/s)
export const HOLD=Object.freeze({most:.20,speed:36});
export function createSwordHold({rig,scale=()=>1,spec=HOLD}){
 const grip=createGrasp({rig}),d=new Vector3(),was=new Vector3(),inv=new Matrix(),s=grip.sides[1];let n=null,up=null,on=false,w=0;
 return {leave(){if(on&&n.parent!==up)on=false;if(on){n.position.copyFrom(was);n.markAsDirty();on=false;}},rest(){this.leave();w=0;},
  // held: the sword follows her right hand; gives: it only comes as near as her arm needs it
  update(dt,sword,held,gives=false){
   w+=((held?1:0)-w)*(dt>0?1-Math.exp(-dt*spec.speed):0);if(!held&&w<.004)w=0;if(!sword||!s||!(w>0)&&!gives)return;const k=scale();if(!grip.offer(1,sword,k,d))return;
   const l=d.length(),most=spec.most*k;if(l>most)d.scaleInPlace(most/l);d.scaleInPlace(w);
   if(gives&&w<1){// from the shoulder to the wrist as it would be: longer than the arm?
    const x=s.W1.x+d.x-s.S.x,y=s.W1.y+d.y-s.S.y,z=s.W1.z+d.z-s.S.z,far=Math.hypot(x,y,z),lack=Math.min(most,far-(s.La+s.Lf)*.985);if(lack>0){d.x-=x/far*lack;d.y-=y/far*lack;d.z-=z/far*lack;}}
   if(d.lengthSquared()<1e-7)return;n=sword;was.copyFrom(sword.position);on=true;up=sword.parent;d.addInPlace(sword.getAbsolutePosition());if(up){up.computeWorldMatrix(true).invertToRef(inv);Vector3.TransformCoordinatesToRef(d,inv,sword.position);}else sword.position.copyFrom(d);sword.markAsDirty();sword.computeWorldMatrix(true);
  }};
}
