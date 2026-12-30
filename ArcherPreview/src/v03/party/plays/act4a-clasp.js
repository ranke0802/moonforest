// Two hands that close round each other (act4a-woods.js: hers in Vivian's, which draws her up). Her hand lies across the palm that is held out to her, her fingers over its edge at the thumb's side; the long
// fingers come round it from the other side, the thumb over its back. How the two lie was searched on both skins (a grid of distances for every piece of either hand): nothing is deeper in the
// other than a glove gives, 3 mm.
//
// Vivian's fingers hang on the one joint of her hand: as long as such a scene stands they are given to the joints that lie in them (Middle2, Middle3, Thumb1), each corner by where it is on the
// hand; let go of, everything is as it came. Her own hand has its joints (hand_f1, hand_f2, hand_th). Nothing is made per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {handOf} from './act4a-parts.js';

// Metres and radians. at: her wrist in Vivian's hand, along the fingers, to the thumb, out of the palm; cross: how far her fingers are turned from pointing at Vivian's wrist, to the thumb's
// side; dip: down into the palm; roll: the side of her little finger down. hers: her first joint, second, thumb (open: before they close). his: middle joint, last joint, the thumb up out of the
// palm, and across it; wide: the thumb out of the way while hers comes.
export const CLASP=Object.freeze({at:Object.freeze([.1371,-.035,.0471]),cross:1.2566,dip:.28,roll:.2549,hers:Object.freeze([.05,.60,.60]),open:Object.freeze([-.08,-.06,0]),his:Object.freeze([.757,1.20,.959,.765]),wide:Object.freeze([1.25,.15])});
// Where Vivian's hand bends, in the same measures; soft: metres over which it does.
const BENDS=Object.freeze({mid:Object.freeze([.160,0,.001]),last:Object.freeze([.188,0,.006]),thumb:Object.freeze([.066,.036,.006]),along:Object.freeze([.10,.055,-.004]),soft:.008});
const EASY=.47,REST=Object.freeze([0,0]),m=name=>'mixamorig:'+name,smooth=v=>v<=0?0:v>=1?1:v*v*(3-2*v),I=VertexBuffer.MatricesIndicesKind,W=VertexBuffer.MatricesWeightsKind;
/** How much of a corner of that hand goes with the middle joint, the last one, and the thumb: [mid, last, thumb], by its place on the hand (metres). */
export function shares(x,y,out=[0,0,0]){
 out[0]=out[1]=out[2]=0;if(x<.045)return out;const s=BENDS.soft,thumb=y>.047||y>.036&&x>.052&&x<.108;
 if(!thumb&&x>.112){out[0]=smooth((x-BENDS.mid[0]+s)/(2*s));out[1]=smooth((x-BENDS.last[0]+s)/(2*s));}
 if(y>.02&&x<.15&&!(x>.106&&y<.052))out[2]=smooth(((y-.036)*.8+(x-.066)*.3)/.018)*(thumb?1:1-smooth((x-.126+s)/(2*s)));
 return out;
}
export function createClasp(){
 const given=[]/* {mesh, had:[indices, weights]} */,hers=handOf(),f=new Vector3(),t=new Vector3(),p=new Vector3(),a=new Vector3(),b=new Vector3(),o=new Vector3(),q=new Quaternion(),turn=new Quaternion(),up=new Quaternion(),size=new Vector3();
 let hand=null,of=null;const his={at:null,fingers:new Vector3(),thumb:new Vector3(),palm:new Vector3()};
 // ---- Vivian's hand ----
 // The three joints, how each lies on the hand in the bind pose, and what the hand's own measures are there (its metres along f, t, p).
 function learn(rig){
  const root=rig.find(m('RightHand'));if(!root||root===of)return hand;letGo();of=root;hand=null;let top=root;while(top.parent)top=top.parent;
  let skin=null;for(const mesh of top.getChildMeshes(false))if(mesh.skeleton&&mesh.getTotalVertices()&&mesh.skeleton.bones.some(bone=>bone.getTransformNode?.()===root)){skin=mesh.skeleton;break;}if(!skin)return null;
  const index=name=>skin.bones.findIndex(bone=>bone.name.endsWith(m(name))),rows={hand:index('RightHand'),lead:index('RightHandMiddle1'),mid:index('RightHandMiddle2'),last:index('RightHandMiddle3'),thumb:index('RightHandThumb1')};if(Object.values(rows).some(i=>i<0))return null;
  const into=skin.bones[rows.hand].getAbsoluteInverseBindMatrix(),lies=i=>Matrix.Invert(skin.bones[i].getAbsoluteInverseBindMatrix()).multiply(into),F=lies(rows.lead).getTranslation(),T=lies(rows.thumb).getTranslation();
  root.computeWorldMatrix(true);const w=root.getWorldMatrix().m,scale=Math.hypot(w[0],w[1],w[2]);F.normalize();T.subtractInPlace(F.scale(Vector3.Dot(T,F))).normalize();const P=Vector3.Cross(T,F).normalize(),at=([x,y,z])=>F.scale(x/scale).addInPlace(T.scale(y/scale)).addInPlace(P.scale(z/scale)),along=at(BENDS.along).normalize();
  hand={root,scale,F,T,P,joints:[['mid',BENDS.mid,Vector3.Cross(F,P)],['last',BENDS.last,Vector3.Cross(F,P)],['thumb',BENDS.thumb,Vector3.Cross(along,P).normalize()]].map(([key,about,axis])=>({key,node:skin.bones[rows[key]].getTransformNode(),lies:lies(rows[key]),about:at(about),axis,by:new Matrix(),world:new Matrix()}))};
  const local=new Vector3(),part=[0,0,0],done=new Set();
  for(const mesh of top.getChildMeshes(false)){
   if(mesh.skeleton!==skin||!mesh.getTotalVertices()||done.has(mesh.geometry))continue;done.add(mesh.geometry);const X=mesh.getVerticesData(VertexBuffer.PositionKind),had=[mesh.getVerticesData(I),mesh.getVerticesData(W)];if(!X||!had[0]||!had[1])continue;const J=Float32Array.from(had[0]),K=Float32Array.from(had[1]);let any=false;
   for(let i=0;i<X.length/3;i++){
    let most=0,main=-1;for(let k=0;k<4;k++)if(K[i*4+k]>most){most=K[i*4+k];main=J[i*4+k];}if(main!==rows.hand&&!/RightHand(Middle|Thumb)/.test(skin.bones[main]?.name??''))continue;
    Vector3.TransformCoordinatesFromFloatsToRef(X[i*3],X[i*3+1],X[i*3+2],into,local);shares(Vector3.Dot(local,F)*scale,Vector3.Dot(local,T)*scale,part);if(!(part[0]+part[2]>1e-4))continue;any=true;
    const rest=Math.max(0,1-part[0]-part[2]);J.set([rows.hand,rows.mid,rows.last,rows.thumb],i*4);K.set([rest,part[0]-part[1],part[1],part[2]],i*4);
   }
   if(any){mesh.setVerticesData(I,J,false);mesh.setVerticesData(W,K,false);given.push({mesh,had});}
  }
  return hand;
 }
 // k: 0 the open hand, 1 closed.
 function bend(joint,angle,before,extra=0){
  // About its place on the hand (carried along by the joint before it), in the hand's own space.
  o.copyFrom(joint.about);if(before)Vector3.TransformCoordinatesToRef(o,before.by,o);Quaternion.RotationAxisToRef(joint.axis,angle,q);if(extra){Quaternion.RotationAxisToRef(hand.P,extra,turn);turn.multiplyToRef(q,q);}
  Matrix.FromQuaternionToRef(q,M);Vector3.TransformNormalToRef(o,M,a);M.setTranslationFromFloats(o.x-a.x,o.y-a.y,o.z-a.z);if(before)before.by.multiplyToRef(M,joint.by);else joint.by.copyFrom(M);
  joint.lies.multiplyToRef(joint.by,M);M.multiplyToRef(hand.root.getWorldMatrix(),joint.world);const node=joint.node;node.parent.computeWorldMatrix(true).invertToRef(M);joint.world.multiplyToRef(M,M);M.decompose(size,q,o);
  node.position.copyFrom(o);if(node.rotationQuaternion)node.rotationQuaternion.copyFrom(q);node.markAsDirty();node.computeWorldMatrix(true);
 }
 const M=new Matrix();
 function letGo(){for(const {mesh,had} of given.splice(0))if(!mesh.isDisposed()){mesh.setVerticesData(I,had[0],false);mesh.setVerticesData(W,had[1],false);}hand=of=null;}
 // ---- hers ----
 const spin=(node,axis,by)=>{if(!node?.parent||!node.rotationQuaternion)return;node.computeWorldMatrix(true);Quaternion.RotationAxisToRef(axis,by,turn);turn.multiplyToRef(node.absoluteRotationQuaternion,q);node.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(q,node.rotationQuaternion);node.markAsDirty();node.computeWorldMatrix(true);};
 return {
  /** Vivian's hand, so far closed (0..1); waits: hers is on its way into it. Every frame while the scene stands, after her pose. */
  close(rig,k,waits=false){if(!rig||!learn(rig))return false;hand.root.computeWorldMatrix(true);const [mid,last,thumb]=hand.joints,[g1,g2,rise,over]=CLASP.his,[r0,o0]=waits?CLASP.wide:REST;bend(mid,g1*k,null);bend(last,g2*k,mid);bend(thumb,r0+(rise-r0)*k,null,o0+(over-o0)*k);return true;},
  /** Vivian's right hand as it lies in this frame: {at, fingers, thumb, palm}, from the joint of the hand alone (its thumb's own joint goes with the thumb as that closes); null: not there. */
  hand(rig){if(!rig||!learn(rig))return null;hand.root.computeWorldMatrix(true);const w=hand.root.getWorldMatrix();his.at=hand.root.absolutePosition;for(const [from,to] of [[hand.F,his.fingers],[hand.T,his.thumb],[hand.P,his.palm]]){Vector3.TransformNormalToRef(from,w,to);to.normalize();}return his;},
  /** Where her wrist belongs in it; fingers, thumb: which way her hand then lies. v: hand(rig). */
  lies(v,at,fingers,thumb){
   const [x,y,z]=CLASP.at,c=Math.cos(CLASP.cross),s=Math.sin(CLASP.cross),d=Math.sin(CLASP.dip),e=Math.cos(CLASP.dip),r=Math.sin(CLASP.roll),u=Math.cos(CLASP.roll);
   if(at){at.copyFrom(v.at);v.fingers.scaleAndAddToRef(x,at);v.thumb.scaleAndAddToRef(y,at);v.palm.scaleAndAddToRef(z,at);}
   if(fingers){fingers.setAll(0);v.fingers.scaleAndAddToRef(-c*e,fingers);v.thumb.scaleAndAddToRef(s*e,fingers);v.palm.scaleAndAddToRef(-d,fingers);}
   if(thumb){thumb.setAll(0);v.fingers.scaleAndAddToRef(-s*u-c*d*r,thumb);v.thumb.scaleAndAddToRef(-c*u+s*d*r,thumb);v.palm.scaleAndAddToRef(e*r,thumb);}
  },
  /** How far her left wrist would bend for it beyond what is easy (EASY), as the turn of Vivian's hand about its own fingers that takes this away: radians. v: as above; at the end of her pose. */
  eases(rig,v){
   const elbow=rig?.find(m('LeftForeArm'));if(!elbow||!hers.read(rig,'Left'))return 0;elbow.computeWorldMatrix(true);hers.at.subtractToRef(elbow.absolutePosition,a);a.normalize();
   const bent=Math.asin(Math.max(-1,Math.min(1,-Vector3.Dot(a,hers.palm)))),more=bent>EASY?bent-EASY:bent<-EASY?bent+EASY:0;if(!more)return 0;Vector3.CrossToRef(v.fingers,v.palm,b);return -more*Math.sign(Vector3.Dot(a,b)||1);
  },
  /** Her left elbow opened or closed by the last degrees, so that her wrist is as far from the shoulder as its place (wrist-there.js then turns the arm to it). */
  spans(rig,to){
   const arm=rig?.find(m('LeftArm')),fore=rig?.find(m('LeftForeArm')),wrist=rig?.find(m('LeftHand'));if(!arm||!fore||!wrist)return;for(const one of [arm,fore,wrist])one.computeWorldMatrix(true);const E=fore.absolutePosition;
   arm.absolutePosition.subtractToRef(E,a);wrist.absolutePosition.subtractToRef(E,b);const u=a.length(),v=b.length(),d=Math.min(Vector3.Distance(to,arm.absolutePosition),(u+v)*.998);if(!(u>1e-3&&v>1e-3))return;
   const now=Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(a,b)/u/v))),then=Math.acos(Math.max(-1,Math.min(1,(u*u+v*v-d*d)/(2*u*v))));Vector3.CrossToRef(a,b,o);if(o.lengthSquared()<1e-10)return;o.normalize();spin(fore,o,Math.max(-.35,Math.min(.35,then-now)));
  },
  turn(rig,v,by){if(by)spin(rig.find(m('RightHand')),v.fingers,by);},
  /** Her left hand's fingers, on top of what her pose has them do. */
  curl(rig,k){if(!hers.read(rig,'Left'))return;f.copyFrom(hers.fingers);t.copyFrom(hers.thumb);p.copyFrom(hers.palm);const g=i=>CLASP.open[i]+(CLASP.hers[i]-CLASP.open[i])*k;a.copyFrom(t).scaleInPlace(-1);b.copyFrom(f);p.scaleAndAddToRef(-.4,b);b.normalize();spin(rig.find('hand_f1L'),a,g(0));spin(rig.find('hand_f2L'),a,g(1));spin(rig.find('hand_thL'),b,g(2));},
  dispose:letGo,
 };
}
