// (copied from the comparison page by sync.sh: do not change here)
// guard.js : see index.js for what comes in, kit.js for the tools.
// The held guards. The old Rika's boots are built otherwise (ankle 13 cm over the ground, her foot 11 degrees flatter), so with her joint angles alone the new one stood 5 cm deep in the
// grass, toes up. Here each foot stands on its own sole again: turned as the old one's sole is turned, heel up by as much, toes flat under a raised heel, as high off the ground as the old one's
// when it steps, and a foot that stands stays where it stands. The hips keep the old one's place, so the knees take what the ankles gained.
import {D,X,Y,Z,Vector3,Quaternion,clamp,smooth,mix,glide} from './kit.js';
// tilt: ankle to ball of the old boot when it stands flat; toe, long: height of her toe joint then, ankle to toe joint; over: how much higher her ankle is than the new one's for the same joint angles, flat and heel up; toes: how far the toes bend
export const FOOT=Object.freeze({tilt:24.6*D,toe:.058,long:.173,over:[.066,.055],toes:32*D,free:.008,heel:.051,back:10});
// when a walk in guard begins or ends and when a guard is left, the old feet are somewhere else within three frames: here they go there, one after the other over the ground (s: how long; rate: how fast at first, 1/s; lift, high: off the ground by a share of the way left, at most)
export const STEP=Object.freeze({s:.44,rate:10,lift:.34,high:.055,leap:.12,twist:11*D,creep:.9});
// hands and elbows let go of: over so many seconds, so fast at first (1/s) (left, right; the right one stays with the sword), when a hand's way changes by more than this (m, in a frame of 1/60 s)
export const LET=Object.freeze({s:[.32,.3],rate:[14,16],trunk:.3,leap:.035});
export function create({kit,rig}){
 const J=kit.J,top=(()=>{let n=rig.joints[0].node;while(n.parent)n=n.parent;return n;})();
 const feet=['Left','Right'].map((s,i)=>{const f=J(s+'Foot'),t=J(s+'ToeBase'),d=t.restP.subtract(f.restP);
  return {s,limb:s+'UpLeg',out:i?-1:1,hip:J(s+'UpLeg'),knee:J(s+'Leg'),f,t,front:[J(s+'UpLeg'),J(s+'Leg')].map(j=>Z.clone().applyRotationQuaternionInPlace(Quaternion.Inverse(j.restQ))),unF:Quaternion.Inverse(f.restQ),unT:Quaternion.Inverse(t.restQ),toBall:d,toHeel:new Vector3(0,-f.restP.y,-.051),toSole:new Vector3(0,-t.restP.y,0),toTip:new Vector3(0,-t.restP.y,.073),yaw:Math.atan2(d.x,d.z),tilt:Math.atan2(-d.y,Math.hypot(d.x,d.z)),long:d.length(),high:f.restP.y,ball:t.restP.y,tip:.073,at:null,raw:null,hop:0};});
 let w=0,loose=0,went=null,held=false,place=null,pace=0,paceEma=0,most=0,walks=false;const q=new Quaternion(),r=new Quaternion();
 const stand=(yaw,pitch,rest)=>{Quaternion.RotationAxisToRef(Y,yaw,q);Quaternion.RotationAxisToRef(X,pitch,r);return q.multiply(r).multiply(rest).normalize();};
 // model space <-> the meadow
 const out=v=>v.scale(top.scaling.y).applyRotationQuaternionInPlace(top.rotationQuaternion).addInPlace(top.position),home=v=>v.subtract(top.position).applyRotationQuaternionInPlace(Quaternion.Inverse(top.rotationQuaternion)).scaleInPlace(1/top.scaling.y);
 // the knee over the toes; with a straight leg the toes alone say where it goes
 const pole=(o,yaw,k)=>{const h=o.hip.p,e=o.f.p.subtract(h).normalize(),p=o.knee.p.subtract(h);p.subtractInPlace(e.scale(Vector3.Dot(p,e)));const n=p.length(),own=(1-.65*k)*smooth(.01,.05,n);if(n>1e-5)p.scaleInPlace(own/n);return p.addInPlaceFromFloats(Math.sin(yaw)*(1-own),0,Math.cos(yaw)*(1-own));};
 const lay=(o,to,fq,tq,yaw,k,to2=null)=>{const p=to2??pole(o,yaw,k);kit.reach(o.limb,to,{pole:p});
  // knee cap and shin look where the knee goes (the borrowed thigh turns about itself by 30 degrees from one frame to the next, unseen under steel)
  const turned=[o.hip,o.knee].map((j,i)=>{const e=(i?o.f:o.knee).p.subtract(j.p).normalize(),flat=v=>v.subtract(e.scale(Vector3.Dot(v,e))).normalize(),a=flat(o.front[i].clone().applyRotationQuaternionInPlace(j.q)),b=flat(p);Quaternion.RotationAxisToRef(e,Math.atan2(Vector3.Dot(Vector3.Cross(a,b),e),Vector3.Dot(a,b))*k,q);return q.multiply(j.q);});
  kit.set(o.hip,turned[0]);kit.set(o.knee,turned[1]);
  kit.set(o.f,fq);kit.set(o.t,tq);kit.read();};
 function ground(o,all){
  const floor=(rig.body.ground-top.position.y)/(top.scaling.y||1),d=o.t.p.subtract(o.f.p),dir=Math.atan2(-d.y,Math.hypot(d.x,d.z)),yaw=Math.atan2(d.x,d.z),w=all*(1-smooth(58*D,78*D,dir)),sole=dir-mix(o.tilt,FOOT.tilt,w);// heel up: + (a foot that points straight down in a leap has no heading: it stays as borrowed)
  // how far the ball of the old foot is off the ground
  const over=mix(FOOT.over[0],FOOT.over[1],smooth(0,15*D,sole)),lift=o.f.p.y-floor+over-FOOT.toe-FOOT.long*Math.sin(dir),up=lift<=0?0:lift*lift/(lift+FOOT.free*2);
  // where the ankle is when heel, ball or toes touch
  const bend=clamp(sole,0,FOOT.toes),toe=sole-bend,ankle=Math.max(o.long*Math.sin(o.tilt+sole)+o.ball*Math.cos(sole),o.high*Math.cos(sole)-FOOT.heel*Math.sin(sole),o.long*Math.sin(o.tilt+sole)+o.ball*Math.cos(toe)+o.tip*Math.sin(toe));
  const to=new Vector3(o.f.p.x,mix(o.f.p.y,floor+up+ankle,w),o.f.p.z),fq=Quaternion.Slerp(o.f.q,stand(yaw-o.yaw,sole,o.f.restQ),w),tq=Quaternion.Slerp(o.t.q,stand(yaw-o.yaw,toe,o.t.restQ),w);to.y+=Math.max(0,floor-lowest(o,to,fq,tq))*smooth(0,.12,w);lay(o,to,fq,tq,yaw,w);
 }
 // does a borrowed foot leap (its way or its turn in this frame quite another than in the last)?
 function leaps(dt,still){let hit=false;const cap=Math.max(1,dt*60);for(const o of feet){const p=out(o.f.p),yaw=Math.atan2(o.t.p.x-o.f.p.x,o.t.p.z-o.f.p.z),b=o.raw,n={p,yaw,v:null,w:0};if(b&&dt>0){n.v=p.subtract(b.p).scaleInPlace(1/dt);n.w=Math.atan2(Math.sin(yaw-b.yaw),Math.cos(yaw-b.yaw))/dt;if(b.v&&(Math.hypot(n.v.x-b.v.x,n.v.z-b.v.z)*dt>STEP.leap*cap||Math.abs(n.w-b.w)*dt>STEP.twist*cap))hit=true;}if(n.v&&!still&&Math.hypot(n.v.x,n.v.z)>STEP.creep&&loose<=0)hit=true;o.raw=n;}return hit;}
 // the lowest point of a boot: heel, ball, tip
 const lowest=(o,p,fq,tq)=>{const f=fq.multiply(o.unF),t=tq.multiply(o.unT),y=(q,v)=>v.clone().applyRotationQuaternionInPlace(q).y,b=p.y+y(f,o.toBall);return Math.min(p.y+y(f,o.toHeel),b+y(t,o.toSole),b+y(t,o.toTip));};
 function step(dt,own){
  const T=top.rotationQuaternion,now=feet.map(o=>({p:out(o.f.p),q:T.multiply(o.f.q),t:T.multiply(o.t.q),k:pole(o,Math.atan2(o.t.p.x-o.f.p.x,o.t.p.z-o.f.p.z),0).normalize().applyRotationQuaternionInPlace(T)}));
  if(loose>0&&feet.every(o=>o.at)&&dt>0){const went_=STEP.s-loose;loose-=dt;const ramp=.38+.62*smooth(0,.16,went_+dt*.5),k=loose<=0?1:1-Math.exp(-dt*STEP.rate*ramp*STEP.s/loose),gap=feet.map((o,i)=>Math.hypot(now[i].p.x-o.at.p.x,now[i].p.z-o.at.p.z)),both=gap[0]+gap[1]+1e-6;
   const back=Quaternion.Inverse(T),ground=(rig.body.ground-top.position.y)/(top.scaling.y||1),next=feet.map((o,i)=>{const n=now[i],A=o.at;Vector3.LerpToRef(A.p,n.p,k,A.p);Quaternion.SlerpToRef(A.q,n.q,k,A.q);Quaternion.SlerpToRef(A.t,n.t,k,A.t);Vector3.LerpToRef(A.k,n.k,k,A.k);
    const hop=Math.min(STEP.high,gap[i]*(1-k)*STEP.lift)*smooth(.25,.7,gap[i]/both)*smooth(0,.12,loose);o.hop+=(hop-o.hop)*(1-Math.exp(-dt*26));const p=home(A.p),fq=back.multiply(A.q),tq=back.multiply(A.t);p.y+=o.hop;return {p,fq,tq,low:lowest(o,p,fq,tq)-ground};});
   // one of them bears her, neither goes into the ground
   const free=Math.max(0,Math.min(next[0].low,next[1].low))*own;feet.forEach((o,i)=>{const n=next[i];n.p.y+=Math.max(-n.low,-free);lay(o,n.p,n.fq,n.tq,0,own,o.at.k.clone().applyRotationQuaternionInPlace(back));});
  }else feet.forEach((o,i)=>{o.at=now[i];o.hop=0;});
 }
 // ---- letting go: when the sword's ring lets her arms go, hands and elbows are borrowed another way from one frame to the next (17 cm): they go there from where they are
 const chest=J('Spine2'),arms=['Left','Right'].map((s,i)=>({s,i,S:J(s+'Arm'),E:J(s+'ForeArm'),W:J(s+'Hand'),was:null,left:0,fresh:false,palm:(()=>{const h=J(s+'Hand'),f=J(s+'HandMiddle1').restP.subtract(h.restP),l=f.length(),t=J(s+'HandIndex1').restP.subtract(J(s+'HandPinky1').restP);f.normalize();t.subtractInPlace(f.scale(Vector3.Dot(f,t))).normalize();return f.scale(.85*l).addInPlace(Vector3.Cross(f,t).scaleInPlace((i?-1:1)*.32*l)).applyRotationQuaternionInPlace(Quaternion.Inverse(h.restQ));})()}));
 const across=(v,n)=>v.subtract(n.scale(Vector3.Dot(v,n))).normalize(),turnOf=(a,b,n)=>Math.atan2(Vector3.Dot(Vector3.Cross(a,b),n),Vector3.Dot(a,b));
 // her trunk too, when her own stand sets in with a share of its way in the first frame (15 degrees)
 const trunk=['Hips','Spine','Spine1','Spine2','Neck','Head'].map(n=>({j:J(n),was:null,off:null})),bent={left:0};
 function trunkGoes(dt,edge){
  if(edge)bent.left=LET.trunk;const k=smooth(0,1,bent.left/LET.trunk),ends=k>0?arms.map(o=>({W:o.W.p.clone(),q:o.W.q.clone(),side:o.E.p.subtract(o.S.p)})):null,feetAt=k>0?feet.map(o=>[o.f.p.clone(),o.f.q.clone(),o.t.q.clone(),o.knee.p.subtract(o.hip.p.add(o.f.p).scaleInPlace(.5))]):null;
  for(const t of trunk){const l=t.j.node.rotationQuaternion;if(edge&&t.was){t.off=t.was.multiply(Quaternion.Inverse(l)).normalize();if(t.off.w<0)t.off.scaleInPlace(-1);}if(k>0&&t.off){Quaternion.Slerp(Quaternion.Identity(),t.off,k).multiplyToRef(l,q);l.copyFrom(q).normalize();t.j.node.markAsDirty();}(t.was??=new Quaternion()).copyFrom(l);}
  if(k>0){kit.read();feet.forEach((o,i)=>{const [p,a,b,c]=feetAt[i];kit.reach(o.limb,p,{pole:c});kit.set(o.f,a);kit.set(o.t,b);});kit.read();arms.forEach((o,i)=>{const e=ends[i];kit.reach(o.s+'Arm',e.W,{pole:e.side,keep:false});kit.set(o.W,e.q);kit.read();});}
  bent.left=Math.max(0,bent.left-dt);
 }
 function letGo(dt,on,edge){
  trunkGoes(dt,edge);
  const back=Quaternion.Inverse(chest.q),here=v=>v.clone().applyRotationQuaternionInPlace(back),model=v=>v.clone().applyRotationQuaternionInPlace(chest.q);
  for(const o of arms){
   const p=here(o.W.p.subtract(chest.p)),q=back.multiply(o.W.q),d=o.W.p.subtract(o.S.p).normalize(),side=across(o.E.p.subtract(o.S.p),d);
   if(on&&o.was&&dt>0){const v=p.subtract(o.was.p).scaleInPlace(1/dt),n=o.was.v?v.subtract(o.was.v).length()*dt:0;
    if(!(o.left>0)&&(edge&&!o.i||n>LET.leap*Math.max(1,dt*60)&&!edge)){o.left=LET.s[o.i];o.fresh=true;}o.was.v=v;}
   let outP=p,outQ=q,to=side;
   if(on&&o.was&&o.left>0&&dt>0){const k=1-Math.exp(-dt*LET.rate[o.i]*LET.s[o.i]/o.left);o.left=Math.max(0,o.left-dt);
    if(o.i){// (the sword hand turns about the hilt in its palm)
     if(o.fresh)o.off=Quaternion.Inverse(q).multiply(o.was.outQ).normalize();else o.off??=Quaternion.Identity();o.off=Quaternion.Slerp(o.off,Quaternion.Identity(),k);outQ=q.multiply(o.off).normalize();const palm=x=>o.palm.clone().applyRotationQuaternionInPlace(x);outP=p.add(palm(q)).subtractInPlace(palm(outQ));}
    else{outP=Vector3.Lerp(o.was.out,p,k);outQ=Quaternion.Slerp(o.was.outQ,q,k).normalize();}o.fresh=false;const W=model(outP).addInPlace(chest.p),d2=W.subtract(o.S.p).normalize(),c=new Quaternion();
    // the elbow's side goes along with the arm and turns from there to where it is asked
    Quaternion.FromUnitVectorsToRef(model(o.was.d),d2,c);const had=across(model(o.was.side).applyRotationQuaternionInPlace(c),d2),want=across(side,d2);to=want.applyRotationQuaternionInPlace(Quaternion.RotationAxis(d2,turnOf(want,had,d2)*(1-k)));
    kit.reach(o.s+'Arm',W,{pole:to,keep:false});kit.set(o.W,chest.q.multiply(outQ));kit.read();}
   o.was={p,v:o.was?.v??null,out:outP,outQ,side:here(to),d:here(model(outP).addInPlace(chest.p).subtractInPlace(o.S.p).normalize())};
  }
 }
 return {rest(){w=loose=bent.left=0;for(const t of trunk)t.was=t.off=null;for(const o of arms){o.was=null;o.left=0;}held=false;went=place=null;pace=paceEma=most=0;walks=false;for(const o of feet)o.at=o.raw=null;},get w(){return w;},get loose(){return loose;},
  update(dt,s){
   w+=((s.ring&&!s.airborne?1:0)-w)*(1-Math.exp(-dt*FOOT.back));if(w<.004)w=0;
   const cut=s.ring&&(s.guardT<(s.tap?.82:.68)||s.strikeT!=null&&s.strikeT<.78),busy=s.airborne||s.state==='dodge'||s.attackT!=null;// (cuts and thrusts have their own way over the ground: cut.js)
   // (s.moving is false in a guard: the ring of guards walks her itself)
   pace=place&&dt>0?Math.hypot(top.position.x-place.x,top.position.z-place.z)/dt:0;if(pace*dt>1.5){pace=paceEma=0;walks=false;}paceEma+=(pace-paceEma)*(dt>0?1-Math.exp(-dt*14):1);most=Math.max(paceEma,most*Math.exp(-3*dt));walks=!cut&&!s.tap&&(walks?paceEma>Math.max(.14,most*.62):paceEma>Math.max(.24,most*.88)&&pace>.18);(place??=new Vector3()).copyFrom(top.position);
   if(!w&&!loose&&!s.ring){for(const o of feet)o.at=o.raw=null;held=false;went=null;for(const o of arms){o.was=null;o.left=0;}return;}
   if(w&&!s.planted)for(const o of feet)ground(o,w);/* (s.planted: lead.js has put them on the meadow already) */
   if(cut||busy||s.planted)loose=0;else if(s.ring?went!=null&&went!==walks||leaps(dt,walks):held)loose=STEP.s;
   if(cut||busy){bent.left=0;for(const t of trunk)t.was=t.off=null;}if(cut||busy)for(const o of arms){o.was=null;o.left=0;}else letGo(dt,s.ring||loose>0||bent.left>0,held&&!s.ring);
   held=!!s.ring;went=s.ring?walks:null;step(dt,s.ring?1:smooth(0,.25,loose));
  }};
}
