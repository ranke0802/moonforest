// (copied from the comparison page by sync.sh: do not change here)
// Her free hands and the skirt. Hand on hip came from the old Rika, whose hips are narrower: the new one's fingers went up to 4.7 cm into the leather.
//  at rest: a hand that hangs near the skirt is laid on it: palm to the leather, touching, the elbow turned so that the wrist stays inside its limit;
//  in motion: a hand that would pass through is led round outside.
// Runs on the finished pose, after the cloth, with the fingers as they will be drawn.
import {createKit,Quaternion,Vector3,D,clamp} from './motions/kit.js';
// metres on her: air left between, half a finger; bend: what a wrist may do; near: from how far off a resting hand is laid on; swing: how far the elbow may go round for it; open, shut, lay: how fast (1/s)
export const CLEAR=Object.freeze({air:.002,finger:.0085,bend:32*D,most:.11,near:.10,align:75*D,swing:60*D,open:70,shut:8,lay:7});
const near=[['',.021],['Index1',.0135],['Middle1',.0135],['Pinky1',.0125],['Thumb2',.010]],tips=['Thumb3','Thumb4','Index2','Index3','Index4','Middle2','Middle3','Middle4','Ring3','Ring4','Pinky3','Pinky4'];
export function createHandClear({rig,root,scale=()=>1,cloth,spec=CLEAR}){
 const kit=createKit(rig),J=kit.J,V=()=>new Vector3(),Q=()=>new Quaternion(),w=V(),o=V(),a=V(),b=V(),c=V(),d=V(),N=V(),h=V(),n=V(),q=Q(),r=Q(),I=Quaternion.Identity(),hips=J('Hips'),inv=x=>Quaternion.Inverse(x);
 const unit=(p,m)=>p.subtract(m).normalize(),off=(v,m)=>v.subtract(m.scale(Vector3.Dot(v,m))).normalize();
 const sides=['Left','Right'].map((s,i)=>{const H=J(s+'Hand'),M=J(s+'HandMiddle1'),A=unit(M.restP,H.restP),T=off(unit(J(s+'HandIndex1').restP,J(s+'HandPinky1').restP),A),P=Vector3.Cross(A,T).scaleInPlace(i?-1:1).normalize(),into=v=>v.applyRotationQuaternion(inv(H.restQ));
  return {i,s,arm:J(s+'Arm'),fore:J(s+'ForeArm'),hand:H,mid:M,along:into(A.clone()),palm:into(P.clone()),pts:[...near.map(([k,x])=>[J(s+'Hand'+k),x]),...tips.map(k=>[J(s+'Hand'+k),spec.finger])].filter(x=>x[0]),push:0,w:0,swing:0,dir:V()};});
 return {sides,spec,rest(){for(const x of sides)x.push=x.w=x.swing=0;},
  // free: [left, right], a hand that holds nothing; still: she stands at ease
  update(dt,free,still=false){
   const F=cloth?.();if(!F)return false;let did=false;kit.read();const M=root.computeWorldMatrix(true),k=scale(),gap=p=>{Vector3.TransformCoordinatesToRef(p,M,w);return F.outside(w,k);};
   const ease=(v,to,up,down)=>dt>0?v+(to-v)*(1-Math.exp(-dt*(Math.abs(to)>Math.abs(v)?up:down))):to;
   for(const x of sides){
    const W=x.hand.p.clone(),g0=free[x.i]?gap(x.mid.p):null,lay=still&&free[x.i]&&g0!=null&&g0<spec.near;x.w=ease(x.w,lay?1:0,spec.lay,spec.lay);
    if(x.w>.003&&g0!=null){
     // the way out of the cloth where her knuckles are
     const e=.012;for(const [i,m] of ['x','y','z'].entries()){a.copyFrom(x.mid.p);a[m]+=e;const u=gap(a)??g0;a[m]-=2*e;const v=gap(a)??g0;N[m]=u-v;}N.normalize();
     x.palm.rotateByQuaternionToRef(x.hand.q,n);x.along.rotateByQuaternionToRef(x.hand.q,h);const to=N.scale(Vector3.Dot(n,N)>0?1:-1);Quaternion.FromUnitVectorsToRef(n,to,q);if(q.w<0)q.scaleInPlace(-1);const all=2*Math.acos(clamp(q.w,-1,1));
     const S=x.arm.p.clone(),la=Vector3.Distance(S,x.fore.p),lb=Vector3.Distance(x.fore.p,W);let best=null;
     for(let f=Math.min(1,spec.align/Math.max(all,1e-3));f>.05;f-=.15){
      Quaternion.SlerpToRef(I,q,f,r);let m=-1;for(const [j,rad] of x.pts){j.p.subtractToRef(W,a);a.rotateByQuaternionToRef(r,b);b.addInPlace(W);const g=gap(b);if(g!=null)m=Math.max(m,rad+spec.air-g);}m=clamp(m,-.035,spec.most);
      const T=W.add(N.scale(m)),L=T.subtract(S),far=clamp(L.length(),Math.abs(la-lb)*1.02+.001,(la+lb)*.9995);L.normalize();const cos=clamp((la*la+far*far-lb*lb)/(2*la*far),-1,1),sin=Math.sqrt(1-cos*cos);x.fore.p.subtractToRef(S,c);c.subtractInPlace(L.scale(Vector3.Dot(c,L))).normalize();h.rotateByQuaternionToRef(r,d);
      for(let s=-6;s<=6;s++){const t=s*spec.swing/6;Quaternion.RotationAxisToRef(L,t,Q0);c.rotateByQuaternionToRef(Q0,a);const E=S.add(L.scale(cos*la)).addInPlace(a.scale(sin*la)),bend=Math.acos(clamp(Vector3.Dot(T.subtract(E).normalize(),d),-1,1)),inside=Math.max(0,Math.abs(S.x)+.03-Math.abs(E.x)),cost=Math.max(0,bend-spec.bend)*4+Math.abs(t-x.swing)*.15+Math.abs(t)*.12+inside*12+(1-f)*.7;if(!best||cost<best.cost)best={cost,f,m,t,bend,T,pole:a.clone(),turn:r.clone()};}
      if(best.bend<=spec.bend+.01&&best.f>=f+.14)break;
     }
     x.swing=ease(x.swing,best.t,spec.lay,spec.lay);x.bend=best.bend/D;x.laid=best.f;const u=x.w*x.w*(3-2*x.w);
     // elbow and hand on their way there
     const L=best.T.subtract(S).normalize();Quaternion.RotationAxisToRef(L,x.swing*u,Q0);x.fore.p.subtractToRef(S,c);c.subtractInPlace(L.scale(Vector3.Dot(c,L))).normalize();c.rotateByQuaternionToRef(Q0,a);const want=Quaternion.Slerp(I,best.turn,u).multiply(x.hand.q).normalize();
     kit.reach(x.s+'Arm',Vector3.Lerp(W,best.T,u),{pole:a.clone(),keep:false});kit.set(x.hand,want);kit.read();x.push=0;did=true;
     if(x.w>.98)continue;
    }
    // passing by: out of the cloth, away from the middle of her hips, level
    let m=0;if(free[x.i]){for(const [j,rad] of x.pts){const g=gap(j.p);if(g!=null)m=Math.max(m,rad+spec.air-g);}if(m>0)x.dir.copyFromFloats(x.mid.p.x-hips.p.x,0,x.mid.p.z-hips.p.z).normalize();}
    x.push=ease(x.push,clamp(m,0,spec.most),spec.open,spec.shut);if(x.push<1e-4||!(x.dir.lengthSquared()>.5))continue;
    kit.reach(x.s+'Arm',x.hand.p.add(x.dir.scale(x.push)));did=true;
   }
   return did;
  }};
}
const Q0=new Quaternion();
