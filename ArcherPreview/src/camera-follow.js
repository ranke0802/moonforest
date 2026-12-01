import { Vector3 } from '@babylonjs/core';
import {playerDimensions} from './player-dimensions.js';
const chinOffset=new Vector3(0,-.03,-.025);
export const STABLE_PLAYER_FOCUS_HEIGHT=1.5;
export function playerHeadTarget(actor,head){
  if(head){head.computeWorldMatrix(true);return Vector3.TransformCoordinates(Vector3.Zero(),head.getWorldMatrix());}
  return actor.position.add(new Vector3(0,playerDimensions(actor).headHeight,0));
}
export function playerChinTarget(actor,head){
  // The reviewed V6 rig's Head joint is above the visible chin. Offset in the
  // bone's local space so terrain height, scale and turning are all respected.
  if(head){head.computeWorldMatrix(true);return Vector3.TransformCoordinates(chinOffset,head.getWorldMatrix());}
  return actor.position.add(new Vector3(0,playerDimensions(actor).chinHeight,0));
}

// The player actor is the ground/world anchor. Jump, roll and running bob are
// authored below it in the rig, so a fixed world-height focus excludes them.
export class CameraFollow {
  constructor({storage,key='moonforest-camera-motion-follow-v1'}={}){
    this.storage=storage;this.key=key;this.settings={followMotion:false};this.center=new Vector3();
    try{const saved=JSON.parse(storage?.getItem(key)??'null');if(typeof saved?.followMotion==='boolean')this.settings.followMotion=saved.followMotion;}catch{/* Use the stable default when storage is unavailable. */}
  }
  update({followMotion}){
    if(typeof followMotion!=='boolean')throw new TypeError('Invalid camera motion follow');
    this.settings.followMotion=followMotion;
    try{this.storage?.setItem(this.key,JSON.stringify(this.settings));}catch{/* Session preference still applies. */}
  }
  focus(actor,head,enemyPosition=null,radius=Infinity,mounted=false){
    this.stableFocusHeight=playerDimensions(actor).stableFocusHeight;
    if(this.settings.followMotion)return combatFocus(playerHeadTarget(actor,head),enemyPosition,radius);
    this.center.copyFrom(actor.position);this.center.y+=this.stableFocusHeight;
    if(mounted&&head&&radius<8.5){
      const weight=Math.min(1,(8.5-radius)/5);
      head.computeWorldMatrix(true);
      Vector3.LerpToRef(this.center,head.absolutePosition,weight*weight*(3-2*weight),this.center);
    }
    return this.center;
  }
  snapshot(){return {...this.settings,stableFocusHeight:this.stableFocusHeight??STABLE_PLAYER_FOCUS_HEIGHT};}
}

export function setupCameraFollowControls(follow,{doc=document,onChange=()=>{}}={}){
  const input=doc.getElementById('camera-follow-motion'),status=doc.getElementById('camera-follow-status');
  const sync=()=>{input.checked=follow.settings.followMotion;status.textContent=input.checked?'캐릭터의 머리와 모션을 따라갑니다.':'머리 높이를 기준으로 고정하고 모션 흔들림을 제외합니다.';};
  input.addEventListener('change',()=>{follow.update({followMotion:input.checked});sync();onChange();});sync();return {sync};
}

export function combatFocus(center,enemyPosition,radius=Infinity){
  if(!enemyPosition)return center;
  const head=enemyPosition.add(new Vector3(0,1.1,0));
  const weight=Math.max(0,Math.min(1,(radius-5)/5));
  const focus=Vector3.Lerp(center,head,Math.min(.35,2/Math.max(.001,Vector3.Distance(center,head)))*weight);
  if(Number.isFinite(radius))focus.y=center.y;
  return focus;
}

export function followTarget(camera, target, dt) {
  // Rebuilding angles from the previous view position here cancels wheel/drag
  // input whenever the actor or pan target moves in the same render frame.
  camera.setTarget(Vector3.Lerp(camera.target, target, 1 - Math.exp(-10 * dt)), false, false, true);
}
