import {VILLAGE_PLAINS_BOUNDARY as boundary} from './village-plains-boundary.js';
import {PLAINS_RADIUS} from './great-plains-layout-base.js';
import {greatPlainsHeight} from './great-plains-terrain.js';
import {MOUNTAIN_RIDGE_LAYOUT,buildMidgroundGeometry} from './mountain-backdrop.js';

export const PLAINS_VISTA_FAR=1024;
export const VILLAGE_MOUNTAIN_SCALE=Object.freeze([1.9,1.3,1.9]);
export const PLAINS_MOUNTAIN_FOOT=PLAINS_RADIUS+.8;
const nearRadii=[PLAINS_MOUNTAIN_FOOT,126.8,141,160,192,235],farRadii=[180,230,290,365,520];
const smooth=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
function passage(angle,center,inner,outer){
 const distance=Math.abs(Math.atan2(Math.sin(angle-center),Math.cos(angle-center)));
 return 1-smooth((distance-inner)/(outer-inner));
}
// Reuse both authored ridges, starting their foothills outside the playable
// disk. Keep the apron below the orbit-camera sightline, then rise outward.
// Portal-facing valleys leave the native town/forest scenery in front of the
// mountains. Only this cached plains position buffer changes; no frame work.
export function plainsVistaPositions(source){
 const out=new Float32Array(source.length),farVertices=MOUNTAIN_RIDGE_LAYOUT.far.segments*(MOUNTAIN_RIDGE_LAYOUT.far.radii.length-1)*6,feet=new Map();
 for(let i=0;i<source.length;i+=3){
  const vertex=i/3,far=vertex<farVertices,local=far?vertex:vertex-farVertices,layout=MOUNTAIN_RIDGE_LAYOUT[far?'far':'near'];
  // Every authored quad emits [lower,lower,upper,lower,upper,upper].
  const corner=local%6,row=Math.floor(local/6)%(layout.radii.length-1)+(corner===2||corner>=4?1:0);
  const angle=Math.atan2(source[i+2],source[i])-boundary.yaw,c=Math.cos(angle),s=Math.sin(angle);
  const town=passage(angle,-159.5*Math.PI/180,22*Math.PI/180,30*Math.PI/180),forest=passage(angle,-50*Math.PI/180,17*Math.PI/180,24*Math.PI/180);
  const notch=Math.max(town*(far?130:170),forest*(far?80:115));
  const relief=Math.hypot(source[i],source[i+2])-layout.radii[row],radius=(far?farRadii:nearRadii)[row]+notch+relief*(!far&&row<2?.05:1);
  let height;
  if(!far&&row<2){
   const key=source[i]+','+source[i+2];let foot=feet.get(key);
   if(foot===undefined){foot=Math.min(-.8,greatPlainsHeight(c*PLAINS_RADIUS,s*PLAINS_RADIUS)-.5);feet.set(key,foot);}
   height=foot;
  }else if(far)height=row===0?6:row===4?18:source[i+1]*3.2+[0,8,18,20][row];
  else height=row===5?10:source[i+1]*2.8+[0,0,3,6,8][row];
  out[i]=c*radius;out[i+1]=height;out[i+2]=s*radius;
 }
 return out;
}

// Move the painted ridge away from the reciprocal plains vista at the village
// gate. The original positions are cached for the forest and all vertex/index
// counts remain unchanged. A smooth angular blend avoids an abrupt cut edge.
export function villageVistaPositions(source){
 const out=Float32Array.from(source),farVertices=MOUNTAIN_RIDGE_LAYOUT.far.segments*(MOUNTAIN_RIDGE_LAYOUT.far.radii.length-1)*6;
 for(let i=0;i<source.length;i+=3){const angle=Math.atan2(source[i+2],source[i]),distance=passage(angle,Math.PI/2,.31,.78),radius=Math.hypot(source[i],source[i+2]);if(!distance||radius<1e-6)continue;const displacement=(i/3<farVertices?35:70)*distance;out[i]=source[i]*(1+displacement/radius);out[i+2]=source[i+2]*(1+displacement/radius);}
 return out;
}

// The mountains stand lower over the village's roofs than over the open plains. On the road out they rise to the height they have
// on the other side, with the fog that opens there (remaster-theme.js updateVillageNorthVista: villageVistaScale 1 → 1.75), so
// that nothing jumps at the line. Called with the scenery's own update; writes only when the step changes.
const PEAKS=Object.freeze({village:.90,plains:1.10}),VISTA_OPEN=1.75;
export const villageVistaShare=world=>world.mapId==='village'&&world.villageVistaScale>1?Math.min(1,(world.villageVistaScale-1)/(VISTA_OPEN-1)):0;
export function followVillageVista(world){
 const mesh=world.mountains;if(world.mapId!=='village'||!mesh?.metadata?.paintedPanorama)return;
 const height=PEAKS.village+(PEAKS.plains-PEAKS.village)*villageVistaShare(world);if(Math.abs(mesh.scaling.y-height)>1e-6)mesh.scaling.y=height;
}

const states=new WeakMap();
export function configureOutdoorVista(world,{village=true,plains=false,villageNotch=village}={}){
 const mesh=world.mountains;
 if(mesh?.metadata?.paintedPanorama){
  const mode=plains?'great-plains':villageNotch?'village':'monster-forest';
  mesh.unfreezeWorldMatrix();
  // Infinite-distance Alpine peak cylinder: tuned elevation per map so generous sky opens above roofs & treetops.
  if(plains)mesh.scaling.set(1,PEAKS.plains,1);
  else if(villageNotch)mesh.scaling.set(1,PEAKS.village,1);
  else mesh.scaling.set(1,0.96,1);
  mesh.rotation.y=plains?boundary.yaw:0;

  const mid=mesh.metadata.midgroundRing;
  if(mid&&!mid.isDisposed?.()){
   if(mid.metadata?.mode!==mode){
    const g=buildMidgroundGeometry(mode);
    mid.setVerticesData('position',g.positions,false);
    mid.setVerticesData('uv',g.uvs,false);
    mid.setVerticesData('uv2',g.uvs2,false);
    mid.setIndices(g.indices);
    mid.refreshBoundingInfo();
    mid.metadata.mode=mode;
   }
   mid.unfreezeWorldMatrix();
   mid.scaling.set(1,1,1);
   // Keep midground ring in exact world coordinates so world-angle portal notches
   // (village exterior at -158.5 deg, monster forest at -46 deg, village north gate at +90 deg) align 1:1.
   mid.rotation.y=0;
   mid.freezeWorldMatrix();
  }
 }else{
  let state=states.get(mesh);
  if(!state){state={base:Float32Array.from(mesh.getVerticesData('position')),plains:null,village:null,mode:'base'};states.set(mesh,state);}
  const mode=plains?'plains':villageNotch?'village':'base';
  if(state.mode!==mode){
   if(plains&&!state.plains)state.plains=plainsVistaPositions(state.base);
   if(mode==='village'&&!state.village)state.village=villageVistaPositions(state.base);
   mesh.setVerticesData('position',plains?state.plains:mode==='village'?state.village:state.base,false);mesh.refreshBoundingInfo();state.mode=mode;
  }
  mesh.unfreezeWorldMatrix();mesh.scaling.set(...(plains?[1,1,1]:village?VILLAGE_MOUNTAIN_SCALE:[1,1,1]));mesh.freezeWorldMatrix();
 }
 const yaw=plains?boundary.yaw:0;
 if(world.sky?.mesh)world.sky.mesh.rotation.y=yaw;
 world.lighting?.setWorldYaw(yaw);
 if(world.camera)world.camera.maxZ=plains?PLAINS_VISTA_FAR:village?350:220;
}
