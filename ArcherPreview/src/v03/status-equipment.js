import {t} from './i18n.js';
import {townItemIcon} from './town-item-art.js';

const HOLD_MS=460;

// The slot columns scroll independently. Keep the picker in the portrait column so it cannot
// be clipped by a column's overflow. Only measure on an input, resize or slot scroll.
export function statusEquipment({doc,win,dialog,stats,model,left,right,items,make,button,equip,unequip=null}){
 const layer=make('div','mf-gear-layer'),choices=make('div','mf-gear-choices'),card=make('section','mf-gear-spec');
 const info=make('div','mf-gear-spec-body'),wear=button(t('char.equip'),()=>{
   if(candidate)equip(candidate);
 });
 const unwear=button(t('char.unequip'),()=>{
   if(unequip&&current&&(current.slot==='shield'||current.slot==='armor'||current.slot==='cloak')&&current.worn&&!current.worn.fixed)unequip(current.slot);
 });
 unwear.className='mf-gear-swap';unwear.hidden=true;
 const swap=button(t('char.swap'),()=>{
   if(current&&!pinned&&current.alternatives.length)expand(current,false);
 });
 swap.className='mf-gear-swap';swap.hidden=true;
 const statWrap=make('div','mf-gear-stats-wrap');
 // 2026-12-02 (user): the description sits under the piece that was tapped, not at the far left over the
 // stats: it shares the picker's layer and is placed under the choice strip (or beside the slot).
 stats.replaceWith(statWrap);statWrap.append(stats);
 layer.append(choices,card);model.append(layer);
 card.setAttribute('role','dialog');card.setAttribute('aria-label',t('char.worn'));
 card.append(info,wear,swap,unwear);choices.setAttribute('role','group');
 let current=null,candidate=null,pinned=false,hold=0;
 card.hidden=choices.hidden=true;
 function cancelHold(){if(hold)win.clearTimeout(hold);hold=0;}
 function close(){
   cancelHold();current?.button.setAttribute('aria-expanded','false');
   pinned=false;current=candidate=null;card.hidden=choices.hidden=true;choices.replaceChildren();
 }
 function layout(){
   if(!current||(choices.hidden&&card.hidden))return;
   const area=layer.getBoundingClientRect(),box=current.button.getBoundingClientRect();
   let top=Math.max(0,Math.min(area.height,box.top-area.top)),under=top;
   if(!choices.hidden){
    const height=choices.offsetHeight;top=Math.max(0,Math.min(area.height-height,box.top-area.top+(box.height-height)/2));
    choices.style.top=top+'px';under=top+height+4;
   }
   if(card.hidden)return;
   // Under the strip (or level with the slot), centred on the tapped choice; above when no room below.
   const width=card.offsetWidth,height=card.offsetHeight,pick=candidate&&!choices.hidden?choices.querySelector('[aria-pressed="true"]'):null;
   const spot=(pick??(choices.hidden?null:choices))?.getBoundingClientRect?.();
   const centre=spot?spot.left-area.left+spot.width/2:current.side==='right'?area.width-width/2:width/2;
   card.style.left=Math.round(Math.max(0,Math.min(area.width-width,centre-width/2)))+'px';
   card.style.top=Math.round(under+height<=area.height||choices.hidden?Math.max(0,Math.min(area.height-height,under)):Math.max(0,top-height-4))+'px';
 }
 function describe(row,selectable=false){
   candidate=selectable?row:null;info.replaceChildren();wear.hidden=!candidate;
   swap.hidden=!!candidate||pinned||!(current?.alternatives?.length>0);
   unwear.hidden=!!candidate||!unequip||!current?.worn||current.worn.fixed||(current.slot!=='shield'&&current.slot!=='armor'&&current.slot!=='cloak');
   info.append(make('strong','',row?.name??current.label));
   if(!row)info.append(make('p','',t('char.empty')));
   if(row?.stat){
     info.append(make('p','',t('char.'+row.stat)+'  +'+row.value));
     if(selectable){
       const deltaCls=row.delta>0?'is-up':row.delta<0?'is-down':'';
       info.append(make('p',deltaCls,t('char.change')+'  '+(row.delta>0?'+':'')+row.delta));
     }
   }
   if(row?.note)info.append(make('p','',row.note));
   if(row?.broken)info.append(make('p','',t('char.repairAtSmith')));
   if(pinned&&!current.alternatives.length)info.append(make('p','',t('char.noReplacement')));
   wear.setAttribute('aria-label',candidate?t('char.equip')+' · '+row.name:t('char.equip'));
   card.setAttribute('aria-label',row?.name??current.label);card.hidden=false;
   for(const opt of choices.children)opt.setAttribute('aria-pressed',String(opt.dataset.gearId===candidate?.id));
   layout();
 }
 function inspect(slot){
   if(current!==slot)close();
   current=slot;describe(slot.worn);
 }
 function expand(slot,keyboard){
   inspect(slot);pinned=true;
   choices.replaceChildren();choices.dataset.side=slot.side;choices.setAttribute('aria-label',slot.label);
   for(const row of slot.alternatives){
     const preview=()=>describe(row,true),opt=button('',e=>{preview();if(e.detail===0)wear.focus();});
     opt.dataset.gearId=row.id;opt.setAttribute('aria-label',row.name);
     if(row.quality)opt.dataset.quality=row.quality;
     const ic=townItemIcon(doc,row.tradeId??row.icon);
     if(row.quality)ic.dataset.quality=row.quality;
     opt.append(ic);
     if(row.level>0)opt.append(make('small','mf-gear-lv','+'+row.level));
     opt.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')preview();});
     opt.addEventListener('focus',preview);choices.append(opt);
   }
   choices.hidden=!slot.alternatives.length;slot.button.setAttribute('aria-expanded','true');
   describe(slot.worn);layout();
   if(keyboard)choices.firstElementChild?.focus();
 }
 function bind(entry,slot,worn,label,side){
   const alternatives=items.filter(row=>row.slot===slot&&!row.worn&&(row.tradeId||row.style)&&row.quantity!==0)
     .sort((a,b)=>b.value-a.value||(b.level??0)-(a.level??0)).slice(0,3);
   const item={button:entry,slot,worn,label,side,alternatives};
   entry.setAttribute('aria-expanded','false');entry.setAttribute('aria-haspopup','dialog');
   entry.setAttribute('aria-label',label+' · '+(worn?.name??t('char.empty')));
   let contact=null,originX=0,originY=0,ignoreClick=false,touch=false;
   entry.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&(!pinned||current!==item))inspect(item);});
   entry.addEventListener('pointerleave',()=>{if(!pinned&&current===item)close();});
   entry.addEventListener('focus',()=>{if(!pinned&&contact===null)inspect(item);});
   entry.addEventListener('pointerdown',e=>{
     cancelHold();ignoreClick=false;touch=e.pointerType==='touch'||e.pointerType==='pen';
     if(!touch||e.isPrimary===false)return;
     contact=e.pointerId;originX=e.clientX;originY=e.clientY;
     hold=win.setTimeout(()=>{hold=0;ignoreClick=true;expand(item,false);},HOLD_MS);
   });
   entry.addEventListener('pointermove',e=>{
     if(contact===e.pointerId&&Math.hypot(e.clientX-originX,e.clientY-originY)>9){cancelHold();ignoreClick=true;}
   });
   entry.addEventListener('pointerup',()=>{cancelHold();contact=null;});
   entry.addEventListener('pointercancel',()=>{cancelHold();contact=null;ignoreClick=true;});
   entry.addEventListener('contextmenu',e=>{if(touch)e.preventDefault();});
   entry.addEventListener('keydown',()=>{touch=false;ignoreClick=false;});
   entry.addEventListener('click',e=>{
     if(ignoreClick){ignoreClick=false;return;}
     if(current===item&&pinned){close();return;}
     if(touch){
       if(current===item&&!pinned&&item.alternatives.length){expand(item,false);return;}
       close();inspect(item);
     }
     else expand(item,e.detail===0);
   });
 }
 function outside(e){if(!choices.contains(e.target)&&!card.contains(e.target)&&!left.contains(e.target)&&!right.contains(e.target))close();}
 dialog.addEventListener('pointerdown',outside,true);
 for(const col of [left,right])col.addEventListener('scroll',layout);
 return {bind,layout,escape(){if(card.hidden)return false;const anchor=current?.button;anchor?.focus();close();return true;},
   dispose(){close();dialog.removeEventListener('pointerdown',outside,true);for(const col of [left,right])col.removeEventListener('scroll',layout);}};
}
