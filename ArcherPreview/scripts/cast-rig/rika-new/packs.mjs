// packs.mjs : the packages that only the making of files needs (sharp, ktx2-encoder, gltf-transform, meshoptimizer), out of a folder of their own: PACK (…/node_modules lies in it). The game does not depend on them.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';import path from 'node:path';import {tmpdir} from 'node:os';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const home=process.env.PACK||'/home/claude/work/tools',pick=x=>typeof x==='string'?x:x?pick(x.node??x.import??x.default):null;
export async function take(name){const dir=path.join(home,'node_modules',name);if(!existsSync(dir))throw new Error('PACK has no '+name+': '+home);const p=JSON.parse(readFileSync(path.join(dir,'package.json')));return import(pathToFileURL(path.join(dir,pick(p.exports?.['.'])??p.module??p.main)).href);}
export const sharp=(await take('sharp')).default,{encodeToKTX2}=await take('ktx2-encoder');
// A picture as the game has them (head-swap.mjs, face-atlas.mjs): UASTC with all its smaller pictures, zstd. quality 0..3; rdo: how much detail may go for a smaller file, 0: none. A minute for
// 2048 points a side: what has been made once is kept (KTX_CACHE).
const keep=process.env.KTX_CACHE||path.join(tmpdir(),'rika-ktx2');
export async function ktx2(data,width,height,{quality=2,rdo=1}={}){
 const had=path.join(keep,createHash('sha256').update(data).update([width,height,quality,rdo].join()).digest('hex').slice(0,32)+'.ktx2');if(existsSync(had))return new Uint8Array(readFileSync(had));
 const say=console.log;console.log=()=>{};try{const made=new Uint8Array(await encodeToKTX2(data,{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:quality,enableRDO:rdo>0,...(rdo>0?{rdoQualityLevel:rdo}:{}),imageDecoder:async()=>({width,height,data})}));mkdirSync(keep,{recursive:true});writeFileSync(had,made);return made;}finally{console.log=say;}
}
// Any picture file as four bytes a point.
export async function pixels(source,{size=null,alpha=false}={}){let s=sharp(source);if(!alpha)s=s.removeAlpha();if(size)s=s.resize(size,size,{fit:'fill',kernel:'lanczos3'});const {data,info}=await s.ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data:new Uint8Array(data),width:info.width,height:info.height};}
// And back: what a graphics card shows of a ktx2 (level: 0 the largest).
let basis=null;
export async function unpack(file,level=0){
 if(!basis){const dir=path.join(home,'node_modules/ktx2-encoder/dist'),{readdirSync}=await import('node:fs'),files=readdirSync(dir,{recursive:true}).filter(f=>/wasm$|basis.*js$/.test(f)),of=rule=>path.join(dir,files.find(f=>rule.test(f))),mod=await import(pathToFileURL(of(/basis_encoder.*js$/)).href);basis=await (mod.default??mod)({wasmBinary:readFileSync(of(/wasm$/))});basis.initializeBasis();}
 const k=new basis.KTX2File(file);try{k.startTranscoding();const width=Math.max(1,k.getWidth()>>level),height=Math.max(1,k.getHeight()>>level),data=new Uint8Array(k.getImageTranscodedSizeInBytes(level,0,0,13));if(!k.transcodeImage(data,level,0,0,13,0,-1,-1))throw new Error('not unpacked');return {data,width,height};}finally{k.close();k.delete();}
}
