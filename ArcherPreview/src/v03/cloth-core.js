import {CLOTH_CORE} from './cloth-core-wasm.js';
import {fastSwitch} from '../fast-switch.js';

// The step of a cape (cape-cloth-sim.js advance) in WebAssembly: the same lines (scripts/cloth-core/cloth.c), the same numbers to the last bit
// (tests/v04-cloth-core.test.js), without the script's checks at each of some 20,000 reads. Off: ?fast-cloth=0 (or ?fast=0); a browser without it, or a cape made
// before the module was ready, keeps the script's solver, which stays the one that is written and read.
// Lifetime: every cape has an instance and 64 KB of its own; they go with the cape, there is nothing to give back.
export const clothCore={capes:0,steps:0};
let on=fastSwitch('cloth',value=>{on=value;},clothCore),module=null;
export function setClothCore(value){on=!!value;}
const {sin,cos,exp,pow}=Math,ENV={env:{sin,cos,exp,pow,mod:(a,b)=>a%b}};
/** Resolves when the module can be used (tests wait for it; the game does not). */
export const clothCoreReady=(async()=>{try{if(on&&typeof WebAssembly==='object')module=await WebAssembly.compile(Uint8Array.from(atob(CLOTH_CORE),c=>c.charCodeAt(0)));}catch{module=null;}return module!==null;})();
const PLACES=['pos','prev','vel','normals','pin','prevPin','segDown','cumDown','segAcross','segShearA','segShearB','segBendDown','segBendAcross','invMass'];
/** The numbers of one cape inside the module, and its step; null: the script must do it. */
export function openCloth(rows,cols){
 if(!on||!module)return null;
 try{
  const {memory,where,shape,advance}=new WebAssembly.Instance(module,ENV).exports,most=shape(rows,cols);if(!most)return null;
  const buffer=memory.buffer,count=rows*cols,long=[count*3,count*3,count*3,count*3,cols*3,cols*3,(rows-1)*cols,count,rows*(cols-1),(rows-1)*(cols-1),(rows-1)*(cols-1),Math.max(0,rows-2)*cols,rows*Math.max(0,cols-2),rows];
  const cape={most,advance,capsules:new Float32Array(buffer,where(14),most*7),guard:new Float32Array(buffer,where(15),18),given:new Float64Array(buffer,where(16),40),state:new Float64Array(buffer,where(17),4)};
  PLACES.forEach((name,i)=>{cape[name]=new Float32Array(buffer,where(i),long[i]);});clothCore.capes++;return cape;
 }catch{return null;}
}
