// The second and the third choice beside the ordinary prompt (play-hud.js .v03-prompt), while she stands before an animal: something to eat on its right, home or along on its left. The same plate
// with the same keycap; on a phone they are pressed where they stand, as the prompt itself is. Written only when what they say changes.
import {releaseFocusAfterPointer} from './hud-focus.js';

export function createPetPlates({doc}){
 const host=doc.querySelector('.v03-hud')??doc.body,main=doc.querySelector('.v03-hud .v03-prompt'),hands={feed:null,home:null};
 const make=(kind)=>{
  const plate=doc.createElement('button');plate.type='button';plate.className='v03-prompt v03-prompt-more v03-prompt-'+kind;plate.hidden=true;
  const span=name=>{const node=doc.createElement(name==='name'?'strong':'span');node.className='v03-prompt-'+name;return node;},key=span('key'),name=span('name'),action=span('action'),text=span('text');text.append(name,action);plate.append(key,text);host.append(plate);
  plate.addEventListener('click',event=>{event.preventDefault();if(plate.getAttribute('aria-disabled')!=='true')hands[kind]?.();});const release=releaseFocusAfterPointer(plate);
  return {plate,key,name,action,said:null,release};
 };
 let feed=null,home=null,width=-1,up=false;
 function write(one,value){
  const id=value?`${value.key}|${value.name}|${value.action}|${value.off}`:null;if(one.said===id)return;one.said=id;const {plate}=one;
  if(!value){plate.classList.remove('is-in');plate.hidden=true;return;}
  one.key.textContent=value.key??'';one.key.hidden=!value.key;one.name.textContent=value.name;one.action.textContent=value.action;plate.classList.toggle('is-off',value.off);
  if(value.off)plate.setAttribute('aria-disabled','true');else plate.removeAttribute('aria-disabled');plate.setAttribute('aria-label',value.name+' · '+value.action);
  if(plate.hidden){plate.hidden=false;plate.classList.remove('is-in');void plate.offsetWidth;plate.classList.add('is-in');}
 }
 return {
  get up(){return up;},
  on(what){Object.assign(hands,what);},
  // id: whose; feed, home: {key, name, action, off} or null. Null for all: nothing is offered.
  set(id,eat=null,go=null){
   if(id===null){if(!up)return;up=false;write(feed,null);write(home,null);width=-1;return;}
   feed??=make('feed');home??=make('home');up=true;
   // How wide the prompt between them is: read when it has changed, not in every frame.
   const said=main?.textContent??'';if(width===-1||said!==feed.beside){feed.beside=said;width=Math.round((main?.offsetWidth||150)/2);host.style?.setProperty?.('--v03-prompt-half',width+'px');}
   write(feed,eat);write(home,go);
  },
  dispose(){for(const one of [feed,home])if(one){one.release?.();one.plate.remove();}feed=home=null;up=false;},
 };
}
