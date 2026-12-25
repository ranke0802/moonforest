// Elena's skirt on the way into the saddle and out of it: hands the falling cloth (skirt-fall.js) what it lies on: the horse's place, her own legs and
// the back of whoever sits before her, once a frame and after the last word on the pose. In the saddle and on her feet nothing of this runs.
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {FALL} from '../skirt-fall.js';

// Where the horse's hips are in the saddle's metres when it stands.
const CROUP=-.106;
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
// t of the climb: from where the seat draws the cloth to how it lies there; on the way down from where it begins to hang as it was cut.
export const WAY=Object.freeze({lies:[.74,1],leaves:[.78,1],hangs:[.58,.24]});
export const lain=(t,down)=>down?smooth(...WAY.leaves,t):smooth(...WAY.lies,t),hung=(t,down)=>down?1-smooth(WAY.hangs[1],WAY.hangs[0],t):0;

// Her legs, rod by rod: from joint, to joint, thickness at both.
const LEGS=['Left','Right'].flatMap(side=>[[side+'UpLeg',side+'Leg',FALL.thigh,FALL.knee],[side+'Leg',side+'Foot',FALL.knee,FALL.ankle],[side+'Foot',side+'ToeBase',FALL.ankle,FALL.ankle*.8]]);
const boneOf=(mesh,name)=>mesh.skeleton?.bones.find(bone=>bone.name.replace('mixamorig:','')===name);
// Where they are as the model was made.
export function legRods(mesh){return LEGS.map(([a,b])=>[a,b].flatMap(name=>{const bone=boneOf(mesh,name),m=bone?Matrix.Invert(bone.getAbsoluteInverseBindMatrix()).m:null;return m?[m[12],m[13],m[14]]:[0,0,0];}));}

export function createSkirtDrop(mesh,ride,rig){
 const fall=ride.fall;if(!fall)return null;
 const skeleton=mesh.skeleton,hips=skeleton.bones.find(bone=>/Hips$/.test(bone.name)),bind=hips.getAbsoluteInverseBindMatrix(),node=rig.joint('Hips').node,body=new Matrix(),inverse=new Matrix(),skin=new Float32Array((skeleton.bones.length+1)*16),one=new Matrix(),binds=LEGS.map(([a])=>boneOf(mesh,a).getAbsoluteInverseBindMatrix());
 const capsules=new Float32Array(16*8),given={name:null,body:body.m,invSaddle:inverse.m,skin:null,capsules,used:0,legTurns:new Float32Array(16*9),lain:0,hung:0,lying:false},joints=new Map();
 let asked=null,before=null,saddle=null,down=false,t=0,cloth=null,waited=false,used=0,last=0,horse=null,pelvis=null;
 const at=(r,name)=>{let row=joints.get(r);if(!row)joints.set(r,row=new Map());let n=row.get(name);if(n===undefined)row.set(name,n=r.joint(name)?.node??null);return n;};
 function rod(r,a,b,ra,rb){const p=at(r,a),q=at(r,b);if(!p||!q)return;const x=p.getAbsolutePosition(),o=used*8;capsules[o]=x.x;capsules[o+1]=x.y;capsules[o+2]=x.z;const y=q.getAbsolutePosition();capsules[o+3]=y.x;capsules[o+4]=y.y;capsules[o+5]=y.z;capsules[o+6]=ra;capsules[o+7]=rb;used++;}
 // Every joint's skin in the world: where the strips have the cloth as it is taken over from them.
 given.skin=()=>{const world=mesh.computeWorldMatrix(true);skeleton.prepare(true);const all=skeleton.getTransformMatrices(mesh);for(let i=0;i<skeleton.bones.length;i++){Matrix.FromArrayToRef(all,i*16,one);one.multiplyToRef(world,one);skin.set(one.m,i*16);}return skin;};
 return {
  // Before the pose of a frame: whether the cloth falls in it. Its strips stand still from the frame after the first on, which they still have.
  ask(name,falls,own){
   if(!name||!falls||!(falls.t>0&&falls.t<1)){if(asked){asked=null;joints.clear();waited=false;}return false;}
   if(!asked)waited=falls.down;asked=name;t=falls.t;down=falls.down;saddle=falls.saddle;before=falls.before;cloth=own;own?.skirt?.astride?.(waited?1:0,true);return true;
  },
  update(dt){
   if(!asked)return;saddle.computeWorldMatrix(true).invertToRef(inverse);node.computeWorldMatrix(true);
   bind.multiplyToRef(node.getWorldMatrix(),body);used=0;
   for(let n=0;n<LEGS.length;n++){const [a,b,ra,rb]=LEGS[n];rod(rig,a,b,ra,rb);binds[n].multiplyToRef(at(rig,a).getWorldMatrix(),one);const m=one.m,o=n*9,T=given.legTurns,s=1/(Math.hypot(m[0],m[1],m[2])||1);for(let r=0;r<3;r++)for(let c=0;c<3;c++)T[o+r*3+c]=m[r*4+c]*s;}
   if(before){rod(before,'Hips','Spine2',FALL.back,FALL.back);for(const side of ['Left','Right'])rod(before,side+'UpLeg',side+'Leg',FALL.lap,FALL.lap*.8);}
   given.name=asked;given.used=used;given.lain=lain(t,down);given.hung=hung(t,down);given.lying=down;
   if(!waited){fall.take(given);waited=true;return;}
   fall.update(dt,given);ride.drop(asked,last=given.lain);
  },
  // In the saddle: how far the croup has risen under the skirt, for its strips; no corner is written.
  croup(riding,skirt){
   if(!skirt?.heave||!(ride.weight>=1))return;const root=riding?.root,saddle=riding?.saddle;if(!root||!saddle){skirt.heave(0);return;}
   if(horse!==root){horse=root;pelvis=root.getChildMeshes().find(mesh=>mesh.skeleton)?.skeleton.bones.find(bone=>bone.name==='pelvis')?.getTransformNode()??null;}
   if(!pelvis)return;pelvis.computeWorldMatrix(true);saddle.computeWorldMatrix(true).invertToRef(inverse);const p=pelvis.getAbsolutePosition(),m=inverse.m;skirt.heave(p.x*m[1]+p.y*m[5]+p.z*m[9]+m[13]-CROUP);
  },
  // Something else has written the corners meanwhile (a picture for the character window).
  again(){if(!asked||!fall.live)return false;ride.drop(asked,last);cloth?.skirt?.astride?.(1,true);return true;},
 };
}
