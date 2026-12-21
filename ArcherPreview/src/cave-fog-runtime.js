import {Color4,Constants,MaterialPluginBase,Mesh,RawTexture,ShaderMaterial,SubMesh,Texture,Vector4,VertexData} from '@babylonjs/core';
import {CaveFogMemory,CaveFogOfWar,CAVE_FOG_VISIBLE,caveFogAllowsRecord,caveFogRootEnabled} from './cave-fog-of-war.js';
import {CAVE_FOG_GLSL,CAVE_FOG_COVER_FRAGMENT} from './cave-fog-cover.js';
import {MOURNING_SIZE} from './elena-spec.js';
import {caveSurface} from './witch-cave-layout.js';
import {playerDimensions} from './player-dimensions.js';
import {caveRockOccludes} from './witch-cave-sight.js';
import {bindCaveFogMaterial,caveFogFallback,readyShaderEffect} from './cave-fog-binding.js';
import {CAVE_ROCK_GLSL,bindCaveRock,buildCaveRockShell,caveRockTexture} from './cave-rock-shell.js';
import {sceneryDistanceScale as cinematicSceneryScale} from './scenery-distance-state.js';

const fogFunctions=CAVE_FOG_GLSL.replace('uniform vec4 caveFogRect;','').replace('uniform float caveFogActive;','').replace('uniform vec4 caveFogOrigin;','');
// Cover shading is exactly scene-clear coloured beyond 48m. Keep an extra
// reserve and hysteresis: this is not permission to remove a visible wall.
export const CAVE_COVER_HIDE_DISTANCE=54,CAVE_COVER_SHOW_DISTANCE=50;
export function distantCoverHidden(previous,min,max,eye,scale=1){
  if(!min||!max||!eye||!Number.isFinite(min.x)||!Number.isFinite(min.y)||!Number.isFinite(min.z)||!Number.isFinite(max.x)||!Number.isFinite(max.y)||!Number.isFinite(max.z)||!Number.isFinite(eye.x)||!Number.isFinite(eye.y)||!Number.isFinite(eye.z)||min.x>max.x||min.y>max.y||min.z>max.z)return false;
  const dx=Math.max(min.x-eye.x,0,eye.x-max.x),dy=Math.max(min.y-eye.y,0,eye.y-max.y),dz=Math.max(min.z-eye.z,0,eye.z-max.z),squared=dx*dx+dy*dy+dz*dz;
  return previous?squared>(CAVE_COVER_SHOW_DISTANCE*scale)**2:squared>=(CAVE_COVER_HIDE_DISTANCE*scale)**2;
}
class CaveFogShade extends MaterialPluginBase {
  constructor(material,runtime){super(material,'CaveFogOfWar',490,{MOONFOREST_CAVE_FOG:true,MOONFOREST_CAVE_FOG_STANDARD:material.getClassName()==='StandardMaterial',MOONFOREST_CAVE_FOG_GROUND:material===runtime.world.ground?.material},true,false);this.doNotSerialize=true;this.runtime=runtime;this.standard=material.getClassName()==='StandardMaterial';this.ground=material===runtime.world.ground?.material;this.registerForExtraEvents=true;this._enable(true);}
  getClassName(){return 'MoonforestCaveFogShade';}
  getSamplers(samplers){samplers.push('caveFogMap');if(this.ground)samplers.push('caveRockMap');}
  getUniforms(){return {ubo:[{name:'caveFogRect',size:4,type:'vec4'},{name:'caveFogActive',size:1,type:'float'},{name:'caveFogOrigin',size:4,type:'vec4'},{name:'caveFogCutout',size:1,type:'float'},{name:'caveFogEnvironment',size:1,type:'float'},...(this.ground?[{name:'caveRockToGamma',size:1,type:'float'}]:[])],fragment:'uniform vec4 caveFogOrigin;uniform vec4 caveFogRect;uniform float caveFogActive;uniform float caveFogCutout;uniform float caveFogEnvironment;'+(this.ground?'uniform float caveRockToGamma;':'')};}
  hardBindForSubMesh(buffer){const r=this.runtime,active=r&&!r.disposed&&r.fog.ready;buffer.updateFloat('caveFogActive',active?1:0);buffer.updateFloat('caveFogCutout',this._material.alpha<1?1:0);buffer.updateFloat('caveFogEnvironment',this._material.metadata?.villageToon||this._material===r?.world.floorMaterial?1:0);buffer.setTexture('caveFogMap',active?r.texture:caveFogFallback(this._material.getScene()));if(active){buffer.updateFloat4('caveFogRect',r.rect.x,r.rect.y,r.rect.z,r.rect.w);buffer.updateFloat4('caveFogOrigin',r.playerView.x,r.playerView.y,r.playerView.z,cinematicSceneryScale(r.world));}if(this.ground){const texture=r&&!r.disposed?caveRockTexture(r.world):caveFogFallback(this._material.getScene());buffer.setTexture('caveRockMap',texture);buffer.updateFloat('caveRockToGamma',texture.gammaSpace===false?1:0);}}
  getCustomCode(type){if(type!=='fragment')return null;const color=this.standard?'color':'finalColor',distanceFog=`if(caveFogActive>.5&&caveFogEnvironment>.5){float caveDistanceFog=caveDistanceHaze(vPositionW,vEyePosition.xyz);${color}.rgb=mix(${color}.rgb,vec3(.024,.028,.038),caveDistanceFog);}`;return {CUSTOM_FRAGMENT_DEFINITIONS:fogFunctions+(this.ground?CAVE_ROCK_GLSL.replace('uniform float caveRockToGamma;',''):''),CUSTOM_FRAGMENT_MAIN_BEGIN:'if(caveFogActive>.5&&caveFogCutout>.5&&caveFogHidesInk(vPositionW))discard;',CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:(this.ground?`if(caveFogActive>.5){vec2 caveGroundFog=caveFogState(vPositionW);if(caveGroundFog.x<.92){vec3 caveGroundNormal=vec3(0.,1.,0.);
#ifdef NORMAL
caveGroundNormal=normalW;
#endif
${color}.rgb=mix(caveFogSurfaceMemory(caveRockShade(vPositionW,caveGroundNormal,caveGroundFog.y)),${color}.rgb,smoothstep(.08,.92,caveGroundFog.x));}}`:`${color}.rgb=caveFogShadeSurface(${color}.rgb,vPositionW,caveFogEnvironment);`)+distanceFog};}
}

// Count cells from the same prefix sum as the visibility test. A cover patch is
// omitted only when its entire XZ footprint is currently visible.
export function fogBoundsFullyVisible(fog,min,max){
  const x0=Math.floor((min.x-fog.minX)/fog.cellSize),z0=Math.floor((min.z-fog.minZ)/fog.cellSize),x1=Math.floor((max.x-fog.minX)/fog.cellSize),z1=Math.floor((max.z-fog.minZ)/fog.cellSize);
  if(x0<0||z0<0||x1>=fog.cols||z1>=fog.rows)return false;
  const s=fog.sums,stride=fog.cols+1,count=s[(z1+1)*stride+x1+1]-s[z0*stride+x1+1]-s[(z1+1)*stride+x0]+s[z0*stride+x0];
  return count===(x1-x0+1)*(z1-z0+1);
}

export class CaveFogRuntime {
  constructor(world,{memory=world.caveFogMemory??=new CaveFogMemory(4),openVista=false,isOpaque=(x,z)=>world.terrain.destructibleWall?.covers(x,z,.2)||world.terrain.heightAt(x,z)>caveSurface(x,z).height+1.5||(world.terrain.authoredCaveCollision?world.terrain.authoredCaveCollision.sightBlocked(x,z,.2):caveRockOccludes(x,z,.2)),coverDistanceCulling=true,...options}={}){
    this.world=world;this.openVista=openVista===true;this.fog=new CaveFogOfWar({...options,isOpaque,memory,mapKey:'witch-cave'});this.rect=new Vector4(this.fog.minX,this.fog.minZ,this.fog.cols*this.fog.cellSize,this.fog.rows*this.fog.cellSize);
    this.texture=new RawTexture(this.fog.rgba,this.fog.cols,this.fog.rows,Constants.TEXTUREFORMAT_RGBA,world.scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_BYTE);
    this.texture.name='cave-player-visibility';this.texture.wrapU=this.texture.wrapV=Texture.CLAMP_ADDRESSMODE;this.texture.gammaSpace=false;
    this.plugins=new Set();this.materials=new WeakSet();this.materialDisposals=new Map();this.shaderDisposals=new Map();this.recordMeshes=new WeakSet();this.hidden=new Map();this.hiddenOverlays=new Set();this.owned=new Set();this.shadowScratch=[];this.shadowOriginal=null;this.encounters=[];this.time=0;this.disposed=false;this.patches=[];this.dynamic=[];this.inventoryDirty=true;this.materialDirty=true;this.meshCount=-1;this.materialCount=-1;
    this.stats={uploads:0,hiddenRecords:0,hiddenMeshes:0,hiddenShadowCasters:0,detailPatches:0,coverPatches:0,coverDraws:0,coverTriangles:0,distanceHiddenCoverPatches:0};
    this.coverDistanceCulling=coverDistanceCulling;this.coverDistanceEye=new Float64Array(3).fill(NaN);
    this.playerForward=new Vector4(0,0,1,0);this.playerView=new Vector4(0,0,0,0);this.bossView=new Vector4(0,0,0,0);this.distanceOrigin=new Vector4(0,0,0,1);
    world.scene.metadata={...world.scene.metadata,caveFogRuntime:this};this.previousClearColor=world.scene.clearColor;
    if(!this.openVista){
      this.clearColor=new Color4(.024,.028,.038,1);world.scene.clearColor=this.clearColor;
      this.installGround(world.ground);
      this.materialObserver=world.scene.onNewMaterialAddedObservable.add(material=>this.attach(material));
      this.removedMaterial=world.scene.onMaterialRemovedObservable.add(()=>{this.materialDirty=true;});
      this.newMesh=world.scene.onNewMeshAddedObservable.add(()=>{this.inventoryDirty=true;});
      this.removedMesh=world.scene.onMeshRemovedObservable.add(()=>{this.inventoryDirty=true;});
      this.before=world.scene.onBeforeRenderObservable.add(()=>this.beforeRender());
      this.after=world.scene.onAfterRenderObservable.add(()=>this.restore());
      for(const material of world.scene.materials)this.attach(material);
    }else{
      this.clearColor=null;this.materialObserver=null;this.removedMaterial=null;this.newMesh=null;this.removedMesh=null;this.before=null;this.after=null;
    }
    this.sceneDispose=world.scene.onDisposeObservable.addOnce(()=>this.dispose());
  }
  attach(material){
    if(this.disposed||this.openVista||this.materials.has(material)||!['PBRMaterial','StandardMaterial'].includes(material.getClassName()))return;
    this.materials.add(material);const frozen=material.isFrozen;material.unfreeze();
    const plugin=material.pluginManager?.getPlugin('CaveFogOfWar')??new CaveFogShade(material,this);plugin.runtime=this;this.plugins.add(plugin);if(frozen)material.freeze();
    // A disposed material's plugin can outlive it: a shared program keeps the
    // material's plugin manager (Effect._processCodeAfterIncludes). Let go of
    // this runtime there, or the program keeps the whole cave (0006, 2026-11-29).
    this.materialDisposals.set(material,material.onDisposeObservable.addOnce(()=>{this.plugins.delete(plugin);this.materialDisposals.delete(material);if(plugin.runtime===this)plugin.runtime=null;}));
  }
  bind(material,effect=null){
    if(this.disposed){bindCaveFogMaterial(this.world.scene,material,effect);return;}
    if(this.openVista){
      const fallback=caveFogFallback(this.world.scene);
      material.setTexture('caveFogMap',fallback);material.setFloat('caveFogActive',0);
      this.distanceOrigin.set(this.playerView.x,this.playerView.y,this.playerView.z,Math.max(2.6,cinematicSceneryScale(this.world)));
      material.setVector4('caveFogOrigin',this.distanceOrigin);material.setVector4('cavePlayerView',this.playerView);material.setVector4('caveBossView',this.bossView);
      effect=readyShaderEffect(effect);if(!effect)return;
      effect.setTexture('caveFogMap',fallback);effect.setFloat('caveFogActive',0);
      effect.setVector4('caveFogOrigin',this.distanceOrigin);effect.setVector4('cavePlayerView',this.playerView);effect.setVector4('caveBossView',this.bossView);
      return;
    }
    // Retained player/boss ShaderMaterials test their samplers BEFORE onBind.
    // Replace our mask during teardown, not on the next draw: an unready
    // disposed sampler would prevent that next draw and its repair callback.
    if(!this.shaderDisposals.has(material))this.shaderDisposals.set(material,material.onDisposeObservable?.addOnce(()=>this.shaderDisposals.delete(material)));
    const active=!this.disposed&&this.fog.ready?1:0;
    material.setTexture('caveFogMap',this.texture);material.setVector4('caveFogRect',this.rect);material.setFloat('caveFogActive',active);
    this.distanceOrigin.set(this.playerView.x,this.playerView.y,this.playerView.z,cinematicSceneryScale(this.world));
    material.setVector4('caveFogOrigin',this.distanceOrigin);material.setVector4('cavePlayerView',this.playerView);material.setVector4('caveBossView',this.bossView);
    effect=readyShaderEffect(effect);if(!effect)return;
    effect.setTexture('caveFogMap',this.texture);effect.setVector4('caveFogRect',this.rect);effect.setFloat('caveFogActive',active);
    effect.setVector4('caveFogOrigin',this.distanceOrigin);effect.setVector4('cavePlayerView',this.playerView);effect.setVector4('caveBossView',this.bossView);
  }
  allowsPoint(position){return this.openVista||!this.fog.ready||this.fog.stateAt(position.x,position.z)===CAVE_FOG_VISIBLE;}
  allowsBounds(min,max){return this.openVista||this.fog.boundsVisible(min,max);}
  update(player,time=this.time,{force=false,encounters=this.encounters}={}){
    if(this.disposed)return false;this.time=time;this.encounters=encounters??[];this.playerRoot=player?.position?player:null;
    const position=player?.position??player;if(!position)return false;
    const yaw=this.playerRoot?.rotation?.y??0;this.playerForward.set(Math.sin(yaw),0,Math.cos(yaw),0);
    if(this.openVista){
      for(const enemy of this.encounters)if(enemy.renderVisible!==false)enemy.prepareVisiblePose?.();
      this.playerView.set(position.x,(position.y??this.world.terrain.heightAt(position.x,position.z))+playerDimensions(this.playerRoot).sightFocusHeight,position.z,1);this.updateBossView();
      return false;
    }
    const changed=this.fog.update(position,time,{force});
    // Main calls update before scene.animate/contacts; beforeRender calls it
    // again for paused or asynchronous first draws. Prepare hidden idles before
    // their first body/outline/shadow pass, without waiting another frame.
    for(const enemy of this.encounters)if(enemy.renderVisible!==false&&this.allowsPoint(enemy.actor.position))enemy.prepareVisiblePose?.();
    this.playerView.set(position.x,(position.y??this.world.terrain.heightAt(position.x,position.z))+playerDimensions(this.playerRoot).sightFocusHeight,position.z,1);this.updateBossView();
    if(changed){this.texture.update(this.fog.rgba);this.stats.uploads++;this.updateRecords();this.updateGround();if(this.world.villageVisibility){this.world.villageVisibility.timer=0;this.world.villageVisibility.shadowTimer=0;}this.world.villageStreaming?.demand.invalidate();}
    return changed;
  }
  updateRecords(records=this.world.villagePrepared?.records??this.world.villageRenderRecords??[]){
    let hidden=0;
    const domainActive=this.world.elenaDomainActive===true;
    for(const record of records){record.fogVisible=caveFogAllowsRecord(this.fog,record);record.fogOwner=this;record.fogRevision=this.fog.revision;if(!record.fogVisible)hidden++;record.root.setEnabled(!domainActive&&caveFogRootEnabled(record));for(const mesh of record.meshes)this.recordMeshes.add(mesh);}
    this.stats.hiddenRecords=hidden;
  }
  updateBossView(){
    this.bossView.set(0,0,0,0);let nearest=Infinity;
    for(const enemy of this.encounters){const p=enemy.actor?.position;if(!p||!enemy.active||enemy.kind!=='elena'||!this.allowsPoint(p))continue;const distance=Math.hypot(p.x-this.playerView.x,p.z-this.playerView.z);if(distance>=nearest)continue;nearest=distance;const large=enemy.phase===2;this.bossView.set(p.x,p.y+(large?MOURNING_SIZE.sightHeight:1.05),p.z,large?MOURNING_SIZE.sightRadius:1.6);}
  }
  installGround(ground){
    if(!ground?.geometry)return;
    const material=new ShaderMaterial('cave-terrain-fog-cover',this.world.scene,{vertexSource:'precision highp float;attribute vec3 position;attribute vec3 normal;uniform mat4 worldViewProjection;uniform mat4 world;varying vec3 fogWorldPosition;varying vec3 fogWorldNormal;void main(){fogWorldPosition=(world*vec4(position,1.)).xyz;fogWorldNormal=normalize(mat3(world)*normal);gl_Position=worldViewProjection*vec4(position,1.);}',fragmentSource:CAVE_FOG_COVER_FRAGMENT},{attributes:['position','normal'],uniforms:['world','worldViewProjection','caveFogRect','caveFogActive','caveFogOrigin','caveRockToGamma'],samplers:['caveFogMap','caveRockMap']});
    material.options.uniforms.push('caveEye','caveFocus','cavePlayerView','caveBossView');material.backFaceCulling=false;material.disableDepthWrite=false;material.onBindObservable.add(()=>{const effect=material._activeEffect;this.bind(material,effect);bindCaveRock(material,this.world,effect);material.setVector3('caveEye',this.world.camera.globalPosition);material.setVector3('caveFocus',this.world.camera.target);});
    const shell=buildCaveRockShell(ground,this.world.terrain),data=new VertexData();data.positions=shell.positions;data.normals=shell.normals;data.indices=shell.indices;
    const cover=new Mesh('cave-terrain-fog-cover',this.world.scene);data.applyToMesh(cover);cover.material=material;cover.isPickable=false;cover.receiveShadows=false;cover.metadata={caveFogCover:true,caveNoShadow:true};cover.freezeWorldMatrix();cover.releaseSubMeshes();
    for(const [index,source]of ground.subMeshes.entries()){
      const range=shell.patches[index],sub=new SubMesh(0,0,cover.getTotalVertices(),range.indexStart,range.indexCount,cover);sub.updateBoundingInfo(cover.getWorldMatrix());
      const bounds=source.getBoundingInfo().boundingBox,entry={source,sub,min:bounds.minimumWorld.clone(),max:bounds.maximumWorld.clone(),detail:true,cover:false,farHidden:false,sourceCull:source.isInFrustum,sourceRender:source.render,coverCull:sub.isInFrustum,coverRender:sub.render};
      source.isInFrustum=function(...args){return entry.detail&&entry.sourceCull.apply(this,args);};source.render=function(...args){if(entry.detail)return entry.sourceRender.apply(this,args);};
      sub.isInFrustum=function(...args){return entry.cover&&!entry.farHidden&&entry.coverCull.apply(this,args);};const stats=this.stats;
      sub.render=function(...args){if(entry.cover&&!entry.farHidden){stats.coverDraws++;stats.coverTriangles+=this.indexCount/3;return entry.coverRender.apply(this,args);}};
      this.patches.push(entry);
    }
    this.ground=ground;this.cover=cover;this.coverMaterial=material;this.shellTriangles=shell.triangles;this.originalGroundTriangles=shell.originalTriangles;
  }
  replaceGround(ground,{force=false}={}){
    if(this.disposed||this.openVista||(!force&&ground===this.ground))return;
    this.restore();
    for(const p of this.patches){p.source.isInFrustum=p.sourceCull;p.source.render=p.sourceRender;}
    this.patches.length=0;this.cover?.dispose();this.coverMaterial?.dispose();
    this.ground=this.cover=this.coverMaterial=null;
    this.installGround(ground);this.updateGround();this.coverDistanceEye.fill(NaN);this.inventoryDirty=true;
  }
  updateGround(){let detail=0,cover=0;for(const p of this.patches){p.detail=this.fog.boundsVisible(p.min,p.max);p.cover=!p.detail;detail+=Number(p.detail);cover+=Number(p.cover);}this.stats.detailPatches=detail;this.stats.coverPatches=cover;}
  updateCoverDistance(){
    const camera=this.world.camera??this.world.scene.activeCamera;camera?.getViewMatrix?.();
    const renderEye=camera?.globalPosition??camera?.position,player=this.playerView,eye=player.w>0?player:renderEye,requested=this.world.caveCamera?.applied?this.world.caveCamera.savedRadius:camera?.radius;
    const nearPlayer=player.w>0&&[renderEye?.x,renderEye?.y,renderEye?.z].every(Number.isFinite)&&(renderEye.x-player.x)**2+(renderEye.y-player.y)**2+(renderEye.z-player.z)**2<=24**2;
    // A broad overview can see past the player's 24m FoW radius. Fail open for
    // that view, retaining depth/character occlusion instead of assuming black.
    const valid=this.coverDistanceCulling&&this.fog.ready&&nearPlayer&&!(Number.isFinite(requested)&&requested>24),last=this.coverDistanceEye;this.coverDistanceEligible=valid;
    if(!valid){for(const p of this.patches)p.farHidden=false;last.fill(NaN);this.stats.distanceHiddenCoverPatches=0;return;}
    const scale=cinematicSceneryScale(this.world);
    if(eye.x!==last[0]||eye.y!==last[1]||eye.z!==last[2]||this.coverDistanceScale!==scale){
      // The original detail AABB encloses every sparse cover vertex too. Its
      // nearest distance is conservative, unlike centre-distance rejection.
      for(const p of this.patches)p.farHidden=distantCoverHidden(p.farHidden,p.min,p.max,eye,scale);this.coverDistanceScale=scale;
      last[0]=eye.x;last[1]=eye.y;last[2]=eye.z;
    }
    this.stats.distanceHiddenCoverPatches=this.patches.reduce((sum,p)=>sum+Number(p.cover&&p.farHidden),0);
  }
  hideMesh(mesh){if(mesh&&!mesh.isDisposed()&&mesh.isVisible){this.hidden.set(mesh,true);mesh.isVisible=false;}if(mesh){mesh.metadata??={};mesh.metadata.caveFogVisible=false;}}
  applyOwnedMesh(mesh,visible){if(!mesh)return;this.owned.add(mesh);if(visible&&mesh.material?.getClassName()==='ShaderMaterial'&&!mesh.material.options?.samplers?.includes('caveFogMap')){mesh.computeWorldMatrix();const b=mesh.getBoundingInfo().boundingBox;visible=fogBoundsFullyVisible(this.fog,b.minimumWorld,b.maximumWorld);}mesh.metadata??={};mesh.metadata.caveFogVisible=visible;if(!visible)this.hideMesh(mesh);}
  gateOverlay(mesh){if(!mesh.renderOverlay)return;const b=mesh.getBoundingInfo().boundingBox;if(!fogBoundsFullyVisible(this.fog,b.minimumWorld,b.maximumWorld)){mesh.renderOverlay=false;this.hiddenOverlays.add(mesh);}}
  beforeRender(){
    if(this.disposed)return;this.restore();if(this.playerRoot&&!this.playerRoot.isDisposed?.())this.update(this.playerRoot,this.time);else this.updateBossView();
    const scene=this.world.scene;
    if(this.inventoryDirty||this.meshCount!==scene.meshes.length){this.meshCount=scene.meshes.length;this.inventoryDirty=false;this.updateRecords();this.dynamic=scene.meshes.filter(mesh=>mesh!==this.ground&&mesh!==this.cover&&!this.recordMeshes.has(mesh));}
    this.updateCoverDistance();this.stats.coverDraws=0;this.stats.coverTriangles=0;
    // Asynchronous model/LOD/material completions must enter the gate before
    // their first frame, including paused previews and loading-screen renders.
    if(this.materialDirty||this.materialCount!==scene.materials.length){this.materialDirty=false;this.materialCount=scene.materials.length;for(const material of scene.materials)this.attach(material);}
    const owned=this.owned;owned.clear();
    for(const enemy of this.encounters){
      const visible=this.allowsPoint(enemy.actor.position);enemy.fogVisible=visible;
      for(const mesh of enemy.asset?.meshes??[]){this.applyOwnedMesh(mesh,visible);if(visible)this.gateOverlay(mesh);}this.applyOwnedMesh(enemy.ring,visible);this.applyOwnedMesh(enemy.spell?.mesh,visible);this.applyOwnedMesh(enemy.spell?.rim,visible);this.applyOwnedMesh(enemy.contact?.mesh,visible);
    }
    for(const mesh of this.dynamic){
      if(this.recordMeshes.has(mesh)||owned.has(mesh)||!mesh.isVisible||!mesh.isEnabled()||!mesh.getTotalVertices?.()||mesh===this.playerRoot||(this.playerRoot&&mesh.isDescendantOf(this.playerRoot)))continue;
      mesh.computeWorldMatrix();const b=mesh.getBoundingInfo().boundingBox,shader=mesh.material?.getClassName()==='ShaderMaterial',supportsFog=mesh.material?.options?.samplers?.includes('caveFogMap');
      const visible=shader&&!supportsFog?fogBoundsFullyVisible(this.fog,b.minimumWorld,b.maximumWorld):this.fog.boundsVisible(b.minimumWorld,b.maximumWorld,0);mesh.metadata??={};mesh.metadata.caveFogVisible=visible;if(!visible)this.hideMesh(mesh);else this.gateOverlay(mesh);
    }
    const shadow=this.world.shadows?.getShadowMap?.(),list=shadow?.renderList;
    if(list){this.shadowScratch.length=0;for(const mesh of list)if(mesh.isVisible&&mesh.isEnabled()&&mesh.metadata?.caveFogVisible!==false)this.shadowScratch.push(mesh);this.stats.hiddenShadowCasters=list.length-this.shadowScratch.length;this.shadowOriginal=list;shadow.renderList=this.shadowScratch;}
    this.stats.hiddenMeshes=this.hidden.size;
  }
  restore(){
    for(const mesh of this.hidden.keys())if(!mesh.isDisposed())mesh.isVisible=true;this.hidden.clear();
    for(const mesh of this.hiddenOverlays)if(!mesh.isDisposed())mesh.renderOverlay=true;this.hiddenOverlays.clear();
    if(this.shadowOriginal){const map=this.world.shadows?.getShadowMap?.();if(map)map.renderList=this.shadowOriginal;this.shadowOriginal=null;}
  }
  inspect(){return {...this.fog.stats,...this.stats,revision:this.fog.revision,maskBytes:this.fog.rgba.byteLength,sharedTerrainGeometry:false,originalGroundTriangles:this.originalGroundTriangles,shellTriangles:this.shellTriangles,coverPatchLimit:this.patches.length,overlappingGroundPatches:this.patches.filter(p=>p.detail&&p.cover).length,coverDistanceCulling:this.coverDistanceCulling,coverDistanceEligible:!!this.coverDistanceEligible,coverHideDistance:CAVE_COVER_HIDE_DISTANCE,coverShowDistance:CAVE_COVER_SHOW_DISTANCE,reusedRockTexture:caveRockTexture(this.world).name};}
  dispose(){
    if(this.disposed)return;this.disposed=true;this.restore();const scene=this.world.scene;
    for(const enemy of this.encounters)enemy.fogVisible=true;
    this.encounters=[];
    scene.onNewMaterialAddedObservable.remove(this.materialObserver);scene.onMaterialRemovedObservable.remove(this.removedMaterial);scene.onNewMeshAddedObservable.remove(this.newMesh);scene.onMeshRemovedObservable.remove(this.removedMesh);scene.onBeforeRenderObservable.remove(this.before);scene.onAfterRenderObservable.remove(this.after);scene.onDisposeObservable.remove(this.sceneDispose);
    for(const p of this.patches){p.source.isInFrustum=p.sourceCull;p.source.render=p.sourceRender;}
    for(const plugin of this.plugins)if(plugin.runtime===this)plugin.runtime=null;this.plugins.clear();
    for(const [material,observer]of this.materialDisposals)material.onDisposeObservable.remove(observer);this.materialDisposals.clear();
    for(const [material,observer]of this.shaderDisposals){
      material.onDisposeObservable?.remove(observer);
      // Do not overwrite a sampler already handed to a newer map owner.
      if(!scene.isDisposed&&material._textures?.caveFogMap===this.texture)bindCaveFogMaterial(scene,material);
    }
    this.shaderDisposals.clear();
    this.cover?.dispose();this.coverMaterial?.dispose();this.texture.dispose();this.fog.dispose();
    if(scene.clearColor===this.clearColor)scene.clearColor=this.previousClearColor;
    if(scene.metadata?.caveFogRuntime===this)scene.metadata.caveFogRuntime=null;
    // Nothing of the cave stays reachable through a runtime someone still holds.
    this.dynamic=[];this.patches.length=0;this.hidden.clear();this.hiddenOverlays.clear();this.owned.clear();this.shadowScratch.length=0;this.shadowOriginal=null;this.playerRoot=null;this.ground=null;this.cover=null;this.coverMaterial=null;
  }
}
export function configureCaveFog(world){world.caveFog?.dispose();world.caveFog=null;world.caveFogMemory??=new CaveFogMemory(4);if(world.cave)world.caveFog=new CaveFogRuntime(world,{openVista:world.gameplayV03===true});return world.caveFog;}
