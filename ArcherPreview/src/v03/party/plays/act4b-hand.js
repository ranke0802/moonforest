// The last scene of chapter 2 (act4.js c2-hand, stage-act4b.js bedside; until 2026-12-30 a painting under four lines). As he lay before the gate (c2-farewell) she holds his left hand between both of hers; there it slid
// out of them. Here it stirs.
//  both     the two of them, one lamp at his head.
//  fingers  his hand in hers, from near by: two of his fingers bend a little and lie still; and once more.
//  lips     her face over him, she does not breathe; then his: the breast comes up, once, slowly, and his lips move without a sound.
// His last word is said in the dark (the cue `black`): nothing of it is here.
//
// His glove is one piece on the hand's bone (the approved model). Two fingers of it are hung on the finger bones that lie in them for as long as this picture is made, by its weights alone: in his bind pose, and until they
// stir, every corner is where it was. Given back in close(). Made here: a lamp of clay and its light, three draws.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {m} from '../pose-parts.js';
import {clayLamp} from './act12-things.js';
import {ease,handOf,softLights} from './act4a-parts.js';

// Her two wrists from the middle of his hand, in her own frame [to that wrist's side, up, ahead] (as at the gate, act3-farewell.js HELD; its own here).
export const HOLDS=Object.freeze({left:Object.freeze([.056,.040,-.070]),right:Object.freeze([.080,.036,-.004]),middle:.62});
const LAMP=Object.freeze([1,.70,.36]),WARM=Object.freeze([1,.56,.25]),GOLD=Object.freeze([1,.82,.52]);
const span=(t,a,b)=>ease((t-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k;
// Seconds of the picture `fingers`: when they bend, how long it takes, how far (radians at the first joint; the second goes half as far); the other finger comes a little later and less.
export const STIRS=Object.freeze([Object.freeze({at:1.15,up:.34,holds:.30,down:.85,by:.20}),Object.freeze({at:3.05,up:.42,holds:.55,down:1.15,by:.27})]);
export const FINGERS=Object.freeze([Object.freeze({name:'LeftHandIndex',share:1,late:0}),Object.freeze({name:'LeftHandMiddle',share:.62,late:.10})]);
// The picture `lips`: her face until then; he breathes in; what his lips do (seconds after the cut, the shapes of his own face).
export const WAKES=Object.freeze({face:2.7,breath:Object.freeze({at:3.0,up:1.7,down:2.4,rise:.016}),mouths:Object.freeze([Object.freeze([4.75,'E']),Object.freeze([5.10,null]),Object.freeze([5.45,'E']),Object.freeze([5.85,null]),Object.freeze([6.05,'A']),Object.freeze([6.45,null])])});
/** How far a finger is bent, `t` seconds into its picture, as a share of a radian. */
export function stirring(t,late=0){let v=0;for(const s of STIRS){const u=t-s.at-late;v=Math.max(v,s.by*span(u,0,s.up)*(1-span(u,s.up+s.holds,s.up+s.holds+s.down)));}return v;}
/** How far his breast is up, metres. */
export function firstBreath(t){const b=WAKES.breath;return b.rise*span(t,b.at,b.at+b.up)*(1-span(t,b.at+b.up+.35,b.at+b.up+.35+b.down));}

export default function make(stage,set){
 const at=role=>stage.people.get(role),to={left:new Vector3(),right:new Vector3()},P=new Vector3(),turn=new Quaternion(),world=new Quaternion(),back=new Quaternion(),axis=new Vector3(),hand=handOf(),flame=new Vector3();
 let lamp=null,glow=null,time=0,skin=null,shape=null,bent=false,tried=false;
 // From the joint of his chest, in the way he lies (act3-farewell.js onHim).
 const onHim=([head,up,own],out)=>{const j=at('j'),n=j?.rig?.find(m('Spine2'));if(!n)return false;n.computeWorldMatrix(true);out.copyFrom(n.absolutePosition);const s=Math.sin(j.yaw),c=Math.cos(j.yaw);out.x+=-s*head-c*own;out.y+=up;out.z+=-c*head+s*own;return true;};
 // Two fingers of his glove, by the weights of its corners.
 function hang(){
  const one=at('j'),asset=one?.body?.record?.encounter?.asset;if(skin||!asset)return;
  try{
   for(const mesh of asset.meshes){
    if(!mesh.getTotalVertices?.()||!mesh.skeleton||!mesh.isVerticesDataPresent?.(VertexBuffer.MatricesIndicesKind))continue;const bones=mesh.skeleton.bones,hand=bones.findIndex(b=>b.name.endsWith('LeftHand'));if(hand<0)continue;
    const I=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),W=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind),V=mesh.getVerticesData(VertexBuffer.PositionKind);let any=0;for(let i=0;i<V.length/3;i++)if(I[i*4]===hand&&W[i*4]>.5)any++;if(any<60)continue;
    const nI=Float32Array.from(I),nW=Float32Array.from(W),rows=[];
    for(const f of FINGERS){
     const chain=[1,2,3,4].map(k=>bones.findIndex(b=>b.name.endsWith(f.name+k)));if(chain.some(k=>k<0))continue;
     // where the joints lie in the space of the corners, as the body was bound
     const seat=chain.map(k=>{const q=bones[k].getAbsoluteInverseBindMatrix().clone().invert();return [q.m[12],q.m[13],q.m[14]];});rows.push({f,chain,seat});
    }
    if(rows.length<FINGERS.length)continue;
    const others=['LeftHandRing','LeftHandPinky','LeftHandThumb'].map(n=>[1,2,3,4].map(k=>bones.findIndex(b=>b.name.endsWith(n+k)))).filter(c=>c.every(k=>k>=0)).map(chain=>({chain,seat:chain.map(k=>{const q=bones[k].getAbsoluteInverseBindMatrix().clone().invert();return [q.m[12],q.m[13],q.m[14]];})}));
    const away=(p,seat)=>{let best=[Infinity,0];for(let s=0;s<3;s++){const a=seat[s],b=seat[s+1],d=[0,1,2].map(i=>b[i]-a[i]),l=d.reduce((v,x)=>v+x*x,0)||1e-12,u=Math.max(0,Math.min(1,d.reduce((v,x,i)=>v+x*(p[i]-a[i]),0)/l)),q=Math.hypot(...[0,1,2].map(i=>p[i]-a[i]-d[i]*u));if(q<best[0])best=[q,s+u];}return best;};
    for(let i=0;i<V.length/3;i++){
     if(I[i*4]!==hand||W[i*4]<.5)continue;const p=[V[i*3],V[i*3+1],V[i*3+2]];let near=null,most=Infinity;for(const row of rows){const [d,s]=away(p,row.seat);if(d<most){most=d;near={row,s};}}
     let other=Infinity;for(const row of others)other=Math.min(other,away(p,row.seat)[0]);if(other<most)continue;
     // from the knuckle on: nothing of it at the knuckle, all of it a third of the way along the first bone; the second joint the same
     const one=ease((near.s-.10)/.45),two=ease((near.s-1.0)/.5);if(one<=0)continue;
     nI[i*4]=hand;nW[i*4]=1-one;nI[i*4+1]=near.row.chain[0];nW[i*4+1]=one*(1-two);nI[i*4+2]=near.row.chain[1];nW[i*4+2]=one*two;nI[i*4+3]=0;nW[i*4+3]=0;
    }
    skin??=[];const nodes=rows.map(({f,chain})=>({f,first:bones[chain[0]].getTransformNode?.()??null,second:bones[chain[1]].getTransformNode?.()??null}));skin.push({mesh,I:Float32Array.from(I),W:Float32Array.from(W),nI,nW,nodes,rest:null});
   }
  }catch(error){console.warn('[MoonForest 0.4] his fingers',error);skin=null;}
 }
 // The finger bones as they were bound: the corners lie where they lay, whatever the clip does with these bones.
 function restOf(row){
  const bones=row.mesh.skeleton.bones;row.rest=row.nodes.map(({f})=>[1,2].map(k=>{const b=bones.find(x=>x.name.endsWith(f.name+k)),up=k===1?bones.find(x=>x.name.endsWith('LeftHand')):bones.find(x=>x.name.endsWith(f.name+1));const world=b.getAbsoluteInverseBindMatrix().clone().invert(),mine=world.multiply(up.getAbsoluteInverseBindMatrix()),q=new Quaternion();mine.decompose(undefined,q,undefined);return q.normalize();}));
 }
 // Each of the two about the hand's own width, toward its palm; both joints, the second one half as far.
 function curl(j){
  const know=hand.read(j.rig,'Left');if(know){Vector3.CrossToRef(hand.fingers,hand.palm,axis);axis.normalize();}
  for(const row of skin)for(let i=0;i<row.nodes.length;i++){
   const n=row.nodes[i],v=know&&stage.cam==='fingers'?stirring(time,n.f.late)*n.f.share:0;
   for(let q=0;q<2;q++){const node=q?n.second:n.first;if(!node?.rotationQuaternion||!node.parent)continue;node.rotationQuaternion.copyFrom(row.rest[i][q]);node.markAsDirty?.();node.computeWorldMatrix(true);if(!v)continue;
    Quaternion.RotationAxisToRef(axis,v*(q?.55:1),turn);turn.multiplyToRef(node.absoluteRotationQuaternion,world);node.parent.absoluteRotationQuaternion.conjugateToRef(back);back.multiplyToRef(world,node.rotationQuaternion);node.markAsDirty?.();node.computeWorldMatrix(true);}
  }
 }
 function wear(on){if(!skin||bent===on)return;bent=on;for(const row of skin){if(row.mesh.isDisposed?.())continue;row.mesh.setVerticesData(VertexBuffer.MatricesIndicesKind,on?row.nI:row.I,false);row.mesh.setVerticesData(VertexBuffer.MatricesWeightsKind,on?row.nW:row.W,false);}}
 return {
  async prepare(){
   const scene=stage.scene;if(!scene)return;lamp=clayLamp(scene,'v04-bedside-lamp');glow=softLights(scene,'v04-bedside-light',6);await Promise.all([lamp.settled,glow.settled]);
  },
  open(){
   const p=stage.spot(set.lamp);if(lamp){lamp.mesh.position.set(p.x,p.y,p.z);lamp.mesh.rotation.y=p.yaw;lamp.mesh.setEnabled(true);}flame.set(p.x,p.y+.075,p.z);glow?.show(true);
  },
  shot(){time=0;},
  update(dt){
   time+=dt;const j=at('j'),living=j?.body?.record?.living;
   if(stage.cam==='lips'){let want=null;for(const [t,v] of WAKES.mouths)if(time>=t)want=v;if(want!==shape){shape=want;living?.say?.(want,{blend:.16});}}else if(shape){shape=null;living?.say?.(null);}
  },
  look(asked,age,eye,aim){
   if(asked!=='lips'&&asked!=='both'&&asked!=='fingers')return false;const name=asked==='lips'?age<WAKES.face?'over':'his':asked,s=set.shots[name],t=asked==='lips'&&name==='his'?age-WAKES.face:age,k=span(t,0,s.seconds);
   const put=(a,b,out)=>{const q=stage.spot([mix(a[0],b[0],k),mix(a[1],b[1],k),0,0]);out.set(q.x,q.y+mix(a[2],b[2],k),q.z);};put(s.eye[0],s.eye[1],eye);put(s.aim[0],s.aim[1],aim);stage.lens?.(s.fov);return true;
  },
  reach(one){
   const j=at('j'),a=j?.rig?.find(m('LeftHand')),b=j?.rig?.find(m('LeftHandMiddle1'));if(one.role!=='e'||!a||!b)return null;a.computeWorldMatrix(true);b.computeWorldMatrix(true);Vector3.LerpToRef(a.absolutePosition,b.absolutePosition,HOLDS.middle,P);
   const s=Math.sin(one.yaw),c=Math.cos(one.yaw),l=one.rig.left;for(const side of SIDES){const [aside,up,ahead]=HOLDS[side],k=side==='left'?l:-l;to[side].set(P.x+c*k*aside+s*ahead,P.y+up,P.z-s*k*aside+c*ahead);}return to;
  },
  draw(){
   const j=at('j');
   if(j?.rig){
    // once, in the dark before the first of these pictures
    if(!tried){tried=true;hang();if(skin)for(const row of skin)restOf(row);wear(true);}
    if(bent)curl(j);
    if(stage.cam==='lips')j.rig.chest?.(firstBreath(time));
   }
   if(!glow)return;const f=.94+.04*Math.sin(time*7.1)+.02*Math.sin(time*17.3),near=.72,b=stage.cam==='lips'?firstBreath(time)/WAKES.breath.rise:0;
   glow.spot(0,flame.x,flame.y+.012,flame.z,.020,.036,GOLD,.95*f);glow.spot(1,flame.x,flame.y+.02,flame.z,.15,.15,LAMP,.50*f);glow.spot(2,flame.x,flame.y-.02,flame.z,near,near*.8,WARM,.19*f);glow.pool(3,flame.x,flame.y-.070,flame.z,0,.85,.85,WARM,.22*f);
   // what she has laid into his breast, as the breath goes over it
   if(b>.01&&onHim([-.02,.10,-.02],P)){glow.spot(4,P.x,P.y,P.z,.16,.13,GOLD,.20*b);glow.spot(5,P.x,P.y,P.z,.40,.30,WARM,.09*b);}else{glow.spot(4,0,-99,0,0,0,WARM,0);glow.spot(5,0,-99,0,0,0,WARM,0);}
   glow.send();
  },
  close(){if(shape){shape=null;at('j')?.body?.record?.living?.say?.(null);}wear(false);skin=null;lamp?.dispose();glow?.dispose();lamp=glow=null;},
  inspect:()=>({fingers:skin?.length??0,bent,lamp:!!lamp}),
 };
}
const SIDES=Object.freeze(['left','right']);
