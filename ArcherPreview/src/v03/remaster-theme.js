// MoonForest 0.4 background art remaster (Route B: 4-map color temperatures,
// cool teal/indigo colored shadows, crisp silhouette without dark background
// ink), continuous day-night cycle, random dynamic weather (clear/cloudy/fog/rain),
// and minimap clock/weather HUD chip.
//
// Characters, NPCs and monsters are deliberately untouched (no GBR toon/rim
// override): PaintedModelShade, monster-toon and npc-look keep their approved
// crisp colors, while only background scenery, ground, sky, distant mountains,
// fog, river, meadow and weather particles receive the remastered palette.
import {Color3,Vector2,Vector3,Vector4} from '@babylonjs/core';
import {SKY_HORIZON} from '../sky.js';
import {LOW_SUN_COLOURS,lowSunAt,lowSunSky,lowSunWay} from '../low-sun.js';
import {setText} from '../dom-write.js';
import {plainsRenderRange} from '../plains-view-distance.js';
import {followVillageVista,villageVistaShare} from '../outdoor-vista.js';
import {t} from './i18n.js';

export const V03_REMASTER_KEY='moonforest:v03-remaster:v1';
export const V03_CLOCK_KEY='moonforest:v03-clock:v1';
export const REMASTER_TIMES=Object.freeze(['auto','morning','sunset','moonlit']);
export const V03_WEATHERS=Object.freeze(['clear','cloudy','fog','rain']);
// 24 real minutes per 24 game hours (1 game hour = 1 real minute, night = 12 real minutes).
export const V03_DAY_SECONDS=24*60;
export const V03_START_HOUR=9;
// Seconds until the grass is dry after a rain.
const DRY_SECONDS=110;
const WEATHER_BLEND_SECONDS=10;
// How much of the sun's red, green and blue a rain sky keeps back.
const OVERCAST=Object.freeze([0.40,0.35,0.24]);
const CLOCK_REFRESH_SECONDS=0.25;
const CLOCK_SAVE_SECONDS=15;

const DEFAULT_PREFS=Object.freeze({enabled:true,time:'auto',nature:true,bgOutlines:false});

export function wrapHour(hour){
  const n=Number(hour);
  if(!Number.isFinite(n))return V03_START_HOUR;
  return ((n%24)+24)%24;
}

export function formatClock(hour){
  const totalFiveMin=Math.floor((wrapHour(hour)+1e-6)*12)%(24*12);
  const whole=Math.floor(totalFiveMin/12);
  const mins=(totalFiveMin%12)*5;
  return String(whole).padStart(2,'0')+':'+String(mins).padStart(2,'0');
}

export function timePhaseForHour(hour){
  const h=wrapHour(hour);
  if(h<4.8||h>=20.2)return 'night';
  if(h<7.4)return 'dawn';
  if(h<16.6)return 'day';
  return 'dusk';
}

const BELOW=.1;   // sin(.1*pi)*.54-.12: far enough down for both
export function moonDirectionForHour(hour,out){
  const h=wrapHour(hour);
  // 18:00 -> 0 (east rise), 00:00 -> 0.5 (high), 06:00 -> 1 (west set). It comes up from below the land and goes down behind it (BELOW of its way more at either end):
  // until 2026-12-30 it went out like a lamp seven degrees over the mountains, at the stroke of six.
  const v=((h+24-18)%24)/12,u=v>2-BELOW?v-2:v;
  if(u>1+BELOW){
    if(out){out[0]=0;out[1]=-1;out[2]=0;return out;}
    return [0,-1,0];
  }
  const angle=Math.PI*u;
  const x=Math.cos(angle)*0.82;
  const y=Math.sin(angle)*0.72+0.12;
  const z=-0.52;
  if(out){out[0]=x;out[1]=y;out[2]=z;return out;}
  return [x,y,z];
}

export function sunDirectionForHour(hour,out){
  const h=wrapHour(hour);
  const u=(h-5.8)/12.6; // 05:48 sunrise (east) -> 12:06 high -> 18:24 sunset (west)
  if(u<-BELOW||u>1+BELOW){
    if(out){out[0]=0;out[1]=-1;out[2]=0;return out;}
    return [0,-1,0];
  }
  const angle=Math.PI*u;
  const x=Math.cos(angle)*0.86;
  const y=Math.sin(angle)*0.54+0.12;
  const z=-0.52;
  if(out){out[0]=x;out[1]=y;out[2]=z;return out;}
  return [x,y,z];
}

// Random Markov weather roll (game hours). Rain occurs naturally and often clears through cloud.
export function rollV03Weather(previous='clear',hour=12,random=Math.random){
  const h=wrapHour(hour);
  const earlyDawn=h>=4.5&&h<=8.2;
  const table={
    clear:earlyDawn
      ?[['clear',.24],['cloudy',.36],['rain',.24],['fog',.16]]
      :[['clear',.34],['cloudy',.36],['rain',.24],['fog',.06]],
    cloudy:[['rain',.46],['clear',.34],['cloudy',.10],['fog',.10]],
    rain:[['cloudy',.46],['clear',.34],['rain',.12],['fog',.08]],
    fog:[['clear',.52],['cloudy',.32],['rain',.16]],
  }[previous]??[['clear',.4],['cloudy',.35],['rain',.25]];
  let r=Math.max(0,Math.min(0.999999,Number(random?.())||0));
  let picked=table[table.length-1][0];
  for(const [id,w] of table){
    if(r<w){picked=id;break;}
    r-=w;
  }
  const span={clear:[2.0,4.2],cloudy:[1.4,2.8],rain:[1.6,3.2],fog:[1.2,2.2]}[picked]??[2.0,3.5];
  const hours=span[0]+(span[1]-span[0])*(Number(random?.())||0);
  return {weather:picked,hours};
}

const WEATHER_TARGETS=Object.freeze({
  clear:Object.freeze({cloud:0,rain:0,fog:0}),
  cloudy:Object.freeze({cloud:0.46,rain:0,fog:0}),
  fog:Object.freeze({cloud:0.55,rain:0,fog:1}),
  rain:Object.freeze({cloud:0.74,rain:1,fog:0}),
  // Never rolled: it is what rain is in winter (world.winter, set by v03/look), and what the player may ask for. Drawn by v03/look/sky-snow.js.
  snow:Object.freeze({cloud:0.56,rain:0,fog:0,snow:1}),
});

export function readRemasterPrefs(storage){
  const out={...DEFAULT_PREFS};
  if(!storage)return out;
  try{
    const raw=storage.getItem(V03_REMASTER_KEY);
    if(!raw)return out;
    const parsed=JSON.parse(raw);
    if(parsed&&typeof parsed==='object'){
      if(typeof parsed.enabled==='boolean')out.enabled=parsed.enabled;
      if(REMASTER_TIMES.includes(parsed.time))out.time=parsed.time;
      if(typeof parsed.nature==='boolean')out.nature=parsed.nature;
      // v3 restores the cool Saturday default (bgOutlines OFF) so heavy 58k-tri Bayer-discard
      // scenery ink passes do not overheat mobile GPUs; hero/weapon/forge/monster/drop outlines remain ON.
      if(typeof parsed.bgOutlines==='boolean'&&parsed.bgOutlinesV3===true)out.bgOutlines=parsed.bgOutlines;
    }
  }catch{/* invalid saved preference falls back to defaults */}
  return out;
}

export function writeRemasterPrefs(storage,prefs){
  if(!storage)return false;
  try{
    const clean={
      enabled:prefs.enabled!==false,
      time:REMASTER_TIMES.includes(prefs.time)?prefs.time:'auto',
      nature:prefs.nature!==false,
      bgOutlines:prefs.bgOutlines===true,
      bgOutlinesV3:true,
    };
    storage.setItem(V03_REMASTER_KEY,JSON.stringify(clean));
    return true;
  }catch{return false;}
}

// Per-map Route B background palettes (0.3 only).
// Values are linear multipliers for VillageToonShade / VillageGroundShade
// and sRGB Color3 tuples for sky horizon, fog, mountain tint and river colors.
export const MAP_REMASTER_PRESETS=Object.freeze({
  village:Object.freeze({
    id:'village',
    sunTint:[1.06,1.03,0.94],
    shadowTint:[0.62,0.81,0.92],
    groundTint:[1.04,1.05,0.96],
    groundShadowTint:[0.47,0.62,0.78],
    satBoost:1.16,
    topLift:0.08,
    exposure:1.17,
    contrast:1.08,
    horizon:[0.64,0.80,0.92],
    fogColor:[0.56,0.72,0.84],
    mountainTint:[1.12,1.22,1.36],
    mountainHaze:[0.09,0.14,0.22],
    skyNight:0,
    skyGlow:[0.13,0.085,0.035],
    moonDir:[0.35,0.52,-0.78],
    riverShallow:[0.19,0.44,0.40],
    riverDeep:[0.08,0.25,0.32],
    riverSky:[0.42,0.61,0.70],
    grassTipTint:[1.06,1.12,0.88],
    particleMode:'pollen',
  }),
  'great-plains':Object.freeze({
    id:'great-plains',
    sunTint:[1.07,1.03,0.94],
    shadowTint:[0.62,0.81,0.92],
    groundTint:[1.04,1.05,0.96],
    groundShadowTint:[0.47,0.62,0.78],
    satBoost:1.16,
    topLift:0.08,
    exposure:1.17,
    contrast:1.08,
    horizon:[0.64,0.80,0.92],
    fogColor:[0.56,0.72,0.84],
    mountainTint:[1.10,1.20,1.34],
    mountainHaze:[0.09,0.14,0.22],
    skyNight:0,
    skyGlow:[0.13,0.085,0.035],
    moonDir:[0.35,0.52,-0.78],
    riverShallow:[0.19,0.44,0.40],
    riverDeep:[0.08,0.25,0.32],
    riverSky:[0.42,0.61,0.70],
    grassTipTint:[1.06,1.12,0.88],
    particleMode:'pollen',
  }),
  'monster-forest':Object.freeze({
    id:'monster-forest',
    sunTint:[0.82,0.91,1.12],
    shadowTint:[0.44,0.58,0.86],
    groundTint:[0.80,0.90,1.06],
    groundShadowTint:[0.40,0.52,0.76],
    satBoost:1.05,
    topLift:0.04,
    exposure:1.09,
    contrast:1.09,
    horizon:[0.22,0.31,0.47],
    fogColor:[0.18,0.26,0.40],
    mountainTint:[0.52,0.64,0.86],
    mountainHaze:[0.02,0.04,0.08],
    skyNight:0.86,
    skyGlow:[0.02,0.06,0.16],
    moonDir:[0.38,0.56,-0.73],
    riverShallow:[0.10,0.36,0.46],
    riverDeep:[0.04,0.16,0.28],
    riverSky:[0.24,0.38,0.60],
    grassTipTint:[0.80,1.10,1.12],
    particleMode:'firefly',
  }),
  'witch-cave':Object.freeze({
    id:'witch-cave',
    cave:true,
    sunTint:[1.02,0.98,1.08],
    shadowTint:[0.66,0.60,0.88],
    groundTint:[1.00,0.98,1.05],
    groundShadowTint:[0.54,0.48,0.74],
    satBoost:1.05,
    topLift:0.03,
    exposure:1.15,
    contrast:1.08,
    horizon:null,
    fogColor:null,
    mountainTint:null,
    mountainHaze:null,
    skyNight:0,
    skyGlow:[0,0,0],
    moonDir:[0,-1,0],
    riverShallow:[0.15,0.42,0.48],
    riverDeep:[0.06,0.20,0.30],
    riverSky:[0.4,0.5,0.65],
    grassTipTint:[1,1,1],
    particleMode:'none',
  }),
});

export const TIME_REMASTER_OVERRIDES=Object.freeze({
  morning:Object.freeze({
    hour:10.0,
    sunTint:[1.06,1.03,0.95],
    shadowTint:[0.63,0.82,0.92],
    groundTint:[1.04,1.05,0.97],
    groundShadowTint:[0.48,0.63,0.79],
    satBoost:1.15,
    topLift:0.08,
    exposure:1.17,
    contrast:1.08,
    horizon:[0.61,0.80,0.91],
    fogColor:[0.55,0.73,0.83],
    mountainTint:[1.24,1.38,1.50],
    mountainHaze:[0.08,0.14,0.20],
    skyNight:0,
    skyGlow:[0.07,0.04,0.01],
    moonDir:[0.35,0.52,-0.78],
    riverShallow:[0.19,0.45,0.41],
    riverDeep:[0.08,0.26,0.33],
    riverSky:[0.44,0.63,0.72],
    grassTipTint:[1.07,1.13,0.89],
    particleMode:'pollen',
  }),
  sunset:Object.freeze({
    hour:18.0,
    sunTint:[1.15,0.94,0.77],
    shadowTint:[0.58,0.62,0.88],
    groundTint:[1.10,0.95,0.82],
    groundShadowTint:[0.50,0.54,0.78],
    satBoost:1.14,
    topLift:0.06,
    exposure:1.14,
    contrast:1.10,
    horizon:[0.90,0.63,0.46],
    fogColor:[0.80,0.56,0.44],
    mountainTint:[1.30,0.98,0.90],
    mountainHaze:[0.12,0.07,0.06],
    skyNight:0.10,
    skyGlow:[0.44,0.18,0.04],
    moonDir:[0.35,0.52,-0.78],
    riverShallow:[0.34,0.50,0.46],
    riverDeep:[0.13,0.24,0.34],
    riverSky:[0.90,0.58,0.40],
    grassTipTint:[1.28,1.06,0.74],
    particleMode:'pollen',
  }),
  moonlit:Object.freeze({
    hour:22.5,
    sunTint:[0.44,0.54,0.78],
    shadowTint:[0.22,0.32,0.56],
    groundTint:[0.43,0.52,0.74],
    groundShadowTint:[0.20,0.29,0.50],
    satBoost:1.05,
    topLift:0.04,
    exposure:1.06,
    contrast:1.09,
    horizon:[0.16,0.24,0.39],
    fogColor:[0.14,0.21,0.35],
    mountainTint:[0.42,0.54,0.76],
    mountainHaze:[0.02,0.04,0.08],
    skyNight:0.92,
    skyGlow:[0.02,0.05,0.14],
    moonDir:[0.38,0.56,-0.73],
    riverShallow:[0.10,0.36,0.48],
    riverDeep:[0.04,0.15,0.29],
    riverSky:[0.24,0.38,0.62],
    grassTipTint:[0.78,1.10,1.14],
    particleMode:'firefly',
  }),
});

// Continuous 24-hour outdoor keyframes for natural time progression.
// Early evening (~20:30) keeps atmospheric dusk-night readability, while deep night
// (22:20-03:00) darkens ~45% and pairs with the 0-DC 7.5m firefly radiance around the player.
const EARLY_NIGHT_KEY=Object.freeze({
  sunTint:[0.56,0.68,0.96],shadowTint:[0.28,0.40,0.70],
  groundTint:[0.54,0.66,0.92],groundShadowTint:[0.26,0.37,0.62],
  satBoost:1.05,topLift:0.03,exposure:1.06,contrast:1.10,
  horizon:[0.14,0.21,0.36],fogColor:[0.12,0.19,0.33],
  mountainTint:[0.40,0.52,0.78],mountainHaze:[0.02,0.04,0.09],
  skyNight:0.86,skyGlow:[0.02,0.05,0.14],
  riverShallow:[0.09,0.32,0.46],riverDeep:[0.03,0.13,0.26],riverSky:[0.20,0.34,0.58],
  grassTipTint:[0.70,0.98,1.10],
});
const DEEP_NIGHT_KEY=Object.freeze({
  sunTint:[0.32,0.41,0.64],shadowTint:[0.15,0.22,0.43],
  groundTint:[0.30,0.39,0.59],groundShadowTint:[0.14,0.20,0.39],
  satBoost:1.03,topLift:0.02,exposure:1.04,contrast:1.11,
  horizon:[0.065,0.105,0.20],fogColor:[0.055,0.090,0.175],
  mountainTint:[0.22,0.30,0.50],mountainHaze:[0.01,0.02,0.05],
  skyNight:1.0,skyGlow:[0.01,0.03,0.09],
  riverShallow:[0.05,0.18,0.28],riverDeep:[0.02,0.08,0.17],riverSky:[0.11,0.20,0.38],
  grassTipTint:[0.46,0.68,0.80],
});
const DAWN_KEY=Object.freeze({
  sunTint:[1.08,0.96,0.92],shadowTint:[0.56,0.66,0.90],
  groundTint:[1.03,0.96,0.93],groundShadowTint:[0.48,0.58,0.80],
  satBoost:1.10,topLift:0.06,exposure:1.12,contrast:1.09,
  horizon:[0.84,0.68,0.62],fogColor:[0.70,0.58,0.58],
  mountainTint:[0.98,0.88,1.06],mountainHaze:[0.09,0.08,0.12],
  skyNight:0.28,skyGlow:[0.36,0.18,0.14],
  riverShallow:[0.24,0.46,0.46],riverDeep:[0.10,0.23,0.34],riverSky:[0.74,0.58,0.56],
  grassTipTint:[1.12,1.08,0.92],
});
const MORNING_KEY=Object.freeze({
  sunTint:[1.06,1.03,0.94],shadowTint:[0.62,0.81,0.92],
  groundTint:[1.04,1.05,0.96],groundShadowTint:[0.47,0.62,0.78],
  satBoost:1.16,topLift:0.08,exposure:1.17,contrast:1.08,
  horizon:[0.64,0.80,0.92],fogColor:[0.56,0.72,0.84],
  mountainTint:[1.12,1.22,1.36],mountainHaze:[0.09,0.14,0.22],
  skyNight:0.0,skyGlow:[0.13,0.085,0.035],
  riverShallow:[0.19,0.44,0.40],riverDeep:[0.08,0.25,0.32],riverSky:[0.42,0.61,0.70],
  grassTipTint:[1.06,1.12,0.88],
});
const AFTERNOON_KEY=Object.freeze({
  sunTint:[1.08,1.02,0.91],shadowTint:[0.62,0.79,0.91],
  groundTint:[1.05,1.03,0.94],groundShadowTint:[0.47,0.61,0.77],
  satBoost:1.16,topLift:0.08,exposure:1.17,contrast:1.08,
  horizon:[0.68,0.80,0.89],fogColor:[0.59,0.72,0.80],
  mountainTint:[1.12,1.18,1.30],mountainHaze:[0.09,0.13,0.19],
  skyNight:0.0,skyGlow:[0.18,0.105,0.035],
  riverShallow:[0.21,0.45,0.41],riverDeep:[0.09,0.25,0.32],riverSky:[0.48,0.63,0.69],
  grassTipTint:[1.10,1.12,0.86],
});
const SUNSET_KEY=Object.freeze({
  sunTint:[1.15,0.94,0.77],shadowTint:[0.58,0.62,0.88],
  groundTint:[1.10,0.95,0.82],groundShadowTint:[0.50,0.54,0.78],
  satBoost:1.14,topLift:0.06,exposure:1.14,contrast:1.10,
  horizon:[0.90,0.63,0.46],fogColor:[0.80,0.56,0.44],
  mountainTint:[1.30,0.98,0.90],mountainHaze:[0.12,0.07,0.06],
  skyNight:0.10,skyGlow:[0.44,0.18,0.04],
  riverShallow:[0.34,0.50,0.46],riverDeep:[0.13,0.24,0.34],riverSky:[0.90,0.58,0.40],
  grassTipTint:[1.28,1.06,0.74],
});
const TWILIGHT_KEY=Object.freeze({
  sunTint:[0.90,0.86,1.04],shadowTint:[0.46,0.54,0.86],
  groundTint:[0.88,0.87,1.00],groundShadowTint:[0.42,0.49,0.76],
  satBoost:1.08,topLift:0.05,exposure:1.10,contrast:1.10,
  horizon:[0.42,0.36,0.54],fogColor:[0.34,0.31,0.47],
  mountainTint:[0.72,0.68,0.92],mountainHaze:[0.05,0.05,0.10],
  skyNight:0.55,skyGlow:[0.18,0.09,0.14],
  riverShallow:[0.16,0.38,0.47],riverDeep:[0.06,0.18,0.31],riverSky:[0.44,0.40,0.60],
  grassTipTint:[0.94,1.04,1.04],
});

const DAY_KEYFRAMES=Object.freeze([
  Object.freeze({hour:0.0,...DEEP_NIGHT_KEY}),
  Object.freeze({hour:3.0,...DEEP_NIGHT_KEY}),
  Object.freeze({hour:4.5,...EARLY_NIGHT_KEY}),
  Object.freeze({hour:5.9,...DAWN_KEY}),
  Object.freeze({hour:7.5,...MORNING_KEY}),
  Object.freeze({hour:14.5,...MORNING_KEY}),
  Object.freeze({hour:16.2,...AFTERNOON_KEY}),
  Object.freeze({hour:17.9,...SUNSET_KEY}),
  Object.freeze({hour:19.3,...TWILIGHT_KEY}),
  Object.freeze({hour:20.5,...EARLY_NIGHT_KEY}),
  Object.freeze({hour:22.3,...DEEP_NIGHT_KEY}),
  Object.freeze({hour:24.0,...DEEP_NIGHT_KEY}),
]);

function lerp(a,b,k){return a+(b-a)*k;}
function lerpTriple(out,a,b,k){
  out[0]=a[0]+(b[0]-a[0])*k;
  out[1]=a[1]+(b[1]-a[1])*k;
  out[2]=a[2]+(b[2]-a[2])*k;
}
function smoothstep01(t){const c=Math.max(0,Math.min(1,t));return c*c*(3-2*c);}

function makeSampleBuffer(){
  return {
    sunTint:[1,1,1],shadowTint:[0.6,0.8,0.9],
    groundTint:[1,1,1],groundShadowTint:[0.5,0.7,0.8],
    satBoost:1.15,topLift:0.08,exposure:1.17,contrast:1.08,
    horizon:[0.6,0.79,0.91],fogColor:[0.55,0.73,0.83],
    mountainTint:[1.24,1.38,1.50],mountainHaze:[0.08,0.14,0.20],
    skyNight:0,skyGlow:[0.06,0.035,0],moonDir:[0.35,0.52,-0.78],
    riverShallow:[0.19,0.44,0.40],riverDeep:[0.08,0.25,0.32],riverSky:[0.42,0.61,0.70],
    grassTipTint:[1.06,1.12,0.88],
    particleMode:'pollen',
    cave:false,
  };
}

export function sampleDayPalette(hour,mapId='great-plains',out=makeSampleBuffer()){
  const base=MAP_REMASTER_PRESETS[mapId]??MAP_REMASTER_PRESETS['great-plains'];
  if(base.cave)return base;
  const h=wrapHour(hour);
  let i=0;
  while(i<DAY_KEYFRAMES.length-2&&h>=DAY_KEYFRAMES[i+1].hour)i++;
  const a=DAY_KEYFRAMES[i],b=DAY_KEYFRAMES[i+1];
  const k=smoothstep01((h-a.hour)/Math.max(1e-4,b.hour-a.hour));
  out.cave=false;
  lerpTriple(out.sunTint,a.sunTint,b.sunTint,k);
  lerpTriple(out.shadowTint,a.shadowTint,b.shadowTint,k);
  lerpTriple(out.groundTint,a.groundTint,b.groundTint,k);
  lerpTriple(out.groundShadowTint,a.groundShadowTint,b.groundShadowTint,k);
  out.satBoost=lerp(a.satBoost,b.satBoost,k);
  out.topLift=lerp(a.topLift,b.topLift,k);
  out.exposure=lerp(a.exposure,b.exposure,k);
  out.contrast=lerp(a.contrast,b.contrast,k);
  lerpTriple(out.horizon,a.horizon,b.horizon,k);
  lerpTriple(out.fogColor,a.fogColor,b.fogColor,k);
  lerpTriple(out.mountainTint,a.mountainTint,b.mountainTint,k);
  lerpTriple(out.mountainHaze,a.mountainHaze,b.mountainHaze,k);
  out.skyNight=lerp(a.skyNight,b.skyNight,k);
  lerpTriple(out.skyGlow,a.skyGlow,b.skyGlow,k);
  moonDirectionForHour(h,out.moonDir);
  lerpTriple(out.riverShallow,a.riverShallow,b.riverShallow,k);
  lerpTriple(out.riverDeep,a.riverDeep,b.riverDeep,k);
  lerpTriple(out.riverSky,a.riverSky,b.riverSky,k);
  lerpTriple(out.grassTipTint,a.grassTipTint,b.grassTipTint,k);

  // Monster Forest sits beneath a dense moonlit canopy: keep it slightly cooler
  // and deeper than the open plains even by day, while still tracking the 24h cycle.
  if(mapId==='monster-forest'){
    const canopy=0.45;
    const f=MAP_REMASTER_PRESETS['monster-forest'];
    lerpTriple(out.sunTint,out.sunTint,f.sunTint,canopy);
    lerpTriple(out.shadowTint,out.shadowTint,f.shadowTint,canopy);
    lerpTriple(out.groundTint,out.groundTint,f.groundTint,canopy);
    lerpTriple(out.groundShadowTint,out.groundShadowTint,f.groundShadowTint,canopy);
    lerpTriple(out.horizon,out.horizon,f.horizon,canopy*0.65);
    lerpTriple(out.fogColor,out.fogColor,f.fogColor,canopy*0.7);
    lerpTriple(out.mountainTint,out.mountainTint,f.mountainTint,canopy*0.65);
    out.exposure=lerp(out.exposure,f.exposure,canopy*0.6);
    out.skyNight=Math.max(out.skyNight,0.22);
  }

  out.particleMode=(out.skyNight>=0.28||mapId==='monster-forest')?'firefly':'pollen';
  return out;
}

export function resolveRemasterPreset(mapId,time='auto',hour=null){
  const base=MAP_REMASTER_PRESETS[mapId]??MAP_REMASTER_PRESETS['great-plains'];
  if(base.cave)return base;
  if(time&&time!=='auto'){
    const over=TIME_REMASTER_OVERRIDES[time];
    return over?{...base,...over}:base;
  }
  if(Number.isFinite(hour))return sampleDayPalette(hour,mapId);
  return base;
}

const CHIP_ICONS=Object.freeze({
  sun:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.1"/><path d="M8 1.2v2.2M8 12.6v2.2M1.2 8h2.2M12.6 8h2.2M3.2 3.2l1.6 1.6M11.2 11.2l1.6 1.6M12.8 3.2l-1.6 1.6M4.8 11.2l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  dawn:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 11.5h12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M4.6 11.5a3.4 3.4 0 0 1 6.8 0Z"/><path d="M8 4v2M3.8 6.4l1.4 1.4M12.2 6.4l-1.4 1.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  moon:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11.6 10.9A5.6 5.6 0 0 1 6.2 2.2a6 6 0 1 0 7.6 7.6 5.6 5.6 0 0 1-2.2 1.1Z"/></svg>',
  cloudy:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 12.2a3 3 0 0 1-.4-6 4 4 0 0 1 7.6.9 2.6 2.6 0 0 1-.2 5.1Z"/></svg>',
  fog:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 8.8a2.7 2.7 0 0 1-.4-5.4 3.6 3.6 0 0 1 6.9.8 2.3 2.3 0 0 1-.2 4.6Z"/><path d="M2.5 11.2h11M4 13.6h8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  rain:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 9.3a3 3 0 0 1-.4-6 4 4 0 0 1 7.6.9 2.6 2.6 0 0 1-.2 5.1Z"/><path d="M5.1 11.3 4.2 14M8.2 11.3 7.3 14M11.2 11.3l-.9 2.7" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  snow:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 9.3a3 3 0 0 1-.4-6 4 4 0 0 1 7.6.9 2.6 2.6 0 0 1-.2 5.1Z"/><path d="M4.6 11.6v0M8 11.6v0M11.4 11.6v0M6.3 13.9v0M9.7 13.9v0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  cave:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 13.5 3.6 6.2A4.6 4.6 0 0 1 8 2.8a4.6 4.6 0 0 1 4.4 3.4L14 13.5h-3.4l-.8-3.8a1.9 1.9 0 0 0-3.6 0l-.8 3.8Z"/></svg>',
});

const WHITE=Color3.White();
const ONE_TRIPLE=Object.freeze([1,1,1]);
const CLASSIC_SHADOW_TRIPLE=Object.freeze([0.76,0.76,0.76]);
const CLASSIC_GROUND_SHADOW_TRIPLE=Object.freeze([0.60,0.60,0.60]);

function ensureRemasterState(scene){
  scene.metadata??={};
  if(!scene.metadata.v03Remaster){
    scene.metadata.v03Remaster={
      active:false,
      bgOutlines:true,
      nature:false,
      mapId:'village',
      timeMode:'auto',
      timePhase:'day',
      hour:V03_START_HOUR,
      weatherMode:'clear',
      weatherSetting:'auto',
      rainIntensity:0,
      fogIntensity:0,
      caveApproach:0,
      cloudIntensity:0,
      sunTint:[1,1,1],
      airTint:[1,1,1],
      shadowTint:[0.76,0.76,0.76],
      groundTint:[1,1,1],
      groundShadowTint:[0.6,0.6,0.6],
      satBoost:1,
      topLift:0,
      riverShallow:[0.16,0.56,0.55],
      riverDeep:[0.05,0.28,0.38],
      riverSky:[0.52,0.76,0.90],
      grassTipTint:[1.14,1.20,0.88],
      particleMode:'none',
      skyNight:0,
      fireflyLight:[0,0,0,0],
      sunDir:[0,-1,0],
      moonDir:[0,-1,0],
    };
  }
  return scene.metadata.v03Remaster;
}

function copyTriple(dst,src){dst[0]=src[0];dst[1]=src[1];dst[2]=src[2];}

export function createV03Remaster({
  world,
  storage=null,
  clockStorage=null,
  getWeather=()=>'auto',
  chipHost=null,
  random=Math.random,
  onChange=()=>{},
  // Heard as well as seen (rain-sound.js).
  sound=null,
}){
  const prefs=readRemasterPrefs(storage);
  const persistClock=clockStorage??storage;
  const skyNightVec=new Vector3(0,0,0);
  const skyNightVec4=new Vector4(0,0,0,0);
  const skyGlowVec=new Vector3(0,0,0);
  const moonDirVec=new Vector3(0,-1,0);
  const liveMoonBuf=[0,-1,0];
  const sunDirVec=new Vector3(0,-1,0);
  const liveSunBuf=[0,-1,0];
  // The sky with the sun low (low-sun.js): its eight colours, and the way to the sun while it is just under the land (sunDirVec is straight down then).
  const lowSun=new Float32Array(LOW_SUN_COLOURS*4),lowSunVec=new Vector3(0,-1,0);
  function skySun(hour){
    if(sunDirVec.y>-.999||!(lowSunAt(wrapHour(hour))>0))return sunDirVec;
    lowSunWay(wrapHour(hour),liveSunBuf);return lowSunVec.set(liveSunBuf[0],liveSunBuf[1],liveSunBuf[2]).normalize();
  }
  const horizonColor=new Color3();
  const baseFogColor=new Color3(0.55,0.73,0.83);
  const mountainColor=new Color3(1,1,1);
  const mountainHaze=new Color3(0,0,0);
  const mountainGlow=new Color3(0,0,0);
  const mountainImageProc=new Vector2(1.07,0.08);
  const midTintColor=new Color3(1,1,1);
  const midGroundColor=new Color3(0.35,0.42,0.25);
  const BLACK=Color3.Black();
  const sampleBuf=makeSampleBuffer();
  // Zero-thermal transient combat tone pulse buffers (multiplied into frozen-material UBO state only;
  // never touches exposure/contrast, fogMode or material.unfreeze()).
  const baseSun=[1,1,1],baseShadow=[0.76,0.76,0.76],baseGround=[1,1,1],baseGroundShadow=[0.6,0.6,0.6];
  let baseSat=1;
  const tonePulse={active:false,elapsed:0,hold:0,fade:0.2,dim:0,cool:0,sat:1};

  function syncTonePulse(state){
    if(!state)return;
    if(!tonePulse.active){
      copyTriple(state.sunTint,baseSun);
      copyTriple(state.shadowTint,baseShadow);
      copyTriple(state.groundTint,baseGround);
      copyTriple(state.groundShadowTint,baseGroundShadow);
      state.satBoost=baseSat;
      return;
    }
    const e=tonePulse.elapsed<=tonePulse.hold?1:Math.max(0,1-(tonePulse.elapsed-tonePulse.hold)/Math.max(0.01,tonePulse.fade));
    const w=e*e;
    const lum=1-tonePulse.dim*w;
    const cool=tonePulse.cool*w;
    const rMul=lum*(1-cool*0.45),gMul=lum*(1-cool*0.14),bMul=lum*(1+cool*0.22);
    state.sunTint[0]=baseSun[0]*rMul;state.sunTint[1]=baseSun[1]*gMul;state.sunTint[2]=baseSun[2]*bMul;
    state.shadowTint[0]=baseShadow[0]*rMul;state.shadowTint[1]=baseShadow[1]*gMul;state.shadowTint[2]=baseShadow[2]*bMul;
    state.groundTint[0]=baseGround[0]*rMul;state.groundTint[1]=baseGround[1]*gMul;state.groundTint[2]=baseGround[2]*bMul;
    state.groundShadowTint[0]=baseGroundShadow[0]*rMul;state.groundShadowTint[1]=baseGroundShadow[1]*gMul;state.groundShadowTint[2]=baseGroundShadow[2]*bMul;
    state.satBoost=baseSat*(1+(tonePulse.sat-1)*w);
  }
  function clearTonePulse(){
    if(!tonePulse.active)return;
    tonePulse.active=false;tonePulse.elapsed=0;
    const st=world?.scene?.metadata?.v03Remaster;
    if(st)syncTonePulse(st);
  }
  function pulseTone({dim=0.22,cool=0.18,sat=0.85,hold=0.06,fade=0.22}={}){
    if(disposed||!world?.scene||world.scene.isDisposed)return false;
    const st=world.scene.metadata?.v03Remaster;
    if(!st?.active)return false;
    const d=Math.max(0,Math.min(0.45,Number(dim)||0));
    const c=Math.max(0,Math.min(0.45,Number(cool)||0));
    const s=Math.max(0.45,Math.min(1.25,Number.isFinite(sat)?sat:1));
    const h=Math.max(0,Math.min(0.4,Number(hold)||0));
    const f=Math.max(0.05,Math.min(0.8,Number(fade)||0.2));
    if(tonePulse.active&&tonePulse.dim>d&&tonePulse.elapsed<(tonePulse.hold+tonePulse.fade)*0.4)return false;
    tonePulse.active=true;tonePulse.elapsed=0;tonePulse.dim=d;tonePulse.cool=c;tonePulse.sat=s;tonePulse.hold=h;tonePulse.fade=f;
    syncTonePulse(st);
    return true;
  }

  // Continuous day-night & random weather runtime state.
  const clock={
    hour:V03_START_HOUR,
    autoWeather:'clear',
    weatherLeft:1.5,
    cloud:0,
    rain:0,
    fog:0,
    refreshTimer:0,
    saveTimer:CLOCK_SAVE_SECONDS,
    // held: the story has the hour. told: and the weather (party/chapter-stage.js). Both come before what the settings hold fast: until
    // 2026-12-26 somebody who had chosen the blue moonlight read of rain at noon under the stars.
    held:false,told:false,
    // How long a change of weather takes, and how dark it gets before rain (0: as that weather has it).
    blend:WEATHER_BLEND_SECONDS,cloudTo:0,
    // How wet everything still is from the last rain (1: it rains or has just stopped), and where the sun falls first ({x,z}, a told scene's) or null.
    wet:0,sunAt:null,snow:0,
  };
  const timeFixed=()=>prefs.time!=='auto'&&!clock.held;
  function loadClockFromStorage(){
    clock.hour=V03_START_HOUR;
    clock.autoWeather='clear';
    clock.weatherLeft=1.5+Math.max(0,Math.min(1,Number(random?.())||0))*1.0; // ~45..75s until first random weather shift
    clock.cloud=0;clock.rain=0;clock.fog=0;clock.snow=0;
    clock.refreshTimer=0;
    clock.saveTimer=CLOCK_SAVE_SECONDS;
    try{
      const saved=JSON.parse(persistClock?.getItem?.(V03_CLOCK_KEY)??'null');
      if(saved&&typeof saved==='object'){
        if(Number.isFinite(saved.hour))clock.hour=wrapHour(saved.hour);
        if(V03_WEATHERS.includes(saved.weather))clock.autoWeather=saved.weather;
        if(Number.isFinite(saved.left)&&saved.left>0.05)clock.weatherLeft=Math.min(8,saved.left);
        const tgt=WEATHER_TARGETS[clock.autoWeather]??WEATHER_TARGETS.clear;
        clock.cloud=tgt.cloud;clock.rain=tgt.rain;clock.fog=tgt.fog;
      }
    }catch{/* start with clean morning */}
  }
  loadClockFromStorage();

  function saveClock(){
    try{
      persistClock?.setItem?.(V03_CLOCK_KEY,JSON.stringify({
        hour:+clock.hour.toFixed(3),
        weather:clock.autoWeather,
        left:+clock.weatherLeft.toFixed(3),
      }));
    }catch{/* storage optional */}
  }

  // Minimap time + weather HUD chip (mounted inside #dot-minimap when chipHost is provided).
  let chip=null,chipIcon=null,chipTime=null,chipWeather=null,lastChipKey='';
  function ensureChip(){
    if(disposed||!chipHost)return;
    const host=typeof chipHost==='function'?chipHost():chipHost;
    if(!host?.ownerDocument)return;
    if(!chip){
      const doc=host.ownerDocument;
      chip=doc.createElement('div');
      chip.className='v03-sky-chip';
      chip.setAttribute('role','status');
      chip.setAttribute('aria-live','off');
      chipIcon=doc.createElement('i');
      chipTime=doc.createElement('b');
      chipWeather=doc.createElement('span');
      chip.append(chipIcon,chipTime,chipWeather);
    }
    if(chip.parentNode!==host)host.append(chip);
  }

  // The hour the light is taken from: in winter (world.winter) the sun comes half an hour later and goes half an hour sooner, the clock stays what it is.
  function litHour(){const h=effectiveHour();return world?.winter===true?Math.max(0,Math.min(23.99,12+(h-12)*1.09)):h;}
  function effectiveHour(){
    if(!timeFixed())return clock.hour;
    if(prefs.time==='morning')return TIME_REMASTER_OVERRIDES.morning.hour;
    if(prefs.time==='sunset')return TIME_REMASTER_OVERRIDES.sunset.hour;
    if(prefs.time==='moonlit')return TIME_REMASTER_OVERRIDES.moonlit.hour;
    return clock.hour;
  }

  function weatherSetting(){
    if(clock.told)return 'auto';
    const raw=getWeather?.();
    if(raw==='auto'||raw==='snow'||V03_WEATHERS.includes(raw))return raw;
    return 'auto';
  }

  function activeWeather(){
    const setting=weatherSetting();
    return setting!=='auto'?setting:clock.autoWeather==='rain'&&world?.winter===true?'snow':clock.autoWeather;
  }

  function syncWeatherBlends(instant){
    const w=activeWeather();
    const tgt=WEATHER_TARGETS[w]??WEATHER_TARGETS.clear;
    if(instant){
      clock.cloud=Math.max(tgt.cloud,clock.cloudTo);
      clock.rain=tgt.rain;
      clock.fog=tgt.fog;
      clock.snow=tgt.snow??0;
    }
    return tgt;
  }

  function updateChip(){
    ensureChip();
    if(!chip)return;
    const cave=!!world?.cave;
    const h=effectiveHour();
    const phase=timePhaseForHour(h);
    const w=cave?'cave':activeWeather();
    const clockText=formatClock(h);
    const weatherLabel=t(`sky.${w}`);
    const iconKey=cave
      ?'cave'
      :w!=='clear'
        ?w
        :phase==='night'
          ?'moon'
          :(phase==='dawn'||phase==='dusk')?'dawn':'sun';
    const key=`${iconKey}|${clockText}|${weatherLabel}|${phase}|${w}`;
    if(key===lastChipKey)return;
    lastChipKey=key;
    if(iconKey!==chipIcon.dataset?.icon){chipIcon.innerHTML=CHIP_ICONS[iconKey]??CHIP_ICONS.sun;if(chipIcon.dataset)chipIcon.dataset.icon=iconKey;}
    setText(chipTime,clockText);
    setText(chipWeather,weatherLabel);
    chip.dataset.phase=phase;
    chip.dataset.weather=w;
    chip.setAttribute('aria-label',`${clockText} · ${weatherLabel}`);
  }

  let disposed=false,lastVistaScale=1,lastVistaStep=1,lastDemandVista=1,lastCaveApproach=0,lastMountainKey='',lastBgOutlines=null;
  let meadow=null,weatherFx=null,caveSanctuary=null,cavePlatforms=null;
  const listeners=new Set();

  // Updating scene.imageProcessingConfiguration.exposure/contrast fires Babylon's
  // onUpdateParameters observable, marking EVERY PBR submesh dirty (128 materials x
  // 1,018 meshes -> 50-172ms hitch every 0.25s during dawn/dusk). Only write when the
  // target actually changes (map entry or explicit setting switch), never on 0.25s ticks.
  function syncImageProcessing(scene,exposure,contrast){
    const ipc=scene?.imageProcessingConfiguration;
    if(!ipc)return;
    if(Math.abs((ipc.exposure??1)-exposure)>1e-4)ipc.exposure=exposure;
    if(Math.abs((ipc.contrast??1)-contrast)>1e-4)ipc.contrast=contrast;
  }

  function notify(){
    for(const fn of listeners){try{fn(prefs);}catch{/* listener error isolated */}}
    onChange(prefs);
  }

  function applyOutdoorFog(scene,state){
    if(world.cave||world.villageOverview)return;
    const baseRange=plainsRenderRange(world);
    const baseStart=baseRange.fogStart;
    const baseEnd=baseRange.fogEnd;
    // Keep Bayer geometry-cull bounds at clear-weather range so fog weather softly blends
    // trees into atmospheric mist instead of dissolving them into 38m checkerboard dots.
    if(state){state.farClipStart=baseStart;state.farClipEnd=baseEnd;}
    let targetStart=baseStart;
    let targetEnd=baseEnd;
    if(clock.fog>0.005){
      const fogS=Math.min(baseStart,38);
      const fogE=Math.min(baseEnd,105);
      targetStart=lerp(targetStart,fogS,clock.fog);
      targetEnd=lerp(targetEnd,fogE,clock.fog);
    }
    if(clock.rain>0.005){
      // (goes over with the road out to the north gate, as everything else there: until 2026-12-30 it jumped by forty metres within one step)
      const open=villageVistaShare(world);
      const rainStartCap=68+40*open;
      const rainEndCap=158+47*open;
      const rainS=Math.min(baseStart,rainStartCap);
      const rainE=Math.min(baseEnd,rainEndCap);
      targetStart=lerp(targetStart,rainS,clock.rain);
      targetEnd=lerp(targetEnd,rainE,clock.rain);
    }
    if(world.mapId==='monster-forest'&&state?.active&&(state.caveApproach??0)>0.005){
      const ca=state.caveApproach;
      targetStart=lerp(targetStart,Math.min(targetStart,34),ca*0.42);
      targetEnd=lerp(targetEnd,Math.min(targetEnd,96),ca*0.36);
      if(scene.fogColor){
        scene.fogColor.set(
          lerp(baseFogColor.r,0.032,ca*0.62),
          lerp(baseFogColor.g,0.056,ca*0.62),
          lerp(baseFogColor.b,0.145,ca*0.62)
        );
      }
    }else if(scene.fogColor&&state?.active&&!world.cave){
      scene.fogColor.copyFrom(baseFogColor);
    }
    if(Math.abs((scene.fogStart??0)-targetStart)>1e-3)scene.fogStart=targetStart;
    if(Math.abs((scene.fogEnd??0)-targetEnd)>1e-3)scene.fogEnd=targetEnd;
  }

  function apply({instantWeather=false}={}){
    if(disposed||!world?.scene||world.scene.isDisposed)return;
    const scene=world.scene,state=ensureRemasterState(scene);
    const mapId=world.mapId??'village',cave=!!world.cave;
    const setting=weatherSetting();
    const weather=activeWeather();
    if(instantWeather||setting!=='auto')syncWeatherBlends(true);
    const active=prefs.enabled===true;
    const h=litHour();
    const phase=timePhaseForHour(h);
    const preset=!timeFixed()
      ?sampleDayPalette(h,mapId,sampleBuf)
      :resolveRemasterPreset(mapId,prefs.time);

    state.active=active;
    state.bgOutlines=!active||prefs.bgOutlines===true;
    state.nature=active&&prefs.nature===true&&!cave;
    state.mapId=mapId;
    state.timeMode=timeFixed()?prefs.time:'auto';
    // The gust before the rain and in it, 0..1 (nature-meadow.js, rain-sound.js).
    state.gust=cave?0:Math.min(1,Math.max(clock.rain,(clock.cloud-WEATHER_TARGETS.rain.cloud)/.16));
    state.timePhase=phase;
    state.hour=h;
    state.weatherSetting=setting;
    state.weatherMode=weather;
    state.rainIntensity=cave?0:clock.rain;
    state.snowIntensity=cave?0:clock.snow;
    state.fogIntensity=cave?0:clock.fog;
    state.cloudIntensity=cave?0:clock.cloud;
    // The sun on what the rain has left behind, 0..1 (nature-weather.js): none while it falls or the sky is shut, and it dries.
    state.afterRain=cave?0:clock.wet*(1-clock.rain)*(1-Math.min(1,clock.cloud/WEATHER_TARGETS.cloudy.cloud))*(1-(state.skyNight??0));state.sunAt=clock.sunAt;

    if(active){
      copyTriple(baseSun,preset.sunTint);
      copyTriple(baseShadow,preset.shadowTint);
      copyTriple(baseGround,preset.groundTint);
      copyTriple(baseGroundShadow,preset.groundShadowTint);
      baseSat=preset.satBoost;
      state.topLift=preset.topLift;
      copyTriple(state.riverShallow,preset.riverShallow);
      copyTriple(state.riverDeep,preset.riverDeep);
      copyTriple(state.riverSky,preset.riverSky);
      copyTriple(state.grassTipTint,preset.grassTipTint);
      state.particleMode=cave?'none':(clock.rain>=0.95&&preset.particleMode!=='firefly')?'rain':preset.particleMode;
      state.skyNight=cave?0:preset.skyNight;
      if(cave){
        state.fireflyLight[3]=0;
      }else{
        const ffNight=smoothstep01((state.skyNight-0.35)/0.65);
        const ffRain=Math.max(0.42,1-clock.rain*0.58);
        state.fireflyLight[3]=ffNight*ffRain;
      }
    }else{
      copyTriple(baseSun,ONE_TRIPLE);
      copyTriple(baseShadow,CLASSIC_SHADOW_TRIPLE);
      copyTriple(baseGround,ONE_TRIPLE);
      copyTriple(baseGroundShadow,CLASSIC_GROUND_SHADOW_TRIPLE);
      baseSat=1;
      state.topLift=0;
      state.particleMode='none';
      state.skyNight=0;
      state.fireflyLight[3]=0;
    }
    // What painted figures take of the hour (character-air.js): without the short dips of a blow, which are for the world behind them, and
    // without the clouds, which they take themselves.
    copyTriple(state.airTint??=[1,1,1],baseSun);
    // Under a rain sky the ground is not in the sun: until 2026-12-26 it rained on a bright meadow with noon shadows, and nobody saw the rain.
    if(active&&!cave){
      const veil=(1-clock.fog)*(0.3*Math.min(1,clock.cloud/WEATHER_TARGETS.cloudy.cloud)+0.7*Math.max(0,Math.min(1,(clock.cloud-WEATHER_TARGETS.cloudy.cloud)/0.28)));
      if(veil>0){
        for(let i=0;i<3;i++){const k=1-veil*OVERCAST[i];baseSun[i]*=k;baseGround[i]*=k;baseShadow[i]*=1-veil*0.06;}
        baseSat*=1-veil*0.16;
      }
    }
    syncTonePulse(state);

    // Apply sky / fog / mountain atmosphere for outdoor maps only.
    // Cave atmosphere & FoW remain completely owned by cave-fog / cave-atmosphere.
    if(!cave&&world.sky?.material){
      world.sky.material.setFloat('weatherCloud',clock.cloud);
      const rainMix=Math.min(0.48,clock.rain*0.42+clock.fog*0.32+Math.max(0,clock.cloud-clock.rain*0.74-clock.fog*0.55)*0.48);
      if(active&&preset.horizon){
        const [hr,hg,hb]=preset.horizon;
        const rainHr=hr*(1-rainMix)+0.46*rainMix,rainHg=hg*(1-rainMix)+0.53*rainMix,rainHb=hb*(1-rainMix)+0.59*rainMix;
        horizonColor.set(rainHr,rainHg,rainHb);
        world.sky.material.setColor3('horizon',horizonColor);
        const [fr,fg,fb]=preset.fogColor;
        baseFogColor.set(fr*(1-rainMix)+0.42*rainMix,fg*(1-rainMix)+0.49*rainMix,fb*(1-rainMix)+0.55*rainMix);
        scene.fogColor.copyFrom(baseFogColor);
        scene.clearColor?.set(rainHr,rainHg,rainHb,1);
        const [gr,gg,gb]=preset.skyGlow;
        skyGlowVec.set(gr*(1-rainMix*.7),gg*(1-rainMix*.7),gb*(1-rainMix*.7));
        world.sky.material.setVector3('skyGlow',skyGlowVec);
        const [mx,my,mz]=preset.moonDir;
        moonDirVec.set(mx,my,mz).normalize();
        world.sky.material.setVector3('moonDirection',moonDirVec);
        if(state.moonDir){state.moonDir[0]=moonDirVec.x;state.moonDir[1]=moonDirVec.y;state.moonDir[2]=moonDirVec.z;}
        sunDirectionForHour(h,liveSunBuf);
        sunDirVec.set(liveSunBuf[0],liveSunBuf[1],liveSunBuf[2]).normalize();
        world.sky.material.setVector3('sunDirection',skySun(h));
        if(state.sunDir){state.sunDir[0]=sunDirVec.x;state.sunDir[1]=sunDirVec.y;state.sunDir[2]=sunDirVec.z;}
        skyNightVec4.set(preset.skyNight,skyNightVec.y,1,0);
        world.sky.material.setVector4('skyNight',skyNightVec4);
        lowSunSky(wrapHour(h),preset.skyNight,clock.cloud,lowSun);
        world.sky.material.setArray4?.('lowSun',lowSun);
        // Keep imageProcessing exposure/contrast constant across continuous 24h auto-clock
        // ticks (time-of-day brightness lives in zero-cost sunTint/groundTint uniforms) so
        // Babylon never invalidates all scene PBR materials every 0.25s.
        const fixedExp=!timeFixed()?(mapId==='monster-forest'?1.09:1.15):preset.exposure;
        const fixedCon=!timeFixed()?1.08:preset.contrast;
        syncImageProcessing(scene,fixedExp,fixedCon);
        if(world.mountains?.material&&preset.mountainTint){
          const [mr,mg,mb]=preset.mountainTint;
          const haze=preset.mountainHaze;
          const hz0=haze?haze[0]*(1-rainMix*.5):0;
          const hz1=haze?haze[1]*(1-rainMix*.5):0;
          const hz2=haze?haze[2]*(1-rainMix*.5):0;
          const mMat=world.mountains.material;
          if(world.mountains.metadata?.paintedPanorama&&mMat.setColor3){
            const night=preset.skyNight??0;
            const fogVal=state.fogIntensity??0;
            const fogStr=Math.min(0.76,0.24+rainMix*0.30+fogVal*0.36+night*0.12);
            const ptR=Math.min(1.22,mr*(0.88-night*0.46)+0.05);
            const ptG=Math.min(1.22,mg*(0.86-night*0.40)+0.07);
            const ptB=Math.min(1.28,mb*(0.84-night*0.20)+0.13);
            const sunTint=preset.sunTint??ONE_TRIPLE;
            const gTint=preset.groundTint??ONE_TRIPLE;
            // Midground forest ring shifts smoothly with time-of-day (dawn/day/sunset/night) and weather (rain/fog/cloud)
            // while carrying ~45% of the distant peaks' aerial haze for crisp 3-layer depth separation.
            const midR=Math.min(1.18,sunTint[0]*(0.94-night*0.56)*(1-rainMix*0.18)+0.04*(1-night*0.55));
            const midG=Math.min(1.18,sunTint[1]*(0.95-night*0.50)*(1-rainMix*0.14)+0.05*(1-night*0.55));
            const midB=Math.min(1.22,sunTint[2]*(0.92-night*0.26)*(1-rainMix*0.06)+0.09*(1-night*0.55));
            const midHaze=Math.min(0.62,0.11+rainMix*0.28+fogVal*0.34+night*0.08);
            const pKey=`p:${Math.round(ptR*100)},${Math.round(ptG*100)},${Math.round(ptB*100)},${Math.round(midR*100)},${Math.round(midG*100)},${Math.round(midB*100)},${Math.round(baseFogColor.r*100)},${Math.round(baseFogColor.g*100)},${Math.round(baseFogColor.b*100)},${Math.round(fogStr*100)},${Math.round(midHaze*100)},${Math.round(fixedExp*100)},${Math.round(fixedCon*100)}`;
            if(pKey!==lastMountainKey){
              lastMountainKey=pKey;
              mountainColor.set(ptR,ptG,ptB);
              mountainHaze.set(baseFogColor.r,baseFogColor.g,baseFogColor.b);
              mountainGlow.set(skyGlowVec.x,skyGlowVec.y,skyGlowVec.z);
              mountainImageProc.set(fixedExp**(1/2.2),fixedCon-1);
              mMat.setColor3('uTint',mountainColor);
              mMat.setColor3('uHaze',mountainHaze);
              mMat.setFloat('uHazeStrength',fogStr);
              mMat.setColor3('uSunGlow',mountainGlow);
              if(mMat.setVector2)mMat.setVector2('uImageProc',mountainImageProc);
              const midMat=world.mountains.metadata.midgroundMaterial;
              if(midMat?.setColor3){
                midTintColor.set(midR,midG,midB);
                midGroundColor.set(
                  Math.max(0.06,0.34*gTint[0]*(1-night*0.62)*(1-rainMix*0.18)),
                  Math.max(0.08,0.41*gTint[1]*(1-night*0.54)*(1-rainMix*0.14)),
                  Math.max(0.06,0.24*gTint[2]*(1-night*0.32)*(1-rainMix*0.06))
                );
                midMat.setColor3('uTint',midTintColor);
                midMat.setColor3('uHaze',mountainHaze);
                midMat.setFloat('uHazeStrength',midHaze);
                midMat.setColor3('uSunGlow',mountainGlow);
                midMat.setColor3('uGroundBlend',midGroundColor);
                if(midMat.setVector2)midMat.setVector2('uImageProc',mountainImageProc);
              }
            }
          }else{
            const mKey=`${Math.round(mr*200)},${Math.round(mg*200)},${Math.round(mb*200)},${Math.round(hz0*200)},${Math.round(hz1*200)},${Math.round(hz2*200)}`;
            if(mKey!==lastMountainKey){
              lastMountainKey=mKey;
              mountainColor.set(mr,mg,mb);
              mountainHaze.set(hz0,hz1,hz2);
              if(mMat.albedoColor){
                // Keep the single distant-mountain material unfrozen once thawed:
                // Babylon's unfreeze() scans every submesh in the entire scene (3,000+ meshes -> 90-160ms hitch).
                if(mMat.isFrozen)mMat.unfreeze();
                mMat.albedoColor.copyFrom(mountainColor);
                if(mMat.emissiveColor)mMat.emissiveColor.copyFrom(mountainHaze);
              }
            }
          }
        }
        applyOutdoorFog(scene,state);
      }else{
        world.sky.material.setColor3('horizon',SKY_HORIZON);
        world.sky.material.setVector3('skyGlow',Vector3.Zero());
        skyNightVec4.set(0,0,0,0);
        world.sky.material.setVector4('skyNight',skyNightVec4);
        lowSun.fill(0);world.sky.material.setArray4?.('lowSun',lowSun);
        scene.clearColor?.set(SKY_HORIZON.r,SKY_HORIZON.g,SKY_HORIZON.b,1);
        const classicExp=world.forest?1.08:1.15,classicCon=1.08;
        syncImageProcessing(scene,classicExp,classicCon);
        if(lastMountainKey!=='classic'){
          lastMountainKey='classic';
          const mMat=world.mountains?.material;
          if(world.mountains?.metadata?.paintedPanorama&&mMat?.setColor3){
            mountainImageProc.set(classicExp**(1/2.2),classicCon-1);
            mMat.setColor3('uTint',WHITE);
            mMat.setColor3('uHaze',SKY_HORIZON);
            mMat.setFloat('uHazeStrength',0.14);
            mMat.setColor3('uSunGlow',BLACK);
            if(mMat.setVector2)mMat.setVector2('uImageProc',mountainImageProc);
            const midMat=world.mountains.metadata.midgroundMaterial;
            if(midMat?.setColor3){
              midMat.setColor3('uTint',WHITE);
              midMat.setColor3('uHaze',SKY_HORIZON);
              midMat.setFloat('uHazeStrength',0.08);
              midMat.setColor3('uSunGlow',BLACK);
              midGroundColor.set(0.35,0.42,0.25);
              midMat.setColor3('uGroundBlend',midGroundColor);
              if(midMat.setVector2)midMat.setVector2('uImageProc',mountainImageProc);
            }
          }else if(mMat?.albedoColor){
            if(mMat.isFrozen)mMat.unfreeze();
            mMat.albedoColor.copyFrom(WHITE);
            if(mMat.emissiveColor)mMat.emissiveColor.copyFrom(BLACK);
          }
        }
        applyOutdoorFog(scene,state);
      }
    }

    // Toggle background outlines only when bgOutlines actually changes (never scan every 0.25s clock tick).
    if(world.sceneryInk&&lastBgOutlines!==state.bgOutlines){
      lastBgOutlines=state.bgOutlines;
      world.sceneryInk.next=0;
      if(state.bgOutlines===false){
        world.sceneryInk.clearMonochrome?.();
      }
    }

    // When 0.3 GPU nature motes are active, retire the 28 legacy unfrozen sphere motes
    // to save 28 active-mesh evaluations, 28 world-matrix updates and 1 draw call per frame.
    const thermal=world.thermalProfile??null;
    state.skipPollen=thermal?.skipPollen===true;
    meadow?.setDensityScale?.(thermal?.meadowScale??1);
    world.setMotesVisible?.(!cave&&!state.nature);
    meadow?.syncState?.(state);
    weatherFx?.syncState?.(state);
    updateChip();
  }

  function updateVillageNorthVista(playerPos,state){
    if(world.mapId!=='village'||world.cave||!state?.active){
      if(world.villageVistaScale&&world.villageVistaScale!==1){world.villageVistaScale=1;lastVistaScale=1;lastVistaStep=1;lastDemandVista=1;}
      return;
    }
    const pz=Number.isFinite(playerPos?.z)?playerPos.z:0;
    // Smoothly widen north-gate fog (up to 1.75x) while plainsRenderRange caps scenery cull
    // expansion on mobile so the lookout hill never clips into fog without exploding triangles.
    // The air, the far dots and the height of the mountains follow every step she takes (author 2026-12-30, "원경이 깜빡거림": until then they went in 15 jumps of two metres of way each); only what is
    // counted anew for it, which cells are drawn and which models are fetched, goes on in steps of 0.05.
    const tNorm=Math.max(0,Math.min(1,(pz-26)/34));
    const smooth=tNorm*tNorm*(3-2*tNorm);
    const next=Math.round((1+smooth*0.75)*800)/800;
    if(next===lastVistaScale)return;
    lastVistaScale=next;
    world.villageVistaScale=next;
    applyOutdoorFog(world.scene,state);
    followVillageVista(world);
    const step=Math.round(next*20)/20;
    if(step===lastVistaStep)return;
    lastVistaStep=step;
    if(world.villageVisibility)world.villageVisibility.timer=0;
    if(Math.abs(step-lastDemandVista)>=0.15||(step===1&&lastDemandVista!==1)||(step>=1.75&&lastDemandVista<1.75)){
      lastDemandVista=step;
      world.villageStreaming?.demand?.invalidate?.();
    }
  }

  function updateForestCaveApproach(playerPos,state){
    if(world.mapId!=='monster-forest'||world.cave||!state?.active){
      if(lastCaveApproach!==0){lastCaveApproach=0;if(state)state.caveApproach=0;}
      return;
    }
    const px=Number.isFinite(playerPos?.x)?playerPos.x:0;
    const pz=Number.isFinite(playerPos?.z)?playerPos.z:0;
    const dist=Math.hypot(px-28,pz+43);
    const tNorm=Math.max(0,Math.min(1,(28-dist)/21));
    const smooth=tNorm*tNorm*(3-2*tNorm);
    // With every step, not in twenty jumps: the colour of the air is worked out from it (look/sky-light.js).
    const next=Math.round(smooth*800)/800;
    if(next===lastCaveApproach)return;
    lastCaveApproach=next;
    state.caveApproach=next;
    applyOutdoorFog(world.scene,state);
  }

  function advanceClock(dt){
    if(!(dt>0))return;
    const hours=dt*24/V03_DAY_SECONDS;
    if(!timeFixed()&&!clock.held){
      clock.hour=wrapHour(clock.hour+hours);
    }
    if(weatherSetting()==='auto'){
      clock.weatherLeft-=hours;
      if(clock.weatherLeft<=0){
        clock.cloudTo=0;clock.blend=WEATHER_BLEND_SECONDS;
        const rolled=rollV03Weather(clock.autoWeather,clock.hour,random);
        clock.autoWeather=rolled.weather;
        clock.weatherLeft=rolled.hours;
      }
      const tgt=WEATHER_TARGETS[activeWeather()]??WEATHER_TARGETS.clear;
      const step=dt/clock.blend;
      const ease=(cur,dst)=>cur<dst?Math.min(dst,cur+step):Math.max(dst,cur-step);
      clock.cloud=ease(clock.cloud,Math.max(tgt.cloud,clock.cloudTo));
      clock.rain=ease(clock.rain,tgt.rain);
      clock.fog=ease(clock.fog,tgt.fog);
      clock.snow=ease(clock.snow,tgt.snow??0);
    }
    clock.wet=clock.rain>.5?1:Math.max(0,clock.wet-dt/DRY_SECONDS);if(clock.wet<=0)clock.sunAt=null;
    clock.refreshTimer-=dt;
    if(clock.refreshTimer<=0){
      clock.refreshTimer=CLOCK_REFRESH_SECONDS;
      apply();
    }
    clock.saveTimer-=dt;
    if(clock.saveTimer<=0){
      clock.saveTimer=CLOCK_SAVE_SECONDS;
      saveClock();
    }
  }

  function tick(seconds,dt,playerPos,options){
    if(disposed||!world?.scene||world.scene.isDisposed)return;
    const state=world.scene.metadata?.v03Remaster;
    if(!state)return;
    if(options?.playing!==false)advanceClock(dt);
    const pulseDt=Number.isFinite(options?.realDt)?options.realDt:dt;
    if(tonePulse.active&&pulseDt>0){
      tonePulse.elapsed+=pulseDt;
      if(tonePulse.elapsed>=tonePulse.hold+tonePulse.fade){tonePulse.active=false;tonePulse.elapsed=0;}
      syncTonePulse(state);
    }
    updateVillageNorthVista(playerPos,state);
    updateForestCaveApproach(playerPos,state);
    if(state.active&&!world.cave&&world.sky?.material){
      if(state.skyNight>0){
        skyNightVec.y=(seconds*1.6)%(Math.PI*200);
        skyNightVec4.set(state.skyNight,skyNightVec.y,1,0);
        world.sky.material.setVector4('skyNight',skyNightVec4);
      }
      if(!timeFixed()){
        if(state.skyNight>0){
          moonDirectionForHour(clock.hour,liveMoonBuf);
          moonDirVec.set(liveMoonBuf[0],liveMoonBuf[1],liveMoonBuf[2]).normalize();
          world.sky.material.setVector3('moonDirection',moonDirVec);
          if(state.moonDir){state.moonDir[0]=moonDirVec.x;state.moonDir[1]=moonDirVec.y;state.moonDir[2]=moonDirVec.z;}
        }
        sunDirectionForHour(clock.hour,liveSunBuf);
        sunDirVec.set(liveSunBuf[0],liveSunBuf[1],liveSunBuf[2]).normalize();
        world.sky.material.setVector3('sunDirection',skySun(clock.hour));
        if(state.sunDir){state.sunDir[0]=sunDirVec.x;state.sunDir[1]=sunDirVec.y;state.sunDir[2]=sunDirVec.z;}
      }
    }
    if(state.fireflyLight){
      if(state.active&&!world.cave&&state.skyNight>0.35&&playerPos){
        const px=Number.isFinite(playerPos.x)?playerPos.x:0;
        const py=Number.isFinite(playerPos.y)?playerPos.y:0;
        const pz=Number.isFinite(playerPos.z)?playerPos.z:0;
        const ffNight=smoothstep01((state.skyNight-0.35)/0.65);
        const ffRain=Math.max(0.42,1-(state.rainIntensity??0)*0.58);
        const ffBreath=0.90+0.10*Math.sin(seconds*1.4);
        // Allow gentle warm firefly radiance inside Montheim Village at night too (2026-12-16 S23 review).
        const ffTown=world.mapId==='village'?0.68:1;
        state.fireflyLight[0]=px;
        state.fireflyLight[1]=py+1.15;
        state.fireflyLight[2]=pz;
        state.fireflyLight[3]=ffNight*ffRain*ffBreath*ffTown;
      }else if(!state.active||world.cave||state.skyNight<=0.35){
        state.fireflyLight[3]=0;
      }
    }
    if(world.plainsDecor?.river?.setPlayer&&playerPos){
      world.plainsDecor.river.setPlayer(playerPos.x,playerPos.z,state.rainIntensity);
    }
    sound?.update(dt,state.active&&!world.cave?clock.rain:0,state.active&&!world.cave?(state.gust??0):0);
    if(world.cave){
      caveSanctuary?.update?.(seconds);
      cavePlatforms?.update?.(seconds,dt);
    }else if(state.nature){
      const thermal=world.thermalProfile??null;
      state.skipPollen=thermal?.skipPollen===true;
      meadow?.setDensityScale?.(thermal?.meadowScale??1);
      meadow?.update?.(seconds,dt,playerPos,state);
      weatherFx?.update?.(seconds,dt,options?.weatherPos??playerPos,state);
    }
  }

  return {
    get prefs(){return {...prefs};},
    get active(){return prefs.enabled===true;},
    get baseFogColor(){return baseFogColor;},
    get state(){return world?.scene?.metadata?.v03Remaster??null;},
    attachNature({meadow:m,weather:w,caveSanctuary:cs,cavePlatforms:cp}={}){
      meadow=m??meadow;weatherFx=w??weatherFx;caveSanctuary=cs??caveSanctuary;cavePlatforms=cp??cavePlatforms;
      apply({instantWeather:true});
    },
    setEnabled(value){
      const next=value!==false;
      if(prefs.enabled===next)return;
      prefs.enabled=next;writeRemasterPrefs(storage,prefs);
      world.weather?.mapChanged?.();
      apply({instantWeather:true});world.look?.syncOptions?.();notify();
    },
    setTime(value){
      const next=REMASTER_TIMES.includes(value)?value:'auto';
      if(prefs.time===next)return;
      prefs.time=next;writeRemasterPrefs(storage,prefs);
      apply({instantWeather:true});world.look?.syncOptions?.();notify();
    },
    get hour(){return effectiveHour();},
    // A told chapter has an hour of its own for every step (party/chapter-stage.js): its clock stands meanwhile. Until 2026-12-24 it ran
    // on and was put back every twenty seconds: 09:30, 09:45, 09:30 on the screen.
    // What the settings hold fast (a time of day) gives way to it, and comes back with the story's end.
    holdHour(on){const next=on===true;if(clock.held===next)return;clock.held=next;if(!next)clock.told=false;if(prefs.time!=='auto')apply({instantWeather:!next});},
    // The weather of the step too, whatever weather is chosen.
    holdWeather(on){const next=on===true;if(clock.told===next)return;clock.told=next;clock.cloudTo=0;clock.blend=WEATHER_BLEND_SECONDS;apply({instantWeather:!next});},
    setHour(hour){
      clock.hour=wrapHour(hour);
      clock.refreshTimer=CLOCK_REFRESH_SECONDS;
      apply();saveClock();
    },
    // seconds: how long it takes to come. cloud: how dark the sky gets meanwhile (0..1), where that weather alone is lighter.
    // sun: where the first sun falls as it clears ({x,z}).
    setAutoWeather(weather,hours=2.5,{instant=false,seconds=WEATHER_BLEND_SECONDS,cloud=0,sun=null}={}){
      if(weather!=='snow'&&!V03_WEATHERS.includes(weather))return false;if(sun)clock.sunAt=sun;
      clock.blend=Math.max(.5,seconds);clock.cloudTo=cloud;
      clock.autoWeather=weather;
      clock.weatherLeft=Math.max(0.2,Number(hours)||2.5);
      if(instant)syncWeatherBlends(true);
      apply();saveClock();
      return true;
    },
    restUntilMorning(){
      clock.cloudTo=0;clock.blend=WEATHER_BLEND_SECONDS;
      clock.hour=7;
      clock.autoWeather='clear';
      clock.weatherLeft=3;
      syncWeatherBlends(true);
      apply();saveClock();
    },
    reloadClock(){
      loadClockFromStorage();
      syncWeatherBlends(true);
      apply({instantWeather:true});
    },
    setNature(value){
      const next=value!==false;
      if(prefs.nature===next)return;
      prefs.nature=next;writeRemasterPrefs(storage,prefs);
      apply();notify();
    },
    setBgOutlines(value){
      const next=value===true;
      if(prefs.bgOutlines===next)return;
      prefs.bgOutlines=next;writeRemasterPrefs(storage,prefs);
      apply();world.look?.syncOptions?.();notify();
    },
    onMapChanged(){
      if(!world?.cave)sound?.prepare?.();
      clearTonePulse();
      world.villageVistaScale=1;lastVistaScale=1;lastVistaStep=1;lastDemandVista=1;lastCaveApproach=0;lastMountainKey='';lastChipKey='';lastBgOutlines=null;
      const st=world?.scene?.metadata?.v03Remaster;if(st)st.caveApproach=0;
      meadow?.onMapChanged?.();
      weatherFx?.onMapChanged?.();
      caveSanctuary?.onMapChanged?.();
      cavePlatforms?.onMapChanged?.();
      apply({instantWeather:true});
    },
    onGroundReady(){
      meadow?.bindGroundTexture?.();
      caveSanctuary?.ensureLandmarks?.();
      apply();
    },
    onWeatherChanged(){
      apply({instantWeather:weatherSetting()!=='auto'});
      world.look?.syncOptions?.();
    },
    inspectClock:()=>({
      hour:+effectiveHour().toFixed(2),
      clock:formatClock(effectiveHour()),
      phase:timePhaseForHour(effectiveHour()),
      weather:world?.cave?'cave':activeWeather(),
      weatherSetting:weatherSetting(),
      weatherLeft:+clock.weatherLeft.toFixed(2),
      cloud:+clock.cloud.toFixed(2),
      rain:+clock.rain.toFixed(2),
      fog:+clock.fog.toFixed(2),
    }),
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
    pulseTone,
    clearTonePulse,
    apply,
    tick,
    dispose(){
      if(disposed)return;
      disposed=true;
      tonePulse.active=false;
      saveClock();
      listeners.clear();
      chip?.remove?.();chip=null;chipIcon=null;chipTime=null;chipWeather=null;
      meadow?.dispose?.();meadow=null;
      weatherFx?.dispose?.();weatherFx=null;sound?.dispose();
      caveSanctuary?.dispose?.();caveSanctuary=null;
      cavePlatforms?.dispose?.();cavePlatforms=null;
      if(world?.scene?.metadata?.v03Remaster)world.scene.metadata.v03Remaster.active=false;
    },
  };
}

export function mountRemasterSettings({doc,host,remaster,t:translate=t}){
  if(!doc||!host||!remaster||host.querySelector('.v03-remaster-row'))return null;
  const display=host.querySelector('.settings-display-options')??host;
  const make=(tag,className,text)=>{const n=doc.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};

  // 1. Time of day selector
  const timeRow=make('label','v03-remaster-row v03-remaster-time-row mf-a11y-row');
  const timeSelect=make('select','quality-select');timeSelect.id='v03-remaster-time-select';
  const timeOptions=[['auto','settings.timeAuto'],['morning','settings.timeMorning'],['sunset','settings.timeSunset'],['moonlit','settings.timeMoonlit']];
  for(const [val,key] of timeOptions){const o=make('option','',translate(key));o.value=val;timeSelect.append(o);}
  timeRow.append(make('span','',translate('settings.timeOfDay')),timeSelect);

  // 2. Background Remaster & Nature toggle
  const modeRow=make('label','v03-remaster-mode-row mf-a11y-row');
  const modeSelect=make('select','quality-select');modeSelect.id='v03-remaster-mode-select';
  const modeOn=make('option','',translate('settings.remasterOn'));modeOn.value='on';
  const modeOff=make('option','',translate('settings.remasterOff'));modeOff.value='off';
  modeSelect.append(modeOn,modeOff);
  modeRow.append(make('span','',translate('settings.remaster')),modeSelect);

  // 3. Background dark outlines toggle (OFF by default in 0.3 for clarity & mobile perf)
  const inkRow=make('label','v03-remaster-ink-row mf-a11y-row');
  const inkSelect=make('select','quality-select');inkSelect.id='v03-remaster-ink-select';
  const inkOff=make('option','',translate('settings.bgOutlinesOff'));inkOff.value='off';
  const inkOn=make('option','',translate('settings.bgOutlinesOn'));inkOn.value='on';
  inkSelect.append(inkOff,inkOn);
  inkRow.append(make('span','',translate('settings.bgOutlines')),inkSelect);

  const sync=()=>{
    const p=remaster.prefs;
    timeSelect.value=p.time;
    modeSelect.value=p.enabled?'on':'off';
    inkSelect.value=p.bgOutlines?'on':'off';
    timeSelect.disabled=!p.enabled;
  };
  const onTime=()=>remaster.setTime(timeSelect.value);
  const onMode=()=>remaster.setEnabled(modeSelect.value==='on');
  const onInk=()=>remaster.setBgOutlines(inkSelect.value==='on');
  timeSelect.addEventListener('change',onTime);
  modeSelect.addEventListener('change',onMode);
  inkSelect.addEventListener('change',onInk);
  const unsub=remaster.subscribe(sync);
  display.append(timeRow,modeRow,inkRow);
  sync();
  return {
    rows:[timeRow,modeRow,inkRow],
    sync,
    dispose(){
      unsub();
      timeSelect.removeEventListener('change',onTime);
      modeSelect.removeEventListener('change',onMode);
      inkSelect.removeEventListener('change',onInk);
      timeRow.remove();modeRow.remove();inkRow.remove();
    },
  };
}
