import {BoundingInfo,Constants,Mesh,Observable,Quaternion,ShaderMaterial,TransformNode,Vector3,VertexData,Matrix} from '@babylonjs/core';
import {JUMP,PLUNGE_FALLBACK} from './warrior-jump.js';
import {reducedMotion} from './accessibility.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial} from '../cave-fog-binding.js';
import {boostSwordStrike} from '../equipment-stats.js';

// The frame side of the 0.3 jump (controller state: warrior-jump.js).
// - One lift node between the ground anchor (actor) and the model carries the height and the
//   somersault; terrain, monsters, grabs and navigation keep reading the actor's feet.
// - Animation: the Blender clips (src/v03/warrior-jump-clips.js) play through the warrior's
//   animator under the states below when they are present; until then a small bone layer bends
//   the legs and arms over whatever clip plays (rotations only; no scale, length or rest change).
// - Camera: a smoothed share of the height and a small landing kick (none with reduced motion).
// - A dust puff on landing (one mesh, one material per scene) and the plunge landing event.
// Lifetime: createJumpPose belongs to one loaded player (main.js disposes it with the actor);
// the dust mesh and the plunge observable belong to the scene and go with it.

// Blender clip names → animator states. They arrive bound to the warrior's skeleton by bone name
// and are adopted here (adoptJumpClips); a missing clip keeps the procedural pose for that phase.
export const JUMP_CLIP_NAMES=Object.freeze({jumpStart:'Jump_Start',jumpAir:'Jump_Air',jumpLand:'Jump_Land',jumpFlip:'Jump_Flip',jumpPlunge:'Jump_Plunge',jumpPlungeLand:'Jump_Plunge_Land'});
const CLIP_STATES=Object.keys(JUMP_CLIP_NAMES);

// Temporary pose, degrees. Moderate on purpose (2026-11-30 user: no thigh into the chest, no arm,
// shield or sword into the torso, knees slightly apart, the roll on the whole body, spine untouched).
export const JUMP_POSE=Object.freeze({
  hipTuck:50,kneeTuck:76,hipSplay:7,            // airborne: knees up and a little apart
  hipFlip:58,kneeFlip:84,                        // somersault: a little deeper, still clear of the chest
  hipLand:32,kneeLand:56,                        // landing contact at full strength
  hipCrouch:24,kneeCrouch:42,                    // anticipation crouch
  armOut:30,armForward:10,elbowBend:20,          // airborne with no action: arms out to balance
  pivotHeight:.85,                               // metres: the roll turns about the hips
});
// Camera: the follow target rises by this share of the height, smoothed (1/s); the kick dips (m).
export const JUMP_VIEW=Object.freeze({follow:.42,response:6.5,kick:.07,kickRise:.04,kickFall:.22,plungeKick:.13});

const DEG=Math.PI/180;
const clamp01=x=>x<0?0:x>1?1:x;

// Adds the Blender clips to the animator (CharacterAnimator.addClip). groups: AnimationGroups
// bound to this warrior. Returns the adopted state names.
export function adoptJumpClips(animator,groups){
  const adopted=[];
  if(!animator?.addClip||!groups)return adopted;
  for(const state of CLIP_STATES){
    if(animator.clips[state])continue;
    const name=JUMP_CLIP_NAMES[state];let group=null;
    for(const candidate of groups)if(candidate?.name===name){group=candidate;break;}
    if(group&&animator.addClip(state,group))adopted.push(state);
  }
  return adopted;
}

// Scene-scoped event for the plunge landing: {position, strength (0.4..1)}. The object is reused:
// copy what you keep. Ground marks (the parallel hit-marks work) subscribe here.
const plungeEvents=new WeakMap();
export function plungeLandObservable(scene){
  let entry=plungeEvents.get(scene);
  if(!entry){
    entry={observable:new Observable(),event:{position:new Vector3(),strength:0,mapId:null}};plungeEvents.set(scene,entry);
    scene.onDisposeObservable?.addOnce(()=>{entry.observable.clear();plungeEvents.delete(scene);});
  }
  return entry.observable;
}
function emitPlungeLand(scene,x,y,z,strength,mapId){
  const entry=plungeEvents.get(scene);if(!entry||!entry.observable.hasObservers())return;
  entry.event.position.set(x,y,z);entry.event.strength=strength;entry.event.mapId=mapId??null;entry.observable.notifyObservers(entry.event);
}

// ---- landing dust: one skirt mesh (a low crown that widens and fades), one material, per scene.
const dustVertex=`
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 world;
  uniform mat4 worldViewProjection;
  uniform float age;
  uniform float strength;
  varying vec3 dustWorld;
  varying float dustAlpha;
  void main(){
    float grow=1.0-pow(1.0-age,2.6);
    float ring=uv.y;
    float clump=0.78+0.22*sin(uv.x*6.2831853*5.0+ring*2.4);
    vec3 p=position;
    p.xz*=mix(0.35,1.0,grow)*mix(0.9,1.0,clump);
    p.y=ring*(0.06+0.30*grow)*strength*clump;
    float fade=(1.0-age)*(1.0-age);
    dustAlpha=fade*sin(ring*3.14159265)*0.42*clump;
    dustWorld=(world*vec4(p,1.0)).xyz;
    gl_Position=worldViewProjection*vec4(p,1.0);
  }`;
const dustFragment=`
  precision mediump float;
  varying vec3 dustWorld;
  varying float dustAlpha;
  ${CAVE_FOG_GLSL}
  void main(){if(caveFogHidesInk(dustWorld))discard;gl_FragColor=vec4(.66,.58,.46,dustAlpha);}`;
const DUST_SEGMENTS=20,DUST_SECONDS=.45;
const dustByScene=new WeakMap();
function dustGeometry(){
  const positions=[],uvs=[],indices=[],rows=[.15,.6,1];
  for(let r=0;r<rows.length;r++)for(let i=0;i<=DUST_SEGMENTS;i++){
    const a=i/DUST_SEGMENTS*Math.PI*2;positions.push(Math.cos(a)*rows[r],0,Math.sin(a)*rows[r]);uvs.push(i/DUST_SEGMENTS,r/(rows.length-1));
  }
  const stride=DUST_SEGMENTS+1;
  for(let r=0;r<rows.length-1;r++)for(let i=0;i<DUST_SEGMENTS;i++){const a=r*stride+i,b=a+1,c=a+stride,d=c+1;indices.push(a,c,b,b,c,d);}
  const data=new VertexData();data.positions=positions;data.uvs=uvs;data.indices=indices;return data;
}
export function jumpDust(scene){
  let dust=dustByScene.get(scene);if(dust)return dust;
  const mesh=new Mesh('v03-jump-dust',scene);dustGeometry().applyToMesh(mesh);
  mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1.2,-.1,-1.2),new Vector3(1.2,.6,1.2)));
  const material=new ShaderMaterial('v03-jump-dust',scene,{vertexSource:dustVertex,fragmentSource:dustFragment},{
    attributes:['position','uv'],uniforms:['world','worldViewProjection','age','strength','caveFogRect','caveFogActive','caveFogOrigin'],samplers:['caveFogMap'],needAlphaBlending:true});
  material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_COMBINE;
  bindCaveFogMaterial(scene,material);material.onBindObservable.add(()=>bindCaveFogMaterial(scene,material,material._activeEffect));
  mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.setEnabled(false);
  let time=-1,ready=false,disposed=false;
  // Prepared at creation (the player's loading), never on the first landing.
  prepareModelShaders({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:false}).then(()=>{ready=!disposed;},error=>{if(!disposed)console.warn('[MoonForest 0.3] jump dust unavailable',error);});
  dust={
    mesh,
    puff(x,y,z,strength=1){
      if(!ready||disposed)return false;
      mesh.position.set(x,y+.02,z);const size=.9+.5*Math.min(1.4,strength);mesh.scaling.set(size,1,size);
      material.setFloat('strength',Math.min(1.4,strength));material.setFloat('age',0);time=0;
      if(!mesh.isEnabled(false))mesh.setEnabled(true);return true;
    },
    update(dt){
      if(time<0||disposed)return;
      time+=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
      const age=time/DUST_SECONDS;
      if(age>=1){time=-1;mesh.setEnabled(false);return;}
      material.setFloat('age',age);
    },
    clear(){time=-1;if(mesh.isEnabled(false))mesh.setEnabled(false);},
    get active(){return time>=0;},
    get ready(){return ready;},
    dispose(){if(disposed)return;disposed=true;dustByScene.delete(scene);mesh.dispose();material.dispose();},
  };
  dustByScene.set(scene,dust);
  scene.onDisposeObservable?.addOnce(()=>dust.dispose());
  return dust;
}

// Scratch (module level: the frame path allocates nothing).
const axisLocal=new Vector3(),lateral=new Vector3(),forward=new Vector3(),unitX=new Vector3(1,0,0),unitZ=new Vector3(0,0,1);
const inverse=new Matrix(),turn=new Quaternion();
// Rotate a bone about a world axis, about its own joint (TransformNode.rotate in world space,
// without its per-call allocation). Its parent's world matrix must be current.
function rotateWorld(node,axis,angle){
  const q=node?.rotationQuaternion,parent=node?.parent;if(!q||!angle)return;
  const matrix=parent.getWorldMatrix();matrix.invertToRef(inverse);
  Vector3.TransformNormalToRef(axis,inverse,axisLocal);axisLocal.normalize();
  if(matrix.determinant()<0)angle=-angle;
  Quaternion.RotationAxisToRef(axisLocal,angle,turn);turn.multiplyToRef(q,q);
}

export function createJumpPose({scene,actor,lift,nodes,animator,mapId=()=>null}){
  const find=name=>{for(const node of nodes)if(node.name==='mixamorig:'+name)return node;return null;};
  const bone=name=>{const node=find(name);return node?.rotationQuaternion?{node,original:new Quaternion(),changed:false,branch:[node,...node.getDescendants(false)]}:null;};
  const hips=find('Hips');
  const legs={left:{hip:bone('LeftUpLeg'),knee:bone('LeftLeg'),side:-1},right:{hip:bone('RightUpLeg'),knee:bone('RightLeg'),side:1}};
  const arms={left:{arm:bone('LeftArm'),elbow:bone('LeftForeArm'),side:-1},right:{arm:bone('RightArm'),elbow:bone('RightForeArm'),side:1}};
  const touched=[legs.left.hip,legs.left.knee,legs.right.hip,legs.right.knee,arms.left.arm,arms.left.elbow,arms.right.arm,arms.right.elbow].filter(Boolean);
  // Ancestors from the actor down to the hips, and from the hips to each shoulder, refreshed top-down.
  const rootChain=[];for(let n=hips?.parent;n;n=n.parent){rootChain.unshift(n);if(n===actor)break;}
  const pathTo=(node)=>{const path=[];for(let n=node?.parent;n&&n!==hips;n=n.parent)path.unshift(n);return path;};
  const armPaths={left:pathTo(arms.left.arm?.node),right:pathTo(arms.right.arm?.node)};
  const legsReady=!!(hips&&legs.left.hip&&legs.left.knee&&legs.right.hip&&legs.right.knee);
  const armsReady=!!(hips&&arms.left.arm&&arms.right.arm);
  let thigh=.42,shin=.42,pivot=JUMP_POSE.pivotHeight,measured=false;
  let shownClip=null,cameraLift=0,kickTime=-1,kickAmp=0,landingSerial=0,impactSerial=0,doubleSerial=0,takeoffSerial=0,takeoffNotified=0,plungeShown=null,appliedLift=0,flipShown=0,disposed=false;
  const LEGS=[legs.left,legs.right],ARMS=[arms.left,arms.right];
  // The animator options for a jump clip: one object, rewritten per frame.
  const opts={state:null,clipTime:0,timeScale:1,actionId:null,loop:false,blendDuration:.08,freezeOnExit:false};
  function show(state,clipTime,loop,blend,actionId){shownClip=state;opts.state=state;opts.clipTime=clipTime;opts.loop=loop;opts.actionId=actionId??null;opts.blendDuration=blend;opts.timeScale=1;opts.freezeOnExit=false;return opts;}
  const duration=state=>animator?.durations?.[state]??0;
  const impact={window:null,actionId:null};
  const dust=scene?jumpDust(scene):null;

  function refresh(list){for(let i=0;i<list.length;i++)list[i].computeWorldMatrix(true);}
  function measure(){
    if(measured||!legsReady)return;measured=true;
    refresh(rootChain);hips.computeWorldMatrix(true);
    const a=legs.left.hip.node,b=legs.left.knee.node;a.computeWorldMatrix(true);b.computeWorldMatrix(true);
    const foot=find('LeftFoot');foot?.computeWorldMatrix(true);
    const ap=a.getAbsolutePosition(),bp=b.getAbsolutePosition();
    const t=Vector3.Distance(ap,bp),s=foot?Vector3.Distance(bp,foot.getAbsolutePosition()):t;
    if(t>.1&&t<1)thigh=t;if(s>.1&&s<1)shin=s;
    const h=hips.getAbsolutePosition().y-actor.position.y-appliedLift;if(h>.4&&h<1.4)pivot=h;
  }
  // Hips drop that keeps the feet on the ground for a hip/knee bend (radians).
  const drop=(hip,knee)=>Math.max(0,thigh+shin-(thigh*Math.cos(hip)+shin*Math.cos(knee-hip)));
  let hipAngle=0,kneeAngle=0,splay=0,armWeight=0,groundDrop=0;
  function plan(result){
    hipAngle=kneeAngle=splay=armWeight=groundDrop=0;
    const v=result?.jump;if(!v||result.captured||result.knockedDown)return;
    const acting=result.actionId!=null;
    if(v.phase==='crouch'&&!shownClip){hipAngle=JUMP_POSE.hipCrouch*v.crouch;kneeAngle=JUMP_POSE.kneeCrouch*v.crouch;groundDrop=1;}
    else if(v.phase==='air'&&result.state!=='plunge'&&(!shownClip||acting)){
      const tuck=v.tuck;
      hipAngle=(v.flipping?JUMP_POSE.hipFlip:JUMP_POSE.hipTuck)*tuck;kneeAngle=(v.flipping?JUMP_POSE.kneeFlip:JUMP_POSE.kneeTuck)*tuck;splay=JUMP_POSE.hipSplay*tuck;
      if(!acting&&!result.staggered)armWeight=Math.max(tuck,v.flipping?1:0);
    }else if(v.phase==='land'&&!shownClip&&!acting){
      const w=v.land*Math.min(1,v.landStrength);hipAngle=JUMP_POSE.hipLand*w;kneeAngle=JUMP_POSE.kneeLand*w;groundDrop=1;
    }
    hipAngle*=DEG;kneeAngle*=DEG;splay*=DEG;
  }
  function restore(){
    for(const entry of touched)if(entry.changed){
      entry.node.rotationQuaternion.copyFrom(entry.original);entry.changed=false;
      for(const node of entry.branch){node.markAsDirty();node.computeWorldMatrix();}
    }
  }
  function keep(entry){if(!entry.changed){entry.original.copyFrom(entry.node.rotationQuaternion);entry.changed=true;}}
  return {
    get clips(){return CLIP_STATES.filter(state=>!!animator?.clips?.[state]);},
    // Adopt the Blender clips once they exist in the scene for this warrior (checked on takeoff).
    adoptClips(groups=scene?.animationGroups){
      const own=[];
      for(const group of groups??[]){
        if(!CLIP_STATES.some(state=>JUMP_CLIP_NAMES[state]===group?.name))continue;
        const target=group.targetedAnimations?.[0]?.target;
        if(target&&nodes.includes(target))own.push(group);
      }
      return adoptJumpClips(animator,own);
    },
    // Which animator state shows this frame. null: the controller's own state and clip time.
    animation(result){
      shownClip=null;const v=result?.jump,clips=animator?.clips;if(!v||!clips)return null;
      if(v.takeoffSerial!==takeoffSerial){takeoffSerial=v.takeoffSerial;this.adoptClips();}
      if(result.state==='plunge'){
        const id=result.actionId;
        if(v.plunge==='land'&&clips.jumpPlungeLand)return show('jumpPlungeLand',Math.min(duration('jumpPlungeLand'),v.plungeTime),false,.06,id);
        if(v.plunge!=='land'&&clips.jumpPlunge)return show('jumpPlunge',Math.min(duration('jumpPlunge'),result.actionElapsed??0),false,.06,id);
        // Fallback: the Sword_Judgment clip (raised blade, then the descending cut) at the controller's time.
        show(PLUNGE_FALLBACK.clip,result.clipTime,false,.08,id);shownClip=null;return opts;
      }
      if(result.actionId!=null||result.captured||result.staggered||result.knockedDown)return null;
      if(v.phase==='crouch'&&clips.jumpStart)return show('jumpStart',v.phaseTime,false,.05);
      if(v.phase==='air'){
        if(v.flipping&&clips.jumpFlip)return show('jumpFlip',v.flipProgress*duration('jumpFlip'),false,.06);
        if(clips.jumpStart&&JUMP.crouchSeconds+v.airTime<duration('jumpStart'))return show('jumpStart',JUMP.crouchSeconds+v.airTime,false,.05);
        if(clips.jumpAir){const d=duration('jumpAir');return show('jumpAir',d>0?v.airTime%d:0,true,.1);}
      }
      if(v.phase==='land'&&clips.jumpLand)return show('jumpLand',Math.min(duration('jumpLand'),v.phaseTime),false,.06);
      return null;
    },
    // Before render (main.js, after the actor is placed on the terrain): height, roll, camera, effects.
    update(result,dt,{onLand,onTakeoff,onDouble,onPlunge}={}){
      if(disposed)return;
      const v=result?.jump;
      plan(result);
      if(v&&!measured&&v.phase!=='ground')measure();
      const scale=actor.scaling.y||1;
      let height=v?.height??0,angle=0;
      if(v?.flipping&&!animator?.clips?.jumpFlip)angle=v.flipAngle;
      if(groundDrop)height-=drop(hipAngle,kneeAngle);
      appliedLift=height;flipShown=angle;
      const y=(height+pivot*(1-Math.cos(angle)))/scale,z=-pivot*Math.sin(angle)/scale;
      // Written only when it changes: an untouched node keeps the hierarchy's cached matrices.
      if(lift.position.y!==y||lift.position.z!==z)lift.position.set(0,y,z);
      if(lift.rotation.x!==angle)lift.rotation.x=angle;
      // Camera: a share of the height, smoothed; the kick on landing.
      const target=(v?.airborne?Math.max(0,v.height):0)*JUMP_VIEW.follow,k=1-Math.exp(-JUMP_VIEW.response*Math.max(0,dt));
      cameraLift+=(target-cameraLift)*k;if(Math.abs(cameraLift)<1e-4&&!target)cameraLift=0;
      if(kickTime>=0){kickTime+=Math.max(0,dt);if(kickTime>JUMP_VIEW.kickRise+JUMP_VIEW.kickFall)kickTime=-1;}
      if(v){
        if(v.takeoffSerial!==takeoffNotified){takeoffNotified=v.takeoffSerial;onTakeoff?.(v);}
        if(v.plunge==='hang'&&plungeShown!=='hang')onPlunge?.(v);plungeShown=v.plunge;
        if(v.doubleSerial!==doubleSerial){doubleSerial=v.doubleSerial;actor.rotation.y=Math.atan2(v.headingX,v.headingZ);onDouble?.(v);}
        if(v.landingSerial!==landingSerial){
          landingSerial=v.landingSerial;
          const plunged=v.landingPlunge,strength=plunged?v.impactStrength:Math.min(1,v.landStrength);
          dust?.puff(actor.position.x,actor.position.y,actor.position.z,plunged?1.3*strength:.7*strength);
          if(!reducedMotion()){kickTime=0;kickAmp=(plunged?JUMP_VIEW.plungeKick:JUMP_VIEW.kick)*strength;}
          if(plunged&&scene)emitPlungeLand(scene,actor.position.x,actor.position.y,actor.position.z,strength,mapId());
          onLand?.(v,plunged,strength);
        }
      }
      dust?.update(dt);
    },
    // Facing in the air turns toward the air velocity (vx,vz) at JUMP.airTurn.
    face(jump,dt,attacking){
      if(!jump?.flying||attacking||jump.flipping||jump.plunge)return;
      const speed=Math.hypot(jump.vx,jump.vz);if(speed<.5)return;
      const heading=Math.atan2(jump.vx,jump.vz),delta=Math.atan2(Math.sin(heading-actor.rotation.y),Math.cos(heading-actor.rotation.y));
      actor.rotation.y+=delta*(1-Math.exp(-JUMP.airTurn*Math.max(0,dt)));
    },
    // After the animation sample (onAfterAnimations, after meleeAim): the bone layer.
    apply(result){
      if(disposed)return;
      restore();
      if(!hipAngle&&!kneeAngle&&!armWeight)return;
      refresh(rootChain);hips.computeWorldMatrix(true);
      const m=lift.getWorldMatrix();
      Vector3.TransformNormalToRef(unitX,m,lateral);lateral.normalize();Vector3.TransformNormalToRef(unitZ,m,forward);forward.normalize();
      if(legsReady&&(hipAngle||kneeAngle)){
        for(let i=0;i<2;i++){const leg=LEGS[i];
          keep(leg.hip);rotateWorld(leg.hip.node,lateral,-hipAngle);
          // Knees a little apart (the right leg outward is +, the left -).
          if(splay)rotateWorld(leg.hip.node,forward,leg.side*splay);
          leg.hip.node.computeWorldMatrix(true);
          keep(leg.knee);rotateWorld(leg.knee.node,lateral,kneeAngle);
          const branch=leg.hip.branch;for(let n=0;n<branch.length;n++){branch[n].markAsDirty();branch[n].computeWorldMatrix();}
        }
      }
      if(armsReady&&armWeight>0){
        const w=armWeight;
        for(let i=0;i<2;i++){const arm=ARMS[i];
          const path=armPaths[arm.side<0?'left':'right'];refresh(path);
          keep(arm.arm);rotateWorld(arm.arm.node,forward,arm.side*JUMP_POSE.armOut*DEG*w);rotateWorld(arm.arm.node,lateral,-JUMP_POSE.armForward*DEG*w);
          arm.arm.node.computeWorldMatrix(true);
          if(arm.elbow){keep(arm.elbow);rotateWorld(arm.elbow.node,lateral,-JUMP_POSE.elbowBend*DEG*w);}
          const branch=arm.arm.branch;for(let n=0;n<branch.length;n++){branch[n].markAsDirty();branch[n].computeWorldMatrix();}
        }
      }
    },
    restore(){restore();},
    // Height of the model above its feet (m): sword samples and shield checks subtract it, so air
    // actions are judged as on the ground (the warrior does not jump over or above a foe).
    strikeLift(){return appliedLift>0?appliedLift:0;},
    cameraOffset(followMotion=false){
      let kick=0;
      if(kickTime>=0){const t=kickTime;kick=t<JUMP_VIEW.kickRise?-kickAmp*t/JUMP_VIEW.kickRise:-kickAmp*(1-(t-JUMP_VIEW.kickRise)/JUMP_VIEW.kickFall)**2;}
      // A head-following camera already carries the full height: replace it with the smoothed share.
      return cameraLift+kick-(followMotion?Math.max(0,appliedLift):0);
    },
    // The plunge's landing frame: the area hit through the strike sample (as the Starfall cast).
    strikeFrame(sample,result,jump,attackBonus=0){
      const v=result?.jump;if(!sample||!v||!jump||result.state!=='plunge'||v.plunge!=='land'||v.impactSerial===impactSerial)return false;
      impactSerial=v.impactSerial;
      // The slam's centre sits a little ahead of the feet, where the blade comes down.
      const heading=actor.rotation.y,reach=.35;
      jump.impact.place(actor.position.x+Math.sin(heading)*reach,actor.position.y,actor.position.z+Math.cos(heading)*reach,v.impactStrength);
      if(impact.actionId!==result.actionId){impact.actionId=result.actionId;impact.window=boostSwordStrike({id:'plunge-slam',from:0,to:Infinity,damage:Math.round(JUMP.plungeDamage*(.7+.3*v.impactStrength)),heavy:true,interruptsBoss:true},attackBonus);}
      sample.radialAttack=jump.impact;sample.contacts.length=0;sample.contacts.push({window:impact.window,blade:sample.blade,previous:null});
      return true;
    },
    inspect(){return {legs:legsReady,arms:armsReady,clips:this.clips,lift:appliedLift,flip:flipShown,camera:cameraLift,dust:dust?.ready??false,thigh,shin,pivot};},
    dispose(){if(disposed)return;restore();disposed=true;dust?.clear();shownClip=null;},
  };
}
