// (copied from the comparison page by sync.sh: do not change here)
// Her own carriage (user 2026-12-29: the sword work stays, the posture is hers). Between the pose borrowed from the warrior and arm-limits/cloth:
//  at ease : weight on one leg, that hip higher, shoulders the other way, the free knee soft, left hand on the hilt, right arm beside her; sides change every 8-12 s
//  guard   : hands stay on the hilt where it is; feet nearer together, knees over the toes, trunk upright, elbows in
//  run     : feet on one line, knees ahead, elbows bent and close
//  strike  : no deep crouch
// All of it is laid over the borrowed pose by weights that glide, so nothing jumps; with no weight the pose is the borrowed one.
// Space: x to her left, y up, z ahead, metres (the rig's own model space). `offset` is where her hips want to be beside the borrowed place: whoever carries warrior, sword and
// scabbard moves all of them by it, and her feet are set back on the ground here.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {readPose} from '../../../../v03/party/party-rig.js';

const D=Math.PI/180,NONE=Quaternion.Identity(),UP=new Vector3(0,1,0),X=new Vector3(1,0,0),Y=UP,Z=new Vector3(0,0,1);
export const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
// a value held under a limit without a corner: straight up to `most-soft`, never past `most`
export const under=(v,most,soft)=>{const s=Math.sign(v),a=Math.abs(v),k=most-soft;return a<=k?v:s*(k+soft*(1-Math.exp(-(a-k)/soft)));};
// how far the ends of two bones are apart with the joint between them bent by `bend`
export const reachAt=(a,b,bend)=>Math.sqrt(a*a+b*b+2*a*b*Math.cos(bend));
export const EASE=Object.freeze({over:.024,hip:3.1*D,chest:2.4*D,turn:3*D,feet:.074,ahead:.032,toes:11*D,knee:5*D,every:[8,12],takes:1.4});
export const GUARD=Object.freeze({wide:.18,long:.56,front:20*D,back:13*D,lean:5*D,side:3*D,toes:25*D,flare:20*D});
export const RUN=Object.freeze({lean:8.5*D,wide:.028,swing:30*D,middle:-8*D,elbow:86*D,out:9*D,inward:13*D});
// the hilt lies aslant in the hand that rests on it, so that the wrist need not
const HILT=-22*D;
// off the ground, by how fast she rises (1) or falls (-1): [rising, highest, falling]; feet from the hip joints
export const AIR=Object.freeze({lead:[[.0,-.53,.17],[.0,-.52,.13],[.02,-.70,.10]],trail:[[.0,-.71,-.17],[.0,-.55,-.20],[-.02,-.715,.02]],toes:[38*D,24*D,2*D],lean:[7*D,12*D,5*D],arm:[[34*D,16*D,62*D],[8*D,24*D,58*D],[-8*D,17*D,44*D]]});
// the quick low step out of the way: how far along it each foot is before (or behind) the hips, how high; the hips' depth; the lean into it; all over the step's own time
const line=(...k)=>t=>{let i=0;while(i<k.length-2&&t>k[i+1][0])i++;const [a,x]=k[i],[b,y]=k[i+1];return x+(y-x)*smooth((t-a)/(b-a));};
// Out of the way: a push, a low glide, and two quick steps to a stand. All of it by the ground covered (in shares of the way): which foot stands from where to where, and on which spot.
export const STEP=Object.freeze({lead:[[-9,.03,.015],[.375,.565,.468],[.915,9,1.028]],trail:[[-9,.105,-.01],[.665,.87,.765],[.985,9,.972]],up:[.085,.12],
 deep:line([0,0],[.05,-.085],[.22,-.135],[.42,-.155],[.56,-.11],[.74,-.115],[.91,-.105],[.97,-.03],[1,0]),arm:line([0,-8*D],[.07,-44*D],[.30,-34*D],[.55,-6*D],[.82,20*D],[1,-8*D]),fold:line([0,60*D],[.07,48*D],[.40,58*D],[.80,84*D],[1,60*D]),lean:line([0,0],[.05,20*D],[.30,17*D],[.55,9*D],[.80,-3*D],[.93,-7*D],[1,0])});
// how much of the way is done after `t` of the time: off at once, slower to the end
export const wayAt=(()=>{const n=64,sum=[0];for(let i=1;i<=n;i++){const u=(i-.5)/n;sum.push(sum[i-1]+(u+.02)*Math.pow(1-u,1.9));}return t=>{const x=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(x));return (sum[i]+(sum[i+1]-sum[i])*(x-i))/sum[n];};})();
// a foot of the step: how far it is ahead of the body (metres) and off the ground
export function stepFoot(rows,s,far,high){for(let i=0;i<rows.length;i++){const [from,to,spot]=rows[i];if(s<=to&&s>=from)return [(spot-s)*far,0];const next=rows[i+1];if(next&&s>to&&s<next[0]){const k=(s-to)/(next[0]-to),a=(spot-to)*far,b=(next[2]-next[0])*far,e=smooth(k);return [a+(b-a)*e,high*Math.sin(Math.PI*Math.pow(k,.8))];}}return [0,0];}
export const STRIKE=Object.freeze({knee:24*D});

// Which leg bears her: -1 right … 1 left, and when it changes. `next()` gives 0..1.
export function createShift({next=Math.random,spec=EASE}={}){
 let side=1,from=1,to=1,t=1,wait=spec.every[0]+next()*(spec.every[1]-spec.every[0]);
 return {get side(){return side;},reset(s=1){side=from=to=s;t=1;wait=spec.every[0]+next()*(spec.every[1]-spec.every[0]);},
  update(dt){if(t<1){t=Math.min(1,t+dt/spec.takes);const k=t*t*t*(t*(t*6-15)+10);side=from+(to-from)*k;}else if((wait-=dt)<=0){from=side;to=-to;t=0;wait=spec.every[0]+next()*(spec.every[1]-spec.every[0]);}return side;}};
}
// The hips' way (y, z) so that both legs are as long as asked: hip joints u, ankles t, lengths d.
export function settleHips(u,t,d,most=.06){
 let y=0,z=0;for(let n=0;n<8;n++){let a=.02,b=0,c=.05,p=-.02*y*0,q=-.05*z;for(let i=0;i<2;i++){const vx=u[i].x-t[i].x,vy=u[i].y+y-t[i].y,vz=u[i].z+z-t[i].z,l=Math.hypot(vx,vy,vz)||1,e=d[i]-l,jy=vy/l,jz=vz/l;a+=jy*jy;b+=jy*jz;c+=jz*jz;p+=jy*e;q+=jz*e;}const det=a*c-b*b||1;y+=(p*c-q*b)/det;z=clamp(z+(q*a-p*b)/det,-most,most);}return [y,z];
}

export function createCarriage({rig,source=null,seed=Math.random}){
 const J=n=>rig.joint(n),V3=()=>new Vector3(),Q4=()=>new Quaternion(),inv=q=>Quaternion.Inverse(q);
 const hips=J('Hips'),spine=['Spine','Spine1','Spine2'].map(J),neck=J('Neck'),head=J('Head'),way=(a,b)=>b.restP.subtract(a.restP).normalize(),across=(v,n)=>v.subtract(n.scale(Vector3.Dot(v,n))).normalize();
 const basis=(f,t,out)=>{const n=Vector3.Cross(f,t);Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(f,t,n,M),out);return out;},M=new Matrix();
 const limb=(s,i,A,B,C,front)=>{const a=J(s+A),b=J(s+B),c=J(s+C);return {i,out:i?-1:1,a,b,c,la:b.offset.length()*b.above,lb:c.offset.length()*c.above,front:front.applyRotationQuaternion(inv(a.restQ)),at:V3(),pole:V3(),q:Q4()};};
 const legs=['Left','Right'].map((s,i)=>{const l=limb(s,i,'UpLeg','Leg','Foot',new Vector3(0,0,1));l.toe=J(s+'ToeBase');l.toeRest=inv(l.c.restQ).multiply(l.toe.restQ).normalize();
  // the borrowed foot points as the warrior's does, whose ankle is lower: hers is set as a foot stands, ankle and sole in their own places
  l.flat=Quaternion.Identity();l.rise=0;const S=source?.joint(s+'Foot'),T=source?.joint(s+'ToeBase');if(S?.restP&&T?.restP){const t=new Quaternion();Quaternion.FromUnitVectorsToRef(way(l.c,l.toe),way(S,T),t);l.flat=inv(l.c.restQ).multiply(inv(t)).multiply(l.c.restQ).normalize();}return l;});
 const arms=['Left','Right'].map((s,i)=>{const l=limb(s,i,'Arm','ForeArm','Hand',new Vector3(0,0,1)),m=J(s+'HandMiddle1'),x=J(s+'HandIndex1'),k=J(s+'HandPinky1'),f=way(l.c,m),t=across(way(k,x),f);l.palm=basis(f,t,Q4());l.back=inv(l.palm).multiply(l.c.restQ).normalize();l.size=Vector3.Distance(l.c.restP,m.restP);l.collar=J(s+'Shoulder');l.least=reachAt(l.la,l.lb,141*D);l.free=1;l.want=V3();l.wantQ=Q4();return l;});
 const spring=(freq,damp)=>({x:0,v:0,run(dt){const n=Math.max(1,Math.ceil(dt/.006)),h=dt/n;for(let i=0;i<n;i++){this.v+=(-freq*freq*this.x-2*damp*freq*this.v)*h;this.x+=this.v*h;}return this.x;}}),dip=spring(11,.85),hipTurn=spring(13,.5),chestTurn=spring(13,.5),press=spring(9,.62),sway=spring(11,.55),queue=[];
 const w={ease:0,guard:0,run:0,strike:0,air:0,dodge:0,clip:0,sole:0,still:1,held:1},offset=V3(),speed=V3(),aim=V3(),shift=createShift({next:seed}),clock={t:0};
 const a=V3(),b=V3(),c=V3(),d=V3(),e=V3(),g=V3(),q=Q4(),r=Q4(),t=Q4(),u=Q4();
 const set=(joint,G)=>{const up=joint.parent<0?null:rig.joints[joint.parent];if(up){Quaternion.InverseToRef(up.q,q);q.multiplyToRef(G,joint.node.rotationQuaternion);}else joint.node.rotationQuaternion.copyFrom(G);joint.node.rotationQuaternion.normalize();joint.node.markAsDirty();joint.q.copyFrom(G);};
 const lead=(from,to,G)=>{Quaternion.FromUnitVectorsToRef(from,to,t);t.multiplyToRef(G,r);return G.copyFrom(r).normalize();};
 const spin=(axis,angle,G)=>{Quaternion.RotationAxisToRef(axis,angle,t);t.multiplyToRef(G,r);return G.copyFrom(r).normalize();};
 // Two bones to `to`; the joint between goes to the side of `pole`; k: how much of the bones' own turn follows it (a knee cap looks where the knee goes).
 const kept=Q4(),kept2=Q4();
 function bring(l,to,pole,k){
  const S=l.a.p;kept.copyFrom(l.a.q);kept2.copyFrom(l.b.q);l.b.p.subtractToRef(S,a).normalize();l.c.p.subtractToRef(l.b.p,b).normalize();to.subtractToRef(S,c);let far=c.length();if(far<1e-5)return;c.scaleInPlace(1/far);far=clamp(far,Math.abs(l.la-l.lb)*1.05,(l.la+l.lb)*.9995);
  d.copyFrom(pole).subtractInPlace(e.copyFrom(c).scaleInPlace(Vector3.Dot(pole,c)));if(d.lengthSquared()<1e-8)d.copyFromFloats(0,0,1);d.normalize();
  const cos=clamp((l.la*l.la+far*far-l.lb*l.lb)/(2*l.la*far),-1,1),sin=Math.sqrt(1-cos*cos);e.copyFrom(c).scaleInPlace(cos).addInPlace(g.copyFrom(d).scaleInPlace(sin)).normalize();
  lead(a,e,kept);l.b.p.copyFrom(S).addInPlace(g.copyFrom(e).scaleInPlace(l.la));const end=c.scaleInPlace(far).addInPlace(S);end.subtractToRef(l.b.p,g).normalize();lead(b,g,kept2);
  if(k>0){l.front.rotateByQuaternionToRef(kept,a);a.subtractInPlace(b.copyFrom(e).scaleInPlace(Vector3.Dot(a,e))).normalize();b.copyFrom(d).subtractInPlace(end.copyFrom(e).scaleInPlace(Vector3.Dot(d,e))).normalize();Vector3.CrossToRef(a,b,end);const by=Math.atan2(Vector3.Dot(end,e),Vector3.Dot(a,b))*k;spin(e,by,kept);spin(g,by,kept2);}
  set(l.a,kept);set(l.b,kept2);l.b.p.addToRef(g.scaleInPlace(l.lb),l.c.p);
 }
 const polar=(l,out)=>{l.c.p.subtractToRef(l.a.p,a).normalize();l.b.p.subtractToRef(l.a.p,out);out.subtractInPlace(b.copyFrom(a).scaleInPlace(Vector3.Dot(out,a)));const n=out.length();if(n<.004){l.front.rotateByQuaternionToRef(l.a.q,out);}else out.scaleInPlace(1/n);return out;};
 const lengthened=(l,bend)=>reachAt(l.la,l.lb,bend),old=legs.map(()=>({at:V3(),q:Q4(),toe:Q4(),pole:V3()})),hands=arms.map(()=>({at:V3(),q:Q4(),pole:V3()})),feet=[V3(),V3()],now=V3(),arc=(a,b,c,k)=>k>0?b+(a-b)*k*(2-k):b+(c-b)*-k*(2+k),hipAt=[V3(),V3()],headWas=Q4(),mix=Q4(),flat=v=>{v.y=0;return v.normalize();};
 return {
  w,offset,shift,legs,arms,
  // something that sets the body going: a landing, a cut. hips and chest in radians, down and ahead in metres, as far as each will swing; the chest comes after the hips
  push({down=0,ahead=0,hips=0,chest=0,side=0,after=.065}={}){sway.v+=side*11*1.9;dip.v-=down*11*2.3;press.v+=ahead*9*2.1;hipTurn.v+=hips*13*1.9;if(chest)queue.push([after,chest*13*1.9]);},
  rest(){for(const k of [dip,hipTurn,chestTurn,press,sway])k.x=k.v=0;queue.length=0;w.air=w.dodge=0;w.clip=w.sole=w.ease=w.guard=w.run=w.strike=0;w.still=1;offset.setAll(0);speed.setAll(0);shift.reset(1);for(const l of arms){l.free=1;}},
  // mode: 'ease' | 'guard' | 'run' | 'strike' | null; still: feet at rest; holds: [left,right] hands on a hilt; mouth: {p,d}, the scabbard's mouth and the way out of it (this space),
  // full: a sword in it. Call with the borrowed pose in the nodes; `offset` is already in that pose (hips and hands went with it).
  update(dt,{mode=null,still=true,holds=[false,false],mouth=null,full=true,rise=0,pace=0,step=null,real=0,move=null,grips=null,lean=0,aside=0,stretch=1,rest=1,sole=false,lunge=0,hilt=null}={}){
   clock.t+=dt;const go=1-Math.exp(-dt*10);w.sole+=((sole?1:0)-w.sole)*(1-Math.exp(-dt*9));for(const k of ['ease','guard','run','strike','air','dodge','clip'])w[k]+=((mode===k?1:0)-w[k])*(k==='air'||k==='dodge'||w.air>.02||w.dodge>.02?1-Math.exp(-dt*17):go);
   for(let i=queue.length-1;i>=0;i--)if((queue[i][0]-=dt)<=0){chestTurn.v+=queue[i][1];queue.splice(i,1);}dip.run(dt);hipTurn.run(dt);chestTurn.run(dt);press.run(dt);sway.run(dt);const bent=clamp(-dip.x/.12,0,1);w.still+=((still?1:0)-w.still)*go;w.held+=((full?1:0)-w.held)*(1-Math.exp(-dt*26));w.grab=(w.grab??0)+((hilt?.on?1:0)-(w.grab??0))*(1-Math.exp(-dt*(hilt?.on?48:26)));for(let i=0;i<2;i++)arms[i].free+=((holds[i]?0:1)-arms[i].free)*(1-Math.exp(-dt*12));
   if(mode==='ease')shift.update(dt);const s=shift.side,legW=Math.min(1,w.ease+w.guard+w.run+w.strike+w.air+w.dodge+w.clip);
   readPose(rig);
   legs.forEach((l,i)=>{const o=old[i];l.real=real;o.at.copyFrom(l.c.p);Quaternion.SlerpToRef(l.flat,NONE,real,t);l.c.q.multiplyToRef(t,o.q);o.toe.copyFrom(l.toe.node.rotationQuaternion);polar(l,o.pole);hipAt[i].copyFrom(l.a.p);});
   arms.forEach((l,i)=>{const o=hands[i];o.at.copyFrom(l.c.p);o.q.copyFrom(l.c.q);if(grips){Vector3.LerpToRef(o.at,grips[i].p,1-l.free,o.at);Quaternion.SlerpToRef(o.q,grips[i].q,1-l.free,o.q);}polar(l,o.pole);});headWas.copyFrom(head.q);
   // she looks level ahead, whatever the clip does with her chin
   if(w.sole>.001){head.fwd??=new Vector3(0,0,1).applyRotationQuaternion(inv(head.restQ));head.fwd.rotateByQuaternionToRef(headWas,a);const by=Math.asin(clamp(a.y,-1,1))+2*D;Vector3.CrossToRef(UP,a,b);if(b.lengthSquared()>1e-6)spin(b.normalize(),by*w.sole,headWas);spin(Y,-Math.atan2(a.x,a.z)*.75*w.sole,headWas);}
   if(legW<.001){aim.setAll(0);this.glide(dt);now.copyFrom(offset);move?.(offset);return;}
   // ---- where the feet go, on the ground (the borrowed place, and what each manner makes of it)
   const mid=(old[0].at.z+old[1].at.z)/2,wide=old[0].at.x-old[1].at.x,long=old[0].at.z-old[1].at.z,cx=(hipAt[0].x+hipAt[1].x)/2,cz=(hipAt[0].z+hipAt[1].z)/2;
   legs.forEach((l,i)=>{const o=old[i],T=feet[i],sg=l.out;T.copyFrom(o.at);l.q.copyFrom(o.q);
    // her ankle over her own sole
    toeOver(l,o);T.y+=l.lift;
    const x0=T.x,y0=T.y,z0=T.z;let x=0,y=0,z=0;
    if(w.ease>.001){x+=w.ease*(sg*EASE.feet-x0);y+=w.ease*(l.c.restP.y-y0)+w.ease*(1-w.ease)*.09;z+=w.ease*(cz-.016+sg*EASE.ahead*.5-z0);turnTo(l.q,sg*EASE.toes,w.ease,l);}
    if(w.guard>.001){const far=Math.abs(wide),near=under(far,GUARD.wide,.05),lengthy=Math.abs(long),less=lengthy-under(lengthy,GUARD.long,.03);x+=w.guard*(-sg*Math.sign(wide||1)*(far-near)/2);z+=w.guard*w.still*(-sg*Math.sign(long||1)*less/2);
     const front=(long>0)===(i===0),heel=front?0:clamp(Math.max(0,press.x)*.75+lunge*.085,0,.09);if(front)z+=w.guard*w.still*lunge*.30;
     const yaw=heading(o.q,l);turnBy(l.q,(sg*clamp(sg*yaw,-6*D,GUARD.toes-(front?0:heel*260*D))-yaw)*w.guard);
     // the heel comes up over the ball of the foot, which stays where it is
     if(heel>.001){l.toe.offset.scaleToRef(l.toe.above,a);a.rotateByQuaternionToRef(l.q,b);const y1=b.y,z1=b.z,x1=b.x;spin(X,Math.asin(heel/.13)*w.guard,l.q);a.copyFrom(l.toe.offset).scaleInPlace(l.toe.above);a.rotateByQuaternionToRef(l.q,b);y+=y1-b.y;z+=z1-b.z;x+=x1-b.x;}}
    if(w.run>.001){x+=w.run*(under(x0,RUN.wide,.02)-x0);const yaw=heading(o.q,l);turnBy(l.q,(sg*clamp(sg*yaw,0,8*D)-yaw)*w.run);}
    if(w.air>.001){const K=i?AIR.trail:AIR.lead,on=n=>arc(K[0][n],K[1][n],K[2][n],rise),h=hipAt[i];x+=w.air*(h.x+sg*.012+on(0)-x0+offset.x);y+=w.air*(h.y+on(1)-y0+offset.y);z+=w.air*(h.z+on(2)*(1+.35*pace)-z0+offset.z);turnTo(l.q,sg*7*D,w.air,l);spin(X,arc(...AIR.toes,rise)*w.air,l.q);}
    if(w.dodge>.001&&step){// the foot on the side she goes to leads; straight on, the one that is ahead
     const ahead=(i===0)===(step.first>0),[far,up]=stepFoot(ahead?STEP.lead:STEP.trail,step.s,step.far,STEP.up[ahead?0:1]);x+=w.dodge*(cx+sg*.07+step.x*far-x0);y+=w.dodge*(l.c.restP.y+up-y0);z+=w.dodge*(cz-.016+step.z*far-z0);turnTo(l.q,sg*9*D,w.dodge,l);spin(X,(up>0?clamp(up*3.4,0,.5)*(far*step.z<0?1:-.3):clamp(-far*step.z-.16,0,.3)*2.2)*w.dodge,l.q);}
    if(w.clip>.001&&stretch>1){const h=hipAt[i].z;z+=w.clip*(z0-h)*(stretch-1);}
    // a clip of standing still: both soles on the ground, as each foot is turned
    if(w.sole>.001){const yaw=heading(l.q,l);y+=w.sole*(l.c.restP.y-y0);turnTo(l.q,yaw,w.sole,l);}
    T.copyFromFloats(x0+x,y0+y,z0+z);
    {const quiet=(w.guard*w.still+w.sole*w.clip+w.ease)*(1-w.air)*(1-w.dodge),v=dt>0&&l.was?Math.hypot(T.x-l.was.x,T.z-l.was.z)/dt:0;(l.was??=V3()).copyFrom(T);l.hop=(l.hop??0)+(Math.min(.055,Math.max(0,v-.12)*.05)*quiet-(l.hop??0))*(1-Math.exp(-dt*22));T.y+=l.hop;}
    // where the knee goes: over the toes
    l.pole.copyFrom(o.pole).scaleInPlace(1-legW);c.copyFromFloats(Math.sin(sg*EASE.toes*.7),0,Math.cos(EASE.toes*.7));l.pole.addInPlace(c.scaleInPlace(w.ease));
    if(w.guard>.001){const yaw=heading(l.q,l);l.pole.addInPlace(c.copyFromFloats(Math.sin(yaw),0,Math.cos(yaw)).scaleInPlace(w.guard));}l.pole.addInPlace(c.copyFromFloats(sg*.06,0,1).scaleInPlace(w.run+w.air+w.dodge));l.pole.addInPlace(c.copyFrom(o.pole).scaleInPlace(w.strike+w.clip));});
   // ---- hips: how they turn, and where they want to be
   aim.setAll(0);let near=0;
   if(w.ease>.001){const S=s>0?0:1,k=Math.abs(s),l=legs[S],h=hipAt[S],T=feet[S],D0=lengthened(l,EASE.knee);// the bearing leg nearly straight; half way over, the shorter of both
    const height=i=>{const l2=legs[i],dx=hipAt[i].x-cx+EASE.over*s-(l2.out*EASE.feet),dz=cz-feet[i].z,L=lengthened(l2,EASE.knee);return Math.sqrt(Math.max(.01,L*L-dx*dx-dz*dz))+l2.c.restP.y;};const y=height(S)+(1-k)*-.004,tilt=EASE.hip*s,half=.08*Math.sin(Math.abs(tilt));
    aim.x+=w.ease*(EASE.over*s-cx);aim.y+=w.ease*(y-half-(hipAt[0].y+hipAt[1].y)/2);void h;void T;void D0;}
   if(w.guard>.001){const f=long>0?0:1,want=[0,0];want[f]=lengthened(legs[f],GUARD.front+(60*D-GUARD.front)*lunge);want[1-f]=lengthened(legs[1-f],GUARD.back-8*D*lunge);const [y,z]=settleHips(hipAt,feet,want,.06+.24*lunge);
    // feet passing each other: she stands over them, knees a little bent; the weight goes ahead only once the foot that leads is down
    const far=Math.abs(feet[0].z-feet[1].z);near=(1-smooth((far-.12)/.30))*w.guard*w.still*(1-lunge);
    const over=(feet[0].z+feet[1].z)/2+.02-cz,low=feet[0].y<feet[1].y?0:1,L=lengthened(legs[low],27*D),dx=hipAt[low].x-feet[low].x,dz=hipAt[low].z+over-feet[low].z,yn=Math.sqrt(Math.max(.01,L*L-dx*dx-dz*dz))+feet[low].y-hipAt[low].y;
    aim.y+=w.guard*(w.still*(y+(yn-y)*near)+(1-w.still)*.03);aim.z+=w.guard*w.still*(z+(over-z)*near);}
   // standing at rest: her hips no higher than both legs reach the ground from
   if(w.sole>.001){let drop=0;legs.forEach((l,i)=>{const v=hipAt[i],T=feet[i],L=lengthened(l,8*D),dx=v.x-T.x,dz=v.z-T.z;drop=Math.min(drop,Math.sqrt(Math.max(.01,L*L-dx*dx-dz*dz))+T.y-v.y);});aim.y+=w.sole*Math.max(-.06,drop);}
   if(w.strike>.001){const f=old[0].at.y<old[1].at.y?0:1,l=legs[f],v=hipAt[f],T=feet[f],now=Vector3.Distance(v,T),L=Math.max(now,lengthened(l,STRIKE.knee)),dx=v.x-T.x,dz=v.z-T.z;aim.y+=w.strike*clamp(Math.sqrt(Math.max(.01,L*L-dx*dx-dz*dz))+T.y-v.y,0,.2);}
   if(w.dodge>.001&&step){const y0=legs[0].c.restP.y+lengthened(legs[0],10*D)-(hipAt[0].y+hipAt[1].y)/2;aim.y+=w.dodge*(y0+STEP.deep(step.s));}
   if(w.guard>.001){const b=clock.t*1.35;aim.x+=w.guard*w.still*.005*Math.sin(b*.61);aim.y+=w.guard*w.still*.0035*Math.sin(b);}
   // the hips go where they are wanted now; sword, sheath and the warrior under her with them
   this.glide(dt,16+lunge*26+w.guard*w.still*18);const ahead=press.x*(1-near);offset.y+=dip.x*(1-w.air);offset.z+=ahead;now.copyFrom(offset);move?.(offset);offset.y-=dip.x*(1-w.air);offset.z-=ahead;
   if(w.ease>.001){mix.copyFrom(hips.q);Quaternion.RotationAxisToRef(Y,-EASE.turn*s,t);Quaternion.RotationAxisToRef(Z,EASE.hip*s,u);t.multiplyToRef(u,r);r.multiplyToRef(hips.restQ,u);Quaternion.SlerpToRef(mix,u,w.ease,mix);const G=mix.clone();set(hips,G);
    const at=[.35,.75,1];spine.forEach((j,i)=>{const up=rig.joints[j.parent];up.q.multiplyToRef(j.node.rotationQuaternion,mix);const roll=EASE.hip*s*(1-at[i])-EASE.chest*s*at[i];Quaternion.RotationAxisToRef(Z,roll,t);Quaternion.RotationAxisToRef(Y,EASE.turn*s*.5*at[i],r);t.multiplyToRef(r,u);u.multiplyToRef(j.restQ,r);Quaternion.SlerpToRef(mix,r,w.ease,mix);set(j,mix.clone());});}
   // what the body does before the arms do: hips, then chest
   if(Math.abs(hipTurn.x)+Math.abs(chestTurn.x)+Math.abs(sway.x)+bent+w.air+w.dodge+Math.abs(lean)+Math.abs(aside)>.001){readPose(rig);Quaternion.RotationAxisToRef(Y,hipTurn.x,t);t.multiplyToRef(hips.q,u);const old=rig.joints.length&&spine.map(j=>j.q.clone());set(hips,u.clone().normalize());
    const fore=(lean+bent*17*D+w.guard*lunge*12*D+w.air*arc(...AIR.lean,rise)+w.dodge*(step?STEP.lean(step.s)*1.6*step.z:0)),over=aside+sway.x+w.dodge*(step?STEP.lean(step.s)*1.6*step.x:0),at=[.4,.75,1];spine.forEach((j,i)=>{Quaternion.RotationAxisToRef(Y,hipTurn.x*(1-at[i])+chestTurn.x*at[i],t);Quaternion.RotationAxisToRef(X,fore*at[i],r);r.multiplyToRef(t,u);Quaternion.RotationAxisToRef(Z,-over*at[i],t);t.multiplyToRef(u,r);r.multiplyToRef(old[i],u);set(j,u.clone().normalize());});}
   if(w.guard+w.run>.001){readPose(rig);// trunk nearly upright, in a run a little ahead
    neck.p.subtractToRef(hips.p,a);const fwd=Math.atan2(a.z,a.y),out=Math.atan2(a.x,a.y),df=(under(fwd,GUARD.lean,.03)-fwd)*w.guard+(RUN.lean-fwd)*w.run,ds=(under(out,GUARD.side,.02)-out)*w.guard,at=[.45,.8,1.15];spine.forEach((j,i)=>{const up=rig.joints[j.parent];up.q.multiplyToRef(j.node.rotationQuaternion,mix);const turnedBefore=i?at[i-1]:0,k=at[i]-turnedBefore;Quaternion.RotationAxisToRef(X,df*k,t);Quaternion.RotationAxisToRef(Z,-ds*k,u);t.multiplyToRef(u,r);r.multiplyToRef(mix,u);set(j,u.clone().normalize());});}
   // a hilt beyond her right arm: she turns and leans to it as one does, from the waist up
   if(hilt&&w.grab>.001){const arm=arms[1];for(let n=0;n<3;n++){readPose(rig);hilt.p.subtractToRef(arm.a.p,a);const far=a.length(),miss=(far+.03-(arm.la+arm.lb)*.985-.05)*w.grab*Math.min(1,legW);arm.short=miss;if(miss<.002)break;a.scaleInPlace(1/far);arm.a.p.subtractToRef(spine[0].p,b);Vector3.CrossToRef(b,a,c);const lever=c.length();if(lever<.05)break;c.scaleInPlace(1/lever);const by=Math.min(miss/lever,(n?6:14)*D);
     const at=[.4,.75,1],old2=spine.map(j=>j.q.clone()),axis=c.clone();spine.forEach((j,i)=>{const G=old2[i];spin(axis,by*at[i],G);set(j,G.clone());});}}
   // her eyes stay where they were
   if(legW>.001){readPose(rig);Quaternion.SlerpToRef(neck.q,headWas.multiply(inv(head.restQ)).multiply(neck.restQ),.5*legW,mix);set(neck,mix.clone());set(head,headWas.clone());}
   readPose(rig);
   // ---- legs to their feet
   legs.forEach((l,i)=>{feet[i].subtractToRef(now,l.at);bring(l,l.at,l.pole,Math.min(1,w.ease+w.guard+w.run+w.air+w.dodge));Quaternion.SlerpToRef(l.c.q,l.q,1,mix);set(l.c,l.q.clone());Quaternion.SlerpToRef(l.toe.node.rotationQuaternion,l.toeRest,Math.min(1,w.ease+w.air+w.dodge),l.toe.node.rotationQuaternion);});
   // ---- collar bones: a guard may lift them a little, not hoist the shoulders to her ears
   if(w.guard>.001)for(const l of arms){const chest=spine[2];l.low??=l.a.restP.subtract(l.collar.restP).normalize();Quaternion.InverseToRef(chest.restQ,q);chest.q.multiplyToRef(q,u);l.low.rotateByQuaternionToRef(u,a);UP.rotateByQuaternionToRef(u,b);l.a.p.subtractToRef(l.collar.p,c);c.normalize();const up=Math.asin(clamp(Vector3.Dot(c,b),-1,1)),rest=Math.asin(clamp(Vector3.Dot(a,b),-1,1)),over=up-rest;l.hoist=over/D;if(over>4*D){const to=rest+4*D+4*D*(1-Math.exp(-(over-4*D)/(4*D)));d.copyFrom(c).subtractInPlace(e.copyFrom(b).scaleInPlace(Math.sin(up)));if(d.lengthSquared()>1e-6){d.normalize().scaleInPlace(Math.cos(to)).addInPlace(e.copyFrom(b).scaleInPlace(Math.sin(to)));const G=l.collar.q.clone(),want=G.clone();lead(c,d.normalize(),want);Quaternion.SlerpToRef(G,want,w.guard,G);set(l.collar,G);}}}
   readPose(rig);
   // ---- arms
   const phase=clamp((old[1].at.z-old[0].at.z)/.75,-1,1);
   arms.forEach((l,i)=>{const o=hands[i],S=l.a.p,sg=l.out;l.want.copyFrom(o.at);l.wantQ.copyFrom(o.q);l.pole.copyFrom(o.pole);
    const easy=w.ease*l.free,runs=w.run*l.free,goes=w.clip*l.free*rest,flies=w.air*l.free,quick=w.dodge*l.free;let on=0;
    if(i===0&&mouth&&easy+runs+flies+quick+goes>.001){// her left hand on the hilt, or on the empty sheath's mouth: thumb along it, palm to her side
     on=Math.min(1,easy+runs+flies+quick+goes);const dir=mouth.d;c.copyFromFloats(-1,0,0);c.subtractInPlace(e.copyFrom(dir).scaleInPlace(Vector3.Dot(c,dir))).normalize();Vector3.CrossToRef(dir,c,a);a.normalize();const F=a.clone(),N=c.clone();
     g.copyFrom(dir).scaleInPlace(-.075+.155*w.held).addInPlace(mouth.p);g.subtractInPlace(e.copyFrom(F).scaleInPlace(l.size*.85)).subtractInPlace(e.copyFrom(N).scaleInPlace(l.size*(.42+.20*(1-w.held))));
     Vector3.LerpToRef(l.want,g,on,l.want);basis(F.clone().scaleInPlace(Math.cos(HILT)).addInPlace(e.copyFrom(dir).scaleInPlace(Math.sin(HILT))),dir.clone().scaleInPlace(Math.cos(HILT)).subtractInPlace(e.copyFrom(F).scaleInPlace(Math.sin(HILT))),u);u.multiplyToRef(l.back,r);Quaternion.SlerpToRef(l.wantQ,r,on,l.wantQ);l.pole.scaleInPlace(1-on).addInPlace(e.copyFromFloats(.55,-.25,-1).normalize().scaleInPlace(on));
    }else{
     if(easy>.001){// beside her: a little out, a little bent, palm to the thigh, thumb ahead
      const out=(13+bent*20)*D,fold=(13+bent*22)*D,U=e.copyFromFloats(sg*Math.sin(out),-Math.cos(out),-.05).normalize().clone(),F=new Vector3(sg*Math.sin(out-6*D),-Math.cos(fold),Math.sin(fold)).normalize();g.copyFrom(S).addInPlace(U.scale(l.la)).addInPlace(F.scale(l.lb));Vector3.LerpToRef(l.want,g,easy,l.want);
      const H=new Vector3(sg*.02,-1,.14).normalize(),T=across(new Vector3(-sg*.25,0,1),H);basis(H,T,u);u.multiplyToRef(l.back,r);Quaternion.SlerpToRef(l.wantQ,r,easy,l.wantQ);l.pole.scaleInPlace(1-easy).addInPlace(e.copyFromFloats(sg*.35,0,-1).normalize().scaleInPlace(easy));on+=easy;}
     if(flies+quick>.001){const k=flies+quick,A=flies>quick?[0,1,2].map(n=>arc(AIR.arm[0][n],AIR.arm[1][n],AIR.arm[2][n],rise)):[STEP.arm(step?.s??1),(12+Math.max(0,-sg*(step?.x??0))*8)*D,STEP.fold(step?.s??1)],p=A[0],U=new Vector3(sg*Math.sin(A[1]),-Math.cos(A[1])*Math.cos(p),Math.cos(A[1])*Math.sin(p)).normalize(),f=p+A[2],F=new Vector3(sg*(flies>quick?Math.sin(A[1])*.55:-.24),-Math.cos(f),Math.sin(f)).normalize();g.copyFrom(S).addInPlace(U.scale(l.la)).addInPlace(F.scale(l.lb));Vector3.LerpToRef(l.want,g,k,l.want);
      const T=across(new Vector3(-sg*.35,.6,.75),F);basis(F,T,u);u.multiplyToRef(l.back,r);Quaternion.SlerpToRef(l.wantQ,r,k,l.wantQ);l.pole.scaleInPlace(1-k).addInPlace(e.copyFrom(U).addInPlaceFromFloats(sg*.2,0,-.3).scaleInPlace(k));on+=k;}
     if(runs>.001){const p=RUN.middle+RUN.swing*(i?-phase:phase),U=new Vector3(sg*Math.sin(RUN.out),-Math.cos(p),Math.sin(p)).normalize(),f=p+RUN.elbow,F=new Vector3(-sg*Math.sin(RUN.inward),-Math.cos(f),Math.sin(f)).normalize();g.copyFrom(S).addInPlace(U.scale(l.la)).addInPlace(F.scale(l.lb));Vector3.LerpToRef(l.want,g,runs,l.want);
      const T=across(new Vector3(-sg*.3,1,0),F);basis(F,T,u);u.multiplyToRef(l.back,r);Quaternion.SlerpToRef(l.wantQ,r,runs,l.wantQ);l.pole.scaleInPlace(1-runs).addInPlace(e.copyFrom(U).scaleInPlace(runs));on+=runs;}
    }
    // drawing and putting away: her right hand goes round the grip itself, thumb to the guard, turned as little as may be from the way the arm brings it
    if(i===1&&hilt&&w.grab>.001){// where the forearm will come from: the elbow as it hangs beside her
     const long=Vector3.Distance(S,hilt.p),A=hilt.p.subtract(S).normalize(),side=across(new Vector3(-.75,-.75,-.15),A),half=clamp(long/2,.02,l.la),elbow=S.add(A.scale(half)).add(side.scale(Math.sqrt(Math.max(0,l.la*l.la-half*half)))),F=across(hilt.p.subtract(elbow).normalize(),hilt.t),N=Vector3.Cross(hilt.t,F).normalize();
     basis(F,hilt.t,u);u.multiplyToRef(l.back,r);const at=hilt.p.subtract(F.scale(l.size*.85)).subtractInPlace(N.scale(l.size*.32));Vector3.LerpToRef(l.want,at,w.grab,l.want);Quaternion.SlerpToRef(l.wantQ,r,w.grab,l.wantQ);l.pole.scaleInPlace(1-w.grab).addInPlace(side.scale(w.grab));}
    if(i===1&&hilt&&w.grab>.001){// a hilt beyond her arm: the shoulder goes after it
     l.want.subtractToRef(S,a);const n=a.length(),miss=(n-(l.la+l.lb)*.985)*w.grab;l.miss=miss;if(miss>0){S.subtractToRef(l.collar.p,b);const long=b.length();b.addToRef(a.scaleInPlace(Math.min(miss*1.4,.075)/n),c);b.normalize();c.normalize();const G=lead(b,c,l.collar.q.clone()).clone(),was=l.a.node.rotationQuaternion.clone(),low=l.b.node.rotationQuaternion.clone();set(l.collar,G);l.collar.p.addToRef(c.scaleInPlace(long),S);G.multiplyToRef(was,l.a.q);l.a.q.multiplyToRef(low,l.b.q);l.b.offset.scaleToRef(l.b.above,a);a.rotateByQuaternionToRef(l.a.q,a);S.addToRef(a,l.b.p);l.c.offset.scaleToRef(l.c.above,a);a.rotateByQuaternionToRef(l.b.q,a);l.b.p.addToRef(a,l.c.p);}}
    // in a guard the elbows hang rather than stand out, as far as the hands are below the shoulders
    if(w.guard>.001){const low=smooth((S.y-l.want.y+.02)/.16)*w.guard;if(low>.001){e.copyFromFloats(sg*.42,-1,-.35).normalize();l.pole.scaleInPlace(1-low*.85).addInPlace(e.scaleInPlace(low*.85));}}
    // a hilt too near her shoulder: the shoulder gives way, and the elbow need not close farther than an elbow does
    if(w.guard>.001&&l.collar){S.subtractToRef(l.want,a);const n=a.length(),miss=(l.least-n)*w.guard;if(miss>0&&n>1e-4){S.subtractToRef(l.collar.p,b);const long=b.length();b.addToRef(a.scaleInPlace(Math.min(miss*1.15,.035)/n),c);b.normalize();c.normalize();const G=lead(b,c,l.collar.q.clone()).clone(),was=l.a.node.rotationQuaternion.clone(),low=l.b.node.rotationQuaternion.clone();set(l.collar,G);l.collar.p.addToRef(c.scaleInPlace(long),S);G.multiplyToRef(was,l.a.q);l.a.q.multiplyToRef(low,l.b.q);l.b.offset.scaleToRef(l.b.above,a);a.rotateByQuaternionToRef(l.a.q,a);S.addToRef(a,l.b.p);l.c.offset.scaleToRef(l.c.above,a);a.rotateByQuaternionToRef(l.b.q,a);l.b.p.addToRef(a,l.c.p);}}
    if(on+legW>.001)bring(l,l.want,l.pole,0);set(l.c,l.wantQ.clone());});
  },
  // the hips' own way, without a jump
  glide(dt,k=16){for(const n of ['x','y','z']){const x=offset[n]-aim[n],m=(speed[n]+k*x)*dt,E=Math.exp(-k*dt);speed[n]=(speed[n]-k*m)*E;offset[n]=aim[n]+(x+m)*E;}},
 };
 function heading(G,l){l.fwd??=way(l.c,l.toe).applyRotationQuaternion(inv(l.c.restQ));l.fwd.rotateByQuaternionToRef(G,a);return Math.atan2(a.x,a.z);}
 function turnBy(G,by){spin(Y,by,G);}
 function turnTo(G,yaw,k,l){Quaternion.RotationAxisToRef(Y,yaw-Math.atan2(l.toe.restP.x-l.c.restP.x,l.toe.restP.z-l.c.restP.z),t);t.multiplyToRef(l.c.restQ,u);Quaternion.SlerpToRef(G,u,k,G);G.normalize();}
 // how much higher her ankle is than the borrowed one with the ball of the foot in the same place
 function toeOver(l,o){l.toe.offset.scaleToRef(l.toe.above,a);a.rotateByQuaternionToRef(o.q,b);l.c.p;a.rotateByQuaternionToRef(l.c.q,c);const toe=o.at.y+c.y,want=Math.max(toe,l.toe.restP.y-.002);l.lift=(want-(o.at.y+b.y))*(1-l.real);}
}

// The warrior's own trunk before the sword is laid in her hands: a run leans a little, a strike is not a stoop. Her head keeps looking where it looked.
export function createTrunk(nodes){
 const at=n=>nodes.find(x=>x.name==='mixamorig:'+n),hips=at('Hips'),spine=['Spine','Spine1','Spine2'].map(at),neck=at('Neck'),head=at('Head'),rows=[...spine,neck,head],kept=rows.map(()=>new Quaternion()),a=new Vector3(),q=new Quaternion(),r=new Quaternion(),t=new Quaternion(),u=new Quaternion(),w={run:0,strike:0};let on=false;
 const fresh=n=>{for(let p=n,l=[];p;p=p.parent){l.unshift(p);if(!p.parent)for(const x of l){x.markAsDirty?.();x.computeWorldMatrix(true);}}},side=new Vector3(),ahead=new Vector3();
 return {w,restore(){if(!on)return;rows.forEach((n,i)=>n.rotationQuaternion.copyFrom(kept[i]));on=false;},
  apply(dt,yaw,mode,{run=5*D,most=6*D}={}){const go=1-Math.exp(-dt*10);w.run+=((mode==='run'?1:0)-w.run)*go;w.strike+=((mode==='strike'?1:0)-w.strike)*go;if(w.run+w.strike<.001)return;
   rows.forEach((n,i)=>kept[i].copyFrom(n.rotationQuaternion));on=true;fresh(head);const looked=head.absoluteRotationQuaternion.clone();neck.getAbsolutePosition().subtractToRef(hips.getAbsolutePosition(),a);ahead.set(Math.sin(yaw),0,Math.cos(yaw));side.set(Math.cos(yaw),0,-Math.sin(yaw));
   const f=Math.atan2(Vector3.Dot(a,ahead),a.y),s=Math.atan2(Vector3.Dot(a,side),a.y),df=w.run*(run-f)+w.strike*(under(f,most,.05)-f),ds=w.run*(under(s,3*D,.02)-s)+w.strike*(under(s,most,.05)-s),share=[.45,.35,.35];
   spine.forEach((n,i)=>{n.computeWorldMatrix(true);Quaternion.RotationAxisToRef(side,df*share[i],t);Quaternion.RotationAxisToRef(ahead,-ds*share[i],u);t.multiplyToRef(u,r);r.multiplyToRef(n.absoluteRotationQuaternion,q);n.parent.computeWorldMatrix(true);Quaternion.InverseToRef(n.parent.absoluteRotationQuaternion,t);t.multiplyToRef(q,n.rotationQuaternion);n.rotationQuaternion.normalize();n.markAsDirty();n.computeWorldMatrix(true);});
   const k=Math.min(1,w.run+w.strike);neck.computeWorldMatrix(true);head.computeWorldMatrix(true);Quaternion.InverseToRef(neck.absoluteRotationQuaternion,t);t.multiplyToRef(looked,q);Quaternion.SlerpToRef(head.rotationQuaternion,q.normalize(),k,head.rotationQuaternion);head.markAsDirty();}};
}
