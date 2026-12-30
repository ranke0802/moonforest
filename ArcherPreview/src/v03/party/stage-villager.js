// A villager of a told set (h, c, n, v: stage-director.js) in a pose of party-poses.js, as the two of the party take them: laid down on the stone, on her knees, a hand held out.
// {v:{pose:'…'}} in a cue, or `pose` of the set; 'stand' gives the body back to its own clips, its talk and its gaze.
//
// It lies over whatever clip plays, by the visual's `layer` (cast-models.js), joints and wrists settled as theirs are. Nothing is made per frame; one per person and time on the stage:
// end() takes it off again.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {HINGES,bonesOf} from '../joint-settle.js';
import {POSES,createActorPose,layBody} from './party-poses.js';
import {createEyes} from '../eye-line.js';
import {LENS} from './stage-lens.js';

const HINGE=Object.freeze({halian:HINGES['moonforest-halian']});
// one: the person of the director ({npc, role, height, look, …}); look(): a point in the world or null; reach(kind): where the hands of a pose with `reach` go ({left, right}).
// near(): the picture is of this face alone: it is bowed no farther than one of the two would be (stage-lens.js).
export function createVillagerPose(one,{look=()=>null,reach=()=>null,near=()=>false}={}){
 const visual=one.npc?.visual;if(!visual?.layer)return null;
 const body={x:0,y:0,z:0,yaw:0,height:one.height,raise:0},ask={look:null,down:0,facing:0,reach:null,bow:null,cut:false},head=new Vector3();
 // Held to his mark: in a talk he would step round to whom he looks at, the stone under him or not.
 const mark={get x(){return one.x;},get y(){return one.y;},get z(){return one.z;},get yaw(){return one.yaw;},speed:0};
 // A pose made for this body, where the common one does not fit it: 'lying/halian' for `lying`.
 const poseOf=name=>POSES[name+'/'+one.id]??POSES[name]??POSES.stand;
 let rig=null,of=null,name='stand',fresh=true,seen=false,over=null;
 function layer(root,asset,dt){
  const pose=poseOf(name);
  if(of!==root){const bones=bonesOf(asset);of=root;rig=createActorPose(root,{nodes:asset?.transformNodes??[],height:one.height,bones:bones.length?bones:null,hinge:HINGE[one.id]??null,eyes:createEyes(asset?.transformNodes??[],visual.key)});rig.set(pose,{cut:true});rig.reset();fresh=true;}
  const q=root.rotationQuaternion;body.yaw=q?2*Math.atan2(q.y,q.w):root.rotation.y;body.x=root.position.x;body.y=root.position.y;body.z=root.position.z;
  // Down (or up) at once: once more from the height that the first time has found.
  for(let again=fresh?2:1;again>0;again--){
   if(pose.lay)layBody(body,root);else{root.position.y=body.y+body.raise;root.computeWorldMatrix(true);}
   ask.look=pose.lay||pose.asleep?null:look();ask.down=one.look==='down'?.42:0;ask.facing=body.yaw;ask.reach=pose.reach?reach(pose.reach):null;ask.bow=near()&&!pose.lay&&!pose.asleep?one.look&&one.look!=='down'?LENS.meet:LENS.bow:null;ask.cut=fresh;
   body.raise=rig.apply(again>1?0:dt,ask);
   if(again>1&&root.rotationQuaternion){root.rotationQuaternion.copyFromFloats(0,Math.sin(body.yaw/2),0,Math.cos(body.yaw/2));root.position.x=body.x;root.position.z=body.z;}
  }
  root.position.y=body.y+body.raise;root.computeWorldMatrix(true);fresh=false;over?.(rig,dt);
  const node=rig.head;if(node){node.computeWorldMatrix(true);head.copyFrom(node.absolutePosition);head.y+=.06;seen=true;}
  return true;
 }
 return {
  get rig(){return rig;},get pose(){return name;},
  // What a play does to him on top of his pose, in the same frame (villagers are posed after a play's draw()): over(rig, dt); null: no more.
  set over(fn){over=fn;},
  // The next pose, at once (a cut) or over a moment. eyes: shut in sleep, as the pose has them (0 open .. 1 shut).
  set(next,{cut=false}={}){
   if(next===name)return;name=next;const pose=poseOf(name);if(cut){fresh=true;body.raise=0;}rig?.set(pose,{cut});if(cut)rig?.reset();
   if(name==='stand'){visual.layer(null);visual.drive?.(null);visual.lids?.(0);seen=false;return;}
   visual.lids?.(pose.eyes??(pose.asleep?1:0));visual.drive?.(mark);visual.layer(layer);
  },
  // Where the head is, as he was last drawn; false: he stands there as he always does.
  head(out){if(!seen||name==='stand')return false;out.copyFrom(head);return true;},
  end(){if(name!=='stand'){visual.layer(null);visual.drive?.(null);visual.lids?.(0);}name='stand';rig=of=over=null;seen=false;},
 };
}
