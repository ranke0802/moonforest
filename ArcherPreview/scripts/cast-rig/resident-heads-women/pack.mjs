// pack.mjs parts-dir in.gltf out.glb material picture.ktx2 [body.ktx2] : the two nets of build.py / thin.py into the model's own file. Joints, clips, the body's material stay as they are; its picture too, but for the encoding (ETC1S, enc.mjs, where the body no longer uses it plain: a tenth of the download, the same on the GPU). The head's is UASTC with blocks shared (uq.py): ETC1S leaves blots round the eyes.
import {createRequire} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';
const R=createRequire('/home/claude/work/tools/node_modules/x.js'),imp=async n=>import(R.resolve(n)).then(m=>m.default&&!m.NodeIO&&!m.reorder&&!m.MeshoptEncoder?m.default:m);
const {NodeIO}=await imp('@gltf-transform/core'),{ALL_EXTENSIONS,EXTMeshoptCompression}=await imp('@gltf-transform/extensions'),{quantize,reorder,prune,unpartition}=await imp('@gltf-transform/functions'),{MeshoptDecoder,MeshoptEncoder}=await imp('meshoptimizer');
await MeshoptDecoder.ready;await MeshoptEncoder.ready;const [,,dir,input,output,name,picture,bodypic]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder}),doc=await io.read(input),root=doc.getRoot(),mesh=root.listMeshes()[0],buf=root.listBuffers()[0];
const bin=(k,q,T)=>{const b=readFileSync(dir+'/'+k+'.'+q);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const prims=mesh.listPrimitives(),fit=n=>n<65535?Uint16Array:Uint32Array;
// a body with its face in one piece: the head gets a primitive, a paint and a picture of its own
if(prims.length<2){const a=prims[0],b=a.clone(),ma=a.getMaterial(),mb=ma.clone();mb.setBaseColorTexture(ma.getBaseColorTexture().clone());b.setMaterial(mb);mesh.addPrimitive(b);prims.push(b);}

prims.forEach((p,i)=>{if(i>1){mesh.removePrimitive(p);return;}const k=['body','head'][i],set=(s,q,T,t)=>p.setAttribute(s,doc.createAccessor().setType(t).setArray(bin(k,q,T)).setBuffer(buf));for(const s of p.listSemantics())p.setAttribute(s,null);
 set('POSITION','P',Float32Array,'VEC3');set('NORMAL','N',Float32Array,'VEC3');set('TEXCOORD_0','U',Float32Array,'VEC2');set('JOINTS_0','J',Uint16Array,'VEC4');set('WEIGHTS_0','W',Float32Array,'VEC4');const F=bin(k,'F',Uint32Array);p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new (fit(p.getAttribute('POSITION').getCount()))(F)).setBuffer(buf));});
const m=prims[1].getMaterial();m.setName(name);const put=(p,f)=>p.getMaterial().getBaseColorTexture().setImage(new Uint8Array(readFileSync(f))).setMimeType('image/ktx2');put(prims[1],picture);if(bodypic)put(prims[0],bodypic);
// clips nobody asks for by name stay behind (KEEP: those that go along)
if(process.env.KEEP){const keep=new Set(process.env.KEEP.split(','));for(const a of root.listAnimations())if(!keep.has(a.getName())){for(const c of a.listChannels())c.dispose();for(const q of a.listSamplers())q.dispose();a.dispose();}}
await doc.transform(prune({keepAttributes:true,keepLeaves:true}),quantize({pattern:/^(JOINTS_0|WEIGHTS_0|NORMAL|TEXCOORD_0)$/,quantizeNormal:12,quantizeTexcoord:14}),reorder({encoder:MeshoptEncoder}),unpartition());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:'filter'});const out=await io.writeBinary(doc);writeFileSync(output,out);console.log(output,out.length,mesh.listPrimitives().map(p=>[p.getMaterial().getName(),p.getIndices().getCount()/3,p.getAttribute('POSITION').getCount()]));
