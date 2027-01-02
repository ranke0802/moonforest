import {Buffer,VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Geometry} from '@babylonjs/core/Meshes/geometry.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {SubMesh} from '@babylonjs/core/Meshes/subMesh.js';
import {fastSwitch} from '../fast-switch.js';
import {drawMergeCounts,drawMergeOn} from './draw-merge-fast.js';
import {firstPersonCoverage} from '../first-person-surface.js';
import {isRuntimeOutline} from '../character-outlines.js';
import {atOnce} from './in-turn.js';
import {readerOf} from './one-shade.js';

// A figure's outline is one body in the main drawing, with UV seams welded (0.4, 2027-01-01).
//
// In the picture a figure comes in parts, one for each paint (head, body, hair/skirt). Its outline shells
// share the same skeleton, world transform and ink style, and never read UVs or tangents. Yet every part
// was drawn in its own draw call over the body's UV-split vertex buffers (1.5x to 3.8x duplicate vertices).
//
// Mirroring one-shade.js:
// 1. Compatible skinned outline shells on the same skeleton and world transform are packed into ONE
//    interleaved GPU vertex buffer (position, normal, matricesIndices, matricesWeights, optional Extra & armAt),
//    deduplicating bit-identical corners across UV seams (0.000 mm geometry change, 0 pixel difference).
// 2. When one part wears ARM_INK (armAt) and sibling parts on the same skeleton share the base outline style,
//    non-arm sibling corners receive armAt = -1.0 (where armPull() returns 0.0 identically), merging Rika's
//    3 skinned outline shells (78,760 tris) into 1 draw call as well.
// 3. Even a single-part skinned outline with >=10% UV-seam duplication (e.g. pets/villagers) gets a welded
//    interleaved vertex buffer to cut GPU vertex-shader skinning invocations with zero visual change.
// 4. Matching far/distant LOD tiers (cast-lighter.js) share the exact same deduplicated vertex buffer
//    with separate index buffers (zero extra vertex memory), picked per-frame when each part's getLOD(camera)
//    matches a pre-packed tier.
// 5. Dynamic safety: if any part hides, fades differently, swaps material/buffers, enters first-person cut,
//    flashes differently, or switches to an unmapped LOD (e.g. skirt-roll near(true)), standFor() returns
//    undefined so every part draws individually without ever mutating original meshes' visibility or getLOD.
//
// Off: ?fast-oneink=0 (or ?fast=0).
export const oneInkCounts={groups:0,mergedShells:0,drawsSaved:0,vertsBefore:0,vertsAfter:0,tiers:0};
let on=fastSwitch('oneink',value=>{on=value;},oneInkCounts);
let yieldHeroNet=fastSwitch('heronetink',value=>{yieldHeroNet=value;});
let heroNetOneInk=fastSwitch('heronetoneink',value=>{heroNetOneInk=value;});
let hybridInk=fastSwitch('hybridink',value=>{hybridInk=value;});
export const oneInkOn=()=>on;
export function setOneInk(value){on=!!value;}

const KINDS=['position','normal','matricesIndices','matricesWeights','matricesIndicesExtra','matricesWeightsExtra'];
const WIDE={5120:1,5121:1,5122:2,5123:2,5124:4,5125:4,5126:4};
const FLOAT=5126,SLICE=500,SINGLE_WELD_RATIO=.90;

const bytesOf=data=>data instanceof ArrayBuffer?new Uint8Array(data):ArrayBuffer.isView(data)?new Uint8Array(data.buffer,data.byteOffset,data.byteLength):new Uint8Array(Float32Array.from(data).buffer);
const wholeRange=mesh=>{const part=mesh.subMeshes[0];return part.indexStart===0&&part.indexCount===mesh.getTotalIndices()||mesh.geometry.getIndices!==Geometry.prototype.getIndices;};
const together=(mesh,other)=>{const a=mesh.getWorldMatrix().m,b=other.getWorldMatrix().m;for(let i=0;i<16;i++)if(a[i]!==b[i])return false;return true;};
const hitFlashOf=mesh=>{const s=mesh.parent;return s&&(s.renderOverlay||s.metadata?.elenaInlineFlash)?Math.max(0,s.overlayAlpha):0;};

function plainInk(mesh){
 if(!isRuntimeOutline(mesh)||!mesh.skeleton||!mesh.computeBonesUsingShaders)return false;
 if(!mesh.geometry||mesh.isDisposed()||mesh.isAnInstance||mesh.subMeshes?.length!==1||mesh.morphTargetManager||mesh.hasThinInstances||mesh.instances?.length||mesh.bakedVertexAnimationManager)return false;
 if(!mesh.material||!/^moonforest-character-outline/.test(mesh.material.name??''))return false;
 return wholeRange(mesh);
}

function cornersOf(geometry,words,allowUpdatablePosition=false){
 for(const kind of KINDS){
  const v=geometry.getVertexBuffer(kind);
  if(!v){if(kind.endsWith('Extra')){words.push('-');continue;}return null;}
  if((v.isUpdatable()&&!(allowUpdatablePosition&&kind==='position'))||v.getIsInstanced()||!v.getData()||!WIDE[v.type])return null;
  words.push(v.getSize());
 }
 return words;
}

function styleKeyOf(mesh){
 const meta=mesh.metadata??{},tint=meta.outlineTint,npc=meta.npcCharacterStyle;
 return [
  meta.characterStyleGroup??'',meta.characterStyleOverrideGroup??'',
  npc?`${npc.outline?1:0}:${npc.outlineWidth}`:'',
  meta.outlineWidth??'',meta.outlinePixels??'',
  tint?`${tint.r},${tint.g},${tint.b}`:'',
  meta.inkGap??'',meta.heroLineMost??'',meta.heroLineAdd??'',
  meta.weaponOutline?1:0,meta.forgeOutline?1:0,meta.saintOutline?1:0,meta.enemyFadeExterior?1:0,
 ];
}

function sameStyle(a,b){
 const ma=a.metadata??{},mb=b.metadata??{};
 if(ma.characterStyleGroup!==mb.characterStyleGroup||ma.characterStyleOverrideGroup!==mb.characterStyleOverrideGroup)return false;
 if(ma.outlineWidth!==mb.outlineWidth||ma.outlinePixels!==mb.outlinePixels||ma.inkGap!==mb.inkGap)return false;
 if(ma.heroLineMost!==mb.heroLineMost||ma.heroLineAdd!==mb.heroLineAdd)return false;
 if(!!ma.weaponOutline!==!!mb.weaponOutline||!!ma.forgeOutline!==!!mb.forgeOutline||!!ma.saintOutline!==!!mb.saintOutline||!!ma.enemyFadeExterior!==!!mb.enemyFadeExterior)return false;
 const ta=ma.outlineTint,tb=mb.outlineTint;
 if(ta!==tb&&(!ta||!tb||ta.r!==tb.r||ta.g!==tb.g||ta.b!==tb.b))return false;
 const na=ma.npcCharacterStyle,nb=mb.npcCharacterStyle;
 if(na!==nb&&(!na||!nb||na.outline!==nb.outline||na.outlineWidth!==nb.outlineWidth))return false;
 return true;
}

function groupKeyOf(mesh){
 if(!plainInk(mesh))return null;
 const {geometry,skeleton,material}=mesh;
 const arm=geometry.getVertexBuffer('armAt');
 if(arm&&(arm.isUpdatable()||arm.getIsInstanced()||!arm.getData()||arm.type!==FLOAT||arm.getSize()!==1))return null;
 // Incompatible custom inkMore variants (other than ARM_INK) stay separate via material uniqueId.
 const moreKey=mesh.parent?.metadata?.inkMore?.key??null;
 const matKey=moreKey===null||moreKey==='arm'?material.name:`${material.name}#${material.uniqueId}`;
 const mouthRest=typeof mesh.metadata?.mouthRest==='function'?mesh.metadata.mouthRest:null;
 const allowUpPos=drawMergeOn()&&mouthRest!==null&&mouthRest()===true;
 return cornersOf(geometry,[
  skeleton.uniqueId,mesh.numBoneInfluencers>4,matKey,
  material.backFaceCulling,material.cullBackFaces,material.zOffset,material.zOffsetUnits,
  material.stencil?.enabled?material.stencil.mask:-1,
  material.sideOrientation??mesh.sideOrientation,mesh.sideOrientation,
  mesh.renderingGroupId,mesh.alphaIndex,
  ...styleKeyOf(mesh),
  ...mesh.computeWorldMatrix(true).m,
 ],allowUpPos)?.join()??null;
}

function partOf(mesh){
 const {geometry,material}=mesh;
 const arm=geometry.getVertexBuffer('armAt')??null;
 return {
  mesh,source:mesh.parent??null,skeleton:mesh.skeleton,bones:mesh.numBoneInfluencers,
  geometry,material,indices:geometry.getIndices(),
  buffers:KINDS.map(k=>geometry._vertexBuffers[k]),
  armBuffer:arm,armOver:mesh.metadata?.armOver??null,
  mouthRest:typeof mesh.metadata?.mouthRest==='function'?mesh.metadata.mouthRest:null,
 };
}

function sameCorners(own){
 const {mesh,geometry,buffers}=own;
 if(mesh.geometry!==geometry||geometry.getIndices()!==own.indices)return false;
 for(let k=0;k<buffers.length;k++)if(geometry._vertexBuffers[KINDS[k]]!==buffers[k])return false;
 if((geometry._vertexBuffers.armAt??null)!==own.armBuffer)return false;
 return true;
}

// Discover distinct distance tiers present across the parts' LOD levels (e.g. LOD0, far 7m, distant 26m)
// and any hero-net subMesh index range tiers attached to the parts (Speed 7, ?fast-heronetoneink=0).
function discoverTiers(parts){
 const hnOk=heroNetOneInk&&parts.every(p=>p.mesh.metadata?.heroNetInk?.starts?.length>1);
 const hnLen=hnOk?parts[0].mesh.metadata.heroNetInk.starts.length:0;
 const useHn=hnOk&&parts.every(p=>p.mesh.metadata.heroNetInk.starts.length===hnLen);
 const lod0Ranges=useHn?parts.map(p=>({start:0,count:p.indices.length,all:p.mesh.metadata.heroNetInk.all})):null;
 const tiers=[{tag:'lod0',lods:parts.map(p=>p.mesh),ranges:lod0Ranges}];
 if(useHn){
  const seenR=new Set([lod0Ranges.map(r=>`${r.start}:${r.count}`).join(',')]);
  for(let lvl=1;lvl<hnLen;lvl++){
   const ranges=parts.map(p=>{const h=p.mesh.metadata.heroNetInk;return {start:h.starts[lvl],count:h.counts[lvl],all:h.all};});
   if(ranges.some(r=>!(r.count>0)||r.start+r.count>r.all.length))continue;
   const sig=ranges.map(r=>`${r.start}:${r.count}`).join(',');
   if(seenR.has(sig))continue;
   seenR.add(sig);
   tiers.push({tag:`hn${lvl}`,lods:parts.map(p=>p.mesh),ranges});
  }
 }
 const distances=new Set();
 for(const {mesh} of parts){
  for(const level of mesh._internalMeshDataInfo?._LODLevels??[]){
   if(level&&level.mesh&&Number.isFinite(level.distanceOrScreenCoverage)&&level.distanceOrScreenCoverage<1e8)distances.add(level.distanceOrScreenCoverage);
  }
 }
 if(!distances.size)return tiers;
 const sorted=[...distances].sort((a,b)=>a-b);
 const seen=new Set([tiers[0].lods.map(m=>m.uniqueId).join(',')]);
 for(const d of sorted){
  const lods=parts.map(({mesh})=>{
   let chosen=mesh,bestDist=-1;
   for(const level of mesh._internalMeshDataInfo?._LODLevels??[]){
    if(!level||level.distanceOrScreenCoverage>d+1e-4||level.distanceOrScreenCoverage<=bestDist)continue;
    if(level.mesh&&!level.mesh.isDisposed()){bestDist=level.distanceOrScreenCoverage;chosen=level.mesh;}
   }
   return chosen;
  });
  // Verify every LOD mesh shares the base mesh's vertex buffers (cast-lighter.js lighterMesh contract).
  let valid=true;
  for(let i=0;i<parts.length;i++){
   if(lods[i]===parts[i].mesh)continue;
   const a=lods[i].geometry,b=parts[i].geometry;
   if(!a||!b||!a.getIndices()?.length||a.getVertexBuffer('position')?.getBuffer()!==b.getVertexBuffer('position')?.getBuffer()){valid=false;break;}
  }
  if(!valid)continue;
  const sig=lods.map(m=>m.uniqueId).join(',');
  if(seen.has(sig))continue;
  seen.add(sig);
  tiers.push({tag:`lod${d}`,lods,ranges:null});
  if(useHn&&hybridInk){
   const hasBase=lods.some((m,i)=>m===parts[i].mesh);
   if(hasBase){
    const seenH=new Set();
    for(let lvl=1;lvl<hnLen;lvl++){
     const ranges=parts.map((p,i)=>{
      if(lods[i]!==p.mesh)return null;
      const h=p.mesh.metadata.heroNetInk;return {start:h.starts[lvl],count:h.counts[lvl],all:h.all};
     });
     if(ranges.some(r=>r&&(!(r.count>0)||r.start+r.count>r.all.length)))continue;
     const hsig=ranges.map(r=>r?`${r.start}:${r.count}`:'lod').join(',');
     if(seenH.has(hsig))continue;
     seenH.add(hsig);
     tiers.push({tag:`lod${d}-hn${lvl}`,lods,ranges});
    }
   }
  }
 }
 return tiers;
}

/**
 * Packs compatible skinned outline parts and all their matching LOD tiers into ONE interleaved
 * deduplicated vertex buffer + per-tier index lists. Yields every SLICE corners so frames stay smooth.
 */
export function* packingInk(parts,{hasArm=false}={}){
 const tiers=discoverTiers(parts);
 const layout=[],bones=Math.max(...parts.map(({mesh})=>mesh.numBoneInfluencers));
 let stride=0;
 for(const kind of KINDS){
  const all=parts.map(({mesh})=>mesh.geometry.getVertexBuffer(kind)),v=all[0];
  if(!v)continue;
  const alike=all.every(one=>one.type===v.type&&one.normalized===v.normalized),type=alike?v.type:FLOAT,size=v.getSize()*WIDE[type];
  layout.push({kind,at:stride,size,type,normalized:alike&&v.normalized,count:v.getSize(),alike});
  stride+=size+3&~3;
 }
 const readCount=layout.length,armAtOffset=stride;
 if(hasArm){layout.push({kind:'armAt',at:stride,size:4,type:FLOAT,normalized:false,count:1,alike:true});stride+=4;}

 let maxVerts=0;
 for(const {mesh} of parts)maxVerts+=mesh.getTotalVertices();
 if(maxVerts<=0)return null;

 const bytes=new Uint8Array(maxVerts*stride),numbers=new DataView(bytes.buffer),words=new Uint32Array(bytes.buffer),wide=stride/4;
 let room=16;while(room<maxVerts*2)room*=2;
 const table=new Int32Array(room).fill(-1);
 let corners=0;
 const settle=own=>{
  const from=own*wide;let h=2166136261;
  for(let k=0;k<wide;k++){h=Math.imul(h^words[from+k],16777619);h^=h>>>13;}
  for(let at=(h>>>0)&room-1;;at=at+1&room-1){
   const other=table[at];
   if(other<0){table[at]=own;corners++;return own;}
   const start=other*wide;let k=0;while(k<wide&&words[start+k]===words[from+k])k++;
   if(k===wide){words.fill(0,from,from+wide);return other;}
  }
 };

 // Per-part source readers & vertex remap tables (reused across all LOD tiers!).
 const places=parts.map(({mesh})=>new Int32Array(mesh.getTotalVertices()).fill(-1));
 const sources=parts.map(({mesh})=>({
  from:layout.slice(0,readCount).map(({kind,alike})=>{
   const v=mesh.geometry.getVertexBuffer(kind);
   return {bytes:bytesOf(v.getData()),at:v.byteOffset,stride:v.byteStride,read:alike?null:readerOf(v)};
  }),
  arm:hasArm?(()=>{const v=mesh.geometry.getVertexBuffer('armAt');return v?{bytes:bytesOf(v.getData()),at:v.byteOffset,stride:v.byteStride}:null;})():null,
  few:mesh.numBoneInfluencers,
  weight:mesh.numBoneInfluencers<bones?readerOf(mesh.geometry.getVertexBuffer(mesh.numBoneInfluencers<4?'matricesWeights':'matricesWeightsExtra')):null,
 }));

 let rest=SLICE;
 const packedTiers=[];
 for(const tier of tiers){
  let totalIdx=0;
  const idxLists=[];
  for(let p=0;p<parts.length;p++){
   const lodMesh=tier.lods[p];
   if(!parts[p].mesh.geometry||!lodMesh.geometry||lodMesh.isDisposed())return null;
   const rng=tier.ranges?.[p]??null;
   const list=rng?rng.all.subarray(rng.start,rng.start+rng.count):lodMesh.geometry.getIndices();
   if(!list?.length)return null;
   idxLists.push(list);totalIdx+=list.length;
  }
  const triangles=new Uint32Array(totalIdx);let n=0;
  for(let p=0;p<parts.length;p++){
   const list=idxLists[p],place=places[p],src=sources[p];
   for(let i=0;i<list.length;i++){
    const old=list[i];let own=place[old];
    if(own<0){
     own=corners;
     if(src.weight!==null)for(let k=src.few;k<bones;k++)if(src.weight(old,k&3)!==0)return null;
     for(let k=0;k<readCount;k++){
      const {at,size,count}=layout[k],s=src.from[k],b=own*stride+at;
      if(s.read!==null){for(let j=0;j<count;j++)numbers.setFloat32(b+4*j,s.read(old,j),true);continue;}
      const a=s.at+old*s.stride;for(let j=0;j<size;j++)bytes[b+j]=s.bytes[a+j];
     }
     if(hasArm){
      const b=own*stride+armAtOffset;
      if(src.arm!==null){const a=src.arm.at+old*src.arm.stride;for(let j=0;j<4;j++)bytes[b+j]=src.arm.bytes[a+j];}
      else numbers.setFloat32(b,-1,true);
     }
     own=place[old]=settle(own);
     if(--rest<0){rest=SLICE;yield;}
    }
    triangles[n++]=own;
   }
  }
  packedTiers.push({tag:tier.tag,expectedLods:tier.lods,expectedRanges:tier.ranges?tier.ranges.map(r=>r?{start:r.start,count:r.count}:null):null,triangles});
 }

 const use16=corners<65536;
 return {
  bytes:bytes.slice(0,corners*stride),stride,layout,corners,bones,vertsBefore:maxVerts,
  tiers:packedTiers.map(t=>({...t,triangles:use16?Uint16Array.from(t.triangles):t.triangles})),
 };
}

class OneInk{
 constructor(parts,packed,primaryMaterial,armOver,scene){
  this.parts=parts;this.scene=scene;this.gone=false;this.asked=-1;this.camera=null;this.activeTier=null;this.first=null;
  this.hasMouthRest=parts.some(p=>p.mouthRest!==null);
  this.hasRangeTiers=packed.tiers.some(t=>t.expectedRanges!==null);
  this.chosenLods=new Array(parts.length);
  this.chosenStarts=new Int32Array(parts.length);
  this.chosenCounts=new Int32Array(parts.length);
  this.vertsBefore=packed.vertsBefore;this.vertsAfter=packed.corners;
  const engine=scene.getEngine(),source=parts[0].mesh;
  // One shared GPU vertex buffer across all LOD tiers of this figure's outline.
  this.sharedBuffer=new Buffer(engine,packed.bytes,false,packed.stride,false,false,true);
  this.tiers=packed.tiers.map(t=>{
   const name=`${source.name} / one ink (${t.tag})`;
   const geometry=new Geometry(name+' / corners',scene);
   packed.layout.forEach((row,i)=>geometry.setVerticesBuffer(new VertexBuffer(engine,this.sharedBuffer,row.kind,false,false,packed.stride,false,row.at,row.count,row.type,row.normalized,true,1,i===0),packed.corners));
   geometry.setIndices(t.triangles,packed.corners);
   const mesh=new Mesh(name,scene);
   geometry.applyToMesh(mesh);
   mesh.material=primaryMaterial;
   mesh.skeleton=source.skeleton;
   mesh.numBoneInfluencers=packed.bones;
   mesh.computeBonesUsingShaders=true;
   mesh.updatePoseMatrix(source.getPoseMatrix());
   mesh.renderingGroupId=source.renderingGroupId;
   mesh.alphaIndex=source.alphaIndex;
   mesh.sideOrientation=source.sideOrientation;
   mesh.isPickable=false;mesh.checkCollisions=false;mesh.receiveShadows=false;
   mesh.renderOutline=false;mesh.renderOverlay=false;
   mesh.metadata={...source.metadata,...(armOver?{armOver}:{}),oneInkMesh:true};
   delete mesh.metadata.oneInk;
   mesh.releaseSubMeshes();
   new SubMesh(0,0,packed.corners,0,t.triangles.length,mesh);
   // From its master it inherits its world matrix and isBlocked === true (never drawn on its own).
   mesh._masterMesh=source;
   return {expectedLods:t.expectedLods,expectedRanges:t.expectedRanges??null,mesh};
  });
  for(const part of parts)(part.mesh.metadata??={}).oneInk=this;
  oneInkCounts.groups++;
  oneInkCounts.mergedShells+=parts.length;
  oneInkCounts.drawsSaved+=Math.max(0,parts.length-1);
  oneInkCounts.vertsBefore+=this.vertsBefore;
  oneInkCounts.vertsAfter+=this.vertsAfter;
  oneInkCounts.tiers+=this.tiers.length;
  if(this.hasMouthRest)drawMergeCounts.rikaHeadMerged++;
 }

 holds(mesh){const {parts}=this;for(let i=0;i<parts.length;i++)if(parts[i].mesh===mesh)return true;return false;}

 chooseTier(camera){
  if(this.gone||!on||!camera||camera.isShadowLodCamera)return null;
  if(this.hasMouthRest&&!drawMergeOn())return null;
  const {parts,tiers}=this,ref=parts[0].mesh;
  if(ref.isDisposed()||!ref.isEnabled()||!ref.isVisible||!(ref.visibility>0))return null;
  const refVis=ref.visibility,refGroup=ref.renderingGroupId,refAlpha=ref.alphaIndex,refLayer=ref.layerMask,refFlash=hitFlashOf(ref);
  const chosenLods=this.chosenLods,chosenStarts=this.chosenStarts,chosenCounts=this.chosenCounts;
  const allowRanges=this.hasRangeTiers&&heroNetOneInk;
  for(let i=0;i<parts.length;i++){
   const own=parts[i],{mesh}=own;
   if(own.mouthRest&&!own.mouthRest())return null;
   if(mesh.isDisposed()||!mesh.isEnabled()||!mesh.isVisible||mesh.visibility!==refVis||mesh.renderingGroupId!==refGroup||mesh.alphaIndex!==refAlpha||mesh.layerMask!==refLayer)return null;
   const sm=mesh.subMeshes?.[0];
   chosenStarts[i]=sm?sm.indexStart:0;chosenCounts[i]=sm?sm.indexCount:own.indices.length;
   if(yieldHeroNet&&!allowRanges&&sm&&(sm.indexStart!==0||sm.indexCount!==own.indices.length))return null;
   if(mesh.skeleton!==own.skeleton||mesh.numBoneInfluencers!==own.bones||mesh.material!==own.material||!mesh.computeBonesUsingShaders||mesh.morphTargetManager||!sameCorners(own))return null;
   if(i!==0&&(!together(mesh,ref)||hitFlashOf(mesh)!==refFlash||!sameStyle(mesh,ref)))return null;
   if(firstPersonCoverage(mesh)>0)return null;
   const lod=mesh.getLOD(camera);
   if(!lod)return null;
   chosenLods[i]=lod;
  }
  let matched=null;
  for(let t=0;t<tiers.length;t++){
   const exp=tiers[t].expectedLods,expR=tiers[t].expectedRanges;let same=true;
   for(let i=0;i<parts.length;i++){
    if(exp[i]!==chosenLods[i]){same=false;break;}
    if(expR){
     const er=expR[i];
     if(er&&(er.start!==chosenStarts[i]||er.count!==chosenCounts[i])){same=false;break;}
     if(!er&&!hybridInk){same=false;break;}
    }else if(allowRanges&&(hybridInk?exp[i]===parts[i].mesh:true)&&(chosenStarts[i]!==0||chosenCounts[i]!==parts[i].indices.length)){same=false;break;}
   }
   if(same){matched=tiers[t].mesh;break;}
  }
  if(!matched)return null;
  matched.visibility=refVis;
  matched.layerMask=refLayer;
  matched.renderingGroupId=refGroup;
  matched.alphaIndex=refAlpha;
  const rm=ref.metadata,mm=matched.metadata;
  mm.outlineTint=rm.outlineTint;
  mm.outlinePixels=rm.outlinePixels;
  mm.outlineWidth=rm.outlineWidth;
  mm.heroLineAdd=rm.heroLineAdd;
  mm.heroLineMost=rm.heroLineMost;
  mm.inkGap=rm.inkGap;
  matched._updateSubMeshesBoundingInfo(ref.worldMatrixFromCache);
  return matched;
 }

 /** Returns the merged outline mesh for the first part asked in a frame, null for siblings, or undefined to fall back per-part. */
 standFor(mesh,camera){
  const id=this.scene.getRenderId();
  if(this.asked!==id||this.camera!==camera){this.asked=id;this.camera=camera;this.first=null;this.activeTier=this.chooseTier(camera);}
  if(this.activeTier===null||!this.holds(mesh))return undefined;
  if(this.first===null)this.first=mesh;
  return mesh===this.first?this.activeTier:null;
 }

 dispose(){
  if(this.gone)return;
  this.gone=true;
  oneInkCounts.groups--;
  oneInkCounts.mergedShells-=this.parts.length;
  oneInkCounts.drawsSaved-=Math.max(0,this.parts.length-1);
  oneInkCounts.vertsBefore-=this.vertsBefore;
  oneInkCounts.vertsAfter-=this.vertsAfter;
  oneInkCounts.tiers-=this.tiers.length;
  if(this.hasMouthRest)drawMergeCounts.rikaHeadMerged--;
  for(const {mesh} of this.parts)if(mesh.metadata?.oneInk===this)delete mesh.metadata.oneInk;
  this.parts.length=0;this.first=null;this.activeTier=null;this.camera=null;
  for(const {mesh} of this.tiers)if(!mesh.isDisposed())mesh.dispose(true,false);
  this.tiers.length=0;
  this.sharedBuffer?.dispose?.();this.sharedBuffer=null;
 }
}

const asRead=list=>list.every(own=>!own.mesh.isDisposed()&&sameCorners(own));

/** Joins compatible skinned outline shells synchronously. -> {made, dispose()} */
export function joinInks(scene,meshes){return atOnce(joiningInks(scene,meshes));}

/** Joins compatible skinned outline shells incrementally (in-turn.js). */
export function* joiningInks(scene,meshes){
 const groups=new Map(),ones=[];
 if(on&&scene&&!scene.isDisposed){
  for(const mesh of meshes){
   const key=groupKeyOf(mesh);if(key===null||!mesh.geometry.getIndices()?.length)continue;
   let list=groups.get(key);if(!list)groups.set(key,list=[]);
   list.push(partOf(mesh));
  }
 }
 for(const list of groups.values()){
  // If multiple shells exist, verify armOver compatibility (at most one distinct armOver reference in a group).
  const armParts=list.filter(p=>p.armBuffer!==null);
  let hasArm=false,armOver=null,primaryMaterial=list[0].material;
  if(armParts.length>0){
   const refOver=armParts[0].armOver;
   if(armParts.every(p=>p.armOver===refOver&&p.material===armParts[0].material)){
    hasArm=true;armOver=refOver;primaryMaterial=armParts[0].material;
   }else continue;
  }
  const packed=yield* packingInk(list,{hasArm});
  if(packed===null||scene.isDisposed||!asRead(list))continue;
  // Multi-part always merges (saves draw calls + seam verts); single-part merges when UV welding saves >=10% vertices.
  if(list.length<2&&packed.corners>Math.floor(packed.vertsBefore*SINGLE_WELD_RATIO))continue;
  ones.push(new OneInk(list,packed,primaryMaterial,armOver,scene));
  yield;
 }
 return {made:ones,dispose(){for(const one of ones.splice(0))one.dispose();}};
}
