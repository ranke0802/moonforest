import {TOWN_ITEMS,itemPicture} from './town-items.js';

const enabled=new URLSearchParams(globalThis.location?.search??'').get('itemIcons')!=='0';
let stylesheet;const SAINT_ART=new Set(['saint-emblem','saint-emblem-broken','saint-robe']);

export function townItemIcon(doc,id){
 const el=doc.createElement('span');
 el.setAttribute('aria-hidden','true');
 // Elena's own two things (party-gear.js): not in the catalog, drawn with pictures of their own (character-menu.css).
 if(enabled&&SAINT_ART.has(id)){el.className='mf-town-item-icon';el.dataset.itemIcon=el.dataset.itemId=id;return el;}
 const item=TOWN_ITEMS[id];
 if(!enabled||!item){
  const glyph=item?.slot==='sword'?'sword':item?.slot==='shield'?'shield':item?.quick?'potion':null;
  el.className=glyph?'commercial-icon commercial-icon-'+glyph:'mf-menu-blank';
  if(!glyph)el.textContent='◇';
  return el;
 }
 el.className='mf-town-item-icon';
 el.dataset.itemIcon=itemPicture(id);el.dataset.itemId=id; // the picture (a quest item may borrow one) and the item itself
 if(typeof document!=='undefined'&&!stylesheet){
  stylesheet=import('./town-item-icons.css').catch(error=>{
   stylesheet=null;
   console.warn('[MoonForest 0.4] item artwork unavailable',error);
  });
 }
 return el;
}

// quality (crafted gear, town-items.js QUALITY): its frame colour in every list (v03.css [data-quality]).
export function townEquipmentIcon(doc,id,level,quality=null){
 const frame=doc.createElement('span'),badge=doc.createElement('b');
 frame.className='mf-equipment-icon';if(quality)frame.dataset.quality=quality;
 frame.setAttribute('aria-hidden','true');
 badge.textContent='+'+level;
 frame.append(townItemIcon(doc,id),badge);
 return frame;
}
