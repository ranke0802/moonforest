// Cloth that hangs from a character: cape, braid, hem, scarf. The models carry
// joints named cloth_*, children of the bone that holds the cloth and at rest
// in every clip, so without this module the cloth simply follows the body.
// Here each joint trails: a point at the cloth's end is pulled to where the
// body holds it, late, and with the air against it. It never leans into the
// body further than `front`, and a jump of the body (a cut, a teleport) starts
// it at rest.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// length: joint to end. front/back/side: how far the end may leave its place,
// in metres, seen from the body. pull: spring; air: share of the body's speed
// that the end loses; sway: idle breath of wind.
export const CLOTH=Object.freeze({
 cloth_cape:  Object.freeze({length:.24,front:.012,back:.17,side:.05,pull:95, air:.030,damp:9, sway:.006}),
 cloth_braid: Object.freeze({length:.26,front:.020,back:.02,side:.05,pull:110,air:.016,damp:9, sway:.005}),
 cloth_skirtL:Object.freeze({length:.24,front:.030,back:.05,side:.03,pull:130,air:.012,damp:11,sway:.004}),
 cloth_skirtR:Object.freeze({length:.24,front:.030,back:.05,side:.03,pull:130,air:.012,damp:11,sway:.004}),
 cloth_scarf1:Object.freeze({length:.20,front:.010,back:.15,side:.07,pull:80, air:.034,damp:8, sway:.007}),
 cloth_scarf2:Object.freeze({length:.26,front:.030,back:.19,side:.09,pull:58, air:.040,damp:6, sway:.010}),
});
const AHEAD=new Vector3(0,0,1);   // the characters face +z
const STEP=1/60,MAX_STEPS=4,JUMP=1.2,FAR=45;

const down=new Vector3(),pivot=new Vector3(),home=new Vector3(),forward=new Vector3(),right=new Vector3(),off=new Vector3(),from=new Vector3(),to=new Vector3();
const turn=new Quaternion(),parentTurn=new Quaternion(),inverse=new Quaternion(),mix=new Quaternion();
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

export function createClothTrail(scene,nodes,root,{specs=CLOTH,random=Math.random}={}){
 const joints=[];
 for(const node of nodes){const spec=specs[node.name];if(!spec||!node.parent)continue;
  node.rotationQuaternion=node.rotationQuaternion??node.rotation.toQuaternion();
  joints.push({node,spec,rest:node.rotationQuaternion.clone(),end:new Vector3(),speed:new Vector3(),last:new Vector3(),live:false,phase:random()*6.28});}
 if(!joints.length)return null;
 // a chain is worked from the body outward
 const depth=n=>{let d=0;for(let p=n.parent;p;p=p.parent)d++;return d;};joints.sort((a,b)=>depth(a.node)-depth(b.node));
 let clock=0;
 function rest(){for(const j of joints){j.node.rotationQuaternion.copyFrom(j.rest);j.live=false;}}
 function update(seconds){
  if(!(seconds>0)||!root.isEnabled())return;
  const eye=scene.activeCamera?.globalPosition;
  if(eye&&Vector3.DistanceSquared(eye,root.getAbsolutePosition())>FAR*FAR){if(joints[0].live)rest();return;}
  clock+=seconds;const steps=clamp(Math.round(seconds/STEP),1,MAX_STEPS),dt=Math.min(seconds,STEP*MAX_STEPS)/steps;
  root.computeWorldMatrix(true);root.getDirectionToRef(AHEAD,forward);forward.normalize();Vector3.CrossToRef(Vector3.UpReadOnly,forward,right);right.normalize();
  const size=Math.abs(root.absoluteScaling.y)||1;
  for(const j of joints){
   const {node,spec}=j;node.rotationQuaternion.copyFrom(j.rest);node.computeWorldMatrix(true);
   pivot.copyFrom(node.getAbsolutePosition());
   // the joints were made upright, so the cloth's end at rest is straight down from them
   Vector3.DownReadOnly.rotateByQuaternionToRef(node.absoluteRotationQuaternion,down);
   const length=spec.length*size;home.copyFrom(pivot).addInPlaceFromFloats(down.x*length,down.y*length,down.z*length);
   if(!j.live||Vector3.DistanceSquared(home,j.last)>JUMP*JUMP){j.end.copyFrom(home);j.speed.setAll(0);j.live=true;j.last.copyFrom(home);}
   const vx=(home.x-j.last.x)/seconds,vy=(home.y-j.last.y)/seconds,vz=(home.z-j.last.z)/seconds;
   const sx=Math.sin(clock*1.7+j.phase)*spec.sway*size,sz=Math.sin(clock*1.1+j.phase*2)*spec.sway*size;
   for(let s=1;s<=steps;s++){
    const k=s/steps,hx=j.last.x+(home.x-j.last.x)*k+right.x*sx-forward.x*Math.abs(sz)-vx*spec.air,hy=j.last.y+(home.y-j.last.y)*k-vy*spec.air*.5,hz=j.last.z+(home.z-j.last.z)*k+right.z*sx-forward.z*Math.abs(sz)-vz*spec.air;
    j.speed.x+=((hx-j.end.x)*spec.pull+(vx-j.speed.x)*spec.damp)*dt;j.speed.y+=((hy-j.end.y)*spec.pull+(vy-j.speed.y)*spec.damp)*dt;j.speed.z+=((hz-j.end.z)*spec.pull+(vz-j.speed.z)*spec.damp)*dt;
    j.end.x+=j.speed.x*dt;j.end.y+=j.speed.y*dt;j.end.z+=j.speed.z*dt;
   }
   j.last.copyFrom(home);
   // within its room, measured from the body
   off.copyFrom(j.end).subtractInPlace(home);
   const f=clamp(Vector3.Dot(off,forward),-spec.back*size,spec.front*size),r=clamp(Vector3.Dot(off,right),-spec.side*size,spec.side*size),u=clamp(off.y,-.02*size,.08*size);
   off.set(forward.x*f+right.x*r,u,forward.z*f+right.z*r);j.end.copyFrom(home).addInPlace(off);
   from.copyFrom(home).subtractInPlace(pivot).normalize();to.copyFrom(j.end).subtractInPlace(pivot).normalize();
   Quaternion.FromUnitVectorsToRef(from,to,turn);
   parentTurn.copyFrom(node.parent.absoluteRotationQuaternion);Quaternion.InverseToRef(parentTurn,inverse);
   inverse.multiplyToRef(turn,mix);mix.multiplyToRef(parentTurn,mix);mix.multiplyToRef(j.rest,node.rotationQuaternion);node.rotationQuaternion.normalize();
   node.computeWorldMatrix(true);
  }
 }
 const observer=scene.onBeforeRenderObservable?.add(()=>update((scene.getEngine?.().getDeltaTime?.()??16)/1000));
 return {joints,update,rest,dispose(){if(observer)scene.onBeforeRenderObservable.remove(observer);}};
}
