import {AbstractMesh,AssetContainer,Color3,Material,MaterialPluginBase,Mesh,StandardMaterial,SubMesh,VertexData} from '@babylonjs/core';
import {PLAIN_GROUND,VillageGroundDetail} from './village-ground.js';
import {VillageGroundShade} from './village-toon.js';
import {landIsNew} from './v03/look/sky-old.js';
import {RUNS} from './ground-squares.js';

// StandardMaterial's floor lighting operates on gamma-encoded diffuse samples.
// A glTF albedo may already use hardware sRGB decoding. Undo only that input
// conversion, retaining its existing owned texture/allocation and all soil alpha.
class OutskirtsGroundColorInput extends MaterialPluginBase {
 constructor(material,texture){super(material,'MoonforestOutskirtsGroundInput',300,{MOONFOREST_OUTSKIRTS_GROUND_INPUT:true},true,true);this.doNotSerialize=true;this.texture=texture;}
 getClassName(){return 'MoonforestOutskirtsGroundColorInput';}
 getUniforms(){return {ubo:[{name:'outskirtsHardwareSrgb',size:1,type:'float'}],fragment:'uniform float outskirtsHardwareSrgb;'};}
 bindForSubMesh(buffer){buffer.updateFloat('outskirtsHardwareSrgb',this.texture.getInternalTexture?.()?._useSRGBBuffer?1:0);}
 getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_UPDATE_ALPHA:`
  if(outskirtsHardwareSrgb>0.5){
    vec3 outskirtsLinear=max(baseColor.rgb,vec3(0.0));
    baseColor.rgb=mix(12.92*outskirtsLinear,1.055*pow(outskirtsLinear,vec3(1.0/2.4))-vec3(0.055),step(vec3(0.0031308),outskirtsLinear));
  }
 `}:null;}
}

export function isVillagePlainsOutskirtsGround(config){return config?.surfaceStyle==='outskirts-ground';}

// 0.4, where the new look of the land is worn (v03/look): this piece comes without its file (1.3 MB, 5.9 MB on the graphics chip). Its net is that of v03/village-plains-vista.js anyhow, and the new ground
// paints it together with the village's. Given back: a container as the loader makes one, with one empty triangle in it that weaveGround() fills.
export function bareVista(scene){
 const container=new AssetContainer(scene),own=scene.onDisposeObservable.observers.at(-1),dispose=container.dispose.bind(container),mesh=new Mesh('village-plains-outskirts-ground',scene),data=new VertexData();data.positions=[0,0,0,0,0,0,0,0,0];data.normals=[0,1,0,0,1,0,0,1,0];data.uvs=[0,0,0,0,0,0];data.indices=[0,1,2];data.applyToMesh(mesh);
 // Babylon 9.31 leaves the listener its container hangs on the scene there for good; it goes with the container (as map-container.js does it for those it reads).
 container.dispose=()=>{scene.onDisposeObservable.remove(own);dispose();};
 mesh.material=new StandardMaterial('village-plains-outskirts-ground',scene);container.meshes.push(mesh);container.materials.push(mesh.material);container.removeAllFromScene();return container;
}

// Call after applyVillageGround succeeds and immediately after the container
// loads, before toon/lighting/shader preparation. No fetch, observer or texture
// clone is added. The container owns replacements and its original glTF albedo;
// the existing world-floor owner alone releases the borrowed packed detail.
// net (0.4, v03/village-plains-vista.js): the plains' ground as far as it is seen from the gate, in the village's metres; it takes
// the place of the shipped piece's own, whose place (its bounding box's foot) the meshes keep.
function weaveGround(mesh,net,place){
 const data=new VertexData(),positions=new Float32Array(net.positions);
 for(let i=0;i<positions.length;i+=3){positions[i]-=place.x;positions[i+1]-=place.elevation-.025;positions[i+2]-=place.z;}
 data.positions=positions;data.normals=net.normals;data.uvs=net.uvs;data.indices=net.indices;data.applyToMesh(mesh,false);mesh.refreshBoundingInfo();
}
// The village's floor is one mesh of 51,200 triangles, drawn whole wherever one looked. In strips across the road (its rows run
// from the north to the south) the part behind the eye is left out: from the gate 38,400 of them, which pay for what stands beyond it.
export const FLOOR_CUTS=Object.freeze([40,0]);
export function stripFloor(ground,cuts=FLOOR_CUTS){
 const total=ground?.getTotalIndices?.()??0,vertices=ground?.getTotalVertices?.()??0,side=Math.round(Math.sqrt(vertices));
 if(!total||ground.subMeshes?.length!==1||side*side!==vertices||total!==(side-1)*(side-1)*6)return false;
 const p=ground.getVerticesData('position'),row=(side-1)*6,starts=[0];if(!(p[2]>p[(side-1)*side*3+2]))return false;
 for(const cut of cuts)for(let j=1;j<side-1;j++)if(p[j*side*3+2]<=cut+1e-6){if(j>starts.at(-1))starts.push(j);break;}
 if(starts.length<2)return false;
 // By the box, not by the sphere round it (Babylon's default): the sphere of a strip 370 m wide is everywhere.
 ground.cullingStrategy=AbstractMesh.CULLINGSTRATEGY_STANDARD;ground.releaseSubMeshes();starts.forEach((from,i)=>{const to=starts[i+1]??side-1;new SubMesh(0,from*side,(to-from+1)*side,from*row,(to-from)*row,ground);});return true;
}
export function applyVillagePlainsOutskirtsGround(world,container,{config,net=null}={}){
 if(!isVillagePlainsOutskirtsGround(config))return false;
 // The new ground stands for it (look/ground-part.js): until then one plain colour, no picture and no detail.
 const bare=landIsNew(world)&&world.groundProfile?.colorSize===0,detail=bare?null:world.floorMaterial?.pluginManager?.getPlugin('MoonforestGroundDetail')?.texture;
 if(!bare&&!detail||!world.lighting)throw new Error('대평원 외경 지면보다 마을 바닥 재질을 먼저 준비해야 합니다.');
 const meshes=container.meshes.filter(mesh=>mesh.getTotalVertices?.()>0),colors=new Map();
 for(const mesh of meshes){const original=mesh.material,color=original?.albedoTexture??original?.diffuseTexture;if(!color&&!bare)throw new Error('대평원 외경 지면의 원본 색 텍스처가 없습니다.');colors.set(original,color);}
 const replacements=new Map();
 for(const mesh of meshes){
  const original=mesh.material,color=colors.get(original);let material=replacements.get(original);
  if(!material){
   if(original.metadata?.villageOutskirtsGround&&original.getClassName()==='StandardMaterial')material=original;
   else{
    material=new StandardMaterial(`${original.name}-outskirts-floor`,world.scene);container.materials.push(material);
    if(bare)material.diffuseColor=new Color3(...PLAIN_GROUND);else{material.diffuseTexture=color;material.diffuseColor=new Color3(.89,.90,.86);}material.specularColor=Color3.Black();
    material.ambientColor=world.floorMaterial.ambientColor?.clone()??Color3.Black();material.emissiveColor=Color3.Black();
    material.alpha=1;material.transparencyMode=Material.MATERIAL_OPAQUE;material.useAlphaFromDiffuseTexture=false;
    material.backFaceCulling=world.floorMaterial.backFaceCulling;material.fogEnabled=world.floorMaterial.fogEnabled;
    material.metadata={...original.metadata,villageOutskirtsGround:true,villageNoOutline:true,villageNoShadowCaster:true};
    if(!bare){new OutskirtsGroundColorInput(material,color);new VillageGroundDetail(material,detail);new VillageGroundShade(material,world.lighting);}
   }
   if(!bare){material.pluginManager.getPlugin('MoonforestGroundDetail').texture=detail;material.pluginManager.getPlugin('MoonforestVillageToon').lighting=world.lighting;}
   replacements.set(original,material);
  }
  mesh.material=material;mesh.metadata={...mesh.metadata,villageOutskirtsGround:true,villageNoOutline:true,villageNoShadowCaster:true};
  const place=net&&config.vistaGround?world.placements?.find(p=>p.asset==='village-plains-outskirts-ground'):null;if(place)weaveGround(mesh,net,place);
  // The piece is wound like the floor it was cut from, but a glTF mesh is taken to be wound the other way, and this material,
  // unlike the file's two-sided one, draws front faces only: from November to 2026-12-29 nothing of it was seen but the backs of
  // the steepest slopes, and the village's drawn-out floor stood in for the plains.
  if(world.ground)mesh.sideOrientation=world.ground.sideOrientation;
  // Village's yaw=0 blue-rim directional light hits the -Z-facing lookout hill head-on,
  // washing the slope chalky pale compared to Great Plains' yaw=1.166 lighting.
  const rimExcluded=world.lighting?.rim?.excludedMeshes;
  if(Array.isArray(rimExcluded)&&!rimExcluded.includes(mesh))rimExcluded.push(mesh);
 }
 // (cut into squares it is drawn only where the lens looks: ground-squares.js)
 if(net&&config.vistaGround&&!world.ground?.[RUNS])stripFloor(world.ground);
 return true;
}
