// 2026-12-07, user: mid-talk a portrait that did not fit the line flashed for a moment, at
// random from one new game to the next. Reproduced in Chrome: the dialogue warms every
// portrait with a probe Image and then trusts "decoded" for good, but the browser may let the
// picture go (memory pressure). Setting the portrait's src then loads it again, and Chrome
// keeps painting the PREVIOUS picture until the new one arrives, while the box had already
// given the element the new speaker's framing and entrance: the last speaker faded in. In
// Chrome, a 12-line talk with the image caches dropped showed 54 such frames before the fix
// and 0 after.
//
// No real browser here: a small fake DOM whose images behave like Chrome's in the one way that
// matters (an <img> whose new src is not in memory keeps showing the old picture).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDialogue} from '../src/v03/dialogue.js';

function browser(){
 const available=new Set(),waiting=new Map();
 const wait=(url,fn)=>{if(!waiting.has(url))waiting.set(url,[]);waiting.get(url).push(fn);};
 class Node{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.parent=null;this.hidden=false;this.className='';this.dataset={};this.attrs=new Map();this.listeners=new Map();this.textContent='';this.scrollTop=0;
   const names=new Set();this.classList={add:(...n)=>n.forEach(x=>names.add(x)),remove:(...n)=>n.forEach(x=>names.delete(x)),contains:n=>names.has(n),toggle:(n,on=!names.has(n))=>{if(on)names.add(n);else names.delete(n);return on;}};}
  get offsetWidth(){return 0;}
  setAttribute(k,v){this.attrs.set(k,String(v));}
  getAttribute(k){return this.attrs.has(k)?this.attrs.get(k):null;}
  removeAttribute(k){this.attrs.delete(k);}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this);this.parent=null;}
  contains(node){for(let at=node;at;at=at.parent)if(at===this)return true;return false;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  removeEventListener(type,fn){this.listeners.set(type,(this.listeners.get(type)??[]).filter(f=>f!==fn));}
  focus(){}
 }
 // An image as Chrome treats it: a src already in memory shows at once (complete); any other
 // src keeps the previous picture painted until it has loaded.
 class Img extends Node{
  constructor(){super('img');this.url='';this.painted=null;}
  get src(){return this.url;}
  set src(url){this.url=url;this.attrs.set('src',url);if(available.has(url))this.painted=url;else wait(url,()=>{if(this.url===url)this.painted=url;});}
  removeAttribute(k){super.removeAttribute(k);if(k==='src'){this.url='';this.painted=null;}}
  get complete(){return !this.url||available.has(this.url);}
  decode(){const url=this.url;return available.has(url)?Promise.resolve():new Promise(resolve=>wait(url,resolve));}
 }
 const docListeners=new Map();
 const doc={
  createElement:tag=>tag==='img'?new Img():new Node(tag),
  documentElement:{dataset:{}},
  defaultView:{Image:Img},
  addEventListener(type,fn){docListeners.set(type,[...(docListeners.get(type)??[]),fn]);},
  removeEventListener(type,fn){docListeners.set(type,(docListeners.get(type)??[]).filter(f=>f!==fn));},
 };
 doc.body=new Node('body');
 return {
  doc,
  load(url){available.add(url);const fns=waiting.get(url)??[];waiting.delete(url);for(const fn of fns)fn();},
  // Memory pressure: the browser lets go of every picture it held.
  forget(){available.clear();},
  press(){for(const fn of docListeners.get('keydown')??[])fn({code:'KeyE',repeat:false,isTrusted:false,preventDefault(){},stopImmediatePropagation(){}});},
 };
}
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));

test('a portrait the browser let go never shows the previous speaker in its place',async()=>{
 const b=browser(),frames=[];
 const later=fn=>{const id=setTimeout(fn,0);return ()=>clearTimeout(id);};
 const typewriter={start(node,text){node.textContent=text;return Promise.resolve();},complete:()=>false,stop(){},get typing(){return false;}};
 const art=who=>'art/'+who+'.webp';
 const dialogue=createDialogue({doc:b.doc,blip:null,typewriter,portraitFor:art,later,coarse:()=>false});
 const portrait=b.doc.body.children[0].children.find(node=>node.className==='v03-dialogue-portrait');
 // What a player sees: the picture painted, when the element is up and faded in.
 const look=()=>{const shown=!portrait.hidden&&portrait.classList.contains('is-in');if(shown)frames.push({want:portrait.src,painted:portrait.painted});return shown?portrait.painted:null;};
 const talk=dialogue.play([{who:'촌장',text:'first'},{who:'나',text:'second'},{who:'약초사',text:'third'}]);
 // Every portrait of the talk is warmed (probes) and decoded.
 for(const who of ['촌장','나','약초사'])b.load(art(who));
 await settle();
 assert.equal(look(),art('촌장'),'the first speaker shows once its picture is in');
 // The browser lets go of the pictures (a phone in a big scene); the dialogue still holds them as decoded.
 b.forget();
 b.press();look();
 assert.notEqual(look(),art('촌장'),'the previous speaker must not show for the hero\'s line');
 assert.equal(portrait.hidden,true,'nothing shows while the hero\'s picture loads again');
 b.load(art('나'));await settle();
 assert.equal(look(),art('나'),'the hero shows once his picture is in again');
 assert.equal(portrait.classList.contains('is-hero'),true,'in the hero\'s framing');
 // A line that moves on while its picture is still loading never reveals it late.
 b.forget();b.press();look();b.press();look();
 b.load(art('약초사'));await settle();
 assert.equal(portrait.hidden,true,'the talk ended: no late picture');
 for(const frame of frames)assert.equal(frame.painted,frame.want,'a shown frame always paints its own line\'s picture');
 assert.equal(frames.length,2,'the first speaker and the hero were seen, nothing else');
 assert.deepEqual(await talk,[{who:'촌장',text:'first'},{who:'나',text:'second'},{who:'약초사',text:'third'}]);
 dialogue.dispose();
});

test('a picture still in memory swaps at once, with no hidden gap',async()=>{
 const b=browser();
 const later=fn=>{const id=setTimeout(fn,0);return ()=>clearTimeout(id);};
 const typewriter={start(node,text){node.textContent=text;return Promise.resolve();},complete:()=>false,stop(){},get typing(){return false;}};
 const art=who=>'art/'+who+'.webp';
 const dialogue=createDialogue({doc:b.doc,blip:null,typewriter,portraitFor:art,later,coarse:()=>false});
 const portrait=b.doc.body.children[0].children.find(node=>node.className==='v03-dialogue-portrait');
 void dialogue.play([{who:'촌장',text:'first'},{who:'약초사',text:'second'}]);
 b.load(art('촌장'));b.load(art('약초사'));await settle();
 b.press();
 assert.equal(portrait.hidden,false);assert.equal(portrait.painted,art('약초사'));assert.equal(portrait.classList.contains('is-in'),true);
 dialogue.dispose();
});
