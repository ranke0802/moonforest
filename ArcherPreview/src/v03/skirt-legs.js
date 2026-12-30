// A long skirt over legs that move (user 2026-12-23: the skirt hung on the thigh bones and bent with them like a hose: "골격과
// 근육은 골격과 근육대로, 옷은 옷대로"). The model has eight strips of cloth round the hips, each of two joints: waist to knee
// (cloth_sk0A … ) and knee to hem (cloth_sk0B … ; scripts/cast-rig/skirtw.py). A strip hangs straight down as it was cut. Where a
// leg reaches it, it leans out as far as the leg needs and no further, so a stride pushes the front out in one plane and the back
// hangs; what the legs take up is drawn in on the other sides; it goes out with the leg and falls back a little later.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {length2} from './plain-length.js';
import {createSkirtCloth,SOFT} from './skirt-cloth.js';

// Lengths in the model's own metres (it stands 1.65), angles in radians. at/knee/hem: how far out a strip is at those heights,
// ahead first, then round by her left. thigh/shin/boot: how thick the leg is there, with a finger's breadth of air.
export const SKIRT=Object.freeze({
 // bumps: what hangs on it (a bag): where round the hips (radians to her left), how wide, between which depths below the waist, how thick
 name:'cloth_sk',bumps:Object.freeze([Object.freeze({at:.64,wide:.52,from:-.04,to:.205,out:.092}),Object.freeze({at:0,wide:9,from:.01,to:.22,out:.014})]),follow:0,level:.85,deep:.34, // how far it hangs plumb when the hips tip; how far below its middle a strip feels the leg
 heights:Object.freeze([.965,.505,.31]),middle:Object.freeze([-.0032,-.0161]),hips:.957,
 at:Object.freeze([.098,.1066,.118,.1066,.098,.1066,.118,.1066]),knee:Object.freeze([.212,.226,.243,.238,.214,.236,.240,.210]),hem:Object.freeze([.214,.242,.274,.270,.246,.262,.276,.236]),
 thigh:Object.freeze([[.35,.082],[.55,.085],[.75,.084],[.9,.080],[1,.076]]),shin:Object.freeze([[.15,.074],[.35,.068],[.6,.060],[.8,.054],[.98,.062]]),boot:Object.freeze([[-.25,.066],[.1,.072],[.55,.062],[1,.060],[1.4,.046]]),
 // the heel, square to the line of the foot: how far along it, how far down from it, how thick (kneeling, it stands up behind her)
 sole:Object.freeze([[0,.066,.056],[.34,.078,.060],[1,.030,.068]]),
 taken:.32,least:.17,blow:.030,blowMost:.15,out:26,back:9,hemOut:22,hemBack:6.5,hemMost:1.42,
 cloth:SOFT, // it has weight (skirt-cloth.js); null: it follows as a board (until 2026-12-30), as leather still does
});
// Joachim's leather skirt with its pouches (scripts/cast-rig/tassetw.py): the same, two hands long, heavier, and it keeps its shape.
export const TASSET=Object.freeze({
 ...SKIRT,name:'cloth_ts',bumps:Object.freeze([Object.freeze({at:-1.25,wide:.55,from:-.01,to:.14,out:.030}),Object.freeze({at:.95,wide:.45,from:-.03,to:.12,out:.020})]),heights:Object.freeze([1.005,.885,.778]),middle:Object.freeze([0,-.029]),hips:.974,
 at:Object.freeze([.152, .17, .133, .095, .121, .147, .173, .181]),knee:Object.freeze([.161, .182, .183, .155, .104, .128, .195, .189]),hem:Object.freeze([.164, .19, .212, .171, .117, .17, .201, .194]),
 thigh:Object.freeze([[.12,.090],[.25,.104],[.4,.117],[.52,.123],[.66,.121],[.8,.110]]),shin:Object.freeze([[.0,.09]]),boot:Object.freeze([]),sole:Object.freeze([]),
 taken:.06,least:.05,blow:.008,blowMost:.05,out:34,back:14,hemOut:34,hemBack:12,hemMost:1.75,level:.55,stiff:true,follow:1,cloth:null,
});
// On a horse the cloth lies as ride-cloth.js has it, and the strips only stir it: how far the wind of the ride and the seat's rise and fall lift what
// hangs beside and behind her (radians), and how much more its lower half. Only ever off the horse, never into it; the front lies between two people.
export const STIR=Object.freeze({wind:.011,windMost:.085,fall:.085,fallMost:.085,follow:11,low:1.7,
 // at a gallop the croup rises under what lies on it: from so many metres over where it stands, radians a metre, at most (came through for four pictures of every stride: 97 square centimetres)
 croupFrom:.006,croup:3,croupMost:.10});
// On a bench with a wall at her back (the wagon's): what is behind her she sits on, and what is beside her lies on the seat. Until 2026-12-26 it hung through the boards like a bell, with
// the cloth that closes it from within torn across the gap (his phone: grey shards under her skirt). For each strip, ahead first, round by her left: [how long it is drawn, lean of its
// upper half, of its lower half] in radians; null: over the thighs, as the legs have it.
// In water (0.4, 2026-12-30: one can wade through the stream): a long skirt does not hang down into it. Its lower half comes up and lies on the water, not quite level with it (sink, metres), spreads no farther than so many
// radians, and what is behind her goes with her a little (trail, radians for each metre a second). rise, fall: how fast that comes and goes (1/s). Who says where water is: scene.metadata.wading (look/water-wade.js); without it nothing of this is asked.
export const AFLOAT=Object.freeze({sink:.012,most:1.22,trail:.055,trailMost:.24,rise:7,fall:3.5});
export const PERCH=Object.freeze([null,null,[.42,.85,1.42],[.22,.12,.12],[.20,.04,.04],[.22,.12,.12],[.40,.82,1.36],null]);
// A body with a skirt measured on itself (the new Rika, rika-new/body.js) says so while it is made: skirt(nodes) => its measures or null; noRoom(nodes): its arms keep clear by themselves (arm-room.js).
export const OWN={skirt:null,noRoom:null};
// How many numbers wrap() is told for each strip.
export const LAID=11;
// ?skirt=old (or globalThis.moonforestSkirt='old' before she is made) shows it as it followed until then.
const SKIRT_OLD=()=>{try{return globalThis.moonforestSkirt==='old'||new URLSearchParams(globalThis.location?.search??'').get('skirt')==='old';}catch{return false;}};
const N=8,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const hipsTurn=new Quaternion(),frame=new Quaternion(),inverse=new Quaternion(),parent=new Quaternion(),lean=new Quaternion(),mix=new Quaternion();
const up=new Vector3(),want=new Vector3(),axis=new Vector3(),centre=new Vector3(),point=new Vector3(),before=new Vector3(),along=new Vector3(),under=new Vector3();
const DIR=Array.from({length:N},(_,i)=>{const f=i*2*Math.PI/N;return [Math.sin(f),Math.cos(f)];});

// How far out a strip has to be for a bead of the leg. The strips on either side of it share the load (their cloth is one), so a
// bead that is not more than NEXT round from a strip counts for it in full; between two legs far apart the cloth sinks.
const NEXT=.50;
// bead: where it is (x, y, z), how thick, how far out (x and z), and here what came of it. Numbers are left in lists and not handed over, which would make an
// object of each: this is asked 400 times a frame. KNEES[0]: how far the knees are apart, 0..1.
const KNEES=new Float64Array(4),LEAN=new Float64Array(1);
function reach(bead,strip){
 const far=bead[4];if(far<1e-5){bead[5]=bead[3];return;}const dx=DIR[strip][0],dz=DIR[strip][1],apart=KNEES[0];
 const round=Math.acos(clamp((bead[0]*dx+bead[2]*dz)/far,-1,1)),past=Math.max(0,round-NEXT+.16*apart);bead[5]=far*Math.cos(Math.min(Math.PI,past*(1+.7*apart)))+bead[3];
}
// The same for cloth that goes round her as well (skirt-cloth.js). upper, lower: where a strip points at its upper and at its lower end; KNEES[2]: how far down between them the bead is. Two that have gone apart
// hold the cloth between them nearer to her than as it was cut (HALF: half of that angle), so both have to be farther out for a leg that stands there; for a shin in a stride (KNEES[3]) they are by the whole of it, beyond how far out it was cut (CUT).
// KNEES[1]: how far a strip gives up in a stride (0..1) what is not under itself or the next one: a leg lifts what lies on it, and beside it the cloth falls (all of the front, or of the back, went out
// as one board before). FREE: a leg an eighth of a turn away and its own thickness more is not felt at all.
const STILL=Float64Array.from({length:2*N},(_,k)=>DIR[k>>1][k&1]),FREE=1.5,HALF=Math.PI/N,WIDE=Math.cos(HALF),RIDES=.30,CUT=.22;
function across(bead,strip,upper,lower){
 const far=bead[4],r=bead[3],part=KNEES[2];if(far<1e-5){bead[5]=r;return;}const a=strip*2,dx=upper[a]+(lower[a]-upper[a])*part,dz=upper[a+1]+(lower[a+1]-upper[a+1])*part,l=Math.sqrt(dx*dx+dz*dz),apart=KNEES[0];
 const round=Math.acos(clamp((bead[0]*dx+bead[2]*dz)/(far*l),-1,1)),past=Math.max(0,round-NEXT+.16*apart);let out=far*Math.cos(Math.min(Math.PI,past*(1+.7*apart+KNEES[1]*Math.max(0,FREE/(.30+Math.min(1.2,r/far))-1))))+r;
 if(round<1.2){const b=(bead[0]*dz-bead[2]*dx>0?(strip+1)%N:(strip+N-1)%N)*2,ex=upper[b]+(lower[b]-upper[b])*part,ez=upper[b+1]+(lower[b+1]-upper[b+1])*part,half=Math.acos(clamp((dx*ex+dz*ez)/(l*Math.sqrt(ex*ex+ez*ez)),-1,1))*.5;if(round<2*half){const k=Math.cos(round-half)/Math.cos(half<1.1?half:1.1),plain=half>HALF&&k*WIDE>1?out*(k*WIDE-1):0,full=out>CUT&&k>1?(out-CUT)*(k-1)*KNEES[3]:0;out+=plain>full?plain:full;}}
 bead[5]=out;
}

// Where a strip of length `long`, hung at the origin at the angle `at`, comes to lie when a round thing stands in its way: `out` and `down` to
// the middle of that, `r` its half thickness (a thigh is thicker fore and aft). It gives way outward, over it; what it does not touch leaves it
// as it hangs. For short stiff strips on a lifted thigh.
export function giveWay(at,out,down,r,long){
 const far=length2(out,down);if(far<=r)return Math.max(at,Math.PI/2);if(far>=long+r)return at;
 const to=Math.atan2(out,down),touch=Math.sqrt(far*far-r*r),half=touch<=long?Math.asin(r/far):Math.acos(clamp((long*long+far*far-r*r)/(2*long*far),-1,1));
 return at>to-half&&at<to+half?to+half:at;
}

export function createSkirtLegs(nodes,root,{spec=null}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node]));spec??=OWN.skirt?.(nodes)??(named.has(TASSET.name+'0A')?TASSET:SKIRT);const hips=named.get('Hips'),strips=[];
 for(let i=0;i<N;i++){const a=named.get(spec.name+i+'A'),b=named.get(spec.name+i+'B');if(!a||!b)return null;for(const n of [a,b])n.rotationQuaternion=n.rotationQuaternion??n.rotation.toQuaternion();strips.push({a,b,restA:a.rotationQuaternion.clone(),restB:b.rotationQuaternion.clone(),x:0,y:0});}
 const legs=['Left','Right'].map(s=>['UpLeg','Leg','Foot'].map(b=>named.get(s+b))),toes=['Left','Right'].map(s=>named.get(s+'ToeBase')??null),boot=toes[0]&&toes[1]?spec.boot:[],sole=boot.length?spec.sole:[];if(!hips||legs.some(l=>l.some(n=>!n)))return null;
 const [y0,y1,y2]=spec.heights,L1=[],L2=[],A1=[],A2=[];for(let i=0;i<N;i++){const r=spec.knee[i]-spec.at[i];L1.push(length2(r,y0-y1));A1.push(Math.atan2(r,y0-y1));A2.push(Math.atan2(spec.hem[i]-spec.knee[i],y1-y2));L2.push(length2(spec.hem[i]-spec.knee[i],y1-y2));}
 const line=[];for(const end of legs.map((l,i)=>boot.length?toes[i]:l[2])){const own=[];for(let n=end;n?.computeWorldMatrix;n=n.parent)own.unshift(n);for(const n of own)if(!line.includes(n))line.push(n);}
 const S=[],need1=new Float64Array(N),need2=new Float64Array(N);for(let i=0;i<2*(spec.thigh.length+spec.shin.length+boot.length+sole.length);i++)S.push(new Float64Array(6));
 const sat=[0,0],aim=[[0,1],[0,1]];   // stiff strips: how far each thigh is raised over level (somebody sits on the ground), and which way it points
 let live=false,vx=0,vz=0,ready=false;const seat=new Vector3(),facing=new Quaternion(),unfacing=new Quaternion();let scale=1;
 // astride(weight): 0 on her feet .. 1 on the horse, where the cloth itself has the shape (ride-cloth.js) and the strips stand still under it.
 let ridden=0,perched=0,drawnUp=false,wrapped=0,laid=null,round=false,vy=0,quiet=false,croup=0,afloat=0,level=0;const stir=new Float64Array(N);
 // Cloth with weight: only on a skirt cut like hers (a body measured on itself has its own stuff). calm: how it follows without weight, as it does on a horse, a bench, laid round her in a roll or on the floor.
 const cloth=spec.stiff||!spec.cloth||OWN.skirt?.(nodes)||SKIRT_OLD()?null:createSkirtCloth({at:spec.at,long:[L1,L2],cut:[spec.knee,spec.hem],top:y0-spec.hips,spec:spec.cloth}),calm=[new Float64Array(N),new Float64Array(N)],hang=new Float64Array(N),frameWas=new Quaternion(),seatWas=new Vector3(),since=new Quaternion(),turnA=new Quaternion(),turnB=new Quaternion(),turnUp=new Quaternion(),spin=new Quaternion(),aside=new Quaternion(),ahead=new Vector3();let loose=0;
 // still: nothing stirs (she is getting on or off, and the cloth is worked out by itself: skirt-fall.js).
 function perch(weight=0){perched=spec.stiff?0:clamp(weight,0,1);}
 // Laid round her legs by somebody who knows better (party/elena-roll.js: she goes head over heels, and no cloth hangs as it hangs on whoever stands). weight 0..1; rows: for each strip the turn of its upper
 // joint on the hips and of the lower one on that (x, y, z, w), how long each is drawn, and how thick its lower pleats are (drawn long, they would else grow inward as much). Nothing is kept of it but this frame's; the strips go on being worked out under it, and it hands them back.
 function wrap(weight=0,rows=null){wrapped=spec.stiff||!rows?0:clamp(weight,0,1);laid=wrapped?rows:null;}
 // How far the horse's croup stands over where it does at rest (metres; skirt-drop.js).
 function heave(up=0){croup=clamp((up-STIR.croupFrom)*STIR.croup,0,STIR.croupMost);}
 function astride(weight=0,still=false){ridden=spec.stiff?0:clamp(weight,0,1);quiet=still;if(!ridden)stir.fill(0);}
 // Stiff strips: where strip i comes to lie with the beads from..to in its way, one after the other, twice over. It is giveWay(), written out and left in LEAN[0]: handed from call to call,
 // each answer would be a number on the heap (8 KB a frame in Chrome's present engine, once update() had grown by what a skirt does in water).
 function lay(i,dz,top,from,to){
  const long=L1[i]+L2[i],thick=.80+(dz>0?.20:-.14)*dz*dz,off=spec.at[i];let a=A1[i];
  for(let turn=0;turn<2;turn++)for(let j=from;j<to;j++){
   const s=S[j];reach(s,i);const out=s[5]-s[3]-off,down=top-s[1],r=s[3]*thick,p=Math.abs(out),q=Math.abs(down),most=p>q?p:q,x=p/most,y=q/most,far=most>0&&most<Infinity?Math.sqrt(x*x+y*y)*most:Math.hypot(p,q);
   if(far<=r){a=Math.max(a,Math.PI/2);continue;}if(far>=long+r)continue;
   const way=Math.atan2(out,down),touch=Math.sqrt(far*far-r*r),c=(long*long+far*far-r*r)/(2*long*far),half=touch<=long?Math.asin(r/far):Math.acos(c<-1?-1:c>1?1:c);
   if(a>way-half&&a<way+half)a=way+half;
  }
  LEAN[0]=a;
 }
 // What a leg lifts, lifts the cloth beside it: no strip hangs more than `drag` lower than the next one is held by a leg (it would be turned inside out between them).
 const own=new Float64Array(N);function share(need,half){if(loose<.02)return;own.set(need);const drag=spec.cloth.drag[half]+3*(1-loose);for(let i=0;i<N;i++){const a=own[(i+1)%N],b=own[(i+N-1)%N],m=(a>b?a:b)-drag;if(m>need[i])need[i]=m;}}
 // Cloth: the least the upper half of strip i leans because of a leg (left in LEAN[0]; -1: none there). It is what update() asks for a board, with the strips where they are.
 function thigh(i,top){
  let a=-1;KNEES[3]=0;const at=spec.at[i],one=L1[i],way=cloth.way[0];for(let j=0;j<S.length;j++){const s=S[j],depth=top-s[1];if(depth<-.12)continue;KNEES[2]=clamp(depth/one,0,1);across(s,i,STILL,way);const out=s[5]-s[3]-at,down=Math.max(depth,.01);if(out<=-s[3])continue;const far=Math.sqrt(out*out+down*down);
   if(far<=one+.05)a=Math.max(a,Math.min(Math.atan2(out+s[3],down)+.09,Math.atan2(out,down)+Math.asin(Math.min(1,s[3]/far)),1.52));
   else if(far<one+L2[i]+.02)a=Math.max(a,spec.hemMost+Math.asin(clamp((s[3]+out*Math.cos(spec.hemMost)-depth*Math.sin(spec.hemMost))/one,-1,1)));}
  LEAN[0]=a;
 }
 // The least its lower half leans because of a shin or a boot, with the upper one leaning LEAN[0] (left there; -1: none there).
 function shin(i,top){
  let b=-1;KNEES[3]=loose;const x=LEAN[0],rx=spec.at[i]+L1[i]*Math.sin(x),dy=L1[i]*Math.cos(x),upper=cloth.way[0],lower=cloth.way[1],two=L2[i];for(let j=0;j<S.length;j++){const q=S[j],depth=top-q[1]-dy;if(depth<-.14||depth>spec.deep)continue;KNEES[2]=clamp(depth/two,0,1);across(q,i,upper,lower);const out=q[5]-q[3]-rx,down=Math.max(depth,.035),wide=Math.abs(out),most=wide>down?wide:down,u=wide/most,v=down/most,far=most<Infinity?Math.sqrt(u*u+v*v)*most:Math.hypot(out,down);
   if(out>-q[3]||depth>.02)b=Math.max(b,Math.atan2(out,down)+Math.asin(Math.min(1,q[3]/far)));}
  LEAN[0]=b;
 }
 function rest(){for(const s of strips){s.a.rotationQuaternion.copyFrom(s.restA);s.b.rotationQuaternion.copyFrom(s.restB);s.a.scaling.setAll(1);s.b.scaling.setAll(1);s.x=s.y=0;}drawnUp=round=false;stir.fill(0);live=false;vx=vy=vz=0;afloat=0;cloth?.rest();calm[0].fill(0);calm[1].fill(0);loose=0;}
 function update(seconds){
  if(!(seconds>0))return;
  line[0].computeWorldMatrix(true);for(let i=1;i<line.length;i++){line[i].markAsDirty();line[i].computeWorldMatrix();}
  const size=Math.abs(root.absoluteScaling._y)||1;
  // The strips' own frame: at the hips, facing as they face, and upright however they tip, until she lies or kneels right over.
  hips.absoluteRotationQuaternion.multiplyToRef(strips[0].restA,hipsTurn);Vector3.UpReadOnly.rotateByQuaternionToRef(hipsTurn,up);
  const w=(1-ridden)*spec.level*(1-smooth(.45,1.05,Math.acos(clamp(up._y,-1,1))));want.copyFromFloats(up._x*(1-w),up._y+(1-up._y)*w,up._z*(1-w)).normalize();Quaternion.FromUnitVectorsToRef(up,want,lean);lean.multiplyToRef(hipsTurn,frame);Quaternion.InverseToRef(frame,inverse);
  point.copyFromFloats(spec.middle[0]*size,0,spec.middle[1]*size).rotateByQuaternionToRef(hipsTurn,centre);centre.addInPlace(hips.getAbsolutePosition());
  // the legs, as beads in that frame
  let k=0;const bead=(from,to,rows)=>{const p=from.getAbsolutePosition(),q=to.getAbsolutePosition();for(let j=0;j<rows.length;j++){const t=rows[j][0],r=rows[j][1];point.copyFromFloats(p._x+(q._x-p._x)*t,p._y+(q._y-p._y)*t,p._z+(q._z-p._z)*t).subtractInPlace(centre);point.rotateByQuaternionToRef(inverse,point);const s=S[k++];s[0]=point._x/size;s[1]=point._y/size;s[2]=point._z/size;s[3]=r;}};
  // the foot's own frame: its line runs to the toes, the sole is on its z side. Only with the knee bent as one kneels: a stride never bends it so far
  const heel=(hip,knee,foot,toe)=>{const b=foot.getAbsolutePosition();along.copyFrom(knee.getAbsolutePosition()).subtractInPlace(hip.getAbsolutePosition()).normalize();under.copyFrom(b).subtractInPlace(knee.getAbsolutePosition()).normalize();const bent=smooth(.30,.04,Vector3.Dot(along,under));
   along.copyFrom(toe.getAbsolutePosition()).subtractInPlace(b);under.copyFromFloats(0,0,bent).rotateByQuaternionToRef(foot.absoluteRotationQuaternion,under);
   for(let j=0;j<sole.length;j++){const t=sole[j][0],deep=sole[j][1],r=sole[j][2];point.copyFromFloats(b._x+along._x*t+under._x*deep*size,b._y+along._y*t+under._y*deep*size,b._z+along._z*t+under._z*deep*size).subtractInPlace(centre);point.rotateByQuaternionToRef(inverse,point);const s=S[k++];s[0]=point._x/size;s[1]=point._y/size;s[2]=point._z/size;s[3]=r*bent;}};
  for(let i=0;i<legs.length;i++){const hip=legs[i][0],knee=legs[i][1],foot=legs[i][2];bead(hip,knee,spec.thigh);bead(knee,foot,spec.shin);if(boot.length)bead(foot,toes[i],boot);if(sole.length)heel(hip,knee,foot,toes[i]);}
  // (length2 written out here and in the two loops below: they are too long for V8 to take the call in, and each call then puts three numbers on the heap, 12 KB a frame)
  for(let j=0;j<S.length;j++){const s=S[j],a=Math.abs(s[0]),b=Math.abs(s[2]),most=a>b?a:b;if(most>0&&most<Infinity){const x=a/most,y=b/most;s[4]=Math.sqrt(x*x+y*y)*most;}else s[4]=Math.hypot(a,b);}
  // knees far apart (in the saddle): the cloth falls between them instead of being drawn from knee to knee
  if(spec.stiff)for(let i=0;i<2;i++){const p=legs[i][0].getAbsolutePosition(),q=legs[i][1].getAbsolutePosition();sat[i]=smooth(.03,.12,(q._y-p._y)/size);if(!sat[i])continue;point.copyFrom(q).subtractInPlace(p).rotateByQuaternionToRef(inverse,point);const l=length2(point._x,point._z)||1;aim[i][0]=point._x/l;aim[i][1]=point._z/l;}
  const n1=spec.thigh.length,n2=spec.shin.length+boot.length+sole.length,ka=S[n1-1],kb=S[2*n1+n2-1],apart=smooth(.30,.46,length2(ka[0]-kb[0],ka[2]-kb[2])*(Math.sign(ka[0]-kb[0])>0?Math.abs(ka[0]-kb[0])/Math.max(1e-6,length2(ka[0]-kb[0],ka[2]-kb[2])):0));
  KNEES[0]=apart;KNEES[1]=0;
  // how fast she goes, seen from herself: the front lies on the legs, the back trails
  const c=hips.getAbsolutePosition();if(!live){before.copyFrom(c);}
  point.copyFrom(c).subtractInPlace(before);before.copyFrom(c);const jump=point.lengthSquared()>1.44;point.rotateByQuaternionToRef(inverse,point);const f=1-Math.exp(-seconds*6);if(jump)vx=vy=vz=0;else{vx+=(clamp(point._x/seconds/size,-7,7)-vx)*f;vy+=(clamp(point._y/seconds/size,-3,3)-vy)*(1-Math.exp(-seconds*18));vz+=(clamp(point._z/seconds/size,-7,7)-vz)*f;}
  const top=y0-spec.hips;let push=0;
  // free: 1 on her feet, 0 where the cloth is held by something else (horse, bench, floor, a roll)
  let free=0,fresh=false;if(cloth){free=(1-ridden)*(1-perched)*(1-wrapped)*smooth(0,.5,w/Math.max(1e-6,spec.level));
   // How the body has gone and turned since the last picture. Nobody turns by a radian or goes 25 cm within one at such a pace: that is a cut of the camera, and no cloth swings after it.
   Quaternion.InverseToRef(frame,since);since.multiplyToRef(frameWas,since);point.copyFrom(seatWas).subtractInPlace(centre).rotateByQuaternionToRef(inverse,point).scaleInPlace(1/size);
   const gone=point.length(),spun=2*Math.acos(Math.min(1,Math.abs(since._w)));if(jump||!live||gone>.25&&gone>16*seconds||spun>1&&spun>20*seconds){cloth.rest();fresh=true;}else if(!(free>0))cloth.sleep();
   if(free>0){const pace=smooth(.6,3.4,Math.sqrt(vx*vx+vz*vz));loose+=(pace-loose)*(1-Math.exp(-seconds*9));KNEES[1]=loose*free;cloth.stride(loose);
    // it wakes where the other left it; put down somewhere, it hangs there at once (below)
    if(!cloth.live){if(!fresh)for(let i=0;i<N;i++)cloth.set(i,A1[i]+calm[0][i],A2[i]+calm[1][i]);}
    else cloth.moved(seconds,since._x,since._y,since._z,since._w,point._x,point._y,point._z);}
   frameWas.copyFrom(frame);seatWas.copyFrom(centre);}
  for(let i=0;i<N;i++){
   const dx=DIR[i][0],dz=DIR[i][1];let a=-1;if(spec.stiff){a=A1[i];
    // A thigh raised before somebody who sits lifts what lies on it; what hangs beside and behind him goes on hanging, or nearly.
    if(sat[0]||sat[1]){for(let leg=0;leg<2;leg++){lay(i,dz,top,leg*(n1+n2),(leg+1)*(n1+n2));const own=LEAN[0];a=Math.max(a,A1[i]+(own-A1[i])*(1-sat[leg]*(1-smooth(-.1,.85,dx*aim[leg][0]+dz*aim[leg][1]))));}}
    else{lay(i,dz,top,0,S.length);a=LEAN[0];}
    if(a<=A1[i])a=-1;}else if(free>0){thigh(i,top);a=LEAN[0];}else
   for(let j=0;j<S.length;j++){const s=S[j],depth=top-s[1];if(depth<-.12)continue;reach(s,i);const out=s[5]-s[3]-spec.at[i],down=Math.max(depth,.01);if(out<=-s[3])continue;
    const wide=Math.abs(out),most=wide>down?wide:down,u=wide/most,v=down/most,far=most<Infinity?Math.sqrt(u*u+v*v)*most:Math.hypot(out,down);
    if(far<=L1[i]+.05)a=Math.max(a,Math.min(Math.atan2(out+s[3],down)+.09,Math.atan2(out,down)+Math.asin(Math.min(1,s[3]/far)),1.52));
    // past the upper half's end (a calf kicked back, or under her when she kneels): it leans as far as the lower half, laid as level as it goes, needs to pass over that
    else if(far<L1[i]+L2[i]+.02)a=Math.max(a,spec.hemMost+Math.asin(clamp((s[3]+out*Math.cos(spec.hemMost)-depth*Math.sin(spec.hemMost))/L1[i],-1,1)));}
   need1[i]=a;push+=Math.max(0,a-A1[i]);
  }
  const drawn=Math.min(spec.least,push/N*spec.taken*N/3);
  const ka1=1-Math.exp(-seconds*spec.out),kb1=1-Math.exp(-seconds*spec.back),ka2=1-Math.exp(-seconds*spec.hemOut),kb2=1-Math.exp(-seconds*spec.hemBack);
  if(cloth){
   if(free>0){
    for(let i=0;i<N;i++)hang[i]=clamp(A1[i]-drawn,-.1,1.75);
    if(fresh)for(let i=0;i<N;i++){const x=LEAN[0]=clamp(Math.max(need1[i],hang[i]),-.1,1.75);shin(i,top);cloth.set(i,x,Math.max(Math.min(LEAN[0],spec.hemMost),A2[i]*(1-.6*smooth(.15,.8,x-A1[i]))));}
    // twice each: where the legs are before the cloth moves, and again where it has gone to
    for(let i=0;i<N;i++)need1[i]=Math.min(need1[i],1.75);share(need1,0);cloth.upper(hang,need1,spec.blow/SKIRT.blow);for(let i=0;i<N;i++){thigh(i,top);need1[i]=Math.min(LEAN[0],1.75);}share(need1,0);cloth.over(0,need1);
    for(let i=0;i<N;i++){const x=LEAN[0]=cloth.lean[0][i];shin(i,top);need2[i]=Math.min(LEAN[0],spec.hemMost);hang[i]=A2[i]*(1-.6*smooth(.15,.8,x-A1[i]));}
    share(need2,1);cloth.lower(hang,need2,spec.blow/SKIRT.blow);for(let i=0;i<N;i++){LEAN[0]=cloth.lean[0][i];shin(i,top);need2[i]=Math.min(LEAN[0],spec.hemMost);}share(need2,1);cloth.over(1,need2);
   }
   if(free>=1)for(let i=0;i<N;i++){calm[0][i]=cloth.lean[0][i]-A1[i];calm[1][i]=cloth.lean[1][i]-A2[i];}
  }
  if(free<1)for(let i=0;i<N;i++){
   const dx=DIR[i][0],dz=DIR[i][1],s=strips[i],blow=clamp(-(vx*dx+vz*dz)*spec.blow,-spec.blowMost,spec.blowMost);
   const a1=clamp(Math.max(need1[i],A1[i]-drawn+blow),-.1,1.75),x=a1-A1[i];if(cloth){s.x=calm[0][i];s.y=calm[1][i];}s.x=live&&!jump?s.x+(x-s.x)*(x>s.x?ka1:kb1):x;if(need1[i]>0)s.x=Math.max(s.x,Math.min(1.75,need1[i])-A1[i]); // a leg does not wait for the cloth
   // the lower half hangs from where the upper one ends, and lies on the shin if that is further out
   const t=A1[i]+s.x,rx=spec.at[i]+L1[i]*Math.sin(t),dy=L1[i]*Math.cos(t);let b=-1;const stiffly=A2[i]+spec.follow*s.x;
   if(!spec.stiff)
   for(let j=0;j<S.length;j++){const q=S[j],depth=top-q[1]-dy;if(depth<-.14||depth>spec.deep)continue;reach(q,i);const out=q[5]-q[3]-rx,down=Math.max(depth,.035),wide=Math.abs(out),most=wide>down?wide:down,u=wide/most,v=down/most,far=most<Infinity?Math.sqrt(u*u+v*v)*most:Math.hypot(out,down);
    // over the calf, not only past it: a shin kicked back lies nearly level, and its thickness is to be cleared upward
    if(out>-q[3])b=Math.max(b,Math.atan2(out,down)+Math.asin(Math.min(1,q[3]/far)));}
   need2[i]=b;const hung=(spec.stiff?stiffly:A2[i]*(1-.6*smooth(.15,.8,s.x)))+blow*1.4,a2=clamp(Math.max(b,hung),-.35,spec.hemMost),y=a2-A2[i];s.y=live&&!jump?s.y+(y-s.y)*(y>s.y?ka2:kb2):y;if(b>-1)s.y=Math.max(s.y,Math.min(spec.hemMost,b)-A2[i]);
   if(cloth){calm[0][i]=s.x;calm[1][i]=s.y;}
  }
  if(cloth)for(let i=0;i<N;i++){const s=strips[i];s.x=calm[0][i]+(free>0?(cloth.lean[0][i]-A1[i]-calm[0][i])*free:0);s.y=calm[1][i]+(free>0?(cloth.lean[1][i]-A2[i]-calm[1][i])*free:0);if(free>0&&free<1)cloth.set(i,A1[i]+s.x,A2[i]+s.y,1-free);}
  if(!spec.stiff){const wade=root.getScene?.().metadata?.wading,water=wade&&ridden<.5?wade.at(centre.x,centre.z):null;if(water)level=water.y;afloat+=((water?1:0)-afloat)*(1-Math.exp(-seconds*(water?AFLOAT.rise:AFLOAT.fall)));if(afloat<.004)afloat=0;}
  live=ready=true;seat.copyFrom(centre);facing.copyFrom(frame);unfacing.copyFrom(inverse);scale=size;
  for(let i=0;i<N;i++){
   const dx=DIR[i][0],dz=DIR[i][1],s=strips[i];axis.copyFromFloats(-dz,0,dx);let x=s.x,y=s.y;
   if(ridden){const to=quiet||dz>.01?0:clamp(-(vx*dx+vz*dz)*STIR.wind,0,STIR.windMost)+clamp(-vy*STIR.fall,0,STIR.fallMost)*(.4-.6*dz);stir[i]+=(to-stir[i])*(1-Math.exp(-seconds*STIR.follow));const up=dz>.01?0:croup*(.3-.7*dz);x+=(stir[i]+up*.4-x)*ridden;y+=(stir[i]*STIR.low+up*1.4-y)*ridden;}
   if(afloat){
    // how far down the lower half may still reach before its hem is under water; past that it leans out until it lies on it
    const reachDown=(centre.y+(y0-spec.hips)*size-level+AFLOAT.sink)/size-L1[i]*Math.cos(A1[i]+x),lies=Math.acos(clamp(reachDown/L2[i],Math.cos(AFLOAT.most),1)),now=A2[i]+y;if(lies>now)y+=(lies-now+clamp(-(vx*dx+vz*dz)*AFLOAT.trail,-AFLOAT.trailMost*.5,AFLOAT.trailMost))*afloat;
   }
   if(perched||drawnUp){const p=PERCH[i];if(p){x+=(p[1]-A1[i]-x)*perched;y+=(p[2]-A2[i]-y)*perched;}s.a.scaling.setAll(p?1+(p[0]-1)*perched:1);}
   Quaternion.InverseToRef(hips.absoluteRotationQuaternion,parent);parent.multiplyToRef(frame,mix);
   if(cloth&&free>0){
    // cloth that has stayed behind leans round her as well, and turns with the hem it belongs to
    ahead.copyFromFloats(dx,0,dz);
    for(let h=0;h<2;h++){Quaternion.RotationAxisToRef(Vector3.UpReadOnly,cloth.twist[h][i]*free,spin);Quaternion.RotationAxisToRef(ahead,cloth.side[h][i]*free,aside);Quaternion.RotationAxisToRef(axis,h?y+(cloth.tilt[1][i]-cloth.lean[1][i])*free:x+(cloth.tilt[0][i]-cloth.lean[0][i])*free,lean);spin.multiplyToRef(lean,turnA);turnA.multiplyToRef(aside,h?turnB:turnUp);}
    mix.multiplyToRef(turnUp,s.a.rotationQuaternion);s.a.rotationQuaternion.normalize();Quaternion.InverseToRef(turnUp,turnUp);turnUp.multiplyToRef(turnB,s.b.rotationQuaternion);
   }else{
    Quaternion.RotationAxisToRef(axis,x,lean);mix.multiplyToRef(lean,s.a.rotationQuaternion);s.a.rotationQuaternion.normalize();
    // the second joint against the first, both about the same line
    Quaternion.RotationAxisToRef(axis,y-x,s.b.rotationQuaternion);
   }
   // On a calf thrown up behind the hem slides up toward the knee: lying along it to the boot it looked as if it were sewn to the heel (seen in the running game, 2026-12-30).
   const ride=cloth&&free>0?1-RIDES*loose*free*smooth(.80,1.30,A2[i]+s.y):1;
   if(wrapped){const k=i*LAID;mix.copyFromFloats(laid[k],laid[k+1],laid[k+2],laid[k+3]);Quaternion.SlerpToRef(s.a.rotationQuaternion,mix,wrapped,s.a.rotationQuaternion);mix.copyFromFloats(laid[k+4],laid[k+5],laid[k+6],laid[k+7]);Quaternion.SlerpToRef(s.b.rotationQuaternion,mix,wrapped,s.b.rotationQuaternion);
    s.a.scaling.setAll(1+(laid[k+8]-1)*wrapped);const long=(1+(laid[k+9]-1)*wrapped)*ride,thick=1+(laid[k+10]-1)*wrapped;s.b.scaling.copyFromFloats(thick,long,thick);round=true;}
   else{if(round){s.a.scaling.setAll(1);s.b.scaling.setAll(1);}if(cloth&&s.b.scaling._y!==ride)s.b.scaling.copyFromFloats(1,ride,1);}
   s.a.markAsDirty();s.b.markAsDirty();
  }
  if(!wrapped)round=false;drawnUp=perched>0;
 }
 // How deep a point of the world stands in the skirt, as it hung after the last update, and the shortest way out (a unit vector, into `away`).
 // Less than nothing: so far outside; -1: nowhere near, above the waist or below the hem.
 const spot=new Vector3(),TOP=Math.min(-.05,...spec.bumps.map(b=>b.from-.02));
 // girth: what is round the point (a sleeve) meets a bag sooner. soft: for cloth that comes to rest on it: over the waist there is less and less of it, and none at the bag's
 // own top (TOP). Asked without, it ends at once 3 cm over the waist, in the middle of the bag's slope, and what lay there fell in and was thrown out again every frame.
 function inside(at,away,girth=0,soft=false){
  if(!ready||ridden>.5||wrapped>.98)return -1;spot.copyFrom(at).subtractInPlace(seat);spot.rotateByQuaternionToRef(unfacing,spot);spot.scaleInPlace(1/scale);const r=length2(spot._x,spot._z),low=y0-spec.hips-spot._y;if(low<(soft?TOP-.12:-.03)||r<1e-4)return -1;
  const round=Math.atan2(spot._x,spot._z),q=((round/(2*Math.PI)*N)%N+N)%N,i0=Math.floor(q)%N,t=q-Math.floor(q);let wide=0,turn=0,sum=0;
  for(let side=0;side<2;side++){const i=side?(i0+1)%N:i0,w=side?t:1-t;const s=strips[i],a=clamp(A1[i]+s.x,-.2,1.45),d=L1[i]*Math.cos(a);let lean,R;
   if(low<=d||L1[i]*Math.sin(a)+spec.at[i]>r&&low<d+.02){lean=a;R=spec.at[i]+Math.max(0,low)*Math.tan(a);}else{lean=clamp(A2[i]+s.y,-.3,1.45);const e=low-d;if(e>L2[i]*Math.cos(lean)+.01)continue;R=spec.at[i]+L1[i]*Math.sin(a)+e*Math.tan(lean);}
   wide+=R*w;turn+=lean*w;sum+=w;}
  if(sum<.35)return -1;wide*=(soft?smooth(TOP,-.03,low):1)/sum;turn/=sum;
  for(let j=0;j<spec.bumps.length;j++){const b=spec.bumps[j],off=Math.abs(Math.atan2(Math.sin(round-b.at),Math.cos(round-b.at)));wide+=(b.out+(b.wide<3?girth:0))*(1-smooth(b.wide*.75,b.wide*1.25,off))*smooth(b.from-.02,b.from+.01,low)*(1-smooth(b.to-.01,b.to+.02,low));}
  // on a lap that lies level what lies on it comes off upward: no farther than the top
  const c=Math.cos(turn),over=soft&&low>TOP?(low-TOP)/Math.max(.25,Math.sin(turn)):Infinity,deep=Math.min((wide-r)*c,over);if(!(deep>-.2))return -1;away.copyFromFloats(spot._x/r*c,Math.sin(turn),spot._z/r*c).rotateByQuaternionToRef(facing,away);return deep*scale*(1-wrapped);
 }
 // upper, lower: how each strip leans as it was cut (radians); hem: metres of its lower half.
 return {strips,cut:{upper:A1,lower:A2,hem:L2},rest,update,inside,astride,perch,heave,wrap,get need(){return [Array.from(need1),Array.from(need2)];}};
}
