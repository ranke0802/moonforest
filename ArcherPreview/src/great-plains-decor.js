import {Color3,DynamicTexture,Mesh,MeshBuilder,StandardMaterial} from '@babylonjs/core';
import {plainsPlacements} from './fixed-layouts.js';
import {createPlainsRiver} from './plains-river.js';
import {createPlainsLeafDrift} from './plains-leaf-drift.js';
import {sceneryFeatureEnabled} from './v03/scenery-diagnostics.js';
import {landIsNew} from './v03/look/sky-old.js';

// The new land has a stream of its own (0.4, 2026-12-30, look/water-part.js): of the old one nothing is made. back() makes it after all, when a device cannot build the new one or the player wants the land as it was.
function riverLater(world){
 let made=null,gone=false;
 return {get mesh(){return made?.mesh??null;},back(){if(!made&&!gone)made=createPlainsRiver(world);return made;},setPlayer(...at){made?.setPlayer(...at);},tick(seconds){made?.tick(seconds);},dispose(){gone=true;made?.dispose();}};
}

// Authored route signage and a single-pass flowing river. This owns every
// resource it creates and is disposed before a new map is made visible.
export function configurePlainsDecor(world){
 world.plainsDecor?.dispose();world.plainsDecor=null;
 if(!world.plains)return;
 const meshes=[],materials=[],textures=[],scene=world.scene;
 const river=landIsNew(world)?riverLater(world):createPlainsRiver(world);if(river.mesh)meshes.push(river.mesh);
 const label=(name,lines,x,z,y,width,height)=>{
  const texture=new DynamicTexture(name,{width:512,height:256},scene,false);textures.push(texture);
  const ctx=texture.getContext();ctx.fillStyle='#4b3c27';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#bba87b';ctx.lineWidth=9;ctx.strokeRect(10,10,492,236);
  ctx.textAlign='center';ctx.fillStyle='#fff3d5';ctx.font='bold 34px "Malgun Gothic",sans-serif';
  lines.forEach((text,i)=>ctx.fillText(text,256,66+i*63));texture.update();
  const material=new StandardMaterial(name,scene);material.diffuseTexture=texture;material.emissiveColor=new Color3(.35,.35,.35);material.specularColor=Color3.Black();material.backFaceCulling=false;materials.push(material);
  const mesh=MeshBuilder.CreatePlane(name,{width,height},scene);mesh.position.set(x,world.terrain.heightAt(x,z)+y,z);mesh.billboardMode=Mesh.BILLBOARDMODE_Y;mesh.material=material;meshes.push(mesh);
 };
 if(!world.gameplayV03){
  label('plains-junction-names',['← 몬트하임 마을','마물의 숲 ↗','왕국 가도 ↓'],-1,18.3,1.6,1.1,.55);
  label('plains-village-name',['몬트하임 마을','← 귀환'], -85,-35.7,1.6,1,.5);
  const placements=plainsPlacements();
  for(const p of placements.filter(p=>p.boundaryMarker))label('church-marker-'+p.id,['✥','숲길 경계'],p.x,p.z+.25,.7,.48,.45);
  for(const p of placements.filter(p=>p.lootTier))label('chest-tier-'+p.id,[p.lootTier===2?'II':'I','보급함'],p.x,p.z+.5,.62,.42,.21);
 }
 for(const mesh of meshes){mesh.isPickable=false;if(!mesh.billboardMode)mesh.freezeWorldMatrix();}
 const ambientLeaves=sceneryFeatureEnabled(world,'leaves');
 let leaves=null,disposed=false;const observer=scene.onDisposeObservable.addOnce(()=>dispose());
 const dispose=()=>{if(disposed)return;disposed=true;scene.onDisposeObservable.remove(observer);leaves?.dispose();river.dispose();for(const m of meshes)if(m!==river.mesh)m.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();};
 let ready=null;
 if(ambientLeaves&&world.gameplayV03){leaves=createPlainsLeafDrift(world);ready=leaves.warm();}
 world.plainsDecor={dispose,meshes,river,ready,tick:seconds=>river.tick(seconds),strikeLeaves(record,point){
   if(disposed)return;
   leaves??=createPlainsLeafDrift(world);leaves.strike(record,point);
 },updateLeaves(dt,player,allowed){
   if(!leaves&&allowed&&ambientLeaves)leaves=createPlainsLeafDrift(world);
   if(ambientLeaves||leaves?.active)leaves?.update(dt,player,allowed,ambientLeaves);
 }};
}
