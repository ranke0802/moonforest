// pack.mjs in.glb out.glb : the two nets of build.py into the coachman's file; joints and clips stay as they are.
import {createRequire} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';
const R=createRequire('/home/claude/work/tools/node_modules/x.js'),imp=async n=>import(R.resolve(n)).then(m=>m.default&&!m.NodeIO&&!m.reorder&&!m.MeshoptEncoder?m.default:m);
const {NodeIO}=await imp('@gltf-transform/core'),{ALL_EXTENSIONS,EXTMeshoptCompression}=await imp('@gltf-transform/extensions'),{quantize,reorder,prune}=await imp('@gltf-transform/functions'),{MeshoptDecoder,MeshoptEncoder}=await imp('meshoptimizer');
await MeshoptDecoder.ready;await MeshoptEncoder.ready;const [,,input,output]=process.argv,O='/home/claude/gunta/g/';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder}),doc=await io.read(input),root=doc.getRoot(),mesh=root.listMeshes()[0],buf=root.listBuffers()[0];
const bin=(k,q,T)=>{const b=readFileSync(O+k+'.'+q);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
mesh.listPrimitives().forEach((p,i)=>{const k=['body','head'][i];const set=(s,q,T,t)=>p.setAttribute(s,doc.createAccessor().setType(t).setArray(bin(k,q,T)).setBuffer(buf));for(const s of p.listSemantics())p.setAttribute(s,null);
 set('POSITION','P',Float32Array,'VEC3');set('NORMAL','N',Float32Array,'VEC3');set('TEXCOORD_0','U',Float32Array,'VEC2');set('JOINTS_0','J',Uint16Array,'VEC4');set('WEIGHTS_0','W',Float32Array,'VEC4');p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(bin(k,'F',Uint32Array))).setBuffer(buf));});
for(const m of root.listMaterials())if(/-face$/.test(m.getName()))m.setName('driver-head');
await doc.transform(prune({keepAttributes:true,keepLeaves:true}),quantize({pattern:/^(JOINTS_0|WEIGHTS_0|NORMAL)$/,quantizeNormal:14}),reorder({encoder:MeshoptEncoder}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:'filter'});writeFileSync(output,await io.writeBinary(doc));
