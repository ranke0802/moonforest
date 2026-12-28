// Per-frame writes to the page. Giving an element the value it already has still makes the browser settle its styles again, and the next
// read of a size (canvas-size.js) then waits for the whole page: three such writes a frame cost more than a villager (profile 2026-12-25).
export function setHidden(element,hidden){if(element.hidden!==hidden)element.hidden=hidden;}
export function setDisabled(element,disabled){if(element.disabled!==disabled)element.disabled=disabled;}
// A length of nought reads back as 0px.
export function setStyle(style,name,value){const now=style[name];if(now!==value&&!(value==='0'&&now==='0px'))style[name]=value;}
// textContent puts a new text node into the page, and with rules of the kind html:has(...) every node put in or taken out makes the browser look
// through the whole page again (.8 ms on a two-core machine, 2026-12-28; the FPS line did it twice each half second). The words of the node that
// is there are changed instead.
export function setText(element,value){
 const node=element.firstChild;
 if(node&&node===element.lastChild&&node.nodeType===3&&value!==''){if(node.data!==value)node.data=value;}
 else if(element.textContent!==value)element.textContent=value;
}
// Is a <dialog> open? Asked several times a frame: querySelector('dialog[open]') goes through the whole page each time when none is (1 to 1.5 % of a
// frame's scripts, profile 2026-12-28). The browser keeps the list of the page's dialogs itself; only their own marks are looked at.
const dialogs=new WeakMap();
export function dialogOpen(doc=document){
 let list=dialogs.get(doc);
 if(!list){if(typeof doc.getElementsByTagName!=='function')return !!doc.querySelector?.('dialog[open]');dialogs.set(doc,list=doc.getElementsByTagName('dialog'));}
 for(let i=0;i<list.length;i++)if(list[i].open)return true;
 return false;
}
