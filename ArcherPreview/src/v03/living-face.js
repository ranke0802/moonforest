// Small signs of life on the two of chapter 2 (user 2026-12-23: "대기 상태일 때 이런 생체반응"): they blink, breathe, and now and then look aside.
//  - Lids: their eyes are painted on the face, so a lid is a thin sheet on it, painted out of the face's own skin and lash
//    (scripts/cast-rig/eyelids.py: three stages, shut the last). It hangs from the Head joint and is drawn only while the
//    eye is not open: a blink is a fifth of a second every four seconds, the rest of the time it costs nothing.
//  - Breath: chest and shoulders, a few millimetres; quicker and deeper after a run, calm again after a while.
//  - A look aside when nobody has asked for one. Whoever poses the body (a scene, the warrior's own pose) turns that off.
//  - Somebody to look at (watch): the face goes there and stays there, within what a neck can do; no look aside meanwhile (user 2026-12-23:
//    "요아힘은 성녀 근처에 있을 때 항상 성녀를 봤으면 함").
//  - Small things they do while they wait (idle-gestures.js), only when whoever poses the body says that they stand still.
// Breath and look are put on the pose of this frame; a pose that is held still is not turned twice.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {applyCharacterSurfaceStyle} from '../character-style.js';
import {NpcToonBands} from '../npc-look.js';
import {GESTURES,createGestures} from './idle-gestures.js';
import {REST_NEAR} from './face-sheet.js';
import {mouthPlan,phrasePlan} from './speech-line.js';
import {aimFace,createEyes} from './eye-line.js';
import sheets from './data/eyelids.json' with {type:'json'};

// Seconds and metres; angles in radians. wait: between two blinks, spread added at random; twice: how often a second one follows at once.
export const BLINK=Object.freeze({close:.07,shut:.04,open:.12,wait:2.3,spread:3.8,twice:.15,again:.13,settle:.32,near:18});
export const BREATH=Object.freeze({rate:.26,fast:.62,chest:.011,chestFast:.024,shoulder:.017,shoulderFast:.034,run:2.6,rise:4.5,fall:9,near:16});
export const GLANCE=Object.freeze({wait:5.5,spread:8,hold:1.3,holdSpread:2.2,yaw:.26,pitch:.07,ease:4.2,neck:.55,blink:.7});
// Looking at somebody. yaw, up, down: how far the face turns from where the body looks; back: behind this it stays over the shoulder it went to;
// neck: its share of the turn; nod/spine1/spine2/neckDownMax: downward gaze is shared across upper back, neck (capped so the head never juts forward off the shoulders), and head.
export const WATCH=Object.freeze({yaw:1.05,up:.52,down:.66,back:2.5,neck:.45,nod:.35,nodStart:.18,spine1:.25,spine2:.30,neckDownMax:.10,ease:5.2,mix:3.6,rate:4.2,start:16});

// A mouth that speaks (face-sheet.js vowels): seconds a vowel stands (from, spread) and the lips meet (rest), and how often they do.
export const SPEECH=Object.freeze({vowel:.085,spread:.07,rest:.055,meet:.34});

// Speaking for so many seconds: vowels one after another with the lips meeting between them, on a sheet that has a mouth (face-sheet.js say, vowels). One a body.
export function createSpeech(random=Math.random){
 let left=0,syllable=0,vowel=-1,plan=null,spent=0,step=-1;
 return {
  // A phrase of the line has just begun (1), or the last word of a question (2): read once a frame by the brows.
  beat:0,
  get on(){return left>0;},get left(){return left;},
  // Word by word (speech-line.js phrasePlan): everybody but Elena.
  get phrased(){return plan?.phrased===true;},
  // text: the line itself; its own vowels then (speech-line.js), else any.
  start(seconds,sheet,text=null){const was=left>0;plan=text?(sheet?.phrased?phrasePlan:mouthPlan)(text,seconds):null;spent=0;step=-1;this.beat=0;left=Math.max(0,seconds);if(!left&&was){vowel=-1;sheet?.say?.(null);}},
  step(seconds,sheet){
   if(left<=0)return;left-=seconds;const of=sheet?.vowels;if(!of?.length)return;
   if(left<=0){vowel=-1;sheet.say(null);return;}
   if(plan){
    spent+=seconds;let now=step;while(now<plan.ends.length-1&&(now<0||spent>=plan.ends[now]))now++;if(now===step)return;
    for(let i=step+1;i<=now;i++)if(plan.starts[i])this.beat=1;if(plan.asks&&now>=plan.ends.length-3&&step<plan.ends.length-3)this.beat=2;
    step=now;const mouth=plan.mouths[now];if(plan.phrased){sheet.say(sheet.shape(mouth));return;}sheet.say(mouth&&(of.includes(mouth)?mouth:of[0]));return;
   }
   if((syllable-=seconds)>0)return;
   if(vowel>=0&&random()<SPEECH.meet){vowel=-1;syllable=SPEECH.rest;sheet.say(null);return;}
   let next=Math.min(of.length-1,Math.floor(random()*of.length));if(next===vowel)next=(next+1)%of.length;vowel=next;syllable=SPEECH.vowel+random()*SPEECH.spread;sheet.say(of[next]);
  },
  reset(){left=0;vowel=-1;plan=null;step=-1;this.beat=0;},
 };
}

// How far shut (0..1) at `t` seconds into a blink.
export function lidAt(t,b=BLINK){if(t<0)return 0;if(t<b.close)return t/b.close;t-=b.close;if(t<b.shut)return 1;t-=b.shut;return t<b.open?1-t/b.open:0;}
// Which painted stage that is; -1: open, nothing drawn.
export const lidStage=(shut,frames=3)=>shut<.18?-1:Math.min(frames-1,shut<.53?0:shut<.86?1:2);

// A sheet: the face's own triangles round each eye. The atlas has the stages across and the eyes down.
export function lidData({frames,eyes}){
 const data=new VertexData(),positions=[],normals=[],uvs=[],indices=[];
 eyes.forEach((eye,e)=>{const first=positions.length/3;positions.push(...eye.p);normals.push(...eye.n);for(let i=0;i<eye.u.length;i+=2)uvs.push(eye.u[i]/frames,(e+eye.u[i+1])/eyes.length);for(const i of eye.i)indices.push(first+i);});
 Object.assign(data,{positions,normals,uvs,indices});return data;
}

// skin: the drawn mesh whose look the lids share. Gives null for a body without painted lids.
export function createLids({scene,nodes,skin,id,url}){
 const sheet=sheets[id],head=nodes.find(node=>/(^|:)Head$/.test(node.name));if(!sheet||!head||!url)return null;
 const mesh=new Mesh(id+' / lids',scene);lidData(sheet).applyToMesh(mesh);mesh.parent=head;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
 const paint=new PBRMaterial(id+' / lids-painted-unlit',scene),texture=new Texture(url,scene,{invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE});
 texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;texture.uOffset=0;
 paint.albedoTexture=texture;paint.useAlphaFromAlbedoTexture=true;paint.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHABLEND;paint.unlit=true;paint.disableLighting=true;paint.metallic=0;paint.roughness=1;
 paint.backFaceCulling=false;paint.disableDepthWrite=true;paint.zOffset=-2;paint.zOffsetUnits=-2;
 if(skin?.material){paint.albedoColor=skin.material.albedoColor.clone();paint.imageProcessingConfiguration=skin.material.imageProcessingConfiguration;}
 mesh.material=paint;applyCharacterSurfaceStyle({meshes:[mesh]},'npc');new NpcToonBands(paint);
 mesh.metadata={...mesh.metadata,characterStyleGroup:'npc',npcLook:skin?.metadata?.npcLook,npcCharacterStyle:skin?.metadata?.npcCharacterStyle};
 mesh.isVisible=false;let stage=-1;
 return {id,mesh,paint,get stage(){return stage;},
  show(shut){const next=lidStage(shut,sheet.frames);if(next===stage)return;stage=next;mesh.isVisible=stage>=0;if(stage>=0)texture.uOffset=stage/sheet.frames;},
  ready:()=>paint.forceCompilationAsync(mesh),
  dispose(){mesh.dispose(false,false);texture.dispose();paint.dispose();}};
}

const spot=new Vector3(),side=new Vector3(),up=new Vector3(),ahead=new Vector3(),FORWARD=new Vector3(0,0,1),inverse=new Quaternion(),turn=new Quaternion(),mix=new Quaternion(),turnOf=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Seconds that the face of somebody who has just spoken (manner) stays on it.
export const MANNER_HOLD=1.2;
// And that of a line with an expression of its own: long enough to read it to the end.
export const MOOD_HOLD=6;
const LENS=Math.tan(.4);
/** Seconds between two things somebody does of their own while they are talked with. */
export const TALK_GAP=25;
// The brows with a phrase: how often, seconds, how fast they go up; nod: radians the head goes with it. The eyes before the head: from so many radians on, for so many seconds.
export const ACCENT=Object.freeze({often:.55,hold:.42,asks:.8,blend:.13,nod:.045});
// The small nod with which a phrase begins (not Elena's), where the brows bring none: radians.
export const BOW=.035;
export const LEAD=Object.freeze({least:.07,seconds:.34});
const nodding=x=>x<=0?0:4*x*(1-x);   // 1 falling to 0: out and back
// id: whose own gestures (idle-gestures.js); the lids know it. manner: the expression (face-sheet.js) he has while he speaks when nobody has asked him for one; null: none.
// eyes: where they are and which way the face looks, read off this very model (eye-line.js readEyes); none: from the table by id.
export function createLiving({scene,nodes,root,eyes:place=null,lids=null,id=lids?.id,random=Math.random,manner=null}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),line=[];
 const joint=name=>{const node=named.get(name);if(!node)return null;node.rotationQuaternion??=node.rotation.toQuaternion();return {node,base:new Quaternion(),wrote:new Quaternion(),set:false};};
 const sees=createEyes(nodes,id,place),seat=new Vector3(),aimed={yaw:0,nod:0},aims={eye:seat,way:null,head:null,neck:null,to:null,yawShare:WATCH.neck,nodShare:WATCH.nod};
 const front=named.get('headfront')??null,spine1=joint('Spine1'),chest=joint('Spine2'),neck=joint('Neck'),head=joint('Head'),left=joint('LeftShoulder'),right=joint('RightShoulder'),worn=[spine1,chest,left,right,neck,head].filter(Boolean);
 for(let node=head?.node;node?.computeWorldMatrix;node=node.parent)line.unshift(node);
 const beyond=[]; // what the gestures' own walk leaves out (idle-gestures.js trunk): the head
 let clock=random()*6.28,wind=0,blinkAt=1+random()*3,blinking=-1,more=0,held=0,wanted=0,glance=null,rest=2+random()*GLANCE.wait,yaw=0,pitch=0,free=true,still=false,talks=false,alone=99,was=null,seated=false,tilted=0,carried=false,breathing=1,seen=false;const last=new Vector3(),gestures=createGestures({nodes,root,id,random});
 // mark: where somebody is; follow 0..1: how much of the face is theirs; faceYaw, facePitch: where it looks now, from the way the body faces (pitch: down).
 const mark=new Vector3(),faced=new Vector3();const speech=createSpeech(random);let asked=null,way=manner,hold=MANNER_HOLD,after=0,marked=false,follow=0,faceYaw=0,facePitch=0,share=WATCH.neck,reach=WATCH.yaw,swing=0,swung=0;
 const shown=new Set();if(gestures)for(const node of line)if(!gestures.trunk.includes(node))beyond.push(node);
 // Whoever has somebody to look at does not look at the gloves.
 if(gestures)gestures.barred=name=>talks&&(speech.on||alone<TALK_GAP||shown.has(name))||marked&&(GESTURES[id]?.[name]?.head[1]??0)>.12;
 // Where the face looks as the pose has it: as it is known of this head (eye-line.js), the rig's own marker in front of the face, else straight out of the head.
 function facing(out){if(sees?.known)return sees.way(out);if(front?.parent===head.node)out.copyFrom(front.position).normalize();else out.copyFromFloats(0,0,1);out.rotateByQuaternionToRef(head.node.absoluteRotationQuaternion,out);return out;}
 function follows(seconds){
  const to=marked&&head&&held<.5?1:0;follow+=(to-follow)*(1-Math.exp(-seconds*WATCH.mix));if(!to&&follow<.004)follow=0;else if(to&&follow>.996)follow=1;
 }
 const undo=o=>{if(o.set&&o.node.rotationQuaternion.equals(o.wrote))o.node.rotationQuaternion.copyFrom(o.base);o.set=false;};
 // turned about an axis of the world, on top of the pose
 function lean(o,axis,angle){
  if(!o||!angle)return;const {node}=o;if(!o.set){o.base.copyFrom(node.rotationQuaternion);o.set=true;}
  node.parent.computeWorldMatrix();Quaternion.RotationAxisToRef(axis,angle,turn);Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,inverse);
  node.computeWorldMatrix();turn.multiplyToRef(node.absoluteRotationQuaternion,mix);inverse.multiplyToRef(mix,node.rotationQuaternion);node.rotationQuaternion.normalize();o.wrote.copyFrom(node.rotationQuaternion);node.markAsDirty();node.computeWorldMatrix();
 }
 const blink=()=>{if(blinking<0)blinking=0;};
 function eyes(seconds){
  held+=(wanted-held)*(1-Math.exp(-seconds/BLINK.settle*2.2));if(Math.abs(wanted-held)<.01)held=wanted;
  let shut=Math.max(held,gestures?.lids??0);
  if(blinking>=0){blinking+=seconds;shut=Math.max(shut,lidAt(blinking));if(blinking>=BLINK.close+BLINK.shut+BLINK.open){blinking=-1;if(more>0){more--;blinkAt=BLINK.again;}else{blinkAt=BLINK.wait+random()*BLINK.spread;more=random()<BLINK.twice?1:0;}}}
  else if((blinkAt-=seconds)<=0&&wanted<.9)blink();
  lids?.show(shut);
 }
 // The brows with the words: up for a moment where a phrase begins, now and then, and for a question; and the eyes a little before the head on a look aside. Only on a sheet that has such eyes.
 let raised=0,lead=0,said='',led=false,deepest=ACCENT.nod;const bow=()=>{if(tilted<.02){tilted=1;deepest=BOW;}};const eyesOf=()=>lids?.looks??null;
 function brows(seconds){
  const has=eyesOf(),beat=speech.beat;speech.beat=0;if(beat&&speech.phrased)bow();if(!has)return;
  if(raised>0)raised-=seconds;else if(beat&&has.raise&&(beat===2||random()<ACCENT.often)){raised=beat===2?ACCENT.asks:ACCENT.hold;if(tilted<.02)tilted=1;if(tilted===1)deepest=ACCENT.nod;}
  if(lead>0)lead-=seconds;const now=lead>0?said:raised>0?'raise':null;lids.glance(now,{blend:lead>0||now===null&&said?.05:ACCENT.blend});if(lead<=0)said='';
 }
 // Which way the eyes go first: the face's own left is +.
 function leads(turned){const has=eyesOf();if(!has||Math.abs(turned)<LEAD.least)return;const way=turned>0?'left':'right';if(!has[way])return;said=way;lead=LEAD.seconds;}
 // Never the same mouth twice running; between two words the lips meet.
 function look(seconds,pace){
  if(!free||held>.5||pace>.4&&!seated||gestures?.busy||marked){glance=null;rest=Math.max(rest,1.5);}
  else if(glance){if((glance.left-=seconds)<=0){glance=null;rest=GLANCE.wait+random()*GLANCE.spread;if(random()<GLANCE.blink)blink();}}
  else if((rest-=seconds)<=0){glance={yaw:(random()<.5?-1:1)*GLANCE.yaw*(.45+.55*random()),pitch:GLANCE.pitch*(random()*1.6-.6),left:GLANCE.hold+random()*GLANCE.holdSpread};leads(glance.yaw-yaw);if(random()<GLANCE.blink)blink();}
  const k=1-Math.exp(-seconds*GLANCE.ease);yaw+=((glance?.yaw??0)-yaw)*k;pitch+=((glance?.pitch??0)-pitch)*k;if(!glance&&Math.abs(yaw)<2e-4&&Math.abs(pitch)<2e-4)yaw=pitch=0;
 }
 function update(seconds){
  if(!(seconds>=0))return;lids?.step?.(seconds);   // 0: no time has gone by, but the pose may be a new one (the world stands still under an open menu)
  // A pose on its way from another one has the last frame's life in it: that stays there, and is not put on it once more.
  if(carried){for(const o of worn)o.set=false;gestures?.forget();}else{for(const o of worn)undo(o);gestures?.undo();}
  if(!root.isEnabled()){gestures?.update(0,false,true);return;}seconds=Math.min(seconds,.1);
  // Who sits on something that moves does not walk: until 2026-12-26 the coachman on his rolling wagon never looked aside, and breathed as somebody does who strides along.
  const at=root.getAbsolutePosition(),eye=scene.activeCamera?.globalPosition,far=eye?Vector3.Distance(eye,at):0,pace=!seated&&seen&&seconds>0?Vector3.Distance(last,at)/seconds:0;if(seconds>0||!seen)last.copyFrom(at);seen=true;
  // out of breath after running, not after being put somewhere else
  if(pace<20)wind+=(pace>BREATH.run?(1-wind)*(1-Math.exp(-seconds/BREATH.rise)):-wind*(1-Math.exp(-seconds/BREATH.fall)));
  if(carried){yaw=pitch=0;glance=null;}follows(seconds);
  gestures?.update(seconds,still&&far<BREATH.near&&pace<.05&&held<.5,carried);carried=false;
  if(gestures){const act=gestures.state.act;if(act&&act!==was)shown.add(act);was=act;alone=act?0:alone+seconds;}
  // how near a face is in the picture: a long lens brings it as near as a step does
  if(lids?.near)lids.near(far*Math.min(1,Math.tan((scene.activeCamera?.fov??.8)/2)/LENS)<REST_NEAR);
  if(way){after=speech.on?hold:Math.max(0,after-seconds);if(!asked)lids?.set?.(after>0?way:'neutral');if(!(after>0)){way=manner;hold=MANNER_HOLD;}}
  if(far<BLINK.near){eyes(seconds);speech.step(seconds,lids);brows(seconds);tilted+=-tilted*(1-Math.exp(-seconds*4.5));}else{lids?.show(held);if(speech.on)speech.step(speech.left,lids);}
  look(seconds,pace);clock+=seconds*6.2832*(BREATH.rate+(BREATH.fast-BREATH.rate)*wind);
  if(far>BREATH.near||!chest||!line.length)return;
  const standing=1-Math.min(1,pace/1.2)*.6,wave=Math.sin(clock)+.18*Math.sin(clock*2+.6),b=breathing*standing,deep=(BREATH.chest+(BREATH.chestFast-BREATH.chest)*wind)*b*wave,lift=(BREATH.shoulder+(BREATH.shoulderFast-BREATH.shoulder)*wind)*b*wave;
  const own=1-follow,aside=yaw+(gestures?.yaw??0)*own,nod=pitch+(gestures?.pitch??0)*own+deepest*nodding(tilted),tilt=gestures?.tilt??0;
  if(!b&&!aside&&!nod&&!tilt&&!follow)return;
  // the pose is newer than what the last frame left there
  const walked=gestures?.built===true;if(!walked)line[0].computeWorldMatrix(true);for(let i=walked?0:1,way=walked?beyond:line;i<way.length;i++){way[i].markAsDirty();way[i].computeWorldMatrix();}
  root.getDirectionToRef(FORWARD,ahead);ahead.normalize();Vector3.CrossToRef(Vector3.UpReadOnly,ahead,side);side.normalize();up.copyFrom(Vector3.UpReadOnly);
  lean(chest,side,-deep);neck&&lean(neck,side,deep*.8);
  if(lift){left?.node.markAsDirty();right?.node.markAsDirty();lean(left,ahead,lift);lean(right,ahead,-lift);}
  if(aside||nod||tilt){lean(neck,up,aside*GLANCE.neck);if(tilt)lean(neck,ahead,tilt*.5);lean(head,up,aside*(1-GLANCE.neck));if(tilt)lean(head,ahead,tilt*.5);if(nod)lean(head,spot.copyFrom(side),nod);}
  if(follow)attend(seconds);
 }
 // The face turned to the mark: from where this very pose has it, so what the clip does with the head is taken out as far as it is held.
 function attend(seconds){
  neck?.node.markAsDirty();neck?.node.computeWorldMatrix();head.node.markAsDirty();head.node.computeWorldMatrix();
  const body=Math.atan2(ahead.x,ahead.z),at=head.node.getAbsolutePosition(),now=facing(faced),nowYaw=turnOf(Math.atan2(now.x,now.z)-body),nowPitch=-Math.asin(Math.max(-1,Math.min(1,now.y)));
  if(marked){
   // eye to eye: from her own eyes, wherever they are by then
   if(sees)sees.at(seat);else seat.copyFrom(at);aims.way=now;aims.head=at;aims.neck=neck?.node.getAbsolutePosition()??null;aims.to=mark;aims.yawShare=neck?share:0;aims.nodShare=neck?WATCH.nod:0;aimFace(aimed,aims);
   const rel=turnOf(aimed.yaw-body);
   // Straight behind him there is no nearer side: the shoulder he looks over already.
   const want=Math.abs(rel)>WATCH.back?(faceYaw<0?-1:1)*reach:Math.max(-reach,Math.min(reach,rel)),down=Math.max(-WATCH.up,Math.min(WATCH.down,aimed.nod));
   if(follow<.02){faceYaw=nowYaw;facePitch=nowPitch;}
   // the eyes are there before the face is
   if(Math.abs(want-faceYaw)>.2){if(!led){led=true;leads(want-faceYaw);}}else if(Math.abs(want-faceYaw)<.06)led=false;
   // a turn gathers speed before it has it (the coachman's began with ten degrees in one frame, 2026-12-26)
   const gap=want-faceYaw;if(Math.abs(gap)<.03||Math.sign(gap)!==swung){swing=0;swung=Math.sign(gap);}swing=Math.min(WATCH.rate,swing+WATCH.start*seconds);
   const k=1-Math.exp(-seconds*WATCH.ease),most=WATCH.rate*seconds,far=swing*seconds;faceYaw+=Math.max(-far,Math.min(far,gap*k));facePitch+=Math.max(-most,Math.min(most,(down-facePitch)*k));
  }
  const aside=neck?share:0,nodded=neck?WATCH.nod:0,turnBy=(faceYaw-nowYaw)*follow,nodBy=(facePitch-nowPitch+(speech.phrased?deepest*nodding(tilted):0))*follow;
  // Distribute real downward bows (> ~10 deg) across upper back (Spine1/Spine2), capped neck, and head so the neck never cranes forward off the shoulders while preserving tiny eye-level glances bit-for-bit.
  let nPitch=nodBy*nodded,hPitch=nodBy*(1-nodded);
  if(nodBy>WATCH.nodStart&&(spine1||chest)){
   const blend=Math.min(1,(nodBy-WATCH.nodStart)/.16),fwdAlign=Math.max(.25,Math.cos(faceYaw));
   const s1=spine1?nodBy*WATCH.spine1*fwdAlign*blend:0,s2=chest?nodBy*WATCH.spine2*fwdAlign*blend:0;
   if(s1){lean(spine1,side,s1);chest?.node.markAsDirty();}
   if(s2){lean(chest,side,s2);}
   if(s1||s2){left?.node.markAsDirty();right?.node.markAsDirty();neck?.node.markAsDirty();head.node.markAsDirty();}
   const rem=Math.max(0,nodBy-s1-s2),baseN=rem*nodded,capN=Math.min(rem*.26,WATCH.neckDownMax);
   nPitch=neck?baseN+(capN-baseN)*blend:0;
   hPitch=rem-nPitch;
  }
  // the nod about the axis of the way he faces by then
  lean(neck,up,turnBy*aside);neck&&head.node.markAsDirty();lean(head,up,turnBy*(1-aside));const heading=body+nowYaw+turnBy;spot.copyFromFloats(Math.cos(heading),0,-Math.sin(heading));lean(neck,spot,nPitch);neck&&head.node.markAsDirty();lean(head,spot,hPitch);
 }
 let observer=scene.onBeforeRenderObservable?.add(()=>update((scene.getEngine?.().getDeltaTime?.()??16)/1000));
 return {lids,update,blink,
  // An expression (face-sheet.js FACES), over `blend` seconds; vowel: the mouth alone, for speaking. A body with painted lids only keeps its face.
  face(name='neutral',o){asked=name==='neutral'?null:name;if(asked||!way)lids?.set?.(name,o);},say(vowel=null,o){lids?.say?.(vowel,o);},
  // Speaks for so many seconds; 0: is silent. Without a mouth of its own only `speaking` says so. mood: the expression of this line (chapter1.js); it stays while
  // the words are read, until the next line or MOOD_HOLD. null: as always (manner).
  speak(seconds=0,mood=null,text=null){
   if(seconds>0||mood){const next=mood??manner;if(way&&!next&&!asked)lids?.set?.('neutral');way=next;hold=mood?MOOD_HOLD:MANNER_HOLD;after=way?hold:0;}
   speech.start(seconds,lids,text);
  },get speaking(){return speech.on;},
  // eyes: 0 open … 1 shut, held until told otherwise (asleep, praying, gone)
  // The nod alone, for a body whose mouth is another's work (hero-blink.js).
  bow,
  shut(amount=0){wanted=Math.max(0,Math.min(1,amount));if(!seen)held=wanted;},
  // free: may look about as it likes; breath: 0..1. still: stands and waits, nothing is asked of it (said anew every time, or it is not so);
  // blend: the pose is on its way from another one. talk: somebody speaks with them. What they do of their own goes on then (user 2026-12-26: "대화 중 이런 행동 나오는건 좋다고 봄. 반복적으로
  // 계속 나오지만 않으면 됨"), but each thing once in a conversation, TALK_GAP seconds after the last one, and never begun while they speak themselves.
  set({look:may=free,breath=breathing,still:waits=false,talk=false,seated:sits=false,blend=false}={}){seated=sits;free=may;breathing=breath;still=waits;if(talk&&!talks)shown.clear();talks=talk;carried=blend;},
  // Whoever draws this body late in the frame calls update() itself, after the pose: by its own observer it came before that, and everything
  // but the blinks was written over (chapter 2 until 2026-12-23: no breath, no gesture, no glance was ever seen in the game).
  lead(){if(observer)scene.onBeforeRenderObservable.remove(observer);observer=null;},
  // Somebody to look at, as a point in the world (their eyes); null: nobody any more. Said anew every frame while it holds. neck: its share of the turn aside; further: how far
  // his shoulders are turned already, so much further can he look (wagon-reins.js face).
  watch(at,neck=WATCH.neck,further=0){reach=WATCH.yaw+further;if(marked&&!at&&Math.abs(faceYaw)>.2)leads(-faceYaw);if(marked!==!!at)led=false;marked=!!at;share=neck;if(at)mark.copyFromFloats(at.x,at.y,at.z);},
  gestures,eyes:sees,
  get state(){return {held,wanted,blinking,wind,yaw,pitch,stage:lids?.stage??-1,marked,follow,faceYaw,facePitch};},
  // The pose as it was under all this: for a body whose own pose is put on in layers (hero-life.js).
  undo(){for(const o of worn)undo(o);gestures?.undo();},
  rest(){for(const o of worn)undo(o);gestures?.undo();gestures?.reset();lids?.show(0);lids?.rest?.();speech.reset();raised=lead=tilted=0;said='';asked=null;way=manner;after=0;blinking=-1;yaw=pitch=0;glance=null;wind=0;held=wanted;seen=false;marked=false;follow=faceYaw=facePitch=0;},
  dispose(){if(observer)scene.onBeforeRenderObservable.remove(observer);lids?.dispose();}};
}
