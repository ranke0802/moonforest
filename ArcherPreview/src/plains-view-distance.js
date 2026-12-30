import {villageRenderRange} from './village-policy.js';
import {sceneryDistanceRange as cinematicSceneryRange} from './scenery-distance-state.js';

export const PLAINS_VIEW_DISTANCE_KEY='moonforest-plains-view-distance-v2';
export const PLAINS_VIEW_DISTANCE_DEFAULT=2.4;
export const PLAINS_VIEW_DISTANCE_STEPS=Object.freeze(Array.from({length:15},(_,i)=>(10+i)/10));
export function normalizePlainsViewDistance(value){
  const number=Number(value);
  return PLAINS_VIEW_DISTANCE_STEPS.includes(number)?number:PLAINS_VIEW_DISTANCE_DEFAULT;
}
export function readPlainsViewDistance(storage){
  try{
    const saved=storage?.getItem(PLAINS_VIEW_DISTANCE_KEY);
    if(saved!==null&&saved!==undefined)return normalizePlainsViewDistance(saved);
    // A new epoch applies the requested 240% once, including old 100/200%
    // defaults. Subsequent explicit choices under this key remain untouched.
    try{storage?.setItem(PLAINS_VIEW_DISTANCE_KEY,String(PLAINS_VIEW_DISTANCE_DEFAULT));}catch{}
    return PLAINS_VIEW_DISTANCE_DEFAULT;
  }catch{return PLAINS_VIEW_DISTANCE_DEFAULT;}
}
export function plainsRenderRange(world,touch=world.touchDevice){
  const cinematic=cinematicSceneryRange(world,touch);if(cinematic)return cinematic;
  const base=villageRenderRange(touch);
  // Frame guard (touch): the village may pull its range in a little.
  // 0.3 open-vista horizon (2026-12-12, user): paired with distant detail-LOD and
  // restored occlusion culling, push the fog wall far back into a gentle horizon
  // atmospheric haze across village, plains and forest while keeping mobile cull
  // bounds controlled so triangles stay light and thermal throttling stays away.
  const guard=world.mapId==='village'&&world.adaptiveRangeScale>0&&world.adaptiveRangeScale<1?world.adaptiveRangeScale:1;
  const vista=world.mapId==='village'&&world.villageVistaScale>1?world.villageVistaScale:1;
  if(world.gameplayV03){
    if(world.mapId==='great-plains'){
      const scale=normalizePlainsViewDistance(world.plainsViewDistance);
      return scaledRange(base,scale*1.15,scale,scale*1.48);
    }
    if(world.mapId==='village'){
      const baseFogS=touch?96/base.fogStart:122/base.fogStart;
      const baseFogE=touch?162/base.fogEnd:205/base.fogEnd;
      const vistaFog=vista>1?1+(vista-1)*(touch?0.62:0.55):1;
      const baseCull=touch?100/base.cellCull:134/base.cellCull;
      // Which cells are drawn goes on in steps of 0.05 (each is counted anew); the air follows every step (remaster-theme.js updateVillageNorthVista).
      const step=Math.round(vista*20)/20,vistaCull=step>1?1+(step-1)*(touch?0.04:0.20):1;
      // At the gate the air is that of the plains (0.4, 2026-12-29): there it ended 60 to 80 m farther off, and the whole
      // distance turned clearer in the moment of crossing. The road out leads from the one to the other.
      const share=Math.min(1,(vista-1)/.75),far=normalizePlainsViewDistance(world.plainsViewDistance),fogS=baseFogS*vistaFog,fogE=baseFogE*vistaFog;
      return scaledRange(base,guard*(fogS+(Math.max(fogS,far*1.15)-fogS)*share),guard*baseCull*vistaCull,guard*(fogE+(Math.max(fogE,far*1.48)-fogE)*share));
    }
    if(world.mapId==='monster-forest'){
      const fogS=touch?86/base.fogStart:112/base.fogStart;
      const fogE=touch?148/base.fogEnd:192/base.fogEnd;
      const cull=touch?102/base.cellCull:130/base.cellCull;
      return scaledRange(base,fogS,cull,fogE);
    }
  }
  const fogScale=guard*vista;
  const cullVista=vista>1?1+(vista-1)*(touch?0.28:0.45):1;
  const cullScale=guard*cullVista;
  if(world.mapId!=='great-plains')return fogScale===1&&cullScale===1?base:scaledRange(base,fogScale,cullScale);
  const scale=normalizePlainsViewDistance(world.plainsViewDistance);
  if(scale===1)return base;
  return scaledRange(base,scale,scale);
}
// Called every frame by the scenery systems: the scaled range is kept until the base or scales change
// (a new object per call was 1-2 KB a frame with the callers' use of it; alloc-probe 2026-12-05). Callers only read it.
let scaledBase=null,scaledFog=1,scaledCull=1,scaledFogEnd=1,scaled=null;
function scaledRange(base,fogScale,cullScale=fogScale,fogEndScale=fogScale){
  if(scaled&&scaledBase===base&&scaledFog===fogScale&&scaledCull===cullScale&&scaledFogEnd===fogEndScale)return scaled;
  scaledBase=base;scaledFog=fogScale;scaledCull=cullScale;scaledFogEnd=fogEndScale;
  return scaled=Object.freeze({...base,fogStart:base.fogStart*fogScale,fogEnd:base.fogEnd*fogEndScale,cellCull:base.cellCull*cullScale,meshCull:base.meshCull*cullScale});
}
// Map replacement restores its own atmosphere first; call this after replacement.
export function applyPlainsViewDistance(world,value){
  if(!world)return;
  world.plainsViewDistance=normalizePlainsViewDistance(value);
  if(world.mapId!=='great-plains'||world.villageOverview)return;
  const range=plainsRenderRange(world);
  world.scene.fogStart=range.fogStart;world.scene.fogEnd=range.fogEnd;
  if(world.v03Remaster?.active&&!world.cave)world.v03Remaster.apply();
  if(world.villageVisibility)world.villageVisibility.timer=0;
  world.villageStreaming?.demand?.invalidate();
}
// Frame guard: scale the village render range (1 = authored range).
export function applyAdaptiveRange(world,scale,force=false){
  if(!world||(!force&&world.adaptiveRangeScale===scale)||(force&&scale===1&&!(world.adaptiveRangeScale<1)))return;
  world.adaptiveRangeScale=scale;
  if(world.mapId!=='village'||world.villageOverview)return;
  const range=plainsRenderRange(world);
  world.scene.fogStart=range.fogStart;world.scene.fogEnd=range.fogEnd;
  if(world.v03Remaster?.active&&!world.cave)world.v03Remaster.apply();
  if(world.villageVisibility)world.villageVisibility.timer=0;
  world.villageStreaming?.demand?.invalidate();
}
export function setupPlainsViewDistanceControl({select,storage,onChange=()=>{}}){
  let value=readPlainsViewDistance(storage);
  const apply=next=>{value=normalizePlainsViewDistance(next);select.value=String(value);onChange(value);};
  apply(value);
  const change=()=>{apply(select.value);try{storage?.setItem(PLAINS_VIEW_DISTANCE_KEY,String(value));}catch{/* The choice still applies this session. */}};
  select.addEventListener('change',change);
  return {get value(){return value;},dispose:()=>select.removeEventListener('change',change)};
}
