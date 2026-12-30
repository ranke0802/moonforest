// (copied from the comparison page by sync.sh: do not change here)
// The last word on her arms: an elbow is a hinge, a wrist goes only so far, bones keep their length. Runs once a frame on the finished pose, before any cloth, and turns joints only.
//  1. the upper arm is turned about itself until the elbow folds the way an elbow folds (shoulder, elbow and wrist stay where they are);
//  2. the forearm takes half of the hand's turn, as the radius goes round the ulna;
//  3. a wrist past its limit is brought back to it. With a hilt in the hand the arm then follows, so that the palm stays on the grip.
// createArmLimits({bones, hinge}): bones: joint-settle.js bonesOf(); hinge: [left,right], which way each forearm folds in the bind pose.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const D=Math.PI/180,AHEAD=[[.19,.16,.97],[-.20,.16,.97]];
export const ARM=Object.freeze({wrist:30*D,soft:4.5*D,side:15*D,sideSoft:4*D,elbow:141*D,turn:75*D,sure:[1*D,4*D],least:3*D,far:235*D,speed:1100*D,swift:1400*D,grip:[.85,.32],passes:6});
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export function createArmLimits({bones,hinge=null,spec=ARM}){
 const at=n=>bones.find(r=>r.name===n&&r.restQ&&r.restP)??null,inv=q=>Quaternion.Inverse(q),V3=()=>new Vector3(),Q4=()=>new Quaternion();
 const way=(a,b)=>b.restP.subtract(a.restP).normalize(),across=(v,n)=>v.subtract(n.scale(Vector3.Dot(v,n))).normalize(),into=(v,q)=>v.applyRotationQuaternion(inv(q));
 const arms=['Left','Right'].map((s,i)=>{const A=at(s+'Arm'),F=at(s+'ForeArm'),H=at(s+'Hand'),M=at(s+'HandMiddle1'),I=at(s+'HandIndex1')??at(s+'HandThumb1'),K=at(s+'HandPinky1')??M;if(!A||!F||!H||!M)return null;
  const u=way(A,F),f=way(F,H),h=way(H,M),to=across(new Vector3(...((hinge??AHEAD)[i])),u),bar=Vector3.Cross(to,u).normalize(),thumb=I&&K&&I!==K?across(way(K,I),h):across(to,h),palm=Vector3.Cross(h,thumb).scaleInPlace(i?-1:1).normalize();
  const line=[];for(let n=A.node.parent;n?.computeWorldMatrix;n=n.parent)line.unshift(n);
  return {i,A,F,H,M,line,u:into(u,A.restQ),to:into(to,A.restQ),bar:into(bar,A.restQ),carry:Math.asin(clamp(Vector3.Dot(f,bar),-1,1)),f:into(f,F.restQ),h:into(h,H.restQ),palm:into(palm,H.restQ),thumb:into(thumb,H.restQ),rel:inv(A.restQ).multiply(F.restQ).normalize(),relH:inv(F.restQ).multiply(H.restQ).normalize(),size:Vector3.Distance(H.restP,M.restP)/Math.max(1e-9,Vector3.Distance(A.restP,F.restP)),roll:0,twist:0,
   S:V3(),E:V3(),W:V3(),qa:Q4(),qf:Q4(),qh:Q4()};}).filter(Boolean);
 const a=V3(),b=V3(),c=V3(),d=V3(),e=V3(),g=V3(),p=V3(),q=Q4(),r=Q4(),t=Q4();
 const pose=(node,up,world)=>{Quaternion.InverseToRef(up,q);q.multiplyToRef(world,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();};
 const turn=(out,axis,angle)=>{Quaternion.RotationAxisToRef(axis,angle,t);t.multiplyToRef(out,r);out.copyFrom(r);};
 const lead=(out,from,to)=>{Quaternion.FromUnitVectorsToRef(from,to,t);t.multiplyToRef(out,r);out.copyFrom(r).normalize();};
 // where the hilt lies in this palm, from the wrist
 const palmAt=(o,qh,L,out)=>{o.h.rotateByQuaternionToRef(qh,out);out.scaleInPlace(spec.grip[0]*o.size*L);o.palm.rotateByQuaternionToRef(qh,e);out.addInPlace(e.scaleInPlace(spec.grip[1]*o.size*L));return out;};
 // grip: a hilt in both hands, or [left, right]
 return {arms,rest(){for(const o of arms)o.last=o.now=o.rolled=undefined;},update({grip:holding=false,dt=0}={}){
  for(const o of arms){const grip=Array.isArray(holding)?!!holding[o.i]:holding;
   for(let i=0;i<o.line.length;i++){if(i)o.line[i].markAsDirty();o.line[i].computeWorldMatrix(true);}for(const x of [o.A,o.F,o.H]){x.node.markAsDirty();x.node.computeWorldMatrix(true);}
   const {S,E,W,qa,qf,qh}=o;S.copyFrom(o.A.node.getAbsolutePosition());E.copyFrom(o.F.node.getAbsolutePosition());W.copyFrom(o.H.node.getAbsolutePosition());qa.copyFrom(o.A.node.absoluteRotationQuaternion);qf.copyFrom(o.F.node.absoluteRotationQuaternion);qh.copyFrom(o.H.node.absoluteRotationQuaternion);
   const La=Vector3.Distance(S,E),Lf=Vector3.Distance(E,W);
   // ---- wrist, and the arm after it
   for(let pass=0;pass<spec.passes;pass++){
    W.subtractToRef(E,a).normalize();Quaternion.InverseToRef(qh,q);a.rotateByQuaternionToRef(q,b);
    // the forearm seen from the hand: along the fingers, to the thumb, out of the palm; to the thumb it goes less far than to the palm
    const side=Math.asin(clamp(Vector3.Dot(b,o.thumb),-1,1)),flex=Math.asin(clamp(Vector3.Dot(b,o.palm),-1,1)),held=(v,most,soft)=>{const x=Math.abs(v);return x<=most?v:Math.sign(v)*(most+soft*(1-Math.exp(-(x-most)/soft)));};
    let ts=held(side,spec.side,spec.sideSoft),tf=flex;const all=Math.acos(clamp(Vector3.Dot(b,o.h),-1,1)),to=held(all,spec.wrist,spec.soft),st=Math.sin(ts),room=Math.sqrt(Math.max(0,Math.sin(to)**2-st*st));let sf=Math.sin(tf);if(all>spec.wrist||Math.abs(ts-side)>1e-4)sf=clamp(sf,-room,room);
    if(all<=spec.wrist&&Math.abs(ts-side)<.004)break;
    c.copyFrom(o.thumb).scaleInPlace(st).addInPlace(d.copyFrom(o.palm).scaleInPlace(sf)).addInPlace(d.copyFrom(o.h).scaleInPlace(Math.sqrt(Math.max(0,1-st*st-sf*sf))));if(Vector3.Dot(b,c)>.99999)break;
    if(grip)palmAt(o,qh,La,g);c.rotateByQuaternionToRef(qh,d);lead(qh,d,a);
    if(!grip)break;palmAt(o,qh,La,d);g.subtractInPlace(d);W.addToRef(g,p);
    // two bones to the new place of the wrist, the elbow on the side it was
    p.subtractToRef(S,a);let far=a.length();const most=(La+Lf)*.999,least=Math.sqrt(La*La+Lf*Lf+2*La*Lf*Math.cos(spec.elbow));if(far<1e-6)break;a.scaleInPlace(1/far);far=clamp(far,least,most);E.subtractToRef(S,b);b.subtractInPlace(c.copyFrom(a).scaleInPlace(Vector3.Dot(b,a)));if(b.lengthSquared()<1e-8)break;b.normalize();
    const cos=clamp((La*La+far*far-Lf*Lf)/(2*La*far),-1,1),sin=Math.sqrt(1-cos*cos);E.subtractToRef(S,d).normalize();c.copyFrom(a).scaleInPlace(cos).addInPlace(b.scaleInPlace(sin)).normalize();W.subtractToRef(E,e).normalize();lead(qa,d,c);S.addToRef(d.copyFrom(c).scaleInPlace(La),E);S.addToRef(d.copyFrom(a).scaleInPlace(far),W);W.subtractToRef(E,d).normalize();lead(qf,e,d);
   }
   // ---- the hinge
   E.subtractToRef(S,a).normalize();W.subtractToRef(E,b).normalize();const bent=Math.acos(clamp(Vector3.Dot(a,b),-1,1)),sure=smooth(spec.sure[0],spec.sure[1],bent);
   let roll=0;{c.copyFrom(b).subtractInPlace(d.copyFrom(a).scaleInPlace(Vector3.Dot(b,a)));const l=c.length();if(l>1e-4){c.scaleInPlace(1/l);o.to.rotateByQuaternionToRef(qa,d);d.subtractInPlace(e.copyFrom(a).scaleInPlace(Vector3.Dot(d,a))).normalize();Vector3.CrossToRef(d,c,e);roll=Math.atan2(Vector3.Dot(e,a),Vector3.Dot(d,c));
     // the arm's own carrying angle stays
     roll-=Math.asin(clamp(Math.sin(o.carry)*Math.cos(bent)/l,-.5,.5))*(Vector3.Dot(Vector3.CrossToRef(a,d,e)??e,o.bar.rotateByQuaternionToRef(qa,p))>0?1:-1);}}
   // nearly straight, an arm does not say to which side it folds: it keeps the turn it had, and comes to another no faster than a shoulder does
   if(o.rolled===undefined||!(dt>0))o.rolled=roll*sure;else{while(roll-o.rolled>Math.PI)roll-=2*Math.PI;while(roll-o.rolled<-Math.PI)roll+=2*Math.PI;const hold=smooth(4*D,16*D,bent),want=o.rolled+(roll-o.rolled)*hold,most=(spec.swift*(.25+.75*smooth(10*D,40*D,bent)))*dt;o.rolled+=clamp(want-o.rolled,-most,most);if(Math.abs(o.rolled)>2*Math.PI)o.rolled%=2*Math.PI;}
   turn(qa,a,o.rolled);
   // ---- the forearm between elbow and hand: its own turn from the upper arm, and half of what the hand asks for
   qa.multiplyToRef(o.rel,qf);qf.normalize();o.f.rotateByQuaternionToRef(qf,c);lead(qf,c,b);
   qf.multiplyToRef(o.relH,r);Quaternion.InverseToRef(r,q);qh.multiplyToRef(q,r);let ask=2*Math.atan2(r.x*b.x+r.y*b.y+r.z*b.z,r.w);while(ask>Math.PI)ask-=2*Math.PI;while(ask<-Math.PI)ask+=2*Math.PI;
   // Half way round there are two ways to say the same turn: the forearm keeps to the side it was on (it would whip round by 150 degrees in one frame) until the other is clearly nearer, and goes there as fast as a forearm can.
   if(o.last!==undefined){while(ask-o.last>Math.PI)ask-=2*Math.PI;while(ask-o.last<-Math.PI)ask+=2*Math.PI;if(ask>spec.far)ask-=2*Math.PI;else if(ask<-spec.far)ask+=2*Math.PI;}o.last=ask;
   {const want=clamp(ask*.5,-spec.turn,spec.turn),most=dt>0?spec.speed*dt:1e9;o.now=o.now===undefined||!(dt>0)?want:o.now+clamp(want-o.now,-most,most);}turn(qf,b,o.now);qf.normalize();o.roll=roll;o.twist=ask;
   pose(o.A.node,o.A.node.parent.absoluteRotationQuaternion,qa);pose(o.F.node,qa,qf);pose(o.H.node,qf,qh);
  }
 }};
}
