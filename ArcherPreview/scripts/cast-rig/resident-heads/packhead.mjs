// packhead.mjs parts-dir in.glb out.glb picture.ktx2 : another head (net and sheet) into a finished model; its body, joints, clips and everything else stay as they are in the file.
import {createRequire} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';
const R=createRequire('/home/claude/work/tools/node_modules/x.js'),imp=async n=>import(R.resolve(n)).then(m=>m.default&&!m.NodeIO&&!m.reorder&&!m.MeshoptEncoder?m.default:m);
const {NodeIO}=await imp('@gltf-transform/core'),{ALL_EXTENSIONS,EXTMeshoptCompression}=await imp('@gltf-transform/extensions'),{quantize,reorder,prune,unpartition}=await imp('@gltf-transform/functions'),{MeshoptDecoder,MeshoptEncoder}=await imp('meshoptimizer');
await MeshoptDecoder.ready;await MeshoptEncoder.ready;const [,,dir,input,output,picture]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder}),doc=await io.read(input),root=doc.getRoot(),buf=root.listBuffers()[0];
const bin=(q,T)=>{const b=readFileSync(dir+'/head.'+q);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));},p=root.listMeshes().flatMap(m=>m.listPrimitives()).find(p=>/-head$/.test(p.getMaterial().getName()));
const set=(s,q,T,t)=>p.setAttribute(s,doc.createAccessor().setType(t).setArray(bin(q,T)).setBuffer(buf));for(const s of p.listSemantics())p.setAttribute(s,null);
set('POSITION','P',Float32Array,'VEC3');set('NORMAL','N',Float32Array,'VEC3');set('TEXCOORD_0','U',Float32Array,'VEC2');set('JOINTS_0','J',Uint16Array,'VEC4');set('WEIGHTS_0','W',Float32Array,'VEC4');const F=bin('F',Uint32Array);p.setIndices(doc.createAccessor().setType('SCALAR').setArray(p.getAttribute('POSITION').getCount()<65535?Uint16Array.from(F):F).setBuffer(buf));
p.getMaterial().getBaseColorTexture().setImage(new Uint8Array(readFileSync(picture))).setMimeType('image/ktx2');
if(process.env.BODYPIC)root.listMaterials().find(m=>m.getName()===process.env.BODYMAT).getBaseColorTexture().setImage(new Uint8Array(readFileSync(process.env.BODYPIC)));   // the clothes in another encoding
await doc.transform(prune({keepAttributes:true,keepLeaves:true}),quantize({pattern:/^(JOINTS_0|WEIGHTS_0|NORMAL|TEXCOORD_0)$/,quantizeNormal:12,quantizeTexcoord:14}),reorder({encoder:MeshoptEncoder}),unpartition());
for(const a of root.listAccessors())if(a.listParents().every(p=>p.propertyType==='Root'))a.dispose();
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:'filter'});const out=await io.writeBinary(doc);writeFileSync(output,out);console.log(output,out.length,root.listMeshes().flatMap(m=>m.listPrimitives()).map(p=>[p.getMaterial().getName().slice(0,16),p.getIndices().getCount()/3,p.getAttribute('POSITION').getCount()]));
