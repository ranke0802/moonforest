// (copied from the comparison page by sync.sh: do not change here)
// A shoulder as a body has it: collar bone, shoulder blade and the arm's socket are one chain. The collar bone turns about its inner end and carries the socket; the blade carries it too, from
// behind, and lies on the ribs: it goes round them as the shoulder goes ahead or back, and turns upwards as the arm rises, one part for two of the arm. Told by where the arm goes, a little before it
// gets there, and settling softly after it. girdle.js calls it and lays the arm to the same hand again.
// All in the chest's own frame, metres of her bind pose, mirrored for the right side: x outwards, y up, z ahead; origin: the chest joint. No allocation after createBlade().
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
const X=Object.freeze(new Vector3(1,0,0)),Y=Object.freeze(new Vector3(0,1,0)),Z=Object.freeze(new Vector3(0,0,1)),D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const BLADE=Object.freeze({
 // the ribs under the blades: the middle of the egg and its half sizes
 ribs:{at:[0,.060,.018],r:[.126,.170,.096],round:36*D},// (round: so far a blade turns with them, at most)
 free:30*D,             // so far an arm rises alone
 turn:.40,turnMost:58*D,// then the blade turns upwards with it, by this share
 // the collar bone: how low it lies while an arm hangs or rests at the hip, how far it goes up with the arm: the shoulder rises 1 cm with the arm at 60 degrees, 2 at 90, 3.5 at 120, 5 straight up
 // (all of the arm's rise in the collar bone was a shrug to the ears, and the neck beside it a pit)
 low:1*D,hangs:[40*D,64*D],from:36*D,rise:.19,riseMost:27*D,
 lies:.40,              // how much less it rises while an arm goes out with its hand down
 after:[.985,16*D],     // a hand farther away than this share of the arm: the shoulder goes after it, so far at most
 ahead:18*D,side:-6*D,across:18*D,behind:22*D,most:24*D,least:-17*D,end:25*D,back:-19*D,// ahead and back: for an arm that points ahead, to the side, over to the other side, behind her
 rests:[8*D,9*D],ease:[10*D,0],// a low arm: where the shoulder rests, and how far it goes along with the arm's swing; at ease: ahead, up (she stands with a hand at the hip: not drawn back by it)
 stretch:9*D,           // more for a hand as far away as the arm is long
 roll:.55,              // the collar bone turns back about itself, by a share of the blade's turn
 tilt:-.12,             // the blade's lower end comes out a little under the cloth as it turns upwards
 tops:[-8*D,35*D],         // the collar bone goes no farther down and up than this, softly before it (an arm that would need more is short: she turns her chest, stance.js)
 inward:.022,           // the whole shoulder comes nearer to the neck, arm up (m)
 stand:.006,out:.009,   // drawn back it stands off the ribs a little: the hollow between the two; turned upwards it fills the cloth over it (m)
 swell:.010,            // the upper trapezius between neck and shoulder: how much it swells as the blade turns (m)
 lead:.060,soon:.030,spring:24,ask:[7*D,4*D,5*D],// told so much ahead of the arm (s), its speed evened over (s), how fast it follows (1/s), the most it is told ahead (blade, collar bone up, ahead)
 // a cut, a thrust: the blade sets out before the arm, back and down (s, and how much: turn, up, ahead), goes ahead through the blow and settles after it
 wind:[.115,[-3*D,-2.5*D,-8*D]],drive:[.075,.34,[2*D,0,6*D]],push:[.060,.40,[2*D,0,12*D]]});
// a value that never passes its ends: straight to seven tenths of the way, then softly
const ends=(v,lo,hi)=>{const m=v>0?hi:-lo,s=v>0?1:-1,a=Math.abs(v),k=.7*m;return a<=k?v:s*(k+(m-k)*(1-Math.exp(-(a-k)/(m-k))));};
const bump=x=>x<=0||x>=1?0:Math.sin(Math.PI*x)**2;
const mirror=(q,g)=>{if(g<0){q.y=-q.y;q.z=-q.z;}return q;};
export function createBlade({chest,collar,arm,blade,trap=null,out,spec=BLADE}){
 const g=out,from=j=>new Vector3((j.restP.x-chest.restP.x)*g,j.restP.y-chest.restP.y,j.restP.z-chest.restP.z),V=()=>new Vector3(),Q=()=>new Quaternion();
 const C0=from(collar),S0=from(arm),B0=blade?from(blade):new Vector3(.076,.052,-.063),T0=trap?from(trap):null,none=Quaternion.Identity(),bone=S0.subtract(C0),part=S0.subtract(B0),along=bone.normalizeToNew(),back=Quaternion.Inverse(chest.restQ);
 const M=new Vector3(...spec.ribs.at),R=new Vector3(...spec.ribs.r),grade=(p,o)=>o.copyFromFloats((p.x-M.x)/(R.x*R.x),(p.y-M.y)/(R.y*R.y),(p.z-M.z)/(R.z*R.z)).normalize(),level=p=>Math.hypot((p.x-M.x)/R.x,(p.y-M.y)/R.y,(p.z-M.z)/R.z),L0=level(B0),n0=grade(B0,V());
 const S=S0.clone(),B=B0.clone(),qc=Q(),qb=Q(),n=V(),a=V(),b=V(),c=V(),q=Q(),t=Q(),r=Q();
 // three values that glide: the blade's turn, the collar bone up, and ahead
 const keys=['turn','up','fwd'],st={turn:0,up:0,fwd:0},vel={turn:0,up:0,fwd:0},was={turn:0,up:0,fwd:0},rate={turn:0,up:0,fwd:0},want={turn:0,up:0,fwd:0};let fresh=true;const add=[0,0,0],now={turn:0,up:0,fwd:0};
 // the collar bone: back about itself, up, round; and the socket at its end
 function reach(up,f,turn){
  Quaternion.RotationAxisToRef(along,-turn*spec.roll,q);Quaternion.RotationAxisToRef(Z,up,t);t.multiplyToRef(q,r);Quaternion.RotationAxisToRef(Y,-f,t);t.multiplyToRef(r,qc);
  bone.rotateByQuaternionToRef(qc,S);S.addInPlace(C0);S.x-=spec.inward*smooth(18*D,52*D,turn);
 }
 // d: the way of the upper arm; hand: the hand's place in the chest; long, least: the arm stretched, and bent as far as it goes
 function ask(d,hand,long,least,ease){
  const rise=Math.acos(clamp(-d.y,-1,1)),over=rise-spec.free,up=over>0?over*over/(over+9*D):0,down=smooth(.05,.24,S.y-hand.y),far=smooth(.86,.99,Vector3.Distance(hand,S)/long);
  want.turn=Math.min(spec.turnMost,up*spec.turn);
  want.up=Math.min(spec.riseMost,Math.max(0,rise-spec.from)*spec.rise)*(1-spec.lies*down*smooth(45*D,75*D,rise))-spec.low*(1-smooth(spec.hangs[0],spec.hangs[1],rise));
  // a low arm leaves the shoulder where it rests, a little ahead, and takes it along by a third of its swing; from half way up its direction leads
  const high=smooth(46*D,80*D,rise),rests=spec.rests[0]+spec.rests[1]*d.z,leads=(d.z>0?spec.ahead:spec.behind)*d.z+spec.side*d.x+spec.across*Math.max(0,-d.x)*smooth(-.1,.5,d.z)+spec.stretch*far*Math.max(0,d.z);let f=rests+(leads-rests)*high;
  // at ease both shoulders are alike
  if(ease>0){const k=ease*(1-smooth(55*D,85*D,rise));f+=(spec.ease[0]-f)*k;want.up+=(spec.ease[1]-want.up)*k;}
  want.fwd=f>0?spec.most*Math.tanh(f/spec.most):spec.least*Math.tanh(f/spec.least);
  // a hand farther away than the arm is long: the shoulder goes after it; one so near that the elbow cannot bend for it: the shoulder gives way
  reach(want.up,want.fwd,want.turn);hand.subtractToRef(S,c);const l=c.length()||1e-6,need=l>long*spec.after[0]?l-long*spec.after[0]:l<least?l-least:0;
  if(need){c.scaleInPlace(1/l);S.subtractToRef(C0,b);const flat=Math.hypot(b.x,b.z)||1,gf=c.z*b.x-c.x*b.z,gu=c.y*flat-(c.x*b.x+c.z*b.z)*b.y/flat,k=need/(gf*gf+gu*gu+1e-4),most=spec.after[1];want.fwd+=most*Math.tanh(k*gf/most);want.up+=most*Math.tanh(k*gu/most);}
 }
 function glide(dt){
  if(!(dt>0)||fresh){for(const k of keys){st[k]=was[k]=want[k];vel[k]=rate[k]=0;}fresh=false;return;}
  const e=1-Math.exp(-dt/spec.soon),w=spec.spring,E=Math.exp(-w*dt);
  for(let i=0;i<3;i++){const k=keys[i],v=(want[k]-was[k])/dt;was[k]=want[k];rate[k]+=(v-rate[k])*e;const most=spec.ask[i],to=want[k]+most*Math.tanh(rate[k]*spec.lead/most),x=st[k]-to,m=(vel[k]+w*x)*dt;vel[k]=(vel[k]-w*m)*E;st[k]=to+(x+m)*E;}
 }
 function lay(){
  const turn=Math.max(0,st.turn+add[0]);const f=st.fwd+add[2];now.turn=turn;now.up=ends(st.up+add[1],...spec.tops);now.fwd=ends(f,spec.back,spec.end);reach(now.up,now.fwd,turn);
  // the blade: turned about the way out of the ribs, where it lies on them, so that it holds the socket
  Quaternion.RotationAxisToRef(X,-turn*spec.tilt,t);
  for(let i=0;i<4;i++){
   grade(B,n);Quaternion.FromUnitVectorsToRef(n0,n,q);const slid=2*Math.acos(clamp(q.w,-1,1));if(slid>.02)Quaternion.SlerpToRef(none,q,spec.ribs.round*Math.tanh(slid/spec.ribs.round)/slid,q);q.multiplyToRef(t,r);Quaternion.RotationAxisToRef(n,-turn,q);q.multiplyToRef(r,qb);
   part.rotateByQuaternionToRef(qb,b);S.subtractToRef(b,c);const k=L0/level(c);B.copyFromFloats(M.x+(c.x-M.x)*k,M.y+(c.y-M.y)*k,M.z+(c.z-M.z)*k);
  }
  S.subtractToRef(B,c);c.normalize();b.normalize();Quaternion.FromUnitVectorsToRef(b,c,q);q.multiplyToRef(qb,r);qb.copyFrom(r).normalize();part.rotateByQuaternionToRef(qb,b);S.subtractToRef(b,B);
 }
 const o={S,B,qc,qb,st,want,C0,S0,B0,now,get inward(){return spec.inward*smooth(18*D,52*D,now.turn);},
  rest(){fresh=true;B.copyFrom(B0);S.copyFrom(S0);for(const k of keys)st[k]=vel[k]=rate[k]=was[k]=0;},
  // blow: {t: seconds since a cut or a thrust began, or null; thrust}
  update(d,hand,long,least,dt,blow=null,ease=0){ask(d,hand,long,least,ease);glide(dt);const t=blow?.t??9,D2=blow?.thrust?spec.push:spec.drive,w=bump(t/spec.wind[0]),g2=bump((t-D2[0])/D2[1]);for(let i=0;i<3;i++)add[i]=w*spec.wind[1][i]+g2*D2[2][i];lay();return o;},
  // the two nodes under the chest; the arm's socket goes with the collar bone
  write(){
   a.copyFromFloats((C0.x-o.inward)*g,C0.y,C0.z).rotateByQuaternionToRef(back,collar.node.position);collar.node.position.scaleInPlace(1/collar.above);
   mirror(q.copyFrom(qc),g).multiplyToRef(collar.restQ,t);back.multiplyToRef(t,collar.node.rotationQuaternion);collar.node.rotationQuaternion.normalize();collar.node.markAsDirty();
   if(!blade)return;const off=(now.fwd<0?spec.stand*Math.min(1,now.fwd/spec.least):0)+spec.out*smooth(4*D,40*D,now.turn);
   grade(B,n);a.copyFromFloats((B.x+n.x*off)*g,B.y+n.y*off,B.z+n.z*off).rotateByQuaternionToRef(back,blade.node.position);blade.node.position.scaleInPlace(1/blade.above);
   mirror(q.copyFrom(qb),g).multiplyToRef(blade.restQ,t);back.multiplyToRef(t,blade.node.rotationQuaternion);blade.node.rotationQuaternion.normalize();blade.node.markAsDirty();
   // the muscle over them goes half of the socket's way, turns half as far as the collar bone, and swells
   if(!trap)return;S.subtractToRef(S0,a);a.scaleInPlace(.5).addInPlace(T0);a.y+=spec.swell*smooth(6*D,40*D,now.turn);a.x*=g;a.rotateByQuaternionToRef(back,trap.node.position);trap.node.position.scaleInPlace(1/trap.above);
   Quaternion.SlerpToRef(none,qc,.5,q);mirror(q,g).multiplyToRef(trap.restQ,t);back.multiplyToRef(t,trap.node.rotationQuaternion);trap.node.rotationQuaternion.normalize();trap.node.markAsDirty();},
  leave(){collar.node.position.copyFrom(collar.offset);}};
 return o;
}
