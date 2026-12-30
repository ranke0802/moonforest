// The end of Elena's fight: she lies before the altar, Vivian takes her (0.4, user 2026-12-28: "누워있는 엘레나인데 너무 붕떠있음. 그리고 여기서 비비앙이
// 회수하는 연출까지도 재구성이 필요할 듯"). Until then it was played wherever the witch fell, the lens guessed from where the player had stood, and Rika stood by.
//
// Now it has a place of its own, the one chapter 2 tells it at (data/chapter2/stage.js altarFall): on the floor before the altar where he was kept, her hand out
// toward it. Every picture is composed for that place, clear of the subtitles (the lowest quarter of it). Seven of them (elena-fight.js updateFall says what
// happens when, this file what it looks like):
//   FACE   her face on the stone, the hood fallen off, white hair, eyes shut; every time she speaks from the bottom of it
//   TWO    Rika on one knee over her, both faces; the hand that rises and does not reach
//   COME   from beside her on the floor: the tear, a step in the dark, a long shadow, a figure. Later, from the same place, the suppressor breaking behind her
//   VIVIAN her face, who speaks only to Elena
//   BAR    Rika steps between and is swept aside by a hand that was not even raised toward her; the lens sinks to the shroud and the hand that lies by it
//   TAKE   she is lifted without a touch, into Vivian's arms; held there; carried into the dark
//   LEFT   Rika, the bare floor, what was in the folds of the shroud; the lens draws back
//
// Places are [to the right, up, toward the altar] in metres from where she lies, as one looks at the altar.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createBonePose} from './bone-pose.js';
import {HINGES,bonesOf,createJointSettle,wrists} from './joint-settle.js';

const clamp=v=>v<0?0:v>1?1:v,ease=v=>{v=clamp(v);return v*v*(3-2*v);},mix=(a,b,u)=>a+(b-a)*u;
const S=(eye,eye1,look,look1,fov,push=6)=>Object.freeze({eye:Object.freeze([eye,eye1].map(Object.freeze)),look:Object.freeze([look,look1].map(Object.freeze)),fov,push});
export const FAREWELL=Object.freeze({
 // Her hips' place on the floor of the cave (the altar is toward -z) and her yaw: head to the left of the picture, her left hand toward the altar.
 at:Object.freeze({x:29,z:-31.8}),yaw:Math.PI/2,
 // Rika: out of the picture (as it opens, and whenever it is of Elena's face alone), on her knee beside her, between the two of them, where she is swept to, and what is left. Vivian where she stops; the tear behind her; the shroud.
 rika:Object.freeze({first:Object.freeze([2.5,-1.3]),knee:Object.freeze([-.80,-.78]),bar:Object.freeze([-.62,1.22]),swept:Object.freeze([-2.10,.62]),last:Object.freeze([-.95,-.35])}),
 vivian:Object.freeze([.46,2.12]),rift:Object.freeze([.46,3.0]),shroud:Object.freeze([-.72,1.16]),left:Object.freeze([-.62,.42]),
 // In Vivian's arms: where her hips are from Vivian's root, in Vivian's own frame [to her left, up, ahead].
 arms:Object.freeze([.07,1.175,.49]),
});
export const FAREWELL_SHOTS=Object.freeze({
 FACE:  S([-.55,.30,1.14],[-.53,.28,.86],[-.60,.165,.32],[-.59,.165,.26],.58,9),
 TWO:   S([-.66,.25,1.34],[-.70,.24,1.18],[-.62,.375,-.20],[-.63,.385,-.20],.98,9),
 COME:  S([-.26,.66,-.62],[-.20,.66,-.46],[.44,.70,2.1],[.46,.74,2.1],1.0,5),
 VIVIAN:S([-.04,1.22,.94],[.02,1.25,1.03],[.45,1.45,2.1],[.45,1.46,2.1],.54,6),
 BAR:   S([-.62,1.16,3.72],[-.86,.98,3.20],[-.46,.90,.60],[-.86,.46,.55],.88,7),
 TAKE:  S([-.28,1.50,-1.95],[-.22,1.44,-.02],[.20,.72,1.30],[.42,1.00,2.0],.74,3.4),
 LEFT:  S([.02,.42,2.00],[.30,.92,3.10],[-.66,.31,-.30],[-.50,.40,-.10],.90,10),
});
// Which line of which talk has which picture.
export const FAREWELL_LINES=Object.freeze({
 'elena-fall':['TWO','FACE','TWO','TWO'],'elena-vivian':['COME','FACE','VIVIAN'],'elena-shroud':['BAR','BAR'],'elena-seal':['COME','COME','VIVIAN','VIVIAN'],'elena-gone':['LEFT'],
});
// The same two pictures of the new Rika (rika-new/), who kneels in a short skirt: the lens is not lower than its hem.
export const OTHER=Object.freeze({TWO:S([-.66,.47,1.34],[-.70,.46,1.18],[-.62,.375,-.20],[-.63,.385,-.20],.98,9),LEFT:S([.02,.62,2.00],[.30,.96,3.10],[-.66,.33,-.30],[-.50,.41,-.10],.90,10)});
// Where the lens is `t` seconds into a shot. view: x y z it looks at, alpha beta radius as the follow camera has them.
export function farewellView(view,name,t,floor,still=false,other=false){
 const s=other&&OTHER[name]||FAREWELL_SHOTS[name],u=still?.5:ease(t/s.push),[a,b]=s.eye,[c,d]=s.look,A=FAREWELL.at;
 const x=mix(c[0],d[0],u),y=mix(c[1],d[1],u),z=mix(c[2],d[2],u),dx=mix(a[0],b[0],u)-x,dy=mix(a[1],b[1],u)-y,dz=-(mix(a[2],b[2],u)-z),r=Math.hypot(dx,dy,dz);
 view.x=A.x+x;view.y=floor+y;view.z=A.z-z;view.radius=r;view.alpha=Math.atan2(dz,dx);view.beta=Math.acos(dy/r);view.fov=s.fov;return view;
}

// ---- Rika's body. No clip of hers kneels: limb directions over her idle ([up, front, left] of her own frame, bone-pose.js), elbows, knees and wrists as such
// joints go (joint-settle.js), and her hips come down until what is lowest touches the floor.
const M='mixamorig:',row=(bone,child,...ways)=>Object.freeze([M+bone,M+child,...ways]);
// First: on one knee over somebody, a hand before her lips. Second: held down there, her weight on that hand, her head coming up against it.
export const RIKA_KNEEL=Object.freeze([
 row('Spine','Spine1',[1,.50,.02],[1,.62,0]),row('Spine1','Spine2',[1,.68,.03],[1,.78,-.02]),row('Spine2','Neck',[1,.80,.03],[1,.84,-.04]),row('Neck','Head',[1,1.02,.06],[1,.72,0]),row('Head','HeadTop_End',[1,.86,.06],[1,.32,.02]),
 row('RightUpLeg','RightLeg',[-1,.10,-.06]),row('RightLeg','RightFoot',[.03,-1,.02]),row('RightFoot','RightToeBase',[-1,-.85,0]),
 row('LeftUpLeg','LeftLeg',[.04,1,.16],[.10,1,.24]),row('LeftLeg','LeftFoot',[-1,.02,.02]),row('LeftFoot','LeftToeBase',[-.50,1,.10]),
 row('RightArm','RightForeArm',[-1,.52,.10],[-1,.36,-.20]),row('RightForeArm','RightHand',[-.62,1,.20],[-1,.12,.10]),
 row('LeftArm','LeftForeArm',[-.92,.42,.22],[-.86,.50,.26]),row('LeftForeArm','LeftHand',[-.30,1,-.30],[-.34,1,-.22]),
]);
// On her feet between them, one arm out before the one who lies there.
export const RIKA_BAR=Object.freeze([
 row('Spine','Spine1',[1,.05,0]),row('Spine1','Spine2',[1,.07,0]),row('Spine2','Neck',[1,.08,0]),
 row('LeftUpLeg','LeftLeg',[-1,.28,.18]),row('LeftLeg','LeftFoot',[-1,-.06,.08]),row('RightUpLeg','RightLeg',[-1,-.20,-.18]),row('RightLeg','RightFoot',[-1,-.24,-.06]),
 row('LeftArm','LeftForeArm',[-.42,.42,1]),row('LeftForeArm','LeftHand',[-.10,.62,1]),
 row('RightArm','RightForeArm',[-1,.10,-.34]),row('RightForeArm','RightHand',[-.62,.86,.62]),
]);
// Vivian's arms under her: at the back and under the knees, the palms up; her face down toward the one she holds. In her own frame [up, front, left].
export const VIVIAN_HOLD=Object.freeze([
 row('Neck','Head',[1,.22,-.04]),row('Head','HeadTop_End',[1,.42,-.10]),
 row('LeftArm','LeftForeArm',[-1,.3,.63]),row('LeftForeArm','LeftHand',[-.45,1,.05]),
 row('RightArm','RightForeArm',[-1,.38,-.27]),row('RightForeArm','RightHand',[-.2,1,.38]),
]);
const HOLD=wrists([-90,42,0],[-42,-50,0]);
// Her hands' height over her feet as she stands and holds.
const HELD=1.055;
export function createVivianHold(root,{nodes=null}={}){
 if(typeof root?.getDescendants!=='function')return null;
 const list=nodes??root.getDescendants(false),pose=createBonePose(root,VIVIAN_HOLD,{nodes:list}),skin=root.getChildMeshes?.(false).find(mesh=>mesh.skeleton?.bones.some(bone=>/LeftForeArm$/.test(bone.name)))?.skeleton;if(!pose.ready)return null;
 const settle=skin?createJointSettle(bonesOf({skeletons:[skin]}),{}):null,how={legs:false,hands:HOLD,from:null,blend:1};
 const hands=['LeftHand','RightHand'].map(name=>list.find(node=>node.name.endsWith(M+name))).filter(Boolean);
 return {
  apply(weight){const k=clamp(weight);if(!(k>.001))return;pose.apply(k);settle?.apply(Math.min(1,k*2),how);},
  // How much higher her hands are now than where they hold somebody as she stands (she breathes, and her shoulders go with her step): who lies in them goes with them.
  get sway(){if(hands.length<2)return 0;let y=0;for(let i=0;i<2;i++){hands[i].computeWorldMatrix(true);y+=hands[i].absolutePosition.y;}return Math.max(-.08,Math.min(.08,y/2-root.absolutePosition.y-HELD));},
 };
}
const HANDS=Object.freeze({over:wrists([-20,14,0],[-20,-10,0]),floor:wrists([-20,10,0],[-8,-46,0]),bar:wrists([20,-24,0],[36,14,0]),none:null});
// What may touch the floor: [joint, how far its skin is from it] measured on her armour.
const CONTACT=Object.freeze([['RightLeg',.070],['RightToeBase',.030],['LeftFoot',.112],['RightFoot',.112]]);
const shift=new Vector3(),inverse=new Matrix();
// Her sheath (scabbard-stance.js hangs it from her hips and never turns it): on her knee it stood on end like a post, its tip 14 to 17 cm in the stone (measured
// 2026-12-29). There it is laid back past her hip, as a hand would: which way it points, in her own frame [up, front, left].
export const SHEATH_BACK=Object.freeze([-.50,-1,.30]);
const down=new Vector3(),back=new Vector3(),swung=new Quaternion(),held=new Quaternion(),above=new Quaternion(),NONE=Quaternion.Identity();
export function createRikaPose(actor,{nodes=null}={}){
 const list=nodes??actor.getDescendants(false),by=name=>list.find(node=>node.name===M+name||node.name.endsWith(' '+M+name)||node.name.endsWith('.'+M+name))??null,hips=by('Hips');
 const kneel=createBonePose(actor,RIKA_KNEEL,{nodes:list}),bar=createBonePose(actor,RIKA_BAR,{nodes:list});if(!kneel.ready||!hips?.parent)return null;
 const skin=actor.getChildMeshes?.(false).find(mesh=>mesh.skeleton?.bones.some(bone=>/LeftForeArm$/.test(bone.name)))?.skeleton,settle=skin?createJointSettle(bonesOf({skeletons:[skin]}),{hinge:HINGES.warrior}):null;
 const sheath=list.find(node=>node.name==='v03-scabbard-anchor'&&node.rotationQuaternion)??null,hung=sheath?.rotationQuaternion.clone()??null;let laid=false;
 const lay=k=>{
  if(!sheath||sheath.isDisposed?.())return;if(!(k>.001)){if(laid){laid=false;sheath.rotationQuaternion.copyFrom(hung);sheath.markAsDirty();}return;}
  laid=true;sheath.rotationQuaternion.copyFrom(hung);sheath.markAsDirty();sheath.computeWorldMatrix(true);const m=actor.computeWorldMatrix(true).m,[u,f,l]=SHEATH_BACK;
  Vector3.TransformNormalToRef(Vector3.DownReadOnly,sheath.getWorldMatrix(),down);down.normalize();back.set(m[4]*u+m[8]*f+m[0]*l,m[5]*u+m[9]*f+m[1]*l,m[6]*u+m[10]*f+m[2]*l).normalize();
  Quaternion.FromUnitVectorsToRef(down,back,swung);Quaternion.SlerpToRef(NONE,swung,Math.min(1,k),swung);swung.multiplyToRef(sheath.absoluteRotationQuaternion,held);
  sheath.parent.absoluteRotationQuaternion.conjugateToRef(above);above.multiplyToRef(held,sheath.rotationQuaternion);sheath.markAsDirty();sheath.computeWorldMatrix(true);
 };
 const touch=CONTACT.map(([name,off])=>({node:by(name),off})).filter(one=>one.node),last={on:false,x:0,y:0,z:0,dx:0,dy:0,dz:0},how={legs:true,hands:null,from:null,blend:1};
 return {
  // down: 0 standing .. 1 on her knee; pressed: 0..1 forced lower there; barring: 0..1. floor: its height under her.
  apply(down,pressed,barring,floor){
   const k=clamp(down),p=clamp(pressed),b=clamp(barring)*(1-k);
   const at=hips.position;if(last.on&&at.x===last.x&&at.y===last.y&&at.z===last.z){at.x-=last.dx;at.y-=last.dy;at.z-=last.dz;}last.on=false;
   if(!(k>.001)&&!(b>.001)){lay(0);return;}
   if(b>.001)bar.apply(b);if(k>.001)kneel.apply(k,p);
   if(settle){how.hands=k>.001?p>.001?HANDS.floor:HANDS.over:HANDS.bar;how.from=k>.001&&p>.001?HANDS.over:null;how.blend=k>.001&&p>.001?p:1;settle.apply(Math.min(1,Math.max(k,b)*4),how);}
   // Down to the floor by whatever is lowest; on her feet the clip's own soles are.
   let low=Infinity;const size=Math.abs(actor.absoluteScaling?.y)||1;for(let i=0;i<touch.length;i++){const one=touch[i];one.node.computeWorldMatrix(true);const h=one.node.absolutePosition.y-floor-one.off*size;if(h<low)low=h;}
   if(!Number.isFinite(low))return;
   hips.parent.computeWorldMatrix(true).invertToRef(inverse);shift.set(0,-low*Math.max(k,b),0);Vector3.TransformNormalToRef(shift,inverse,shift);at.addInPlace(shift);
   last.on=true;last.x=at.x;last.y=at.y;last.z=at.z;last.dx=shift.x;last.dy=shift.y;last.dz=shift.z;hips.computeWorldMatrix(true);lay(k);
  },
  // The sheath hangs again as it was.
  release(){lay(0);},
 };
}

// What was in the folds of the shroud: the stems and flowers of the plant of the hill, without the leaves it grows from, fallen flat on the stone.
// flat: how thick the handful lies; cut: metres over its root where it was picked. Its geometry is this visual's own (owned-model.js).
const PICKED=Object.freeze({cut:.15,size:.62,flat:.09});
export function layFlowers(visual,x,y,z,yaw){
 const root=visual?.root;if(!root)return;
 for(const mesh of visual.meshes??[]){
  const places=mesh.getVerticesData?.('position'),indices=mesh.getIndices?.();if(!places||!indices||mesh.metadata?.moonforestPlaceholder)continue;
  const kept=[];for(let i=0;i<indices.length;i+=3)if(places[indices[i]*3+1]>PICKED.cut&&places[indices[i+1]*3+1]>PICKED.cut&&places[indices[i+2]*3+1]>PICKED.cut)kept.push(indices[i],indices[i+1],indices[i+2]);
  if(kept.length)mesh.setIndices(kept);
 }
 if(root.rotation)root.rotation.x=Math.PI/2;root.scaling?.copyFromFloats?.(PICKED.size,PICKED.size,PICKED.flat);visual.place(x,y+.03,z,yaw);
}
