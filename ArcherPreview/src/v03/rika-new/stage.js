// The new Rika in the scenes, the saddle and with the animals: scenes.js on the one who is played (frame.js), and the word by which whoever poses the old skeleton finds her:
// getPlayer().metadata.rikaNew (told, stands, pace, touch, face, meets). It is there only while she is worn; without it nobody does anything that he did not do before.
// Also for whoever asks for "her meshes" (first person, the smith's bench) and for the character window.
//  attachScenes({world,actor,container,played}): once, after playNewRika(). Lifetime: that of `played`, which lets it go.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createStill} from '../party/party-rig.js';
import {createScenes} from './scenes.js';
import {FOLDS} from './pose.js';
import {mountWardrobe} from './wardrobe.js';

// How high her face is for the camera of a talk (story.js RIKA_FACE, talk-shots.js TALK.drop): her eyes are at 1.52 m, and it reckons with a top 17 cm over them.
export const FACE=1.69;
export function attachScenes({world,actor,container,played}){
 const {rika}=played,own=rika.rika,by=new Map();for(const node of [...container.transformNodes,...container.meshes])if(/^mixamorig:/.test(node.name))by.set(node.name.slice(10),node);
 const skins=rika.meshes.filter(mesh=>mesh.skeleton&&mesh.metadata?.moonforestOutline!==true&&!mesh.metadata?.skirtLining&&!mesh.metadata?.foldShade);for(const mesh of skins)mesh.metadata={...mesh.metadata,rikaNewBody:true,armFolds:FOLDS};
 const scenes=createScenes({rig:rika.rig,root:rika.root,scene:world.scene,game:name=>by.get(name)??null,meshes:skins,fit:()=>own.fit,fingers:()=>own.grip2,
  riding:()=>world.riding??null,pets:()=>world.chapterResidents?.pets??null,puppet:()=>rika.puppet,record:rika.record});
 const word=Object.freeze({told:scenes.told,stands:scenes.stands,pace:scenes.pace,touch:scenes.touch,face:FACE,height:rika.height,joint:rika.joint,meets:played.meets,skins,scenes});let moved=true;
 played.scene((dt,state)=>{moved=true;scenes.ask(dt,state);});played.scenes=scenes;if(rika.cloak)rika.cloak.beside=scenes.ride.keep;actor.metadata={...actor.metadata,rikaNew:word};
 // In first person her two arms are drawn once more before the lens, laid on the sword as she holds it: when both are where they stay (cast.js grasp is the last of a frame).
 const {grasp}=own;own.grasp=(...how)=>{grasp.apply(own,how);if(world.firstPerson?.active)world.firstPerson.arms?.();};
 /** What is drawn of her: her own skins, the old one's sword and shield (not the old skin). */
 Object.defineProperty(played,'drawn',{get:()=>[...container.meshes.filter(mesh=>!mesh.skeleton),...rika.meshes]});
 // ---- the character window: on her feet as she is; in the saddle she stands up for the picture, in her own standing clip, and sits as before when it is drawn.
 const seat=createStill(rika.rig),at=new Vector3(),turned=new Quaternion(),root=rika.root;
 function upright(draw){
  const p=actor.position;seat.store();at.copyFrom(root.position);turned.copyFrom(root.rotationQuaternion);
  try{return scenes.loose(()=>{for(let n=moved?14:1;n>0;n--)own.stand(1/60,p.x,p.y,p.z,actor.rotation.y);moved=false;return draw();});}
  finally{seat.set();root.position.copyFrom(at);root.rotationQuaternion.copyFrom(turned);root.computeWorldMatrix(true);}
 }
 // (no frame of the scene begins for this picture: every matrix is taken as it was last asked for, and the sword was drawn where the game has it, a hand's breadth beside her hand and her sheath, 2026-12-30)
 const above=[],afresh=list=>{for(const m of list){if(!m.isEnabled?.())continue;above.length=0;for(let n=m;n;n=n.parent)above.push(n);while(above.length)above.pop().computeWorldMatrix(true);}};
 played.figure=riding=>{
  if(!rika.shown)return null;const sheath=world.warriorScabbard?.scabbardAnchor?.getChildMeshes?.(false)??[],belt=world.warriorScabbard?.beltHarnessMesh;
  // (sheath and straps are still in the saddle)
  const seated=new Set([...sheath,...rika.sheath?.meshes??[],...rika.straps?.mesh?[rika.straps.mesh,...rika.straps.mesh.getChildMeshes(true)]:[]]),meshes=riding?rika.meshes.filter(m=>!seated.has(m)):[...new Set([...played.drawn,...sheath,...belt?[belt]:[]])];
  return {height:rika.height,level:true,seen:()=>rika.cloak?.again(),meshes,stand:riding?upright:draw=>{rika.take(0);afresh(meshes);try{return draw();}finally{rika.leave();}}};
 };
 // What she wears over her shoulders, in the character window: what was chosen can be seen when its cloth and paint are there.
 const hung=async()=>{for(let n=0;n<100&&rika.cloak&&!rika.cloak.ready&&rika.worn;n++)await new Promise(done=>setTimeout(done,50));};
 played.wardrobe=(host,changed)=>mountWardrobe({host,changed,hung});
 const {dispose}=played;played.dispose=()=>{if(actor.metadata?.rikaNew===word){const {rikaNew,...rest}=actor.metadata;void rikaNew;actor.metadata=rest;}scenes.dispose();dispose();};
 return scenes;
}
