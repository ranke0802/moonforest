// (copied from the comparison page by sync.sh: do not change here)
// The shade in the fold under her chest, drawn: two small pieces of the shirt's own net a hair over it (shirt.js shadePieces), gone when the fold is drawn flat.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {applyCharacterSurfaceStyle} from '../../../character-style.js';
import {NpcToonBands} from '../../../npc-look.js';
import {bustFixEnabled} from '../bust-shape.js';

// The two pieces as they are drawn: painted like her lids (living-face.js), so that hour and weather colour them with her. Give it to createShirt as `draw`.
export const shadeSkin=scene=>({src,alpha,size,sides},spec)=>{
 const clean=bustFixEnabled(),tone=clean?[154,150,162]:spec.tone,most=clean?.11:spec.most;
 const [w,h]=size,rgba=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){for(let e=0;e<3;e++)rgba[i*4+e]=tone[e];rgba[i*4+3]=Math.round(alpha[i]*most*255);}
 const texture=RawTexture.CreateRGBATexture(rgba,w,h,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);texture.name='rika-fold-shade';texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;
 const paint=new PBRMaterial('rika-fold-shade-painted-unlit',scene);paint.albedoTexture=texture;paint.useAlphaFromAlbedoTexture=true;paint.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHABLEND;paint.unlit=true;paint.disableLighting=true;paint.metallic=0;paint.roughness=1;paint.backFaceCulling=false;paint.disableDepthWrite=true;paint.zOffset=-1;paint.zOffsetUnits=-1;
 if(src.material?.albedoColor){paint.albedoColor=src.material.albedoColor.clone();paint.imageProcessingConfiguration=src.material.imageProcessingConfiguration;}
 const meshes=sides.map((o,i)=>{const m=new Mesh('rika-fold-shade-'+'LR'[i],scene),d=new VertexData();Object.assign(d,o);d.applyToMesh(m);m.skeleton=src.skeleton;m.parent=src.parent;m.position.copyFrom(src.position);if(src.rotationQuaternion)m.rotationQuaternion=src.rotationQuaternion.clone();m.scaling.copyFrom(src.scaling);m.renderingGroupId=src.renderingGroupId;m.layerMask=src.layerMask;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.receiveShadows=false;m.material=paint;return m;});
 applyCharacterSurfaceStyle({meshes},'npc');new NpcToonBands(paint);for(const m of meshes)m.metadata={...m.metadata,characterStyleGroup:'npc',npcLook:src.metadata?.npcLook,npcCharacterStyle:src.metadata?.npcCharacterStyle,foldShade:true};
 const now=[1,1],watch=scene.onBeforeRenderObservable.add(()=>{for(let i=0;i<2;i++){meshes[i].isVisible=now[i]>.02&&src.isVisible&&src.isEnabled();}});
 return {dispose(){scene.onBeforeRenderObservable.remove(watch);for(const m of meshes)m.dispose(true,false);paint.dispose();texture.dispose();},meshes,paint,show(dark){for(let i=0;i<2;i++)if(Math.abs(dark[i]-now[i])>.004||dark[i]===0&&now[i]){now[i]=dark[i];meshes[i].visibility=dark[i];}}};
};
