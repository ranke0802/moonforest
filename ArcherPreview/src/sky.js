import { Color3, Mesh, MeshBuilder, RawTexture, ShaderMaterial, Texture, Vector2, Vector3, Vector4 } from '@babylonjs/core';
import {MapLoadLifetime,mapLoadAbortError} from './map-load-lifetime.js';
import {releaseMapTexture} from './map-texture-lifetime.js';
import {readMapManifest} from './map-manifests.js';
import {LOW_SUN_COLOURS,lowSunGlsl} from './low-sun.js';

export const SKY_HORIZON = new Color3(.61, .71, .77);
export const SKY_LOAD_TIMEOUT_MS=8000;
// World-locked sky dome (0% camera yaw follow) so orbiting the camera never drags the sky;
// painted cloud layers drift slowly and independently over time via `this.drift` in tick().
export const SKY_YAW_DAMP = 0;

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform float uYawOffset;
varying vec3 skyDirection;
void main() {
  skyDirection = position;
  float cy = cos(uYawOffset);
  float sy = sin(uYawOffset);
  vec3 pos = vec3(position.x * cy - position.z * sy, position.y, position.x * sy + position.z * cy);
  gl_Position = worldViewProjection * vec4(pos, 1.0);
  gl_Position.z = gl_Position.w * .999999;
}`;
const fragmentSource = `
precision mediump float;
varying vec3 skyDirection;
uniform sampler2D cloudMap;
uniform vec2 drift;
uniform vec3 horizon;
uniform vec2 imageProcessing;
uniform float weatherCloud;
// 0.4 time of day. All zero in earlier editions: the picture is unchanged.
uniform vec4 skyNight;
uniform vec3 skyGlow;
uniform vec3 moonDirection;
uniform vec3 sunDirection;
// The new look of the land (v03/look): x 1 while it is worn, y how far the clouds' own drift has come.
uniform vec4 lookSky;
uniform sampler2D lookTile;
// Evening and morning (low-sun.js): the sky's colours with the sun low; all zero at any other hour.
uniform vec4 lowSun[8];
void main() {
  vec3 direction = normalize(skyDirection);
  // A flat cloud layer above the viewer; no longitude seam or polar pinching.
  vec2 uv = direction.xz / (max(direction.y, 0.0) + .35) * .28 + drift;
  // The picture was painted to be laid side by side, and is. Turned over at its edges, as it was until 2026-12-31, it made gates and faces of its own clouds there. Its edges fit but for a hair: there, and only there, one looks past them as the
  // fine noise goes, so that nothing straight is left of the joint.
  vec2 cloudUV = uv;
  float cloudFine = 0.0;
  if (lookSky.x > 0.0) {
    // The painted clouds are drawn 2 to 4 times larger than they were painted: their edges are broken up again by finer noise and kept crisp.
    vec2 grain = vec2(texture2D(lookTile, uv * 5.3 + lookSky.y).r, texture2D(lookTile, uv * 13.7 - lookSky.y * 2.0).r), joint = abs(fract(uv + 0.5) - 0.5);
    cloudFine = grain.x * 0.62 + grain.y * 0.38 - 0.5;
    cloudUV += (1.0 - smoothstep(0.015, 0.07, min(joint.x, joint.y))) * 0.05 * (grain - 0.5);
  }
  // Two differently scaled layers of the existing image drift at different
  // speeds. No extra texture, geometry, render target or animation loop.
  vec3 layerA = texture2D(cloudMap, cloudUV).rgb;
  // (half of the drift: when it begins anew at 2, both layers and the noise stand where they stood)
  vec2 layerUV = (uv-drift)*1.47 + vec2(.31,.67) + drift*.5;
  vec3 layerB = texture2D(cloudMap, layerUV).rgb;
  vec3 clouds = mix(layerA,layerB,.22);
  float gray=dot(clouds,vec3(.299,.587,.114));
  clouds=mix(clouds,vec3(gray*.76),weatherCloud);
  vec3 color = mix(horizon, clouds, smoothstep(0.0, .32, direction.y));
  // 0.3 painterly loading-art sky (skyNight.z > 0.01): layered sapphire zenith,
  // warm cream-lit cloud banks and atmospheric horizon mist band. 0.2 stays exact.
  if (skyNight.z > 0.01) {
    float h = clamp(direction.y, 0.0, 1.0);
    // Red-minus-blue chroma separates clear blue sky (r-b ~ -0.45) from white/cream clouds (r-b ~ -0.15..+0.08).
    float cloudChroma = smoothstep(-0.34, -0.04, clouds.r - clouds.b);
    float crisp = 0.0;
    if (lookSky.x > 0.0) {
      // Under a shut sky they run into each other: no rims there.
      crisp = lookSky.x * (1.0 - 0.8 * smoothstep(0.35, 0.70, weatherCloud));
      cloudChroma = mix(cloudChroma, smoothstep(-0.250, -0.165, clouds.r - clouds.b + cloudFine * 0.26), crisp);
    }
    float cloudDensity = clamp(mix(cloudChroma, 0.86, weatherCloud * 0.45), 0.0, 1.0);
    float cloudLift = clamp(smoothstep(-0.26, 0.04, layerA.r - layerA.b) * 0.85 + h * 0.22, 0.0, 1.0);
    vec3 zenithDay = mix(vec3(.16, .40, .74), vec3(.22, .28, .40), weatherCloud * .78);
    vec3 midDay = mix(vec3(.42, .68, .90), vec3(.44, .50, .58), weatherCloud * .72);
    vec3 skyGrad = mix(horizon, midDay, smoothstep(0.0, .24, h));
    skyGrad = mix(skyGrad, zenithDay, smoothstep(.20, .82, h));
    vec3 warmTop = mix(vec3(1.0, .98, .92), vec3(.76, .80, .85), weatherCloud * .78);
    vec3 coolShade = mix(vec3(.66, .76, .90), vec3(.42, .47, .55), weatherCloud * .75);
    ${lowSunGlsl({row:'lowSun',way:'direction',sun:'sunDirection',h:'h',edge:'horizon',sky:'skyGrad',warm:'warmTop',cool:'coolShade'})}
    if (lookSky.x > 0.0) cloudLift = mix(cloudLift, 0.42 * smoothstep(0.26, 0.40, cloudLift + cloudFine * 0.55) + 0.58 * smoothstep(0.52, 0.72, cloudLift + cloudFine * 0.45), 0.72 * crisp);
    vec3 paintedCloud = mix(coolShade, warmTop, cloudLift);
    float bankMask = smoothstep(.04, .24, h) * smoothstep(.98, .32, h) * cloudDensity;
    vec3 painterly = mix(skyGrad, paintedCloud, bankMask * mix(.82, .92, weatherCloud));
    // Soft luminous mist ribbon right behind the distant mountain skyline (cheap cubic avoids exp()).
    float mistD = max(0.0, 1.0 - abs(h - .04) * 9.0);
    float ridgeMist = mistD * mistD * mistD * (1.0 - weatherCloud * .45);
    painterly += mix(vec3(.12, .11, .08), vec3(.05, .07, .12), skyNight.x) * ridgeMist;
    // The new look: a shut sky is grey, not blue (v03/look/sky-light.js greyed() counts with the same numbers, so that the far land ends in it).
    if (lookSky.x > 0.0) painterly = mix(painterly, dot(painterly, vec3(.299, .587, .114)) * vec3(.985, 1.0, 1.02), 0.5 * smoothstep(0.30, 0.75, weatherCloud));
    // z: winter, a paler sky, w: how thick snow falls, the sky comes down with it.
    if (lookSky.z + lookSky.w > 0.0) painterly = mix(mix(painterly, vec3(0.835, 0.885, 0.930), 0.26 * lookSky.z * (1.0 - skyNight.x)), mix(vec3(0.775, 0.815, 0.855), vec3(0.105, 0.125, 0.180), skyNight.x), 0.42 * lookSky.w);
    color = mix(color, painterly, skyNight.z);
  }
  // Warm band at the horizon (dawn, sunset); 0.3 concentrates glow toward the sun/west azimuth.
  float band = 1.0 - smoothstep(0.0, .5, abs(direction.y));
  float glowBias = 1.0;
  if (skyNight.z > 0.01) {
    float sunAz = clamp(dot(normalize(direction.xz + vec2(1e-4)), vec2(-0.78, 0.62)), 0.0, 1.0);
    glowBias = mix(1.0, 0.48 + 0.52 * sunAz, skyNight.z);
  }
  color += skyGlow * band * band * glowBias;
  if (skyNight.x > 0.0) {
    color = mix(color, color * vec3(.42, .50, .82), skyNight.x * .76);
    // Pinpoint circular twinkling stars inside each sky cell (never solid white grid squares).
#ifdef GL_FRAGMENT_PRECISION_HIGH
    highp vec2 starUv = direction.xz / (max(direction.y, 0.0) + .55) * 95.0;
    highp vec2 cell = floor(starUv);
    highp vec2 starF = fract(starUv) - 0.5;
    highp float seed = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    highp vec2 starOff = (vec2(fract(seed * 31.7), fract(seed * 73.1)) - 0.5) * 0.52;
#else
    vec2 starUv = direction.xz / (max(direction.y, 0.0) + .55) * 60.0;
    vec2 cell = floor(starUv);
    vec2 starF = fract(starUv) - 0.5;
    float seed = fract(sin(dot(cell, vec2(1.29898, 7.8233))) * 437.585);
    vec2 starOff = (vec2(fract(seed * 17.3), fract(seed * 37.9)) - 0.5) * 0.52;
#endif
    // (w: what of the lights of the night waits until the evening is gone; low-sun.js)
    float lights = skyNight.x * (1.0 - skyNight.w);
    float starDot = 1.0 - smoothstep(0.02, 0.14, length(starF - starOff));
    float star = step(.982, seed) * starDot * smoothstep(.06, .32, direction.y) * (1.0 - weatherCloud);
    color += vec3(0.96, 0.98, 1.0) * star * lights * (.65 + .35 * sin(skyNight.y + seed * 40.0));
    float moon = dot(direction, moonDirection);
    color += vec3(.98, .95, .84) * smoothstep(.9982, .9990, moon) * lights * (1.0 - weatherCloud * .8);
    color += vec3(.30, .36, .52) * smoothstep(.93, 1.0, moon) * lights * .5;
  }
  // 0.3 subtle warm atmospheric halo around daytime sun only (moon stays serene with its
  // soft lunar halo above; descending ground shafts live in 3D world space in nature-weather.js).
  if (skyNight.z > 0.01 && direction.y > 0.0) {
    float daySunW = (1.0 - skyNight.x) * smoothstep(0.02, 0.16, sunDirection.y);
    float cosS = dot(direction, sunDirection);
    if (daySunW > 0.01 && cosS > 0.55) {
      float halo = smoothstep(0.55, 0.995, cosS);
      float weatherMod = smoothstep(0.95, 0.35, weatherCloud);
      color += vec3(1.0, 0.94, 0.78) * (halo * halo * 0.14 * daySunW * weatherMod * skyNight.z);
    }
  }
  // Match the scene's gamma-space exposure/contrast without per-pixel pow().
  color = clamp(color * imageProcessing.x, 0.0, 1.0);
  color = mix(color, color * color * (3.0 - 2.0 * color), imageProcessing.y);
  gl_FragColor = vec4(color, 1.0);
}`;

export class MovingSky {
  constructor(scene) {
    this.scene = scene;
    this.mesh = MeshBuilder.CreateSphere('painted-sky', { diameter: 2, segments: 12, sideOrientation: Mesh.BACKSIDE }, scene);
    this.mesh.infiniteDistance = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.isPickable = false;
    this.mesh.applyFog = false;
    // Draw after opaque geometry (depth rejects hidden sky), before transparent
    // corpses/effects. Alpha is always 1; the sky never overwrites scene depth.
    this.mesh.alphaIndex = -1000000;
    this.material = new ShaderMaterial('painted-sky-material', scene, { vertexSource, fragmentSource }, {
      attributes: ['position'], uniforms: ['worldViewProjection', 'uYawOffset', 'drift', 'horizon', 'imageProcessing', 'weatherCloud', 'skyNight', 'skyGlow', 'moonDirection', 'sunDirection', 'lookSky', 'lowSun'],
      samplers: ['cloudMap', 'lookTile'], needAlphaBlending: true,
    });
    this.material.disableDepthWrite = true;
    this.material.backFaceCulling = true;
    this.material.setFloat('uYawOffset', 0);
    this.material.setColor3('horizon', SKY_HORIZON);
    this.material.setFloat('weatherCloud',0);
    this.material.setVector4('skyNight',new Vector4(0,0,0,0));this.material.setVector3('skyGlow',Vector3.Zero());this.material.setVector3('moonDirection',new Vector3(0,-1,0));this.material.setVector3('sunDirection',new Vector3(0,-1,0));this.material.setArray4('lowSun',new Float32Array(LOW_SUN_COLOURS*4));
    this.drift = new Vector2();
    this.imageProcessing = new Vector2();
    this.mesh.material = this.material;
    // Pleasant fallback while the cached image loads, or if the request fails.
    this.texture = RawTexture.CreateRGBTexture(new Uint8Array([140, 179, 207]), 1, 1, scene, false, false);
    this.material.setTexture('cloudMap', this.texture);
    this.lookSky = new Vector4(0, 0, 0, 0);
    this.lookNone = RawTexture.CreateRGBTexture(new Uint8Array([128, 128, 128]), 1, 1, scene, false, false);
    this.wear(null);
    this.tick(0);
  }
  // The noise of the new look (v03/look/sky-light.js), or null when it is taken off.
  wear(tile) {
    this.lookSky.x = tile ? 1 : 0;
    this.material.setTexture('lookTile', tile ?? this.lookNone);
    this.material.setVector4('lookSky', this.lookSky);
  }

  load(manifestUrl,{signal,timeoutMs=SKY_LOAD_TIMEOUT_MS,timers,fetcher=null,createTexture=(scene,callbacks)=>new Texture(null,scene,{noMipmap:false,invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,...callbacks})}={}) {
    if (this.loadPromise) return this.loadPromise;
    const scene=this.scene,lifetime=new MapLoadLifetime({signal,timeoutMs,timers,stage:'sky'}),revision=this.loadRevision=(this.loadRevision??0)+1;
    let candidate,installed=false,released=false;
    const release=()=>{if(candidate&&!installed&&!released){released=true;releaseMapTexture(candidate,scene);}};
    const check=()=>{if(scene.isDisposed||revision!==this.loadRevision)lifetime.abort(mapLoadAbortError());lifetime.check();};
    const observer=scene.onDisposeObservable.addOnce(()=>lifetime.abort(mapLoadAbortError())),abort=()=>release();lifetime.signal.addEventListener('abort',abort,{once:true});
    this.lastLoad={status:'loading',timeoutMs};
    const pending = (async () => {
      check();
      let manifest;
      if (fetcher) {
        const response = await lifetime.run(()=>fetcher(manifestUrl, { cache: 'no-cache',signal:lifetime.signal }));check();
        if (!response.ok) throw new Error(`Sky manifest: ${response.status}`);
        manifest = await lifetime.run(()=>response.json());check();
      } else {
        manifest = await lifetime.run(()=>readMapManifest(manifestUrl, { signal: lifetime.signal, timeoutMs, timers }));check();
      }
      const texture = await lifetime.run(()=>new Promise((resolve,reject)=>{
        let settled=false;const finish=error=>{if(settled)return;settled=true;lifetime.signal.removeEventListener('abort',cancel);if(error)reject(error);else resolve(candidate);},cancel=()=>finish(lifetime.signal.reason??mapLoadAbortError());
        lifetime.signal.addEventListener('abort',cancel,{once:true});
        try{candidate=createTexture(scene,{onLoad:()=>queueMicrotask(()=>{try{check();finish();}catch(error){finish(error);}}),onError:(_,error)=>queueMicrotask(()=>finish(error??new Error('Sky texture unavailable')))});check();candidate.updateURL(new URL(manifest.texture,manifestUrl).href);check();}
        catch(error){finish(error);}
      }));check();
      texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
      texture.anisotropicFilteringLevel = 1;
      this.material.setTexture('cloudMap', texture);
      const previous=this.texture;this.texture=texture;installed=true;releaseMapTexture(previous,scene);
      this.lastLoad={status:'ready',timeoutMs};
      return true;
    })().catch(error => {
      release();this.lastLoad={status:'fallback',timeoutMs,error:String(error?.message??error).slice(0,180)};
      console.warn('Using fallback sky:', error);
      return false;
    }).finally(()=>{
      lifetime.signal.removeEventListener('abort',abort);scene.onDisposeObservable.remove(observer);lifetime.close();
      if(!installed&&this.loadPromise===pending)this.loadPromise=null;
    });
    this.loadPromise=pending;return pending;
  }

  tick(time, yawOffset = 0) {
    // Existing game clock only: no second animation loop, texture uploads, or RT.
    this.drift.set((time * .0012) % 2, (time * .0004) % 2);
    this.material.setVector2('drift', this.drift);
    if (this.lookSky.x > 0) { this.lookSky.y = (time * .0009) % 1; this.material.setVector4('lookSky', this.lookSky); }
    this.material.setFloat('uYawOffset', (Number.isFinite(yawOffset) ? yawOffset : 0) || 0);
    const config = this.scene.imageProcessingConfiguration;
    this.imageProcessing.set(config.exposure ** (1 / 2.2), config.contrast - 1);
    this.material.setVector2('imageProcessing', this.imageProcessing);
  }
}
