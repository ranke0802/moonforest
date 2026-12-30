import {SKY_HORIZON} from './sky.js';
import {VILLAGE_PLAINS_BOUNDARY} from './village-plains-boundary.js';
import {FOREST_PLAINS_BOUNDARY} from './plains-forest-boundary.js';
import {fastOn} from './fast-switch.js';

export const PLAINS_FOREST_ATMOSPHERE=Object.freeze({innerRadius:18,outerRadius:60,fog:Object.freeze([.19,.23,.21])});
const previous=new WeakMap();
// 0.4 (2026-12-30): over these 42 m the lights turn by 100 degrees, and with every turn of the key light the still shadows round her (static-shadow-cache.js)
// and the shade of the whole land (v03/look/sky-shade.js) are drawn anew. In every frame until now; in steps of half a degree it is 26 times a second when
// she runs, 7 when she walks. No shadow lies more than a quarter of a degree off (3 cm at the tip of a house's, a dot of the shadow map or less). The sky turns smoothly as before.
export const LIGHT_STEP=Math.PI/360;
const stepped=fastOn('sunstep');
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function plainsForestAtmosphereWeight(position){
 if(!Number.isFinite(position?.x)||!Number.isFinite(position?.z))return 0;
 const p=FOREST_PLAINS_BOUNDARY.plainsPortal,distance=Math.hypot(position.x-p.x,position.z-p.z),{innerRadius,outerRadius}=PLAINS_FOREST_ATMOSPHERE;
 return smooth((outerRadius-distance)/(outerRadius-innerRadius));
}

// Only the plains owns this transition. No terrain, mesh, texture, or material
// is rebuilt; the existing lights, sky transform and scene uniforms are used.
export function updatePlainsBoundaryAtmosphere(world,position,force=false){
 if(world?.mapId!=='great-plains'||!world.scene||!world.lighting||!Number.isFinite(position?.x)||!Number.isFinite(position?.z))return false;
 const weight=plainsForestAtmosphereWeight(position),last=previous.get(world);
 if(!force&&last===weight)return false;
 previous.set(world,weight);
 const base=VILLAGE_PLAINS_BOUNDARY.yaw,target=FOREST_PLAINS_BOUNDARY.yaw,turn=Math.atan2(Math.sin(target-base),Math.cos(target-base))*weight,yaw=base+turn;
 world.lighting.setWorldYaw(stepped&&world.edition==='moonforest-0.4'&&weight>0&&weight<1?base+Math.round(turn/LIGHT_STEP)*LIGHT_STEP:yaw);
 if(world.sky?.mesh)world.sky.mesh.rotation.y=yaw;
 const rm=world.scene.metadata?.v03Remaster;
 if(rm?.active){
  // Preserve 0.3 Route B remaster palette while softly blending toward moonlit forest near its border.
  const bFog=world.v03Remaster?.baseFogColor??null;
  const br=bFog?bFog.r:0.55,bg=bFog?bFog.g:0.73,bb=bFog?bFog.b:0.83;
  world.scene.fogColor.set(br+(0.18-br)*weight,bg+(0.26-bg)*weight,bb+(0.40-bb)*weight);
 }else{
  const [r,g,b]=PLAINS_FOREST_ATMOSPHERE.fog;
  world.scene.fogColor.set(SKY_HORIZON.r+(r-SKY_HORIZON.r)*weight,SKY_HORIZON.g+(g-SKY_HORIZON.g)*weight,SKY_HORIZON.b+(b-SKY_HORIZON.b)*weight);
 }
 return true;
}
