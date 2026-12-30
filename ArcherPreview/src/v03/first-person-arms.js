import {Matrix,Mesh,VertexData} from '@babylonjs/core';

// Keep the original skin, joint weights and painted gloves. Only triangles on the
// hand and forearm enter the view model. No second actor, skeleton or animation clock.
const prepared=new WeakMap();
// upper: the whole arm with its shoulder (the smith's bench, forge-arm.js).
export function cutArm(source,side,{upper=false}={}){
  const joints=source.getVerticesData('matricesIndices'),weights=source.getVerticesData('matricesWeights');
  if(!joints||!weights)return null;
  const extra=source.getVerticesData('matricesIndicesExtra'),extraWeights=source.getVerticesData('matricesWeightsExtra');
  const bones=new Set();
  for(const [index,b] of source.skeleton.bones.entries()){
    const n=b.name.split(':').pop();if(n===side+'ForeArm'||n.startsWith(side+'Hand')||upper&&(n===side+'Arm'||n===side+'Shoulder'))bones.add(b.getIndex?.()??index);
  }
  const count=source.getTotalVertices(),selected=new Uint8Array(count);
  for(let i=0;i<count;i++){
   let w=0;
   for(let j=i*4;j<i*4+4;j++){if(bones.has(joints[j]))w+=weights[j];if(extra&&bones.has(extra[j]))w+=extraWeights[j];}
   selected[i]=w>=.52?1:0;
  }
  const indices=source.getIndices(),vertices=[],remap=new Map(),triangles=[];
  for(let i=0;i<indices.length;i+=3){
   if(!(selected[indices[i]]&&selected[indices[i+1]]&&selected[indices[i+2]]))continue;
   for(let j=i;j<i+3;j++){const v=indices[j];if(!remap.has(v)){remap.set(v,vertices.length);vertices.push(v);}triangles.push(remap.get(v));}
  }
  if(!triangles.length)return null;
  const data=new VertexData();
  for(const kind of source.getVerticesDataKinds()){
   // Per-vertex data only. Instance buffers (world0..3, made once the body has an instanced draw) and
   // buffers without a CPU copy are not part of the shape: they threw here (null[i]) and the smith's
   // bench fell back to 2D on every device (2026-12-02, seen in the deployed build).
   const buffer=source.getVertexBuffer(kind);if(!buffer||buffer.getIsInstanced?.())continue;
   const values=source.getVerticesData(kind);if(!values)continue;
   const stride=buffer.getSize();
   const reduced=new Float32Array(vertices.length*stride);
   for(let i=0;i<vertices.length;i++)for(let j=0;j<stride;j++)reduced[i*stride+j]=values[vertices[i]*stride+j];
   data.set(reduced,kind);
  }
  data.indices=triangles;
  return data;
}

export const isWarriorBody=source=>!!source.skeleton&&!source.metadata?.moonforestOutline&&!/outline/i.test(source.name)&&
 (/^Warrior_Body/.test(source.name)||source.metadata?.rikaNewBody===true||!!source.metadata?.moonforestMergedFrom?.some(n=>/^Warrior_Body/.test(n)));

export function firstPersonArm(meshes,equipment,display,side){
 const parts=[],inverse=Matrix.Identity(),relative=Matrix.Identity();
 for(const source of meshes){
  // The body itself: not its outline, nor a shell copied from it (the starfall aura is named
  // 'v03-starfall-aura:Warrior_Body_…' and draws with its own glow material).
  if(!isWarriorBody(source))continue;
  let cuts=prepared.get(source);
  if(!cuts||cuts.geometry!==source.geometry){cuts={geometry:source.geometry};prepared.set(source,cuts);}
  if(!(side in cuts))cuts[side]=cutArm(source,side);
  if(!cuts[side])continue;
  const mesh=new Mesh('first-person '+side+' forearm',source.getScene());
  cuts[side].applyToMesh(mesh);mesh.parent=display;mesh.skeleton=source.skeleton;
  mesh.numBoneInfluencers=source.numBoneInfluencers;mesh.updatePoseMatrix(source.getPoseMatrix());
  mesh.material=source.material;mesh.sideOrientation=source.sideOrientation;mesh.metadata=source.metadata;
  mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.renderingGroupId=source.renderingGroupId;
  parts.push({source,mesh});
 }
 return {parts,sync(){
  if(!parts.length)return;
  equipment.computeWorldMatrix(true).invertToRef(inverse);
  for(const {source,mesh} of parts){
   source.computeWorldMatrix().multiplyToRef(inverse,relative);
   mesh.setPreTransformMatrix(relative);mesh.material=source.material;mesh.isVisible=source.isVisible&&source.isEnabled();
  }
 }};
}
