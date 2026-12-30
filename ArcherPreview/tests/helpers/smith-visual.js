// The smith's own body for a told scene in Node: his model comes through the shop of residents (npc-world.js), which needs a browser. Skeleton and standing clip as shipped, no paint, and of a villager's visual
// (cast-models.js) the parts the stage uses: place, layer (a pose over the clip), drive (held to a mark), veil, eyes.
import {readFileSync} from 'node:fs';
import {Quaternion,TransformNode} from '@babylonjs/core';
import {readMapContainer} from '../../src/map-container.js';
import {decoders} from './cast-rig.js';
const ASSETS=new URL('../../public/assets/',import.meta.url),ID='moonforest-resident2-blacksmith';
export async function smithVisual(scene,{height=1.75,full=1.85,idle='Idle_02'}={}){
 await decoders();const url=new URL(JSON.parse(readFileSync(new URL('npc-'+ID+'.json',ASSETS),'utf8')).assets[ID].model,ASSETS),gltf=JSON.parse(readFileSync(url,'utf8'));
 for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+readFileSync(new URL(buffer.uri,url)).toString('base64');
 for(const mesh of gltf.meshes)for(const part of mesh.primitives)delete part.material;for(const key of ['materials','textures','images','samplers'])delete gltf[key];for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(name=>/meshopt|quant/i.test(name));
 const asset=await readMapContainer(scene,gltf,'file:///',{skipMaterials:true});asset.addAllToScene();const root=new TransformNode('smith',scene);root.rotationQuaternion=new Quaternion();root.scaling.setAll(height/full);
 for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=root;for(const group of asset.animationGroups)group.stop();
 const clip=asset.animationGroups.find(group=>group.name===idle),head=asset.transformNodes.find(node=>/mixamorig:Head$/.test(node.name));let time=0,layer=null,mark=null,at={x:0,y:0,z:0,yaw:0};
 return {key:'smith',height,asset,root,settled:Promise.resolve(),get position(){return {x:at.x,y:at.y,z:at.z};},get layered(){return layer!==null;},get driven(){return mark!==null;},
  place(x,y,z,yaw=0){at={x,y,z,yaw};this.update(0);},roam(){},talk(){},face(){},gesture(){},lids(){},blade(){},veil(on){root.setEnabled(!on);},
  eyes(out){head.computeWorldMatrix(true);out.x=head.absolutePosition.x;out.y=head.absolutePosition.y+.06;out.z=head.absolutePosition.z;return true;},
  layer(fn){layer=typeof fn==='function'?fn:null;},drive(to){mark=to??null;},
  /** One picture of his: where he stands, the clip, and what lies over it. */
  update(dt){const p=mark??at;root.position.set(p.x,p.y,p.z);root.rotationQuaternion.set(0,Math.sin(p.yaw/2),0,Math.cos(p.yaw/2));time+=dt;clip.start(false);clip.pause();clip.goToFrame(clip.from+(time*60)%(clip.to-clip.from));root.computeWorldMatrix(true);for(const node of asset.transformNodes)node.computeWorldMatrix(true);layer?.(root,asset,dt);},
  dispose(){asset.dispose();root.dispose();},
 };
}
