// Wide sleeves on arms that move (user 2026-12-23: "팔 부분은 관절과 천이 하나로 움직이는거 같은데"). The arm inside follows its bones; the sleeve hangs on
// it (scripts/cast-rig/sleevew.py). At the elbow a joint turns half as far as the forearm, so the cloth keeps its breadth in the bend. Below it the
// sleeve may turn about the arm, and its hanging side falls by its own weight: straight down under a level forearm, back to the elbow when the hand is
// raised, late when the arm swings. With the arm hanging it is as it was painted.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// What it lies on (the skirt, the bag) never touches the swing itself: the end swings free, and where that is shown is put clear of the cloth. Until 2026-12-26 the push went
// into the swing, whose fall it never stopped: on the wagon's bench the end fell on the bag and was thrown off it again every frame, 3 cm to and fro (his phone: "팔쪽 천이
// 엄청 부들부들 떨림"). off, back: how quickly it gives way and comes back, 1/s.
// Metres on a body 1.65 high, radians. long: from the arm to the hem's lowest point. turn: most about the arm; up/down: most toward the elbow and the hand.
export const SLEEVE=Object.freeze({long:.10,pull:105,damp:9,air:.020,turn:1.7,up:1.0,down:.30,share:.85,most:.16,girth:.03,off:55,back:12});
const LIES=Object.freeze([[1,.024],[.55,.026],[1,.024]]); // how far along the hanging side, and how much air
const STEP=1/60,MAX_STEPS=4,JUMP=1.2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const qa=new Quaternion(),qf=new Quaternion(),half=new Quaternion(),turnA=new Quaternion(),turnB=new Quaternion(),tilt=new Quaternion(),inverse=new Quaternion(),above=new Quaternion();
const along=new Vector3(),side=new Vector3(),down=new Vector3(),want=new Vector3(),cuff=new Vector3(),v=new Vector3(),across=new Vector3(),axis=new Vector3();

export function createSleeves(nodes,root,{spec=SLEEVE,skirt=null}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),arms=[];
 for(const [s,l] of [['Left','L'],['Right','R']]){
  const arm=named.get(s+'Arm'),fore=named.get(s+'ForeArm'),hand=named.get(s+'Hand'),el=named.get('cloth_el'+l),a=named.get('cloth_sv'+l+'A'),b=named.get('cloth_sv'+l+'B'),c=named.get('cloth_sv'+l+'C');if(!arm||!fore||!hand||!el||!a||!b||!c)continue;
  const joints=[el,a,b,c],rests=joints.map(n=>(n.rotationQuaternion??=n.rotation.toQuaternion()).clone());
  // the way the forearm runs and the way the sleeve hangs from it, in the upright frame the cloth's joints were made in
  const run=hand.position.clone().rotateByQuaternionToRef(Quaternion.Inverse(rests[1]),new Vector3()).normalize(),hang=new Vector3(0,0,-1);hang.subtractInPlace(run.scale(Vector3.Dot(hang,run))).normalize();
  const line=[];for(let k=fore;k?.computeWorldMatrix;k=k.parent)line.unshift(k);
  arms.push({arm,fore,hand,el,a,b,c,rests,run,hang,line,end:new Vector3(),speed:new Vector3(),last:new Vector3(),aside:new Vector3(),shown:new Vector3(),live:false,turn:0,tilt:0});
 }
 if(!arms.length)return null;
 function rest(){for(const o of arms){[o.el,o.a,o.b,o.c].forEach((n,i)=>n.rotationQuaternion.copyFrom(o.rests[i]));o.live=false;}}
 const set=(node,parentWorld,worldTurn)=>{Quaternion.InverseToRef(parentWorld,inverse);inverse.multiplyToRef(worldTurn,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();};
 function update(seconds){
  if(!(seconds>0))return;const size=Math.abs(root.absoluteScaling._y)||1;
  for(let at=0;at<arms.length;at++){const o=arms[at];
   o.line[0].computeWorldMatrix(true);for(let i=1;i<o.line.length;i++){o.line[i].markAsDirty();o.line[i].computeWorldMatrix();}
   const armTurn=o.arm.absoluteRotationQuaternion,foreTurn=o.fore.absoluteRotationQuaternion;
   armTurn.multiplyToRef(o.rests[0],qa);foreTurn.multiplyToRef(o.rests[1],qf);qa.normalize();qf.normalize();
   Quaternion.SlerpToRef(qa,qf,.5,half);set(o.el,armTurn,half);
   o.run.rotateByQuaternionToRef(qf,along);o.hang.rotateByQuaternionToRef(qf,side);
   // where it would hang: across the arm, as far as the arm is not hanging itself, and along it
   const g=-along._y;down.copyFromFloats(-g*along._x,-1-g*along._y,-g*along._z);const level=down.length();if(level>1e-5)down.scaleInPlace(1/level);
   const k=smooth(.25,.70,level)*spec.share;want.copyFrom(side).scaleInPlace(1-k).addInPlace(down.scaleInPlace(k));if(want.lengthSquared()<1e-4)want.copyFrom(side);want.normalize();
   const lean=clamp(Math.atan2(g,Math.max(level,.05))*spec.share,-spec.up,spec.down)*smooth(.10,.45,level),reach=spec.long*size;
   cuff.copyFrom(o.fore.getAbsolutePosition());v.copyFrom(o.hand.getAbsolutePosition()).subtractInPlace(cuff).scaleInPlace(.8);cuff.addInPlace(v);let fresh=false;
   want.scaleInPlace(Math.cos(lean)*reach);v.copyFrom(along).scaleInPlace(Math.sin(lean)*reach);want.addInPlace(v).addInPlace(cuff);
   if(!o.live||Vector3.DistanceSquared(want,o.last)>JUMP*JUMP){o.end.copyFrom(want);o.speed.setAll(0);o.last.copyFrom(want);o.aside.setAll(0);fresh=true;o.live=true;}
   const steps=clamp(Math.round(seconds/STEP),1,MAX_STEPS),dt=Math.min(seconds,STEP*MAX_STEPS)/steps,vx=(want._x-o.last._x)/seconds,vy=(want._y-o.last._y)/seconds,vz=(want._z-o.last._z)/seconds,e=o.end,u=o.speed,l=o.last;
   for(let s=1;s<=steps;s++){const t=s/steps;
    u._x+=((l._x+(want._x-l._x)*t-vx*spec.air-e._x)*spec.pull+(vx-u._x)*spec.damp)*dt;u._y+=((l._y+(want._y-l._y)*t-vy*spec.air-e._y)*spec.pull+(vy-u._y)*spec.damp)*dt;u._z+=((l._z+(want._z-l._z)*t-vz*spec.air-e._z)*spec.pull+(vz-u._z)*spec.damp)*dt;
    e._x+=u._x*dt;e._y+=u._y*dt;e._z+=u._z*dt;}
   o.last.copyFrom(want);
   v.copyFrom(e).subtractInPlace(want);const off=v.length(),most=spec.most*size;if(off>most){v.scaleInPlace(most/off);e.copyFrom(want).addInPlace(v);}
   // it lies on the skirt and on the bag, not in them: its lowest point, and the middle of its hanging side
   const shown=o.shown.copyFrom(e);
   if(skirt?.inside){
    for(let n=0;n<LIES.length;n++){const part=LIES[n][0],air=LIES[n][1];v.copyFrom(shown).subtractInPlace(cuff).scaleInPlace(part).addInPlace(cuff);const deep=skirt.inside(v,down,spec.girth,true)+air*size;if(deep>0){down.scaleInPlace(deep/part);shown.addInPlace(down);}}
    shown.subtractToRef(e,v);const k=fresh?1:1-Math.exp(-seconds*(v.lengthSquared()>=o.aside.lengthSquared()?spec.off:spec.back));o.aside.scaleInPlace(1-k).addInPlace(v.scaleInPlace(k));shown.copyFrom(e).addInPlace(o.aside);
   }
   // from there the turn about the arm and the lean along it
   v.copyFrom(shown).subtractInPlace(cuff);const far=Vector3.Dot(v,along);across.copyFrom(along).scaleInPlace(-far).addInPlace(v);const wide=across.length();
   if(wide>.02*size){across.scaleInPlace(1/wide);Vector3.CrossToRef(side,across,axis);o.turn=clamp(Math.atan2(Vector3.Dot(axis,along),Vector3.Dot(side,across)),-spec.turn,spec.turn);o.tilt=clamp(Math.atan2(far,Math.max(wide,.45*reach)),-spec.up,spec.down+.1);}
   Quaternion.RotationAxisToRef(along,o.turn*.5,tilt);tilt.multiplyToRef(qf,turnA);set(o.a,foreTurn,turnA);
   Quaternion.RotationAxisToRef(along,o.turn,tilt);tilt.multiplyToRef(qf,turnB);set(o.b,foreTurn,turnB);
   o.hang.rotateByQuaternionToRef(turnB,across);Vector3.CrossToRef(across,along,axis);Quaternion.RotationAxisToRef(axis.normalize(),o.tilt,tilt);tilt.multiplyToRef(turnB,above);set(o.c,turnB,above);
  }
 }
 return {arms,rest,update};
}
