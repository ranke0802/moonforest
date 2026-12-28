// enc.mjs in.png out.ktx2 : as head-swap.mjs packs a head's picture (UASTC, RDO 1.2)
import {createRequire} from 'node:module';import {writeFileSync} from 'node:fs';
const sharp=createRequire('/home/claude/ranke0802/moonforest/ArcherPreview/')('sharp'),{encodeToKTX2}=await import('/home/claude/work/tools/node_modules/ktx2-encoder/dist/node/index.js');
const {data,info}=await sharp(process.argv[2]).removeAlpha().ensureAlpha().raw().toBuffer({resolveWithObject:true}),log=console.log;console.log=()=>{};
const k=await encodeToKTX2(new Uint8Array(data),{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:+(process.argv[4]??1.2),imageDecoder:async()=>({width:info.width,height:info.height,data:new Uint8Array(data)})});
console.log=log;writeFileSync(process.argv[3],new Uint8Array(k));log(process.argv[3],k.length);
