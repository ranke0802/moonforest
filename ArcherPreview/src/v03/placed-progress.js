import {destructionMaps} from './placed-destruction.js';

// Stable IDs are independent of placement order. Group by prefix and compress consecutive
// numeric suffixes so clearing a forest doesn't add one localStorage key per tree.
const prefix='v03-cleared-v1:';
const safe=id=>typeof id==='string'&&/^[\w.:-]{1,160}$/.test(id);
function group(map,id){
 if(!destructionMaps.has(map)||!safe(id))return null;
 const match=/^(.*?)([0-9]+)$/.exec(id);
 if(match&&match[2].length<=7){
  const width=match[2][0]==='0'&&match[2].length>1?match[2].length:0;
  return {key:prefix+map+':n'+width+':'+match[1],token:Number(match[2])};
 }
 return {key:prefix+map+':s:',token:id};
}
function decode(raw,numeric){
 if(!raw)return new Set();
 if(raw.length>131072)return null;
 const set=new Set();
 for(const word of raw.split(',')){
  if(!numeric){if(!safe(word))return null;set.add(word);continue;}
  const m=/^(\d{1,7})(?:-(\d{1,7}))?$/.exec(word);if(!m)return null;
  const lo=Number(m[1]),hi=Number(m[2]??m[1]);
  if(hi<lo||hi-lo+set.size>12000)return null;
  for(let i=lo;i<=hi;i++)set.add(i);
 }
 return set;
}
function encode(set,numeric){
 if(!numeric)return Array.from(set).join(',');
 const ids=Array.from(set).sort((a,b)=>a-b),parts=[];
 for(let i=0;i<ids.length;i++){const lo=ids[i];while(i+1<ids.length&&ids[i+1]===ids[i]+1)i++;parts.push(lo===ids[i]?String(lo):lo+'-'+ids[i]);}
 return parts.join(',');
}
export function validPlacedProgress(key,value){
 if(!key.startsWith(prefix))return true;
 const m=/^v03-cleared-v1:([\w-]+):(s|n[0-7]):([\w.:-]{0,160})$/.exec(key);
 return !!m&&destructionMaps.has(m[1])&&(m[2]!=='s'||!m[3])&&typeof value==='string'&&value.length>0&&!!decode(value,m[2]!=='s');
}
export function placedProgress(storage){
 let revision;const groups=new Map();
 function read(map,id){
  const g=group(map,id);if(!g)return null;
  if(revision!==(storage?.bindingRevision??0)){groups.clear();revision=storage?.bindingRevision??0;}
  let set=groups.get(g.key);
  if(!set){set=decode(storage?.getItem(g.key),typeof g.token==='number')??new Set();groups.set(g.key,set);}
  return {...g,set};
 }
 return {
  restoreAll(){
   const keys=storage?.keysStartingWith?.(prefix)??[...groups.keys()];
   try{for(const key of keys)storage.removeItem(key);}
   finally{groups.clear();}
  },
  has(map,id){const g=read(map,id);return g?.set.has(g.token)??false;},
  destroy(map,id){const g=read(map,id);if(!g||g.set.has(g.token))return false;
   const numeric=typeof g.token==='number';
   for(const token of decode(storage?.getItem(g.key),numeric)??[])g.set.add(token);
   g.set.add(g.token);
   try{storage?.setItem(g.key,encode(g.set,numeric));}catch{/* Keep the current session playable when a slot cannot be written. */}
   return true;
  }
 };
}
