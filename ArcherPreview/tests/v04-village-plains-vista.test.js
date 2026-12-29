// The plains as the village sees them beyond its north road (0.4, user 2026-12-29: "마을에서 바라보는 윈드몬 대평원에 마차가 있음 …
// 실제 윈드몬대평원 이동했을 때 보이는거랑 너무 차이 많이남"): what stands there stands on the plains, and the other way round; no wagon;
// one ground on both sides of the line.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {ArcRotateCamera,AssetContainer,Frustum,MeshBuilder,NullEngine,PBRMaterial,RawTexture,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {villagePlacements} from '../src/fixed-layouts.js';import {settlementPlacements,villageWorksAssets} from '../src/v03/settlement-scenery.js';
import {VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS} from '../src/village-plains-outskirts.js';import {plainsToVillage,villageToPlains,VILLAGE_PLAINS_BOUNDARY as boundary} from '../src/village-plains-boundary.js';
import {VISTA_GROUND,VISTA_GROUND_ASSET,netHeights,readVistaGround,villagePlainsThings,vistaGroundData,vistaGroundHeight,vistaNetHeight,vistaNetReady} from '../src/v03/village-plains-vista.js';
import {realPlainsThings,vistaThings} from '../scripts/village-plains-vista-source.mjs';import {VISTA_THINGS} from '../src/generated/village-plains-vista.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';import {createVillageTerrain} from '../src/village-terrain.js';import {createTerrainGround} from '../src/terrain-mesh.js';
import {villageVistaSkirtHeight} from '../src/village-outskirts-skirt.js';import {applyVillagePlainsOutskirtsGround,stripFloor} from '../src/village-plains-outskirts-ground.js';
import {VillageGroundDetail} from '../src/village-ground.js';import {VillageGroundShade} from '../src/village-toon.js';import {PROPS} from '../src/v03/data/chapter1.js';import {elenaJournal} from '../src/v03/data/chapter2.js';
import {buildMidgroundGeometry,buildMidgroundRingGeometry} from '../src/mountain-backdrop.js';import {followVillageVista} from '../src/outdoor-vista.js';import {plainsRenderRange} from '../src/plains-view-distance.js';import {isBackdropReplacedTree} from '../src/village-visibility.js';

const town=settlementPlacements('village',[...villagePlacements(),...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]),beyond=town.filter(p=>p.villagePlainsOutskirts&&p.asset!==VISTA_GROUND_ASSET),real=realPlainsThings(),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const file=readFileSync(new URL('../src/v03/art/village-plains-vista-ground.bin',import.meta.url)),buffer=file.buffer.slice(file.byteOffset,file.byteOffset+file.length),ground=readVistaGround(buffer);

test('no wagon stands beyond the gate, in either chapter: on the plains they belong to the story and are not things of the map',()=>{
 assert.ok(beyond.length>150);assert.ok(!beyond.some(p=>/wagon/.test(p.asset+p.id)),'wagon in the vista');
 for(const row of [...PROPS,...elenaJournal('ko').PROPS]){const at=plainsToVillage(row);assert.ok(!beyond.some(p=>flat(p,at)<2),`something stands where ${row.id} stands`);}
});
test('every thing of the vista has its twin on the plains, in the same place, as high, as large and turned the same way',()=>{
 const there=new Map(real.map(p=>[p.id,p]));
 for(const p of beyond){
  const twin=there.get(p.sourcePlacementId);assert.ok(twin,p.id);const at=plainsToVillage(twin);assert.ok(flat(p,at)<.01,p.id+' '+flat(p,at));assert.equal(p.asset,twin.asset);assert.ok(Math.abs(p.scale-twin.scale)<1e-3);
  assert.ok(Math.abs(Math.sin((p.yaw-(twin.yaw-boundary.yaw))/2))<1e-3,p.id);assert.ok(Math.abs(p.elevation-.025-twin.bottom)<.5,`${p.id} ${p.elevation} ${twin.bottom}`);assert.equal(p.colliderRadius,0);assert.ok(p.background&&p.decorative);
 }
});
test('and what stands near the road on the plains stands in the vista; the written list is today\'s',()=>{
 assert.deepEqual(vistaThings(real),VISTA_THINGS,'run scripts/build-village-plains-vista.mjs again');const have=new Set(beyond.map(p=>p.sourcePlacementId));let near=0;
 for(const p of real){
  if(p.villageBoundary||p.background||p.asset==='covered-wagon'||!['tree','rock','fence','shrub','prop'].includes(p.kind))continue;const at=plainsToVillage(p);if(at.z<80||flat(at,boundary.villagePortal)>62||p.kind==='rock'&&p.scale<.3)continue;
  near++;assert.ok(have.has(p.id),`${p.id} ${p.asset} stands on the plains only`);
 }
 assert.ok(near>50);assert.ok(beyond.some(p=>p.asset==='handcart')&&beyond.some(p=>p.asset==='waypost'));
});
test('one ground: nothing jumps where the road leaves the village, and the vista rises and falls as the plains do',()=>{
 const plains=createGreatPlainsV03Terrain(),village=createVillageTerrain();
 for(let x=-22;x<=22;x+=1)for(let z=72;z<=79;z+=1){const p=villageToPlains({x,z});assert.ok(Math.abs(village.heightAt(x,z)-plains.heightAt(p.x,p.z))<.03,`${x},${z}: ${village.heightAt(x,z)} ${plains.heightAt(p.x,p.z)}`);}
 for(let x=-78;x<=78;x+=2)assert.ok(Math.abs(vistaGroundHeight(x,VISTA_GROUND.minZ)-village.heightAt(x,VISTA_GROUND.minZ))<.005,'step at the seam '+x);
 const net=netHeights(ground);assert.ok(!net.some(v=>v!==v),'a hole in the ground');
 for(let z=79;z<=142;z+=1)for(let x=-60;x<=60;x+=2){
  // The plains' own field is a net of 1.33 m: on the edge of the lookout's cliff the two nets part by what the cliff falls in half a cell.
  const drawn=net[(z-79)*129+x+64],p=villageToPlains({x,z}),own=plains.heightAt(p.x,p.z),far=Math.hypot(x,z-76),fall=Math.max(...[[.7,0],[-.7,0],[0,.7],[0,-.7]].map(([dx,dz])=>Math.abs(plains.heightAt(p.x+dx,p.z+dz)-own)));
  if(z>=89||Math.abs(x)<36)assert.ok(Math.abs(drawn-own)<(far<25?.03:.15)+(far<45?0:fall),`${x},${z}: ${drawn} ${own}`);
 }
});
test('the net faces up like the floor, carries the plains\' own picture, is lighter than the piece before it, and the village floor lies under it',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 try{
  const {positions:p,indices,uvs,normals}=ground;assert.ok(indices.length/3<VILLAGE_BEFORE);
  const up=(q,i,k)=>{const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3;return Math.sign((q[b+2]-q[a+2])*(q[c]-q[a])-(q[b]-q[a])*(q[c+2]-q[a+2]));},floor=createTerrainGround(scene,createVillageTerrain(),{borderExtension:105,borderHeight:villageVistaSkirtHeight}),f=floor.getVerticesData('position'),want=up(f,floor.getIndices(),0);
  for(let k=0;k<indices.length;k+=3)assert.equal(up(p,indices,k),want);
  const lowest=(z)=>.12-(z-79)*(4.12/106);
  for(let i=0;i<p.length;i+=3){const at=villageToPlains({x:p[i],z:p[i+2]});assert.ok(Math.abs(uvs[i/3*2]-(.5+at.x/288))<1e-4&&Math.abs(uvs[i/3*2+1]-(.5-at.z/288))<1e-4);assert.ok(normals[i+1]>0);if(p[i+2]>79.1&&p[i+2]<185)assert.ok(p[i+1]>lowest(p[i+2]),'the drawn-out floor comes through');}
  for(let i=0;i<f.length;i+=3)if(f[i+2]<=79.001)assert.ok(f[i+1]>.0,'the floor in reach is as it was');
  const config=villageWorksAssets[VISTA_GROUND_ASSET],place=town.find(q=>q.asset===VISTA_GROUND_ASSET);
  for(let i=0;i<p.length;i+=3)assert.ok(Math.abs(p[i]-place.x)<=config.bounds[0]/2&&Math.abs(p[i+2]-place.z)<=config.bounds[2]/2,'outside its frame');assert.equal(config.height/config.bounds[1],1);
 }finally{scene.dispose();engine.dispose();}
});
const VILLAGE_BEFORE=9434;
test('the patch takes the net and shows its upper side; without the net the older piece stays, turned the right way',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 try{
  const floorMaterial=new StandardMaterial('floor',scene),lighting={direction:new Vector3(.4,1,.6),shadowsActive:true},pixel=()=>RawTexture.CreateRGBATexture(new Uint8Array([9,9,9,255]),1,1,scene,false),detail=pixel();new VillageGroundDetail(floorMaterial,detail);new VillageGroundShade(floorMaterial,lighting);
  const world={scene,floorMaterial,lighting,ground:MeshBuilder.CreateGround('floor',{width:2,height:2},scene),placements:town},place=town.find(q=>q.asset===VISTA_GROUND_ASSET),config=villageWorksAssets[VISTA_GROUND_ASSET];
  for(const net of [ground,null]){
   const container=new AssetContainer(scene),mesh=MeshBuilder.CreateGround('patch',{width:2,height:2},scene),material=new PBRMaterial('m',scene);material.albedoTexture=pixel();mesh.material=material;mesh.sideOrientation=1;container.meshes.push(mesh);
   assert.ok(applyVillagePlainsOutskirtsGround(world,container,{config,net}));assert.equal(mesh.sideOrientation,world.ground.sideOrientation);assert.equal(mesh.getTotalIndices(),net?net.indices.length:6);
   if(net){const q=mesh.getVerticesData('position');for(let i=0;i<q.length;i+=300)assert.ok(Math.abs(q[i]+place.x-net.positions[i])<1e-3&&Math.abs(q[i+1]+place.elevation-.025-net.positions[i+1])<1e-3&&Math.abs(q[i+2]+place.z-net.positions[i+2])<1e-3);}
  }
 }finally{scene.dispose();engine.dispose();}
});
test('the village floor in strips is the same floor, and the strips behind the eye are left out',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 try{
  const floor=createTerrainGround(scene,createVillageTerrain(),{borderExtension:105,borderHeight:villageVistaSkirtHeight}),indices=Array.from(floor.getIndices()),total=indices.length;
  assert.ok(stripFloor(floor));assert.equal(stripFloor(floor),false,'once');assert.deepEqual(Array.from(floor.getIndices()),indices);assert.equal(floor.subMeshes.length,3);
  let next=0;for(const part of floor.subMeshes){assert.equal(part.indexStart,next);next+=part.indexCount;for(let k=part.indexStart;k<next;k+=997)assert.ok(indices[k]>=part.verticesStart&&indices[k]<part.verticesStart+part.verticesCount);}assert.equal(next,total);
  const camera=new ArcRotateCamera('c',-Math.PI/2,1.36,6.2,new Vector3(0,1.6,78),scene);camera.fov=.8;scene.activeCamera=camera;scene.updateTransformMatrix(true);
  const drawn=()=>{const planes=Frustum.GetPlanes(scene.getTransformMatrix());floor.computeWorldMatrix(true);return floor.subMeshes.filter(part=>{part.updateBoundingInfo(floor.getWorldMatrix());return part.isInFrustum(planes);}).reduce((n,part)=>n+part.indexCount/3,0);};
  assert.equal(drawn(),12800);camera.alpha=Math.PI/2;camera.target.set(0,1.6,-20);scene.updateTransformMatrix(true);assert.ok(drawn()>=25600);
 }finally{scene.dispose();engine.dispose();}
});
test('grass stands on the drawn ground once it has come; a failed load leaves the older piece',async()=>{
 assert.equal(await vistaGroundData(async()=>{throw new Error('offline');}),null);assert.equal(vistaNetReady(),false);assert.ok(Number.isNaN(vistaNetHeight(0,90)));
 assert.ok(await vistaGroundData(async()=>buffer));assert.ok(vistaNetReady());assert.ok(Math.abs(vistaNetHeight(3.3,90.4)-vistaGroundHeight(3.3,90.4))<.05);
});
test('woods, haze and mountains at the gate are those of the plains, and the village keeps its own in its middle',()=>{
 const village=buildMidgroundGeometry('village'),plains=buildMidgroundGeometry('great-plains'),forest=buildMidgroundGeometry('monster-forest'),ring=buildMidgroundRingGeometry('great-plains'),own=buildMidgroundRingGeometry('village');
 assert.equal(village.positions.length,plains.positions.length);assert.equal(village.positions.length,forest.positions.length);assert.equal(village.indices.length,own.indices.length,'not a triangle more');assert.deepEqual(plains.indices,ring.indices);assert.deepEqual(village.positions.slice(0,own.positions.length),own.positions);
 const set=[];for(let i=0;i<ring.positions.length;i+=6)set.push(plainsToVillage({x:ring.positions[i],z:ring.positions[i+2]}));let full=0;
 for(let i=own.positions.length,k=own.uvs2.length;i<village.positions.length;i+=6,k+=4){const at={x:village.positions[i],z:village.positions[i+2]};assert.ok(set.some(q=>flat(q,at)<1e-6));assert.ok(at.z>72);assert.ok(Math.hypot(at.x,at.z)<350,'past the end of the village\'s sight');if(village.uvs2[k]===1)full++;}
 assert.equal(full,10);const used=new Set(village.indices);for(let i=own.positions.length/3;i<village.positions.length/3;i++)assert.ok(used.has(i),'a pillar of the far woods is not drawn');
 for(const touch of [true,false]){
  const there=plainsRenderRange({gameplayV03:true,mapId:'great-plains',touchDevice:touch,plainsViewDistance:2.4},touch),gate=plainsRenderRange({gameplayV03:true,mapId:'village',touchDevice:touch,plainsViewDistance:2.4,villageVistaScale:1.75},touch),square=plainsRenderRange({gameplayV03:true,mapId:'village',touchDevice:touch,plainsViewDistance:2.4,villageVistaScale:1},touch);
  assert.ok(Math.abs(gate.fogEnd-there.fogEnd)<1&&gate.fogStart>=there.fogStart-1,`${gate.fogStart} ${gate.fogEnd} | ${there.fogStart} ${there.fogEnd}`);assert.ok(square.fogEnd<gate.fogEnd);
 }
 const world={mapId:'village',villageVistaScale:1,mountains:{metadata:{paintedPanorama:true},scaling:{y:.9}}};followVillageVista(world);assert.equal(world.mountains.scaling.y,.9);world.villageVistaScale=1.75;followVillageVista(world);assert.ok(Math.abs(world.mountains.scaling.y-1.1)<1e-9);
 const v={gameplayV03:true,mapId:'village'},f={gameplayV03:true,mapId:'great-plains'};for(const p of beyond)if(p.kind==='tree'&&!/^forest-/.test(p.asset)){const twin=real.find(q=>q.id===p.sourcePlacementId);if(!twin.forestBoundary&&!twin.forestTransition&&isBackdropReplacedTree(v,p))assert.ok(Math.hypot(twin.x,twin.z)>106,p.id);}
});
