// (copied from the comparison page by sync.sh: do not change here)
import {CAPE_CORE} from './core-wasm.js';

// The new cape's step and its drawn sheet (cloth.js) in WebAssembly: the same lines (core/cape.c), the same numbers to the last bit, without the script's checks at every one of some 100,000 reads. Give `openCape`
// to createFurCape as `core`: a browser without WebAssembly, or a cape put on before the module was ready, keeps the script's solver, which stays the one that is written and read.
// Every cape has an instance and 448 KB of its own; they go with the cape, there is nothing to give back.
const {sin,cos,exp,atan2}=Math,NAMES=['down','wide','rest','slant','reach','waves','side','pull','far','span','lift','grown','spec','free','lies','tip','held','back','K','outs','H','S','pin','tipAt','in','arms','tipRod','tipOn','X','O','V','G','pin0','P','W','marks','KB','next'],
 KIND={free:Uint8Array,lies:Uint8Array,tip:Uint8Array,arms:Uint8Array,tipRod:Uint8Array,tipOn:Uint8Array,held:Int16Array,next:Int16Array,back:Float32Array,P:Float32Array,W:Float32Array,marks:Float32Array};
let module=null;
/** Resolves when the module can be used (tests wait for it, the game does not). */
export const capeCoreReady=(async()=>{try{if(typeof WebAssembly==='object')module=await WebAssembly.compile(Uint8Array.from(atob(CAPE_CORE),c=>c.charCodeAt(0)));}catch{module=null;}return module!==null;})();
/** The numbers of one cape inside the module, and its step; null: the script must do it. */
export function openCape(){
 if(!module)return null;
 try{
  const {memory,where,size,begin,step,draw}=new WebAssembly.Instance(module,{env:{sin,cos,exp,atan2}}).exports,at={};
  NAMES.forEach((name,i)=>{at[name]=new (KIND[name]??Float64Array)(memory.buffer,where(i),size(i));});const I=at.in,most=at.arms.length,tipsMost=at.tipOn.length;let known=null;
  return {C:41,R:12,fine:2,at,most,
   // a piece of the module's memory, as long as is asked for
   room(name,n){const a=at[name];if(n>a.length)throw new RangeError(name+': '+n);return n===a.length?a:a.subarray(0,n);},
   // numbers that do not change, by name
   keep(set){for(const name in set)at[name].set(set[name]);},
   begin(rods,count,held){at.K.set(rods.subarray(0,count*9));begin(count,held);},
   step(dt,rods,count,env){
    if(count>most)throw new RangeError('rods: '+count);at.K.set(rods.subarray(0,count*9));const p=env.pose,t=env.tips;
    I[0]=env.wx;I[1]=env.wy??0;I[2]=env.wz;I[3]=env.floor==null?0:1;I[4]=env.floor??0;I[5]=env.shut??0;I[6]=env.most??0;I[7]=env.skirt?1:0;I[8]=env.home?1:0;I[9]=t?t.n:0;
    for(let e=0;e<3;e++){I[10+e]=p.front[e];I[13+e]=p.left[e];I[16+e]=p.up[e];I[19+e]=p.at[e];}for(let e=0;e<4;e++)I[22+e]=p.rim[e];I[26]=p.open[0];I[27]=p.open[1];
    if(env.skirt)at.S.set(env.skirt);if(env.home)at.H.set(env.home);at.outs.set(env.out);
    if(env.tips!==known){known=t;if(t.n>tipsMost)throw new RangeError('tips: '+t.n);at.tipRod.set(t.rod);at.tipAt.set(t.at);at.arms.fill(0);at.arms.set(env.arm);}at.tipOn.set(t.on);
    step(dt,count);},
   draw};
 }catch(error){console.warn('cape core',error);return null;}
}
