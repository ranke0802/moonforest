import { MaterialPluginBase, ShadowGenerator, Vector3 } from '@babylonjs/core';
import {fastSwitch} from './fast-switch.js';
import {fadeWord,installVillageShadowFade,prepareShadowFade,shadowFadeAttribute} from './village-shadow-fade.js';
import {installStaticShadowCache,releaseCachedRenderLists,staticShadowCasters} from './static-shadow-cache.js';
import {SHADOW_LOD_CAMERA,selectShadowLod} from './shadow-lod.js';
import {CasterTable,casterTableOn,MOVES,NOWHERE,STANDS,STANDS_HIDDEN} from './shadow-caster-table.js';
import {MOVERS} from './shadow-sight.js';
import {joinCarried} from './v03/one-shade.js';

// Structural Reform 1 (2027-01-02): strict static/dynamic shadow cache split.
// Drops disabled/hidden dynamic casters (e.g. hidden legacy warrior meshes) before
// shadow submission, quantizes the directional light depth axis coarsely (12m) with
// texel-aligned hysteresis on the light plane to avoid redundant full static redraws,
// and widens StillCasters absorption while preserving identical shadow visuals.
// Off: ?fast-shadowsplit=0 (or ?fast=0).
let shadowSplit=fastSwitch('shadowsplit',value=>{shadowSplit=value;});
export const shadowSplitOn=()=>shadowSplit;
export function setShadowSplit(value){shadowSplit=!!value;}

// Painted character maps are emissive to retain their authored colors. Reuse the
// existing PBR normals and shadow result instead of adding another render pass.
class PaintedModelShade extends MaterialPluginBase {
  constructor(material, lighting) {
    super(material, 'MoonforestPaintedShade', 300, {MOONFOREST_PAINTED_SHADE:true}, true, true);
    this.doNotSerialize=true;
    this.lighting = lighting;
  }
  getClassName(){return 'MoonforestPaintedModelShade';}
  getUniforms() {
    return { ubo: [{ name: 'moonforestShade', size: 4, type: 'vec4' }], fragment: 'uniform vec4 moonforestShade;' };
  }
  bindForSubMesh(buffer) {
    const { direction, high } = this.lighting;
    buffer.updateFloat4('moonforestShade', direction._x, direction._y, direction._z, high ? 1 : 0);
  }
  getCustomCode(type) {
    if (type !== 'fragment') return null;
    return { CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
      #ifndef UNLIT
      if (moonforestShade.w > 0.5) {
        float facingLight = dot(normalW, moonforestShade.xyz);
        float paintedLight = mix(0.53, 1.03, smoothstep(-0.12, 0.9, facingLight));
        // Only the key light casts shadows. aggShadow averages all enabled lights.
        float keyVisibility = numLights > 0.0 ? clamp(1.0 - numLights * (1.0 - aggShadow), 0.0, 1.0) : 1.0;
        finalEmissive *= paintedLight * mix(0.64, 1.0, keyVisibility);
      }
      #endif` };
  }
}

// Plains/village shadow passes drew every registered caster (~450K triangles a
// frame on the plains). The map covers a fixed box around the focus, so:
//  - casters wholly outside that box in the light's plane cannot touch it;
//  - outline shells only duplicate their body's silhouette;
//  - animated actors beyond ACTOR_SHADOW_RANGE cast a few texels at most.
export const ACTOR_SHADOW_RANGE=32;
// The frame guard may pull this in on a struggling phone (lighting.actorShadowRange).
const isOutlineCaster=mesh=>mesh.metadata?.moonforestOutline===true||(typeof mesh.name==='string'&&(mesh.name.endsWith('_Outline')||mesh.name.includes('_Outline ')))||(typeof mesh.material?.name==='string'&&mesh.material.name.includes('Outline'));
// Computes light orthonormal basis [kdx,kdy,kdz, fx,fy,fz, rx,ry,rz, ux,uy,uz] into a flat Float64Array,
// skipping sqrt/normalization when key.direction is unchanged.
function syncLightBasis(kd,out,fallbackRight){
  const kdx=kd._x,kdy=kd._y,kdz=kd._z;
  if(out[0]===kdx&&out[1]===kdy&&out[2]===kdz)return;
  out[0]=kdx;out[1]=kdy;out[2]=kdz;
  let fx=kdx,fy=kdy,fz=kdz;
  const flen=Math.sqrt(fx*fx+fy*fy+fz*fz);
  if(flen!==0&&flen!==1){const inv=1/flen;fx*=inv;fy*=inv;fz*=inv;}
  let rx=fz,ry=0,rz=-fx;
  const rLenSq=rx*rx+rz*rz;
  if(fallbackRight&&rLenSq<1e-8){rx=1;ry=0;rz=0;}
  else if(rLenSq!==0&&rLenSq!==1){const inv=1/Math.sqrt(rLenSq);rx*=inv;rz*=inv;}
  out[3]=fx;out[4]=fy;out[5]=fz;
  out[6]=rx;out[7]=ry;out[8]=rz;
  out[9]=fy*rz-fz*ry;out[10]=fz*rx-fx*rz;out[11]=fx*ry-fy*rx;
}
export function installShadowCasterCulling(shadows,lighting){
  const map=shadows.getShadowMap(),casters=[],statics=[],dynamics=[],lists={all:casters,statics,dynamics},basis=new Float64Array(12);basis[0]=NaN;let frame=-1;
  let partitionFrame=-1;
  const collect=()=>{
    const id=lighting.scene.getFrameId();if(id===frame)return casters;
    // The three lists are written by index and trimmed (`length=0` drops an array's storage; with push after it
    // each list was allocated again every frame: alloc-probe 2026-12-05, 1.6 KB a frame).
    // A live-only frame releases the last split lists at once. While the static cache is on, this frame's partition
    // rewrites and trims them, so they keep their storage.
    if(partitionFrame===frame&&!lighting.staticShadows?.active){statics.length=0;dynamics.length=0;}
    frame=id;let count=0;
    const list=map.renderList,length=list?list.length:0;
    if(length>0){
      const key=lighting.key;
      syncLightBasis(key.direction,basis,true);
      const rx=basis[6],ry=basis[7],rz=basis[8],ux=basis[9],uy=basis[10],uz=basis[11];
      const half=key.shadowFrustumSize*.5,focus=lighting.focus,focX=focus._x,focY=focus._y,focZ=focus._z;
      const actorRange=lighting.actorShadowRange??ACTOR_SHADOW_RANGE;
      for(let i=0;i<length;i++){
        const mesh=list[i];if(!mesh||isOutlineCaster(mesh))continue;
        if(shadowSplit&&!staticShadowCasters.has(mesh)&&(!mesh.isEnabled()||!mesh.isVisible))continue;
        const sphere=mesh.getBoundingInfo?.()?.boundingSphere;
        if(sphere){
          const center=sphere.centerWorld;
          const ox=center._x-focX,oy=center._y-focY,oz=center._z-focZ;
          const radius=sphere.radiusWorld,limit=half+radius;
          if(Math.abs(ox*rx+oy*ry+oz*rz)>limit||Math.abs(ox*ux+oy*uy+oz*uz)>limit)continue;
          if(mesh.skeleton&&(actorRange<=0||Math.sqrt(ox*ox+oy*oy+oz*oz)-radius>actorRange))continue;
        }else if(mesh.skeleton&&actorRange<=0)continue;
        casters[count++]=mesh;
      }
    }
    casters.length=count;return casters;
  };
  // The live shadow map consumes the ordered caster list directly. Only the
  // optional static cache needs readiness checks and two separate lists.
  const partition=()=>{
    collect();
    if(partitionFrame===frame)return lists;
    partitionFrame=frame;let still=0,moving=0;
    for(let i=0;i<casters.length;i++){
      const mesh=casters[i];
      if(staticShadowCasters.has(mesh)&&(mesh.instancedBuffers?.[shadowFadeAttribute]??1)>=.999&&(lighting.staticShadows?.readyFor?.(mesh)??true)){if(mesh.isEnabled()&&mesh.isVisible)statics[still++]=mesh;}
      else if(!shadowSplit||(mesh.isEnabled()&&mesh.isVisible))dynamics[moving++]=mesh;
    }
    statics.length=still;dynamics.length=moving;
    return lists;
  };
  // The same two lists for the frames in which the still ones stay where they are (0.4, 2026-12-30): one caster by the rule of the two loops above.
  const box=new Float64Array(16),ask=(mesh,outline)=>{
    if(outline)return NOWHERE;
    const sphere=mesh.getBoundingInfo?.()?.boundingSphere,actorRange=box[4];
    if(sphere){
      const center=sphere.centerWorld,ox=center._x-box[0],oy=center._y-box[1],oz=center._z-box[2],radius=sphere.radiusWorld,limit=box[3]+radius;
      if(Math.abs(ox*basis[6]+oy*basis[7]+oz*basis[8])>limit||Math.abs(ox*basis[9]+oy*basis[10]+oz*basis[11])>limit)return NOWHERE;
      if(mesh.skeleton&&(actorRange<=0||Math.sqrt(ox*ox+oy*oy+oz*oz)-radius>actorRange))return NOWHERE;
    }else if(mesh.skeleton&&actorRange<=0)return NOWHERE;
    if(staticShadowCasters.has(mesh)&&(mesh.instancedBuffers?.[shadowFadeAttribute]??1)>=.999&&(lighting.staticShadows?.readyFor?.(mesh)??true))return mesh.isEnabled()&&mesh.isVisible?STANDS:STANDS_HIDDEN;
    if(shadowSplit&&(!mesh.isEnabled()||!mesh.isVisible))return NOWHERE;
    return MOVES;
  };
  const table=new CasterTable({ask,outline:isOutlineCaster,still:mesh=>staticShadowCasters.has(mesh),fade:shadowFadeAttribute,word:fadeWord});let tableFrame=-1;
  Object.defineProperty(table.lists,'all',{enumerable:true,get:collect});
  const sorted=()=>{
    if(!lighting.gameplayV03||!casterTableOn())return partition();
    const id=lighting.scene.getFrameId();if(tableFrame===id)return table.lists;tableFrame=id;
    const key=lighting.key,focus=lighting.focus;syncLightBasis(key.direction,basis,true);
    box[0]=focus._x;box[1]=focus._y;box[2]=focus._z;box[3]=key.shadowFrustumSize*.5;box[4]=lighting.actorShadowRange??ACTOR_SHADOW_RANGE;for(let k=0;k<9;k++)box[5+k]=basis[k];
    // Other levels of detail for the shadows: other programs, everybody is asked again.
    box[14]=lighting.staticShadows?.levels??0;
    return table.sort(map.renderList,box);
  };
  lighting.shadowCasterLists=sorted;lighting.casterTable=table;
  // The moving ones, and those of the still ones who wait among them until the still map is drawn anew (static-shadow-cache.js, StillCasters).
  const live=lighting.movingCasters=[],moving=()=>{
    const {dynamics}=sorted(),waiting=lighting.staticShadows.waiting;if(!waiting?.length){live.length=0;return dynamics;}
    let n=0;for(let i=0;i<dynamics.length;i++)live[n++]=dynamics[i];for(let i=0;i<waiting.length;i++)live[n++]=waiting[i];live.length=n;return live;
  };
  map.getCustomRenderList=()=>lighting.staticShadows?.active?moving():collect();
  const {movers}=table,none=[];shadows[MOVERS]=()=>{
    if(!lighting.staticShadows?.active||!lighting.gameplayV03||!casterTableOn())return null;
    sorted();movers.more=lighting.staticShadows.waiting??none;return movers;
  };
}

export class SceneLighting {
  constructor(scene, { ambient, key, rim, shadows, touchDevice, lowShadow=false, village=false, gameplayV03=false }) {
    Object.assign(this, { scene, ambient, key, rim, shadows, touchDevice, lowShadow, village, gameplayV03 });
    this.high = true;
    this.shadowsActive=true;this.lightDistance=village?45:25;
    this.baseDirection=key.direction.clone();
    this.highDirection=new Vector3(.65,-1,-.45);
    this.canonicalDirections={base:this.baseDirection.clone(),high:this.highDirection.clone(),ambient:ambient.direction.clone(),rim:rim.direction.clone()};
    this.worldYaw=0;
    this.direction = key.direction.negate().normalize();
    this.focus = Vector3.Zero();
    this.requestedFocus=Vector3.Zero();this.shadowForward=Vector3.Zero();this.shadowRight=Vector3.Zero();this.shadowUp=Vector3.Zero();this.worldUp=Vector3.Up();
    this.followBasis=new Float64Array(12);this.followBasis[0]=NaN;
    this.followPlane=[NaN,NaN,NaN];
    this.receivers = new Set();
    this.painted = new WeakSet();
    this.registeredMaterials = new WeakSet();
    // A stable arena-sized frustum avoids per-frame bounds fitting and preserves
    // useful shadow texels when tall trees enter the cast list.
    key.position = key.direction.scale(-this.lightDistance);
    // 0.3: slightly tightened near shadow box (56 m mobile / 64 m desktop) gives
    // +14% sharper near texels and -23% shadow caster area without visible edge
    // clipping; 0.1/0.2 preserve the approved 64 m / 80 m boxes.
    this.baseShadowFrustum = village ? (gameplayV03 ? ((touchDevice || lowShadow) ? 56 : 64) : ((touchDevice || lowShadow) ? 64 : 80)) : 32;
    key.shadowFrustumSize = this.baseShadowFrustum;
    key.shadowMinZ = 1; key.shadowMaxZ = village?120:65;
    key.autoUpdateExtends = false;
    // Shadows dissolve toward the edge of the shadow box instead of ending at a
    // hard line that moves with the player (2026-11-19).
    shadows.frustumEdgeFalloff = village ? .25 : 0;
    shadows.filteringQuality = (touchDevice||lowShadow) ? ShadowGenerator.QUALITY_LOW : ShadowGenerator.QUALITY_MEDIUM;
    // Skipping alternate shadow passes halves animated shadow updates; worse,
    // a moving light
    // samples the previous map with the new projection on the skipped frame.
    // Keep one bounded map synchronized with the pose and light every frame.
    shadows.getShadowMap().refreshRate = 1;
    installShadowCasterCulling(shadows,this);
    if(village)installVillageShadowFade(shadows);
    this.staticShadows=installStaticShadowCache(this,{decorate:village?installVillageShadowFade:null});
    if(this.staticShadows)this.scene.metadata={...this.scene.metadata,staticShadows:this.staticShadows};
    this.shadowLodEnabled=false;
    if(village&&gameplayV03){
      const prevSelector=scene.customLODSelector;
      const fallback=(mesh,camera)=>{
        if(camera?.isShadowLodCamera)return selectShadowLod(mesh);
        const oneInk=mesh?.metadata?.oneInk;
        if(oneInk!==undefined&&camera){const body=oneInk.standFor(mesh,camera);if(body!==undefined)return body;}
        return prevSelector?prevSelector(mesh,camera):mesh.getLOD(camera);
      };
      fallback._moonforestShadowLodFallback=true;
      scene.customLODSelector=fallback;
      scene.onDisposeObservable.addOnce(()=>{if(scene.customLODSelector===fallback)scene.customLODSelector=prevSelector;});
      if(touchDevice||lowShadow)this.setShadowLodEnabled(true);
      // What a figure carries (sword, sheath, shield) is one body in the shadow map: looked through now and then, before the picture (v03/one-shade.js).
      const nobody=[],table=this.casterTable;this.carried=joinCarried(shadows,scene,()=>casterTableOn()?table.movers.list:nobody);
      scene.onBeforeRenderObservable.add(()=>{if(this.shadowLodEnabled&&scene.shadowsEnabled&&this.staticShadows?.active)this.carried.look();});
    }
  }
  setShadowLodEnabled(enabled){
    const next=Boolean(enabled)&&this.village===true&&this.gameplayV03===true;
    if(this.shadowLodEnabled===next)return;
    this.shadowLodEnabled=next;
    const cam=next?SHADOW_LOD_CAMERA:undefined;
    const mainMap=this.shadows?.getShadowMap?.();
    if(mainMap?._objectRenderer)mainMap._objectRenderer.cameraForLOD=cam;
    this.staticShadows?.setShadowLodCamera?.(cam);
    this.invalidateStaticShadows();
  }
  setWorldYaw(yaw){
    if(this.worldYaw===yaw)return;this.worldYaw=yaw;
    const c=Math.cos(yaw),s=Math.sin(yaw),rotate=(source,target)=>target.set(c*source.x+s*source.z,source.y,-s*source.x+c*source.z);
    rotate(this.canonicalDirections.base,this.baseDirection);rotate(this.canonicalDirections.high,this.highDirection);
    rotate(this.canonicalDirections.ambient,this.ambient.direction);rotate(this.canonicalDirections.rim,this.rim.direction);
    if(this.sunHeight){this.baseDirection.y*=this.sunHeight;this.highDirection.y*=this.sunHeight;}
    this.key.direction.copyFrom(this.quality==='high'?this.highDirection:this.baseDirection);
    this.direction.copyFrom(this.key.direction).negateInPlace().normalize();this.follow(this.requestedFocus,true);
  }
  // How high the key light stands: 1 as the maps were made for, less in winter, when the sun is low and the shades are long (v03/look/sky-light.js).
  setSunHeight(k=1){
    if((this.sunHeight??1)===k)return;this.sunHeight=k;
    this.baseDirection.y=this.canonicalDirections.base.y*k;this.highDirection.y=this.canonicalDirections.high.y*k;
    this.key.direction.copyFrom(this.quality==='high'?this.highDirection:this.baseDirection);
    this.direction.copyFrom(this.key.direction).negateInPlace().normalize();this.follow(this.requestedFocus,true);this.invalidateStaticShadows();
  }
  registerMeshes(meshes) {
    const dirty=new Set();
    for (const mesh of meshes) {
      if (!mesh.getTotalVertices?.()) continue;
      const receiver = mesh.sourceMesh || mesh;
      if(this.village)prepareShadowFade(receiver);
      receiver.receiveShadows = this.shadowsActive;
      if (!this.receivers.has(receiver)) {
        this.receivers.add(receiver);
        receiver.onDisposeObservable.addOnce(() => this.receivers.delete(receiver));
      }
      const material = receiver.material;
      if(material&&!this.registeredMaterials.has(material)){
        this.registeredMaterials.add(material);dirty.add(material);
      }
      if (material?.getClassName() !== 'PBRMaterial' || this.painted.has(material)) continue;
      const albedo = material.albedoColor, emission = material.emissiveColor;
      if (!albedo || !emission || albedo.r + albedo.g + albedo.b > .01 || emission.r + emission.g + emission.b <= 0) continue;
      const frozen = material.isFrozen;
      material.unfreeze();
      new PaintedModelShade(material, this);
      this.painted.add(material);
      if (frozen) material.freeze();
    }
    // Streaming another LOD must not invalidate every already-warm scene
    // shader, nor invalidate the incoming shader again after it was compiled.
    for(const material of dirty)material.markDirty(true);
  }
  invalidateStaticShadows(){this.staticShadows?.invalidate();}
  setAdaptiveShadowFrustum(size){
    if(!this.village)return;
    const next=Number.isFinite(size)&&size>0?Math.min(this.baseShadowFrustum,size):this.baseShadowFrustum;
    if(this.key.shadowFrustumSize===next)return;
    this.key.shadowFrustumSize=next;
    this.follow(this.requestedFocus,true);
    this.invalidateStaticShadows();
  }
  // Called once when a map is replaced (world.js replaceWorldMap), never per frame.
  // Babylon resets render-list lengths but keeps the arrays, so the live shadow
  // pass kept the casters of the left map's busiest frame in the unused tail (0007).
  releaseRenderLists(){if(this.movingCasters)this.movingCasters.length=0;releaseCachedRenderLists(this.shadows?.getShadowMap?.());this.staticShadows?.releaseLists?.();this.casterTable?.release();this.carried?.release();}
  setSceneShadows(enabled){
    if(this.scene.shadowsEnabled===enabled)return;
    this.scene.shadowsEnabled=enabled;
    if(!this.gameplayV03)return;
    // An imported receiver or its material can stay in an AssetContainer
    // while its instances draw. Babylon's scene-wide dirty pass misses it.
    for(const mesh of this.receivers){
      for(const sub of mesh.subMeshes??[])for(const draw of sub._drawWrappers??[]){
        const defines=draw?.defines;
        if(!defines?.markAsLightDirty)continue;
        // The SDK uses the light-disposal flag to reject the previous shader
        // while the replacement compiles. It can no longer sample shadows.
        // (The new ground can: v03/look/ground-cover.js. Rejected, it left the sky in its place until its program was built.)
        defines.markAsLightDirty(!enabled&&defines.SHADOWS===true&&mesh.material?.keepsShadowProgram!==true);
        defines._renderId=-1;
        draw._wasPreviouslyReady=false;
      }
    }
    this.scene.resetCachedMaterial();
  }
  refreshReceivers() {
    // Assets arrive after the first frame. Frozen receivers may have compiled
    // while the cast list was empty, so explicitly rebuild those shader defines.
    const materials=new Set([...this.receivers].map(mesh=>mesh.material).filter(Boolean));
    for(const material of materials)material.markDirty(true);
  }
  follow(position,force=false){
    const posX=position.x,posY=this.followHeight?position.y:0,posZ=position.z;
    const req=this.requestedFocus;req._x=posX;req._y=posY;req._z=posZ;req._isDirty=true;
    let x=Math.round(posX/2)*2,y=0,z=Math.round(posZ/2)*2;
    const kd=this.key.direction;
    if(this.village){
      // Quantize in the LIGHT'S plane, in whole shadow-map texels. World-space
      // 2m jumps change the sampling phase and make stationary edges shimmer.
      const basis=this.followBasis;syncLightBasis(kd,basis,false);
      const fx=basis[3],fy=basis[4],fz=basis[5],rx=basis[6],ry=basis[7],rz=basis[8],ux=basis[9],uy=basis[10],uz=basis[11];
      // A whole number of texels per step keeps edges still; with the static
      // shadow cache a ~3 m step (or ~4.5 m with hysteresis + 12 m light-axis
      // depth quantization under shadowSplit) reduces static depth redraws
      // while running or galloping without clipping the frustum edge.
      const texel=this.key.shadowFrustumSize/this.shadows.getShadowMap().getSize().width;
      const rawU=posX*rx+posY*ry+posZ*rz,rawV=posX*ux+posY*uy+posZ*uz,fd=posX*fx+posY*fy+posZ*fz;
      let u,v,d;
      if(this.staticShadows&&shadowSplit){
        const step=Math.max(1,Math.round(4.5/texel))*texel;
        const dStep=Math.max(step,Math.round(12/texel))*texel;
        const prev=this.followPlane,hyst=step*.65,dHyst=dStep*.65;
        u=force||!Number.isFinite(prev[0])||Math.abs(rawU-prev[0])>=hyst?Math.round(rawU/step)*step:prev[0];
        v=force||!Number.isFinite(prev[1])||Math.abs(rawV-prev[1])>=hyst?Math.round(rawV/step)*step:prev[1];
        d=force||!Number.isFinite(prev[2])||Math.abs(fd-prev[2])>=dHyst?Math.round(fd/dStep)*dStep:prev[2];
        prev[0]=u;prev[1]=v;prev[2]=d;
      }else{
        const step=this.staticShadows?Math.max(1,Math.round(3/texel))*texel:texel;
        u=Math.round(rawU/step)*step;v=Math.round(rawV/step)*step;
        d=this.staticShadows?Math.round(fd/step)*step:fd;
        this.followPlane[0]=u;this.followPlane[1]=v;this.followPlane[2]=d;
      }
      x=rx*u+ux*v+fx*d;y=ry*u+uy*v+fy*d;z=rz*u+uz*v+fz*d;
    }
    const focus=this.focus;
    if(!force&&focus._x===x&&focus._y===y&&focus._z===z)return;
    focus._x=x;focus._y=y;focus._z=z;focus._isDirty=true;
    const kp=this.key.position,ld=this.lightDistance;
    kp._x=x-kd._x*ld;kp._y=y-kd._y*ld;kp._z=z-kd._z*ld;kp._isDirty=true;
    // Also invalidate explicitly after a projection move (e.g. resume/quality
    // change) so a previously cached map can never use the new light matrix.
    this.shadows.getShadowMap().resetRefreshCounter();
  }
  setQuality(quality) {
    if(this.quality===quality)return;
    this.quality=quality;
    this.high = quality === 'high';
    this.shadowsActive=this.village?quality!=='battery':this.high;
    this.key.direction.copyFrom(this.high?this.highDirection:this.baseDirection);
    this.follow(this.requestedFocus,true);
    this.direction.copyFrom(this.key.direction).negateInPlace().normalize();
    this.setSceneShadows(this.shadowsActive);
    this.ambient.intensity = this.high ? .65 : 1.05;
    this.key.intensity = this.high ? 1.65 : 1.8;
    // One directional source plus sky fill in high quality: no extra light pass.
    this.rim.setEnabled(!this.high);
    for (const mesh of this.receivers) mesh.receiveShadows = this.shadowsActive;
    this.refreshReceivers();
    if (this.shadowsActive) this.shadows.getShadowMap().resetRefreshCounter();
  }
}
