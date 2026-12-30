import {setDisabled,setHidden} from './dom-write.js';
import {createPortalMist} from './portal-mist.js';
import {mapPortals,portalAvailable,travelUrl} from './map-route.js';
import {VILLAGE_GROUND_ROUTES,sampleGroundCurve,exitRoadX,inVillageExitCorridor,VILLAGE_EXIT_LIMIT,villageTravelLimit} from './village-ground-layout.js';
import {plainsToVillageInto} from './village-plains-boundary.js';
import {plainsToForestInto} from './plains-forest-boundary.js';
import {tr} from './v03/i18n.js';
// Scratch for the per-frame road checks below (numbers only).
const roadPoint={x:0,z:0};
export {exitRoadX,VILLAGE_EXIT_LIMIT,villageTravelLimit};
export function clampVillageExit(position,previous){
  if(Math.hypot(position.x,position.z)<=48)return position;
  if(inVillageExitCorridor(previous)||inVillageExitCorridor(position)){
    position.z=Math.max(43,Math.min(position.z,78));const x=exitRoadX(position.z);position.x=Math.max(x-22,Math.min(x+22,position.x));
  }else {const d=Math.hypot(position.x,position.z);position.x*=48/d;position.z*=48/d;}
  return position;
}
// The common-coordinate strips cover both shoulders and the nearby trees.
// Arrival retains the player's offset; the return trigger distinguishes
// intentional outward movement from arriving or standing in the strip.
// Asked every frame for every portal: along the road first, the look through the road's samples only within reach of its end.
export function roadPortalContains(mapId,portal,position){
 if(!portal?.roadPassage||!position)return false;
 if(mapId==='village'&&portal.destination==='warrior-plains')return position.z>=73&&position.z<=78&&Math.abs(position.x-exitRoadX(position.z))<=20;
 if(mapId==='great-plains'&&portal.destination==='warrior-v3'){const p=plainsToVillageInto(position,roadPoint);return p.z>=70&&p.z<=77.5&&Math.abs(p.x-exitRoadX(p.z))<=20;}
 if(mapId==='monster-forest'&&portal.destination==='warrior-plains')return Math.abs(position.x)<=18&&position.z>=48&&position.z<=56;
 if(mapId==='great-plains'&&portal.destination==='warrior-v4'){const p=plainsToForestInto(position,roadPoint);return Math.abs(p.x)<=18&&p.z>=45&&p.z<=54;}
 return false;
}
// Signed distance along the road, increasing towards this portal's destination.
// Use the shared road coordinate so the rotated plains boundaries behave like
// the corresponding village/forest roads.
function roadOutwardProgress(mapId,portal,position){
 if(!position)return null;
 if(mapId==='village'&&portal.destination==='warrior-plains')return position.z;
 if(mapId==='monster-forest'&&portal.destination==='warrior-plains')return position.z;
 if(mapId==='great-plains'&&portal.destination==='warrior-v3')return -plainsToVillageInto(position,roadPoint).z;
 if(mapId==='great-plains'&&portal.destination==='warrior-v4')return -plainsToForestInto(position,roadPoint).z;
 return null;
}
const RETURN_ROAD_MOVEMENT=0.3;
// Where each road strip starts, in the same outward measure (0.3 roadDepth below).
// Keep >=2 m hysteresis between reciprocal 0.3 road triggers so crossing in either
// direction lands clear of the reverse trigger and never prompts/bounces on arrival:
//   village -> plains: z >= 75.0   |   plains -> village: p.z <= 73.0 (2.0 m gap)
//   forest  -> plains: z >= 50.0   |   plains -> forest : p.z <= 47.5 (2.5 m gap)
const ROAD_START=Object.freeze({'village>warrior-plains':73,'monster-forest>warrior-plains':48,'great-plains>warrior-v3':-75,'great-plains>warrior-v4':-49.5});
// How far into its strip the player has walked toward the destination (metres).
export function roadDepth(mapId,portal,position){
 const progress=roadOutwardProgress(mapId,portal,position),start=ROAD_START[mapId+'>'+portal?.destination];
 return Number.isFinite(progress)&&Number.isFinite(start)?progress-start:Infinity;
}
export function safeRoadArrival(world,position,radius,limitFor){
 const legal=p=>{
  if(world.mapId==='village'){const bounded=clampVillageExit({...p},p);if(Math.hypot(bounded.x-p.x,bounded.z-p.z)>.001)return false;}
  return world.navigation.free(p,radius,limitFor(p));
 };
 if(legal(position))return {x:position.x,z:position.z};
 for(let ring=.25;ring<=10;ring+=.25)for(let i=0;i<32;i++){
  const angle=i*Math.PI/16,p={x:position.x+Math.cos(angle)*ring,z:position.z+Math.sin(angle)*ring};if(legal(p))return p;
 }
 throw Error('지역 경계에서 안전한 도착 위치를 찾지 못했습니다.');
}
const key='moonforest-map-travel-v1';
/** Whether somebody is on the way (the page was opened by a road): his place is known only when the travel is read. */
export const travelWaiting=storage=>{try{return !!storage?.getItem(key);}catch{return true;}};
export function consumeTravel(storage,character,now=Date.now()){
  try{
    const raw=storage?.getItem(key);storage?.removeItem(key);if(!raw)return null;
    const data=JSON.parse(raw);
    if(data.destination!==character||now-data.time>120000||now<data.time||!Number.isFinite(data.hp)||data.hp<=0)return null;
    if(!Number.isFinite(data.potions))return null;
    return {hp:Math.min(500,data.hp),potions:Math.max(0,Math.min(3,Math.floor(data.potions)))};
  }catch{return null;}
}
// returnGate (0.3, user 2026-11-26): {destination,seconds,confirm(portal)->boolean|Promise}. Going
// straight back to the map just left within `seconds` of arriving asks first. The clock runs only
// while the player can act, and a refusal re-arms the road like a fresh arrival.
// roadDepth (0.3, user 2026-11-29, checklist U20): a road takes the player away only after walking this
// far into its strip toward the destination; stepping back near a village entrance no longer swaps maps.
// storyGate (0.3, user 2026-12-02): {blocks(portal)->boolean, refuse(portal)}. A road the story does not open yet
// (the forest before the warrior has been home) is refused with a line and disarmed like a declined return.
export function createMapPortal(world,{button,getState,onTravel,storage,persistTravel=true,disarmRoadDestination=null,returnGate=null,caveGate=null,storyGate=null,roadDepth:depthNeeded=0}){
  const portals=mapPortals(world.mapId);if(!portals.length)return null;
  let portal=portals[0];const mists=portals.filter(p=>!p.roadPassage).map(p=>createPortalMist(world,p));button.hidden=true;
  let available=false,disposed=false,automaticPending=false,sinceArrival=0,asking=false;
  // A transformed arrival can be inside the return trigger. Track the most
  // inward point, so reversing works even before leaving the broad strip.
  // Time, camera rotation and small positional jitter cannot trigger a return.
  let disarmed=portals.find(p=>p.roadPassage&&p.destination===disarmRoadDestination)??null;
  let inwardProgress=disarmed?roadOutwardProgress(world.mapId,disarmed,getState().position):null;
  const inside=(p,state)=>p.roadPassage?roadPortalContains(world.mapId,p,state.position):portalAvailable(state.position,p,{});
  const deepEnough=(p,state)=>!(depthNeeded>0)||roadDepth(world.mapId,p,state.position)>=depthNeeded;
  const canUse=(p,state)=>p.roadPassage?inside(p,state)&&deepEnough(p,state)&&portalAvailable({x:p.x,z:p.z},p,state):portalAvailable(state.position,p,state);
  const caveCrossing=p=>!!caveGate&&(world.mapId==='monster-forest'&&p.destination==='warrior-v5'||world.mapId==='witch-cave'&&p.destination==='warrior-v4');
  let checkArrival=!!returnGate;
  // Per-frame state: the disarmed road's test object and the ready label, refilled/rebuilt only on a change.
  const disarmState={position:null};let readyPortal=null,readySource=null,readyLabel='',shutByStory=false;
  const travel=(to,state)=>{
    if(persistTravel)try{storage?.setItem(key,JSON.stringify({destination:to.destination,hp:state.hp,potions:state.potions,time:Date.now()}));}catch{}
    onTravel(travelUrl(location.href,to.destination),to);
  };
  const activate=()=>{
    const state=getState();if(disposed||asking||portal===disarmed||!canUse(portal,state))return;
    let shut=false;try{shut=storyGate?.blocks?.(portal)===true;}catch{shut=false;}
    if(shut){
      automaticPending=false;
      // Shut until the player leaves the road (pushing on does not repeat the line).
      if(portal.roadPassage||caveCrossing(portal)){disarmed=portal;shutByStory=true;inwardProgress=roadOutwardProgress(world.mapId,portal,state.position);}
      try{storyGate.refuse?.(portal);}catch{/* the line is a courtesy; the road stays shut */}
      return;
    }
    const entering=caveCrossing(portal)&&world.mapId==='monster-forest';
    const returning=returnGate&&portal.destination===returnGate.destination&&sinceArrival<returnGate.seconds;
    if(entering||returning){
      const asked=portal;asking=true;
      const answer=ok=>{
        asking=false;if(disposed)return;
        const now=getState();
        if(ok===true&&asked!==disarmed&&canUse(asked,now)){travel(asked,now);return;}
        automaticPending=false;
        if(asked.roadPassage||caveCrossing(asked)){disarmed=asked;shutByStory=false;inwardProgress=roadOutwardProgress(world.mapId,asked,now.position);}
      };
      let reply;try{reply=entering?caveGate.confirm(asked):returnGate.confirm(asked);}catch{reply=false;}
      Promise.resolve(reply).then(answer,()=>answer(false));
      return;
    }
    travel(portal,state);
  };
  button.addEventListener('click',activate);
  const keyboard=event=>{if(event.code==='KeyT'&&!event.repeat&&!event.target?.closest?.('input,select,textarea,dialog'))activate();};
  document.addEventListener('keydown',keyboard);
  const dispose=()=>{if(disposed)return;disposed=true;button.hidden=true;button.removeEventListener('click',activate);document.removeEventListener('keydown',keyboard);world.scene.onDisposeObservable.remove(observer);for(const mist of mists)mist.dispose();};
  const observer=world.scene.onDisposeObservable.addOnce(dispose);
  return {dispose,update(dt=0){
    if(disposed)return;for(const mist of mists)mist.update(dt);
    const state=getState(),position=state.position;
    if(checkArrival&&position&&!state.loading){
      checkArrival=false;
      const arrival=portals.find(p=>caveCrossing(p)&&p.destination===returnGate.destination&&inside(p,state));
      if(arrival)disarmed=arrival;
    }
    if(returnGate&&dt>0&&sinceArrival<returnGate.seconds&&!state.loading&&!asking)sinceArrival+=dt;
    if(disarmed&&position){
      if(state.loading){
        const progress=roadOutwardProgress(world.mapId,disarmed,position);
        if(Number.isFinite(progress))inwardProgress=progress;
      }else{
        disarmState.position=position;const still=inside(disarmed,disarmState);disarmState.position=null;
        if(!still){disarmed=null;shutByStory=false;}
        else if(!shutByStory){
          const progress=roadOutwardProgress(world.mapId,disarmed,position);
          if(Number.isFinite(progress)){
            if(!Number.isFinite(inwardProgress)||progress<inwardProgress)inwardProgress=progress;
            else if(progress-inwardProgress>=RETURN_ROAD_MOVEMENT)disarmed=null;
          }
        }
      }
    }
    if(position){let best=portals[0];for(let i=1;i<portals.length;i++){const b=portals[i];best=Math.hypot(position.x-best.x,position.z-best.z)<Math.hypot(position.x-b.x,position.z-b.z)?best:b;}portal=best;}
    const near=state.position&&(inside(portal,state)||Math.hypot(state.position.x-portal.x,state.position.z-portal.z)<6);
    available=portal!==disarmed&&canUse(portal,state);setHidden(button,!near||caveCrossing(portal));setDisabled(button,!available);
    if((portal.roadPassage||caveCrossing(portal))&&available&&!asking&&!automaticPending){automaticPending=true;activate();return;}
    if(available&&(portal!==readyPortal||portal.label!==readySource)){readyPortal=portal;readySource=portal.label;readyLabel=`${tr(portal.label)} · T`;}
    const label=available?readyLabel:tr(state.enemies>0?'전투 종료 후 이동 가능':'이동 지점에 가까이 가세요');
    if(button.textContent!==label)button.textContent=label;
    // Why it shows (0.3 hides the 'come closer' notice: it popped up on every arrival, user 2026-11-20).
    const why=available?'ready':state.enemies>0?'combat':'far';if(button.dataset.state!==why)button.dataset.state=why;
  }};
}
