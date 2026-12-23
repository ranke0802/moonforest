// face-atlas.mjs in.png out.ktx2 : the picture of the expressions (faces.py), with its clear parts, as KTX2 with smaller pictures.
import sharp from 'sharp';import {encodeToKTX2} from 'ktx2-encoder';import {writeFileSync} from 'node:fs';
const [,,from,to]=process.argv,{data,info}=await sharp(from).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const ktx=await encodeToKTX2(new Uint8Array(data),{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:.8,imageDecoder:async()=>({width:info.width,height:info.height,data:new Uint8Array(data)})});
writeFileSync(to,ktx);console.log(to,info.width+'x'+info.height,ktx.length);
