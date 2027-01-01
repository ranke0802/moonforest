// (copied from the comparison page by sync.sh: do not change here)
// Standing at ease her arms hang as in the author's drawing: upper arm close to the body, forearm a little outwards round the skirt, palms to the thighs. The recorded way of standing (old Rika's) holds one
// elbow far out and behind: without her armour that looked like a shoulder out of its joint. A share of the recorded sway stays. Where the skirt stands further out than the drawing's (hip put forward),
// the whole arm opens at the shoulder by the few degrees it takes: the elbow never swings out for it. Before girdle and arm limits; hand-clear.js only watches afterwards.
import {createKit,Quaternion,Vector3,D,clamp} from './motions/kit.js';
// degrees from the plumb line: out (away from the body), ahead; turn: inwards about the bone itself (she is bound with her palms ahead: so they come to the thighs, thumbs in front); share: how much of it is laid on; most: how far the arm may open for the skirt; air: metres between skin and leather
export const HANG=Object.freeze({share:.94,upper:{out:6.5,ahead:-1.5,turn:12},fore:{out:3.5,ahead:9,turn:50},hand:{out:3.5,ahead:13,turn:82},open:[.85,1,.6],most:6,air:.003,in:5,out:9});
export function createHang({rig,root,scale=()=>1,cloth,points,spec=HANG}){
 const kit=createKit(rig),J=kit.J,w=new Vector3(),q=new Quaternion(),turn=new Quaternion(),roll=new Quaternion(),f=new Vector3(),hips=J('Hips'),unrest=Quaternion.Inverse(hips.restQ),names=['upper','fore','hand'];
 const sides=['Left','Right'].map((s,i)=>({i,g:i?-1:1,w:0,open:0,want:0,bones:[[J(s+'Arm'),J(s+'ForeArm')],[J(s+'ForeArm'),J(s+'Hand')],[J(s+'Hand'),J(s+'HandMiddle1')]].map(([j,to],n)=>({o:spec[names[n]],k:spec.open[n],j,rest:to.restP.subtract(j.restP).normalize()}))}));
 const lay=(s,u)=>{for(const b of s.bones){const o=(b.o.out+b.k*s.open)*D,h=b.o.ahead*D;f.copyFromFloats(s.g*Math.sin(o),-Math.cos(o)*Math.cos(h),Math.sin(h)*Math.cos(o)).normalize();Quaternion.FromUnitVectorsToRef(b.rest,f,q);Quaternion.RotationAxisToRef(f,s.g*b.o.turn*D,roll);const want=turn.multiply(roll).multiply(q).multiply(b.j.restQ).normalize();kit.set(b.j,Quaternion.Slerp(b.j.q,want,u).normalize());kit.read();}};
 return {sides,spec,rest(){for(const s of sides)s.w=s.open=0;},
  // on: [left, right], a hand that is free while she stands; dt 0: at once
  update(dt,on=[true,true]){
   for(const s of sides){const to=on[s.i]?1:0;s.w=dt>0?s.w+(to-s.w)*(1-Math.exp(-dt*(to>s.w?spec.in:spec.out))):to;if(s.w<.002)s.w=0;}
   if(!sides[0].w&&!sides[1].w)return false;kit.read();
   f.copyFromFloats(0,0,1).rotateByQuaternionToRef(hips.q.multiply(unrest),f);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,Math.atan2(f.x,f.z),turn);
   const F=cloth?.(),k=scale(),M=F?root.computeWorldMatrix(true):null;
   for(const s of sides){if(!s.w)continue;const u=s.w*s.w*(3-2*s.w)*spec.share,keep=s.bones.map(b=>b.j.q.clone());lay(s,u);if(!F)continue;
    // how deep the deepest of hand and fingers would be: so many degrees more
    let m=-1;for(const [j,rad] of points()[s.i].pts){Vector3.TransformCoordinatesToRef(j.p,M,w);const g=F.outside(w,k);if(g!=null)m=Math.max(m,rad+spec.air-g);}
    const reach=Vector3.Distance(s.bones[0].j.p,s.bones[2].j.p)+.07;s.want=m>-1?clamp(s.open+m/reach/D,0,spec.most):0;const was=s.open;s.open=dt>0?s.open+(s.want-s.open)*(1-Math.exp(-dt*12)):s.want;
    if(Math.abs(s.open-was)>.02){s.bones.forEach((b,n)=>{kit.set(b.j,keep[n]);kit.read();});lay(s,u);}}
   return true;}};
}
