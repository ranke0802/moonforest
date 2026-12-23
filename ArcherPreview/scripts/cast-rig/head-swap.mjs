// head-swap.mjs NOW.glb HEAD.glb OUT.glb elena|joachim [body.png] : the head (first primitive and its picture) of HEAD, an unpacked model on the same skeleton, in the packed model the game has now.
// Body, skeleton and clips stay as they are; body.png: the body's picture mended where the old head used to hide it (head2/body_*.py).
// joachim: one splinter of cloth that stood up behind his neck is laid down on its neighbour. elena: her plait goes along with the shoulders that were raised on the present model (shoulders-up.mjs).
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {prune} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';import sharp from 'sharp';import {encodeToKTX2} from 'ktx2-encoder';import {writeFileSync} from 'node:fs';import {raise} from './shoulders-up.mjs';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);const [,,now,from,to,who,bodyPicture]=process.argv,io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const A=await io.read(now),B=await io.read(from),isHead=p=>/head/.test(p.getMaterial().getName()),of=D=>D.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).find(isHead),a=of(A),b=of(B);
const bones=D=>D.getRoot().listSkins()[0].listJoints().map(n=>n.getName()),na=bones(A),nb=bones(B),map=nb.map(n=>na.indexOf(n));
const buffer=A.getRoot().listBuffers()[0],acc=(array,type,normalized=false)=>A.createAccessor().setArray(array).setType(type).setNormalized(normalized).setBuffer(buffer);
let P=b.getAttribute('POSITION').getArray(),N=Float32Array.from(b.getAttribute('NORMAL').getArray()),n8=new Int8Array(N.length);for(let i=0;i<N.length;i++)n8[i]=Math.round(Math.max(-1,Math.min(1,N[i]))*127);
if(who==='elena'){const r=raise(P,n8,true);P=r.position;n8=r.normal;console.log('raised with the shoulders',r.moved);}
const J=b.getAttribute('JOINTS_0').getArray(),W=b.getAttribute('WEIGHTS_0').getArray(),j8=new Uint8Array(J.length),w8=new Uint8Array(W.length);
for(let i=0;i<J.length;i+=4){let sum=0,most=0;for(let k=0;k<4;k++){if(W[i+k]>0){if(map[J[i+k]]<0)throw new Error('no bone '+nb[J[i+k]]);j8[i+k]=map[J[i+k]];}w8[i+k]=Math.round(W[i+k]*255);sum+=w8[i+k];if(w8[i+k]>w8[i+most])most=k;}w8[i+most]+=255-sum;}
const n4=new Int8Array(n8.length/3*4);for(let i=0,k=0;i<n8.length;i+=3,k+=4){n4[k]=n8[i];n4[k+1]=n8[i+1];n4[k+2]=n8[i+2];}
const U=b.getAttribute('TEXCOORD_0').getArray();for(const s of a.listSemantics())a.setAttribute(s,null);
const N3=new Float32Array(n8.length);for(let i=0;i<N3.length;i++)N3[i]=n8[i]/127;
a.setAttribute('POSITION',acc(Float32Array.from(P),'VEC3')).setAttribute('NORMAL',acc(N3,'VEC3')).setAttribute('TEXCOORD_0',acc(Float32Array.from(U),'VEC2')).setAttribute('JOINTS_0',acc(j8,'VEC4')).setAttribute('WEIGHTS_0',acc(w8,'VEC4',true)).setIndices(acc(P.length/3<65536?Uint16Array.from(b.getIndices().getArray()):Uint32Array.from(b.getIndices().getArray()),'SCALAR'));
const ta=a.getMaterial().getBaseColorTexture(),tb=b.getMaterial().getBaseColorTexture(),size=2048,{data}=await sharp(Buffer.from(tb.getImage())).removeAlpha().resize(size,size,{fit:'fill'}).raw().ensureAlpha().toBuffer({resolveWithObject:true});
const ktx=await encodeToKTX2(new Uint8Array(data),{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:1.2,imageDecoder:async()=>({width:size,height:size,data:new Uint8Array(data)})});
ta.setImage(new Uint8Array(ktx)).setMimeType('image/ktx2');
const body=A.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).find(p=>/body/.test(p.getMaterial().getName()));
if(bodyPicture){const {data,info}=await sharp(bodyPicture).removeAlpha().ensureAlpha().raw().toBuffer({resolveWithObject:true}),k=await encodeToKTX2(new Uint8Array(data),{isUASTC:true,generateMipmap:true,needSupercompression:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:1,imageDecoder:async()=>({width:info.width,height:info.height,data:new Uint8Array(data)})});body.getMaterial().getBaseColorTexture().setImage(new Uint8Array(k)).setMimeType('image/ktx2');console.log('body picture',info.width,k.length);}
if(who==='joachim'){
 const p=body.getAttribute('POSITION'),e=[],n=p.getCount(),up=[],at=[];for(let i=0;i<n;i++){p.getElement(i,e);at.push(e.map(v=>v*100));if(e[1]*100>1.4803&&Math.abs(e[0]*100+.008)<.02)up.push(i);}
 if(up.length&&up.length<40){const rest=at.map((_,i)=>i).filter(i=>!up.includes(i));for(const i of up){const near=rest.reduce((b,k)=>{const d=Math.hypot(at[k][0]-at[i][0],at[k][1]-at[i][1],at[k][2]-at[i][2]);return d<b[0]?[d,k]:b;},[9,0])[1];for(const s of ['POSITION','JOINTS_0','WEIGHTS_0']){const x=body.getAttribute(s),v=[];x.getElement(near,v);x.setElement(i,v);}}console.log('splinter corners laid down',up.length);}
}
await A.transform(prune({keepAttributes:true}));writeFileSync(to,await io.writeBinary(A));console.log(to,'corners',P.length/3,'triangles',b.getIndices().getCount()/3,'picture',ktx.length);
