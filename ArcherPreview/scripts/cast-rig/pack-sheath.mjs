// node pack-sheath.mjs IN.glb OUT.glb : the sheath with its own picture as KTX2 (UASTC, mipmaps, same size); geometry, material and UVs untouched.
// Its JPEG lay open in graphics memory: 21.3 MB, the largest picture of the game (S23 record 2026-12-24); compressed it takes 5.3.
// Needs @gltf-transform, sharp and ktx2-encoder beside it (as pack-cast.mjs does).
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,KHRTextureBasisu} from '@gltf-transform/extensions';
import sharp from 'sharp';import {encodeToKTX2} from 'ktx2-encoder';import {writeFileSync,statSync} from 'node:fs';
const say=console.log;console.log=()=>{};
const [,,input,output]=process.argv,io=new NodeIO().registerExtensions(ALL_EXTENSIONS),doc=await io.read(input);
for(const t of doc.getRoot().listTextures()){
 const {data,info}=await sharp(Buffer.from(t.getImage())).removeAlpha().raw().ensureAlpha().toBuffer({resolveWithObject:true});
 t.setImage(new Uint8Array(await encodeToKTX2(new Uint8Array(data),{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:2,enableRDO:true,rdoQualityLevel:1.0,imageDecoder:async()=>({width:info.width,height:info.height,data:new Uint8Array(data)})}))).setMimeType('image/ktx2');
}
doc.createExtension(KHRTextureBasisu).setRequired(true);
writeFileSync(output,await io.writeBinary(doc));say(output.split('/').pop(),statSync(output).size);
