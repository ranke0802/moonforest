import {Effect} from '@babylonjs/core';
// Babylon 9.31 keeps the shader-code hooks a material handed to createEffect
// (processCodeAfterIncludes, processFinalCode) on the Effect for its whole life,
// though they are only read while the code is first processed. The hook from a
// material plugin closes over that material's event info, whose `mesh` is the
// last mesh it prepared. Programs are shared by key and kept across maps
// (map-shader-cache.js, prepared-effect-lifetime.js), so the first material to
// build a program kept its map's ground (and, through the cave fog plugin, the
// whole cave) alive after the map was gone (request 0006, 2026-11-29).
// The processing call has already taken both hooks as arguments when it
// returns, so dropping the Effect's own references does not change the code.
const RELEASED=Symbol.for('moonforest.effectSourceRelease');
export function installEffectSourceRelease(EffectClass=Effect){
  const proto=EffectClass?.prototype,original=proto?._processShaderCodeAsync;
  if(typeof original!=='function'||original[RELEASED])return false;
  const release=async function(...args){
    try{return await original.apply(this,args);}
    finally{this._processCodeAfterIncludes=undefined;this._processFinalCode=null;}
  };
  release[RELEASED]=true;proto._processShaderCodeAsync=release;
  return true;
}
