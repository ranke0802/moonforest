// facedump.mjs in outdir : every drawn part of a cast model, laid open for the lid tools: bind-pose arrays, the head's inverse bind, its pictures decoded.
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder} from 'meshoptimizer';
const [,,src,out]=process.argv;await MeshoptDecoder.ready;fs.mkdirSync(out,{recursive:true});
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});const doc=await io.read(src),root=doc.getRoot();
const dir='node_modules/ktx2-encoder/dist',files=fs.readdirSync(dir,{recursive:true}).filter(f=>/wasm$|basis.*js$/.test(f)),mod=await import(path.resolve(dir,files.find(f=>/basis_encoder.*js$/.test(f))));
const B=await (mod.default??mod)({wasmBinary:fs.readFileSync(path.resolve(dir,files.find(f=>/wasm$/.test(f))))});B.initializeBasis();
const tex=new Map(),info={parts:[]};let n=0;
async function picture(t){if(!t)return null;if(tex.has(t))return tex.get(t);const name=`tex${tex.size}.png`;tex.set(t,name);
 if(t.getMimeType()==='image/ktx2'){const k=new B.KTX2File(new Uint8Array(t.getImage()));k.startTranscoding();const w=k.getWidth(),h=k.getHeight(),px=new Uint8Array(k.getImageTranscodedSizeInBytes(0,0,0,13));k.transcodeImage(px,0,0,0,13,0,-1,-1);await sharp(Buffer.from(px),{raw:{width:w,height:h,channels:4}}).png().toFile(path.join(out,name));info[name]={w,h,levels:k.getLevels(),uastc:k.isUASTC(),alpha:k.getHasAlpha()};}
 else await sharp(Buffer.from(t.getImage())).png().toFile(path.join(out,name));return name;}
const put=(name,a)=>{fs.writeFileSync(path.join(out,name),Buffer.from(a.buffer,a.byteOffset,a.byteLength));return name;};
const full=(acc,N)=>{if(!acc)return new Float32Array(0);const o=new Float32Array(acc.getCount()*N),e=[];for(let i=0;i<acc.getCount();i++){acc.getElement(i,e);for(let k=0;k<N;k++)o[i*N+k]=e[k];}return o;};
for(const node of root.listNodes()){const mesh=node.getMesh(),skin=node.getSkin();if(!mesh)continue;
 const joints=skin?.listJoints().map(j=>j.getName())??[],hd=joints.findIndex(j=>/(^|:)Head$/.test(j)),ibm=skin?.getInverseBindMatrices()?.getElement(hd,[])??null;
 for(const p of mesh.listPrimitives()){if(!p.getAttribute("TEXCOORD_0")||!p.getIndices())continue;const id='p'+n++,m=p.getMaterial(),t=m?.getBaseColorTexture()??m?.getEmissiveTexture();
  put(id+'.pos',full(p.getAttribute('POSITION'),3));put(id+'.nrm',full(p.getAttribute('NORMAL'),3));put(id+'.uv',full(p.getAttribute('TEXCOORD_'+(m?.getBaseColorTextureInfo()?.getTexCoord()??0)),2));if(p.getAttribute('JOINTS_0')){put(id+'.jnt',full(p.getAttribute('JOINTS_0'),4));put(id+'.wgt',full(p.getAttribute('WEIGHTS_0'),4));}
  put(id+'.idx',Uint32Array.from(p.getIndices().getArray()));info.parts.push({id,node:node.getName(),matrix:node.getWorldMatrix(),material:m?.getName(),tex:await picture(t),joints,head:hd,ibm,count:p.getAttribute('POSITION').getCount(),tris:p.getIndices().getCount()/3,targets:p.listTargets().length,factor:m?.getBaseColorFactor()});}}
info.clips=root.listAnimations().map(a=>a.getName());fs.writeFileSync(path.join(out,'info.json'),JSON.stringify(info));
console.log(out,info.parts.map(p=>[p.id,p.material,p.tex,p.count,p.tris,p.head,p.targets].join(' ')).join(' | '),JSON.stringify(Object.fromEntries(Object.entries(info).filter(([k])=>/^tex/.test(k)))));
