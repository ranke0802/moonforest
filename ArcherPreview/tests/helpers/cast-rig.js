// Elena and Joachim as shipped (skeleton, clips, cloth joints; no paint: a NullEngine draws nothing), for pose and cost tests.
import {readFileSync} from 'node:fs';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../../src/map-container.js';

export async function decoders(){
 await MeshoptDecoder.ready;
 MeshoptCompression._Default??={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;},dispose(){}};
}
// Options for createDirectCastWorld()/createPartyBody's makeWorld (cast-direct.js {load, initializeDecoders}).
export const bareCast=Object.freeze({initializeDecoders:decoders,async load(scene,url){
 const container=await readBinaryMapContainer(scene,readFileSync(url),'',{skipMaterials:true,fileName:'cast.glb'});container.addAllToScene();
 const nodes=new Set([...container.meshes,...container.transformNodes]),meshes=container.meshes.slice();
 return {meshes,transformNodes:container.transformNodes,skeletons:container.skeletons,animationGroups:container.animationGroups,rootNodes:[...nodes].filter(node=>!nodes.has(node.parent)),own(){},dispose(){container.dispose();}};
}});
