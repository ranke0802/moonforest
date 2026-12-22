// MoonForest 0.4 — Instant Witch Cave & Mourning Elena 2P Domain Preview (?preview=cave | ?preview=elena2p)
// Sandbox review route: skips splash/title/prologue, never writes save slots (main.js gives it a
// record in memory, save-slots.js memoryStorage), and lets the
// user verify the Moonlit Sanctuary cave redesign or the full 4-stage Elena 2P climax
// (1P->2P transformation -> Mirror of Sorrow Domain Expansion -> 2P fight -> 3s shatter finish).
import {CAVE_BOSS} from '../witch-cave-layout.js';
import {CAVE_SPAWN} from '../map-route.js';
import {caveSafeCameraRadius} from '../witch-cave-camera.js';
import {ELENA_SIZE,MOURNING_SIZE} from '../elena-spec.js';
import {createElenaDomain,DOMAIN_CRACK_SECONDS} from './elena-domain.js';
import {createCaveDungeon} from './cave-dungeon.js';
import {createCinemaFrame,createRift} from './elena-cinema.js';
import {createTurnArms} from './elena-limbs.js';
import {playElenaSfx} from './elena-sfx.js';
import {reducedMotion} from './accessibility.js';
import {t} from './i18n.js';

export const CAVE_PREVIEW_MODES=Object.freeze({
 cave:Object.freeze({character:'warrior-v5',mapId:'witch-cave',label:'검수 · 마녀의 동굴 (성소)'}),
 elena2p:Object.freeze({character:'warrior-v5',mapId:'witch-cave',label:'검수 · 비탄의 마녀 2P'}),
});

const clamp01=v=>v<0?0:v>1?1:v;
const ease=v=>{v=clamp01(v);return v*v*(3-2*v);};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export const PREVIEW_TURN_TIMING=Object.freeze({
 lead:.35,
 pulse:1.0,
 pulse2:2.1,
 blackout:3.18,
 flash:3.46,
 domainDelay:.55,
 title:1.15,
 revealHold:3.1,
 finishSeconds:3.0,
});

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
 let domain=null,dungeon=null,dungeonUnlocked=false,keyHandler=null,clueBtn=null,banner=null,disposed=false;
 let arms=null,rift=null,cinema=null,heldFoe=null;
 let stage='idle'; // 'idle' | 'lead' | 'turn-gather' | 'turn-reveal' | 'fight' | 'finish' | 'done'
 let stageT=0,expanded=false,shattered=false,swapRequested=false,runSerial=0;
 let pulsed=false,pulsed2=false,blackedOut=false,flashed=false,domainFired=false,titled=false,shake=0;
 let savedCam=null,savedFov=null,finishFromAlpha=0,finishBaseBeta=1.24,finishBaseRadius=8.2;
 const focus={x:CAVE_BOSS.x,y:CAVE_BOSS.height+1.6,z:CAVE_BOSS.z,snap:false};
 const viewFocus={x:CAVE_BOSS.x,y:CAVE_BOSS.height+1.6,z:CAVE_BOSS.z,snap:false};

 function setCinemaAttr(on){
  const el=doc?.documentElement;
  if(!el)return;
  if(on)el.dataset.v03Cinema='';
  else delete el.dataset.v03Cinema;
 }

 function releaseHold(){
  if(heldFoe?.storyHold)heldFoe.storyHold=null;
  heldFoe=null;
 }

 function holdFoe(foe){
  if(!foe||heldFoe===foe)return;
  releaseHold();
  heldFoe=foe;
  let clock=0;
  const motion={clipTime:0,actionId:'preview-turn',loop:true};
  foe.storyHold=dt=>{
   clock+=dt;
   const clip=foe.brain?.idle??'idle';
   const dur=Math.max(.1,foe.animator?.durations?.[clip]??foe.brain?.durations?.[clip]??4);
   motion.clipTime=clock%dur;
   foe.animator?.transition?.(clip,motion);
   foe.animator?.update?.(dt);
  };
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
  releaseHold();
  arms?.hide?.();
  rift?.hide?.();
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
  const scene=api.world?.scene;
  const hasRealScene=!!scene&&!scene.isDisposed&&typeof scene.getClassName==='function';
  if(!cinema&&doc?.createElement)cinema=createCinemaFrame(doc);
  if(hasRealScene){
   if(!arms)arms=createTurnArms(scene);
   if(!rift)rift=createRift(scene);
  }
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
  releaseHold();
  arms?.dispose?.();arms=null;
  rift?.dispose?.();rift=null;
  cinema?.dispose?.();cinema=null;
  domain?.dispose?.();domain=null;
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

 function bindKeys(){
  if(!doc?.addEventListener||keyHandler)return;
  keyHandler=ev=>{
   if(mode==='cave'){
    if(ev.code==='KeyE'&&!ev.repeat&&dungeon?.near){ev.preventDefault();ev.stopPropagation();dungeon.inspectNear();}
    return;
   }
   if(mode==='elena2p'&&ev.code==='Escape'&&!ev.repeat){
    if(stage==='lead'||stage==='turn-gather'||stage==='turn-reveal'){
     ev.preventDefault();ev.stopPropagation();void jumpToPhase2Fight();
    }else if(stage==='finish'){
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
   ensureElenaVisuals();
   domain?.reset?.();
   const eng=api.world?.scene?.getEngine?.();
   const hasWebGL=!!eng?._gl&&eng?.constructor?.name!=='NullEngine';
   await Promise.all([
    Promise.resolve(preload).catch(()=>false),
    domain?.prepare?.(),
    ...(hasWebGL?[arms?.prepare?.(),rift?.prepare?.()]:[]),
   ]);
   if(disposed)return false;
   if(serial!==runSerial)return true;
   arms?.feed?.(battle?.mourningModels);
   const saint=activeElena(1)??activeElena();
   if(saint){
    if(saint.actor?.rotation)saint.actor.rotation.y=Math.atan2(px-bx,pz-bz);
    holdFoe(saint);
   }
   stage='lead';stageT=0;expanded=false;shattered=false;swapRequested=false;
   pulsed=false;pulsed2=false;blackedOut=false;flashed=false;domainFired=false;titled=false;shake=0;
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
  }
  mountBanner();
  return true;
 }

 function update(dt){
  if(disposed)return;
  const currentMap=api.world?.mapId??'witch-cave';
  const inCave=currentMap==='witch-cave';
  if(banner&&banner.hidden!==!inCave)banner.hidden=!inCave;
  const player=api.getPlayer?.();
  if(mode==='cave'&&dungeon){
   dungeon.update(dt,{mapId:currentMap,player:player?.position??null,cleared:dungeonUnlocked,preview2p:false,free:true});
   if(inCave&&dungeon.near&&!dungeon.modalOpen){
    if(!clueBtn&&doc?.createElement){
     clueBtn=doc.createElement('button');
     clueBtn.type='button';
     clueBtn.style.cssText='position:fixed;left:50%;bottom:max(26px,calc(env(safe-area-inset-bottom) + 18px));transform:translateX(-50%);z-index:46;padding:10px 20px;border-radius:999px;border:1px solid #e6c778cc;background:linear-gradient(160deg,#2a2040ee,#161124f2);color:#fff4d6;font:600 14px/1.2 var(--v03-font,sans-serif);box-shadow:0 6px 22px #000a;cursor:pointer;touch-action:manipulation;';
     clueBtn.addEventListener('click',()=>dungeon?.inspectNear?.());
     (doc.body??root)?.append(clueBtn);
    }
    if(clueBtn){
     clueBtn.hidden=false;
     const label=dungeon.prompt?`${dungeon.prompt.name} · ${dungeon.prompt.action}`:t('caveDungeon.inspect');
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

  if(stage==='lead'){
   stageT+=step;
   if(saint)holdFoe(saint);
   const p=saint?.actor?.position??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z};
   setFocus(step,p.x,(p.y??CAVE_BOSS.height)+1.15,p.z,false,6);
   syncViewFocus(stageT);
   if(stageT>=T.lead){stage='turn-gather';stageT=0;}
   domain.update(step,{player,boss:saint});
   return;
  }

  if(stage==='turn-gather'){
   stageT+=step;
   arms?.feed?.(battle?.mourningModels);
   if(battle?.combat)battle.combat.invulnerable=Math.max(battle.combat.invulnerable??0,.5);
   const p=saint?.actor?.position??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z};
   const yaw=saint?.actor?.rotation?.y??0;
   const grow=clamp01((stageT-.3)/2.7),eg=ease(grow);
   const surge=ease(clamp01((stageT-3.0)/Math.max(.18,T.flash-3.0)));
   arms?.update?.(p.x,p.y??CAVE_BOSS.height,p.z,.95+.55*eg,grow,stageT,yaw);
   rift?.setPillar?.(p.x,p.y??CAVE_BOSS.height,p.z,Math.min(1,ease(stageT/.85)*.55+eg*.45+surge*.3),{
    height:2.4+eg*2.2+surge*1.6,radius:1.0+eg*.75+surge*.4,glow:1.15+.75*surge,time:stageT,crimson:true,seal:true,
   });
   if(camera){
    const rawRad=stageT<1.0?(5.6-1.4*ease(stageT)):(4.2+1.8*eg+.7*surge);
    const targetBeta=1.42-.14*eg-.04*surge;
    const k=1-Math.exp(-2.4*step);
    if(Number.isFinite(camera.alpha))camera.alpha+=.24*step;
    if(Number.isFinite(camera.beta))camera.beta+=(targetBeta-camera.beta)*k;
    const targetRad=safePreviewRadius(camera.alpha,camera.beta,rawRad);
    if(Number.isFinite(camera.radius))camera.radius+=(targetRad-camera.radius)*k;
   }
   setFocus(step,p.x,(p.y??CAVE_BOSS.height)+1.15+.3*eg,p.z,false,5);
   shake=Math.max(shake,.022+.095*ease(stageT/T.flash));
   if(!pulsed&&stageT>=T.pulse){pulsed=true;cinema?.flash?.('#6a0716',.36,640);playElenaSfx(api.playSound,'turnGather',{position:p});}
   if(!pulsed2&&stageT>=T.pulse2){pulsed2=true;cinema?.flash?.('#8f0a28',.46,660);shake=Math.max(shake,.13);playElenaSfx(api.playSound,'turnPulse',{position:p});}
   if(!blackedOut&&stageT>=T.blackout){blackedOut=true;cinema?.flash?.('#07020e',.95,340);shake=Math.max(shake,.17);}
   if(!flashed&&stageT>=T.flash){
    flashed=true;
    cinema?.flash?.('#ffffff',.88,520);
    shake=.26;
    playElenaSfx(api.playSound,'turnReveal',{position:p});
   }
   if(flashed&&!swapRequested){
    swapRequested=true;
    const serial=runSerial;
    const bx=p.x,bz=p.z;
    void Promise.resolve(battle?.activateResident?.(player,{reset:true,phase:2,home:{x:bx,z:bz}})).then(()=>{
     if(disposed||serial!==runSerial)return;
     const nextWitch=activeElena(2);
     if(nextWitch?.actor?.rotation&&player?.position){
      nextWitch.actor.rotation.y=Math.atan2(player.position.x-nextWitch.actor.position.x,player.position.z-nextWitch.actor.position.z);
     }
    }).catch(()=>{});
   }
   if(flashed&&witch){
    stage='turn-reveal';stageT=0;domainFired=false;titled=false;
    holdFoe(witch);
    const wp=witch.actor.position;
    setFocus(0,wp.x,(wp.y??CAVE_BOSS.height)+MOURNING_SIZE.bodyHeight*.52,wp.z,true);
    if(camera&&Number.isFinite(witch.actor?.rotation?.y)){
     camera.alpha=Math.PI/2-witch.actor.rotation.y;
     camera.beta=1.54;
     camera.radius=7.8;
    }
   }
   syncViewFocus(stageT);
   domain.update(step,{player,boss:witch??saint});
   return;
  }

  if(stage==='turn-reveal'){
   stageT+=step;
   if(battle?.combat)battle.combat.invulnerable=Math.max(battle.combat.invulnerable??0,.5);
   const boss=witch??activeElena();
   if(boss)holdFoe(boss);
   const p=boss?.actor?.position??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z};
   const yaw=boss?.actor?.rotation?.y??0;
   const baseY=p.y??CAVE_BOSS.height;
   // 0.55 s silent silhouette beat before Mirror of Sorrow explodes outward.
   if(!domainFired&&stageT>=T.domainDelay){
    domainFired=true;expanded=true;
    domain.expand(p);
    playElenaSfx(api.playSound,'domainOpen',{position:p});
    shake=Math.max(shake,.15);
   }
   if(!titled&&stageT>=T.title){
    titled=true;
    cinema?.title?.(t('cine.witch'),t('cine.elena'));
   }
   arms?.update?.(p.x,baseY,p.z,1.45,clamp01(1-stageT/1.85),stageT+4,yaw);
   rift?.setPillar?.(p.x,baseY,p.z,clamp01(1-stageT/1.4)*.88,{
    height:5.2,radius:2.1+ease(stageT/1.2)*.9,glow:1.4,time:stageT+4,crimson:true,seal:true,
   });
   setFocus(step,p.x,baseY+MOURNING_SIZE.bodyHeight*.52,p.z,false,5);
   if(camera){
    const e=ease(stageT/T.revealHold);
    const goalAlpha=Math.PI/2-yaw;
    const goalBeta=1.54-.14*e;
    const rawRad=7.8+2.4*e;
    const k=1-Math.exp(-3.6*step);
    if(Number.isFinite(camera.alpha))camera.alpha+=wrap(goalAlpha-camera.alpha)*k;
    if(Number.isFinite(camera.beta))camera.beta+=(goalBeta-camera.beta)*k;
    const goalRad=safePreviewRadius(camera.alpha,camera.beta,rawRad);
    if(Number.isFinite(camera.radius))camera.radius+=(goalRad-camera.radius)*k;
    // Brief breath-in FOV compression right before domain burst, then open slightly as the sky reveals.
    if(savedFov!==null&&Number.isFinite(camera.fov)&&!reducedMotion()){
     const breath=stageT<T.domainDelay?1-.055*ease(stageT/T.domainDelay):1-.055*(1-ease((stageT-T.domainDelay)/.55));
     camera.fov=savedFov*breath;
    }
   }
   syncViewFocus(stageT+4);
   domain.update(step,{player,boss});
   if(stageT>=T.revealHold&&(domain.mode==='active'||!domain.active)){
    endCut({restoreBehind:true});
    stage='fight';stageT=0;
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
  clueBtn?.remove?.();clueBtn=null;
  dungeon?.dispose?.();dungeon=null;
  disposeElenaVisuals();
  banner?.remove?.();banner=null;
 }

 const cutActive=()=>stage==='lead'||stage==='turn-gather'||stage==='turn-reveal'||stage==='finish';

 return {
  mode,
  start,
  update,
  dispose,
  get cutActive(){return cutActive();},
  get cameraFocus(){return cutActive()?viewFocus:null;},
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
