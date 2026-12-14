// MoonForest 0.3 — Instant Witch Cave & Mourning Elena 2P Domain Preview (?preview=cave | ?preview=elena2p)
// Sandbox review route: skips splash/title/prologue, never writes save slots, and lets the
// user verify the Moonlit Sanctuary cave redesign or 2P Mirror of Sorrow Domain Expansion in ~10s.
import {CAVE_BOSS} from '../witch-cave-layout.js';
import {CAVE_SPAWN} from '../map-route.js';
import {createElenaDomain} from './elena-domain.js';
import {createCaveDungeon} from './cave-dungeon.js';
import {t} from './i18n.js';

export const CAVE_PREVIEW_MODES=Object.freeze({
 cave:Object.freeze({character:'warrior-v5',mapId:'witch-cave',label:'검수 · 마녀의 동굴 (성소)'}),
 elena2p:Object.freeze({character:'warrior-v5',mapId:'witch-cave',label:'검수 · 비탄의 마녀 2P 영역전개'}),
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

 export function createCavePreviewController({doc,view,root,battle,api,mode}){
 const info=CAVE_PREVIEW_MODES[mode]??CAVE_PREVIEW_MODES.cave;
 let domain=null,dungeon=null,dungeonUnlocked=false,keyHandler=null,clueBtn=null,banner=null,disposed=false,expandDelay=0,expanded=false,shattered=false;

 function mountBanner(){
  if(banner||!doc?.createElement)return;
  banner=doc.createElement('aside');
  banner.className='v03-preview-bar';
  banner.style.cssText='position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:48;display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:rgba(14,12,24,0.82);border:1px solid rgba(196,170,255,0.38);color:#f3ecff;font:600 12px/1.2 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.45);pointer-events:auto;';
  const title=doc.createElement('span');
  title.textContent=info.label;
  banner.append(title);

  const btnStyle='padding:4px 9px;border-radius:999px;border:1px solid rgba(255,255,255,0.24);background:rgba(116,74,184,0.34);color:#fff;font:600 11px/1.2 system-ui,sans-serif;cursor:pointer;';
  if(mode==='elena2p'){
   const replay=doc.createElement('button');
   replay.type='button';replay.textContent='영역전개 다시 보기';replay.style.cssText=btnStyle;
   replay.addEventListener('click',()=>{
    if(disposed)return;
    if(battle?.playerHp<=0){void start();return;}
    if(!domain)return;
    domain.reset();
    shattered=false;expanded=false;expandDelay=0.25;
   });
   banner.append(replay);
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

 function activeBoss(){
  const list=battle?.encounters;
  if(!list)return null;
  for(let i=0;i<list.length;i++){
   const foe=list[i];
   if(foe?.kind==='elena'&&foe.active&&foe.brain)return foe;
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

 async function start(){
  if(disposed)return false;
  mountBanner();
  const bx=CAVE_BOSS.x,bz=CAVE_BOSS.z;
  const by=api.world?.terrain?.heightAt?.(bx,bz)??CAVE_BOSS.height??0;
  if(mode==='elena2p'){
   const px=bx,pz=bz+7.2;
   const yaw=Math.atan2(bx-px,bz-pz);
   api.resetStage?.({x:px,z:pz,yaw});
   placeCameraBehind(px,pz,bx,bz);
   battle?.potions?.setRemaining?.(5);
   if(typeof battle?.activateResident==='function'){
    await battle.activateResident(api.getPlayer?.(),{reset:true,phase:2,home:{x:bx,z:bz}});
   }
   const ios=doc?.documentElement?.dataset?.v03Ios==='1';
   domain?.dispose?.();
   domain=createElenaDomain(api.world,{ios,touch:!!api.world?.touchDevice,doc});
   await domain.prepare?.();
   shattered=false;expanded=false;expandDelay=0.55;
   }else{
   const px=CAVE_SPAWN.x,pz=CAVE_SPAWN.z;
   const yaw=Math.atan2(bx-px,bz-pz);
   api.resetStage?.({x:px,z:pz,yaw});
   placeCameraBehind(px,pz,bx,bz);
   if(typeof battle?.activateResident==='function'){
    await battle.activateResident(api.getPlayer?.(),{reset:true,phase:1,home:{x:bx,z:bz}});
   }
   dungeon?.dispose?.();
   dungeon=createCaveDungeon({api,hud:null,t,storage:()=>null,touch:!!api.world?.touchDevice,doc,onModalChange:open=>api.input?.setSuspended?.(open)});
   dungeon.bind(null,true);
   if(doc?.addEventListener&&!keyHandler){
    keyHandler=ev=>{
     if(ev.code==='KeyE'&&!ev.repeat&&dungeon?.near){ev.preventDefault();ev.stopPropagation();dungeon.inspectNear();}
    };
    doc.addEventListener('keydown',keyHandler,true);
   }
  }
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
  const boss=activeBoss();
  if(!expanded){
   expandDelay-=dt;
   if(expandDelay<=0){
    expanded=true;
    const p=boss?.actor?.position;
    domain.expand(p??{x:CAVE_BOSS.x,y:CAVE_BOSS.height,z:CAVE_BOSS.z});
   }
  }
  if(boss&&boss.brain.hp<=0&&!shattered){
   shattered=true;
   domain.shatter();
  }
  domain.update(dt,{player,boss});
 }

 function dispose(){
  disposed=true;
  if(keyHandler&&doc?.removeEventListener){doc.removeEventListener('keydown',keyHandler,true);keyHandler=null;}
  clueBtn?.remove?.();clueBtn=null;
  dungeon?.dispose?.();dungeon=null;
  domain?.dispose?.();domain=null;
  banner?.remove?.();banner=null;
 }

 return {
  mode,
  start,
  update,
  dispose,
  interceptDeath(){return true;},
  restartAfterDeath(){
   void start();
   return true;
  },
  inspect:()=>({mode,expanded,shattered,domain:domain?.inspect?.()??null}),
 };
}
