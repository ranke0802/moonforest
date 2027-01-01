import {setHidden,setText} from './dom-write.js';
// Independent player-facing text interactions; chapter quests also use E and
// their own existing reward/progress rules. No author-supplied HTML is executed.
export function setupAuthoredInteractions({root,world,getState,getLiveNpc=()=>[],resetInput=()=>{},onPauseChange=()=>{},onInteract=()=>{}}){
 const doc=root.ownerDocument,win=doc.defaultView,button=doc.createElement('button'),dialog=doc.createElement('dialog'),style=doc.createElement('style');let disposed=false,nearest=null,lastUpdate=-Infinity,lastFocus=null;
 button.dataset.ui='';button.className='authored-interaction-button';button.hidden=true;button.type='button';
 dialog.dataset.ui='';dialog.className='authored-interaction-dialog';dialog.setAttribute('aria-label','상호작용');dialog.innerHTML='<article><h2></h2><p></p><button type="button" data-interaction-close>닫기</button></article>';
 style.textContent='.authored-interaction-button{position:fixed;z-index:720;right:calc(env(safe-area-inset-right) + clamp(44px,8vw,96px) + clamp(76px,13vh,112px) + clamp(62px,10vh,85px) + 16px);bottom:calc(env(safe-area-inset-bottom) + clamp(92px,12vh,120px) + clamp(76px,13vh,112px) + 66px);max-width:150px;min-height:46px;padding:9px 18px;border:1px solid #d4bd84;border-radius:8px;background:#203a2fee;color:#f9ecd0;font:600 14px system-ui}.authored-interaction-button[hidden]{display:none!important}.authored-interaction-dialog{max-width:min(520px,calc(100vw - 40px));border:1px solid #bda87b;border-radius:12px;padding:20px;background:#182c22;color:#f4ead4;font:16px/1.65 system-ui}.authored-interaction-dialog::backdrop{background:#0009}.authored-interaction-dialog h2{margin:0 0 12px}.authored-interaction-dialog p{white-space:pre-wrap;overflow-wrap:anywhere;max-height:50vh;overflow:auto}.authored-interaction-dialog button{min-height:44px;padding:8px 18px;background:#3b5b41;color:#fff;border:1px solid #aebf9b;border-radius:6px;font:inherit}';root.append(style,button,dialog);
 const probePoint={x:0,y:0,z:0},probeEnd={x:0,z:0};
 function findNearest(){const state=getState(),position=state.position;if(!position||!state.ready||state.dead||state.busy||state.combat||state.hidden||world.toolLease?.active||world.storyboardOpening?.blocksGame||doc.querySelector('dialog[open]'))return null;
  let best=null,bestDist=Infinity;const px=position.x,pz=position.z;
  const test=(id,kind,name,interaction,pos,bounds,chest)=>{
   const b=bounds,tx=b?.min&&b?.max?Math.max(b.min.x,Math.min(b.max.x,px)):pos.x,tz=b?.min&&b?.max?Math.max(b.min.z,Math.min(b.max.z,pz)):pos.z;
   const dist=Math.hypot(tx-px,tz-pz);if(dist>interaction.range||dist>=bestDist)return;
   if(world.caveFog){probePoint.x=pos.x;probePoint.y=pos.y;probePoint.z=pos.z;if(!world.caveFog.allowsPoint(probePoint))return;}
   if(dist>=.2&&world.navigation?.segmentClear){const amount=Math.max(0,1-.2/dist);probeEnd.x=px+(tx-px)*amount;probeEnd.z=pz+(tz-pz)*amount;if(!world.navigation.segmentClear(position,probeEnd,.05))return;}
   bestDist=dist;best={id,kind,name,interaction,chest,position:pos,bounds,distance:dist};
  };
  const instances=world.placementOverlay?.instances;
  if(instances){for(let i=0;i<instances.length;i++){const item=instances[i],chest=item.assetId==='chest-common'&&typeof world.openAuthoredChest==='function';if(chest&&world.isAuthoredChestOpened?.(item.instanceId))continue;if(!chest&&!item.interaction)continue;const record=world.authoredPlacements?.records?.get(item.instanceId);if(!record||!record.destructionHidden&&record.root.isEnabled?.()===false)continue;test(item.instanceId,'object',chest?'보물 상자':record.entry?.catalog?.name??'오브젝트',chest?{label:'상자 열기',range:3}:item.interaction,record.root.position,record.bounds,chest);}}
  const npcs=world.npcWorld?.list?.();
  if(npcs){for(let i=0;i<npcs.length;i++){const row=npcs[i];if(!row.interaction)continue;const record=world.npcWorld.get(row.id),actor=record?.encounter?.actor;if(!actor||actor.isEnabled?.()===false)continue;test(row.id,'npc',row.label??'NPC',row.interaction,actor.getAbsolutePosition?.()??actor.position,null,false);}}
  const live=getLiveNpc();
  if(live){for(let i=0;i<live.length;i++){const encounter=live[i],actor=encounter?.actor;if(!encounter?.interaction||!actor||actor.isEnabled?.()===false)continue;test(encounter.id??encounter.config?.id??'','npc',encounter.displayName??encounter.config?.name??'NPC',encounter.interaction,actor.getAbsolutePosition?.()??actor.position,null,false);}}
  return best;
 }
 function update(time=0,force=false){if(disposed||!force&&time-lastUpdate<.15)return;lastUpdate=time;nearest=findNearest();setHidden(button,!nearest);if(nearest)setText(button,nearest.interaction.label+' · E');}
 function open(){if(disposed||dialog.open)return;nearest=findNearest();if(!nearest)return;if(nearest.chest){if(world.openAuthoredChest?.(nearest.id)){button.hidden=true;onInteract({id:nearest.id,kind:nearest.kind,mapId:world.mapId});}return;}lastFocus=doc.activeElement;dialog.querySelector('h2').textContent=nearest.name;dialog.querySelector('p').textContent=nearest.interaction.text;resetInput();dialog.showModal();button.hidden=true;onPauseChange();onInteract({id:nearest.id,kind:nearest.kind,mapId:world.mapId});}
 function close(){if(dialog.open)dialog.close();}
 const key=event=>{if(event.code!=='KeyE'||event.repeat||event.ctrlKey||event.altKey||event.metaKey||/INPUT|SELECT|TEXTAREA/.test(event.target?.tagName??''))return;if(findNearest()){event.preventDefault();open();}};
 const closed=()=>{resetInput();onPauseChange();if(lastFocus?.isConnected)lastFocus.focus?.({preventScroll:true});};button.addEventListener('click',open);dialog.querySelector('[data-interaction-close]').addEventListener('click',close);dialog.addEventListener('close',closed);win.addEventListener('keydown',key);
 return {update,isOpen:()=>dialog.open,close,inspect:()=>({nearest:nearest?.id??null,open:dialog.open}),dispose(){if(disposed)return;disposed=true;if(dialog.open)dialog.close();win.removeEventListener('keydown',key);button.removeEventListener('click',open);dialog.querySelector('[data-interaction-close]').removeEventListener('click',close);dialog.removeEventListener('close',closed);button.remove();dialog.remove();style.remove();}};
}
