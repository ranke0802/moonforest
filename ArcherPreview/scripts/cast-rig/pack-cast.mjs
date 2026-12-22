// pack-cast.mjs in out '{"tex":2048,"ratio":.45,"rename":{"Idle_03":"Idle_Stand"},"drop":["..."]}': a rigged cast member, clips kept.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,KHRTextureBasisu,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {dedup,prune,weld,simplify,reorder,resample,quantize} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';import {encodeToKTX2} from 'ktx2-encoder';import {writeFileSync,statSync} from 'node:fs';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const say=console.log;console.log=()=>{};
const [,,input,output,raw='{}']=process.argv,o=JSON.parse(raw);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(input),root=doc.getRoot();
for(const a of root.listAnimations()){
 if(o.drop?.includes(a.getName())){a.dispose();continue;}
 const name=o.rename?.[a.getName()];if(name)a.setName(name);
 // Scale tracks never change on these rigs.
 for(const c of a.listChannels())if(c.getTargetPath()==='scale'){const s=c.getSampler();c.dispose();if(!s.listParents().some(p=>p.propertyType==='AnimationChannel'))s.dispose();}
 // Only the hips travel.
 for(const c of a.listChannels())if(c.getTargetPath()==='translation'&&!/Hips$/.test(c.getTargetNode()?.getName()??'')){c.dispose();}
}
await doc.transform(dedup(),prune({keepAttributes:false}));
if(o.ratio&&o.ratio<1)await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:o.ratio,error:o.error??.004}));
for(const m of root.listMaterials()){m.setMetallicFactor(0).setRoughnessFactor(1).setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null);
 const e=m.getEmissiveTexture();if(e&&!m.getBaseColorTexture())m.setBaseColorTexture(e);m.setEmissiveTexture(null).setEmissiveFactor([0,0,0]).setBaseColorFactor([1,1,1,1]);
 for(const ext of m.listExtensions())m.setExtension(ext.extensionName,null);}
await doc.transform(prune());
const size=o.tex??2048;
for(const t of root.listTextures()){
 const {data,info}=await sharp(Buffer.from(t.getImage())).removeAlpha().resize(size,size,{fit:'fill',kernel:'lanczos3'}).sharpen(.4).raw().ensureAlpha().toBuffer({resolveWithObject:true});
 const ktx=await encodeToKTX2(new Uint8Array(data),{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:o.q??1,enableRDO:true,rdoQualityLevel:o.rdo??1.2,imageDecoder:async()=>({width:info.width,height:info.height,data:new Uint8Array(data)})});
 t.setImage(new Uint8Array(ktx)).setMimeType('image/ktx2');
}
doc.createExtension(KHRTextureBasisu).setRequired(true);
await doc.transform(resample());
await doc.transform(quantize({pattern:/^(JOINTS_0|WEIGHTS_0|NORMAL|TEXCOORD_0)$/}));
await doc.transform(reorder({encoder:MeshoptEncoder}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod?.FILTER??'filter'});
writeFileSync(output,await io.writeBinary(doc));
say(output.split('/').pop(),statSync(output).size);
