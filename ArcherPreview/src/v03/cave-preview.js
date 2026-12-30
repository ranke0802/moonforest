// MoonForest 0.4 — Instant Witch Cave & Mourning Elena 2P Domain Preview (?preview=cave | ?preview=elena2p)
// Sandbox review route: skips splash/title/prologue, never writes save slots (main.js gives it a
// record in memory, save-slots.js memoryStorage), and lets the
// user verify the Moonlit Sanctuary cave redesign or the full 4-stage Elena 2P climax
// (1P->2P transformation -> Mirror of Sorrow Domain Expansion -> 2P fight -> 3s shatter finish).
import {CAVE_BOSS} from '../cave-layout.js';
import {CAVE_NEW} from './cave-new/switch.js';
import {REVIEW_PLACES} from './cave-new/review.js';
import {CAVE_SPAWN} from '../map-route.js';
import {caveSafeCameraRadius} from '../witch-cave-camera.js';
import {ELENA_SIZE} from '../elena-spec.js';
import {createElenaDomain,DOMAIN_CRACK_SECONDS} from './elena-domain.js';
import {createCaveDungeon} from './cave-dungeon.js';
import {createCinemaFrame} from './elena-cinema.js';
import {playElenaSfx} from './elena-sfx.js';
import {reducedMotion} from './accessibility.js';
import {t} from './i18n.js';

export const CAVE_PREVIEW_MODES=Object.freeze({
 cave:Object.freeze({character:'warrior-v5',mapId:'witch-cave',label:'검수 · 마녀의 동굴 (성소)'}),
 elena2p:Object.freeze({character:'warrior-v5',mapId:'witch-cave',label:'검수 · 비탄의 마녀 2P'}),
});

const clamp01=v=>v<0?0:v>1?1:v;
const ease=v=>{v=clamp01(v);return v*v*(3-2*v);};

// Seconds of the shatter finish. The turn itself is the game's own cut (elena-fight.js, elena-turn-cut.js), run here as it is.
export const PREVIEW_TURN_TIMING=Object.freeze({finishSeconds:3.0});
// (elena-fight.js comes with the story's chunk: imported when a turn begins, never with the first load.)
const TURN_STEP=Object.freeze({id:'saint',kind:'elena'});

export function parseCavePreview(search=''){
 try{
  const raw=(new URLSearchParams(search??'').get('preview')??'').trim().toLowerCase();
  if(raw==='cave'||raw==='elena2p'){
   return {enabled:true,mode:raw,...CAVE_PREVIEW_MODES[raw]};
  }
 }catch{}
 return {enabled:false,mode:null,character:null,mapId:null,label:null};
}

function buildSwitchHref(href,nextPreview){
 try{
  const url=new URL(href);
  if(nextPreview)url.searchParams.set('preview',nextPreview);
  else url.searchParams.delete('preview');
  url.searchParams.delete('character');
  return url.href;
 }catch{return null;}
}

export function createCavePreviewController({doc,view,root,battle,combatFeel=null,api,mode}){
 const info=CAVE_PREVIEW_MODES[mode]??CAVE_PREVIEW_MODES.cave;
 let domain=null,dungeon=null,gate=null,doors=null,dungeonUnlocked=false,keyHandler=null,clueBtn=null,banner=null,disposed=false;
 let ride=null,rideAsked=false,cameIn=null; // the cave weighed on this device (cave-ride.js)
 if(mode==='cave')view?.performance?.setResourceTimingBufferSize?.(3000); // (it also tells how much was fetched: the browser's own list ends at 250 files)
 let cinema=null,turn=null,turnReady=null;
 let stage='idle'; // 'idle' | 'turn' | 'fight' | 'finish' | 'done'
 let stageT=0,expanded=false,shattered=false,runSerial=0,shake=0;
 let savedCam=null,savedFov=null,finishFromAlpha=0,finishBaseBeta=1.24,finishBaseRadius=8.2;
 const focus={x:CAVE_BOSS.x,y:CAVE_BOSS.height+1.6,z:CAVE_BOSS.z,snap:false};
 const viewFocus={x:CAVE_BOSS.x,y:CAVE_BOSS.height+1.6,z:CAVE_BOSS.z,snap:false};

 function setCinemaAttr(on){
  const el=doc?.documentElement;
  if(!el)return;
  if(on)el.dataset.v03Cinema='';
  else delete el.dataset.v03Cinema;
 }

 function activeElena(phase=null){
  const list=battle?.encounters;
  if(!list)return null;
  for(let i=0;i<list.length;i++){
   const foe=list[i];
   if(foe?.kind==='elena'&&foe.active&&foe.brain&&(phase===null||foe.phase===phase))return foe;
  }
  return null;
 }

 function placeCameraBehind(px,pz,lookX,lookZ){
  const camera=api.world?.camera;
  if(!camera)return;
  const dx=lookX-px,dz=lookZ-pz;
  camera.alpha=Math.atan2(-dz,-dx);
  camera.beta=1.22;
  camera.radius=mode==='elena2p'?10.5:9.5;
 }

 function toReviewPlace({x,z,look,radius=9.5,beta=1.22}){
  const [lx,lz]=look;
  api.resetStage?.({x,z,yaw:Math.atan2(lx-x,lz-z)});
  placeCameraBehind(x,z,lx,lz);
  if(api.world?.camera){api.world.camera.beta=beta;api.world.camera.radius=radius;}
 }

 function safePreviewRadius(alpha,beta,requested){
  const w=api.world,terrain=w?.terrain;
  if(!w?.cave||w.elenaDomainActive||typeof terrain?.heightAt!=='function')return requested;
  return caveSafeCameraRadius(terrain,focus,alpha,beta,requested,{upward:false});
 }

 function beginCut(){
  const camera=api.world?.camera;
  if(camera&&!savedCam){
   savedCam={
    alpha:camera.alpha,beta:camera.beta,radius:camera.radius,
    upperRadiusLimit:camera.upperRadiusLimit,lowerRadiusLimit:camera.lowerRadiusLimit,upperBetaLimit:camera.upperBetaLimit,
   };
   savedFov=Number.isFinite(camera.fov)?camera.fov:null;
   if(Number.isFinite(camera.upperRadiusLimit))camera.upperRadiusLimit=Math.max(camera.upperRadiusLimit,16);
   if(Number.isFinite(camera.lowerRadiusLimit))camera.lowerRadiusLimit=Math.min(camera.lowerRadiusLimit,2.4);
   if(Number.isFinite(camera.upperBetaLimit))camera.upperBetaLimit=Math.max(camera.upperBetaLimit,1.65);
  }
  api.input?.setSuspended?.(true);
  setCinemaAttr(true);
  cinema?.bars?.(true);
 }

 function endCut({restoreBehind=false}={}){
  cinema?.bars?.(false);
  setCinemaAttr(false);
  const camera=api.world?.camera;
  if(camera&&savedCam){
   if(savedCam.upperRadiusLimit!==undefined)camera.upperRadiusLimit=savedCam.upperRadiusLimit;
   if(savedCam.lowerRadiusLimit!==undefined)camera.lowerRadiusLimit=savedCam.lowerRadiusLimit;
   if(savedCam.upperBetaLimit!==undefined)camera.upperBetaLimit=savedCam.upperBetaLimit;
   if(savedFov!==null&&Number.isFinite(camera.fov))camera.fov=savedFov;
   if(restoreBehind){
    const p=api.getPlayer?.()?.position;
    const boss=activeElena(2)??activeElena();
    const bp=boss?.actor?.position;
    placeCameraBehind(p?.x??CAVE_BOSS.x,p?.z??CAVE_BOSS.z+7.2,bp?.x??CAVE_BOSS.x,bp?.z??CAVE_BOSS.z);
   }else{
    if(Number.isFinite(savedCam.alpha))camera.alpha=savedCam.alpha;
    if(Number.isFinite(savedCam.beta))camera.beta=savedCam.beta;
    if(Number.isFinite(savedCam.radius))camera.radius=savedCam.radius;
   }
  }
  savedCam=null;savedFov=null;shake=0;
  api.input?.setSuspended?.(false);
 }

 function ensureElenaVisuals(){
  if(!cinema&&doc?.createElement)cinema=createCinemaFrame(doc);
  const ios=doc?.documentElement?.dataset?.v03Ios==='1';
  if(!domain){
   domain=createElenaDomain(api.world,{ios,touch:!!api.world?.touchDevice,doc,onEvent:kind=>{
    if(disposed)return;
    if(kind==='cave-hidden'){
     shake=Math.max(shake,.20);
     cinema?.flash?.('#7a26b8',.46,360);
     const eb=activeElena(2);
     api.world?.v03?.onElenaDomainBurst?.(eb?.actor?.position??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z},eb?.actor?.rotation?.y??0);
    }else if(kind==='shatter-peak'){
     shake=Math.max(shake,.24);
     const bp=activeElena(2)?.actor?.position??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z};
     playElenaSfx(api.playSound,'domainShatter',{position:bp});
    }
   }});
  }
 }

 function disposeElenaVisuals(){
  endTurn();
  cinema?.dispose?.();cinema=null;
  domain?.dispose?.();domain=null;
 }
 // The turn as the game plays it: the fight of M08 with nothing after it (no Vivian, no lines).
 async function beginTurn(serial){
  endTurn();const {createElenaFight}=await import('./elena-fight.js');if(disposed||serial!==runSerial)return;
  const heightAt=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??CAVE_BOSS.height;
  turn=createElenaFight({prelude:false,api:Object.create(api,{battle:{value:battle}}),doc,line:()=>'',say:()=>{},t,ground:heightAt,introduced:()=>true,
   makeVivian:()=>({root:null,place(){},dispose(){},settled:Promise.resolve(true)})});
  turnReady=turn.prepare('witch-cave');
 }
 function endTurn(){
  // Its domain may have become this preview's own (update, stage 'turn'): it goes with the turn's pieces.
  if(turn&&domain&&turn.parts().fx?.domain===domain)domain=null;
  turn?.dispose();turn=turnReady=null;
 }

 function syncViewFocus(clock){
  const amp=reducedMotion()?0:shake;
  viewFocus.x=focus.x+Math.sin(clock*37)*amp;
  viewFocus.y=focus.y+Math.sin(clock*29+1)*amp*.6;
  viewFocus.z=focus.z+Math.cos(clock*31)*amp;
  viewFocus.snap=focus.snap;
  focus.snap=false;
 }

 function setFocus(dt,x,y,z,snap=false,rate=5){
  if(snap){focus.x=x;focus.y=y;focus.z=z;focus.snap=true;return;}
  const k=1-Math.exp(-rate*dt);
  focus.x+=(x-focus.x)*k;focus.y+=(y-focus.y)*k;focus.z+=(z-focus.z)*k;
 }

 function beginFinish(boss,{triggerSignature=false}={}){
  if(disposed||shattered)return;
  shattered=true;
  stage='finish';stageT=0;shake=.18;
  const p=boss?.actor?.position??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z};
  if(triggerSignature&&boss){
   combatFeel?.signatureKill?.(boss,{playAudio:true});
  }
  if(domain?.shatter?.({crackDuration:DOMAIN_CRACK_SECONDS})){
   playElenaSfx(api.playSound,'domainCrack',{position:p});
  }
  const camera=api.world?.camera;
  const yaw=Number.isFinite(boss?.actor?.rotation?.y)?boss.actor.rotation.y:0;
  const front=Math.PI/2-yaw;
  finishFromAlpha=Number.isFinite(camera?.alpha)?camera.alpha:front-.25;
  finishBaseBeta=Number.isFinite(camera?.beta)?camera.beta:1.24;
  finishBaseRadius=Number.isFinite(camera?.radius)?Math.max(7.2,Math.min(10.5,camera.radius)):8.4;
  beginCut();
  setFocus(0,p.x,(p.y??CAVE_BOSS.height)+1.7,p.z,true);
  syncViewFocus(0);
 }

 async function jumpToPhase2Fight(){
  if(disposed)return;
  const serial=++runSerial;
  mountBanner();
  bindKeys();
  endTurn();
  endCut({restoreBehind:false});
  const bx=CAVE_BOSS.x,bz=CAVE_BOSS.z;
  const px=bx,pz=bz+7.2;
  const yaw=Math.atan2(bx-px,bz-pz);
  api.resetStage?.({x:px,z:pz,yaw});
  battle?.potions?.setRemaining?.(5);
  if(typeof battle?.activateResident==='function'){
   await battle.activateResident(api.getPlayer?.(),{reset:true,phase:2,home:{x:bx,z:bz}});
  }
  if(disposed||serial!==runSerial)return;
  ensureElenaVisuals();
  await domain?.prepare?.();
  if(disposed||serial!==runSerial)return;
  const boss=activeElena(2);
  if(boss?.actor?.rotation)boss.actor.rotation.y=Math.atan2(px-bx,pz-bz);
  domain?.reset?.();
  domain?.activateImmediate?.(boss?.actor?.position??{x:bx,y:CAVE_BOSS.height,z:bz},1,{player:api.getPlayer?.(),boss});
  expanded=true;shattered=false;stage='fight';stageT=0;
  placeCameraBehind(px,pz,bx,bz);
 }

 async function triggerFinishPreview(){
  if(disposed)return;
  let boss=activeElena(2);
  if(!boss||!domain?.active||shattered){
   await jumpToPhase2Fight();
   if(disposed)return;
   boss=activeElena(2);
  }
  if(!boss)return;
  boss.brain.hp=0;
  boss.brain.start?.('dead','dead');
  beginFinish(boss,{triggerSignature:true});
 }

 function mountBanner(){
  if(banner||!doc?.createElement)return;
  banner=doc.createElement('aside');
  banner.className='v03-preview-bar';
  banner.style.cssText='position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:860;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(14,12,24,0.82);border:1px solid rgba(196,170,255,0.38);color:#f3ecff;font:600 12px/1.2 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.45);pointer-events:auto;';
  const title=doc.createElement('span');
  title.textContent=info.label;
  banner.append(title);

  const btnStyle='padding:4px 9px;border-radius:999px;border:1px solid rgba(255,255,255,0.24);background:rgba(116,74,184,0.34);color:#fff;font:600 11px/1.2 system-ui,sans-serif;cursor:pointer;';
  if(mode==='elena2p'){
   const replay=doc.createElement('button');
   replay.type='button';replay.textContent='변신부터 다시';replay.style.cssText=btnStyle;
   replay.addEventListener('click',()=>{if(!disposed)void start();});
   banner.append(replay);

   const skipToFight=doc.createElement('button');
   skipToFight.type='button';skipToFight.textContent='즉시 2P 교전';skipToFight.style.cssText=btnStyle;
   skipToFight.addEventListener('click',()=>{if(!disposed)void jumpToPhase2Fight();});
   banner.append(skipToFight);

   const previewFinish=doc.createElement('button');
   previewFinish.type='button';previewFinish.textContent='붕괴 피니시';previewFinish.style.cssText=btnStyle;
   previewFinish.addEventListener('click',()=>{if(!disposed)void triggerFinishPreview();});
   banner.append(previewFinish);

   const toCave=doc.createElement('button');
   toCave.type='button';toCave.textContent='동굴 입구';toCave.style.cssText=btnStyle;
   toCave.addEventListener('click',()=>{
    const href=buildSwitchHref(view?.location?.href,'cave');
    if(href)view?.location?.replace?.(href);
   });
   banner.append(toCave);
  }else{
   // the new cave (?cave=new) has rooms of its own: every one of them a button, she stands where one comes in and looks into it (cave-new/review.js)
   if(CAVE_NEW)for(const place of REVIEW_PLACES){
    const go=doc.createElement('button');
    go.type='button';go.textContent=place.name;go.style.cssText=btnStyle;
    go.addEventListener('click',()=>{if(!disposed)toReviewPlace(place);});
    banner.append(go);
   }else{
   const toLake=doc.createElement('button');
   toLake.type='button';toLake.textContent='호수 북안 (파일럿)';toLake.style.cssText=btnStyle;
   toLake.addEventListener('click',()=>{
    if(disposed)return;
    const px=-16.6,pz=21.8,lx=-22.5,lz=10.1;
    api.resetStage?.({x:px,z:pz,yaw:Math.atan2(lx-px,lz-pz)});
    placeCameraBehind(px,pz,lx,lz);
    if(api.world?.camera){api.world.camera.beta=1.16;api.world.camera.radius=9.8;}
   });
   banner.append(toLake);
   const toBridge=doc.createElement('button');
   toBridge.type='button';toBridge.textContent='중앙다리 (폭포뷰)';toBridge.style.cssText=btnStyle;
   toBridge.addEventListener('click',()=>{
    if(disposed)return;
    const px=-12.6,pz=-10.5,lx=-20.0,lz=5.1;
    api.resetStage?.({x:px,z:pz,yaw:Math.atan2(lx-px,lz-pz)});
    placeCameraBehind(px,pz,lx,lz);
    if(api.world?.camera){api.world.camera.beta=1.16;api.world.camera.radius=9.8;}
   });
   banner.append(toBridge);
   const toCathedral=doc.createElement('button');
   toCathedral.type='button';toCathedral.textContent='보스 대성당';toCathedral.style.cssText=btnStyle;
   toCathedral.addEventListener('click',()=>{
    if(disposed)return;
    const px=CAVE_BOSS.x,pz=CAVE_BOSS.z+10.5,lx=CAVE_BOSS.x,lz=CAVE_BOSS.z-9.5;
    api.resetStage?.({x:px,z:pz,yaw:Math.atan2(lx-px,lz-pz)});
    placeCameraBehind(px,pz,lx,lz);
    if(api.world?.camera){api.world.camera.beta=1.14;api.world.camera.radius=10.5;}
   });
   banner.append(toCathedral);
   }
   const scales=doc.createElement('button');
   scales.type='button';scales.textContent='재기 (1분)';scales.style.cssText=btnStyle;
   scales.addEventListener('click',()=>{void weighCave();});
   banner.append(scales);
   const toBoss=doc.createElement('button');
   toBoss.type='button';toBoss.textContent='2P 영역전개로';toBoss.style.cssText=btnStyle;
   toBoss.addEventListener('click',()=>{
    const href=buildSwitchHref(view?.location?.href,'elena2p');
    if(href)view?.location?.replace?.(href);
   });
   banner.append(toBoss);
  }
  const exit=doc.createElement('button');
  exit.type='button';exit.textContent='타이틀';exit.style.cssText=btnStyle+'background:rgba(255,255,255,0.12);';
  exit.addEventListener('click',()=>{
   const href=buildSwitchHref(view?.location?.href,null);
   if(href)view?.location?.replace?.(href);
  });
  banner.append(exit);
  (doc.body??root)?.append(banner);
 }

 // The cave weighed on this device: a phone does it by itself as soon as it is in, a PC when its button is pressed.
 async function weighCave(byItself=false){
  if(ride?.on||disposed||mode!=='cave')return;
  const {createCaveRide,ridesByItself}=await import('./cave-ride.js');
  if(disposed||ride?.on||byItself&&!ridesByItself(view?.location?.search,!!api.world?.touchDevice))return;
  ride?.dispose();ride=createCaveRide({doc,view,api,jump:toReviewPlace,cameIn});ride.start();
 }

 // What E and the button do here: look at a clue, or turn the winch of the bars.
 const nearPrompt=()=>dungeon?.near&&!dungeon.modalOpen?dungeon.prompt??{}:gate?.near?gate.prompt??{}:null;
 function useNear(){if(dungeon?.near)dungeon.inspectNear();else if(gate?.near)gate.turn();}

 function bindKeys(){
  if(!doc?.addEventListener||keyHandler)return;
  keyHandler=ev=>{
   if(mode==='cave'){
    if(ev.code==='KeyE'&&!ev.repeat&&(dungeon?.near||gate?.near)){ev.preventDefault();ev.stopPropagation();useNear();}
    return;
   }
   if(mode==='elena2p'&&ev.code==='Escape'&&!ev.repeat){
    if(stage==='finish'){
     ev.preventDefault();ev.stopPropagation();
     domain?.reset?.();endCut({restoreBehind:true});stage='done';
    }
   }
  };
  doc.addEventListener('keydown',keyHandler,true);
 }

 async function start(){
  if(disposed)return false;
  const serial=++runSerial;
  bindKeys();
  const bx=CAVE_BOSS.x,bz=CAVE_BOSS.z;
  if(mode==='elena2p'){
   endCut({restoreBehind:false});
   const px=bx,pz=bz+7.2;
   const yaw=Math.atan2(bx-px,bz-pz);
   api.resetStage?.({x:px,z:pz,yaw});
   placeCameraBehind(px,pz,bx,bz);
   battle?.potions?.setRemaining?.(5);
   // Preload Mourning Witch alongside Phase 1 Saint so the blackout swap never stalls on network/shader work.
   const preload=battle?.preloadMourning?.();
   if(typeof battle?.activateResident==='function'){
    await battle.activateResident(api.getPlayer?.(),{reset:true,phase:1,home:{x:bx,z:bz}});
   }
   if(disposed)return false;
   if(serial!==runSerial)return true;
   endTurn();ensureElenaVisuals();
   domain?.reset?.();
   const eng=api.world?.scene?.getEngine?.();
   const hasWebGL=!!eng?._gl&&eng?.constructor?.name!=='NullEngine';
   await beginTurn(serial);
   await Promise.all([Promise.resolve(preload).catch(()=>false),domain?.prepare?.(),hasWebGL?turnReady:null]);
   if(disposed)return false;
   if(serial!==runSerial)return true;
   const saint=activeElena(1)??activeElena();
   if(saint){
    if(saint.actor?.rotation)saint.actor.rotation.y=Math.atan2(px-bx,pz-bz);
    // Her last blow has just landed: the cut begins with the next frame.
    saint.brain.hp=0;if(saint.risesAgain===undefined)saint.risesAgain=true;
   }
   stage='turn';stageT=0;expanded=false;shattered=false;shake=0;
   beginCut();
   const p=saint?.actor?.position??{x:bx,y:CAVE_BOSS.height,z:bz};
   setFocus(0,p.x,(p.y??CAVE_BOSS.height)+ELENA_SIZE.bodyHeight*.68,p.z,true);
   syncViewFocus(0);
  }else{
   const px=CAVE_SPAWN.x,pz=CAVE_SPAWN.z;
   const yaw=Math.atan2(bx-px,bz-pz);
   api.resetStage?.({x:px,z:pz,yaw});
   placeCameraBehind(px,pz,bx,bz);
   if(typeof battle?.activateResident==='function'){
    await battle.activateResident(api.getPlayer?.(),{reset:true,phase:1,home:{x:bx,z:bz}});
   }
   if(disposed)return false;
   if(serial!==runSerial)return true;
   dungeon?.dispose?.();
   dungeon=createCaveDungeon({api,hud:null,t,storage:()=>null,touch:!!api.world?.touchDevice,doc,onModalChange:open=>api.input?.setSuspended?.(open)});
   dungeon.bind(null,true);
   // The new cave's back stair is barred (cave-gate.js): in the game the story brings the iron, here nobody else would, and the frame stood empty (seen by the author's review page, 2026-12-30).
   // (Gate and doors come with the story's files: fetched here, never with the first load.)
   const [iron,rows]=CAVE_NEW?await Promise.all([import('./cave-gate.js'),import('./cave-new/doors.js')]):[null,null];if(disposed)return false;if(serial!==runSerial)return true;
   gate?.dispose?.();gate=iron?iron.createCaveGate({api,hud:{},t,storage:()=>null,touch:!!api.world?.touchDevice}):null;gate?.bind(null,true);
   // And its rows of crystals (doors.js): they stop her here as they do in the game. The fall of rock before the dawn gap is gone, so that one can walk out there.
   doors?.dispose?.();doors=rows?rows.createCaveDoors({api,hud:{},t,storage:()=>null}):null;doors?.bind(null,true);
  }
  mountBanner();
  return true;
 }

 function update(dt){
  if(disposed)return;
  const currentMap=api.world?.mapId??'witch-cave';
  const inCave=currentMap==='witch-cave';
  if(cameIn===null){cameIn=view?.performance?.now?.()??null;}
  if(!rideAsked&&mode==='cave'&&inCave&&banner){rideAsked=true;void weighCave(true).catch(error=>console.warn('[cave ride]',error));}
  ride?.update();
  const barHidden=!inCave||!!ride?.on||!!ride?.card;
  if(banner&&banner.hidden!==barHidden)banner.hidden=barHidden;
  const player=api.getPlayer?.();
  if(mode==='cave'&&dungeon){
   dungeon.update(dt,{mapId:currentMap,player:player?.position??null,cleared:dungeonUnlocked,preview2p:false,free:true});
   gate?.update(dt,{mapId:currentMap,player:player?.position??null,cleared:dungeonUnlocked,free:!dungeon.near});
   doors?.update(dt,{mapId:currentMap,player:player?.position??null,cleared:dungeonUnlocked,broken:true,free:true});
   const prompt=inCave&&!ride?.on&&!ride?.card?nearPrompt():null;
   if(prompt){
    if(!clueBtn&&doc?.createElement){
     clueBtn=doc.createElement('button');
     clueBtn.type='button';
     clueBtn.style.cssText='position:fixed;left:50%;bottom:max(26px,calc(env(safe-area-inset-bottom) + 18px));transform:translateX(-50%);z-index:46;padding:10px 20px;border-radius:999px;border:1px solid #e6c778cc;background:linear-gradient(160deg,#2a2040ee,#161124f2);color:#fff4d6;font:600 14px/1.2 var(--v03-font,sans-serif);box-shadow:0 6px 22px #000a;cursor:pointer;touch-action:manipulation;';
     clueBtn.addEventListener('click',useNear);
     (doc.body??root)?.append(clueBtn);
    }
    if(clueBtn){
     clueBtn.hidden=false;
     const label=prompt.name?`${prompt.name} · ${prompt.action}`:t('caveDungeon.inspect');
     if(clueBtn.textContent!==label)clueBtn.textContent=label;
    }
   }else if(clueBtn){
    clueBtn.hidden=true;
   }
   return;
  }
  if(mode!=='elena2p'||!domain)return;
  const step=Math.min(.05,Math.max(0,dt||0));
  shake*=Math.exp(-step*2.6);
  const camera=api.world?.camera;
  const T=PREVIEW_TURN_TIMING;
  const saint=activeElena(1),witch=activeElena(2);

  if(stage==='turn'){
   stageT+=step;
   const was=turn?.cutActive===true;
   turn?.update(step,{mapId:currentMap,step:TURN_STEP,player});
   if(was&&!turn.cutActive){
    // The fight goes on in the domain the turn opened.
    const opened=turn.parts().fx?.domain;if(opened&&opened!==domain){domain?.dispose?.();domain=opened;}
    if(!domain.active)domain.activateImmediate?.(witch?.actor?.position??null,1,{player,boss:witch});
    expanded=true;endCut({restoreBehind:true});stage='fight';stageT=0;
   }
   return;
  }

  if(stage==='finish'){
   stageT+=step;
   const boss=witch??activeElena();
   const p=boss?.actor?.position??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z};
   const u=clamp01(stageT/T.finishSeconds);
   const e=ease(u);
   const gentle=reducedMotion();
   setFocus(step,p.x,(p.y??CAVE_BOSS.height)+1.75*(1-.28*e),p.z,false,4);
   if(camera){
    const sweep=gentle?.18:.55;
    const nextAlpha=finishFromAlpha+sweep*e;
    const nextBeta=finishBaseBeta+(1.46-finishBaseBeta)*e;
    const nextRad=safePreviewRadius(nextAlpha,nextBeta,finishBaseRadius+(9.2-finishBaseRadius)*e);
    if(Number.isFinite(camera.alpha))camera.alpha=nextAlpha;
    if(Number.isFinite(camera.beta))camera.beta=nextBeta;
    if(Number.isFinite(camera.radius))camera.radius=nextRad;
    if(savedFov!==null&&Number.isFinite(camera.fov)&&!gentle){
     // Subtle inhale zoom right before the 1.4 s shatter peak, then wide release into the cold moonlit cave.
     const inhale=stageT<DOMAIN_CRACK_SECONDS?1-.045*ease(stageT/DOMAIN_CRACK_SECONDS):1-.045*(1-ease((stageT-DOMAIN_CRACK_SECONDS)/.45));
     camera.fov=savedFov*inhale;
    }
   }
   syncViewFocus(stageT);
   domain.update(step,{player,boss});
   if(stageT>=T.finishSeconds){
    endCut({restoreBehind:true});
    stage='done';stageT=0;
   }
   return;
  }

  const boss=witch??activeElena();
  if(boss&&boss.phase===2&&boss.brain.hp<=0&&!shattered){
   beginFinish(boss,{triggerSignature:false});
   return;
  }
  domain.update(step,{player,boss});
 }

 function dispose(){
  disposed=true;
  runSerial++;
  endCut({restoreBehind:false});
  if(keyHandler&&doc?.removeEventListener){doc.removeEventListener('keydown',keyHandler,true);keyHandler=null;}
  clueBtn?.remove?.();clueBtn=null;ride?.dispose();ride=null;
  dungeon?.dispose?.();dungeon=null;gate?.dispose?.();gate=null;doors?.dispose?.();doors=null;
  disposeElenaVisuals();
  banner?.remove?.();banner=null;
 }

 const cutActive=()=>stage==='turn'||stage==='finish';

 return {
  mode,
  start,
  update,
  dispose,
  get cutActive(){return cutActive();},
  get cameraFocus(){return stage==='turn'?turn?.cameraFocus??viewFocus:cutActive()?viewFocus:null;},
  triggerDomainShockwave(pos=null,options=undefined){domain?.triggerShockwave?.(pos,options);},
  jumpToPhase2Fight,
  triggerFinishPreview,
  interceptDeath(){return true;},
  restartAfterDeath(){
   void start();
   return true;
  },
  inspect:()=>({mode,stage,cutActive:cutActive(),expanded,shattered,domain:domain?.inspect?.()??null}),
 };
}
