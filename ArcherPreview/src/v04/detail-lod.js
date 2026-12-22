// Far-distance geometry for small scenery (0.4).
// The packed LODs of small props barely differ (a grass tuft is 1,397 /
// 1,397 / 1,329 triangles), so a tuft that covers twenty pixels still costs
// 1,329 triangles: on the plains hill 41 % of all submitted triangles were
// distant grass. Two extra levels are derived at load from the mesh itself
// (vertex clustering, see cluster-decimate.js) and added below the packed
// ones by screen coverage. Nothing is hidden and no distance is shortened.
import {Geometry,SubMesh,VertexData} from '@babylonjs/core';
import {decimateToBudget} from './cluster-decimate.js';

export const DETAIL_LOD=Object.freeze({
 minTriangles:250,
 // coverage: share of the screen the bounding sphere covers (a 0.6 m tuft
 // reaches `mid` at about 30 m and `far` at about 60 m on a phone).
 tiers:Object.freeze([
  Object.freeze({id:'mid',coverage:.0009,share:.18,floor:60}),
  Object.freeze({id:'far',coverage:.00022,share:.04,floor:24}),
 ]),
});
export const DETAIL_LOD_KINDS=new Set(['ground-detail','rock','shrub','fence','garden','tree','wall','prop']);
// 0.3 (phone budget): the packed "far" levels are nearly full detail (round
// oak 2,383 / 3,085, bush 2,238 / 2,499), so at the village edge 122 bushes
// and 83 trees up to 125 m away cost ~520K triangles (measured 2026-11-19).
// Derived levels stay strictly below VILLAGE_LOD_COVERAGE.far (0.035) so near
// LOD0 and mid LOD1 stay 100% untouched while distant silhouettes drop 65-80%
// in triangles to unlock open-horizon vistas without thermal throttling.
const tiers=(mid,far)=>Object.freeze([Object.freeze({id:'mid',...mid}),Object.freeze({id:'far',...far})]);
// The far tree keeps its trunk (cluster-decimate.js `stem`): without it the round oak, about 70 m away at the size of the
// village's garden oaks and 115 m at the gate grove's, stood on a needle and its crown floated (2026-12-22).
const TREE_TIERS=tiers({coverage:.025,share:.34,floor:520,cap:900},{coverage:.008,share:.16,floor:280,cap:420,stem:Object.freeze({below:.2,finer:2})});
const WALL_TIERS=tiers({coverage:.008,share:.30,floor:140,cap:480},{coverage:.0025,share:.10,floor:56,cap:180});
const SMALL_TIERS=tiers({coverage:.004,share:.22,floor:110,cap:420},{coverage:.0012,share:.08,floor:44,cap:160});
export const DETAIL_LOD_KIND_TIERS=Object.freeze({tree:TREE_TIERS,wall:WALL_TIERS,prop:WALL_TIERS,fence:WALL_TIERS,garden:WALL_TIERS,shrub:SMALL_TIERS,rock:SMALL_TIERS,'ground-detail':SMALL_TIERS});
const SIZE_CLASS=[TREE_TIERS,WALL_TIERS,SMALL_TIERS];
// One asset can be placed as several kinds; it takes the largest class among
// them (later = smaller), so nothing switches earlier than its biggest use.
// The 0.4 world keeps its original (distance-preserving) tiers.
export const detailTiersFor=(kinds,{world=globalThis.document?.documentElement?.dataset?.world}={})=>{
 if(world==='0.4')return DETAIL_LOD.tiers;
 let best=-1;for(const kind of new Set(kinds)){const at=SIZE_CLASS.indexOf(DETAIL_LOD_KIND_TIERS[kind]);if(at<0)return null;if(best<0||at<best)best=at;}
 return best<0?null:SIZE_CLASS[best];
};
// Active by default in 0.4 and 0.3 (opt out with ?detaillod=0) so wide open
// vistas keep distant trees, shrubs and rocks light without altering near LOD0/LOD1.
export const detailLodEnabled=()=>{const data=globalThis.document?.documentElement?.dataset;if(!data)return false;if(data.world==='0.4')return true;
 return !!data.edition&&new URLSearchParams(globalThis.location?.search??'').get('detaillod')!=='0';};

function read(mesh){
 const positions=mesh.getVerticesData('position'),indices=mesh.getIndices();
 if(!positions||!indices?.length)return null;
 const attributes={};
 for(const kind of mesh.getVerticesDataKinds()){
  if(kind==='position')continue;
  const buffer=mesh.getVertexBuffer(kind);if(!buffer||buffer.getIsInstanced())continue;
  const data=mesh.getVerticesData(kind);if(data)attributes[kind]={data,size:buffer.getSize()};
 }
 return {positions,indices,attributes};
}
// One decimated copy of `base` (same material and flags, its own geometry)
// with at most `maxTriangles`, or null when the mesh cannot be reduced.
export function deriveDetailMesh(base,maxTriangles,name,source=read(base),{stem=null}={}){
 if(!source||base.subMeshes?.length!==1||base.skeleton||base.morphTargetManager)return null;
 const result=decimateToBudget(source,maxTriangles,{stem});if(!result)return null;
 const scene=base.getScene(),copy=base.clone(name,null,true);copy.parent=null;
 for(const level of copy.getLODLevels().slice())copy.removeLODLevel(level.mesh);
 const data=new VertexData();data.positions=result.positions;data.indices=result.indices;
 for(const [kind,{data:values}] of Object.entries(result.attributes))data.set(values,kind);
 new Geometry(copy.name,scene,data,false).applyToMesh(copy);
 copy.releaseSubMeshes();new SubMesh(0,0,result.positions.length/3,0,result.indices.length,copy);
 copy.metadata={...base.metadata,villageLodLevel:2,detailTriangles:result.triangles};copy.isPickable=false;
 return copy;
}
// Adds the derived levels to `base` and returns the new meshes (the caller
// owns them: preparation, shader warm-up and disposal).
export function installDetailLods(base,{prepare=()=>{},tiers=DETAIL_LOD.tiers}={}){
 const source=read(base);if(!source)return [];
 const triangles=source.indices.length/3;if(triangles<DETAIL_LOD.minTriangles)return [];
 const made=[];let previous=triangles;
 for(const tier of tiers){
  const rawBudget=Math.max(tier.floor,Math.floor(triangles*tier.share));
  const target=Number.isFinite(tier.cap)?Math.min(tier.cap,rawBudget):rawBudget;
  const copy=deriveDetailMesh(base,target,base.name+'-detail-'+tier.id,source,{stem:tier.stem??null});
  if(!copy)continue;
  if(copy.metadata.detailTriangles>previous*.7){copy.dispose();continue;}
  copy.metadata.detailLod=tier.id;
  prepare(copy);base.addLODLevel(tier.coverage,copy);made.push(copy);previous=copy.metadata.detailTriangles;
 }
 return made;
}
