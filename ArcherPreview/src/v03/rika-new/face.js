// Her face in the game: the film of her own expressions over the face she has (face-sheet.js, made by scripts/cast-rig/rika-new/faces.py out of her own paint) and the living body that Elena,
// Joachim and the villagers have (living-face.js): she blinks, breathes, looks at whom she talks with (the eyes first), lifts her brows with a word, and speaks with the mouth of the line itself.
// At rest nothing of the film is drawn, not one point of her face is another's.
//  - wearFace(): once for a body, behind the loading picture: its programs are built before it resolves. A picture that does not come leaves the face as painted, with breath and looks.
//    living.battle: what a fight does to it (page/src/battle-face.js), where the film has those drawings: a frown while the guard is up, a shout in a cut, her teeth when she is hit; or null. along: what lies on
//    her jaw and goes down with it as she shouts (its line).
//  - heroFace(): the same face as hero-blink.js has it for the old Rika, for the places that drive her lids and her mouth (story.js, party/party-fencer.js).
// Lifetime: with the living body: record.living.dispose() lets sheet, picture and material go.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {REST_NEAR,createFaceSheet} from '../face-sheet.js';
import {createLiving} from '../living-face.js';
import {readEyes} from '../eye-line.js';
import {createBattleFace} from './page/src/battle-face.js';
import {unpackFace} from './page/src/rika-face.js';
import {dataUrl,has,text} from './files.js';

// Milliseconds nobody waits longer for the picture of a face (cast-life.js SHEET_WAIT).
export const FACE_WAIT=2500;
const ID='rika-new',THOUGHT=/^\s*[(（]/,ink=mesh=>mesh.metadata?.moonforestOutline===true;
// The eyes are there before the head is. Whoever turns her head (the old body's gaze, a scene, a talk) turns it for the new one with the pose, and her painted eyes would stand still in it: while a turn
// begins they go ahead, once, and come back to the middle as the head arrives. from: radians a second of a turn worth looking ahead for; most: faster than that is a blow or a roll, no look; hold: seconds
// at most; rest: seconds until the next one.
export const EYES_FIRST=Object.freeze({from:.55,most:5,hold:.32,rest:.55,ease:16});
const FORWARD=new Vector3(0,0,1),ahead=new Vector3(),way=new Vector3(),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function eyesFirst({sheet,eyes,root,scene,near=REST_NEAR}){
 if(!sheet?.looks||!eyes?.known)return ()=>null;
 const glance=sheet.glance;let look=null,last=null,speed=0,left=0,rest=0;
 // what the living face asks of the sheet itself (a word that lifts the brows, a look of its own) comes first
 sheet.glance=(name=null,how)=>glance.call(sheet,name??look,how);
 return dt=>{
  if(!(dt>0))return look;eyes.way(way);root.getDirectionToRef(FORWARD,ahead);const yaw=wrap(Math.atan2(way.x,way.z)-Math.atan2(ahead.x,ahead.z));
  const v=last===null?0:wrap(yaw-last)/dt;last=yaw;speed+=(Math.max(-9,Math.min(9,v))-speed)*(1-Math.exp(-dt*EYES_FIRST.ease));const fast=Math.abs(speed);
  if(left>0){left-=dt;if(left<=0||fast<EYES_FIRST.from*.4||fast>EYES_FIRST.most){left=0;look=null;rest=EYES_FIRST.rest;}return look;}
  rest-=dt;if(rest>0||fast<EYES_FIRST.from||fast>EYES_FIRST.most)return look;
  const camera=scene.activeCamera?.globalPosition;if(camera&&Vector3.Distance(camera,root.getAbsolutePosition())*Math.min(1,Math.tan((scene.activeCamera.fov??.8)/2)/.4228)>near)return look;
  look=speed>0?'left':'right';left=EYES_FIRST.hold;return look;
 };
}
// record: of cast-direct.js (encounter.asset, living); root: the node she stands on. Gives the living body; it takes the place of the plain one the record had.
export async function wearFace({scene,record,root,along=[],wait=FACE_WAIT}){
 const asset=record.encounter.asset,nodes=asset.transformNodes,skin=asset.meshes.find(mesh=>mesh.skeleton&&mesh.getTotalVertices?.()>0&&!ink(mesh)&&/-head\b/.test(mesh.material?.name??''));let sheet=null,data=null;
 if(skin&&has('faces.json')&&has('faces.ktx2'))try{
  data=unpackFace(JSON.parse(text('faces.json')));sheet=createFaceSheet({scene,nodes,skin,id:ID,url:dataUrl('faces.ktx2'),data,cut:true});
  if(sheet){let timer=0;await Promise.race([sheet.ready().catch(error=>console.warn('[MoonForest 0.4] new Rika’s face',error)),new Promise(done=>{timer=setTimeout(done,wait);})]);clearTimeout(timer);}
 }catch(error){console.warn('[MoonForest 0.4] new Rika’s face',error);sheet?.dispose();sheet=null;}
 if(scene.isDisposed||root.isDisposed()){sheet?.dispose();return null;}
 const plain=record.living,living=createLiving({scene,nodes,root,lids:sheet,id:ID,eyes:data?.eye?{eye:data.eye,ahead:data.ahead}:data?readEyes(data,skin):null});living.lead();plain?.dispose();record.living=living;
 const lead=eyesFirst({sheet,eyes:living.eyes,root,scene}),update=living.update;living.update=dt=>{lead(dt);update(dt);};
 living.battle=sheet&&data?.cells?.eyes?.focus?createBattleFace({living,sheet,skin,data,along}):null;living.eyePoint=data?.eye??null;/* between her eyes, as her head's joint has it (stage.js small()) */return living;
}
// living(): the face of the body that is worn now, or null.
export function heroFace(living){
 let shut=0;const close=amount=>{if(amount===shut)return;shut=amount;living()?.shut(amount);};
 return {
  get sheet(){return living()?.lids??null;},get stage(){return living()?.lids?.stage??-1;},get skin(){return null;},
  // The body moves its face itself, frame by frame. Asked for here: eyes shut while she sleeps, lowered over what her hands do.
  update(_dt,on,asleep=false,low=0){close(asleep?1:on?low:0);},
  // mood: an expression for this line (face-sheet.js FACES). What stands in brackets is thought, not said: the lips stay shut, the face goes with it.
  speak(seconds=0,words=null,mood=null){living()?.speak(THOUGHT.test(words??'')?0:seconds,mood,words);},get speaking(){return living()?.speaking===true;},
  face(name='neutral',how){living()?.face(name,how);},
  // The feelings of her own lines in this chapter (moods.js), once.
  moods(dialogues){return import('./moods.js').then(m=>m.giveMoods(dialogues)).catch(error=>{console.warn('[MoonForest 0.4] new Rika’s moods',error);return 0;});},
  dispose(){close(0);if(living()?.speaking)living().speak(0);},
 };
}
