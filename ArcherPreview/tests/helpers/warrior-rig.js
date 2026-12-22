// The shipped warrior (skeleton, clips, sword; no pictures: a NullEngine draws nothing) for pose and cost tests.
import {readFileSync} from 'node:fs';
import {TransformNode} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../../src/map-container.js';
import {CharacterAnimator} from '../../src/animation.js';
import {configurePlayerSize} from '../../src/player-dimensions.js';

const base=new URL('../../public/assets/',import.meta.url);
export const warriorConfig=()=>JSON.parse(readFileSync(new URL('warrior-v3-mobile2k.json',base),'utf8'));
function warriorDocument(modelUrl){
 const doc=JSON.parse(readFileSync(modelUrl,'utf8'));
 for(const buffer of doc.buffers??[])if(buffer.uri&&!buffer.uri.startsWith('data:'))buffer.uri='data:application/octet-stream;base64,'+readFileSync(new URL(buffer.uri,modelUrl)).toString('base64');
 delete doc.textures;delete doc.images;
 for(const mat of doc.materials??[]){for(const key of Object.keys(mat))if(key.endsWith('Texture'))delete mat[key];if(mat.pbrMetallicRoughness){delete mat.pbrMetallicRoughness.baseColorTexture;delete mat.pbrMetallicRoughness.metallicRoughnessTexture;}delete mat.extensions;}
 return doc;
}
export async function loadWarriorContainer(scene){
 await MeshoptDecoder.ready;
 MeshoptCompression._Default??={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;},dispose(){}};
 const modelUrl=new URL(warriorConfig().model,base);
 return readMapContainer(scene,warriorDocument(modelUrl),new URL('.',modelUrl).href,{fileName:modelUrl.pathname.split('/').pop()});
}
// One warrior standing in the scene at her size, her idle clip running.
export async function createWarriorRig(scene,name='warrior'){
 const container=await loadWarriorContainer(scene),config=warriorConfig();container.addAllToScene();for(const group of container.animationGroups)group.stop();
 const root=new TransformNode(name,scene);for(const node of new Set([...container.meshes,...container.transformNodes]))if(!node.parent)node.parent=root;
 configurePlayerSize(root,config,{warrior:true});
 const animator=new CharacterAnimator(container.animationGroups,config.animations,{bindingCacheSize:4,prewarmBindings:true});animator.transition('idle',{clipTime:0,loop:true});animator.update(0);
 return {root,container,config,animator,nodes:[...container.transformNodes,...container.meshes]};
}
