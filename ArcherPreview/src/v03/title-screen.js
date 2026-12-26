// Title screen DOM. Opacity/transform transitions only; no per-frame work.
import {t} from './i18n.js';
import {chapterPanel,chapterWords} from './chapter-select.js';
import {createDrawingVeil} from './drawing-veil.js';
const MENU=['new','load','gallery','settings','quit'];
export const CREDIT_LINKS=Object.freeze([
 Object.freeze({id:'audioPage',href:'./audio-credits.html',key:'credits.audioPage',lang:'ko'}),
 Object.freeze({id:'audioText',href:'./AUDIO_CREDITS.txt',key:'credits.audioText',lang:'en'}),
 Object.freeze({id:'horseAudio',href:'./v03/horse-audio-r1/AUDIO_CREDITS.txt',key:'credits.horseAudio',lang:'en'}),
 Object.freeze({id:'licenses',href:'./THIRD_PARTY_LICENSES.txt',key:'credits.licenses',lang:'en'}),
 Object.freeze({id:'notice',href:'./NOTICE.txt',key:'credits.notice',lang:'en'}),
]);
// Set once the title's world has been fully drawn on this browser.
export const WORLD_DRAWN_KEY='moonforest:world-drawn:v1';
const el=(doc,tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
export function formatPlayTime(seconds){
 const total=Math.max(0,Math.floor(Number(seconds)||0)),h=Math.floor(total/3600),m=Math.floor(total%3600/60);
 return h?t('time.hm',{h,m}):t('time.m',{m});
}
// describe(meta) → {title,place} in the current language (saved records keep
// language-free keys; the Korean text stored beside them is the fallback).
export function slotSummary(meta,describe=null){
 if(!meta?.used)return {title:t('slot.empty'),detail:t('slot.emptyDetail')};
 const text=describe?.(meta)??{};
 return {title:t('slot.title',{chapter:meta.chapter||1,title:text.title||meta.title||t('slot.journey')}),detail:[text.place??meta.place,`Lv.${meta.level||1}`,formatPlayTime(meta.playSeconds)].filter(Boolean).join(' · ')};
}
// continued(): the record "이어하기" continues (slot meta), or null when there is none.
export function createTitleScreen({doc,mount=doc.body,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),onAction=()=>{},version='MoonForest 0.4',describe=null,continued=()=>null}){
 const layer=el(doc,'section','v03-title');layer.hidden=true;layer.dataset.v03Layer='title';
 const shade=el(doc,'div','v03-title-shade'),inner=el(doc,'div','v03-title-inner');
 const head=el(doc,'header','v03-title-head');
 const crest=el(doc,'div','v03-title-crest');crest.setAttribute('aria-hidden','true');
 crest.innerHTML='<svg viewBox="0 0 236 2" width="236" height="2" preserveAspectRatio="none" shape-rendering="crispEdges" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="v03-crest-fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#cfb77b" stop-opacity=".8"/><stop offset="48%" stop-color="#cfb77b" stop-opacity=".44"/><stop offset="100%" stop-color="#cfb77b" stop-opacity="0"/></linearGradient></defs><rect x="0" y="0" width="4" height="2" fill="#f0d99e"/><rect x="8" y="0" width="228" height="2" fill="url(#v03-crest-fade)"/></svg>';
 const kicker=el(doc,'p','v03-title-kicker'),sub=el(doc,'p','v03-title-sub');
 head.append(kicker,el(doc,'h1','v03-title-logo','MOONFOREST'),crest,sub);
 const menu=el(doc,'nav','v03-menu');
 const buttons=new Map();
 for(const id of MENU){const button=el(doc,'button','v03-menu-item');button.type='button';button.dataset.action=id;menu.append(button);buttons.set(id,button);}
 // 2026-11-26 (audit): with a record, "이어하기" comes first and names what it
 // continues; without one it is not in the menu at all, and "새로하기" is first.
 const resume=el(doc,'button','v03-menu-item v03-menu-continue');resume.type='button';resume.dataset.action='continue';
 const resumeLabel=el(doc,'span','v03-menu-label'),resumeDetail=el(doc,'small','v03-menu-detail');resume.append(resumeLabel,resumeDetail);
 let resumeMeta=null;
 function setContinue(meta){
  resumeMeta=meta?.used?meta:null;
  if(!resumeMeta){resume.remove();return;}
  const summary=slotSummary(resumeMeta,describe),place=describe?.(resumeMeta)?.place??resumeMeta.place;
  resumeLabel.textContent=t('menu.continue');resumeDetail.textContent=[summary.title,place].filter(Boolean).join(' · ');
  resume.setAttribute('aria-label',t('menu.continueAria',{record:resumeDetail.textContent}));
  if(resume.parentNode!==menu||menu.firstChild!==resume)menu.prepend(resume);
 }
 const foot=el(doc,'footer','v03-title-foot');
 foot.style.display='flex';foot.style.alignItems='center';foot.style.gap='8px';foot.style.flexWrap='wrap';
 const footVersion=el(doc,'span','v03-foot-version',`${version} · HYProduct`);
 const footSep=el(doc,'span','v03-foot-sep','·');footSep.setAttribute('aria-hidden','true');
 const footCredits=el(doc,'button','v03-foot-credits');footCredits.type='button';footCredits.dataset.creditsTrigger='footer';
 footCredits.style.textDecoration='underline';footCredits.style.textUnderlineOffset='3px';footCredits.style.letterSpacing='inherit';
 foot.append(footVersion,footSep,footCredits);
 inner.append(head,menu,foot);
 const panel=el(doc,'div','v03-panel');panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
 const updateBtn=el(doc,'button','v03-title-update');updateBtn.type='button';updateBtn.hidden=true;updateBtn.dataset.action='apply-update';
 const updateDot=el(doc,'span','v03-title-update-dot');updateDot.setAttribute('aria-hidden','true');
 const updateLabel=el(doc,'span','v03-title-update-label');
 updateBtn.append(updateDot,updateLabel);
 let updateHandler=null,updating=false;
 updateBtn.addEventListener('click',()=>{
  if(disposed||updating||updateBtn.hidden||!panel.hidden||layer.classList.contains('is-leaving'))return;
  updating=true;updateBtn.disabled=true;updateLabel.textContent=t('title.updating');
  try{updateHandler?.();}catch{updating=false;updateBtn.disabled=false;updateLabel.textContent=t('title.updateAvailable');}
 });
 const black=el(doc,'div','v03-title-black');
 layer.append(shade,inner,updateBtn,panel,black);mount.append(layer);
 // While the scene is drawn behind the black: the cosmic cut seen by the pointer's light, and progress.
 // A world drawn once before (kept in the browser) is "unfolded" the next time.
 const drawnBefore=(()=>{try{return doc.defaultView?.localStorage?.getItem(WORLD_DRAWN_KEY)==='1';}catch{return false;}})();
 const veil=createDrawingVeil({doc,mount:layer,first:!drawnBefore,label:first=>t(first?'title.drawingFirst':'title.drawingAgain'),memory:()=>t('title.drawingMemory'),left:n=>t('title.drawingLeft',{n})});
 layer.insertBefore(veil.element,inner);
 // All visible words come from the language pack; relabel() reapplies them.
 function label(){
  layer.setAttribute('aria-label',t('title.aria'));layer.dataset.drawing=t('title.drawing');veil?.relabel();menu.setAttribute('aria-label',t('title.menu'));
  kicker.textContent=t('title.kicker');kicker.hidden=!kicker.textContent;sub.textContent=t('title.sub');
  // 새로하기 / 불러오기 (user, 2026-11-24 21:07): both go slot → chapter.
  for(const [id,button] of buttons)button.textContent=t('menu.'+id);
  footCredits.textContent=t('credits.title');
  updateLabel.textContent=t(updating?'title.updating':'title.updateAvailable');
  if(resumeMeta)setContinue(resumeMeta);
 }
 label();
 let disposed=false,panelClose=null,lastFocus=null;
 function buildCreditsSection({heading=true}={}){
  const section=el(doc,'section','v03-credits-section');
  section.setAttribute('aria-label',t('credits.title'));
  if(heading){
   section.style.margin='12px 0 14px';section.style.paddingTop='10px';section.style.borderTop='1px solid var(--mf-line-soft,#c9b98066)';
   const title=el(doc,'p','v03-credits-heading',t('credits.title'));
   title.style.margin='0 0 6px';title.style.fontSize='13px';title.style.letterSpacing='.08em';title.style.color='var(--v03-gold,#cfb77b)';
   section.append(title);
  }else{
   section.style.margin='0 0 16px';
  }
  const list=el(doc,'ul','v03-credits-links');
  list.style.display='flex';list.style.flexWrap='wrap';list.style.gap='6px 14px';list.style.margin='0';list.style.padding='0';list.style.listStyle='none';list.style.fontSize='13px';list.style.lineHeight='1.55';
  for(const item of CREDIT_LINKS){
   const li=el(doc,'li'),link=el(doc,'a','v03-credit-link',t(item.key));
   link.href=item.href;link.target='_blank';link.rel='noopener';
   if(item.lang)link.setAttribute('hreflang',item.lang);
   link.dataset.creditId=item.id;
   link.style.color='var(--mf-gold-hi,#e2c994)';link.style.textDecoration='underline';link.style.textUnderlineOffset='3px';
   li.append(link);list.append(li);
  }
  section.append(list);
  return section;
 }
 function showCredits(){
  return openPanel((box,close)=>{
   box.append(el(doc,'h2','v03-panel-title',t('credits.title')),el(doc,'p','v03-panel-note',t('credits.note')),buildCreditsSection({heading:false}));
   const back=el(doc,'button','v03-panel-back',t('panel.back'));back.type='button';back.addEventListener('click',()=>close(null));
   box.append(back);
  });
 }
 footCredits.addEventListener('click',()=>{
  if(disposed||!panel.hidden||layer.classList.contains('is-leaving'))return;
  void showCredits();
 });
 // 2026-11-20 (user): no entry is boxed when the title comes up. The box and
 // its marker show once the menu is moved with the keys (arrows, or W/S; A/D
 // and left/right only wake it), and go again when the pointer takes over.
 // The layer itself holds the focus until then, so the keys reach it.
 layer.tabIndex=-1;
 const NAV={ArrowDown:1,ArrowUp:-1,KeyS:1,KeyW:-1,ArrowRight:0,ArrowLeft:0,KeyD:0,KeyA:0};
 const focusFirst=()=>{layer.classList.remove('is-keyed');layer.focus?.({preventScroll:true});};
 const unkey=()=>{if(layer.classList.contains('is-keyed'))layer.classList.remove('is-keyed');};
 layer.addEventListener('pointermove',unkey);layer.addEventListener('pointerdown',unkey);
 function closePanel(result=null){
  if(panel.hidden)return;panel.hidden=true;panel.replaceChildren();layer.classList.remove('has-panel');
  const done=panelClose;panelClose=null;lastFocus?.focus?.({preventScroll:true});lastFocus=null;done?.(result);
 }
 function openPanel(build,{focusLast=false}={}){
  closePanel(null);
  return new Promise(resolve=>{
   panelClose=resolve;lastFocus=doc.activeElement;panel.replaceChildren();
   const box=el(doc,'div','v03-panel-box'),marked=build(box,closePanel);panel.append(box);panel.hidden=false;layer.classList.add('has-panel');
   const btns=[...box.querySelectorAll('button:not([disabled])')];
   // build may name the entry to start on (a chapter that has just opened).
   (btns.includes(marked)?marked:focusLast?btns.at(-1):btns[0])?.focus?.({preventScroll:true});
  });
 }
 menu.addEventListener('click',event=>{
  const button=event.target.closest?.('button[data-action]');
  if(!button||button.disabled||disposed||!panel.hidden||layer.classList.contains('is-leaving'))return;
  onAction(button.dataset.action);
 });
 // Heard on the document: the game canvas takes the focus once the scene is
 // up (seen 2026-11-20), and the keys would never reach the layer.
 const onKey=event=>{
  if(disposed||layer.hidden||layer.classList.contains('is-leaving')||doc.querySelector('dialog[open]'))return;
  const tag=event.target?.tagName;if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')return;
  if(event.key==='Tab'){
   if(!panel.hidden){
    const focusables=[...panel.querySelectorAll('button,a[href],input,select,[tabindex]')].filter(node=>!node.disabled&&!node.hidden&&node.getAttribute('tabindex')!=='-1');
    if(focusables.length){
     const at=focusables.indexOf(doc.activeElement);
     const next=event.shiftKey?(at<=0?focusables.length-1:at-1):(at<0||at>=focusables.length-1?0:at+1);
     event.preventDefault();layer.classList.add('is-keyed');focusables[next].focus?.({preventScroll:true});
    }
   }else layer.classList.add('is-keyed');
   return;
  }
  if(event.key==='Escape'&&!panel.hidden){event.preventDefault();closePanel(null);return;}
  const step=NAV[event.code]??NAV[event.key];if(step===undefined||event.ctrlKey||event.metaKey||event.altKey)return;
  const scope=panel.hidden?menu:panel,items=[...scope.querySelectorAll('button:not([disabled])')];if(!items.length)return;
  event.preventDefault();layer.classList.add('is-keyed');
  // Nothing marked yet: the first press marks the first entry.
  const at=items.indexOf(doc.activeElement),next=(at+step+items.length)%items.length;
  items[at<0?0:next].focus?.({preventScroll:true});
 };
 doc.addEventListener('keydown',onKey);
 return {
  element:layer,
  get visible(){return !layer.hidden;},
  relabel:label,
  show(){if(disposed)return;try{setContinue(continued());}catch{setContinue(null);}layer.hidden=false;layer.classList.remove('is-leaving');void layer.offsetWidth;layer.classList.add('is-shown');if(!layer.classList.contains('scene-ready'))veil.start();focusFirst();},
  // The scene behind becomes visible only once it is really ready.
  setSceneReady(value){layer.classList.toggle('scene-ready',!!value);if(value){veil.setProgress(1,0);veil.stop();try{doc.defaultView?.localStorage?.setItem(WORLD_DRAWN_KEY,'1');}catch{/* told again next time */}}},
  // The menu alone, the world behind it black (boot-attract.js CURTAIN).
  setCurtain(on){layer.classList.toggle('is-curtained',!!on);},
  // Preparation progress for the black title (ratio 0..1, things still being prepared).
  setProgress(ratio,remaining){veil.setProgress(ratio,remaining);},
  get veil(){return veil;},
  setEnabled(action,enabled){const button=buttons.get(action);if(button)button.disabled=!enabled;},
  setContinue,
  // Fades the whole screen to black, then hides the layer. The caller swaps
  // the stage while it is black.
  async leave(){
   if(disposed||layer.hidden)return;closePanel(null);layer.classList.add('is-leaving');await wait(700);
  },
  hide(){layer.hidden=true;layer.classList.remove('is-shown','is-leaving');},
  chooseChapter(options){return openPanel((box,close)=>chapterPanel({doc,box,close,...options}));},
  // Returns the chosen slot number, or null. With `transfer`, filled slots
  // offer export and empty ones restore: those resolve {transfer,slot}.
  chooseSlot({mode,index,bootSlot,transfer=false,notice=null}){
   return openPanel((box,close)=>{
    box.append(el(doc,'h2','v03-panel-title',mode==='chapters'?chapterWords().menu:t(mode==='new'?'menu.new':'menu.load')));
    // With nothing to continue, the notice below says so; "pick a record" would contradict it.
    if(mode!=='chapters'&&!(mode==='load'&&!index.some(meta=>meta.used)))box.append(el(doc,'p','v03-panel-note',t(mode==='new'?'panel.newNote':'panel.loadNote')));
    if(notice?.text){const line=el(doc,'p','v03-transfer-notice'+(notice.tone==='error'?' is-error':''),notice.text);line.setAttribute('role',notice.tone==='error'?'alert':'status');box.append(line);}
    const list=el(doc,'div','v03-slots');if(transfer&&mode!=='chapters')list.classList.add('has-transfer');
    for(const meta of index){
     const summary=slotSummary(meta,describe),button=el(doc,'button','v03-slot');button.type='button';button.dataset.slot=String(meta.slot);
     button.disabled=mode==='load'&&!meta.used;
     button.append(el(doc,'span','v03-slot-number',String(meta.slot)),el(doc,'strong','v03-slot-title',summary.title),el(doc,'small','v03-slot-detail',mode==='load'&&!meta.used?t('slot.none'):summary.detail));
     if(meta.slot===bootSlot&&meta.used)button.classList.add('is-current');
     button.addEventListener('click',()=>close(meta.slot));
     if(transfer&&mode!=='chapters'){
      const kind=meta.used?'export':'restore',row=el(doc,'div','v03-slot-row'),act=el(doc,'button','v03-slot-transfer',t('transfer.'+kind));
      act.type='button';act.dataset.transfer=kind;act.dataset.transferSlot=String(meta.slot);act.setAttribute('aria-label',t('transfer.'+kind+'Aria',{slot:meta.slot}));
      act.addEventListener('click',()=>close({transfer:kind,slot:meta.slot}));
      if(meta.used){
       const actions=el(doc,'div','v03-slot-actions'),del=el(doc,'button','v03-slot-transfer',t('transfer.delete'));
       del.type='button';del.dataset.transfer='delete';del.dataset.transferSlot=String(meta.slot);del.setAttribute('aria-label',t('transfer.deleteAria',{slot:meta.slot}));
       del.addEventListener('click',()=>close({transfer:'delete',slot:meta.slot}));
       actions.append(act,del);row.append(button,actions);
      }else row.append(button,act);
      list.append(row);
     }else list.append(button);
    }
    const back=el(doc,'button','v03-panel-back',t('panel.back'));back.type='button';back.addEventListener('click',()=>close(null));
    box.append(list,back);
   });
  },
  confirm({title,message,accept=t('confirm.ok'),cancel=t('confirm.cancel')}){
   return openPanel((box,close)=>{
    box.classList.add('is-confirm');box.append(el(doc,'h2','v03-panel-title',title),el(doc,'p','v03-panel-note',message));
    const row=el(doc,'div','v03-panel-actions'),no=el(doc,'button','v03-panel-back',cancel),yes=el(doc,'button','v03-panel-accept',accept);
    no.type=yes.type='button';no.addEventListener('click',()=>close(false));yes.addEventListener('click',()=>close(true));row.append(yes,no);box.append(row);
   },{focusLast:true}).then(value=>value===true);
  },
  showGallery({sections}){
   return openPanel((box,close)=>{
    box.append(el(doc,'h2','v03-panel-title',t('gallery.title')));
    const list=el(doc,'div','v03-gallery');
    for(const section of sections){
     const row=el(doc,'section','v03-gallery-row');row.dataset.category=section.id;
     row.append(el(doc,'strong','',section.label));
     if(section.note)row.append(el(doc,'small','',section.note));
     else{
      row.append(el(doc,'small','',`${section.entries.length} / ${section.total}`));
      if(section.entries.length){
       const entries=el(doc,'ul','v03-gallery-entries');
       for(const entry of section.entries){
        const item=el(doc,'li');
        if(entry.image){const image=el(doc,'img');image.alt='';image.loading='lazy';image.src=entry.image;item.append(image);}
        item.append(el(doc,'span','',entry.label));entries.append(item);
       }
       row.append(entries);
      }else row.classList.add('is-locked');
     }
     list.append(row);
    }
    box.append(list,el(doc,'p','v03-panel-note',t('gallery.note')));
    const back=el(doc,'button','v03-panel-back',t('panel.back'));back.type='button';back.addEventListener('click',()=>close(null));box.append(back);
   });
  },
  // Settings: language list (current one marked) and the game's own settings.
  // Resolves {language:id} | {game:true} | null.
  showSettings({languages,current}){
   return openPanel((box,close)=>{
    box.append(el(doc,'h2','v03-panel-title',t('settings.title')),el(doc,'p','v03-panel-note',t('settings.language')));
    const list=el(doc,'div','v03-slots v03-languages');
    for(const language of languages){
     const button=el(doc,'button','v03-slot v03-language',language.label);button.type='button';button.lang=language.html;button.dataset.language=language.id;
     if(language.id===current){button.classList.add('is-current');button.setAttribute('aria-current','true');}
     // Pressed, chosen state first; the reload follows a moment later.
     button.addEventListener('click',async()=>{if(language.id===current){close(null);return;}if(list.classList.contains('is-done'))return;list.classList.add('is-done');button.classList.add('is-chosen');await wait(550);close({language:language.id});});list.append(button);
    }
    const game=el(doc,'button','v03-slot v03-settings-game',t('settings.game'));game.type='button';game.addEventListener('click',()=>close({game:true}));
    const back=el(doc,'button','v03-panel-back',t('panel.back'));back.type='button';back.addEventListener('click',()=>close(null));
    box.append(list,el(doc,'p','v03-panel-note',t('settings.languageNote')),game,buildCreditsSection(),back);
   });
  },
  showCredits,
  // A panel in the title's own look (save-transfer.js builds its steps here).
  panel:build=>openPanel(build),
  // One calm line in the title's corner, under any panel (null removes it).
  setNotice(text){
   let line=layer.querySelector('.v03-title-notice');
   if(!text){line?.remove();return;}
   if(!line){line=el(doc,'p','v03-title-notice');line.setAttribute('role','status');layer.insertBefore(line,panel);}
   if(line.textContent!==text)line.textContent=text;
  },
  setUpdateAvailable(available,onApply=null){
   updateHandler=available?onApply:null;
   if(!available){updating=false;updateBtn.hidden=true;updateBtn.disabled=false;return;}
   updating=false;updateBtn.disabled=false;
   updateLabel.textContent=t('title.updateAvailable');
   updateBtn.hidden=false;
  },
  closePanel:()=>closePanel(null),
  dispose(){if(disposed)return;disposed=true;doc.removeEventListener('keydown',onKey);closePanel(null);veil.dispose();layer.remove();},
 };
}
