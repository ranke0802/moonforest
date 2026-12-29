// The Chain of Light's aim (2026-11-30, user): the ray from the camera through the screen centre,
// tested against what the chain can take: a foe (bound, light-chain.js), a tree, rock, building,
// wall or wooden structure (the sword-strike placement records, scenery-strikes.js castSceneryRay)
// and the terrain itself (cliff faces and the ground: an analytic march over terrain.heightAt).
// Only the part of the ray the chain reaches is tested: from the point nearest the warrior's hand
// (what is between the camera and the warrior is not aimed at) to `range` metres from the hand.
// Bounded work: the foes of the battle, the placement cells the ray crosses, about range/AIM_STEP
// height samples. Nothing allocates unless exact=true (the throw itself picks the struck meshes).
import {castSceneryRay} from '../scenery-strikes.js';
import {drawn} from '../foe-seen.js';
import {foeHoldHeight} from './data/light-chain.js';
// Math.hypot boxes its arguments (about 17 bytes a call in V8); the frame paths use this instead.
const hyp=(a,b,c=0)=>Math.sqrt(a*a+b*b+c*c);

export const AIM_STEP=.4;
const NONE=Object.freeze([]);
const BISECT=8;

export const livingFoe=foe=>!!foe&&foe.active!==false&&!foe.corpseGone&&foe.brain?.hp>0&&!!foe.actor?.position&&!foe.storyHold&&
 drawn(foe)&&(foe.kind!=='elena'||foe.engaged===true);

// The camera's screen-centre ray into o and d (unit). Babylon's camera world matrix is the inverse of
// its view matrix: its translation is the eye, -Z (right-handed scene) or +Z is the view direction.
export function cameraRay(camera,o,d,screenY=.5){
 const m=camera?.getWorldMatrix?.()?.m;if(!m)return false;
 const sign=camera.getScene?.()?.useRightHandedSystem?-1:1;
 o.x=m[12];o.y=m[13];o.z=m[14];
 const up=screenY===.5?0:(1-2*screenY)/camera.getProjectionMatrix().m[5];
 const x=m[8]*sign+m[4]*up,y=m[9]*sign+m[5]*up,z=m[10]*sign+m[6]*up;const length=hyp(x,y,z);if(!(length>1e-9))return false;
 d.x=x/length;d.y=y/length;d.z=z/length;return true;
}

// Where along the ray the chain reaches: span.tMin/tMax. False when the ray never comes within range.
export function chainSpan(o,d,hand,range,span){
 const hx=hand.x-o.x,hy=hand.y-o.y,hz=hand.z-o.z,along=hx*d.x+hy*d.y+hz*d.z;
 const off2=Math.max(0,hx*hx+hy*hy+hz*hz-along*along),r2=range*range;
 if(off2>=r2)return false;
 span.tMin=Math.max(0,along);span.tMax=along+Math.sqrt(r2-off2);
 return span.tMax>span.tMin;
}

// First crossing of the ray into the terrain between tMin and tMax (Infinity when none).
let marchTerrain=null,marchO=null,marchD=null;
function above(t){return marchO.y+marchD.y*t-marchTerrain.heightAt(marchO.x+marchD.x*t,marchO.z+marchD.z*t);}
function march(tMin,tMax,step){
 let a=tMin;const fa=above(a);
 if(!Number.isFinite(fa))return Infinity;
 if(fa<=0)return tMin;
 for(let b=Math.min(tMax,tMin+step);;b=Math.min(tMax,b+step)){
  const fb=above(b);
  if(Number.isFinite(fb)&&fb<=0){
   let lo=a,hi=b;
   for(let i=0;i<BISECT;i++){const mid=(lo+hi)/2;if(above(mid)<=0)hi=mid;else lo=mid;}
   return hi;
  }
  if(b>=tMax)return Infinity;
  a=b;
 }
}
export function terrainCrossing(terrain,o,d,tMin,tMax,step=AIM_STEP){
 if(!terrain?.heightAt||!(tMax>tMin))return Infinity;
 marchTerrain=terrain;marchO=o;marchD=d;
 try{return march(tMin,tMax,step);}finally{marchTerrain=null;marchO=null;marchD=null;}
}

const span={tMin:0,tMax:0},scenery={t:0,x:0,y:0,z:0,material:null,record:null},EXACT=Object.freeze({exact:true}),BOXES=Object.freeze({exact:false});
// out: {kind:'foe'|'hook'|'miss', foe, material, t, x, y, z}. A miss is the point `range` from the hand.
export function castChainRay({o,d,hand,range,foes,world=null,assist=.25,exact=false,skip=null},out){
 foes??=NONE;
 out.foe=null;out.material=null;
 if(!chainSpan(o,d,hand,range,span)){out.kind='miss';out.t=0;out.x=hand.x+d.x*range;out.y=hand.y+d.y*range;out.z=hand.z+d.z*range;return out;}
 let best=span.tMax,kind='miss',foe=null,material=null;
 for(let i=0;i<foes.length;i++){
  const f=foes[i];if(f===skip||!livingFoe(f))continue;
  const p=f.actor.position,cx=p.x-o.x,cy=p.y+foeHoldHeight(f)-o.y,cz=p.z-o.z,r=(f.radius??.5)+assist;
  const along=cx*d.x+cy*d.y+cz*d.z,off2=cx*cx+cy*cy+cz*cz-along*along;
  if(off2>r*r)continue;
  const halfChord=Math.sqrt(r*r-off2);
  if(along+halfChord<span.tMin)continue;
  const t=Math.max(span.tMin,along-halfChord);
  if(t<best){best=t;kind='foe';foe=f;}
 }
 const hit=castSceneryRay(world,o.x,o.y,o.z,d.x,d.y,d.z,span.tMin,best,exact?EXACT:BOXES,scenery);
 if(hit&&hit.t<best){best=hit.t;kind='hook';material=hit.material;foe=null;}
 const ground=terrainCrossing(world?.terrain,o,d,span.tMin,best);
 if(ground<best){best=ground;kind='hook';material='ground';foe=null;}
 out.kind=kind;out.foe=foe;out.material=material;out.t=best;
 if(kind==='foe'){const p=foe.actor.position;out.x=p.x;out.y=p.y+foeHoldHeight(foe);out.z=p.z;}
 else if(kind==='hook'&&material!=='ground'&&exact){out.x=scenery.x;out.y=scenery.y;out.z=scenery.z;}
 else{out.x=o.x+d.x*best;out.y=o.y+d.y*best;out.z=o.z+d.z*best;}
 // The scratch outlives every map: it keeps no placement record.
 scenery.record=null;scenery.material=null;
 return out;
}
