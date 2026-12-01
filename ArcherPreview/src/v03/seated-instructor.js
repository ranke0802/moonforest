import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {loadOwnedModel} from './owned-model.js';
import {INSTRUCTOR_MODEL} from './seated-instructor-asset.js';
import {applyMonsterToon} from '../monster-toon.js';
import {attachCharacterOutlines} from '../character-outlines.js';
import {applyNpcLook} from '../npc-look.js';

// His chair and prostheses stay planted. Only the upper body can gesture.
// Skinning has five joints; out of view the scene observer pauses sampling.
export function createSeatedInstructor(scene,load=loadOwnedModel,base=globalThis.document?.baseURI) {
 const root=new TransformNode('v03-seated-instructor',scene);
 let owned=null,disposed=false,observer=null,current=null,talking=false;
 let lastCheck=0,visible=true;
 const groups=new Map();
 let target=null,head=null,sampled=null,yaw=0,pitch=0;
 const inverse=Matrix.Identity(),local=new Vector3(),turn=new Quaternion();
 const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n));
 function look(dt){
  if(!head)return;
  const p=target?.();
  let wantYaw=0,wantPitch=0;
  if(p){
   head.parent.computeWorldMatrix().invertToRef(inverse);
   local.set(p.x,(p.y??root.position.y)+1.46,p.z);
   Vector3.TransformCoordinatesToRef(local,inverse,local);
   local.subtractInPlace(head.position);
   const side=Math.atan2(local.x,local.z);
   // Keep the last shoulder when someone crosses the blind spot behind him.
   wantYaw=clamp(Math.abs(side)>2.85&&Math.abs(yaw)>.1?Math.sign(yaw)*Math.PI:side,.86);
   wantPitch=-clamp(Math.atan2(local.y,Math.hypot(local.x,local.z)),.22);
  }
  const blend=1-Math.exp(-6*dt);
  yaw+=(wantYaw-yaw)*blend;pitch+=(wantPitch-pitch)*blend;
  Quaternion.RotationYawPitchRollToRef(yaw,pitch,0,turn);
  turn.multiplyToRef(sampled.rotationQuaternion,head.rotationQuaternion);
 }
 function play() {
  const next=groups.get(talking?'Seated_Teach':'Seated_Idle');
  if(!next||current===next)return;
  current?.stop();current=next;
  current.start(true);
  if(!visible)current.pause();
 }
 const settled=load(scene,new URL(INSTRUCTOR_MODEL,base)).then(asset=>{
  if(disposed){asset.dispose();return;}
  owned=asset;
  for(const node of asset.rootNodes)node.parent=root;
  for(const mesh of asset.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
  applyMonsterToon(asset);
  // The hulls use the same scene-owned ink as other residents. Only the body's
  // materials belong to this actor and may be released when he leaves the map.
  for(const mesh of asset.meshes)if(mesh.material)asset.own(mesh.material);
  attachCharacterOutlines(asset,'scarecrow');
  applyNpcLook(asset,{outlinePixels:.4,interior:false,brightness:1.2});
  for(const group of asset.animationGroups){
   group.stop();groups.set(group.name,group);
   const track=group.targetedAnimations.find(t=>t.target.name==='Head'&&t.animation.targetProperty==='rotationQuaternion');
   if(track){
    if(!sampled){
     head=track.target;
     sampled=new TransformNode('instructor authored head pose',scene);
     sampled.rotationQuaternion=head.rotationQuaternion.clone();
     head.parent.computeWorldMatrix(true);
    }
    track.target=sampled;
   }
  }
  play();
  observer=scene.onBeforeRenderObservable.add(()=>{
   const now=performance.now();
   if(visible)look(Math.min(.1,scene.getEngine().getDeltaTime()/1000));
   if(now-lastCheck<180)return;
   lastCheck=now;
   const camera=scene.activeCamera;
   const next=talking||!camera||asset.meshes.some(mesh=>mesh.getTotalVertices()>0&&camera.isInFrustum(mesh));
   if(next!==visible){visible=next;if(visible)current?.play(true);else current?.pause();}
  });
 }).catch(error=>{
  if(!disposed)console.warn('[MoonForest 0.3] seated instructor could not load',error);
 });
 return {
  id:'foster-father',height:1.46,settled,
  place(x,y,z,yaw=0){root.position.set(x,y,z);root.rotation.y=yaw;head?.parent.computeWorldMatrix(true);},
  get position(){return {x:root.position.x,z:root.position.z};},
  talk(on,playerPosition){talking=Boolean(on);target=talking?playerPosition:null;if(talking)visible=true;play();},
  dispose(){disposed=true;if(observer)scene.onBeforeRenderObservable.remove(observer);target=null;owned?.dispose();sampled?.dispose();groups.clear();root.dispose();}
 };
}
