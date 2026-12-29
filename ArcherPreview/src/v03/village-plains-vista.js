// The plains seen from the village (0.4). Until 2026-12-29 the village showed a piece of the plains' ground whose faces were turned
// away from the eye: what the player saw beyond the gate was the village floor drawn out to the horizon, flat and striped. The
// ground and everything on it now come from the plains themselves (scripts/build-village-plains-vista.mjs), in the village's metres.
import {VISTA_THINGS} from '../generated/village-plains-vista.js';
import {greatPlainsHeight} from '../great-plains-terrain.js';
import {villageHeight} from '../village-terrain.js';
import {villageToPlains,plainsToVillage,VILLAGE_PLAINS_BOUNDARY as boundary} from '../village-plains-boundary.js';

export const VISTA_GROUND_ASSET='village-plains-outskirts-ground';
const centre=plainsToVillage({x:0,z:0});
// minZ: the last row of the village's own floor that is not drawn out (world.js: half 80 m, 1 m a row). radius: past the painted
// woods round the plains (mountain-backdrop.js 142). blend: metres in which the one ground becomes the other off the road.
export const VISTA_GROUND=Object.freeze({minZ:79,radius:147,blend:10,triangles:8200,span:288,centre:Object.freeze({x:centre.x,z:centre.z}),gate:boundary.villagePortal});
export function vistaGroundHeight(x,z,own=false){
 const p=villageToPlains({x,z}),far=greatPlainsHeight(p.x,p.z);if(own)return far;
 const t=Math.max(0,Math.min(1,(z-VISTA_GROUND.minZ)/VISTA_GROUND.blend)),w=t*t*(3-2*t);
 return w>=1?far:villageHeight(x,VISTA_GROUND.minZ)*(1-w)+far*w;
}
export const villagePlainsThings=Object.freeze(VISTA_THINGS.map(p=>Object.freeze({...p,decorative:true,background:true,colliderRadius:0,villagePlainsOutskirts:true})));
// The streamed ground patch of the older vista keeps its place and its picture and gets this ground; its frame has to hold all of it.
export const vistaGroundConfig=config=>({...config,height:12,bounds:[2*(VISTA_GROUND.radius+8),12,2*(VISTA_GROUND.radius+60)],vistaGround:true});

export const VISTA_GROUND_URL=new URL('./art/village-plains-vista-ground.bin',import.meta.url);
let asked=null;
// Asked for with the patch itself and kept: 80 KB that every way back into the village needs again.
export function vistaGroundData(load=async()=>{const answer=await fetch(VISTA_GROUND_URL);if(!answer.ok)throw new Error('vista ground '+answer.status);return answer.arrayBuffer();}){
 return asked??=load().then(buffer=>{const read=readVistaGround(buffer);net=netHeights(read);return read;}).catch(error=>{asked=null;console.warn('[MoonForest 0.4] ground beyond the gate: the older piece stays',error);return null;});
}
// Heights of that very net near the gate, a metre apart: grass stands on what is drawn, and greatPlainsHeight costs 60 µs a call.
const NET=Object.freeze({x:-64,z:VISTA_GROUND.minZ,w:129,d:65});let net=null;
export const vistaNetReady=()=>net!==null;
export function vistaNetHeight(x,z){
 const u=x-NET.x,v=z-NET.z;if(!net||!(u>=0&&v>=0&&u<NET.w-1&&v<NET.d-1))return NaN;
 const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*NET.w+i;return (net[k]*(1-a)+net[k+1]*a)*(1-b)+(net[k+NET.w]*(1-a)+net[k+NET.w+1]*a)*b;
}
export function netHeights({positions,indices}){
 const out=new Float32Array(NET.w*NET.d).fill(NaN);
 for(let t=0;t<indices.length;t+=3){
  const a=indices[t]*3,b=indices[t+1]*3,c=indices[t+2]*3,ax=positions[a]-NET.x,az=positions[a+2]-NET.z,bx=positions[b]-NET.x,bz=positions[b+2]-NET.z,cx=positions[c]-NET.x,cz=positions[c+2]-NET.z,area=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);
  const i0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-5e-3)),i1=Math.min(NET.w-1,Math.floor(Math.max(ax,bx,cx)+5e-3)),j0=Math.max(0,Math.ceil(Math.min(az,bz,cz)-5e-3)),j1=Math.min(NET.d-1,Math.floor(Math.max(az,bz,cz)+5e-3));if(!area||i0>i1||j0>j1)continue;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const v=((i-ax)*(cz-az)-(cx-ax)*(j-az))/area,w=((bx-ax)*(j-az)-(i-ax)*(bz-az))/area;if(v<-.006||w<-.006||v+w>1.006)continue;
   out[j*NET.w+i]=positions[a+1]*(1-v-w)+positions[b+1]*v+positions[c+1]*w;
  }
 }
 return out;
}
/** The file as positions in the village, normals and the plains' own picture coordinates. */
export function readVistaGround(buffer){
 const view=new DataView(buffer),vertices=view.getUint32(0,true),count=view.getUint32(4,true),positions=new Float32Array(vertices*3),uvs=new Float32Array(vertices*2),normals=new Float32Array(vertices*3),indices=new Uint16Array(count),half=VISTA_GROUND.span/2,at={x:0,z:0};
 for(let i=0,o=8;i<vertices;i++,o+=6){
  const x=view.getInt16(o,true)/200+centre.x,y=view.getInt16(o+2,true)/3000,z=view.getInt16(o+4,true)/200+centre.z;positions[i*3]=x;positions[i*3+1]=y;positions[i*3+2]=z;
  at.x=x;at.z=z;const p=villageToPlains(at);uvs[i*2]=(p.x+half)/VISTA_GROUND.span;uvs[i*2+1]=(half-p.z)/VISTA_GROUND.span;
 }
 for(let i=0,o=8+vertices*6;i<count;i++,o+=2)indices[i]=view.getUint16(o,true);
 // Area-weighted over the triangles that are left: the steep sides keep their light, the meadow stays smooth.
 for(let i=0;i<count;i+=3){
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2],vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2];
  let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(ny<0){nx=-nx;ny=-ny;nz=-nz;}
  for(const k of [a,b,c]){normals[k]+=nx;normals[k+1]+=ny;normals[k+2]+=nz;}
 }
 for(let i=0;i<normals.length;i+=3){const l=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;normals[i]/=l;normals[i+1]/=l;normals[i+2]/=l;}
 return {positions,normals,uvs,indices};
}
