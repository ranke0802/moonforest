// How a villager's own body fights (0.4, 2026-12-24). It is the very actor who stands in the village (cast-models.js): this lays a
// pose of its own over the clip that plays there (visual.layer) and gives the body back afterwards. No second body.
//
//  - With arms in hand: the companion's recorded cuts and guard (data/party-strokes.json, party-strokes.js) carried over to this
//    skeleton (party-rig.js) from the skeleton they were recorded on (data/militia-rig.json), which stands there as numbers only.
//    On the move the legs are the walk's or the run's, the rest is the guard.
//  - Ringing, reaching for the rack, reeling, down on a knee, and the hurt side held while a wound heals: limb directions
//    (party-poses.js createActorPose).
// One per villager and map visit; allocation only when it is made and when a pose is new.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createPoseMemory,createRetarget,readPose,readRig} from '../party/party-rig.js';
import {createActorPose} from '../party/party-poses.js';
import {createJointSettle} from '../joint-settle.js';
import {readStrokes} from '../party/party-strokes.js';
import {seatOf} from './militia-arms.js';

const m=name=>'mixamorig:'+name,FADE=.2,LOWER=/^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))$/;
const RIG_URL=new URL('../data/militia-rig.json',import.meta.url),STROKES_URL=new URL('../data/party-strokes.json',import.meta.url);

// The recorded skeleton as party-rig.js reads one: joints with their bind pose over bare numbers.
export function numbersRig(data){
 const joints=[],byName=new Map();
 for(const [name,parent,above,...v] of data.joints){
  const node={name,rotationQuaternion:new Quaternion(v[10],v[11],v[12],v[13]),position:new Vector3(v[0],v[1],v[2])};
  byName.set(name,joints.length);joints.push({node,name,parent,above,scale:above,offset:node.position.clone(),restQ:new Quaternion(v[3],v[4],v[5],v[6]),restP:new Vector3(v[7],v[8],v[9]),q:new Quaternion(),p:new Vector3(),out:new Quaternion(),outP:new Vector3(),pair:-1,carry:null});
 }
 return {joints,byName,joint:name=>joints[byName.get(name)]??null,blade:Vector3.FromArray(data.blade),palm:Vector3.FromArray(data.palm)};
}
let loaded=null;
const getJson=url=>fetch(url).then(response=>{if(!response.ok)throw new Error('militia '+response.status);return response.json();});
// Both files once for the page: {rig, strokes}. Shared by all: a pose is written and carried over in one go.
export function loadDrill({json=getJson}={}){return loaded??=Promise.all([json(RIG_URL),json(STROKES_URL)]).then(([rig,strokes])=>({rig:numbersRig(rig),strokes:readStrokes(strokes)})).catch(error=>{loaded=null;throw error;});}

const limb=(side,part,first,second)=>part==='arm'?[[m(side+'Arm'),m(side+'ForeArm'),first],[m(side+'ForeArm'),m(side+'Hand'),second]]:[[m(side+'UpLeg'),m(side+'Leg'),first],[m(side+'Leg'),m(side+'Foot'),second]];
const palmTo=(side,v)=>[m(side+'Hand'),m(side+'HandMiddle1'),v];
const back=(a,b,c,d)=>[[m('Spine'),m('Spine1'),a],[m('Spine1'),m('Spine2'),b],[m('Spine2'),m('Neck'),c],[m('Neck'),m('Head'),d]];
const foot=(side,v)=>[m(side+'Foot'),m(side+'ToeBase'),v];
// [up, ahead, to the left]
export const BODY_POSES=Object.freeze({
 // The rope pulled down, and let up again.
 pull:{rest:null,chains:[...back([1,.16,0],[1,.20,0],[1,.20,0],[1,.05,0]),...limb('Right','arm',[-.55,.80,-.06],[.55,.95,.18]),...limb('Left','arm',[-.75,.70,-.02],[.10,1,-.20])]},
 reachUp:{rest:null,chains:[...back([1,.03,0],[1,.0,0],[1,-.02,0],[1,-.18,0]),...limb('Right','arm',[.45,.95,.02],[1,.55,.10]),...limb('Left','arm',[-.05,1,-.02],[.9,.75,-.10])]},
 // A hand to the shaft in the rack.
 take:{rest:null,chains:[...back([1,.10,0],[1,.14,0],[1,.14,0],[1,.10,0]),...limb('Right','arm',[-.50,.90,-.05],[.05,1,.12]),...limb('Left','arm',[-.90,.40,.12],[-.4,.9,-.1])]},
 // To the hilt behind the right shoulder.
 behind:{rest:null,chains:[...limb('Right','arm',[.70,.35,-.62],[.35,-.80,.35]),...limb('Left','arm',[-.95,.20,.20],[-.6,.7,-.2])]},
 // To the hilt at his left hip, across his belt.
 across:{rest:null,chains:[...back([1,.05,.02],[1,.07,.03],[1,.07,.02],[1,.08,.05]),...limb('Right','arm',[-.80,.62,.06],[-.22,.62,.90]),...limb('Left','arm',[-.92,-.10,.36],[-.80,.55,.10])]},
 // A blow taken.
 reel:{rest:null,chains:[...back([1,-.10,.06],[1,-.16,.10],[1,-.14,.12],[1,.24,.05]),...limb('Left','leg',[-1,.36,.12],[-1,-.22,.02]),...limb('Right','leg',[-1,-.16,-.12],[-1,-.42,-.02])]},
 // Down on the left knee, the right hand on what stands beside him, the left at his side.
 down:{rest:'all',chains:[...back([1,.22,.03],[1,.32,.05],[1,.34,.06],[1,.42,.02]),...limb('Left','leg',[-.99,.12,.14],[.09,-1,-.02]),foot('Left',[-.86,-.50,0]),...limb('Right','leg',[.13,1,-.24],[-1,-.04,-.02]),foot('Right',[-.25,1,-.10]),
  ...limb('Right','arm',[-.55,.75,-.35],[.35,.90,-.10]),...limb('Left','arm',[-.92,.10,.42],[-.30,.75,-.72])],reach:'staff',points:{right:[.05,.70,-.72]},thumbs:{right:[1,0,.1]}},
 // Hurt, on his feet: a little bent over the side he holds.
 hurt:{rest:null,chains:[...back([1,.06,.05],[1,.10,.09],[1,.09,.08],[1,.04,-.02]),...limb('Left','arm',[-.92,-.06,.44],[-.34,.42,-.92]),palmTo('Left',[-.12,-.05,-1])]},
 // The same on a bench or a cot's edge.
 hurtSit:{rest:'all',chains:[...back([1,.06,.04],[1,.14,.07],[1,.16,.06],[1,.16,-.02]),...limb('Left','leg',[-.12,1,.16],[-1,.08,.02]),...limb('Right','leg',[-.12,1,-.16],[-1,.02,-.02]),...limb('Left','arm',[-.92,-.02,.42],[-.34,.42,-.92]),palmTo('Left',[-.12,-.05,-1]),...limb('Right','arm',[-.86,.48,-.14],[-.45,1,.10])]},
});
const ease=u=>u*u*(3-2*u);
const still=Quaternion.Identity(),STRAIGHT=Object.freeze([0,0,0,0,0,0]),TURNING=26,PUSHING=3,SWUNG=Object.freeze({into:.14,back:.26});
// grip: how his own two hands go round what he holds (data/militia-grips.js), worked out on his skin. The swordsman's hilt ran 68 degrees aslant through his fists.
export function createMilitiaBody({drill,root,asset,height=1.75,grip:own=null}){
 const rig=readRig(asset),source=drill.rig,strokes=drill.strokes,hipS=source.joint('Hips').restP.y||1,hipT=rig.joint('Hips')?.restP?.y||1;
 const retarget=createRetarget(source,rig,{fit:hipS/hipT}),nodes=rig.joints.map(joint=>joint.node),actor=createActorPose(root,{nodes,height,bones:rig.joints}),knees=createJointSettle(rig.joints),KNEES={limbs:false};
 const lower=rig.joints.filter(joint=>LOWER.test(joint.name)),legs=lower.map(()=>new Quaternion()),hips=rig.joint('Hips'),hipsAt=new Vector3();
 const hand=rig.joint('RightHand'),chest=rig.joint('Spine2'),ahead=Math.sign((rig.joint('LeftToeBase')?.restP?.z??1)-(rig.joint('LeftFoot')?.restP?.z??0))||1,left=Math.sign((rig.joint('LeftArm')?.restP?.x??1)-(rig.joint('RightArm')?.restP?.x??-1))||1;
 let mode='',cut=null,fade=0,full=FADE,moving=0,raise=0,clock=Math.random()*3,known=false,last=createPoseMemory(rig),from=createPoseMemory(rig);const HANDS={hands:true},loops=['Right','Left'].map(side=>['Index1','Index3','Middle1','Middle3','Ring1','Ring3'].map(name=>source.joint(side+'Hand'+name)).filter(Boolean)),fists=[new Vector3(),new Vector3()],along=new Vector3();
 // His own way with it (data/militia-grips.js `hold`, measured on his skin 2026-12-26 so that no forearm goes through him and none is wrung), for all he does and
 // through each cut (rows evenly over its seconds): how far each elbow is swung out about the line from shoulder to hand (right, left) and the left hand turned round the shaft, in radians, then
 // how far both hands are held off him (ahead, up, to the left), in metres. roll: the right hand's turn round the shaft. lead: a pole is held as one holds a
 // pole, the left hand that far ahead of the right one; behind it, on a stout man, the left forearm went through his belly. apart: no less than
 // that between his fists on a hilt, or a stout hand is in the other one.
 const hold=own?.hold??null,ways=hold?.all??STRAIGHT,roll=hold?.roll??0,lead=hold?.lead??0,apart=hold?.apart??.12,bent=ways.slice(),asks=new Map(Object.entries(hold?.cuts??{}).map(([cut,way])=>[strokes.clips[cut],way])),clear=new Vector3();let set=false;
 function bend(stroke,at,dt){
  const rows=stroke?asks.get(stroke):null,most=set?dt:9,f=rows?Math.max(0,Math.min(.9999,at/stroke.seconds))*(rows.length-1):0,k=Math.floor(f);
  for(let i=0;i<6;i++){const to=rows?rows[k][i]+(rows[k+1][i]-rows[k][i])*(f-k):ways[i],d=to-bent[i],step=(i<3?TURNING:PUSHING)*most;bent[i]=Math.abs(d)<=step?to:bent[i]+Math.sign(d)*step;}
  set=true;clear.set(bent[5],bent[4],bent[3]).scaleInPlace(hipS/hipT);
 }
 // The left fist on the same shaft as the right one: in some cuts the swordsman's was beside it, or off the hilt for a moment.
 function onShaft(){
  for(let i=0;i<2;i++){fists[i].setAll(0);for(const joint of loops[i])fists[i].addInPlace(joint.p);fists[i].scaleInPlace(1/loops[i].length);}
  source.blade.rotateByQuaternionToRef(source.joint('RightHand').q,along);const dx=fists[0].x-fists[1].x,dy=fists[0].y-fists[1].y,dz=fists[0].z-fists[1].z,s=Math.max(apart,Math.min(Math.max(.20,apart),dx*along.x+dy*along.y+dz*along.z)),p=source.joint('LeftHand').p,x=dx-along.x*s,y=dy-along.y*s,z=dz-along.z*s,k=lead?1:Math.max(0,Math.min(1,(.42-Math.hypot(x,y,z))/.14));
  if(!through||!rightTo){p.x+=x*k;p.y+=y*k;p.z+=z*k;return;}
  // Each hand turned until the shaft lies in its hollow, and put where the shaft is: the right one at the grip, the left one s along it. The shaft stays where the cut has it.
  const right=source.joint('RightHand');source.palm.rotateByQuaternionToRef(right.q,grip);grip.addInPlace(right.p);
  const u=(fists[0].x-grip.x)*along.x+(fists[0].y-grip.y)*along.y+(fists[0].z-grip.z)*along.z;grip.x+=along.x*u;grip.y+=along.y*u;grip.z+=along.z*u;// (where his fist is on it: the recorded point is further up the hilt)
  lay(right,rightTo,grip,1,roll);if(k>0){along.scaleToRef(lead||-s,mark);mark.addInPlace(grip);lay(source.joint('LeftHand'),through,mark,k,bent[2]);}
  // Both hands and what they hold come nearer by what an arm of his is too short.
  for(let i=0;i<trunk.length;i++){const joint=trunk[i],from=source.joints[joint.pair],up=joint===hips?null:rig.joints[joint.parent];from.q.multiplyToRef(joint.carry,joint.q);if(up){joint.offset.scaleToRef(joint.above,lies).rotateByQuaternionToRef(up.q,joint.p);joint.p.addInPlace(up.p);}else{from.p.subtractToRef(from.restP,joint.p);joint.p.scaleInPlace(hipT/hipS).addInPlace(joint.restP);}}
   for(let i=0;i<reaches.length;i++)reaches[i].to.p.addInPlace(clear);
 for(let pass=0;pass<3;pass++)for(let i=0;i<reaches.length;i++){
   const {shoulder,to,long}=reaches[i];   to.p.scaleToRef(hipT/hipS,held);held.subtractInPlace(shoulder.p);const d=held.length();if(d<=long)continue;held.scaleInPlace((long/d-1)*hipS/hipT);for(let j=0;j<reaches.length;j++)reaches[j].to.p.addInPlace(held);
  }
  swing(reaches[0],bent[0]);swing(reaches[1],bent[1]);
 }
 // An elbow swung out about the line from shoulder to hand, so that the forearm need not wring itself round to the shaft.
 function swing(arm,by){
  if(!by)return;const {from,fore,to}=arm;to.p.subtractToRef(from.p,lies);if(lies.lengthSquared()<1e-8)return;Quaternion.RotationAxisToRef(lies.normalize(),by,onto);onto.multiplyToRef(from.q,mine);from.q.copyFrom(mine);onto.multiplyToRef(fore.q,mine);fore.q.copyFrom(mine);
 }
 function lay(joint,own,to,k,roll){
  own.along.rotateByQuaternionToRef(joint.q,lies);Quaternion.FromUnitVectorsToRef(lies.normalize(),along,onto);Quaternion.SlerpToRef(still,onto,k,onto);onto.multiplyToRef(joint.q,mine);joint.q.copyFrom(mine).normalize();
  if(roll){Quaternion.RotationAxisToRef(along,roll*k,onto);onto.multiplyToRef(joint.q,mine);joint.q.copyFrom(mine).normalize();}
  own.at.rotateByQuaternionToRef(joint.q,held);to.subtractToRef(held,lies);Vector3.LerpToRef(joint.p,lies,k,joint.p);
 }
 const reaches=['Right','Left'].map(side=>{const a=rig.joint(side+'Arm'),b=rig.joint(side+'ForeArm'),c=rig.joint(side+'Hand');return a&&b&&c?{shoulder:a,from:source.joint(side+'Arm'),fore:source.joint(side+'ForeArm'),to:source.joint(side+'Hand'),long:(b.offset.length()*b.above+c.offset.length()*c.above)*.985}:null;}).filter(Boolean);
 const trunk=[];for(const {shoulder} of reaches){const way=[];for(let joint=shoulder;joint;joint=joint===hips||joint.parent<0?null:rig.joints[joint.parent])way.unshift(joint);for(const joint of way)if(joint.pair>=0&&joint.carry&&!trunk.includes(joint))trunk.push(joint);}// (from the hips to his shoulders)
 // The space of a joint in metres of the model.
 const inside=(joint,v)=>v.applyRotationQuaternionInPlace(joint.restQ.clone().conjugateInPlace());
 const unit=joint=>1/(joint.scale||1);
 // Which way the hilt runs through this fist, and where it lies in it, carried over with the hand itself.
 const carried=hand.carry?hand.carry.clone().conjugateInPlace():Quaternion.Identity(),blade=source.blade.clone().applyRotationQuaternionInPlace(carried).normalize(),palm=source.palm.clone().scaleInPlace(hipT/hipS).applyRotationQuaternionInPlace(carried),knuckles=new Vector3(0,1,0).applyRotationQuaternionInPlace(carried);
 // His own two hands on it: how the fingers lie, and where the shaft runs through the left one, told in the swordsman's measure and hand.
 const lineOf=row=>row?{at:Vector3.FromArray(row.at),along:Vector3.FromArray(row.along)}:null,lines=[lineOf(own?.left),lineOf(own?.right)],turn0=new Quaternion();
 const grasp=['left','right'].flatMap(side=>Object.entries(own?.[side]?.fingers??{}).map(([name,q])=>[rig.joint((side==='left'?'Left':'Right')+'Hand'+name)?.node,Quaternion.FromArray(q)])).filter(row=>row[0]);
 if(lines[1]){Quaternion.FromUnitVectorsToRef(blade,lines[1].along,turn0);knuckles.applyRotationQuaternionInPlace(turn0);if(roll)knuckles.applyRotationQuaternionInPlace(Quaternion.RotationAxis(lines[1].along,-roll));}
 const hilt=lines[1]?.along??blade,hollow=lines[1]?.at??palm,rightTo=hand.carry&&lines[1]?{at:lines[1].at.scale(hipS/hipT).applyRotationQuaternionInPlace(hand.carry),along:lines[1].along.clone().applyRotationQuaternionInPlace(hand.carry)}:null,leftCarry=rig.joint('LeftHand')?.carry,through=lines[0]&&leftCarry?{at:lines[0].at.scale(hipS/hipT).applyRotationQuaternionInPlace(leftCarry),along:lines[0].along.clone().applyRotationQuaternionInPlace(leftCarry)}:null,held=new Vector3(),grip=new Vector3(),mark=new Vector3(),lies=new Vector3(),onto=new Quaternion(),mine=new Quaternion();
 // What he holds turns about its own line in his fists where the cut says so (party-strokes.js edge: in Alber a sword stands on its true edge, not on its flat; 2026-12-30). A pole does not.
 const fist=hand.node.getChildren(node=>node.name==='v04-fist')[0]??new TransformNode('v04-fist',hand.node.getScene());fist.parent=hand.node;fist.rotationQuaternion??=new Quaternion();let edge=0,edgeFrom=0;
 function turnFist(to){if(to===edge)return;edge=to;Quaternion.RotationAxisToRef(hilt,to,fist.rotationQuaternion);hollow.rotateByQuaternionToRef(fist.rotationQuaternion,fist.position);hollow.subtractToRef(fist.position,fist.position);fist.position.scaleInPlace(unit(hand));fist.markAsDirty();}
 const seats={
  hand:spec=>({node:fist,...seatOf(spec,hilt,knuckles,hollow,unit(hand))}),
  // At the left hip: along the blade, and its edge ahead and down. sway: how it swings on its loops (militia.js).
  hip:(spec,{grip,back:aback,out})=>{const a=aback*Math.PI/180,o=out*Math.PI/180,axis=new Vector3(left*Math.sin(o),-Math.cos(a)*Math.cos(o),-ahead*Math.sin(a)*Math.cos(o)),edge=new Vector3(0,-Math.sin(a),ahead*Math.cos(a));
   return {node:hips.node,...seatOf(spec,inside(hips,axis),inside(hips,edge),inside(hips,new Vector3(left*grip[2],grip[0],ahead*grip[1])),unit(hips))};},
  // Slung across the back: the grip over the right shoulder, the point toward the left hip.
  back:(spec,depth=.17)=>{const down=!!spec.down,a=inside(chest,new Vector3(left*(down?.52:-.42),down?-.85:.9,0)),e=inside(chest,new Vector3(left*.85,.52,0)),long=spec.reach+.2,mid=new Vector3(left*(down?-.13:.02),down?.20:-.12,-depth*ahead);return {node:chest.node,...seatOf(spec,a,e,inside(chest,mid),unit(chest)),long};},
 };
 // The side he holds when he is hurt: the hand on it, not in it (militia-grips.js `belly`: his upper arm, forearm and palm).
 const LEFT=/Left(Arm|ForeArm|Hand)$/,poses={...BODY_POSES};for(const [name,way] of Object.entries(own?.belly??{}))poses[name]={...BODY_POSES[name],chains:[...BODY_POSES[name].chains.filter(row=>!LEFT.test(row[0])),...limb('Left','arm',way[0],way[1]),palmTo('Left',way[2])]};
 return {
  root,rig,seats,left,
  // A weapon that stands beside him: grip and direction in the space of his root.
  stand:(spec,grip,axis,size)=>({...seatOf(spec,axis,new Vector3(1,0,0),grip,1/size)}),
  get raise(){return raise;},get mode(){return mode;},
  // Nothing of it is left on the body.
  get done(){return mode===''&&fade<=0;},
  // Drawn over the clip that has just been sampled. what: {pose, stroke, at, arms, speed, yaw, reach}: a pose of BODY_POSES, else a
  // recorded cut at its second, else (arms) the guard. Returns true while the body is this one's own.
  draw(what,dt){
   clock+=dt;const next=what.pose?what.pose:what.stroke||what.arms?'arms':'';
   // A cut begins and ends elsewhere than in the guard: its first and last frame turned an arm by up to 170 degrees at once (measured 2026-12-26).
   const swung=next==='arms'?what.stroke??null:null;if(next===mode&&swung!==cut&&known){const was=from;from=last;last=was;fade=full=swung?SWUNG.into:SWUNG.back;edgeFrom=edge;}cut=swung;
   if(next!==mode){if(known){const was=from;from=last;last=was;fade=full=FADE;edgeFrom=edge;}if(what.pose||poses[mode])actor.set(what.pose?poses[what.pose]:null);mode=next;}
   raise=0;
   if(what.pose)raise=actor.apply(dt,{facing:what.yaw,seconds:what.pose==='reel'?.12:.24,reach:what.reach??null});
   else if(next){
    const run=what.speed>.25&&!what.stroke;moving+=((run?1:0)-moving)*Math.min(1,dt*9);const step=moving>.01;
    if(step){for(let i=0;i<lower.length;i++)legs[i].copyFrom(lower[i].node.rotationQuaternion);hipsAt.copyFrom(hips.node.position);}
    if(what.stroke)what.stroke.write(source,Math.min(what.at,what.stroke.seconds));else strokes.guard(source,clock);
    bend(what.stroke,what.at,dt);readPose(source);onShaft();retarget.apply(1,HANDS);for(let i=0;i<grasp.length;i++)grasp[i][0].rotationQuaternion.copyFrom(grasp[i][1]);
    if(step){const k=ease(Math.min(1,moving));for(let i=0;i<lower.length;i++){const q=lower[i].node.rotationQuaternion;Quaternion.SlerpToRef(q,legs[i],k,q);lower[i].node.markAsDirty();}Vector3.LerpToRef(hips.node.position,hipsAt,k,hips.node.position);}
    // His own legs under another man's cut: each knee folds as it is hinged (joint-settle.js; the arms: party-rig.js).
    else knees.apply(1,KNEES);
   }else moving=0;
   if(fade>0){fade=Math.max(0,fade-dt);from.blend(ease(fade/full));}
   {const to=lead?0:swung?.edge?.(what.at)??0,by=edgeFrom-to;turnFist(fade>0?to+(by-2*Math.PI*Math.round(by/(2*Math.PI)))*ease(fade/full):to);}
   last.store();known=true;if(raise)root.position.y+=raise;
   return mode!=='';
  },
  // The body was drawn without this for a while: nothing of an old pose is blended in.
  forget(){known=set=false;fade=0;mode='';moving=0;},
 };
}
