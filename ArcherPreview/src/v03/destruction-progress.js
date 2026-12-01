import {DESTRUCTIBLES} from './data/destructibles.js';

import {placedProgress,validPlacedProgress} from './placed-progress.js';

const PARTS='v03-fragments-v1:';
const partsKey=/^v03-fragments-v1:(village|great-plains|monster-forest|witch-cave):[\w.:-]{1,160}$/;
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
 if(key.startsWith(PARTS))return partsKey.test(key)&&typeof value==='string'&&/^[1-9]\d{0,4}$/.test(value)&&Number(value)<=65535;
 return validPlacedProgress(key,value)&&(!key.startsWith(PREFIX)||(value==='1'&&allowedKeys.has(key)));
}

export function createDestructionProgress(storage){
 const fragments=new Map(),destroyed=new Set(),placed=placedProgress(storage);
 let binding=-1,partsLoaded=false;
 function readBinding(){
  const current=storage?.bindingRevision??0;
  if(current===binding)return;
  binding=current;
  destroyed.clear();fragments.clear();partsLoaded=false;
  for(const key of allowedKeys){
   if(storage?.getItem(key)==='1')destroyed.add(key);
  }
 }
 return {
  placed,
  mask(map,id){
   readBinding();
   const key=PARTS+map+':'+id;
   if(!partsLoaded&&storage?.keysStartingWith){
    for(const stored of storage.keysStartingWith(PARTS)){
     const value=storage.getItem(stored);
     if(validDestructionRecord(stored,value))fragments.set(stored,Number(value));
    }
    partsLoaded=true;
   }
   if(!partsLoaded&&!fragments.has(key)){
    const value=storage?.getItem(key);
    fragments.set(key,value&&validDestructionRecord(key,value)?Number(value):0);
   }
   return fragments.get(key)??0;
  },
  setMask(map,id,mask){
   readBinding();
   const key=PARTS+map+':'+id;if(!validDestructionRecord(key,String(mask)))return;
   fragments.set(key,mask);
   try{storage?.setItem(key,String(mask));}catch{/* The visit still owns its current state. */}
  },
  restoreAll(){
   try{
    for(const key of storage?.keysStartingWith?.(PARTS)??fragments.keys())storage?.removeItem(key);
    fragments.clear();placed.restoreAll();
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
