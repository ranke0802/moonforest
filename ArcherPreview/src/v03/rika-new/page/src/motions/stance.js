// (copied from the comparison page by sync.sh: do not change here)
// stance.js : see index.js for what comes in, kit.js for the tools. Runs last.
// In the guards the borrowed hips go along with the chest, whichever foot stands ahead: with the right foot forward in a right guard one thigh stood turned out of its hip by a hundred degrees and the other
// crossed the middle (a body has about 45). Steel hid it, a short skirt does not (author, 12-30: "허벅지 고관절 위치가 이상함"). Here the pelvis looks to where the middle of both knees looks, as far as a back
// turns against its chest; chest, arms and sword stay where they are, the feet stay on their places, and a foot turns on its ball only where a hip would still be asked too much.
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {D,X,Y,Z,Vector3,Quaternion,clamp,glide} from './kit.js';
export const STANCE=Object.freeze({
 back:48*D,              // chest against pelvis, about the upright
 out:[-5*D,40*D],        // a knee against the pelvis: inwards, outwards
 foot:36*D,              // the most a foot is turned on its ball for it
 k:13,on:8,off:12,
 share:[.64,.30],
 in:15});                // when the ring of guards takes her out of a run or a draw the borrowed legs are somewhere else in one frame (18 cm): they go there from where they were, this fast (1/s)      // how much of the pelvis' turn is still in the low and the middle back
export function create({kit,rig}){
 const J=kit.J,inv=q=>Quaternion.Inverse(q),about=a=>Quaternion.RotationAxis(Y,a),hips=J('Hips'),low=J('Spine'),mid=J('Spine1'),chest=J('Spine2'),ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 const yaw=(j,axis=Z)=>{const v=axis.clone().applyRotationQuaternionInPlace(inv(j.restQ)).applyRotationQuaternionInPlace(j.q);return Math.atan2(v.x,v.z);},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const across0=(v,n)=>{const r=v.subtract(n.scale(Vector3.Dot(v,n)));return r.lengthSquared()<1e-9?r:r.normalize();},basis=(f,t)=>{const q=new Quaternion();Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(f,t,Vector3.Cross(f,t),new Matrix()),q);return q;};
 const legs=['Left','Right'].map((s,i)=>{const u=J(s+'UpLeg'),k=J(s+'Leg'),f=J(s+'Foot'),t=J(s+'ToeBase'),a=k.restP.subtract(u.restP).normalize(),b=f.restP.subtract(k.restP).normalize();
  return {s,limb:s+'UpLeg',out:i?-1:1,u,k,f,t,turn:glide(STANCE.k),bu:inv(basis(a,across0(X,a))).multiply(u.restQ).normalize(),bk:inv(basis(b,across0(X,b))).multiply(k.restQ).normalize()};});
 // thigh and shin as a hinge has them: the knee's axis across the plane the leg bends in
 function plumb(o,pole,w){kit.read();const H=o.u.p.clone(),K=o.k.p.clone(),C=o.f.p.clone(),foot=o.f.q.clone(),shin=o.k.q.clone(),n=Vector3.Cross(pole,C.subtract(H)).normalize(),a=K.subtract(H).normalize(),b=C.subtract(K).normalize();
  kit.set(o.u,Quaternion.Slerp(o.u.q,basis(a,across0(n,a)).multiply(o.bu).normalize(),w).normalize());kit.set(o.k,Quaternion.Slerp(shin,basis(b,across0(n,b)).multiply(o.bk).normalize(),w).normalize());kit.set(o.f,foot);}
 // where feet and hips were in the last picture, and what is still left of the way to where they are asked
 const was={on:false,hips:new Vector3(),way:new Vector3(),off:new Vector3(),feet:legs.map(()=>({p:new Vector3(),v:new Vector3(),q:new Quaternion(),t:new Quaternion(),off:new Vector3(),oq:new Quaternion(),ot:new Quaternion(),side:new Vector3(),from:new Vector3()})),t:9,ring:false};
 // which way the knee stands out from the line hip-foot; a leg that goes from the run into the guard must not swing its knee round in one picture
 const kneeSide=(o,r)=>{const a=o.f.p.subtract(o.u.p),l=a.length()||1;a.scaleInPlace(1/l);o.k.p.subtractToRef(o.u.p,r);r.subtractInPlace(a.scale(Vector3.Dot(r,a)));const n=r.length();return n>.004?r.scaleInPlace(1/n):r;};
 function note(dt){kit.read();const seen=was.on&&dt>0;was.way.copyFrom(hips.p).subtractInPlace(was.hips);if(!seen)was.way.setAll(0);was.hips.copyFrom(hips.p);legs.forEach((o,i)=>{const b=was.feet[i];b.v.copyFrom(o.f.p).subtractInPlace(b.p);if(!seen)b.v.setAll(0);b.p.copyFrom(o.f.p);b.q.copyFrom(o.f.q);b.t.copyFrom(o.t.q);kneeSide(o,b.side);});was.on=true;}
 function comeIn(dt,s){
  if(s.ring&&!was.ring&&was.on&&dt>0){was.t=0;was.off.copyFrom(was.hips).addInPlace(was.way).subtractInPlace(hips.p);legs.forEach((o,i)=>{const b=was.feet[i];b.off.copyFrom(b.p).addInPlace(b.v).subtractInPlace(o.f.p);b.from.copyFrom(b.side);b.q.multiplyToRef(inv(o.f.q),b.oq);b.t.multiplyToRef(inv(o.t.q),b.ot);for(const q of [b.oq,b.ot])if(q.w<0)q.scaleInPlace(-1);});}
  was.ring=!!s.ring;if(was.t>.5)return;was.t+=dt;const x=STANCE.in*was.t,k=(1+x)*Math.exp(-x);if(k<.004){was.t=9;return;}
  const now=legs.map((o,i)=>{const b=was.feet[i];return {p:o.f.p.add(b.off.scale(k)),q:Quaternion.Slerp(Quaternion.Identity(),b.oq,k).multiply(o.f.q).normalize(),t:Quaternion.Slerp(Quaternion.Identity(),b.ot,k).multiply(o.t.q).normalize(),side:Vector3.Lerp(kneeSide(o,new Vector3()),b.from,k)};});
  const over=was.off.scale(k);kit.shift(over);goes(over,s);kit.read();legs.forEach((o,i)=>{const n=now[i];kit.reach(o.limb,n.p,{pole:n.side,keep:false});kit.set(o.f,n.q);kit.set(o.t,n.t);kit.read();});}
 // the sheath goes along with her hips there too, and with it the blade while it is still inside (s.tube, draw.js)
 let blade=null;function goes(by,s){let r=hips.node;while(r.parent)r=r.parent;const d=by.scale(r.scaling.x).applyRotationQuaternionInPlace(r.rotationQuaternion);if(d.lengthSquared()<1e-9)return;const scene=hips.node.getScene();things??=[rig.body.anchor,rig.body.harness].filter(Boolean).map(n=>({n,p:new Vector3(),q:new Quaternion(),on:false}));blade??={n:rig.body.sword,p:new Vector3(),q:new Quaternion(),on:false};
  const line=n=>{const l=[];for(let x=n;x;x=x.parent)l.unshift(x);for(const x of l){x.markAsDirty?.();x.computeWorldMatrix(true);}},all=[...things];if(s.tube&&blade.n?.parent&&blade.n.parent.name!=='v03-scabbard-sword-socket')all.push(blade);
  for(const o of all){const n=o.n;if(!n.parent||!n.isEnabled())continue;line(n);n.rotationQuaternion??=Quaternion.FromEulerVector(n.rotation);if(!o.on){o.p.copyFrom(n.position);o.q.copyFrom(n.rotationQuaternion);o.up=n.parent;o.on=true;}n.position.copyFrom(Vector3.TransformCoordinates(n.getAbsolutePosition().add(d),Matrix.Invert(n.parent.getWorldMatrix())));n.markAsDirty();n.computeWorldMatrix(true);}}
 let w=0,things=null;const aim=glide(STANCE.k),info={};
 // the sheath hangs from the belt: round with the hips (one frame, leave() puts it back)
 function sheath(by,at){const scene=hips.node.getScene();things??=[rig.body.anchor,rig.body.harness].filter(Boolean).map(n=>({n,p:new Vector3(),q:new Quaternion(),on:false}));const turn=about(by);
  // (the straps may hang from the sheath: first where all of them are, then where they go)
  const line=n=>{const l=[];for(let x=n;x;x=x.parent)l.unshift(x);for(const x of l){x.markAsDirty?.();x.computeWorldMatrix(true);}},goes=[];
  for(const o of things){const n=o.n;if(!n.parent||!n.isEnabled())continue;line(n);n.rotationQuaternion??=Quaternion.FromEulerVector(n.rotation);if(!o.on){o.p.copyFrom(n.position);o.q.copyFrom(n.rotationQuaternion);}o.up=n.parent;o.on=true;goes.push([n,n.getAbsolutePosition().subtract(at).applyRotationQuaternionInPlace(turn).addInPlace(at),turn.multiply(n.absoluteRotationQuaternion)]);}
  for(const [n,p,q] of goes){line(n.parent);n.position.copyFrom(Vector3.TransformCoordinates(p,Matrix.Invert(n.parent.getWorldMatrix())));n.rotationQuaternion.copyFrom(inv(n.parent.absoluteRotationQuaternion).multiply(q).normalize());n.markAsDirty();n.computeWorldMatrix(true);}}
 function leave(){for(const o of [...things??[],...blade?[blade]:[]])if(o.on){o.on=false;if(o.n.parent!==o.up)continue;o.n.position.copyFrom(o.p);o.n.rotationQuaternion.copyFrom(o.q);o.n.markAsDirty();}}
 const api={info,leave,rest(){leave();w=0;for(const o of legs)o.turn.set(0);was.on=was.ring=false;was.t=9;},
  update(dt,s){kit.read();comeIn(dt,s);api.turn(dt,s);note(dt);},
  turn(dt,s){
   const on=s.ring&&!s.tube&&!s.airborne&&s.rollT==null&&s.attackT==null;/* (while the blade is still in the sheath her hips stay with it) */w+=((on?1:0)-w)*(1-Math.exp(-dt*(on?STANCE.on:STANCE.off)));if(w<.004){w=0;for(const o of legs)o.turn.set(0);return;}
   kit.read();// (all seen from the borrowed hips: in the whirl from side to side everything spins, and nothing of it is to be late)
   const S=STANCE,h=yaw(hips),c=wrap(yaw(chest)-h),f=legs.map(o=>wrap(yaw(o.f)-h)),want=clamp((f[0]+f[1])/2,c-S.back,c+S.back);if(!info.on)aim.set(0);info.on=true;
   const e=ease(w),turn=aim.to(want,dt)*e;info.turn=turn/D;info.chest=c/D;
   const feet=legs.map((o,i)=>{const out=wrap(f[i]-turn)*o.out,by=o.turn.to(clamp(out>S.out[1]?S.out[1]-out:out<S.out[0]?S.out[0]-out:0,-S.foot,S.foot)*o.out,dt)*e,q=about(by),b=o.t.p.clone();info[o.s]=[out/D,by/D];
    return {p:o.f.p.subtract(b).applyRotationQuaternionInPlace(q).addInPlace(b),q:q.multiply(o.f.q).normalize(),t:q.multiply(o.t.q).normalize(),yaw:h+f[i]+by,knee:o.k.p.subtract(o.u.p.add(o.f.p).scaleInPlace(.5))};});
   const at=hips.p.clone(),C=chest.p.clone(),qc=chest.q.clone(),q0=low.q.clone(),q1=mid.q.clone();
   kit.set(hips,about(turn).multiply(hips.q).normalize());kit.set(low,about(turn*S.share[0]).multiply(q0).normalize());kit.set(mid,about(turn*S.share[1]).multiply(q1).normalize());kit.set(chest,qc);kit.read();kit.shift(C.subtract(chest.p));kit.read();
   legs.forEach((o,i)=>{const F=feet[i],d=F.p.subtract(o.u.p).normalize(),ahead=across0(new Vector3(Math.sin(F.yaw),0,Math.cos(F.yaw)),d),had=across0(F.knee,d),pole=across0(Vector3.Lerp(had,ahead,.85*e),d);
    kit.reach(o.limb,F.p,{pole,keep:false});plumb(o,pole,e);kit.set(o.f,F.q);kit.set(o.t,F.t);kit.read();});
   {let r=hips.node;while(r.parent)r=r.parent;const p=at.scale(r.scaling.x).applyRotationQuaternionInPlace(r.rotationQuaternion).addInPlace(r.position);if(Math.abs(turn)>1e-3)sheath(turn,p);}
   if(!on&&w<.02)info.on=false;
  }};
 return api;
}
