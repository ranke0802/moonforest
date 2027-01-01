// The old Rika's skeleton once more, for the new body alone. The game's own joints do all the game's work (blows, seats, camera points) and are never moved for a picture:
// when a frame of the game is complete its pose is copied here joint for joint, and whatever the new body needs otherwise (hips led by her own clip, the body a little behind its place in a
// run, a sheath swung clear of a thigh) happens to this copy. It stands `grow` times as tall, on the same ground.
// Sword, sheath and belt are the game's own nodes: while the picture is drawn they hang on the copy, at the same place on it (wear), and then go back to where the game has them, to the bit (give).
//  body: what her movements ask for (sync.mjs puts these in place of lookups by name): {actor, saddle, sword, anchor, harness, skeleton, run, ground, shield0…}
// Lifetime: the new body's. No observers, no drawing; its nodes are not in the scene's lists.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {HILTS} from '../../longsword-review/sword-arms.js';
import {quickMatrices} from './quick.js';
import {nativeRikaCounts,nativeRikaOn} from '../native-rika-fast.js';

const short=name=>name.replace(/^.*mixamorig:/,'');
export function createPuppet({scene,container,actor,carrier=null,grow=1}){
 const hang=carrier??actor,skeleton=container.skeletons?.find(s=>s.bones.some(b=>/Hips$/.test(b.name)));if(!skeleton)throw new Error('new Rika: no skeleton to follow');
 const made=[],node=(name,parent=null)=>{const n=new TransformNode(name,scene,false);n.rotationQuaternion=new Quaternion();if(parent)n.parent=parent;made.push(n);return n;};
 // where she stands (world), her leap and somersault, the seat the game gives her, and her own way beside all that
 const root=node('rika puppet'),lift=node('rika puppet lift',root),seat=node('rika puppet seat',lift),saddle=node('rika puppet saddle',seat),twins=new Map([[hang,saddle]]),pairs=[],S=new Vector3(),fixed=[];
 const local=(from,to)=>{to.position.copyFrom(from.position);if(from.rotationQuaternion)to.rotationQuaternion.copyFrom(from.rotationQuaternion);else Quaternion.FromEulerAnglesToRef(from.rotation.x,from.rotation.y,from.rotation.z,to.rotationQuaternion);to.scaling.copyFrom(from.scaling);};
 // the copy of a node and of everything between it and what she hangs from; moves: a joint, whose turn and place change every frame
 function twin(from,moves=false){
  if(!from)return null;let to=twins.get(from);if(!to){if(from===actor||from===actor.parent)return null;const up=twin(from.parent);if(!up)return null;to=node(from.name,up);local(from,to);twins.set(from,to);}
  if(moves&&!pairs.some(p=>p.from===from))pairs.push({from,to});return to;
 }
 const bones=skeleton.bones.filter(bone=>/mixamorig:/.test(bone.name)).map(bone=>{const from=bone.getTransformNode?.()??bone._linkedTransformNode,to=twin(from,true);return {name:bone.name,getTransformNode:()=>to,getAbsoluteInverseBindMatrix:()=>bone.getAbsoluteInverseBindMatrix()};});// (the old cape's and cloth's joints are nobody's any more)
 // parents first: a copied pose is laid out in one go
 {const depth=n=>{let d=0;for(let p=n.parent;p;p=p.parent)d++;return d;};pairs.sort((a,b)=>depth(a.to)-depth(b.to));}
 const joint=name=>pairs.find(p=>short(p.from.name)===name)??null,hand=joint('RightHand'),line=[root,lift,seat,saddle],between=[hang];for(let n=hang.parent;n&&n!==actor;n=n.parent)between.unshift(n);if(hang===actor)between.length=0;
 // her fingers are read as turns only: nobody asks where they are
 const hipsPair=joint('Hips');
 const limbPairs=pairs.filter(p=>!/Hand(Thumb|Index|Middle|Ring|Pinky)\d/.test(p.from.name));
 const limbs=limbPairs.map(p=>p.to),limbFroms=limbPairs.map(p=>p.from);
 // everything of the copy that is not a joint and lies above one (the model's own frame) stands still
 for(const to of twins.values())if(to!==saddle&&!pairs.some(p=>p.to===to))fixed.push(to);
 const body={actor:root,saddle,sword:null,anchor:null,harness:null,skeleton:{bones},run:null,ground:0},asset={skeletons:[body.skeleton],transformNodes:[...line,...fixed,...pairs.map(p=>p.to)],meshes:[]};
 quickMatrices(asset.transformNodes);
 // ---- what she carries: the game's own nodes
 const things=[],sockets=[],NONE=[],thing=n=>({n,up:null,at:null,p:new Vector3(),q:new Quaternion(),e:new Vector3(),eq:new Quaternion(),euler:false,s:new Vector3(1,1,1),shown:null,world:new Matrix(),worn:false,inside:false,goes:null,lp:new Vector3(),lq:new Quaternion()});
 // (a thing inside another one, for a picture drawn once more: at its place in it as it was drawn; give() puts it back like the others)
 const lies=o=>{const {n}=o;if(n.position.equals(o.lp)&&n.rotationQuaternion.equals(o.lq))return;o.worn=o.inside=true;o.up=n.parent;o.euler=false;o.p.copyFrom(n.position);o.q.copyFrom(n.rotationQuaternion);o.s.copyFrom(n.scaling);n.position.copyFrom(o.lp);n.rotationQuaternion.copyFrom(o.lq);n.markAsDirty();};
 const up=new Matrix(),own=new Matrix();let held=0;const named=(k,n)=>{if((body[k]??null)===n)return;const i=things.findIndex(t=>t.k===k);if(i>=0)things.splice(i,1);body[k]=n;if(n)things.push(Object.assign(thing(n),{k}));};
 // Where a thing hangs, on the copy: a joint, or a socket on one (a shield on her back), which gets its copy when it is first used. null: it goes with something she carries (the blade in its sheath), or it is not on her.
 function hook(from){
  if(!from)return null;const had=twins.get(from);if(had)return had;for(let n=from;n&&n!==hang;n=n.parent)if(things.some(t=>t.n===n))return null;
  const to=twin(from);if(to){quickMatrices([to]);sockets.push({from,to});}return to;
 }
 return {
  body,asset,twin:from=>twins.get(from)??null,joint:name=>joint(name)?.to??null,nodes:asset.transformNodes,
  // which nodes these are; asked anew before each frame, for the game may make them later or change them
  carry({sword=null,anchor=null,harness=null,shields=NONE}){
   named('sword',sword);named('anchor',anchor);named('harness',harness);for(let i=0;i<Math.max(shields.length,held);i++)named('shield'+i,shields[i]??null);held=shields.length;
  },
  // The game's pose, as it is now. ground: the height of the ground she stands on (or over).
  copy(ground=null){
   actor.computeWorldMatrix(true).decompose(S,root.rotationQuaternion,root.position);root.scaling.copyFrom(S).scaleInPlace(grow);body.ground=ground??root.position.y;
   // her leap is as high as the game's, whatever her size
   lift.position.setAll(0);lift.rotationQuaternion.copyFromFloats(0,0,0,1);seat.position.setAll(0);seat.rotationQuaternion.copyFromFloats(0,0,0,1);
   if(between.length>1){local(between[0],lift);lift.position.y/=grow;}if(between.length)local(between.at(-1),seat);
   for(let i=0;i<pairs.length;i++){const {from,to}=pairs[i];to.position.copyFrom(from.position);if(from.rotationQuaternion)to.rotationQuaternion.copyFrom(from.rotationQuaternion);}
   for(let i=0;i<sockets.length;i++)local(sockets[i].from,sockets[i].to);
   if(hand){const hilt=HILTS.get(hand.from);if(hilt)HILTS.set(hand.to,hilt);else HILTS.delete(hand.to);}
  },
  // Native-pose fast copy: only actor world root, leap/seat, sockets, and Hips (skipping 59 other old bones).
  copyHipsOnly(ground=null){
   actor.computeWorldMatrix(true).decompose(S,root.rotationQuaternion,root.position);root.scaling.copyFrom(S).scaleInPlace(grow);body.ground=ground??root.position.y;
   lift.position.setAll(0);lift.rotationQuaternion.copyFromFloats(0,0,0,1);seat.position.setAll(0);seat.rotationQuaternion.copyFromFloats(0,0,0,1);
   if(between.length>1){local(between[0],lift);lift.position.y/=grow;}if(between.length)local(between.at(-1),seat);
   if(hipsPair){const {from,to}=hipsPair;to.position.copyFrom(from.position);if(from.rotationQuaternion)to.rotationQuaternion.copyFrom(from.rotationQuaternion);}
   for(let i=0;i<sockets.length;i++)local(sockets[i].from,sockets[i].to);
  },
  // every matrix of it, parents first, once
  settle(){root.markAsDirty();for(let i=0;i<line.length;i++)line[i].computeWorldMatrix(true);for(let i=0;i<fixed.length;i++)fixed[i].computeWorldMatrix(true);for(let i=0;i<limbs.length;i++)limbs[i].computeWorldMatrix(true);},
  // Native-pose fast settle: only root chain + fixed + Hips (enough for scabbard & belt harness).
  settleHipsOnly(){root.markAsDirty();for(let i=0;i<line.length;i++)line[i].computeWorldMatrix(true);for(let i=0;i<fixed.length;i++)fixed[i].computeWorldMatrix(true);if(hipsPair)hipsPair.to.computeWorldMatrix(true);},
  // Sword, sheath and belt onto the copy. again: as they were shown last (a picture drawn once more while no time has gone by).
  wear(again=false){
   for(const o of things){const {n}=o;if(o.worn||n.isDisposed?.()||!n.isEnabled(false))continue;const to=again?o.shown:hook(n.parent);if(again?!to||o.at!==n.parent:!to){if(!again)o.shown=null;else if(o.goes===n.parent&&n.rotationQuaternion)lies(o);continue;}/* (the blade in its sheath goes with the sheath) */
    o.worn=true;o.up=o.at=n.parent;o.p.copyFrom(n.position);o.s.copyFrom(n.scaling);o.euler=!n.rotationQuaternion;if(o.euler){o.e.copyFrom(n.rotation);Quaternion.FromEulerAnglesToRef(o.e.x,o.e.y,o.e.z,o.eq);n.rotationQuaternion=o.eq;}else o.q.copyFrom(n.rotationQuaternion);
    n.parent=to;if(again){to.computeWorldMatrix(true).invertToRef(up);o.world.multiplyToRef(up,own);own.decompose(n.scaling,n.rotationQuaternion,n.position);}n.markAsDirty();}
  },
  // Where in the world they are shown right now, for a picture drawn once more; before anything of it is taken back: what they hang on goes back too (arms on their way out of a guard, hips led by her clip), and
  // a sword that only kept its place on that hand then stood 15 cm beside hers in every paused picture.
  // (What goes with another thing, the blade in its sheath, is remembered by its place in that: her movements may have laid it otherwise than the game, a blade with two edges turned half about.)
  remember(){for(const o of things){const {n}=o;if(o.worn&&!o.inside){o.shown=n.parent;o.world.copyFrom(n.computeWorldMatrix(true));}else if(!o.worn&&n.rotationQuaternion&&!n.isDisposed?.()){o.goes=n.parent;o.lp.copyFrom(n.position);o.lq.copyFrom(n.rotationQuaternion);}else if(!o.worn)o.goes=null;}},
  give(skipOldFrom=false){
   if(nativeRikaOn()){
    if(skipOldFrom){nativeRikaCounts.giveNativeSkips++;}
    else{for(let i=0;i<limbFroms.length;i++)limbFroms[i].computeWorldMatrix();nativeRikaCounts.giveFingerSkips++;}
   }else{
    for(let i=0;i<pairs.length;i++)pairs[i].from.computeWorldMatrix();// (as the drawn skin of the old body would have asked them: what the game reads between two frames is the same)
   }
   for(const o of things){if(!o.worn)continue;o.worn=o.inside=false;const {n}=o;if(n.isDisposed?.())continue;n.parent=o.up;n.position.copyFrom(o.p);if(o.euler){n.rotationQuaternion=null;n.rotation.copyFrom(o.e);}else n.rotationQuaternion.copyFrom(o.q);n.scaling.copyFrom(o.s);n.markAsDirty();n.computeWorldMatrix();}
  },
  get worn(){for(const o of things)if(o.worn)return true;return false;},
  // One moment of a clip of hers on the copy alone (how her hand lies round a hilt is read off her standing clip).
  sample(group,frame=group?.from??0){if(!group)return false;for(const {target,animation} of group.targetedAnimations){const to=twins.get(target);if(!to)continue;const value=animation.evaluate(frame);if(animation.targetProperty==='rotationQuaternion')to.rotationQuaternion.copyFrom(value);else if(animation.targetProperty==='position')to.position.copyFrom(value);}return true;},
  dispose(){this.give();things.length=0;if(hand)HILTS.delete(hand.to);for(const n of made.reverse())n.dispose(true);made.length=pairs.length=fixed.length=0;sockets.length=0;twins.clear();body.sword=body.anchor=body.harness=null;},
 };
}
