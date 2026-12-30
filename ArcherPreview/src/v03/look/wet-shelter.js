// Where it is dry (0.4, 2026-12-30): how much of the rain a roof or a crown keeps off somebody at x,z. 0 open sky .. 1 dry. No engine; a few rows of numbers made once from the map's own placements.
// The places to which the villagers flee from the rain (rain-shelter.js, measured there on the drawn models) are dry by this as well: tests/v04-look-wet.test.js asks all of them.
// And where fires burn: whoever stands by one dries three times as fast.

import {SMITHY,worksPoint} from '../village-works.js';

// Wide and deep at scale 1, metres, as the models measure with their eaves (public/assets/village.json, village-works.json: bounds times height). What has no roof is not here.
const ROOFS=Object.freeze({
 'house-01-cottage':[5.11,5.99],'house-02-tall-home':[5.61,4.40],'house-03-workshop':[5.87,4.36],'house-04-forest-hut':[4.30,4.08],chapel:[6.87,8.38],watchtower:[3.01,3.82],well:[3.35,2.63],'market-stall':[3.90,2.81],'covered-wagon':[2.69,3.7],
 gatehouse:[11.0,3.85],clinic:[7.40,7.45],ward:[6.62,3.60],apothecary:[3.09,1.53],smithy:[7.40,6.39],training:[7.60,5.20],'bell-tower':[3.55,4.30],'forest-06-witch-cave-mouth':[4.4,4.6],
});
// Crowns at scale 1: how far they reach, and how much rain they hold. Used until the new trees are planted (their own sizes come from trees-place.js spots).
const CROWNS=Object.freeze({'tree-01-round-oak':[4.1,.97],'tree-02-slender-pine':[2.5,.95],'forest-01-sickly-oak':[2.5,.6],'v04-cherry':[2.9,.85]}),NEEDLES=/pine|fir/;
const THICK=[.97,.95,.85,0,.12],BARE=[.15,.95,.15,0,.12];   // broad, fir, cherry, bush, dead (trees-place.js spots[7]); the same in winter, when the broad ones have no leaves
const EAVE=.12,RIM=.20;            // metres past the measured edge, and over how much it fades
const {max,min,abs,sqrt,cos,sin}=Math,smooth=(a,b,v)=>{let t=(v-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);};

/** The roofs that stand nearest to x,z (by their edge), eight numbers each into out: middle x,z, half the width, half the depth, cos and sin of the turn, 0, 0. What is left of out is roofs of no size. → how many stand within `far`. */
export function roofsNear(placements,x,z,out,far=17.5){
 const near=[],most=out.length>>3;
 for(const p of placements??[]){const roof=p.hidden?null:ROOFS[p.asset];if(!roof)continue;const k=(p.scale??1)/2,edge=sqrt((p.x-x)**2+(p.z-z)**2)-sqrt(roof[0]**2+roof[1]**2)*k;if(edge<far)near.push({p,edge,w:roof[0]*k,d:roof[1]*k});}
 near.sort((a,b)=>a.edge-b.edge);
 for(let i=0;i<most;i++){const o=i*8,one=near[i],yaw=one?.p.yaw??0;out[o]=one?.p.x??0;out[o+1]=one?.p.z??0;out[o+2]=one?.w??-1e4;out[o+3]=one?.d??-1e4;out[o+4]=cos(yaw);out[o+5]=sin(yaw);out[o+6]=out[o+7]=0;}
 return near.length;
}
/** map: {placements}. trees(): the planted trees, eight numbers each (trees-place.js spotsOf), or null. winter(): 0..1, how far the leaves are down. */
export function createShelter({map,trees=()=>null,winter=()=>0,eave=EAVE,rim=RIM}){
 let roofs=new Float32Array(0),roofCount=0,old=new Float32Array(0),oldCount=0,known=-1;
 function read(){
  const list=map.placements??[];known=list.length;roofCount=oldCount=0;roofs=new Float32Array(list.length*6);old=new Float32Array(list.length*5);
  for(const p of list){
   if(p.hidden)continue;const k=p.scale??1,roof=ROOFS[p.asset],crown=CROWNS[p.asset];
   if(roof){const o=roofCount++*6,yaw=p.yaw??0;roofs[o]=p.x;roofs[o+1]=p.z;roofs[o+2]=roof[0]*k/2;roofs[o+3]=roof[1]*k/2;roofs[o+4]=cos(yaw);roofs[o+5]=sin(yaw);}
   else if(crown){const o=oldCount++*5;old[o]=p.x;old[o+1]=p.z;old[o+2]=crown[0]*k;old[o+3]=crown[1];old[o+4]=NEEDLES.test(p.asset)?crown[1]:.15;}
  }
 }
 const under=(dx,dz,r,thick)=>{const d=dx*dx+dz*dz;return d>=r*r?0:thick*(1-smooth(.72,1,sqrt(d)/r));};
 function shelter(x,z){
  if((map.placements?.length??0)!==known)read();let best=0;
  for(let i=0;i<roofCount;i++){
   const o=i*6,dx=x-roofs[o],dz=z-roofs[o+1],far=roofs[o+2]+roofs[o+3];if(abs(dx)>far+1||abs(dz)>far+1)continue;
   const c=roofs[o+4],s=roofs[o+5],a=abs(dx*c-dz*s)-roofs[o+2],b=abs(dx*s+dz*c)-roofs[o+3],out=max(a,b);best=max(best,1-smooth(eave-rim,eave,out));if(best>=1)return 1;
  }
  const t=trees(),w=winter(),cold=w>0?w<1?w:1:0;
  if(t&&t.length>=8){for(let o=0;o+8<=t.length;o+=8){const r=t[o+4];if(!(r>0))continue;const dx=x-t[o],dz=z-t[o+2];if(abs(dx)<r&&abs(dz)<r){const kind=t[o+7]|0,thick=THICK[kind]??.9;best=max(best,under(dx,dz,r,thick+((BARE[kind]??.9)-thick)*cold));}}}
  else for(let i=0;i<oldCount;i++){const o=i*5,r=old[o+2],dx=x-old[o],dz=z-old[o+1];if(abs(dx)<r&&abs(dz)<r)best=max(best,under(dx,dz,r,old[o+3]+(old[o+4]-old[o+3])*cold));}
  return best;
 }
 return shelter;
}

// Fires that always burn where they stand: the smith's (where forge-smithy.js lets it glow: SMITHY_BENCH.fire). Others come and go: torches of the night watch (party/watch-torches.js), read from their own drawing.
export const HEARTHS=Object.freeze({village:Object.freeze([Object.freeze({...worksPoint(SMITHY,1.62,-.55),r:2.9})])});
/** (x,y,z) → 0..1. named(): further fires [{x,z,r?}] or null. */
export function createFires({map,scene,named=()=>null}){
 const own=HEARTHS[map.mapId]??[];let flames=null,wait=0;
 const near=(x,z,f,r)=>{const dx=x-f.x,dz=z-f.z;return 1-smooth(.35*r,r,sqrt(dx*dx+dz*dz));};
 return (x,_y,z)=>{
  let best=0;for(let i=0;i<own.length;i++)best=max(best,near(x,z,own[i],own[i].r));
  if(--wait<=0){wait=24;flames=scene?.getMeshByName?.('v04-watch-flames')??null;}
  const m=flames&&!flames.isDisposed()?flames._thinInstanceDataStorage?.matrixData:null;
  if(m){const n=min(flames.thinInstanceCount,m.length>>4);for(let i=0;i<n;i++){const o=i*16;if(m[o]*m[o]+m[o+2]*m[o+2]<=.01)continue;const dx=x-m[o+12],dz=z-m[o+14];best=max(best,1-smooth(.8,2.2,sqrt(dx*dx+dz*dz)));}}
  const more=named();if(more)for(let i=0;i<more.length;i++)best=max(best,near(x,z,more[i],more[i].r??2.6));
  return best;
 };
}
