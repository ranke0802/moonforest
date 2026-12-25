// Per-frame writes to the page. Giving an element the value it already has still makes the browser settle its styles again, and the next
// read of a size (canvas-size.js) then waits for the whole page: three such writes a frame cost more than a villager (profile 2026-12-25).
export function setHidden(element,hidden){if(element.hidden!==hidden)element.hidden=hidden;}
export function setDisabled(element,disabled){if(element.disabled!==disabled)element.disabled=disabled;}
// A length of nought reads back as 0px.
export function setStyle(style,name,value){const now=style[name];if(now!==value&&!(value==='0'&&now==='0px'))style[name]=value;}
