// The savings of 2026-12-30, each with a switch of its own in the address: ?fast-<name>=0 turns one off, ?fast=0 all of them (on by default).
// So the author can compare on his phone in a minute. Read once, when the module that asks is loaded.
const said=(()=>{try{return new URLSearchParams(globalThis.location?.search??'');}catch{return new URLSearchParams();}})();
export function fastOn(name){return said.get('fast')!=='0'&&said.get('fast-'+name)!=='0';}
// A module that can be turned on and off while the page runs says how: `let on=fastSwitch('view',value=>{on=value;})`. With ?qa=1 the console then has
// moonforestQA.fast('view',false), moonforestQA.fast('*',true) and moonforestQA.fast() (which there are), to compare one and the same instant.
const setters=new Map();
export function fastSwitch(name,set,counts=null){setters.set(name,set);if(counts)setFast.counts[name]=counts;return fastOn(name);}
export function setFast(name,value){for(const [own,set] of setters)if(name===own||name==='*')set(!!value);return [...setters.keys()];}
// What a module counts of itself, for the same console: moonforestQA.fast.counts.
setFast.counts={};
