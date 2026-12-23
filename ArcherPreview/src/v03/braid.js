// A plait that hangs over the breast (user 2026-12-23: "달릴 때 현재 땋여진 머리카락이 자연스럽게 움직이도록"). The mass of the hair stays
// with the head; the plait is one cord of four links (cloth_br0 … cloth_br3, scripts/cast-rig/braidw.py). Each link's end has
// weight of its own: it is late when the body turns, rises and drops with the stride, is blown back by the pace and comes home to
// where it was painted. It lies on the body: a round of the breast it never goes into, and arms push it aside.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// Metres on a body 1.65 high. room: how far a link's end may leave its place; home: how strongly it is called back (1/s²).
export const BRAID=Object.freeze({
 room:Object.freeze([.022,.050,.082,.115]),home:Object.freeze([230,120,74,52]),damp:4.2,air:Object.freeze([1.0,1.7,2.3,2.8]),weight:7.5,
 // the breast and what she wears over it, seen from above, in the frame of Spine2; into: what share of its depth a link may sink
 breast:Object.freeze([.155,.125,-.010]),into:.985,out:Object.freeze([.10,.20,.32,.46]),
 bend:Object.freeze([.38,.34,.32,.30]), // how far a link may turn against the one before it: thick hair does not fold
 upper:.085,fore:.078,held:.12,sway:.0045,
});
const STEP=1/90,MAX_STEPS=6,JUMP=1.2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const inverse=new Quaternion(),body=new Quaternion(),swing=new Quaternion(),world=new Quaternion(),above=new Quaternion();
const a0=new Vector3(),a1=new Vector3(),point=new Vector3(),local=new Vector3(),drop=new Vector3();

export function createBraid(nodes,root,{spec=BRAID,random=Math.random}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),spine=named.get('Spine2'),links=[];
 for(let i=0;named.has('cloth_br'+i);i++)links.push(named.get('cloth_br'+i));if(!spine||links.length!==spec.room.length)return null;
 const n=links.length,rests=links.map(l=>(l.rotationQuaternion??=l.rotation.toQuaternion()).clone());
 // Where the joints lie at rest, in the frame of the body: upright, as they were made. The cord's own end is as far on as its last link.
 root.computeWorldMatrix(true);spine.computeWorldMatrix(true);const unit=(Math.abs(spine.absoluteScaling.y)||1)/(Math.abs(root.absoluteScaling.y)||1);
 const base=rests[0].clone(),at=[links[0].position.clone().rotateByQuaternionToRef(Quaternion.Inverse(base),new Vector3()).scaleInPlace(unit)];
 for(let i=1;i<n;i++)at.push(at[i-1].add(links[i].position.scale(unit)));{const d=links[n-1].position.scale(unit);at.push(at[n-1].add(new Vector3(d.x*.2,-Math.abs(d.y),d.z*.1)));}
 const length=[],aim=[];for(let i=0;i<n;i++){const d=at[i+1].subtract(at[i]);length.push(d.length());aim.push(d.scale(1/d.length()));}
 const turnOf=aim.map((d,i)=>i?d.subtract(aim[i-1]):null);
 // from the middle of the body, at the height of each end: the same frame, seen from Spine2's own place
 const [rx,rz,cz]=spec.breast,span=(x,z)=>Math.hypot(x/rx,(z-cz)/rz);
 // (Spine2's joint is on the middle line, so x is the way to her left and z ahead)
 const depth=at.map(p=>span(p.x,p.z));
 const arm=['Arm','ForeArm','Hand'].map(k=>named.get('Right'+k)),withArm=arm.every(Boolean);
 const line=[];for(const end of withArm?[spine,arm[2]]:[spine]){const own=[];for(let k=end;k?.computeWorldMatrix;k=k.parent)own.unshift(k);for(const k of own)if(!line.includes(k))line.push(k);}
 const p=at.map(()=>new Vector3()),v=at.map(()=>new Vector3()),want=at.map(()=>new Vector3()),last=at.map(()=>new Vector3()),from=at.map(()=>new Vector3()),wind=random()*6.28;
 let live=false,clock=0,held=0,wanted=0;
 function rest(){for(let i=0;i<n;i++)links[i].rotationQuaternion.copyFrom(rests[i]);live=false;}
 const push=(q,a,b,r)=>{ // out of the arm between a and b
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,t=clamp(((q.x-a.x)*dx+(q.y-a.y)*dy+(q.z-a.z)*dz)/Math.max(1e-9,dx*dx+dy*dy+dz*dz),0,1),x=q.x-a.x-dx*t,y=q.y-a.y-dy*t,z=q.z-a.z-dz*t,far=Math.hypot(x,y,z);
  if(far>=r||far<1e-6)return;const k=(r-far)/far;q.x+=x*k;q.y+=y*k;q.z+=z*k;};
 function update(seconds){
  if(!(seconds>0))return;
  line[0].computeWorldMatrix(true);for(let i=1;i<line.length;i++){line[i].markAsDirty();line[i].computeWorldMatrix();}
  const size=Math.abs(root.absoluteScaling.y)||1,origin=spine.getAbsolutePosition();
  spine.absoluteRotationQuaternion.multiplyToRef(base,body);body.normalize();Quaternion.InverseToRef(body,inverse);
  for(let i=0;i<=n;i++){point.copyFrom(at[i]).scaleInPlace(size).rotateByQuaternionToRef(body,want[i]);want[i].addInPlace(origin);}
  // the way things fall, less the way they fell when she was made: nothing while she stands, all of it when she bends
  Vector3.DownReadOnly.rotateByQuaternionToRef(body,drop);const tipped=smooth(.75,1.45,Math.acos(clamp(-drop.y,-1,1)));drop.copyFromFloats(-drop.x,-1-drop.y,-drop.z).scaleInPlace(spec.weight*size*(1-tipped));
  held+=(wanted-held)*(1-Math.exp(-seconds*6));const still=Math.max(held,tipped),loose=1-(1-spec.held)*still,firm=1+4*still;
  if(!live||Vector3.DistanceSquared(want[0],last[0])>JUMP*JUMP){for(let i=0;i<=n;i++){p[i].copyFrom(want[i]);v[i].setAll(0);last[i].copyFrom(want[i]);}live=true;}
  clock+=seconds;const steps=clamp(Math.round(seconds/STEP),1,MAX_STEPS),dt=Math.min(seconds,STEP*MAX_STEPS)/steps,breath=Math.sin(clock*1.6+wind)*spec.sway*size*loose;
  if(withArm){a0.copyFrom(arm[0].getAbsolutePosition());a1.copyFrom(arm[1].getAbsolutePosition());point.copyFrom(arm[2].getAbsolutePosition());}
  for(let s=1;s<=steps;s++){
   const k=s/steps;p[0].copyFrom(want[0]).subtractInPlace(last[0]).scaleInPlace(k).addInPlace(last[0]);
   for(let i=1;i<=n;i++){
    const q=p[i],w=want[i],l=last[i],u=v[i],vx=(w.x-l.x)/seconds,vy=(w.y-l.y)/seconds,vz=(w.z-l.z)/seconds,c=spec.home[i-1]*firm,air=spec.air[i-1]*loose;
    u.x+=((l.x+(w.x-l.x)*k-q.x)*c+(vx-u.x)*spec.damp*firm-vx*air+drop.x+breath*c)*dt;
    u.y+=((l.y+(w.y-l.y)*k-q.y)*c+(vy-u.y)*spec.damp*firm-vy*air*.3+drop.y)*dt;
    u.z+=((l.z+(w.z-l.z)*k-q.z)*c+(vz-u.z)*spec.damp*firm-vz*air+drop.z)*dt;
    from[i].copyFrom(q);q.x+=u.x*dt;q.y+=u.y*dt;q.z+=u.z*dt;
   }
   for(let turn=0;turn<2;turn++)for(let i=1;i<=n;i++){
    const q=p[i],o=p[i-1];
    if(withArm){push(q,a0,a1,spec.upper*size*loose);push(q,a1,point,spec.fore*size*loose);}
    // seen from the body: no further from its place than there is room, and round the breast, never in it
    local.copyFrom(q);local.x-=origin.x+(want[0].x-last[0].x)*(k-1);local.y-=origin.y+(want[0].y-last[0].y)*(k-1);local.z-=origin.z+(want[0].z-last[0].z)*(k-1);local.rotateByQuaternionToRef(inverse,local);local.scaleInPlace(1/size);
    let x=local.x-at[i].x,y=local.y-at[i].y,z=local.z-at[i].z;const room=spec.room[i-1]*loose,off=Math.hypot(x,y,z);if(off>room){const r=room/off;x*=r;y*=r;z*=r;}
    x+=at[i].x;y+=at[i].y;z+=at[i].z;const d=span(x,z),lo=depth[i]*spec.into,hi=depth[i]*(1+spec.out[i-1]*loose);if(d<lo||d>hi){const r=(d<lo?lo:hi)/Math.max(1e-6,d);x*=r;z=cz+(z-cz)*r;}
    local.copyFromFloats(x,y,z).scaleInPlace(size).rotateByQuaternionToRef(body,q);q.x+=origin.x+(want[0].x-last[0].x)*(k-1);q.y+=origin.y+(want[0].y-last[0].y)*(k-1);q.z+=origin.z+(want[0].z-last[0].z)*(k-1);
    // a cord does not stretch, nor fold: its link leaves the one before it as it was plaited, but for so much
    const L=length[i-1]*size;let dx=q.x-o.x,dy=q.y-o.y,dz=q.z-o.z;const far=Math.hypot(dx,dy,dz)||1e-6;dx/=far;dy/=far;dz/=far;
    if(i===1)local.copyFrom(aim[0]);else{const b=p[i-2],l=length[i-2]*size;local.copyFromFloats((o.x-b.x)/l,(o.y-b.y)/l,(o.z-b.z)/l).rotateByQuaternionToRef(inverse,local);local.addInPlace(turnOf[i-1]).normalize();}local.rotateByQuaternionToRef(body,local);
    const c=dx*local.x+dy*local.y+dz*local.z,most=spec.bend[i-1];if(c<Math.cos(most)){let ax=dx-local.x*c,ay=dy-local.y*c,az=dz-local.z*c;const m=Math.sin(most)/(Math.hypot(ax,ay,az)||1e-6),e=Math.cos(most);dx=local.x*e+ax*m;dy=local.y*e+ay*m;dz=local.z*e+az*m;}
    q.x=o.x+dx*L;q.y=o.y+dy*L;q.z=o.z+dz*L;
   }
   for(let i=1;i<=n;i++){const u=v[i],q=p[i],o=from[i];u.x=(q.x-o.x)/dt;u.y=(q.y-o.y)/dt;u.z=(q.z-o.z)/dt;}
  }
  for(let i=0;i<=n;i++)last[i].copyFrom(want[i]);
  // the links turn to run from end to end
  above.copyFrom(spine.absoluteRotationQuaternion);
  for(let i=0;i<n;i++){
   local.copyFrom(p[i+1]).subtractInPlace(p[i]).normalize();local.rotateByQuaternionToRef(inverse,local);Quaternion.FromUnitVectorsToRef(aim[i],local,swing);
   body.multiplyToRef(swing,world);Quaternion.InverseToRef(above,above);above.multiplyToRef(world,links[i].rotationQuaternion);links[i].rotationQuaternion.normalize();links[i].markAsDirty();above.copyFrom(world);
  }
 }
 // ends(): the cord's joints and its end in the frame of the body, and how far round the breast they are against rest (tests, studio)
 return {links,rest,update,hold(on){wanted=on?1:0;},ends(){const size=Math.abs(root.absoluteScaling.y)||1,o=spine.getAbsolutePosition();return p.map((q,i)=>{q.subtractToRef(o,local);local.rotateByQuaternionToRef(inverse,local);local.scaleInPlace(1/size);return {x:local.x,y:local.y,z:local.z,off:Vector3.Distance(local,at[i]),depth:span(local.x,local.z)/depth[i]};});}};
}
