import {ShaderStore} from '@babylonjs/core';
import {shadowMapVertexShader} from '@babylonjs/core/Shaders/shadowMap.vertex.js';
import {shadowMapPixelShader} from '@babylonjs/core/Shaders/shadowMap.fragment.js';
import {CAVE_LABORATORY_CLIP_GLSL,activeLaboratoryClip} from './cave-laboratory-geometry.js';
import {fastSwitch} from './fast-switch.js';
import {SHADE_STEP} from './shadow-sight.js';

export const shadowFadeAttribute='villageShadowFade';
// How much of a shadow is there is shown by a pattern of sixteen points (the program below): a point is left out if the strength is less than its number, and the numbers are
// 1/32, 3/32 ... 31/32. All strengths between two of them give the same shadow to the last point. So a strength is written down as the sixteenth in the middle, and a
// shadow that comes or goes is another one sixteen times and not in every picture: nothing is packed, sent or sorted anew in between. From 31/32 on it is
// whole (and belongs to the still ones), below 1/32 there is none. 2026-12-30. Off: ?fast-fadesteps=0 (or ?fast=0).
let steps=fastSwitch('fadesteps',value=>{steps=value;});
export function setShadowSteps(value){steps=!!value;}
export const shadowStep=value=>steps&&value<.999?value>0?Math.floor(value*16+.5)/16:0:value;
// Goes up whenever a strength is written: who keeps lists by it (shadow-caster-table.js) looks at the strengths then.
export const fadeWord={count:0};
export function setShadowFade(mesh,value){const own=mesh.instancedBuffers;if(own&&own[shadowFadeAttribute]!==value){own[shadowFadeAttribute]=value;fadeWord.count++;}}
export function prepareShadowFade(mesh){
  const source=mesh.sourceMesh??mesh;
  if(source.instancedBuffers?.[shadowFadeAttribute]!==undefined)return;
  source.registerInstancedBuffer(shadowFadeAttribute,1);source.instancedBuffers[shadowFadeAttribute]=1;
  for(const instance of source.instances??[])instance.instancedBuffers[shadowFadeAttribute]=1;
}

// Depth-only ordered coverage, filtered by the existing PCF shadow map. The
// light-space pattern is fixed (no temporal noise), and the color pass stays
// opaque. No extra shadow map, draw pass, material clone or LOD is introduced.
export function installVillageShadowFade(shadows){
  const name='moonforestShadowFade';
  ShaderStore.ShadersStore[name+'VertexShader']=shadowMapVertexShader.shader
    .replace('#define CUSTOM_VERTEX_DEFINITIONS',`varying float vVillageShadowFade;
varying vec3 vVillageLaboratoryPosition;
uniform float villageShadowUniform;
#ifdef INSTANCES
attribute float villageShadowFade;
#endif`)
    .replace('{vec3 positionUpdated=position;',`{
vVillageShadowFade=villageShadowUniform;
#ifdef INSTANCES
vVillageShadowFade=villageShadowFade;
#endif
vec3 positionUpdated=position;`)
    .replace('vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);','vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);vVillageLaboratoryPosition=worldPos.xyz;');
  ShaderStore.ShadersStore[name+'PixelShader']=shadowMapPixelShader.shader
    .replace('#define CUSTOM_FRAGMENT_DEFINITIONS',`varying float vVillageShadowFade;
varying vec3 vVillageLaboratoryPosition;uniform float villageLegacyLabClip;uniform vec4 villageLaboratoryRect;
${CAVE_LABORATORY_CLIP_GLSL}
float villageBayer2(vec2 p) { return 2.0*mod(p.x+p.y,2.0)+mod(p.y,2.0); }`)
    .replace('#include<clipPlaneFragment>',`#include<clipPlaneFragment>
if(caveLaboratoryClip(vVillageLaboratoryPosition,villageLegacyLabClip,villageLaboratoryRect))discard;
if (vVillageShadowFade < 0.999) {
  vec2 p=mod(floor(gl_FragCoord.xy),4.0);
  float threshold=(4.0*villageBayer2(mod(p,2.0))+villageBayer2(floor(p/2.0))+0.5)/16.0;
  if (vVillageShadowFade < threshold) discard;
}`);
  shadows.customShaderOptions={shaderName:name,attributes:[shadowFadeAttribute],uniforms:['villageShadowUniform','villageLegacyLabClip','villageLaboratoryRect']};
  let mesh;
  const first=value=>{mesh=value;},then=effect=>{
    effect.setFloat('villageShadowUniform',mesh?.instancedBuffers?.[shadowFadeAttribute]??1);
    const laboratory=activeLaboratoryClip(mesh?.getScene(),mesh?.material),rect=laboratory?.bounds;
    effect.setFloat('villageLegacyLabClip',laboratory?1:0);effect.setFloat4('villageLaboratoryRect',rect?.minX??0,rect?.minZ??0,rect?.maxX??0,rect?.maxZ??0);
    // Read once per draw; a generator that draws rarely (the static cache)
    // must not keep the last mesh, and its map, alive until the next draw (0005).
    mesh=null;
  };
  // The same numbers (draw-lane.js has the program's values at hand): nearly always they are the ones it has.
  first[SHADE_STEP]=true;then[SHADE_STEP]=(caster,effect,values)=>{
    const own=caster.instancedBuffers,strength=own?own[shadowFadeAttribute]??1:1,rect=values.villageLaboratoryRect;
    if(caster.getScene().metadata?.caveLaboratoryGeometry?.enabled||values.villageLegacyLabClip!==0||!rect||rect[0]!==0||rect[1]!==0||rect[2]!==0||rect[3]!==0){mesh=caster;then(effect);return;}
    if(values.villageShadowUniform!==strength)effect.setFloat('villageShadowUniform',strength);
  };
  shadows.onBeforeShadowMapRenderMeshObservable.add(first);shadows.onBeforeShadowMapRenderObservable.add(then);
}

function advanceFade(value,r,active){
  if(r.root.isDisposed?.()){active.delete(r);return;}
  const target=this.desired.get(r)??0,step=this.step;
  const next=value<target?Math.min(target,value+step):Math.max(target,value-step);
  // A settled non-zero value is not stored again (the same number; storing made a heap number per record per frame).
  if(next===0&&!(this.desired.get(r)>0))active.delete(r);else if(next!==value||next===0)active.set(r,next);
}
function admitFade(target,r){if(target>0&&this.active.size<this.limit&&!this.active.has(r)&&!r.root.isDisposed?.())this.active.set(r,0);}
// Fade outgoing records to zero before reusing their slots. Even at a full
// budget, transitions cannot double the number of shadow casters.
export class ShadowFadeBudget {
  constructor(limit,duration=.7){this.limit=limit;this.duration=duration;this.active=new Map();this.desired=new Set();this.initial=true;}
  // targetOf(record) → 0..1: the strength a selected record settles at
  // (distance-proportional); omitted, every selected record goes to full.
  select(records,targetOf=null){this.desired=new Map();for(const r of records.slice(0,this.limit))this.desired.set(r,targetOf?targetOf(r):1);if(this.initial){for(const [r,target] of this.desired)this.active.set(r,target);this.initial=false;}}
  // Every frame: Map.forEach with module callbacks (for-of over [key,value] entries made an array per
  // entry, about 64 bytes x up to 72 records x 2 maps). Same order, same live-update rules.
  update(dt){
    this.step=Math.max(0,Math.min(dt,.1))/this.duration;
    this.active.forEach(advanceFade,this);
    this.desired.forEach(admitFade,this);
    return this.active;
  }
  clear(){this.active.clear();this.desired.clear();}
}
