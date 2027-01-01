import {Color3,Constants,ShaderMaterial,Vector2,Vector4,VertexBuffer} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {sceneryProjection,projectedSceneryCoverage} from './village-scenery-cache.js';
import {VILLAGE_INK_MIN_COVERAGE,selectVillageOutlines,villageInkWidth} from './village-outline-policy.js';
import {prepareMapMaterials} from './map-shader-cache.js';
import {CAVE_VIEW_GLSL,CAVE_VIEW_UNIFORMS} from './witch-cave-visibility.js';
import {CAVE_FOG_GLSL} from './cave-fog-cover.js';
import {bindCaveFogMaterial} from './cave-fog-binding.js';
import {quietly} from './quiet.js';
import {CAVE_LABORATORY_CLIP_GLSL,activeLaboratoryClip} from './cave-laboratory-geometry.js';
import {lootRarity} from './loot-rarity.js';
import {readCoverage} from './tree-occlusion.js';
import {drawMergeCounts,drawMergeOn} from './v03/draw-merge-fast.js';
import {landIsNew} from './v03/look/sky-old.js';
import {singleWorldOn} from './v03/single-world-fast.js';

const vertexSource=(tinted,fragmentFog)=>`precision highp float;
attribute vec3 position;attribute vec3 normal;
uniform mat4 viewProjection;
uniform vec3 inkCamera;uniform vec2 inkFogRange;uniform vec2 inkSingle;
uniform vec3 inkColor;
#include<instancesDeclaration>
#ifdef INSTANCES
attribute vec2 villageInk;
${tinted?'attribute vec3 villageInkTint;':''}
#endif
varying float inkCoverage;varying vec3 inkWorldPosition;
${tinted?'varying vec3 inkTint;':''}
void main(void){
  #include<instancesVertex>
  vec2 ink=inkSingle;
  ${tinted?'inkTint=inkColor;':''}
  #ifdef INSTANCES
  ink=villageInk;
  ${tinted?'inkTint=villageInkTint;':''}
  #endif
  vec4 p=finalWorld*vec4(position,1.0);
  inkWorldPosition=p.xyz;
  p.xyz+=normalize(mat3(finalWorld)*normal)*ink.y;
  inkCoverage=${fragmentFog?'ink.x':'ink.x*(1.0-smoothstep(inkFogRange.x,inkFogRange.y,distance(p.xyz,inkCamera)))'};gl_Position=viewProjection*p;
}`;
const fragmentSource=(tinted,fragmentFog,cave=true)=>`precision highp float;
${tinted?'varying vec3 inkTint;':'uniform vec3 inkColor;'}varying float inkCoverage;varying vec3 inkWorldPosition;
uniform vec3 inkCamera;
${fragmentFog?'uniform vec2 inkFogRange;':''}
${cave?`uniform float inkCaveActive;uniform vec3 inkFocus;
uniform float inkLegacyLabClip;uniform vec4 inkLaboratoryRect;
${CAVE_VIEW_UNIFORMS}
${CAVE_VIEW_GLSL}
${CAVE_FOG_GLSL}
${CAVE_LABORATORY_CLIP_GLSL}`:''}
float inkBayer2(vec2 p){return 2.0*mod(p.x+p.y,2.0)+mod(p.y,2.0);}
void main(void){
  ${cave?`if(caveFogHidesInk(inkWorldPosition))discard;
  if(caveLaboratoryClip(inkWorldPosition,inkLegacyLabClip,inkLaboratoryRect))discard;
  if(inkCaveActive>.5&&caveForegroundCutaway(inkWorldPosition,inkCamera,inkFocus))discard;`:''}
  vec2 p=mod(floor(gl_FragCoord.xy),4.0);
  float threshold=(4.0*inkBayer2(mod(p,2.0))+inkBayer2(floor(p/2.0))+0.5)/16.0;
  ${fragmentFog?`
  // Match base coverage at the pixel on the unexpanded geometry.
  // Vertex fade interpolation can leave solid ink over clipped faces.
  float fogCoverage=1.0-smoothstep(inkFogRange.x,max(inkFogRange.x+1.0,inkFogRange.y),distance(inkWorldPosition,inkCamera));
  if(inkCoverage*fogCoverage<threshold)discard;`:'if(inkCoverage<threshold)discard;'}
  gl_FragColor=vec4(${tinted?'inkTint':'inkColor'},1.0);
}`;

// Only a subset of the batch that REALLY drew may receive ink. Never re-run
// frustum/LOD selection or borrow readiness from another instance of the asset.
// scratch (createOutlineBatchScratch): the draw path passes one so no list or batch object is made per
// outlined submesh per frame (alloc-probe 2026-12-05: about 4 KB a frame on the plains). The scratch batch is
// valid until the next call; release it with releaseOutlineBatch after the draw so it holds no instance.
export function outlineBatch(batch,id,selected,scratch=null){
  const source=batch.visibleInstances[id];
  if(!scratch){
    const visible=(source??[]).filter(mesh=>selected.has(mesh)&&mesh.instancedBuffers?.villageInk?.x>0);
    if(!visible.length)return null;
    return {...batch,renderSelf:{[id]:false},visibleInstances:{[id]:visible}};
  }
  // Written by index and trimmed: `length=0` drops an array's storage, so length=0 + push allocates it again every call.
  const visible=scratch.visible;let count=0;
  if(source)for(let i=0;i<source.length;i++){const mesh=source[i];if(selected.has(mesh)&&mesh.instancedBuffers?.villageInk?.x>0)visible[count++]=mesh;}
  if(!count){for(let i=0;i<visible.length;i++)visible[i]=undefined;return null;}
  visible.length=count;
  const out=Object.assign(scratch.batch,batch);
  scratch.renderSelf[id]=false;scratch.visibleInstances[id]=visible;scratch.id=id;
  out.renderSelf=scratch.renderSelf;out.visibleInstances=scratch.visibleInstances;
  return out;
}
export function createOutlineBatchScratch(){return {batch:{},renderSelf:[],visibleInstances:[],visible:[],id:-1};}
export function releaseOutlineBatch(scratch){
  for(let i=0,visible=scratch.visible;i<visible.length;i++)visible[i]=undefined;
  if(scratch.id>=0)scratch.visibleInstances[scratch.id]=undefined;scratch.id=-1;
  // The copied batch fields point at the source mesh's live lists: drop them.
  const batch=scratch.batch;for(const key in batch)batch[key]=undefined;
}

// Prepare attribute layouts before warming an owned, still-hidden container.
// Registering callbacks/records only after warmup succeeds makes cancellation
// atomic: a failed candidate leaves no dangling ink entries in the live map.
export function prepareVillageInkSource(mesh,{tinted=false}={}){
  if(!mesh.instancedBuffers?.villageInk){mesh.registerInstancedBuffer('villageInk',2);mesh.instancedBuffers.villageInk=new Vector2(0,0);}
  if(tinted&&!mesh.instancedBuffers?.villageInkTint){
    mesh.registerInstancedBuffer('villageInkTint',3);mesh.instancedBuffers.villageInkTint=new Color3(.065,.052,.044);
    // A shared source may already have ungraded instances when its first
    // graded record arrives. Keep those instances dark in the tinted batch.
    for(const instance of mesh.instances??[])instance.instancedBuffers.villageInkTint=new Color3(.065,.052,.044);
  }
}

// Attach ink to the successful base draw, using its exact geometry, LOD and
// instance batch. Independent shell meshes could survive a base/LOD change.
// No shell objects, textures, render targets or geometry copies are allocated.
export class VillageOutlines {
  constructor(world,records,stats,{minimumCoverage=VILLAGE_INK_MIN_COVERAGE,fadeCoverage=.0045}={}){
    this.minimumCoverage=minimumCoverage;this.fadeCoverage=fadeCoverage;
    this.world=world;this.stats=stats;this.sources=new Set();this.tintedSources=new WeakSet();this.baseObservers=[];this.entries=[];this.selected=new Set();this.selectedMeshes=new Set();this.next=0;this.drawing=false;this.drawn=new WeakMap();
    // A private draw wrapper must not overwrite the base PBR submesh effect.
    this.laboratoryRect=new Vector4();
    this.fogRange=new Vector2(world.scene.fogStart,world.scene.fogEnd);
    this.cave=!!world.cave;
    this.rankedScratch=[];
    const fragmentFog=world.gameplayV03&&!this.cave;
    const caveUniforms=this.cave?['inkFocus','inkCaveActive','inkLegacyLabClip','inkLaboratoryRect','cavePlayerView','caveBossView','caveFogRect','caveFogActive','caveFogOrigin']:[];
    const caveSamplers=this.cave?['caveFogMap']:[];
    this.makeMaterial=(tinted,vertexColor=false)=>{
      const material=new ShaderMaterial((tinted?'village-ink-tinted':'village-ink')+(vertexColor?'-vertex-color':''),world.scene,{vertexSource:vertexSource(tinted,fragmentFog),fragmentSource:fragmentSource(tinted,fragmentFog,this.cave)},{attributes:['position','normal','villageInk',...(tinted?['villageInkTint']:[])],uniforms:['world','viewProjection','inkColor','inkCamera','inkFogRange','inkSingle',...caveUniforms],samplers:caveSamplers},false);
      if(this.cave){material.setFloat('inkLegacyLabClip',0);material.setVector4('inkLaboratoryRect',this.laboratoryRect);material.setFloat('caveFogActive',0);}
      material.setVector2('inkSingle',new Vector2(0,0));
      material.backFaceCulling=true;material.cullBackFaces=false;material.disableDepthWrite=true;
      material.metadata={villageOutline:true,villageOutlineUsesSource:source=>this.sources.has(source)&&this.tintedSources.has(source)===tinted&&source.isVerticesDataPresent(VertexBuffer.ColorKind)===vertexColor};
      Object.assign(material.stencil,{enabled:true,func:Constants.NOTEQUAL,backFunc:Constants.NOTEQUAL,funcRef:4,funcMask:4,mask:0,opStencilDepthPass:Constants.KEEP,backOpStencilDepthPass:Constants.KEEP});
      material.setColor3('inkColor',world.gameplayV03?new Color3(.085,.072,.068):new Color3(.065,.052,.044));material.setVector2('inkFogRange',this.fogRange);
      // A streamed geometry promotion can add a variant after onBeforeRender.
      // Give it the same current uniforms even if its first draw is this frame.
      this.updateMaterial(material,true);return material;
    };
    this.material=this.makeMaterial(false);this.tintedMaterial=null;this.vertexColorMaterial=null;this.tintedVertexColorMaterial=null;
    // Babylon's ShaderMaterial caches only one defines string per material.
    // Keep otherwise identical source-color variants separate, so switching
    // between existing colored/uncolored assets never churns cached Effects.
    this.materialFor=(source,tinted=this.tintedSources.has(source))=>{
      const color=source.isVerticesDataPresent(VertexBuffer.ColorKind);
      if(tinted){this.tintedMaterial??=this.makeMaterial(true);return color?(this.tintedVertexColorMaterial??=this.makeMaterial(true,true)):this.tintedMaterial;}
      return color?(this.vertexColorMaterial??=this.makeMaterial(false,true)):this.material;
    };
    this.sourceFor=(original,tinted=false)=>{
      tinted||=this.tintedSources.has(original);
      if(tinted){this.tintedSources.add(original);this.tintedMaterial??=this.makeMaterial(true);}
      prepareVillageInkSource(original,{tinted});
      this.materialFor(original,tinted);
      if(this.sources.has(original)){for(const lod of original.getLODLevels())if(lod.mesh)this.sourceFor(lod.mesh,tinted);return;}
      this.sources.add(original);
      const observer=original.onBeforeDrawObservable.add(quietly(()=>{
        if(!this.drawing&&!world.scene._isInIntermediateRendering()&&!(this.isMonochromeSkipped()&&!this.tintedSources.has(original)))this.drawn.set(original,world.scene.getRenderId());
      }));
      this.baseObservers.push({original,observer});
      for(const lod of original.getLODLevels())if(lod.mesh)this.sourceFor(lod.mesh,tinted);
    };
    this.rubbleMeshes=new Map();this.rubbleRecords=new Map();this.rubbleMaterial=null;
    this.entryMeshes=new Set();this.addRecords(records);
    this.deferredQueue=[];this.deferredCount=0;
    this.flushRunner=groupId=>this.flushDeferred(groupId);
    // afterBase() turns away at once from every mesh whose own draw has not been heard here (this.drawn): draw-lane.js need not ask it for those.
    this.afterOwnDraw=true;world.scene._afterRenderingMeshStage.registerStep(2,this,this.afterBase);
    if(world.edition==='moonforest-0.4'){
      const meta=world.scene.metadata??={};
      (meta.beforeTransparentRunners??=[]).push(this.flushRunner);
      world.scene._afterRenderingGroupDrawStage.registerStep(1,this,this.flushRunner);
      this.afterRenderObserver=world.scene.onAfterRenderObservable.add(()=>this.clearDeferred());
    }
    this.observer=world.scene.onBeforeRenderObservable.add(()=>this.update(performance.now()));
  }
  addRecords(records){
    // Instances of the same source share one attribute/LOD preparation. Limit
    // reuse to this synchronous batch: the next addRecords call must discover
    // newly installed LODs, and a late graded record still upgrades the source.
    const preparedSources=new Map();
    for(const record of records)for(const mesh of record.meshes){
      if(this.entryMeshes.has(mesh))continue;this.entryMeshes.add(mesh);
      const tier=record.placement.lootTier??record.placement.tier;
      const source=mesh.sourceMesh??mesh,tinted=!!tier||this.tintedSources.has(source);
      if(!preparedSources.has(source)||(tinted&&!preparedSources.get(source))){this.sourceFor(source,tinted);preparedSources.set(source,tinted);}
      mesh.instancedBuffers.villageInk=new Vector2(0,0);
      if(this.tintedSources.has(source))mesh.instancedBuffers.villageInkTint=tier?Color3.FromHexString(lootRarity(tier).color):new Color3(.065,.052,.044);
      this.entries.push({record,mesh,coverage:0,tinted:Boolean(tier),inkWidth:tier?.028:villageInkWidth(record.placement.kind,this.world.gameplayV03)});
    }
    this.next=0;
  }
  isMonochromeSkipped(){return this.world.scene?.metadata?.v03Remaster?.bgOutlines===false;}
  clearMonochrome(){
    for(const entry of [...this.selected]){
      if(entry.rubbleInk||entry.tinted)continue;
      entry.mesh.instancedBuffers?.villageInk?.set(0,0);
      this.selected.delete(entry);
      this.selectedMeshes.delete(entry.mesh);
    }
    this.stats.outlineInstances=this.selected.size;
  }
  async prepare(sources=this.sources,{cancelled=()=>false,tinted=false,signal,preparation}={}){
    const skipMono=this.world?.scene?.metadata?.v03Remaster?.bgOutlines===false;
    const groups=new Map();
    for(const source of sources){
      const isTinted=tinted||this.tintedSources.has(source);
      if(skipMono&&!isTinted)continue;
      const material=this.materialFor(source,isTinted);
      if(!groups.has(material))groups.set(material,[]);groups.get(material).push(source);
    }
    const stopped=()=>this.world.scene.isDisposed||cancelled();
    for(const [material,items]of groups){if(stopped())break;await prepareMapMaterials(items,{material,cancelled:stopped,signal,preparation});}
  }
  // Fracture geometry is drawn as ordinary meshes, even when many placements share it.
  // Use the scenery selection budget and the exact base submesh that passed visibility.
  async prepareRubble(meshes,options){
    if(!this.rubbleMaterial){
      this.rubbleMaterial=this.makeMaterial(false,true);
      this.rubbleMaterial.name='village-ink-rubble';
      // The terrain readiness sweep warms hardware-instance variants only.
      this.rubbleMaterial.metadata.villageOutline=false;
    }
    await prepareMapMaterials(meshes,{...options,material:this.rubbleMaterial,instances:false});
  }
  addRubble(root,meshes,kind){
    if(!this.rubbleMaterial||this.rubbleRecords.has(root))return;
    const record={root,meshes};
    for(const mesh of meshes){
      const entry={record,mesh,coverage:0,inkWidth:villageInkWidth(kind),rubbleInk:new Vector2()};
      entry.observer=mesh.onBeforeDrawObservable.add(quietly(()=>{
        if(!this.drawing&&!this.world.scene._isInIntermediateRendering())this.drawn.set(mesh,this.world.scene.getRenderId());
      }));
      this.rubbleMeshes.set(mesh,entry);this.entries.push(entry);
    }
    record.observer=root.onDisposeObservable.addOnce(()=>this.removeRubble(record));
    this.rubbleRecords.set(root,record);this.next=0;
  }
  removeRubble(record){
    if(!this.rubbleRecords.delete(record.root))return;
    record.root.onDisposeObservable.remove(record.observer);
    for(const mesh of record.meshes){
      const entry=this.rubbleMeshes.get(mesh);
      mesh.onBeforeDrawObservable.remove(entry.observer);
      this.rubbleMeshes.delete(mesh);this.drawn.delete(mesh);this.selected.delete(entry);this.selectedMeshes.delete(mesh);
    }
    this.entries=this.entries.filter(e=>e.record!==record);this.next=0;
  }
  removeRecords(records){
    const removed=new Set(records);this.entries=this.entries.filter(entry=>{if(!removed.has(entry.record))return true;entry.mesh.instancedBuffers.villageInk.set(0,0);this.selected.delete(entry);this.selectedMeshes.delete(entry.mesh);this.entryMeshes.delete(entry.mesh);return false;});this.next=0;
  }
  afterBase(mesh,subMesh,batch){
    const scene=this.world.scene,engine=scene.getEngine();
    if(this.suspended||this.drawing||scene._isInIntermediateRendering()||this.drawn.get(mesh)!==scene.getRenderId())return;
    const rubble=this.rubbleMeshes.get(mesh);
    if(this.isMonochromeSkipped()&&!rubble&&!this.tintedSources.has(mesh))return;
    // Consume the proof for this submesh; another submesh needs its own draw.
    this.drawn.delete(mesh);
    const scratch=this.batchScratch??=createOutlineBatchScratch();
    const inkBatch=rubble?(rubble.rubbleInk.x>0&&batch.renderSelf[subMesh._id]?batch:null):outlineBatch(batch,subMesh._id,this.selectedMeshes,scratch);
    if(!inkBatch)return;
    // All village placements use hardware instances. A mirrored standalone
    // fallback is deliberately skipped instead of outlining an unrelated batch.
    if(subMesh.getMesh()._internalAbstractMeshDataInfo._actAsRegularMesh){if(!rubble)releaseOutlineBatch(scratch);return;}
    const material=rubble?this.rubbleMaterial:this.materialFor(mesh);
    if(!material?.isReady(mesh,!rubble)){if(!rubble)releaseOutlineBatch(scratch);return;}
    // Two-sided trees do not populate Babylon's cached effective winding.
    // Derive it explicitly so mirrored glTF roots also cull front faces.
    let orientation=mesh.material._getEffectiveOrientation(mesh);
    if(mesh._getWorldMatrixDeterminant()<0)orientation=orientation===Constants.MATERIAL_ClockWiseSideOrientation?Constants.MATERIAL_CounterClockWiseSideOrientation:Constants.MATERIAL_ClockWiseSideOrientation;
    if(this.world.edition==='moonforest-0.4'&&drawMergeOn()){
      const idx=this.deferredCount++;
      let slot=this.deferredQueue[idx];
      if(!slot)slot=this.deferredQueue[idx]={mesh:null,subMesh:null,material:null,batchParent:null,rubble:false,rubbleX:0,rubbleY:0,labClip:false,minX:0,minZ:0,maxX:0,maxZ:0,orientation:0,groupId:0,subId:0,instances:[],count:0};
      slot.mesh=mesh;slot.subMesh=subMesh;slot.material=material;slot.batchParent=batch.parent??null;slot.rubble=!!rubble;slot.orientation=orientation;slot.groupId=mesh.renderingGroupId;slot.subId=subMesh._id;
      if(rubble){slot.rubbleX=rubble.rubbleInk.x;slot.rubbleY=rubble.rubbleInk.y;slot.count=0;}
      else{
        const src=inkBatch.visibleInstances[subMesh._id],dst=slot.instances;
        slot.count=src.length;for(let i=0;i<src.length;i++)dst[i]=src[i];dst.length=src.length;
        releaseOutlineBatch(scratch);
      }
      if(this.cave){
        const laboratory=activeLaboratoryClip(scene,mesh.material),rect=laboratory?.bounds;
        slot.labClip=!!laboratory;slot.minX=rect?.minX??0;slot.minZ=rect?.minZ??0;slot.maxX=rect?.maxX??0;slot.maxZ=rect?.maxZ??0;
      }else slot.labClip=false;
      return;
    }
    if(rubble)material.setVector2('inkSingle',rubble.rubbleInk);
    if(this.cave){
      const laboratory=activeLaboratoryClip(scene,mesh.material),rect=laboratory?.bounds;
      material.setFloat('inkLegacyLabClip',laboratory?1:0);this.laboratoryRect.set(rect?.minX??0,rect?.minZ??0,rect?.maxX??0,rect?.maxZ??0);material.setVector4('inkLaboratoryRect',this.laboratoryRect);
    }
    const effect=material.getEffect(),depthWrite=engine.getDepthWrite(),depth=engine._depthCullingState;
    const state=this.depthState??={cull:null,cullFace:null,frontFace:null,zOffset:0,zOffsetUnits:0};
    state.cull=depth.cull;state.cullFace=depth.cullFace;state.frontFace=depth.frontFace;state.zOffset=depth.zOffset;state.zOffsetUnits=depth.zOffsetUnits;
    const stencil=engine.stencilStateComposer.stencilMaterial;
    this.drawing=true;
    try{
      scene.resetCachedMaterial();
      material._preBind(undefined,orientation);
      material.bind(mesh.getWorldMatrix(),mesh);
      if(this.cave)bindCaveFogMaterial(scene,material,material._activeEffect??effect);
      engine.setDepthWrite(false);
      if(rubble)mesh._bind(subMesh,effect,Constants.MATERIAL_TriangleFillMode,false);
      mesh._processRendering(mesh,subMesh,effect,Constants.MATERIAL_TriangleFillMode,inkBatch,!rubble);
      this.stats.outlineDraws=(this.stats.outlineDraws??0)+1;
    }finally{
      material.unbind();engine.setDepthWrite(depthWrite);
      depth.cull=state.cull;depth.cullFace=state.cullFace;depth.frontFace=state.frontFace;depth.zOffset=state.zOffset;depth.zOffsetUnits=state.zOffsetUnits;engine.stencilStateComposer.stencilMaterial=stencil;
      if(!rubble)releaseOutlineBatch(scratch);
      scene.resetCachedMaterial();this.drawing=false;
    }
  }
  clearDeferred(){
    const q=this.deferredQueue;
    for(let i=0;i<this.deferredCount;i++){const s=q[i];s.mesh=null;s.subMesh=null;s.material=null;s.batchParent=null;for(let k=0;k<s.instances.length;k++)s.instances[k]=undefined;s.instances.length=0;s.count=0;}
    this.deferredCount=0;
  }
  flushDeferred(groupId=0){
    const count=this.deferredCount;
    if(!count||this.drawing)return;
    const scene=this.world.scene,engine=scene.getEngine(),q=this.deferredQueue;
    let hasGroup=false;
    for(let i=0;i<count;i++)if(q[i].groupId===groupId&&q[i].mesh!==null){hasGroup=true;break;}
    if(!hasGroup)return;
    const scratch=this.batchScratch??=createOutlineBatchScratch();
    const depthWrite=engine.getDepthWrite(),depth=engine._depthCullingState;
    const state=this.depthState??={cull:null,cullFace:null,frontFace:null,zOffset:0,zOffsetUnits:0};
    state.cull=depth.cull;state.cullFace=depth.cullFace;state.frontFace=depth.frontFace;state.zOffset=depth.zOffset;state.zOffsetUnits=depth.zOffsetUnits;
    const stencil=engine.stencilStateComposer.stencilMaterial;
    const materials=this.flushMaterials??=[];materials.length=0;
    for(let i=0;i<count;i++){const s=q[i];if(s.groupId===groupId&&s.mesh!==null&&!materials.includes(s.material))materials.push(s.material);}
    let drawn=0,binds=0;
    this.drawing=true;
    try{
      scene.resetCachedMaterial();
      for(let m=0;m<materials.length;m++){
        const material=materials[m];let bound=false,lastOrientation=-1,effect=null;
        for(let i=0;i<count;i++){
          const s=q[i];if(s.groupId!==groupId||s.material!==material||s.mesh===null)continue;
          const {mesh,subMesh,rubble,batchParent}=s;
          s.mesh=null;s.subMesh=null;s.material=null;s.batchParent=null;
          if(mesh.isDisposed?.())continue;
          if(rubble){(this.rubbleInkScratch??=new Vector2()).set(s.rubbleX,s.rubbleY);material.setVector2('inkSingle',this.rubbleInkScratch);}
          if(this.cave){
            material.setFloat('inkLegacyLabClip',s.labClip?1:0);
            this.laboratoryRect.set(s.minX,s.minZ,s.maxX,s.maxZ);
            material.setVector4('inkLaboratoryRect',this.laboratoryRect);
          }
          if(!bound||s.orientation!==lastOrientation){
            material._preBind(undefined,s.orientation);
            lastOrientation=s.orientation;
          }
          if(!bound||rubble||this.cave){
            material.bind(mesh.getWorldMatrix(),mesh);
            effect=material._activeEffect??material.getEffect();
            if(this.cave)bindCaveFogMaterial(scene,material,effect);
            if(!bound)binds++;
            bound=true;
          }else{
            material.bindOnlyWorldMatrix(mesh.getWorldMatrix(),effect);
          }
          engine.setDepthWrite(false);
          const id=s.subId;
          scratch.renderSelf[id]=rubble;
          scratch.visibleInstances[id]=rubble?null:s.instances;
          scratch.batch.parent=batchParent;
          scratch.batch.renderSelf=scratch.renderSelf;
          scratch.batch.visibleInstances=scratch.visibleInstances;
          scratch.id=id;
          if(rubble)mesh._bind(subMesh,effect,Constants.MATERIAL_TriangleFillMode,false);
          mesh._processRendering(mesh,subMesh,effect,Constants.MATERIAL_TriangleFillMode,scratch.batch,!rubble);
          for(let k=0;k<s.instances.length;k++)s.instances[k]=undefined;
          s.instances.length=0;s.count=0;
          this.stats.outlineDraws=(this.stats.outlineDraws??0)+1;drawn++;
        }
        if(bound)material.unbind();
      }
      if(drawn>0){drawMergeCounts.villageBatches++;if(drawn>binds)drawMergeCounts.villageBindsSaved+=drawn-binds;}
    }finally{
      materials.length=0;
      engine.setDepthWrite(depthWrite);
      depth.cull=state.cull;depth.cullFace=state.cullFace;depth.frontFace=state.frontFace;depth.zOffset=state.zOffset;depth.zOffsetUnits=state.zOffsetUnits;
      engine.stencilStateComposer.stencilMaterial=stencil;
      releaseOutlineBatch(scratch);
      scene.resetCachedMaterial();
      this.drawing=false;
      let anyLeft=false;for(let i=0;i<this.deferredCount;i++)if(q[i].mesh!==null){anyLeft=true;break;}
      if(!anyLeft)this.deferredCount=0;
    }
  }
  updateMaterial(material,fogChanged){
    if(fogChanged)material.setVector2('inkFogRange',this.fogRange);
    material.setVector3('inkCamera',this.world.camera.globalPosition);
    if(this.cave){
      bindCaveFogMaterial(this.world.scene,material);
      // 0.3 uses CaveCameraGuard instead of the circular pinhole cutaway so indoor & outdoor views stay consistent.
      material.setFloat('inkCaveActive',this.world.gameplayV03?0:1);material.setVector3('inkFocus',this.world.camera.target??this.world.camera.getTarget());
    }
  }
  update(now){
    if(this.suspended||this.world.elenaDomainActive){
      if(this.world.elenaDomainActive&&this.selected.size){this.clearMonochrome();this.stats.outlineTriangles=0;}
      return;
    }
    const skipMono=this.isMonochromeSkipped();
    if(skipMono&&!this.tintedMaterial&&this.rubbleMeshes.size===0){
      if(this.selected.size){this.clearMonochrome();this.stats.outlineTriangles=0;}
      return;
    }
    const {fogStart,fogEnd}=this.world.scene;
    const fogChanged=this.fogRange.x!==fogStart||this.fogRange.y!==fogEnd;
    if(fogChanged)this.fogRange.set(fogStart,fogEnd);
    if(!skipMono)this.updateMaterial(this.material,fogChanged);
    if(this.rubbleMaterial)this.updateMaterial(this.rubbleMaterial,fogChanged);
    if(this.tintedMaterial)this.updateMaterial(this.tintedMaterial,fogChanged);
    if(!skipMono&&this.vertexColorMaterial)this.updateMaterial(this.vertexColorMaterial,fogChanged);
    if(this.tintedVertexColorMaterial)this.updateMaterial(this.tintedVertexColorMaterial,fogChanged);
    if(now>=this.next){
      this.next=now+150;const camera=this.world.camera,projection=sceneryProjection(camera),planes=projection.planes;
      const ranked=this.rankedScratch;ranked.length=0;
      const lightV03=this.world.gameplayV03===true;
      const effMinCov=lightV03&&this.minimumCoverage===VILLAGE_INK_MIN_COVERAGE
        ?(this.world.touchDevice?.011:.005)
        :this.minimumCoverage;
      const thermalHot=lightV03&&this.world.touchDevice&&(this.world.thermalProfile?.stage??0)>=2;
      const policyOpts=lightV03
        ?(this.world.touchDevice
          ?(thermalHot?{budget:22000,limit:12}:{budget:34000,limit:18})
          :{budget:110000,limit:56})
        :undefined;
      const skipUnseen=singleWorldOn()&&landIsNew(this.world);
      for(const entry of this.entries){
        if(skipMono&&!entry.rubbleInk&&!entry.tinted)continue;
        const {record,mesh}=entry;
        if(skipUnseen&&record.unseen===true&&!entry.rubbleInk&&!entry.tinted)continue;
        if(record.fogVisible===false||record.backdropReplaced===true||!record.root.isEnabled()||!mesh.isInFrustum(planes))continue;
        entry.coverage=projectedSceneryCoverage(projection,mesh.getBoundingInfo().boundingSphere);
        const minForEntry=entry.tinted?this.minimumCoverage:effMinCov;
        if(entry.coverage>minForEntry)ranked.push(entry);
      }
      const {chosen:selected,triangles}=selectVillageOutlines(ranked,this.world.touchDevice,this.selected,this.minimumCoverage,policyOpts);
      for(const entry of this.selected)if(!selected.has(entry))(entry.rubbleInk??entry.mesh.instancedBuffers.villageInk).set(0,0);
      this.selected=selected;this.stats.outlineInstances=selected.size;this.stats.outlineTriangles=triangles;
    }
    this.selectedMeshes.clear();
    for(const entry of this.selected){
      const {record,mesh}=entry;
      const coverage=readCoverage(mesh.instancedBuffers?.treeCoverage??1);
      const ink=entry.rubbleInk??mesh.instancedBuffers.villageInk;
      ink.set(record.fogVisible!==false&&record.root.isEnabled()?coverage*(this.fadeCoverage>0?Math.min(1,(entry.coverage-this.minimumCoverage)/this.fadeCoverage):1):0,entry.inkWidth);
      if(ink.x>0)this.selectedMeshes.add(mesh);
    }
  }
  dispose(){
    this.clearDeferred();
    this.world.scene.onBeforeRenderObservable.remove(this.observer);
    if(this.afterRenderObserver){this.world.scene.onAfterRenderObservable.remove(this.afterRenderObserver);this.afterRenderObserver=null;}
    const runners=this.world.scene.metadata?.beforeTransparentRunners;
    if(runners){const rIdx=runners.indexOf(this.flushRunner);if(rIdx>=0)runners.splice(rIdx,1);}
    const gStage=this.world.scene._afterRenderingGroupDrawStage,gIdx=gStage.findIndex(step=>step.component===this);if(gIdx>=0)gStage.splice(gIdx,1);
    this.batchScratch=null;
    const stage=this.world.scene._afterRenderingMeshStage,index=stage.findIndex(step=>step.component===this);if(index>=0)stage.splice(index,1);
    for(const {original,observer}of this.baseObservers)original.onBeforeDrawObservable.remove(observer);
    for(const record of this.rubbleRecords.values())this.removeRubble(record);
    this.rubbleMaterial?.dispose();
    for(const {mesh}of this.entries)mesh.instancedBuffers.villageInk.set(0,0);
    this.material.dispose();this.tintedMaterial?.dispose();this.vertexColorMaterial?.dispose();this.tintedVertexColorMaterial?.dispose();
  }
}
