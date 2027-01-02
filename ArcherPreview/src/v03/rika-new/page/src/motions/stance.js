// (copied from the comparison page by sync.sh: do not change here)
// stance.js : see index.js for what comes in, kit.js for the tools. Runs last.
// In the guards the borrowed hips go along with the chest, whichever foot stands ahead: with the right foot forward in a right guard one thigh stood turned out of its hip by a hundred degrees and the other
// crossed the middle (a body has about 45). Steel hid it, a short skirt does not (author, 12-30: "허벅지 고관절 위치가 이상함"). Here the pelvis looks to where the middle of both knees looks, as far as a back
// turns against its chest; chest, arms and sword stay where they are, the feet stay on their places, and a foot turns on its ball only where a hip would still be asked too much.
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {D,X,Y,Z,Vector3,Quaternion,clamp,glide} from './kit.js';
export const STANCE=Object.freeze({
 back:34*D,              // chest against pelvis, about the upright
 out:[-5*D,40*D],        // a knee against the pelvis: inwards, outwards
 foot:36*D,              // the most a foot is turned on its ball for it
 k:13,on:8,off:7.5,
 share:[.64,.30],
 in:15});                // when the ring of guards takes her out of a run or a draw the borrowed legs are somewhere else in one frame (18 cm): they go there from where they were, this fast (1/s)      // how much of the pelvis' turn is still in the low and the middle back
// How she turns to the hilt (author, 12-30, a guard seen from above: "사람 어깨가 이렇게 될 순 없지 않나?"). The borrowed trunk looked ahead and let the arms do the reaching: in the left Ochs her right upper arm lay 61 degrees
// across her chest, before her chin. A body turns its CHEST to the side the hilt is on: the shoulder that has the longer way comes ahead with the ribs, the collar bone goes only a little. Here, in each guard, how far more
// the chest turns about the spine's own line (degrees, to her left +), how far its shoulders are set level again (a share of their slant), and how far beside the game's place the hilt is shown (metres: to her left, up, ahead).
// The back shares the turn, the pelvis goes along as soon as the chest would be farther round than `back`, head and eyes stay where they were, the hands stay on the hilt and the sword where it is in the world.
export const TURN=Object.freeze({
 vom_tag:{chest:-18,hilt:[.053,-.213,.063],left:[-.2,-1,.6],right:[-.6,-1,-.1]},
 vom_tag_over:{chest:-8,hilt:[.185,.10,.10]},
 vom_tag_hung:{chest:-18,hilt:[0,-.15,.02],left:[-.2,-1,.6],right:[-.6,-1,-.1]},
 ochs_left:{chest:30,hilt:[.02,-.03,.02],left:[.75,-.57,-.33],right:[.39,-.92,.04]},
 ochs_right:{chest:-3,hilt:[-.01,-.04,.03],left:[-.3,-.9,.3],right:[-.75,-.57,-.33]},
 pflug_left:{chest:2,hilt:[-.01,.018,.004],left:[.12,-.25,-.95],right:[-.7,-.69,.2]},
 pflug_right:{chest:8,level:.3,hilt:[.01,.005,.015],left:[.69,-.72,-.05],right:[-.8,-.5,-.35]},
 zwerch_left:{chest:13,level:.4,hilt:[.018,.02,.08],left:[.24,-.95,-.21],right:[.58,-.34,-.74]},
 zwerch_right:{chest:-2,level:.45,hilt:[-.02,.045,.01],left:[.21,-.55,.81],right:[.73,-.58,.35]},
 zwerch_hub:{chest:20,level:.7,hilt:[-.056,.095,.19],left:[.72,-.61,.34],right:[-.9,-.43,.04]},
 // in a thrust, until `till` (s), she stands as the borrowed movement has her: the elbows' laid ways (grasp-table.js) were made for that chest, and with the right shoulder brought ahead the left elbow went 7 cm into her side
 thrust:{k:22,till:.34},
 vomTag:1,               // ONE NUMBER: 1 = vom Tag with the hilt at her right shoulder, 0 = up over her head (the author has not chosen yet; rig.vomTag asks for it while the page runs)
 tagBlade:0,             // ONE NUMBER: 1 = "from the roof": the blade stands up and back, the point above and behind her head (30 Dec); 0 = as it was from 22 Dec on: it hangs down behind her back (the feint from there begins behind her back either way; rig.tagBlade while the page runs)
 across:[34,43],         // an upper arm across the chest: from the first on it is held back, softly, and never passes the second (degrees past straight ahead)
 k:12,                   // how fast she goes from one guard's turn to the next (1/s; no corner)
 share:[.30,.36,.34]});  // of the turn: low back, middle back, under the ribs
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
 function note(dt){kit.read();const seen=was.on&&dt>0;if(seen)was.way.copyFrom(hips.p).subtractInPlace(was.hips).scaleInPlace(1/dt);else was.way.setAll(0);was.hips.copyFrom(hips.p);legs.forEach((o,i)=>{const b=was.feet[i];if(seen)b.v.copyFrom(o.f.p).subtractInPlace(b.p).scaleInPlace(1/dt);else b.v.setAll(0);b.p.copyFrom(o.f.p);b.q.copyFrom(o.f.q);b.t.copyFrom(o.t.q);kneeSide(o,b.side);});was.on=true;}
 function comeIn(dt,s){
  if(s.ring&&!was.ring&&was.on&&dt>0){const stepDt=Math.min(dt,1/30);was.t=0;was.off.copyFrom(was.hips).addInPlace(was.way.scale(stepDt)).subtractInPlace(hips.p);legs.forEach((o,i)=>{const b=was.feet[i];b.off.copyFrom(b.p).addInPlace(b.v.scale(stepDt)).subtractInPlace(o.f.p);b.from.copyFrom(b.side);b.q.multiplyToRef(inv(o.f.q),b.oq);b.t.multiplyToRef(inv(o.t.q),b.ot);for(const q of [b.oq,b.ot])if(q.w<0)q.scaleInPlace(-1);});}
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
 // ---- the chest to the side of the hilt. What of it others must know (sword-hold.js: the sword stays where it is in the world): L: the chest as it was = the chest as it is * L; d: where its joint was, seen from it; by: the hilt beside the game's place, seen from the old chest
 const neck=J('Neck'),head=J('Head'),arms=['Left','Right'].map(s=>({s,S:J(s+'Arm'),E:J(s+'ForeArm'),W:J(s+'Hand')})),back3=[low,mid,chest],sum=[TURN.share[0],TURN.share[0]+TURN.share[1],1],ways=[...Array(15)].map(()=>({x:0,v:0,set(n){this.x=n;this.v=0;},to(want,dt,k){const d=this.x-want,m=(this.v+k*d)*dt,E=Math.exp(-k*dt);this.v=(this.v-k*m)*E;return this.x=want+(d+m)*E;}})),still=Object.freeze({}),still3=Object.freeze([0,0,0]),told=rig.trunk={on:false,hung:!TURN.tagBlade,over:!TURN.vomTag&&!!TURN.tagBlade,L:new Quaternion(),d:new Vector3(),by:new Vector3(),full:new Vector3()};/* (full: where `by` goes to) */
 // An upper arm goes no farther across the chest than `across` (degrees past straight ahead): while the hands go by before her its elbow swings round the line shoulder-hand, the least that does it
 const side0=new Vector3();
 function clear(o,i,W,d,pole,e){const la=Vector3.Distance(o.S.p,o.E.p),lb=Vector3.Distance(o.E.p,o.W.p),far=clamp(Vector3.Distance(o.S.p,W),Math.abs(la-lb)*1.02+1e-3,(la+lb)*.9995),c=clamp((la*la+far*far-lb*lb)/(2*la*far),-1,1),n=Math.sqrt(1-c*c),q=Vector3.Cross(d,pole);
  // the way over to the other side, as the chest has it: how much of it lies in the line, and in the elbow's circle
  side0.copyFrom(X).applyRotationQuaternionInPlace(inv(chest.restQ)).applyRotationQuaternionInPlace(chest.q).scaleInPlace(i?1:-1);const a=Vector3.Dot(side0,d)*c,x=Vector3.Dot(side0,pole)*n,y=Vector3.Dot(side0,q)*n,m=Math.hypot(x,y),now=Math.asin(clamp(a+x,-1,1)),[from,to]=TURN.across;if(now<=from*D||m<1e-4)return pole;
  const want=Math.sin((from+(to-from)*(1-Math.exp(-(now/D-from)/(to-from))))*D),at=Math.atan2(y,x),need=Math.acos(clamp((want-a)/m,-1,1)),by=(at>0?at-need:at+need)*e;/* (from where it is, at 0, the nearer of the two places where it is right) */return pole.scale(Math.cos(by)).addInPlace(q.scaleInPlace(Math.sin(by)));}
 function toHilt(dt,s,e){
  const tag=s.guard==='vom_tag',high=!(rig.vomTag??TURN.vomTag),hung=!(rig.tagBlade??TURN.tagBlade);if(tag||s.wasGuard==='vom_tag'){told.hung=hung;told.over=high&&!hung;}/* (which tables sword-hold.js and grasp.js read) */const thrusts=s.strikeT!=null&&s.strikeT<=(s.guardT??9)&&s.strikeT<TURN.thrust.till,T=thrusts?TURN.thrust:tag?hung?high?still:TURN.vom_tag_hung:high?TURN.vom_tag_over:TURN.vom_tag:TURN[s.guard]??still,k=T.k??TURN.k,h=T.hilt??still3,now=T.range?yaw(chest)/D:0,to=(g,v)=>g.to(v,dt,k),
   [a,lv,x,y,z]=[(T.range?clamp(now,...T.range)-now:T.chest??0)*D,T.level??0,...h].map((v,i)=>to(ways[i],v)*e),
   // (where an elbow is to stand: a way from the line shoulder-hand, model space; it keeps the last one while it lets go of it)
   elbows=['left','right'].map((n,i)=>{const t=T[n],g=n=>ways[5+i*4+n],w=to(g(0),t?1:0)*e;if(t&&g(0).x<.02&&!(dt>0&&g(0).x>0))for(let n=0;n<3;n++)g(n+1).set(t[n]);return {w,v:new Vector3(...[1,2,3].map(n=>t?to(g(n),t[n-1]):g(n).x))};});
  const rolls=[0,1].map(i=>to(ways[13+i],T.roll?.[i]??0)*e*D),hilt=s.hilt?.t;
  told.on=Math.abs(a)>1e-4||lv>1e-3||Math.abs(x)+Math.abs(y)+Math.abs(z)>1e-5||elbows.some(o=>o.w>1e-3);info.turned=a/D;if(!told.on)return;
  const C=chest.p.clone(),q0=chest.q.clone(),eyes=head.q.clone(),n0=neck.q.clone(),axis=neck.p.subtract(low.p).normalize(),had=back3.map(j=>j.q.clone()),hands=arms.map(o=>({W:o.W.p.clone(),q:o.W.q.clone(),side:o.E.p.subtract(o.S.p)})),by=new Vector3(x,y,z);
  // about the line from the low back to the neck; then the shoulders nearer to level
  const turn=Quaternion.RotationAxis(axis,a).multiply(q0),left=X.clone().applyRotationQuaternionInPlace(inv(chest.restQ)).applyRotationQuaternionInPlace(turn),ahead=Vector3.Cross(left,Y).normalize(),slant=Math.asin(clamp(left.y,-1,1))*lv;
  back3.forEach((j,i)=>kit.set(j,Quaternion.RotationAxis(ahead,-slant*sum[i]).multiply(Quaternion.RotationAxis(axis,a*sum[i])).multiply(had[i]).normalize()));
  // her eyes stay on what is ahead, the neck takes half
  const all=chest.q.multiply(inv(q0)).normalize();kit.set(neck,Quaternion.Slerp(n0,all.multiply(n0),.5).normalize());kit.set(head,eyes);kit.read();
  // the hands stay on the hilt, the elbows go along with the chest
  arms.forEach((o,i)=>{const n=hands[i],W=n.W.add(by),d=W.subtract(o.S.p).normalize(),{w,v}=elbows[i];let pole=across0(n.side.applyRotationQuaternionInPlace(all),d);if(w>1e-3)pole=across0(Vector3.Lerp(pole,across0(v,d),w),d);pole=clear(o,i,W,d,pole,e);kit.reach(o.s+'Arm',W,{pole,keep:false});kit.set(o.W,hilt&&Math.abs(rolls[i])>1e-3?Quaternion.RotationAxis(hilt,rolls[i]).multiply(n.q).normalize():n.q);kit.read();});
  const un=inv(chest.q);un.multiplyToRef(q0,told.L);C.subtractToRef(chest.p,told.d);told.d.applyRotationQuaternionInPlace(un);{const r=chest.restQ.multiply(inv(q0));told.by.copyFrom(by).applyRotationQuaternionInPlace(r);told.full.copyFromFloats(...h).applyRotationQuaternionInPlace(r);}
 }
 const api={info,leave,rest(){leave();w=0;told.on=false;for(const g of ways)g.set(0);for(const o of legs)o.turn.set(0);was.on=was.ring=false;was.t=9;},
  update(dt,s){kit.read();comeIn(dt,s);api.turn(dt,s);note(dt);},
  turn(dt,s){
   const on=s.ring&&!s.tube&&!s.airborne&&s.rollT==null&&s.attackT==null;/* (while the blade is still in the sheath her hips stay with it) */w+=((on?1:0)-w)*(1-Math.exp(-dt*(on?STANCE.on:STANCE.off)));if(w<.004){w=0;told.on=false;for(const g of ways)g.set(0);for(const o of legs)o.turn.set(0);return;}
   kit.read();// (all seen from the borrowed hips: in the whirl from side to side everything spins, and nothing of it is to be late)
   toHilt(dt,s,ease(w));
   const S=STANCE,h=yaw(hips),c=wrap(yaw(chest)-h),f=legs.map(o=>wrap(yaw(o.f)-h)),want=clamp((f[0]+f[1])/2,c-S.back,c+S.back);if(!info.on)aim.set(0);info.on=true;
   const e=ease(w),turn=clamp(aim.to(want,dt),c-S.back-D,c+S.back+D)*e;info.turn=turn/D;info.chest=c/D;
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
