import {language,t} from './i18n.js';
import {townItemIcon} from './town-item-art.js';

// Level-up banner and quest-reward chips (2026-11-27). DOM is built once; a show writes
// text and two CSS variables, the CSS animations do the rest (transform/opacity only).
// Counting numbers write a text node only when the shown integer changes.
export const REWARD_CHIP_LIMIT=4;
export const COUNT_SECONDS=.7;
// The boss-clear banner (2026-12-02, user: a showy message in the middle of the screen when the witch is
// cleared, her rewards under it like items in the bag). Slots: experience, gold, then items.
export const BOSS_SLOT_LIMIT=6;
const BOSS_NAME=Object.freeze({elena:['cine.witch','cine.elena']});
const ARMOR_ICON=Object.freeze({leather:'leather-coat'});

export function createRewardHud({doc,mount=doc.body,icon=townItemIcon}){
 const make=(tag,className,parent)=>{const node=doc.createElement(tag);if(className)node.className=className;parent?.append(node);return node;};
 const root=make('div','v03-reward-fx');root.dataset.v03RewardFx='';
 const edge=make('div','v03-lvup-edge',root);edge.hidden=true;edge.setAttribute('aria-hidden','true');
 const banner=make('section','v03-lvup',root);banner.hidden=true;
 banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');
 const rays=make('div','v03-lvup-rays',banner);rays.setAttribute('aria-hidden','true');
 const title=make('strong','v03-lvup-title',banner),level=make('span','v03-lvup-level',banner);
 const bar=make('div','v03-lvup-bar',banner),fill=make('i','v03-lvup-fill',bar);make('i','v03-lvup-flare',bar);
 bar.setAttribute('aria-hidden','true');
 const stats=make('ul','v03-lvup-stats',banner),statRows=[make('li','',stats),make('li','',stats),make('li','',stats)];
 const hint=make('small','v03-lvup-hint',banner);
 const strip=make('section','v03-reward',root);strip.hidden=true;strip.setAttribute('aria-hidden','true');
 make('div','v03-reward-rays',strip);
 const chipList=make('ul','v03-reward-chips',strip),chips=[];
 for(let i=0;i<REWARD_CHIP_LIMIT;i++){
  const li=make('li','v03-reward-chip',chipList),art=make('span','v03-reward-icon',li),value=make('b','v03-reward-value',li);
  li.style.setProperty('--i',String(i));li.hidden=true;
  chips.push({li,art,value,artKey:null,target:0,shown:-1,format:null,text:''});
 }
 const bossBand=make('div','v03-boss-band',root);bossBand.hidden=true;bossBand.setAttribute('aria-hidden','true');
 const boss=make('section','v03-boss',root);boss.hidden=true;boss.setAttribute('role','status');boss.setAttribute('aria-live','polite');
 for(const name of ['v03-boss-rays','v03-boss-ring','v03-boss-streak'])make('div',name,boss).setAttribute('aria-hidden','true');
 // A chapter opened (0.4): the face of the one it is about, in a moon.
 const bossFace=make('span','v03-boss-face',boss),bossPicture=make('img','',bossFace);bossFace.hidden=true;bossFace.setAttribute('aria-hidden','true');bossPicture.alt='';bossPicture.decoding='async';
 const bossKicker=make('small','v03-boss-kicker',boss),bossTitle=make('strong','v03-boss-title',boss),bossName=make('span','v03-boss-name',boss);
 const bossRewards=make('div','v03-boss-rewards',boss),bossLabel=make('small','v03-boss-label',bossRewards),slotList=make('ul','v03-boss-slots',bossRewards),slots=[];
 for(let i=0;i<BOSS_SLOT_LIMIT;i++){
  const li=make('li','v03-boss-slot',slotList),cell=make('span','v03-boss-cell',li),art=make('span','v03-boss-art',cell),count=make('b','v03-boss-count',cell),name=make('small','v03-boss-item',li);
  li.style.setProperty('--i',String(i));li.hidden=true;
  slots.push({li,art,count,name,artKey:null,target:0,shown:-1,counts:false});
 }
 mount.append(root);
 const write=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
 const number=n=>n.toLocaleString(language());
 let ratioFrom=-1,ratioTo=-1,countAge=0,counting=false,bossCountAge=0,bossCounting=false;
 const BOSS_COUNT_DELAY=1.1;

 // hp, attack: what the reached levels added (1127-combat); a row only for a value that rose.
 function setLevel({level:value,points=0,cap=20,ratio=0,fromRatio=0,hp=0,attack=0}){
  write(title,t('levelup.title'));
  write(level,t('levelup.level',{level:value}));
  const rows=[];
  if(hp>0&&attack>0)rows.push(t('levelup.growth',{hp,attack}));else if(hp>0)rows.push(t('levelup.hp',{n:hp}));else if(attack>0)rows.push(t('levelup.attack',{n:attack}));
  if(points>0)rows.push(t('levelup.points',{n:points}));
  if(value>=cap)rows.push(t('levelup.max'));
  for(let i=0;i<statRows.length;i++){const text=rows[i]??'';write(statRows[i],text);statRows[i].hidden=!text;}
  write(hint,points>0?t('levelup.hint'):'');hint.hidden=!(points>0);
  const from=value>=cap?1:Math.max(0,Math.min(1,fromRatio)),to=value>=cap?1:Math.max(0,Math.min(1,ratio));
  if(from!==ratioFrom){ratioFrom=from;bar.style.setProperty('--lv-from',from.toFixed(3));}
  if(to!==ratioTo){ratioTo=to;bar.style.setProperty('--lv-to',to.toFixed(3));}
  fill.dataset.full=value>=cap?'1':'0';
 }
 function setArt(chip,key){
  if(chip.artKey===key)return;chip.artKey=key;
  if(key==='gold'){chip.art.replaceChildren();chip.art.className='v03-reward-icon is-gold';chip.art.textContent='G';}
  else if(key==='xp'){chip.art.replaceChildren();chip.art.className='v03-reward-icon is-xp';chip.art.textContent='✦';}
  else{chip.art.className='v03-reward-icon is-item';chip.art.replaceChildren(icon(doc,key));}
 }
 function paint(chip,value){
  if(chip.shown===value)return;chip.shown=value;
  write(chip.value,chip.format?chip.format(value):chip.text);
 }
 function setSlotArt(slot,key){
  if(slot.artKey===key)return;slot.artKey=key;
  if(key==='gold'){slot.art.replaceChildren();slot.art.className='v03-boss-art is-gold';slot.art.textContent='G';}
  else if(key==='xp'){slot.art.replaceChildren();slot.art.className='v03-boss-art is-xp';slot.art.textContent='✦';}
  else{slot.art.className='v03-boss-art is-item';slot.art.textContent='';slot.art.replaceChildren(icon(doc,key));}
 }
 function paintSlot(slot,value){
  if(slot.shown===value)return;slot.shown=value;
  write(slot.count,slot.counts?number(value):'×'+value);
 }
 return {root,banner,edge,strip,chips,boss,bossBand,slots,
  // A level reached; reduced: the CSS reads html[data-mf-motion].
  showLevel(event){setLevel(event);edge.hidden=false;banner.hidden=false;},
  // More levels during the first moments of a banner: the text follows, the animation does not restart.
  updateLevel(event){setLevel(event);},
  hideLevel(){banner.hidden=true;edge.hidden=true;},
  // summary: {gold,xp,potions,armor}. Gold and experience count up; items pop in.
  showReward({gold=0,xp=0,potions=0,armor=null}={}){
   const rows=[];
   if(gold>0)rows.push(['gold',gold,n=>'+'+t('reward.gold',{n:number(n)})]);
   if(xp>0)rows.push(['xp',xp,n=>t('reward.xp',{n:number(n)})]);
   if(potions>0)rows.push(['potion',0,null,t('reward.potions',{n:potions})]);
   if(armor&&ARMOR_ICON[armor])rows.push([ARMOR_ICON[armor],0,null,t('reward.armor.'+armor)]);
   if(!rows.length)return false;
   for(let i=0;i<chips.length;i++){
    const chip=chips[i],row=rows[i];chip.li.hidden=!row;if(!row)continue;
    setArt(chip,row[0]);chip.target=row[1];chip.format=row[2];chip.text=row[3]??'';chip.shown=-1;paint(chip,chip.format?0:chip.target);
   }
   countAge=0;counting=true;strip.hidden=false;return true;
  },
  hideReward(){strip.hidden=true;counting=false;},
  // summary: {boss, gold, xp, potions, armor, items:{id:n}}. Experience and gold count up; items pop in
  // as cells with their count, like the bag's. Returns false when there is nothing to name.
  showBoss({boss:id='elena',gold=0,xp=0,potions=0,armor=null,items=null}={}){
   const keys=BOSS_NAME[id];if(!keys)return false;
   delete boss.dataset.tone;delete bossBand.dataset.tone;boss.style.animationDuration='';bossBand.style.animationDuration='';slotList.hidden=false;
   write(bossKicker,t('boss.kicker'));write(bossTitle,t('boss.clear'));write(bossName,keys.map(key=>t(key)).join(' '));write(bossLabel,t('boss.rewards'));
   const rows=[];
   if(xp>0)rows.push(['xp',xp,true,t('boss.xp')]);
   if(gold>0)rows.push(['gold',gold,true,t('boss.gold')]);
   if(potions>0)rows.push(['potion',potions,false,t('item.potion')]);
   if(armor&&ARMOR_ICON[armor])rows.push([ARMOR_ICON[armor],1,false,t('item.'+ARMOR_ICON[armor])]);
   if(items)for(const key in items)if(items[key]>0)rows.push([key,items[key],false,t('item.'+key)]);
   for(let i=0;i<slots.length;i++){
    const slot=slots[i],row=rows[i];slot.li.hidden=!row;if(!row)continue;
    setSlotArt(slot,row[0]);slot.target=row[1];slot.counts=row[2];slot.shown=-1;paintSlot(slot,slot.counts?0:slot.target);write(slot.name,row[3]);
   }
   bossRewards.hidden=!rows.length;bossCountAge=0;bossCounting=rows.some(row=>row[2]);bossBand.hidden=false;boss.hidden=false;return true;
  },
  // Special quest accept / clear banner (2026-12-09, user: crimson variant matching boss-clear style).
  showSpecial({kind='accept',title:name='',subtitle='',gold=0,xp=0,potions=0,armor=null,items=null}={}){
   if(!name)return false;
   const done=kind==='done';
   boss.dataset.tone='crimson';bossBand.dataset.tone='crimson';
   const dur=done?'4.8s':'3.8s';boss.style.animationDuration=dur;bossBand.style.animationDuration=dur;
   write(bossKicker,t('special.kicker'));
   write(bossTitle,t(done?'special.clear':'special.accept'));
   write(bossName,name);
   if(!done){
    slotList.hidden=true;
    for(let i=0;i<slots.length;i++)slots[i].li.hidden=true;
    write(bossLabel,subtitle??'');
    bossRewards.hidden=!subtitle;
    bossCountAge=0;bossCounting=false;bossBand.hidden=false;boss.hidden=false;return true;
   }
   slotList.hidden=false;
   write(bossLabel,t('boss.rewards'));
   const rows=[];
   if(xp>0)rows.push(['xp',xp,true,t('boss.xp')]);
   if(gold>0)rows.push(['gold',gold,true,t('boss.gold')]);
   if(potions>0)rows.push(['potion',potions,false,t('item.potion')]);
   if(armor&&ARMOR_ICON[armor])rows.push([ARMOR_ICON[armor],1,false,t('item.'+ARMOR_ICON[armor])]);
   if(items)for(const key in items)if(items[key]>0)rows.push([key,items[key],false,t('item.'+key)]);
   for(let i=0;i<slots.length;i++){
    const slot=slots[i],row=rows[i];slot.li.hidden=!row;if(!row)continue;
    setSlotArt(slot,row[0]);slot.target=row[1];slot.counts=row[2];slot.shown=-1;paintSlot(slot,slot.counts?0:slot.target);write(slot.name,row[3]);
   }
   bossRewards.hidden=!rows.length;bossCountAge=0;bossCounting=rows.some(row=>row[2]);bossBand.hidden=false;boss.hidden=false;return true;
  },
  // A chapter opened: {kicker, title, name, hint, picture, seconds}. The boss banner's place, in moonlight, with a face and no slots.
  showUnlock({kicker='',title:head='',name='',hint:note='',picture=null,seconds=7}={}){
   if(!head)return false;
   boss.dataset.tone='moon';bossBand.dataset.tone='moon';boss.style.animationDuration=bossBand.style.animationDuration=seconds+'s';
   if(picture&&bossPicture.getAttribute('src')!==picture)bossPicture.setAttribute('src',picture);bossFace.hidden=!picture;
   write(bossKicker,kicker);write(bossTitle,head);write(bossName,name);write(bossLabel,note);
   slotList.hidden=true;for(const slot of slots)slot.li.hidden=true;bossRewards.hidden=!note;bossCounting=false;bossBand.hidden=false;boss.hidden=false;return true;
  },
  hideBoss(){boss.hidden=true;bossBand.hidden=true;bossFace.hidden=true;delete boss.dataset.tone;delete bossBand.dataset.tone;slotList.hidden=false;bossCounting=false;},
  tick(dt){
   if(bossCounting){
    // The numbers start once the cells have popped in (v03-boss-slot's delay).
    bossCountAge+=dt;const k=Math.max(0,Math.min(1,(bossCountAge-BOSS_COUNT_DELAY)/COUNT_SECONDS)),ease=1-(1-k)*(1-k)*(1-k);
    for(const slot of slots)if(!slot.li.hidden&&slot.counts)paintSlot(slot,Math.round(slot.target*ease));
    if(k>=1)bossCounting=false;
   }
   if(!counting)return;
   countAge+=dt;const k=Math.min(1,countAge/COUNT_SECONDS),ease=1-(1-k)*(1-k)*(1-k);
   for(const chip of chips)if(!chip.li.hidden&&chip.format)paint(chip,Math.round(chip.target*ease));
   if(k>=1)counting=false;
  },
  get counting(){return counting;},
  dispose(){root.remove();},
 };
}
