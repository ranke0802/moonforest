// node pack.mjs IN.glb OUT.glb : the built wagon as the game ships its story models: KTX2 (UASTC, mipmaps) and Meshopt, one file.
// Needs @gltf-transform, meshoptimizer, sharp and ktx2-encoder beside it (as scripts/cast-rig/pack-cast.mjs does).
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,KHRTextureBasisu,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {weld,quantize,reorder} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';import {encodeToKTX2} from 'ktx2-encoder';import {writeFileSync,statSync} from 'node:fs';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const say=console.log;console.log=()=>{};
const [,,input,output]=process.argv,io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(input),root=doc.getRoot();
await doc.transform(weld());
for(const t of root.listTextures()){
 const {data,info}=await sharp(Buffer.from(t.getImage())).removeAlpha().raw().ensureAlpha().toBuffer({resolveWithObject:true});
 const ktx=await encodeToKTX2(new Uint8Array(data),{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:2,enableRDO:true,rdoQualityLevel:1.0,imageDecoder:async()=>({width:info.width,height:info.height,data:new Uint8Array(data)})});
 t.setImage(new Uint8Array(ktx)).setMimeType('image/ktx2');
}
doc.createExtension(KHRTextureBasisu).setRequired(true);
await doc.transform(quantize({pattern:/^(NORMAL|COLOR_0)$/,quantizeColor:8,quantizeNormal:8}));
await doc.transform(reorder({encoder:MeshoptEncoder}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod?.FILTER??'filter'});
writeFileSync(output,await io.writeBinary(doc));
say(output.split('/').pop(),statSync(output).size);
