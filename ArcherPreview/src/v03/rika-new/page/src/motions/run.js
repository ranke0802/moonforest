// (copied from the comparison page by sync.sh: do not change here)
// run.js : running, sprinting, starting, stopping, turning, walking backwards and slow walking. The movement is the old Rika's; what is done here is what her steel hid:
//  arms  : in a run and a sprint her own (FORM): both swing close beside her, or the left one steadies the sheath (RUN.left, RUN.sprint); a drawn sword is held low. Backwards: as the old one's
//  trunk : in a run and a sprint her own: chest open, turned against the hips, belt and sheath with the hips; it leans into a start, against a stop, into a turn, by how the body is really sped up
//  legs  : her stride and its time are the old one's; feet near her middle line, knee higher, down on the ball of the foot under her, hips highest between two steps
//  body  : it follows the place the game gives it as a body with weight does (a third of a metre behind at a run): off in some hundredths of a second, to a stand in one or two steps
//  feet  : a sole on the ground stays where it is and on the ground, flat or on its ball, until the leg has to let go; to a stand: a braking step, then the other foot comes beside it
// Space: the rig's own (x to her left, y up, z ahead); feet that stand are kept in the world's.
import {D,X,Y,Z,Vector3,Quaternion,clamp,smooth,mix,glide} from './kit.js';
import {readPoseRotations,readRig} from '../../../../../v03/party/party-rig.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {createArmLimits} from '../../arm-limits.js';

export const RUN=Object.seal({
 left:'pump',sprint:'hold',        // her left arm in a run and in a sprint while the sword is in its sheath: 'pump' swings, 'hold' steadies the sheath at its mouth (sword drawn: it always swings)
 sole:[17*D,36*D],                // her boots are bound flat, the old one's toes down (17 degrees); walking backwards the game holds the old one's toes up
 wrist:10*D,roll:48*D,hand:.065,          // a free hand's bend; half a hand's thickness and some air beside the skirt
 follow:30,stop:21,                       // how firmly the body follows its place (1/s): 2 v / follow behind at an even run
 chest:.45,rest:-13*D,            // so much more turn of the chest round its middle turn
 lean:[.0082,21*D],back:.55,bank:[.0022,10*D],// radians for each m/s2, and the most; against a stop so much of it
 sink:[.075,.055],                // how far she goes down into the push-off and into the braking step
 clear:12*D,                       // the left arm so much farther out, clear of hilt and sheath
 lift:.85,                         // share of what a sole would sink that the hips rise
 toes:5*D,knees:7*D,              // standing foot and knee turned out
 off:.2,push:.50,                // how far a standing foot may lag its place in the stride; at the push-off
 brake:.27,steps:[.15,.23,.24],   // the braking foot ahead of where it will stand; how long each step to a stand takes
 first:[.17,.34,.16],              // the first step out of a stand: how long, how far ahead of the hips it lands, how high the foot comes
 reach:.99,bob:.6,                // a standing leg's most; how much of the slow walk's rise and fall is taken away
 up:.07,ankle:37*D,folds:62*D});
// How she runs from the hips up, and what her legs do beyond the old Rika's: [run, sprint]. Everything goes by the stride of the legs under it (0..1; 0: left knee highest).
export const FORM={
 lag:.075,                         // chest and arms come this much of a stride after the knees
 lean:[16*D,21*D],spine:[18*D,13*D,10*D],bobs:1.6*D,   // hips to neck from upright; how the three joints of the back share it (low back to chest: the chest stays open)
 chest:[15.5*D,17.5*D],roll:1.5*D,hip:[7*D,8*D],  // the chest's turn each way and its tilt; the hips' the other way, with the leg that goes ahead
 swing:[-19*D,-19*D],by:[43*D,49*D],         // the upper arm from hanging: middle and each way (ahead +)
 out:[14*D,23*D],                  // off the body, ahead and behind
 fold:[99*D,96*D,110*D],           // elbow: ahead, at the pass, behind (the fist stays above the skirt)
 inward:[30*D,-6*D],                // forearm towards her middle, ahead and behind
 over:[26*D,17*D,6*D],                 // the left arm goes past the hilt above it: folded so much more at the pass and behind, so much farther out
 track:[.053,.061],toe:2*D,knee:2*D,   // how far each foot is from her middle: standing, and in the air as it passes the other leg; foot and knee look ahead, the foot in line with the shin (author, 12-30: legs apart, ankles bent in)
 drive:[[.04,.055],[.04,.08]],                    // the knee higher (ahead, up)
 sway:.012,drop:2.5*D,
 trail:.018,                      // the leg that has pushed off: so much farther behind, nearly straight
 hips:[[.921,.032],[.914,.027]],   // the hips' height: middle and each way, highest between two steps, lowest over the standing foot
 reach:[-.05,-.014],land:[15*D,-.011,-.032],       // the leg that comes down: less far ahead, and on the ball of the foot
 // sword in the right hand: arm low beside her and hardly swinging, the hand tipped so that the point goes ahead and a little down
 blade:{swing:-28*D,by:8*D,fold:52*D,out:34*D,inward:-12*D,tip:19*D,yaw:-5*D,grip:[-.373,-.362,.570,.636],off:[-.019,.067,.013],along:.356},
 // the sheath in a run: rolled about itself (the guard's lower end stands off the skirt), and pushed out by the left thigh when it comes up
 sheath:{roll:0,out:[0,0],at:.0,half:.25},// (sheath-rest.js sees to both now)
 // 'hold': the left hand from outside round the sheath behind its mouth, thumb to the guard, elbow back
 hold:{back:.072,over:.80,off:.35,pole:[.36,-.05,-1],curl:[.56,.70,.15]}};
const wrap01=x=>x-Math.round(x),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),V=(x=0,y=0,z=0)=>new Vector3(x,y,z),inv=q=>Quaternion.Inverse(q),ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

export function create({kit,rig}){
 const J=kit.J,spine=['Spine','Spine1','Spine2'].map(J),neck=J('Neck'),head=J('Head'),chain=n=>{let k=n;while(k.parent)k=k.parent;return k;};
 const rest=(j,p)=>p.subtract(j.restP).applyRotationQuaternion(inv(j.restQ));
 const feet=['Left','Right'].map((n,i)=>{const c=J(n+'Foot'),t=J(n+'ToeBase'),k=J(n+'Leg'),u=J(n+'UpLeg'),x=c.restP.x,o=i?-1:1;return {i,n,out:o,c,t,k,u,limb:n+'UpLeg',
  hp:[[x-.03,-.055],[x+.03,-.055]].map(p=>rest(c,V(p[0],0,p[1]))),ball:[[x-.045,.07],[x+.045,.07]].map(p=>rest(c,V(p[0],0,p[1]))),mid:rest(c,V(x,0,.06)),back:rest(c,V(x,0,-.05)),tip:[[x-.03,.13],[x+.02,.15]].map(p=>rest(t,V(p[0],0,p[1]))),
  mem:{},rel:inv(c.restQ).multiply(t.restQ).normalize(),flat:null,held:false,spot:V(),point:0,off:V(),up:0,dq:Quaternion.Identity(),step:null,low:0,q:new Quaternion(),was:new Quaternion(),yaw:0,since:9,on:0};});
 const arms=['Left','Right'].map((n,i)=>({i,row:[J(n+'Arm'),J(n+'ForeArm'),J(n+'Hand')],tip:J(n+'HandMiddle1'),index:J(n+'HandIndex1'),pinky:J(n+'HandPinky1'),w:0,f:0,out:glide(34),mem:[{},{},{},{},{},{}]}));
 // ---- the run's own upper body: arms by their directions, elbows folding as elbows do
 const across0=(v,n)=>{const r=v.subtract(n.scale(Vector3.Dot(v,n)));return r.lengthSquared()<1e-9?r:r.normalize();},basis=(f,t)=>{const q=new Quaternion();Quaternion.FromRotationMatrixToRef(Matrix.FromXYZAxesToRef(f,t,Vector3.Cross(f,t),new Matrix()),q);return q;};
 const known=createArmLimits({bones:rig.joints}).arms;for(const a of arms){const k=known.find(o=>o.i===a.i),[A,F,H]=a.row,f=a.tip.restP.subtract(H.restP).normalize();a.k=k;a.own=inv(basis(k.u,across0(k.to,k.u)));a.back=inv(basis(f,across0(a.index.restP.subtract(a.pinky.restP),f))).multiply(H.restQ).normalize();a.la=Vector3.Distance(A.restP,F.restP);a.lb=Vector3.Distance(F.restP,H.restP);a.size=Vector3.Distance(H.restP,a.tip.restP);}
 // upper arm u, forearm f, fingers h, thumb t (model space) -> the three turns
 function turnsOf(a,u,f,h,t){const qa=basis(u,across0(f,u)).multiply(a.own).normalize(),qf=qa.multiply(a.k.rel).normalize(),x=new Quaternion();Quaternion.FromUnitVectorsToRef(a.k.f.applyRotationQuaternion(qf),f,x);return [qa,x.multiply(qf).normalize(),basis(h,across0(t,h)).multiply(a.back).normalize()];}
 let clip=null,form=0,fast=0,phase=0,hub=0,hubOn=false;// hub: where the middle of her hips is, across, over a whole stride
 // Thigh and shin as a hinge has them: the knee's axis lies across the plane the leg bends in, neither is turned about itself (the clip under her turns the left shin ten degrees out, and the ankle had to make up for it).
 for(const f of feet){const a=f.k.restP.subtract(f.u.restP).normalize(),b=f.c.restP.subtract(f.k.restP).normalize();f.bu=inv(basis(a,across0(X,a))).multiply(f.u.restQ).normalize();f.bk=inv(basis(b,across0(X,b))).multiply(f.k.restQ).normalize();}
 function plumb(f,pole,k){kit.read();const H=f.u.p.clone(),K=f.k.p.clone(),C=f.c.p.clone(),foot=f.c.q.clone(),shin=f.k.q.clone(),n=Vector3.Cross(pole,C.subtract(H)).normalize(),a=K.subtract(H).normalize(),b=C.subtract(K).normalize();
  kit.set(f.u,Quaternion.Slerp(f.u.q,basis(a,across0(n,a)).multiply(f.bu).normalize(),k).normalize());kit.set(f.k,Quaternion.Slerp(shin,basis(b,across0(n,b)).multiply(f.bk).normalize(),k).normalize());kit.set(f.c,foot);kit.read();}
 const turnAt=(yaw,fore,roll)=>Quaternion.RotationAxis(Y,yaw).multiply(Quaternion.RotationAxis(X,fore)).multiply(Quaternion.RotationAxis(Z,roll));
 // where in her stride she is: the clip's own time under her
 function strideOf(dt){clip??=rig.body.run??false;const f=clip?clip.animatables[0]?.getAnimations?.()[0]?.currentFrame:null;if(f!=null)phase=f/clip.to-.30;else phase=(phase+dt/.571)%1;return phase;}
 const wave=x=>Math.cos(2*Math.PI*x),hump=(x,at,half)=>{const d=wrap01(x-at)/half;return Math.abs(d)<1?Math.cos(Math.PI/2*d)**2:0;};
 // the trunk: out of the hips' tilt into an open chest, turned against the hips; eyes stay where they were
 function trunk(e){
  swivel.q=null;if(e<.002)return;const F=FORM,p=phase-F.lag,yaw=mix(F.chest[0],F.chest[1],fast)*wave(p),roll=F.roll*wave(p),H=J('Hips'),h0=head.q.clone(),legs=feet.map(f=>f.u.q.clone()),hz=X.applyRotationQuaternion(inv(H.restQ)).applyRotationQuaternion(H.q),at=[.22,.62,1],q0=spine.map(j=>j.q.clone()),more=F.bobs*wave(2*(phase-.33)),want=mix(F.lean[0],F.lean[1],fast)+more;let hy=Math.atan2(-hz.z,hz.x);const to=mix(hy,-mix(F.hip[0],F.hip[1],fast)*wave(phase),e);swivel.q=Quaternion.RotationAxis(Y,to-hy).multiply(Quaternion.RotationAxis(Z,F.drop*wave(phase-.294)*e)).normalize();swivel.at=H.p.clone();hy=to;kit.set(H,swivel.q.multiply(H.q).normalize());kit.read();feet.forEach((f,i)=>kit.set(f.u,legs[i]));kit.read();let by=0;
  for(let n=0;n<2;n++){spine.forEach((j,i)=>kit.set(j,slerp(q0[i],turnAt(mix(hy,yaw,at[i]),F.spine[i]+by,roll*at[i]).multiply(j.restQ),e)));kit.read();const t=neck.p.subtract(H.p);by+=(want-Math.atan2(t.z,t.y))*1.1;}
  kit.set(neck,slerp(neck.q,h0.multiply(inv(head.restQ)).multiply(neck.restQ).normalize(),.5));kit.set(head,h0);kit.read();}
 // one arm in the swing: x 1 ahead .. -1 behind
 function swingOf(a,x,mid){const F=FORM,o=a.i?-1:1,k=(x+1)/2,P=mix(F.swing[0],F.swing[1],fast)+mix(F.by[0],F.by[1],fast)*x,E=(x>0?mix(F.fold[1],F.fold[0],1-mid):mix(F.fold[1],F.fold[2],1-mid))+(o>0?F.over[0]*mid*mid+F.over[1]*(1-mid)*(x<0?1:0)*smooth(0,.25,-x):0),out=mix(F.out[1],F.out[0],k)+(o>0?F.over[2]*mid:0),inn=mix(F.inward[1],F.inward[0],k*k),f=P+E,u=V(o*Math.sin(out),-Math.cos(P)*Math.cos(out),Math.sin(P)*Math.cos(out)),s=Math.abs(Math.sin(f)),w=V(-o*Math.sin(inn)*s,-Math.cos(f),Math.sin(f)*Math.cos(inn)).normalize();return {u,w,h:w,t:V(-o*.3,1,.45)};}
 // two bones to a place: which way each goes
 function wayTo(a,to,pole){const S=a.row[0].p,d=to.subtract(S);let far=d.length()||1e-6;d.scaleInPlace(1/far);far=clamp(far,Math.abs(a.la-a.lb)*1.05,(a.la+a.lb)*.995);const side=across0(pole,d),c=clamp((a.la*a.la+far*far-a.lb*a.lb)/(2*a.la*far),-1,1),u=d.scale(c).addInPlace(side.scale(Math.sqrt(1-c*c))).normalize();return [u,S.add(d.scale(far)).subtractInPlace(S.add(u.scale(a.la))).normalize()];}
 // the left hand on the sheath: behind the mouth, palm to her side, fingers down round it, thumb along it to the guard
 function holdOf(a,s){const H=FORM.hold,round=v=>swivel.q?v.applyRotationQuaternion(swivel.q):v,d=round(s.mouth.d),mouth=round(s.mouth.p.subtract(swivel.at)).addInPlace(swivel.at).addInPlace(belt.push),c=across0(V(-1,0,0),d).applyRotationQuaternion(Quaternion.RotationAxis(d,belt.roll)),F=Vector3.Cross(d,c).normalize(),to=mouth.subtract(d.scale(H.back)).subtract(F.scale(a.size*H.over)).subtract(c.scale(a.size*H.off)),[u,w]=wayTo(a,to,V(...H.pole));return {u,w,h:F,t:d.clone()};}
 // the sword held low in one hand
 function bladeOf(a,x){const B=FORM.blade,P=B.swing+B.by*x,f=P+B.fold,g=f-B.tip,dir=(q,side)=>V(-Math.sin(side),-Math.cos(q)*Math.cos(side),Math.sin(q)*Math.cos(side)).normalize(),u=dir(P,B.out),w=dir(f,-B.inward);return {u,w,h:dir(g,-B.inward),t:V(-Math.sin(B.yaw),Math.sin(g),Math.cos(g))};}
 const fingers=rig.joints.filter(j=>/^LeftHand(Thumb|Index|Middle|Ring|Pinky)\d$/.test(j.name)&&j.restQ).map(j=>({j,rest:inv(rig.joints[j.parent].restQ).multiply(j.restQ).normalize(),k:/Thumb/.test(j.name)?2:/1$/.test(j.name)?0:1}));
 const sword={n:null,up:null,p:V(),q:new Quaternion(),on:false};
 function armsOf(s,dt){const c=J('Spine2').q.multiply(inv(J('Spine2').restQ)),z=Z.applyRotationQuaternion(c),yaw=Math.atan2(z.x,z.z)*.45,ry=Quaternion.RotationAxis(Y,yaw),held=!!s.holds?.[1]&&!s.inSheath&&!s.drawing;
  hold+=(((s.sprinting?RUN.sprint:RUN.left)==='hold'&&s.inSheath&&!s.drawing&&s.mouth?1:0)-hold)*(1-Math.exp(-dt*12));if(hold<.002)hold=0;armed+=((held?1:0)-armed)*(1-Math.exp(-dt*14));if(armed<.002)armed=0;
  for(const a of arms){const e=ease(a.r??0);if(e<.002)continue;const x=wave(phase-FORM.lag+(a.i?0:.5)),w=swingOf(a,x,1-x*x);let q=turnsOf(a,...[w.u,w.w,w.h,w.t].map(v=>v.applyRotationQuaternion(ry).normalize()));const other=a.i?armed:hold;
   if(other>0){const o=a.i?bladeOf(a,x):holdOf(a,s),g=turnsOf(a,o.u,o.w,o.h,o.t),k=ease(other);q=q.map((v,n)=>slerp(v,g[n],k));}
   a.row.forEach((j,n)=>kit.set(j,slerp(j.q,q[n],e)));kit.read();
   if(!a.i&&hold>0){const k=ease(hold)*e;s.palm=Math.max(s.palm??0,k);for(const f of fingers){const l=f.j.node.rotationQuaternion;Quaternion.SlerpToRef(l,slerp(f.rest,l,FORM.hold.curl[f.k]),k,l);f.j.node.markAsDirty();}}
  }bare=held?ease(armed)*ease(arms[1].r??0):0;}
 // the blade goes with the hand (shown for one frame, leave() puts it back; sword-hold.js sees to its place in the palm)
 function showSword(a,k){const B=FORM.blade,n=sword.n??=rig.body.sword;if(!n?.parent||k<.002)return;const H=a.row[2],q=H.q.multiply(Quaternion.FromArray(B.grip)).normalize(),p=H.p.add(V(...B.off).applyRotationQuaternion(H.q)).subtract(Y.applyRotationQuaternion(q).scale(B.along)),r=stage.root,l=[];for(let x=n.parent;x;x=x.parent)l.unshift(x);for(const x of l)x.computeWorldMatrix(true);
  n.rotationQuaternion??=Quaternion.FromEulerVector(n.rotation);sword.p.copyFrom(n.position);sword.q.copyFrom(n.rotationQuaternion);sword.up=n.parent;sword.on=true;const M=n.parent.getWorldMatrix(),wq=r.rotationQuaternion.multiply(q),wp=world(p),lp=Vector3.TransformCoordinates(wp,Matrix.Invert(M)),lq=inv(n.parent.absoluteRotationQuaternion).multiply(wq).normalize();n.position.copyFrom(Vector3.Lerp(n.position,lp,k));Quaternion.SlerpToRef(n.rotationQuaternion,lq,k,n.rotationQuaternion);n.markAsDirty();n.computeWorldMatrix(true);}
 function leaveSword(){if(!sword.on)return;sword.on=false;if(sword.n.parent!==sword.up)return;sword.n.position.copyFrom(sword.p);sword.n.rotationQuaternion.copyFrom(sword.q);sword.n.markAsDirty();}
 let hold=0,armed=0,bare=0;
 // belt, sheath and what is in it hang from the game's own body: they turn with her hips (one frame, leave() puts them back)
 const swivel={q:null,at:V(),on:false,p:V(),r:null,y:0};
 function turnBelt(){if(!swivel.q)return;const n=stage.saddle,c=swivel.at.scale(stage.root.scaling.x/stage.actor.scaling.x),by=c.subtract(c.applyRotationQuaternion(swivel.q));swivel.on=true;swivel.p.copyFrom(by);swivel.r=n.rotationQuaternion;n.rotationQuaternion=swivel.r?swivel.q.multiply(swivel.r):swivel.q.clone();n.position.addInPlace(by);n.computeWorldMatrix(true);}
 const belt={w:0,things:null,push:V()};
 function sheathWay(s,dt,runs){const F=FORM.sheath;belt.w+=((runs&&!s.drawing?1:0)-belt.w)*(1-Math.exp(-dt*(runs?11:14)));if(belt.w<.002)belt.w=0;const k=ease(belt.w);belt.roll=F.roll*k;belt.push.copyFromFloats((F.out[0]+F.out[1]*hump(phase,F.at,F.half))*k,0,0);}
 function turnSheath(){if(!belt.w)return;const sc=stage.scene,T=belt.things??=[rig.body.anchor,rig.body.harness].filter(Boolean).map(n=>({n,p:V(),q:new Quaternion(),on:false})),r=stage.root,by=belt.push.applyRotationQuaternion(r.rotationQuaternion).scaleInPlace(r.scaling.x);
  for(const [i,o] of T.entries()){const n=o.n;if(!n.parent)continue;const l=[];for(let x=n;x;x=x.parent)l.unshift(x);for(const x of l){x.markAsDirty?.();x.computeWorldMatrix(true);}n.rotationQuaternion??=Quaternion.FromEulerVector(n.rotation);o.p.copyFrom(n.position);o.q.copyFrom(n.rotationQuaternion);o.up=n.parent;o.on=true;
   const at=n.getAbsolutePosition().add(by),d=Vector3.TransformNormal(Y,n.getWorldMatrix()).normalize(),q=i?null:Quaternion.RotationAxis(d,belt.roll).multiply(n.absoluteRotationQuaternion);n.position.copyFrom(Vector3.TransformCoordinates(at,Matrix.Invert(n.parent.getWorldMatrix())));if(q)n.rotationQuaternion.copyFrom(inv(n.parent.absoluteRotationQuaternion).multiply(q).normalize());n.markAsDirty();n.computeWorldMatrix(true);}}
 function leaveSheath(){for(const o of belt.things??[])if(o.on){o.on=false;if(o.n.parent!==o.up)continue;o.n.position.copyFrom(o.p);o.n.rotationQuaternion.copyFrom(o.q);o.n.markAsDirty();}}
 function leaveBelt(){if(!swivel.on)return;swivel.on=false;const n=stage.saddle;n.rotationQuaternion=swivel.r;n.position.subtractInPlace(swivel.p);n.computeWorldMatrix(true);}let step=1/60,leave=1,gone=0,fromStand=false,brake=0,stage=null,w=0,wf=0,moving=false,wasMoving=false,since=9,still=9,tilt=glide(16),bank=glide(12),rise=glide(64),drop=glide(24),gap=glide(26),k=RUN.follow,vis=null,vel=V(),acc=V(),kept=V(),added=V();
 // the game's own body under her: the carrier that takes sword and sheath along, and the old Rika's skeleton (found once)
 function find(){
  const scene=J('Hips').node.getScene(),saddle=rig.body.saddle,actor=rig.body.actor,root=chain(J('Hips').node);if(!saddle||!actor)return null;
  const under=n=>{for(;n;n=n.parent)if(n===saddle)return true;return false;},skeleton=rig.body.skeleton;if(!skeleton)return null;void under;
  const from=readRig({skeletons:[skeleton]}),way=(a,b)=>b.restP.subtract(a.restP).normalize();
  // the old one's ankle stands higher over her sole: this foot is set by as much as the two differ, so that a flat sole is flat
  for(const f of feet){const S=from.joint(f.n+'Foot'),T=from.joint(f.n+'ToeBase'),t=new Quaternion();Quaternion.FromUnitVectorsToRef(way(f.c,f.t),way(S,T),t);f.flat=inv(f.c.restQ).multiply(inv(t)).multiply(f.c.restQ).normalize();f.from=S;}
  for(const a of arms)a.from=a.row.map(j=>from.joint(j.name));
  // Precompute minimal ancestor index chains on `from` so run.js only computes the 7 foot bones (and arm bones when backpedaling) instead of all 65 old bones.
  const chainOf=targets=>{const set=new Set();for(const j of targets){if(!j)continue;for(let i=from.joints.indexOf(j);i>=0;i=from.joints[i].parent)set.add(i);}return Uint16Array.from([...set].sort((a,b)=>a-b));};
  const footChain=chainOf(feet.map(f=>f.from)),armChain=chainOf(arms.flatMap(a=>a.from));
  return {scene,saddle,actor,root,from,footChain,armChain};
 }
 const _rq0=new Quaternion(),_rq1=new Quaternion(),_rv0=new Vector3(),_rv1=new Vector3(),_rv2=new Vector3(),_rv3=new Vector3(),_hres={yaw:0,pitch:0,level:0};
 const slerp=(a,b,t)=>Quaternion.Slerp(a,b,t).normalize(),turnQ=(q,axis,a)=>Quaternion.RotationAxisToRef(axis,a,_rq0).multiply(q).normalize();
 const world=(p,out=V())=>{const r=stage.root;p.rotateByQuaternionToRef(r.rotationQuaternion,out);return out.scaleInPlace(r.scaling.x).addInPlace(r.position);},own=(p,out=V())=>{const r=stage.root;p.subtractToRef(r.position,out);Quaternion.InverseToRef(r.rotationQuaternion,_rq1);out.rotateByQuaternionToRef(_rq1,out);return out.scaleInPlace(1/r.scaling.x);};
 const heading=(f,q)=>{Quaternion.InverseToRef(f.c.restQ,_rq1);Z.rotateByQuaternionToRef(_rq1,_rv0);_rv0.rotateByQuaternionToRef(q,_rv0);_hres.yaw=Math.atan2(_rv0.x,_rv0.z);_hres.pitch=Math.asin(clamp(-_rv0.y,-1,1));_hres.level=Math.hypot(_rv0.x,_rv0.z);return _hres;};
 // across the foot, however it hangs; and the angle between shin and sole (90 square, more: toes down)
 const across=(f,q,out=_rv1)=>{Quaternion.InverseToRef(f.c.restQ,_rq1);X.rotateByQuaternionToRef(_rq1,out);return out.rotateByQuaternionToRef(q,out);},along=(f,q,out=_rv2)=>{Quaternion.InverseToRef(f.c.restQ,_rq1);Z.rotateByQuaternionToRef(_rq1,out);return out.rotateByQuaternionToRef(q,out);};
 const ankle=(f,q,sh)=>{const a=along(f,q,_rv2),l=across(f,q,_rv1);const d=Vector3.Dot(sh,l);_rv0.copyFromFloats(sh.x-l.x*d,sh.y-l.y*d,sh.z-l.z*d).normalize();Vector3.CrossToRef(a,_rv0,_rv3);const x=Math.atan2(-Vector3.Dot(_rv3,l),Vector3.Dot(a,_rv0));return x<-60*D?x+2*Math.PI:x;};
 // the sole's points as the foot is turned, from the ankle: heel, ball (foot) and tip (toes, which bend up as the heel rises)
 function sole(f,q,k){const h=heading(f,q),bend=clamp(h.pitch,0,50*D)*k,side=across(f,q,_rv1),tq=turnQ(q.multiply(f.rel).normalize(),side,-bend);
  f.t.offset.scaleToRef(f.t.above,_rv3).rotateByQuaternionToRef(q,_rv3);let low=1e9,which=0;
  for(let i=0;i<2;i++){f.hp[i].rotateByQuaternionToRef(q,_rv0);if(_rv0.y<low){low=_rv0.y;which=i;}}
  for(let i=0;i<2;i++){f.ball[i].rotateByQuaternionToRef(q,_rv0);if(_rv0.y<low){low=_rv0.y;which=i+2;}}
  for(let i=0;i<2;i++){f.tip[i].rotateByQuaternionToRef(tq,_rv0);const y=_rv0.y+_rv3.y;if(y<low-.004){low=y;which=i+4;}}
  return {low,which:which<2?0:1,toe:tq,pitch:h.pitch,yaw:h.yaw,level:h.level};}
 // no turn of a foot comes from one frame to the next; what is left of another goes off softly
 function soft(f,q,dt,R){
  if(f.last){const now=f.dq.multiply(q).normalize(),d=2*Math.acos(clamp(Math.abs(Quaternion.Dot(now,f.last)),0,1)),most=Math.min(26*D,(f.spun??0)+10*D)*dt*60;if(d>most)f.dq=slerp(f.last,now,most/d).multiply(inv(q)).normalize();}
  f.dq=slerp(f.dq,Quaternion.Identity(),1-Math.exp(-dt*14));const o=f.dq.multiply(q).normalize();f.spun=f.last?2*Math.acos(clamp(Math.abs(Quaternion.Dot(o,f.last)),0,1))/(dt*60):0;return o;}
 // a foot let go: from the height it was held at over into its own way, never under the ground
 const let_go=(res,own,least)=>res>own?res:res<0&&own<1e-4?Math.max(res,least):own;
 // Where one manner goes over into another the pose may change from one frame to the next: the joint goes on as it went, and what jumped goes off softly.
 const apart=(a,b)=>2*Math.acos(clamp(Math.abs(Quaternion.Dot(a,b)),0,1));
 function calm(m,q,on,more,rate,dt){let o=q;if(m.q){const d=apart(m.q,q);if(on&&d>(m.v??0)+more){const go=m.go??Quaternion.Identity();m.fix=slerp(Quaternion.Identity(),go,.8).multiply(m.out).multiply(inv(q)).normalize();}else m.v=d;}m.q=q.clone();if(m.fix){o=m.fix.multiply(q).normalize();m.fix=slerp(m.fix,Quaternion.Identity(),1-Math.exp(-dt*rate));if(Math.abs(m.fix.w)>.99999)m.fix=null;}if(m.out)m.go=o.multiply(inv(m.out)).normalize();m.out=o.clone();return o;}
 function smoothArms(k,on){for(const a of arms)a.row.forEach((j,n)=>{const l=j.node.rotationQuaternion,o=calm(a.mem[k*3+n],l.clone(),on,11*D,11,step);l.copyFrom(o);j.node.markAsDirty();});kit.read();}
 function turnTrunk(yaw,fore,aside){
  if(Math.abs(yaw)+Math.abs(fore)+Math.abs(aside)<1e-4)return;const h=head.q.clone(),at=[.34,.7,1],q0=spine.map(j=>j.q.clone());
  spine.forEach((j,i)=>{const q=Quaternion.RotationAxis(Z,-aside*at[i]).multiply(Quaternion.RotationAxis(X,fore*at[i])).multiply(Quaternion.RotationAxis(Y,yaw*at[i]));kit.set(j,q.multiply(q0[i]).normalize());});
  kit.read();kit.set(neck,slerp(neck.q,turnQ(h.multiply(inv(head.restQ)).multiply(neck.restQ).normalize(),Y,0),.35));kit.set(head,h);kit.read();}
 return {
  leave(){leaveSword();leaveSheath();leaveBelt();},
  rest(){this.leave();hold=armed=bare=belt.w=0;if(stage)stage.saddle.position.subtractInPlace(added);added.setAll(0);kept.setAll(0);w=wf=0;moving=wasMoving=false;since=still=9;vis=null;vel.setAll(0);acc.setAll(0);form=fast=0;for(const a of arms)a.r=0;tilt.set(0);bank.set(0);rise.set(0);drop.set(0);gap.set(0);for(const f of feet){f.held=false;f.step=null;f.off.setAll(0);f.up=0;f.on=0;f.p1=null;f.mem={};f.spun=0;f.down=0;f.dq=Quaternion.Identity();f.fresh=true;}for(const a of arms){a.mem=[{},{},{},{},{},{}];a.w=a.f=0;a.out.set(0);}},
  state:{feet,arms,RUN,FORM,w:()=>[form,hold,armed,...arms.map(a=>a.r??0),phase],phase:()=>phase,get vis(){return vis;}},
  update(dt,s){s.belt=null;
   stage??=find()??false;if(!stage||!(dt>0))return;const {actor,saddle,root,from}=stage;step=dt;
   const plain=!s.airborne&&!s.ring&&s.rollT==null&&s.attackT==null&&(s.landed??9)>.25,going=plain&&(s.state==='run'||s.back&&s.moving),stands=plain&&!going&&s.state==='idle';
   if(going!==moving){moving=going;if(going){since=0;fromStand=Math.hypot(vel.x,vel.z)<1;}else{still=0;brake=Math.hypot(vel.x,vel.z)>2.2&&stands?clamp(Math.hypot(vel.x,vel.z)/5,0,1):0;}}else{since+=dt;still+=dt;}
   w+=((going?1:0)-w)*(1-Math.exp(-dt*(going?15:11)));if(w<1e-3&&!going)w=0;const settle=stands&&still<1.1,fresh=wf===0&&(going||settle);if(fresh){wf=1;for(const f of feet)f.dq=null;}if(going||settle){wf+=(1-wf)*(1-Math.exp(-dt*22));leave=wf;gone=0;}else if(wf>0){gone+=dt/(plain?.3:.13);wf=gone>=1?0:leave*(1-ease(gone));}
   // ---- the body after its place
   const A=actor.position;if(!vis||Math.hypot(A.x-vis.x,A.z-vis.z)>1.2){vis=A.clone();vel.setAll(0);kept.setAll(0);}
   k+=((!plain?60:stands&&brake>0?RUN.stop:RUN.follow)-k)*(1-Math.exp(-dt*(plain?30:12)));{const x=vis.x-A.x,z=vis.z-A.z,e=Math.exp(-k*dt),mx=(vel.x+k*x)*dt,mz=(vel.z+k*z)*dt,vx=(vel.x-k*mx)*e,vz=(vel.z-k*mz)*e;acc.copyFromFloats((vx-vel.x)/dt,0,(vz-vel.z)/dt);vel.copyFromFloats(vx,0,vz);vis.x=A.x+(x+mx)*e;vis.z=A.z+(z+mz)*e;}
   if(w===0&&wf===0&&Math.hypot(vis.x-A.x,vis.z-A.z)<.002&&kept.lengthSquared()<1e-7&&Math.abs(tilt.x)+Math.abs(bank.x)<1e-3){vis.copyFrom(A);added.setAll(0);for(const a of arms)a.row.forEach((j,n)=>{for(const m of [a.mem[n],a.mem[n+3]]){m.q=m.out=j.node.rotationQuaternion.clone();m.fix=m.go=null;m.v=0;}});return;}
   const yaw=s.yaw,cy=Math.cos(yaw),sy=Math.sin(yaw);
   smoothArms(0,going&&since<.5);
   // ---- running (not walking, not backwards): her own trunk and arms
   const runs=going&&!s.strolls&&!s.back;form+=((runs?1:0)-form)*(1-Math.exp(-dt*(runs?11:plain?10:24)));if(form<.002&&!runs)form=0;fast+=((s.sprinting&&runs?1:0)-fast)*(1-Math.exp(-dt*5));if(runs)strideOf(dt);const own_=ease(form);trunk(own_);
   for(const a of arms)a.r=(a.r??0)+((runs&&(!s.holds?.[a.i]||a.i&&!s.inSheath&&!s.drawing)?1:0)-(a.r??0))*(1-Math.exp(-dt*(runs?11:plain?9:20)));sheathWay(s,dt,runs);armsOf(s,dt);
   // ---- walking and backwards: arms as the old one's, joint for joint (read only foot/arm chains from `from`, never all 65 bones)
   readPoseRotations(from,stage.footChain);
   const needFromArms=(going&&!runs&&!s.strolls)||arms[0].w>=.002||arms[1].w>=.002;
   if(needFromArms)readPoseRotations(from,stage.armChain);
   for(const a of arms){a.w+=((going&&!runs&&!s.strolls&&!s.holds?.[a.i]?1:0)-a.w)*(1-Math.exp(-dt*(going?10.5:9)));if(a.w<.002){a.w=0;continue;}const e=ease(a.w);const out=a.i?Quaternion.Identity():Quaternion.RotationAxis(Z,RUN.clear);a.row.forEach((j,n)=>{if(!j.carry)return;kit.set(j,slerp(j.q,out.multiply(a.from[n].q).multiply(j.carry).normalize(),e));});kit.read();}
   // ---- a free arm keeps clear of the skirt, its hand in line with the forearm
   for(const a of arms){const free=going&&!runs&&!s.holds?.[a.i]&&!(s.strolls&&a.i===0);a.f+=((free?1:0)-a.f)*(1-Math.exp(-dt*(going?16:10)));if(a.f<.002){a.f=0;a.out.set(0);continue;}const [A,F,H]=a.row,o=a.i?-1:1,hp=J('Hips').p,mid=s.strolls?.035:-.02;
    {const f=H.p.subtract(F.p).normalize(),h=a.tip.p.subtract(H.p).normalize(),d=Math.acos(clamp(Vector3.Dot(f,h),-1,1)),over=d-RUN.wrist*(1-Math.exp(-d/RUN.wrist));if(over>1e-3){const x=Vector3.Cross(h,f);if(x.lengthSquared()>1e-8){kit.set(H,turnQ(H.q,x.normalize(),over*ease(a.f)));kit.read();}}}
    // thumb up rather than palm down, as a hand is carried in a run
    {const f=H.p.subtract(F.p).normalize(),t=a.index.p.subtract(a.pinky.p),u=Y.subtract(f.scale(f.y));t.subtractInPlace(f.scale(Vector3.Dot(t,f)));if(u.lengthSquared()>.05&&t.lengthSquared()>1e-6){u.normalize();t.normalize();const g=Math.atan2(Vector3.Dot(Vector3.Cross(t,u),f),Vector3.Dot(t,u)),by=(a.i?1:.3)*RUN.roll*Math.tanh(g*.75/RUN.roll)*(1-smooth(110*D,170*D,Math.abs(g)));a.turn=(a.turn??0)+(by-(a.turn??0))*(1-Math.exp(-dt*18));kit.set(H,turnQ(H.q,f,a.turn*ease(a.f)));kit.read();}}
    let ask=-1;const k=a.tip.p.subtract(H.p),end=H.p.add(k.scale(1.7));for(const p of [Vector3.Lerp(F.p,H.p,.55),H.p,H.p.add(k),end]){const y=p.y-hp.y,rx=y>.05?.155:y>-.05?mix(.215,.155,(y+.05)/.1):Math.min(.24,.215+(-.05-y)*.17),z=(p.z-hp.z-mid)/.225;if(y>.12||y<-.34||Math.abs(z)>1.1)continue;const wide=(rx+(s.strolls?.072:RUN.hand))*Math.sqrt(Math.max(0,1-z*z))+o*.02,miss=wide-o*(p.x-hp.x);ask=Math.max(ask,miss/Math.max(.15,A.p.y-p.y));}
    const soft=.04,by=a.out.to(clamp(ask>-.9?soft*Math.log(1+Math.exp(ask/soft)):0,0,34*D),dt)*ease(a.f);if(by>1e-4){kit.set(A,turnQ(A.q,Z,o*by));kit.read();}}
   smoothArms(1,!going&&still<.5);
   // ---- trunk
   {const ahead=acc.x*sy+acc.z*cy,left=acc.x*cy-acc.z*sy,held=(v,[g,most])=>most*Math.tanh(v*g/most),on=plain?1:0,L=tilt.to(held(ahead,RUN.lean)*on*(ahead<0&&!s.back?RUN.back:1)*(s.strolls?.3:1),dt),B=bank.to(held(left,RUN.bank)*on,dt);
    const l=J('LeftArm').p,r=J('RightArm').p,c=Math.atan2(-(l.z-r.z),l.x-r.x),more=(c-RUN.rest)*RUN.chest*w*(s.back||s.strolls?.0:1)*(1-own_);turnTrunk(clamp(more,-14*D,14*D),L,B);}
   // ---- feet as they would be
   const high=(mix(FORM.hips[0][0],FORM.hips[1][0],fast)+mix(FORM.hips[0][1],FORM.hips[1][1],fast)*wave(2*(phase-.04))-J('Hips').p.y)*own_;
   if(own_>.002){const m=(feet[0].u.p.x+feet[1].u.p.x)/2;hub=hubOn?hub+(m-hub)*(1-Math.exp(-dt*2.2)):m;hubOn=true;}else hubOn=false;
   for(const f of feet){f.p0=f.c.p.clone();if(own_>.002){const x=phase-(f.i?.5:0),k=Math.max(0,Math.cos(2*Math.PI*wrap01(x-.01)*1.12))**2*(Math.abs(wrap01(x-.01))<.24?1:0),d=FORM.drive;f.p0.x=mix(f.p0.x,hub+f.out*mix(FORM.track[0],FORM.track[1],smooth(.02,.17,f.p0.y-f.c.restP.y)),own_);const r=hump(x,.127,.146),g=hump(x,.217,.117);f.p0.z+=(FORM.reach[0]*r+FORM.land[2]*hump(x,.225,.12))*own_;f.p0.y+=(FORM.reach[1]*r+FORM.land[1]*hump(x,.24,.10))*own_;f.p0.z-=FORM.trail*hump(x,.47,.13)*own_;f.tip_=FORM.land[0]*g*own_;f.p0.z+=mix(d[0][0],d[1][0],fast)*k*own_;f.p0.y+=mix(d[0][1],d[1][1],fast)*k*own_;}const raw=f.from.q.multiply(f.c.carry).normalize(),off=2*Math.acos(clamp(Math.abs(Quaternion.Dot(raw,f.c.q)),0,1));f.q.copyFrom(off<.6*D?raw.multiply(f.flat).normalize():f.c.q);f.down=(f.down??0)+((going&&!s.strolls?(s.back?RUN.sole[1]:RUN.sole[0]):0)-(f.down??0))*(1-Math.exp(-dt*(since<.5?16:12)));f.q.copyFrom(turnQ(f.q,across(f,f.q),f.down+(own_>.002?f.tip_??0:0)));
    // in the run it swings about the ankle's own axis and no other: never rolled on its edge, never turned in
    if(own_>.002){const v=along(f,f.q);f.q.copyFrom(slerp(f.q,Quaternion.RotationAxis(Y,f.out*FORM.toe).multiply(Quaternion.RotationAxis(X,Math.atan2(-v.y,v.z))).multiply(f.c.restQ).normalize(),own_));}
    // (the clips under her go over with a jerk of the foot now and then: what jumps goes off softly)
    f.q.copyFrom(calm(f.mem,f.q.clone(),Math.min(since,still)<.5,15*D,13,dt));f.pole=f.k.p.subtract(f.u.p.add(f.c.p).scaleInPlace(.5));if(!f.dq){f.dq=f.c.q.multiply(inv(f.q)).normalize();f.last=null;f.off.setAll(0);f.on=0;}f.raw=sole(f,f.q,1);const l=f.p0.y+f.raw.low+high;
    // how fast this foot goes over the ground: in the slow walk's clip that, and not its height, tells which foot stands
    f.over=f.p1?Math.hypot((f.p0.x-f.p1.x)/dt+(vel.x*cy-vel.z*sy)/root.scaling.x,(f.p0.z-f.p1.z)/dt+(vel.x*sy+vel.z*cy)/root.scaling.x):0;f.p1=f.p0;f.low=l;f.stands=!!s.strolls&&going&&l<.075&&f.over<Math.hypot(vel.x,vel.z)*(f.held?.85:.6)+.15;}
   // the hips rise by a part of what the soles would sink
   {const sink=Math.max(0,...feet.map(f=>{const v=f.lowWas===undefined?0:Math.min(0,(f.low-f.lowWas)/dt);f.lowWas=f.low;return clamp(-f.low-v*.045,0,.04);})),e=rise.to(sink*RUN.lift*wf,dt)-gap.to(s.strolls&&going?Math.max(0,...feet.map(f=>f.stands?f.low:-1))+RUN.bob*Math.max(0,J('Hips').p.y-gap.x*.5-.88):0,dt)*wf-drop.to(going?(since<.15&&fromStand?RUN.sink[0]*(s.strolls?.3:1):0):brake>0&&still<.30?RUN.sink[1]*brake*smooth(0,.08,still):0,dt),sc=root.scaling.x,up=e*(1-own_)+high,wx=vis.x-A.x,wz=vis.z-A.z,now=V(wx*cy-wz*sy+FORM.sway*wave(phase-.30)*own_*sc,up*sc,wx*sy+wz*cy),d=now.subtract(kept),g=actor.scaling.x;
    root.position.addInPlaceFromFloats(d.x*cy+d.z*sy,d.y,-d.x*sy+d.z*cy);saddle.position.addInPlaceFromFloats(now.x/g,now.y/g,now.z/g);added.copyFromFloats(now.x/g,now.y/g,now.z/g);kept.copyFrom(now);}
   // ---- feet
   if(wf>0){
    const free=!going&&!stands&&s.attackT==null;// broken off by a jump, a roll, a guard: a foot in the air stays there for whoever takes over (cut.js wants both on the ground)
    const lift=(root.position.y-rig.body.ground)/root.scaling.x;// the ground in her own space is at -lift
    // to a stand: which foot brakes, where both will be
    if(stands&&still===0&&wasMoving){const speed=Math.hypot(vel.x,vel.z);if(speed>1){const way=V(vel.x/speed,0,vel.z/speed),along=f=>{const p=world(f.p0.clone());return p.x*way.x+p.z*way.z;},air=feet.map(f=>!f.held),first=air[0]!==air[1]?(air[0]?0:1):along(feet[0])>along(feet[1])?0:1,much=clamp(speed/5,.3,1);feet[first].plan=[{wait:0,takes:RUN.steps[0],ahead:RUN.brake*much,way,heel:1},{wait:.12,takes:RUN.steps[2],ahead:0,way}];feet[1-first].plan=[{wait:RUN.steps[0]*.75,takes:RUN.steps[1],ahead:0,way}];for(const f of feet)f.step=null;}else for(const f of feet)f.plan=[{wait:f.i*.1,takes:.2,ahead:0,way:V()}];}
    if(going)for(const f of feet){f.plan=null;if(f.step){f.step=null;}}
    for(const f of feet){
     const R=f.raw,refLocal=V(),pt=()=>(f.point?f.mid:f.back).applyRotationQuaternion(f.now??f.q).addInPlace(f.p0),want=world(f.p0.clone());let q=f.q,yoff=0;f.since+=dt;
     if(going){
      const lowW=s.strolls?(f.stands?0:Math.max(.03,f.low)):f.low,contact=lowW<.012&&R.level>.6;
      // a standing foot and its knee look the same way, a little out
      if(R.level>.5){const near=1-smooth(.03,.12,lowW),by=wrap(f.out*mix(RUN.toes,FORM.toe,own_)-R.yaw)*near*(s.back?.4:1);f.turnOut=(f.turnOut??0)+(by-(f.turnOut??0))*(1-Math.exp(-dt*25));}else f.turnOut=(f.turnOut??0)*Math.exp(-dt*12);q=turnQ(q,Y,f.turnOut);
      // held, the foot does not turn with her; let go, what is left of that turn goes off in the air
      f.pivot=f.held?clamp(wrap(f.yaw-yaw),-32*D,32*D):(f.pivot??0)*Math.exp(-dt*14);
      // the leg at its end: the heel comes up over the ball of the foot, which stays (a push, not a drag)
      if(f.held){const G=RUN.reach*(Vector3.Distance(f.u.p,f.k.p)+Vector3.Distance(f.k.p,f.c.p)),h=heading(f,q),side=V(Math.cos(h.yaw),0,-Math.sin(h.yaw)),b=own(V(f.spot.x,root.position.y,f.spot.z));if(!f.anchor){const m=f.mid.subtract(f.back).applyRotationQuaternion(turnQ(q,Y,f.pivot));b.x+=m.x;b.z+=m.z;}b.y=-lift;
       const at=a=>Vector3.Distance(f.u.p,b.subtract(f.mid.applyRotationQuaternion(turnQ(turnQ(q,Y,f.pivot),side,a))));const hi0=clamp(Math.min(58*D-h.pitch,Math.PI/2+RUN.ankle-ankle(f,turnQ(q,Y,f.pivot),f.k.p.subtract(f.c.p).normalize())),0,1);const past=f.u.p.z>b.z+.03;f.front=!past;let a=0;if(past&&at(0)>G){let lo=0,hi=s.back?0:hi0;for(let n=0;n<7;n++){const m=(lo+hi)/2;if(at(m)>G)lo=m;else hi=m;}a=hi;}if(!s.back&&!s.strolls&&past)a=Math.max(a,Math.min(24*D,hi0)*smooth(.93*G/RUN.reach,G,at(0)));a=Math.max(a,f.fold??0);f.heel=(f.heel??0)+(a-(f.heel??0))*(1-Math.exp(-dt*(since<.3?60:40)));}else{f.fold=(f.fold??0)*Math.exp(-dt*16);f.heel=(f.heel??0)*Math.exp(-dt*16);}
      q=turnQ(q,Y,f.pivot);if(f.heel>1e-3){q=turnQ(q,across(f,q),f.heel);}q=soft(f,q,dt,R);f.now=q;f.ready=true;
      f.point=f.heel>4*D?1:R.which;const spotOf=n=>world((n?f.mid:f.back).applyRotationQuaternion(q).addInPlace(f.p0)),ref=spotOf(f.point),most=since<.32?RUN.push:RUN.off;
      if(f.held){const o=spotOf(f.anchor),far=Math.hypot(f.spot.x-o.x,f.spot.z-o.z),turned=Math.abs(wrap(f.yaw-yaw));if(!(lowW<.022||since<.2&&f.first)||f.first&&fromStand&&!s.back&&!s.strolls&&f.i===0&&since>.04||far>most||turned>32*D||f.long>(f.heel>0||f.front?1.03:1.004)){if(f.first&&fromStand&&!s.back&&!s.strolls&&f.i===0&&since<.1){const a=own(f.at.clone());f.kick={t:0,x:a.x,z:a.z};}f.held=false;f.since=0;f.first=false;}else if(f.point!==f.anchor){f.spot.addInPlaceFromFloats(ref.x-o.x,0,ref.z-o.z);f.anchor=f.point;}}
      else if(contact&&!f.kick&&f.since>.06&&(f.fresh!==true)){f.held=true;f.anchor=f.point;f.spot.copyFromFloats(ref.x+f.off.x,0,ref.z+f.off.z);f.yaw=yaw+(f.pivot??0);}
      if(f.held)f.off.copyFromFloats(f.spot.x-ref.x,0,f.spot.z-ref.z);else f.off.scaleInPlace(Math.exp(-dt*(s.back?9:13)));
      // the first step out of a stand: this knee is driven up and ahead while the other leg pushes
      if(f.kick){const K=f.kick;K.t+=dt/RUN.first[0];if(K.t>=1||f.held)f.kick=null;else{const e=ease(K.t),q0=root.rotationQuaternion,d=V(mix(K.x,f.out*.05,e)-f.p0.x,0,mix(K.z,RUN.first[1],e)-f.p0.z).applyRotationQuaternion(q0).scaleInPlace(root.scaling.x),b=smooth(.75,1,K.t);f.off.x=mix(d.x,f.off.x,b);f.off.z=mix(d.z,f.off.z,b);}}
      // through the air, not along the grass
      {const pace=Math.hypot(vel.x,vel.z),o=Math.hypot(f.off.x,f.off.z);f.air=(f.air??0)+((f.held?0:Math.max(smooth(1.15*pace+.4,1.6*pace+1,f.over)*(s.strolls||s.back?.022:.05),.035*smooth(.02,.09,o),.03*smooth(5*D,24*D,Math.abs(f.pivot)),f.kick?RUN.first[2]*Math.sin(Math.PI*Math.min(1,f.kick.t*1.15)):0))-(f.air??0))*(1-Math.exp(-dt*(since<.4?45:24)));}
      f.on+=((f.held?1:0)-f.on)*(1-Math.exp(-dt*30));
     }else{
      // ---- to a stand
      const goal=f.p0.clone(),end=world(goal);{const e=kept;end.x-=e.x*cy+e.z*sy;end.z-=-e.x*sy+e.z*cy;}
      let st=f.step;if(!st&&f.plan?.length&&(f.plan[0].wait-=dt)<=0){const p=f.plan.shift(),from=f.at?.clone()??want.clone();st=f.step={...p,t:0,from,y0:f.yAt??0};f.held=false;}
      if(!f.pin&&f.at)f.pin=f.at.clone();
      if(st){st.t=Math.min(1,st.t+dt/st.takes);const e=ease(st.t),to=V(end.x+st.way.x*st.ahead,0,end.z+st.way.z*st.ahead),x=mix(st.from.x,to.x,e),z=mix(st.from.z,to.z,e);f.off.copyFromFloats(x-want.x,0,z-want.z);const d=Math.hypot(to.x-st.from.x,to.z-st.from.z);yoff=(1-e)*(st.y0-0)+Math.sin(Math.PI*Math.min(1,st.t))*Math.min(RUN.up,.02+d*.12);if(st.heel)q=turnQ(q,X,-14*D*smooth(.35,.85,st.t)*(1-smooth(.93,1,st.t)*.5));f.on=st.t>=1?1:0;if(st.t>=1){f.step=null;f.pin=V(x,0,z);f.rock=st.heel?7*D:0;}}
      else if(f.plan?.length){const p=f.pin??want;f.off.copyFromFloats(p.x-want.x,0,p.z-want.z);if(f.rock){f.rock*=Math.exp(-dt*22);q=turnQ(q,X,-f.rock);}yoff=f.yAt?f.yAt*Math.exp(-dt*20):0;f.on=1;}
      else{f.off.scaleInPlace(Math.exp(-dt*7));f.on*=Math.exp(-dt*8);}
     }
     if(!f.ready)q=soft(f,q,dt,R);f.ready=false;f.now=null;
     const S=sole(f,q,Math.max(f.on,going?1-smooth(.0,.05,f.low):0));f.last=q.clone();
     // height: a standing sole on the ground, a moving one never under it
     const at=want.add(f.off),p=own(at.clone());p.y=f.p0.y;const low=p.y+S.low+lift,need=f.on*-low;if(going&&!f.held||free)f.res=(f.res??0)*Math.exp(-dt*(f.res<0?70:22));let y=going?f.held?mix(Math.max(f.res??0,-low-.007),-low,f.on):let_go(f.res??0,Math.max(0,(f.air??0)-low),-low):free?Math.max(f.res??0,-low):Math.max(-low+yoff,-low);if(f.held||!going&&!free)f.res=y;f.up=y;p.y+=mix(0,y,wf);p.x=mix(f.p0.x,p.x,wf);p.z=mix(f.p0.z,p.z,wf);
     // the leg to it, the knee over the toes
     const ax=p.subtract(f.u.p).normalize(),flat=v=>v.subtract(ax.scale(Vector3.Dot(v,ax))),kn=mix(RUN.knees,FORM.knee,own_),F0=flat(V(f.out*Math.sin(kn),0,Math.cos(kn))).normalize(),r0=flat(f.pole),size=r0.length();
     let by=0;if(size>1e-4){r0.scaleInPlace(1/size);by=Math.atan2(Vector3.Dot(Vector3.Cross(F0,r0),ax),Vector3.Dot(F0,r0))*smooth(.004,.03,size);}by=mix(by,10*D*Math.tanh(by/(10*D)),going?wf:wf*.7)*(1-.8*own_);const pole=F0.applyRotationQuaternion(Quaternion.RotationAxis(ax,by));
     f.long=Vector3.Distance(f.u.p,p)/(Vector3.Distance(f.u.p,f.k.p)+Vector3.Distance(f.k.p,f.c.p));kit.reach(f.limb,p,{pole,keep:true});if(own_>.002)plumb(f,pole,own_*wf);
     // no ankle past its way
     {const sh=f.k.p.subtract(f.c.p).normalize(),a=ankle(f,q,sh),soft=x=>.05*Math.log(1+Math.exp(clamp(x/.05,-30,30))),more=soft(a-Math.PI/2-RUN.ankle),less=soft(RUN.folds-a);f.bent=a;
      if(f.held)f.fold=clamp((f.fold??0)+(RUN.folds+4*D-a)*.45,0,45*D);const by=(less-more)*(1-f.on)*wf;if(Math.abs(by)>1e-4)q=turnQ(q,across(f,q),by);}
     kit.set(f.c,q);kit.set(f.t,slerp(f.c.q.multiply(f.rel).normalize(),S.toe,wf));f.at=world(f.c.p.clone());f.yAt=Math.max(0,f.c.p.y+S.low+lift);f.fresh=false;}
    kit.read();
   }else for(const f of feet){f.last=null;f.held=false;f.step=null;f.plan=null;f.pin=null;f.at=null;f.on=0;f.off.setAll(0);f.dq=Quaternion.Identity();}
   if(going)for(const f of feet)f.pin=null;
   if(going&&since===0)for(const f of feet){f.first=f.held=fromStand;f.anchor=f.point;const r=(f.point?f.mid:f.back).applyRotationQuaternion(f.last??f.q).addInPlace(f.p0).addInPlace(own(world(V()).add(f.off)));f.spot.copyFrom(world(r));f.yaw=yaw;f.pivot=0;f.air=0;f.kick=null;f.heel=f.fold=0;}
   wasMoving=going;
   turnBelt();s.belt=swivel.on?swivel:null;/* (roll.js has to know) */turnSheath();if(bare>0)showSword(arms[1],bare);
  }};
}
