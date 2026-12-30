// A companion's body (0.4, chapter 2): one of the story cast's own models (cast-direct.js: toon bands, no PBR, the same
// ink outline as every other character) that either plays its own clips or takes the warrior's pose (party-rig.js).
//
// Lifetime: one per companion and map visit. load() builds the model, dispose() releases it with everything it made.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {castSpec,createDirectCastWorld} from '../cast-direct.js';
import {lightenCast} from '../cast-lighter.js';
import {createRideCloth,loadRideCloth} from '../ride-cloth.js';
import {createSkirtDrop,legRods} from './skirt-drop.js';
import {createBareArm} from './bare-arm.js';
import {HINGES} from '../joint-settle.js';
import {along,createTurning,elenaMotionOn} from '../elena-motion.js';
import {createElenaRoll} from './elena-roll.js';
import {createPoseMemory,createRetarget,createStill,readPose,readRig} from './party-rig.js';

// His fingers have no bones that move them (the glove is one piece on the hand): the hollow between thumb and fingers is there.
const GRIPS=Object.freeze({joachim:[[1.0,.28,.36],[.96,.12,.39]]});
// ease: seconds in which the pose after a cast grows out of it (elena-motion.js); a step or a fight takes less.
const FADE=.16,EASE=Object.freeze({stand:.36,go:.24}),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createPartyBody({world,id,height,makeWorld=createDirectCastWorld}){
 const spec=castSpec(id);if(!spec)throw new Error('party body: '+id);
 const direct=makeWorld(world,spec),rootQ=new Quaternion(),scaling=new Vector3(),position=new Vector3(),turned=new Quaternion(),back=new Vector3();
 let record=null,lighter=null,rig=null,memory=null,followed=null,disposed=false,shown=false,job=null;const binds=new WeakMap();
 let clip=null,clipTime=0,clipRate=1,clipLoop=true,clipShare=1,mode=null,fade=0,yaw=0,scale=1;
 // Which moment of the clip is shown when (elena-motion.js beat); how long the fade under way is in all; the shown way after a sudden turn.
 let shownAs=null,span=FADE,turned2=null;
 // Bent forward from the feet while she darts (radians), and how far she is by now.
 let stoop=0,bent=0,rising=false;const TILT=new Quaternion();
 // A joint in the world right now: this frame's pose is not drawn yet (a forced matrix makes every parent's first).
 const jointAt=joint=>{joint.computeWorldMatrix(true);return joint.absolutePosition;};
 // The gold light of a blessing on this body (character-aura.js), written by the party.
 const aura={strength:0,phase:0};
 // Joachim: whether Elena's ribbon is on his arm yet (bare-arm.js).
 let arm=null,tied=true;
 // Elena: how her skirt lies on the horse (ride-cloth.js).
 let ride=null,drop=null,perched=false;
 const astride=(seat,weight)=>{ride?.set(seat,weight);lighter?.entire?.((ride?.weight??0)>0||perched);record.cloth?.skirt?.astride?.(ride?.weight??0);};
 // Her roll (elena-roll.js); loose: seconds left in which the skirt it was laid round her legs with lets go again.
 let roll=null,loose=0;
 const place={x:0,y:0,z:0},one=[{clipId:'',time:0,weight:1}],mixed=[{clipId:'',time:0,weight:0},{clipId:'',time:0,weight:1}];
 const root=()=>record?.encounter.actor??null;
 let upright=null,kept=null;
 // Every matrix under it from the joints as they are now, whatever this frame has worked out already; skin: and what the skin is drawn with.
 const settled=(node,skin=false)=>{node.computeWorldMatrix(true);for(const child of node.getDescendants(false))child.computeWorldMatrix?.(true);if(skin)for(const skeleton of record.encounter.asset.skeletons??[])skeleton.prepare(true);};
 // A clip this model does not have, by one that stands in for it (cast-direct.js stands).
 const real=name=>record&&!record.entry.geometry.clipDurations[name]&&spec.stands?.[name]||name;
 const length=name=>record?.entry.geometry.clipDurations[real(name)]??0;
 // Whose pose this body can take: the warrior's own, and the fencer's (party-fencer.js), each read once.
 function bind(asset){const key=asset.skeletons?.[0];let row=binds.get(key);if(!row){const from=readRig(asset);row={from,retarget:createRetarget(from,rig,{fit:1,hinge:HINGES[spec.id],grip:GRIPS[id]})};binds.set(key,row);}return row;}
 function fadeFrom(seconds=FADE){rising=false;out=mode==='roll';if(memory&&shown){memory.store();fade=span=seconds;}}
 // Knees to feet: between the two poses the soles would hang in the air; the body is let down until a knee or a sole stands on it (joint, metres over the ground when it does).
 const STANDS=[['LeftToeBase',.033],['RightToeBase',.033],['LeftFoot',.095],['RightFoot',.095],['LeftLeg',.075],['RightLeg',.075]],stands=[];
 function land(node,gone){let low=Infinity;for(let i=0;i<STANDS.length;i++){const joint=stands[i]??=rig.joint(STANDS[i][0])?.node??null;if(joint)low=Math.min(low,jointAt(joint).y-place.y-STANDS[i][1]);}if(low<9){const w=Math.min(1,gone*5);node.position.y-=low*w*w*(3-2*w);}}
 // Into the roll she goes with a small leap: her feet change their places while nothing stands on them, and no sole is under the ground on the way; nor is one on the way out of it.
 const LEAP=.05;let out=false;
 function leap(node,left){let low=Infinity;for(let i=0;i<4;i++){const joint=stands[i]??=rig.joint(STANDS[i][0])?.node??null;if(joint)low=Math.min(low,jointAt(joint).y-place.y-STANDS[i][1]);}node.position.y+=Math.max(0,low<9?-low:0)+(out?0:LEAP*4*left*(1-left));}
 return {
  id,spec,aura,tie(on){tied=on!==false;arm?.set(!tied);},get bareArm(){return arm?.bare===true;},get ready(){return !!record&&!disposed;},get record(){return record;},get root(){return root();},get rig(){return rig;},
  get clip(){return mode==='clip'?clip:null;},get clipTime(){return clipTime;},get mode(){return mode;},place,get yaw(){return yaw;},get height(){return height;},
  length,
  load(){
   const sheet=id==='apprentice-elena'?loadRideCloth():null;
   return job??=direct.add('party-'+id,{position:[0,-60,0]}).then(made=>{
    if(disposed){direct.remove();return null;}
    const lighten=bare=>{lighter=lightenCast(world,made,height,{key:bare?id+'-bare':id});};lighten(false);
    record=made;made.living?.lead?.();made.cloth?.lead?.();rig=readRig(made.encounter.asset);memory=createPoseMemory(rig);roll=/^(apprentice|fallen)-elena$/.test(id)?createElenaRoll(rig):null;root().setEnabled(false);
    for(const mesh of made.encounter.asset.meshes??[])mesh.metadata={...mesh.metadata,aura};
    if(id==='joachim'){arm=createBareArm(made.encounter.asset,{before(){lighter?.dispose();lighter=null;},after:lighten});arm.set(!tied);}
    void sheet?.then(data=>{if(data&&!disposed)for(const mesh of made.encounter.asset.meshes??[])if(mesh.metadata?.moonforestOutline!==true&&(ride??=createRideCloth(mesh,data,legRods(mesh)))){drop=createSkirtDrop(mesh,ride,rig);if(perched)ride.bare?.(true);break;}});
    scale=height/spec.height;return made;
   });
  },
  show(on){if(!record)return;if(on!==shown){shown=on;root().setEnabled(on);if(on)fade=0;}},
  get shown(){return shown;},
  at(x,y,z,heading=yaw){place.x=x;place.y=y;place.z=z;yaw=heading;},
  // Its own clip: name, speed, loop or once. The same clip goes on unless it is asked to start again.
  // cut: at once, without the short cross-fade. share: how much of it, over its own standing pose (small steps on the spot).
  // rise: from her knees to that pose over so many seconds, her feet on the ground.
  // at: which moment of it is shown at which of its own time (elena-motion.js); it then goes on until something else is asked for.
  play(name,{rate=1,loop=true,restart=false,time=0,cut=false,share=1,at=null,rise=0}={}){
   if(!length(name))return false;name=real(name);
   clipRate=rate;clipLoop=loop;
   if(mode==='clip'&&clip===name&&clipShare===share&&shownAs===at&&!restart)return true;
   if(cut)fade=0;else fadeFrom(rise||(at?.12:shownAs&&mode==='clip'?name===real('Idle_Stand')?EASE.stand:EASE.go:FADE));rising=rise>0;mode='clip';clip=name;clipShare=share;clipTime=time;shownAs=at;return true;
  },
  // On the wagon's bench: her skirt lies on the seat and hangs over its edge, open from below (skirt-legs.js PERCH).
  perch(on){if(on===perched)return;perched=on;ride?.bare?.(on);record?.cloth?.skirt?.perch?.(on?1:0);lighter?.entire?.(on||(ride?.weight??0)>0);},
  stoop(angle=0){stoop=angle;},
  // She has turned at once (a cast is thrown where it is aimed): what is seen comes round after it. by: radians it has turned.
  swing(by){if(!elenaMotionOn()||!shown)return;turned2??=createTurning({pull:21,most:11});if(!Number.isFinite(turned2.seen))turned2.set(yaw-by);},
  get done(){return mode==='clip'&&!clipLoop&&clipTime>=(shownAs?.end??length(clip))-1e-3;},
  // Whatever comes next grows out of the pose it has right now (off the horse and at once in the warrior's stance).
  settle(){fadeFrom();return FADE;},
  // The warrior's pose from now on. heroAsset: {skeletons} of the player's model.
  follow(asset,{cut=false}={}){const row=bind(asset);if(mode==='hero'&&followed===row)return;if(cut)fade=0;else fadeFrom();followed=row;mode='hero';},
  // Where a joint of hers sits on this body: turn and size of a holder for things made for her joint (a blade, a scabbard).
  seat(name,heroAsset,heroScale=1){const own=rig.joint(name),hers=bind(heroAsset).from.joint(name);return {node:own.node,turn:own.carry.clone().conjugateInPlace(),size:hers.scale*heroScale/(own.scale*scale)};},
  // A baked stroke (party-strokes.js): write(rig,time) sets the joints.
  // At its own speed: after steps played backwards it began before its first picture, and there was no pose to be had there (2026-12-26:
  // the game stopped as he came to rest behind her).
  stroke(write,{restart=false}={}){if(mode==='stroke'&&clip===write&&!restart)return;fadeFrom();mode='stroke';clip=write;clipTime=0;clipRate=1;},
  get strokeTime(){return mode==='stroke'?clipTime:0;},
  // Her own roll at so many seconds of the controller's clip (the controller goes on moving her); false: this body has none.
  tumble(seconds){if(!roll)return false;if(mode!=='roll'||seconds<clipTime-.1){fadeFrom();out=false;mode='roll';clip=null;}clipTime=seconds;return true;},
  // Once per rendered frame, after the warrior's own pose is complete.
  // carrier: the node the warrior's model hangs from (jump height, saddle), read when the body follows her.
  // mounted 0..1: how far they are in that saddle (a skirt lies on the horse: ride-cloth.js), while they get on or off.
  // falls: {saddle, t, down, before} while they are on the way (skirt-drop.js: the skirt then falls by itself).
  // shared: somebody sits close behind, so what hangs down this back lies flat on it.
  // saddle: {behind, raise, open} sits this body where her own hips are in the saddle (metres back and up from there for a
  // second rider), whatever its proportions, its hands and feet where hers are from there (irons), its thighs turned out by `open`, its feet hanging by `limp`; lean: the upper body bent forward by this angle; hold: where both hands go instead (party-rig.js apply).
  pose(dt,{carrier=null,forwardYaw=0,hands=true,saddle=null,hold=null,lean=0,shared=false,mounted=1,falls=null}={}){
   if(!record||!shown)return;const over=mode==='roll';record.cloth?.hold?.(shared||over);{const at=saddle?saddle.behind>0?'behind':'saddle':null;if(!drop?.ask(at,falls,record.cloth))astride(at,mounted);else lighter?.entire?.(true);}
   // Under the warrior's own pose it looks where she looks; on its own feet it may look about. A scene that wants more says so after this.
   // It stands and waits (idle-gestures.js) in its own standing clip, and not while there is a fight; in a conversation each thing once, and seldom.
   const living=record.living;if(living){living.set({look:mode==='clip'&&clipLoop,breath:mode==='clip'?1:.5,still:mode==='clip'&&clipLoop&&clip===real('Idle_Stand')&&!world?.v03?.combatLocksTravel,talk:world?.v03?.staged===true,blend:fade>0});living.shut(0);living.watch?.(null);}
   const node=root();
   if(mode==='hero'&&carrier){
    carrier.computeWorldMatrix(true);carrier.getWorldMatrix().decompose(scaling,rootQ,position);
    Quaternion.RotationAxisToRef(Vector3.UpReadOnly,-forwardYaw,turned);rootQ.multiplyToRef(turned,node.rotationQuaternion);
    // Her model stands `scaling` high per unit; this one is sized so that both have the height asked for.
    const own=scale;retargetFit(own/scaling.x);
    node.position.copyFrom(position);node.scaling.setAll(own);
    readPose(followed.from);followed.retarget.apply(1,{hands,hold,lean,open:saddle?.open??0,limp:saddle?.limp??0,irons:!!saddle?.irons,sit:saddle?.sit??null,dt});
    if(saddle){
     back.copyFromFloats(0,saddle.raise??0,-(saddle.behind??0)).rotateByQuaternionToRef(node.rotationQuaternion,back);
     back.addInPlace(jointAt(followed.from.joint('Hips').node)).subtractInPlace(jointAt(rig.joint('Hips').node));node.position.addInPlace(back);position.addInPlace(back);
    }
    place.x=position.x;place.y=position.y;place.z=position.z;
   }else{
    node.position.copyFromFloats(place.x,place.y,place.z);let way=yaw;if(turned2&&Number.isFinite(turned2.seen)){const off=turned2.step(yaw,dt);way=yaw+off;if(Math.abs(off)<.004&&Math.abs(turned2.speed)<.05)turned2.forget();}
    Quaternion.RotationAxisToRef(Vector3.UpReadOnly,way,node.rotationQuaternion);node.scaling.setAll(scale);
    bent+=(stoop-bent)*Math.min(1,dt*14);if(Math.abs(bent)>.002){Quaternion.RotationAxisToRef(Vector3.RightReadOnly,bent,TILT);node.rotationQuaternion.multiplyToRef(TILT,node.rotationQuaternion);}
    if(mode==='clip'){
     clipTime+=dt*clipRate;const end=length(clip);
     // a clip may run backwards (rate below nothing: her steps when she backs away)
     if(clipLoop){clipTime%=Math.max(end,1e-3);if(clipTime<0)clipTime+=end;}else if(!shownAs)clipTime=Math.max(0,Math.min(clipTime,end));
     if(clipShare<1){const [still,step]=mixed;still.clipId=real('Idle_Stand');still.weight=1-clipShare;step.clipId=clip;step.time=clipTime;step.weight=clipShare;record.sampler.sample(mixed,0,false);}
     else{one[0].clipId=clip;one[0].time=shownAs?along(shownAs,clipTime):clipTime;record.sampler.sample(one,0,false);}
    }else if(mode==='stroke'){clipTime+=dt*clipRate;clip(rig,clipTime);}
    else if(over)roll.write(clipTime);
   }
   // Broken off in the middle of it (a blow): the cloth lets go of her as the pose changes, not at once.
   if(roll){if(over)loose=FADE;else if(loose>0){loose-=dt;roll.ease(loose/FADE);}record.cloth?.skirt?.wrap?.(roll.wrap,roll.laid);}
   if(fade>0){const k=fade/span;memory.blend(span>FADE?k*k*(3-2*k):k);if(rising)land(node,1-k);else if(over||out)leap(node,k);fade=Math.max(0,fade-dt);}
   node.computeWorldMatrix(true);
  },
  // Life (living-face.js), then cloth (cloth-trail.js), on the finished pose of this frame, whoever wrote it: the party asks for both after its
  // last layer. By their own observers (taken off in load) they came before it: the breath was written over, and the skirt made room for the
  // legs of the frame before (seen through it at 15 pictures a second: 384 dots of leg against 191 now, 2026-12-23).
  // riding: the horse they may be on (a skirt lies on its croup).
  live(dt,riding=null){if(!shown||!record)return;record.living?.update(dt);drop?.croup(riding,record.cloth?.skirt);record.cloth?.update(dt);if(roll&&(mode==='roll'||loose>0))roll.lie(place.y);drop?.update(dt);},
  // A picture of it while it does something else (the character window of a rider): it stands at that place in its own standing clip, cloth
  // and all, for as long as `render` takes, and is then joint for joint as it was. The standing pose is worked out once and kept.
  stood(x,y,z,heading,render){
   if(!record||!shown)return render();
   const node=root();kept??=createStill(rig);kept.store();const lay=ride?.seat??null,lain=ride?.weight??0;astride(null,0);position.copyFrom(node.position);rootQ.copyFrom(node.rotationQuaternion);const size=node.scaling.x;
   try{
    node.position.copyFromFloats(x,y,z);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,heading,node.rotationQuaternion);node.scaling.setAll(scale);
    if(!upright){
     one[0].clipId=real('Idle_Stand');one[0].time=0;record.sampler.sample(one,0,false);
     const cloth=record.cloth;if(cloth?.update){cloth.hold?.(false);cloth.rest();for(let i=0;i<48;i++){settled(node);cloth.update(1/60);}}
     // It has moved farther than cloth can follow: after this it begins at rest, wherever the body is.
     upright=createStill(rig);upright.store();cloth?.rest?.();
    }
    upright.set();settled(node,true);return render();
   }finally{node.position.copyFrom(position);node.rotationQuaternion.copyFrom(rootQ);node.scaling.setAll(size);kept.set();if(!drop?.again())astride(lay,lain);settled(node,true);}
  },
  turnToward(target,rate,dt){const step=wrap(target-yaw);yaw+=Math.max(-rate*dt,Math.min(rate*dt,step));return Math.abs(step);},
  dispose(){if(disposed)return;disposed=true;record=null;rig=memory=followed=upright=kept=ride=drop=null;lighter?.dispose();lighter=null;arm?.dispose();arm=null;direct.remove();},
 };
 function retargetFit(value){const r=followed.retarget;if(Math.abs(r.fit-value)>1e-4)r.fit=value;}
}
