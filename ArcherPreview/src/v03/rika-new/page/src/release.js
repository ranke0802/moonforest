// (copied from the comparison page by sync.sh: do not change here)
// A guard let go: in the frame in which the ring of guards ends, the borrowed arms, trunk and the sword are somewhere else at once (tip 70 cm, right hand 45 degrees; the old Rika too).
// They keep where they were and go on from there. restore() before the other layers' restore(), apply() after longsword.applyAfterAnim().
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
export function createRelease({nodes,sword,seconds=.3}){
 const rows=[...nodes.filter(n=>/:(Spine\d?|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand))$/.test(n.name)),sword].map(n=>({n,q:new Quaternion(),p:new Vector3(),off:new Quaternion(),way:new Vector3(),wasQ:new Quaternion(),wasP:new Vector3(),on:false,seen:false})),none=Quaternion.Identity(),t2=new Quaternion();let ring=false,t=9;
 return {get active(){return ring||t<seconds;},rest(){ring=false;t=9;for(const o of rows)o.seen=o.on=false;},restore(){for(const o of rows)if(o.on){o.n.rotationQuaternion.copyFrom(o.wasQ);o.n.position.copyFrom(o.wasP);o.n.markAsDirty();o.on=false;}},
  apply(dt,now,free=true){const edge=ring&&!now&&free;t=edge?0:now||!free?9:t+dt;ring=now;const x=Math.min(1,t/seconds),k=1-x*x*x*(x*(6*x-15)+10);
   for(const o of rows){const {n}=o,q=n.rotationQuaternion;if(edge&&o.seen){o.q.multiplyToRef(Quaternion.Inverse(q),o.off);o.off.normalize();if(o.off.w<0)o.off.scaleInPlace(-1);o.p.subtractToRef(n.position,o.way);}
    if(k>0&&o.seen){o.wasQ.copyFrom(q);o.wasP.copyFrom(n.position);o.on=true;Quaternion.SlerpToRef(none,o.off,k,t2);t2.multiplyToRef(o.wasQ,q);q.normalize();n.position.addInPlace(o.way.scale(k));n.markAsDirty();}
    o.q.copyFrom(q);o.p.copyFrom(n.position);o.seen=true;}
   if(k>0)for(const o of rows)o.n.computeWorldMatrix(true);}};
}
