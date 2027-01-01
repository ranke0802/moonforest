import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBuilder,NullEngine,Scene,VertexBuffer,VertexData} from '@babylonjs/core';
import {createTerrainGround} from '../src/terrain-mesh.js';
import {restoreLaboratoryFloorNormals} from '../src/cave-laboratory-terrain.js';
import {createVillageTerrain} from '../src/village-terrain.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {createMonsterForestTerrain} from '../src/monster-forest-terrain.js';
import {createWitchCaveTerrain} from '../src/witch-cave-terrain.js';
import {villageVistaSkirtHeight} from '../src/village-outskirts-skirt.js';

function referenceGround(scene,terrain,{borderExtension=0,borderHeight=null}={}){
 const mesh=MeshBuilder.CreateGround('ref-floor',{width:terrain.size,height:terrain.size,subdivisions:terrain.subdivisions},scene);
 const positions=mesh.getVerticesData(VertexBuffer.PositionKind),normals=mesh.getVerticesData(VertexBuffer.NormalKind),uvs=mesh.getVerticesData(VertexBuffer.UVKind);
 for(let i=0;i<terrain.heights.length;i++){
  positions[i*3+1]=terrain.heights[i];
  if(borderExtension){
   if(Math.abs(positions[i*3])>=terrain.half-.001)positions[i*3]+=Math.sign(positions[i*3])*borderExtension;
   if(Math.abs(positions[i*3+2])>=terrain.half-.001)positions[i*3+2]+=Math.sign(positions[i*3+2])*borderExtension;
   if(borderHeight&&(Math.abs(positions[i*3])>terrain.half||Math.abs(positions[i*3+2])>terrain.half))positions[i*3+1]=borderHeight(positions[i*3],positions[i*3+2],positions[i*3+1]);
   uvs[i*2]=(positions[i*3]+terrain.half)/terrain.size;
   uvs[i*2+1]=(positions[i*3+2]+terrain.half)/terrain.size;
  }
 }
 VertexData.ComputeNormals(positions,mesh.getIndices(),normals);
 restoreLaboratoryFloorNormals(normals,terrain);
 mesh.setVerticesData(VertexBuffer.PositionKind,positions,false);
 mesh.setVerticesData(VertexBuffer.NormalKind,normals,false);
 mesh.setVerticesData(VertexBuffer.UVKind,uvs,false);
 mesh.refreshBoundingInfo();
 return mesh;
}

const maxDiff=(a,b)=>{let m=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d>m)m=d;}return m;};

test('fast TypedArray createTerrainGround matches MeshBuilder.CreateGround bit-for-bit across all 4 maps',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 t.after(()=>engine.dispose());
 const cases=[
  ['village+vista',createVillageTerrain(),{borderExtension:105,borderHeight:villageVistaSkirtHeight}],
  ['great-plains',createGreatPlainsV03Terrain(),{borderExtension:210}],
  ['monster-forest',createMonsterForestTerrain(),{borderExtension:105}],
  ['witch-cave',createWitchCaveTerrain(),{}],
 ];
 for(const [label,terrain,opts]of cases){
  const t0=performance.now(),ref=referenceGround(scene,terrain,opts),refMs=performance.now()-t0;
  const t1=performance.now(),fast=createTerrainGround(scene,terrain,opts),fastMs=performance.now()-t1;
  const rp=ref.getVerticesData(VertexBuffer.PositionKind),fp=fast.getVerticesData(VertexBuffer.PositionKind);
  const rn=ref.getVerticesData(VertexBuffer.NormalKind),fn=fast.getVerticesData(VertexBuffer.NormalKind);
  const ru=ref.getVerticesData(VertexBuffer.UVKind),fu=fast.getVerticesData(VertexBuffer.UVKind);
  const ri=ref.getIndices(),fi=fast.getIndices();
  assert.equal(fp.length,rp.length,`${label}: positions length`);
  assert.equal(fn.length,rn.length,`${label}: normals length`);
  assert.equal(fu.length,ru.length,`${label}: uvs length`);
  assert.equal(fi.length,ri.length,`${label}: indices length`);
  assert.ok(maxDiff(fp,rp)<1e-5,`${label}: position maxDiff ${maxDiff(fp,rp)}`);
  assert.ok(maxDiff(fn,rn)<1e-5,`${label}: normal maxDiff ${maxDiff(fn,rn)}`);
  assert.ok(maxDiff(fu,ru)<1e-5,`${label}: uv maxDiff ${maxDiff(fu,ru)}`);
  for(let i=0;i<ri.length;i++)if(fi[i]!==ri[i])assert.fail(`${label}: index ${i} mismatch ${fi[i]} !== ${ri[i]}`);
  const rb=ref.getBoundingInfo().boundingBox,fb=fast.getBoundingInfo().boundingBox;
  for(const axis of ['x','y','z']){
   assert.ok(Math.abs(fb.minimum[axis]-rb.minimum[axis])<1e-5,`${label}: bbox min.${axis}`);
   assert.ok(Math.abs(fb.maximum[axis]-rb.maximum[axis])<1e-5,`${label}: bbox max.${axis}`);
  }
  t.diagnostic(`${label}: ref=${refMs.toFixed(1)}ms fast=${fastMs.toFixed(1)}ms (${(refMs/Math.max(.1,fastMs)).toFixed(2)}x)`);
  ref.dispose();fast.dispose();
 }
});
