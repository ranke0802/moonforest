// A hand on an animal of the village, and something to eat held out to it (user 2026-12-29: "마을에 있는 동물들 쓰다듬기 모션 및 쓰다듬기,먹이주기 액션 추가해줘").
// Whoever is played goes down where she stands, lays the palm of her right hand on its head and strokes it twice, there and back; or holds the food out low, palm up, and it
// eats from her hand. The pose is made here and laid over whatever stance is drawn; nothing of it is kept.
//  - The feet stay where they are. Rika and Joachim go down on the balls of their feet (hips lowered, each leg bent anew from hip to ankle). Elena's skirt does not go over
//    raised knees (skirt-legs.js), so she kneels as she does at a herb (party/party-gather.js), over her own toes.
//  - Where the palm goes is the animal's own: STROKES, measured on the skinned models (tests/v04-pet-touch.test.js measures them again), carried by its head as it moves.
//  - Elbow, wrist, knee: party/party-poses.js createActorPose and joint-settle.js, as in every told scene. Nothing is made per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createActorPose,POSES} from './party/party-poses.js';
import {createJointLine} from '../pose-matrices.js';
import {createEyes} from './eye-line.js';

const m=name=>'mixamorig:'+name,D=Math.PI/180;
// Seconds: down, at it, up again; melt: broken off.
export const TOUCH=Object.freeze({pet:Object.freeze({down:.98,hold:1.7,up:1.02}),feed:Object.freeze({down:1.0,hold:2.1,up:1.1}),knees:.48,melt:.24,strokes:2});
// knees: she goes down on them, which takes longer both ways.
// How the fingers point over what is held out: radians down, over a high animal and over a low one.
export const HELD=Object.freeze([.62,1.0]);
export const touchSeconds=(mode,knees=false)=>TOUCH[mode].down+TOUCH[mode].hold+TOUCH[mode].up+(knees?2*TOUCH.knees:0);
// In the animal's own metres (it looks along +z, at her): the middle of the palm goes from `from` to `to` [up, ahead] over its head, higher by `arch` between them (a head is round), `aside` to its left, where the
// palm has room between the ears; the fingers point `slope` radians down toward its back, more at the end than at the beginning. The way lies on the fur (2026-12-31: until then it ran 2 to 4 cm over it, and only a finger
// touched). mouth: where its mouth is when it eats [up, ahead], bow: how far neck and head go down for that. away: metres from her to its middle, for a hand on it and
// for a hand before it: of somebody on the balls of her feet, and on her knees (then her skirt lies before her, and it stands beyond the hem).
export const STROKES=Object.freeze({
 'adventurer-dog':Object.freeze({from:Object.freeze([.536,.132]),to:Object.freeze([.517,.058]),arch:.005,aside:.020,slope:Object.freeze([11*D,21*D]),mouth:Object.freeze([.35,.317]),bow:.30,away:Object.freeze([.72,.92]),held:Object.freeze([.785,.955])}),
 'scarf-cat':Object.freeze({from:Object.freeze([.379,.105]),to:Object.freeze([.332,.041]),arch:.010,aside:.012,slope:Object.freeze([24*D,45*D]),mouth:Object.freeze([.235,.230]),bow:.34,away:Object.freeze([.64,.88]),held:Object.freeze([.675,.878])}),
 'courier-bird':Object.freeze({from:Object.freeze([.254,.041]),to:Object.freeze([.211,.001]),arch:.001,aside:.009,slope:Object.freeze([46*D,56*D]),mouth:Object.freeze([.165,.172]),bow:.16,away:Object.freeze([.47,.83]),held:Object.freeze([.52,.875])}),
 'map-mouse':Object.freeze({from:Object.freeze([.230,.021]),to:Object.freeze([.197,-.014]),arch:.006,aside:.012,slope:Object.freeze([46*D,60*D]),mouth:Object.freeze([.150,.115]),bow:.18,away:Object.freeze([.45,.785]),held:Object.freeze([.47,.83])}),
});
// Whose hand it is. palm: from the wrist to the middle of the palm's skin, metres along the fingers, to the thumb's side, out of the palm; open: how far each joint of the fingers is opened from how the model was made, radians, so that they do not
// come down before the palm does; food: the same to what she holds out between her fingers. kneel: on her knees, else on the balls of the feet.
// drop: how far the hips go down; back: and back; heels: how far the heels come up (radians); each knee goes the way its foot points. bow: how far the back bends, over a high animal and over a low one. far: how much farther off
// it stands for a stroke and for food (longer legs).
export const HANDS=Object.freeze({
 rika:Object.freeze({palm:Object.freeze([.078,0,.037]),open:.3,food:Object.freeze([.150,.010,.034]),drop:.36,back:.02,heels:Object.freeze([.44,.86]),bow:Object.freeze([.66,1.10]),aside:.40}),
 joachim:Object.freeze({palm:Object.freeze([.088,0,.047]),food:Object.freeze([.160,.010,.050]),drop:.54,back:.02,heels:Object.freeze([.56,1.04]),bow:Object.freeze([.92,1.55]),aside:.56,far:Object.freeze([.01,.08])}),
 elena:Object.freeze({palm:Object.freeze([.075,0,.0155]),open:.2,food:Object.freeze([.112,.010,.022]),kneel:true,bow:Object.freeze([.55,1.98]),aside:.20}),
});
// How far before the ball of the foot the knee comes to be, and how far out the hand swings, metres.
const KNEE=.14,ARC=.12,SOFT=.80;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
/** Metres from her to the middle of the animal. */
export const touchAway=(who,id,mode)=>STROKES[id][mode==='pet'?'away':'held'][HANDS[who].kneel?1:0]+(HANDS[who].far?.[mode==='pet'?0:1]??0);
/** Where the middle of the palm is on it and how the fingers point there, along 0..1 (touchAt): {up, ahead, aside, slope}. */
export function strokeAt(out,id,along){const S=STROKES[id],k=along;out.up=S.from[0]+(S.to[0]-S.from[0])*k+S.arch*4*k*(1-k);out.ahead=S.from[1]+(S.to[1]-S.from[1])*k;out.aside=S.aside;out.slope=S.slope[0]+(S.slope[1]-S.slope[0])*k;return out;}
/** How low the animal is to her hand: 0 as high as the dog's head, 1 as low as the mouse. */
export const touchDeep=(id,mode)=>clamp(((mode==='pet'?.55:.50)-(mode==='pet'?STROKES[id].from[0]:STROKES[id].mouth[0]))/.32,0,1);
const ease=(from,to,t)=>{const k=Math.max(0,Math.min(1,(t-from)/(to-from)));return k*k*(3-2*k);};
// Where the body is in it at `t` seconds: how far down (low), how far the hand is at its place (firm), how far the stroke is (0 the front of the head, 1 the back; again and again), whether
// she is on her way up, and which pose she is on the way to. Written into `out`.
export function touchAt(out,mode,t,knees=false){
 const T=TOUCH[mode],more=knees?TOUCH.knees:0,down=T.down+more,off=down+T.hold,end=off+T.up+more;out.low=ease(0,down*.94,t)*(1-ease(off+.05,end,t));out.firm=ease(knees?.16:0,down,t)*(1-ease(off,end-more*.25,t));out.rising=t>off;
 out.stage=t>=end||t<0?'stand':t<down?knees&&t<.52?'crouch':'down':t<=off?'down':knees&&t<off+.66?'crouch':'rise';
 const u=clamp((t-down)/T.hold,0,1);out.along=mode==='pet'?.5-.5*Math.cos(u*TOUCH.strokes*Math.PI):0;out.at=u;out.holds=t>=down&&t<=off;return out;
}

// ----- the pose -----
// Rows whose numbers are written as she goes on (bone-pose.js keeps the arrays): one set a body.
function rows(kneel){
 const low=[1,.2,0],mid=[1,.3,0],high=[1,.35,0],neck=[1,.3,0],collar=[.16,.22,-1],upper=[-.80,.20,-.35],lower=[-.55,1,.15],point=[-.2,1,.05],thumb=[0,.05,1];
 const spine=[[m('RightShoulder'),m('RightArm'),collar],[m('Spine'),m('Spine1'),low],[m('Spine1'),m('Spine2'),mid],[m('Spine2'),m('Neck'),high],[m('Neck'),m('Head'),neck]];
 const arm=[[m('RightArm'),m('RightForeArm'),upper],[m('RightForeArm'),m('RightHand'),lower]];
 const reach={points:{right:point},thumbs:{right:thumb}},rise={clip:'Idle_Stand',rest:null,reach:'pet',...reach,chains:null};
 if(!kneel)return {low,mid,high,neck,collar,point,thumb,rise,down:{clip:'Idle_Stand',rest:null,reach:'pet',...reach,chains:[...spine,...arm]}};
 // A little less folded than POSES.kneel: a knee at ease goes to 145 degrees.
 const legs=['Left','Right'].flatMap(side=>{const l=side==='Left'?1:-1;return [[m(side+'UpLeg'),m(side+'Leg'),[-.56,1,.14*l]],[m(side+'Leg'),m(side+'Foot'),[-.15,-1,-.02*l]],[m(side+'Foot'),m(side+'ToeBase'),[-.3,-1,0]]];}),lap=[[m('LeftArm'),m('LeftForeArm'),[-.90,.42,.30]],[m('LeftForeArm'),m('LeftHand'),[-.42,1,-.10]]],left={points:{left:[-.45,1,-.12],right:point},thumbs:{left:[.1,.12,-1],right:thumb}};
 const crouched=['Left','Right'].flatMap(side=>{const l=side==='Left'?1:-1;return [[m(side+'UpLeg'),m(side+'Leg'),[-.62,1,.10*l]],[m(side+'Leg'),m(side+'Foot'),[-1,-.62,0]],[m(side+'Foot'),m(side+'ToeBase'),[-1,.12,0]]];});
 return {low,mid,high,neck,collar,point,thumb,rise,crouch:{clip:'Idle_Stand',rest:'all',reach:'pet',...left,chains:[...spine,...crouched,...lap,...arm]},down:{clip:'Idle_Stand',rest:'all',reach:'pet',...left,chains:[...spine,...legs,...lap,...arm]}};
}

const front=new Vector3(),side=new Vector3(),wrist=new Vector3(),palm=new Vector3(),finger=new Vector3(),thumbWay=new Vector3(),out=new Vector3(),spot=new Vector3(),way=new Vector3(),pole=new Vector3(),knee=new Vector3(),from=new Vector3(),to=new Vector3(),axis=new Vector3(),turn=new Quaternion(),world=new Quaternion(),up=new Quaternion(),inverse=new Matrix(),local=new Vector3();

/**
 * One body that can go down to an animal. id: HANDS. root: what the joints hang from (it stands on the ground and looks along +z); nodes; bones, hinge: joint-settle.js;
 * height; eyes: eye-line.js or null. own: hands of its own instead of those of `id` (another body for the same person, rika-new/touch.js). room: arm-room.js of that body: over raised knees it would take the arm for one that hangs in the cloth, and throw it aside.
 */
export function createTouchBody({id,root,nodes,bones,hinge=null,eyes=null,height=1.7,room=null,own=null}){
 const spec=own??HANDS[id],row=rows(spec.kneel===true),rig=createActorPose(root,{nodes,height,bones,hinge,eyes:eyes??createEyes(nodes,id==='rika'?'warrior':id)}),find=rig.find,sign=rig.left;
 const hips=find(m('Hips')),hand=find(m('RightHand')),chest=find(m('Spine2')),shoulder=find(m('RightArm')),fore=find(m('RightForeArm'));
 const legs=['Left','Right'].map((name,i)=>({i,l:name==='Left'?1:-1,thigh:find(m(name+'UpLeg')),shin:find(m(name+'Leg')),foot:find(m(name+'Foot')),toe:find(m(name+'ToeBase')),ankle:new Vector3(),tip:new Vector3(),ahead:new Vector3(),sole:new Quaternion(),ball:new Quaternion(),a:0,b:0}));
 if(!hips||!hand||!chest||!shoulder||!fore||legs.some(leg=>!leg.thigh||!leg.shin||!leg.foot||!leg.toe))return null;
 for(const node of [shoulder,fore,hand])node.computeWorldMatrix(true);
 const line=createJointLine(root,[hips,...legs.flatMap(leg=>[leg.thigh,leg.shin,leg.foot,leg.toe])]);
 // The fingers of the right hand laid flat, as the model was made (a stance closes them), or a little further open for a hand that lies on something: [joint, its turn on the one before].
 const flat=[],made=name=>bones.find(one=>one.name===name||one.name===m(name)),knuckle=new Vector3();{const H=made('RightHand'),F=made('RightHandMiddle1'),T=made('RightHandThumb1');if(H?.restP&&F?.restP&&T?.restP){F.restP.subtractToRef(H.restP,out);out.normalize();T.restP.subtractToRef(H.restP,knuckle);knuckle.subtractInPlace(out.scaleToRef(Vector3.Dot(knuckle,out),from));knuckle.normalize();}}
 for(const row2 of bones){if(!/^RightHand(Thumb|Index|Middle|Ring|Pinky)[1-3]$|^hand_(f1|f2|th)R$/.test(row2.name))continue;const above=bones.find(one=>one.node===row2.node.parent);if(!above?.restQ||!row2.restQ)continue;
  const open=Quaternion.Inverse(above.restQ).multiply(row2.restQ).normalize(),laid=open.clone();if(spec.open&&!/Thumb|thR$/.test(row2.name)){const own=new Vector3();knuckle.rotateByQuaternionToRef(Quaternion.Inverse(above.restQ),own);Quaternion.RotationAxis(own,-spec.open).multiplyToRef(open,laid);laid.normalize();}flat.push({node:row2.node,open,laid});}
 const arm=spec.kneel?null:room?.sides?.find(one=>one.up===shoulder)??null;
 const reach={left:null,right:wrist},asked={look:null,facing:0,seconds:.45,firm:0,reach:null},gone=new Vector3(),joint=new Vector3();const arms=Vector3.Distance(shoulder.absolutePosition,fore.absolutePosition)+Vector3.Distance(fore.absolutePosition,hand.absolutePosition);let raise=0,pose=null,aim=.06,dip=.6;
 const place=(node,q)=>{node.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(q,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();node.computeWorldMatrix();};
 const swing=(node,a,b)=>{Quaternion.FromUnitVectorsToRef(a,b,turn);turn.multiplyToRef(node.absoluteRotationQuaternion,world);place(node,world);};
 // The two bones of a leg from the hip to where its ankle is to be, the knee over the foot.
 function bend(leg){
  const S=leg.thigh.absolutePosition;leg.ankle.subtractToRef(S,way);const far=Math.min(way.length(),(leg.a+leg.b)*.9995);way.normalize();
  pole.copyFrom(leg.ahead);pole.subtractInPlace(way.scaleToRef(Vector3.Dot(pole,way),from));pole.normalize();
  const c=clamp((leg.a*leg.a+far*far-leg.b*leg.b)/(2*leg.a*far),-1,1),s=Math.sqrt(1-c*c);knee.copyFrom(way).scaleInPlace(c).addInPlace(pole.scaleInPlace(s));knee.normalize();
  leg.shin.absolutePosition.subtractToRef(S,from);from.normalize();swing(leg.thigh,from,knee);
  leg.shin.computeWorldMatrix();leg.foot.markAsDirty();leg.foot.computeWorldMatrix();leg.foot.absolutePosition.subtractToRef(leg.shin.absolutePosition,from);from.normalize();leg.ankle.subtractToRef(leg.shin.absolutePosition,to);to.normalize();swing(leg.shin,from,to);
  leg.foot.markAsDirty();leg.foot.computeWorldMatrix();
 }
 // Down on the balls of the feet: k 0..1.
 function sink(k){
  for(const leg of legs){leg.ankle.copyFrom(leg.foot.absolutePosition);leg.tip.copyFrom(leg.toe.absolutePosition);leg.sole.copyFrom(leg.foot.absoluteRotationQuaternion);leg.ball.copyFrom(leg.toe.absoluteRotationQuaternion);
   // Which way the knee goes: from where it is bent to as she stands, over to before its own toes.
   leg.foot.absolutePosition.subtractToRef(leg.thigh.absolutePosition,way);way.normalize();leg.shin.absolutePosition.subtractToRef(leg.thigh.absolutePosition,pole);pole.subtractInPlace(way.scaleToRef(Vector3.Dot(pole,way),from));if(pole.lengthSquared()>1e-6)pole.normalize();
   leg.tip.subtractToRef(leg.ankle,to);to.y=0;to.normalize();to.scaleInPlace(KNEE).addInPlace(leg.tip).subtractInPlace(leg.thigh.absolutePosition);to.y=0;to.normalize();Vector3.LerpToRef(pole,to,Math.min(1,k*2.5),leg.ahead);leg.a=Vector3.Distance(leg.thigh.absolutePosition,leg.shin.absolutePosition);leg.b=Vector3.Distance(leg.shin.absolutePosition,leg.foot.absolutePosition);}
  spot.copyFrom(hips.absolutePosition);spot.y-=spec.drop*k;spot.addInPlace(front.scaleToRef(-spec.back*k,from));hips.parent.getWorldMatrix().invertToRef(inverse);Vector3.TransformCoordinatesToRef(spot,inverse,hips.position);
  line.freshen();
  for(const leg of legs){
   // The heel comes up about the ball of the foot, square to the way the foot points.
   leg.tip.subtractToRef(leg.ankle,way);way.y=0;way.normalize();Vector3.CrossToRef(Vector3.UpReadOnly,way,axis);Quaternion.RotationAxisToRef(axis,spec.heels[leg.i]*Math.min(1,k*1.8),turn);
   leg.ankle.subtractInPlace(leg.tip).rotateByQuaternionToRef(turn,leg.ankle);leg.ankle.addInPlace(leg.tip);turn.multiplyToRef(leg.sole,leg.sole);
   bend(leg);place(leg.foot,leg.sole);leg.toe.markAsDirty();place(leg.toe,leg.ball);
  }
 }
 return {
  id,spec,rig,hand,flat,inverse:new Matrix(),get kneels(){return spec.kneel===true;},hips,legs,
  // What is turned and moved, for whoever has to put it back.
  joints(){return [...new Set([hips,...legs.flatMap(leg=>[leg.thigh,leg.shin,leg.foot,leg.toe]),...row.down.chains.map(one=>find(one[0])),...flat.map(one=>one.node),find(m('Head')),hand,chest,find(m('LeftShoulder')),find(m('LeftArm')),find(m('LeftForeArm')),find(m('LeftHand'))])].filter(Boolean);},
  end(){if(arm)arm.busy=false;},
  begin(){if(arm)arm.busy=true;rig.reset();rig.set(POSES.stand,{cut:true});pose=null;raise=0;aim=.06;dip=.6;gone.setAll(0);shoulder.computeWorldMatrix(true);joint.copyFrom(shoulder.absolutePosition);},
  // Where the palm's middle is and where it looks, for the measure.
  palmAt(at,normal,off=spec.palm){
   hand.computeWorldMatrix(true);const tip=find(m('RightHandMiddle1')),thumb=find(m('RightHandThumb1'));tip.computeWorldMatrix(true);thumb?.computeWorldMatrix(true);
   tip.absolutePosition.subtractToRef(hand.absolutePosition,finger);finger.normalize();if(thumb)thumb.absolutePosition.subtractToRef(hand.absolutePosition,thumbWay);else thumbWay.copyFrom(side);
   thumbWay.subtractInPlace(finger.scaleToRef(Vector3.Dot(thumbWay,finger),from));thumbWay.normalize();Vector3.CrossToRef(thumbWay,finger,normal);normal.scaleInPlace(sign);
   at.copyFrom(hand.absolutePosition).addInPlace(finger.scaleToRef(off[0],from)).addInPlace(thumbWay.scaleToRef(off[1],from)).addInPlace(normal.scaleToRef(off[2],from));return at;
  },
  // Once a frame over the stance that is drawn. low 0..1: how far down she is; firm 0..1: how far the hand is at `at`, where the middle of the palm is to be; slope: radians the
  // fingers point down; stage, rising: touchAt; roll: 0 a palm that lies on it, 1 fingers that hold something out; deep 0..1: how low the animal is; yaw: the way she looks; look: what she looks at.
  apply(dt,{low,firm,stage,at,slope,roll,deep,yaw,look,rising=false}){
   front.set(Math.sin(yaw),0,Math.cos(yaw));side.set(Math.cos(yaw)*sign,0,-Math.sin(yaw)*sign);
   const bow=(spec.bow[0]+(spec.bow[1]-spec.bow[0])*deep)*low;row.low[1]=bow*.72;row.mid[1]=bow;row.high[1]=bow*1.1;row.neck[1]=.12+bow*.22;row.collar[0]=.10+.10*low;row.collar[1]=.12+.20*low;
   // The palm down upon it; or the thumb a little up, and what it is given between the fingertips.
   // What holds something out points on the way of the forearm; what lies on a head lies as the head does.
   if(roll>.5)slope=clamp(dip,.25,1.15);
   const s=Math.sin(slope),c=Math.cos(slope),turned=roll*26*D,cr=Math.cos(turned),sr=Math.sin(turned);
   row.point[0]=-s;row.point[1]=c;row.point[1]=c*Math.cos(aim);row.point[2]=c*Math.sin(aim);row.thumb[0]=c*sr;row.thumb[1]=s*sr*Math.cos(aim)-cr*Math.sin(aim);row.thumb[2]=cr*Math.cos(aim)+s*sr*Math.sin(aim);
   finger.copyFrom(front).scaleInPlace(row.point[1]).addInPlace(side.scaleToRef(row.point[2],from));finger.y+=row.point[0];finger.normalize();
   thumbWay.copyFrom(front).scaleInPlace(row.thumb[1]).addInPlace(side.scaleToRef(row.thumb[2],from));thumbWay.y+=row.thumb[0];thumbWay.subtractInPlace(finger.scaleToRef(Vector3.Dot(thumbWay,finger),from));thumbWay.normalize();
   Vector3.CrossToRef(thumbWay,finger,palm);palm.scaleInPlace(sign);
   const off=roll>.5?spec.food:spec.palm;wrist.copyFrom(at).subtractInPlace(finger.scaleToRef(off[0],from)).subtractInPlace(thumbWay.scaleToRef(off[1],from)).subtractInPlace(palm.scaleToRef(off[2],from));
   // On its way there and back the hand swings out round her, not close by her own shoulder.
   {const arc=Math.sin(Math.PI*firm)*ARC;wrist.addInPlace(front.scaleToRef(arc*.7,from)).addInPlace(side.scaleToRef(-arc,from));wrist.y+=arc*.5;}
   // Near its full length the arm gives way softly (party-gather.js): else the elbow springs open and shut at the end of its reach. On its way only: in the end it is where it has to be. joint: where her shoulder was a frame ago, in this pose.
   {const S=joint,d=Vector3.Distance(S,wrist),soft=arms*SOFT;if(d>soft){const room=arms*.985-soft,to=soft+room*(1-Math.exp(-(d-soft)/room));wrist.subtractToRef(S,from);wrist.copyFrom(S).addInPlace(from.scaleInPlace((to+(Math.min(d,arms*.995)-to)*clamp(firm*8-7,0,1))/d));}}
   const want=stage==='stand'?POSES.stand:row[stage];if(want!==pose){pose=want;rig.set(want);}
   line.freshen();
   if(spec.kneel){
    for(const leg of legs)leg.tip.copyFrom(leg.toe.absolutePosition);
    const base=root.position;local.copyFrom(base);base.addInPlaceFromFloats(gone.x,raise,gone.z);root.computeWorldMatrix(true);
    asked.look=rising?null:look;asked.facing=yaw;asked.seconds=rising?stage==='rise'?.78:.64:.49;asked.firm=firm;asked.reach=low>0?reach:null;const lift=rig.apply(dt,asked);if(Number.isFinite(lift))raise+=(lift-raise)*(1-Math.exp(-dt*13));
    // Over her own toes: they stay, she goes forward onto her knees.
    let x=0,z=0;for(const leg of legs){leg.toe.computeWorldMatrix(true);x+=leg.tip.x-leg.toe.absolutePosition.x;z+=leg.tip.z-leg.toe.absolutePosition.z;}
    gone.x+=x/2;gone.z+=z/2;root.computeWorldMatrix(true);
   }else{
    if(low>0)sink(low);
    asked.look=rising?null:look;asked.facing=yaw;asked.seconds=rising?.96:.56;asked.firm=firm;asked.reach=low>0?reach:null;rig.apply(dt,asked);
    rig.settle?.apply(Math.min(1,low*4),{limbs:false});
    // The feet stand as they stood, whatever the knees asked of them.
    if(low>0)for(const leg of legs){leg.foot.computeWorldMatrix();place(leg.foot,leg.sole);leg.toe.markAsDirty();place(leg.toe,leg.ball);}
   }
   shoulder.computeWorldMatrix(true);joint.copyFrom(shoulder.absolutePosition);
   // The fingers go the way the forearm comes: else the wrist bends aside (CLAUDE.md: 20 degrees at most).
   if(firm>0){fore.computeWorldMatrix(true);hand.computeWorldMatrix(true);hand.absolutePosition.subtractToRef(fore.absolutePosition,way);const to=clamp(Math.atan2(Vector3.Dot(way,side),Vector3.Dot(way,front)),-.9,.9);aim+=(to-aim)*(1-Math.exp(-dt*9));dip+=(Math.atan2(-way.y,Math.hypot(way.x,way.z))-dip)*(1-Math.exp(-dt*9));}
   if(firm>0)for(const {node,open,laid} of flat){Quaternion.SlerpToRef(node.rotationQuaternion,roll>.5?open:laid,firm,node.rotationQuaternion);node.markAsDirty();}
  },
 };
}
