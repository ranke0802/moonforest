// How a blow is seen on a foe that is not staggered by it (blade-rules.js): its chest and head give way for a moment over whatever it is doing, and
// it goes on. A parried one: its sword arm, or its head and chest if it has no arms, is thrown aside (user 2026-12-28: "패링시 몬스터는 큰 경직 후 무기는 튕겨져 나감").
//
// Only the picture: the joints are turned just before it is drawn and put back after it (as combat-feel.js does with its tremor), so that neither the
// clip, the hurt capsules nor the next blow know of it. Eight at a time; nothing is allocated in a fight.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {reducedMotion} from './accessibility.js';
export const FLINCH=Object.freeze({
 hit:Object.freeze({seconds:.30,chest:.20,head:.26}),stagger:Object.freeze({seconds:.42,chest:.30,head:.34}),
 check:Object.freeze({seconds:.34,chest:.16,head:.10,arm:.42}),thrown:Object.freeze({seconds:.95,chest:.34,head:.30,arm:1.25}),
});
const PARTS=[['chest',/(^|:)(Spine2|Chest|Spine02|spine_?0?2)$/i,/(^|:)(Spine1|Spine|Torso|Body)$/i],['head',/(^|:)(Neck|neck_?0?1?)$/i,/(^|:)Head$/i],['arm',/(^|:)(RightArm|Arm\.R|UpperArm\.R)$/i,null]];
const SLOTS=8,axis=new Vector3(),turn=new Quaternion(),back=new Quaternion(),local=new Quaternion();
export function createFoeFlinch({reduced=reducedMotion}={}){
 const slots=Array.from({length:SLOTS},()=>({foe:null,kind:null,age:0,x:0,z:1,turned:0,nodes:[null,null,null],was:[new Quaternion(),new Quaternion(),new Quaternion()]})),joints=new WeakMap();
 function jointsOf(foe){
  const asset=foe.asset;if(!asset)return null;let row=joints.get(asset);
  if(!row){const list=asset.transformNodes??Object.values(foe.nodes??{});row=PARTS.map(([,first,other])=>list.find(n=>first.test(n.name))??(other?list.find(n=>other.test(n.name)):null)??null);joints.set(asset,row);}
  return row;
 }
 function start(foe,x,z,kind){
  if(reduced()||!foe?.asset||!(foe.brain?.hp>0))return;let slot=null;
  for(const s of slots)if(s.foe===foe){slot=s;break;}
  if(slot&&slot.kind==='thrown'&&kind!=='thrown'&&slot.age<FLINCH.thrown.seconds*.6)return;
  if(!slot){slot=slots[0];for(const s of slots){if(!s.foe){slot=s;break;}if(s.age>slot.age)slot=s;}}
  const row=jointsOf(foe);if(!row)return;slot.foe=foe;slot.kind=kind;slot.age=0;slot.x=x;slot.z=z;for(let i=0;i<3;i++)slot.nodes[i]=row[i];
 }
 function bend(node,angle,ax,ay,az){
  const parent=node.parent;if(!parent||!node.rotationQuaternion)return;
  parent.computeWorldMatrix(true);axis.set(ax,ay,az);Quaternion.RotationAxisToRef(axis,angle,turn);
  const p=parent.absoluteRotationQuaternion;p.conjugateToRef(back);back.multiplyToRef(turn,local);local.multiplyInPlace(p);local.multiplyToRef(node.rotationQuaternion,turn);node.rotationQuaternion.copyFrom(turn);
 }
 return {
  hit(foe,x,z,verdict='none'){start(foe,x,z,verdict==='none'?'hit':'stagger');},
  // x, z: from the defender to the foe.
  check(foe,x,z){start(foe,x,z,'check');},thrown(foe,x,z){start(foe,x,z,'thrown');},
  get live(){let n=0;for(const s of slots)if(s.foe)n++;return n;},
  update(dt){for(const s of slots)if(s.foe){s.age+=dt;if(s.age>=FLINCH[s.kind].seconds||s.foe.brain?.mode==='down'||!s.foe.asset)s.foe=null;}},
  before(){
   for(const s of slots){
    s.turned=0;const foe=s.foe;if(!foe||foe.renderVisible===false||!foe.actor||foe.actor.isDisposed?.())continue;
    // Out fast, back slowly.
    const F=FLINCH[s.kind],u=s.age/F.seconds,w=u<.18?u/.18:Math.pow(1-(u-.18)/.82,1.6);
    for(let i=0;i<3;i++){
     const node=s.nodes[i],much=F[PARTS[i][0]];if(!node?.rotationQuaternion||!much||node.isDisposed?.())continue;s.was[i].copyFrom(node.rotationQuaternion);s.turned|=1<<i;
     // Over backward, away from the blow: about the level line across its way. The arm goes up and out with it.
     if(i<2)bend(node,much*w,s.z,0,-s.x);else bend(node,much*w,s.z*.8,.6,-s.x*.8);
     node.computeWorldMatrix(true);
    }
   }
  },
  after(){for(const s of slots){if(!s.turned)continue;for(let i=0;i<3;i++)if(s.turned&(1<<i)&&!s.nodes[i].isDisposed?.())s.nodes[i].rotationQuaternion.copyFrom(s.was[i]);s.turned=0;}},
  reset(){for(const s of slots){s.foe=null;s.turned=0;}},
 };
}
