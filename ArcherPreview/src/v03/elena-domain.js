// MoonForest 0.3 — Mourning Elena Phase 2 Domain Expansion:
//   "Mirror of Sorrow" (영역전개 — 비탄의 거울)
// Built on MoonForest FX Lab's 0-texture procedural sky & salt-flat mirror reflection:
//   - Dome expansion (r: 0.5 -> 58 m over 2.4 s) from Mourning Elena at the Phase 2 turn
//   - At r > 24 m: turns OFF all heavy cave rocks, floor, water, ceiling & sanctuary props
//     for a clean 60 FPS performance reversal during the climactic Phase 2 boss fight
//   - Recommended Option A dynamic sky: Crimson Sunset (17.4 h, HP 100..55%) smoothly
//     transitioning to Starry Milky Way Night (0.7 h, HP <= 20%)
//   - Lightweight character-only MirrorTexture RTT (iOS 30% / Android 40% / PC 55%)
//     reflecting ONLY the Warrior and Mourning Elena, with graceful fallback if unsupported
//   - Glass-crack shatter & full cave restoration when Mourning Elena falls (or on reset)
import {
  Color3,
  Color4,
  Constants,
  Mesh,
  MeshBuilder,
  MirrorTexture,
  Plane,
  RawTexture,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
} from '@babylonjs/core';
import { CAVE_BOSS } from '../witch-cave-layout.js';
import { createBossPreparation } from '../boss-preparation.js';
import { prepareModelShaders } from '../boss-shader-warmup.js';
import {
  FXLAB_NOISE_GLSL,
  FXLAB_SKY_FS,
  FXLAB_SKY_GLSL,
  FXLAB_SKY_UNIFORMS,
  FXLAB_SKY_VS,
  applyFxSkyUniforms,
  createFxSkyScratch,
  sampleFxSkyPalette,
} from './cave-sanctuary.js';

const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const lerp = (a, b, t) => a + (b - a) * t;

const DOMAIN_SALT_VS = /* glsl */`
precision highp float;
attribute vec3 position;
uniform mat4 world;uniform mat4 viewProjection;
varying vec3 vPos;
void main(){vec4 wp=world*vec4(position,1.);vPos=wp.xyz;gl_Position=viewProjection*wp;}
`;

const DOMAIN_SALT_FS = /* glsl */`
precision highp float;
varying vec3 vPos;
uniform vec3 cameraPos;
uniform vec3 playerPos;
uniform vec3 bossPos;
uniform float moving;
uniform vec3 shockOrigin;
uniform float shockAge;
uniform sampler2D mirrorTex;
uniform vec2 screenSize;
uniform float mirrorOn;
uniform float horizonFog;
uniform vec2 mirrorTexel;
uniform vec3 uDomainOrigin;
uniform float uDomainRadius;
uniform float uDomainFull;
uniform float uArenaRadius;
uniform float uSkyAmbient;
${FXLAB_NOISE_GLSL}${FXLAB_SKY_GLSL}
float fbm2(vec2 p){return vnoise(p)*.66+vnoise(p*2.03+17.1)*.34;}
float hexDist(vec2 p){p=abs(p);return max(dot(p,normalize(vec2(1.,1.732))),p.x);}
float hexEdge(vec2 uv){const vec2 r=vec2(1.,1.732);vec2 hh=r*.5;vec2 a=mod(uv,r)-hh;vec2 b=mod(uv-hh,r)-hh;
  vec2 g=dot(a,a)<dot(b,b)?a:b;return smoothstep(.065,.0,.5-hexDist(g));}
void main(){
  float domD=length(vPos.xz-uDomainOrigin.xz);
  if(uDomainFull<0.5 && domD>uDomainRadius) discard;

  vec2 p=vPos.xz;
  vec3 V=normalize(cameraPos-vPos);
  float wet=smoothstep(.28,.38,fbm2(p*.025+7.));
  vec2 rip=vec2(vnoise(p*.9+skyTime*.35),vnoise(p*.9-skyTime*.3+9.))-.5;

  // Player foot ripple
  float pd=length(p-playerPos.xz);
  float ringP=sin(pd*9.-skyTime*7.)*exp(-pd*.85)*smoothstep(.12,.55,pd)*(.25+moving*.75);
  vec2 nOff=rip*.030+(p-playerPos.xz)/(pd+1e-3)*ringP*.052;

  // Boss presence & spell shockwave ripple
  float bd=length(p-bossPos.xz);
  float ringB=sin(bd*7.-skyTime*5.5)*exp(-bd*.45)*smoothstep(.3,1.2,bd)*.52;
  nOff+=(p-bossPos.xz)/(bd+1e-3)*ringB*.042;
  float shockGlow=0.;
  if(shockAge>0. && shockAge<3.2){
    float sd=length(p-shockOrigin.xz);
    float front=shockAge*11.5;
    float wave=exp(-pow((sd-front)*1.3,2.))*(1.-shockAge/3.2);
    nOff+=(p-shockOrigin.xz)/(sd+1e-3)*wave*.15;
    shockGlow=wave*1.15;
  }

  vec3 n=normalize(vec3(nOff.x,1.,nOff.y));
  vec3 R=reflect(-V,n);R.y=max(R.y,.002);
  vec3 refl=fxSky(normalize(R));

  if(mirrorOn>.5){
    // Refined ripple refraction (0.055 vs 0.22) keeps reflected silhouettes crisp on the salt mirror
    vec2 mu=clamp(gl_FragCoord.xy/screenSize+n.xz*.055,vec2(0.002),vec2(0.998));
    #ifdef MOBILE_DOMAIN
    vec4 m=texture2D(mirrorTex,mu);
    #else
    vec4 m=texture2D(mirrorTex,mu)*.4
      +(texture2D(mirrorTex,mu+mirrorTexel)
       +texture2D(mirrorTex,mu-mirrorTexel)
       +texture2D(mirrorTex,mu+vec2(mirrorTexel.x,-mirrorTexel.y))
       +texture2D(mirrorTex,mu-vec2(mirrorTexel.x,-mirrorTexel.y)))*.15;
    #endif
    float reflStrength=mix(.58,.92,clamp(uSkyAmbient,0.,1.));
    refl=mix(refl,m.rgb/max(m.a,.001),m.a*reflStrength);
  }

  vec2 hu=p*.52+vec2(fbm2(p*.28),fbm2(p*.28+4.))*1.1;
  float ridge=hexEdge(hu);
  vec3 skyAmb=mix(horizonCol,zenithCol,.5)*.75+horizonCol*.25;
  vec3 salt=vec3(.95,.93,.98)*(skyAmb*.92+skySunCol*max(skySunDir.y,0.)*.75+vec3(.07));
  salt*=mix(.82,1.08,ridge)*(.92+.08*vnoise(p*4.));
  float fres=mix(.80,1.,pow(1.-max(V.y,0.),3.));
  vec3 wetCol=mix(salt*.28,refl,fres)+refl*ridge*.05;
  vec3 col=mix(salt,wetCol,wet);

  // Subtle violet-silver arena perimeter rune ring matching real CAVE_BOSS.r (14 m)
  float arenaRing=exp(-pow((domD-uArenaRadius)*2.2,2.))*(.36+.24*sin(skyTime*2.6+atan(vPos.z-uDomainOrigin.z,vPos.x-uDomainOrigin.x+1e-6)*8.));
  col+=vec3(.78,.56,1.0)*arenaRing*.58;
  col+=vec3(.92,.62,1.0)*shockGlow*.72;

  if(uDomainFull<0.5){
    float rim=smoothstep(1.8,0.0,abs(domD-uDomainRadius));
    col+=mix(vec3(.78,.36,1.0),vec3(1.0,.86,1.0),rim)*rim*2.2;
  }

  // Analytical horizon blend avoids a duplicate full sky + 12-octave fbm evaluation per pixel.
  float dist=length(vPos-cameraPos);
  vec3 horizDir=normalize(vec3(-V.x,.002,-V.z));
  float horizSun=max(dot(horizDir,skySunDir),0.);
  vec3 horizFade=horizonCol+sunGlow*(pow(horizSun,6.)*.45);
  col=mix(col,horizFade,smoothstep(horizonFog*.42,horizonFog,dist)*(1.-wet*.6));
  gl_FragColor=vec4(col,1.);
}
`;

const DOME_SHELL_VS = /* glsl */`
precision highp float;
attribute vec3 position;attribute vec3 normal;attribute vec2 uv;
uniform mat4 world;uniform mat4 viewProjection;
varying vec3 vPos;varying vec3 vN;varying vec2 vUv;
void main(){
  vec4 wp=world*vec4(position,1.);
  vPos=wp.xyz;vN=normalize(mat3(world)*normal);vUv=uv;
  gl_Position=viewProjection*wp;
}
`;

const DOME_SHELL_FS = /* glsl */`
precision highp float;
varying vec3 vPos;varying vec3 vN;varying vec2 vUv;
uniform vec3 cameraPos;uniform float uTime;uniform float uOpacity;
${FXLAB_NOISE_GLSL}
void main(){
  vec3 V=normalize(cameraPos-vPos);
  float fres=pow(1.-abs(dot(normalize(vN),V)),2.2);
  float n1=fbm(vUv*vec2(14.,7.)+vec2(uTime*.6,-uTime*.9));
  float crack=smoothstep(.58,.78,n1);
  float band=smoothstep(.0,.12,vUv.y)*smoothstep(1.,.6,vUv.y);
  vec3 col=mix(vec3(.52,.22,.96),vec3(1.0,.52,.82),crack);
  col+=vec3(.92,.86,1.0)*fres*1.3;
  float a=(fres*.85+crack*.42)*band*uOpacity;
  if(a<0.01)discard;
  gl_FragColor=vec4(col*a*1.4,clamp(a,0.,1.));
}
`;

// Recommended Option A: HP 100..55% Crimson Sunset (17.4h), smoothly shifting to Starry Milky Way (0.7h) at HP <= 20%
export function domainTodForHpRatio(hpRatio) {
  const hp = clamp(Number.isFinite(hpRatio) ? hpRatio : 1, 0, 1);
  if (hp >= 0.55) return 0.725;
  const p = clamp((0.55 - hp) / 0.35, 0, 1);
  const s = p * p * (3 - 2 * p);
  return (0.725 + s * 0.305) % 1;
}

export const DOMAIN_ARENA_RADIUS = 24;

export function createElenaDomain(world, { ios = false, touch = false, doc = globalThis.document } = {}) {
  const scene = world.scene;
  const mobile = ios || touch;
  const mirrorRatio = ios ? 0.22 : touch ? 0.25 : 0.50;
  const arenaY = CAVE_BOSS.height + 0.006; // Strictly below telegraphs (+0.045) & ground magic!
  const arenaCenter = new Vector3(CAVE_BOSS.x, CAVE_BOSS.height, CAVE_BOSS.z);
  const origin = arenaCenter.clone();
  const skyScratch = createFxSkyScratch();
  const screenSize = new Vector2(1280, 720);
  const mirrorTexel = new Vector2(0.001, 0.001);
  const lastPlayerPos = new Vector3(NaN, NaN, NaN);
  const bossPos = arenaCenter.clone();
  const shockOrigin = arenaCenter.clone();

  let skyDome = null, skyMat = null;
  let ground = null, saltMat = null;
  let shell = null, shellMat = null;
  let mirror = null;
  let fallbackMirrorTex = null;
  let mirrorSupported = true;
  let mirrorAttached = false;
  let built = false;
  let disposed = false;

  let mode = 'idle'; // 'idle' | 'expanding' | 'active' | 'shattering'
  let phaseT = 0;
  let radius = 0;
  let tod = 0.725;
  let clock = 0;
  let shockAge = 99;
  let lastBossActionId = null;

  // Cave culling state (exact restoration on shatter / reset)
  let caveHidden = false;
  const hiddenRoots = [];
  let savedGroundEnabled = true;
  let savedClearColor = null;
  let savedFogStart = null;
  let savedFogEnd = null;
  let savedFogColor = null;
  let savedKeyDiffuse = null;
  let savedKeyIntensity = null;
  let savedSurfaceHeight = null;
  let surfaceHookInstalled = false;
  let lastPlayerRef = null;
  let lastBossRef = null;
  let skyFade = 0;
  let shatterDom = null;
  let renderListTimer = 0;

  function ensureBuilt() {
    if (built || disposed || !scene || scene.isDisposed) return built;
    built = true;

    skyMat = new ShaderMaterial('v03-domain-sky-mat', scene, { vertexSource: FXLAB_SKY_VS, fragmentSource: FXLAB_SKY_FS }, {
      attributes: ['position'],
      defines: mobile ? ['#define MOBILE_DOMAIN'] : [],
      uniforms: ['world', 'viewProjection', 'uSkyAlpha', ...FXLAB_SKY_UNIFORMS],
      needAlphaBlending: true,
    });
    skyMat.backFaceCulling = true;
    skyMat.disableDepthWrite = true;
    skyMat.setFloat('uSkyAlpha', 1);

    // Unit-scale BACKSIDE sphere pinned at far Z in FXLAB_SKY_VS so cave camera.maxZ never clips the sunset/Milky Way!
    skyDome = MeshBuilder.CreateSphere('v03-domain-sky', { diameter: 4, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
    skyDome.infiniteDistance = true;
    skyDome.alwaysSelectAsActiveMesh = true;
    // Draw after opaque mirror ground so hardware depth rejects all occluded lower-hemisphere sky pixels.
    skyDome.alphaIndex = -1000000;
    skyDome.material = skyMat;
    skyDome.isPickable = false;
    skyDome.applyFog = false;
    skyDome.metadata = { caveNoShadow: true, caveBackdrop: true };
    skyDome.setEnabled(false);

    saltMat = new ShaderMaterial('v03-domain-salt-mat', scene, { vertexSource: DOMAIN_SALT_VS, fragmentSource: DOMAIN_SALT_FS }, {
      attributes: ['position'],
      defines: mobile ? ['#define MOBILE_DOMAIN'] : [],
      uniforms: [
        'world', 'viewProjection', ...FXLAB_SKY_UNIFORMS,
        'cameraPos', 'playerPos', 'bossPos', 'moving', 'shockOrigin', 'shockAge',
        'screenSize', 'mirrorOn', 'horizonFog', 'mirrorTexel',
        'uDomainOrigin', 'uDomainRadius', 'uDomainFull', 'uArenaRadius', 'uSkyAmbient',
      ],
      samplers: ['mirrorTex'],
      needAlphaBlending: false,
    });
    saltMat.setFloat('uSkyAmbient', 0.76);
    saltMat.setFloat('horizonFog', 480);
    saltMat.setVector3('uDomainOrigin', arenaCenter);
    saltMat.setFloat('uDomainRadius', 0);
    saltMat.setFloat('uDomainFull', 0);
    saltMat.setFloat('uArenaRadius', DOMAIN_ARENA_RADIUS);
    saltMat.setVector3('shockOrigin', arenaCenter);
    saltMat.setFloat('shockAge', 99);
    saltMat.setFloat('mirrorOn', 0);

    ground = MeshBuilder.CreateGround('v03-domain-salt-ground', { width: 1200, height: 1200, subdivisions: 1 }, scene);
    ground.position.set(arenaCenter.x, arenaY, arenaCenter.z);
    ground.material = saltMat;
    ground.applyFog = false;
    ground.isPickable = false;
    ground.receiveShadows = false;
    ground.metadata = { caveNoShadow: true, caveBackdrop: true };
    ground.setEnabled(false);

    shellMat = new ShaderMaterial('v03-domain-shell-mat', scene, { vertexSource: DOME_SHELL_VS, fragmentSource: DOME_SHELL_FS }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'cameraPos', 'uTime', 'uOpacity'],
      needAlphaBlending: true,
    });
    shellMat.alphaMode = Constants.ALPHA_ADD;
    shellMat.disableDepthWrite = true;
    shellMat.backFaceCulling = false;

    shell = MeshBuilder.CreateSphere('v03-domain-shell', { diameter: 2, segments: 24, slice: 0.52 }, scene);
    shell.position.copyFrom(arenaCenter);
    shell.material = shellMat;
    shell.isPickable = false;
    shell.applyFog = false;
    shell.metadata = { caveNoShadow: true };
    shell.setEnabled(false);

    // Lightweight character-only MirrorTexture (safe fallback on NullEngine / WebGL without RTT)
    try {
      const eng = scene.getEngine?.();
      const isNull = eng?.constructor?.name === 'NullEngine' || !eng?._gl;
      if (!isNull) {
        mirror = new MirrorTexture('v03-domain-mirror', { ratio: mirrorRatio }, scene, false);
        mirror.mirrorPlane = Plane.FromPositionAndNormal(new Vector3(0, arenaY, 0), new Vector3(0, -1, 0));
        // Actors stand strictly above the flat salt plane: clearing scene.clipPlane and
        // scene._mirroredCameraPosition after MirrorTexture's own observer prevents Babylon
        // from triggering a 1.38s synchronous #define CLIPPLANE / #define MIRRORED shader
        // recompile on all 10+ Warrior & Mourning Elena PBR submeshes (_forcedViewPosition
        // still supplies the reflected eye position to shaders).
        mirror.onBeforeRenderObservable.add(() => {
          scene.clipPlane = null;
          scene._mirroredCameraPosition = null;
        });
        mirror.refreshRate = mobile ? 2 : 1;
        mirror.renderList = [];
        mirror.clearColor = new Color4(0, 0, 0, 0);
        saltMat.setTexture('mirrorTex', mirror);
      } else {
        mirrorSupported = false;
      }
    } catch {
      mirrorSupported = false;
      mirror = null;
    }
    if (!mirror) {
      // Bind a 1x1 transparent fallback texture so WebGL2 never sees an unbound mirrorTex sampler.
      fallbackMirrorTex = new RawTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
      fallbackMirrorTex.name = 'v03-domain-mirror-fallback';
      const internal = fallbackMirrorTex.getInternalTexture?.();
      if (internal && !scene.getEngine?.()?._gl) internal.isReady = true;
      saltMat.setTexture('mirrorTex', fallbackMirrorTex);
    }

    applySky(tod);
    return true;
  }

  function syncMirrorAttachment(want) {
    if (!mirror || !mirrorSupported) return;
    const list = scene.customRenderTargets;
    const idx = list.indexOf(mirror);
    if (want && idx < 0) { list.push(mirror); mirrorAttached = true; }
    if (!want && idx >= 0) { list.splice(idx, 1); mirrorAttached = false; }
  }

  function refreshMirrorRenderList(player, boss) {
    if (!mirror || !mirrorSupported) return;
    const list = mirror.renderList;
    list.length = 0;
    const pushTree = rootNode => {
      if (!rootNode || rootNode.isDisposed?.()) return;
      const children = typeof rootNode.getChildMeshes === 'function' ? rootNode.getChildMeshes(false) : [];
      for (let i = 0; i < children.length; i++) {
        const m = children[i];
        if (!m || m.isDisposed?.() || !m.getTotalVertices?.() || !m.isVisible || !m.isEnabled?.()) continue;
        // Skip translucent outline/telegraph/shadow helper meshes in mirror RTT
        if (m.metadata?.caveNoShadow || m.metadata?.moonforestOutline) continue;
        list.push(m);
      }
    };
    pushTree(player);
    pushTree(boss?.actor);
    if (boss?.asset?.meshes) {
      for (let i = 0; i < boss.asset.meshes.length; i++) {
        const m = boss.asset.meshes[i];
        if (m && !m.isDisposed?.() && m.getTotalVertices?.() && m.isVisible && m.isEnabled?.() && !list.includes(m)) {
          if (!m.metadata?.caveNoShadow && !m.metadata?.moonforestOutline) list.push(m);
        }
      }
    }
  }

  function applySky(todVal) {
    if (!skyMat || !saltMat) return;
    sampleFxSkyPalette(todVal, skyScratch, { oculusMoon: false });
    applyFxSkyUniforms([skyMat, saltMat], skyScratch);
    saltMat.setFloat('uSkyAmbient', skyScratch.ambient);
    // Gently harmonize scene key light with sunset -> starry night transition (zero shader recompile)
    if (caveHidden && world.lighting?.key?.diffuse) {
      const k = clamp((skyScratch.ambient - 0.42) / 0.34, 0, 1);
      world.lighting.key.diffuse.set(lerp(0.76, 1.0, k), lerp(0.84, 0.88, k), lerp(1.0, 0.80, k));
      world.lighting.key.intensity = lerp(0.95, 1.18, k);
    }
  }

  function setCaveHidden(hide) {
    if (hide === caveHidden) return;
    caveHidden = hide;
    world.elenaDomainActive = hide;

    if (hide) {
      if (world.terrain && !surfaceHookInstalled) {
        savedSurfaceHeight = world.terrain.surfaceHeight ?? null;
        world.terrain.surfaceHeight = () => arenaY;
        surfaceHookInstalled = true;
      }
      if (world.navigation) {
        world.navigation.domainArena = {
          x: arenaCenter.x,
          z: arenaCenter.z,
          radius: DOMAIN_ARENA_RADIUS,
          lastBlockedAt: -Infinity,
        };
      }
      if (lastPlayerRef?.position && !lastPlayerRef.isDisposed?.()) lastPlayerRef.position.y = arenaY;
      if (lastBossRef?.actor?.position && !lastBossRef.actor.isDisposed?.()) lastBossRef.actor.position.y = arenaY;

      savedGroundEnabled = world.ground ? world.ground.isEnabled() : true;
      if (world.ground && !world.ground.isDisposed?.()) world.ground.setEnabled(false);
      world.caveAtmosphere?.setDomainHidden?.(true);
      world.caveSanctuary?.setDomainHidden?.(true);
      world.cavePlatforms?.setDomainHidden?.(true);

      hiddenRoots.length = 0;
      const hiddenSeen = new Set();
      const hideNode = (node) => {
        if (!node || hiddenSeen.has(node) || node.isDisposed?.() || !node.isEnabled?.()) return;
        node.setEnabled(false);
        hiddenSeen.add(node);
        hiddenRoots.push(node);
      };
      const hideList = (records) => {
        if (!records) return;
        const iter = typeof records.values === 'function' ? records.values() : records;
        for (const rec of iter) hideNode(rec?.root ?? rec?.visual);
      };
      hideList(world.villagePrepared?.records ?? world.villageRenderRecords);
      hideList(world.authoredPlacements?.records);
      hideList(world.authoredPlacements?.renderRecords);
      hideList(world.questDestructionRecords);
      // Also hide cave quest chests, cave gate, dungeon seals/clues, lantern wall brackets & loot drops floating above the floor
      for (const n of scene.transformNodes ?? []) {
        if (/^(quest-prop-|v03-cave-gate|v03-cave-dungeon|v03-cave-platforms|cave-lantern-|v03-item-drop-|v03-fractured-)/.test(n.name)) hideNode(n);
      }
      for (const name of ['v03-cave-gate', 'v03-cave-dungeon', 'v03-cave-platforms', 'cave-lantern-wall-fittings', 'cave-lantern-supports', 'v03-fractured-crosscut-wall']) {
        hideNode(scene.getTransformNodeByName?.(name) ?? scene.getMeshByName?.(name));
      }

      // Never mutate scene.fogMode (changing FOGMODE invalidates #define FOG on every material
      // in the scene and triggers 1.4-1.8 s synchronous shader recompiles on S23). Pushing
      // fogStart/fogEnd far out clears fog from the Warrior & Elena with zero recompiles.
      savedClearColor = scene.clearColor?.clone?.() ?? null;
      savedFogStart = scene.fogStart;
      savedFogEnd = scene.fogEnd;
      savedFogColor = scene.fogColor?.clone?.() ?? null;
      savedKeyDiffuse = world.lighting?.key?.diffuse?.clone?.() ?? null;
      savedKeyIntensity = world.lighting?.key?.intensity ?? null;
      scene.fogStart = 500;
      scene.fogEnd = 900;
      if (world.lighting?.key) world.lighting.key.intensity = Math.max(world.lighting.key.intensity ?? 1, 1.15);
    } else {
      if (world.terrain && surfaceHookInstalled) {
        world.terrain.surfaceHeight = savedSurfaceHeight;
        savedSurfaceHeight = null;
        surfaceHookInstalled = false;
      }
      if (world.navigation?.domainArena) {
        world.navigation.domainArena = null;
      }
      const restoreSafeActor = (node, r) => {
        if (!node?.position || node.isDisposed?.()) return;
        const nav = world.navigation;
        if (nav?.free && !nav.free(node.position, r, 80)) {
          try {
            const safe = nav.findFree?.(node.position, r, 80);
            if (safe && Number.isFinite(safe.x) && Number.isFinite(safe.z)) {
              node.position.x = safe.x;
              node.position.z = safe.z;
            }
          } catch {
            node.position.x = arenaCenter.x;
            node.position.z = arenaCenter.z;
          }
        }
        world.terrain?.place?.(node.position);
      };
      restoreSafeActor(lastPlayerRef, 0.34);
      restoreSafeActor(lastBossRef?.actor, lastBossRef?.radius ?? 1.8);

      if (world.ground && !world.ground.isDisposed?.()) world.ground.setEnabled(savedGroundEnabled);
      world.caveAtmosphere?.setDomainHidden?.(false);
      world.caveSanctuary?.setDomainHidden?.(false);
      world.cavePlatforms?.setDomainHidden?.(false);
      for (let i = 0; i < hiddenRoots.length; i++) {
        const r = hiddenRoots[i];
        if (r && !r.isDisposed?.()) r.setEnabled(true);
      }
      hiddenRoots.length = 0;
      if (world.villageVisibility) world.villageVisibility.timer = 0;
      if (savedClearColor && scene.clearColor) scene.clearColor.copyFrom(savedClearColor);
      if (savedFogStart !== null) scene.fogStart = savedFogStart;
      if (savedFogEnd !== null) scene.fogEnd = savedFogEnd;
      if (savedFogColor && scene.fogColor) scene.fogColor.copyFrom(savedFogColor);
      if (savedKeyDiffuse && world.lighting?.key?.diffuse) world.lighting.key.diffuse.copyFrom(savedKeyDiffuse);
      if (savedKeyIntensity !== null && world.lighting?.key) world.lighting.key.intensity = savedKeyIntensity;
      savedClearColor = null; savedFogStart = null; savedFogEnd = null; savedFogColor = null;
      savedKeyDiffuse = null; savedKeyIntensity = null;
    }
  }

  function flashShatterDom() {
    if (!doc?.createElement || !doc.body) return;
    if (!shatterDom) {
      shatterDom = doc.createElement('div');
      shatterDom.setAttribute('aria-hidden', 'true');
      shatterDom.style.cssText =
        'position:fixed;inset:0;pointer-events:none;opacity:0;z-index:848;' +
        'background:linear-gradient(28deg,transparent 49.4%,rgba(255,230,248,.92) 49.8%,rgba(255,230,248,.92) 50.2%,transparent 50.6%),' +
        'linear-gradient(-37deg,transparent 49.4%,rgba(215,175,255,.88) 49.8%,rgba(215,175,255,.88) 50.2%,transparent 50.6%),' +
        'linear-gradient(81deg,transparent 49.5%,rgba(255,255,255,.88) 49.9%,rgba(255,255,255,.88) 50.1%,transparent 50.5%),' +
        'radial-gradient(circle at 50% 50%,rgba(255,248,255,.88),rgba(240,120,175,.42) 52%,rgba(34,16,52,.35) 84%);';
      doc.body.append(shatterDom);
    }
    // Instant glass-shatter peak masks the cave restoration seamlessly, then eases out over 420ms.
    shatterDom.style.transition = 'none';
    shatterDom.style.opacity = '0.96';
    void shatterDom.offsetWidth;
    setTimeout(() => {
      if (!shatterDom) return;
      shatterDom.style.transition = 'opacity .42s ease-out';
      shatterDom.style.opacity = '0';
    }, 140);
  }

  function prepare() {
    if (!ensureBuilt()) return Promise.resolve(false);
    const meshes = [ground, skyDome, shell].filter(Boolean);
    if (scene?.getEngine?.() && meshes.length) {
      // Pre-trigger ShaderMaterial compilation behind the cave loading cover so Phase 2
      // domain expansion never stalls on v03-domain-salt-mat / shell / sky first draw.
      for (let i = 0; i < meshes.length; i++) {
        try { meshes[i].material?.isReady?.(meshes[i], false); } catch { /* ignore */ }
      }
      const job = createBossPreparation({ label: 'elena-domain', scene, isCurrent: () => !disposed && !scene.isDisposed });
      return prepareModelShaders({ meshes }, { preparation: job, includeInstanceVariants: false, keepPrograms: true })
        .then(() => true, () => false);
    }
    return Promise.resolve(true);
  }

  function expand(at = null) {
    if (disposed || !world.cave || mode === 'expanding' || mode === 'active') return false;
    if (!ensureBuilt()) return false;
    origin.set(at?.x ?? arenaCenter.x, arenaCenter.y, at?.z ?? arenaCenter.z);
    mode = 'expanding';
    phaseT = 0;
    radius = 0.5;
    tod = 0.725;
    shockAge = 0.01;
    shockOrigin.copyFrom(origin);

    applySky(tod);
    saltMat.setVector3('uDomainOrigin', arenaCenter);
    saltMat.setFloat('uDomainRadius', radius);
    saltMat.setFloat('uDomainFull', 0);
    saltMat.setVector3('shockOrigin', shockOrigin);
    saltMat.setFloat('shockAge', shockAge);

    ground.setEnabled(true);
    shell.position.copyFrom(origin);
    shell.scaling.setAll(radius);
    shell.setEnabled(true);
    skyDome.setEnabled(false);
    syncMirrorAttachment(true);
    return true;
  }

  // Used when resuming/retrying directly at Phase 2 Mourning Elena
  function activateImmediate(at = null, hpRatio = 1) {
    if (disposed || !world.cave || mode === 'active') return false;
    if (!ensureBuilt()) return false;
    origin.set(at?.x ?? arenaCenter.x, arenaCenter.y, at?.z ?? arenaCenter.z);
    mode = 'active';
    phaseT = 2.4;
    radius = 58;
    tod = domainTodForHpRatio(hpRatio);

    applySky(tod);
    saltMat.setVector3('uDomainOrigin', arenaCenter);
    saltMat.setFloat('uDomainRadius', radius);
    saltMat.setFloat('uDomainFull', 1);

    setCaveHidden(true);
    skyFade = 1;
    skyMat.setFloat('uSkyAlpha', 1);
    ground.setEnabled(true);
    skyDome.setEnabled(true);
    shell.setEnabled(false);
    syncMirrorAttachment(true);
    return true;
  }

  function shatter() {
    if (mode !== 'active' && mode !== 'expanding') return false;
    mode = 'shattering';
    phaseT = 0;
    setCaveHidden(false);
    if (skyDome) skyDome.setEnabled(false);
    if (shell) {
      shell.position.copyFrom(arenaCenter);
      shell.setEnabled(true);
    }
    if (saltMat) saltMat.setFloat('uDomainFull', 0);
    flashShatterDom();
    return true;
  }

  function triggerShockwave(pos = null) {
    if (mode !== 'active' && mode !== 'expanding') return;
    shockAge = 0.01;
    shockOrigin.set(pos?.x ?? bossPos.x, arenaCenter.y, pos?.z ?? bossPos.z);
    saltMat?.setVector3('shockOrigin', shockOrigin);
  }

  function update(dt, { player = null, boss = null } = {}) {
    if (player) lastPlayerRef = player;
    if (boss) lastBossRef = boss;
    if (disposed || mode === 'idle' || !built) return;
    const step = Math.min(0.05, Math.max(0, dt || 0));
    clock += step;
    if (shockAge < 4.0) shockAge += step;

    // Track boss HP -> dynamic Recommended Option A Crimson Sunset -> Starry Milky Way transition!
    if (boss?.brain && Number.isFinite(boss.brain.hp) && boss.brain.maxHp > 0) {
      const targetTod = domainTodForHpRatio(boss.brain.hp / boss.brain.maxHp);
      const diff = targetTod - tod;
      const wrappedDiff = ((diff + 1.5) % 1) - 0.5;
      if (Math.abs(wrappedDiff) > 0.0005) {
        tod = (tod + wrappedDiff * Math.min(1, step * 1.6) + 1) % 1;
        applySky(tod);
      }
      // Fire water shockwave automatically whenever Mourning Elena launches a new attack/spell!
      const actionId = boss.brain.actionId ?? boss.brain.state ?? null;
      if (actionId && actionId !== lastBossActionId && /cast|slam|ring|burst|wave|attack/i.test(String(actionId))) {
        triggerShockwave(boss.actor?.position);
      }
      lastBossActionId = actionId;
    }

    if (boss?.actor?.position) {
      bossPos.copyFrom(boss.actor.position);
    } else {
      bossPos.copyFrom(arenaCenter);
    }

    // Domain Expansion / Shatter state machine
    if (mode === 'expanding') {
      phaseT += step;
      const p = clamp(phaseT / 2.4, 0, 1);
      // Smooth S-curve prevents abrupt 0.39s cave pop-out while fading the sunset sky smoothly in.
      const ease = p * p * (3 - 2 * p);
      radius = lerp(0.5, 58, ease);
      shell.scaling.setAll(radius);
      shellMat.setFloat('uOpacity', Math.sin(p * Math.PI) * 1.15);
      saltMat.setFloat('uDomainRadius', radius);
      if (radius > 24 && !caveHidden) {
        setCaveHidden(true);
        skyFade = 0.05;
        skyMat.setFloat('uSkyAlpha', skyFade);
        skyDome.setEnabled(true);
        applySky(tod);
      }
      if (caveHidden && skyFade < 1) {
        skyFade = Math.min(1, skyFade + step * 2.4);
        skyMat.setFloat('uSkyAlpha', skyFade);
      }
      if (p >= 1) {
        mode = 'active';
        skyFade = 1;
        skyMat.setFloat('uSkyAlpha', 1);
        shell.setEnabled(false);
        saltMat.setFloat('uDomainFull', 1);
        applySky(tod);
      }
    } else if (mode === 'shattering') {
      phaseT += step;
      const p = clamp(phaseT / 1.9, 0, 1);
      const ease = p * p;
      radius = lerp(52, 0.2, ease);
      shell.scaling.setAll(Math.max(0.5, radius));
      shellMat.setFloat('uOpacity', (1 - p) * 1.1);
      saltMat.setFloat('uDomainRadius', radius);
      if (p >= 1) {
        reset();
        return;
      }
    }

    // Refresh character-only MirrorTexture list periodically (0.25 s) so late-loaded meshes reflect cleanly
    renderListTimer -= step;
    if (renderListTimer <= 0) {
      renderListTimer = 0.25;
      refreshMirrorRenderList(player, boss);
    }

    const eng = scene.getEngine?.();
    const w = Math.max(1, eng?.getRenderWidth?.() || 1280);
    const h = Math.max(1, eng?.getRenderHeight?.() || 720);
    const camPos = world.camera?.globalPosition ?? world.camera?.position ?? arenaCenter;
    const pPos = player?.position ?? arenaCenter;
    const moving = Number.isFinite(lastPlayerPos.x) && Math.hypot(pPos.x - lastPlayerPos.x, pPos.z - lastPlayerPos.z) > 0.008 ? 1 : 0;
    lastPlayerPos.copyFrom(pPos);

    skyMat.setFloat('skyTime', clock);
    if (shell.isEnabled()) {
      shellMat.setVector3('cameraPos', camPos);
      shellMat.setFloat('uTime', clock);
    }
    if (ground.isEnabled()) {
      screenSize.set(w, h);
      mirrorTexel.set(0.9 / Math.max(1, w * mirrorRatio), 0.9 / Math.max(1, h * mirrorRatio));
      saltMat.setFloat('skyTime', clock);
      saltMat.setVector3('cameraPos', camPos);
      saltMat.setVector3('playerPos', pPos);
      saltMat.setVector3('bossPos', bossPos);
      saltMat.setFloat('moving', moving);
      saltMat.setFloat('shockAge', shockAge);
      saltMat.setVector2('screenSize', screenSize);
      saltMat.setVector2('mirrorTexel', mirrorTexel);
      saltMat.setFloat('mirrorOn', mirrorSupported && mirrorAttached ? 1 : 0);
    }
  }

  function reset() {
    mode = 'idle';
    phaseT = 0;
    radius = 0;
    shockAge = 99;
    lastBossActionId = null;
    lastPlayerPos.set(NaN, NaN, NaN);
    setCaveHidden(false);
    syncMirrorAttachment(false);
    if (ground && !ground.isDisposed?.()) ground.setEnabled(false);
    if (skyDome && !skyDome.isDisposed?.()) skyDome.setEnabled(false);
    if (shell && !shell.isDisposed?.()) shell.setEnabled(false);
  }

  function dispose() {
    if (disposed) return;
    reset();
    disposed = true;
    shatterDom?.remove();
    shatterDom = null;
    if (mirror) {
      try { mirror.dispose(); } catch { /* ignore */ }
      mirror = null;
    }
    if (fallbackMirrorTex) {
      try { fallbackMirrorTex.dispose(); } catch { /* ignore */ }
      fallbackMirrorTex = null;
    }
    for (const m of [ground, skyDome, shell]) {
      try { if (m && !m.isDisposed?.()) m.dispose(false, false); } catch { /* ignore */ }
    }
    for (const mat of [saltMat, skyMat, shellMat]) {
      try { mat?.dispose(); } catch { /* ignore */ }
    }
    ground = null; skyDome = null; shell = null;
    saltMat = null; skyMat = null; shellMat = null;
    built = false;
  }

  return {
    get mode() { return mode; },
    get active() { return mode === 'expanding' || mode === 'active' || mode === 'shattering'; },
    get caveHidden() { return caveHidden; },
    get tod() { return tod; },
    prepare,
    expand,
    activateImmediate,
    shatter,
    triggerShockwave,
    update,
    reset,
    dispose,
    inspect() {
      return {
        mode,
        caveHidden,
        radius: +radius.toFixed(2),
        tod: +tod.toFixed(3),
        mirrorRatio,
        mirrorSupported,
        mirrorAttached,
        mirrorCount: mirror?.renderList?.length ?? 0,
      };
    },
  };
}
