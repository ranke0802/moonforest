// Her soles on the ground wherever her pose is only borrowed. Her legs are built otherwise than the old Rika's: with the same angles they end three to five centimetres in the ground (a blow that
// hits her, a cut, the first step of anything) or as much over it. Her own movements (page/: standing, walking, running, guards, leaps, the roll) and the scenes (scenes.js, thrown.js) see to their
// soles themselves; this looks at the finished pose once more, after her collar bones and before elbows, wrists and cloth. The old skeleton says which foot bears her: where its sole lies on the
// ground hers does too, and none goes into it.
//  - What both feet want, the hips give (the legs keep their bend); what is left one leg gives alone. A hand that has the hilt stays on it.
//  - On a slope (terrain.heightAt) each foot stands on the ground that is under it, its sole along it, and the hips go down as far as the lower leg needs; the game puts her down as if on a floor.
// Nothing is made per frame. Lifetime: the body's.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createHull,createPoser} from './pose.js';
import {readPose,readRig} from '../party/party-rig.js';

const smooth=(a,b,v)=>{v=v<a?0:v>b?1:(v-a)/(b-a);return v*v*(3-2*v);};
// bears: metres under (over) which an old sole counts as (no longer) on the ground; most: metres anything is moved; up, down: how fast (1/s); deep: metres a sole is in the ground at most.
// On a slope: metres a foot goes up or down at most; how steep a sole is laid; how far off its ground it is then; under so many metres of difference round her it is flat.
export const FOOTING=Object.freeze({bears:[.010,.034],most:.12,up:40,down:22,deep:.005,rise:.24,steep:.55,near:[.015,.11],flat:.012,round:.28});
const SOLES=Object.freeze({Left:/^Left(Foot|ToeBase)$/,Right:/^Right(Foot|ToeBase)$/}),UP=Object.freeze(new Vector3(0,1,0));
// rig, root, meshes: the new body and its skins; puppet: the copy of the old skeleton (puppet.js); old: the old one's skins
export function createFooting({rig,root,meshes,puppet,old}){
 const p=createPoser(rig),his=readRig(puppet.asset),mine=createHull(rig,meshes,SOLES),theirs=createHull(his,old,SOLES),{saddle,actor}=puppet.body;
 const legs=['Left','Right'].map(side=>({side,limb:side+'UpLeg',foot:rig.joint(side+'Foot'),want:0,by:0,off:0,rise:0,up:new Vector3(0,1,0)})),arms=['Left','Right'].map(side=>({limb:side+'Arm',hand:rig.joint(side+'Hand'),at:new Vector3()})),to=new Vector3(),turn=new Quaternion(),back=new Quaternion(),laid=new Quaternion();
 let hips=0,share=0,slope=0;
 // gone to in a few frames; but no sole is ever deeper in the ground than half a centimetre
 const glide=(now,want,dt)=>{const v=dt>0?now+(want-now)*(1-Math.exp(-dt*(want>now?FOOTING.up:FOOTING.down))):want;return want>0&&v<want-FOOTING.deep?want-FOOTING.deep:v;};
 // is the ground round her uneven (looked at in four places)? Goes over in a few frames.
 function uneven(dt,terrain,ground){
  let on=0;const {x,z}=actor.position,r=FOOTING.round,far=(a,b)=>Math.abs(terrain.heightAt(a,b)-ground);if(terrain&&far(x,z)<.03&&(far(x+r,z)>FOOTING.flat||far(x-r,z)>FOOTING.flat||far(x,z+r)>FOOTING.flat||far(x,z-r)>FOOTING.flat))on=1;
  slope+=(on-slope)*(dt>0?1-Math.exp(-dt*9):1);if(slope<.004)slope=0;
 }
 // how far the ground under this foot is over the one she is put on; and which way it looks there, in her model's space
 function under(o,terrain,ground,size){
  if(!terrain){o.rise*=.8;return;}o.foot.p.scaleToRef(size,to);to.rotateByQuaternionToRef(root.rotationQuaternion,to);const x=to.x+root.position.x,z=to.z+root.position.z,e=.09,l=FOOTING.rise;
  o.rise=Math.max(-l,Math.min(l,terrain.heightAt(x,z)-ground))*slope;let a=(terrain.heightAt(x-e,z)-terrain.heightAt(x+e,z))/(2*e),b=(terrain.heightAt(x,z-e)-terrain.heightAt(x,z+e))/(2*e);const s=Math.hypot(a,b);if(s>FOOTING.steep){a*=FOOTING.steep/s;b*=FOOTING.steep/s;}
  o.up.copyFromFloats(a,1,b).normalize();Quaternion.InverseToRef(root.rotationQuaternion,back);o.up.rotateByQuaternionToRef(back,o.up);
 }
 // the sole along the slope, as far as the foot is on it
 function along(o){const w=slope*(1-smooth(FOOTING.near[0],FOOTING.near[1],o.off));if(w<.01)return;Vector3.LerpToRef(UP,o.up,w,to);Quaternion.FromUnitVectorsToRef(UP,to.normalize(),turn);const f=p.fresh(o.foot);turn.multiplyToRef(f.q,laid);p.set(f,laid.normalize());}
 return {
  hull:mine,get slope(){return slope;},get lift(){return hips;},
  // ground: the height of the ground she is put on (world). bears 0..1: how much the old one's planted feet count (0: only what is in the ground comes out of it). holds: [left, right]: hands whose
  // place is the hilt's. own: nothing is borrowed in this frame. terrain: {heightAt(x,z)}, or null where she is not on it.
  update(dt,{ground=0,bears=1,holds=null,own=false,terrain=null}={}){
   uneven(dt,terrain,ground);if(own&&slope===0&&hips===0&&legs[0].by===0&&legs[1].by===0)return;
   const size=root.scaling.y,g=(ground-root.position.y)/size,S=saddle.absoluteScaling.y,over=saddle.getAbsolutePosition().y-ground;readPose(his);p.read();share+=(bears-share)*(dt>0?1-Math.exp(-dt*12):1);let least=Infinity,most=-Infinity;
   for(let i=0;i<2;i++){const o=legs[i],n=mine.low(o.side)-g,c=share*(1-smooth(FOOTING.bears[0],FOOTING.bears[1],(over+theirs.low(o.side)*S)/size));o.off=n;o.want=Math.max(-FOOTING.most,Math.min(FOOTING.most,Math.max(n,0)*(1-c)-n));if(slope>0){under(o,terrain,ground,size);o.want+=o.rise/size;}if(o.want<least)least=o.want;if(o.want>most)most=o.want;}
   // both up or both down: by the smaller of the two the whole of her; and as far down as a leg needs that would have to be longer than it is
   let whole=least>0?least:most<0?most:0;if(slope>0)for(let i=0;i<2;i++){const o=legs[i],L=p.limbs[o.limb],free=(L.la+L.lb)*.996-Vector3.Distance(L.A.p,L.C.p);if(whole>o.want+free)whole=o.want+free;}
   hips=glide(hips,whole,dt);if(whole===0&&Math.abs(hips)<2e-4)hips=0;
   if(hips){for(let i=0;i<2;i++)arms[i].at.copyFrom(p.fresh(arms[i].hand).p);const h=p.fresh(p.hips).p;p.hipsTo(h.x,h.y+hips,h.z);for(let i=0;i<2;i++)if(holds?.[i])p.reach(arms[i].limb,arms[i].at);}
   for(let i=0;i<2;i++){const o=legs[i],left=o.want-hips;o.by=glide(o.by,left,dt);if(left===0&&Math.abs(o.by)<4e-4)o.by=0;if(o.by===0)continue;to.copyFrom(p.fresh(o.foot).p);to.y+=o.by;p.reach(o.limb,to);}
   if(slope>0){along(legs[0]);along(legs[1]);}
  },
  rest(){hips=share=slope=0;for(const o of legs)o.by=0;},
 };
}
