// The ink line of Elena's turn (0.4, user 2026-12-24: "변신 도중에 외곽선 추가"): the hero's own line round the kneeling saint
// and round every limb of the witch, for the length of the cut.
//
// Both already wear an outline hull (character-outlines.js), but in the fight's line: .25 px. For the cut the same hulls are
// drawn with the hero's line at its own width (HERO_LINE: never thinner than the picture holds), over what lies clearly
// behind (a limb over another limb, hair over the back), in the hero's ink from the first picture to the last (until 2026-12-28
// it was a violet one in the dark; user: the turn and the finished Elena are to have one line).
// The same draws, geometry and skeletons as in the fight: the pass costs what it always does.
//
// Lifetime: warm(asset) builds the program ahead (during the fight before the cut); wear() changes a hull only when its
// program is ready, so nothing is ever compiled or missing on the picture; release() puts material and ink back exactly.
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {isRuntimeOutline,outlineMaterial} from '../character-outlines.js';

export const TURN_INK=Object.freeze({
 add:0,                                      // css pixels more than the hero's line. 0: the finished Elena's own width (.95 until 2026-12-28; user: "테두리 너무 두꺼워")
 ink:Object.freeze([.035,.025,.035]),        // the hero's ink
});
export function createTurnInk(scene){
 const tint=new Color3(...TURN_INK.ink),worn=[],bodies=new Set(),asked=new WeakMap();let disposed=false;
 const material=()=>outlineMaterial(scene,'painted-hero');
 const hulls=asset=>(asset?.meshes??[]).filter(mesh=>isRuntimeOutline(mesh)&&!mesh.isDisposed());
 return {
  tint,get count(){return worn.length;},
  has(asset){return bodies.has(asset);},
  // Builds the line's program for this body's hulls (once per body). Resolves true when all are ready.
  warm(asset){
   if(!asset||disposed)return Promise.resolve(false);
   let job=asked.get(asset);
   if(!job){const list=hulls(asset);if(!list.length)return Promise.resolve(false);
    job=Promise.all(list.map(mesh=>material().forceCompilationAsync(mesh))).then(()=>true,()=>false);asked.set(asset,job);}
   return job;
  },
  // The cut's line on this body's hulls: at once when the program is there, otherwise when it is.
  wear(asset){
   if(!asset||disposed)return;const line=material();let all=true;
   for(const mesh of hulls(asset)){
    if(mesh.material===line)continue;
    if(!line.isReady(mesh,false,mesh.subMeshes?.[0])){all=false;this.warm(asset);continue;}
    worn.push({mesh,material:mesh.material,had:Object.hasOwn(mesh.metadata,'outlineTint'),was:mesh.metadata.outlineTint});
    mesh.material=line;mesh.metadata.outlineTint=tint;mesh.metadata.heroLineAdd=TURN_INK.add;
   }
   if(all)bodies.add(asset);
  },
  // width: of the cut's line, 1 .. 0.
  width(w){for(let i=0;i<worn.length;i++)worn[i].mesh.metadata.heroLineAdd=TURN_INK.add*w;},
  release(){
   for(const w of worn){if(w.mesh.isDisposed())continue;w.mesh.material=w.material;if(w.had)w.mesh.metadata.outlineTint=w.was;else delete w.mesh.metadata.outlineTint;delete w.mesh.metadata.heroLineAdd;}
   worn.length=0;bodies.clear();
  },
  dispose(){this.release();disposed=true;},
 };
}
