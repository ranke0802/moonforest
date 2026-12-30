// (copied from the comparison page by sync.sh: do not change here)
// Her shoulders as shoulders: where an arm goes, collar bone and shoulder blade go with it (scapula.js), hand and elbow staying where they were. The old Rika wears steel there and never needed it.
// Runs on the finished pose, before the arm limits; `helpers()` after them: the half joints in the shoulders' and elbows' skin take half of each bend. `leave()` before the next pose is laid on
// her: the collar bone's inner end goes back to its own place (it comes nearer to the neck while an arm is up).
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {readPose} from '../../../../v03/party/party-rig.js';
import {BLADE,createBlade} from './scapula.js';
import {createShoulderSkin} from './shoulder-skin.js';
const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const GIRDLE=Object.freeze({...BLADE,round:22});const BENT=Math.cos(142*D);// (as far as an elbow bends)
// The end of her loose sleeve (joints elbowL and elbowR in the model, elbow-joint.py): it hangs as it likes while the arm is stretched; bent from the first to the second angle it is drawn in to the arm, off the elbow's point, and
// a little up the arm, where the cloth gathers; it follows a quick elbow a moment later (soon: seconds). thin: how thick it stays, inner, up: metres towards the inner side of the bend and up the arm, all where `most` of it hangs on that joint
export const SLEEVE=Object.freeze({bend:[30*D,95*D],thin:.74,inner:.005,up:.008,most:.55,soon:.06});
// How high an upper arm goes in each direction, seen from the chest (degrees; 0 to the side, 90 ahead, past it across, below 0 behind her): behind her it hardly passes the hip's height. An arm
// held up with its elbow behind the ear looks out of joint, and is. The old Rika's guards ask for that under her steel. Then the elbow comes round, hand and shoulder staying: about the line between them.
const REACH=[[-180,45],[-135,40],[-90,58],[-45,75],[-15,102],[10,140],[30,180],[105,180],[115,158],[125,140],[140,116],[160,80],[180,45]];
export const mayRise=az=>{for(let i=1;i<REACH.length;i++)if(az<=REACH[i][0]){const [a,x]=REACH[i-1],[b,y]=REACH[i];return x+(y-x)*(az-a)/(b-a);}return 45;};
export function createGirdle({rig,spec=GIRDLE}){
 const J=n=>rig.joint(n),chest=J('Spine2'),inv=q=>Quaternion.Inverse(q),V3=()=>new Vector3(),Q4=()=>new Quaternion(),unrest=inv(chest.restQ);
 const sides=['Left','Right'].map((s,i)=>{const c=J(s+'Shoulder'),a=J(s+'Arm'),f=J(s+'ForeArm'),h=J(s+'Hand'),out=i?-1:1,o={i,out,c,a,f,h,half:J('half_arm'+(i?'R':'L')),fold:J('half_fore'+(i?'R':'L')),end:J('elbow'+(i?'R':'L')),relA:inv(c.restQ).multiply(a.restQ).normalize(),relF:inv(a.restQ).multiply(f.restQ).normalize(),
   blade:createBlade({chest,collar:c,arm:a,blade:J('scapula'+(i?'R':'L')),trap:J('trap'+(i?'R':'L')),out,spec}),get up(){return o.blade.now.up;},get fwd(){return o.blade.now.fwd;},get turn(){return o.blade.now.turn;},sw:0,vs:0,draw:-1,drawn:-1,share:1,S:V3(),E:V3(),W:V3(),N:V3(),qh:Q4(),qa:Q4(),qf:Q4()};
  // along the upper arm (as the upper arm sees it) and along the forearm (as the forearm does); where the sleeve's end goes to when the arm is bent
  o.alongA=f.offset.clone().normalize();o.alongF=h.offset.clone().normalize();if(o.end)o.goes=new Vector3(-out*SLEEVE.up,.17*SLEEVE.inner,.98*SLEEVE.inner).scaleInPlace(1/SLEEVE.most).applyRotationQuaternion(inv(a.restQ).multiply(o.end.restQ));return o;});
 const a=V3(),b=V3(),c=V3(),d=V3(),e=V3(),g=V3(),q=Q4(),r=Q4(),t=Q4(),u=Q4(),un=Q4();
 const put=(j,up,world)=>{Quaternion.InverseToRef(up,q);q.multiplyToRef(world,j.node.rotationQuaternion);j.node.rotationQuaternion.normalize();j.node.markAsDirty();j.q.copyFrom(world);};
 const lead=(from,to,world)=>{Quaternion.FromUnitVectorsToRef(from,to,t);t.multiplyToRef(world,r);world.copyFrom(r).normalize();};
 const glide=(o,k,v,want,dt)=>{const w=spec.round,x=o[k]-want,m=(o[v]+w*x)*dt,E=Math.exp(-w*dt);o[v]=(o[v]-w*m)*E;o[k]=want+(x+m)*E;};
 // the least turn of the elbow about shoulder-hand that brings the upper arm where an arm can be
 const over=(o,axis,p,s)=>{Quaternion.RotationAxisToRef(axis,s,t);p.rotateByQuaternionToRef(t,g);g.rotateByQuaternionToRef(un,e);const n=e.length();return Math.max(0,Math.acos(clamp(-e.y/n,-1,1))/D-mayRise(Math.atan2(e.z,e.x*o.out)/D));};
 const price=(o,s)=>Math.abs(s)/D+over(o,a,d,s)*4-(o.sw*s>0?12:0);
 function comeRound(o,dt){
  o.W.subtractToRef(o.S,a).normalize();o.E.subtractToRef(o.S,d);let want=0;const now=over(o,a,d,0);
  if(now>0){let best=1e9;for(let i=-32;i<=32;i++){const s=i*5*D,k=price(o,s);if(k<best){best=k;want=s;}}for(let h=2.5*D;h>.4*D;h/=2){const at=want;let k=price(o,at-h);if(k<best){best=k;want=at-h;}k=price(o,at+h);if(k<best){best=k;want=at+h;}}}
  if(dt>0)glide(o,'sw','vs',want,dt);else o.sw=want;o.over=now;if(Math.abs(o.sw)<1e-4)return;
  // all of it turns about that line: upper arm and forearm; the hand stays
  Quaternion.RotationAxisToRef(a,o.sw,t);d.rotateByQuaternionToRef(t,g);o.S.addToRef(g,o.E);t.multiplyToRef(o.qa,r);o.qa.copyFrom(r).normalize();t.multiplyToRef(o.qf,r);o.qf.copyFrom(r).normalize();
 }
 const skin=createShoulderSkin({rig}),G=Q4(),own={round:true};// (off: only for the checks)
 // since when a cut, a thrust or a tap is on: s, what the page says of her now (motions/index.js)
 let ease=1;const blow={t:9,thrust:false},last={guardT:9,strikeT:9,attackT:9,none:true};
 function clock(dt,s){
  // at ease: she stands and does nothing (no word of her: she stands in the comparison)
  {const calm=!s||!s.ring&&!s.moving&&!s.airborne&&!s.drawing&&s.rollT==null&&s.attackT==null&&s.state==='idle'&&!(s.landed<.4);ease+=((calm?1:0)-ease)*(dt>0?1-Math.exp(-dt*(calm?5:12)):1);if(ease<.002)ease=0;}
  blow.t+=dt;if(!s)return;const g=s.ring?s.guardT??9:9,k=s.ring?s.strikeT??9:9,a=s.attackT??9;
  if(s.ring&&!last.none&&g<last.guardT-1e-6){blow.t=g;blow.thrust=false;}if(k<last.strikeT-1e-6){blow.t=k;blow.thrust=true;}if(a<last.attackT-1e-6){blow.t=0;blow.thrust=false;}
  last.guardT=g;last.strikeT=k;last.attackT=a;last.none=!s.ring;
 }
 return {sides,spec,own,skin,rest(){skin?.rest();blow.t=last.guardT=last.strikeT=last.attackT=9;last.none=true;for(const o of sides){o.blade.leave();o.blade.rest();o.sw=o.vs=0;o.draw=o.drawn=-1;}},leave(){sides[0].blade.leave();sides[1].blade.leave();},
  update(dt,s=null){
   clock(dt,s);readPose(rig);chest.q.multiplyToRef(unrest,u);Quaternion.InverseToRef(u,un);
   for(let i=0;i<2;i++){const o=sides[i];
    o.S.copyFrom(o.a.p);o.E.copyFrom(o.f.p);o.W.copyFrom(o.h.p);o.qh.copyFrom(o.h.q);o.qa.copyFrom(o.a.q);o.qf.copyFrom(o.f.q);
    if(own.round)comeRound(o,dt);
    // the upper arm and the hand seen from the chest: x outwards, y up, z ahead (the bind pose stands so)
    const La=Vector3.Distance(o.S,o.E),Lf=Vector3.Distance(o.E,o.W);o.E.subtractToRef(o.S,a);a.scaleInPlace(1/La).rotateByQuaternionToRef(un,b);b.x*=o.out;o.W.subtractToRef(chest.p,a);a.rotateByQuaternionToRef(un,c);c.x*=o.out;
    o.blade.update(b,c,La+Lf,Math.sqrt(La*La+Lf*Lf+2*La*Lf*BENT),dt,blow,ease).write();
    // (what stands under the chest's joint is read again: the collar bone's turn, the socket's place)
    chest.q.multiplyToRef(o.c.node.rotationQuaternion,o.c.q);a.copyFrom(o.blade.S);a.x*=o.out;a.rotateByQuaternionToRef(u,o.N);o.N.addInPlace(chest.p);const S=o.N;
    // two bones to the same hand, the elbow on the side it was
    o.W.subtractToRef(S,a);let far=a.length();a.scaleInPlace(1/far);far=clamp(far,Math.abs(La-Lf)*1.02+.001,(La+Lf)*.9995);
    o.E.subtractToRef(S,b);b.subtractInPlace(c.copyFrom(a).scaleInPlace(Vector3.Dot(b,a)));if(b.lengthSquared()<1e-7){b.copyFromFloats(0,-1,0);b.subtractInPlace(c.copyFrom(a).scaleInPlace(Vector3.Dot(b,a)));}b.normalize();
    const cos=clamp((La*La+far*far-Lf*Lf)/(2*La*far),-1,1),sin=Math.sqrt(1-cos*cos);c.copyFrom(a).scaleInPlace(cos).addInPlace(b.scaleInPlace(sin)).normalize();
    o.E.subtractToRef(o.S,d).normalize();o.W.subtractToRef(o.E,e).normalize();lead(d,c,o.qa);S.addToRef(g.copyFrom(c).scaleInPlace(La),d);S.addToRef(g.copyFrom(a).scaleInPlace(far),g);g.subtractInPlace(d).normalize();lead(e,g,o.qf);
    put(o.a,o.c.q,o.qa);put(o.f,o.qa,o.qf);put(o.h,o.qf,o.qh);
   }
  },
  // the cloth over the shoulder (shoulder-skin.js; without its joints: at the shoulder half of the whole turn), at the elbow half of the bend
  // (called again in the same picture, without a time, after a hand has been moved)
  helpers(dt=null){for(let i=0;i<2;i++){const o=sides[i];
   if(skin){chest.restQ.multiplyToRef(o.c.node.rotationQuaternion,G);skin.update(i,o.blade.S,G,dt);}
   else if(o.half){Quaternion.SlerpToRef(o.relA,o.a.node.rotationQuaternion,.5,q);o.half.node.rotationQuaternion.copyFrom(q);o.half.node.markAsDirty();}
   if(o.fold){Quaternion.SlerpToRef(o.relF,o.f.node.rotationQuaternion,.5,q);o.fold.node.rotationQuaternion.copyFrom(q);o.fold.node.markAsDirty();}
   if(o.end){o.alongF.rotateByQuaternionToRef(o.f.node.rotationQuaternion,a);const [from,to]=SLEEVE.bend,t=clamp((Math.acos(clamp(Vector3.Dot(a,o.alongA),-1,1))-from)/(to-from),0,1);
    if(dt!=null){o.drawn=o.draw;o.share=dt>0?1-Math.exp(-dt/SLEEVE.soon):1;}const k=o.draw=o.drawn<0?t*t*(3-2*t):o.drawn+(t*t*(3-2*t)-o.drawn)*o.share,s=1-k*(1-SLEEVE.thin)/SLEEVE.most,n=o.end.node;
    n.position.copyFrom(o.end.offset);a.copyFrom(o.goes).scaleInPlace(k);n.position.addInPlace(a);n.scaling.copyFromFloats(1,s,s);n.markAsDirty();}}},
 };
}
