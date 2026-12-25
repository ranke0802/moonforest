// Where a blow meets the shield (2026-12-26). joint-care.js turns her shield arm so that the board stays out of her body; what a blow is held against must not
// move with it (measured: 1158 of 254208 lines over her clips were judged another way). So the arm is seen as it was put right, and judged as the clips came:
// from the animator's own clips, times and weights, with the left arm's keys kept from before. Nothing runs until somebody asks where the board is, which
// the foes do only at the moment of a blow. Where the stance with the scabbard has laid the arm
// (scabbard-stance.js), it does so once more over the arm from before; where anything else has (the long sword's guards), the board is judged where it is seen.
//
// Lifetime: holds the player's nodes and animator; main.js drops it with them. No nodes, no observers of its own.
import {Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {keptOf} from './joint-care.js';

export const JUDGED_ARM=Object.freeze(['LeftShoulder','LeftArm','LeftForeArm','LeftHand']);
const A=new Quaternion(),PART=new Quaternion(),LOCAL=new Matrix(),STEP=new Matrix(),NONE=[];
// One channel at one frame, as animation.js evaluateChannel() has it.
function fromKeys(keys,frame,out){
 const last=keys.length-1;if(frame<keys[0].frame)frame=keys[0].frame;else if(frame>keys[last].frame)frame=keys[last].frame;
 let lo=0,hi=last;while(lo<hi){const mid=(lo+hi+1)>>1;if(keys[mid].frame<=frame)lo=mid;else hi=mid-1;}
 if(lo===last)return out.copyFrom(keys[last].value);const a=keys[lo],b=keys[lo+1];return Quaternion.SlerpToRef(a.value,b.value,(frame-a.frame)/(b.frame-a.frame),out);
}
// (a turn and its opposite are one)
const same=(p,q)=>{const s=p.x*q.x+p.y*q.y+p.z*q.z+p.w*q.w<0?-1:1;return Math.abs(p.x-s*q.x)+Math.abs(p.y-s*q.y)+Math.abs(p.z-s*q.z)+Math.abs(p.w-s*q.w)<1e-6;};

/** The board as the foes' code takes it (computeWorldMatrix, getWorldMatrix, its shape), or null. animator: animation.js CharacterAnimator;
 *  stance(): scabbard-stance.js's judge, as it is worn now. */
export function createJudgedShield({nodes,board,animator,stance=null}){
 const joints=JUDGED_ARM.map(name=>nodes.find(node=>node.name==='mixamorig:'+name)),chest=joints[0]?.parent;
 if(!board||!chest||joints.some((node,i)=>!node||i&&node.parent!==joints[i-1]))return null;
 const clips=new WeakMap(),came=joints.map(()=>new Quaternion()),shown=joints.map(()=>new Quaternion()),world=new Matrix(),left=joints.map((node,k)=>({node,now:shown[k],came:came[k]}));
 // A clip's four channels, now and as they came, and whether anything of this arm was changed in it; null: it does not have them all.
 const clip=group=>{let row=clips.get(group);if(row!==undefined)return row;
  const mine=joints.map(node=>{const animation=group.targetedAnimations.find(o=>o.target===node&&o.animation.targetProperty==='rotationQuaternion')?.animation,now=animation?.getKeys();return now?{now,came:keptOf(animation)??now}:null;});
  row=mine.includes(null)?null:{joints:mine,changed:mine.some(o=>o.now!==o.came)};clips.set(group,row);return row;};
 // The clips' share of a joint, blended as finalizeBlends() does.
 const entries=[],rows=[];
 const blend=(k,key,out)=>{let total=0;for(let i=0;i<entries.length;i++){const w=entries[i].weight,{group}=entries[i],size=group.to-group.from,seconds=animator.durations[entries[i].state],frame=group.from+(seconds>0?entries[i].clipTime/seconds:0)*size;
   if(!i){fromKeys(rows[i].joints[k][key],frame,out);total=w;continue;}fromKeys(rows[i].joints[k][key],frame,PART);total+=w;Quaternion.SlerpToRef(out,PART,w/total,out);}return out;};
 const list=entry=>{if(entry.weight>0)entries.push(entry);};
 let judged=false,relaid=false;const read=()=>{world.copyFrom(board.computeWorldMatrix(true));};
 const look=()=>{
  judged=relaid=false;entries.length=rows.length=0;if(board.parent!==joints[3])return false;animator.active.forEach(list);if(!entries.length)return false;
  let changed=false;for(let i=0;i<entries.length;i++){const row=clip(entries[i].group);if(!row)return false;rows.push(row);changed||=row.changed;}if(!changed)return false;
  let bare=true;for(let k=0;k<4;k++){if(!same(blend(k,'now',shown[k]),joints[k].rotationQuaternion))bare=false;blend(k,'came',came[k]);}
  if(!bare){relaid=!!stance?.()?.judge?.(left,same,read);board.computeWorldMatrix(true);return judged=relaid;}
  return judged=true;
 };
 const lay=()=>{
  if(relaid)return world;
  world.copyFrom(chest.computeWorldMatrix(true));for(let k=0;k<5;k++){const node=k<4?joints[k]:board,q=k<4?came[k]:board.rotationQuaternion??Quaternion.RotationYawPitchRollToRef(board.rotation.y,board.rotation.x,board.rotation.z,A);
   Matrix.ComposeToRef(node.scaling,q,node.position,LOCAL);LOCAL.multiplyToRef(world,STEP);world.copyFrom(STEP);}
  entries.length=rows.length=0;return world;
 };
 return {
  board,get judged(){return judged;},get name(){return board.name;},get geometry(){return board.geometry;},getVerticesData:kind=>board.getVerticesData?.(kind)??NONE,
  computeWorldMatrix(force=false){return look()?lay():board.computeWorldMatrix(force);},
  getWorldMatrix(){return look()?lay():board.getWorldMatrix();},
  getAbsolutePosition(){return this.computeWorldMatrix(true).getTranslation();},
 };
}
