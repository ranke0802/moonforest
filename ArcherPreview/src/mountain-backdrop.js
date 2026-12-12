import { Color3, Constants, Mesh, PBRMaterial, RawTexture, ShaderMaterial, Texture, VertexData } from '@babylonjs/core';
const HORIZON_MOUNTAINS_URL = new URL('./v03/art/horizon-mountains.webp', import.meta.url).href;

const TAU = Math.PI * 2;
const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, weight) => a.map((value, i) => value + (b[i] - value) * weight);
const grass = [.32, .40, .29], rock = [.53, .54, .49], distant = [.40, .51, .55];
// 0.3 loading-art inspired layered Alpine palette: deep pine-slate foothills + misty twilight-blue peaks
const alpineFoothill = [.20, .31, .31], alpinePineRock = [.34, .42, .47], alpineMist = [.55, .67, .79], alpinePeak = [.29, .41, .57], alpineCrest = [.68, .77, .86];
// Irregular peak spacing leaves valleys and avoids enclosing the clearing with
// a continuous wall. Heights/widths are authored, not regenerated on each load.
const nearPeaks = [[.12,8,.28],[.73,6,.23],[1.22,10,.31],[1.95,6,.35],[2.43,9,.26],[3.18,7,.38],[3.81,9,.28],[4.4,5,.23],[4.88,8,.36],[5.54,6,.3],[6.04,7,.21]];
const farPeaks = [[.28,17,.3],[.94,20,.39],[1.65,14,.3],[2.19,19,.33],[2.91,15,.31],[3.58,21,.42],[4.25,17,.35],[4.99,20,.45],[5.75,17,.32]];
// Continuous 360-degree layered Alpine horizon for 0.3 (inspired by Montheim loading illustration):
// unbroken overlapping foothills & soaring jagged peaks with dramatic saddles, zero isolated lone cones.
const naturalNearPeaks = [
  [.08,9.5,.38],[.52,8.0,.34],[.98,11.5,.42],[1.42,8.8,.36],[1.82,11.0,.40],[2.28,9.2,.36],[2.72,10.5,.40],
  [3.18,8.5,.38],[3.62,11.2,.42],[4.08,8.2,.36],[4.52,9.8,.38],[4.98,10.8,.42],[5.44,8.6,.36],[5.92,9.6,.38]
];
const naturalFarPeaks = [
  [.18,22,.48],[.66,26,.46],[1.14,21,.44],[1.56,28,.52],[2.04,24,.46],[2.52,27,.50],[3.02,21,.46],
  [3.48,26,.50],[3.96,23,.48],[4.44,27,.50],[4.92,22,.46],[5.38,25,.48],[5.86,23,.48]
];
export const MOUNTAIN_RIDGE_LAYOUT=Object.freeze({
  far:Object.freeze({segments:128,radii:Object.freeze([79,90,110,123,143])}),
  near:Object.freeze({segments:192,radii:Object.freeze([43,50,55,58,68,86])}),
});
// 0.3 (2026-11-20, user: the mountains read as round bulges): concave peak
// sides instead of a smoothstep dome, and ridged noise along the crest so the
// skyline breaks into shoulders and notches. Same mesh, same vertex count.
function ridged(angle, seed) {
  let sum=0, amp=1, freq=7, total=0;
  for (let k=0;k<4;k++) { sum+=amp*(1-Math.abs(Math.sin(angle*freq+seed*(k+1)*1.7))); total+=amp; amp*=.5; freq*=2.13; }
  return sum/total;
}
function naturalHeight(angle, peaks, far) {
  let height=0;
  for (const [center,top,width] of peaks) {
    const distance=Math.abs(Math.atan2(Math.sin(angle-center),Math.cos(angle-center)));
    const t=Math.max(0,1-distance/(width*1.15));
    height=Math.max(height,top*Math.pow(t,1.6));
  }
  const crest=ridged(angle,far?2.3:.7)-.62;
  return Math.max(0,height+crest*(far?7:2.6)*(.35+.65*Math.min(1,height/(far?14:6))));
}
function peakHeight(angle, peaks) {
  let height=0;
  for (const [center,top,width] of peaks) {
    const distance=Math.abs(Math.atan2(Math.sin(angle-center),Math.cos(angle-center)));
    const t=Math.max(0,1-distance/width);
    height=Math.max(height,top*t*t*(3-2*t));
  }
  return height;
}

const PANORAMA_VS = /* glsl */`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = viewProjection * (world * vec4(position, 1.0));
}
`;

const PANORAMA_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec3 uTint;
uniform vec3 uHaze;
uniform float uHazeStrength;
uniform vec3 uSunGlow;
void main() {
  vec4 tex = texture2D(uTex, vUv);
  if (tex.a < 0.015) discard;
  float footMist = smoothstep(0.30, 0.02, vUv.y);
  float crestMask = smoothstep(0.35, 0.92, vUv.y);
  vec3 col = tex.rgb * uTint + uSunGlow * crestMask * 0.36;
  col = mix(col, uHaze, clamp(uHazeStrength + footMist * 0.58, 0.0, 0.92));
  gl_FragColor = vec4(col, tex.a);
}
`;

function createPaintedHorizonBackdrop(scene) {
  const segments = 64, radius = 160, yBottom = -14, yTop = 66, repeatU = 2;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * TAU;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const u = t * repeatU;
    positions.push(x, yBottom, z, x, yTop, z);
    // Babylon Texture defaults to invertY=true, so v=0 is bottom (pine foothills) and v=1 is top (alpine peaks)
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    // Inward-facing cylinder winding
    indices.push(a, c, b, b, c, d);
  }
  const mesh = new Mesh('forest-mountain-backdrop', scene);
  const data = new VertexData();
  data.positions = positions;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh, false);

  const material = new ShaderMaterial('mountain-painted-panorama', scene,
    { vertexSource: PANORAMA_VS, fragmentSource: PANORAMA_FS },
    {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'viewProjection', 'uTint', 'uHaze', 'uHazeStrength', 'uSunGlow'],
      samplers: ['uTex'],
      needAlphaBlending: true,
    });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.setColor3('uTint', new Color3(1.0, 1.03, 1.08));
  material.setColor3('uHaze', new Color3(0.56, 0.72, 0.84));
  material.setFloat('uHazeStrength', 0.16);
  material.setColor3('uSunGlow', new Color3(0.08, 0.06, 0.03));

  const eng = scene.getEngine?.();
  const isNull = eng?.constructor?.name === 'NullEngine' || !eng?._gl;
  let tex;
  if (isNull) {
    tex = new RawTexture(new Uint8Array([92, 118, 138, 255]), 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
    tex.name = 'horizon-mountains-fallback';
    const internal = tex.getInternalTexture?.();
    if (internal) internal.isReady = true;
  } else {
    tex = new Texture(HORIZON_MOUNTAINS_URL, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    tex.name = 'horizon-mountains-webp';
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  material.setTexture('uTex', tex);

  mesh.material = material;
  mesh.alphaIndex = -500;
  mesh.applyFog = false;
  mesh.isPickable = false;
  mesh.checkCollisions = false;
  mesh.receiveShadows = false;
  mesh.freezeWorldMatrix();
  mesh.metadata = { background: true, paintedPanorama: true, triangles: indices.length / 3 };
  return mesh;
}

// Two closed, irregular ridgelines (0.2) or 360-degree hand-painted WebP Alpine panorama (0.3 natural).
export function createMountainBackdrop(scene, {natural=false}={}) {
  if (natural) return createPaintedHorizonBackdrop(scene);
  const positions = [], colors = [], indices = [];
  function triangle(a, b, c, palette, variation, far) {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const length = Math.hypot(nx, ny, nz);
    const sunlight = Math.max(0, (nx*.42+ny*.83+nz*.37)/length);
    const shade = natural ? (.66 + sunlight*.34 + variation) : (.73 + sunlight*.27 + variation);
    if (!far) palette=mix(palette,natural?alpinePineRock:rock,clamp((.94-ny/length)*1.8));
    const start = positions.length/3;
    for (const point of [a,b,c]) {
      let foot;
      if (natural) {
        if (far) {
          // Aerial perspective: misty valley haze pooling at base -> deep indigo mid -> sunlit crest
          const mistBand = clamp(1 - point[1] / 14) * .72;
          const crestLift = clamp((point[1] - 18) / 14) * .45;
          foot = mix(mix(palette, alpineMist, mistBand), alpineCrest, crestLift);
        } else {
          // Layered dark spruce foothills softening into cool valley mist near ground level
          const baseMist = clamp(1 - point[1] / 4.2) * .48;
          foot = mix(palette, alpineMist, baseMist);
        }
      } else {
        foot = far ? palette : mix(palette,[.50,.52,.39],clamp(1-point[1]/3)*.8);
      }
      const tint = new Color3(...foot.map(value => value * shade)).toLinearSpace();
      positions.push(...point); colors.push(tint.r,tint.g,tint.b,1);
    }
    indices.push(start,start+1,start+2);
  }
  function ridge(segments, far) {
    const rows = far ? [0,.23,1,.53,0] : [0,.16,.34,.78,1,0];
    const radii = MOUNTAIN_RIDGE_LAYOUT[far?'far':'near'].radii;
    const points = [], profiles = [];
    for (let i=0;i<segments;i++) {
      const angle = i/segments*TAU;
      const height = (far?(natural?7.5:4):(natural?2.8:1.5))+(natural?naturalHeight(angle,far?naturalFarPeaks:naturalNearPeaks,far):peakHeight(angle,far?farPeaks:nearPeaks));
      const cliff = clamp((Math.sin(angle*3+.6)*.6+Math.cos(angle*5-1.8)*.4-.05)*3);
      const bend = Math.sin(angle*3-.5)*3+Math.sin(angle*9)*1.6;
      profiles.push({angle,cliff});
      points.push(rows.map((fraction,row) => {
        const radius = radii[row]+bend+Math.sin(angle*13+row*1.9)*(row?2.8:0);
        const offset = row===0 || row===rows.length-1 ? -2 : 0;
        // Soft slopes between outcrops, with steeper faces only in cliff patches.
        const shelf = !far && row===3 ? fraction-(1-cliff)*.2 : fraction;
        const ridgeAngle=angle+Math.sin(angle*5+row*2)*.012*(row?1:0);
        // Natural: gullies down the faces (ridged noise per row), not one smooth hump.
        const relief=row===0||row===rows.length-1?0:natural?(ridged(angle*1.3+row*.9,row+4)-.6)*(far?3.2:1.2)*fraction:Math.sin(angle*29+row*2.3)*.35;
        return [Math.cos(ridgeAngle)*radius, height*shelf+offset+relief, Math.sin(ridgeAngle)*radius];
      }));
    }
    for (let i=0;i<segments;i++) {
      const next=(i+1)%segments, {angle,cliff}=profiles[i];
      for (let row=0;row<rows.length-1;row++) {
        let palette;
        if (far) palette=natural?mix(alpinePeak,alpineMist,row===2?.28:row===1?.45:0):mix(distant,[.49,.57,.58],row===2?.35:0);
        else {
          const stone = row===2 ? .15+cliff*.3 : row===3 ? .1+cliff*.2 : row===4 ? .3 : .08;
          palette=mix(natural?alpineFoothill:grass,natural?alpinePineRock:rock,stone);
          // A restrained cool tint separates the ridges from the playable forest.
          palette=mix(palette,natural?alpineMist:distant,natural?.18:.12);
        }
        const variation=Math.sin(angle*23+row*4)*.018;
        const a=points[i][row], b=points[next][row], c=points[i][row+1], d=points[next][row+1];
        // Alternate diagonals to avoid a visible repeating grid on the slopes.
        if ((i+row)%2) {
          triangle(a,b,d,palette,variation,far); triangle(a,d,c,palette,variation,far);
        } else {
          triangle(a,b,c,palette,variation,far); triangle(b,d,c,palette,variation,far);
        }
      }
    }
  }
  ridge(MOUNTAIN_RIDGE_LAYOUT.far.segments,true);
  ridge(MOUNTAIN_RIDGE_LAYOUT.near.segments,false);
  // Shared corner colors are averaged once at creation. This removes the
  // conspicuous per-triangle color facets without extra meshes or frame work.
  const corners=new Map();
  for(let i=0;i<positions.length;i+=3){const key=positions[i]+','+positions[i+1]+','+positions[i+2];let c=corners.get(key);if(!c){c={r:0,g:0,b:0,n:0};corners.set(key,c);}const j=i/3*4;c.r+=colors[j];c.g+=colors[j+1];c.b+=colors[j+2];c.n++;}
  for(let i=0;i<positions.length;i+=3){const c=corners.get(positions[i]+','+positions[i+1]+','+positions[i+2]),j=i/3*4;colors[j]=c.r/c.n;colors[j+1]=c.g/c.n;colors[j+2]=c.b/c.n;}
  const mesh = new Mesh('forest-mountain-backdrop',scene);
  const data = new VertexData();
  data.positions=positions;data.colors=colors;data.indices=indices;data.applyToMesh(mesh,false);
  const material = new PBRMaterial('mountain-baked-colors',scene);
  material.unlit=true;material.maxSimultaneousLights=0;material.albedoColor=Color3.White();
  material.backFaceCulling=false;material.freeze();
  mesh.material=material;mesh.applyFog=false;mesh.isPickable=false;
  mesh.checkCollisions=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();
  mesh.metadata={background:true,triangles:indices.length/3};
  return mesh;
}
