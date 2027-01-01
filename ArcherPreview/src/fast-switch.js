// The savings of 2026-12-30, each with a switch of its own in the address: ?fast-<name>=0 turns one off, ?fast=0 all of them (on by default).
// So the author can compare on his phone in a minute. Read once, when the module that asks is loaded.
const said=(()=>{try{return new URLSearchParams(globalThis.location?.search??'');}catch{return new URLSearchParams();}})();
// A trial, not seen in a whole game yet, is off: only its own word turns it on (?fast-<name>=1, moonforestQA.fast('<name>',true)); "all on" leaves it off.
// (cards: the cut cards of leaves, look/trees-cut.js: on the author's S23 no leaf was drawn with them, 2026-12-31, 1:38, and on his iPhone they saved nothing)
// (nativerika: idle/stroll old-skeleton skip left stale bones on idle->run transitions; opt-in only via ?fast-nativerika=1)
const TRIALS=new Set(['asks','cards','nativerika']);
export function fastOn(name){const own=said.get('fast-'+name);return said.get('fast')!=='0'&&(TRIALS.has(name)?own==='1':own!=='0');}
// A module that can be turned on and off while the page runs says how: `let on=fastSwitch('view',value=>{on=value;})`. With ?qa=1 the console then has
// moonforestQA.fast('view',false), moonforestQA.fast('*',true) and moonforestQA.fast() (which there are), to compare one and the same instant.
const setters=new Map(),followers=new Map(),tellAll=(name,value)=>{const list=followers.get(name);if(list)for(const tell of list)tell(value);};
export function fastSwitch(name,set,counts=null){setters.set(name,set);if(counts)setFast.counts[name]=counts;tellAll(name,fastOn(name));return fastOn(name);}
export function setFast(name,value){for(const [own,set] of setters)if(name===own||name==='*'&&!(value&&TRIALS.has(own))){set(!!value);tellAll(own,!!value);}return [...setters.keys()];}
/** For a saving that leans on another one: tell(on) now and at every change; off as long as the other module is not there. */
export function followFast(name,tell){const list=followers.get(name)??[];list.push(tell);followers.set(name,list);tell(setters.has(name)&&fastOn(name));}
// What a module counts of itself, for the same console: moonforestQA.fast.counts.
setFast.counts={};
