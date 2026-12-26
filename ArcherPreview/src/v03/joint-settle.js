// Joints and bones at the end of a pose that code has made (user 2026-12-25: "각 장면에서 손이 정상적인 각도로 꺾여있지 않은지 검수해주고 동작의 관절, 뼈,
// 근육 움직임 자연스럽게 해줘"). bone-pose.js and its like point each bone somewhere by the shortest turn; which way the bone then lies about its own
// length is left to chance, and an elbow bent sideways by up to 80 degrees came of it. Here, once a frame and last of all:
//  - the upper arm is turned about itself until the elbow's hinge lies across the plane the arm is bent in; the thigh likewise for the knee;
//  - the hand's turn is shared by the forearm and the wrist, half and half, as the radius goes round the ulna;
//  - a wrist goes no farther than a wrist goes (WRIST), the collar bone comes up with a raised arm.
// No joint is moved by it but the shoulder with its collar bone: elbow, wrist and the hand's own direction stay where they were (a hand on somebody's arm,
// round a rope or a rein), unless the wrist would have to break for it.
//
// createJointSettle(bones, {hinge, kept}): bones: rows {node, name, restQ, restP} (party-rig.js readRig joints, or bonesOf(asset)). Nothing is made per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const D=Math.PI/180;
// Radians, for the wrist: into the palm, back of the hand, thumb's side, little finger's side, and the turn of the whole hand from the elbow's hinge
// (0: the thumb where the arm folds to; `rest`: how far from there a body's own bind pose has it);
// skin: the most of it from the bind pose, so that neither elbow nor wrist wrings the sleeve by more than 40.
export const WRIST=Object.freeze({palm:66*D,back:56*D,thumb:22*D,little:30*D,turn:80*D,skin:78*D});
// Where the elbow folds to in the bind pose, learned from each body's own clips (joints/hinge.mjs, 300 to 500 bent moments each, spread under 5 degrees); [left, right].
// Whoever is not named folds ahead and a little to the front of the body.
export const HINGES=Object.freeze({
 warrior:[[-.004,.120,.993],[.004,.120,.993]],
 'moonforest-apprentice-elena':[[.344,.041,.938],[-.200,.022,.980]],'moonforest-fallen-elena':[[.163,.017,.987],[-.154,.015,.988]],'moonforest-joachim':[[-.074,.007,.997],[.092,.003,.996]],
 'moonforest-coachman':[[0,-.557,.830],[0,-.607,.795]],'moonforest-halian':[[.017,.104,.995],[-.018,.111,.994]],
});
const ANY=Object.freeze([[.19,.16,.97],[-.20,.16,.97]]);
// The collar bone's share of what an arm is raised over 60 degrees, and the most of it.
const SPLAY=35*D,ANKLE=Object.freeze({down:52*D,up:33*D}),STEP=Object.freeze({arm:34*D,leg:21*D});
// The turn of a limb about itself from the frame before: o.askew, as much of it as is sure.
const steadied=o=>{const last=o.last??0,sure=o.sure??0,to=sure>0?last+(near(o.askew,last)-last)*sure:last;const most=o.fore?STEP.arm:STEP.leg;o.last=last+clamp(to-last,-most,most);if(Math.abs(o.last)>Math.PI)o.last-=Math.sign(o.last)*2*Math.PI;return o.last;};
// One turn of one arm (i: 0 the upper arm's, 1 the forearm's) on its way to what was found: a spring that does not swing past.
const LIMB=30;
function eased(o,i,to,since){
 const s=o.way??=[NaN,0,NaN,0],k=i*2;if(!(since>=0)||!Number.isFinite(s[k])){s[k]=since>=0?to:NaN;s[k+1]=0;return to;}
 to=near(to,s[k]);const e=Math.exp(-LIMB*since),x=s[k]-to,m=(s[k+1]+LIMB*x)*since;s[k+1]=(s[k+1]-LIMB*m)*e;return s[k]=to+(x+m)*e;
}
const COLLAR=Object.freeze({from:60*D,share:.30,most:17*D});

const S=new Vector3(),E=new Vector3(),H=new Vector3(),up=new Vector3(),low=new Vector3(),v=new Vector3(),w=new Vector3(),x=new Vector3(),side=new Vector3(),palm=new Vector3(),dir=new Vector3();
const turn=new Quaternion(),qa=new Quaternion(),qf=new Quaternion(),qh=new Quaternion(),a=new Quaternion(),b=new Quaternion(),c=new Quaternion(),inverse=new Quaternion(),qr=new Quaternion(),qs=new Quaternion(),qt=new Quaternion();
const clamp=(n,lo,hi)=>n<lo?lo:n>hi?hi:n,smooth=n=>n<=0?0:n>=1?1:n*n*(3-2*n);
const square=(out,to)=>{out.subtractInPlace(to.scaleToRef(Vector3.Dot(out,to),x));const l=out.length();if(l<1e-6)return false;out.scaleInPlace(1/l);return true;};
// The angle about `axis` from one direction to another, both square to it.
const about=(from,to,axis)=>{Vector3.CrossToRef(from,to,x);return Math.atan2(Vector3.Dot(x,axis),Vector3.Dot(from,to));};
const near=(angle,to)=>{while(angle-to>Math.PI)angle-=2*Math.PI;while(angle-to<-Math.PI)angle+=2*Math.PI;return angle;};

// What a wrist is to do: what this pose says of it, what the one before said, or what it does.
const mixed=(own,to,was,j,sign,blend)=>{const start=was?was[j]*sign:own,end=to?to[j]*sign:own;return start+(end-start)*blend;};

/** The two hands of a pose, in degrees (see apply's `hands`). */
export const wrists=(left,right=left)=>Object.freeze([left,right].map(row=>row&&Object.freeze(row.map(d=>d*D))));

/** The joints of a loaded model with their bind pose: {node, name, restQ, restP}. */
export function bonesOf(asset){
 const skeleton=asset?.skeletons?.find(row=>row.bones.some(bone=>/Hips$/.test(bone.name)));if(!skeleton)return [];
 const out=[],size=new Vector3();for(const bone of skeleton.bones){const node=bone.getTransformNode?.()??bone._linkedTransformNode;if(!node)continue;const restQ=new Quaternion(),restP=new Vector3();Matrix.Invert(bone.getAbsoluteInverseBindMatrix()).decompose(size,restQ,restP);out.push({node,name:bone.name.replace(/^.*mixamorig:/,''),restQ:restQ.normalize(),restP});}
 return out;
}

export function createJointSettle(bones,{hinge=null,kept:known=false}={}){
 let kept=known;
 const at=name=>bones.find(row=>row.name===name&&row.restQ&&row.restP)??null,arms=[],legs=[],hold=[];
 const chest=at('Spine2'),way=(to,from)=>to.restP.subtract(from.restP).normalize(),local=(row,q)=>v3=>v3.clone().rotateByQuaternionToRef(Quaternion.Inverse(q??row.restQ),new Vector3());
 const relative=(up,down)=>Quaternion.Inverse(up.restQ).multiply(down.restQ).normalize();
 const across=(out,to)=>out.subtract(to.scale(Vector3.Dot(out,to))).normalize();
 for(const [i,name] of ['Left','Right'].entries()){
  const collar=at(name+'Shoulder'),arm=at(name+'Arm'),fore=at(name+'ForeArm'),hand=at(name+'Hand'),middle=at(name+'HandMiddle1')??at('hand_f2'+name[0]),lead=at(name+'HandIndex1')??at(name+'HandThumb1')??at('hand_th'+name[0]),last=at(name+'HandPinky1')??middle;
  if(arm&&fore&&hand){
   const u=way(fore,arm),f=way(hand,fore),to=across(new Vector3(...(hinge??ANY)[i]),u),bar=Vector3.Cross(to,u).normalize(),inArm=local(arm),inFore=local(fore),inHand=local(hand);
   const thumb=lead&&last?across(way(lead,last),f):across(to,f),inner=Vector3.Cross(f,thumb).scaleInPlace(i?-1:1).normalize();
   // a forearm with joints of its own that share the turn out along it (arm-anatomy.js) is not turned at the elbow as well
   arms.push({i,share:at('arm_f1'+name[0])?0:.5,collar,arm,fore,hand,own:middle?.node??null,to:inArm(to),bar:inArm(bar),f:inArm(f),u:inArm(u),foreIn:Quaternion.Inverse(Quaternion.FromUnitVectorsToRef(u,f,new Quaternion()).multiply(arm.restQ)).multiply(fore.restQ).normalize(),handIn:relative(fore,hand),along:inHand(f),thumb:inHand(thumb),palm:inHand(inner),carry:Math.asin(clamp(Vector3.Dot(f,bar),-1,1)),rest:about(to.applyRotationQuaternion(Quaternion.FromUnitVectorsToRef(u,f,new Quaternion())),thumb,f),turned:0,rolled:0,flex:0,aside:0,over:0,down:chest?Vector3.Down().rotateByQuaternionToRef(Quaternion.Inverse(chest.restQ),new Vector3()):null});
   for(const row of [arm,fore,hand])hold.push({node:row.node,q:new Quaternion()});
  }
  const thigh=at(name+'UpLeg'),shin=at(name+'Leg'),foot=at(name+'Foot'),toe=at(name+'ToeBase');
  if(thigh&&shin&&foot){const t=way(shin,thigh),s=way(foot,shin),ahead=toe?way(toe,foot):new Vector3(0,0,1);ahead.y=0;ahead.normalize();ahead.z+=1;const to=across(ahead.scale(-1),t),bar=Vector3.Cross(t,to).normalize(),inThigh=local(thigh);
   legs.push({thigh,shin,foot,toe,to:inThigh(to),bar:inThigh(bar),ahead:toe?local(shin)(way(toe,foot)):to,carry:Math.asin(clamp(Vector3.Dot(s,bar),-1,1)),rolled:0});}
 }
 const fresh=node=>node.computeWorldMatrix(!kept);
 const place=(node,q)=>{node.parent.absoluteRotationQuaternion.conjugateToRef(inverse);inverse.multiplyToRef(q,node.rotationQuaternion);node.rotationQuaternion.normalize();if(kept)node.markAsDirty();fresh(node);};
 // How far a bone is to turn about itself so that its hinge lies across the plane it and the next one are bent in. up, low: the two bones; q: the first one's turn.
 function roll(o,q){
  const bend=Math.acos(clamp(Vector3.Dot(up,low),-1,1)),sure=smooth((bend-4*D)/(10*D));o.sure=sure;o.askew=0;if(!(sure>0))return 0;
  o.to.rotateByQuaternionToRef(q,v);o.bar.rotateByQuaternionToRef(q,w);side.copyFrom(low);if(!square(side,up)||!square(v,up)||!square(w,up))return 0;
  const lean=Math.asin(clamp(Math.sin(o.carry)/Math.max(.05,Math.sin(bend)),-.6,.6)),found=Math.atan2(Vector3.Dot(side,w),Vector3.Dot(side,v)),sign=Vector3.Dot(Vector3.CrossToRef(v,w,x),up)<0?-1:1;
  // Straight, or as far aside as the limb was made: whatever lies between is the joint's own plane, and nothing is turned.
  const angle=found>Math.max(0,lean)?found-Math.max(0,lean):found<Math.min(0,lean)?found-Math.min(0,lean):0;
  o.askew=angle*sign;return o.askew*sure;
 }
 return {
  get ready(){return arms.length>0;},arms,legs,
  // Whether the caller has the joints' matrices up to date and every turn marked (arm-ik.js keepWalking), for the length of one solve.
  keep(on){kept=on===true;},
  // One arm (0 left, 1 right) laid out where a solver wants it: toward, on: which way its two bones point; hand: the hand's own turn, which stays; arm:
  // the upper arm's turn as it is, made what it ought to be; fore: the forearm's. All in one space, whichever. The hinge goes across the plane the
  // bones bend in, the hand's turn half and half to forearm and wrist.
  // since: seconds since the last one of a movement that goes on; both turns then go to what is found here as a limb does (LIMB: 1/s) instead of being there at once; below 0: at once.
  lay(k,toward,on,hand,arm,fore,since=-1){
   const o=arms[k];up.copyFrom(toward).normalize();low.copyFrom(on).normalize();qh.copyFrom(hand);qa.copyFrom(arm);
   o.u.rotateByQuaternionToRef(qa,v);v.normalize();Quaternion.FromUnitVectorsToRef(v,up,turn);turn.multiplyToRef(qa,b);qa.copyFrom(b);
   const r=eased(o,0,roll(o,qa),since);o.rolled=r;if(r){Quaternion.RotationAxisToRef(up,r,turn);turn.multiplyToRef(qa,b);qa.copyFrom(b);}
   o.u.rotateByQuaternionToRef(qa,v);v.normalize();Quaternion.FromUnitVectorsToRef(v,low,turn);turn.multiplyToRef(qa,a);a.multiplyToRef(o.foreIn,qf);qf.multiplyToRef(o.handIn,a);
   a.conjugateToRef(b);qh.multiplyToRef(b,c);const t=eased(o,1,near(near(2*Math.atan2(c.x*low.x+c.y*low.y+c.z*low.z,c.w),0),-o.rest),since);o.turned=t;
   Quaternion.RotationAxisToRef(low,t*o.share,turn);turn.multiplyToRef(qf,b);arm.copyFrom(qa).normalize();fore.copyFrom(b).normalize();
  },
  // The same in the world, and laid on the bones (sword-arms.js).
  reach(k,toward,on,hand){
   const o=arms[k];if(!o)return;fresh(o.arm.node);qr.copyFrom(o.arm.node.absoluteRotationQuaternion);this.lay(k,toward,on,hand,qr,qs);qt.copyFrom(hand);place(o.arm.node,qr);place(o.fore.node,qs);place(o.hand.node,qt);
  },
  joints(){return [...arms.flatMap(o=>[o.collar?.node,o.arm.node,o.fore.node,o.hand.node]),...legs.flatMap(o=>[o.thigh.node,o.shin.node,o.foot.node,o.toe?.node])].filter(Boolean);},
  // The collar bones, before the hands are brought to their places: raised arms take them along; the arms keep their directions.
  collars(weight=1){
   if(!chest||!(weight>0))return;fresh(chest.node);
   for(const o of arms){if(!o.collar)continue;fresh(o.collar.node);fresh(o.arm.node);fresh(o.fore.node);S.copyFrom(o.arm.node.absolutePosition);o.fore.node.absolutePosition.subtractToRef(S,up);up.normalize();
    o.down.rotateByQuaternionToRef(chest.node.absoluteRotationQuaternion,w);const raised=Math.acos(clamp(Vector3.Dot(up,w),-1,1)),lift=Math.min(COLLAR.most,Math.max(0,raised-COLLAR.from)*COLLAR.share)*weight;if(lift<1e-4)continue;
    S.subtractToRef(o.collar.node.absolutePosition,v);w.scaleInPlace(-1);if(v.lengthSquared()<1e-10)continue;v.normalize();Vector3.CrossToRef(v,w,dir);if(dir.lengthSquared()<1e-6)continue;dir.normalize();
    qa.copyFrom(o.arm.node.absoluteRotationQuaternion);Quaternion.RotationAxisToRef(dir,lift,turn);turn.multiplyToRef(o.collar.node.absoluteRotationQuaternion,b);place(o.collar.node,b);place(o.arm.node,qa);fresh(o.fore.node);}
  },
  // weight: how much of it (a clip that goes over into a pose). legs: the knees too.
  // hands: [left, right], how a hand that is at nothing lies on its forearm: [turn, bend, aside] in radians: the palm down (below 0: up), into the palm (back),
  // the thumb's side (the little finger's); from: the pose before it, blend 0..1 on the way from that. null: as the hand is.
  // only: 0 the left arm, 1 the right one, alone.
  // limbs: false: the knees only (the arms are laid by lay()).
  // steady: called for every frame of one motion: a limb that is straight for a moment keeps the turn it had, and none goes faster than STEP a frame.
  // ankles: a foot goes up and down no farther than an ankle lets it (a boot in the iron or in the air, not one that stands).
  // rolls: [left, right], the upper arm's turn where somebody has worked it out over a whole clip (joint-care.js); holds: that hand has something in it and stays.
  apply(weight=1,{legs:knees=true,hands=null,from=null,blend=1,rolls=null,holds=null,limbs=true,steady=false,ankles=false,only=-1}={}){
   if(!(weight>0))return;
   for(let k=0;limbs&&k<arms.length;k++){
    const o=arms[k],row=k*3;if(only>=0&&o.i!==only)continue;fresh(o.arm.node);fresh(o.fore.node);fresh(o.hand.node);if(weight<1)for(let j=0;j<3;j++)hold[row+j].q.copyFrom(hold[row+j].node.rotationQuaternion);
    S.copyFrom(o.arm.node.absolutePosition);E.copyFrom(o.fore.node.absolutePosition);H.copyFrom(o.hand.node.absolutePosition);E.subtractToRef(S,up);H.subtractToRef(E,low);if(up.lengthSquared()<1e-10||low.lengthSquared()<1e-10)continue;up.normalize();low.normalize();
    qa.copyFrom(o.arm.node.absoluteRotationQuaternion);qh.copyFrom(o.hand.node.absoluteRotationQuaternion);
    const own=steady?(roll(o,qa),steadied(o)):roll(o,qa),r=rolls?rolls[k]:own;o.rolled=r;if(r){Quaternion.RotationAxisToRef(up,r,turn);turn.multiplyToRef(qa,b);qa.copyFrom(b);}
    // The forearm as it lies untwisted on that hinge (folded from the upper arm's own line, a bind pose with bent elbows too), and the hand on it.
    o.u.rotateByQuaternionToRef(qa,v);v.normalize();Quaternion.FromUnitVectorsToRef(v,low,turn);turn.multiplyToRef(qa,a);a.multiplyToRef(o.foreIn,qf);qf.multiplyToRef(o.handIn,a);
    // From there to where the hand is: its turn about the forearm, then where its fingers point.
    a.conjugateToRef(b);qh.multiplyToRef(b,c);let t=2*Math.atan2(c.x*low.x+c.y*low.y+c.z*low.z,c.w);t=near(near(t,0),o.turned);if(Math.abs(t)>1.25*Math.PI)t=near(t,0);o.turned=t;
    Quaternion.RotationAxisToRef(low,t,turn);turn.multiplyToRef(a,b);o.along.rotateByQuaternionToRef(qh,dir);o.thumb.rotateByQuaternionToRef(b,side);o.palm.rotateByQuaternionToRef(b,palm);
    const flex=Math.atan2(Vector3.Dot(dir,palm),Vector3.Dot(dir,low)),aside=Math.asin(clamp(Vector3.Dot(dir,side),-1,1)),given=hands?.[k],was=from?.[k],sign=o.i?-1:1;
    const t2=mixed(t+o.rest,given,was,0,sign,blend)-o.rest,f2=mixed(flex,given,was,1,1,blend),a2=mixed(aside,given,was,2,1,blend),held=holds?.[k]===true,kept2=held?t:clamp(t2,Math.max(-WRIST.turn-o.rest,-WRIST.skin),Math.min(WRIST.turn-o.rest,WRIST.skin)),flex2=held?flex:clamp(f2,-WRIST.back,WRIST.palm),aside2=held?aside:clamp(a2,-WRIST.little,WRIST.thumb);
    o.over=Math.max(Math.abs(kept2-t2),Math.abs(flex2-f2),Math.abs(aside2-a2));o.flex=flex;o.aside=aside;
    Quaternion.RotationAxisToRef(low,kept2,turn);
    if(kept2!==t||flex2!==flex||aside2!==aside){
     turn.multiplyToRef(a,b);o.thumb.rotateByQuaternionToRef(b,side);o.palm.rotateByQuaternionToRef(b,palm);const across=Math.cos(aside2);dir.copyFrom(low).scaleInPlace(Math.cos(flex2)*across);dir.addInPlace(palm.scaleToRef(Math.sin(flex2)*across,x));dir.addInPlace(side.scaleToRef(Math.sin(aside2),x));dir.normalize();
     Quaternion.FromUnitVectorsToRef(low,dir,c);c.multiplyToRef(b,qh);
    }
    Quaternion.RotationAxisToRef(low,kept2*o.share,turn);turn.multiplyToRef(qf,b);qf.copyFrom(b);
    place(o.arm.node,qa);place(o.fore.node,qf);place(o.hand.node,qh);
    if(weight<1)for(let j=0;j<3;j++){const {node,q}=hold[row+j];Quaternion.SlerpToRef(q,node.rotationQuaternion,weight,node.rotationQuaternion);if(kept)node.markAsDirty();fresh(node);}
   }
   if(knees)for(const o of legs){
    fresh(o.thigh.node);fresh(o.shin.node);fresh(o.foot.node);S.copyFrom(o.thigh.node.absolutePosition);E.copyFrom(o.shin.node.absolutePosition);H.copyFrom(o.foot.node.absolutePosition);E.subtractToRef(S,up);H.subtractToRef(E,low);if(up.lengthSquared()<1e-10||low.lengthSquared()<1e-10)continue;up.normalize();low.normalize();
    qa.copyFrom(o.thigh.node.absoluteRotationQuaternion);const r=(steady?(roll(o,qa),steadied(o)):roll(o,qa))*weight;o.rolled=r;if(!r&&!ankles)continue;
    if(o.toe){fresh(o.toe.node);o.toe.node.absolutePosition.subtractToRef(H,dir);}qf.copyFrom(o.shin.node.absoluteRotationQuaternion);
    // Thigh and shin turn together about the thigh; the shin is then laid back on its way, and the foot points where it did.
    Quaternion.RotationAxisToRef(up,r,turn);turn.multiplyToRef(qa,b);place(o.thigh.node,b);turn.multiplyToRef(qf,a);low.rotateByQuaternionToRef(turn,v);Quaternion.FromUnitVectorsToRef(v.normalize(),low,turn);turn.multiplyToRef(a,b);place(o.shin.node,b);fresh(o.foot.node);
    if(o.toe&&dir.lengthSquared()>1e-10){dir.normalize();
     // A foot that would stand turned out of its knee by more than SPLAY goes with the knee for the rest.
     o.ahead.rotateByQuaternionToRef(b,v);side.copyFrom(dir);if(square(v,low)&&square(side,low)){const out=about(v,side,low),far=out-clamp(out,-SPLAY,SPLAY);if(far){w.copyFrom(low);if(Math.abs(low.y)>.5)w.copyFromFloats(0,Math.sign(low.y),0);Quaternion.RotationAxisToRef(w,-far,turn);dir.rotateByQuaternionToRef(turn,dir);}}
     if(ankles){o.ahead.rotateByQuaternionToRef(b,v);v.normalize();Vector3.CrossToRef(low,v,w);if(w.lengthSquared()>1e-6){w.normalize();side.copyFrom(dir);if(square(side,w)){const bent=about(v,side,w),far=bent-clamp(bent,-ANKLE.down,ANKLE.up);if(far){Quaternion.RotationAxisToRef(w,-far,turn);dir.rotateByQuaternionToRef(turn,dir);}}}}
     fresh(o.toe.node);o.toe.node.absolutePosition.subtractToRef(o.foot.node.absolutePosition,v);if(v.lengthSquared()>1e-10){Quaternion.FromUnitVectorsToRef(v.normalize(),dir,turn);turn.multiplyToRef(o.foot.node.absoluteRotationQuaternion,b);place(o.foot.node,b);}}
   }
  },
  reset(){for(const o of arms)o.turned=o.last=0;for(const o of legs)o.last=0;},
 };
}
