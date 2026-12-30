import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {loadOwnedModel} from './owned-model.js';
import {INSTRUCTOR_MODEL,INSTRUCTOR_OLD,VALTAN_HEAD,newValtan} from './seated-instructor-asset.js';
import {MEN_LOOK,newResidents} from './cast-direct.js';
import {initializeVillageMeshopt} from '../village-meshopt.js';
import {initializeVillageKtx2} from '../village-ktx2.js';
import {applyMonsterToon} from '../monster-toon.js';
import {attachCharacterOutlines} from '../character-outlines.js';
import {applyNpcLook} from '../npc-look.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {createBossPreparation} from '../boss-preparation.js';
import {createCastLife} from './cast-life.js';
import {createEyes} from './eye-line.js';
import {figureHeight,lightenCast} from './cast-lighter.js';
import {isRuntimeOutline} from '../character-outlines.js';
import {fastOn} from '../fast-switch.js';

// He looks about when there is nobody to look at; his eyes are his own otherwise (look() below).
const ALONE=Object.freeze({look:true,breath:1}),SEES=Object.freeze({look:false,breath:1});

// His chair and prostheses stay planted. Only the upper body can gesture.
// Skinning has five joints; out of view the scene observer pauses sampling.
export function createSeatedInstructor(scene,load=loadOwnedModel,base=globalThis.document?.baseURI,world=null) {
 const root=new TransformNode('v03-seated-instructor',scene);
 let owned=null,disposed=false,life=null,observer=null,current=null,talking=false;
 let lastCheck=0,visible=true,lighter=null;
 const groups=new Map();
 let target=null,onlooker=null,head=null,sampled=null,yaw=0,pitch=0;
 const seen=new Vector3();let sees=null;
 const inverse=Matrix.Identity(),local=new Vector3(),turn=new Quaternion();
 // position: one object, rewritten on each read (story.js reads it at once).
 const where={x:0,z:0};
 const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n));
 function look(dt){
  if(!head)return;
  // With a face of his own he looks by it (living-face.js), from eye to eye; without one by the joint alone.
  const p=life?null:target?.();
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
 // Himself; should that file not come, as he was before (seated-instructor-asset.js), one step back after the other: his place is never empty.
 let his=newValtan()?'valtan':'sword-instructor',made=his==='valtan'&&newResidents();
 const back=(error,what)=>{if(disposed)throw error;console.warn('[MoonForest 0.4] '+what,error);},old=()=>load(scene,new URL(INSTRUCTOR_OLD,base)),grey=()=>load(scene,new URL(INSTRUCTOR_MODEL,base)).catch(error=>{back(error,'Baltan as he was: his new model did not come');his='sword-instructor';return old();});
 // (its net is packed, unlike theirs: the decoders first)
 const headed=async()=>{if(load===loadOwnedModel)await Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);if(disposed)throw new Error('gone');return load(scene,VALTAN_HEAD);};
 const settled=(made?headed().catch(error=>{back(error,'Baltan with his old head: the new one did not come');made=false;return grey();}):his==='valtan'?grey():old()).then(async asset=>{
  if(disposed){asset.dispose();return;}
  owned=asset;
  for(const node of asset.rootNodes)node.parent=root;
  for(const mesh of asset.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
  applyMonsterToon(asset);
  // The hulls use the same scene-owned ink as other residents. Only the body's
  // materials belong to this actor and may be released when he leaves the map.
  for(const mesh of asset.meshes)if(mesh.material)asset.own(mesh.material);
  attachCharacterOutlines(asset,'scarecrow');
  applyNpcLook(asset,made?MEN_LOOK:{outlinePixels:.4,interior:false,brightness:1.2},{person:true});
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
  // Build his body, chair and silhouette programs before `settled`: story.arrive keeps the arrival
  // cover until the cast has settled. Without this the village arrival compiled them in play
  // (2026-12-01 phone record: 4 programs, one 368 ms frame). A failed or cancelled preparation
  // leaves ordinary compilation on first draw.
  // He is one actor and never draws through instances: the instanced variant doubled the work
  // (0038 Chrome 4x, 2026-12-02: body and chair built twice, one variant never drawn, the cover 2.3 s longer).
  try{await prepareModelShaders(asset,{includeInstanceVariants:false,preparation:createBossPreparation({label:'instructor',scene,isCurrent:()=>!disposed&&!scene.isDisposed})});}
  catch(error){if(!disposed&&error?.name!=='AbortError')console.warn('[MoonForest 0.4] seated instructor shaders were not prepared',error);}
  life=await createCastLife({scene,key:his,asset,root,alive:()=>!disposed});life?.lead();
  if(disposed){life?.dispose();life=null;return;}
  // 58,000 triangles with his ink, a dozen steps from the training ground: from seven metres on the lighter copies everybody else has (cast-lighter.js; ?fast-lighter=0).
  if(world&&fastOn('lighter')){const bodies=asset.meshes.filter(mesh=>mesh.getTotalVertices?.()&&!isRuntimeOutline(mesh)),height=bodies.length?figureHeight(root,bodies):0;if(height>.3)lighter=lightenCast(world,{encounter:{asset,actor:root}},height,{key:his,cull:false});}
  play();
  observer=scene.onBeforeRenderObservable.add(()=>{
   const now=performance.now();
   if(visible){const dt=Math.min(.1,scene.getEngine().getDeltaTime()/1000);look(dt);if(life){const at=target?.()??null;if(at&&at.eyes?.(seen)!==true)seen.copyFromFloats(at.x,(at.y??root.position.y)+1.46,at.z);life.set(at?SEES:ALONE);life.watch?.(at?seen:null);life.update(dt);}}
   if(now-lastCheck<180)return;
   lastCheck=now;
   const camera=scene.activeCamera;
   let next=talking||!camera;
   if(!next){const meshes=asset.meshes;for(let i=0;i<meshes.length;i++){const mesh=meshes[i];if(mesh.getTotalVertices()>0&&camera.isInFrustum(mesh)){next=true;break;}}}
   if(next!==visible){visible=next;if(visible)current?.play(true);else current?.pause();}
  });
 }).catch(error=>{
  if(!disposed)console.warn('[MoonForest 0.4] seated instructor could not load',error);
 });
 return {
  id:'foster-father',height:1.46,/* he turns his head, not his chair (talk-shots.js) */seated:true,settled,
  place(x,y,z,yaw=0){root.position.set(x,y,z);root.rotation.y=yaw;head?.parent.computeWorldMatrix(true);},
  get position(){where.x=root.position.x;where.z=root.position.z;return where;},
  talk(on,playerPosition){talking=Boolean(on);target=talking?playerPosition:onlooker;if(talking)visible=true;play();},
  // Follows something with his eyes without a word (the sparring in front of him); at() → {x,z}, null lets go.
  watch(at){onlooker=at??null;if(!talking)target=onlooker;},
  // The middle between his eyes (eye-line.js).
  eyes(out){sees??=life?.eyes??(owned?createEyes(owned.transformNodes,his):null);if(!sees)return false;sees.at(out);return true;},
  // Speaks: the mouth moves for so many seconds (living-face.js); 0: is silent.
  speak(seconds,mood=null,text=null){life?.speak(seconds,mood,text);},
  dispose(){disposed=true;lighter?.dispose();lighter=null;life?.dispose();life=null;if(observer)scene.onBeforeRenderObservable.remove(observer);target=onlooker=null;owned?.dispose();sampled?.dispose();groups.clear();root.dispose();}
 };
}
