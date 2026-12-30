// (copied from the comparison page by sync.sh: do not change here)
// The empty sheath in guards and cuts: swings its point outwards when the left thigh comes to it, and sits lower where knuckles and pommel would touch its mouth. While she draws or puts away,
// draw.js leads it. Shown for one frame only: leave() gives the game's own place back.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const SHEATH=Object.freeze({long:.80,thigh:[.100,.078],air:.010,throat:.034,box:.032,rest:.024,most:.085,off:.055,step:2*D,steps:19,open:90,shut:9,low:{pflug_left:[.014,-.034,-.030],alber:[.012,-.022,-.030]}});
export function createSheathClear({rig,scale=()=>1,cloth=null,spec=SHEATH}){
 const V=()=>new Vector3(),Q=()=>new Quaternion(),U=rig.joint('LeftUpLeg').node,L=rig.joint('LeftLeg').node,hips=rig.joint('Hips'),m=V(),d=V(),u=V(),w=V(),a=V(),b=V(),e=V(),ax=V(),off=V(),want=V(),push=V(),out=V(),near=V(),q=Q(),r=Q(),inv=new Matrix();let things=null,turn=0,scene=null,raised=0;
 const find=()=>{if(things)return things;scene=U.getScene();const A=rig.body.anchor,H=rig.body.harness;return A?things=[A,H].filter(Boolean).map(n=>({n,p:V(),q:Q(),on:false})):null;},line=n=>{const l=[];for(let k=n;k;k=k.parent)l.unshift(k);for(const k of l){k.markAsDirty?.();k.computeWorldMatrix(true);}};
 const gap=ang=>{Quaternion.RotationAxisToRef(ax,ang,q);d.rotateByQuaternionToRef(q,e);let low=1;const k=scale(),l2=w.lengthSquared();for(let i=0;i<=12;i++){a.copyFrom(e).scaleInPlace(spec.long*k*i/12).addInPlace(m).addInPlace(push);a.subtractToRef(u,b);const t=clamp(Vector3.Dot(b,w)/l2,0,1);w.scaleToRef(t,want);b.subtractInPlace(want);// the skirt lies on the thigh there, and throat and straps are thicker than the rest
   const n=b.length(),r=n-(spec.thigh[0]+(spec.thigh[1]-spec.thigh[0])*t+spec.throat*Math.max(0,1-i/4)*raised)*k;if(r<low){low=r;near.copyFrom(b).scaleInPlace(1/Math.max(1e-5,n));}}return low;};
 return {get turn(){return turn;},leave(){for(const o of things??[])if(o.on){o.on=false;if(o.n.parent!==o.up)continue;o.n.position.copyFrom(o.p);o.n.rotationQuaternion.copyFrom(o.q);o.n.markAsDirty();}},rest(){this.leave();turn=0;off.setAll(0);out.setAll(0);},
  update(dt,s,busy){
   const T=find();if(!T||!s)return;const on=!busy&&!s.inSheath&&!s.drawing&&s.rollT==null&&!s.airborne;for(const o of T)line(o.n);line(U);line(L);const k=scale();
   m.copyFrom(T[0].n.getAbsolutePosition());Vector3.TransformNormalToRef(Vector3.DownReadOnly,T[0].n.getWorldMatrix(),d);d.normalize();U.getAbsolutePosition().subtractToRef(Vector3.ZeroReadOnly,u);L.getAbsolutePosition().subtractToRef(u,w);
   // about the upright through its mouth, the point going away from the leg
   ax.copyFrom(Vector3.UpReadOnly).subtractInPlace(a.copyFrom(d).scaleInPlace(d.y)).normalize();line(hips.node);hips.node.absoluteRotationQuaternion.multiplyToRef(Quaternion.Inverse(hips.restQ),r);Vector3.Right().rotateByQuaternionToRef(r,b);Vector3.CrossToRef(ax,d,e);const sg=Vector3.Dot(e,b)>=0?1:-1;
   raised=clamp((w.y/Math.max(1e-4,w.length())+.80)/.45,0,1);// 0 hanging, 1 lifted half way
   let to=0;push.setAll(0);if(on){// near its mouth only standing further off helps: as far as that goes, then the swing
    for(let n=0;n<3;n++){const lack=spec.air*k-gap(0);if(lack<=0)break;push.addInPlace(near.scaleInPlace(lack));const l=push.length();if(l>spec.off*k){push.scaleInPlace(spec.off*k/l);break;}}to=spec.step*(spec.steps-1)*sg;for(let i=0;i<spec.steps;i++)if(gap(i*spec.step*sg)>=spec.air*k){to=i*spec.step*sg;break;}}
   turn+=(to-turn)*(1-Math.exp(-dt*(Math.abs(to)>Math.abs(turn)?spec.open:spec.shut)));// and outside the cloth where it lies against it: throat and straps are thicker than the rest
   if(on&&cloth?.()){const F=cloth(),at=hips.node.getAbsolutePosition();for(let n=0;n<2;n++){let lack=0;for(let i=0;i<=8;i++){a.copyFrom(d).scaleInPlace(spec.long*k*i/16).addInPlace(m).addInPlace(push);const g=F.outside(a,k);if(g==null)continue;const need=(i<3?spec.box:spec.rest)*k-g;if(need>lack){lack=need;near.copyFromFloats(a.x-at.x,0,a.z-at.z).normalize();}}if(lack<=.001)break;push.addInPlace(near.scaleInPlace(lack));const l=push.length();if(l>spec.most*k){push.scaleInPlace(spec.most*k/l);break;}}}
   {const faster=push.lengthSquared()>out.lengthSquared();out.addInPlace(push.subtractInPlace(out).scaleInPlace(1-Math.exp(-dt*(faster?spec.open:spec.shut))));}const l=on&&spec.low[s.guard];if(l)want.copyFromFloats(l[0]*k,l[1]*k,l[2]*k);else want.setAll(0);off.addInPlace(want.subtractInPlace(off).scaleInPlace(1-Math.exp(-dt*12)));
   if(Math.abs(turn)<1e-4&&off.lengthSquared()<1e-8&&out.lengthSquared()<1e-8)return;Quaternion.RotationAxisToRef(ax,turn,q);off.rotateByQuaternionToRef(r,b);const away=b.add(out);
   // (the straps hang from the sheath itself: first where each is, then where it goes, or they would go twice as far)
   const goes=T.map(o=>{const n=o.n;n.rotationQuaternion??=Quaternion.FromEulerVector(n.rotation);o.p.copyFrom(n.position);o.q.copyFrom(n.rotationQuaternion);o.on=true;o.up=n.parent;n.getAbsolutePosition().subtractToRef(m,a);const p=V(),t=Q();a.rotateByQuaternionToRef(q,p);p.addInPlace(m).addInPlace(away);q.multiplyToRef(n.absoluteRotationQuaternion,t);return [n,p,t];});
   for(const [n,p,t] of goes){if(n.parent){n.parent.computeWorldMatrix(true).invertToRef(inv);Vector3.TransformCoordinatesToRef(p,inv,n.position);Quaternion.Inverse(n.parent.absoluteRotationQuaternion).multiplyToRef(t,n.rotationQuaternion);}else{n.position.copyFrom(p);n.rotationQuaternion.copyFrom(t);}n.rotationQuaternion.normalize();n.markAsDirty();n.computeWorldMatrix(true);}
  }};
}
