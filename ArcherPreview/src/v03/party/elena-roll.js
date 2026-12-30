// Elena's roll (user 2026-12-30: "그리고 엘레나 구르기 모션이 안되네. 이거 적용해줘"). Until then she darted away on her feet (HER_FALL.dart): the warrior's roll, laid on her as it is, turned her
// skirt over her head. This is that same roll, over the right shoulder, as she does it: hands on the ground, chin on the chest, legs drawn in, up on her feet; as long and as far, picture for picture.
// It was worked out once on her own bones (scripts/elena-roll/: joints within what a body can do, hands and feet on the ground, nothing of her in it) and is only read here.
// A skirt cannot hang on somebody who goes head over heels: from where her back is level until she sits up over her feet it is laid round her legs (skirt-legs.js wrap), and what is in it takes less
// room there (slim), so that nothing of it comes through.
// data: {fps, joints:[name], still:{joint:[x,y,z,w]}, frames, q, hips, skirt, more}: 16-bit numbers; hips, skirt lengths and `more` ([wrap, slim]) in 1/8192.
//
// Lifetime: read once for the session, bound once to each body. Nothing is made per frame.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import data from '../data/elena-roll.json' with {type:'json'};
import {LAID} from '../skirt-legs.js';

const LIES=.012,HANGS=.004,TURN=1/32767,SIZE=1/8192,STRIPS=8,ROW=STRIPS*LAID,A=new Quaternion(),B=new Quaternion();
function decode(text){const raw=atob(text),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Int16Array(bytes.buffer);}
let read=null;
const rows=()=>read??={q:decode(data.q),hips:decode(data.hips),skirt:decode(data.skirt),more:decode(data.more)};
// Seconds of the controller's clip this roll is long.
export const ROLL_SECONDS=(data.frames-1)/data.fps;

// rig: party-rig.js readRig of apprentice-elena. null: a body this was not worked out for.
export function createElenaRoll(rig){
 const joints=data.joints.map(name=>rig.joint(name)),still=Object.entries(data.still).map(([name,q])=>({node:rig.joint(name)?.node??null,q:new Quaternion(...q)})).filter(row=>row.node);
 if(joints.some(joint=>!joint?.node)||!rig.joint('cloth_sk0A'))return null;
 const {q,hips,skirt,more}=rows(),n=joints.length,nodes=joints.map(joint=>joint.node),pelvis=rig.joint('Hips').node,laid=new Float32Array(ROW),thighs=['Left','Right'].map(side=>[rig.joint(side+'UpLeg').node,rig.joint(side+'Leg')]);
 const chest=rig.joint('Spine2').node,cape=rig.joints.filter(joint=>/^drape_/.test(joint.name)&&joint.node.parent===chest).map(joint=>joint.node);
 // The hem of the cape in the middle of her back, seen from its own joint: it stands off there, and she lies on it.
 const tail=rig.joint('cloth_cape'),hem=tail?.restQ?[-.04,.04].map(x=>new Vector3(x,1.09,-.14).subtractInPlace(tail.restP).applyRotationQuaternionInPlace(Quaternion.Inverse(tail.restQ))):[];
 // The hem of each strip, seen from the strip's lower joint: how high over the ground and how far out it was made (the robe of the fallen one, who has no short cape, is longer and wider).
 const [low0,out0]=cape.length?[.292,.22]:[.24,.275];
 const strips=Array.from({length:STRIPS},(_,i)=>{const up=rig.joint('cloth_sk'+i+'A'),low=rig.joint('cloth_sk'+i+'B'),f=i*Math.PI/4;return {up:up.node,low:low.node,hem:new Vector3(Math.sin(f)*out0,low0,Math.cos(f)*out0-.016).subtractInPlace(low.restP).applyRotationQuaternionInPlace(Quaternion.Inverse(low.restQ)),short:false};});
 let wrap=0,slim=1,held=-1,drawn=1;
 // What is in the skirt, drawn in towards the hip; knees and all below them stay as they are.
 function thin(k){if(k===slim)return;slim=k;for(const [thigh,shin] of thighs){thigh.scaling.setAll(k);shin.node.scaling.setAll(1/k);shin.offset.scaleToRef(1/k,shin.node.position);thigh.markAsDirty();shin.node.markAsDirty();}}
 return {
  seconds:ROLL_SECONDS,laid,
  // How much of the skirt is laid round her legs at the moment last written (0..1).
  get wrap(){return wrap;},get slim(){return slim;},
  // Every joint as it is t seconds into the clip.
  write(t){
   held=-1;
   const at=Math.max(0,Math.min(data.frames-1,t*data.fps)),i=Math.min(data.frames-2,Math.floor(at)),j=i+1,f=at-i;
   for(let k=0;k<n;k++){const a=(i*n+k)*4,b=(j*n+k)*4;A.copyFromFloats(q[a]*TURN,q[a+1]*TURN,q[a+2]*TURN,q[a+3]*TURN);B.copyFromFloats(q[b]*TURN,q[b+1]*TURN,q[b+2]*TURN,q[b+3]*TURN);Quaternion.SlerpToRef(A,B,f,nodes[k].rotationQuaternion);nodes[k].rotationQuaternion.normalize();nodes[k].markAsDirty();}
   for(let k=0;k<still.length;k++){still[k].node.rotationQuaternion.copyFrom(still[k].q);still[k].node.markAsDirty();}
   const a=i*3,b=j*3;pelvis.position.copyFromFloats((hips[a]+(hips[b]-hips[a])*f)*SIZE,(hips[a+1]+(hips[b+1]-hips[a+1])*f)*SIZE,(hips[a+2]+(hips[b+2]-hips[a+2])*f)*SIZE);pelvis.markAsDirty();
   wrap=(more[i*2]+(more[j*2]-more[i*2])*f)*SIZE;thin((more[i*2+1]+(more[j*2+1]-more[i*2+1])*f)*SIZE);
   if(!(wrap>0))return;
   for(let s=0;s<STRIPS;s++){const c=i*ROW+s*LAID,d=j*ROW+s*LAID,o=s*LAID;
    for(let two=0;two<8;two+=4){A.copyFromFloats(skirt[c+two]*TURN,skirt[c+two+1]*TURN,skirt[c+two+2]*TURN,skirt[c+two+3]*TURN);B.copyFromFloats(skirt[d+two]*TURN,skirt[d+two+1]*TURN,skirt[d+two+2]*TURN,skirt[d+two+3]*TURN);Quaternion.SlerpToRef(A,B,f,A);A.normalize();laid[o+two]=A._x;laid[o+two+1]=A._y;laid[o+two+2]=A._z;laid[o+two+3]=A._w;}
    for(let m=8;m<LAID;m++)laid[o+m]=(skirt[c+m]+(skirt[d+m]-skirt[c+m])*f)*SIZE;}
  },
  // Her short cape hangs over her arms and knows no ground (cape-drape.js): what of it would be under it lies on it. After the cloth of this picture (party-body.js live); ground: its height there.
  lie(ground){
   chest.computeWorldMatrix(true);const m=chest.getWorldMatrix().m,size=m[1]*m[1]+m[5]*m[5]+m[9]*m[9];if(!(size>1e-9))return;
   if(hem.length&&tail.node.parent===chest){const node=tail.node;node.position.copyFrom(tail.offset);node.computeWorldMatrix(true);const w=node.getWorldMatrix().m;let low=0;for(let i=0;i<hem.length;i++){const p=hem[i];low=Math.max(low,ground+LIES-(w[1]*p._x+w[5]*p._y+w[9]*p._z+w[13]));}
    if(low>0){const k=low/size,p=node.position;p.copyFromFloats(p._x+m[1]*k,p._y+m[5]*k,p._z+m[9]*k);}node.markAsDirty();}
   // the hem: a strip that would end under the ground is drawn in as far as that
   for(let i=0;i<STRIPS;i++){const {up,low,hem:h}=strips[i];if(strips[i].short&&!(wrap>0))low.scaling.y=1;strips[i].short=false;up.computeWorldMatrix(true);low.computeWorldMatrix(true);const w=low.getWorldMatrix().m,top=w[13]-ground,down=-(w[1]*h._x+w[5]*h._y+w[9]*h._z);
    if(down>.01&&top>.03&&top-down<HANGS){low.scaling.y*=Math.max(.3,(top-HANGS)/down);low.markAsDirty();strips[i].short=true;}}
   for(let i=0;i<cape.length;i++){const p=cape[i].position,low=ground+LIES-(m[1]*p._x+m[5]*p._y+m[9]*p._z+m[13]);if(low>0){const k=low/size;p.copyFromFloats(p._x+m[1]*k,p._y+m[5]*k,p._z+m[9]*k);cape[i].markAsDirty();}}
  },
  // No longer in it: what was last laid lets go. k: 1 … 0.
  ease(k){const w=Math.max(0,Math.min(1,k));if(held<0){held=wrap;drawn=slim;}wrap=held*w;thin(1-(1-drawn)*w);if(!w){held=-1;for(const strip of strips)if(strip.short){strip.low.scaling.y=1;strip.low.markAsDirty();strip.short=false;}if(hem.length){tail.node.position.copyFrom(tail.offset);tail.node.markAsDirty();}}},
 };
}
