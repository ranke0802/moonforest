// A foe between the camera and the hero (2026-11-29, user, checklist U06): the camera
// rises a little until the hero is clear again, then settles back. It moves the camera
// by the difference from what it added last frame, so the player's own orbit is kept.
// Foes are not faded: seeing them is the fight. Per frame: one segment test per foe,
// no allocation.
import {canStrike} from '../foe-seen.js';
export const FOE_LIFT=Object.freeze({lift:.28,rise:1.6,fall:.8,clearHold:.6,size:.95});
export function createFoeLift(){
 let applied=0,clearFor=0;const base={x:0,y:0,z:0};
 // The view as it would be without the lift (an orbit camera): judged from there, a lifted
 // camera does not drop back onto the same foe and rise again.
 function baseEye(camera){
  const t=camera.target,r=camera.radius;
  if(!t||!Number.isFinite(r)||!Number.isFinite(camera.alpha))return camera.globalPosition??camera.position;
  const b=camera.beta+applied,sb=Math.sin(b);
  base.x=t.x+r*Math.cos(camera.alpha)*sb;base.y=t.y+r*Math.cos(b);base.z=t.z+r*Math.sin(camera.alpha)*sb;
  return base;
 }
 function blockedBy(eye,fx,fy,fz,foes){
  const dx=fx-eye.x,dy=fy-eye.y,dz=fz-eye.z,len2=dx*dx+dy*dy+dz*dz;
  if(!(len2>1e-6))return false;
  for(let i=0;i<foes.length;i++){
   const foe=foes[i];
   if(!canStrike(foe))continue;
   const p=foe.actor?.position;if(!p)continue;
   const r=(foe.radius??.7)*FOE_LIFT.size,cy=p.y+r;
   const t=((p.x-eye.x)*dx+(cy-eye.y)*dy+(p.z-eye.z)*dz)/len2;
   if(t<=.05||t>=.95)continue;   // behind the camera or past the hero
   const ox=eye.x+dx*t-p.x,oy=eye.y+dy*t-cy,oz=eye.z+dz*t-p.z;
   if(ox*ox+oy*oy+oz*oz<r*r)return true;
  }
  return false;
 }
 return {
  get applied(){return applied;},
  // focus: the hero's chest {x,y,z}. enabled false (cutscene, first person, not playing):
  // the camera belongs to someone else; what was added is forgotten, not undone.
  update(camera,focus,foes,dt,enabled=true){
   if(!enabled||!camera||!focus){applied=0;clearFor=0;return 0;}
   const eye=baseEye(camera);
   const blocked=!!eye&&blockedBy(eye,focus.x,focus.y,focus.z,foes??[]);
   clearFor=blocked?0:clearFor+dt;
   const want=blocked?FOE_LIFT.lift:clearFor>FOE_LIFT.clearHold?0:applied;
   const step=(want>applied?FOE_LIFT.rise:FOE_LIFT.fall)*dt,change=Math.max(-step,Math.min(step,want-applied));
   if(!change)return applied;
   const lower=camera.lowerBetaLimit??.01,upper=camera.upperBetaLimit??Math.PI-.01,before=camera.beta;
   const beta=Math.max(lower,Math.min(upper,before-change));   // a smaller beta is a higher camera
   camera.beta=beta;applied+=before-beta;
   return applied;
  },
 };
}
