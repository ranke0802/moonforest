import {writeVertices} from '../vertex-write.js';
import {BoundingInfo, Mesh, Vector3, VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {hitMarkMaterial} from './hit-marks.js';
import {tellState,unseen} from './attack-tells.js';
import {beastVoice} from '../action-audio.js';
import {playElenaSfx} from './elena-sfx.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';

// Monster attack cues (2026-12-03, user): the strike shows as a swing trail, the way the warrior's own
// sword leaves one, and what the trail passes through is what the attack hits.
//
// The trail follows the body part the attack hits with (wolves: the jaw or head the contact test uses;
// bears and goblins: the hand or foot that moves most; chapter foes: the weapon hand), from just before
// contact (TRAIL.lead) to just after (TRAIL.tail), so it is drawn by the same points the damage is.
// The wind-up is told by the foe's own body (attack-tells.js holds its drawn-back pose) and, once per
// attack, its alert sound as it starts.
//
// Cost: ONE mesh for all trails (SLOTS slots of SAMPLES stations, two vertices each), one draw call while
// any trail lives, disabled when none. Its vertex data is rewritten only on frames with a live trail
// (SLOTS*SAMPLES*2 = 96 vertices). No allocation per frame; the shader carries the cave sight mask and is
// prepared when this object is made (boot.js makes it with the hit marks, behind the loading cover).
// Lifetime: scene-scoped like the hit marks: reset() on map leave forgets every foe; dispose() releases the
// mesh, its geometry and material. Foes are held only by WeakMap (tracked) and by a slot while its trail lives.
export const TRAIL=Object.freeze({lead:.16,tail:.18,fade:.3});
// Farther than this between two samples (1/60 s apart) is not a swing.
const JUMP=3;
export const SLOTS=4,SAMPLES=12;
const VERTS=SLOTS*SAMPLES*2;
const WIDTH={quadruped:.36,humanoid:.34,bear:.56};
// Alert cues: audio.json's own voices (species-specific R1 cues were withdrawn on 2026-11-17). A beast draws back with a growl, as
// high as its throat is small (action-audio.js): the hollow warning tone over it was heard as "이상한 소리" (user, 2026-12-23).
const ALERTS={goblin:'goblin_attack','goblin-warrior':'goblin_attack','goblin-archer':'goblin_attack','goblin-shaman':'goblin_attack'},GROWLS=new Set(['bear','wolf','gray-wolf','stylized-wolf','wolf-3','fox','boar','hobgoblin-boss','ghoul-warrior','zombie']);
// Where the eyes are in the space of the head bone, measured on each body (its own metres): half the way between them, up, forward.
export const EYES=Object.freeze({
 'gray-wolf':[.041,.081,.012],'stylized-wolf':[.040,.078,.017],'wolf-3':[.046,.069,.012],wolf:[.087,.175,.036],fox:[.032,.065,.001],boar:[.068,.020,-.044],bear:[.060,.155,.192],
 'goblin-warrior':[.043,.018,.111],'goblin-shaman':[.053,.046,.128],'goblin-archer':[.041,.065,.087],'hobgoblin-boss':[.057,.095,.117],'ghoul-warrior':[.027,.056,.122],zombie:[.035,.055,.133],
});
const LIMB_MAX=4,gaze={x:0,y:0,z:0,node:null,eyes:null};
const kindOf=foe=>foe.regularWolfId??foe.kind;
const shapeOf=foe=>foe.kind==='bear'?'bear':foe.v02ContactParts?'quadruped':'humanoid';
const LIMBS=['mixamorig:RightHand','mixamorig:LeftHand','mixamorig:RightFoot','mixamorig:LeftFoot'];

// Setting (display options): the trails can be turned off; the slower wind-up, glow and sound stay.
export const ATTACK_TRAIL_KEY='moonforest:attack-trails:v1';
let trailsOn=null,trailStore=null;
export function attackTrailsOn(){
 if(trailsOn!==null)return trailsOn;
 try{trailStore??=globalThis.localStorage??null;trailsOn=trailStore?.getItem(ATTACK_TRAIL_KEY)!=='off';}catch{trailsOn=true;}
 return trailsOn;
}
export function setupAttackTrails({store=null}={}){if(store)trailStore=store;trailsOn=null;return attackTrailsOn();}
export function setAttackTrails(on){trailsOn=!!on;try{trailStore?.setItem(ATTACK_TRAIL_KEY,trailsOn?'on':'off');}catch{/* this visit only */}return trailsOn;}
export function mountAttackTrailSettings({doc,host,t}){
 const display=host?.querySelector('.settings-display-options')??null;
 if(!display||display.querySelector('[data-attack-trails]'))return null;
 const row=doc.createElement('label'),toggle=doc.createElement('input'),name=doc.createElement('span'),note=doc.createElement('small');
 row.className='v03-slowfx-row mf-a11y-row mf-attack-trail-row';toggle.type='checkbox';toggle.setAttribute('data-attack-trails','');toggle.checked=attackTrailsOn();
 name.textContent=t('settings.attackTrails');note.className='mf-a11y-note';note.textContent=t('settings.attackTrailsNote');
 toggle.addEventListener('change',()=>{setAttackTrails(toggle.checked);});
 row.append(toggle,name);display.append(row,note);
 return {element:row,dispose(){row.remove();note.remove();}};
}

const vertex=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 cue;
 uniform mat4 viewProjection;
 varying vec4 cueLook;
 varying vec3 cuePoint;
 void main(){cueLook=cue;cuePoint=position;gl_Position=viewProjection*vec4(position,1.);}`;
const fragment=`
 precision highp float;
 uniform sampler2D uAtlas;
 varying vec4 cueLook;
 varying vec3 cuePoint;
 ${CAVE_FOG_GLSL}
 void main(){
  if(caveFogHidesInk(cuePoint)||cueLook.x<=0.003)discard;
  // x: strength (0 tail .. 1 fresh head), y: across (-1..1), z: heat (1 at contact), w: world arc-length u
  float strength=clamp(cueLook.x,0.,1.),edge=1.-abs(cueLook.y);
  vec4 tex=texture2D(uAtlas,vec2(cueLook.w*0.72,cueLook.y*0.5+0.5));
  float dead=1.-strength;
  float cut=mix(0.12,0.92,pow(dead,0.85));
  float body=smoothstep(cut,cut+0.10,edge*(0.72*tex.r+0.38*tex.g))*smoothstep(0.,0.16,strength);
  // Ink that the limb drags behind it, red in its middle while the blow is on: the real one, passing where the red stroke (foresight-fx.js) was.
  float vein=smoothstep(0.62,0.92,edge+0.30*(tex.g-0.5))*smoothstep(0.35,0.85,strength)*(0.35+0.65*cueLook.z);
  vec3 ember=mix(mix(vec3(0.30,0.018,0.034),vec3(1.,0.227,0.188),smoothstep(0.10,0.55,vein)),vec3(1.0,0.78,0.74),smoothstep(0.70,1.0,vein));
  float a=body*0.88;if(a<0.012)discard;
  // A hem of dull red, or the ink is lost at night.
  vec3 ink=mix(vec3(0.045,0.028,0.028),vec3(0.42,0.045,0.020),0.65*(1.-smoothstep(0.10,0.42,edge)));
  gl_FragColor=vec4(mix(ink,ember,smoothstep(0.04,0.30,vein))*a,a);
 }`;

function geometry(){
 const data=new VertexData(),indices=new Uint32Array(SLOTS*(SAMPLES-1)*6);let k=0;
 for(let s=0;s<SLOTS;s++)for(let i=0;i<SAMPLES-1;i++){
  const a=(s*SAMPLES+i)*2,b=a+2;
  indices[k++]=a;indices[k++]=a+1;indices[k++]=b;indices[k++]=a+1;indices[k++]=b+1;indices[k++]=b;
 }
 data.positions=new Float32Array(VERTS*3);data.indices=indices;return data;
}

export function createAttackCues({scene,encounters=()=>null,sound=()=>{},flashPoint=null,onHowl=null,camera=()=>scene.activeCamera,now=()=>performance.now()}){
 const mesh=new Mesh('v03-attack-cues',scene);
 geometry().applyToMesh(mesh,true);
 const positions=new Float32Array(VERTS*3),cues=new Float32Array(VERTS*4);
 mesh.setVerticesData('position',positions,true,3);mesh.setVerticesData('cue',cues,true,4);
 const atlas=acquireVfxAtlas(scene);
 mesh.material=hitMarkMaterial(scene,'v03-attack-cues',vertex,fragment,['position','cue'],[],['uAtlas']);
 if(atlas)mesh.material.setTexture('uAtlas',atlas);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e4,-1e4,-1e4),new Vector3(1e4,1e4,1e4)));mesh.setEnabled(false);
 // Per slot: the foe, its candidate limbs (at most LIMB_MAX) and a ring of SAMPLES stations (x, y, z, time).
 const owner=new Array(SLOTS).fill(null),limbOf=new Array(SLOTS).fill(null),limbOffset=new Array(SLOTS).fill(null);
 const ring=new Float32Array(SLOTS*SAMPLES*4),head=new Int32Array(SLOTS),filled=new Int32Array(SLOTS);
 const ends=new Float64Array(SLOTS),width=new Float32Array(SLOTS),moved=new Float32Array(SLOTS*LIMB_MAX),prev=new Float32Array(SLOTS*LIMB_MAX*3);
 const tracked=new WeakMap(),point=new Vector3(),side=new Vector3(),toEye=new Vector3(),along=new Vector3();
 let ready=false,disposed=false,live=0;
 prepareModelShaders({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:false})
  .then(()=>{ready=!disposed;})
  .catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] attack cues preparation',error);});
 const seconds=()=>now()/1000;
 const GLINT_MAX_DIST_SQ=22*22;
 const HEAVY_GLINT_KINDS=new Set(['bear','hobgoblin-boss','ghoul-warrior']);
 function isDangerGlint(foe,s){
  return !!(s.charge||HEAVY_GLINT_KINDS.has(foe.kind)||foe.brain?.profile?.boss||foe.brain?.action?.heavy);
 }
 function fireGlint(foe,danger){
  if(!flashPoint||!foe?.actor?.position)return false;
  const pos=foe.actor.position;
  const view=camera(),eye=view?.globalPosition??view?.position;
  if(eye&&Number.isFinite(eye.x)&&Number.isFinite(eye.z)){
   const dx=pos.x-eye.x,dy=pos.y-eye.y,dz=pos.z-eye.z;
   if(dx*dx+dy*dy+dz*dz>GLINT_MAX_DIST_SQ)return false;
   const target=view.getTarget?.();
   if(target){
    const fx=target.x-eye.x,fy=target.y-eye.y,fz=target.z-eye.z;
    if(fx*fx+fy*fy+fz*fz>1e-6&&dx*fx+dy*fy+dz*fz<=0)return false;
   }
  }
  const yaw=foe.actor.rotation?.y??0,fx=Math.sin(yaw),fz=Math.cos(yaw);
  const head=foe.nodes?.head??foe.nodes?.jaw??foe.nodes?.['mixamorig:Head']??foe.nodes?.Head??(foe.weaponTipNode&&!foe.weaponTipNode.isDisposed?.()?foe.weaponTipNode:null);
  const abs=head?.getAbsolutePosition?.(),eyes=EYES[kindOf(foe)]??null;
  gaze.node=eyes&&head!==foe.weaponTipNode?head:null;gaze.eyes=eyes;const half=(foe.kind==='elena'?.13:.055);gaze.x=fz*half;gaze.z=-fx*half;
  if(abs&&Number.isFinite(abs.x)&&Number.isFinite(abs.y)&&Number.isFinite(abs.z)){
   return flashPoint(danger?'glintDanger':'glint',abs.x+fx*.18,abs.y+.10,abs.z+fz*.18,gaze);
  }
  const lift=Math.min(1.8,Math.max(.75,(foe.radius??.6)*1.15));
  return flashPoint(danger?'glintDanger':'glint',pos.x+fx*.45,pos.y+lift,pos.z+fz*.45,gaze);
 }

 // The nodes a foe can hit with (made once per attack, not per frame); the trail follows the one that has
 // moved most since the trail began.
 function limbs(foe,nodes,offsets){
  if(foe.v02ContactParts&&foe.nodes){
   const owners=foe.brain?.action?.contactParts;
   for(const part of foe.v02ContactParts){
    if(owners&&!owners.includes(part.name))continue;const node=foe.nodes[part.name];if(!node)continue;
    nodes.push(node);offsets.push(foe.contactShape?.(part.name)?.offset??null);
   }
  }
  if(!nodes.length&&foe.weaponTipNode&&!foe.weaponTipNode.isDisposed?.()){nodes.push(foe.weaponTipNode);offsets.push(null);}
  if(!nodes.length&&foe.nodes?.['Hand.R']){nodes.push(foe.nodes['Hand.R']);offsets.push(null);}
  if(!nodes.length&&foe.nodes)for(const name of LIMBS){const node=foe.nodes[name];if(node){nodes.push(node);offsets.push(null);}}
  if(nodes.length>LIMB_MAX){nodes.length=LIMB_MAX;offsets.length=LIMB_MAX;}
  return nodes.length;
 }
 function at(node,offset,out){if(offset)Vector3.TransformCoordinatesToRef(offset,node.getWorldMatrix(),out);else out.copyFrom(node.getAbsolutePosition());return out;}
 function open(foe){
  let slot=-1;for(let s=0;s<SLOTS;s++)if(!owner[s]){slot=s;break;}
  if(slot<0)return;
  const nodes=[],offsets=[];if(!limbs(foe,nodes,offsets))return;
  owner[slot]=foe;limbOf[slot]=nodes;limbOffset[slot]=offsets;head[slot]=0;filled[slot]=0;ends[slot]=Infinity;
  width[slot]=WIDTH[shapeOf(foe)];
  for(let i=0;i<nodes.length;i++){
   at(nodes[i],offsets[i],point);const j=(slot*LIMB_MAX+i)*3;
   prev[j]=point.x;prev[j+1]=point.y;prev[j+2]=point.z;moved[slot*LIMB_MAX+i]=0;
  }
  live++;
 }
 function sample(slot,clock){
  const nodes=limbOf[slot],offsets=limbOffset[slot];let best=0;
  for(let i=0;i<nodes.length;i++){
   at(nodes[i],offsets[i],point);const j=(slot*LIMB_MAX+i)*3,m=slot*LIMB_MAX+i;
   moved[m]+=Math.hypot(point.x-prev[j],point.y-prev[j+1],point.z-prev[j+2]);prev[j]=point.x;prev[j+1]=point.y;prev[j+2]=point.z;
   if(moved[m]>moved[slot*LIMB_MAX+best])best=i;
  }
  const j=(slot*LIMB_MAX+best)*3,r=(slot*SAMPLES+head[slot])*4;
  // A limb that jumps (a foe moved by the story, a pooled body reused) starts the trail over.
  if(filled[slot]){
   const l=(slot*SAMPLES+((head[slot]-1+SAMPLES)%SAMPLES))*4,dx=prev[j]-ring[l],dy=prev[j+1]-ring[l+1],dz=prev[j+2]-ring[l+2];
   if(dx*dx+dy*dy+dz*dz>JUMP*JUMP){head[slot]=0;filled[slot]=0;}
  }
  ring[r]=prev[j];ring[r+1]=prev[j+1];ring[r+2]=prev[j+2];ring[r+3]=clock;
  head[slot]=(head[slot]+1)%SAMPLES;if(filled[slot]<SAMPLES)filled[slot]++;
 }
 function close(slot){owner[slot]=null;limbOf[slot]=null;limbOffset[slot]=null;live--;}
 const station=(slot,n,k)=>(slot*SAMPLES+((head[slot]-n+k+SAMPLES)%SAMPLES))*4;
 function write(clock){
  const view=camera(),eye=view?.globalPosition??view?.position;
  for(let slot=0;slot<SLOTS;slot++){
   const n=owner[slot]?filled[slot]:0;
   for(let k=0;k<SAMPLES;k++){
    const v=(slot*SAMPLES+k)*2;
    if(n<2){cues[v*4]=0;cues[(v+1)*4]=0;continue;}
    if(k>=n){
     // Stations not reached yet sit ON the newest one, with no strength. Left where they were (the world
     // origin, or the last trail's place) the ribbon's last quad ran from the limb to that point: a bright
     // line across the map (2026-12-03, user: "몬스터들이 맵을 가로지르는 레이져를 쏜다").
     const from=(slot*SAMPLES+n-1)*2;
     for(let e=0;e<2;e++){
      const p=(v+e)*3,f=(from+e)*3;
      positions[p]=positions[f];positions[p+1]=positions[f+1];positions[p+2]=positions[f+2];cues[(v+e)*4]=0;
     }
     continue;
    }
    // k=0 is the oldest station (the tail), k=n-1 the newest (the limb).
    const r=station(slot,n,k),rn=station(slot,n,Math.min(n-1,k+1)),rp=station(slot,n,Math.max(0,k-1));
    point.set(ring[r],ring[r+1],ring[r+2]);along.set(ring[rn]-ring[rp],ring[rn+1]-ring[rp+1],ring[rn+2]-ring[rp+2]);
    if(eye)toEye.set(eye.x-point.x,eye.y-point.y,eye.z-point.z);else toEye.set(0,1,0);
    Vector3.CrossToRef(along,toEye,side);const length=side.length(),u=k/(n-1);
    const age=clock-ring[r+3],strength=Math.max(0,1-age/TRAIL.fade)*(.3+.7*u),half=width[slot]*(.35+.65*u)*.5;
    if(length>1e-6)side.scaleInPlace(half/length);else side.set(0,half,0);
    for(let e=0;e<2;e++){
     const sign=e?1:-1,p=(v+e)*3,c=(v+e)*4;
     positions[p]=point.x+side.x*sign;positions[p+1]=point.y+side.y*sign;positions[p+2]=point.z+side.z*sign;
     cues[c]=strength;cues[c+1]=sign;cues[c+2]=Math.max(0,1-age/TRAIL.tail);cues[c+3]=u*1.8;
    }
   }
  }
  writeVertices(mesh,'position',positions);writeVertices(mesh,'cue',cues);
 }
 return {
  scene,
  get ready(){return ready;},
  get live(){return live;},
  update(){
   if(disposed)return;
   const list=encounters(),clock=seconds();
   if(list)for(let i=0;i<list.length;i++){
    const foe=list[i];if(!foe?.active||!foe.brain||unseen(foe))continue;
    // 0.3 Mourning Elena 2P curated danger glint & warning cue for charge and Death Ray / Infernal Hands
    // (reuses the pooled 1-DC hit-marks glintDanger sprite: 0 new meshes, 0 new shaders).
    if(foe.kind==='elena'&&foe.phase===2&&foe.brain.chapterMagic&&foe.brain.hp>0&&!foe.storyHold&&!(foe.brain.stagger>0)){
     const b=foe.brain;
     let note=tracked.get(foe);if(!note){note={serial:-1,sounded:-1,trail:-1,glinted:-1};tracked.set(foe,note);}
     const chargeCue=b.repositioning===true&&b.moveKind==='charge'&&b.time>=.25&&b.time<.85;
     const magic=b.mode==='attack'&&!b.impacted?b.spell?.magic:null;
     const spellRem=magic?Math.max(0,(b.castWarningDuration??1)-(b.castWarningElapsed??0)):-1;
     const spellCue=(magic==='ray'||magic==='hands')&&spellRem>.02&&spellRem<=.52;
     if((chargeCue||spellCue)&&note.glinted!==b.serial){
      note.glinted=b.serial;
      fireGlint(foe,true);
      playElenaSfx(sound,'rayWarn',{position:foe.actor?.position??null});
     }
     continue;
    }
    if(onHowl&&foe.kind==='wolf'&&!foe.regularWolfId&&foe.brain.hp>0&&!foe.storyHold&&foe.brain.state==='Rise_From_Lie_R5'){
     let note=tracked.get(foe);if(!note){note={serial:-1,sounded:-1,trail:-1,glinted:-1,howled:-1};tracked.set(foe,note);}
     if(note.howled!==foe.brain.serial){note.howled=foe.brain.serial;onHowl(foe);}
    }
    if(!foe.tellState)continue;
    const s=foe.tellState;
    let note=tracked.get(foe);if(!note){note={serial:-1,sounded:-1,trail:-1,glinted:-1};tracked.set(foe,note);}
    if(s.windup){
     // Tutorial held wolf owns its own curated cue sounds & glints (story-coach-drill.js) to prevent triple boss_warning spam.
     if(!foe.storyHold&&note.sounded!==s.serial){note.sounded=s.serial;const kind=kindOf(foe),growls=GROWLS.has(kind),cue=growls?'bear_attack':ALERTS[kind];if(cue)sound(cue,{position:foe.actor.position,volume:growls?1:s.charge?.7:.45,rate:growls?beastVoice(foe)*(s.charge?.9:1):s.charge?.95:1.1});}
     if(!foe.storyHold&&flashPoint&&note.glinted!==s.serial){
      const chargeMid=s.charge&&s.total>0&&s.remaining<=s.total*.62;
      const slowCue=!s.charge&&!(s.hold>0)&&s.remaining>0&&s.remaining<=.44;
      if(s.held||chargeMid||slowCue){note.glinted=s.serial;fireGlint(foe,isDangerGlint(foe,s));}
     }
     if(!s.charge&&note.trail!==s.serial&&s.remaining<=TRAIL.lead&&attackTrailsOn()){note.trail=s.serial;open(foe);}
    }
   }
   if(!live){if(mesh.isEnabled(false))mesh.setEnabled(false);return;}
   for(let slot=0;slot<SLOTS;slot++){
    const foe=owner[slot];if(!foe)continue;
    const s=foe.tellState;
    if(!foe.active||!(foe.brain?.hp>0)||foe.brain.stagger>0){if(ends[slot]===Infinity)ends[slot]=clock;}
    else if(!s?.windup&&ends[slot]===Infinity)ends[slot]=clock+TRAIL.tail;
    if(clock<ends[slot])sample(slot,clock);
    else if(clock>ends[slot]+TRAIL.fade){close(slot);}
   }
   if(!live){mesh.setEnabled(false);return;}
   write(clock);
   if(ready&&!mesh.isEnabled(false))mesh.setEnabled(true);
  },
  reset(){for(let slot=0;slot<SLOTS;slot++)if(owner[slot])close(slot);live=0;mesh.setEnabled(false);},
  dispose(){if(disposed)return;disposed=true;this.reset();mesh.material?.dispose();mesh.dispose();releaseVfxAtlas(scene);},
  inspect(){return {live,ready,enabled:mesh.isEnabled(false),slots:owner.map(foe=>foe?kindOf(foe):null)};},
 };
}
