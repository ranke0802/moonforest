import {SKY_HORIZON} from './sky.js';
import {VILLAGE_PLAINS_BOUNDARY} from './village-plains-boundary.js';
import {FOREST_PLAINS_BOUNDARY} from './plains-forest-boundary.js';

export const PLAINS_FOREST_ATMOSPHERE=Object.freeze({innerRadius:18,outerRadius:60,fog:Object.freeze([.19,.23,.21])});
const previous=new WeakMap();
// 0.4 (user 2026-12-30, a film of the run home from the monsters' forest: "하늘 이동속도가 너무 빠르고 원경이 깜빡거림. … 마물의 숲나와서 일정 거리동안"): not there any more. Between 60 and 18 m from the
// forest road the light, and the sky with it, was turned by 100 degrees so that both maps agree at their border: at a run the clouds went by the hills in seven seconds. And the haze was written
// twice, here (darker toward the forest) and four times a second by the hour (remaster-theme.js): the far land took now the one, now the other. The change of map has a cover over it: on the plains
// the light, the sky and the haze are the same wherever she stands. The editions before keep it.
const still=world=>world.edition==='moonforest-0.4';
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
 const weight=still(world)?0:plainsForestAtmosphereWeight(position),last=previous.get(world);
 if(!force&&last===weight)return false;
 previous.set(world,weight);
 const base=VILLAGE_PLAINS_BOUNDARY.yaw,target=FOREST_PLAINS_BOUNDARY.yaw,turn=Math.atan2(Math.sin(target-base),Math.cos(target-base))*weight,yaw=base+turn;
 world.lighting.setWorldYaw(yaw);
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
