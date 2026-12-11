// MoonForest 0.3 background art remaster (Route B: 4-map color temperatures,
// cool teal/indigo colored shadows, crisp silhouette without dark background
// ink) and time-of-day / weather coordination.
//
// Characters, NPCs and monsters are deliberately untouched (no GBR toon/rim
// override): PaintedModelShade, monster-toon and npc-look keep their approved
// crisp colors, while only background scenery, ground, sky, distant mountains,
// fog, river, meadow and weather particles receive the remastered palette.
import {Color3,Vector3} from '@babylonjs/core';
import {SKY_HORIZON} from '../sky.js';
import {plainsRenderRange} from '../plains-view-distance.js';

export const V03_REMASTER_KEY='moonforest:v03-remaster:v1';
export const REMASTER_TIMES=Object.freeze(['auto','morning','sunset','moonlit']);

const DEFAULT_PREFS=Object.freeze({enabled:true,time:'auto',nature:true,bgOutlines:false});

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
      if(typeof parsed.bgOutlines==='boolean')out.bgOutlines=parsed.bgOutlines;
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
    groundShadowTint:[0.52,0.71,0.82],
    satBoost:1.16,
    topLift:0.08,
    exposure:1.17,
    contrast:1.08,
    horizon:[0.60,0.79,0.91],
    fogColor:[0.55,0.73,0.83],
    mountainTint:[1.24,1.38,1.50],
    mountainHaze:[0.08,0.14,0.20],
    skyNight:0,
    skyGlow:[0.06,0.035,0.0],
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
    groundShadowTint:[0.52,0.71,0.82],
    satBoost:1.16,
    topLift:0.08,
    exposure:1.17,
    contrast:1.08,
    horizon:[0.60,0.79,0.91],
    fogColor:[0.55,0.73,0.83],
    mountainTint:[1.22,1.36,1.48],
    mountainHaze:[0.08,0.14,0.20],
    skyNight:0,
    skyGlow:[0.06,0.035,0.0],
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
    sunTint:[1.06,1.03,0.95],
    shadowTint:[0.63,0.82,0.92],
    groundTint:[1.04,1.05,0.97],
    groundShadowTint:[0.53,0.72,0.83],
    satBoost:1.09,
    topLift:0.07,
    exposure:1.16,
    contrast:1.08,
    horizon:[0.62,0.81,0.92],
    fogColor:[0.56,0.74,0.82],
    mountainTint:[1.24,1.38,1.50],
    skyNight:0,
    skyGlow:[0.08,0.045,0.01],
    moonDir:[0.35,0.52,-0.78],
    riverShallow:[0.19,0.45,0.41],
    riverDeep:[0.08,0.26,0.33],
    riverSky:[0.44,0.63,0.72],
    grassTipTint:[1.07,1.13,0.89],
    particleMode:'pollen',
  }),
  sunset:Object.freeze({
    sunTint:[1.15,0.94,0.77],
    shadowTint:[0.58,0.62,0.88],
    groundTint:[1.10,0.95,0.82],
    groundShadowTint:[0.50,0.54,0.78],
    satBoost:1.12,
    topLift:0.06,
    exposure:1.14,
    contrast:1.10,
    horizon:[0.90,0.63,0.46],
    fogColor:[0.80,0.56,0.44],
    mountainTint:[1.30,0.98,0.90],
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
    sunTint:[0.80,0.90,1.12],
    shadowTint:[0.42,0.56,0.85],
    groundTint:[0.79,0.89,1.06],
    groundShadowTint:[0.39,0.51,0.75],
    satBoost:1.05,
    topLift:0.04,
    exposure:1.08,
    contrast:1.09,
    horizon:[0.21,0.30,0.46],
    fogColor:[0.18,0.26,0.40],
    mountainTint:[0.50,0.62,0.86],
    skyNight:0.88,
    skyGlow:[0.02,0.06,0.16],
    moonDir:[0.38,0.56,-0.73],
    riverShallow:[0.10,0.36,0.48],
    riverDeep:[0.04,0.15,0.29],
    riverSky:[0.24,0.38,0.62],
    grassTipTint:[0.78,1.10,1.14],
    particleMode:'firefly',
  }),
});

export function resolveRemasterPreset(mapId,time='auto'){
  const base=MAP_REMASTER_PRESETS[mapId]??MAP_REMASTER_PRESETS['great-plains'];
  if(base.cave||!time||time==='auto')return base;
  const over=TIME_REMASTER_OVERRIDES[time];
  return over?{...base,...over}:base;
}

const WHITE=Color3.White();

function ensureRemasterState(scene){
  scene.metadata??={};
  if(!scene.metadata.v03Remaster){
    scene.metadata.v03Remaster={
      active:false,
      bgOutlines:true,
      nature:false,
      mapId:'village',
      timeMode:'auto',
      weatherMode:'clear',
      rainIntensity:0,
      sunTint:[1,1,1],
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
    };
  }
  return scene.metadata.v03Remaster;
}

function copyTriple(dst,src){dst[0]=src[0];dst[1]=src[1];dst[2]=src[2];}

export function createV03Remaster({world,storage=null,getWeather=()=>'clear',onChange=()=>{}}){
  const prefs=readRemasterPrefs(storage);
  const skyNightVec=new Vector3(0,0,0);
  const skyGlowVec=new Vector3(0,0,0);
  const moonDirVec=new Vector3(0,-1,0);
  const horizonColor=new Color3();
  const baseFogColor=new Color3(0.55,0.73,0.83);
  const mountainColor=new Color3(1,1,1);
  const mountainHaze=new Color3(0,0,0);
  const BLACK=Color3.Black();
  let lastWeather='clear',disposed=false,lastVistaScale=1;
  let meadow=null,weatherFx=null;
  const listeners=new Set();

  function notify(){
    for(const fn of listeners){try{fn(prefs);}catch{/* listener error isolated */}}
    onChange(prefs);
  }

  function apply(){
    if(disposed||!world?.scene||world.scene.isDisposed)return;
    const scene=world.scene,state=ensureRemasterState(scene);
    const mapId=world.mapId??'village',cave=!!world.cave;
    const weather=getWeather?.()??'clear';
    lastWeather=weather;
    const active=prefs.enabled===true;
    const preset=resolveRemasterPreset(mapId,prefs.time);

    state.active=active;
    state.bgOutlines=!active||prefs.bgOutlines===true;
    state.nature=active&&prefs.nature===true&&!cave;
    state.mapId=mapId;
    state.timeMode=prefs.time;
    state.weatherMode=weather;
    state.rainIntensity=!cave&&weather==='rain'?1:0;

    if(active){
      copyTriple(state.sunTint,preset.sunTint);
      copyTriple(state.shadowTint,preset.shadowTint);
      copyTriple(state.groundTint,preset.groundTint);
      copyTriple(state.groundShadowTint,preset.groundShadowTint);
      state.satBoost=preset.satBoost;
      state.topLift=preset.topLift;
      copyTriple(state.riverShallow,preset.riverShallow);
      copyTriple(state.riverDeep,preset.riverDeep);
      copyTriple(state.riverSky,preset.riverSky);
      copyTriple(state.grassTipTint,preset.grassTipTint);
      state.particleMode=cave?'none':weather==='rain'?'rain':preset.particleMode;
      state.skyNight=cave?0:preset.skyNight;
    }else{
      copyTriple(state.sunTint,[1,1,1]);
      copyTriple(state.shadowTint,[0.76,0.76,0.76]);
      copyTriple(state.groundTint,[1,1,1]);
      copyTriple(state.groundShadowTint,[0.60,0.60,0.60]);
      state.satBoost=1;
      state.topLift=0;
      state.particleMode='none';
      state.skyNight=0;
    }

    // Apply sky / fog / mountain atmosphere for outdoor maps only.
    // Cave atmosphere & FoW remain completely owned by cave-fog / cave-atmosphere.
    if(!cave&&world.sky?.material){
      const rainMix=weather==='rain'?0.42:weather==='cloudy'?0.22:weather==='fog'?0.32:0;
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
        world.sky.material.setVector4('skyNight',{x:preset.skyNight,y:skyNightVec.y,z:0,w:0});
        scene.imageProcessingConfiguration.exposure=preset.exposure;
        scene.imageProcessingConfiguration.contrast=preset.contrast;
        if(world.mountains?.material&&preset.mountainTint){
          const [mr,mg,mb]=preset.mountainTint;
          mountainColor.set(mr,mg,mb);
          const haze=preset.mountainHaze;
          if(haze)mountainHaze.set(haze[0]*(1-rainMix*.5),haze[1]*(1-rainMix*.5),haze[2]*(1-rainMix*.5));
          else mountainHaze.copyFrom(BLACK);
          const mMat=world.mountains.material;
          if(mMat.albedoColor){
            const wasFrozen=mMat.isFrozen;
            if(wasFrozen)mMat.unfreeze();
            mMat.albedoColor.copyFrom(mountainColor);
            if(mMat.emissiveColor)mMat.emissiveColor.copyFrom(mountainHaze);
            if(wasFrozen)mMat.freeze();
          }
        }
      }else{
        world.sky.material.setColor3('horizon',SKY_HORIZON);
        world.sky.material.setVector3('skyGlow',Vector3.Zero());
        world.sky.material.setVector4('skyNight',{x:0,y:0,z:0,w:0});
        scene.clearColor?.set(SKY_HORIZON.r,SKY_HORIZON.g,SKY_HORIZON.b,1);
        scene.imageProcessingConfiguration.exposure=world.forest?1.08:1.15;
        scene.imageProcessingConfiguration.contrast=1.08;
        const mMat=world.mountains?.material;
        if(mMat?.albedoColor){
          const wasFrozen=mMat.isFrozen;
          if(wasFrozen)mMat.unfreeze();
          mMat.albedoColor.copyFrom(WHITE);
          if(mMat.emissiveColor)mMat.emissiveColor.copyFrom(BLACK);
          if(wasFrozen)mMat.freeze();
        }
      }
    }

    // Toggle background outlines live without destroying tinted chest / rubble outlines.
    if(world.sceneryInk){
      world.sceneryInk.next=0;
      if(state.bgOutlines===false){
        world.sceneryInk.clearMonochrome?.();
      }
    }

    meadow?.syncState?.(state);
    weatherFx?.syncState?.(state);
  }

  function updateVillageNorthVista(playerPos,state){
    if(world.mapId!=='village'||world.cave||!state?.active){
      if(world.villageVistaScale&&world.villageVistaScale!==1){world.villageVistaScale=1;lastVistaScale=1;}
      return;
    }
    const pz=Number.isFinite(playerPos?.z)?playerPos.z:0;
    // Smoothly widen fog and scenery cull as the player approaches the north gate (z 26..60 -> 1.0..1.75)
    // so the reciprocal plains lookout hill and trees never clip into a white fog wall or Bayer-dither.
    const t=Math.max(0,Math.min(1,(pz-26)/34));
    const smooth=t*t*(3-2*t);
    const next=Math.round((1+smooth*0.75)*100)/100;
    if(next===lastVistaScale)return;
    lastVistaScale=next;
    world.villageVistaScale=next;
    if(state.weatherMode!=='fog'&&!world.villageOverview){
      const range=plainsRenderRange(world);
      world.scene.fogStart=state.weatherMode==='rain'?Math.min(range.fogStart,96):range.fogStart;
      world.scene.fogEnd=state.weatherMode==='rain'?Math.min(range.fogEnd,168):range.fogEnd;
      if(world.villageVisibility)world.villageVisibility.timer=0;
      world.villageStreaming?.demand?.invalidate?.();
    }
  }

  function tick(seconds,dt,playerPos){
    if(disposed||!world?.scene||world.scene.isDisposed)return;
    const state=world.scene.metadata?.v03Remaster;
    if(!state)return;
    updateVillageNorthVista(playerPos,state);
    if(state.active&&!world.cave&&state.skyNight>0&&world.sky?.material){
      skyNightVec.y=(seconds*1.6)%(Math.PI*200);
      world.sky.material.setVector4('skyNight',{x:state.skyNight,y:skyNightVec.y,z:0,w:0});
    }
    if(world.plainsDecor?.river?.setPlayer&&playerPos){
      world.plainsDecor.river.setPlayer(playerPos.x,playerPos.z,state.rainIntensity);
    }
    if(state.nature&&!world.cave){
      meadow?.update?.(seconds,dt,playerPos,state);
      weatherFx?.update?.(seconds,dt,playerPos,state);
    }
  }

  return {
    get prefs(){return {...prefs};},
    get active(){return prefs.enabled===true;},
    get baseFogColor(){return baseFogColor;},
    get state(){return world?.scene?.metadata?.v03Remaster??null;},
    attachNature({meadow:m,weather:w}={}){
      meadow=m??meadow;weatherFx=w??weatherFx;
      apply();
    },
    setEnabled(value){
      const next=value!==false;
      if(prefs.enabled===next)return;
      prefs.enabled=next;writeRemasterPrefs(storage,prefs);
      world.weather?.mapChanged?.();
      apply();notify();
    },
    setTime(value){
      const next=REMASTER_TIMES.includes(value)?value:'auto';
      if(prefs.time===next)return;
      prefs.time=next;writeRemasterPrefs(storage,prefs);
      apply();notify();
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
      apply();notify();
    },
    onMapChanged(){
      world.villageVistaScale=1;lastVistaScale=1;
      meadow?.onMapChanged?.();
      weatherFx?.onMapChanged?.();
      apply();
    },
    onGroundReady(){
      meadow?.bindGroundTexture?.();
      apply();
    },
    onWeatherChanged(){
      apply();
    },
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
    apply,
    tick,
    dispose(){
      if(disposed)return;
      disposed=true;
      listeners.clear();
      meadow?.dispose?.();meadow=null;
      weatherFx?.dispose?.();weatherFx=null;
      if(world?.scene?.metadata?.v03Remaster)world.scene.metadata.v03Remaster.active=false;
    },
  };
}

export function mountRemasterSettings({doc,host,remaster,t}){
  if(!doc||!host||!remaster||host.querySelector('.v03-remaster-row'))return null;
  const display=host.querySelector('.settings-display-options')??host;
  const make=(tag,className,text)=>{const n=doc.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};

  // 1. Time of day selector
  const timeRow=make('label','v03-remaster-row v03-remaster-time-row mf-a11y-row');
  const timeSelect=make('select','quality-select');timeSelect.id='v03-remaster-time-select';
  const timeOptions=[['auto','settings.timeAuto'],['morning','settings.timeMorning'],['sunset','settings.timeSunset'],['moonlit','settings.timeMoonlit']];
  for(const [val,key] of timeOptions){const o=make('option','',t(key));o.value=val;timeSelect.append(o);}
  timeRow.append(make('span','',t('settings.timeOfDay')),timeSelect);

  // 2. Background Remaster & Nature toggle
  const modeRow=make('label','v03-remaster-mode-row mf-a11y-row');
  const modeSelect=make('select','quality-select');modeSelect.id='v03-remaster-mode-select';
  const modeOn=make('option','',t('settings.remasterOn'));modeOn.value='on';
  const modeOff=make('option','',t('settings.remasterOff'));modeOff.value='off';
  modeSelect.append(modeOn,modeOff);
  modeRow.append(make('span','',t('settings.remaster')),modeSelect);

  // 3. Background dark outlines toggle (OFF by default in 0.3 for clarity & mobile perf)
  const inkRow=make('label','v03-remaster-ink-row mf-a11y-row');
  const inkSelect=make('select','quality-select');inkSelect.id='v03-remaster-ink-select';
  const inkOff=make('option','',t('settings.bgOutlinesOff'));inkOff.value='off';
  const inkOn=make('option','',t('settings.bgOutlinesOn'));inkOn.value='on';
  inkSelect.append(inkOff,inkOn);
  inkRow.append(make('span','',t('settings.bgOutlines')),inkSelect);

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
