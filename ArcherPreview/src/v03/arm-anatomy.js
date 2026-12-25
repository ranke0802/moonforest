// Arms that move as bones, joints and muscle do (user 2026-12-25: "팔은 골격과 근육을 고려해서 움직이게 해줘"), for a model that has the helper joints
// arm_* (scripts/cast-rig/fallen/): four that share out the upper arm's turn about itself, from none at the shoulder; three that share out the
// hand's turn along the forearm (the radius goes round the ulna: none at the elbow, all of it at the wrist); one where the elbow's bone stands
// out as it folds; one for the biceps; one for the round of the shoulder; and two for the short cape, which goes with the arm, but not with the
// arm's turn about itself. Everything follows from where the arm is this frame: some forty multiplications a side, nothing is kept or made.
import BAG from './data/fallen-elena-bag.js';
import PLAIT from './data/fallen-elena-plait.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// Metres on a body 1.65 high, radians. bulge: the biceps at a full bend; tip: the elbow's bone; cape: how far its front half goes at most, and
// how much of the way its back half goes; round: the shoulder's share.
export const ARM=Object.freeze({bulge:.0045,tip:.0055,cape:2.6,back:.6,round:.5});
const names=['u0','u1','u2','u3','f1','f2','f3','ha','ti','bi','de','cf','cb'],UPPER=[['u0',0],['u1',.25],['u2',.5],['u3',.75]],FORE=[['f1',1/3],['f2',2/3],['f3',1]];
const chestTurn=new Quaternion(),armTurn=new Quaternion(),foreTurn=new Quaternion(),handTurn=new Quaternion(),inverse=new Quaternion(),local=new Quaternion(),swing=new Quaternion(),part=new Quaternion(),turn=new Quaternion(),world=new Quaternion();
const way=new Vector3(),other=new Vector3(),v=new Vector3(),NONE=Quaternion.Identity();
const twistOf=(q,axis)=>{const a=2*Math.atan2(q.x*axis.x+q.y*axis.y+q.z*axis.z,q.w);return Math.atan2(Math.sin(a),Math.cos(a));};

export function createArmAnatomy(nodes,root,{spec=ARM}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),chest=named.get('Spine2'),upright=named.get('cloth_cape'),arms=[];
 if(!chest||!upright)return null;
 const stand=(upright.rotationQuaternion??upright.rotation.toQuaternion()).clone();
 for(const [side,letter] of [['Left','L'],['Right','R']]){
  const arm=named.get(side+'Arm'),fore=named.get(side+'ForeArm'),hand=named.get(side+'Hand'),joint={};for(const n of names)joint[n]=named.get('arm_'+n+letter);
  if(!arm||!fore||!hand||names.some(n=>!joint[n]))continue;
  const rest={},base={};for(const n of names){const node=joint[n];node.rotationQuaternion??=node.rotation.toQuaternion();rest[n]=node.rotationQuaternion.clone();base[n]=node.position.clone();}
  // the two bones as they lie in the upright frame the joints were made in; ahead: where the forearm folds to
  const run=(to,held)=>to.position.clone().rotateByQuaternionToRef(Quaternion.Inverse(held),new Vector3()).normalize(),upper=run(fore,rest.u0),lower=run(hand,rest.f1),ahead=new Vector3(0,0,1);ahead.subtractInPlace(upper.scale(Vector3.Dot(ahead,upper))).normalize();
  const line=[];for(let node=hand;node?.computeWorldMatrix;node=node.parent)line.unshift(node);
  arms.push({arm,fore,hand,joint,rest,base,upper,lower,ahead,line,straight:Vector3.Dot(upper,lower),turned:0,hinge:0,bend:0,twist:0,lift:0});
 }
 if(!arms.length)return null;
 // a joint turned so that what hangs on it is turned by `to` from how it was made
 const set=(node,held,to)=>{Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(to,local);node.rotationQuaternion.copyFrom(local);node.rotationQuaternion.normalize();node.markAsDirty();};
 const shift=(node,held,from,along,far)=>{v.copyFrom(along).scaleInPlace(far).rotateByQuaternionToRef(held,v);node.position.copyFrom(from).addInPlace(v);};
 return {
  arms,stand,
  rest(){for(const o of arms){for(const n of names){o.joint[n].rotationQuaternion.copyFrom(o.rest[n]);o.joint[n].position.copyFrom(o.base[n]);}o.turned=0;}},
  update(){
   for(const o of arms){
    o.line[0].computeWorldMatrix(true);for(let i=1;i<o.line.length;i++){o.line[i].markAsDirty();o.line[i].computeWorldMatrix();}
    const {joint,rest,base}=o;chest.absoluteRotationQuaternion.multiplyToRef(stand,chestTurn);chestTurn.normalize();
    o.arm.absoluteRotationQuaternion.multiplyToRef(rest.u0,armTurn);armTurn.normalize();o.fore.absoluteRotationQuaternion.multiplyToRef(rest.f1,foreTurn);foreTurn.normalize();o.hand.absoluteRotationQuaternion.multiplyToRef(rest.ha,handTurn);handTurn.normalize();
    // the way the upper arm has swung out of hanging, and its turn about itself on top of that
    Quaternion.InverseToRef(chestTurn,inverse);inverse.multiplyToRef(armTurn,part);o.upper.rotateByQuaternionToRef(part,way);Quaternion.FromUnitVectorsToRef(o.upper,way,swing);swing.normalize();
    Quaternion.InverseToRef(swing,inverse);inverse.multiplyToRef(part,turn);let t=twistOf(turn,o.upper);while(t-o.turned>Math.PI)t-=2*Math.PI;while(t-o.turned<-Math.PI)t+=2*Math.PI;if(Math.abs(t)>3.8)t-=Math.sign(t)*2*Math.PI;o.turned=t;
    chestTurn.multiplyToRef(swing,world);for(const [n,share] of UPPER){Quaternion.RotationAxisToRef(o.upper,t*share,turn);world.multiplyToRef(turn,part);set(joint[n],rest[n],part);}
    // the cape's front goes the arm's way, its back a part of it, the round of the shoulder half
    const lift=2*Math.acos(Math.min(1,Math.abs(swing.w)));o.lift=lift;const most=spec.cape,far=lift>most*.75?most*.75+most*.25*(1-Math.exp(-(lift-most*.75)/(most*.25))):lift;
    for(const [n,to] of [['cf',far],['cb',far*spec.back],['de',lift*spec.round]]){Quaternion.SlerpToRef(NONE,swing,lift>1e-4?to/lift:0,part);chestTurn.multiplyToRef(part,turn);set(joint[n],rest[n],turn);}
    // the hand's turn, shared out along the forearm
    Quaternion.InverseToRef(foreTurn,inverse);inverse.multiplyToRef(handTurn,part);o.twist=twistOf(part,o.lower);for(const [n,share] of FORE){Quaternion.RotationAxisToRef(o.lower,o.twist*share,turn);foreTurn.multiplyToRef(turn,part);set(joint[n],rest[n],part);}
    // how far it is folded: the elbow's bone stands out behind, the biceps before
    o.upper.rotateByQuaternionToRef(armTurn,way);o.lower.rotateByQuaternionToRef(foreTurn,other);o.bend=Math.max(0,Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(way,other))))-Math.acos(Math.min(1,o.straight)));const half=Math.sin(Math.min(o.bend,Math.PI)/2);
    shift(joint.ti,rest.f1,base.ti,o.ahead,-spec.tip*half);joint.ti.rotationQuaternion.copyFrom(rest.ti);joint.ti.markAsDirty();
    shift(joint.bi,rest.u0,base.bi,o.ahead,spec.bulge*half*half);Quaternion.RotationAxisToRef(o.upper,t*.6,turn);world.multiplyToRef(turn,part);set(joint.bi,rest.bi,part);
   }
  },
 };
}

// Somebody who lies down: the skirt does not stand open round the legs like a bell, it falls in on them (the strips of skirt-legs.js, each no
// farther out than the legs hold it). After skirt.update(); on her feet or knees it does nothing.
export const FALL=Object.freeze({from:.62,to:.30,close:.80,hem:.34});
export function createGownFall(nodes,skirt,{spec=FALL}={}){
 const hips=nodes.find(node=>/(^|:)Hips$/.test(node.name)),upright=skirt?.strips?.[0];if(!hips||!upright||!nodes.some(node=>node.name==='arm_u0L'))return null;
 const up=new Vector3(),more=new Quaternion(),axis=new Vector3(),lean=new Quaternion();
 return {update(){
  hips.absoluteRotationQuaternion.multiplyToRef(upright.restA,lean);Vector3.UpReadOnly.rotateByQuaternionToRef(lean,up);const k=Math.max(0,Math.min(1,(spec.from-Math.abs(up.y))/(spec.from-spec.to)));if(!(k>0))return;
  const [need1]=skirt.need;for(let i=0;i<skirt.strips.length;i++){const s=skirt.strips[i],round=i*2*Math.PI/skirt.strips.length,held=need1[i]>0?.45:1;axis.copyFromFloats(-Math.cos(round),0,Math.sin(round));
   Quaternion.RotationAxisToRef(axis,-(Math.max(0,s.x)*(need1[i]>0?0:1)+.24*spec.close*held)*k,more);s.a.rotationQuaternion.multiplyInPlace(more).normalize();Quaternion.RotationAxisToRef(axis,-spec.hem*held*k,more);s.b.rotationQuaternion.multiplyInPlace(more).normalize();s.a.markAsDirty();s.b.markAsDirty();}
 }};
}

// The bag lies on the robe over her hip: the joints that hold the robe there carry it (data/fallen-elena-bag.js), it hangs no farther from its place at the hip than the strap
// lets it (most, metres), slides along the cloth rather than into it, and stays `off` clear of it. What the trail gave it, its swing, stays on top. After the trail.
export function createLeash(nodes,root,{seat=BAG,most=.11,off=.010,lean=.42}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),bag=named.get('cloth_bag'),hips=named.get('Hips'),joints=seat.joints.map(name=>named.get(name));if(!bag?.parent||!hips||!named.has('arm_u0L')||joints.some(node=>!node))return null;
 bag.rotationQuaternion??=bag.rotation.toQuaternion();
 const from=bag.position.clone(),still=bag.rotationQuaternion.clone().normalize(),freed=Quaternion.Inverse(still),n=seat.face.length,place=new Float32Array(n*3),normal=new Float32Array(n*3),carry=seat.carry.map(([joint,weight,...m])=>[joint,weight,Matrix.FromArray(m)]);
 const middle=new Vector3(...seat.centre),home=new Vector3(...seat.home),at=new Vector3(),to=new Vector3(),out=new Vector3(),scale=new Vector3(),shift=new Vector3(),up=new Vector3(),face=new Vector3(),turn=new Quaternion(),swing=new Quaternion(),mix=new Matrix(),part=new Matrix(),spun=new Matrix(),back=new Matrix(),sum=new Float32Array(16);
 // how far the bag's back stands out of the robe at its deepest point (metres, below zero: inside), the bag being at `m`
 function clear(m){let least=9;for(const p of seat.back){Vector3.TransformCoordinatesFromFloatsToRef(p[0],p[1],p[2],m,at);let w=0,d=0;for(let i=0;i<n;i++){const j=i*3,x=at.x-place[j],y=at.y-place[j+1],z=at.z-place[j+2],near=1/(x*x+y*y+z*z+1e-5),k=near*near*near;w+=k;d+=k*(x*normal[j]+y*normal[j+1]+z*normal[j+2]);}least=Math.min(least,d/w);}return least;}
 return {rest(){bag.position.copyFrom(from);},update(){
  const size=Math.abs(root.absoluteScaling.y)||1;freed.multiplyToRef(bag.rotationQuaternion,swing);
  for(const node of joints)node.computeWorldMatrix(true);hips.computeWorldMatrix(true);bag.parent.computeWorldMatrix(true);
  for(let i=0;i<n;i++){const f=seat.face[i],j=i*3;let x=0,y=0,z=0,a=0,b=0,c=0;for(let q=0;q<f.length;q+=8){const m=joints[f[q]].getWorldMatrix(),w=f[q+1];Vector3.TransformCoordinatesFromFloatsToRef(f[q+2],f[q+3],f[q+4],m,at);x+=at.x*w;y+=at.y*w;z+=at.z*w;Vector3.TransformNormalFromFloatsToRef(f[q+5],f[q+6],f[q+7],m,at);a+=at.x*w;b+=at.y*w;c+=at.z*w;}
   const l=Math.hypot(a,b,c)||1;place[j]=x;place[j+1]=y;place[j+2]=z;normal[j]=a/l;normal[j+1]=b/l;normal[j+2]=c/l;}
  // carried by the cloth
  sum.fill(0);for(const [joint,weight,m] of carry){m.multiplyToRef(joints[joint].getWorldMatrix(),part);const v=part.m;for(let q=0;q<16;q++)sum[q]+=v[q]*weight;}
  Matrix.FromArrayToRef(sum,0,mix);
  // no farther than the strap: along the cloth, back toward the hip
  Vector3.TransformCoordinatesToRef(middle,mix,at);let best=9,px=0,py=0,pz=0;for(let i=0;i<n;i++){const j=i*3,d=(at.x-place[j])**2+(at.y-place[j+1])**2+(at.z-place[j+2])**2;if(d<best){best=d;px=normal[j];py=normal[j+1];pz=normal[j+2];}}out.set(px,py,pz);
  Vector3.TransformCoordinatesToRef(home,hips.getWorldMatrix(),to);to.subtractInPlace(at);const far=to.length(),room=most*size;if(far>room){to.scaleInPlace(1-room/far);mix.addAtIndex(12,to.x).addAtIndex(13,to.y).addAtIndex(14,to.z);}
  // It hangs: no higher than its place at the hip, and upright in the world but for `lean`; what is in its way pushes it aside, not up.
  Vector3.TransformCoordinatesToRef(middle,mix,at);Vector3.TransformCoordinatesToRef(home,hips.getWorldMatrix(),to);if(at.y>to.y)mix.addAtIndex(13,to.y-at.y);
  Vector3.TransformCoordinatesToRef(middle,mix,at);Vector3.TransformNormalToRef(Vector3.UpReadOnly,mix,up);up.normalize();const tip=Math.acos(Math.max(-1,Math.min(1,up.y)));
  if(tip>lean){Vector3.CrossToRef(up,Vector3.UpReadOnly,to);if(to.lengthSquared()<1e-9)to.copyFromFloats(1,0,0);to.normalize();Matrix.RotationAxisToRef(to,tip-lean,spun);mix.addAtIndex(12,-at.x).addAtIndex(13,-at.y).addAtIndex(14,-at.z);mix.multiplyToRef(spun,mix);mix.addAtIndex(12,at.x).addAtIndex(13,at.y).addAtIndex(14,at.z);}
  // Aside first, by a hand's breadth at most; where the cloth itself is lifted (a raised thigh), it lies on it.
  face.copyFrom(out);out.y=0;if(out.lengthSquared()<.04){Vector3.TransformCoordinatesToRef(home,hips.getWorldMatrix(),out);out.subtractInPlace(hips.getAbsolutePosition());out.y=0;}out.normalize();
  if(!mix.decompose(scale,turn,shift))return;
  Matrix.FromQuaternionToRef(swing,spun);spun.multiplyToRef(mix,mix);
  let aside=.055*size;for(let k=0;k<7;k++){const lack=off*size-clear(mix);if(!(lack>0))break;const flat=aside>0,to=flat?out:face,push=Math.min(lack,flat?aside:.12*size);if(flat)aside-=push;mix.addAtIndex(12,to.x*push).addAtIndex(13,to.y*push).addAtIndex(14,to.z*push);}
  bag.parent.getWorldMatrix().invertToRef(back);mix.multiplyToRef(back,part);part.decompose(scale,bag.rotationQuaternion,bag.position);bag.rotationQuaternion.normalize();bag.markAsDirty();bag.computeWorldMatrix(true);
 }};
}

// The plait lies on the cape, whatever the arm under it does with it: each link is turned out so far that its end is no nearer to the cloth than it was made. After the braid's
// own swing (braid.js), which it leaves as it is.
export function createPlaitSeat(nodes,root,{seat=PLAIT,most=.50,level=-.62,ease=.004}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),joints=seat.joints.map(name=>named.get(name)),links=seat.off.map((_,i)=>named.get('cloth_br'+i));if(!named.has('arm_u0L')||!named.get('Spine2')||[...joints,...links].some(node=>!node))return null;
 const n=seat.face.length,place=new Float32Array(n*3),normal=new Float32Array(n*3),tail=new Vector3(...seat.tail),at=new Vector3(),end=new Vector3(),out=new Vector3(),was=new Vector3(),now=new Vector3(),turn=new Quaternion(),inverse=new Quaternion(),part=new Quaternion();
 const half=new Vector3(),side=new Vector3(),own=new Quaternion(),moved=new Quaternion();
 // The cloth holds it off to the front only, however the cloth is folded: to the side it hangs where its weight has it (else the strap, once crossed, kept it on
 // the far side). ahead: the way her chest looks.
 const chest=named.get('Spine2'),upright=named.get('cloth_cape'),stand=(upright?.rotationQuaternion??upright?.rotation?.toQuaternion?.()??Quaternion.Identity()).clone(),ahead=new Vector3(),AHEAD=new Vector3(0,0,1);
 const endOf=k=>{if(k<links.length-1){links[k+1].computeWorldMatrix(true);end.copyFrom(links[k+1].getAbsolutePosition());}else Vector3.TransformCoordinatesToRef(tail,links[k].getWorldMatrix(),end);},fallOf=start=>(end.y-start.y)/(Vector3.Distance(end,start)||1);
 // how far a point is out of the cloth; out: which way out is there
 function clear(p){let w=0,d=0;out.setAll(0);for(let i=0;i<n;i++){const j=i*3,x=p.x-place[j],y=p.y-place[j+1],z=p.z-place[j+2],near=1/(x*x+y*y+z*z+1e-5),g=near*near*near*near*1e-9;w+=g;d+=g*(x*normal[j]+y*normal[j+1]+z*normal[j+2]);out.x+=g*normal[j];out.y+=g*normal[j+1];out.z+=g*normal[j+2];}return d/w;}
 return {update(){
  const size=Math.abs(root.absoluteScaling.y)||1;for(const node of joints)node.computeWorldMatrix(true);links[0].parent.computeWorldMatrix(true);
  chest.computeWorldMatrix(true);chest.absoluteRotationQuaternion.multiplyToRef(stand,part);AHEAD.rotateByQuaternionToRef(part,ahead);
  for(let i=0;i<n;i++){const f=seat.face[i],j=i*3;let x=0,y=0,z=0,a=0,b=0,c=0;for(let q=0;q<f.length;q+=8){const m=joints[f[q]].getWorldMatrix(),w=f[q+1];Vector3.TransformCoordinatesFromFloatsToRef(f[q+2],f[q+3],f[q+4],m,at);x+=at.x*w;y+=at.y*w;z+=at.z*w;Vector3.TransformNormalFromFloatsToRef(f[q+5],f[q+6],f[q+7],m,at);a+=at.x*w;b+=at.y*w;c+=at.z*w;}
   const l=Math.hypot(a,b,c)||1;place[j]=x;place[j+1]=y;place[j+2]=z;normal[j]=a/l;normal[j+1]=b/l;normal[j+2]=c/l;}
  for(let k=0;k<links.length;k++){
   const link=links[k];link.computeWorldMatrix(true);const start=link.getAbsolutePosition();own.copyFrom(link.rotationQuaternion);endOf(k);const low=Math.max(level,fallOf(start));
   for(let again=0;again<4;again++){
    endOf(k);
    // its end and its middle, whichever is the deeper
    let lack=seat.off[k]*size-clear(end);side.copyFrom(out);half.copyFrom(start).addInPlace(end).scaleInPlace(.5);const inner=seat.mid[k]*size-clear(half);if(k&&inner>lack)lack=inner;else out.copyFrom(side);
    lack-=ease*size;if(!(lack>0))break;out.normalize();const front=Vector3.Dot(out,ahead);if(!(front>.12))break;out.copyFrom(ahead);lack=Math.min(lack/Math.max(front,.4),.06*size);was.copyFrom(end).subtractInPlace(start).normalize();now.copyFrom(out).scaleInPlace(Math.min(lack+.002*size,.05*size)).addInPlace(end).subtractInPlace(start).normalize();
    Quaternion.FromUnitVectorsToRef(was,now,turn);
    turn.multiplyToRef(link.absoluteRotationQuaternion,part);Quaternion.InverseToRef(link.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(part,link.rotationQuaternion);link.rotationQuaternion.normalize();link.markAsDirty();link.computeWorldMatrix(true);
   }
   // a plait hangs: it is never bent farther than hair bends, nor lifted against its own weight
   moved.copyFrom(link.rotationQuaternion);const angle=2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(own,moved))));let share=angle>most?most/angle:1;
   for(let again=0;again<6;again++){if(share<1){Quaternion.SlerpToRef(own,moved,share,link.rotationQuaternion);link.markAsDirty();link.computeWorldMatrix(true);}endOf(k);if(fallOf(start)<=low+.02)break;share=again>3?0:share*.6;}
  }
 }};
}
