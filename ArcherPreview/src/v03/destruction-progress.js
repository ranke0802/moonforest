import {DESTRUCTIBLES} from './data/destructibles.js';

import {placedProgress,validPlacedProgress} from './placed-progress.js';

const PREFIX='v03-destroyed-v1:';
const keysByMap=new Map(), allowedKeys=new Set();
for(const {mapId,id} of DESTRUCTIBLES){
 if(!keysByMap.has(mapId))keysByMap.set(mapId,new Map());
 const key=PREFIX+mapId+':'+id;
 keysByMap.get(mapId).set(id,key);
 allowedKeys.add(key);
}

// Other slot data follows its existing import rules. This record has exactly
// one possible value per authored placement, including when imported from disk.
export function validDestructionRecord(key,value){
 return validPlacedProgress(key,value)&&(!key.startsWith(PREFIX)||(value==='1'&&allowedKeys.has(key)));
}

export function createDestructionProgress(storage){
 const destroyed=new Set(),placed=placedProgress(storage);
 let binding=-1;
 function readBinding(){
  const current=storage?.bindingRevision??0;
  if(current===binding)return;
  binding=current;
  destroyed.clear();
  for(const key of allowedKeys){
   if(storage?.getItem(key)==='1')destroyed.add(key);
  }
 }
 return {
  placed,
  restoreAll(){
   try{
    placed.restoreAll();
    for(const key of allowedKeys)if(storage?.getItem(key)==='1')storage.removeItem(key);
   }finally{binding=-1;destroyed.clear();}
  },
  has(mapId,id){
   const key=keysByMap.get(mapId)?.get(id);
   if(!key)return false;
   readBinding();
   return destroyed.has(key);
  },
  destroy(mapId,id){
   const key=keysByMap.get(mapId)?.get(id);
   if(!key)return false;
   readBinding();
   if(destroyed.has(key))return false;
   destroyed.add(key);
   // Independent keys let different objects break concurrently without a
   // read/modify/write of the whole map. Keep playing if storage is full.
   try{storage?.setItem(key,'1');}catch{/* This visit still remembers the break. */}
   return true;
  },
 };
}
