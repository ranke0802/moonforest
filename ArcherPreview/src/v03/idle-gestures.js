// What somebody does who stands and waits (user 2026-12-23: "대기 상태일 때 이런 생체반응"): the weight goes from one leg to the
// other, and once in a while there is something of their own: Elena's hand goes to her plait or to the strap of her bag, Joachim
// rolls a shoulder, lays a hand on the pommel, looks at his gloves. One thing at a time, every ten seconds or so, never the same
// twice running. living-face.js runs it, on top of the clip's pose and under breath and blinking.
//  - The hips move and tip, the feet stay where the clip has them (each leg is bent anew from hip to ankle).
//  - A hand goes to a place given in the frame of the joint that carries the thing (the chest, the hips), so it stays on it
//    while the body breathes and sways. The arm's joints go there and back each on their own way, as an arm does.
// quiet: they stand and nothing is asked of them. As soon as that ends it all melts away (MELT). Nothing is allocated per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {HINGES,bonesOf,createJointSettle} from './joint-settle.js';
import {fastSwitch} from '../fast-switch.js';

// Only the joints that are read are built (2026-12-30): below, trunk; living-face.js, beyond. The numbers are the same to the last bit (tests/v04-living-joints.test.js). Off: ?fast-joints=0.
let spare=fastSwitch('joints',value=>{spare=value;});

// Seconds, metres on the model's own size, radians.
export const MELT=.18;
export const WAIT=Object.freeze({first:3.5,firstSpread:4.5,next:9,spread:9,own:.4});  // own: how often something of their own follows something of their own
// over: how far the hips go; tip: the free side drops; turn: and comes forward; back: how much of the tip the spine takes back; seconds: how long it takes; dip: they sink a little on the way
export const WEIGHT=Object.freeze({over:.036,tip:.070,turn:.055,back:1.30,neck:.30,seconds:1.5,dip:.005,least:.75,knee:.05,straight:.9992});
// hand: side; on: the joint that carries the thing; at: from that joint to the wrist (left, up, ahead) as they stand; move: how far the hand goes on while
// it is there; first: seconds the forearm rises before the upper arm swings in and falls after it has swung out, clear: radians the arm goes out on the way (round a bag,
// a sheath); fingers, palm: which way they point; elbow: which way it points; curl, thumb: how much further the hand closes, turn: [from, to, …]: the hand is
// turned about its own fingers while it is there (his are of one piece with the glove: they do not close).
// head: a turn (left), a nod, a tilt (to the right); lids: how far the eyes are lowered.
export const GESTURES=Object.freeze({
 elena:Object.freeze({
  braid:Object.freeze({in:1.05,hold:2.3,out:1.15,hand:Object.freeze({side:'Right',on:'Spine2',at:Object.freeze([-0.198,-0.057,0.192]),move:Object.freeze([.005,-.060,.022]),fingers:Object.freeze([1,0.827,0.913]),palm:Object.freeze([-0.578,-0.495,-1]),elbow:Object.freeze([-0.528,-1,0.341]),first:.15,clear:.10,curl:.12,thumb:.20}),head:Object.freeze([-.13,.17,.05]),lids:.25}),
  // The arm goes out round the bag (clear) before it goes ahead: nearer, arm-room.js throws it aside at one blow. Worked out so that the wrist never bends more than 26 degrees, nor aside more than 16, on the way there and back (until 2026-12-26 65 and 27, the arm held out sideways round the bag;
  // user: "엘레나 팔이랑 손목 엄청 꺾임").
  strap:Object.freeze({in:1.18,hold:2.0,out:1.4,hand:Object.freeze({side:'Left',on:'Spine2',at:Object.freeze([0.051,-0.169,0.187]),move:Object.freeze([-.006,.020,0]),fingers:Object.freeze([-1,-0.081,0.41]),palm:Object.freeze([0.051,-0.032,-1]),elbow:Object.freeze([0.489,-1,0.241]),first:.20,clear:.50,curl:.32,thumb:.30}),head:Object.freeze([.05,.04,-.02]),lids:0}),
 }),
 joachim:Object.freeze({
  shoulder:Object.freeze({in:.35,hold:1.35,out:.45,roll:Object.freeze({side:'Right',up:.20,back:.20,hang:.8}),head:Object.freeze([.05,.02,-.07]),lids:0}),
  gloves:Object.freeze({in:.95,hold:2.4,out:1.0,hand:Object.freeze({side:'Right',on:'Spine2',at:Object.freeze([-.110,-.235,.300]),move:Object.freeze([.008,.012,0]),fingers:Object.freeze([.42,-.10,.62]),palm:Object.freeze([.20,.72,-.62]),elbow:Object.freeze([-.45,-.85,-.10]),first:.20,clear:.35,curl:0,thumb:0,turn:Object.freeze([-.30,.75,-.20])}),head:Object.freeze([-.12,.34,0]),lids:.3}),
  pommel:Object.freeze({in:.9,hold:4.2,out:1.0,hand:Object.freeze({side:'Left',on:'Hips',at:Object.freeze([.200,.130,.130]),move:Object.freeze([0,0,0]),fingers:Object.freeze([-.45,-.30,.80]),palm:Object.freeze([-.25,-.92,-.25]),elbow:Object.freeze([.70,-.35,-.60]),first:.15,clear:.20,curl:.35,thumb:.2}),head:Object.freeze([.06,0,0]),lids:0}),
 }),
 // The warrior in her plate (hero-life.js). Her left hand is at the sheath, so what she does is done with the right one.
 rika:Object.freeze({
  shoulder:Object.freeze({in:.35,hold:1.25,out:.45,roll:Object.freeze({side:'Right',up:.17,back:.18,hang:.8}),head:Object.freeze([-.06,.02,.06]),lids:0}),
  // Where the hand lies follows the forearm (user 2026-12-27, of the first version, 66 degrees: "손목 각도가 이상한데"): both wrists bend by 15 at most, fitted with the arm's own reach (test v04-hero-life).
  gauntlet:Object.freeze({in:.95,hold:2.3,out:1.0,hand:Object.freeze({side:'Right',on:'Spine2',at:Object.freeze([-.049,-.018,.156]),move:Object.freeze([.002,.006,0]),fingers:Object.freeze([.580,.439,.686]),palm:Object.freeze([.541,.421,-.728]),elbow:Object.freeze([-.50,-.85,-.15]),first:.20,clear:.20,curl:-.40,thumb:-.2,turn:Object.freeze([-.10,.18,-.05])}),head:Object.freeze([-.08,.20,0]),lids:.3}),
  // the hilt at her left side, her right hand laid about the grip
  hilt:Object.freeze({in:1.0,hold:2.2,out:1.1,hand:Object.freeze({side:'Right',on:'Hips',at:Object.freeze([.005,.114,.096]),move:Object.freeze([0,.004,0]),fingers:Object.freeze([.993,.045,.113]),palm:Object.freeze([.117,-.098,-.988]),elbow:Object.freeze([-.90,-.40,.20]),first:.12,clear:.18,curl:-.22,thumb:-.3}),head:Object.freeze([.10,.16,0]),lids:.2}),
 }),
});

const clamp=(v,a,b)=>v<a?a:v>b?b:v,ease=t=>t<=0?0:t>=1?1:t*t*t*(t*(t*6-15)+10);
// How far into it they are (0..1) at `t` seconds; nothing before and after. by: begins so much later and is over so much sooner.
export function envelope(t,g,by=0){return t<g.in?ease((t-by)/(g.in-by)):t<g.in+g.hold?1:ease((g.in+g.hold+g.out-by-t)/(g.out-by));}
// How far a hand is turned over the hold: values at even distances, softly from one to the next.
export function along(list,t){if(!list?.length)return 0;const x=clamp(t,0,1)*(list.length-1),i=Math.min(list.length-2,Math.floor(x));return list.length<2?list[0]:list[i]+(list[i+1]-list[i])*ease(x-i);}

const FORWARD=new Vector3(0,0,1),UP=Vector3.UpReadOnly,ahead=new Vector3(),side=new Vector3(),step=new Vector3(),wrist=new Vector3(),reach=new Vector3(),pole=new Vector3(),bend=new Vector3(),from=new Vector3(),to=new Vector3(),F=new Vector3(),P=new Vector3(),T=new Vector3(),axis=new Vector3();
const inverse=new Quaternion(),mix=new Quaternion(),swing=new Quaternion(),frame=new Quaternion(),want=new Quaternion(),delta=new Quaternion(),matrix=new Matrix();

// nodes: the model's joints as they stand (its idle clip at the start). id: whose own gestures. Null for a body without legs or without gestures of its own.
export function createGestures({nodes,root,id,random=Math.random}){
 const own=GESTURES[id];if(!own)return null;
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),joints=[],made=new Map();
 const joint=name=>{if(made.has(name))return made.get(name);const node=named.get(name);if(!node?.parent)return null;node.rotationQuaternion??=node.rotation.toQuaternion();const o={node,base:new Quaternion(),wrote:new Quaternion(),goal:new Quaternion(),set:false};joints.push(o);made.set(name,o);return o;};
 const hips=joint('Hips'),spine=joint('Spine'),spine1=joint('Spine1'),neck=joint('Neck'),legs=['Left','Right'].map(s=>({hip:joint(s+'UpLeg'),knee:joint(s+'Leg'),foot:joint(s+'Foot'),a:0,b:0,at:new Vector3(),turn:new Quaternion(),bent:new Vector3()}));
 if(!hips||!spine||!spine1||!neck||legs.some(l=>!l.hip||!l.knee||!l.foot))return null;
 const line=[];const add=node=>{const up=[];for(let n=node;n?.computeWorldMatrix;n=n.parent)up.unshift(n);for(const n of up)if(!line.includes(n))line.push(n);};
 add(hips.node);for(const l of legs)add(l.foot.node);add(neck.node);
 // What a change of weight reads and turns. The arms and fingers are read only while something is done with them (half of all joints: 40 of 60); else they keep their mark and whoever asks builds them.
 const trunk=line.slice();
 // the body's own frame, carried by a joint: what turns that joint's rest onto the way they face
 root.computeWorldMatrix(true);const stand=node=>{node.computeWorldMatrix(true);return Quaternion.Inverse(Quaternion.Inverse(root.absoluteRotationQuaternion).multiply(node.absoluteRotationQuaternion));};
 // A hand: which way its fingers, its thumb side and its palm lie in its own frame, and what closes.
 function hand(s){
  const arm=joint(s+'Arm'),fore=joint(s+'ForeArm'),palm=joint(s+'Hand'),l=s[0];if(!arm||!fore||!palm)return null;add(palm.node);
  const at=name=>{const n=named.get(name);if(!n)return null;n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();},H=at(s+'Hand'),tip=at(s+'HandMiddle1')??at('hand_f1'+l),inner=at(s+'HandIndex1')??at(s+'HandThumb1')??at('hand_th'+l),outer=at(s+'HandPinky1')??H;if(!tip||!inner)return null;
  const f=tip.subtract(H).normalize(),t=inner.subtract(outer);t.subtractInPlace(f.scale(Vector3.Dot(t,f))).normalize();const n=Vector3.Cross(f,t),flat=new Quaternion();Quaternion.RotationQuaternionFromAxisToRef(f,t,n,flat);
  const sign=s==='Left'?1:-1,p=n.scale(sign),curl=Vector3.Cross(f,p),over=Vector3.Cross(t,p.add(f.scale(.4)).normalize()),fingers=[];
  // hand_f1/f2/th: one row of fingers; else every finger of the rig
  const closing=(name,about,share)=>{const o=joint(name);if(!o)return false;o.node.parent.computeWorldMatrix(true);fingers.push({o,axis:about.rotateByQuaternionToRef(Quaternion.Inverse(o.node.parent.absoluteRotationQuaternion),new Vector3()).normalize(),share,thumb:about===over});return true;};
  if(closing('hand_f1'+l,curl,.8)){closing('hand_f2'+l,curl,1);closing('hand_th'+l,over,1);}
  else for(const finger of ['Index','Middle','Ring','Pinky','Thumb'])for(let k=1;k<4;k++)closing(s+'Hand'+finger+k,finger==='Thumb'?over:curl,finger==='Thumb'?(k===1?.5:.6):(k===1?.75:1)*(finger==='Index'?.92:1));
  for(const f1 of fingers)add(f1.o.node);
  return {side:s,sign,arm,fore,palm,chain:[arm.node,fore.node,palm.node,...fingers.map(f1=>f1.o.node)],fingers,local:Quaternion.Inverse(Quaternion.Inverse(palm.node.absoluteRotationQuaternion).multiply(flat))};
 }
 // The arm that goes: its elbow a hinge, its hand's turn the forearm's and the wrist's together (joint-settle.js).
 const skin=root.getChildMeshes?.(false).find(mesh=>mesh.skeleton?.bones.some(bone=>/LeftForeArm$/.test(bone.name)))?.skeleton,settle=skin?createJointSettle(bonesOf({skeletons:[skin]}),{hinge:HINGES[id==='elena'?'moonforest-apprentice-elena':id==='rika'?'warrior':'moonforest-'+id]??null,kept:true}):null,HOW={legs:false,only:0};
 const sides={Left:hand('Left'),Right:hand('Right')},carried=new Map(),shoulders={Left:joint('LeftShoulder'),Right:joint('RightShoulder')},acts=[];
 for(const [name,g] of Object.entries(own)){if(g.hand){const on=joint(g.hand.on);if(!on||!sides[g.hand.side])continue;if(!carried.has(on))carried.set(on,stand(on.node));}if(g.roll&&(!shoulders[g.roll.side]||!sides[g.roll.side]))continue;acts.push({name,g,on:g.hand?joint(g.hand.on):null});}
 for(const node of line)node.computeWorldMatrix(true);
 // everything the spine carries: brought up to date after it has turned
 const upper=line.filter(node=>node!==spine1.node&&node.isDescendantOf(spine1.node)),chestUp=upper.filter(node=>trunk.includes(node));
 const place=new Vector3(),placed=new Vector3();let moved=false;

 // ---- the joints ----
 const undo=()=>{for(const o of joints){if(o.set&&o.node.rotationQuaternion.equals(o.wrote))o.node.rotationQuaternion.copyFrom(o.base);o.set=false;}if(moved&&hips.node.position.equals(placed))hips.node.position.copyFrom(place);moved=false;};
 const keep=()=>{for(const o of joints)if(o.set)o.wrote.copyFrom(o.node.rotationQuaternion);if(moved)placed.copyFrom(hips.node.position);};
 const take=o=>{if(!o.set){o.base.copyFrom(o.node.rotationQuaternion);o.set=true;}};
 const fresh=node=>{node.markAsDirty();node.computeWorldMatrix();};
 // turned in the world, on top of the pose; its parent and itself are up to date
 function turn(o,q){take(o);const {node}=o;q.multiplyToRef(node.absoluteRotationQuaternion,mix);Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(mix,node.rotationQuaternion);node.rotationQuaternion.normalize();fresh(node);}
 const about=(o,way,angle)=>{if(!angle)return;Quaternion.RotationAxisToRef(way,angle,swing);turn(o,swing);};
 function face(o,q){take(o);const {node}=o;Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(q,node.rotationQuaternion);node.rotationQuaternion.normalize();fresh(node);}
 // One link of a limb turned so that its end lies the way of `goal` (a point), by the shortest way.
 function point(o,end,goal){const p=o.node.getAbsolutePosition();from.copyFrom(end.node.getAbsolutePosition()).subtractInPlace(p);to.copyFrom(goal).subtractInPlace(p);if(from.lengthSquared()<1e-9||to.lengthSquared()<1e-9)return;from.normalize();to.normalize();Quaternion.FromUnitVectorsToRef(from,to,swing);turn(o,swing);fresh(end.node);}
 // Two links from o to `goal`: where the joint between them goes, the side it bends to given by `pole`.
 function between(o,goal,a,b){
  const p=o.node.getAbsolutePosition();reach.copyFrom(goal).subtractInPlace(p);const far=Math.min(reach.length(),(a+b)*.9999);reach.normalize();
  pole.subtractInPlace(bend.copyFrom(reach).scaleInPlace(Vector3.Dot(pole,reach)));if(pole.lengthSquared()<1e-10)pole.copyFrom(ahead);pole.normalize();
  const c=clamp((a*a+far*far-b*b)/(2*a*far),-1,1),s=Math.sqrt(1-c*c);bend.copyFrom(reach).scaleInPlace(a*c).addInPlace(pole.scaleInPlace(a*s)).addInPlace(p);return bend;
 }

 // ---- the weight ----
 function shift(amount,dip,size,whole){
  const w=WEIGHT,m=Math.min(1,Math.abs(amount)*3);
  for(const l of legs){
   const H=l.hip.node.getAbsolutePosition(),K=l.knee.node.getAbsolutePosition(),A=l.foot.node.getAbsolutePosition();l.at.copyFrom(A);l.turn.copyFrom(l.foot.node.absoluteRotationQuaternion);l.a=Vector3.Distance(H,K);l.b=Vector3.Distance(K,A);
   // the side the knee bends to: as the clip has it, and ahead over the foot as soon as it has to bend
   reach.copyFrom(A).subtractInPlace(H);const t=Vector3.Dot(K.subtractToRef(H,step),reach)/Math.max(1e-9,reach.lengthSquared());l.bent.copyFrom(step).subtractInPlace(reach.scaleInPlace(t)).scaleInPlace(1-m);l.bent.addInPlace(to.copyFrom(ahead).scaleInPlace(w.knee*size*m));
   step.copyFrom(side).scaleInPlace((l===legs[0]?1:-1)*.22*w.knee*size*m);l.bent.addInPlace(step);
  }
  // over the leg that carries, the other side of the pelvis lower and a little ahead
  Quaternion.RotationAxisToRef(ahead,amount*w.tip,swing);Quaternion.RotationAxisToRef(UP,amount*w.turn,delta);delta.multiplyToRef(swing,swing);turn(hips,swing);
  step.copyFrom(side).scaleInPlace(amount*w.over*size);let sink=dip*size;
  for(const l of legs){fresh(l.hip.node);const H=l.hip.node.getAbsolutePosition(),x=H.x+step.x-l.at.x,z=H.z+step.z-l.at.z,long=(l.a+l.b)*w.straight,tall=Math.sqrt(Math.max(0,long*long-x*x-z*z));sink=Math.max(sink,H.y-l.at.y-tall);}
  step.y-=sink;
  if(!moved){place.copyFrom(hips.node.position);moved=true;}
  hips.node.parent.getWorldMatrix().invertToRef(matrix);Vector3.TransformNormalToRef(step,matrix,to);hips.node.position.addInPlace(to);fresh(hips.node);
  for(const l of legs){fresh(l.hip.node);fresh(l.knee.node);fresh(l.foot.node);pole.copyFrom(l.bent);between(l.hip,l.at,l.a,l.b);wrist.copyFrom(bend);point(l.hip,l.knee,wrist);fresh(l.foot.node);point(l.knee,l.foot,l.at);face(l.foot,l.turn);}
  // the spine takes it back, a little more than all of it, and the head is level again
  fresh(spine.node);about(spine,ahead,-amount*w.tip*w.back*.55);about(spine,UP,-amount*w.turn*.45);fresh(spine1.node);about(spine1,ahead,-amount*w.tip*w.back*.45);about(spine1,UP,-amount*w.turn*.4);
  const above=whole?upper:chestUp;for(let i=0;i<above.length;i++)fresh(above[i]);
  about(neck,ahead,amount*w.tip*w.neck);
 }

 // ---- a hand goes somewhere ----
 const part=(o,weight)=>{o.goal.copyFrom(o.node.rotationQuaternion);Quaternion.SlerpToRef(o.base,o.goal,weight,o.node.rotationQuaternion);fresh(o.node);};
 function lay(act,t,f,size){
  const weight=envelope(t,act.g)*f,late=envelope(t-.12,act.g)*f,swung=envelope(t,act.g,act.g.hand.first)*f;
  const {g,on}=act,h=g.hand,o=sides[h.side],{arm,fore,palm}=o,gone=clamp((t-g.in*.8)/(g.hold+g.in*.2),0,1),way=ease(gone);
  // where, and which way the hand lies there, in the frame the thing hangs in
  on.node.absoluteRotationQuaternion.multiplyToRef(carried.get(on),frame);frame.normalize();
  wrist.copyFromFloats(h.at[0]+h.move[0]*way,h.at[1]+h.move[1]*way,h.at[2]+h.move[2]*way).scaleInPlace(size).rotateByQuaternionToRef(frame,wrist);wrist.addInPlace(on.node.getAbsolutePosition());
  F.copyFromFloats(h.fingers[0],h.fingers[1],h.fingers[2]).rotateByQuaternionToRef(frame,F);F.normalize();P.copyFromFloats(h.palm[0],h.palm[1],h.palm[2]).rotateByQuaternionToRef(frame,P);P.subtractInPlace(axis.copyFrom(F).scaleInPlace(Vector3.Dot(P,F))).normalize();
  const over=o.sign*along(h.turn,clamp((t-g.in*.9)/g.hold,0,1));if(over){Quaternion.RotationAxisToRef(F,over,swing);P.rotateByQuaternionToRef(swing,P);}
  if(o.sign>0)Vector3.CrossToRef(P,F,T);else Vector3.CrossToRef(F,P,T);T.normalize();Vector3.CrossToRef(F,T,axis);Quaternion.RotationQuaternionFromAxisToRef(F,T,axis,want);want.multiplyToRef(o.local,want);
  // the whole way first, then each joint as much of it as it is time for
  const S=arm.node.getAbsolutePosition(),E=fore.node.getAbsolutePosition(),W=palm.node.getAbsolutePosition(),a=Vector3.Distance(S,E),b=Vector3.Distance(E,W);
  pole.copyFromFloats(h.elbow[0],h.elbow[1],h.elbow[2]).rotateByQuaternionToRef(frame,pole);between(arm,wrist,a,b);step.copyFrom(bend);point(arm,fore,step);fresh(palm.node);point(fore,palm,wrist);
  // most of the hand's turn about the forearm is made by the forearm
  Quaternion.InverseToRef(palm.node.absoluteRotationQuaternion,inverse);want.multiplyToRef(inverse,delta);if(delta.w<0)delta.scaleInPlace(-1);axis.copyFrom(palm.node.getAbsolutePosition()).subtractInPlace(fore.node.getAbsolutePosition()).normalize();
  about(fore,axis,clamp(2*Math.atan2(delta.x*axis.x+delta.y*axis.y+delta.z*axis.z,delta.w),-2.2,2.2)*.6);fresh(palm.node);face(palm,want);
  part(arm,swung);about(arm,ahead,o.sign*h.clear*4*weight*(1-weight));fresh(fore.node);part(fore,weight);part(palm,late);
  if(settle){HOW.only=o.sign>0?0:1;settle.apply(Math.min(1,weight*4),HOW);}
  const closed=h.curl*late,thumb=h.thumb*late;
  for(const f of o.fingers){take(f.o);const {node}=f.o;Quaternion.RotationAxisToRef(f.axis,(f.thumb?thumb:closed)*f.share,swing);swing.multiplyToRef(node.rotationQuaternion,node.rotationQuaternion);fresh(node);}
 }
 // A shoulder goes up, back and down again; the arm hangs from it.
 function roll(g,t,weight){
  const r=g.roll,o=shoulders[r.side],arm=sides[r.side].arm,s=r.side==='Left'?1:-1,q=ease(clamp(t/(g.in+g.hold+g.out),0,1))*Math.PI*2,up=(1-Math.cos(q))*.5*r.up*weight,back=(Math.sin(q-1.0)+Math.sin(1.0))*.5*r.back*weight;
  fresh(o.node);Quaternion.RotationAxisToRef(ahead,s*up,swing);Quaternion.RotationAxisToRef(UP,s*back,delta);delta.multiplyToRef(swing,delta);turn(o,delta);fresh(arm.node);
  about(arm,ahead,-s*up*r.hang);about(arm,UP,-s*back*r.hang);for(const node of sides[r.side].chain)if(node!==arm.node)fresh(node);
 }

 // ---- when ----
 let next=WAIT.first+random()*WAIT.firstSpread,sway=0,swayFrom=0,swayTo=0,swayTime=WEIGHT.seconds,act=null,time=0,last=null,lastOwn=null,melting=false,left=1;
 function reset(){sway=swayFrom=swayTo=0;swayTime=WEIGHT.seconds;act=null;time=0;melting=false;left=1;next=WAIT.first+random()*WAIT.firstSpread;out.yaw=out.pitch=out.tilt=out.lids=0;out.busy=false;}
 function start(name){
  next=WAIT.next+random()*WAIT.spread;last=name;
  if(name==='weight'){swayFrom=sway;const much=WEIGHT.least+(1-WEIGHT.least)*random();swayTo=swayTo>0?-much:swayTo<0?much:random()<.5?-much:much;swayTime=0;return true;}
  const one=acts.find(a=>a.name===name);if(!one)return false;act=one;time=0;lastOwn=name;return true;
 }
 function choose(){
  if(last&&last!=='weight'&&random()>WAIT.own||!acts.length)return 'weight';
  // something of their own, not what they did last
  let n=0;for(const a of acts)if(a.name!==lastOwn&&!(barred&&barred(a.name)))n++;if(!n)return last==='weight'?null:'weight';let k=Math.floor(random()*n);for(const a of acts)if(a.name!==lastOwn&&!(barred&&barred(a.name))&&k--===0)return a.name;return 'weight';
 }
 let barred=null;
 // yaw, pitch, tilt: what the head does with it; lids: how far the eyes are lowered; busy: something of their own is going on.
 const out={
  get acts(){return acts;},get swayTo(){return swayTo;},start,reset,undo,
  // The pose has been written anew with all of it in it: nothing to take back.
  forget(){for(const o of joints)o.set=false;moved=false;},
  yaw:0,pitch:0,tilt:0,lids:0,busy:false,
  // built: this update has brought these joints (from the world down to the neck) up to date, in the turns they have now.
  trunk,built:false,
  // Which of them cannot be done now: name => true.
  set barred(ask){barred=ask;},
  get state(){return {sway,act:act?.name??null,time,next,melting,left,last};},
  // quiet: they may; cut: the pose under this is a blend that has it all in it already.
  update(seconds,quiet,cut=false){
   out.built=false;
   if(cut){if(sway||act||melting||swayTime<WEIGHT.seconds)reset();next=Math.max(next,WAIT.first);return;}
   const live=sway!==0||act!==null||swayTime<WEIGHT.seconds;
   if(!quiet)melting=live;
   if(melting){left-=seconds/MELT;if(left<=0){reset();return;}}
   else if(!live&&!quiet){next=Math.max(next,WAIT.first);return;}
   if(quiet&&!melting&&!act&&(next-=seconds)<=0){const name=choose();if(name)start(name);else next=WAIT.next;}
   if(swayTime<WEIGHT.seconds)swayTime=Math.min(WEIGHT.seconds,swayTime+seconds);const u=swayTime/WEIGHT.seconds;sway=swayFrom+(swayTo-swayFrom)*ease(u);
   if(act){time+=seconds;if(time>=act.g.in+act.g.hold+act.g.out){act=null;}}
   out.busy=act!==null;if(!act){out.yaw=out.pitch=out.tilt=out.lids=0;}
   if(!act&&!sway&&u>=1)return;
   const f=melting?ease(left):1,size=Math.abs(root.absoluteScaling.y)||1;
   const whole=!spare||act!==null,ask=whole?line:trunk;ask[0].computeWorldMatrix(true);for(let i=1;i<ask.length;i++)fresh(ask[i]);
   root.getDirectionToRef(FORWARD,ahead);ahead.y=0;ahead.normalize();Vector3.CrossToRef(UP,ahead,side);
   if(sway||u<1)shift(sway*f,WEIGHT.dip*Math.sin(Math.PI*u)*f,size,whole);
   if(act){
    const {g}=act;
    if(g.hand)lay(act,time,f,size);if(g.roll)roll(g,time,f);
    // the eyes go first
    const look=envelope(Math.min(time+.18,g.in+g.hold+g.out),g)*f;out.yaw=g.head[0]*look;out.pitch=g.head[1]*look;out.tilt=g.head[2]*look;out.lids=g.lids*look;
   }
   keep();out.built=spare;
  },
 };
 return out;
}
