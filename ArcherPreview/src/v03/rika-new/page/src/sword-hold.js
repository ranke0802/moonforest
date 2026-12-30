// (copied from the comparison page by sync.sh: do not change here)
// A drawn sword in her right hand alone goes where that hand goes: her arm swings its own way when she runs, lands or recovers from a cut, and the game's place for the blade was up to 7 cm beside it.
// Where the grip lies in her palm says grasp.js. While she draws or rolls the hand goes to the sword instead; there the sword only gives what her arm is too short for.
// And where the game's place for it leaps from one picture to the next (a guard broken by a roll: 67 cm; the end of a roll, a guard let go, the first picture of putting it away) what it leaps is left behind and made
// good softly; not while both hands hold it: a cut is as fast as it is.
// Shown for one frame, leave() puts it back, so hits and trail keep the game's place.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createGrasp} from './grasp.js';
// metres on her: the most it is moved; how fast it is taken along (1/s)
// leap: faster than so many metres and degrees a second against her chest is a leap; made good so fast (1/s)
export const HOLD=Object.freeze({most:.20,speed:36,leap:[7,1500,24]});
export function createSwordHold({rig,scale=()=>1,spec=HOLD}){
 const grip=createGrasp({rig}),d=new Vector3(),was=new Vector3(),wasQ=new Quaternion(),inv=new Matrix(),s=grip.sides[1];let n=null,up=null,on=false,w=0;
 // ---- leaps, seen from her chest: the grip's place and the blade's turn
 const chest=rig.joint('Spine2').node,V=()=>new Vector3(),Q=()=>new Quaternion(),g=V(),y=V(),e=V(),p0=V(),gone={p:V(),v:V(),r:V(),u:V(),on:false},q=Q(),b=Q(),c=Q(),t=Q(),q0=Q();let seen=false;
 const fades=(x,v,k,dt)=>{const E=Math.exp(-k*dt);for(const a of ['x','y','z']){const m=(v[a]+k*x[a])*dt;v[a]=(v[a]-k*m)*E;x[a]=(x[a]+m)*E;}},none=()=>{for(const k of ['p','v','r','u'])gone[k].setAll(0);gone.on=false;};
 function calm(dt,sword,both){
  for(const l of line(chest))l.computeWorldMatrix(true);sword.computeWorldMatrix(true);const m=sword.getWorldMatrix().m,far=Math.hypot(m[4],m[5],m[6])*.62;b.copyFrom(sword.absoluteRotationQuaternion);Quaternion.InverseToRef(chest.absoluteRotationQuaternion,q);y.copyFromFloats(0,far,0).rotateByQuaternionToRef(b,y);
  g.copyFrom(sword.getAbsolutePosition()).addInPlace(y).subtractInPlace(chest.getAbsolutePosition()).rotateByQuaternionToRef(q,g);q.multiplyToRef(b,c);const [vm,wm,k]=spec.leap;
  if(seen&&dt>0){if(!both){g.subtractToRef(p0,e);const l=e.length(),most=vm*dt*scale();if(l>most){gone.p.subtractInPlace(e.scaleInPlace(1-most/l));gone.on=true;}
    Quaternion.InverseToRef(q0,t);c.multiplyToRef(t,b);if(b.w<0)b.scaleInPlace(-1);const n=Math.sqrt(b.x*b.x+b.y*b.y+b.z*b.z),a=2*Math.atan2(n,b.w),mw=wm*dt*Math.PI/180;if(a>mw&&n>1e-6){const h=(a-mw)/n;gone.r.x-=b.x*h;gone.r.y-=b.y*h;gone.r.z-=b.z*h;const z=gone.r.length();if(z>Math.PI)gone.r.scaleInPlace(Math.PI/z);gone.on=true;}}
   if(gone.on){fades(gone.p,gone.v,both?k*1.6:k,dt);fades(gone.r,gone.u,both?k*1.6:k,dt);if(gone.p.lengthSquared()<1e-7&&gone.r.lengthSquared()<1e-5)none();}}else none();
  p0.copyFrom(g);q0.copyFrom(c);seen=true;if(!gone.on)return;
  // there it is shown
  keep(sword);const z=gone.r.length();if(z>1e-6){const h=Math.sin(z/2)/z;t.copyFromFloats(gone.r.x*h,gone.r.y*h,gone.r.z*h,Math.cos(z/2));t.multiplyToRef(c,b);}else b.copyFrom(c);chest.absoluteRotationQuaternion.multiplyToRef(b,t);
  g.addInPlace(gone.p).rotateByQuaternionToRef(chest.absoluteRotationQuaternion,g);g.addInPlace(chest.getAbsolutePosition());y.copyFromFloats(0,far,0).rotateByQuaternionToRef(t,y);g.subtractInPlace(y);
  const P=sword.parent;if(P){P.computeWorldMatrix(true).invertToRef(inv);Vector3.TransformCoordinatesToRef(g,inv,sword.position);Quaternion.InverseToRef(P.absoluteRotationQuaternion,q);q.multiplyToRef(t,sword.rotationQuaternion);}else{sword.position.copyFrom(g);sword.rotationQuaternion.copyFrom(t);}
  sword.rotationQuaternion.normalize();sword.markAsDirty();sword.computeWorldMatrix(true);
 }
 const line=x=>{if(line.of!==x){line.of=x;line.l=[];for(let k=x;k?.computeWorldMatrix;k=k.parent)line.l.unshift(k);}return line.l;},keep=sword=>{if(on)return;sword.rotationQuaternion??=sword.rotation.toQuaternion();n=sword;was.copyFrom(sword.position);wasQ.copyFrom(sword.rotationQuaternion);on=true;up=sword.parent;};
 return {leave(){if(on&&n.parent!==up)on=false;if(on){n.position.copyFrom(was);n.rotationQuaternion?.copyFrom(wasQ);n.markAsDirty();on=false;}},rest(){this.leave();w=0;seen=false;none();},get gone(){return gone;},
  // held: the sword follows her right hand; gives: it only comes as near as her arm needs it; both: two hands on it
  update(dt,sword,held,gives=false,both=false){follow(dt,sword,held,gives);if(sword)calm(dt,sword,both);}};
 function follow(dt,sword,held,gives){
   w+=((held?1:0)-w)*(dt>0?1-Math.exp(-dt*spec.speed):0);if(!held&&w<.004)w=0;if(!sword||!s||!(w>0)&&!gives)return;const k=scale();if(!grip.offer(1,sword,k,d))return;
   const l=d.length(),most=spec.most*k;if(l>most)d.scaleInPlace(most/l);d.scaleInPlace(w);
   if(gives&&w<1){// from the shoulder to the wrist as it would be: longer than the arm?
    const x=s.W1.x+d.x-s.S.x,y=s.W1.y+d.y-s.S.y,z=s.W1.z+d.z-s.S.z,far=Math.hypot(x,y,z),lack=Math.min(most,far-(s.La+s.Lf)*.985);if(lack>0){d.x-=x/far*lack;d.y-=y/far*lack;d.z-=z/far*lack;}}
   if(d.lengthSquared()<1e-7)return;keep(sword);d.addInPlace(sword.getAbsolutePosition());if(up){up.computeWorldMatrix(true).invertToRef(inv);Vector3.TransformCoordinatesToRef(d,inv,sword.position);}else sword.position.copyFrom(d);sword.markAsDirty();sword.computeWorldMatrix(true);
  }
}
