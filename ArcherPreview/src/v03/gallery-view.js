// The title's gallery as it is seen (title-screen.js showGallery; what is found: gallery.js): small pictures in a grid, and one of them over the whole screen with its quest's name and the
// words said in it. A large picture is asked for only when its page is opened; until it is there the small one stands in its place.
import {t} from './i18n.js';
const el=(doc,tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const LEFT=new Set(['ArrowLeft','KeyA']),RIGHT=new Set(['ArrowRight','KeyD']),UP=new Set(['ArrowUp','KeyW']),DOWN=new Set(['ArrowDown','KeyS']);
const SWIPE=44;
// panel: what the box stands in, and the large picture too. keys(event): what the gallery does with a key by itself (true: done).
export function galleryPanel({doc,panel,box,sections,close}){
 const pages=[],cells=[];let view=null;
 box.classList.add('is-gallery');box.append(el(doc,'h2','v03-panel-title',t('gallery.title')));
 const list=el(doc,'div','v03-gallery');
 for(const section of sections){
  const row=el(doc,'section','v03-gallery-row');row.dataset.category=section.id;
  row.append(el(doc,'strong','',section.label));
  if(section.note)row.append(el(doc,'small','',section.note));
  else{
   row.append(el(doc,'small','',`${section.entries.length} / ${section.total}`));
   if(section.entries.length){
    const entries=el(doc,'ul','v03-gallery-entries'),pictures=section.entries.some(entry=>entry.image);entries.classList.toggle('has-pictures',pictures);
    for(const entry of section.entries){
     const item=el(doc,'li'),label=el(doc,'span','',entry.label);
     if(entry.image){
      const at=pages.push(entry)-1,cell=el(doc,'button','v03-gallery-page'),image=el(doc,'img');cell.type='button';
      image.alt='';image.loading='lazy';image.decoding='async';image.src=entry.small??entry.image;
      if(entry.words)cell.setAttribute('aria-label',`${entry.label}. ${entry.words}`);
      cell.append(image,label);cell.addEventListener('click',()=>open(at));cells.push(cell);item.append(cell);
     }else item.append(label);
     entries.append(item);
    }
    row.append(entries);
   }else row.classList.add('is-locked');
  }
  list.append(row);
 }
 const back=el(doc,'button','v03-panel-back',t('panel.back'));back.type='button';back.addEventListener('click',()=>close(null));
 const foot=el(doc,'div','v03-gallery-foot');foot.append(back);box.append(list,el(doc,'p','v03-panel-note',t('gallery.note')),foot);

 function open(at){
  const node=el(doc,'div','v03-gallery-view'),figure=el(doc,'figure'),frame=el(doc,'div','v03-gallery-frame'),under=el(doc,'img'),large=el(doc,'img','v03-gallery-large'),words=el(doc,'figcaption');
  node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-label',t('gallery.title'));words.setAttribute('aria-live','polite');
  under.alt=large.alt='';under.draggable=large.draggable=false;frame.append(under,large);figure.append(frame,words);
  const button=(className,label,act)=>{const one=el(doc,'button',className);one.type='button';one.setAttribute('aria-label',label);one.addEventListener('click',act);return one;};
  const before=button('v03-gallery-step is-before',t('gallery.before'),()=>show(at-1)),next=button('v03-gallery-step is-next',t('gallery.next'),()=>show(at+1)),leave=button('v03-panel-back v03-gallery-leave',t('panel.back'),shut);
  leave.textContent=t('panel.back');node.append(figure,before,leave,next);
  let turn=0,down=null;
  function show(to){
   if(!pages[to])return;at=to;const page=pages[at],mine=++turn;
   under.src=page.small??page.image;large.classList.remove('is-in');large.src=page.image;
   const come=()=>{if(mine!==turn)return;large.classList.add('is-in');const ahead=pages[at+1];if(ahead&&doc.defaultView?.Image)new doc.defaultView.Image().src=ahead.image;};
   if(typeof large.decode==='function')large.decode().then(come,()=>{});else come();
   words.replaceChildren(el(doc,'strong','',page.label),el(doc,'span','',page.words??''),el(doc,'small','',`${at+1} / ${pages.length}`));
   before.disabled=at===0;next.disabled=at===pages.length-1;
   if(doc.activeElement?.disabled||doc.activeElement===doc.body)leave.focus?.({preventScroll:true});
  }
  function shut(){if(!view)return;view=null;turn++;node.remove();box.inert=false;cells[at]?.focus?.();}
  frame.addEventListener('pointerdown',event=>{down={id:event.pointerId,x:event.clientX,y:event.clientY};});
  node.addEventListener('pointerup',event=>{if(!down||down.id!==event.pointerId)return;const x=event.clientX-down.x,y=event.clientY-down.y;down=null;if(Math.abs(x)>SWIPE&&Math.abs(x)>1.4*Math.abs(y))show(at+(x<0?1:-1));});
  node.addEventListener('pointercancel',()=>{down=null;});
  view={before:()=>show(at-1),next:()=>show(at+1),shut,buttons:()=>[before,leave,next].filter(one=>!one.disabled)};
  box.inert=true;panel.append(node);show(at);leave.focus?.({preventScroll:true});
 }
 // Up and down in the grid: the nearest picture of the row above or below; under the last row the way back.
 function below(cell,sign){
  const here=cell.getBoundingClientRect(),middle=here.left+here.width/2,rows=cells.map(one=>({one,r:one.getBoundingClientRect()})).filter(({r})=>sign>0?r.top>here.top+here.height/2:r.top<here.top-here.height/2);
  if(!rows.length)return null;const top=rows.reduce((best,{r})=>sign>0?Math.min(best,r.top):Math.max(best,r.top),sign*Infinity);
  return rows.filter(({r})=>Math.abs(r.top-top)<2).sort((a,b)=>Math.abs(a.r.left+a.r.width/2-middle)-Math.abs(b.r.left+b.r.width/2-middle))[0].one;
 }
 return {keys(event){
  if(event.ctrlKey||event.metaKey||event.altKey)return false;
  const code=event.code||event.key;
  if(view){
   if(event.key==='Escape')view.shut();
   else if(LEFT.has(code))view.before();
   else if(RIGHT.has(code))view.next();
   else if(event.key==='Tab'){const all=view.buttons(),at=all.indexOf(doc.activeElement);all[(at+(event.shiftKey?all.length-1:1))%all.length]?.focus?.({preventScroll:true});}
   else return UP.has(code)||DOWN.has(code);
   return true;
  }
  const at=cells.indexOf(doc.activeElement);if(at<0)return false;
  const to=LEFT.has(code)?cells[at-1]:RIGHT.has(code)?cells[at+1]:UP.has(code)?below(cells[at],-1):DOWN.has(code)?below(cells[at],1)??back:undefined;
  if(to===undefined&&!LEFT.has(code)&&!RIGHT.has(code))return false;
  to?.focus?.();return true;
 }};
}
