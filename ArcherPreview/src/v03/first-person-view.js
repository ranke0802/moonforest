import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {firstPersonArm} from './first-person-arms.js';
import {CHAIN_RULES} from './data/light-chain.js';
import {JUDGMENT_STRIKE} from '../player-strike-timings.js';
import {minimumCameraRadius} from '../camera-zoom.js';
import {TAP_BEATS} from '../longsword-review/tap-cuts.js';

export const FIRST_PERSON=Object.freeze({radius:.06,lowerBeta:.55,upperBeta:2.45,eyeUp:.07,eyeForward:.09,smoothing:12});
export const FIRST_PERSON_STORAGE_KEY='moonforest-first-person-v1';
const equipmentNames=['Bunnyguard_Shield','Golden_Oathblade'];
const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));

// The original rig still animates, casts shadows and supplies all combat contacts.
// A camera-mounted copy of each equipped surface and its optional ink shares its
// live geometry and paint. The two skinned forearms are drawn only in first person.
// The contact time is the apex. The wind-up goes away from the next cut, then
// the follow-through crosses the view and settles back at the grip.
function stroke(time,contact,wind,release){
 const t=time-contact;
 if(t < -wind||t>release)return 0;
 if(t<-.09)return -.32*Math.sin(Math.PI*.5*clamp((t+wind)/(wind-.09),0,1));
 if(t<=.08){const u=(t+.09)/.17;return -.32+1.32*u*u*(3-2*u);}
 const u=(t-.08)/(release-.08);return 1-u*u*(3-2*u);
}
// A tap as a cut of the longsword (tap-cuts.js): one stroke, from the right, then from the left, and so on; the second one longer in the clock of its old clip.
function tapStroke(action,t){
 const clip=action.state==='slash'?1.5:3,beat=TAP_BEATS[action.state],second=clip/beat.seconds;
 return (action.cut.index&1?-1:1)*stroke(t/second,beat.land*beat.seconds,.2,.24);
}
function showEquipment(camera,meshes){
 let guard=0,recoil=0,grip=null;
 const hidden=[],parts=[];
 function copy(source,parent){
  const mesh=new Mesh('first-person '+source.name,source.getScene());
  mesh.parent=parent;mesh.metadata=source.metadata;mesh.isPickable=false;
  mesh.sideOrientation=source.sideOrientation;mesh.receiveShadows=source.receiveShadows;
  mesh.renderingGroupId=source.renderingGroupId;
  return mesh;
 }
 function sync(mesh,source){
  if(mesh.geometry!==source.geometry&&source.geometry)source.geometry.applyToMesh(mesh);
  if(mesh.material!==source.material)mesh.material=source.material;
  mesh.isVisible=source.isVisible&&source.isEnabled();mesh.visibility=source.visibility;
  mesh.renderOverlay=source.renderOverlay;mesh.overlayAlpha=source.overlayAlpha;mesh.overlayColor=source.overlayColor;
 }
 for(const [index,name] of equipmentNames.entries()){
  const source=meshes.find(m=>m.name===name&&m.geometry);
  if(!source)continue;
  const surface=copy(source,camera),inkSource=source.getChildMeshes(true).find(m=>m.metadata?.moonforestOutline);
  const ink=inkSource?copy(inkSource,surface):null;
  if(index===0&&source.parent){
   grip=new TransformNode('first-person left grip',source.getScene());grip.parent=surface;
   const inverse=source.computeWorldMatrix(true).clone().invert();
   grip.setPreTransformMatrix(source.parent.computeWorldMatrix(true).multiplyToRef(inverse,Matrix.Identity()));
  }
  const arm=firstPersonArm(meshes,source,surface,index===1?'Right':'Left');
  parts.push({source,surface,inkSource,ink,arm,sword:index===1});
  sync(surface,source);if(ink)sync(ink,inkSource);
 }
 // The explicit shadow render list ignores camera layer masks. Preserve every
 // original visibility/enable switch for combat, equipment and shadow draws.
 for(const mesh of meshes)if(mesh.geometry){hidden.push([mesh,mesh.layerMask]);mesh.layerMask=0;}
 return {
  get hand(){return grip;},arms(){for(const {arm} of parts)arm.sync();},
  block(just){recoil=just?1.45:1;},
  update(eye,action,dt){
   if(!parts.length)return;
   const projection=camera.getProjectionMatrix().m,depth=.55;
   const halfWidth=depth/Math.abs(projection[0]),halfHeight=depth/Math.abs(projection[5]);
   const size=Math.min(halfHeight,halfWidth*1.1),cos=Math.cos(camera.alpha),sin=Math.sin(camera.alpha);
   const state=action?.state,t=action?.clipTime??0;
   const cut=action?.cut?tapStroke(action,t):state==='slash'?stroke(t,.6,.32,.39):state==='attack'?-stroke(t,1.56,.30,.36):0;
   const thrust=state==='attack'&&!action.cut?stroke(t,.9,.31,.38):0;
   const heavy=state==='judgment'?stroke(t,JUDGMENT_STRIKE.from,.50,.56):state==='plunge'&&(action.plunge==='land'||action?.jump?.plunge==='land')?1:0;
   const bash=state==='shieldPush'&&!action?.guarding?stroke(t,1.10,.28,.40):0;
   const cast=state==='chainThrow'?stroke(t,CHAIN_RULES.clip.release,.32,.42):0;
   guard+=((action?.guarding?1:0)-guard)*(1-Math.exp(-20*dt));
   recoil=Math.max(0,recoil-dt*6);
   for(const {source,surface,ink,inkSource,arm,sword} of parts){
    sync(surface,source);if(ink)sync(ink,inkSource);
    // The mounted item's actual animated long axis, expressed against the
    // view, carries the swing/guard through to the near-camera presentation.
    const m=source.computeWorldMatrix().m,length=Math.hypot(m[4],m[5],m[6])||1;
    const across=(sin*m[4]-cos*m[6])/length,forward=(-cos*m[4]-sin*m[6])/length;
    const raised=clamp((m[13]-eye.y+.56)*1.2,-.45,.55);
    surface.position.set(halfWidth*(sword ? .38 : -.73)+size*.13*across,halfHeight*(sword ? -.08 : -.64)+size*.36*raised,-depth);
    if(sword){
     surface.position.x-=halfWidth*(.74*cut+.48*thrust+.65*heavy);
     surface.position.y+=halfHeight*(.18*cut+.19*thrust+.3*heavy);
     surface.position.z-=depth*.32*thrust;
    }else{
     surface.position.x+=halfWidth*(.42*guard+.36*bash+.32*cast);
     surface.position.y+=halfHeight*(.56*guard+.35*bash+.32*cast-.15*recoil);
     surface.position.z+=depth*(.13*recoil-.24*bash-.35*cast);
    }
    surface.scaling.setAll(size*(sword ? .94 : .66));
    surface.rotation.set((sword ? -.35 : .15)+.24*forward,sword ? -.25 : .48,(sword ? Math.PI+.22 : -.18)+across*(sword ? .58 : .25));
    if(sword){surface.rotation.z-=1.18*cut+.78*heavy;surface.rotation.x-=.86*thrust+.49*heavy;}
    else{surface.rotation.y-=.43*guard;surface.rotation.x+=.28*recoil;surface.rotation.z+=.27*guard+.18*bash;}
    arm.sync();
   }
  },
  dispose(){
   for(const [mesh,mask] of hidden)if(!mesh.isDisposed())mesh.layerMask=mask;
   // A worn chain belongs to the skill and survives returning to third person.
   for(const child of grip?.getChildren()??[])child.parent=null;
   for(const {surface} of parts)surface.dispose(false,false);
  },
 };
}

export function createFirstPersonView({camera,zoom=null,storage=null,getHead,getActor=()=>null,getAction=()=>null,getMeshes=()=>[],allowed=()=>true,onChange=()=>{}}){
 let enabled=true,active=false,disposed=false,push=1,head,gear,filtered=false;
 const saved={},orbit={},eye=new Vector3(),raw=new Vector3();
 try{const setting=JSON.parse(storage?.getItem(FIRST_PERSON_STORAGE_KEY)??'null');if(typeof setting?.enabled==='boolean')enabled=setting.enabled;}catch{/* session default */}
 function enter(orbitRadius){
  const node=getHead?.();head=node&&!node.isDisposed?.()?node:null;
  if(!head&&!getActor())return false;
  Object.assign(saved,{radius:orbitRadius,lower:camera.lowerRadiusLimit,beta:camera.beta,lowBeta:camera.lowerBetaLimit,highBeta:camera.upperBetaLimit});
  gear=showEquipment(camera,getMeshes());
  camera.lowerRadiusLimit=FIRST_PERSON.radius*.5;camera.radius=FIRST_PERSON.radius;
  // A horizontal first look puts the held equipment and the horizon in view.
  camera.metadata??={};camera.metadata.moonforestFirstPerson=true;
  camera.beta=Math.PI/2;active=true;filtered=false;push=1;
  onChange(true);return true;
 }
 function exit(){
  push=1;if(!active)return false;
  active=false;delete camera.metadata.moonforestFirstPerson;gear.dispose();gear=null;head=null;
  camera.radius=saved.radius;camera.lowerRadiusLimit=saved.lower;
  camera.lowerBetaLimit=saved.lowBeta;camera.upperBetaLimit=saved.highBeta;camera.beta=saved.beta;
  zoom?.apply();onChange(false);return true;
 }
 return {
  get active(){return active;},get enabled(){return enabled;},
  get cameraForSave(){
   if(!active)return camera;
   orbit.alpha=camera.alpha;orbit.beta=saved.beta;orbit.radius=saved.radius;return orbit;
  },
  setEnabled(value){enabled=!!value;if(!enabled)exit();try{storage?.setItem(FIRST_PERSON_STORAGE_KEY,JSON.stringify({enabled}));}catch{/* session only */}},
  zoom(factor){
   if(disposed||!Number.isFinite(factor)||factor<=0)return false;
   if(active){
    // A tiny change of direction is common while moving two fingertips.
    push=Math.max(1,push*factor);if(push>=1.06)exit();return true;
   }
   const closest=camera.lowerRadiusLimit??minimumCameraRadius(camera);
   if(!enabled||factor>=1||camera.radius*factor>closest||!allowed())return false;
   return enter(closest);
  },
  get hand(){return gear?.hand??null;},
  /** The arms once more where they are now: a body whose pose comes later in the frame (rika-new/stage.js). */
  arms(){gear?.arms();},
  block(just=false){gear?.block(just);},
  update(dt){
   if(!active)return null;
   if(!allowed()||head?.isDisposed?.()||(!head&&!getActor())||camera.radius>FIRST_PERSON.radius*1.5){exit();return null;}
   head?.computeWorldMatrix();const p=head?.absolutePosition,a=camera.alpha;
   if(p)raw.set(p.x-Math.cos(a)*FIRST_PERSON.eyeForward,p.y+FIRST_PERSON.eyeUp,p.z-Math.sin(a)*FIRST_PERSON.eyeForward);
   const actor=getActor(),action=getAction();
   if(actor){
    const base=actor.position,air=Math.max(0,action?.jump?.height??0);
    const crouch=(action?.rollFrom!=null||action?.state==='dodge') ? .19 : 0;
    const bob=p?clamp((p.y-base.y-air-1.30)*.18,-.035,.035):0;
    raw.set(base.x-Math.cos(a)*FIRST_PERSON.eyeForward,base.y+1.46+air+bob-crouch,base.z-Math.sin(a)*FIRST_PERSON.eyeForward);
   }
   if(!filtered||Vector3.DistanceSquared(eye,raw)>1){eye.copyFrom(raw);filtered=true;}
   else Vector3.LerpToRef(eye,raw,1-Math.exp(-FIRST_PERSON.smoothing*Math.max(0,dt)),eye);
   gear.update(eye,action,Math.max(0,dt));return eye;
  },
  limitPitch(){
   camera.lowerBetaLimit=FIRST_PERSON.lowerBeta;camera.upperBetaLimit=FIRST_PERSON.upperBeta;
   camera.beta=clamp(camera.beta,FIRST_PERSON.lowerBeta,FIRST_PERSON.upperBeta);
  },
  heading(){return Math.atan2(-Math.cos(camera.alpha),-Math.sin(camera.alpha));},
  exit,dispose(){disposed=true;exit();},
 };
}
