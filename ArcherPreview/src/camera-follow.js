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

// On by default since 2026-12-29 (user: her face in the very middle and nothing below the shoulders is a stuffy picture; as with Elena the upper body is to be
// seen). What was saved before then says nothing about it: the box was only ever off because that was the default.
const VIEW=2;
// Camera distances (metres) between which "upper body when zoomed in" takes over: untouched at the first (every distance one fights at), whole at the second.
export const UPPER_BODY=Object.freeze({from:5.5,full:2.5});
const near=(radius,from,full)=>{const t=Math.max(0,Math.min(1,(from-radius)/(from-full)));return t*t*(3-2*t);};

// The player actor is the ground/world anchor. Jump, roll and running bob are
// authored below it in the rig, so a fixed world-height focus excludes them.
export class CameraFollow {
  constructor({storage,key='moonforest-camera-motion-follow-v1'}={}){
    this.storage=storage;this.key=key;this.settings={followMotion:false,zoomUpperBody:true,backpedal:true};this.center=new Vector3();
    try{const saved=JSON.parse(storage?.getItem(key)??'null');for(const name of Object.keys(this.settings))if(typeof saved?.[name]==='boolean'&&(name!=='zoomUpperBody'||saved.view===VIEW))this.settings[name]=saved[name];}catch{/* Use the stable default when storage is unavailable. */}
  }
  update(patch){
    for(const [name,value] of Object.entries(patch))if(!(name in this.settings)||typeof value!=='boolean')throw new TypeError('Invalid camera motion follow');
    Object.assign(this.settings,patch);
    try{this.storage?.setItem(this.key,JSON.stringify({...this.settings,view:VIEW}));}catch{/* Session preference still applies. */}
  }
  focus(actor,head,enemyPosition=null,radius=Infinity,mounted=false){
    const size=playerDimensions(actor);this.stableFocusHeight=size.stableFocusHeight;
    // The closer the view, the more it looks at the chest instead of the head (user 2026-12-23, an option): from a distance nothing changes.
    // close: how far (0..1); the lower-half framing (camera-framing.js) gives way by the same share, or she would stand at the foot of a near picture.
    const close=this.close=this.settings.zoomUpperBody?near(radius,UPPER_BODY.from,UPPER_BODY.full):0,lower=(size.stableFocusHeight-(size.upperBodyHeight??size.stableFocusHeight))*close;this.lowered=lower;
    if(this.settings.followMotion){const focus=combatFocus(playerHeadTarget(actor,head),enemyPosition,radius);focus.y-=lower;return focus;}
    this.center.copyFrom(actor.position);this.center.y+=this.stableFocusHeight;
    if(mounted&&head&&radius<8.5){
      const weight=Math.min(1,(8.5-radius)/5);
      head.computeWorldMatrix(true);
      Vector3.LerpToRef(this.center,head.absolutePosition,weight*weight*(3-2*weight),this.center);
    }
    this.center.y-=lower;
    return this.center;
  }
  snapshot(){return {...this.settings,stableFocusHeight:this.stableFocusHeight??STABLE_PLAYER_FOCUS_HEIGHT};}
}

export function setupCameraFollowControls(follow,{doc=document,onChange=()=>{}}={}){
  const input=doc.getElementById('camera-follow-motion'),status=doc.getElementById('camera-follow-status');
  const sync=()=>{input.checked=follow.settings.followMotion;status.textContent=input.checked?'캐릭터의 머리와 모션을 따라갑니다.':'머리 높이를 기준으로 고정하고 모션 흔들림을 제외합니다.';};
  // backpedal (user 2026-12-23): off, the back key turns the character round and runs that way instead of stepping backwards.
  for(const [id,name] of [['camera-zoom-upper-body','zoomUpperBody'],['move-backpedal','backpedal']]){
    const box=doc.getElementById(id);if(!box)continue;
    box.checked=follow.settings[name];box.addEventListener('change',()=>{follow.update({[name]:box.checked});onChange();});
  }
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
